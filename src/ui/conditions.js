import './conditions.css'
import { clock, esc, formatDate, icon, options } from './shared.js'
import { official } from './static.js'
import { DAYS, localDate, localHour, validDay, inHorizon, metrics, station, requestForecast, freshForecast } from './conditions-model.js'
import { sunlight, seriesPlot, hourlyDetail, seriesTable, forecastCredit } from './conditions-chart.js'

const datestr = date => formatDate(date).replace(/\./g,'')
const dateKey = () => new URL(location.href).searchParams.get('date')

function wireChart(host, report, date, state) {
  const rows = report.days[date]
  const choices = Object.fromEntries(Object.entries(metrics).map(([key, item]) => [key, item.title + ', ' + item.label]))
  host.innerHTML = `<div class="wx-report">
    <div class="wx-column">
      <label class="wx-select">Показатель на графике<select>${options(choices, state.metric)}</select></label>
      <div class="wx-plot"></div>
      <div class="wx-axis" aria-hidden="true">${[0,6,12,18,23].map(t=>`<span style="left:${100*t/23}%">${clock(t*60)}</span>`).join('')}</div>
      <label class="wx-slider">Час прогноза<input type="range" min="0" max="23" step="1" value="${state.hour}"></label>
      <details><summary>Таблица по часам</summary><div class="wx-table"></div></details>
    </div>
    <div class="wx-readings" aria-live="polite" aria-atomic="true"></div>
    </div>
    <p class="wx-note">Температура указана на высоте 2 м над землёй, ветер и порывы на высоте 10 м. Осадки и снегопад приведены суммарно за предыдущий час, порывы показывают максимум за этот час. Снегопад уже включён в общие осадки.</p>
    ${forecastCredit(report)}`
  const slider = host.querySelector('input')
  const select = host.querySelector('select')
  const plot = host.querySelector('.wx-plot')
  const detail = host.querySelector('.wx-readings')

  function showHour(hour) {
    state.hour = hour
    slider.value = String(hour)
    slider.setAttribute('aria-valuetext', clock(hour*60) + ' по Бишкеку')
    plot.style.setProperty('--wx-cursor', 100*hour/23 + '%')
    detail.innerHTML = hourlyDetail(rows, hour)
  }
  function showMetric() {
    state.metric = select.value
    plot.innerHTML = seriesPlot(rows, state.metric)
    host.querySelector('.wx-table').innerHTML = seriesTable(rows, state.metric)
  }
  function inspect(e) {
    const graph = plot.querySelector('svg')
    if (!graph) return
    const rect = graph.getBoundingClientRect()
    if (!rect.width) return
    const hour = Math.max(0,Math.min(23,Math.round((e.clientX - rect.left)/rect.width * 23)))
    if (hour !== state.hour) showHour(hour)
  }
  slider.oninput = () => showHour(Number(slider.value))
  select.onchange = showMetric
  plot.onpointerdown = inspect
  plot.onpointermove = e => {
    if (e.pointerType === 'mouse' || e.buttons === 1) inspect(e)
  }
  showMetric()
  showHour(state.hour)
}

