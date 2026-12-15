import {contourStep, renderTile, sample, ramps, compass} from './terrain.js'
import {metresPerPixel} from './geometry.js'

const satellite = 'https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/MODIS_Terra_CorrectedReflectance_TrueColor/default/'
const terrain = 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/'
const street = 'https://tile.openstreetmap.org/'
const attribution = '<a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap contributors</a>'
const legend = {slope:['<15°','15–25°','25–30°','30–35°','35–40°','≥40°'], aspect:compass, height:['0','1 000','2 000','3 000','4 000','≥5 000 м']}
const options = {scheme:'Схема',street:'Дороги',topo:'Рельеф',height:'Высоты',slope:'Крутизна',aspect:'Экспозиция',satellite:'Спутник'}
export const layers = Object.entries(options)
export const isTerrain = layer => ['topo','height','slope','aspect'].includes(layer)
const level = (layer, zoom) => Math.min(Math.floor(zoom), layer === 'satellite' ? 9 : layer === 'street' ? 19 : 12)
const provider = (layer, date) => layer === 'street' ? street : layer === 'satellite' ?
  satellite + date + '/GoogleMapsCompatible_Level9/' : terrain

export function sourceInfo({layer,zoom,center,places,date,single}) {
  const z = level(layer, zoom)
  const resolution = Math.ceil(metresPerPixel(z, center.y))
  const source = layer === 'satellite' ? '<a href="https://worldview.earthdata.nasa.gov/" target="_blank" rel="noopener">NASA GIBS · Terra/MODIS</a> · ' + (/^\d{4}-\d{2}-\d{2}$/.test(date) ? date : '')
    : isTerrain(layer) ? '<a target="_blank" rel="noopener" href="https://github.com/tilezen/joerd/blob/master/docs/attribution.md">Mapzen · USGS SRTM/GMTED2010 · NOAA ETOPO1 и др.</a>'
    : layer === 'street' ? '<a target="_blank" rel="noopener" href="https://www.openstreetmap.org/fixthemap">Правка</a>' : ''
  const details = {
    scheme: places ? 'Точки показывают расположение баз. Дорога и лыжня требуют проверки.' :
      single ? 'Синяя линия показывает весь трек. Расстояния без учёта наклона.' :
      'Расстояния по координатам без учёта наклона. Синяя линия показывает подъём, оранжевый пунктир — спуск, если он задан.',
    street: 'Дороги по данным участников OpenStreetMap. Зимой проезд может измениться.',
    satellite: 'Обзорный снимок за выбранную дату, около 250 м на пиксель. Облака и пропуски возможны.',
    topo: 'Горизонтали через ' + contourStep(z) + ' м. Модель сглаживает мелкие перегибы.',
    height: 'Окраска по высоте модели в метрах. Высоты трека могут отличаться.',
    slope: 'Крутизна рассчитана по модели. Локальные обрывы могут быть скрыты. Лавинная опасность не оценивается.',
    aspect: 'Направление склона по модели. Серые участки почти плоские.',
  }
  return {
    credit: [source,(layer === 'street' || places) ? attribution : ''].filter(Boolean).join(' · '),
    note: details[layer] + (isTerrain(layer) ? ' Шаг сетки около ' + resolution + ' м.' : ''),
    legend: (legend[layer] || []).map((label,i) => '<span><i style="background:'+ramps[layer][i]+'"></i>'+label+'</span>').join(''),
  }
}

// Keep only the visible viewport. No prefetch, persistent tile cache or proxy.
export function tileLayer(redraw, failure) {
  const visible = new Map()
  let timer, dead = false
  const clear = () => {
    clearTimeout(timer)
    timer=null
    for (const t of visible.values()) t.cancel()
    visible.clear()
  }
  function draw(ctx,{layer,zoom,center,width,height,date},request) {
    if (layer === 'scheme') { clear(); return {loading:false} }
    const z = level(layer, zoom), n = 2**z, size = 256*2**(zoom-z)
    const x0 = center.x*n-width/(2*size), y0 = center.y*n-height/(2*size)
    const base = provider(layer, date), needed = new Set()
    const pending = []
    const identify = (x,y) => base + z + '/' + x + '/' + y
    for (let x = Math.floor(x0); x < Math.ceil(x0 + width/size); x++) {
      for (let y = Math.max(0,Math.floor(y0)); y < Math.min(n,Math.ceil(y0+height/size)); y++) {
        const tx = ((x%n)+n)%n
        const key = identify(tx,y)
        needed.add(key)
        const tile = visible.get(key)
        if (tile?.ready) {
          try {
            const frame = renderTile(tile, layer)
            const left = Math.round((x-x0)*size), top = Math.round((y-y0)*size)
            ctx.drawImage(frame, left, top, Math.round((x+1-x0)*size) - left, Math.round((y+1-y0)*size) - top)
          } catch {
            queueMicrotask(() => { if (!dead && visible.has(key)) failure() })
            return {loading:true}
          }
        } else pending.push([key,tx,y])
      }
    }
    if (request) {
      for (const [key,tile] of visible) if (!needed.has(key)) { tile.cancel(); visible.delete(key) }
      for (const [key,x,y] of pending) if (!visible.has(key)) {
        const image = new Image(256,256)
        if (isTerrain(layer)) image.crossOrigin = 'anonymous'
        image.referrerPolicy = 'strict-origin-when-cross-origin'
        const t = {image,z,x,y,ready:false,cancel(){ image.onload = image.onerror = null }}
        visible.set(key,t)
        image.onload = () => { if (!dead) { t.ready = true; redraw() } }
        image.onerror = () => { if (!dead) failure() }
        image.src = layer === 'satellite' ? base + z + '/' + y + '/' + x + '.jpg' : key + '.png'
      }
      if (pending.length && !timer) timer = setTimeout(failure,4200)
      if (!pending.length) { clearTimeout(timer); timer = null }
    }
    const at = (sx,sy) => {
      const x = x0+sx/size, y = y0+sy/size
      const tile = visible.get(identify(((Math.floor(x)%n)+n)%n, Math.floor(y)))
      return sample(tile,(x-Math.floor(x))*256,(y-Math.floor(y))*256)
    }
    return {loading:!!pending.length, at: isTerrain(layer) ? at : undefined}
  }
  return {draw, clear, destroy(){ dead=true; clear() }}
}
