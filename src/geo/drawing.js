import {clamp,metresPerPixel,unproject} from './geometry.js'
import {num} from './profile.js'

export const INK = '#112c40', UP = '#135985', DOWN = '#c44117'
const font = 'system-ui, sans-serif'
function nice(n) {
  const unit = 10**Math.floor(Math.log10(n))
  return unit * (n/unit >= 5 ? 5 : n/unit >= 2 ? 2 : 1)
}
function unit(d) {return d>=1000 ? num(d/1000)+' км' : num(d)+' м'}
export function view(center, zoom, width, height) {
  const world = 256*2**zoom
  return {center,zoom,width,height,world,
    screen:p=>({x:(p.x-center.x)*world+width/2,y:(p.y-center.y)*world+height/2}),
    geo:(x,y)=>({x:center.x+(x-width/2)/world,y:center.y+(y-height/2)/world}),
    res:metresPerPixel(zoom,center.y)}
}

export function scheme(ctx,v, focus, rings) {
  const {width:w,height:h,res} = v
  const step = nice(res*135), dx = step/res
  const {x,y} = v.screen(focus)
  ctx.fillStyle = '#e5eff2'
  ctx.fillRect(0,0,w,h)
  ctx.beginPath()
  ctx.strokeStyle = '#c1d3db'
  ctx.lineWidth = 0.8
  ctx.fillStyle = '#56727f'
  ctx.font = '500 10px '+font
  ctx.textAlign = 'left'
  const gap = (w<400 ? 92 : 120)
  let last=-gap
  const axis = (n, lat) => Math.abs(n).toFixed(v.zoom<10 ? 2 : v.zoom<15 ? 3 : 4)+'°'+(lat ? (n<0?'Ю':'С') : (n<0?'З':'В'))
  for (let i=x-Math.floor(x/dx)*dx; i<w; i+=dx) {
    ctx.moveTo(i,0);ctx.lineTo(i,h)
    if (i>last+gap && i>5 && i<w-100) {
      ctx.fillText(axis(unproject(v.geo(i,0)).lon,false),i+4,17);last=i
    }
  }
  for (let i=y-Math.floor(y/dx)*dx; i<h; i+=dx) {
    ctx.moveTo(0,i);ctx.lineTo(w,i)
    if(i>35 && i<h-45) ctx.fillText(axis(unproject(v.geo(0,i)).lat,true),6,i-5)
  }
  ctx.stroke()
  ctx.beginPath()
  ctx.strokeStyle='#a8bfc7'
  ctx.lineWidth=1.1
  for (let i=x-Math.floor(x/dx)*dx;i<w;i+=dx) {
    for (let j=y-Math.floor(y/dx)*dx;j<h;j+=dx) {
      ctx.moveTo(i-3,j);ctx.lineTo(i+3,j);ctx.moveTo(i,j-3);ctx.lineTo(i,j+3)
    }
  }
  ctx.stroke()
  if (!rings) return
  const spacing = nice(res*130)
  const nearest = Math.hypot(x-clamp(x,0,w),y-clamp(y,0,h))
  const farthest = Math.hypot(Math.max(x,w-x),Math.max(y,h-y))
  ctx.save()
  ctx.strokeStyle='#87a9b9'
  ctx.fillStyle='#405f72'
  ctx.setLineDash([3,4])
  ctx.textAlign='left'
  for(let d=Math.max(1,Math.floor(nearest*res/spacing));d<=Math.ceil(farthest*res/spacing);d++) {
    const r=d*spacing/res
    ctx.beginPath()
    ctx.arc(x,y,r,0,Math.PI*2)
    ctx.stroke()
    if (d % 2) ctx.fillText('≈ '+unit(d*spacing),x+0.766*r+4,y+0.6428*r+5)
  }
  ctx.restore()
}

export function scale(ctx,v) {
  const target = nice(v.res*90), px=target/v.res
  ctx.save()
  ctx.translate(12,v.height-14)
  ctx.fillStyle='rgba(255,255,255,.93)'
  ctx.fillRect(-6,-23,px+16,30)
  ctx.beginPath();ctx.strokeStyle=INK;ctx.lineWidth=1.5
  ctx.moveTo(0,-5);ctx.lineTo(0,0);ctx.lineTo(px,0);ctx.lineTo(px,-5);ctx.stroke()
  ctx.textAlign='left';ctx.fillStyle=INK
  ctx.font='600 11px '+font
  ctx.fillText(unit(target),0,-9)
  ctx.restore()
}

