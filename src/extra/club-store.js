import { check, validateRecord } from './club-model.js'

// Для приватного режима и отказа хранилища есть временный режим.
// Изменения считаются сохранёнными в базе только после transaction.complete.
export async function openBook(name, parse, onWarning, guard = () => {}) {
  let db
  let current = new Map()
  let damaged = 0
  const warn = 'Хранилище браузера недоступно. Новые записи видны только до закрытия или обновления страницы.'
  const read = rows => {
    const items = new Map()
    damaged = 0
    for (const row of rows) {
      try { items.set(row.id, validateRecord(row, parse)) }
      catch { damaged++ }
    }
    return items
  }
  try {
    db = await new Promise((resolve, reject) => {
      const request = indexedDB.open('vysota-club-v1', 1)
      request.onupgradeneeded = () => {
        for (const key of ['journal', 'market']) request.result.createObjectStore(key, {keyPath: 'id'})
      }
      request.onblocked = request.onerror = () => reject(request.error)
      request.onsuccess = () => resolve(request.result)
    })
    db.onversionchange = () => { db?.close(); db = null; onWarning(warn) }
    current = read(await new Promise((resolve, reject) => {
      const request = db.transaction(name).objectStore(name).getAll()
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error)
    }))
  } catch {
    db?.close()
    db = null
    onWarning(warn)
  }

  function apply(map, previous, next) {
    const id = previous?.id ?? next.id
    check(map.get(id)?.rev === previous?.rev && (!next || next.id === id),
      'Запись изменилась в другой вкладке. Обновите страницу перед сохранением.')
    if (next) {
      const row = validateRecord(next, parse)
      guard(row, [...map.values()])
      map.set(id, row)
    } else map.delete(id)
  }

  async function save(previous, next) {
    if (!db) { apply(current, previous, next); return }
    await new Promise((resolve, reject) => {
      const tx = db.transaction(name, 'readwrite')
      const store = tx.objectStore(name)
      const request = store.getAll()
      let pending, error
      request.onsuccess = () => {
        try {
          pending = read(request.result)
          apply(pending, previous, next)
          if (next) store.put(pending.get(next.id))
          else store.delete(previous.id)
        } catch (e) { error = e; tx.abort() }
      }
      tx.oncomplete = () => { current = pending; resolve() }
      tx.onabort = () => reject(error ?? new Error('Запись не сохранена. Проверьте свободное место и доступ к хранилищу.'))
    })
  }
  return {
    save,
    get items() { return [...current.values()] },
    get damaged() { return damaged },
    get temporary() { return !db },
    close() { db?.close() },
  }
}
