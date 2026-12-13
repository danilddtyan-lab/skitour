import {computeTripBudget,daylight} from '../planner/budget.js'
import {esc,options,modes,today,clock,minutes,dur} from './shared.js'
import {saveEntry,getEntry,profile,changesSince} from '../offline/store.js'

const allowed=new Set(['ok','tight'])
const input=(name,title,type,value='',attributes='')=>`<label>${title}<input required name="${name}" type="${type}" value="${esc(value)}" ${attributes}></label>`
const num=(name,title,value='',min=0,max=1440,step=1)=>input(name,title,'number',value,`min="${min}" max="${max}" step="${step}"`)
const optional=(...args)=>num(...args).replace('input required','input')
const dates=v=>/^\d{4}-\d{2}-\d{2}$/.test(v??'')?v:today()
const fixed=mode=>['bus','minibus'].includes(mode)
const timeList=value=>value.trim().split(/[\s,;]+/).filter(Boolean).map(minutes)
const makeLeg=(mode,duration,departures,from,to)=>({mode,minutes:duration,kind:'personal',departures:fixed(mode)?timeList(departures):null,from,to})
const labelArea=(place)=>place?.name||'Свой маршрут'

export async function mountPlanner(root,{areas,area,query,notice,report}){
 let previous,track,pending
 const errors=[]
 if(query.get('saved'))try{const e=await getEntry(query.get('saved'));if(e.type!=='plan')throw Error('Эта запись не содержит план.');previous=e;track=e.track;area=areas.find(a=>a.id===e.area)}catch(e){errors.push(e.message)}
 if(query.get('track'))try{const e=await getEntry(query.get('track'));if(e.type!=='track')throw Error('В записи нет трека.');track=e.track}catch(e){errors.push(e.message)}
 const prior=previous?.options, settings=profile()
 const initialMode=prior?.outbound[0]?.mode??query.get('mode')
 const mode=Object.hasOwn(modes,initialMode)?initialMode:'taxi'
 const backMode=prior?.inbound[0]?.mode??mode
 const date=prior?.date??dates(query.get('date'))
 const origin=prior?.outbound[0]?.from??(query.get('origin')||'Бишкек').slice(0,55)
 let derived={}
 if(track?.down?.length){
  const {metrics}=await import('../geo/geometry.js')
  const up=metrics(track.up),down=metrics(track.down)
  derived={upKm:Math.ceil(up.km*100)/100,gain:up.gain==null?'':Math.round(up.gain),downKm:Math.ceil(down.km*100)/100,loss:down.loss==null?'':Math.round(down.loss)}
 }
 root.innerHTML=`<h1>Планировщик выезда</h1><p class="lede">Посчитай время разворота от дороги обратно и светового дня. Расчёт времени не оценивает безопасность склона.</p>
 <div id="plan-alerts"></div>
 <form id="trip-plan"><section class="slab plan-step"><h2>1. Дорога из города</h2><div class="form-grid">
 ${input('origin','Откуда','text',origin,'maxlength="55"')}${input('date','Дата выезда','date',date)}
 <label>Район<select name="area">${options({'':'Свой маршрут',...Object.fromEntries(areas.map(a=>[a.id,a.name]))},area?.id??'')}</select></label>
 ${input('start','Выехать в','time',clock(prior?.start??480))}${input('deadline','Вернуться к','time',prior?clock(prior.deadline):minutes(query.get('deadline')??'')==null?'18:00':query.get('deadline'))}
 <label>Туда<select name="outMode">${options(modes,mode)}</select></label>${num('outTime','Дорога туда, мин',prior?.outbound[0]?.minutes??'',0,1439)}
 <label data-for="out">Отправления туда, через запятую <input name="outDepart" placeholder="08:15, 09:00" maxlength="160" value="${esc(prior?.outbound[0]?.departures?.map(clock).join(', ')??'')}"></label>
 <label>Обратно<select name="backMode">${options(modes,backMode)}</select></label>${num('backTime','Дорога обратно, мин',prior?.inbound[0]?.minutes??'',0,1439)}
 <label data-for="back">Отправления обратно, через запятую <input name="backDepart" placeholder="15:30, 16:20" maxlength="160" value="${esc(prior?.inbound[0]?.departures?.map(clock).join(', ')??'')}"></label>
 </div><p class="muted">Длительность в обе стороны считай до нужной точки, включая подход, если он есть. Время рейса вводишь сам: сверяй его у перевозчика.</p><p id="access-note"></p></section>
 <section class="slab plan-step"><h2>2. Подъём и спуск</h2>${track?`<p>Личный трек: ${esc(track.name)}. Проверь заполненные расстояния и высоты.</p>`:''}<div class="form-grid">
 ${num('upKm','Подъём, км',prior?.upKm??derived.upKm??'',0.01,200,0.01)}${num('gain','Набор, м',prior?.gain??derived.gain??'',0,10000)}
 ${num('downKm','Спуск, км',prior?.downKm??derived.downKm??'',0.01,200,0.01)}${num('loss','Сброс, м',prior?.loss??derived.loss??'',0,10000)}
 ${input('sunset','Закат на открытом горизонте','time',prior?clock(prior.sunset):'')}
 </div><p class="muted" id="light-note"></p>
 <details><summary>Темп, паузы и запасы</summary><div class="form-grid">
 ${num('upRate','Темп подъёма',prior?.upRate??settings.upRate??4,0.5,40,0.1)}${num('downRate','Темп спуска',prior?.downRate??settings.downRate??10,0.5,80,0.1)}
 ${num('transition','Переход на спуск, мин',prior?.transition??15,0,180)}${num('stops','Остановки на подъёме, мин',prior?.stops??0,0,400)}
 ${num('buffer','Запас перед возвращением, мин',prior?.buffer??30,0,300)}${num('lightBuffer','Запас до заката, мин',prior?.lightBuffer??60,0,300)}
 ${num('uncertaintyPct','Проверить замедление, %',prior?.uncertaintyPct??20,0,100)}
 ${optional('maxKm','Личный предел расстояния, км',prior?.maxKm??settings.maxKm??'',0.1,200,0.1)}${optional('maxGain','Личный предел набора, м',prior?.maxGain??settings.maxGain??'',0,10000)}
 </div></details></section>
 <button class="btn hot" type="submit">Рассчитать время разворота</button></form><section class="block" id="budget-result" aria-live="polite"></section>`
 const $=key=>root.querySelector('#'+key), form=$('trip-plan'), result=$('budget-result'), f=form.elements
 if(previous)errors.push(...changesSince(previous,areas,today()))
 for(const error of errors)$('plan-alerts').append(notice(error))
 function modesUI(){
  for(const k of ['out','back']){
   const scheduled=fixed(f[k+'Mode'].value)
   form.querySelector('[data-for='+k+']').hidden=!scheduled
   f[k+'Depart'].disabled=!scheduled
   f[k+'Depart'].required=scheduled
  }
 }
 function light(update=false){
  const place=areas.find(a=>a.id===f.area.value)
  const calculated=place?daylight(f.date.value,place.lat,place.lon):null
  const use=calculated?.sunset!=null
  if(update)f.sunset.value=use?clock(calculated.sunset):''
  $('light-note').textContent=use?'Расчёт по координатам района для открытого горизонта. В ущелье тень может прийти раньше.':'Укажи время заката для своего места. В ущелье тень может прийти раньше.'
  $('access-note').replaceChildren()
  if(place){
   const a=document.createElement('a');a.href='/routes/'+place.id+'/';a.className='link';a.textContent='Что известно про подъезд и возвращение: '+place.name;$('access-note').append(a)
  }
 }
 modesUI();light(!previous)
 function invalidate(){if(!pending)return;pending=null;result.replaceChildren(notice('Параметры изменились. Рассчитай выезд заново.'))}
 form.addEventListener('input',invalidate)
 form.addEventListener('change',invalidate)
 f.area.onchange=()=>{light(true);invalidate()}; f.date.onchange=()=>{light(true);invalidate()}
 f.outMode.onchange=modesUI; f.backMode.onchange=modesUI
 form.onsubmit=e=>{
  e.preventDefault()
  try{
   const place=areas.find(x=>x.id===f.area.value), placeName=labelArea(place), origin=f.origin.value.trim()
   if(!origin)throw Error('Укажи, откуда выезжаешь.')
   const o={date:f.date.value,start:minutes(f.start.value),deadline:minutes(f.deadline.value),sunset:minutes(f.sunset.value),
    outbound:[makeLeg(f.outMode.value,Number(f.outTime.value),f.outDepart.value,origin,placeName)],
    inbound:[makeLeg(f.backMode.value,Number(f.backTime.value),f.backDepart.value,placeName,origin)]}
   for(const name of ['upKm','gain','downKm','loss','upRate','downRate','transition','buffer','stops','lightBuffer','uncertaintyPct','maxKm','maxGain'])if(f[name].value!=='')o[name]=Number(f[name].value)
   const calculated=place?daylight(o.date,place.lat,place.lon):null
   if(calculated?.sunset===o.sunset)o.sunrise=calculated.sunrise
   const r=computeTripBudget(o)
   pending={type:'plan',name:placeName+' · '+o.date,origin,areaName:placeName,area:place?.id??null,revision:place?JSON.stringify(place):null,track,options:o,result:r}
   const timings=r.turn==null?'':`<dl class="time-result"><div><dt>Развернуться не позже</dt><dd>${clock(r.turn)}</dd></div><div><dt>Верхняя точка по плану</dt><dd>${clock(r.summit)}</dd></div><div><dt>Конец спуска</dt><dd>${clock(r.finish)}</dd></div><div><dt>Прибытие при позднем выезде</dt><dd>${clock(r.arrival)}</dd></div></dl>`
   result.innerHTML=`<div class="slab"><h2>${({ok:'Укладывается по времени',tight:'Впритык',late:'Не укладывается',unknown:'Недостаточно данных'})[r.status]}</h2>
   <p>${esc(r.reason)}</p>${timings}
   ${r.slack!=null?`<p>Запас до предела разворота: ${dur(r.slack)}. Ограничение: ${r.limit==='both'?'транспорт и свет':r.limit==='light'?'световой день':'возвращение'}.</p>`:''}
   ${r.cautious?`<p><strong>При замедлении на ${o.uncertaintyPct}%:</strong> ${esc(r.cautious.reason)}${r.cautious.turn!=null?' Разворот до '+clock(r.cautious.turn)+'.':''}</p>`:''}
   ${r.notices.map(s=>'<p class="muted">'+esc(s)+'</p>').join('')}
   <p class="muted">Все часы по Бишкеку. Это расчёт по введённым данным, не подтверждение наличия транспорта или безопасности маршрута.</p>
   ${allowed.has(r.status)?'<div class="actions"><button class="btn" id="save-plan">Сохранить план</button><button class="btn light" id="memo-png">Памятка PNG</button><button class="link" id="memo-print">Печать / PDF</button></div>':''}</div>`
   if(allowed.has(r.status)){
    const plan=pending
    $('save-plan').onclick=async()=>{try{await saveEntry(plan);report('План сохранён на этом устройстве.')}catch(e){report(e.message)}}
    for(const [id,method] of [['memo-png','downloadMemo'],['memo-print','printMemo']])$(id).onclick=async()=>{try{const memo=await import('../offline/memo.js');await memo[method](plan)}catch(e){report(e.message)}}
   }
  }catch(e){pending=null;result.replaceChildren(notice(e.message))}
 }
 if(previous&&form.checkValidity())form.requestSubmit()
}
