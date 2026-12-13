import { esc, download, icon, openLink } from '../ui/shared.js'
import { extras, sources } from './learn-data.js'
import { readKit, saveKit, addItem, kitText, activeGroups } from './learn-state.js'
import { packingArt } from './learn-art.js'

export function mountChecklist(root, session) {
  const { kit } = session
  const qs = selector => root.querySelector(selector)
  const visible = () => activeGroups(kit).filter(g => g.id !== 'custom' || g.items.length)
  const open = new Set(['avalanche', 'custom', 'extra'])
  const checked = id => kit.checked.includes(id)
  const labels = { avalanche:'avalanche', bindings:'bindings', clothing:'clothing', navigation:'navigation', emergency:'emergency', start:'group' }

  root.innerHTML = `<div class="lr-checklayout">
    <aside class="lr-side">
      <div class="lr-summary">
        <div class="lr-inset">
          <h2>На день в горах</h2>
          <p class="lr-count" aria-live="polite" aria-atomic="true"></p>
          <progress aria-label="Отмеченные пункты"></progress>
        </div>${packingArt()}
      </div>
      <fieldset class="lr-options"><legend>Дополнить список</legend>
      ${extras.map(o=>`<label><input type="checkbox" data-extra="${o.id}" ${kit.options.includes(o.id)?'checked':''}>${esc(o.name)}</label>`).join('')}
      </fieldset>
      <ul class="lr-hints"></ul>
      <div class="lr-actions">
        <button class="btn" data-download>${icon('download',18)} Скачать список</button>
        <button class="link" data-reset>Снять отметки</button>
      </div>
      <div class="lr-confirm" hidden>
        <p>Снять все отметки? Список и добавленные вещи останутся.</p>
        <div class="lr-actions"><button class="btn light" data-yes>Снять все</button><button class="link" data-no>Отмена</button></div>
      </div>
      <p class="lr-note" data-storage role="status"></p>
    </aside>
    <div class="lr-kit">
      <div class="lr-tools"><h2>Чек-лист</h2><label><input type="checkbox" data-todo> Только оставшееся</label></div>
      <div data-list></div>
      <form class="lr-add"><label for="lr-thing">Своя вещь</label>
        <div><input id="lr-thing" name="item" type="text" maxlength="70" required placeholder="Например, термос" autocomplete="off"><button type="submit" class="btn light" aria-label="Добавить вещь">${icon('add',20)}<span>Добавить</span></button></div>
        <p role="status" class="lr-note" data-item-message></p>
      </form>
      <p class="lr-note">Это основа для однодневного выхода. Сверьте её с планом и условиями. Проверку датчиков и навыки работы с лавинным комплектом отметки в списке не заменяют.</p>
      <details class="lr-readmore"><summary>Источники списка</summary>
        ${['essentials','equipment','check','repair'].map(id => openLink(sources[id][1],sources[id][0])).join('')}
      </details>
    </div>
  </div>`

  const list = qs('[data-list]')
  const pendingOnly = qs('[data-todo]')
  const added = qs('[name="item"]')
  const itemMessage = qs('[data-item-message]')
  function storage() {
    const info = qs('[data-storage]')
    info.textContent = session.warning || 'Список хранится в этом браузере. Скачай его на телефон перед выходом.'
    info.classList.toggle('lr-alert', !!session.warning)
  }
  function save() {
    session.warning = saveKit(kit)
    storage()
  }
  function progress() {
    const total = visible().flatMap(g=>g.items)
    const count = total.filter(([id])=>checked(id)).length
    qs('progress').max = total.length
    qs('progress').value = count
    qs('.lr-count').textContent = `Отмечено ${count} из ${total.length}`
    qs('[data-reset]').disabled = kit.checked.length===0
    for (const g of visible()) {
      const span = qs('[data-counter="'+g.id+'"]')
      if(span) span.textContent = g.items.filter(([id])=>checked(id)).length + ' / ' + g.items.length
    }
  }
  function remember() {
    for(const d of list.querySelectorAll('details')) open[d.open ? 'add':'delete'](d.dataset.section)
  }
  function renderItems() {
    qs('.lr-hints').innerHTML = extras.filter(o=>kit.options.includes(o.id)).map(o=>`<li>${esc(o.hint)}</li>`).join('')
    list.innerHTML = visible().map(group=>{
      const items = group.items.filter(([id])=>!pendingOnly.checked || !checked(id))
      if(!items.length) return ''
      const url = group.id==='start'?'/guide/':'/gear/'
      return `<details class="lr-group" data-section="${group.id}" ${open.has(group.id)?'open':''}>
        <summary><span>${esc(group.name)}</span><small data-counter="${group.id}"></small>${icon('down',19)}</summary>
        ${group.notes?`<p class="lr-note">${esc(group.notes)} <a href="${url}#${labels[group.id]}">Подробнее</a></p>`:''}
        ${items.map(([id,name])=>`<div class="lr-row">
          <label><input type="checkbox" data-item="${id}" ${checked(id)?'checked':''}><span>${esc(name)}</span></label>
          ${group.id==='custom'?`<button data-delete="${id}" aria-label="Удалить ${esc(name)}">${icon('close',18)}</button>`:''}
        </div>`).join('')}
      </details>`
    }).join('') || '<p class="lr-note lr-done" tabindex="-1">Все видимые пункты отмечены. Чтобы проверить их, отключи фильтр.</p>'
    progress()
  }
  // Keep native checkbox focus. Rebuild only when the visible rows have changed.
  list.onchange = event=>{
    const box = event.target
    const id = box.dataset.item
    if(!id)return
    kit.checked = kit.checked.filter(k=>k!==id)
    if(box.checked)kit.checked.push(id)
    save()
    if(!pendingOnly.checked) {progress();return}
    const current = box.closest('details')
    const index = [...current.querySelectorAll('[data-item]')].indexOf(box)
    const groupId = current.dataset.section
    const following = current.nextElementSibling?.dataset.section
    remember()
    renderItems()
    const group = qs('[data-section="'+groupId+'"]')
    const boxes = group?.querySelectorAll('[data-item]')
    const next = boxes?.[index] || boxes?.[index-1] || qs('[data-section="'+following+'"] summary') || qs('details.lr-group summary') || qs('.lr-done')
    next?.focus({preventScroll:true})
  }
  list.onclick = event=>{
    const button = event.target.closest('[data-delete]')
    if(!button)return
    const id = button.dataset.delete
    const target = kit.custom.find(([key])=>key===id)
    if(!target)return
    remember()
    kit.custom=kit.custom.filter(([key])=>key!==id)
    kit.checked=kit.checked.filter(key=>key!==id)
    itemMessage.textContent='Удалено из списка — '+target[1]
    renderItems()
    save()
    added.focus()
  }
  qs('.lr-options').onchange = ()=>{
    remember()
    kit.options = [...root.querySelectorAll('[data-extra]:checked')].map(c=>c.dataset.extra)
    const active = new Set(visible().flatMap(g=>g.items.map(([id])=>id)))
    kit.checked=kit.checked.filter(id=>active.has(id))
    open.add('extra')
    save()
    renderItems()
  }
  pendingOnly.onchange = ()=>{remember();renderItems()}
  qs('.lr-add').onsubmit = event=>{
    event.preventDefault()
    const problem = addItem(kit,added.value)
    if(problem){
      itemMessage.textContent=problem
      added.focus()
      return
    }
    itemMessage.textContent='Добавлено в список — '+kit.custom.at(-1)[1]
    added.value=''
    remember()
    open.add('custom')
    renderItems()
    save()
    added.focus()
  }
  qs('[data-download]').onclick = ()=> download('vysota-gear.txt',kitText(kit),'text/plain;charset=utf-8')
  const confirm = qs('.lr-confirm')
  const reset = qs('[data-reset]')
  reset.onclick = ()=>{confirm.hidden=false;qs('[data-no]').focus()}
  qs('[data-no]').onclick = ()=>{confirm.hidden=true;reset.focus()}
  qs('[data-yes]').onclick = ()=>{
    remember()
    kit.checked=[]
    confirm.hidden=true
    renderItems()
    save()
    qs('[data-download]').focus()
  }
  storage()
  renderItems()
}

export function kitSession(){
  return readKit()
}
