import { clock, types, transport, observation, summary, draft, revision, string, check } from './club-model.js'
import { openBook } from './club-store.js'
import { el, button, options, decimal, dateLabel, dialog, downloadJSON, showHistory, photoData, addPhoto, announce } from './club-ui.js'
import './club.css'

const labels = { type: 'тип', area: 'место', date: 'дата', mode: 'транспорт', time: 'отправление',
  cost: 'стоимость', km: 'дистанция', gain: 'набор', note: 'заметка', photo: 'снимок' }

const journalMarkup = `
  <h1>Дневник выездов</h1>
  <div class="club-topline">
    <p class="club-intro">Запишите, как прошёл день в горах и как добрались домой. Дневник виден только в этом браузере.</p>
    <a class="link" href="#entries" data-jump hidden>К записям ↓</a>
  </div>
  <p role="alert" class="notice" data-warning hidden></p>
  <div class="club-layout">
    <form class="club-panel club-stack" data-entry autocomplete="off">
      <div class="club-topline">
        <h2 tabindex="-1" data-title>Новая запись</h2>
        <button type="button" data-cancel class="link" hidden>Отменить</button>
      </div>
      <div class="club-row">
        <label>Дата выезда<input type="date" name="date" min="1900-01-01" required></label>
        <label>Район<select name="area" required><option value="">Выберите район</option></select></label>
      </div>
      <label hidden data-area>Своё место<input type="text" name="place" maxlength="64" required disabled></label>
      <label>Что записать<select name="type"></select></label>
      <div class="club-row">
        <label>Обратно<select name="mode"><option value="">Не указывать</option></select></label>
        <label>Отправление, Бишкек<input type="time" name="time"></label>
      </div>
      <div class="club-row club-trio">
        <label>Дорога, сом<input name="cost" type="number" inputmode="numeric" min="0" max="999999" placeholder="—"></label>
        <label>Путь, км<input type="number" name="km" inputmode="decimal" step="0.01" min="0" max="500" placeholder="—"></label>
        <label>Набор, м<input type="number" name="gain" inputmode="numeric" min="0" max="20000" placeholder="—"></label>
      </div>
      <label>Личная заметка<textarea name="note" maxlength="1800" rows="3" placeholder="Что пригодится в следующий раз?"></textarea></label>
      <details data-media>
        <summary>Фотография</summary>
        <div data-photo></div>
        <label>JPEG или PNG, до 8 МБ<input type="file" accept="image/jpeg,image/png" name="image"></label>
        <label class="club-check" data-remove hidden><input type="checkbox" name="remove">Убрать снимок</label>
      </details>
      <p class="club-feedback" role="status" data-feedback hidden></p>
      <button class="btn" type="submit" data-submit>Сохранить запись</button>
    </form>
    <section id="entries" class="club-entries" tabindex="-1" aria-label="Мои записи">
      <div class="club-topline">
        <h2>Мои записи</h2>
        <button type="button" class="link" data-export hidden>Скачать дневник</button>
      </div>
      <p role="status" data-saved>Открываем дневник…</p>
      <div data-stats></div>
      <div class="club-row club-filters" data-filters hidden>
        <label>Место<select data-location></select></label>
        <label>Тип записи<select data-kind><option value="">Все записи</option></select></label>
      </div>
      <div data-list></div>
    </section>
  </div>`

// Ориентиры высот не рисуем, пока дневник пуст. Эта виньетка иллюстрирует личную запись.
const emptyMarkup = `
  <svg class="club-art" viewBox="0 0 540 202" aria-hidden="true" fill="none">
    <path fill="#e5eff4" d="M0 148 66 80l37 17 71-70 104 96 113-83 103 88 46-10v84H0Z"/>
    <path fill="#fff" d="m28 123 38-43 37 17 71-70-27 55-14-5-25 38-37-23Zm242 3 121-86-24 55-14-14-57 48Z"/>
    <g stroke="#6b8ca0" stroke-width="1.35">
      <path d="M0 148 66 80l37 17 71-70 104 96 113-83 103 88 46-10M147 82l27-55 21 49 14-12M367 95l24-55 15 38 12-15"/>
      <path fill="#f6f8f9" d="M-6 130q96-46 239 3t311-18v94H-5"/>
      <path d="M4 149q82-40 165-17t125 31M342 165q115-2 177-25" opacity=".5"/>
    </g>
    <g stroke="#112c40" stroke-linecap="round" stroke-linejoin="round" stroke-width="2.2">
      <path d="m298 149 39 5q5 .1 8-3m-52 2 38 5q5 .1 6-1m-25-5 3-12 11-8-1 11-1 10m2-21 1-16 8 14 8-3m-16-9-8 9-10 3m-1 0-15 17m50-22-7 25"/>
      <path fill="#112c40" d="M314 115q2-6 8-3l-1 14-7-1Z"/>
      <circle cx="330" cy="109" r="4" fill="#112c40"/>
      <path d="m324 119 3 13" stroke="#c44117" stroke-width="8"/>
    </g>
    <path stroke="#c44117" stroke-width="1.8" stroke-dasharray="5 5" d="M104 201c136-39 204-22 134-50s-14-21 56-3"/>
  </svg>
  <h3>Первая запись откроет сезон</h3>
  <p class="muted">Дневник сложит километры и набор высоты. Записи о дороге помогут вспомнить, откуда и во сколько удалось уехать.</p>`

