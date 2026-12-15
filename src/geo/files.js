import {checkPoint, samePlace, splitTrack, validateTrack, waypoints, MAX_MARKS, MAX_POINTS} from './geometry.js'

const LIMIT = 5 * 1024 * 1024
const children = (node, tag) => Array.from(node.children).filter(e => e.localName === tag)
const child = (node, tag) => children(node, tag)[0]
const textOf = (node, tag) => child(node, tag)?.textContent?.trim()
const clean = s => Array.from((s || '').replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufffe\uffff]/gu, ' ').trim()).slice(0, 90).join('')
function number(s) {
  if (typeof s !== 'string' || !/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(s.trim()) || !Number.isFinite(Number(s)))
    throw Error('В файле пропущена координата или неверно записано число.')
  return Number(s)
}
function makePoint(lon, lat, ele, name) {
  const point = {lon: number(lon), lat: number(lat), ele: ele == null ? null : number(ele)}
  if (name) point.name = clean(name)
  return checkPoint(point)
}
function fromGPX(root) {
  const point = e => makePoint(e.getAttribute('lon'), e.getAttribute('lat'), textOf(e,'ele'), textOf(e,'name'))
  const tracks = children(root, 'trk')
  const lines = tracks.length
    ? tracks.flatMap(t => children(t, 'trkseg').map(s => children(s, 'trkpt').map(point)))
    : children(root, 'rte').map(t => children(t, 'rtept').map(point))
  const meta = child(root, 'metadata') || root
  const name = textOf(meta, 'name') || textOf(tracks[0] || child(root, 'rte') || root, 'name')
  return {name, lines, marks: children(root, 'wpt').map(point),
    whole:tracks.length===1 && ['Подъём','Спуск'].includes(textOf(tracks[0],'name'))}
}
function fromKML(root) {
  const lines = [], marks = []
  const doc = child(root, 'Document') || root
  const read = (e, s) => {
    if (s.length < 2 || s.length > 3) throw Error('Координата KML должна содержать долготу и широту в одной строке.')
    const mode = textOf(e, 'altitudeMode')
    const elevation = (mode === 'absolute' || e.localName === 'Track' && !mode) ? s[2] : null
    return makePoint(s[0], s[1], elevation)
  }
  const coords = e => (textOf(e,'coordinates') || '').trim().split(/\s+/).map(s => read(e, s.split(',')))
  for (const node of root.getElementsByTagNameNS('*','Placemark')) {
    const name = clean(textOf(node, 'name'))
    for (const e of node.getElementsByTagNameNS('*','*')) {
      switch (e.localName) {
        case 'NetworkLink': throw Error('Сетевые ссылки в KML не поддерживаются.')
        case 'LineString': lines.push(coords(e)); break
        case 'Track': lines.push(children(e,'coord').map(n => read(e, n.textContent.trim().split(/\s+/)))); break
        case 'Point': {
          const entries = coords(e)
          if (entries.length !== 1) throw Error('Ориентир KML содержит несколько координат.')
          marks.push({...entries[0], name: name || 'Ориентир ' + (marks.length + 1)})
          break
        }
      }
    }
  }
  const firstPlace = root.getElementsByTagNameNS('*','Placemark')[0]
  const firstName = firstPlace && textOf(firstPlace,'name')
  return {lines, marks, name: textOf(doc, 'name') || firstName,
    whole:lines.length===1 && ['Подъём','Спуск'].includes(firstName)}
}
export function assemble({lines, name, marks, whole=false}, fallbackName) {
  if (!lines.length || lines.some(l => l.length < 2))
    throw Error('Не нашёл непрерывную линию. Нужен трек GPX или линия KML минимум из двух точек.')
  if (lines.reduce((count,l) => count + l.length, 0) > MAX_POINTS + 1 || marks.length > MAX_MARKS + 3)
    throw Error('Сократи файл до 30 000 точек и 200 ориентиров.')
  const trackName = clean(name) || clean(fallbackName) || 'Мой трек'
  const points = lines[0].slice()
  for (let i = 1; i < lines.length; i++) {
    if (!samePlace(points.at(-1), lines[i][0]) || points.at(-1).ele !== lines[i][0].ele) {
      if (marks.length > MAX_MARKS) throw Error('Уменьши число ориентиров до 200.')
      const error = Error('Линии не сходятся по координатам или высоте. Выбери участок отдельно.')
      error.code = 'SEPARATE_LINES'
      error.data = {name:trackName, lines, marks}
      throw error
    }
    points.push(...lines[i].slice(1))
  }
  // A shared boundary is explicit. Otherwise the summit is only a proposed split.
  let pivot = points.length - 1
  if (lines.length === 2) pivot = lines[0].length - 1
  else if (!whole && points.every(p => p.ele != null)) {
    let highest = 0
    points.forEach((p, i) => { if (p.ele > points[highest].ele) highest = i })
    if (highest > 0) pivot = highest
  }
  const track = splitTrack({name: trackName, up: points, down: [], marks: []}, pivot)
  if (track.down.length && lines.length !== 2) track.inferred = true
  const generated = waypoints(track)
  track.marks = marks.filter(m => !generated.some(p => p.name === m.name && samePlace(p, m)))
  validateTrack(track)
  return track
}

