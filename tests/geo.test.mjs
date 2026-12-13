import test from 'node:test'
import assert from 'node:assert/strict'
import {spawnSync} from 'node:child_process'
import {metrics, pointsOf, splitTrack, validPosition, validateTrack, project, unproject, distance, waypoints} from '../src/geo/geometry.js'
import {assemble, readTrack, exportTrack, exportSegments} from '../src/geo/files.js'
import {view} from '../src/geo/drawing.js'
import {grade, decodeTerrarium, sample} from '../src/geo/terrain.js'
import {tileLayer, sourceInfo} from '../src/geo/tiles.js'

// Test adapter for Node without DOMParser. XML syntax, namespaces and escaping
// are checked independently by the system Python standard library (no npm package).
const hasXml = spawnSync('python3',['-c','import xml.etree.ElementTree']).status === 0
const xmlTest = hasXml ? test : test.skip
class TestDocument {
  parseFromString(xml) {
    const {stdout,status}=spawnSync('python3', ['-c',`
import sys,json,xml.etree.ElementTree as ET
def pack(n):
    return [n.tag.split('}')[-1],n.attrib,n.text or '',[pack(child) for child in n]]
try:
    print(json.dumps(pack(ET.fromstring(sys.stdin.buffer.read()))))
except ET.ParseError:
    print(json.dumps(['parsererror',{},'',[]]))
`],{input:xml,encoding:'utf8',maxBuffer:1000000})
    assert.equal(status,0)
    function make([localName,attrs,textContent,kids]) {
      const children=kids.map(make)
      const nested=children.flatMap(c=>[c,...c.getElementsByTagName('*')])
      return {localName,children,textContent,getAttribute:k=>attrs[k]??null,
        getElementsByTagName:t=>nested.filter(n=>t==='*'||n.localName===t),
        getElementsByTagNameNS:(_,t)=>nested.filter(n=>t==='*'||n.localName===t)}
    }
    const doc=make(['root',{},'',[JSON.parse(stdout)]])
    doc.documentElement=doc.children[0]
    return doc
  }
}

const p=(lon,lat,ele)=>({lat,lon,ele})
const start=p(-0.01,0,2500), ridge=p(0,0,2760), end=p(0.01,0,2450)
const testTrack={name:'Линия <гор> & след',up:[start,ridge],down:[ridge,end],marks:[{...p(.002,0,2704),name:'Перегиб & <ветер>'}]}
const parse=(xml,format='gpx')=>readTrack(new File([xml],'test.'+format),TestDocument)

test('расстояния и высоты не создают ложный ноль при пропусках',()=>{
  assert.ok(Math.abs(distance(start,end)-2.2239)<.0001)
  assert.deepEqual(metrics([]),{km:0,gain:null,loss:null,min:null,max:null})
  const missing=metrics([start,p(.01,0,null),end])
  assert.equal(missing.loss,null)
  assert.equal(missing.max,null)
  const flat=metrics([start,p(.01,0,start.ele)])
  assert.equal(flat.gain,0)
  assert.equal(flat.loss,0)
  const all=metrics(pointsOf(testTrack))
  assert.equal(all.gain,260)
  assert.equal(all.loss,310)
  assert.equal(all.min,2450)
  assert.equal(all.max,2760)
})

test('разделение линии сохраняет вершину, без достраивания спуска',()=>{
  const upOnly=splitTrack(testTrack,2)
  assert.deepEqual(upOnly.down,[])
  assert.deepEqual(pointsOf(upOnly),pointsOf(testTrack))
  assert.deepEqual(splitTrack(upOnly,1),testTrack)
  assert.equal(waypoints(testTrack).length,4)
  assert.throws(()=>exportTrack(upOnly,'kml','down'))
  for (const index of [0,-1,3,.5])assert.throws(()=>splitTrack(testTrack,index))
  assert.throws(()=>validateTrack({...testTrack,down:[start,end]}))
  assert.throws(()=>validateTrack({...testTrack,marks:Array(201).fill(start)}))
  assert.throws(()=>validateTrack({...testTrack,up:Array(30001).fill(start)}))
  assert.throws(()=>validateTrack({...testTrack,up:[start,p(0,0,Infinity)]}))
})

test('карта корректно разворачивает антимеридиан и пересчитывает пиксели в координаты',()=>{
  const a=project(p(179.95,42.75,1200)),b=project(p(-179.95,42.76,1400),a.x)
  const v=view(a,11.5,400,420)
  assert.ok(Math.abs(a.x-b.x)<0.001)
  const px=v.screen(b)
  const result=unproject(v.geo(px.x,px.y))
  assert.ok(Math.abs(result.lat-42.76)<1e-8)
  assert.ok(Math.abs(result.lon+179.95)<1e-8)
  assert.equal(validPosition(p(182,0,0)),false)
  assert.equal(validPosition(p(0,88,0)),false)
  assert.equal(validPosition(p(74.55,42.67,0)),true)
})

