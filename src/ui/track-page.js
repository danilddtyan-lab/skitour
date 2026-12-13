import {readTrack,exportTrack,mountMap,mountSegments,mountExportHelp,splitTrack,metrics} from '../geo/index.js'
import {download} from './shared.js'
import {saveEntry,getEntry} from '../offline/store.js'

export async function mountTrackPage(root,{query,report,area}){
 root.innerHTML=`<h1>Мой трек</h1><p class="lede">Открой GPX или KML, чтобы изучить линию и высоты. Файл не загружается на сервер.</p>
 <label class="slab">Выбрать файл <input id="file-track" type="file" accept=".gpx,.kml"></label><p id="track-status" role="status"></p>
 <div id="track-tools" hidden><h2 id="track-name"></h2><p id="track-metrics"></p><div class="actions"><button id="keep-track" class="btn">Сохранить на устройстве</button><button id="gpx" class="btn light">Скачать GPX</button><button id="kml" class="btn light">Скачать KML</button><a id="plan-track" class="btn light" hidden>Открыть в планировщике</a></div>
 <details id="split-panel"><summary>Указать точку разворота</summary><label>Номер точки <input type="number" min="2" value="2" id="split-at"></label><button id="split-track" class="btn light">Разделить на подъём и спуск</button><p>Используй только точку, где действительно начался спуск. Продолжение линии не достраивается.</p></details></div><div id="track-map"></div><div id="track-help"></div>`
 const $=key=>root.querySelector('#'+key),map=$('track-map'), status=$('track-status')
 let track=null, release, currentId, generation=0
 const fmt=new Intl.NumberFormat('ru-KG',{maximumFractionDigits:2})
 const info=t=>{
  const up=metrics(t.up),down=t.down?.length?metrics(t.down):null
  return fmt.format(up.km+(down?.km??0))+' км · '+(up.gain==null||(down&&down.gain==null)?'набор и сброс неизвестны':'набор '+fmt.format(up.gain+(down?.gain??0))+' м, сброс '+fmt.format(up.loss+(down?.loss??0))+' м')
 }
 function clear(){release?.();release=null;track=null;currentId=null;map.replaceChildren();$('track-tools').hidden=true;$('plan-track').hidden=true}
 function show(t,id){
  clear();track=t;currentId=id
  $('track-name').textContent=t.name
  $('track-metrics').textContent=info(t)
  $('track-tools').hidden=false
  $('split-panel').hidden=!!t.down?.length||t.up.length<3
  $('split-at').max=t.up.length-1
  const compatible=t.down?.length && metrics(t.up).gain!=null && metrics(t.down).loss!=null
  $('plan-track').hidden=!id||!compatible
  if(id&&compatible)$('plan-track').href='/planner/?track='+encodeURIComponent(id)+(area?'&area='+area.id:'')
  release=mountMap(map,{track:t})
 }
 mountExportHelp($('track-help'))
 const saved=query.get('saved')
 if(saved){
  try{const record=await getEntry(saved);if(record.type!=='track')throw Error('Это не сохранённый трек.');show(record.track,record.id)}
  catch(e){status.textContent=e.message}
 }
 $('file-track').onchange=async e=>{
  const file=e.target.files[0]
  if(!file)return
  const thisRead=++generation
  clear();status.textContent='Читаем файл на устройстве…'
  try{const parsed=await readTrack(file);if(generation!==thisRead)return;show(parsed);status.textContent='Файл разобран.'}
  catch(e){if(generation!==thisRead)return;if(e.code==='SEPARATE_LINES'){release=mountSegments(map,e,t=>{show(t);status.textContent='Открыт отдельный участок.'});status.textContent=''}else status.textContent=e.message}
 }
 $('split-track').onclick=()=>{
  try{const t=splitTrack(track,Number($('split-at').value)-1);show(t);status.textContent='Линия разделена в выбранной точке.'}catch(e){status.textContent=e.message}
 }
 $('keep-track').onclick=async()=>{
  if(!track)return
  const previous=track
  try{
   const entry=await saveEntry({id:currentId,name:track.name,type:'track',track})
   if(previous!==track)return
   show(track,entry.id);report('Трек сохранён на этом устройстве.')
  }catch(e){status.textContent=e.message}
 }
 for(const kind of ['gpx','kml'])$(kind).onclick=()=>{
  try{download('vysota-track.'+kind,exportTrack(track,kind),kind==='gpx'?'application/gpx+xml':'application/vnd.google-earth.kml+xml')}
  catch(e){status.textContent=e.message}
 }
}
