import { sources, sections, lessons } from './learn-data.js'
import { kitSession, mountChecklist } from './learn-gear.js'
import { mountTool, mountQuiz } from './learn-tools.js'
import { icon, esc, openLink } from '../ui/shared.js'
import './learn.css'

function renderArticle(container, page, post, drafts) {
  const topics = page==='gear' ? sections : lessons
  const articleNav = topics.map(({id,title}) =>
    `<a href="#${id}" ${id===post.id?'aria-current="location"':''}>${esc(title)}${icon('arrow',17)}</a>`
  ).join('')
  const select = topics.map(({id,title}) =>
    `<option value="${id}" ${id===post.id?'selected':''}>${esc(title)}</option>`
  ).join('')
  const paragraphs = (post.lines||post.paragraphs).map(([title,line]) =>
    `<section><h3>${esc(title)}</h3><p>${esc(line)}</p></section>`
  ).join('')
  const jump = page==='gear' ? ['/gear/#checklist','Проверить свой список'] : [post.href,post.cta]
  container.innerHTML=`<section class="lr-reader">
    <nav class="lr-side lr-catalog" aria-label="Темы раздела">${articleNav}</nav>
    <label class="lr-topic">Тема<select>${select}</select></label>
    <article tabindex="-1" class="lr-article">
      <header class="lr-lead"><h2>${esc(post.title)}</h2><p>${esc(post.lead)}</p></header>
      <div class="lr-columns">
        <div class="lr-tool"></div><div class="lr-prose">${paragraphs}</div>
      </div>
      <div data-quiz></div>
      <div class="lr-actions">
        <a href="${jump[0]}" class="btn">${esc(jump[1])} ${icon('arrow',18)}</a>
        <a class="link" href="${page==='gear'?'/guide/':'/gear/'}">${page==='gear'?'База знаний':'Снаряжение'}</a>
      </div>
      <details class="lr-readmore">
        <summary>Источники и инструкции</summary>
        ${post.refs.map(id=>openLink(sources[id][1],sources[id][0])).join('')}
      </details>
    </article>
  </section>`
  const tool = container.querySelector('.lr-tool')
  mountTool(tool,post,drafts)
  if(tool.hidden) tool.parentElement.classList.add('lr-textonly')
  if(post.id==='message') tool.parentElement.classList.add('lr-message-layout')
  mountQuiz(container.querySelector('[data-quiz]'),post.quiz)
  container.querySelector('.lr-topic select').onchange=e=>{location.hash=e.target.value}
}

export function mountLearn(container, page) {
  const gear = page==='gear'
  const topics = gear ? sections : lessons
  const session = gear ? kitSession() : null
  const drafts = Object.create(null)
  const events = new AbortController()
  let previous = null
  container.innerHTML=`<div class="lr-app">
    <header class="lr-header"><h1>${gear?'Снаряжение':'База знаний'}</h1>
      ${gear?`<nav aria-label="Снаряжение">
        <a href="#checklist">${icon('check',19)} Список на выезд</a>
        <a href="#bindings">${icon('book',19)} Как устроено</a>
      </nav>`:`<a href="/gear/#checklist" class="link">Список на выезд ${icon('arrow',17)}</a>`}
    </header>
    <div data-current></div>
  </div>`
  const current = container.querySelector('[data-current]')
  function navigate() {
    const id = location.hash.replace(/^#/,'')
    // Leave unrelated anchors (including the site's skip link) to the page.
    if (id && id!=='checklist' && !topics.some(s=>s.id===id) && previous!==null) return
    const post = topics.find(s=>s.id===id) || (gear?null:lessons.find(l=>l.id==='terrain'))
    const next = post?.id || 'checklist'
    if(next===previous)return
    const initial = previous===null
    const hadSelect = document.activeElement?.matches('.lr-topic select')
    const hadSideNav = document.activeElement?.closest('.lr-catalog')
    previous = next
    current.id = next
    if(gear){
      const links=container.querySelectorAll('.lr-header nav a')
      links.forEach((link,i)=>i===Number(!!post)?link.setAttribute('aria-current','page'):link.removeAttribute('aria-current'))
    }
    if(!post)mountChecklist(current,session)
    else renderArticle(current,page,post,drafts)
    if(!initial) {
      if(hadSelect) current.querySelector('.lr-topic select')?.focus({preventScroll:true})
      else if(hadSideNav) current.querySelector('.lr-catalog a[aria-current]')?.focus({preventScroll:true})
      if (container.getBoundingClientRect().top<0) container.scrollIntoView({block:'start'})
    }
  }
  window.addEventListener('hashchange',navigate,{signal:events.signal})
  navigate()
  return () => events.abort()
}