export function mountConditions(container, areas, areaId) {
  const available = areas.filter(a => station(a.id))
  const selected = available.find(a => a.id === areaId) ?? available[0]
  if (!selected) {
    container.innerHTML = '<h1>Условия в горах</h1><p class="notice">Пока нет координат для расчёта погоды. Проверь сводки по своему району.</p><div id="alerts">'+official()+'</div>'
    return () => {}
  }
  const requested = dateKey()
  let date = validDay(requested) && requested >= '2006-01-01' && requested <= '2100-12-31' ? requested : localDate()
  let place = selected
  let report = null
  let pending = null
  const state = { metric: 'temperature_2m', hour: date === localDate() ? Math.min(23,localHour()+1) : 12 }
  const scope = new AbortController()

  container.innerHTML = `<div class="wx-shell">
    <div class="wx-top">
      <h1>Условия в горах</h1>
      <a href="#alerts" class="link">Официальные предупреждения ${icon('down',16)}</a>
    </div>
    <div class="wx-place">
      <div class="wx-target">
        <div class="wx-controls">
          <label>Район<select name="wx-area">${options(Object.fromEntries(available.map(a=>[a.id,a.name])),place.id)}</select></label>
          <label>Дата<input name="wx-date" type="date" required min="2006-01-01" max="2100-12-31" value="${date}"></label>
        </div>
        <div class="wx-desc" aria-live="polite"></div>
      </div>
      <div class="wx-daylight"></div>
    </div>
    <section class="wx-forecast" aria-labelledby="wx-title">
      <div class="wx-top">
        <h2 id="wx-title">Прогноз у ориентира</h2>
        <button class="btn wx-load" type="button">Показать прогноз</button>
      </div>
      <p class="wx-about">По кнопке Open-Meteo получит координаты выбранного ориентира. Высота и погода на самом склоне могут сильно отличаться.</p>
      <div class="wx-week" role="group" aria-label="Даты прогноза"></div>
      <p class="wx-status" role="status" aria-live="polite"></p>
      <div class="wx-data"></div>
    </section>
    <div id="alerts" tabindex="-1">${official()}</div>
  </div>`
  const find = selector => container.querySelector(selector)
  const select = find('[name=wx-area]'), input = find('[name=wx-date]')
  const load = find('.wx-load'), status = find('.wx-status'), host = find('.wx-data')
  const week = find('.wx-week')
  let start = ''

  function showDates() {
    if (start !== localDate()) {
      start = localDate()
      week.innerHTML = Array.from({length:DAYS}, (_, i) => {
        const value = localDate(Date.now(), i)
        const label = datestr(value).split(', ')
        return `<button type="button" data-date="${value}"><span>${i ? esc(label[0]) : 'Сегодня'}</span><b>${esc(label[1] || label[0])}</b></button>`
      }).join('')
    }
    for (const b of week.children) {
      b.setAttribute('aria-pressed', String(b.dataset.date === date))
    }
  }

  function showPlace() {
    const point = station(place.id)
    find('.wx-desc').innerHTML = `<p>${icon('pin',18)} ${esc(place.pointName)}</p>
      <small>${point.lat.toFixed(5)}°, ${point.lon.toFixed(5)}° · Время Бишкека, UTC+6</small>
      <a href="/routes/${encodeURIComponent(place.id)}/" class="link">О районе ${icon('arrow',16)}</a>`
    find('.wx-daylight').innerHTML = sunlight(date,point)
    showDates()
  }

  function syncURL() {
    const url = new URL(location.href)
    if (url.protocol === 'file:') return
    url.searchParams.set('area',place.id)
    url.searchParams.set('date',date)
    url.hash = ''
    try { history.replaceState(history.state, '', url) } catch { /* URL state is optional. */ }
  }

  function showForecast(reason = '') {
    const covered = inHorizon(date)
    const ready = freshForecast(report,place.id,date)
    load.disabled = !!pending || !covered
    load.textContent = pending ? 'Получаем прогноз…' : report ? 'Обновить прогноз' : reason ? 'Повторить запрос' : 'Показать прогноз'
    host.replaceChildren()
    host.setAttribute('aria-busy',String(!!pending))
    const offline = navigator.onLine === false
    status.classList.toggle('wx-message',Boolean(reason) || offline || !covered)
    if (!covered) {
      status.textContent = 'На эту дату доступен расчёт светового дня. Для прогноза выбери день с ' +
        formatDate(localDate(),true) + ' по ' + formatDate(localDate(Date.now(),DAYS-1),true) + '.'
    } else if (pending) {
      status.textContent = 'Запрашиваем семь дней для ориентира «' + place.name + '»…'
    } else if (ready) {
      const caption = 'Модельный прогноз · ' + place.name + ' · ' + formatDate(date,true)
      status.textContent = (offline ? 'Связи нет. Показаны ранее полученные данные. ' : '') + caption
      wireChart(host,report,date,state)
    } else {
      status.textContent = reason || (offline
        ? 'Нет сети. Световой день рассчитан на устройстве. Прогноз можно загрузить, когда появится связь.'
        : report ? 'Эти данные устарели. Обнови прогноз.' : 'Выбери дату и нажми «Показать прогноз». Все семь дней загрузятся вместе.')
    }
  }

  function setDate(next) {
    if (next === date && next === input.value) return
    date = next
    input.value = date
    showPlace()
    showForecast()
    syncURL()
  }
  input.onchange = () => {
    if (!validDay(input.value) || !input.checkValidity()) {
      input.value = date
      return
    }
    setDate(input.value)
  }
  week.onclick = e => {
    const button = e.target.closest('button[data-date]')
    if (button) setDate(button.dataset.date)
  }
  select.onchange = () => {
    const next = available.find(p=>p.id === select.value)
    if (!next || next === place) return
    pending?.abort()
    pending = null
    report = null
    place = next
    showPlace()
    showForecast()
    syncURL()
  }

  load.onclick = async () => {
    if (pending || !inHorizon(date)) return
    if (navigator.onLine === false) {
      showForecast()
      return
    }
    const id = place.id
    const controller = pending = new AbortController()
    report = null
    showForecast()
    const timeout = setTimeout(()=>controller.abort(),8000)
    let reason = ''
    try {
      const next = await requestForecast(id, controller.signal)
      if (pending === controller && !controller.signal.aborted) report = next
    } catch (error) {
      if (controller.signal.aborted) reason = 'Сервис не ответил за 8 секунд. Повтори запрос или открой официальные сводки.'
      else if (error instanceof TypeError) reason = 'Не удалось связаться с Open-Meteo. Проверь сеть или открой официальные сводки.'
      else reason = error.message || 'Не удалось прочитать ответ. Попробуй позже.'
    } finally {
      clearTimeout(timeout)
      if (pending === controller) {
        pending = null
        showDates()
        showForecast(reason)
      }
    }
  }

  function verifyAge() {
    if (start !== localDate() || (host.firstChild && !freshForecast(report,place.id,date))) {
      showDates()
      showForecast()
    }
  }
  const watcher = setInterval(verifyAge,60000)
  const opts = {signal:scope.signal}
  window.addEventListener('pageshow', verifyAge,opts)
  document.addEventListener('visibilitychange',verifyAge,opts)
  window.addEventListener('offline',()=>showForecast(),opts)
  window.addEventListener('online',()=>showForecast(),opts)
  showPlace()
  showForecast()
  if (location.hash === '#alerts') find('#alerts').scrollIntoView()
  return () => {
    pending?.abort()
    pending = null
    clearInterval(watcher)
    scope.abort()
  }
}
