import { createHash } from 'node:crypto'

// Editorial register for the first candidate-only release. See docs/DATA_POLICY.md.
// The build is offline. Reviewed URLs and text must be updated deliberately together.
const tourism = 'https://tourism.gov.kg/ski-resorts/'
const approvedAreas = new Map([
  ['kashka-suu', {
    name: 'Кашка-Суу', lat: 42.6425696, lon: 74.5203495, checkedAt: '2026-12-13',
    urls: ['https://www.kashka-suu.kg/how-to-get', 'https://ru.wikiroutes.info/bishkek?routes=30073', tourism],
    digest: 'f1ec98ef24e613971cacc10e9741398e40dc19c926b3bc779ac638bcebd5d2e7',
  }],
  ['chunkurchak', {
    name: 'Чункурчак', lat: 42.63937, lon: 74.62884, checkedAt: '2026-12-13',
    urls: ['https://chunkurchak.kg/location/', 'https://chunkurchak.kg/contact', 'https://mapcarta.com/N4963602737'],
    digest: '49c67f43d16c1905b4394a33b6a31e339f48243d2b2f1807766229453961471c',
  }],
  ['politeh', {
    name: 'Политех', lat: 42.645806, lon: 74.504843, checkedAt: '2026-12-13',
    urls: [tourism, 'https://urbanplaces.su/kg_chujskaya-oblast/alamudunskij-rajon-s-kashka-suu/card-446745-politeh',
      'https://xionia.com/snow-atlas/resorts/polytech-ski-resort/'],
    digest: '31bd976fab8ca02b6cc8544ea4a4146faaec389c9899fb194753986f2765951f',
  }],
])

const approvedWarnings = new Map([
  ['https://www.meteo.kg/ru/avalanche-warning', '213f47b67205c8f4809fb61b25460dce20c557fba8821d94ec682ea5b0390a74'],
  ['https://www.meteo.kg/ru/alarms', '9412b9a113ee8032d87351c3f673dd806c0e1f816fd49f92fcb53e94e000a74b'],
  ['https://www.mchs.gov.kg/ru/news/', 'dd74ff3ce3527ffb83eba6f61b4fc8eb00a4e0997229332b711d75aba9fd727f'],
  ['https://www.meteo.kg/ru/forecast', 'c1d67a6aec634ac6b681a6c5af99e95f6828853fca4be4675444eabe0f91381a'],
])
const approvedEmergency = new Map([
  ['112', { name: 'Единая служба спасения', url: 'https://www.mchs.gov.kg/ru/news/112-omur-saktap-kala-turgan-nomer/' }],
  ['103', { name: 'Скорая помощь', url: 'https://www.bishkek.gov.kg/ru/post/20034' }],
])

function requireData(valid, path, reason) {
  if (!valid) throw new Error('Высота · ' + path + ' · ' + reason)
}

function record(value, path, fields) {
  requireData(value !== null && typeof value === 'object' && Object.getPrototypeOf(value) === Object.prototype,
    path, 'ожидается простой объект')
  const required = fields.split(' ')
  for (const key of Reflect.ownKeys(value))
    requireData(required.includes(key), path, 'лишнее поле ' + String(key))
  for (const key of required)
    requireData(Object.hasOwn(value, key), path, 'нет поля ' + key)
}

function text(value, path) {
  requireData(typeof value === 'string' && value.length > 0 && value.trim() === value
    && !/[\u0000-\u001f\u007f<>]/u.test(value), path, 'ожидается непустая строка текста')
}

// Reject duplicates even if the array length matches. Never sort or mutate caller data.
function collection(values, path, fields, key, approved, validate) {
  requireData(Array.isArray(values) && values.length === approved.size, path,
    'ожидается записей — ' + approved.size)
  const seen = new Set()
  for (const [i, value] of values.entries()) {
    const at = path + '[' + i + ']'
    record(value, at, fields)
    const id = value[key]
    requireData(approved.has(id), at + '.' + key, 'значения нет в проверенном списке')
    requireData(!seen.has(id), at + '.' + key, 'повтор записи')
    seen.add(id)
    validate(value, at, approved.get(id))
  }
}

function reviewed(fields, digest, path) {
  // A valid URL alone does not establish that its associated claim was reviewed.
  const current = createHash('sha256').update(JSON.stringify(fields)).digest('hex')
  requireData(current === digest, path,
    'содержание расходится с проверенной редакцией. Сверьте с источниками по docs/DATA_POLICY.md. SHA-256 ' + current)
}

export function validateAreas(areas) {
  const fields = 'id name district summary lat lon pointName access returnInfo limitations status checkedAt sources missing'
  collection(areas, 'areas', fields, 'id', approvedAreas, (area, path, spec) => {
    requireData(area.status === 'candidate', path + '.status', 'допустим только статус candidate')
    for (const key of ['name', 'lat', 'lon', 'checkedAt'])
      requireData(area[key] === spec[key], path + '.' + key, 'значение расходится с досье')
    for (const key of ['district', 'summary', 'pointName', 'access', 'returnInfo', 'limitations'])
      text(area[key], path + '.' + key)
    requireData(Array.isArray(area.missing) && area.missing.length > 0, path + '.missing', 'перечислите пробелы')
    for (const [index, item] of area.missing.entries()) text(item, path + '.missing[' + index + ']')
    const sources = []
    collection(area.sources, path + '.sources', 'url title claim', 'url', new Map(spec.urls.map(url => [url, true])),
      (source, at) => {
        text(source.title, at + '.title')
        text(source.claim, at + '.claim')
        sources.push([source.url, source.title, source.claim])
      })
    sources.sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0)
    reviewed([area.district, area.summary, area.pointName, area.access, area.returnInfo,
      area.limitations, area.missing, sources], spec.digest, path)
  })
  return true
}

export function validateSources(warnings, emergency) {
  collection(warnings, 'warnings', 'title url scope', 'url', approvedWarnings, (warning, path, digest) => {
    text(warning.title, path + '.title')
    text(warning.scope, path + '.scope')
    reviewed([warning.title, warning.scope], digest, path)
  })
  collection(emergency, 'emergency', 'name number url', 'number', approvedEmergency, (entry, path, spec) => {
    requireData(entry.name === spec.name && entry.url === spec.url, path,
      'номер, название службы и официальный источник должны соответствовать друг другу')
  })
  return true
}
