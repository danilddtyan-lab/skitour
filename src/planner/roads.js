import {clock, minutes, modes} from '../ui/shared.js'

// Keep the editor in sync with the existing IndexedDB record limit.
export const MAX_LEGS = 5
export const scheduled = mode => mode === 'bus' || mode === 'minibus'

export function roadDrafts(prior, mode) {
  const direct = Object.hasOwn(modes, mode) ? mode : 'taxi'
  const restore = legs => !legs.length ? [{mode:'walk'}] : legs.map(({mode, minutes, to, departures, transferMinutes, service, checkedAt}) => ({
    mode, minutes, to, transferMinutes, service, checkedAt,
    departures: departures?.map(clock).join(', ') ?? ''
  }))
  if (prior) return {out: restore(prior.outbound), back: restore(prior.inbound)}
  // Transport modes only: no suggested stop, service, trip time or timetable.
  if (mode === 'no-car') return {
    out: [{mode: 'bus'}, {mode: 'walk'}],
    back: [{mode: 'walk'}, {mode: 'bus'}]
  }
  return {out: [{mode: direct}], back: [{mode: direct}]}
}

function duration(value, min = 0) {
  const n = Number(value)
  return String(value ?? '').trim() && Number.isInteger(n) && n >= min && n < 1440 ? n : null
}

export function readRoad(rows, start, end, direction) {
  if (!rows.length || rows.length > MAX_LEGS) throw Error('Проверь количество участков дороги.')
  let from = start
  return rows.map((row, index) => {
    const label = `${direction}, участок ${index + 1}: `
    const to = index === rows.length - 1 ? end : row.to?.trim()
    if (!to) throw Error(label + 'укажи место пересадки.')
    const mode = row.mode
    if (!Object.hasOwn(modes, mode)) throw Error(label + 'выбери транспорт.')
    const travel = duration(row.minutes, scheduled(mode) ? 1 : 0)
    const transferMinutes = duration(row.transferMinutes ?? 0)
    if (travel == null || transferMinutes == null) throw Error(label + 'проверь время в пути и на пересадку.')
    const leg = {kind: 'personal', mode, minutes: travel, from, to, transferMinutes, departures: null}
    if (scheduled(mode)) {
      const times = String(row.departures ?? '').split(/[\s,;]+/).filter(Boolean).map(minutes)
      if (!times.length || times.includes(null)) throw Error(label + 'укажи отправления в формате ЧЧ:ММ через запятую.')
      leg.departures = [...new Set(times)].sort((a, b) => a - b)
      if (row.service?.trim()) leg.service = row.service.trim()
      if (row.checkedAt) leg.checkedAt = row.checkedAt
    }
    from = to
    return leg
  })
}