function preview(parent, item) {
  const {node, contents} = dialog(parent, 'Отчёт для проверки')
  contents.innerHTML = `
    <p>Проверьте, что хотите передать. Заметка, фото и комментарии останутся в дневнике. Данные о дороге описывают одну поездку.</p>
    <label>Описание для модератора<textarea rows="3" maxlength="800" placeholder="Без адресов, контактов и имён"></textarea></label>
    <label class="club-check"><input type="checkbox">Включить стоимость дороги</label>
    <p class="muted">Содержимое файла</p>
    <pre class="club-preview" tabindex="0"></pre>
    <button class="btn" type="button">Скачать отчёт JSON</button>
    <p class="muted">Файл останется на устройстве. Передать его на проверку можно самостоятельно.</p>`
  const note = contents.querySelector('textarea')
  const cost = contents.querySelector('input')
  const output = contents.querySelector('pre')
  const save = contents.querySelector('button')
  cost.parentElement.hidden = item.cost == null
  let report
  function update() {
    try {
      report = draft(item, note.value, cost.checked)
      output.textContent = JSON.stringify(report, null, 2)
      save.disabled = false
    } catch (err) {
      output.textContent = err.message
      save.disabled = true
    }
  }
  contents.addEventListener('input', update)
  save.onclick = () => downloadJSON('vysota-observation-' + item.date + '.json', report)
  update()
  node.showModal()
}

function renderSummary(root, records) {
  root.replaceChildren()
  const {count, km, gain} = summary(records)
  if (!count) return
  const totals = el('dl','club-stats')
  for (const [title, value] of [['Выезды',count], ['Путь, км',km], ['Набор, м',gain]]) {
    const cell = el('div')
    cell.append(el('dt','', title), el('dd','', value === null ? '—' : decimal(value)))
    totals.append(cell)
  }
  root.append(totals)
  if (records.some(item => item.type === 'trip' && (item.km === null || item.gain === null)))
    root.append(el('p','muted','Суммы учитывают только заполненные поля выездов.'))
}