export async function readTrack(file, Parser = globalThis.DOMParser) {
  if (!file || !/\.(gpx|kml)$/i.test(file.name)) throw Error('Выбери файл GPX или KML. Распакуй KMZ перед импортом.')
  if (!file.size || file.size > LIMIT) throw Error('Файл пуст или больше 5 МБ.')
  let xml
  try { xml = new TextDecoder('utf-8', {fatal:true}).decode(await file.arrayBuffer()) }
  catch { throw Error('Не удалось прочитать трек. Сохрани GPX или KML в кодировке UTF-8.') }
  if (/<!\s*(?:DOCTYPE|ENTITY)|<\?xml-stylesheet|<\s*(?:[\w.-]+:)?NetworkLink\b|\0/i.test(xml))
    throw Error('Внешние ссылки KML, DTD и XML-сущности не поддерживаются.')
  const dom = new Parser().parseFromString(xml, 'application/xml')
  const root = dom.documentElement
  if (!root || dom.getElementsByTagNameNS('*','parsererror').length)
    throw Error('Не удалось разобрать XML. Проверь, полностью ли сохранился файл.')
  const kind = file.name.split('.').at(-1).toLowerCase()
  if (root.localName !== kind) throw Error('Содержимое файла не совпадает с расширением GPX или KML.')
  if (dom.getElementsByTagName('*').length > 200000)
    throw Error('В файле слишком много элементов. Экспортируй только линию и ориентиры.')
  return assemble(kind === 'gpx' ? fromGPX(root) : fromKML(root), file.name.replace(/\.[^.]+$/,''))
}

const escaped = s => clean(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const decimal = n => n.toFixed(10).replace(/\.?0+$/, '') || '0'
const gpxPoint = (p, tag) => '<' + tag + ' lat="' + decimal(p.lat) + '" lon="' + decimal(p.lon) + '">' +
  (p.ele == null ? '' : '<ele>' + decimal(p.ele) + '</ele>') +
  (p.name ? '<name>' + escaped(p.name) + '</name>' : '') + '</' + tag + '>'
const coordinates = p => [decimal(p.lon), decimal(p.lat), ...(p.ele == null ? [] : [decimal(p.ele)])].join(',')
const kmlGeometry = (type, pts) => {
  const altitude = pts.some(p => p.ele != null) ? 'absolute' : 'clampToGround'
  return '<' + type + '><altitudeMode>' + altitude + '</altitudeMode><coordinates>' +
    pts.map(coordinates).join(' ') + '</coordinates></' + type + '>'
}
const kmlPlace = (name, geom, style = '') => '<Placemark><name>' + escaped(name) + '</name>' + style + geom + '</Placemark>'

export function exportTrack(t, format, segment = 'all') {
  validateTrack(t)
  if (!['all', 'up', 'down'].includes(segment) || !['gpx','kml'].includes(format)) throw Error('Выбери часть трека и формат файла.')
  if (segment === 'down' && !t.down.length) throw Error('В треке нет отдельной линии спуска.')
  const marks = waypoints(t, segment)
  const lines = [['up', 'Подъём', 'ff855913'], ['down', 'Спуск', 'ff1641c4']]
    .filter(([part]) => t[part].length && (segment === 'all' || segment === part))
  return serialize(t.name, lines.map(([part,title,color])=>({points:t[part],title,color})), marks, format)
}

export function exportSegments(data, format) {
  if (!['gpx','kml'].includes(format)) throw Error('Формат должен быть GPX или KML.')
  const lines=data.lines.map((points,index)=>({points,title:'Участок '+(index+1),color:'ff855913'}))
  return serialize(data.name, lines, data.marks, format)
}

function serialize(name, lines, marks, format) {
  const header = '<?xml version="1.0" encoding="UTF-8"?>\n'
  if (format === 'gpx') return header + '<gpx xmlns="http://www.topografix.com/GPX/1/1" version="1.1" creator="Высота">' +
    '<metadata><name>' + escaped(name) + '</name></metadata>' +
    marks.map(p => gpxPoint(p,'wpt')).join('') +
    lines.map(({points, title}) => '<trk><name>' + title + '</name><trkseg>' +
      points.map(p => gpxPoint(p,'trkpt')).join('') + '</trkseg></trk>').join('') + '</gpx>'
  return header + '<kml xmlns="http://www.opengis.net/kml/2.2"><Document><name>' + escaped(name) + '</name>' +
    lines.map(({points,title,color}) => kmlPlace(title, kmlGeometry('LineString', points),
      '<Style><LineStyle><color>' + color + '</color><width>4</width></LineStyle></Style>')).join('') +
    marks.map((p,i) => kmlPlace(p.name || 'Ориентир ' + (i+1), kmlGeometry('Point',[p]))).join('') +
    '</Document></kml>'
}
