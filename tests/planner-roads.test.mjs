import {test} from 'node:test'
import assert from 'node:assert/strict'
import {computeTripBudget} from '../src/planner/budget.js'
import {roadDrafts, readRoad} from '../src/planner/roads.js'
import {memoContent} from '../src/offline/memo-data.js'
import {itinerary} from '../src/ui/roads.js'
import {validateEntry} from '../src/offline/store.js'

// Synthetic service times for regression tests, not a transport recommendation.
const home = 'Ошский базар', area = 'Условный район'
const up = [
  {mode:'bus', to:'Пересадка А', minutes:'60', departures:'08:20; 07:30, 07:30'},
  {mode:'walk', minutes:'30', transferMinutes:'0'}
]
const back = [
  {mode:'walk', minutes:'20', to:'Пересадка Б'},
  {mode:'bus', minutes:'60', transferMinutes:'10', departures:'16:20, 17:10', service:'Тестовый <рейс>', checkedAt:'2026-12-15'}
]
const opts = {
  date:'2026-12-19', start:420, deadline:1080, sunset:1050,
  upKm:3, gain:1000, downKm:3, loss:1000, maxGain:1000, maxKm:6, uncertaintyPct:20,
  outbound:readRoad(up,home,area,'Туда'), inbound:readRoad(back,area,home,'Обратно')
}

test('Без авто: нет вымышленных остановок, времени и рейсов', () => {
  const {out,back}=roadDrafts(null,'no-car')
  assert.deepEqual(out,[{mode:'bus'},{mode:'walk'}])
  assert.deepEqual(back,[{mode:'walk'},{mode:'bus'}])
  assert.throws(()=>readRoad(out,home,area,'Туда'),/пересадки/)
  assert.deepEqual(roadDrafts(null,'bus').out,[{mode:'bus'}])
  assert.deepEqual(roadDrafts(null,'constructor').back,[{mode:'taxi'}])
})

test('Сначала подход к остановке, затем запас и посадка, а не наоборот', () => {
  const result=computeTripBudget(opts)
  assert.equal(result.status,'ok')
  assert.deepEqual(result.outbound.map(l=>[l.depart,l.arrival]),[[450,510],[510,540]])
  assert.deepEqual(result.inbound.map(l=>[l.depart,l.arrival,l.reserveBefore]),[[920,940,0],[980,1040,40]])
  assert.equal(result.turn,827)
  assert.equal(result.summit,735)
  assert.equal(result.finish,828)
  assert.equal(result.slack,92)
  assert.equal(result.cautious.status,'tight')
  assert.equal(result.cautious.turn,807)
  assert.equal(result.cautious.arrival,1052)
  assert.ok(result.notices.some(n=>n.includes('указано вами')))
  assert.equal(result.inbound[1].kind,'personal')
  assert.equal(result.inbound[1].from,'Пересадка Б')
  assert.equal(result.inbound[1].to,home)
})

test('Обе цепочки записываются и восстанавливаются, в том числе из прямой поездки', () => {
  for(const o of [opts,{...opts,outbound:[{kind:'personal',mode:'taxi',from:home,to:area,minutes:45,departures:null}],
    inbound:[{kind:'personal',mode:'car',minutes:75,from:area,to:home,departures:null}]}]){
    const result=computeTripBudget(o)
    const item=validateEntry({v:2,id:'local-plan',type:'plan',name:area,createdAt:'2026-12-15',options:o,result})
    const {out,back}=roadDrafts(item.options,'taxi')
    const fresh=computeTripBudget({...o,outbound:readRoad(out,home,area,'Туда'),inbound:readRoad(back,area,home,'Обратно')})
    for(const k of ['turn','arrival','ascentStart','byRoad','slack','status'])assert.equal(fresh[k],result[k],k)
    assert.deepEqual(fresh.inbound.map(l=>l.service),result.inbound.map(l=>l.service))
    assert.deepEqual(fresh.outbound.map(l=>l.departures),result.outbound.map(l=>l.departures))
  }
})

test('Памятка и расписание на экране показывают один и тот же резерв и личный источник', () => {
  const result=computeTripBudget(opts)
  const memo=memoContent({options:opts,result})
  assert.deepEqual(memo.rows.map(l=>l.time),['07:30','08:30','09:00','12:15','12:30','13:48','15:20','16:20'])
  const last=memo.rows.at(-1)
  assert.match(last.event,/Тестовый <рейс>.*Пересадка Б → Ошский базар/)
  assert.match(last.detail,/17:20.*15:40.*40 мин.*15\.12\.2026/)
  assert.match(itinerary(result),/Тестовый &lt;рейс&gt;/)
  assert.ok(itinerary(result).includes(last.detail))
  assert.equal(itinerary(result).includes('<рейс>'),false)
})

test('Опоздание, лимит и просроченное расписание не превращаются в достижимый план', () => {
  for (const changed of [
    {gain:1001}, {maxKm:5.9}, {start:520}, {deadline:960},
    {inbound:readRoad([back[0],{...back[1],checkedAt:'2026-08-01'}],area,home,'Обратно')}
  ]) {
    const result=computeTripBudget({...opts,...changed})
    assert.ok(['unknown','late'].includes(result.status))
    assert.equal(itinerary(result),'')
    assert.throws(()=>memoContent({options:{...opts,...changed},result}))
  }
})

test('Не хватает данных: ни нулей по умолчанию, ни пропуска неудобных рейсов', () => {
  for(const changed of [{minutes:''},{minutes:' '},{minutes:0},{minutes:null},{minutes:-5},
     {minutes:1.5},{minutes:1440},{transferMinutes:''},{departures:''},{departures:'07:30, 24:30'},
     {departures:'7:3'}, {to:'   '}, {mode:'__proto__'}]){
    assert.throws(()=>readRoad([{...up[0],...changed},up[1]],home,area,'Туда'),/Туда, участок 1/)
  }
  assert.throws(()=>readRoad([],home,area,'Туда'))
  assert.throws(()=>readRoad(Array(6).fill(up[0]),home,area,'Туда'))
  const legs=readRoad([{...back[1],mode:'walk'}],area,home,'Обратно')
  assert.equal(legs[0].departures,null)
  assert.equal(legs[0].service,undefined)
  assert.equal(legs[0].checkedAt,undefined)
})
