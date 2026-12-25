'use strict'
// Run with Playwright and Chrome installed. Optionally provide the Android
// out/player-assets directory as argv[2]. All dictionary requests stay local.
const path=require('node:path'),app=path.resolve(__dirname,'..'),assets=process.argv[2]
const {chromium}=require('playwright'),fs=require('fs'),http=require('http'),assert=require('assert/strict')
const site=http.createServer((req,res)=>{
 const u=new URL(req.url,'http://127.0.0.1').pathname,widget=u.startsWith('/widget/'),file=u.split('/').at(-1)
 if((widget&&!assets)||!/^(index|player|check)\.html$|^[\w.-]+\.(js|css|webp|png)$/.test(file))return res.writeHead(404).end()
 const name=path.join(widget?assets:app,widget&&file!=='player.html'?'check':'',file)
 if(!fs.existsSync(name))return res.writeHead(404).end()
 res.setHeader('Content-Type',({html:'text/html; charset=utf-8',js:'text/javascript',css:'text/css',webp:'image/webp',png:'image/png'})[file.split('.').pop()])
 res.end(file==='player.html'?fs.readFileSync(name,'utf8').replace('__LESSON_INDEX__','115'):fs.readFileSync(name))
})
;(async()=>{
 await new Promise(ok=>site.listen(0,'127.0.0.1',ok))
 const url='http://127.0.0.1:'+site.address().port+'/'
 const browser=await chromium.launch({channel:'chrome',headless:true})
 try {
 const ctx=await browser.newContext({isMobile:true,hasTouch:true,viewport:{width:390,height:844}})
 await ctx.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.request().url().startsWith('https://zh.dict.naver.com/')?r.fulfill({status:200,body:'offline test only',contentType:'text/html'}):r.abort())
 const p=await ctx.newPage()
 const errors=[];p.on('pageerror',e=>errors.push(e.message))
 const session=await ctx.newCDPSession(p)
 const send=(event,pt)=>session.send('Input.dispatchTouchEvent',{type:'touch'+event,touchPoints:pt?[pt]:[]})
 const trace=[]
 p.on('console',msg=>{if(msg.text().startsWith('evt:'))trace.push(msg.text().slice(4))})
 await ctx.addInitScript(()=>{
   for(const name of ['contextmenu','touchstart','touchend','touchcancel','pointercancel','selectstart','selectionchange','click'])
    document.addEventListener(name,e=>queueMicrotask(()=>console.log('evt:',name,e.defaultPrevented,JSON.stringify(window.getSelection().toString()),e.target.tagName)),false)
 })
 async function prepare(file,selector,suppress=false){
    await p.goto('about:blank')
    await p.goto(url+file,{waitUntil:'domcontentloaded'})
    if(selector.includes('fiveSteps'))await p.locator('#fiveHide').click()
    const loc=p.locator(selector).last()
    await loc.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}))
    await p.waitForTimeout(160)
    if(suppress)await p.evaluate(()=>document.addEventListener('selectstart',e=>e.preventDefault(),true))
    trace.length=0
    return loc
 }
 const point=(loc,char,offset=0.45)=>loc.evaluate((el,[char,offset])=>{
    const walker=document.createTreeWalker(el,NodeFilter.SHOW_TEXT)
    while(walker.nextNode()){
      const n=walker.currentNode,i=n.nodeValue.indexOf(char)
      if(i<0)continue
      const r=new Range()
      r.setStart(n,i);r.setEnd(n,i+1)
      const rect=r.getBoundingClientRect(),x=rect.left+rect.width*offset,y=rect.top+rect.height/2
      if(!el.contains(document.elementFromPoint(x,y)))throw Error('not visible '+el.outerHTML.slice(0,120)+' '+x+' '+y)
      return {x,y}
    }
    throw Error('missing '+char+' in '+el.textContent)
 },[char,offset])
 const cases=[
  ['app/index.html#speak/116','#fiveSteps li:nth-child(3) b','喜'],
  ['app/index.html#speak/116','#fiveSteps b','欢'],
  ['widget/player.html','h1','喜']
 ]
 const endPoint=page=>page.url().includes('zh.dict.naver.com/')?decodeURIComponent(page.url().split('#/search?query=')[1]||''):'-'

 const result=async expected=>{
   await p.waitForURL('https://zh.dict.naver.com/**',{timeout:3300})
   assert.equal(endPoint(p),expected)
   assert.equal(ctx.pages().length,1)
 }
 const waitForHold=async expected=>{
   await p.waitForTimeout(600)
   assert.equal(await p.locator('.chn-preview').textContent({timeout:1500}),expected)
   assert.equal(await p.evaluate(()=>String(window.getSelection())),'')
   assert.equal(endPoint(p),'-','wait for release')
 }
 for(const [width,height] of [[320,640],[390,844],[430,932],[844,390]]){
   await p.setViewportSize({width,height})
   for(const [file,selector,char] of cases){
     if(!assets&&file.startsWith('widget/'))continue
     const loc=await prepare(file,selector,true)
     await send('Start',await point(loc,char,char==='欢'?0.83:0.16))
     await waitForHold('喜欢')
     await send('End')
     await result('喜欢')
     assert(!trace.some(s=>s.includes('click false')),'no unintentional playback')
   }
   console.log('PASS 02 gesture without browser selection',width,height)
 }
 await p.setViewportSize({width:390,height:844})
 for(const [mode,row,word] of [['terms',1,'高尔夫'],['sentences',2,'球杆']]){
   const loc=await prepare('app/index.html#library/golf/'+mode,
     '#golfEntries tr:nth-child('+(row+1)+') .golfPlay [lang="zh-CN"]')
   await p.evaluate(()=>document.querySelector('#golfEntries').addEventListener('click',()=>console.log('evt:golf-tap')))
   await send('Start',await point(loc,word[0]))
   await waitForHold(word)
   await send('End')
   await result(word)
   assert(!trace.includes('golf-tap'),'hold must not start audio')
 }
 console.log('PASS golf dictionary hold without playback')
 for(const [file,selector] of cases.slice(1)){
   if(!assets&&file.startsWith('widget/'))continue
   for(const reverse of [false,true]){
     const loc=await prepare(file,selector)
     const first=await point(loc,reverse?'影':'你')
     const last=await point(loc,reverse?'你':'影')
     await send('Start',first)
     await waitForHold(reverse?'电影':'你')
     await send('Move',last)
     await p.waitForTimeout(80)
     await send('End')
     await result('你喜欢什么类型的电影')
   }
   console.log('PASS drag forward and backward',file)
 }
 for(const type of ['app','widget']){
   if(!assets&&type==='widget')continue
   const loc=await prepare(type+'/check.html','h1')
   await send('Start',await point(loc,'어'))
   await waitForHold('원어민')
   await send('End')
   await result('원어민')
 }
 const loc=await prepare(...cases[1].slice(0,2))
 const pt=await point(loc,'喜')
 await send('Start',pt)
 await send('Move',{x:pt.x,y:pt.y-64})
 await p.waitForTimeout(600)
 await send('End')
 assert.equal(await p.locator('.chn-preview').count(),0)
 assert.equal(endPoint(p),'-')
 await p.evaluate(()=>{
    const el=document.createElement('button')
    el.id='spoken-test';el.className='cn spoken'
    el.innerHTML='<em>喜</em><em>欢</em>'
    el.style='position:fixed;top:80px;left:20px;z-index:9999;font-size:28px'
    el.dataset.count='0'
    el.onclick=e=>{e.stopPropagation();el.dataset.count++;console.log('evt:spoken-tap')}
    document.body.append(el)
 })
 const button=p.locator('#spoken-test'),touch=await point(button,'欢')
 await p.touchscreen.tap(touch.x,touch.y)
 assert.equal(await button.getAttribute('data-count'),'1')
 await send('Start',touch)
 await waitForHold('喜欢')
 await send('Cancel')
 await p.waitForTimeout(180)
 assert.equal(await button.getAttribute('data-count'),'1')
 assert.equal(endPoint(p),'-')
 assert.equal(await p.locator('.chn-preview,.chn-press').count(),0)
 await send('Start',touch)
 await waitForHold('喜欢')
 await send('End')
 await result('喜欢')
 assert.equal(trace.filter(s=>s==='spoken-tap').length,1,'only the short tap clicks')
 console.log('PASS check pages, pan, tap, cancel, long-press on spoken button')
 assert.deepEqual(errors,[])
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>site.close())
