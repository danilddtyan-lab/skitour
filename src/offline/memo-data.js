// A single snapshot supplies both the phone image and the print view.
import { clock, dur, formatDate, modes } from '../ui/shared.js'
import { emergency } from '../content/sources.js'
import { validateTrack, waypoints } from '../geo/geometry.js'
import { computeTripBudget } from '../planner/budget.js'
import { heightsNote } from '../geo/turn.js'

const clean = s => String(s ?? '').replace(/[\s\u0000-\u001F\u007F-\u009F\u202A-\u202E\u2066-\u2069]+/gu,' ').trim()
const join = (...fields) => fields.map(clean).filter(Boolean).join(' · ')
const minute = n => Number.isInteger(n) && n >= 0 && n < 1440
const km = n => n.toLocaleString('ru-RU',{ maximumFractionDigits: 2 })
const shortDate = date => date.split('-').reverse().join('.')
const limit = { transport: 'Ограничивает дорога домой', light: 'Ограничивает световой день', both: 'Ограничивают дорога и свет' }

export function roadRows(legs) {
  return legs.map(leg => {
    const path = [leg.from, leg.to].map(clean).filter(Boolean).join(' → ')
    return {
      time: clock(leg.depart),
      event: join(modes[leg.mode], leg.service, path),
      detail: join(
        'До ' + clock(leg.arrival),
        leg.reserveBefore ? 'быть на месте к ' + clock(leg.depart - leg.reserveBefore) + ' (запас ' + dur(leg.reserveBefore).trim() + ')' : '',
        leg.price != null ? leg.price + ' сом' : '',
        leg.checkedAt ? (leg.kind === 'personal' ? 'твоя проверка ' : 'проверка ') + shortDate(leg.checkedAt) : ''
      )
    }
  })
}

function metrics(o, side) {
  const list = o[side+'Segments']
  const up = side === 'up'
  const d = list ? list.reduce((s,p) => s + p.km,0) : o[side+'Km']
  const height = list ? list.reduce((s,p) => s + p.vertical,0) : up ? o.gain : o.loss
  return [Number.isFinite(d) && km(d) + ' км', Number.isFinite(height) && (up ? '+' : '−') + Math.round(height) + ' м'].filter(Boolean).join(' / ')
}

function checked(plan) {
  const r = plan?.result
  const o = plan?.options
  const time = Date.parse(o?.date + 'T00:00:00Z')
  if (!o || !Number.isFinite(time) || !new Date(time).toISOString().startsWith(o.date + 'T') ||
      !['ok','tight'].includes(r?.status) || !Object.hasOwn(limit,r.limit) ||
      ![o.deadline,o.sunset,r.ascentStart,r.summit,r.finish,r.turn,r.depart,r.arrival,r.slack].every(minute) ||
      r.turn - r.summit !== r.slack || r.arrival > o.deadline ||
      ![r.outbound,r.inbound].every(chain => Array.isArray(chain) && chain.every(leg =>
        leg && Object.hasOwn(modes,leg.mode) && minute(leg.depart) && minute(leg.arrival) && leg.depart <= leg.arrival))) {
    throw Error('Перед сохранением памятки заново рассчитай выезд и проверь время возвращения.')
  }
  const current = computeTripBudget(o)
  const keys = ['status','turn','summit','ascentStart','finish','slack','depart','arrival','limit']
  if (keys.some(key => current[key] !== r[key]) ||
      ['outbound','inbound'].some(side => current[side].length !== r[side].length ||
        current[side].some((leg,i) => ['mode','depart','arrival','from','to','reserveBefore','service','checkedAt'].some(key => leg[key] !== r[side][i][key])))) {
    throw Error('Параметры изменились. Рассчитай выезд заново перед сохранением.')
  }
  if (plan.track) validateTrack(plan.track)
  return current
}

