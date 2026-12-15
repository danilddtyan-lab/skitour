import {clamp,distance,metrics} from './geometry.js'

export const num = value => value.toLocaleString('ru-RU', {maximumFractionDigits:2})
export const coords = p => p.lat.toFixed(5) + ', ' + p.lon.toFixed(5)
export function element(tag,cls,text) {
  const el = document.createElement(tag)
  el.className = cls
  if (text != null) el.textContent = text
  return el
}
export function iconButton(name,paths) {
  const button = element('button','geo-button')
  button.type = 'button'
  button.title = name
  button.setAttribute('aria-label',name)
  button.innerHTML = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+paths+'"/></svg>'
  return button
}
export function profile(points, side, onInspect, whole = false) {
  const section = element('section','geo-profile geo-'+side)
  const head = element('div','geo-ph')
  const ascent = side === 'up'
  const {km,gain,loss,min,max} = metrics(points)
  const title = whole ? 'Линия' : ascent ? 'Подъём' : 'Спуск'
  const stat = num(km) + ' км' + (min == null || whole ? '' : ' · '+(ascent ? '+'+num(gain) : '−'+num(loss))+' м')
  head.append(element('strong','',title),element('span','',stat))
  section.append(head)
  const output = element('div','geo-readout')
  const cumulative = [0]
  for (let i=1;i<points.length;i++) cumulative.push(cumulative.at(-1) + distance(points[i-1],points[i]))
  if (min == null) {
    const cursor = element('input','geo-distance')
    cursor.type='range'
    cursor.min='0'
    cursor.max=String(points.length-1)
    cursor.value='0'
    cursor.setAttribute('aria-label','Точка линии · '+title)
    const refresh = (index,active) => {
      section.classList.toggle('geo-current',active)
      if (!active) { output.textContent = 'Веди по шкале, чтобы увидеть точку.'; return }
      const p=points[index]
      cursor.value=String(index)
      output.textContent=num(cumulative[index])+' км · '+(p.ele==null?'высота неизвестна':num(p.ele)+' м')
      cursor.setAttribute('aria-valuetext',output.textContent)
    }
    cursor.oninput=()=>onInspect(points[Number(cursor.value)],side,Number(cursor.value))
    cursor.onfocus=()=>onInspect(points[Number(cursor.value)],side,Number(cursor.value),false)
    refresh(0,false)
    section.append(element('p','geo-readout','Высоты указаны не для всех точек. Набор и сброс неизвестны.'),cursor,output)
    return {section, update:refresh}
  }
  const x = i => km ? cumulative[i] / km : i / (points.length-1)
  const y = i => max !== min ? clamp(0.94 - (points[i].ele-min)/(max-min)*0.88,0,1) : 0.5
  const field = element('div','geo-field')
  const chart = element('canvas','geo-chart')
  chart.setAttribute('aria-hidden','true')
  const needle = element('div','geo-needle')
  const handle = element('div','geo-handle')
  needle.append(handle)
  const slider = element('input','geo-slider')
  slider.type='range'
  slider.min='0'
  slider.max=String(points.length-1)
  slider.step='1'
  slider.setAttribute('aria-label','Профиль высоты · '+title)
  field.append(chart,needle,slider)
  const ticks = element('div','geo-ticks')
  ticks.append(element('span','','Мин. '+num(min)+' м'),element('span','','Макс. '+num(max)+' м'))
  section.append(field,ticks,output)
  let last = 0
  const update = (index, active = true) => {
    if (!active) {
      section.classList.remove('geo-current')
      output.textContent = 'Веди по профилю, чтобы увидеть точку.'
      return
    }
    last = index
    section.classList.add('geo-current')
    slider.value = String(index)
    const value = num(cumulative[index])+' км · '+num(Math.round(points[index].ele))+' м'
    slider.setAttribute('aria-valuetext',value)
    output.textContent = value
    needle.style.left = x(index)*100+'%'
    handle.style.top = y(index)*100+'%'
  }
  const refresh = () => {
    const width = Math.round(field.clientWidth*Math.min(devicePixelRatio||1,2))
    const height = Math.round(field.clientHeight*Math.min(devicePixelRatio||1,2))
    if (width < 2 || height < 2) return
    chart.width = width; chart.height = height
    const ctx = chart.getContext('2d')
    if(!ctx) return
    ctx.beginPath()
    for (let i=0;i<points.length;i++) ctx.lineTo(x(i)*width,y(i)*height)
    ctx.lineWidth = 2.4 * Math.min(devicePixelRatio||1,2)
    ctx.strokeStyle = ascent ? '#135985' : '#bf4018'
    ctx.stroke()
    ctx.lineTo(width,height);ctx.lineTo(0,height);ctx.closePath()
    ctx.fillStyle = ascent ? '#326f942e' : '#c4411726'
    ctx.fill()
  }
  const resize = new ResizeObserver(refresh)
  resize.observe(field)
  function pointAt(clientX) {
    const rect = field.getBoundingClientRect()
    const f = clamp((clientX-rect.left)/rect.width,0,1)
    let l=0,r=points.length-1
    while(l<r) {
      const m = Math.floor((l+r)/2)
      if (x(m)<f) l=m+1
      else r=m
    }
    return l && f - x(l-1) < x(l) - f ? l-1 : l
  }
  const select = (index, choose = true) => {
    update(index)
    onInspect(points[index],side,index,choose)
  }
  // Distance and sample index are different axes, so pointer interactions use
  // distance while a native range input keeps one-point keyboard steps.
  field.onpointerdown = e => {
    e.preventDefault()
    slider.focus({preventScroll:true})
    field.setPointerCapture(e.pointerId)
    select(pointAt(e.clientX))
  }
  field.onpointermove = e => {
    const pressed = field.hasPointerCapture(e.pointerId)
    if ((!whole && e.pointerType === 'mouse') || pressed) select(pointAt(e.clientX),pressed)
  }
  slider.oninput = () => select(Number(slider.value))
  slider.onfocus = () => select(last,false)
  update(0,false)
  slider.value='0'
  output.textContent = 'Веди по профилю, чтобы увидеть точку.'
  return {section, update, destroy:()=>resize.disconnect()}
}
