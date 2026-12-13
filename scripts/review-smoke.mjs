import assert from 'node:assert/strict'
import {chromium} from 'playwright'

const base=process.env.BASE_URL??'http://127.0.0.1:4195'
const paths=['/','/routes/','/routes/politeh/','/routes/chunkurchak/','/routes/kashka-suu/','/map/','/planner/','/conditions/','/gear/','/guide/','/track/','/saved/','/profile/','/journal/','/about/','/tour/']
const sample='<gpx version="1.1"><trk><name>Тестовая линия</name><trkseg><trkpt lat="42.65" lon="74.52"><ele>2000</ele></trkpt><trkpt lat="42.66" lon="74.53"><ele>2200</ele></trkpt><trkpt lat="42.67" lon="74.54"><ele>2050</ele></trkpt></trkseg></trk></gpx>'
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||undefined,args:['--no-sandbox','--disable-dev-shm-usage']})
try{
 for(const width of [1440,390]){
  const context=await browser.newContext({viewport:{width,height:900},isMobile:width===390,hasTouch:width===390,reducedMotion:'reduce',acceptDownloads:true})
  const page=await context.newPage()
  const problems=[]
  page.on('pageerror',e=>problems.push(e.message))
  page.on('console',m=>{if(m.type()==='error')problems.push(m.text())})
  page.setDefaultTimeout(8000)
  const navigate=async path=>{
   assert.equal((await page.goto(base+path)).status(),200,path)
   await page.locator('#app[aria-busy=true]').waitFor({state:'detached'})
   assert(await page.locator('main h1, body > h1, h1').first().isVisible(),path+' heading')
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),path+' horizontal overflow')
  }
  for(const path of paths)await navigate(path)
  assert.equal((await context.request.get(base+'/market/')).status(),404)
  await navigate('/planner/?area=politeh&mode=taxi&deadline=18%3A00')
  for(const [key,value] of Object.entries({outTime:'55',backTime:'55',upKm:'3',gain:'500',downKm:'3',loss:'500'}))await page.locator('[name='+key+']').fill(value)
  await page.getByRole('button',{name:'Рассчитать время разворота'}).click()
  await page.locator('#save-plan').click()
  await page.getByText('План сохранён на этом устройстве.').waitFor()
  const png=page.waitForEvent('download')
  await page.locator('#memo-png').click()
  assert.match((await png).suggestedFilename(),/\.png$/)
  await page.locator('[name=gain]').fill('600')
  assert.equal(await page.locator('#save-plan').count(),0)
  await navigate('/track/')
  await page.locator('#file-track').setInputFiles({name:'test.gpx',mimeType:'application/gpx+xml',buffer:Buffer.from(sample)})
  await page.locator('#track-name').getByText('Тестовая линия',{exact:true}).waitFor()
  await page.locator('#keep-track').click()
  await page.getByText('Трек сохранён на этом устройстве.').waitFor()
  const kml=page.waitForEvent('download')
  await page.locator('#kml').click()
  assert.match((await kml).suggestedFilename(),/\.kml$/)
  await page.waitForFunction(()=>!!navigator.serviceWorker.controller)
  await context.setOffline(true)
  for(const path of ['/saved/','/planner/','/map/','/track/']){
   await navigate(path)
   await page.locator('#connection').waitFor({state:'visible'})
   if(path==='/saved/'){
    await page.getByRole('link',{name:'Тестовая линия'}).waitFor()
    await page.getByRole('link',{name:/Политех/}).waitFor()
   }
  }
  assert.deepEqual(problems,[],width+' browser errors')
  console.log(width+'px · 16 страниц, расчёт, PNG, GPX→KML, сохранение, офлайн')
  await context.close()
 }
}finally{await browser.close()}
