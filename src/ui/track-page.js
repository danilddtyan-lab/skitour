import {readTrack, exportTrack, exportSegments, mountMap, mountSegments, mountExportHelp, metrics, pointsOf} from '../geo/index.js'
import {marked, markTurn, reviewLine, unmark, sampleStats, extraClimb} from '../geo/turn.js'
import {download, icon} from './shared.js'
import {saveEntry, getEntry} from '../offline/store.js'
import './track-page.css'

const fmt = new Intl.NumberFormat('ru-KG',{maximumFractionDigits:2})
const number = n => fmt.format(n)
const hintText = {
  peak:'Выбрана самая высокая точка. Проверь, здесь ли начался спуск.',
  joint:'Здесь стыкуются две линии. Проверь, здесь ли начался спуск.',
  legacy:'В старой записи разворот мог выбрать сайт. Проверь точку.',
  previous:'Это прежний разворот. Выбери новую точку.'
}

function summary(t) {
  const total = metrics(pointsOf(t))
  return number(total.km)+' км, '+(total.gain == null ? 'набор и сброс неизвестны'
    : 'набор '+number(total.gain)+' м, сброс '+number(total.loss)+' м')
}

function part(km, metres, up) {
  return number(km)+' км, '+(metres == null ? 'перепад неизвестен' : (up?'+':'−')+number(metres)+' м')
}

function trackFile(track, format, section) {
  if (marked(track)) return exportTrack(track,format,section)
  // No summit waypoint or ascent/descent labels in an unconfirmed export.
  const {name, up, marks, hint} = track
  const i = hint?.index
  const lines = hint?.source === 'joint' && Number.isInteger(i) && i > 0 && i < up.length-1
    ? [up.slice(0,i+1),up.slice(i)] : [up]
  return exportSegments({name, lines, marks}, format)
}

