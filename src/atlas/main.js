import './track-ui.js';
import './style.css';
import { calculate, hhmm } from './plan.js';
const $=s=>document.querySelector(s);
const form=$('#tripform'), out=$('#result');
const labels={yes:'Сходится по времени',tight:'Впритык',no:'Не сходится',unknown:'Недостаточно данных'};
let active=null;
const n=(tag,t,cls)=>{const e=document.createElement(tag);if(t!==undefined)e.textContent=t;if(cls)e.className=cls;return e;};
const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Bishkek',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
form.elements.date.value=today;
form.elements.mode.addEventListener('change',()=>{
 const fixed=form.elements.mode.value==='scheduled';
 $('#depart-label').hidden=!fixed;
 form.elements.departure.required=fixed;form.elements.departure.disabled=!fixed;
});
const numeric=['home','walk','upKm','upM','downKm','downM','change','reserve','lightReserve','upRate','downRate'];
const canSave=p=>['yes','tight'].includes(p?.state);
form.addEventListener('submit',e=>{
 e.preventDefault();
 const values=Object.fromEntries(new FormData(form));
 for(const k of numeric)values[k]=values[k]===''?null:Number(values[k]);
 active={...calculate(values),date:values.date,mode:values.mode};
 render(active);
});
function render(p){
 const nodes=[n('strong',labels[p.state])];
 if(p.turn!==undefined&&p.turn>=0&&p.turn<1440)nodes.push(n('p',hhmm(p.turn),'plan-time'),n('p','Расчётный предел разворота · ограничивает '+p.by+'.'));
 if(p.reason)nodes.push(n('p',p.reason));
 if(p.departure!==undefined){
  const list=n('ul',undefined,'timeline');
  for(const [value,desc] of [[p.start,'Начало подъёма'],[p.finishUp,'Расчётный конец подъёма'],[p.departure,p.mode==='flex'?'Подача машины не позже':'Отправление'],[p.arrival,'Вернуться к исходной точке']]){
   const li=n('li');li.append(n('time',hhmm(value)),n('span',desc));list.append(li);
  }
  nodes.push(list,n('p',p.margin>=0?'Запас до разворота: '+p.margin+' мин.':'Не хватает '+Math.abs(p.margin)+' мин.'));
 }
 out.replaceChildren(...nodes);
 $('#save').hidden=$('#download').hidden=!canSave(p);
 $('#save-status').textContent='';
}
const key='vysota-plan-v1';
function readSaved(){
 try{const raw=JSON.parse(localStorage.getItem(key));if(!canSave(raw)||!/^\d{4}-\d{2}-\d{2}$/.test(raw.date)||![raw.start,raw.turn,raw.departure,raw.arrival,raw.margin].every(Number.isInteger))return null;return raw;}catch{return null;}
}
function showSaved(){
 const p=readSaved();
 $('#saved-content').replaceChildren(n('p',p?p.date+' · разворот '+hhmm(p.turn)+' · домой '+hhmm(p.arrival):'Сохранённых планов нет.'));
 $('#saved-download').hidden=$('#saved-clear').hidden=!p;
}
function download(p){
 if(!canSave(p))return;
 const lines=['ВЫСОТА · ПЛАН СКИТУРА',p.date+' · Бишкек (UTC+06:00)','Начало подъёма: '+hhmm(p.start),'Расчётный предел разворота: '+hhmm(p.turn),'Отправление / машина не позже: '+hhmm(p.departure),'Возвращение: '+hhmm(p.arrival),'Запас до разворота: '+p.margin+' мин.','','Времена вводились вручную. Перепроверь транспорт и условия. Расчёт не оценивает риск.'];
 const url=URL.createObjectURL(new Blob([lines.join('\n')+'\n'],{type:'text/plain;charset=utf-8'}));
 const a=n('a');a.href=url;a.download='vysota-'+p.date+'.txt';a.click();setTimeout(()=>URL.revokeObjectURL(url),1500);
}
$('#save').addEventListener('click',()=>{if(!canSave(active))return;try{localStorage.setItem(key,JSON.stringify(active));$('#save-status').textContent='План сохранён в этом браузере.';showSaved();}catch{$('#save-status').textContent='Хранилище недоступно. Скачай памятку вместо сохранения.';}});
$('#download').addEventListener('click',()=>download(active));
$('#saved-download').addEventListener('click',()=>download(readSaved()));
$('#saved-clear').addEventListener('click',()=>{try{localStorage.removeItem(key);showSaved();}catch{$('#saved-content').textContent='Не удалось удалить план из хранилища.';}});
showSaved();
const regions=[
 {name:'Политех',lat:42.6398,lon:74.5052,point:'https://www.openstreetmap.org/way/1233994798'},
 {name:'Кашка-Суу',lat:42.637747,lon:74.521379,point:'https://kyrgyzmap.com/place/kashka-suu-ski/'},
 {name:'Чункурчак',lat:42.63937,lon:74.62884,point:'https://www.openstreetmap.org/node/4963602737'},
];
const pins=[],cards=[];
function selectRegion(i,scroll){
 for(let j=0;j<regions.length;j++){pins[j].setAttribute('aria-pressed',String(i===j));cards[j].hidden=i!==j;}
 if(scroll&&matchMedia('(max-width:720px)').matches)document.querySelector('#area-'+i).scrollIntoView({block:'nearest'});
}
for(const [i,r] of regions.entries()){
 const pin=n('button',String(i+1),'pin');pin.type='button';pin.style.left=((r.lon-74.47)/.19*100)+'%';pin.style.top=(63+i%2*12)+'%';pin.setAttribute('aria-label',r.name);pin.setAttribute('aria-controls','area-'+i);
 pin.addEventListener('click',()=>selectRegion(i,true));$('#pins').append(pin);pins.push(pin);
 const row=n('article',undefined,'area'),button=n('button',(i+1)+'. '+r.name),card=n('div');
 card.id='area-'+i;button.type='button';button.setAttribute('aria-controls',card.id);button.addEventListener('click',()=>selectRegion(i,false));
 const a=n('a','Источник точки ↗');a.href=r.point;
 card.append(n('p','Точка базы: '+r.lat.toFixed(4)+'°, '+r.lon.toFixed(4)+'°.'),n('p','Скитурный трек, доступ и обратный транспорт не подтверждены.'),a);
 row.append(button,card);$('#areas').append(row);cards.push(card);
}
selectRegion(2,false);
if(new URLSearchParams(location.search).get('fps')==='1')location.replace('/tour/'+location.search);
if(import.meta.env.PROD&&'serviceWorker' in navigator){
 navigator.serviceWorker.register('/offline.js').then(()=>navigator.serviceWorker.ready).then(()=>{
  $('#offline-status').textContent='Эта страница сохранена для работы без сети. Сделай отдельную памятку на случай очистки данных браузера.';
 }).catch(()=>{});
}
