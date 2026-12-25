'use strict';
// Deterministic touch/selection sequence tests. No network or real timers.
const assert=require('node:assert/strict'),vm=require('node:vm');
const script=new vm.Script(require('node:fs').readFileSync(require('node:path').join(__dirname,'..','dictionary.js'),'utf8'));
function fixture(widget=false,popup=true){
  const events={},urls=[],timers=new Map();
  let text='',now=0,id=0;
  const setTimeout=(fn,ms)=>{timers.set(++id,{fn,at:now+ms});return id};
  function advance(delta){
    const end=now+delta;
    while(true){
      const next=[...timers].filter(([,q])=>q.at<=end).sort((a,b)=>a[1].at-b[1].at)[0];
      if(!next)break;
      timers.delete(next[0]);now=next[1].at;next[1].fn();
    }
    now=end;
  }
  const addEventListener=(type,fn)=>{events[type]=fn};
  const node={nodeType:1,closest:()=>null,getClientRects:()=>[{}]};
  const range={commonAncestorContainer:node,intersectsNode:n=>n===node};
  const window={addEventListener,open:()=>popup?{location:{replace:url=>urls.push(url)}}:null,
    getSelection:()=>({rangeCount:1,isCollapsed:!text,getRangeAt:()=>range,toString:()=>text})};
  const label={nodeType:3,data:'你\u2005喜欢\u2005什么类型的电影'};
  Object.assign(node,{firstChild:label,childNodes:[label],isConnected:true,contains:target=>target===node,
    classList:{add(){},remove(){}}});
  const document={addEventListener,hidden:false,body:{append(){}},
    createRange(){
      let i,j;
      return {setStart(n,k){i=k},setEnd(n,k){j=k},toString:()=>label.data.slice(i,j),
        getClientRects:()=>[{left:i*20,right:j*20,top:60,bottom:80}]};
    },documentElement:{dataset:{}},currentScript:{hasAttribute:()=>widget},
    createElement:tag=>{if(tag==='span')return {setAttribute(){},style:{},remove(){}};assert.equal(tag,'a');return {click(){assert.equal(this.target,'_self');urls.push(this.href)}}}};
  script.runInNewContext({window,document,innerWidth:390,setTimeout,clearTimeout:i=>timers.delete(i),performance:{now:()=>now}});
  const fire=(type,extra={})=>events[type]({isTrusted:true,target:node,...extra});
  const select=value=>{text=value;fire('selectionchange')};
  const down=()=>fire('touchstart',{touches:[{}]});
  const up=()=>fire('touchend',{touches:[]});
  return {window,document,urls,advance,fire,select,down,up,node};
}
const url=q=>'https://zh.dict.naver.com/#/search?query='+encodeURIComponent(q);
for(const w of [false,true]){
  // Android can dispatch a menu, then cancel the touch without ever
  // publishing an OS selection. Only the long-pressed word may be opened.
  for(const end of ['touchcancel','touchend']){
    const m=fixture(w);
    const touches=[{clientX:68,clientY:70}];
    m.fire('touchstart',{touches});
    m.advance(390);
    let prevented=0;
    const preventDefault=()=>prevented++;
    m.fire('selectstart',{preventDefault});
    m.fire('contextmenu',{preventDefault});
    assert.equal(prevented,2);
    m.advance(520);
    assert.deepEqual(m.urls,[]);
    m.fire(end,{touches:[],cancelable:end==='touchend',preventDefault});
    m.fire('touchend',{touches:[]});
    m.advance(800);
    assert.deepEqual(m.urls,[url('喜欢')]);
    if(w){assert.equal(m.window.myChnTakeLookup(),url('喜欢'));assert.equal(m.window.myChnTakeLookup(),'')}
  }
  const f=fixture(w);
  f.down();f.advance(480);f.select('明天');f.advance(900);
  assert.equal(f.urls.length,0,'wait for release');
  f.up();f.advance(450);f.select('明天 一起去吗？');f.advance(400);
  assert.equal(f.urls.length,0,'wait for handles');
  f.advance(400);f.select('明天 一起去吗？');f.advance(800);
  assert.deepEqual(f.urls,[url('明天 一起去吗？')]);
  if(w){assert.equal(f.window.myChnTakeLookup(),f.urls[0]);assert.equal(f.window.myChnTakeLookup(),'')}
  for(const action of ['copy','cut','keydown','close','input','pagehide','visibilitychange','hashchange']){
    const x=fixture(w);x.down();x.advance(550);x.select('영화');x.up();x.fire(action);x.advance(1200);
    assert.deepEqual(x.urls,[],action);
  }
  const x=fixture(w);
  x.select('전체 복사');x.advance(800);x.down();x.advance(90);x.select('짧게');x.up();x.advance(900);
  x.down();x.advance(800);x.select('임시');x.up();x.select('');x.advance(900);
  assert.deepEqual(x.urls,[]);
  x.down();x.advance(510);x.up();x.advance(50);x.select('喜\u2005欢 & nǐ #1');x.advance(800);
  assert.deepEqual(x.urls,[url('喜欢 & nǐ #1')]);
}
for(const excluded of [false,true]){
  const f=fixture(false,false),field=f.node;
  field.matches=s=>s==='input,textarea'||excluded;
  Object.assign(field,{selectionStart:0,selectionEnd:0,value:'내일 만나요'});
  f.document.activeElement=field;
  f.down();f.advance(480);field.selectionEnd=2;f.fire('select');f.up();f.advance(800);
  assert.deepEqual(f.urls,excluded?[]:[url('내일')]);
}
console.log('PASS app and widget, long press, delayed selection, handles, cancellation, text fields, popup fallback, one-time lookup');
