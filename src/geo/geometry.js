// WGS84 coordinates in degrees. Length is horizontal distance on a mean Earth sphere.
const R = 6371.0088
const RAD = Math.PI / 180
export const EARTH = 2 * Math.PI * 6378137
export const MAX_LAT = 85.05112878
export const MAX_POINTS = 30000
export const MAX_MARKS = 200
export const clamp = (n, lo, hi) => Math.max(lo, Math.min(n, hi))

export function distance(a, b) {
  const h = Math.sin((a.lat - b.lat) * RAD / 2) ** 2 +
    Math.cos(a.lat * RAD) * Math.cos(b.lat * RAD) * Math.sin((a.lon - b.lon) * RAD / 2) ** 2
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)))
}

export function validPosition(point) {
  return point && Number.isFinite(point.lat) && Math.abs(point.lat) <= MAX_LAT &&
    Number.isFinite(point.lon) && point.lon >= -180 && point.lon < 180
}

export function checkPoint(p) {
  if (!validPosition(p)) throw Error('Проверь координаты. Для карты нужна широта до 85° и долгота от −180° до 180°.')
  if (p.ele != null && (!Number.isFinite(p.ele) || p.ele < -12000 || p.ele > 10000))
    throw Error('Высота в треке вне допустимого диапазона.')
  if (p.name != null && (typeof p.name !== 'string' || p.name.length > 180))
    throw Error('Сократи название ориентира до 180 символов.')
  return p
}

export function samePlace(a, b) {
  return a?.lat === b?.lat && a?.lon === b?.lon
}

export function validateTrack(t) {
  if (!t || typeof t.name !== 'string' || !t.name.trim() || t.name.length > 180 ||
      ![t.up, t.down, t.marks].every(Array.isArray) || t.up.length < 2 || t.down.length === 1)
    throw Error('Нужна линия минимум из двух точек и название трека.')
  if (t.up.length + t.down.length > MAX_POINTS + 1 || t.marks.length > MAX_MARKS)
    throw Error('Сократи файл до 30 000 точек линии и 200 ориентиров.')
  for (const line of [t.up, t.down, t.marks]) line.forEach(checkPoint)
  if (t.down.length && !samePlace(t.up.at(-1), t.down[0]))
    throw Error('Линии разорваны. Проверь, где завершается подъём и начинается спуск.')
  if (pointsOf(t).length > MAX_POINTS)
    throw Error('Сократи линию до 30 000 точек.')
  if (pointsOf(t).every(p => samePlace(p, t.up[0])))
    throw Error('Все точки трека совпадают. Нужна линия с разными координатами.')
  return true
}

export function pointsOf({up, down}) {
  return up.concat(down.slice(samePlace(up.at(-1), down[0]) ? 1 : 0))
}

export function splitTrack(track, index) {
  const points = pointsOf(track)
  if (!Number.isInteger(index) || index < 1 || index >= points.length)
    throw Error('Выбери точку разворота на треке после старта.')
  return {...track, up: points.slice(0, index + 1), down: index === points.length - 1 ? [] : points.slice(index)}
}

export function metrics(points) {
  let km = 0, gain = 0, loss = 0, min = Infinity, max = -Infinity
  let known = points.length > 1
  for (let i = 0; i < points.length; i++) {
    const p = checkPoint(points[i]), previous = points[i - 1]
    if (previous) km += distance(previous, p)
    if (p.ele == null) known = false
    else {
      min = Math.min(min, p.ele)
      max = Math.max(max, p.ele)
      if (previous?.ele != null) {
        const delta = p.ele - previous.ele
        if (delta > 0) gain += delta
        else loss -= delta
      }
    }
  }
  return {km, gain: known ? Math.round(gain) : null, loss: known ? Math.round(loss) : null,
    min: known ? Math.round(min) : null, max: known ? Math.round(max) : null}
}

// Normalized Web Mercator coordinates. X may wrap when crossing the date line.
export function project({lat, lon}, anchor = 0.5) {
  const worldX = (lon + 180) / 360
  return {x: worldX + Math.round(anchor - worldX), y: (1 - Math.asinh(Math.tan(lat * RAD)) / Math.PI) / 2}
}
export function unproject({x, y}) {
  return {lat: Math.atan(Math.sinh(Math.PI * (1 - 2 * y))) / RAD, lon: (x - Math.floor(x)) * 360 - 180}
}
export function metresPerPixel(z, y) {
  return EARTH / (256 * 2 ** z * Math.cosh(Math.PI * (1 - 2 * y)))
}

export function waypoints(track, segment = 'all') {
  const pts = []
  const append = (point, name) => pts.push({...point, name})
  if (segment !== 'down') append(track.up[0], 'Старт')
  if (track.down.length) append(track.down[0], 'Разворот')
  if (segment !== 'up' || !track.down.length) append((track.down.length ? track.down : track.up).at(-1), 'Финиш')
  for (const point of track.marks) {
    if (!pts.some(p => p.name === point.name && samePlace(p, point))) pts.push(point)
  }
  return pts
}
