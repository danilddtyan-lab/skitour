// Print and PNG use the same offline vector data. No map tiles enter the canvas.
import { distance, metrics, pointsOf, project, samePlace } from '../geo/geometry.js'
import { INK, UP, DOWN, line, marker } from '../geo/drawing.js'

const W = 368, H = 168
const MUTED = '#455e6e'
const font = 'Atlas, Inter, Arial, sans-serif'

export function memoGraph(track) {
  const canvas = document.createElement('canvas')
  canvas.width = W * 3
  canvas.height = H * 3
  canvas.setAttribute('aria-label', 'Схема линии и профиль высоты из личного трека')
  const ctx = canvas.getContext('2d')
  if (!ctx) throw Error('Не удалось нарисовать схему трека.')
  ctx.scale(3, 3)
  ctx.fillStyle = '#ecf3f6'
  ctx.fillRect(0, 0, W, H)
  const points = pointsOf(track)

  // North faces up. Only the track sets the extent so a remote waypoint
  // cannot shrink a local route to a single dot.
  const anchor = project(points[0]).x
  const projected = points.map(point => project(point, anchor))
  const xs = projected.map(p => p.x), ys = projected.map(p => p.y)
  const west = Math.min(...xs), east = Math.max(...xs)
  const north = Math.min(...ys), south = Math.max(...ys)
  const zoom = Math.min(132 / Math.max(east - west, 1e-10), 94 / Math.max(south - north, 1e-10))
  const xy = point => {
    const { x, y } = project(point, anchor)
    return { x: 88 + (x - (west + east) / 2) * zoom, y: 70 + (y - (south + north) / 2) * zoom }
  }
  ctx.save()
  ctx.beginPath()
  ctx.rect(0, 0, 176, 140)
  ctx.clip()
  ctx.strokeStyle = '#cbdde4'
  ctx.lineWidth = 0.7
  ctx.beginPath()
  for (let i = 0; i < 180; i += 22) {
    ctx.moveTo(i, 0)
    ctx.lineTo(i, 140)
    ctx.moveTo(0, i)
    ctx.lineTo(176, i)
  }
  ctx.stroke()
  line(ctx, track.up, xy, true)
  line(ctx, track.down, xy, false)
  for (const point of track.marks.slice(0, 6)) {
    const p = xy(point)
    if (p.x >= 7 && p.x <= 169 && p.y >= 7 && p.y <= 132) marker(ctx, p, MUTED, false, 'waypoint')
  }
  const end = points.at(-1)
  if (!samePlace(end, points[0])) marker(ctx, xy(end), INK, false, 'end')
  marker(ctx, xy(points[0]), INK)
  if (track.down.length) marker(ctx, xy(track.down[0]), DOWN, false, 'turn')
  ctx.font = '700 11px ' + font
  ctx.fillStyle = INK
  ctx.fillText('↑ С', 6, 14)
  ctx.restore()

  // Equal horizontal distances have the same width on both sides of the turn.
  const { min, max, km } = metrics(points)
  ctx.font = '600 11px ' + font
  ctx.fillStyle = MUTED
  ctx.fillText('Профиль высоты', 190, 19)
  if (min == null || km === 0) {
    ctx.fillText('Неполные данные', 190, 76)
  } else {
    const dist = [0]
    for (let i = 1; i < points.length; i++) dist.push(dist[i-1] + distance(points[i-1], points[i]))
    const x = i => 190 + 166 * dist[i] / km
    const y = p => max === min ? 83 : 124 - 74 * Math.min(1, Math.max(0, (p.ele - min) / (max - min)))
    const profile = (from, to, color) => {
      ctx.beginPath()
      for (let i = from; i <= to; i++) ctx.lineTo(x(i), y(points[i]))
      ctx.strokeStyle = color
      ctx.lineWidth = 2
      ctx.stroke()
      ctx.lineTo(x(to), 130)
      ctx.lineTo(x(from), 130)
      ctx.closePath()
      ctx.fillStyle = color + '22'
      ctx.fill()
    }
    profile(0, track.up.length - 1, UP)
    if (track.down.length) profile(track.up.length - 1, points.length - 1, DOWN)
    ctx.fillStyle = INK
    ctx.fillText(max === min ? min + ' м' : min + ' – ' + max + ' м', 190, 37)
    ctx.fillText(km.toLocaleString('ru-RU', {maximumFractionDigits:2}) + ' км', 190, 151)
  }
  ctx.fillStyle = UP
  ctx.strokeStyle = UP
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.moveTo(10,152)
  ctx.lineTo(24,152)
  ctx.stroke()
  ctx.fillText('Подъём', 29, 156)
  if (track.down.length) {
    ctx.fillStyle = DOWN
    ctx.strokeStyle = DOWN
    ctx.setLineDash([4, 3])
    ctx.beginPath()
    ctx.moveTo(96,152)
    ctx.lineTo(110,152)
    ctx.stroke()
    ctx.fillText('Спуск', 115, 156)
  }
  return canvas
}
