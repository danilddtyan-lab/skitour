import { check, validPhoto } from './club-model.js'

export const el = (tag, className, label) => {
  const node = document.createElement(tag)
  if (className) node.className = className
  if (label != null) node.textContent = label
  return node
}
export const button = (text, action, className = 'link') => {
  const b = el('button', className, text)
  b.type = 'button'
  b.addEventListener('click', action)
  return b
}
export function options(select, map) {
  for (const [v, label] of Object.entries(map)) select.add(new Option(label, v))
}
export const decimal = n => Number(n).toLocaleString('ru-RU', { maximumFractionDigits: 2 })
export const dateLabel = value => new Date(value).toLocaleDateString('ru-RU', {
  day:'numeric', month:'long', year:'numeric', timeZone:'Asia/Bishkek',
})
export function dialog(parent, title) {
  const node = el('dialog', 'club-dialog')
  node.setAttribute('aria-labelledby','club-dialog-title')
  const h = el('h2', '', title)
  h.id = 'club-dialog-title'
  const contents = el('div', 'club-stack')
  const close = button('Закрыть', () => node.close())
  const row = el('div','club-topline')
  row.append(h, close)
  node.append(row, contents)
  parent.append(node)
  node.addEventListener('close', () => node.remove(), { once:true })
  return { node, contents }
}

export function downloadJSON(name, data) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(data,null,2)], { type:'application/json;charset=utf-8' }))
  const anchor = el('a')
  anchor.download = name
  anchor.href = url
  document.body.append(anchor)
  anchor.click()
  anchor.remove()
  setTimeout(() => URL.revokeObjectURL(url), 30000)
}

export function showHistory(record, names) {
  const entries = el('details','club-log')
  entries.append(el('summary','','История изменений'))
  for (const { at, action, changed } of [...record.history].reverse()) {
    const fields = changed.map(name => names[name]).filter(Boolean)
    entries.append(el('p','muted',dateLabel(at) + ' · ' + action + (fields.length ? ' · ' + fields.join(', ') : '')))
  }
  return entries
}

// JPEG SOF и PNG IHDR читаются до декодирования, чтобы ограничить размер буфера.
export function dimensions(data, mime) {
  const bytes = new DataView(data)
  if (mime === 'image/png' && bytes.getUint32(0) === 0x89504e47 && bytes.getUint32(4) === 0x0d0a1a0a &&
    bytes.getUint32(12) === 0x49484452) return [bytes.getUint32(16),bytes.getUint32(20)]
  if (mime === 'image/jpeg' && bytes.getUint16(0) === 0xffd8) {
    for (let i = 2; i + 8 < bytes.byteLength && bytes.getUint8(i) === 0xff;) {
      while (bytes.getUint8(i) === 0xff) i++
      const code = bytes.getUint8(i++)
      if ([0xc0,0xc1,0xc2].includes(code)) return [bytes.getUint16(i+5), bytes.getUint16(i+3)]
      if (code === 0xda || code === 0xd9) break
      const length = bytes.getUint16(i)
      if (length < 2) break
      i += length
    }
  }
  throw new Error('Неверный формат снимка.')
}

export async function photoData(file) {
  check(file.size > 0 && file.size <= 8 * 1024 ** 2, 'Выберите снимок размером до 8 МБ.')
  let image
  try {
    const [w,h] = dimensions(await file.slice(0, 1024 ** 2).arrayBuffer(), file.type)
    if (!w || !h || w*h > 26000000 || Math.max(w,h)>12000) throw new Error()
    image = await createImageBitmap(file)
    const canvas = el('canvas')
    const scale = Math.min(1,1024 / Math.max(image.width,image.height))
    canvas.width = Math.max(1, Math.round(image.width * scale))
    canvas.height = Math.max(1, Math.round(image.height * scale))
    const context = canvas.getContext('2d',{alpha:false})
    context.fillStyle = '#fff'
    context.fillRect(0,0,canvas.width,canvas.height)
    context.drawImage(image,0,0,canvas.width,canvas.height)
    const jpeg = canvas.toDataURL('image/jpeg',.8)
    if (!validPhoto(jpeg)) throw new Error()
    return jpeg
  } catch { throw new Error('Не удалось прочитать снимок. Выберите JPEG или PNG до 26 мегапикселей.') }
  finally { image?.close() }
}

export function addPhoto(container, src, caption) {
  if (!src || !validPhoto(src)) return
  const img = el('img','club-photo')
  img.loading = 'lazy'
  img.alt = caption
  img.src = src
  container.append(img)
}

export function announce(node, text, error = false) {
  node.textContent = text
  node.hidden = !text
  node.classList.toggle('club-error', error)
  if (error) {
    node.tabIndex = -1
    node.focus()
  }
}
