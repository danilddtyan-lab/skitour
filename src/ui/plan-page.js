import {computeTripBudget,daylight} from '../planner/budget.js'
import {esc,options,today,clock,minutes,dur,formatDate} from './shared.js'
import {mountRoads,itinerary} from './roads.js'
import './roads.css'
import {marked, heightsNote, extraClimb} from '../geo/turn.js'
import {saveEntry,getEntry,profile,changesSince} from '../offline/store.js'

const allowed=new Set(['ok','tight'])
const input=(name,title,type,value='',attributes='')=>`<label>${title}<input required name="${name}" type="${type}" value="${esc(value)}" ${attributes}></label>`
const num=(name,title,value='',min=0,max=1440,step=1)=>input(name,title,'number',value,`min="${min}" max="${max}" step="${step}"`)
const optional=(...args)=>num(...args).replace('input required','input')
const dates=v=>/^\d{4}-\d{2}-\d{2}$/.test(v??'')?v:today()
function message(text) {
 const p=document.createElement('p')
 p.className='notice'
 p.textContent=text
 return p
}
const labelArea=(place)=>place?.name||'Свой маршрут'

export async function mountPlanner(root,{areas,area,query,report}){
 let previous,track,pending,reviewId
 const errors=[]
 if(query.get('saved'))try{const e=await getEntry(query.get('saved'));if(e.type!=='plan')throw Error('Эта запись не содержит план.');previous=e;track=e.track;area=areas.find(a=>a.id===e.area)}catch(e){errors.push(e.message)}
 if(!previous && query.get('track'))try{
  const entry=await getEntry(query.get('track'))
  if(entry.type!=='track')throw Error('В записи нет трека.')
  if(!marked(entry.track)){
   reviewId=entry.id
   if(entry.track.up.length===2&&!entry.track.down.length)throw Error('В треке только две точки. Для разметки нужна ещё хотя бы одна между стартом и финишем.')
   throw Error('Чтобы взять расстояния из файла, подтверди разворот и сохрани разметку.')
  }
  track=entry.track
 }catch(e){errors.push(e.message)}
 if(previous && track && !marked(track)){
  reviewId=previous.id
  errors.push('План из прежней версии. Проверь точку разворота в треке.')
 }
 const prior=previous?.options, settings=profile()
 const date=prior?.date??dates(query.get('date'))
 const origin=prior?.outbound[0]?.from??(query.get('origin')||'Бишкек').slice(0,55)
 let derived={}, missingVertical=false, climb=''
 if(track?.down?.length){
  const {metrics}=await import('../geo/geometry.js')
  const up=metrics(track.up),down=metrics(track.down)
  missingVertical=up.gain==null||down.loss==null
  climb=down.gain==null?'':extraClimb(down.gain)
  if(previous && !Number.isFinite(prior.returnGain))errors.push('В прежнем плане набор после разворота не учитывался. Сверь значения и пересчитай время.')
  derived={returnGain:down.gain??'',upKm:Math.ceil(up.km*100)/100,gain:up.gain==null?'':Math.round(up.gain),downKm:Math.ceil(down.km*100)/100,loss:down.loss==null?'':Math.round(down.loss)}
 }
 root.innerHTML=`<h1>Планировщик выезда</h1><p class="lede">Рассчитай, когда пора разворачиваться, чтобы успеть к закату и вернуться вовремя. Безопасность склона оцени отдельно.</p>
 <div id="plan-alerts"></div>
 <form id="trip-plan"><section class="slab plan-step"><h2>1. Откуда и когда</h2><div class="form-grid">
 ${input('origin','Откуда','text',origin,'maxlength="55"')}${input('date','Дата выезда','date',date)}
 <label>Район<select name="area">${options({'':'Свой маршрут',...Object.fromEntries(areas.map(a=>[a.id,a.name]))},area?.id??'')}</select></label>
 ${input('start','Выехать в','time',clock(prior?.start??480))}${input('deadline','Вернуться к','time',prior?clock(prior.deadline):minutes(query.get('deadline')??'')==null?'18:00':query.get('deadline'))}
 </div><div id="access-note"></div></section>
 <section class="slab plan-step"><h2>2. Дорога по участкам</h2>
 <p class="muted">Введи рейсы и время в пути до подъёма и после спуска. От остановки идёшь пешком? Добавь этот участок отдельно.</p>
 <div class="road-pair"><div data-road="out"></div><div data-road="back"></div></div>
 <div class="form-grid">${num('buffer','Запас до первой посадки обратно, мин',prior?.buffer??30,0,300)}</div>
 <small>Прибавим запас ко времени пересадки перед первой посадкой. Если весь обратный путь пешком, вычтем запас из срока возвращения. Можно добавить до пяти участков в каждую сторону. Время бишкекское.</small></section>
 <section class="slab plan-step"><h2>3. Подъём и спуск</h2>${track?`<p>Твой трек: ${esc(track.name)}. Сверь перепады. Длину каждого участка округляем вверх до ближайших 10 м.</p>`:''}
 ${climb?'<p class="notice">'+esc(climb)+'</p>':''}
 ${missingVertical?'<p class="notice">В треке не хватает высот. Заполни пустые поля по проверенному источнику. Укажи 0, только если перепада действительно нет.</p>':''}<div class="form-grid">
 ${num('upKm','Подъём, км',prior?.upKm??derived.upKm??'',0.01,200,0.01)}${num('gain',track?.down?.length?'Набор до разворота, м':'Набор, м',prior?.gain??derived.gain??'',0,10000)}
 ${num('downKm','Спуск, км',prior?.downKm??derived.downKm??'',0.01,200,0.01)}${num('loss','Сброс, м',prior?.loss??derived.loss??'',0,10000)}
 ${track?.down?.length?num('returnGain','Набор после разворота, м',prior?.returnGain??derived.returnGain,0,10000):''}
 ${optional('maxKm','Предел на лыжах, км',(prior??settings).maxKm??'',0.1,200,0.1)}${optional('maxGain','Предел набора, м',(prior??settings).maxGain??'',0,10000)}
 ${input('sunset','Закат на открытом горизонте','time',prior?clock(prior.sunset):'')}
 </div>${track?.down?.length?'<p class="muted">Для дневного лимита складываем оба набора. Время на повторный набор оцениваем по темпу подъёма.</p>':''}
 <p class="muted" id="light-note"></p>
 <details><summary>Темп, паузы и запасы</summary>
 <p class="muted">Темп за час: пройденные километры плюс 1 за каждые 100 м перепада. На подъёме считай набор, на спуске — сброс.</p><div class="form-grid">
 ${num('upRate','Темп подъёма',prior?.upRate??settings.upRate??4,0.5,40,0.1)}${num('downRate','Темп спуска',prior?.downRate??settings.downRate??10,0.5,80,0.1)}
 ${num('transition','Переход на спуск, мин',prior?.transition??15,0,180)}${num('stops','Остановки на подъёме, мин',prior?.stops??0,0,400)}
 ${num('lightBuffer','Запас до заката, мин',prior?.lightBuffer??60,0,300)}
 ${num('uncertaintyPct','Проверить замедление, %',prior?.uncertaintyPct??20,0,100)}
 </div><p class="muted">С закатом сверяем только конец спуска. Проверь, хватит ли света на пеший выход.</p></details></section>
 <button class="btn hot" type="submit">Рассчитать время разворота</button></form><section class="block" id="budget-result" aria-live="polite"></section>`
 const $=key=>root.querySelector('#'+key), form=$('trip-plan'), result=$('budget-result'), f=form.elements
 if(previous)errors.push(...changesSince(previous,areas,today()))
 for(const error of errors)$('plan-alerts').append(message(error))
 if(reviewId){
  const link=document.createElement('a')
  link.href='/track/?saved='+encodeURIComponent(reviewId)+(area?'&area='+area.id:'')
  link.className='link'
  link.textContent='Проверить разворот на треке'
  $('plan-alerts').append(link)
 }
 const roads=mountRoads(form,prior,query.get('mode'),invalidate)
 function light(update=false){
  const place=areas.find(a=>a.id===f.area.value)
  const calculated=place?daylight(f.date.value,place.lat,place.lon):null
  const use=calculated?.sunset!=null
  if(update)f.sunset.value=use?clock(calculated.sunset):''
  $('light-note').textContent=use?'Расчёт по координатам района для открытого горизонта. В ущелье тень может прийти раньше.':'Укажи время заката для своего места. В ущелье тень может прийти раньше.'
  $('access-note').replaceChildren()
  if(place){
   $('access-note').innerHTML=`<p><strong>${esc(place.name)} · район на проверке</strong></p>
    <p>${esc(place.returnInfo)}</p><details><summary>Подъезд и правила прохода</summary>
    <p>${esc(place.access)}</p><p>${esc(place.limitations)}</p>
    <p class="muted">Сверка открытых источников: ${formatDate(place.checkedAt,true)}. Это не проверка рейсов.</p>
    <a class="link" target="_blank" rel="noopener noreferrer" href="/routes/${place.id}/">Источники района ↗</a></details>`
  }
 }
 light(!previous)
 function invalidate(){if(!pending)return;pending=null;result.replaceChildren(message('Параметры изменились. Рассчитай выезд заново.'))}
 form.addEventListener('input',invalidate)
 form.addEventListener('change',invalidate)
 f.area.onchange=()=>{light(true);invalidate()}; f.date.onchange=()=>{light(true);invalidate()}
 form.onsubmit=e=>{
  e.preventDefault()
  try{
   const place=areas.find(x=>x.id===f.area.value), placeName=labelArea(place), origin=f.origin.value.trim()
   if(!origin)throw Error('Укажи, откуда выезжаешь.')
   const o={date:f.date.value,start:minutes(f.start.value),deadline:minutes(f.deadline.value),sunset:minutes(f.sunset.value),
    ...roads(origin,placeName)}
   for(const name of ['upKm','gain','downKm','loss','upRate','downRate','transition','buffer','stops','lightBuffer','uncertaintyPct','maxKm','maxGain'])if(f[name].value!=='')o[name]=Number(f[name].value)
   if(track?.down?.length)o.returnGain=f.returnGain.valueAsNumber
   const calculated=place?daylight(o.date,place.lat,place.lon):null
   if(calculated?.sunset===o.sunset)o.sunrise=calculated.sunrise
   const r=computeTripBudget(o)
   pending={type:'plan',name:placeName+' · '+o.date,origin,areaName:placeName,area:place?.id??null,revision:place?JSON.stringify(place):null,track,options:o,result:r}
   const valid=allowed.has(r.status)
   const manual=track&&valid?heightsNote(track,o):''
   const timings=!valid?'':`<dl class="time-result"><div><dt>Разворот не позже</dt><dd>${clock(r.turn)}</dd></div><div><dt>На развороте по плану</dt><dd>${clock(r.summit)}</dd></div><div><dt>Конец спуска по плану</dt><dd>${clock(r.finish)}</dd></div><div><dt>Возвращение при позднем выезде</dt><dd>${clock(r.arrival)}</dd></div></dl>`
   result.innerHTML=`<div class="slab"><h2>${({ok:'Укладывается по времени',tight:'Впритык',late:'Не укладывается',unknown:'Недостаточно данных'})[r.status]}</h2>
   ${r.status==='ok'?'':'<p>'+esc(r.reason)+'</p>'}${timings}
   ${valid?`<p>Запас на разворот: ${dur(r.slack).trim()}. Ограничение: ${r.limit==='both'?'транспорт и свет':r.limit==='light'?'световой день':'возвращение'}.</p>`:''}
   ${manual?'<p class="muted">'+esc(manual)+'</p>':''}
   ${itinerary(r)}
   ${r.cautious?`<p><strong>Если дорога и движение на лыжах займут на ${o.uncertaintyPct}% больше времени:</strong> ${esc(r.cautious.reason)}${allowed.has(r.cautious.status)?' Разворот до '+clock(r.cautious.turn)+'.':''}</p>`:''}
   ${valid&&allowed.has(r.cautious?.status)?`<details><summary>Стыковки при задержке</summary>${itinerary(r.cautious)}</details>`:''}
   ${r.notices.map(s=>'<p class="muted">'+esc(s)+'</p>').join('')}
   <p class="muted">Время бишкекское. Расчёт опирается на твои данные. Проверь рейсы и оцени безопасность маршрута отдельно.</p>
   ${valid?'<div class="actions"><button class="btn" id="save-plan">Сохранить план</button><button class="btn light" id="memo-png">Памятка PNG</button><button class="link" id="memo-print">Печать / PDF</button></div>':''}</div>`
   if(valid){
    const plan=pending
    $('save-plan').onclick=async()=>{try{await saveEntry(plan);report('План сохранён на этом устройстве.')}catch(e){report(e.message)}}
    for(const [id,method] of [['memo-png','downloadMemo'],['memo-print','printMemo']])$(id).onclick=async()=>{try{const memo=await import('../offline/memo.js');await memo[method](plan)}catch(e){report(e.message)}}
   }
  }catch(e){pending=null;result.replaceChildren(message(e.message))}
 }
 form.addEventListener('submit',()=>{if(!restoring)result.scrollIntoView({block:'start'})})
 let restoring=true
 if(previous&&form.checkValidity()&&(!track||marked(track)&&Number.isFinite(prior.returnGain)))form.requestSubmit()
 restoring=false
}
