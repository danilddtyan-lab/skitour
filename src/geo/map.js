import {clamp,project,unproject,validPosition,validateTrack,waypoints} from './geometry.js'
import {profile,coords,iconButton,element} from './profile.js'
import {line,marker,drawPins,view,scale,scheme,DOWN} from './drawing.js'
import {tileLayer,layers,isTerrain,sourceInfo} from './tiles.js'
import {compass} from './terrain.js'
import {drawPerspective} from './perspective.js'

export function mountMap(container,{track, places=[], activeId, onSelect, onSample} = {}) {
  if (track) validateTrack(track)
  const sites = places.filter(validPosition)
  const points = track ? waypoints(track) : sites
  const areaMode = !track
  if (!points.length) {
    container.replaceChildren(element('p','notice','Нет точек с известными координатами.'))
    return () => container.replaceChildren()
  }
  const shell = element('section','geo-app')
  const ac = new AbortController()
  const state = {center:{x:0.5,y:0.5},zoom:10,width:0,height:0,layer:'scheme',places:areaMode,single:!!track && !track.down.length,
    date: new Date(Date.now() - 86400000*2).toISOString().slice(0,10)}
  const anchor = project(points[0]).x
  const toMap = p=>project(p,anchor)
  const up = track?.up.map(toMap) || [], down = track?.down.map(toMap) || []
  const pins = points.map((p,index) => ({xy:toMap(p),index,name:p.name || 'Ориентир '+(index+1),
    style:areaMode || index === 0 ? 'point' : index === 1 && down.length ? 'turn' :
      index === (down.length ? 2 : 1) ? 'end' : 'waypoint'}))
  let selected = areaMode ? Math.max(0,sites.findIndex(p=>p.id===activeId)) : track.down.length ? 1 : 0
  let cursor = null, query = null, frame = 0, request = false, dead = false, gesture = false
  let labels = [], projected = [], selectedLayerNotice='', loading=false, perspective=false, detail=''
  const paths = [...up,...down,...pins.map(p=>p.xy)]
  const profiles = {}
  shell.setAttribute('aria-label',areaMode ? 'Карта районов' : 'Схема трека и профили высоты')
  const toolbar = element('div','geo-toolbar')
  const layerGroup = element('div','geo-layers')
  const layerSelect = element('select','geo-layer')
  layerSelect.setAttribute('aria-label','Слой карты')
  const localOption = new Option('Схема', 'scheme')
  const online = element('optgroup','')
  online.label = 'Загрузить через интернет'
  const supportsRoads = ['http:','https:'].includes(location.protocol)
  for (const [key,label] of layers.slice(1)) {
    if (key === 'street' && !supportsRoads) continue
    online.append(new Option(label,key))
  }
  layerSelect.append(localOption,online)
  layerGroup.innerHTML = '<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" aria-hidden="true"><path d="m2 8 10-5 10 5-10 5zM2 12l10 5 10-5M2 16l10 5 10-5"/></svg>'
  layerGroup.append(layerSelect)
  const fitButton = iconButton('Показать всё','M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5M9 12a3 3 0 1 0 6 0 3 3 0 1 0-6 0')
  const fullButton = iconButton('На весь экран','M4 10V4h6M4 4l6 6M20 14v6h-6M20 20l-6-6M14 4h6v6M20 4l-6 6M10 20H4v-6M4 20l6-6')
  const zoomIn = iconButton('Приблизить','M5 12h14M12 5v14')
  const zoomOut = iconButton('Отдалить','M5 12h14')
  const zoom = element('div','geo-zoom')
  zoom.append(zoomIn, zoomOut)
  toolbar.append(layerGroup,fitButton,fullButton)
  const viewport = element('div','geo-viewport')
  const canvas = element('canvas','geo-canvas')
  const ctx = canvas.getContext('2d')
  if (!ctx) {
    const message = element('p','notice','В этом браузере недоступна отрисовка карты. Ниже координаты ориентиров.')
    const entries = element('ul','geo-plain-points')
    for(const p of points) entries.append(element('li','',(p.name || 'Ориентир')+' · '+coords(p)))
    container.replaceChildren(message,entries)
    return () => container.replaceChildren()
  }
  canvas.tabIndex=0
  canvas.setAttribute('aria-label','Карта. Стрелки для перемещения, плюс и минус для масштаба, Home для исходного вида.')
  const north = element('div','geo-north')
  north.innerHTML='<span>С</span><svg viewBox="0 0 20 26" width="18" height="24" aria-hidden="true"><path d="M10 1 1 24 10 18 19 24Z" fill="#fff" stroke="currentColor" stroke-linejoin="round"/><path d="M10 1 1 24 10 18Z" fill="currentColor"/></svg>'
  const credit = element('div','geo-credit')
  const status = element('div','geo-status')
  status.setAttribute('role','status')
  const live = element('div','geo-live')
  live.setAttribute('aria-live','polite')
  const caption = element('div','geo-caption')
  const placeSelect = element('select','geo-site')
  placeSelect.setAttribute('aria-label',areaMode?'Показать район':'Показать ориентир')
  pins.forEach((p,i)=>placeSelect.append(new Option(p.name,String(i))))
  const coordinate = element('button','geo-coordinate')
  coordinate.type='button'
  coordinate.title='Скопировать координаты'
  const infoLink = element('a','geo-goto')
  const readout = element('div','geo-reading')
  const backdrop = element('div','geo-note')
  const privacy = element('span','geo-privacy','При выборе внешнего слоя поставщик узнает область карты. Сам файл остаётся на устройстве.')
  const legend = element('div','geo-legend')
  const special = element('div','geo-special')
  const dateInput = element('input','geo-date')
  dateInput.type='date'
  dateInput.value=state.date
  dateInput.min='2000-02-24'
  dateInput.max=new Date().toISOString().slice(0,10)
  dateInput.setAttribute('aria-label','Дата спутникового снимка')
  const perspectiveButton = element('button','geo-button geo-tilt','3D')
  perspectiveButton.type = 'button'
  perspectiveButton.setAttribute('aria-label','Наклонить рельеф')
  const tilt = element('input','geo-pitch')
  tilt.type='range'
  tilt.min='10';tilt.max='68';tilt.value='48'
  tilt.setAttribute('aria-label','Наклон рельефа в градусах')
  special.append(perspectiveButton,tilt,dateInput)
  viewport.append(canvas,north,zoom,status)
  caption.append(placeSelect,coordinate,infoLink)
  const footer = element('div','geo-notes')
  footer.append(backdrop,privacy)
  if (!supportsRoads) footer.append(element('span','','Слой «Дороги» доступен в веб-версии или при запуске сайта через localhost.'))
  shell.append(toolbar,special,viewport,credit,legend,caption,readout,live,footer)
  const chartArea = element('div','geo-profiles')
  if (track) {
    for(const part of ['up','down']) {
      if(!track[part].length)continue
      const chart = profile(track[part],part,inspect,!track.down.length)
      profiles[part]=chart
      chartArea.append(chart.section)
    }
    shell.append(chartArea)
  }
  container.replaceChildren(shell)

  function currentView() {return view(state.center,state.zoom,state.width,state.height)}
  function currentCoord() {return query || cursor || points[selected]}
  function refreshInfo() {
    const p = currentCoord(), place = points[selected]
    placeSelect.value = cursor || query ? '' : String(selected)
    if (!placeSelect.value) {
      if (placeSelect.options[0].value !== '') {
        const option = new Option('', '')
        option.disabled = true
        placeSelect.insertBefore(option,placeSelect.firstChild)
      }
      placeSelect.options[0].text = cursor ? 'На треке' : 'Точка карты'
      placeSelect.value = ''
    }
    coordinate.textContent = coords(p)
    coordinate.setAttribute('aria-label','Скопировать координаты '+coords(p))
    infoLink.hidden=true
    if (areaMode && !query && !cursor && typeof place.href === 'string') {
      const a = new URL(place.href, location.href)
      if (a.origin === location.origin && ['https:','http:'].includes(a.protocol)) {
        infoLink.href=a.pathname+a.search+a.hash
        infoLink.hidden=false
        infoLink.textContent='О районе ↗'
      }
    }
    live.textContent=''
  }
  const tiles = tileLayer(()=>schedule(true),()=>{
    if (dead || state.layer === 'scheme')return
    setLayer('scheme','Слой не загрузился. Открыта схема без сети.')
  })
  function schedule(fetchTiles=false) {
    if (dead)return
    request ||= fetchTiles
    if (!frame) frame=requestAnimationFrame(draw)
  }
  function draw() {
    frame=0
    if(dead || !state.width || !state.height)return
    const v=currentView()
    const focus = pins[selected].xy
    scheme(ctx,v,focus,areaMode)
    const t = tiles.draw(ctx,state,request && !gesture)
    request=false
    loading=t.loading
    const info=sourceInfo(state)
    if (detail!==info.note+info.credit) {
      detail=info.note+info.credit
      backdrop.textContent=info.note
      legend.innerHTML=info.legend
      credit.innerHTML=info.credit
    }
    const mark = currentCoord()
    const inspected = v.screen(toMap(mark))
    const model = t.at?.(inspected.x,inspected.y)
    readout.textContent = model ? 'По модели ≈ '+Math.round(model.elevation)+' м'+ (Number.isFinite(model.angle) ? ' · '+Math.round(model.angle)+'°' : '')+
      (model.facing == null ? '' : ' · '+compass[Math.floor((model.facing+22.5)/45)%8]) :
      mark.ele != null ? 'Высота точки по треку · '+numHeight(mark.ele) : ''
    status.textContent=loading ? 'Загружаю слой…' : selectedLayerNotice
    const items = pins.map(p=>({...p,selected:!query && !cursor && p.index===selected})).sort((a,b)=>Number(b.selected)-Number(a.selected))
    projected=items.map(p=>({...p,...v.screen(p.xy)}))
    zoomIn.disabled=state.zoom >=19
    zoomOut.disabled=state.zoom <=3
    perspectiveButton.disabled=loading
    if (perspective && t.at && !loading) {
      if (cursor || query)items.unshift({xy:toMap(mark),name:'Точка',style:'point',selected:true})
      if(drawPerspective(ctx,v,t.at,up,down,items,Number(tilt.value))) {
        readout.textContent += (readout.textContent?' · ':'') + 'Линия спроецирована на модель. Наклон '+tilt.value+'°.'
        projected=[]
        labels=[]
        return
      }
    }
    line(ctx,up,v.screen,true)
    line(ctx,down,v.screen,false)
    labels=drawPins(ctx,v,projected)
    if (cursor || query)marker(ctx,inspected,DOWN,true)
    scale(ctx,v)
  }
  function numHeight(height){return Math.round(height).toLocaleString('ru-RU')+' м'}
  function setLayer(name,notice='') {
    if (name === 'street' && !supportsRoads)name='scheme'
    if (state.layer !== name && !(isTerrain(state.layer) && isTerrain(name)))tiles.clear()
    state.layer=name
    layerSelect.value=name
    selectedLayerNotice=notice
    privacy.hidden=areaMode
    special.hidden=!(name==='satellite'||isTerrain(name))
    dateInput.hidden=name!=='satellite'
    perspectiveButton.hidden=!isTerrain(name)
    setPerspective(false)
  }
  function setPerspective(value) {
    perspective=value
    legend.hidden=value
    tilt.hidden=!value
    perspectiveButton.textContent=value?'2D':'3D'
    perspectiveButton.setAttribute('aria-label',value?'Вернуться к карте':'Наклонить рельеф')
    perspectiveButton.setAttribute('aria-pressed',String(value))
    schedule(true)
  }
  function fit() {
    let x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity
    for (const {x,y} of paths) {
      x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y)
    }
    state.center={x:(x0+x1)/2,y:(y0+y1)/2}
    const dx=Math.max(50,state.width - (areaMode ? 130 : 84))
    const dy=Math.max(50,state.height - 140)
    const zoom = Math.log2(Math.min(dx/(x1-x0),dy/(y1-y0))/256)
    state.zoom = clamp(Number.isFinite(zoom) ? zoom : 13,3,18)
    schedule(true)
  }
  function resize() {
    const {width,height} = canvas.getBoundingClientRect()
    if (!width || !height)return
    const first=!state.width
    state.width=width;state.height=height
    const dpr=Math.min(2,devicePixelRatio||1)
    canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr)
    ctx.setTransform(dpr,0,0,dpr,0,0)
    if(first)fit()
    else schedule(true)
  }
  function reveal(p,force=false) {
    const v=currentView()
    const xy=toMap(p)
    const {x,y}=v.screen(xy)
    if (force || x < 18 || y < 30 || x > v.width-18 || y > v.height-40) {
      state.center=xy
      schedule(true)
    } else schedule()
  }
  function select(index,focus=false) {
    if(!pins[index])return
    selected=index;query=null;cursor=null
    for(const c of Object.values(profiles))c.update(0,false)
    refreshInfo()
    reveal(points[index],focus)
    if (areaMode)onSelect?.(points[index].id)
    else onSample?.(null)
  }
  function inspect(point,part,index,choose=true) {
    if (choose) onSample?.(part === 'up' ? index : track.up.length - 1 + index)
    cursor=point;query=null
    for (const [key,c] of Object.entries(profiles))c.update(index,key===part)
    refreshInfo()
    reveal(point)
  }
  function inspectMap(x,y) {
    if (perspective)return
    let best=22**2,hit
    for (const pin of projected) {
      const d=(pin.x-x)**2+(pin.y-y)**2
      if(d<best) {best=d;hit=pin}
    }
    const label=labels.find(r=>x>=r.left && x<=r.right && y>=r.top && y<=r.bottom)
    if(hit || label)return select((hit || label.pin).index)
    const v=currentView()
    if(track) {
      let index=-1,part
      for (const [key,line] of [['up',up],['down',down]]) {
        for(let i=0;i<line.length;i++) {
          const p=v.screen(line[i]),d=(p.x-x)**2+(p.y-y)**2
          if(d<best) {best=d;index=i;part=key}
        }
      }
      if(index>=0)return inspect(track[part][index],part,index)
    }
    query=unproject(v.geo(x,y));cursor=null
    onSample?.(null)
    for (const c of Object.values(profiles))c.update(0,false)
    refreshInfo();schedule()
  }

  function move(center, z, fetch=true) {
    state.center = {x:clamp(center.x,anchor-0.5,anchor+0.5), y:clamp(center.y,0,1)}
    state.zoom = clamp(z,3,19)
    schedule(fetch)
  }
  function scaleAt(delta,x=state.width/2, y=state.height/2) {
    const v=currentView(), p=v.geo(x,y)
    const z=clamp(state.zoom+delta,3,19), world=256*2**z
    move({x:p.x-(x-v.width/2)/world,y:p.y-(y-v.height/2)/world},z)
  }
  function local(e) {
    const rect = canvas.getBoundingClientRect()
    return {x:e.clientX-rect.left,y:e.clientY-rect.top}
  }
  const pointers = new Map()
  let start, moved=false
  function pair() {
    const [a,b]=pointers.values()
    return b ? {x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.max(1,Math.hypot(a.x-b.x,a.y-b.y))} : {...a,d:0}
  }
  function begin() {
    const q=pair()
    start={...q,focus:currentView().geo(q.x,q.y),z:state.zoom}
  }
  canvas.onpointerdown = e=>{
    if (e.button !== 0 || pointers.size >= 2)return
    canvas.setPointerCapture(e.pointerId)
    pointers.set(e.pointerId,local(e))
    moved=pointers.size>1
    begin()
  }
  canvas.onpointermove = e=>{
    if(!pointers.has(e.pointerId))return
    pointers.set(e.pointerId,local(e))
    const q=pair()
    if(!moved && Math.hypot(q.x-start.x,q.y-start.y) < 4)return
    moved=gesture=true
    const z=clamp(start.z+(q.d && start.d ? Math.log2(q.d/start.d) : 0),3,19)
    const size=256*2**z
    move({x:start.focus.x-(q.x-state.width/2)/size,y:start.focus.y-(q.y-state.height/2)/size},z,false)
  }
  canvas.onpointerup = canvas.onpointercancel = canvas.onlostpointercapture = e=>{
    if(!pointers.delete(e.pointerId))return
    if(!pointers.size) {
      gesture=false
      if (!moved && e.type==='pointerup') {
        const p=local(e);inspectMap(p.x,p.y)
      }
      schedule(true)
    } else begin()
  }
  canvas.addEventListener('wheel',e=>{
    if (!e.ctrlKey && !e.metaKey && !shell.classList.contains('geo-full'))return
    e.preventDefault()
    const p=local(e)
    scaleAt(-Math.sign(e.deltaY)*0.5,p.x,p.y)
  },{passive:false})
  canvas.onkeydown=e=>{
    const v=currentView()
    const nudge=(dx,dy)=>move(v.geo(v.width/2+dx,v.height/2+dy),state.zoom)
    const keys={ArrowLeft:()=>nudge(-60,0),ArrowRight:()=>nudge(60,0),ArrowUp:()=>nudge(0,-60),ArrowDown:()=>nudge(0,60),
      '+':()=>scaleAt(1),'=':()=>scaleAt(1),'-':()=>scaleAt(-1),Home:fit,Enter:()=>inspectMap(v.width/2,v.height/2)}
    if(Object.hasOwn(keys,e.key)){e.preventDefault();keys[e.key]()}
  }
  // A modal dialog provides native focus containment and top-layer rendering on iOS too.
  let dialog
  function closeFull() {
    if(!dialog)return
    shell.classList.remove('geo-full')
    container.append(shell)
    dialog.remove();dialog=null
    fullButton.setAttribute('aria-label',fullButton.title='На весь экран')
    fullButton.focus({preventScroll:true})
  }
  fullButton.onclick = ()=>{
    if(dialog){dialog.close();closeFull();return}
    dialog=element('dialog','geo-dialog')
    dialog.setAttribute('aria-label','Карта на весь экран')
    document.body.append(dialog)
    shell.classList.add('geo-full')
    dialog.append(shell)
    fullButton.setAttribute('aria-label',fullButton.title='Свернуть карту')
    dialog.oncancel = e=>{e.preventDefault();dialog.close();closeFull()}
    dialog.showModal()
    fullButton.focus()
  }
  fitButton.onclick=fit
  zoomIn.onclick=()=>scaleAt(1)
  zoomOut.onclick=()=>scaleAt(-1)
  layerSelect.onchange=()=>setLayer(layerSelect.value)
  perspectiveButton.onclick=()=>setPerspective(!perspective)
  tilt.oninput=()=>schedule()
  dateInput.onchange=()=>{
    if (!dateInput.value || !dateInput.checkValidity()) {dateInput.value=state.date;return}
    state.date=dateInput.value
    tiles.clear();schedule(true)
  }
  placeSelect.onchange = ()=>select(Number(placeSelect.value),true)
  coordinate.onclick=async()=>{
    const value=coords(currentCoord())
    try {
      await navigator.clipboard.writeText(value)
      live.textContent='Координаты скопированы'
    } catch {
      const range=document.createRange()
      range.selectNodeContents(coordinate)
      const selection=window.getSelection()
      selection.removeAllRanges();selection.addRange(range)
      live.textContent='Скопируй выделенные координаты вручную.'
    }
  }
  window.addEventListener('offline',()=>{if(state.layer!=='scheme')setLayer('scheme','Нет сети. Открыта схема.')},{signal:ac.signal})
  const resizeObserver=new ResizeObserver(resize)
  resizeObserver.observe(canvas)
  refreshInfo()
  setLayer('scheme')
  resize()
  const cleanup = () => {
    dead=true
    cancelAnimationFrame(frame)
    if(dialog) {dialog.close();closeFull()}
    resizeObserver.disconnect();ac.abort();tiles.destroy()
    for(const c of Object.values(profiles))c.destroy?.()
    shell.remove()
  }
  // Use a sample of the imported line, never a free-hand point on the map.
  cleanup.locateSample = index => {
    if (!track || !Number.isInteger(index) || index < 0) return
    const part = index < track.up.length ? 'up' : 'down'
    const local = part === 'up' ? index : index - track.up.length + 1
    if (track[part][local]) inspect(track[part][local],part,local,false)
  }
  cleanup.select = id=>{
    const index=sites.findIndex(p=>p.id===id)
    if (index>=0 && (selected!==index || query || cursor)) {
      selected=index;query=null;cursor=null
      refreshInfo();reveal(points[index])
    }
  }
  return cleanup
}
