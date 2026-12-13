import { esc, icon, download } from '../ui/shared.js'
import {
  packingArt, bootArt, bindingArt, skinArt, skiArt, altitude, terrainArt, positionMarker
} from './learn-art.js'
import { messageText, messageFields } from './learn-state.js'

const control = (name, question, options) => `<fieldset class="lr-choice"><legend>${esc(question)}</legend>
  <div>${Object.entries(options).map(([value,label],i)=>`<label>
    <input type="radio" name="${name}" value="${value}" ${i===0?'checked':''}>
    <span>${esc(label)}</span>
  </label>`).join('')}</div></fieldset>`

const bindings = { pin:'Пиновые', frame:'Рамные', hybrid:'Гибридные' }
const descriptions = {
  up:{
    frame:'Точка вращения перед ботинком. При шаге поднимаются рама, головка и пятка крепления.',
    pin:'Ботинок вращается вокруг пинов у носка. Задняя часть крепления остаётся на лыже.',
    hybrid:'На примере Duke PT видно, как в режиме подъёма ботинок удерживают пины. Горнолыжная пятка остаётся на лыже.',
  },
  down:{
    frame:'Рама зафиксирована на лыже. Ботинок удерживают передняя и задняя части крепления.',
    pin:'В показанной модели пины удерживают носок и пятку ботинка. Конструкция зависит от модели.',
    hybrid:'У Duke PT в режиме спуска ботинок удерживают горнолыжная головка и пятка.',
  },
}
function comparison(root, topic) {
  const controls = {
    bindings:control('frame','Тип креплений',bindings)+control('mode','Режим',{up:'Подъём',down:'Спуск'}),
    skins:control('direction','Движение лыжи',{glide:'Вперёд',grip:'Назад'}),
    skis:control('width','Форма лыжи',{slim:'Уже',wide:'Шире'})
  }
  root.innerHTML = `<figure class="lr-figure">
    <div data-comparison></div>
    <figcaption aria-live="polite"></figcaption>
  </figure>${controls[topic] || ''}`
  function draw() {
    const value=name=>root.querySelector('input[name="'+name+'"]:checked')?.value
    let art, description
    if(topic==='bindings') {
      const frame=value('frame'), mode=value('mode')
      const label=bindings[frame]+(mode==='up'?' крепления на подъёме':' крепления на спуске')
      art=bindingArt(mode,frame,label)
      description=descriptions[mode][frame]
    } else if (topic==='boots') {
      art=bootArt()
      description='BSL ищи на пластике ботинка. Для настройки передай мастеру длину в миллиметрах.'
    } else if (topic==='skins') {
      const dir=value('direction')
      art=skinArt(dir)
      description=dir==='glide'?'Ворс ложится по направлению к пятке и позволяет лыже скользить вперёд.':'При попытке сдвинуть лыжу назад ворс цепляется за снег. На льду сцепления может не хватить.'
    } else if (topic==='skis'){
      art=skiArt(value('width'))
      description=value('width')==='wide'?'При равной длине широкая лыжа даёт больше площади опоры в рыхлом снегу.':'Талия — ширина в самой узкой части лыжи под ботинком. Проверь её при подборе камусов.'
    } else {
      art=packingArt()
      description=topic==='pack'?'Проверь доступ к лопате и щупу, когда рюкзак полностью собран.':'Датчик носят на теле. В отдельный отсек рюкзака кладут щуп и лопату.'
    }
    root.querySelector('[data-comparison]').innerHTML=art
    root.querySelector('figcaption').textContent=description
  }
  draw()
  root.onchange=draw
}
function terrain(root) {
  root.innerHTML=`<figure class="lr-figure">${terrainArt()}<figcaption>Учебный разрез. Горизонтали проведены через 20 м высоты.</figcaption></figure>
  <label class="lr-cut"><span>Точка на склоне <output for="lr-range"></output></span>
  <input type="range" id="lr-range" min="0" max="100" step="1" value="35"></label>`
  const range = root.querySelector('input')
  const result = root.querySelector('output')
  function set() {
    const position = Number(range.value)
    result.value = altitude(position)+' м'
    range.setAttribute('aria-valuetext',result.value+(position===35?' · вершина':position<35?' · слева от вершины':' · справа от вершины'))
    positionMarker(root,position)
  }
  range.oninput=set
  root.querySelector('.lr-art').onclick=e=>{
    const rect = e.currentTarget.getBoundingClientRect()
    range.value = Math.round(((e.clientX-rect.left)*600/rect.width-54)/5)
    set()
  }
  set()
}

