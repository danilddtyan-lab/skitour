import test from 'node:test';
import assert from 'node:assert/strict';
import { analyzeTrack, makeExport, parseTrack } from '../src/atlas/track.js';
const p=(lat,lon,ele)=>({lat,lon,ele});
test('Треки не соединяются через разрыв, отсутствующая высота не равна нулю',()=>{
 const t=analyzeTrack([[p(0,0,100),p(0,.001,130)],[p(2,2,null),p(2,2.001,140)]]);
 assert.ok(t.km>.22&&t.km<.23);assert.equal(t.up,null);assert.equal(t.down,null);
 assert.equal(analyzeTrack([[p(0,0,100),p(0,.001,130),p(0,.002,120)]]).up,30);
});
test('Экспорт не создаёт отсутствующие высоты и не принимает другие типы',()=>{
 const g=makeExport([[p(0,0,null),p(0,.001,63)]],'gpx');
 assert.equal((g.match(/<ele>/g)||[]).length,1);assert.match(makeExport([[p(0,0,null),p(0,.001,63)]],'kml'),/0,0 0.001,0,63/);
 assert.throws(()=>makeExport([],'html'));assert.throws(()=>parseTrack('<!DOCTYPE a><a/>'));
});
