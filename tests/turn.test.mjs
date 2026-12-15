import {test} from 'node:test'
import assert from 'node:assert/strict'
import {assemble, exportTrack} from '../src/geo/files.js'
import {metrics, pointsOf, splitTrack} from '../src/geo/geometry.js'
import {reviewLine, sampleStats, markTurn, marked, unmark, heightsNote} from '../src/geo/turn.js'
import {computeTripBudget} from '../src/planner/budget.js'
import {memoContent} from '../src/offline/memo-data.js'

// Synthetic traces near the equator, not destinations or route advice.
const points = [100,200,300,280,200,110].map((ele,i)=>({ele,lat:0,lon:i/1000}))
const marks = [{...points[1],name:'Мой ориентир'}]
const payload = {name:'Трек', marks, lines:[points]}
const open = () => reviewLine(assemble(payload))

test('Высшая точка и стык остаются подсказками, пока пользователь не примет решение',()=>{
  const track = open()
  assert.deepEqual(track.hint,{source:'peak',index:2})
  assert.equal(marked(track),false)
  assert.deepEqual(track.down,[])
  assert.deepEqual(track.up,points)
  assert.deepEqual(track.marks,marks)
  const joint=reviewLine(assemble({...payload,lines:[points.slice(0,4),points.slice(3)]}))
  assert.deepEqual(joint.hint,{source:'joint',index:3})
  const old=reviewLine(splitTrack({up:points,down:[],marks,name:'Трек'},2),true)
  assert.equal(old.hint.source,'legacy')
  assert.deepEqual(reviewLine(structuredClone(track),true),track)
})

test('Поправка и снятие разметки не меняют координаты и не достраивают обратный путь',()=>{
  const t=open(), untouched=structuredClone(t)
  const split=markTurn(t,3)
  assert.equal(marked(split),true)
  assert.equal(split.up.at(-1),split.down[0])
  assert.deepEqual(split.up,points.slice(0,4))
  assert.deepEqual(split.down,points.slice(3))
  assert.deepEqual(pointsOf(split),points)
  assert.deepEqual(t,untouched)
  assert.deepEqual(reviewLine(structuredClone(split),true),split)
  for(const i of [1,2,3,4]){
    const changed=markTurn(split,i)
    assert.equal(changed.up.length,i+1)
    assert.deepEqual(pointsOf(changed),points)
    assert.deepEqual(changed.marks,marks)
    assert.deepEqual(unmark(changed),{name:'Трек',marks,up:points,down:[]})
  }
  assert.doesNotMatch(exportTrack(split,'gpx','up'),/<name>Спуск<\/name>/)
  assert.doesNotMatch(exportTrack(split,'kml','down'),/<name>Подъём<\/name>/)
})

test('До разворота и после него нужны участки ненулевой длины',()=>{
  const t=open()
  for (const n of [NaN,-1,0,1.5,5,6]){
    assert.equal(sampleStats(t)(n),null)
    assert.throws(()=>markTurn(t,n))
  }
  for(const line of [[points[0],points[0],points[3]],[points[0],points[3],points[3]]]){
    const bad={...t,up:line}
    assert.equal(sampleStats(bad)(1),null)
    assert.throws(()=>markTurn(bad,1),/разными координатами/)
  }
})

test('Пропуск высоты затрагивает только свою часть, на границе — обе',()=>{
  for(const missing of [-1,0,1,2,3,4,5]){
    const t={...open(),up:points.map((p,i)=>i===missing?{...p,ele:null}:p)}
    const at=sampleStats(t)
    for(let i=1;i<points.length-1;i++){
      const {up,down}=markTurn(t,i)
      const left=metrics(up),right=metrics(down), estimate=at(i)
      assert.equal(estimate.gain,left.gain)
      assert.equal(estimate.loss,right.loss)
      assert.equal(estimate.extraGain,right.gain)
      assert.ok(Math.abs(estimate.upKm-left.km)<1e-10)
      assert.ok(Math.abs(estimate.downKm-right.km)<1e-10)
    }
  }
  const flat=sampleStats({...open(),up:points.map(p=>({...p,ele:0}))})(2)
  assert.equal(flat.gain,0)
  assert.equal(flat.loss,0)
})

test('Высоты, внесённые вручную, явно отмечены в офлайн-памятке',()=>{
  const track=markTurn({...open(),up:points.map(p=>({...p,ele:null}))},2)
  const options={date:'2026-12-19',start:600,deadline:1080,sunset:1050,
    upKm:0.23,downKm:0.34,gain:200,loss:190,returnGain:0,outbound:[],inbound:[]}
  const memo=memoContent({track,options,result:computeTripBudget(options)})
  assert.ok(memo.remarks.some(r=>r.includes('Вручную: набор и сброс')))
  assert.ok(track.up.concat(track.down).every(p=>p.ele===null))
  assert.equal(heightsNote(markTurn(open(),2),options),'')
  assert.match(heightsNote(markTurn(open(),1),options),/ещё \+100 м/)
  assert.ok(memo.remarks.some(r=>r.includes('Набор после разворота указан вручную: +0 м')))
  assert.match(heightsNote(splitTrack(open(),1),{...options,returnGain:undefined}),/старом треке.+старом расчёте/)
})

test('Профиль с 30 000 точек не требует перестройки массива при каждом шаге',()=>{
  const up=Array.from({length:30000},(_,i)=>({lat:0,lon:i/100000,ele:i%20}))
  const at=sampleStats({up,down:[]})
  for(let i=1;i<up.length-1;i++)assert.equal(at(i).point,up[i])
})

test('Повторный набор учитывается после разворота и в дневном лимите без двойного счёта километров',()=>{
  const track=markTurn(open(),1)
  const base={date:'2026-12-19',start:600,deadline:1080,sunset:1050,
    upKm:1,downKm:2,gain:100,loss:190,upRate:4,downRate:10,
    outbound:[],inbound:[],uncertaintyPct:20}
  const first=computeTripBudget(base)
  const options={...base,returnGain:100,maxGain:200}
  const result=computeTripBudget(options)
  assert.equal(result.status,'ok')
  // Up: (1 + 100/100) / 4 = 30 min. Back: (2 + 190/100) / 10 + (100/100) / 4 = 38.4 min.
  assert.equal(result.upMinutes,30)
  assert.equal(result.downMinutes,39)
  assert.equal(result.summit,first.summit)
  assert.equal(result.turn,first.turn-15)
  assert.equal(result.finish,first.finish+15)
  assert.equal(result.cautious.downMinutes,47)
  assert.equal(computeTripBudget({...options,maxGain:199}).status,'late')
  const memo=memoContent({track,options,result})
  assert.match(memo.rows.find(r=>r.event.includes('повторным')).detail,/2 км.+−190 м.+\+100 м.+39 мин/)
  assert.match(memo.remarks.join(' '),/ещё \+100 м.+по треку.+день по плану: \+200 м/)
  for(const returnGain of [null,-1,NaN,Infinity]){
    const invalid=computeTripBudget({...options,returnGain})
    assert.equal(invalid.status,'unknown')
    assert.equal(invalid.turn,null)
  }
})
