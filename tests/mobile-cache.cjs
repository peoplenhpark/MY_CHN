'use strict'
// Run from the working copy with Chrome and Playwright. Keep HTTP caching
// and the service worker enabled. Browser routing would disable that cache.
const assert=require('node:assert/strict'),fs=require('node:fs'),http=require('node:http'),path=require('node:path')
const {chromium}=require('playwright')
const root=path.join(__dirname,'..')
const types={js:'text/javascript',json:'application/json',css:'text/css',html:'text/html; charset=utf-8',webp:'image/webp',png:'image/png',webmanifest:'application/manifest+json'}
const shell=fs.readFileSync(path.join(root,'sw.js'),'utf8').match(/const cacheName = '([^']+)'/)[1]
let phase='old'
const server=http.createServer((req,res)=>{
  const u=new URL(req.url,'http://localhost')
  const name=u.pathname.slice(1)||'index.html'
  if(!/^[\w.-]+\.(?:html|js|json|css|png|webp|webmanifest)$/.test(name)||!fs.existsSync(path.join(root,name)))return res.writeHead(404).end()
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
    // Observe the browser's actual media events without changing playback speed.
    await page.addInitScript(()=>{
      const play=HTMLMediaElement.prototype.play
      window.golfPasses=[]
      HTMLMediaElement.prototype.play=function(){
        const row=document.querySelector('#golfEntries .golfPlaying')
        if(row&&this.src.startsWith('data:audio/mpeg;')){
          const pass={zh:row.querySelector('button').textContent}
          window.golfPasses.push(pass)
          this.addEventListener('playing',()=>{pass.rate=this.playbackRate},{once:true})
          this.addEventListener('ended',()=>{pass.complete=Math.abs(this.currentTime-this.duration)<0.05},{once:true})
        }
        return play.call(this)
      }
    })
    const glossary=page.locator('#golfGlossary')
    const terms=page.locator('#golfEntries tr:not(.golfTopic)')
    const clips=JSON.parse(fs.readFileSync(path.join(root,'golf-voice-1.json'),'utf8'))
    const labelsWithAudio=new Set()
    const checkGlossary=async(sentences=false)=>{
      assert(await glossary.isVisible())
      assert(await glossary.locator('.golfToolbar').evaluate(el=>el.scrollWidth<=el.clientWidth))
      assert.deepEqual(await glossary.locator('thead th').allTextContents(),['한어','병음','뜻'])
      assert.equal(await page.locator('#golfSentencesMode').getAttribute('aria-pressed'),String(sentences))
      assert.equal(await terms.count(),sentences?62:128)
      assert.equal(await glossary.locator('.golfTopic').count(),sentences?9:7)
      assert.equal(await glossary.locator('.golfTone').count(),0)
      const labels=await terms.locator('[lang="zh-CN"]').allTextContents()
      assert.equal(new Set(labels).size,labels.length)
      assert.equal(await terms.locator('button.golfPlay').count(),labels.length)
      for(const label of labels){
        assert(clips[label]?.length>3000,'Missing audio for '+label)
        labelsWithAudio.add(label)
      }
      const invalid=await terms.evaluateAll(rows=>rows.filter(row=>{
        const py=row.cells[1].innerText
        return !row.cells[0].innerText||!row.cells[2].innerText||/\d/.test(py)||
          !/[\u0304\u0301\u030c\u0300]/.test(py.normalize('NFD'))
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
      assert.equal(await words.locator('.golfTone').count(),0)
      assert.equal(await words.locator('[lang="zh-Latn"]').count(),15)
      assert.doesNotMatch((await words.locator('[lang="zh-Latn"]').allTextContents()).join(''),/\d/)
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
      await page.locator('#golfSentencesMode').tap()
      await checkGlossary(true)
      assert(await glossary.locator('.golfScroll').evaluate(el=>el.scrollTop===0&&el.scrollWidth<=el.clientWidth+1))
      await terms.last().scrollIntoViewIfNeeded()
      await page.locator('#golfTermsClose').tap()
      assert(!await glossary.isVisible())
    }
    await page.locator('#golfSentencesOpen').tap()
    await checkGlossary(true)
    assert.equal(labelsWithAudio.size,Object.keys(clips).length)
    const active=page.locator('#golfEntries .golfPlaying')
    const speed=page.locator('#golfRate'),count=page.locator('#golfCountTimes'),stop=page.locator('#golfStop')
    assert.equal(await speed.inputValue(),'1')
    assert.equal(await count.inputValue(),'5')
    assert(await stop.isDisabled())
    const started=()=>page.waitForFunction(()=>document.querySelector('#golfVoiceStatus').textContent.includes('재생 중'))
    await terms.first().locator('td').last().tap()
    await started()
    assert.equal(await active.locator('button').textContent(),'我们从基础开始。')
    await terms.nth(1).locator('td').first().tap()
    await started()
    assert.equal(await active.locator('button').textContent(),'球杆这样握。')
    await active.waitFor({state:'detached',timeout:20000})
    assert.deepEqual(await page.evaluate(()=>golfPasses.slice(1)),
      Array(5).fill({zh:'球杆这样握。',rate:1,complete:true}))
    assert(await stop.isDisabled())
    await speed.selectOption('2')
    await count.selectOption('3')
    for(const [id,zh] of [['1','放松手腕'],['4','瞄哪儿'],['5','上坡还是下坡']]){
      await page.locator('#golfFilter').selectOption('video'+id)
      assert.equal(await terms.filter({hasText:zh}).count(),1)
    }
    await page.locator('#golfFilter').selectOption('topic6')
    for(const query of ['推杆','tuīgān','tuigan','퍼터']){
      await page.locator('#golfFind').fill(query)
      assert.equal(await terms.count(),1)
      assert.equal(await terms.locator('[lang="zh-CN"]').innerText(),'请给我推杆。')
    }
    await page.locator('#golfWordsMode').tap()
    await checkGlossary()
    assert.equal(await speed.inputValue(),'2')
    assert.equal(await count.inputValue(),'3')
    await terms.first().locator('button').press('Enter')
    await started()
    await active.waitFor({state:'detached'})
    assert.deepEqual(await page.evaluate(()=>golfPasses.slice(-3)),
      Array(3).fill({zh:'高尔夫',rate:2,complete:true}))
    await terms.first().locator('button').tap()
    await page.waitForFunction(()=>document.querySelector('#golfVoiceStatus').textContent.includes('반복 대기'))
    await stop.tap()
    const stoppedAt=await page.evaluate(()=>golfPasses.length)
    await page.waitForTimeout(700)
    assert.equal(await page.evaluate(()=>golfPasses.length),stoppedAt)
    assert.equal(await active.count(),0)
    await terms.first().locator('button').tap()
    await started()
    await page.locator('#golfFind').fill('球杆')
    assert.equal(await active.count(),0)
    await page.locator('#golfFind').fill('')
    for(const [n,term] of ['挥杆','柏忌','障碍区','右狗腿洞','下坡'].entries()){
      await page.locator('#golfFilter').selectOption('video'+(n+1))
      assert.equal(await terms.filter({hasText:term}).count()>0,true)
    }
    await page.locator('#golfFilter').selectOption('topic6')
    const search=page.locator('#golfFind')
    for(const query of ['打薄了','dǎ báo le','dabaole','얇게']){
      await search.fill(query)
      assert.equal(await terms.count(),1,query)
      assert.equal(await terms.locator('[lang="zh-Latn"]').innerText(),'dǎ báo le')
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
    assert.equal(await speed.inputValue(),'2')
    assert.equal(await count.inputValue(),'3')
    await terms.first().locator('button').tap()
    await started()
    await page.locator('#golfTermsClose').tap()
    await active.waitFor({state:'detached'})
    await page.goto(url+'?offline#library/golf/sentences')
    await checkGlossary(true)
    await terms.first().locator('button').tap()
    await started()
    await page.locator('#golfTermsClose').tap()
    await check()
    assert.deepEqual(errors,[])
    console.log('PASS Golf 128 terms and 62 sentences, 5 plays at 1x and 3 at 2x, cancel, four viewports, warm upgrade, search and offline settings')
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>server.close())
