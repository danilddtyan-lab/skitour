import { clock, dur, esc, openLink } from './shared.js'
import { daylight } from '../planner/budget.js'
import { metrics } from './conditions-model.js'

const decimal = new Intl.NumberFormat('ru-RU', {maximumFractionDigits: 2})
const hourLabel = h => clock(h * 60)

function reading(metric, value) {
  if (!Number.isFinite(value)) return 'Нет данных'
  const amount = value > 0 && value < 0.01 ? '&lt;0,01' : decimal.format(value).replace('-', '−')
  return amount + '&nbsp;' + metrics[metric].label
}

export function sunlight(date, place) {
  const { sunrise, sunset } = daylight(date, place?.lat, place?.lon)
  if (!Number.isFinite(sunrise) || !Number.isFinite(sunset)) return '<p class="notice">Для этого дня и места расчёта светового дня нет.</p>'
  // Horizontal position is local civil time. Arc height is illustrative.
  const x = minutes => 20 + 600 * minutes / 1440
  const left = x(sunrise), right = x(sunset), mid = (left + right) / 2
  const ticks = Array.from({ length: 25 }, (_, hour) => {
    const pos = x(hour*60)
    return `<path d="M${pos} 87v${hour%6 === 0 ? 9 : 4}"/>`
  }).join('')
  return `<div class="wx-sun">
    <dl class="wx-sun-values">
      <div><dt>Восход</dt><dd>${clock(sunrise)}</dd></div>
      <div><dt>Световой день</dt><dd>${dur(sunset-sunrise)}</dd></div>
      <div><dt>Закат</dt><dd>${clock(sunset)}</dd></div>
    </dl>
    <svg viewBox="0 0 640 122" role="img" aria-label="Световой день с ${clock(sunrise)} до ${clock(sunset)} по Бишкеку">
      <g stroke="#93b0c2" fill="none" stroke-width="1.3"><path d="M20 85H620"/>${ticks}</g>
      <path d="M${left} 85 Q${mid} -47 ${right} 85Z" fill="#fba46b" fill-opacity=".13"/>
      <path d="M${left} 85 Q${mid} -47 ${right} 85" fill="none" stroke="#ffae77" stroke-dasharray="5 4" stroke-width="2"/>
      <path d="M${left} 85H${right}" stroke="#ffac70" stroke-width="4"/>
      <circle cx="${mid}" cy="19" r="11" fill="#ff9058"/>
      ${[left,right].map(p=>`<circle cx="${p}" cy="85" r="4" fill="#fff"/>`).join('')}
      <g fill="#c8dbe5" font-size="16" text-anchor="middle">${[0,6,12,18,24].map(h=>`<text x="${x(h*60)}" y="117">${h}</text>`).join('')}</g>
    </svg>
    <p>Ровный горизонт по ${openLink('https://www.gml.noaa.gov/grad/solcalc/solareqns.PDF','формулам NOAA')}. В ущелье тень может прийти раньше.</p>
  </div>`
}

// Do not bridge missing readings. Rain and snow are amounts for the preceding hour.
export function seriesPlot(rows, key) {
  const spec = metrics[key]
  const values = rows.map(row => row[key])
  const present = values.filter(Number.isFinite)
  if (!present.length) return '<p class="notice">На эту дату нет данных по выбранному показателю.</p>'
  let lo = Math.min(...present), hi = Math.max(...present)
  if (key !== 'temperature_2m') lo = 0
  if (lo === hi) {
    if (key === 'temperature_2m') lo -= 1
    hi += 1
  }
  const x = i => i * 30
  const y = v => Math.round(1000 * 126 * (hi - v)/(hi - lo))/1000 + 9
  let line = '', marks = ''
  values.forEach((v, i) => {
    if (!Number.isFinite(v)) return
    const py = y(v)
    if (spec.bars) {
      marks += `<rect x="${x(i) - 9}" y="${py}" width="18" height="${135 - py}" rx="1"/>`
    } else {
      line += `${Number.isFinite(values[i-1])?'L':'M'}${x(i)} ${py}`
      marks += `<circle cx="${x(i)}" cy="${py}" r="2.9"/>`
    }
  })
  return `<div class="wx-trace" aria-hidden="true">
      <div class="wx-scale"><span>${reading(key,hi)}</span><span>${reading(key,lo)}</span></div>
      <svg width="690" height="144" viewBox="0 0 690 144" preserveAspectRatio="none">
        <g stroke="#c2d1da" stroke-width="1" vector-effect="non-scaling-stroke">
          <path d="M0 9H690M0 72H690M0 135H690" stroke-dasharray="5 4"/>
          ${lo<0 && hi>0 ? `<path d="M0 ${y(0)}H690" stroke="#71889b"/>` : ''}
        </g>
        ${line?`<path d="${line}" fill="none" stroke="#164f73" stroke-width="2.5" vector-effect="non-scaling-stroke"/>`:''}
        <g fill="#164f73">${marks}</g>
      </svg>
      <span class="wx-indicator"></span>
    </div>`
}

export function hourlyDetail(rows, hour) {
  const row = rows[hour]
  const metricsRead = Object.entries(metrics).map(([k, metric]) =>
    `<div><dt>${esc(metric.title)}</dt><dd>${reading(k,row[k])}</dd></div>`
  ).join('')
  return `<h3>${hourLabel(hour)} <small>по Бишкеку</small></h3><dl>${metricsRead}</dl>`
}

export function seriesTable(rows, key) {
  return `<table><caption>${esc(metrics[key].title)} · по Бишкеку</caption>
    <thead><tr><th scope="col">Время</th><th scope="col">Прогноз</th></tr></thead>
    <tbody>${rows.map((row,i)=>`<tr><th scope="row">${hourLabel(i)}</th><td>${reading(key,row[key])}</td></tr>`).join('')}</tbody></table>`
}

export function forecastCredit(report) {
  const received = new Intl.DateTimeFormat('ru-RU',{timeZone:'Asia/Bishkek',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'}).format(report.fetched)
  return `<p class="wx-credit">Модельные данные ${openLink('https://open-meteo.com/','Open-Meteo')} · ${openLink('https://creativecommons.org/licenses/by/4.0/','CC BY 4.0')}.
  Получены ${esc(received)} по Бишкеку. Центр расчётной ячейки ${report.lat.toFixed(4)}°, ${report.lon.toFixed(4)}°${report.elevation===null?'':', расчётная высота '+report.elevation+' м'}.
  Точка модели может отличаться от ориентира. Значения округлены, видимость переведена в километры.</p>`
}
