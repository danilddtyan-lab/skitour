import {labels,header,footer,htmlOf} from '../src/ui/static.js'
import {esc} from '../src/ui/shared.js'
import areas from '../data/routes/areas.json' with {type:'json'}
const descr = {home:'Скитур в Кыргызстане. Районы рядом с Бишкеком, планирование дороги и времени разворота, личные GPX и KML, план без сети.',planner:'Проверь время разворота и возвращения по своим расстояниям, темпу, дороге и световому дню.',conditions:'Погода у баз и официальные предупреждения Кыргызстана.',track:'Открой личный GPX или KML, изучи профиль и сохрани отдельные участки.',map:'Ориентиры скитурных районов на карте Чуйской области.',routes:'Условия доступа, логистика и источники для районов рядом с Бишкеком.'}
export const paths=['/',...Object.keys(labels).filter(n=>!['home','tour'].includes(n)).map(n=>'/'+n+'/'), ...areas.map(a=>'/routes/'+a.id+'/')]
export const searchable=p=>!['/saved/','/profile/','/journal/','/market/'].includes(p)
export function render(base,path,origin){
 const [,key,id]=path.split('/'),page=key||'home'
 const area=areas.find(a=>a.id===id)
 const name=area?.name||labels[page]||'Локальная проверка'
 const title=page==='home'?'Высота — Скитур в Кыргызстане':name+' · Высота'
 const description=area?.summary??descr[page]??(name+'. Практический атлас скитура в Кыргызстане.')
 const url=origin+path
 const meta=`<title>${esc(title)}</title>
 <meta name="description" content="${esc(description)}">
 <link rel="canonical" href="${url}">
 <meta name="robots" content="${origin.startsWith('https:')&&searchable(path)?'index,follow':'noindex,nofollow'}">
 <meta property="og:type" content="website">
 <meta property="og:locale" content="ru_KG">
 <meta property="og:title" content="${esc(title)}">
 <meta property="og:description" content="${esc(description)}">
 <meta property="og:url" content="${url}">
 <meta property="og:image" content="${origin}/ridge-small.webp">`
 const body=header(page)+`<main id="main" tabindex="-1" data-page="${esc(page)}" data-id="${esc(id)}" class="${page==='home'?'front':'wrap inner'}">${htmlOf(page,id)}<noscript>Для вычислений и сохранения включи JavaScript. Сведения о районах можно читать без него.</noscript></main>`+footer
 return base.replace('<!-- META -->',()=>meta).replace('<!-- SITE -->',()=>body)
}