export async function mountTrackPage(root,{query,report,area}) {
  root.innerHTML=`<div class="track-intro">
    <div><h1>Мой трек</h1>
      <p class="lede">Отметь, где начался спуск. Файл останется на устройстве.</p>
    </div>
    <label class="btn track-file"><span id="file-label">Открыть GPX или KML</span>
      <input id="file-track" type="file" accept=".gpx,.kml">
    </label>
  </div>
  <p id="track-status" role="status"></p>
  <div id="track-tools" hidden>
    <div aria-live="polite"><h2 id="track-name"></h2><p id="track-metrics"></p></div>
    <button type="button" id="jump-controls" class="link" aria-controls="split-panel"></button>
  </div>
  <div id="track-grid"><div id="track-map"></div>
    <aside id="track-controls" hidden>
      <section class="slab" id="split-panel" tabindex="-1" aria-labelledby="turn-title">
        <h3 id="turn-title">Где был разворот?</h3>
        <p id="turn-hint"></p>
        <div id="turn-editor">
          <label for="split-at" id="turn-label"></label>
          <div class="sample-picker">
            <button type="button" id="split-prev" aria-label="Предыдущая точка">${icon('back')}</button>
            <input type="number" aria-describedby="turn-coords" min="2" step="1" inputmode="numeric" id="split-at" autocomplete="off" placeholder="№">
            <button type="button" id="split-next" aria-label="Следующая точка">${icon('arrow')}</button>
          </div>
        </div>
        <div id="turn-preview" aria-live="polite">
          <p id="turn-coords"></p>
          <div id="turn-parts" hidden>
            <p><b>Подъём</b><span id="turn-up"></span></p>
            <p><b>Спуск</b><span id="turn-down"></span></p>
          </div>
          <p id="climb-note" hidden></p>
        </div>
        <button type="button" id="split-track" class="btn hot">Подтвердить разворот</button>
        <button type="button" id="edit-turn" class="btn light">Изменить разворот</button>
        <button type="button" id="cancel-turn" class="link">Отменить изменение</button>
        <button type="button" id="clear-turn" class="link">Снять разметку</button>
      </section>
      <div id="track-actions">
        <p id="track-guide"></p>
        <button id="keep-track" class="btn">Сохранить на устройстве</button>
        <a id="plan-track" class="btn hot" hidden>Открыть в планировщике</a>
        <label id="export-choice">Что скачать<select id="track-part">
          <option value="all">Весь трек</option><option value="up">Только подъём</option><option value="down">Только спуск</option>
        </select></label>
        <div class="track-exports">
          <button id="gpx" class="btn light">Скачать GPX</button>
          <button id="kml" class="btn light">Скачать KML</button>
        </div>
      </div>
    </aside>
  </div><div id="track-help"></div>`

  const $=key=>root.querySelector('#'+key), map=$('track-map'), status=$('track-status'), input=$('split-at')
  let track=null, release, currentId, generation=0, undo, stats

  function clear() {
    release?.()
    release=null
    track=null
    currentId=null
    stats=null
    undo=null
    map.replaceChildren()
    $('track-tools').hidden=$('track-controls').hidden=$('plan-track').hidden=true
    $('plan-track').removeAttribute('href')
    $('file-label').textContent='Открыть GPX или KML'
    $('file-label').parentElement.classList.remove('light')
    status.textContent=''
  }

  function choose(index, locate=true) {
    const n=track.up.length
    const data=stats(index)
    if (!marked(track)) {
      const hint = track.hint
      const tip = index===hint?.index && Object.hasOwn(hintText,hint?.source) ? hintText[hint.source]+' ' : ''
      $('turn-hint').textContent=tip+'Выбери точку на карте, на профиле или по номеру.'
    }
    $('split-prev').disabled=!Number.isInteger(index) || index<=1
    $('split-next').disabled=Number.isInteger(index) && index>=n-2
    $('turn-parts').hidden=!data
    $('climb-note').textContent=extraClimb(data?.extraGain)
    $('climb-note').hidden=!$('climb-note').textContent
    $('split-track').disabled=!data
    if (!data) {
      const invalid=Boolean(input.value || input.validity.badInput)
      input.setAttribute('aria-invalid', String(invalid))
      $('turn-coords').textContent=invalid ? 'Укажи точку между стартом и финишем. Оба участка должны быть длиннее нуля.' :
        index===null ? 'Выбери точку на самой линии между стартом и финишем.' : ''
      return
    }
    input.removeAttribute('aria-invalid')
    const p=data.point
    $('turn-coords').textContent=p.lat.toFixed(5)+', '+p.lon.toFixed(5)+' / '+(p.ele==null?'высота неизвестна':number(p.ele)+' м')
    $('turn-up').textContent=part(data.upKm,data.gain,true)
    $('turn-down').textContent=part(data.downKm,data.loss,false)
    if (locate) release?.locateSample?.(index)
  }

  function selectSample(i,locate=false) {
    input.value=Number.isInteger(i) ? String(i+1) : ''
    choose(i, locate)
  }

  function show(t,id,original=null) {
    clear()
    track=reviewLine(t,Boolean(id))
    currentId=id
    undo=original
    const fixed=marked(track), points=pointsOf(track), canSplit=points.length>=3
    const n=points.length
    const hint=track.hint
    $('file-label').textContent='Открыть другой файл'
    $('file-label').parentElement.classList.add('light')
    $('track-name').textContent=track.name
    $('track-metrics').textContent=summary(track)
    $('track-tools').hidden=$('track-controls').hidden=false
    $('jump-controls').textContent=fixed ? 'К разметке' : canSplit ? 'Выбрать разворот' : 'К файлам'
    $('turn-title').textContent=fixed ? 'Разворот в точке № '+track.up.length : canSplit ? 'Где был разворот?' : 'Одна линия'
    $('turn-editor').hidden=$('split-track').hidden=fixed || !canSplit
    $('turn-preview').hidden=!canSplit
    $('turn-label').textContent=n===3 ? 'Номер точки (доступна только № 2)' : 'Номер точки (от 2 до '+(n-1)+')'
    input.max=n-1
    $('edit-turn').hidden=$('clear-turn').hidden=!fixed
    $('cancel-turn').hidden=!undo
    $('track-actions').hidden=!!undo
    $('export-choice').hidden=!fixed
    $('track-part').value='all'
    $('keep-track').textContent=fixed||!canSplit?'Сохранить на устройстве':'Сохранить без разметки'
    $('keep-track').hidden=Boolean(id)
    $('plan-track').hidden=!fixed || !id
    if (fixed && id) $('plan-track').href='/planner/?track='+encodeURIComponent(id)+(area?'&area='+area.id:'')
    if (fixed) $('turn-hint').textContent='Разворот отмечен вручную. Обе линии взяты из файла.'
    if (!canSplit) $('turn-hint').textContent='Для разметки нужны минимум три точки. В этой линии их две.'
    const incomplete=points.some(p=>p.ele==null)
    $('track-guide').textContent=fixed
      ? (id?'Планировщик возьмёт расстояния из трека.':'Сохрани разметку, чтобы рассчитать выезд.')+
        (incomplete?' В треке не хватает высот. Укажи перепады в планировщике.':'')
      : canSplit ? 'Для планировщика нужен отмеченный разворот.' : 'Линию можно сохранить и скачать.'
    stats=canSplit ? sampleStats(track) : null
    release=mountMap(map,{track,onSample:fixed||!canSplit?undefined:i=>selectSample(i)})
    if (canSplit) selectSample(fixed ? track.up.length-1 : hint?.index,!fixed)
  }

  function focusTurn() {
    $('split-panel').focus({preventScroll:true})
    $('split-panel').scrollIntoView({block:'start'})
  }
  $('jump-controls').onclick=focusTurn
  input.oninput=()=>choose(input.valueAsNumber-1)
  $('split-prev').onclick=()=>selectSample(Math.min(track.up.length-2,input.valueAsNumber-2),true)
  $('split-next').onclick=()=>selectSample(Math.max(1,input.valueAsNumber||1),true)
  $('split-track').onclick=()=>{
    try {
      show(markTurn(track,input.valueAsNumber-1))
      $('keep-track').focus()
    } catch(e) {report(e.message)}
  }
  $('edit-turn').onclick=()=>{
    show({...unmark(track),hint:{index:track.up.length-1,source:'previous'}},null,{track,id:currentId})
    input.focus()
  }
  $('cancel-turn').onclick=()=>{show(undo.track,undo.id);$('edit-turn').focus()}
  $('clear-turn').onclick=()=>{
    show(unmark(track))
    report('Разметка снята. Сохранённые копии не изменились.')
    focusTurn()
  }
  mountExportHelp($('track-help'))
  const saved=query.get('saved')
  if (saved) {
    try {
      const record=await getEntry(saved)
      if (!record.track) throw Error('В записи нет трека.')
      // When correcting a legacy plan, save a separate track, never overwrite the plan.
      if (record.type==='plan') show(reviewLine(record.track,true))
      else show(record.track,record.id)
    } catch(e) {status.textContent=e.message}
  }
  $('file-track').onchange=async e=>{
    const file=e.target.files[0]
    if (!file) return
    e.target.value=''
    const thisRead=++generation
    clear()
    status.textContent='Читаем файл на устройстве…'
    try {
      const parsed=await readTrack(file)
      if (generation!==thisRead) return
      show(parsed)
    } catch(e) {
      if (generation!==thisRead) return
      if (e.code==='SEPARATE_LINES') {
        release=mountSegments(map,e,t=>{show(t);status.textContent='Открыт отдельный участок.'})
        status.textContent=''
      } else status.textContent=e.message
    }
  }
  $('keep-track').onclick=async()=>{
    if (!track || undo) return
    const previous=track
    $('keep-track').disabled=true
    try {
      const entry=await saveEntry({name:track.name,type:'track',track})
      if (previous!==track) return
      show(track,entry.id)
      report('Трек сохранён на этом устройстве.')
      $(marked(track)?'plan-track':'gpx').focus()
    } catch(e) {if(previous===track)report(e.message)}
    finally {$('keep-track').disabled=false}
  }
  for (const kind of ['gpx','kml']) $(kind).onclick=()=>{
    try {
      const section=$('track-part').value
      const filename='vysota-'+(section==='all'?'track':section)+'.'+kind
      download(filename,trackFile(track,kind,section),kind==='gpx'?'application/gpx+xml':'application/vnd.google-earth.kml+xml')
    } catch(e) {report(e.message)}
  }
}
