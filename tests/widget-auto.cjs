// node tests/widget-auto.cjs — isolated test browser, no Android device or network.
'use strict';
const assert=require('node:assert/strict');
const {createHmac,webcrypto}=require('node:crypto');
const {readFileSync}=require('node:fs');
const vm=require('node:vm');
const src=readFileSync('widget-auto.js','utf8');
const pair='mychn.widget.pair.v1',setting='mychn.widget.auto.v1';
const secret='0123456789abcdef0123456789abcdef';
const store=new Map([[pair,secret],['mychn.v1','existing grades'],['mychn.widget.v1','stars and history']]);
const nodes={resumePanel:{hidden:false},practice:{hidden:true},speaking:{hidden:true},library:{hidden:true}};
const $=id=>nodes[id]??={};
const actions={},requests=[],events=[],moves=[],deliveries=[];
let permission='granted',openDialog=false,mode='newer',count=0;
const mark=(type,fn)=>{actions[type]=fn};
const window={isSecureContext:true,addEventListener:mark};
window.top=window;
const document={hidden:false,addEventListener:mark,querySelector:()=>openDialog};
const sign=s=>createHmac('sha256',secret).update('MYCHN/1 '+s).digest('hex');
const fetch=async(url,opts)=>{
  assert.equal(url,'http://127.0.0.1:27843/mychn/v1');
  assert.equal(opts.credentials,'omit');assert.equal(opts.redirect,'error');assert.equal(opts.referrerPolicy,'no-referrer');
  const [request,proof]=opts.body.split(' ');
  assert(!opts.body.includes(secret));
  assert.equal(sign(request),proof);
  assert(!requests.includes(request));requests.push(request);
  if(mode==='offline')throw TypeError();
  const data=request.startsWith('read:')?
    [++count,23+count,23,21000,1814400000000+count,23,21000,1814400000000].join(','):
    mode==='newer'&&count===1?'newer':'ok';
  const signature=mode==='invalid'?'0'.repeat(64):sign(request+' '+data);
  return {ok:true,headers:{get:()=>null},text:async()=>data+' '+signature};
};
const context={window,document,$,txt:(id,s)=>$(id).textContent=s,location:{hash:''},crypto:webcrypto,fetch,
  setTimeout:(fn,ms)=>setTimeout(fn,ms===450?0:ms),clearTimeout,TextEncoder,AbortController,
  localStorage:{getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)},
  navigator:{permissions:{query:async()=>({state:permission})}},
  libraryViews:{configureAuto:enable=>events.push(enable)},
  widgetArchive:{receiveCursor:(...args)=>{deliveries.push(args);return true},currentCourse:()=>null},
  speaking:{practiceWidget:save=>{assert.equal(save,false);moves.push(deliveries.at(-1)[0])}}};
const flush=()=>new Promise(resolve=>setTimeout(resolve,90));
(async()=>{
  vm.runInNewContext(src,context);
  actions.pageshow();await flush();
  assert.equal(requests.length,0);
  permission='prompt';$('widgetAuto').onclick();actions.visibilitychange();await flush();
  assert.deepEqual(events,[true]);assert.equal(requests.length,0);
  permission='granted';$('widgetAuto').onclick();await flush();
  assert.equal(store.get(setting),'on');
  assert.deepEqual(moves,[25]);assert.equal(requests.length,4);
  assert.match(requests[3],/^ack:2:21000:/);
  document.hidden=true;actions.visibilitychange();await flush();
  document.hidden=false;openDialog=true;actions.visibilitychange();await flush();
  openDialog=false;permission='denied';actions.visibilitychange();await flush();
  assert.equal(requests.length,4);
  permission='granted';mode='invalid';actions.visibilitychange();await flush();
  mode='offline';actions.visibilitychange();await flush();
  assert.equal(requests.length,7);assert.equal(deliveries.length,2);
  assert.deepEqual(moves,[25]);assert.deepEqual(events,[true]);
  mode='ok';actions.visibilitychange();await flush();
  assert.deepEqual(moves,[25,27]);
  $('autoOff').onclick();actions.pageshow();await flush();
  assert.deepEqual(events,[true,false]);assert.equal(requests.length,9);
  assert.equal(store.get('mychn.v1'),'existing grades');
  assert.equal(store.get('mychn.widget.v1'),'stars and history');
  console.log('OK: opt-in, same-device handoff, racing Done, permission, hidden, modal, untrusted reply, offline, disable');
})().catch(e=>{console.error(e);process.exitCode=1});
