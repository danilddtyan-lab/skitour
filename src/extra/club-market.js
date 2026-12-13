import { revision } from './club-model.js'
import { openBook } from './club-store.js'
import { el, options, decimal, dateLabel, button, dialog, showHistory, photoData, addPhoto, announce } from './club-ui.js'
import { listing, categories, condition, intent, states, statusAt, expires, matches, moderate, checkSeller } from './club-market-model.js'

const markup = `
  <h1>Куплю и продам</h1>
  <p class="notice">Локальная проверка доски. Записи видны только в этом браузере. Одобрение, жалобы и контакты работают внутри этого режима.</p>
  <p role="alert" class="notice" data-warning hidden></p>
  <div class="club-layout">
    <form class="club-panel club-stack" data-entry autocomplete="off">
      <h2>Новое объявление</h2>
      <div class="club-row">
        <label>Я хочу<select name="direction" required></select></label>
        <label>Категория<select name="category" required><option value="">Выберите категорию</option></select></label>
      </div>
      <label>Название, модель<input name="title" maxlength="70" required></label>
      <div class="club-row">
        <label>Размер<input name="size" maxlength="32" required></label>
        <label>Цена, сом<input name="price" type="number" min="1" max="9999999" inputmode="numeric" required></label>
      </div>
      <div class="club-row">
        <label>Состояние<select name="state" required><option value="">Укажите состояние</option></select></label>
        <label>Город<input name="city" maxlength="48" required></label>
      </div>
      <label>Снимок, JPEG или PNG до 8 МБ<input type="file" accept="image/jpeg,image/png" name="image"></label>
      <label>Ваше имя в Telegram<input name="seller" maxlength="33" required spellcheck="false" placeholder="@имя_латиницей"></label>
      <p class="muted">Только собственные фото без контактов. До трёх объявлений на автора. Срок 30 дней со дня создания.</p>
      <p class="muted">Исключены предоплата, защитное и лавинное снаряжение, верёвки, обвязки и другое страховочное снаряжение. Крепления проверяет и настраивает мастер.</p>
      <label class="club-check"><input type="checkbox" name="consent" required>Подтверждаю права на фото и согласие показать мой контакт по запросу.</label>
      <p role="status" data-feedback hidden></p>
      <button class="btn" type="submit" disabled>Добавить на проверку</button>
    </form>
    <section id="entries" tabindex="-1" class="club-stack">
      <h2>Объявления</h2>
      <p role="status" data-result hidden></p>
      <form data-search class="club-stack" role="search">
        <div class="club-row">
          <label>Показать<select name="tab"><option value="shown">Одобренные</option><option value="queue">Проверка и жалобы</option><option value="archive">Архив</option></select></label>
          <label>Тип<select name="direction"><option value="">Все типы</option></select></label>
        </div>
        <div class="club-row">
          <label>Снаряжение<select name="category"><option value="">Все категории</option></select></label>
          <label>Состояние<select name="state"><option value="">Любое состояние</option></select></label>
        </div>
        <div class="club-row">
          <label>Модель, город или размер<input type="search" name="search" maxlength="70"></label>
          <label>До, сом<input name="max" type="number" min="1" max="9999999" inputmode="numeric"></label>
        </div>
        <button class="link" type="reset">Сбросить фильтры</button>
      </form>
      <div data-list></div>
    </section>
  </div>`

