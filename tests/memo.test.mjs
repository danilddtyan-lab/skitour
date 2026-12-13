import { test } from 'node:test'
import assert from 'node:assert/strict'
import { computeTripBudget } from '../src/planner/budget.js'
import { memoContent } from '../src/offline/memo-data.js'

// Synthetic route, deliberately unrelated to any ski area in the atlas.
const walk = {kind:'personal',mode:'walk',minutes:20,to:'Остановка'}
const ride = {kind:'schedule',mode:'minibus',minutes:60,departures:[980],checkedAt:'2026-12-15',from:'Остановка'}
function plan(changes = {}) {
  const options = {
    date:'2026-12-19',start:540,deadline:1080,sunset:1050,
    upKm:6,downKm:4,gain:1000,loss:1000,
    outbound:[],inbound:[walk,ride],...changes
  }
  return {options,result:computeTripBudget(options),name:'Проверка',origin:'Начало линии',createdAt:'2026-12-15T20:00:00Z'}
}

test('Памятка разделяет верхнюю точку, крайний разворот, пеший участок и посадку',()=>{
  const data=memoContent(plan())
  assert.equal(data.turn,'13:51')
  assert.equal(data.slack,'51 мин')
  assert.deepEqual(data.rows.map(s=>s.time),['09:00','13:00','13:15','14:39','15:30','16:20'])
  assert.match(data.rows.at(-1).detail,/15\.12\.2026/)
  assert.match(data.back[0],/15:30/)
  assert.match(data.back[1],/16:20/)
  assert.match(data.back[2],/17:20.*18:00/)
  assert.match(data.remarks[0],/30 мин.*1 ч/)
  assert.match(data.footer,/16\.12\.2026/)
  assert.equal(data.contacts[0].number,'112')
})

test('У личного плана без дороги в памятке нет придуманной посадки',()=>{
  const data=memoContent(plan({inbound:[],uncertaintyPct:20}))
  assert.equal(data.back.length,1)
  assert.match(data.back[0],/Финиш 14:39/)
  assert.doesNotMatch(data.remarks.join(' '),/посадк/)
  assert.match(data.remarks.join(' '),/20%/)
  assert.equal(data.limit,'Ограничивает световой день')
})

test('Не сохраняем опоздание, пропуск времени, устаревший расчёт и неизвестный рейс',()=>{
  for(const p of [plan({start:600}),plan({inbound:[{...ride,departures:null}]}),plan({gain:null})]) {
    assert.throws(()=>memoContent(p),/рассчитай выезд/)
  }
  const p=plan()
  p.options.start=600
  assert.throws(()=>memoContent(p),/изменились/)
  assert.equal(memoContent(plan({start:570})).status,'Впритык')
})

test('Режим печати получает все координаты, для PNG отдельно выделены основные точки и первые шесть ориентиров',()=>{
  const p=plan()
  const a={lat:1,lon:2,ele:100}, b={lat:1.01,lon:2.02,ele:1100}
  p.notes='Сверить обратную дорогу'
  p.track={name:'Условная линия',up:[a,b],down:[b,a],
    marks:Array.from({length:9},(_,i)=>({...a,name:'Знак '+i}))}
  const data=memoContent(p)
  assert.deepEqual(data.points.slice(0,3).map(x=>x.name),['Старт','Разворот','Финиш'])
  assert.equal(data.points[1].coords,'1.01000, 2.02000')
  assert.equal(data.points.length,12)
  assert.equal(data.compactCount,9)
  assert.equal(data.notes,p.notes)
  p.track.up[0]={...a,lon:185}
  assert.throws(()=>memoContent(p),/координаты/)
})
