import locations from '../../data/routes/areas.json' with { type: 'json' }

export const DAYS = 7
export const MAX_AGE = 3 * 60 * 60 * 1_000 // local display policy, not a model update frequency
const MAX_BYTES = 256 * 1024
const offsetMs = 6 * 60 * 60 * 1_000

export function localDate(time = Date.now(), day = 0) {
  return new Date(time + offsetMs + day * 86_400_000).toISOString().slice(0, 10)
}

export function localHour(time = Date.now()) {
  return new Date(time + offsetMs).getUTCHours()
}

export function validDay(day) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return false
  const ms = Date.parse(day + 'T00:00:00Z')
  return Number.isFinite(ms) && new Date(ms).toISOString().startsWith(day)
}

export function inHorizon(day, now = Date.now()) {
  return validDay(day) && day >= localDate(now) && day <= localDate(now, DAYS - 1)
}

// Only IDs in the published catalogue are accepted. No user positions or URL coordinates.
export function station(id) {
  const place = locations.find(item => item.id === id)
  if (!place || !Number.isFinite(place.lat) || !Number.isFinite(place.lon) ||
      Math.abs(place.lat) > 90 || Math.abs(place.lon) > 180) return null
  return {id: place.id, lat: place.lat, lon: place.lon}
}

export const metrics = {
  temperature_2m: {title: 'Температура', units: '°C', label: '°C', min: -100, max: 75},
  wind_speed_10m: {title: 'Ветер', units: 'm/s', label: 'м/с', min: 0, max: 200},
  wind_gusts_10m: {title: 'Порывы', units: 'm/s', label: 'м/с', min: 0, max: 200},
  snowfall: {title: 'Снегопад', units: 'cm', label: 'см', min: 0, max: 500, bars: true},
  precipitation: {title: 'Все осадки', units: 'mm', label: 'мм', min: 0, max: 1_000, bars: true},
  cloud_cover: {title: 'Облачность', units: '%', label: '%', min: 0, max: 100},
  visibility: {title: 'Видимость', units: 'm', label: 'км', min: 0, max: 1_000_000, scale: 0.001},
}

export function weatherURL(id) {
  const pos = station(id)
  if (!pos) throw new Error('У ориентира нет подтверждённых координат.')
  const params = new URLSearchParams({
    latitude: pos.lat.toFixed(5), longitude: pos.lon.toFixed(5),
    timezone: 'Asia/Bishkek', forecast_days: String(DAYS), wind_speed_unit: 'ms',
    temperature_unit: 'celsius', precipitation_unit: 'mm',
    hourly: Object.keys(metrics).join(',')
  })
  return 'https://api.open-meteo.com/v1/forecast?' + params.toString()
}

function invalidResponse() {
  throw new Error('Данные прогноза неполные или относятся к другому времени. Попробуй обновить позже.')
}

export function normalizeForecast(raw, id, fetched = Date.now()) {
  const point = station(id)
  const frame = raw?.hourly
  if (!point || raw?.error || raw?.utc_offset_seconds !== 21600 ||
      !Number.isFinite(raw.latitude) || !Number.isFinite(raw.longitude) ||
      Math.abs(raw.latitude - point.lat) > 0.5 || Math.abs(raw.longitude - point.lon) > 0.5 ||
      !Array.isArray(frame?.time) || frame.time.length !== DAYS * 24) invalidResponse()
  const days = Object.create(null)
  let useful = false
  for (const [index, time] of frame.time.entries()) {
    const date = localDate(fetched, Math.floor(index / 24))
    const hour = String(index % 24).padStart(2, '0')
    if (time !== date + 'T' + hour + ':00') invalidResponse()
    const row = {}
    for (const [key, spec] of Object.entries(metrics)) {
      const values = frame[key]
      const val = values?.[index]
      const valid = raw.hourly_units?.[key] === spec.units && Array.isArray(values) &&
        values.length === frame.time.length && Number.isFinite(val) && val >= spec.min && val <= spec.max
      row[key] = valid ? val * (spec.scale || 1) : null
      if (valid) useful = true
    }
    ;(days[date] ??= []).push(row)
  }
  if (!useful) invalidResponse()
  const elevation = Number.isFinite(raw.elevation) && raw.elevation >= -500 && raw.elevation < 9000
    ? Math.round(raw.elevation) : null
  return { id, fetched, elevation, lat: raw.latitude, lon: raw.longitude, days }
}

export function freshForecast(forecast, id, date, now = Date.now()) {
  return forecast?.id === id && forecast.fetched <= now && now - forecast.fetched < MAX_AGE &&
    inHorizon(date, now) && Object.hasOwn(forecast.days, date)
}

export async function requestForecast(id, signal, fetcher = fetch) {
  const url = weatherURL(id)
  const reply = await fetcher(url, {
    signal, cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer', redirect: 'error'
  })
  if (!reply.ok) {
    if (reply.status === 429) throw new Error('Open-Meteo временно ограничил запросы. Попробуй позже.')
    throw new Error('Open-Meteo не вернул прогноз. Проверь официальные сводки ниже.')
  }
  if (Number(reply.headers.get('content-length')) > MAX_BYTES) invalidResponse()
  // The response is tiny even for a week. Bound decompressed bytes too, before JSON parsing.
  if (!reply.body) invalidResponse()
  const reader = reply.body.getReader()
  let bytes = 0, json = ''
  const decoder = new TextDecoder()
  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      bytes += value.byteLength
      if (bytes > MAX_BYTES) {
        await reader.cancel()
        invalidResponse()
      }
      json += decoder.decode(value, { stream: true })
    }
  } finally {
    reader.releaseLock()
  }
  let data
  try { data = JSON.parse(json + decoder.decode()) } catch { invalidResponse() }
  return normalizeForecast(data, id)
}