function message(root, drafts) {
  const fields = messageFields.map(({id,title,hint})=>`<label>${esc(title)}
    <input required name="${id}" maxlength="140" autocomplete="off" value="${esc(drafts[id])}" placeholder="${esc(hint)}">
  </label>`).join('')
  root.innerHTML=`<form class="lr-message" autocomplete="off">
    <h3>Договорённости на день</h3><p class="lr-note">Данные остаются на странице до перезагрузки. После заполнения выбери, как забрать текст.</p>
    ${fields}
    <label>Текст для отправки<textarea readonly rows="6"></textarea></label>
    <div class="lr-actions"><button class="btn" type="submit" value="copy">Скопировать</button><button class="btn light" type="submit" value="save">${icon('download',17)} TXT</button>
    <button type="button" class="link" data-erase>Очистить</button></div>
    <div role="status" class="lr-note"></div></form>`
  const form = root.querySelector('form')
  const result = form.querySelector('textarea')
  const status = form.querySelector('[role="status"]')
  function update() {
    for(const {id} of messageFields) {
      const input = form.elements.namedItem(id)
      drafts[id]=input.value
      input.setCustomValidity(input.value&&!input.value.trim()?'Заполни поле текстом.':'')
    }
    status.textContent=''
    result.value=messageText(drafts)
  }
  form.oninput=update
  form.onsubmit=async event=>{
    event.preventDefault()
    update()
    if (!form.reportValidity()) return
    if(event.submitter?.value==='save') {
      download('vysota-contact.txt',result.value,'text/plain;charset=utf-8')
      return
    }
    try {
      await navigator.clipboard.writeText(result.value)
      status.textContent='Текст скопирован. Перешли его тому, с кем договорились о связи.'
    } catch {
      result.focus()
      result.select()
      status.textContent='Скопируй выделенный текст вручную или скачай TXT.'
    }
  }
  form.querySelector('[data-erase]').onclick=()=>{
    for(const input of root.querySelectorAll('input')) input.value=''
    update()
    form.elements.namedItem(messageFields[0].id).focus()
  }
  update()
}

export function mountTool(root, post, drafts) {
  if(['boots','skins','bindings','skis','avalanche','pack'].includes(post.id)) comparison(root,post.id)
  else if(post.id==='terrain')terrain(root)
  else if(post.id==='message')message(root,drafts)
  else root.hidden=true
}

export function mountQuiz(root, quiz) {
  if(!quiz)return
  const [question, choices, correct, explanation]=quiz
  root.innerHTML=`<fieldset class="lr-quiz">
    <legend>Проверь себя</legend><p>${esc(question)}</p>
    <div class="lr-actions">${choices.map((s,i)=>`<button type="button" data-index="${i}" aria-pressed="false" class="btn light">${esc(s)}</button>`).join('')}</div>
    <div role="status" class="lr-response"></div></fieldset>`
  root.onclick=e=>{
    const choice=e.target.closest('button[data-index]')
    if(!choice)return
    const success=Number(choice.dataset.index)===correct
    for(const b of root.querySelectorAll('button')) b.setAttribute('aria-pressed',String(choice===b))
    const feedback=root.querySelector('[role="status"]')
    feedback.classList.toggle('lr-alert',!success)
    feedback.textContent=(success?'Верно. ':'Попробуй ещё раз. ')+explanation
  }
}
