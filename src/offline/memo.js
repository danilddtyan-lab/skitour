import {download, esc, logo} from '../ui/shared.js'
import {memoGraph} from './memo-graph.js'
import {memoContent} from './memo-data.js'

const INK = '#112c40'
const MUTED = '#425f73'
const RUST = '#ae3711'
const PAPER = '#fff'
const SKY = '#e8f1f5'
const WIDTH = 412, PAD = 22, COLUMN = WIDTH - 2 * PAD
const font = (size, weight) => weight + ' ' + size + 'px Atlas, Inter, Arial, sans-serif'

// Split exceptionally long names too, e.g. a waypoint whose title is one GPS identifier.
function wrap(text, ctx, width) {
  const lines = []
  let line = ''
  for (let word of text.trim().split(/\s+/u)) {
    if (line && ctx.measureText(line + ' ' + word).width > width) {
      lines.push(line)
      line = ''
    }
    if (ctx.measureText(word).width > width) {
      for (const char of word) {
        if (line && ctx.measureText(line + char).width > width) {
          lines.push(line)
          line = ''
        }
        line += char
      }
    } else {
      line += (line ? ' ' : '') + word
    }
  }
  if (line) lines.push(line)
  return lines
}

function drawPage(data, graph) {
  const sheet = document.createElement('canvas')
  const ctx = sheet.getContext('2d')
  if (!ctx) throw Error('Браузер не поддерживает PNG. Выбери печать или сохранение в PDF.')
  // Measure and queue drawing first. A change to canvas dimensions erases all pixels.
  const queue = []
  let y = 0
  const box = (x,top,w,h,color) => queue.push(() => {
    ctx.fillStyle = color
    ctx.fillRect(x,top,w,h)
  })
  const text = (value,x,top,size,weight=500,color=INK) => queue.push(() => {
    ctx.font = font(size,weight)
    ctx.fillStyle = color
    ctx.fillText(value,x,top+size)
  })
  function paragraph(value,size=15,weight=500,color=INK,x=PAD,width=WIDTH-PAD-x) {
    if (!value) return
    ctx.font = font(size,weight)
    for (const line of wrap(value,ctx,width)) {
      text(line,x,y,size,weight,color)
      y += Math.ceil(size*1.32)
    }
  }
  function heading(label) {
    y += 16
    box(PAD,y,COLUMN,1.2,'#a7bdc9')
    y += 11
    paragraph(label,18,760)
    y += 7
  }

  box(0,0,WIDTH,50,INK)
  text('Высота',PAD,10,21,790,PAPER)
  text(data.date,151,14,15,620,PAPER)
  y = 65
  paragraph(data.title,23,770)
  paragraph(data.trip,14,530,MUTED)
  y += 12
  box(0,y,WIDTH,119,SKY)
  box(0,y,5,119,RUST)
  text('Разворот не позже',PAD,y+10,15,660)
  text('Запас',247,y+10,15,660)
  text(data.turn,PAD,y+22,54,800,RUST)
  text(data.slack,247,y+39,21,740)
  text(data.limit,PAD,y+85,13,550,MUTED)
  text(data.status,244,y+85,13,710,data.status==='Впритык' ? RUST : INK)
  y += 132
  for (const item of data.back) paragraph(item,17,690)
  y += 7
  paragraph('Время Бишкека (UTC+6). ' + data.basis,13,520,MUTED)
  y += 10
  for (const contact of data.contacts) {
    const top = y
    text(contact.number,PAD,y-2,19,780,RUST)
    paragraph(contact.name,15,650,INK,85)
    y = Math.max(y,top+24)
  }
  heading('План дня')
  for (const row of data.rows) {
    text(row.time,PAD,y,16,740)
    paragraph(row.event,15,660,INK,95)
    paragraph(row.detail,13,510,MUTED,95)
    y += 7
  }
  heading('Запасы времени и дорога')
  for (const remark of data.remarks) {
    paragraph(remark,14,550)
    y += 5
  }
  if (data.notes) {
    heading('Мои заметки')
    paragraph(data.notes)
  }
  if (graph) {
    heading('Мой трек')
    const top = y
    queue.push(() => ctx.drawImage(graph,PAD,top,COLUMN,168))
    y += 178
    paragraph('Координаты WGS 84 · широта, долгота',13,520,MUTED)
    y += 8
    for (const p of data.points.slice(0,data.compactCount)) {
      const start = y
      paragraph(p.name,13,640,INK,PAD,140)
      text(p.coords,172,start,14,580,INK)
      y += 5
    }
    if (data.points.length > data.compactCount) {
      paragraph('Показаны первые шесть ориентиров. Остальные есть в треке и при печати.',13,550,MUTED)
    }
  }
  y += 16
  box(PAD,y,COLUMN,1.2,'#a7bdc9')
  y += 10
  paragraph(data.footer,13,530,MUTED)
  y += 20
  // Retain all text. A long chain scales down instead of being cropped on mobile.
  const scale = Math.min(2.8,4096/y)
  sheet.width = Math.ceil(WIDTH*scale)
  sheet.height = Math.min(4096,Math.ceil(y*scale))
  ctx.fillStyle = PAPER
  ctx.fillRect(0,0,sheet.width,sheet.height)
  ctx.scale(scale,scale)
  for (const paint of queue) paint()
  return sheet
}