test('модель высот различает рельеф, пропуск, плоскость и направление спуска',()=>{
  const values=decodeTerrarium([128,0,0,255,127,255,0,255,129,4,128,255,230,0,0,0])
  assert.deepEqual([...values.slice(0,3)],[0,-1,260.5])
  assert.ok(Number.isNaN(values[3]))
  assert.deepEqual(grade(0,0),{angle:0,facing:null})
  assert.equal(grade(1,0).facing,270)
  assert.equal(grade(-1,0).facing,90)
  assert.deepEqual(grade(0,1),{angle:45,facing:0})
  assert.equal(grade(0,-1).facing,180)
  const tile={z:12,y:1500,heights:new Float32Array(65536).fill(2560)}
  assert.deepEqual(sample(tile,0,0),{elevation:2560,angle:0,facing:null})
  assert.equal(sample(tile,256,0),null)
  assert.equal(sample(undefined,0,0),null)
  assert.match(sourceInfo({layer:'slope',center:{y:.4},zoom:14}).note,/Лавинная опасность не оценивается/)
})

test('пустая схема и движение карты обходятся без запросов',()=>{
  const layer=tileLayer(()=>assert.fail(),()=>assert.fail())
  const state={center:{x:.3,y:.4},zoom:12,width:390,height:320}
  assert.equal(layer.draw({},{...state,layer:'scheme'},true).loading,false)
  assert.equal(layer.draw({},{...state,layer:'street'},false).loading,true)
  layer.destroy()
})

test('проверка формата и опасных XML-объявлений работает до XML-парсера',async()=>{
  for (const xml of ['','<!DOCTYPE gpx><gpx/>','<!ENTITY x "bad"><gpx/>','<?xml-stylesheet href="local.css"?>','<NetworkLink/>','<x:NetworkLink/>','\0']) {
    await assert.rejects(readTrack(new File([xml],'input.gpx')),/пуст|Внешние/)
  }
  await assert.rejects(readTrack(new File(['a'],'input.kmz')),/KMZ/)
  await assert.rejects(readTrack({name:'big.gpx',size:5*1024*1024+1}),/5 МБ/)
  await assert.rejects(readTrack(new File([Uint8Array.of(255,255)], 'broken.gpx')),/UTF-8/)
})

for (const type of ['gpx','kml']) {
  xmlTest(type+' · экспорт и обратное чтение, линии, подписи и ориентиры',async()=>{
    const xml=exportTrack(testTrack,type)
    assert.ok(!xml.includes('<ветер>'))
    const imported=await parse(xml,type)
    assert.deepEqual(imported,testTrack)
    for(const part of ['up','down']) {
      const single=await parse(exportTrack(testTrack,type,part),type)
      assert.deepEqual(pointsOf(single),testTrack[part])
      assert.equal(single.down.length,0)
    }
  })
  xmlTest(type+' · отсутствующая высота не превращается в высоту уровня моря при обмене',async()=>{
    const track={...testTrack,up:[{...start,ele:null},ridge],marks:[]}
    assert.deepEqual(await parse(exportTrack(track,type),type),track)
  })
  xmlTest(type+' · разрыв не добавляет километры, линии выгружаются независимо',async()=>{
    const data={name:'Два участка',lines:[[start,ridge],[p(80,40,100),p(80,40.01,101)]],marks:[]}
    assert.throws(()=>assemble(data),{code:'SEPARATE_LINES'})
    await assert.rejects(parse(exportSegments(data,type),type),e=>{
      assert.equal(e.code,'SEPARATE_LINES')
      assert.deepEqual(e.data,data)
      assert.ok(e.data.lines.reduce((sum,line)=>sum+metrics(line).km,0)<2.3)
      return true
    })
  })
}
xmlTest('ошибочный XML, нечисловая широта и пустая линия отклоняются',async()=>{
  await assert.rejects(parse('<gpx><q></gpx>'),/разобрать/)
  await assert.rejects(parse('<kml/>'),/расширением/)
  await assert.rejects(parse('<gpx/>'),/минимум/)
  await assert.rejects(parse('<gpx><rte><rtept lon="23" lat="NaN"/></rte></gpx>'),/координат/)
})
xmlTest('KML не принимает относительные высоты за абсолютные',async()=>{
  const text='<kml><Placemark><LineString><altitudeMode>relativeToGround</altitudeMode><coordinates>80,40,3 80,40.01,4</coordinates></LineString></Placemark></kml>'
  const imported=await parse(text,'kml')
  assert.equal(metrics(imported.up).gain,null)
  assert.equal(imported.down.length,0)
})
xmlTest('GPX route и KML gx:Track разбираются с высотами',async()=>{
  const kml='<kml xmlns:gx="http://www.google.com/kml/ext/2.2"><Placemark><gx:Track><gx:coord>0 0 10</gx:coord><gx:coord>0.01 0 20</gx:coord><gx:coord>0.02 0 12</gx:coord></gx:Track></Placemark></kml>'
  const gpx='<gpx><rte><rtept lat="0" lon="0"><ele>10</ele></rtept><rtept lat="0" lon=".01"><ele>20</ele></rtept><rtept lat="0" lon=".02"><ele>12</ele></rtept></rte></gpx>'
  const a=await parse(gpx),b=await parse(kml,'kml')
  assert.deepEqual(a,b)
  assert.equal(metrics(a.up).gain,10)
  assert.equal(metrics(a.down).loss,8)
})
