import test from 'node:test';
import assert from 'node:assert/strict';
import { calculate, hhmm } from '../src/atlas/plan.js';
const base={start:'09:00',deadline:'18:00',sunset:'17:30',mode:'scheduled',departure:'16:20',home:60,walk:20,upKm:6,upM:1000,downKm:4,downM:1000,change:15,reserve:30,lightReserve:60,upRate:4,downRate:10};
test('Фикстуры: обратное планирование и запас',()=>{
 for(const [change,state,turn,margin] of [
  [{},'yes','13:51',51],[{start:'09:30'},'tight','13:51',21],[{start:'10:00'},'no','13:51',-9],
  [{mode:'flex'},'yes','14:31',91],[{mode:'flex',deadline:'20:00'},'yes','14:51',111],
 ]){
  const r=calculate({...base,...change});assert.equal(r.state,state);assert.equal(hhmm(r.turn),turn);assert.equal(r.margin,margin);
 }
});
test('Неизвестный рейс, пропуск высот и опоздание',()=>{
 assert.equal(calculate({...base,deadline:'17:00'}).state,'no');
 assert.equal(calculate({...base,departure:null}).state,'unknown');
 assert.equal(calculate({...base,upM:null}).state,'unknown');
 assert.equal(calculate({...base,upRate:0}).state,'unknown');
 assert.equal(calculate({...base,start:'24:00'}).state,'unknown');
});
