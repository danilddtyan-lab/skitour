// Этот модуль используется только в закрытом локальном режиме.
import { check, string, validPhoto, revision } from './club-model.js'

export const categories = {
  skis: 'Лыжи', boots: 'Ботинки', bindings: 'Крепления', skins: 'Камусы', poles: 'Палки',
  clothing: 'Одежда', backpack: 'Обычные рюкзаки',
}
export const condition = { new: 'Новое', good: 'Без повреждений', worn: 'Есть следы использования', repair: 'Требует ремонта' }
export const intent = { sell:'Продам', buy:'Куплю' }
export const states = {
  pending: 'На проверке', approved: 'Одобрено локально', reported: 'Есть жалоба',
  rejected: 'Отклонено', expired: 'Срок истёк',
}
const prohibited = /лавин|датчик|бипер|тр[еэ]нс[ие]вер|трансивер|баллон|рюкзак.{0,18}(?:abs|air)|каск|шлем|вер[её]вк|обвязк|петл|строп|карабин|репшнур|страхов|ледоруб|кошк|лопат|щуп|airbag|avalanche|pieps|beacon|transceiver|helmet|harness|rope|carabiner|black diamond jetforce|предоплат|задаток|аванс|депозит|перевод|оплат[аи]/iu

export function listing(data) {
  const { direction, category, state, status, photo = null, consent } = data
  for (const [key, map] of [[direction,intent],[category,categories],[state,condition],[status,states]])
    check(typeof key === 'string' && Object.hasOwn(map,key))
  const price = Number(data.price)
  check(Number.isInteger(price) && price > 0 && price <= 9999999, 'Укажите цену в сомах в пределах от 1 до 9 999 999.')
  const title = string(data.title,70,true)
  const city = string(data.city,48,true)
  const size = string(data.size,32,true)
  const seller = string(data.seller,33,true).replace(/^@/, '').toLowerCase()
  check(consent === true && /^[a-z][a-z0-9_]{4,31}$/.test(seller),
    'Нужно согласие и имя в Telegram из 5–32 латинских букв, цифр и подчёркиваний.')
  check(validPhoto(photo), 'Выберите корректный снимок.')
  const publicText = [title, size, city].join(' ').normalize('NFKC')
  check(!prohibited.test(publicText), 'Проверьте категорию. Защитное снаряжение и предоплата запрещены.')
  check(!/[@:/\\]|\.\w{2}|(?:\d[\s\-().]*){7}/u.test(publicText), 'Уберите телефоны, ссылки и контакты из описания.')
  return {direction,category,title,size,price,state,city,seller,status,photo,consent}
}

const duration = 30 * 86400000
export function expires(item) { return Date.parse(item.createdAt) + duration }
export function statusAt(item, now = Date.now()) {
  return now >= expires(item) ? 'expired' : item.status
}
export function checkSeller(item, others) {
  if (['rejected','expired'].includes(statusAt(item))) return
  check(others.filter(row => row.seller === item.seller && row.id !== item.id &&
    !['rejected','expired'].includes(statusAt(row))).length < 3, 'Для одного автора доступно до трёх активных объявлений.')
}

export function moderate(item, status, comment = '') {
  const allowed = { pending:['approved','rejected'], approved:['reported'], reported:['approved','rejected'] }
  const from = statusAt(item)
  check(allowed[from]?.includes(status), 'Обновите список перед проверкой объявления.')
  const reason = string(comment,120, status !== 'approved')
  const text = states[status] + (reason ? ' · ' + reason : '')
  return revision(item, listing({...item,status}), text)
}

export function matches(item, query) {
  const needle = (query.search ?? '').trim().toLocaleLowerCase('ru')
  return ['category','direction','state'].every(k => !query[k] || item[k] === query[k]) &&
    (!query.max || item.price <= Number(query.max)) &&
    [item.title,item.city,item.size].some(value => value.toLocaleLowerCase('ru').includes(needle))
}
