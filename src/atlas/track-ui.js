import { parseTrack, analyzeTrack, makeExport } from './track.js';
const root=document.querySelector('#track-tool');
const file=root.querySelector('[type=file]'), state=root.querySelector('[role=status]'), body=root.querySelector('[data-track-body]'), slider=root.querySelector('[type=range]'), cursor=root.querySelector('[data-track-cursor]');
const num=new Intl.NumberFormat('ru',{maximumFractionDigits:2});
const ns='http://www.w3.org/2000/svg';
let track=null,coords=[],focusDot=null;
function svg(tag,attrs={}){
 const elem=document.createElementNS(ns,tag);
 for(const [k,v] of Object.entries(attrs))elem.setAttribute(k,v);return elem;
}
function draw(target,segments,x,y){
 const box=root.querySelector(target);
 box.replaceChildren();
 for(const seg of segments){
  const skip=Math.max(1,Math.ceil(track.points/2500));
  const points=seg.filter((p,i)=>i%skip===0||i===seg.length-1).map(p=>x(p).toFixed(1)+','+y(p).toFixed(1)).join(' ');
  box.append(svg('polyline',{points,fill:'none',stroke:'#973d25','stroke-width':2.2,'stroke-linejoin':'round','stroke-linecap':'round','vector-effect':'non-scaling-stroke'}));
 }
 const dot=svg('circle',{r:4,fill:'#182b28'});box.append(dot);return dot;
}
function updateCursor(){
 const p=coords[Number(slider.value)];
 if(!p||!focusDot)return;
 focusDot.setAttribute('cx',p.x);focusDot.setAttribute('cy',p.y);
 const pd=root.querySelector('[data-profile] circle');
 if(pd){pd.setAttribute('cx',p.px);pd.setAttribute('cy',p.py);}
 cursor.textContent=num.format(p.km)+' км · '+(p.ele===null?'высота неизвестна':num.format(p.ele)+' м')+' · '+p.lat.toFixed(5)+', '+p.lon.toFixed(5);
 slider.setAttribute('aria-valuetext',cursor.textContent);
}
slider.addEventListener('input',updateCursor);
root.querySelector('[data-profile]').addEventListener('pointerdown',e=>{
 if(!track||track.up===null)return;
 const rect=e.currentTarget.getBoundingClientRect(),fraction=Math.max(0,Math.min(1,((e.clientX-rect.left)/rect.width*420-16)/388));
 let i=0,j=coords.length-1;while(i<j){const mid=(i+j)>>1;if(coords[mid].km<track.km*fraction)i=mid+1;else j=mid;}slider.value=i;updateCursor();
});
function show(data){
 track=data;const flat=data.segments.flat();let minX=Infinity,maxX=-Infinity,minY=Infinity,maxY=-Infinity,minE=Infinity,maxE=-Infinity;
 for(const p of flat){minX=Math.min(minX,p.lon);maxX=Math.max(maxX,p.lon);minY=Math.min(minY,p.lat);maxY=Math.max(maxY,p.lat);if(p.ele!==null){minE=Math.min(minE,p.ele);maxE=Math.max(maxE,p.ele);}}
 const ratio=Math.max(.01,Math.cos((minY+maxY)*Math.PI/360));
 const scale=Math.min(388/Math.max(1e-8,(maxX-minX)*ratio),142/Math.max(1e-8,maxY-minY));
 const x=p=>210+(p.lon-(minX+maxX)/2)*ratio*scale, y=p=>88+((minY+maxY)/2-p.lat)*scale;
 const px=p=>16+(data.km?p.km/data.km:0)*388,py=p=>158-(maxE>minE?(p.ele-minE)/(maxE-minE)*142:71);
 coords=flat.map(p=>({...p,x:x(p),y:y(p),px:px(p),py:data.up===null?0:py(p)}));
 focusDot=draw('[data-track-map]',data.segments,x,y);
 const profile=root.querySelector('[data-profile]');
 profile.hidden=data.up===null;
 if(data.up!==null)draw('[data-profile]',data.segments,px,py);else profile.replaceChildren();
 state.textContent=num.format(data.km)+' км · '+(data.up===null?'набор и сброс неизвестны':('+'+Math.round(data.up)+' м / −'+Math.round(data.down)+' м'))+' · '+data.segments.length+' уч.';
 slider.max=String(coords.length-1);slider.value='0';body.hidden=false;updateCursor();
}
let readId=0;
file.addEventListener('change',async()=>{
 const id=++readId, f=file.files?.[0];
 if(!f)return;
 body.hidden=true;track=null;state.textContent='Читаю файл на устройстве…';
 try{
  if(f.size>3*1024*1024)throw Error('Размер файла превышает 3 МБ.');
  const xml=await f.text();
  if(id===readId)show(analyzeTrack(parseTrack(xml)));
 }catch(e){if(id===readId)state.textContent=e instanceof Error?e.message:'Не удалось прочитать файл.';}
});
for(const b of root.querySelectorAll('[data-export]'))b.addEventListener('click',()=>{
 if(!track)return;const format=b.dataset.export;
 const url=URL.createObjectURL(new Blob([makeExport(track.segments,format)],{type:'application/xml'}));
 const a=document.createElement('a');a.href=url;a.download='vysota-track.'+format;a.click();setTimeout(()=>URL.revokeObjectURL(url),1500);
});
root.querySelector('[data-clear-track]').addEventListener('click',()=>{readId++;file.value='';track=null;coords=[];focusDot=null;body.hidden=true;state.textContent='Трек удалён из этой страницы.';file.focus();});