export function memoContent(plan) {
  const r = checked(plan)
  const { options: o, track } = plan
  const automaticName = plan.name === plan.areaName + ' · ' + o.date
  const title = (automaticName ? clean(track?.name) : clean(plan.name)) || clean(plan.areaName) || 'Мой выезд'
  const trip = join(plan.origin ? 'Старт: ' + clean(plan.origin) : '', clean(plan.areaName) !== title ? plan.areaName : '')
  const contacts = (plan.emergency?.length ? plan.emergency : emergency).map(({number,name}) => ({ number:clean(number), name:clean(name) }))
  const transition = o.transition ?? 15
  const hasRide = r.inbound.some(l => l.mode !== 'walk')
  const ride = r.inbound.find(l => l.mode !== 'walk') || r.inbound[0]
  const firstLeg = r.inbound[0]
  const back = [
    ...(firstLeg && firstLeg !== ride ? [join('Выйти пешком до ' + clock(firstLeg.depart), firstLeg.to)] : []),
    ...(ride ? [join(modes[ride.mode] + ' ' + clock(ride.depart), ride.service, ride.from)] : []),
    join((firstLeg ? 'Возвращение ' : 'Финиш ') + clock(r.arrival), 'срок ' + clock(o.deadline))
  ]
  const rows = [
    ...roadRows(r.outbound),
    {time:clock(r.ascentStart), event:'Подъём', detail:join(metrics(o, 'up'), dur(r.upMinutes), o.stops ? 'остановки ' + dur(o.stops) : '')},
    {time:clock(r.summit), event:'На развороте по плану', detail:join(plan.pointName, 'переход ' + dur(transition))},
    {time:clock(r.summit + transition), event:o.returnGain ? 'Спуск с повторным набором' : 'Спуск', detail:join(metrics(o, 'down'), o.returnGain ? '+' + km(o.returnGain) + ' м' : '', dur(r.downMinutes))},
    {time:clock(r.finish), event:'Конец спуска по плану', detail:''},
    ...roadRows(r.inbound)
  ]
  const cautious = r.cautious
  const delay = cautious && join('Если движение на ' + o.uncertaintyPct + '% дольше',
    ['ok','tight'].includes(cautious.status)
      ? 'разворот до ' + clock(cautious.turn) + ', запас ' + dur(cautious.slack)
      : cautious.reason)
  const remarks = [...new Set([
    join((hasRide ? 'До посадки ' : 'До срока возврата ') + dur(o.buffer ?? 30), 'до заката ' + dur(o.lightBuffer ?? 60)),
    join(minute(o.sunrise) ? 'Восход ' + clock(o.sunrise) : '', 'Закат ' + clock(o.sunset), 'в ущелье тень возможна раньше'),
    r.totalPrice != null && r.outbound.length + r.inbound.length ? 'Стоимость дороги по плану — ' + r.totalPrice + ' сом' : '',
    r.inbound.length ? 'Время выезда обратно указано с учётом запаса и пересадок. Это последний подходящий по плану вариант.' : '',
    delay, heightsNote(track,o), ...(r.notices || []),
    r.outbound.concat(r.inbound).some(l => !l.checkedAt && l.mode !== 'walk') ? 'Есть участки без даты проверки. Уточни дорогу перед стартом.' : ''
  ].filter(Boolean))]
  const points = track ? waypoints(track).map((p,i) => ({
    name:clean(p.name) || 'Ориентир ' + (i + 1),
    coords:p.lat.toFixed(5) + ', ' + p.lon.toFixed(5)
  })) : []
  const timestamp = new Date(plan.createdAt)
  const creation = Number.isFinite(timestamp.getTime()) ? 'План от ' + timestamp.toLocaleDateString('ru-RU',{timeZone:'Asia/Bishkek'}) : ''
  return {
    title, trip, date:formatDate(o.date,true),
    status:r.status === 'ok' ? 'Сходится по времени' : 'Впритык',
    turn:clock(r.turn), slack:dur(r.slack).trim(), limit:limit[r.limit],
    back, rows, remarks, notes:clean(plan.notes), points,
    compactCount:track ? (track.down.length ? 3 : 2) + 6 : 0, contacts,
    footer:join(creation,'На месте проверь условия и обсуди решение с группой.'),
    basis:'Расчёт времени не оценивает безопасность склона. При необходимости развернись раньше.'
  }
}