async function journal(root, areas, signal) {
  root.innerHTML = journalMarkup
  const find = sel => root.querySelector(sel)
  const form = find('[data-entry]')
  const input = form.elements
  const title = find('[data-title]')
  const notice = find('[data-warning]')
  const feedback = find('[data-feedback]')
  const saved = find('[data-saved]')
  const list = find('[data-list]')
  const kind = find('[data-kind]')
  const locationSelect = find('[data-location]')
  const submit = find('[data-submit]')
  const cancel = find('[data-cancel]')
  const archive = find('[data-export]')
  const id = new URL(location.href).searchParams.get('area')
  const region = areas.find(a => a.id === id)?.id ?? ''
  const areaNames = Object.fromEntries(areas.map(a => [a.id, a.name]))
  let editing
  options(input.area, { ...areaNames, other: 'Другое место' })
  options(input.type, types)
  options(kind, types)
  options(input.mode, transport)
  function adapt() {
    const custom = input.area.value === 'other'
    input.place.disabled = !custom
    find('[data-area]').hidden = !custom
    input.mode.required = input.type.value === 'road' || !!(input.time.value || input.cost.value)
    input.mode.options[0].text = input.mode.required ? 'Выберите способ' : 'Не указывать'
    input.note.required = ['update', 'suggestion'].includes(input.type.value)
  }
  function fill(item) {
    form.reset()
    editing = item
    input.area.value = item ? (Object.hasOwn(areaNames,item.areaId) ? item.areaId : 'other') : region
    input.place.value = item?.area ?? ''
    input.date.max = clock().date
    input.date.value = item?.date ?? input.date.max
    if (item) for (const key of ['type','mode','time','cost','km','gain','note']) input[key].value = item[key] ?? ''
    title.textContent = item ? 'Изменить запись' : 'Новая запись'
    submit.textContent = item ? 'Сохранить изменения' : 'Сохранить запись'
    cancel.hidden = !item
    find('[data-media]').open = !!item?.photo
    find('[data-remove]').hidden = !item?.photo
    const image = find('[data-photo]')
    image.replaceChildren()
    addPhoto(image, item?.photo, 'Снимок из дневника')
    announce(feedback, '')
    adapt()
  }
  fill()
  form.addEventListener('input', adapt)
  form.addEventListener('change', adapt)
  input.date.addEventListener('focus', () => { input.date.max = clock().date })
  cancel.onclick = () => { fill(); title.focus() }
  submit.disabled = true
  const book = await openBook('journal', observation, text => announce(notice, text))
  if (signal.aborted) { book.close(); return }
  signal.addEventListener('abort', () => book.close(), { once: true })
  submit.disabled = false
  if (book.damaged) announce(notice, 'Повреждённые записи скрыты. Остальные доступны для выгрузки.')
  const focusList = text => {
    announce(saved, text + (book.temporary ? ' Данные доступны только до обновления страницы.' : ''))
    find('#entries').focus()
  }
  form.onsubmit = async event => {
    event.preventDefault()
    if (submit.disabled) return
    submit.disabled = true
    const original = editing
    const fields = Object.fromEntries(new FormData(form))
    const areaId = fields.area === 'other' ? '' : fields.area
    try {
      const photo = fields.image?.name ? await photoData(fields.image) : fields.remove ? null : original?.photo ?? null
      const item = observation({ ...fields, areaId, area: areaId ? areaNames[areaId] : fields.place, photo })
      const next = revision(original, item, original ? 'Запись изменена' : 'Запись создана')
      await book.save(original, next)
      fill()
      locationSelect.value = kind.value = ''
      render()
      focusList(book.temporary ? 'Запись добавлена временно.' : 'Запись сохранена в этом браузере.')
    } catch (error) {
      announce(feedback, error.message, true)
    } finally { submit.disabled = false }
  }
  archive.onclick = () => {
    const {node,contents} = dialog(root,'Личная копия')
    contents.append(el('p','', 'Файл JSON содержит все записи, фотографии и личные комментарии. Сохраните его в защищённом месте.'),
      button('Скачать все записи', () => {
        downloadJSON('vysota-journal-' + clock().date + '.json', { schema:'vysota.private/1', items:book.items })
        node.close()
      },'btn'))
    node.showModal()
  }

  function remove(item) {
    const {node,contents} = dialog(root,'Удалить запись?')
    const status = el('p','club-feedback')
    contents.append(el('p','',item.area + ' · ' + dateLabel(item.date)),
      el('p','','Фотография и комментарии тоже будут удалены. Отменить это действие нельзя.'),
      status, button('Удалить запись', async () => {
        try {
          await book.save(item, null)
          if (editing?.id === item.id) fill()
          node.close()
          render()
          focusList('Запись удалена.')
        } catch (error) { announce(status,error.message,true) }
      }, 'btn'))
    node.showModal()
  }

  function comments(item) {
    const {node,contents} = dialog(root,'Личные комментарии')
    const thread = el('div','club-thread')
    const form = el('form','club-stack')
    form.innerHTML = '<label>Дополнение к записи<textarea maxlength="600" rows="3" required></textarea></label><p role="status" hidden></p><button type="submit" class="btn">Добавить комментарий</button>'
    contents.append(thread, form)
    const status = form.querySelector('p')
    const field = form.querySelector('textarea')
    const update = () => {
      thread.replaceChildren()
      item.comments.forEach((comment,i) => {
        const row = el('div','club-topline')
        row.append(el('span','muted',dateLabel(comment.at)), button('Удалить', () => {
          change(item.comments.filter((_,j) => j !== i),'Комментарий удалён')
        }))
        thread.append(row, el('p','club-note',comment.text))
      })
    }
    let busy = false
    async function change(messages, action) {
      if (busy) return
      busy = true
      try {
        check(messages.length <= 50, 'В одной записи помещается 50 комментариев.')
        const next = revision(item, observation(item), action, messages)
        await book.save(item, next)
        if (editing?.id === item.id) editing = next
        item = next
        render()
        update()
        announce(status, action)
        if (action === 'Комментарий добавлен') field.value = ''
        field.focus()
      } catch (error) { announce(status, error.message, true) }
      finally { busy = false }
    }
    form.onsubmit = event => {
      event.preventDefault()
      try {
        const text = string(field.value, 600, true)
        change([...item.comments, {at: new Date().toISOString(), text}], 'Комментарий добавлен')
      } catch (error) { announce(status, error.message, true) }
    }
    update()
    node.showModal()
  }

  function row(item) {
    const article = el('article','club-record')
    const top = el('div','club-topline')
    top.append(el('span','muted',dateLabel(item.date)),el('span','muted',types[item.type]))
    article.append(top,el('h3','',item.area))
    addPhoto(article,item.photo,'Снимок из поездки · ' + item.area)
    const line = [item.km != null ? decimal(item.km) + ' км' : '', item.gain != null ? '+' + decimal(item.gain) + ' м' : ''].filter(Boolean)
    if (line.length) article.append(el('p','club-numbers',line.join(' · ')))
    if (item.mode) article.append(el('p','club-return', [
      'Обратно',transport[item.mode],item.time,item.cost != null ? decimal(item.cost) + ' сом' : '',
    ].filter(Boolean).join(' · ')))
    if (item.note) article.append(el('p','club-note',item.note))
    const actions = el('div','club-actions')
    actions.append(button('Отчёт для проверки', () => preview(root,item), 'btn light'),
      button('Комментарии' + (item.comments.length ? ' (' + item.comments.length + ')' : ''), () => comments(item)),
      button('Изменить', () => { fill(item); title.focus() }),
      button('Удалить', () => remove(item), 'link club-delete'))
    article.append(actions)
    if (item.history.length > 1) article.append(showHistory(item,labels))
    return article
  }

  function render() {
    const data = book.items.sort((a,b) => b.date.localeCompare(a.date) || b.updatedAt.localeCompare(a.updatedAt))
    list.replaceChildren()
    const prev = locationSelect.value
    const names = [...new Set(data.map(i => i.area))].sort((a,b) => a.localeCompare(b,'ru'))
    locationSelect.replaceChildren(new Option('Все места',''))
    for (const name of names) locationSelect.add(new Option(name,name))
    locationSelect.value = names.includes(prev) ? prev : ''
    archive.hidden = find('[data-jump]').hidden = data.length === 0
    find('[data-filters]').hidden = data.length < 2
    if (data.length < 2) locationSelect.value = kind.value = ''
    const visible = data.filter(item => (!kind.value || item.type === kind.value) &&
      (!locationSelect.value || item.area === locationSelect.value))
    renderSummary(find('[data-stats]'), visible)
    if (!data.length) {
      const empty = el('div','club-empty')
      empty.innerHTML = emptyMarkup
      list.append(empty)
    } else if (!visible.length) {
      list.append(el('p','muted','Таких записей пока нет.'), button('Сбросить фильтры',() => {
        kind.value = locationSelect.value = ''
        render()
        locationSelect.focus()
      }))
    } else list.append(...visible.map(row))
  }
  locationSelect.onchange = kind.onchange = () => { announce(saved,''); render() }
  announce(saved,'')
  render()
}

export function mountClub(container, page, areas = []) {
  const root = el('div','club')
  container.replaceChildren(root)
  const controller = new AbortController()
  const fail = error => {
    root.replaceChildren(el('h1','', 'Не удалось открыть раздел'), el('p','notice',error.message))
  }
  if (page === 'journal') journal(root, areas, controller.signal).catch(fail)
  else if (page === 'market' && import.meta.env.DEV && import.meta.env.VITE_MARKET_PREVIEW === '1' &&
    ['localhost','127.0.0.1','[::1]'].includes(location.hostname)) {
    import('./club-market.js').then(({ market }) => market(root,controller.signal)).catch(fail)
  } else {
    const link = el('a','link','Вернуться на главную')
    link.href = '/'
    root.append(el('h1','', 'Страница недоступна'),link)
  }
  return () => { controller.abort(); root.remove() }
}
