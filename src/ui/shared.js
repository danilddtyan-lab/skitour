export const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'}[c]))
export const formatDate = (date, long=false) => !/^\d{4}-\d{2}-\d{2}$/.test(date) ? 'Дата неизвестна' : new Date(date+'T12:00:00Z').toLocaleDateString('ru-RU',{day:'numeric',month:long?'long':'short',year:long?'numeric':undefined,weekday:long?undefined:'short',timeZone:'Asia/Bishkek'})
export const today = (offset=0) => new Date(Date.now()+21600000+offset*86400000).toISOString().slice(0,10)
export const clock = v => v == null || !Number.isFinite(v) ? '—' : [Math.floor(v/60),v%60].map(x=>('0'+x).slice(-2)).join(':')
export const minutes = s => /^([01]\d|2[0-3]):[0-5]\d$/.test(s) ? +s.slice(0,2)*60+(+s.slice(3)) : null
export const dur = n => n == null ? '—' : (n<0?'−':'')+(Math.abs(n)>=60?Math.floor(Math.abs(n)/60)+' ч ':'')+(Math.abs(n)%60 || !n ? Math.abs(n)%60+' мин':'')
export const modes = {taxi:'Такси',car:'Автомобиль',minibus:'Маршрутка',bus:'Автобус',walk:'Пешком'}
export const options = (obj,selected) => Object.entries(obj).map(([key,label])=>`<option value="${esc(key)}" ${key===String(selected)?'selected':''}>${esc(label)}</option>`).join('')
export const logo = `<svg width="42" height="34" viewBox="0 0 54 42" fill="currentColor" aria-hidden="true"><path d="M0 37 20 3l20 34h-9L20 18 9 37zM34 8l18 29h-9L30 15z"/><path fill="#fa5625" d="m14 37 6-11 7 11z"/></svg>Высота`
const paths={
 arrow:'M4 12h16m-6-6 6 6-6 6', back:'M20 12H4m6-6-6 6 6 6',up:'M6 18 18 6M6 6h12v12',
 bookmark:'M6 4q0-1 1-1h10q1 0 1 1v17l-6-4-6 4z',
 pin:'M19.5 10c0 5.4-7.5 12-7.5 12S4.5 15.4 4.5 10a7.5 7.5 0 1 1 15 0ZM15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z',
 sun:'M17 12a5 5 0 1 1-10 0 5 5 0 0 1 10 0ZM12 2v2M12 20v2M2 12h2m16 0h2M5 5l1.4 1.4m11.2 11.2L19 19M5 19l1.4-1.4M17.6 6.4 19 5',
 sunset:'M2 18h20M5 21h14M6 16a6 6 0 0 1 12 0M12 2v5m-2-2 2 2 2-2M2 15h1m18 0h1M4 8l1.5 1.5m13 0L20 8',
 map:'M3 5l6-2 6 2 6-2v16l-6 2-6-2-6 2zM9 3v16m6-14v16',
 down:'m6 9 6 6 6-6',menu:'M3 6h18M3 12h18M3 18h18',
 person:'M16 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM4 21a8 7 0 0 1 16 0',
 play:'M8 5l11 7-11 7Z',time:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM12 6v6l4 2',
 date:'M4 5h16v16H4zM4 10h16M8 3v4m8-4v4M8 14h2m4 0h2M8 17h2',
 car:'M3 12l3-7h12l3 7v7H3zM2 10h2m16 0h2M3 12h18M6 16h2m8 0h2M5 19v2m14-2v2',
 upload:'M12 3v12m-5-7 5-5 5 5M4 14v6h16v-6', download:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
 close:'M5 5l14 14M19 5 5 19',add:'M12 4v16M4 12h16',
 peaks:'m2 19 8-15 5 9 3-6 5 12ZM7 10l3 2 3-2',
 path:'M8 6a3 3 0 1 1-6 0 3 3 0 1 1 6 0Zm8 12a3 3 0 1 0 6 0 3 3 0 0 0-6 0ZM8 6h8a3 3 0 0 1 0 6H8a3 3 0 0 0 0 6h8',
 compass:'M21.5 12a9.5 9.5 0 1 1-19 0 9.5 9.5 0 1 1 19 0ZM16 8l-2 6-6 2 2-6Z',
 check:'m4 12 5 5L20 6', bag:'M8 8V6a4 4 0 1 1 8 0v2M5 8h14l2 13H3Z',book:'M12 6c-3-2-6-2-10-2v15c4 0 7 .2 10 2 3-2 6-2 10-2V4c-4 0-7 0-10 2Zm0 0v15'
}
export const icon = (name,size=20) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[name]}"/></svg>`
export const openLink = (url,title) => `<a class="link" href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(title)} ${icon('up',16)}</a>`
export const backLink = (url,title) => `<a class="back-link" href="${url}">${icon('back',17)} ${esc(title)}</a>`
export const bookmarks = id => `<button type="button" class="marker" data-star="${esc(id)}" aria-pressed="false" aria-label="Сохранить район">${icon('bookmark',21)}</button>`
export const notice = message => {
 let box = document.getElementById('toast')
 if(!box) return
 clearTimeout(box.timer)
 box.textContent=message
 box.hidden=false
 box.timer=setTimeout(()=>box.hidden=true,4600)
}
export function download(name,content,type){
 const link=document.createElement('a')
 link.href=URL.createObjectURL(content instanceof Blob?content:new Blob([content],{type}))
 link.download=name
 document.body.append(link)
 link.click()
 setTimeout(()=>{URL.revokeObjectURL(link.href);link.remove()},30000)
}
