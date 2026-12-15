import areas from '../data/routes/areas.json' with {type:'json'}
import {esc, today, formatDate, download, notice} from './ui/shared.js'
import {stars, setPref, loadEntries, removeEntry, profile, changesSince, legacyPlan} from './offline/store.js'

const app=document.querySelector('#app'), main=document.querySelector('main')
const query=new URLSearchParams(location.search)
const area=areas.find(a=>a.id===query.get('area'))
const places=areas.map(a=>({...a, href:'/routes/'+a.id+'/'}))
const page=main?.dataset.page
const connection=document.querySelector('#connection')
function updateOnline(){if(connection) connection.hidden=navigator.onLine}
addEventListener('online',updateOnline)
addEventListener('offline',updateOnline)
updateOnline()
const toast=document.querySelector('#toast')
function report(text){toast.textContent=text;toast.hidden=false}
function marks(){
 const list=stars()
 document.querySelectorAll('[data-star]').forEach(button=>{
  const state=list.includes(button.dataset.star)
  button.setAttribute('aria-pressed',String(state))
  button.setAttribute('aria-label',state?'Убрать из сохранённого':'Сохранить район')
 })
 const dot=document.querySelector('.saved-nav i')
 if(dot)dot.hidden=!list.length
}
marks()
document.addEventListener('click', event=>{
 const button=event.target.closest('[data-star]')
 if(!button)return
 const id=button.dataset.star,list=stars()
 if(!areas.some(a=>a.id===id))return
 const selected=list.includes(id)
 if(!setPref('stars',selected?list.filter(x=>x!==id):[...list,id])) return report('Браузер не дал сохранить отметку.')
 marks()
 report(selected?'Отметка удалена.':'Район сохранён.')
 if(page==='saved')showSaved().catch(showError)
})
function showError(error){if(app){app.removeAttribute('aria-busy');app.replaceChildren(notice(error.message||'Не удалось открыть раздел.'), Object.assign(document.createElement('a'), {href:'/',textContent:'На главную'}))}}
function showFilters(){
 const input=document.querySelector('#search'), status=document.querySelector('#status')
 const empty=document.querySelector('#empty-list')
 if(!input)return
 const update=()=>{
  const term=input.value.trim().toLocaleLowerCase('ru')
  let count=0
  for(const card of document.querySelectorAll('[data-area]')){
   const item=areas.find(x=>x.id===card.dataset.area)
   card.hidden=!!((status.value&&status.value!==item.status) || ![item.name,item.district,item.summary].join(' ').toLocaleLowerCase('ru').includes(term))
   if(!card.hidden)count++
  }
  empty.hidden=!!count
 }
 input.oninput=update;status.onchange=update
 document.querySelector('#clear-search').onclick=()=>{input.value='';status.value='';update();input.focus()}
}
async function showSaved(){
 const {items,broken,failed}=await loadEntries()
 const ids=stars()
 const legacy=legacyPlan()
 const link=r=>r.type==='plan'?'/planner/?saved='+r.id:'/track/?saved='+r.id
 app.innerHTML=`<h1>Сохранённое</h1><p class="lede">Данные остаются в этом браузере. Возьми отдельную копию важных планов и треков.</p>
 <section class="block"><h2>Планы и треки</h2>${failed?'<p class="notice">Хранилище браузера недоступно.</p>':''}${items.length?'':'<p>Пока нет сохранённых записей.</p>'}
 ${items.map(r=>`<article class="slab"><h3><a class="link" href="${link(r)}">${esc(r.name)}</a></h3><p>${r.type==='plan'?formatDate(r.options.date,true):'Личный трек'}</p>
 ${r.type==='plan'?changesSince(r,areas,today()).map(s=>'<p>'+esc(s)+'</p>').join(''):''}<button type="button" class="link" data-remove="${esc(r.id)}">Удалить</button></article>`).join('')}
 ${broken.length?'<p class="notice">Некоторые записи повреждены и не открываются.</p>':''}
 ${legacy?'<p class="notice">Есть план из предыдущей версии. Доступна копия расчёта в JSON.</p><button id="legacy-download" class="btn light">Скачать прежний план</button>':''}</section>
 <section class="block"><h2>Районы</h2>${areas.filter(a=>ids.includes(a.id)).map(a=>`<div class="info-line"><a class="link" href="/routes/${a.id}/">${esc(a.name)}</a><button data-star="${a.id}" class="link">Убрать</button></div>`).join('')||'<p>Районы пока не добавлены.</p>'}</section>`
 marks()
 app.querySelector('#legacy-download')?.addEventListener('click',()=>download('vysota-legacy-plan.json',JSON.stringify(legacy,null,2),'application/json'))
 app.querySelectorAll('[data-remove]').forEach(button=>button.onclick=async()=>{
  if(!confirm('Удалить эту запись с устройства?'))return
  try{await removeEntry(button.dataset.remove);await showSaved();report('Запись удалена.')}catch(e){report(e.message)}
 })
}
function showProfile(){
 const values=profile()
 app.innerHTML=`<h1>Мой профиль</h1><p class="lede">Личные параметры для планировщика. Без аккаунта и передачи данных.</p><form id="local-profile" class="slab form-grid"><label>Темп подъёма<input name="upRate" type="number" min="0.5" max="40" step="0.1" value="${esc(values.upRate??4)}" required></label><label>Темп спуска<input name="downRate" type="number" min="0.5" max="80" step="0.1" value="${esc(values.downRate??10)}" required></label><label>Личный предел за день, км<input name="maxKm" type="number" min="0.1" max="200" step="0.1" value="${esc(values.maxKm??'')}"></label><label>Личный предел набора, м<input name="maxGain" type="number" min="0" max="10000" value="${esc(values.maxGain??'')}"></label><p class="muted">Условный темп: километры плюс сотни метров перепада за час движения. Личные пределы не оценивают состояние склона.</p><div class="actions"><button class="btn">Сохранить настройки</button><button id="reset-profile" class="btn light" type="button">Сбросить</button></div></form>`
 const form=app.querySelector('form')
 form.onsubmit=e=>{e.preventDefault();const values=Object.fromEntries([...new FormData(form)].filter(([,v])=>v!=='').map(([k,v])=>[k,Number(v)]));report(setPref('profile',values)?'Настройки сохранены.':'Сохранить настройки не удалось.')}
 app.querySelector('#reset-profile').onclick=()=>{if(setPref('profile',{})){showProfile();report('Личные настройки сброшены.')}else report('Сбросить настройки не удалось.')}
}
async function mount(){
 const quick=document.querySelector('#quick')
 if(quick){
  const date=quick.elements.date, pretty=document.querySelector('#pretty-date')
  date.value=today()
  const refresh=()=>{pretty.textContent=date.value?new Intl.DateTimeFormat('ru-RU',{day:'numeric',month:'long',timeZone:'Asia/Bishkek'}).format(new Date(date.value+'T12:00:00Z')):'Выбери дату'}
  refresh();date.onchange=refresh
 }
 if(page==='routes'){
  showFilters()
  const target=document.querySelector('#area-map')
  if(target){const {mountMap}=await import('./geo/index.js');mountMap(target,{places:places.filter(a=>a.id===main.dataset.id),activeId:main.dataset.id})}
 }
 if(!app)return
 if(page==='planner'){const {mountPlanner}=await import('./ui/plan-page.js');await mountPlanner(app,{areas,area,query,report:notice})}
 if(page==='map'){
  app.innerHTML='<h1>Карта скитура</h1><p class="lede">Ориентиры районов, не линии спуска. Схема доступна без сети; внешние подложки можно включить вручную.</p><div id="atlas-map"></div><div class="block"><h2>Районы</h2>'+places.map(a=>`<a class="btn light" href="${a.href}">${esc(a.name)}</a> `).join('')+'</div>'
  const {mountMap}=await import('./geo/index.js')
  mountMap(app.querySelector('#atlas-map'),{places,activeId:area?.id})
 }
 if(page==='track'){const {mountTrackPage}=await import('./ui/track-page.js');await mountTrackPage(app,{query,report:notice,area})}
 if(page==='gear'||page==='guide'){const {mountLearn}=await import('./content/learn.js');mountLearn(app,page)}
 if(page==='journal'){const {mountClub}=await import('./extra/club.js');mountClub(app,page,areas)}
 if(page==='conditions'){const {mountConditions}=await import('./ui/conditions.js');mountConditions(app,areas,area?.id);if(location.hash==='#alerts')app.querySelector('#alerts')?.scrollIntoView()}
 if(page==='saved')await showSaved()
 if(page==='profile')showProfile()
 app.removeAttribute('aria-busy')
}
mount().catch(showError)
if(import.meta.env.PROD && 'serviceWorker' in navigator){
 const sw=navigator.serviceWorker
 sw.register('/offline.js').then(()=>sw.ready).then(registration=>{
  // A navigation started during installation can commit after the activation claim.
  // Reclaim that page without reloading or discarding unsaved form fields.
  if(!sw.controller)registration.active?.postMessage({type:'vysota:claim'})
 }).catch(()=>{document.documentElement.dataset.offline='unavailable'})
}
