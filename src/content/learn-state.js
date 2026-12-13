import { extras, groups } from './learn-data.js';

const key = 'vysota:gear:v1';
const standard = [...groups, ...extras].flatMap(group => group.items.map(([id]) => id));
const presets = extras.map(group => group.id);
const cleaned = line => line.trim().replace(/[\s\u0000-\u001F\u007f]+/gu, ' ');

const empty = () => ({ version: 1, options: [], custom: [], checked: [] });

export function readKit(storage) {
  try {
    const text = (storage ?? window.localStorage).getItem(key);
    if (text === null) return { kit: empty() };
    if (text.length > 24000) throw new Error('size');
    const kit = JSON.parse(text);
    const { checked, custom, options, version } = kit;
    if (version !== 1 || ![checked, custom, options].every(Array.isArray)) throw new Error('shape');
    const ids = new Set(standard);
    if (custom.length > 40) throw new Error('limit');
    for (const entry of custom) {
      if (!Array.isArray(entry) || entry.length !== 2) throw new Error('entry');
      const [id, value] = entry;
      if (typeof id !== 'string' || !/^item-\d{1,2}$/.test(id) || ids.has(id) ||
          typeof value !== 'string' || !value.length || value.length > 70 || value !== cleaned(value)) throw new Error('item');
      ids.add(id);
    }
    if (checked.some(id=>!ids.has(id)) || options.some(id=>!presets.includes(id))) throw new Error('key');
    kit.checked = [...new Set(checked)];
    kit.options = [...new Set(options)];
    return { kit };
  } catch (error) {
    const denied = error.name === 'SecurityError';
    return { kit: empty(), warning: denied
      ? 'Браузер запретил сохранение. Отметки доступны до закрытия страницы. Скачай список перед выходом.'
      : 'Предыдущий список прочитать не удалось. Открыт чистый список. Первая правка заменит повреждённую копию.' };
  }
}

export function saveKit(kit, storage) {
  try {
    (storage ?? window.localStorage).setItem(key, JSON.stringify(kit));
    return '';
  } catch {
    return 'Не удалось сохранить отметки на устройстве. Чтобы не потерять их, скачай список.';
  }
}

export function activeGroups(kit) {
  const additions = extras.filter(group => kit.options.includes(group.id)).flatMap(group => group.items);
  return [
    ...groups,
    ...(additions.length ? [{ id: 'extra', name: 'По условиям выезда', items: additions }] : []),
    { id: 'custom', name: 'Мои вещи', items: kit.custom },
  ];
}

export function addItem(kit, input) {
  const name = cleaned(input);
  if (!name || name.length > 70) return 'Напиши название длиной до 70 знаков.';
  if (kit.custom.length >= 40) return 'Можно добавить до 40 своих вещей.';
  const all = [...groups, ...extras].flatMap(s => s.items).concat(kit.custom);
  if (all.some(([, title]) => name.toLowerCase() === title.toLowerCase())) return 'Такой пункт уже есть в списке.';
  let n = 1;
  while (kit.custom.some(([id])=>id === 'item-' + n)) n++;
  kit.custom.push(['item-' + n, name]);
  return '';
}

export function kitText(kit) {
  return [
    'Высота · Список на выезд',
    ...activeGroups(kit).filter(s=>s.items.length).flatMap(s=>[
      '', s.name, ...s.items.map(([id, title])=>(kit.checked.includes(id) ? '[x] ' : '[ ] ') + title),
    ]),
    '', 'Сверь список с условиями, планом и опытом группы. Отметки не подтверждают готовность к выходу.',
  ].join('\n');
}

// Never persisted. The user may explicitly copy or download this route card.
export const messageFields = [
  {id:'date', title:'Дата и время старта', hint:'День и час по Бишкеку'},
  {id:'group', title:'Группа', hint:'Кто идёт и как связаться'},
  {id:'line', title:'Основной маршрут', hint:'Старт, ориентиры, точка разворота'},
  {id:'exit', title:'План возвращения', hint:'Основной и запасной выход, транспорт'},
  {id:'contact', title:'Время связи', hint:'Когда ждать сообщения, часовой пояс'},
  {id:'backup', title:'Если сообщение не пришло', hint:'Какие действия и контакты согласованы'},
]

export function messageText(drafts) {
  return [
    'План выезда в горы',
    ...messageFields.map(({id,title}) => title+' — '+(drafts[id]?.trim()||'…'))
  ].join('\n')
}
