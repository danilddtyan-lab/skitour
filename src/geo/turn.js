import {distance, metrics, pointsOf, splitTrack, validateTrack} from './geometry.js'

export const marked = track => track?.turnSource === 'personal' && Boolean(track.down?.length)

// Never treat a peak, a shared file boundary or an old automatic split as a decision.
export function reviewLine(track, saved = false) {
  validateTrack(track)
  if (marked(track) || !track.down.length) return track
  const source = track.inferred ? 'peak' : saved ? 'legacy' : 'joint'
  return {name:track.name, marks:track.marks, up:pointsOf(track), down:[],
    hint:{index:track.up.length - 1, source}}
}

export function unmark(track) {
  return {name:track.name, marks:track.marks, up:pointsOf(track), down:[]}
}

export function markTurn(track, index) {
  validateTrack(track)
  const {up, down} = splitTrack(track, index)
  if (!down.length || !metrics(up).km || !metrics(down).km)
    throw Error('С каждой стороны нужны хотя бы две точки с разными координатами.')
  return {name:track.name, marks:track.marks, up, down, turnSource:'personal'}
}

// Cumulative statistics keep repeated selections O(1) on a phone. The pivot
// belongs to both legs; a missing height there invalidates both verticals.
export function sampleStats(track) {
  const points = pointsOf(track)
  const n = points.length
  const km = new Float64Array(n), gain = new Float64Array(n), loss = new Float64Array(n)
  const missing = new Uint32Array(n+1)
  for (let i=0; i<n; i++) {
    const p = points[i], prev = points[i-1]
    missing[i+1] = missing[i] + (p.ele == null ? 1 : 0)
    if (!i) continue
    const change = p.ele != null && prev.ele != null ? p.ele - prev.ele : 0
    km[i] = km[i-1] + distance(prev,p)
    gain[i] = gain[i-1] + Math.max(0,change)
    loss[i] = loss[i-1] + Math.max(0,-change)
  }
  return i => {
    if (!Number.isInteger(i) || i < 1 || i >= n-1 || km[i] <= 0 || km[i] >= km[n-1]) return null
    return {point:points[i], upKm:km[i], downKm:km[n-1]-km[i],
      gain:missing[i+1] ? null : Math.round(gain[i]),
      loss:missing[n] !== missing[i] ? null : Math.round(loss[n-1] - loss[i]),
      extraGain:missing[n] !== missing[i] ? null : Math.round(gain[n-1] - gain[i])}
  }
}

export function extraClimb(gain) {
  if (gain == null) return 'После разворота набор неизвестен. В треке не хватает высот.'
  return gain > 0 ? 'После разворота ещё +' + gain + ' м набора по треку.' : ''
}

export function heightsNote(track, values) {
  if (!track) return ''
  const details = []
  if (!marked(track)) details.push('В старом треке разворот не подтверждён. Проверь точку перед выездом.')
  if (!track.down?.length) return details.join(' ')
  const up = metrics(track.up), down = metrics(track.down)
  const manual = []
  if (up.gain == null || up.gain !== values.gain) manual.push('набор')
  if (down.loss == null || down.loss !== values.loss) manual.push('сброс')
  if (manual.length) details.push('Вручную: ' + manual.join(' и ') + '. Высоты в файле остались прежними.')
  if (values.returnGain == null) {
    details.push('В старом расчёте нет набора после разворота. Проверь его и пересчитай время.')
  } else {
    if (down.gain !== values.returnGain) {
      details.push('Набор после разворота указан вручную: +' + values.returnGain + ' м.')
    }
    if (down.gain !== 0 || values.returnGain !== 0) {
      if (down.gain == null) details.push('В файле не хватает высот.')
      else if (down.gain === 0) details.push('В треке после разворота набора нет.')
      else details.push(extraClimb(down.gain))
      details.push('Набор за день по плану: +' + (values.gain + values.returnGain) + ' м.')
    }
    if (values.returnGain > 0) details.push('Время на повторный набор рассчитано по темпу подъёма.')
  }
  return details.join(' ')
}
