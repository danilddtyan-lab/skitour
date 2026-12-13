import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import areas from '../data/routes/areas.json' with { type: 'json' }
import { warnings, emergency } from '../src/content/sources.js'
import { validateAreas, validateSources } from '../scripts/validate.mjs'

test('Редакционный набор проходит проверку без изменения данных', () => {
  const copy = structuredClone(areas).reverse()
  for (const item of copy) item.sources.reverse()
  const before = structuredClone(copy)
  assert.equal(validateAreas(copy), true)
  assert.deepEqual(copy, before)
  assert.equal(validateSources([...warnings].reverse(), [...emergency].reverse()), true)
})

test('Каждая публичная ссылка на район и экстренную службу присутствует в его досье', () => {
  for (const area of areas) {
    const dossier = readFileSync(new URL('../data/research/' + area.id + '.md', import.meta.url), 'utf8')
    for (const {url} of [...area.sources, ...emergency])
      assert.ok(dossier.includes('(' + url + ')'), area.name + ' · нет ссылки ' + url)
  }
})

test('Нельзя подменить кандидата, скрыть пробелы или добавить расписание', () => {
  for (const input of [null, {}, [], areas.slice(1), [...areas, areas[0]], [areas[0],areas[0],areas[2]]])
    assert.throws(() => validateAreas(input), /areas/)
  for (const changes of [
    {id:'fixture'}, {id:'__proto__'}, {name:'Тестовый маршрут'}, {status:'field_checked'},
    {status:'withdrawn'}, {checkedAt:'2026-02-30'}, {checkedAt:'2099-12-31'},
    {lat:NaN}, {lon:null}, {lat:String(areas[0].lat)}, {lon:areas[0].lon + 0.0001},
    {missing:[]}, {missing:[' ']}, {access:'</script>'}, {summary:null},
    {fixture:false}, {departures:['16:20']}, {gpx:'line.gpx'}, {driverPhone:'данные водителя'},
    {returnInfo:'Последний рейс в 16:20'}, {limitations:'Проход на камусах разрешён.'},
  ]) {
    const input = structuredClone(areas)
    Object.assign(input[0], changes)
    assert.throws(() => validateAreas(input), /areas\[0\]/, Object.keys(changes)[0])
  }
})

test('Источник должен соответствовать району, утверждению и проверенной странице', () => {
  for (const mutate of [
    a => { a.sources = [] },
    a => { a.sources[0] = a.sources[1] },
    a => { a.sources[0] = areas[1].sources[0] },
    a => { a.sources[0].url += '/unknown' },
    a => { a.sources[0].url += '?test=true' },
    a => { a.sources[0].url = 'https://www.kashka-suu.kg.example.com/how-to-get' },
    a => { a.sources[0].url = 'javascript:void(0)' },
    a => { a.sources[0].claim = 'Есть прямой автобус до базы.' },
    a => { a.sources[0].claim = a.sources[1].claim },
    a => { delete a.sources[0].title },
    a => { a.sources[0].observed = true },
    a => { delete a.sources[0] },
  ]) {
    const data = structuredClone(areas)
    mutate(data[0])
    assert.throws(() => validateAreas(data), /areas\[0\]/)
  }
})

test('Сводки требуют всех согласованных разделов и точных границ применимости', () => {
  for (const input of [[], warnings.slice(0,3), [...warnings.slice(0,3),warnings[0]]])
    assert.throws(() => validateSources(input, emergency), /warnings/)
  for (const changes of [{url:'https://www.meteo.kg/ru/'}, {scope:'Опасности нет.'},
    {title:'Безопасно'}, {verified:true}, {scope:''}]) {
    const data = structuredClone(warnings)
    Object.assign(data[0], changes)
    assert.throws(() => validateSources(data, emergency), /warnings\[0\]/)
  }
})

test('Подмена номера, ведомства, адреса или подписание чужим источником блокируют сборку', () => {
  for (const input of [null, [], [emergency[0],emergency[0]]])
    assert.throws(() => validateSources(warnings, input), /emergency/)
  for (const changes of [{number:'000'}, {number:112}, {name:emergency[1].name},
    {url:emergency[1].url}, {url:'tel:112'}, {demo:true}]) {
    const data = structuredClone(emergency)
    Object.assign(data[0], changes)
    assert.throws(() => validateSources(warnings, data), /emergency\[0\]/)
  }
})
