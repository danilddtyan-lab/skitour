// Only explicit saves are durable. A failed persistent write never reports success.
import {validateTrack} from '../geo/geometry.js'
const DB='vysota-local-v2'
const ID=/^[a-z0-9-]{5,64}$/i
export const makeID=()=>globalThis.crypto?.randomUUID?.() || Date.now().toString(36)+'-'+Math.random().toString(36).slice(2)
const err=()=>new Error('Браузер не дал сохранить данные. Скачай файлы перед выходом.')
export function pref(key,fallback,valid=()=>true) {
 try {
  const item=localStorage.getItem(DB+':'+key)
  if(!item)return fallback
  const value=JSON.parse(item)
  if(!valid(value))throw Error()
  return value
 } catch {return fallback}
}
export function setPref(key,value){
 try{localStorage.setItem(DB+':'+key,JSON.stringify(value));return true}catch{return false}
}
export const stars=()=>pref('stars',[],s=>Array.isArray(s)&&s.every(v=>typeof v==='string'))
export const profile=()=>pref('profile',{},p=>p&&typeof p==='object'&&!Array.isArray(p))
export function validateEntry(e){
 if(!e || e.v!==2 || !ID.test(e.id) || typeof e.name!=='string' || e.name.length>185 ||
    !Number.isFinite(Date.parse(e.createdAt)) || !['plan','track'].includes(e.type))throw Error('Повреждённая запись')
 if(e.track)validateTrack(e.track)
 if(e.type==='track'&&!e.track)throw Error('Нет линии')
 if(e.type==='plan'){
  const o=e.options,r=e.result
  const isMin=n=>Number.isInteger(n)&&n>=0&&n<1440
  if(!o||!r||!['ok','tight'].includes(r.status)||!/^\d{4}-\d{2}-\d{2}$/.test(o.date)||
    new Date(o.date).toISOString().slice(0,10)!==o.date||![r.turn,r.arrival,r.summit,r.finish,r.ascentStart,r.depart,o.start,o.deadline,o.sunset].every(isMin)||
    r.turn-r.summit!==r.slack||r.slack<0||![o.inbound,o.outbound,r.inbound,r.outbound].every(legs=>Array.isArray(legs)&&legs.length<=5&&legs.every(leg=>leg&&['car','taxi','walk','minibus','bus'].includes(leg.mode)&&isMin(leg.minutes)&&(leg.departures==null||(Array.isArray(leg.departures)&&leg.departures.every(isMin))))))throw Error('Проверь план заново')
 }
 return e
}
function database(){
 return new Promise((resolve,reject)=>{
  let q
  try{q=indexedDB.open(DB,1)}catch{return reject(err())}
  q.onupgradeneeded=()=>q.result.createObjectStore('items',{keyPath:'id'})
  q.onsuccess=()=>resolve(q.result)
  q.onblocked=q.onerror=()=>reject(err())
 })
}
async function run(method,arg){
 const db=await database()
 try{
  return await new Promise((resolve,reject)=>{
   const tx=db.transaction('items',method.startsWith('get')?'readonly':'readwrite')
   const req=tx.objectStore('items')[method](...(arg===undefined?[]:[arg]))
   tx.oncomplete=()=>resolve(req.result)
   tx.onabort=tx.onerror=()=>reject(err())
  })
 } finally {db.close()}
}
export async function saveEntry(entry) {
 const record=validateEntry({...entry,v:2,id:entry.id||makeID(),createdAt:entry.createdAt||new Date().toISOString()})
 await run('put',record)
 return record
}
export const removeEntry=id=>run('delete',id)
export async function getEntry(id){
 if(!ID.test(id))throw Error('Неверная ссылка на сохранённую запись.')
 const e=await run('get',id)
 if(!e)throw Error('На этом устройстве нет такой записи.')
 return validateEntry(e)
}
export async function loadEntries(){
 const items=[],broken=[]
 let failed=false
 try{
  for(const item of await run('getAll')){
   try{items.push(validateEntry(item))}catch{if(typeof item?.id==='string')broken.push(item.id)}
  }
 }catch{failed=true}
 return {items:items.sort((a,b)=>b.createdAt.localeCompare(a.createdAt)),broken,failed}
}
export function legacyPlan(){
 try{
  const p=JSON.parse(localStorage.getItem('vysota-plan-v1'))
  if(['yes','tight'].includes(p?.state)&&/^\d{4}-\d{2}-\d{2}$/.test(p.date)&&[p.start,p.turn,p.departure,p.arrival,p.margin].every(v=>Number.isInteger(v)&&v>=0&&v<1440))return p
 }catch{}
 return null
}
export function changesSince(plan,areas,today){
 const changed=[]
 if(plan.options.date<today)changed.push('Дата выезда прошла. Для повторения выбери новую дату.')
 const area=areas.find(a=>a.id===plan.area)
 if(plan.area&&!area)changed.push('Район снят с показа. Проверь доступ заново.')
 if(area&&plan.revision!==JSON.stringify(area)){
  let before={}
  try{before=JSON.parse(plan.revision)}catch{}
  const fields=[['access','подъезд'],['returnInfo','дорога обратно'],['limitations','правила доступа'],['checkedAt','дата проверки'],['pointName','ориентир'],['lat','широта'],['lon','долгота'],['sources','источники'],['missing','неизвестные данные'],['status','статус']]
  const list=fields.filter(([key])=>JSON.stringify(before[key])!==JSON.stringify(area[key])).map(([,label])=>label)
  changed.push('В карточке района изменились '+(list.join(', ')||'сведения о районе')+'. Сверь их перед повторным выездом.')
 }
 if([...plan.options.inbound,...plan.options.outbound].some(leg=>leg.checkedAt&&Date.parse(today)-Date.parse(leg.checkedAt)>=25*86400000))changed.push('Проверке дороги уже 25 дней или больше. Уточни рейсы и время в пути.')
 return changed
}