export function line(ctx, points, project, up) {
  if (!points.length) return
  ctx.save()
  ctx.beginPath()
  for (const p of points) {
    const q = project(p)
    if (q) ctx.lineTo(q.x, q.y)
    else ctx.moveTo(0,0)
  }
  ctx.lineCap = ctx.lineJoin = 'round'
  ctx.lineWidth=7
  ctx.strokeStyle='rgba(255,255,255,.88)'
  if(!up) ctx.setLineDash([7,7])
  ctx.stroke()
  ctx.strokeStyle=up ? UP : DOWN
  ctx.lineWidth = 3.5
  ctx.stroke()
  ctx.restore()
}

export function marker(ctx,{x,y},color=INK,selected=false,style='point') {
  ctx.save()
  ctx.translate(x,y)
  if (selected) {
    ctx.fillStyle='rgba(196,65,23,.17)'
    ctx.beginPath();ctx.arc(0,0,19,0,Math.PI*2);ctx.fill()
    ctx.strokeStyle='#c44117';ctx.lineWidth=1
    ctx.stroke()
  }
  ctx.fillStyle=selected ? DOWN:color
  ctx.strokeStyle='white';ctx.lineWidth=2
  ctx.beginPath()
  if (style === 'turn') {ctx.moveTo(-9,7);ctx.lineTo(0,-9);ctx.lineTo(9,7);ctx.closePath()}
  else if(style === 'waypoint') {ctx.moveTo(-7,0);ctx.lineTo(0,-7);ctx.lineTo(7,0);ctx.lineTo(0,7);ctx.closePath()}
  else if(style === 'end') ctx.rect(-6,-6,12,12)
  else ctx.arc(0,0,selected ? 9 : 6.5,0,Math.PI*2)
  ctx.fill();ctx.stroke()
  if(selected && style === 'point') {ctx.beginPath();ctx.arc(0,0,3,0,Math.PI*2);ctx.fillStyle='white';ctx.fill()}
  ctx.restore()
}
export function drawPins(ctx, v, pins) {
  const occupied = []
  ctx.save()
  ctx.font = '600 13px '+font
  ctx.textAlign='center'
  const isOver = (a,b)=>a.left<b.right && b.left<a.right && a.top<b.bottom && b.top<a.bottom
  for (const pin of pins) {
    const {x,y} = pin
    if (x < 0 || y < 0 || x>v.width || y>v.height) continue
    occupied.push({left:x-12,right:x+12,top:y-12,bottom:y+12})
  }
  const labels = []
  for (const pin of pins) {
    const {x,y,selected,style,name} = pin
    if (x < 0 || y < 0 || x>v.width || y>v.height) continue
    marker(ctx,pin,style === 'turn' ? DOWN : INK,selected,style)
    if (!name || (!selected && style === 'waypoint' && pins.length > 8)) continue
    const caption = name.length>19 ? name.slice(0,18)+'…' : name
    const w = ctx.measureText(caption).width + 20, h=26
    const left = clamp(x-w/2,5,v.width-w-6)
    for (const cy of [y-38, y+38, y-75, y+75, y-110, y+110]) {
      const rect = {left,right:left+w,top:cy-h/2,bottom:cy+h/2}
      if (rect.top<5 || rect.bottom>v.height-5 || occupied.some(r=>isOver(r,rect))) continue
      occupied.push({...rect,top:rect.top-4,bottom:rect.bottom+4})
      ctx.strokeStyle=selected?DOWN:'#425c6c'
      ctx.beginPath();ctx.moveTo(x,y+Math.sign(cy-y)*11);ctx.lineTo(clamp(x,left+6,left+w-6),cy);ctx.stroke()
      ctx.fillStyle=selected?INK:'rgba(255,255,255,0.95)'
      ctx.fillRect(left,rect.top,w,h)
      ctx.fillStyle=selected?'white':INK
      ctx.fillText(caption,left+w/2,cy+4.5)
      labels.push({...rect,pin})
      break
    }
  }
  ctx.restore()
  return labels
}
