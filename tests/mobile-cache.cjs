'use strict'
// Run from the working copy with Chrome and Playwright. Keep HTTP caching
// and the service worker enabled. Browser routing would disable that cache.
const assert=require('node:assert/strict'),fs=require('node:fs'),http=require('node:http'),path=require('node:path')
const {chromium}=require('playwright')
const root=path.join(__dirname,'..')
const types={js:'text/javascript',css:'text/css',html:'text/html; charset=utf-8',webp:'image/webp',png:'image/png',webmanifest:'application/manifest+json'}
const shell=fs.readFileSync(path.join(root,'sw.js'),'utf8').match(/const cacheName = '([^']+)'/)[1]
let phase='old'
const server=http.createServer((req,res)=>{
  const u=new URL(req.url,'http://localhost')
  const name=u.pathname.slice(1)||'index.html'
  if(!/^[\w.-]+\.(?:html|js|css|png|webp|webmanifest)$/.test(name)||!fs.existsSync(path.join(root,name)))return res.writeHead(404).end()
  let data=fs.readFileSync(path.join(root,name))
  if(phase==='old'&&name==='index.html')data=data.toString().replace(/\?v=\d+"/g,'"')
  if(phase==='old'&&name==='sw.js')data=data.toString().replace(shell,'my-chn-shell-test-old')
  if(phase==='old'&&name==='library.js'){
    // Simulate the older module's public interface.
    data=data.toString().replace('return {showAll,showGolf,','return {showAll,')
  }
  res.writeHead(200,{'Content-Type':types[name.split('.').pop()],'Cache-Control':
    name==='index.html'||name==='sw.js'?'no-store':'public, max-age=600'})
  res.end(data)
})
;(async()=>{
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
  const url='http://127.0.0.1:'+server.address().port+'/'
  const browser=await chromium.launch({channel:'chrome',headless:true})
  try{
    const context=await browser.newContext({hasTouch:true,isMobile:true,viewport:{width:390,height:844}})
    const page=await context.newPage(),errors=[]
    page.setDefaultTimeout(12000)
    page.on('pageerror',e=>errors.push(e.message))
    const check=async()=>{
      await page.locator('#golf').waitFor({state:'visible'})
      assert.equal(await page.locator('#golfCount').innerText(),'5편')
      assert.equal(await page.locator('#golfList a[href*="youtube.com"]').count(),5)
      assert.equal(await page.locator('#golfSites a[href*="youtube.com"]').count(),4)
    }
    await page.goto(url)
    await page.evaluate(()=>navigator.serviceWorker.ready)
    await page.waitForFunction(()=>!!navigator.serviceWorker.controller)
    assert.equal(await page.evaluate(()=>typeof libraryViews.showGolf),'undefined')
    await page.locator('[data-tab="library"]').click()
    await page.locator('[data-view="golf"]').click()
    await check()
    phase='new'
    await page.goto(url+'?fresh#library/golf')
    await check()
    assert.equal(await page.evaluate(()=>typeof libraryViews.showGolf),'function')
    await page.evaluate(async()=>{const reg=await navigator.serviceWorker.ready;await reg.update()})
    await page.waitForFunction(async shell=>{
      const names=await caches.keys()
      return names.includes(shell)&&!names.includes('my-chn-shell-test-old')
    },shell)
    await context.setOffline(true)
    await page.goto(url+'?offline#library/golf')
    await check()
    assert.equal(await page.evaluate(()=>typeof libraryViews.showGolf),'function')
    assert.deepEqual(errors,[])
    console.log('PASS mobile Golf list with old script, warm upgrade and offline restart')
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>server.close())
