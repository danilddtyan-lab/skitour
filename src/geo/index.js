import './geo.css'
import {element, num} from './profile.js'
import {assemble, exportSegments} from './files.js'
import {mountMap} from './map.js'
import {metrics} from './geometry.js'

export {mountMap} from './map.js'
export {readTrack, exportTrack, exportSegments} from './files.js'
export {splitTrack, metrics, validateTrack, pointsOf, waypoints, validPosition} from './geometry.js'

export function mountExportHelp(container) {
  const help = element('details','geo-help')
  help.innerHTML = `<summary>Как открыть трек в навигаторе или Google Earth</summary>
    <p><strong>GPX для навигатора.</strong> Скачай файл на телефон. В Gaia GPS открой Saved, нажми кнопку с тремя точками и выбери Import File. Найди GPX в загрузках. Проверь начало линии, разворот и финиш. <a target="_blank" rel="noopener" href="https://help.gaiagps.com/hc/en-us/articles/115003526267-Import-GPX-and-KML-files-into-the-Android-app">Android</a> · <a target="_blank" rel="noopener" href="https://help.gaiagps.com/hc/en-us/articles/115003639048-Import-GPX-and-KML-files-into-the-iOS-app">iOS</a>.</p>
    <p><strong>KML для Google Earth.</strong> На главной странице <a href="https://earth.google.com/web/" target="_blank" rel="noopener">Google Earth</a> на компьютере открой локальный редактор KML внизу слева и выбери файл с устройства. На телефоне открой меню создания и выбери локальный редактор. <a target="_blank" rel="noopener" href="https://developers.google.com/maps/documentation/earth/import-data">Инструкция Google</a>.</p>
    <p>При выгрузке проверь, какие ориентиры включены. Файл содержит координаты. Настройки другого приложения определяют, куда они синхронизируются. До выезда проверь в авиарежиме, что видны и маршрут, и нужная карта.</p>`
  container.replaceChildren(help)
  return () => help.remove()
}

// Multi-segment files remain useful without constructing a path between separate locations.
export function mountSegments(container,error,onUse) {
  if (error?.code !== 'SEPARATE_LINES') throw error
  const data = error.data
  const wrapper = element('section','geo-separated')
  const stats=data.lines.map(metrics)
  const total=key=>num(stats.reduce((sum,row)=>sum+row[key],0))
  const known=stats.every(s=>s.gain != null)
  const report = element('p','notice',error.message)
  const summary = element('p','',data.lines.length+' участков · '+total('km')+' км по линиям · '+
    (known?'+'+total('gain')+' м / −'+total('loss')+' м':'суммарный перепад неизвестен'))
  const map = element('div','')
  const form=element('div','geo-choices')
  const label=element('label','','Показать участок')
  const choice=element('select','')
  stats.forEach((s,index)=>choice.append(new Option((index+1)+' · '+num(s.km)+' км'+
    (s.gain==null?' · высоты неизвестны':' · +'+num(s.gain)+' м / −'+num(s.loss)+' м'),String(index))))
  const use=element('button','btn','Открыть только этот участок')
  use.type='button'
  use.hidden=typeof onUse!=='function'
  label.append(choice)
  form.append(label,use)
  const exports=element('div','actions')
  for (const format of ['gpx','kml']) {
    const b=element('button','btn light','Все участки · '+format.toUpperCase())
    b.type='button'
    b.onclick=()=>{
      const a=document.createElement('a')
      const blob=new Blob([exportSegments(data,format)],{type:format==='gpx'?'application/gpx+xml':'application/vnd.google-earth.kml+xml'})
      a.href=URL.createObjectURL(blob)
      a.download='vysota-segments.'+format
      document.body.append(a);a.click()
      setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},30000)
    }
    exports.append(b)
  }
  wrapper.append(report,summary,form,map,element('p','muted','В одиночный участок войдёт только выбранная линия. При выгрузке всех участков сохранятся и общие ориентиры.'),exports)
  container.replaceChildren(wrapper)
  let release,part
  const show=()=>{
    release?.()
    const i=Number(choice.value)
    try {
      part=assemble({name:data.name+' · '+(i+1),lines:[data.lines[i]],marks:[]})
      release=mountMap(map,{track:part})
      use.disabled=false
    } catch(e) {
      use.disabled=true
      part=null
      map.replaceChildren(element('p','notice',e.message))
    }
  }
  choice.onchange=show
  use.onclick=()=>{if(part)onUse?.(part)}
  show()
  return ()=>{release?.();wrapper.remove()}
}