export async function market(root,signal) {
  root.innerHTML = markup
  const find = s => root.querySelector(s)
  const form = find('[data-entry]')
  const filters = find('[data-search]')
  const list = find('[data-list]')
  const status = find('[data-result]')
  const tabs = filters.elements.tab
  for (const control of [form,filters]) {
    options(control.elements.category,categories)
    options(control.elements.direction,intent)
    options(control.elements.state,condition)
  }
  const book = await openBook('market', listing, message => announce(find('[data-warning]'),message),checkSeller)
  if (signal.aborted) { book.close(); return }
  if (book.damaged) announce(find('[data-warning]'),'Повреждённые объявления скрыты.')
  const submit = form.querySelector('[type=submit]')
  submit.disabled = false
  form.onsubmit = async event => {
    event.preventDefault()
    if (submit.disabled) return
    submit.disabled = true
    const data = Object.fromEntries(new FormData(form))
    const feedback = find('[data-feedback]')
    try {
      const photo = data.image?.name ? await photoData(data.image) : null
      const item = listing({...data, photo, consent:data.consent === 'on', status:'pending'})
      await book.save(null,revision(null,item,'Создано'))
      form.reset()
      announce(feedback,'')
      filters.reset()
      tabs.value = 'queue'
      render()
      announce(status,'Добавлено в локальную очередь на проверку.')
      find('#entries').focus()
    } catch (error) { announce(feedback,error.message,true) }
    finally { submit.disabled = false }
  }

  function review(item, action) {
    const labels = { approved:'Одобрить', reported:'Пожаловаться', rejected:'Отклонить', remove:'Удалить' }
    const {node,contents} = dialog(root,labels[action] + ' объявление?')
    const form = el('form','club-stack')
    form.append(el('p','', item.title + ' · ' + item.city))
    let reason
    if (action === 'approved') {
      const confirmation = el('label','club-check')
      confirmation.innerHTML = '<input type="checkbox" required>Проверены категория, фото, контакт и отсутствие требований о предоплате.'
      form.append(confirmation)
    } else if (action !== 'remove') {
      const label = el('label','','Причина без личных данных')
      reason = el('textarea')
      reason.maxLength = 120
      reason.required = true
      label.append(reason)
      form.append(label)
    }
    const feedback = el('p')
    feedback.setAttribute('role','status')
    const confirm = el('button','btn', labels[action])
    confirm.type = 'submit'
    form.append(feedback,confirm)
    form.onsubmit = async event => {
      event.preventDefault()
      confirm.disabled = true
      try {
        const next = action === 'remove' ? null : moderate(item,action,reason?.value)
        await book.save(item,next)
        node.close()
        if (next) tabs.value = { approved:'shown', rejected:'archive', reported:'queue' }[action]
        render()
        announce(status,next ? states[next.status] + '.' : 'Объявление удалено.')
        find('#entries').focus()
      } catch (error) { announce(feedback,error.message,true) }
      finally { confirm.disabled = false }
    }
    contents.append(form)
    node.showModal()
  }
  function card(item) {
    const state = statusAt(item)
    const entry = el('article','club-record')
    const meta = el('div','club-topline')
    meta.append(el('span','muted',intent[item.direction] + ' · ' + categories[item.category]),
      el('span','muted',states[state]))
    entry.append(meta,el('h3','',item.title),el('p','club-numbers',decimal(item.price) + ' сом · ' + item.city))
    addPhoto(entry,item.photo,item.title)
    entry.append(el('p','',item.size + ' · ' + condition[item.state]),
      el('p','muted','Срок до ' + dateLabel(expires(item))))
    if (item.category === 'bindings') entry.append(el('p','club-return','Проверьте совместимость и настройку креплений у мастера.'))
    const actions = el('div','club-actions')
    if (state === 'approved') {
      actions.append(button('Показать контакт', () => {
        if (statusAt(item) !== 'approved') { render(); return }
        const {node,contents} = dialog(root,'Связь с автором')
        const contact = el('a','link','@' + item.seller + ' · открыть Telegram')
        contact.href = 'https://t.me/' + item.seller
        contact.rel = 'noopener noreferrer nofollow'
        contact.target = '_blank'
        contents.append(el('p','', 'Проверьте снаряжение при встрече. Не переводите предоплату.'),contact)
        node.showModal()
      },'btn light'),button('Пожаловаться',() => review(item, 'reported')))
    } else if (state === 'pending' || state === 'reported') {
      if (state === 'reported') entry.append(el('p','club-return', item.history.at(-1)?.action))
      actions.append(button('Одобрить', () => review(item,'approved'), 'btn light'),
        button('Отклонить',() => review(item,'rejected')))
    }
    actions.append(button('Удалить', () => review(item,'remove'),'link club-delete'))
    entry.append(actions, showHistory(item,{}))
    return entry
  }

  let timer
  function render() {
    clearTimeout(timer)
    const filter = Object.fromEntries(new FormData(filters))
    const group = { shown:['approved'], queue:['pending','reported'], archive:['rejected','expired'] }
    const items = book.items.filter(item => group[filter.tab].includes(statusAt(item)) && matches(item,filter))
      .sort((a,b) => b.updatedAt.localeCompare(a.updatedAt))
    list.replaceChildren(...items.map(card))
    if (!items.length) list.append(el('p','muted','Здесь пока нет объявлений по выбранным условиям.'))
    const delays = items.map(item => expires(item) - Date.now()).filter(delay => delay > 0)
    if (delays.length) timer = setTimeout(render,Math.min(2147483000,...delays)+10)
  }
  filters.onsubmit = e => e.preventDefault()
  filters.oninput = () => { announce(status,''); render() }
  filters.onreset = () => queueMicrotask(render)
  signal.addEventListener('abort', () => { clearTimeout(timer); book.close() },{once:true})
  render()
}
