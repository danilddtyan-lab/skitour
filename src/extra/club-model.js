// Имена полей публичного черновика описаны отдельно от личного дневника.
export const types = {
  trip: 'Выезд', road: 'Дорога', update: 'Изменение на маршруте', suggestion: 'Идея маршрута',
}
export const transport = {
  taxi: 'Такси', minibus: 'Маршрутка', bus: 'Автобус', car: 'Автомобиль', walk: 'Пешком', mixed: 'С пересадками',
}
export const clock = (at = Date.now()) => {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Bishkek', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(at).map(({type, value}) => [type, value]))
  return { date: [parts.year, parts.month, parts.day].join('-'), time: [parts.hour, parts.minute].join(':') }
}

export function check(condition, message = 'Проверьте поля записи.') {
  if (!condition) throw new Error(message)
}

export function string(value, max, required = false) {
  check(typeof value === 'string' && value.length <= max && !/[\x00-\x08\x0b\x0c\x0e-\x1f\u202a-\u202e\u2066-\u2069]/u.test(value))
  const text = value.trim()
  check(text || !required, 'Заполните обязательные поля.')
  return text
}

function quantity(value, max, decimals = 0) {
  if (value === '' || value == null) return null
  check((typeof value === 'number' || typeof value === 'string') && /^\d+(\.\d+)?$/.test(String(value)))
  const result = Number(value)
  check(result >= 0 && result <= max && Number(result.toFixed(decimals)) === result, 'Проверьте введённые числа.')
  return result
}

export function validPhoto(photo) {
  return photo === null || (typeof photo === 'string' && photo.length < 950000 &&
    /^data:image\/jpeg;base64,\/9j\/[a-zA-Z0-9+/]+={0,2}$/.test(photo))
}

export function observation(data, at = Date.now()) {
  const { type, date, mode = '', time = '', areaId = '', photo = null } = data
  check(Object.hasOwn(types, type) && typeof type === 'string')
  check(typeof areaId === 'string' && /^[\da-z-]{0,64}$/.test(areaId))
  const area = string(data.area, 64, true)
  const note = string(data.note ?? '', 1800)
  const cost = quantity(data.cost, 999999)
  const km = quantity(data.km, 500, 2)
  const gain = quantity(data.gain, 20000)
  const now = clock(at)
  check(typeof date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(date) &&
    date >= '1900-01-01' && date <= now.date && !isNaN(Date.parse(date)) &&
    new Date(date).toISOString().slice(0,10) === date, 'Укажите прошедшую дату или сегодня по Бишкеку.')
  check(typeof time === 'string' && (!time || /^([01]\d|2[0-3]):[0-5]\d$/.test(time)),
    'Укажите время в пределах суток.')
  check(date < now.date || time <= now.time, 'Это время в Бишкеке ещё не наступило.')
  check(mode === '' || (typeof mode === 'string' && Object.hasOwn(transport, mode)))
  check(mode || !(type === 'road' || time || cost !== null), 'Укажите, как возвращались.')
  check(type === 'trip' || type === 'road' || note, 'Опишите идею или изменение в заметке.')
  check(validPhoto(photo), 'Не удалось открыть снимок.')
  return { type, area, areaId, date, mode, time, cost, km, gain, note, photo }
}

// Экспорт по белому списку. Экземпляр из базы нельзя просто сериализовать для отправки.
export function draft(record, publicNote = '', includeFare = false) {
  const fields = observation(record)
  const { type, area, areaId, date, mode, time, cost, km, gain } = fields
  const text = string(publicNote, 800)
  check(type === 'trip' || type === 'road' || text, 'Добавьте описание для проверки.')
  return {
    schema: 'vysota.observation/1', status: 'unverified', kind: type, area, areaId: areaId || null,
    observedDate: date, timezone: 'Asia/Bishkek',
    returnTrip: mode ? { mode, departure: time || null, ...(includeFare && cost !== null ? { costKgs: cost } : {}) } : null,
    km, gain, text, reportedAt: new Date().toISOString(),
  }
}

export function summary(items) {
  const trips = items.filter(record => record.type === 'trip')
  function total(key) {
    const measured = trips.filter(t => t[key] !== null)
    return measured.length ? Number(measured.reduce((sum,t) => sum + t[key], 0).toFixed(2)) : null
  }
  return { count: trips.length, km: total('km'), gain: total('gain') }
}

export function revision(previous, fields, action, comments = previous?.comments ?? []) {
  const at = new Date().toISOString()
  const changed = previous ? Object.keys(fields).filter(k => previous[k] !== fields[k]) : []
  return {
    ...fields, schema: 1, id: previous?.id ?? crypto.randomUUID(),
    rev: (previous?.rev ?? 0) + 1, createdAt: previous?.createdAt ?? at, updatedAt: at, comments,
    history: [...(previous?.history ?? []), { at, action, changed }].slice(-50),
  }
}

export function validateRecord(item, parse) {
  check(item?.schema === 1 && typeof item.id === 'string' && /^[a-f0-9-]{36}$/.test(item.id))
  check(Number.isSafeInteger(item.rev) && item.rev > 0)
  check(Array.isArray(item.history) && item.history.length <= 50 && Array.isArray(item.comments) && item.comments.length <= 50)
  const instant = v => typeof v === 'string' && new Date(v).toISOString() === v
  check(instant(item.createdAt) && instant(item.updatedAt))
  for (const event of item.history) {
    check(instant(event.at) && string(event.action, 180, true) && Array.isArray(event.changed))
    event.changed.forEach(key => string(key, 32, true))
  }
  for (const comment of item.comments) check(instant(comment.at) && string(comment.text, 600, true))
  return { ...parse(item), schema: 1, id: item.id, rev: item.rev, createdAt: item.createdAt,
    updatedAt: item.updatedAt, history: item.history, comments: item.comments }
}
