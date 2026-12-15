import {esc, icon, bookmarks, logo, formatDate, modes, options, openLink, backLink} from './shared.js'
import {warnings, emergency} from '../content/sources.js'
import areas from '../../data/routes/areas.json' with {type:'json'}

export const labels={home:'Главная',routes:'Районы',map:'Карта',planner:'Планировщик',conditions:'Условия',gear:'Снаряжение',guide:'База знаний',track:'Мой трек',saved:'Сохранённое',profile:'Мой профиль',journal:'Дневник',about:'О проекте',tour:'Прожить тур'}
const nav=['routes','map','planner','conditions']
const more=['gear','guide','track','journal','tour','about']
const href=id=>'/'+id+'/'
const navItem=(id,page)=>`<a href="${href(id)}" ${id===page?'aria-current="page"':''}>${labels[id]}</a>`
export function header(page){
 return `<a class="skip" href="#main">К содержанию</a><header class="site-header"><div class="wrap headbar">
 <a class="brand" href="/" aria-label="Высота, главная">${logo}</a>
 <nav aria-label="Основные разделы" class="wide-nav">${nav.map(n=>navItem(n,page)).join('')}<details class="dropdown"><summary>Ещё ${icon('down',15)}</summary><div>${more.map(n=>navItem(n,page)).join('')}</div></details></nav>
 <div class="tools"><a href="/saved/" aria-label="Сохранённое" class="saved-nav">${icon('bookmark')}<span>Сохранённое</span><i hidden></i></a><a class="my" href="/profile/" aria-label="Мой профиль">${icon('person')}</a><details class="dropdown small-nav"><summary aria-label="Меню">${icon('menu',24)}</summary><div>${[...nav,'profile',...more].map(n=>navItem(n,page)).join('')}</div></details></div>
 </div></header><div class="offline-note" id="connection" role="status" hidden>Без сети. Доступны данные, сохранённые на этом устройстве.</div>`
}
export const footer = `<footer class="site-end"><div class="wrap"><a href="/" class="brand">${logo}</a><nav aria-label="Дополнительные разделы">${['about','guide','gear','journal','tour'].map(id=>navItem(id)).join('')}</nav><span>Бишкек · Кыргызстан</span></div></footer><div id="toast" role="status" hidden></div>`
export function areaCard(a){
 let n=areas.findIndex(o=>a.id===o.id)+1
 return `<article class="area-card" data-area="${a.id}"><a href="/routes/${a.id}/"><div class="print"><img loading="lazy" width="1010" height="404" alt="" src="/ridge-${n}.webp"></div>
 <div class="card-title"><h3>${esc(a.name)}</h3>${icon('up')}</div><p>${esc(a.summary)}</p></a>${bookmarks(a.id)}</article>`
}
const areaList=()=>`<div class="area-grid">${areas.map(areaCard).join('')}</div>`
const cards = [['path','Добавить свой трек','GPX или KML, профиль высоты и разбор линии','track'],['bag','Собрать рюкзак','Личный список и устройство снаряжения','gear'],['book','Разобраться в скитуре','Поездка, рельеф и работа с группой','guide']]
const home=()=>`<section class="vista">
 <picture><source media="(max-width:700px)" srcset="/ridge-narrow.webp"><img fetchpriority="high" class="backdrop" src="/ridge-0.webp" srcset="/ridge-small.webp 1500w, /ridge-0.webp 2320w" sizes="100vw" alt="" width="2320" height="928"></picture>
 <div class="wrap vista-content"><div class="vista-text">
 <div class="location">${icon('pin',17)} Бишкек и окрестности</div>
 <h1>Скитур в<br>Кыргызстане</h1>
 <p>Выбери район, рассчитай время разворота<br class="wide"> и сохрани план выезда без связи.</p>
 <a class="hero-map" href="/map/">${icon('map',21)} Открыть карту ${icon('arrow',18)}</a>
 </div><a class="go-tour" href="/tour/"><span>${icon('play',18)}</span>Прожить тур</a></div></section>
 <div class="wrap"><form class="quick" action="/planner/" id="quick">
 <label>${icon('pin',22)}<span>Откуда<input name="origin" autocomplete="off" maxlength="55" required value="Бишкек"></span></label>
 <label class="when">${icon('date',22)}<span>Дата выезда<input type="date" required name="date" aria-label="Дата выезда"><b id="pretty-date"></b></span>${icon('down',16)}</label>
 <label>${icon('time',22)}<span>Вернуться к<input type="time" required name="deadline" value="18:00"></span></label>
 <label>${icon('car',23)}<span>Транспорт<select name="mode">${options({taxi:'Такси','no-car':'Без авто',car:'Своя машина',minibus:'Маршрутка',bus:'Автобус',walk:'Пешком'})}</select></span>${icon('down',16)}</label>
 <button class="btn hot" type="submit">Собрать выезд ${icon('arrow',21)}</button></form>
 <div id="resume" hidden></div>
 <section class="block areas-home"><div class="bar"><h2>Районы для скитура</h2><a href="/routes/" class="all-link">Все районы ${icon('arrow',18)}</a></div>${areaList()}</section>
 <section class="block home-guide"><div class="bar"><h2>Перед выездом</h2><a class="all-link" href="/conditions/">Условия в горах ${icon('arrow',18)}</a></div>
 ${cards.map(([i,t,d,l])=>`<a class="rowlink" href="/${l}/">${icon(i,26)}<strong>${t}</strong><span>${d}</span>${icon('up',20)}</a>`).join('')}</section>
 <section class="latest"><span class="eyebrow">${formatDate(areas[0].checkedAt,true)}</span><div><h3>Что нового в атласе</h3><p>Сверили подъезды к трём базам. В Кашка-Суу отдельно отмечены село и дорога к курорту. Для Чункурчака добавили правила комплекса.</p></div><a class="link" href="/about/">Как проверяем данные ${icon('arrow',17)}</a></section>
 </div>`
