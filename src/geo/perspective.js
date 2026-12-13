import {clamp} from './geometry.js'
import {line, drawPins} from './drawing.js'

// Orthographic oblique view of only the elevations currently visible in the map.
// Draw back to front, without WebGL or a second network request.
export function drawPerspective(ctx, v, sample, up, down, markers, tilt) {
  const {width:w,height:h,res} = v
  const z = Math.cos(tilt*Math.PI/180)
  const heightScale = Math.sin(tilt*Math.PI/180)
  const step = Math.max(4, Math.ceil(Math.sqrt(w*h/14000)))
  const nx = Math.ceil(w / step), ny = Math.ceil(h / step)
  const cells = []
  let min = Infinity, max = -Infinity
  for (let j=0;j<=ny;j++) {
    const row = []
    for(let i=0;i<=nx;i++) {
      const x = i*(w-1)/nx, y = j*(h-1)/ny
      const a = sample(x,y)
      if (!a) {row.push(null);continue}
      const elevated = (y-h/2)*z - a.elevation*heightScale/res
      min=Math.min(elevated,min);max=Math.max(elevated,max)
      row.push({x,y:elevated,h:a.elevation})
    }
    cells.push(row)
  }
  if(!Number.isFinite(min))return false
  const k = Math.min(0.88,(h-70)/Math.max(1,max-min))
  const project = (x,y) => ({x:w/2+(x-w/2)*k, y:h/2+(y-(min+max)/2)*k})
  ctx.fillStyle='#e3edf0'
  ctx.fillRect(0,0,w,h)
  ctx.lineJoin='bevel'
  ctx.lineWidth=1
  function wall(a,b) {
    if(!a||!b)return
    const p=project(a.x,a.y),q=project(b.x,b.y)
    ctx.beginPath();ctx.moveTo(p.x,p.y);ctx.lineTo(q.x,q.y)
    ctx.lineTo(q.x,h/2+(max-min)*k/2+14);ctx.lineTo(p.x,h/2+(max-min)*k/2+14);ctx.closePath()
    ctx.fillStyle=ctx.strokeStyle='#6b8797'
    ctx.fill();ctx.stroke()
  }
  for(let j=1;j<=ny;j++) {
    for(let i=1;i<=nx;i++) {
      const a=cells[j-1][i-1], b=cells[j-1][i], c=cells[j][i], d=cells[j][i-1]
      if (!a||!b||!c||!d)continue
      const dx=(b.h-a.h)/step/res, dy=(d.h-a.h)/step/res
      const light=clamp((0.75+0.43*(dx+dy))/Math.sqrt(1+dx*dx+dy*dy),-0.4,1)
      const color='hsl(202 29% '+(67+light*29)+'%)'
      ctx.fillStyle=ctx.strokeStyle=color
      ctx.beginPath()
      for (const point of [a,b,c,d]) {
        const {x,y}=project(point.x,point.y)
        ctx.lineTo(x,y)
      }
      ctx.closePath();ctx.fill();ctx.stroke()
      if(j===ny)wall(d,c)
    }
  }
  const onScreen = pos => {
    const {x,y}=v.screen(pos)
    if(x<0 || y<0 || x>=w || y>=h)return null
    const h0=sample(x,y)?.elevation
    return h0 == null ? null : project(x,(y-h/2)*z - h0*heightScale/res)
  }
  function drawTrack(path,ascent) {
    let visible=[]
    for (const p of path) {
      const screen=onScreen(p)
      if(screen)visible.push(screen)
      else {line(ctx,visible,p=>p,ascent);visible=[]}
    }
    line(ctx,visible,p=>p,ascent)
  }
  drawTrack(up,true);drawTrack(down,false)
  const pins = markers.flatMap(p=> {
    const q=onScreen(p.xy)
    return q?[{...p,...q}]:[]
  })
  drawPins(ctx,v,pins)
  return true
}
