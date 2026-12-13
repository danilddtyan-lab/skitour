import {clamp, metresPerPixel} from './geometry.js'

export const ramps = {
  slope: ['#edf2f2', '#b0d8dd', '#418ba2', '#524e91', '#9d3972', '#5a2749'],
  aspect: ['#3d629f', '#308b98', '#7bb8a5', '#e3cd86', '#d5744b', '#b95671', '#995ea1', '#635793'],
  height: ['#314963', '#477991', '#95bdaf', '#d5d8bc', '#b3bfd5', '#ffffff'],
}
const colors = Object.fromEntries(Object.entries(ramps).map(([k, stops]) =>
  [k, stops.map(hex => [1,3,5].map(i => parseInt(hex.slice(i,i+2),16)))]))
export const compass = ['С','СВ','В','ЮВ','Ю','ЮЗ','З','СЗ']

// Heights are independent of track elevations. No profile gaps are filled with DEM values.
export function decodeTerrarium(rgba) {
  const heights = new Float32Array(rgba.length / 4)
  for (let i = 0; i < heights.length; i++) {
    const j = 4 * i
    heights[i] = rgba[j+3] ? rgba[j]*256 + rgba[j+1] + rgba[j+2]/256 - 32768 : NaN
  }
  return heights
}

export function grade(dx, dy) {
  if (!Number.isFinite(dx) || !Number.isFinite(dy)) return {angle:null,facing:null}
  const s = Math.hypot(dx, dy)
  return {
    angle: Math.atan(s) * 180 / Math.PI,
    // Y follows the Web Mercator screen (south). Facing is downslope, clockwise from north.
    facing: s < 0.01 ? null : (Math.atan2(-dx, dy) * 180 / Math.PI + 360) % 360,
  }
}
function gradients(a, i, m) {
  const x = i % 256, y = i >> 8
  const dx = x === 0 ? a[i+1]-a[i] : x === 255 ? a[i]-a[i-1] : (a[i+1]-a[i-1]) * 0.5
  const dy = y === 0 ? a[i+256]-a[i] : y === 255 ? a[i]-a[i-256] : (a[i+256]-a[i-256]) * 0.5
  return [dx/m,dy/m]
}
export function sample(tile, x, y) {
  if (x<0 || x>=256 || y<0 || y>=256)return null
  const i = Math.floor(x) + Math.floor(y) * 256
  if (!tile?.heights || !Number.isFinite(tile.heights[i])) return null
  const m = metresPerPixel(tile.z, (tile.y + y/256) / 2 ** tile.z)
  return {elevation: tile.heights[i], ...grade(...gradients(tile.heights, i, m))}
}

export function renderTile(tile, style) {
  if (style === 'street' || style === 'satellite') return tile.image
  if (tile.style === style) return tile.frame
  const frame = tile.frame ||= document.createElement('canvas')
  frame.width = frame.height = 256
  const ctx = frame.getContext('2d', {willReadFrequently:true})
  if (!tile.heights) {
    ctx.drawImage(tile.image,0,0)
    tile.heights = decodeTerrarium(ctx.getImageData(0,0,256,256).data)
  }
  const output = ctx.createImageData(256,256), rgb = output.data, h = tile.heights
  const step = contourStep(tile.z)
  for (let y = 0; y < 256; y++) {
    const m = metresPerPixel(tile.z, (tile.y + y/256) / 2 ** tile.z)
    for (let x = 0; x < 256; x++) {
      const i = y*256 + x
      const [dx,dy] = gradients(h, i, m)
      if (!Number.isFinite(h[i]+dx+dy)) continue
      let color, light = 1
      const shade = (0.69 + 0.51 * (dx + dy)) / Math.sqrt(1+dx*dx+dy*dy)
      if (style === 'slope') {
        const {angle} = grade(dx,dy)
        color = colors.slope[angle < 15 ? 0 : angle < 25 ? 1 : angle < 30 ? 2 : angle < 35 ? 3 : angle < 40 ? 4 : 5]
      } else if (style === 'aspect') {
        const {facing} = grade(dx,dy)
        color = facing == null ? [228,232,231] : colors.aspect[Math.floor((facing + 22.5) / 45) % 8]
      } else if (style === 'height') {
        const value = clamp(h[i] / 1000,0,4.9999), j = Math.floor(value), t = value-j
        color = colors.height[j].map((c,k) => c * (1-t) + t * colors.height[j+1][k])
        light = 0.87 + 0.15 * shade
      } else {
        const d = Math.abs(h[i]-Math.round(h[i]/step)*step)
        const alpha = clamp(1 - d / Math.max(1, Math.hypot(dx,dy)*m*0.92), 0, 1)
        color = [225,240,246]
        light = (0.72 + 0.32*shade) * (1-alpha * 0.33)
      }
      for (let k=0; k<3; k++) rgb[i*4+k] = color[k] * light
      rgb[i*4+3] = 255
    }
  }
  ctx.putImageData(output,0,0)
  tile.style = style
  return frame
}
export const contourStep = z => z < 10 ? 500 : z < 12 ? 200 : 100