export const official=()=>`<section class="block"><h2>Официальные сообщения</h2><p class="lede">Перед выездом проверь территорию и время действия сводок. Отсутствие предупреждения ничего не говорит о конкретном склоне.</p>${warnings.map(s=>`<div class="info-line">${openLink(s.url,s.title)}<span>${esc(s.scope)}</span></div>`).join('')}
 <div class="urgent">${emergency.map(s=>openLink(s.url,s.number+' · '+s.name)).join('')}</div></section>`
export const osm=`<small>Координаты и права на данные — в карточках районов. ${openLink('https://www.openstreetmap.org/copyright','© OpenStreetMap contributors')}</small>`
function areaDetail(a){
 let n=areas.indexOf(a)+1
 return `${backLink('/routes/','Все районы')}<div class="area-head"><div><span class="eyebrow">${esc(a.district)} · Район на проверке</span>
 <h1>${esc(a.name)}</h1><p class="lede">${esc(a.summary)}</p><div class="actions"><a href="/planner/?area=${a.id}" class="btn">Собрать свой план ${icon('arrow')}</a>${bookmarks(a.id)}<a class="link" href="/conditions/?area=${a.id}">Условия</a></div></div>
 <figure><img src="/ridge-${n}.webp" alt="" width="1010" height="404"><figcaption>Иллюстрация · ${esc(a.pointName)} · ${a.lat.toFixed(5)}, ${a.lon.toFixed(5)}</figcaption></figure></div>
 <div class="section-pair"><div><h2>Как добраться</h2><p>${esc(a.access)}</p><h3>Обратно в город</h3><p>${esc(a.returnInfo)}</p><h3>Доступ к склону</h3><p>${esc(a.limitations)}</p></div><aside class="slab"><h3>Что ещё нужно проверить</h3><ul>${a.missing.map(s=>'<li>'+esc(s)+'</li>').join('')}</ul><p>Полевой проверки нет. Длина, набор, сброс, профиль и время в пути неизвестны.</p><a class="link" href="/track/?area=${a.id}">Открыть свой GPX или KML ${icon('arrow',17)}</a></aside></div>
 <section class="block"><h2>Ориентир района</h2><p class="lede">Показано положение базы. Старт и линия лыжного маршрута пока не подтверждены.</p><div id="area-map"><a class="link" href="/map/?area=${a.id}">На карте</a></div>${osm}</section>
 <section class="block"><h2>Откуда сведения</h2><p>Проверка открытых источников · ${formatDate(a.checkedAt,true)}</p>${a.sources.map(x=>`<div class="info-line">${openLink(x.url,x.title)}<span>${esc(x.claim)}</span></div>`).join('')}<div class="actions"><a class="btn light" href="/journal/?area=${a.id}">Записать наблюдение</a><a class="link" href="/conditions/?area=${a.id}#alerts">Официальные предупреждения</a></div></section>
 <section class="block"><h2>Другие районы</h2><nav class="actions">${areas.filter(b=>b!==a).map(b=>`<a class="btn light" href="/routes/${b.id}/">${esc(b.name)} ${icon('up')}</a>`).join('')}</nav></section>`
}
export function htmlOf(page,id) {
 if(page==='home')return home()
 if(page==='routes')return id?areaDetail(areas.find(a=>a.id===id)):`<header class="intro"><h1>Районы для скитура</h1><p class="lede">Здесь собраны подъезды к базам и правила прохода. Проверенных лыжных линий пока нет. Свой трек можно изучить и сохранить отдельно.</p><div class="actions"><a class="btn" href="/map/">${icon('map')} Смотреть на карте</a><a href="/track/" class="link">Импорт GPX и KML ${icon('arrow')}</a></div></header><div class="filters"><label>Найти район<input id="search" type="search" placeholder="Название или место"></label><label>Статус<select id="status"><option value="">Все районы</option><option value="candidate">На проверке</option><option value="field_checked">Проверен на месте</option></select></label></div>${areaList()}<p id="empty-list" class="notice" hidden>По таким условиям районов пока нет. <button class="link" type="button" id="clear-search">Сбросить фильтры</button></p><p class="muted footnote">Панорамы на карточках — иллюстрации. Координаты и источники указаны внутри.</p>`
 if(page==='about')return `<h1>О Высоте</h1><p class="lede">Независимый атлас для тех, кто выходит на лыжах из окрестностей Бишкека. Собери дорогу от дома до гор и обратно, сравни свои силы с запасом времени и сохрани план на телефоне.</p>
 <div class="section-pair"><div><h2>Как проверяем данные</h2><p>Пока в атласе три района. Для каждого указаны ориентир, доступ, дата и ссылки. Проверенных в поле маршрутов ещё нет.</p><h3>От ориентира до маршрута</h3><p>Район сначала изучаем по открытым данным. Для полевой проверки нужны собственный трек с понятными правами, проверка обеих дорог, две обратные поездки в разные дни и разбор линии с местным экспертом. Неактуальные линии снимаем с публикации.</p><h3>Что изменилось 13 декабря 2026</h3><p>Подготовили сведения о подъездах к Кашка-Суу, Политеху и Чункурчаку. Добавили самостоятельный расчёт, дневник и сохранение плана на устройство.</p></div>
 <aside class="slab"><h3>Что хранится на устройстве</h3><p>Планы, настройки, дневник, отметки и треки остаются в браузере. Резервные копии делай самостоятельно. Удалить записи можно в соответствующем разделе.</p><p>При включении карт внешние сервисы получают запросы к участкам карты. При открытии прогноза Open-Meteo получает координаты выбранного публичного ориентира.</p><p>Панорамы созданы программно. Они не изображают конкретный склон.</p><a href="/profile/" class="link">Мои настройки ${icon('arrow',16)}</a></aside></div>${official()}`
 return `<div id="app" aria-busy="true"><h1>${esc(labels[page])}</h1><p role="status">Открываем раздел…</p></div>`
}
