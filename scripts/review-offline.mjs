import assert from 'node:assert/strict'
import {once} from 'node:events'
import {createServer} from 'node:http'
import {chromium} from 'playwright'

// Reproduce a cold, in-flight navigation that misses the worker's activation claim.
// A loopback relay holds one precache response until navigation starts, then holds
// the new document until activation completes. No clock sleeps or test-only app code.
const base=new URL((process.env.BASE_URL ?? 'http://127.0.0.1:4196/skitour').replace(/\/$/,'')+'/')
assert.ok(base.protocol==='http:'&&['localhost','127.0.0.1','[::1]'].includes(base.hostname))
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN || undefined})
const timeout=9000
async function check(width) {
  const context=await browser.newContext({viewport:{width,height:900},isMobile:width<500,hasTouch:width<500,
    reducedMotion:'reduce'})
  const page=await context.newPage()
  page.setDefaultTimeout(timeout)
  const blocked=Promise.withResolvers(), navigating=Promise.withResolvers(), activated=Promise.withResolvers()
  const limit=new Promise((_,reject)=>setTimeout(()=>reject(Error('First-load barrier timeout')),timeout).unref())
  const relay=createServer(async(req,res)=>{
    try {
      const target=new URL(req.url,base)
      if(req.method!=='GET'||target.origin!==base.origin||!target.pathname.startsWith(base.pathname))
        return res.writeHead(404).end()
      const path=target.pathname.slice(base.pathname.length)
      if(path==='track/') {
        blocked.resolve()
        await navigating.promise
      }
      if(path==='planner/'&&target.search) {
        navigating.resolve()
        await activated.promise
      }
      const response=await fetch(target,{redirect:'error'})
      res.writeHead(response.status,{'Content-Type':response.headers.get('content-type') ?? 'application/octet-stream'})
      res.end(new Uint8Array(await response.arrayBuffer()))
    } catch (error) {
      res.writeHead(502).end(String(error))
    }
  })
  try {
    relay.listen(0,'127.0.0.1')
    await once(relay,'listening')
    const root='http://127.0.0.1:'+relay.address().port+base.pathname
    await page.goto(root)
    await Promise.race([blocked.promise,limit])
    assert.equal(await page.evaluate(()=>!!navigator.serviceWorker.controller),false)
    const worker=context.serviceWorkers()[0]
    await page.locator('[name=origin]').fill('Ошский базар')
    await page.locator('[name=mode]').selectOption('no-car')
    const release=async()=>{
      await navigating.promise
      await worker.evaluate(async()=>{
        const active=self.registration.active ?? self.registration.installing ?? self.registration.waiting
        if(active.state!=='activated')await new Promise(resolve=>active.addEventListener('statechange',()=>{
          if(active.state==='activated')resolve()
        }))
      })
      activated.resolve()
    }
    await Promise.race([Promise.all([page.locator('#quick button').click(),release()]),limit])
    await page.locator('#trip-plan').waitFor()
    await page.waitForFunction(()=>!!navigator.serviceWorker.controller)
    assert.equal(await page.locator('[name=origin]').inputValue(),'Ошский базар')
    assert.equal(await page.evaluate(()=>performance.getEntriesByType('navigation')[0].type),'navigate')
    await context.setOffline(true)
    const response=await page.goto(root+'saved/')
    assert.equal(response.fromServiceWorker(),true)
    await page.locator('#connection').waitFor({state:'visible'})
    console.log(width+'px · первая установка, переход во время активации, без перезагрузки, данные на месте, «Сохранённое» без сети')
  } finally {
    navigating.resolve()
    activated.resolve()
    await context.close()
    relay.close()
    relay.closeAllConnections()
  }
}
try {
  for(const width of [390,320,1440])await check(width)
} finally {await browser.close()}
