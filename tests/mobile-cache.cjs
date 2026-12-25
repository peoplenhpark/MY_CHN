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
    const glossary=page.locator('#golfGlossary')
    const terms=page.locator('#golfEntries tr:not(.golfTopic)')
    const checkGlossary=async()=>{
      assert(await glossary.isVisible())
      assert.deepEqual(await glossary.locator('thead th').allTextContents(),['한어','병음(성조)','뜻'])
      assert.equal(await terms.count(),128)
      const labels=await terms.locator('[lang="zh-CN"]').allTextContents()
      assert.equal(new Set(labels).size,labels.length)
      const invalid=await terms.evaluateAll(rows=>rows.filter(row=>{
        const form=row.cells[0].innerText.replace(/[儿？]/g,'')
        const tones=row.querySelector('.golfTone').innerText.split('·')
        return form.length!==tones.length||tones.some(n=>!/^[0-4]$/.test(n))||!row.cells[2].innerText
      }).map(row=>row.innerText))
      assert.deepEqual(invalid,[])
    }
    page.setDefaultTimeout(12000)
    page.on('pageerror',e=>errors.push(e.message))
    const check=async()=>{
      await page.locator('#golf').waitFor({state:'visible'})
      assert.equal(await page.locator('#golfCount').innerText(),'5편')
      assert.equal(await page.locator('#golfList a[href*="youtube.com"]').count(),5)
      assert.equal(await page.locator('#golfSites a[href*="youtube.com"]').count(),4)
      const words=page.locator('#golfList .golfWords')
      assert.deepEqual(await words.evaluateAll(lists=>lists.map(list=>list.children.length)),[3,3,3,3,3])
      assert.deepEqual(await words.locator('.golfTone').allTextContents(),[
        '2·1','1·1','1·1','1·1·4','3·3','3·1','2·4·1','2·3·1','1·1',
        '1·3·1','1·3·1','3·3','3·2','1·4·3·1','4·1'
      ])
      assert.equal(await words.locator('[lang="zh-Latn"]').first().textContent(),'qiúgān')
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
    for(const [width,height] of [[320,640],[390,844],[430,932],[844,390]]){
      await page.setViewportSize({width,height})
      const clipped=await page.locator('#golfList .golfWords li > *').evaluateAll(cells=>
        cells.filter(el=>el.scrollWidth>el.clientWidth+1||el.offsetHeight>parseFloat(getComputedStyle(el).lineHeight)+1)
          .map(el=>el.textContent))
      assert.deepEqual(clipped,[],width+'px')
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
      await page.locator('#golfTermsOpen').tap()
      await checkGlossary()
      assert(await glossary.locator('.golfScroll').evaluate(el=>el.scrollWidth<=el.clientWidth+1))
      await terms.last().scrollIntoViewIfNeeded()
      assert(await glossary.locator('thead th').first().evaluate(el=>el.getBoundingClientRect().top>0))
      await page.locator('#golfTermsClose').tap()
      assert(!await glossary.isVisible())
    }
    await page.locator('#golfTermsOpen').tap()
    for(const [n,term] of ['挥杆','柏忌','障碍区','右狗腿洞','下坡'].entries()){
      await page.locator('#golfFilter').selectOption('video'+(n+1))
      assert.equal(await terms.filter({hasText:term}).count()>0,true)
    }
    await page.locator('#golfFilter').selectOption('topic6')
    const search=page.locator('#golfFind')
    for(const query of ['打薄了','dǎ báo le','dabaole','얇게']){
      await search.fill(query)
      assert.equal(await terms.count(),1,query)
      assert.equal(await terms.locator('.golfTone').innerText(),'3·2·0')
    }
    await search.fill('없는표현')
    await page.locator('#golfReset').tap()
    await checkGlossary()
    await page.keyboard.press('Escape')
    assert(!await glossary.isVisible())
    await page.locator('[data-view="libraryAll"]').click()
    for(const query of ['qiugan','qiúgān','七号铁杆','페어웨이']){
      await page.locator('#allQuery').fill(query)
      assert.equal(await page.locator('#allRows .golfWords').count(),1,query)
    }
    await page.evaluate(async()=>{const reg=await navigator.serviceWorker.ready;await reg.update()})
    await page.waitForFunction(async shell=>{
      const names=await caches.keys()
      return names.includes(shell)&&!names.includes('my-chn-shell-test-old')
    },shell)
    await context.setOffline(true)
    await page.goto(url+'?offline#library/golf')
    await check()
    assert.equal(await page.evaluate(()=>typeof libraryViews.showGolf),'function')
    await page.goto(url+'?offline#library/golf/terms')
    await checkGlossary()
    await page.locator('#golfTermsClose').tap()
    await check()
    assert.deepEqual(errors,[])
    console.log('PASS mobile Golf list and tones with old script, warm upgrade, four viewports, search and offline restart')
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>server.close())
