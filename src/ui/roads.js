import {esc, icon, modes, options, today, clock} from './shared.js'
import {MAX_LEGS, scheduled, readRoad, roadDrafts} from '../planner/roads.js'
import {roadRows} from '../offline/memo-data.js'

function legFields(side, row, index, count) {
  // Preserve the original direct-trip field names for the first leg.
  const key = side + (index ? index + 1 : '')
  const direction = side === 'out' ? 'туда' : 'обратно'
  const field = (name, title, attrs, value) =>
    `<label>${title}<input name="${key}${name}" ${attrs} value="${esc(value)}"></label>`
  const duration = 'required type="number" inputmode="numeric" min="0" max="1439"'
  return `<fieldset class="road-leg" data-key="${key}">
    <legend><span>${index + 1}</span> <b></b></legend>
    <div class="road-fields">
      <label>Транспорт<select name="${key}Mode">${options(modes,row.mode)}</select></label>
      ${field('Time','В пути, мин',duration,row.minutes)}
      ${index < count - 1 ? field('Stop','Где пересадка','required type="text" maxlength="55" pattern=".*\\S.*"',row.to) : ''}
      ${index ? field('Transfer','На пересадку, мин',duration,row.transferMinutes ?? 0) : ''}
    </div>
    <div class="road-schedule">
      ${field('Depart','Отправления через запятую','type="text" placeholder="ЧЧ:ММ, ЧЧ:ММ" maxlength="160" autocomplete="off"',row.departures)}
      <details ${row.checkedAt || row.service ? 'open' : ''}>
        <summary>Номер рейса и дата проверки</summary>
        <div class="road-fields">
          ${field('Service','Номер или название','type="text" maxlength="55"',row.service)}
          ${field('Checked','Когда ты сверил рейс',`type="date" max="${today()}"`,row.checkedAt)}
        </div>
      </details>
    </div>
    ${count > 1 ? `<button type="button" class="link" data-remove-leg="${index}" aria-label="Убрать участок ${index+1} ${direction}">Убрать участок</button>` : ''}
  </fieldset>`
}

export function mountRoads(form, prior, mode, invalidate) {
  const f = form.elements
  const initial = roadDrafts(prior, mode)
  function chain(side, title, direction) {
    const box = form.querySelector('[data-road=' + side + ']')
    const legs = () => [...box.querySelectorAll('.road-leg')]
    const drafts = () => legs().map(node => {
      const field = suffix => f[node.dataset.key + suffix]?.value
      return {
        mode: field('Mode'), minutes: field('Time'), to: field('Stop'),
        transferMinutes: field('Transfer'), departures: field('Depart'),
        checkedAt: field('Checked'), service: field('Service')
      }
    })
    function updateLabels() {
      const origin = f.origin.value.trim() || 'Город'
      const place = f.area.value ? f.area.selectedOptions[0].text : 'Свой маршрут'
      let from = side === 'out' ? origin : place
      for (const leg of legs()) {
        const stop = f[leg.dataset.key + 'Stop']
        const to = stop ? stop.value.trim() || 'Пересадка' : side === 'out' ? place : origin
        leg.querySelector('legend b').textContent = from + ' → ' + to
        from = to
      }
    }
    function updateMode(leg, reset) {
      const key = leg.dataset.key
      const fixed = scheduled(f[key + 'Mode'].value)
      const schedule = leg.querySelector('.road-schedule')
      schedule.hidden = !fixed
      for (const input of schedule.querySelectorAll('input')) {
        input.disabled = !fixed
        if (reset) input.value = ''
      }
      f[key + 'Depart'].required = fixed
      f[key + 'Time'].min = fixed ? 1 : 0
    }
    function render(rows) {
      box.innerHTML = `<h3>${title}</h3>
        ${rows.map((r,i) => legFields(side,r,i,rows.length)).join('')}
        <button type="button" class="btn light" data-add-leg ${rows.length >= MAX_LEGS ? 'disabled' : ''}>
          ${icon('add',17)} Добавить участок ${direction}
        </button>`
      legs().forEach(leg => updateMode(leg,false))
      updateLabels()
    }
    render(initial[side])
    f.origin.addEventListener('input', updateLabels)
    f.area.addEventListener('change', updateLabels)
    box.addEventListener('input', event => {
      const key = event.target.closest('.road-leg')?.dataset.key
      if (key && ['Depart','Service'].some(suffix => event.target.name === key + suffix)) {
        // A changed service or timetable has not been verified yet.
        f[key + 'Checked'].value = ''
      }
      updateLabels()
    })
    box.addEventListener('change', event => {
      if (event.target.matches('select')) updateMode(event.target.closest('.road-leg'),true)
    })
    box.addEventListener('click', event => {
      const button = event.target.closest('[data-add-leg],[data-remove-leg]')
      if (!button) return
      const rows = drafts()
      const add = button.hasAttribute('data-add-leg')
      const index = add ? rows.length - 1 : Number(button.dataset.removeLeg)
      if (add) {
        if (rows.length >= MAX_LEGS) return
        rows.push({mode:'walk'})
      } else {
        if (rows.length <= 1) return
        rows.splice(index,1)
      }
      invalidate()
      render(rows)
      const current = legs()[Math.min(index, rows.length-1)]
      current.querySelector(add ? '[name$=Stop]' : 'select').focus()
    })
    return (from, to) => readRoad(drafts(), from, to, title)
  }
  const out = chain('out','Туда','туда')
  const back = chain('back','Обратно','обратно')
  return (origin, place) => ({outbound:out(origin,place), inbound:back(place,origin)})
}

export function itinerary(r) {
  if (!['ok','tight'].includes(r.status)) return ''
  const list = (legs, heading) => !legs.length ? '' : `<h3>${heading}</h3>
    <ol>${roadRows(legs).map(row => `<li><strong>${row.time}</strong>
      <div>${esc(row.event)}<small>${esc(row.detail)}</small></div></li>`).join('')}
    </ol>`
  return `<div class="road-times">
    ${list(r.outbound, 'Туда')}
    <p>Начало подъёма в <strong>${clock(r.ascentStart)}</strong>. Конец спуска по плану в <strong>${clock(r.finish)}</strong>.</p>
    ${list(r.inbound, 'Обратно · крайние отправления')}
  </div>`
}
