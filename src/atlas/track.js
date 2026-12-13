const MAX_POINTS=60000;
const elements=(node,name)=>Array.from(node.getElementsByTagNameNS('*',name));
const text=(node,name)=>elements(node,name)[0]?.textContent.trim()??'';
const decimal=s=>s===null||s===''||!/^[-+]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][-+]?\d+)?$/.test(s.trim())?NaN:Number(s);
function point(lat,lon,ele){
 if(!Number.isFinite(lat)||Math.abs(lat)>90||!Number.isFinite(lon)||Math.abs(lon)>180)throw Error('В треке есть неверные координаты.');
 return {lat,lon,ele:Number.isFinite(ele)?ele:null};
}
export function parseTrack(xml,Parser=globalThis.DOMParser){
 if(typeof xml!=='string'||!xml.trim()||xml.length>3*1024*1024||/<!\s*(DOCTYPE|ENTITY)/i.test(xml))throw Error('Выбери обычный GPX или KML до 3 МБ, без внешних объявлений XML.');
 const doc=new Parser().parseFromString(xml,'application/xml');
 if(elements(doc,'parsererror').length)throw Error('Не удалось разобрать XML. Проверь файл.');
 const name=doc.documentElement?.localName.toLowerCase();let list;
 if(name==='gpx'){
  const read=(node,key)=>elements(node,key).map(p=>point(decimal(p.getAttribute('lat')),decimal(p.getAttribute('lon')),decimal(text(p,'ele'))));
  list=[...elements(doc,'trkseg').map(s=>read(s,'trkpt')),...elements(doc,'rte').map(s=>read(s,'rtept'))];
 }else if(name==='kml'){
  list=elements(doc,'LineString').map(s=>{
   const coords=text(s,'coordinates');return coords?coords.split(/\s+/).map(token=>{
    const [lo,la,el]=token.split(',');return point(decimal(la??''),decimal(lo??''),decimal(el??''));
   }):[];
  });
 }else throw Error('Поддерживаются GPX и KML с линиями маршрута.');
 const segments=list.filter(s=>s.length>=2);
 if(!segments.length)throw Error('Не найдено линии хотя бы из двух точек.');
 if(segments.reduce((n,s)=>n+s.length,0)>MAX_POINTS)throw Error('Трек содержит больше 60 000 точек. Упрости его и загрузи заново.');
 return segments;
}
const r=Math.PI/180;
function segmentDistance(a,b){
 const x=Math.sin((b.lat-a.lat)*r/2)**2+Math.cos(a.lat*r)*Math.cos(b.lat*r)*Math.sin((b.lon-a.lon)*r/2)**2;
 return 6371*2*Math.asin(Math.sqrt(Math.max(0,Math.min(1,x))));
}
export function analyzeTrack(segments){
 let km=0,up=0,down=0,known=true,points=0;
 const data=segments.map(s=>s.map((p,i)=>{
  points++;
  if(p.ele===null)known=false;
  if(i){
   const prev=s[i-1];km+=segmentDistance(prev,p);
   if(p.ele!==null&&prev.ele!==null){const diff=p.ele-prev.ele;up+=Math.max(diff,0);down+=Math.max(-diff,0);}
  }
  return {...p,km};
 }));
 return {km,up:known?up:null,down:known?down:null,points,segments:data};
}
export function makeExport(segments,format){
 if(format==='gpx')return '<?xml version="1.0" encoding="UTF-8"?><gpx version="1.1" creator="Vysota" xmlns="http://www.topografix.com/GPX/1/1"><trk><name>Трек Высоты</name>'+segments.map(s=>'<trkseg>'+s.map(p=>'<trkpt lat="'+p.lat+'" lon="'+p.lon+'">'+(p.ele===null?'':'<ele>'+p.ele+'</ele>')+'</trkpt>').join('')+'</trkseg>').join('')+'</trk></gpx>';
 if(format==='kml')return '<?xml version="1.0" encoding="UTF-8"?><kml xmlns="http://www.opengis.net/kml/2.2"><Document>'+segments.map((s,i)=>'<Placemark><name>Участок '+(i+1)+'</name><LineString><coordinates>'+s.map(p=>p.lon+','+p.lat+(p.ele===null?'':','+p.ele)).join(' ')+'</coordinates></LineString></Placemark>').join('')+'</Document></kml>';
 throw Error('Неизвестный формат.');
}