export async function downloadMemo(plan) {
  const data = memoContent(plan)
  await document.fonts?.ready
  const graph = plan.track ? memoGraph(plan.track) : null
  const sheet = drawPage(data,graph)
  const png = await new Promise(resolve => sheet.toBlob(resolve,'image/png'))
  if (!png?.size) throw Error('Не удалось сохранить PNG. Выбери печать или сохранение в PDF.')
  download('vysota-' + plan.options.date + '.png',png,'image/png')
}

const printRules = `
  #vs-paper {display:none}
  @media print {
    @page {margin:13mm}
    html,body {height:auto!important;overflow:visible!important;background:white!important}
    body > :not(#vs-paper) {display:none!important}
    #vs-paper {display:block!important; font:10pt/1.35 Atlas,Arial,sans-serif;
      font-variant-numeric:tabular-nums; color:#112c40; overflow-wrap:anywhere}
    #vs-paper * {margin:0; box-sizing:border-box; padding:0; font-family:inherit}
    #vs-paper header,#vs-paper .vs-facts {display:flex;align-items:center;
      justify-content:space-between;gap:5mm;border-bottom:1pt solid #112c40;padding:2.5mm 0}
    #vs-paper header b {display:flex;align-items:center;gap:1mm;font-size:16pt}
    #vs-paper header svg {height:18pt;width:24pt}
    #vs-paper h1 {font-size:18pt;font-weight:750;line-height:1.08;padding:3mm 0 1mm}
    #vs-paper .vs-facts b {display:block;font-size:18pt;letter-spacing:-.03em}
    #vs-paper .vs-facts b.vs-cutoff {font-size:27pt;color:#ae3711}
    #vs-paper .vs-return {padding:3mm 0 1mm;font-weight:700;font-size:12pt}
    #vs-paper .vs-columns {display:grid;grid-template-columns:1fr 1fr;gap:8mm}
    #vs-paper h2 {font-size:12pt;font-weight:740;padding:2.5mm 0 1.5mm;margin-top:3mm;
      border-top:.65pt solid #526c7a; break-after:avoid}
    #vs-paper p {line-height:1.35;font-size:10pt;margin-bottom:1.2mm;break-inside:avoid}
    #vs-paper .vs-detail {font-size:9pt;color:#334f61}
    #vs-paper .vs-step {display:grid;grid-template-columns:14mm 1fr;gap:1mm;
      break-inside:avoid; margin-bottom:1.6mm}
    #vs-paper .vs-step p {margin-bottom:0}
    #vs-paper .vs-mark {display:flex; justify-content:space-between; gap:2mm;
      font-size:9pt;break-inside:avoid}
    #vs-paper .vs-mark span {white-space:nowrap}
    #vs-paper canvas {display:block;width:100%;height:auto;margin:0 0 2mm}
    #vs-paper .vs-contacts {border-top:1pt solid #112c40;break-inside:avoid;padding:2mm 0;margin-top:3mm}
    #vs-paper .vs-contacts b {font-size:12pt}
  }`

export function printMemo(plan) {
  const data = memoContent(plan)
  const graph = plan.track ? memoGraph(plan.track) : null
  const sheet = document.createElement('article')
  sheet.id = 'vs-paper'
  const format = rows => rows.map(line => '<p>'+esc(line)+'</p>').join('')
  sheet.innerHTML = `<style>${printRules}</style>
    <header><b>${logo}</b><span>${esc(data.date)} · Бишкек (UTC+6)</span></header>
    <h1>${esc(data.title)}</h1>
    <p>${esc(data.trip)}</p>
    <div class="vs-facts">
      <div>Разворот не позже<b class="vs-cutoff">${esc(data.turn)}</b></div>
      <div>Запас до разворота<b>${esc(data.slack)}</b></div>
      <div>${esc(data.limit)}<b>${esc(data.status)}</b></div>
    </div>
    <p class="vs-return">${esc(data.back.join(' · '))}</p>
    <p>${esc(data.basis)}</p>
    <div class="vs-columns">
      <div>
        <h2>План дня</h2>
        ${data.rows.map(row=>`<div class="vs-step"><b>${esc(row.time)}</b><div>
          <p>${esc(row.event)}</p><p class="vs-detail">${esc(row.detail)}</p>
          </div></div>`).join('')}
        ${data.notes ? '<h2>Мои заметки</h2><p>'+esc(data.notes)+'</p>' : ''}
      </div>
      <div>
        <h2>Запасы времени и дорога</h2>${format(data.remarks)}
        ${graph ? `<h2>Мой трек</h2><div id="vs-graph"></div>
          <p class="vs-detail">Координаты WGS 84 · широта, долгота</p>
          ${data.points.map(p=>`<p class="vs-mark"><b>${esc(p.name)}</b><span>${esc(p.coords)}</span></p>`).join('')}` : ''}
      </div>
    </div>
    <div class="vs-contacts">
      <p>${data.contacts.map(c=>'<b>'+esc(c.number)+'</b> '+esc(c.name)).join(' · ')}</p>
      <p class="vs-detail">${esc(data.footer)}</p>
    </div>`
  if (graph) sheet.querySelector('#vs-graph').append(graph)
  document.getElementById(sheet.id)?.remove()
  document.body.append(sheet)
  const remove = () => sheet.remove()
  window.addEventListener('afterprint', remove, {once:true})
  try { window.print() }
  catch (err) { remove(); window.removeEventListener('afterprint',remove); throw err }
}
