'use strict';
// Run with node tests/check.cjs. Numeric fixtures only, no speakers or microphone.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const assert=require('node:assert/strict');
const read=name=>fs.readFileSync(path.join(__dirname,'..',name),'utf8');
const [course,levels,api]=vm.runInNewContext(
  ['five.js','check-levels.js','check-core.js'].map(read).join('\n')+';[fiveCourse,checkLevels,playbackCheck]',{URL});
assert.equal(course.length,100);
assert.equal(course.length,levels.length);
const sw=read('sw.js');
for(const file of ['check.html','check.js','check-core.js','check-meter.js','check.css','check-levels.js']){
  assert(sw.includes("'./"+file+"'"));
}
const storageWrites=read('check.js').match(/localStorage\.(setItem|clear|removeItem)\(.*$/gm);
assert.equal(storageWrites.length,1);
assert.match(storageWrites[0],/^localStorage\.setItem\(key,/);
assert.match(read('check.js'),/key='mychn\.check\./);
function run(i,defect='',passes=5){
  const row=course[i],ref=levels[i],{a,b}=ref;
  let time=0,mute=false;
  const player={
    getVideoUrl:()=>'https://www.youtube.com/watch?v='+(defect==='source'?'bad':row.yt),
    isMuted:()=>mute,getVolume:()=>100,getPlaybackRate:()=>defect==='speed'?.8:1
  };
  const trace=api.trace(row,ref,()=>time),mic=[];
  for(let n=1;n<=passes;n++){
    mute=defect==='mute'&&n===2;
    const over=(b-a)*.05+.001;
    const early=defect==='end'?over:0,late=defect==='start'?over:0;
    trace.begin(n,a+(defect==='custom'?.05:0),b);
    if(n===2&&['cueWait','midWait'].includes(defect)){
      trace.sample(n,1,a+.01,player);
      if(defect==='midWait'){
        time+=130;
        trace.sample(n,1,a+.14,player);
      }
      trace.sample(n,3,a,player);
      time+=1020;
    }
    const start=time;
    if(n===2&&['cold','partial'].includes(defect)){
      trace.sample(n,defect==='cold'?-1:1,a,player);
      trace.reconnect(n);
      trace.begin(n,a,b);
    }
    if(defect==='restart'&&n===3)trace.begin(n,a,b);
    for(let t=0;t<b-a-early-late;t+=.016){
      time=start+t*1000;
      trace.sample(n,1,a+t+late+(defect==='jump'&&t>.4?.32:0),player);
    }
    time=start+(b-a-early-late)*1000;
    if(defect==='stall'&&n===4)time+=over*1000;
    if(defect!=='incomplete')trace.end(n,b-early);
    ref.db.forEach((v,k)=>mic.push([start+k*20+80,defect==='quiet'&&n===2?-90:v-6]));
    if(n===3&&defect==='spill')mic.push([start+80+(b-a)*1000+100,-15]);
    time+=320;
  }
  if(defect==='burst')mic.unshift(...[0,10,20,30,40].map(t=>[t-500,-25]));
  return api.evaluate(ref,trace.report(),defect==='time'?null:mic,-78);
}
for(let i=0;i<levels.length;i++){
  const row=course[i],ref=levels[i];
  assert.deepEqual([row.id,row.yt,...row.range],[ref.id,ref.yt,ref.a,ref.b]);
  assert(Math.abs(ref.db.length*.02-(ref.b-ref.a))<=.021);
  const clean=run(i),tol=(ref.b-ref.a)/20;
  assert.equal(clean.kind,'signal','full pass '+i+' '+clean.reason);
  assert.equal(clean.takes.length,5);
  assert(clean.takes.every(t=>t.head&&t.tail&&!t.reason&&t.maxPct===0));
  assert.equal(clean.toleranceMs,Math.round((ref.b-ref.a)*1000)/20);
  for(const direction of [-1,1]){
    const edge=tol*direction,over=(tol+.0001)*direction;
    assert.equal(api.timing(ref,ref.a+edge,ref.b+edge).reason,'');
    assert.equal(api.timing(ref,ref.a,ref.b+edge).reason,'');
    assert.match(api.timing(ref,ref.a+over,ref.b+edge).reason,/시작 위치/);
    assert.match(api.timing(ref,ref.a+edge,ref.b+over).reason,/종료 위치/);
    assert.match(api.timing(ref,ref.a-edge*.6,ref.b+edge*.6).reason,/재생 길이/);
  }
  assert.equal(run(i,'time').kind,'time');
  const signal=v=>v>=Math.max(-41,Math.max(...ref.db)-26);
  const left=ref.db.findIndex(signal),right=ref.db.findLastIndex(signal);
  for(const defect of ['head','tail','silent','constant','reverse','missing']){
    const data=ref.db.map((v,j)=>{
      if(defect==='reverse')v=ref.db.at(-1-j);
      if(defect==='head'&&j<left+3||defect==='tail'&&j>right-3||defect==='silent')v=-85;
      if(defect==='constant')v=-16;
      return [j*20+80,v];
    });
    if(defect==='missing')data.splice(0,Math.ceil(data.length/2));
    assert(api.match(ref,data,0,-80).reason,'should flag '+defect+' '+(i+1));
  }
}
assert.equal(run(17,'cueWait').kind,'signal');
assert.equal(run(17).toleranceMs,48.5);
assert.equal(run(1).toleranceMs,150);
assert.match(run(17,'spill').reason,/3회차 종료 후 소리/);
assert.match(run(17,'burst').reason,/회차 밖/);
assert.match(run(17,'stall').reason,/4회차 재생 시계/);
console.log('PASS ±5% start, end, duration, inclusive fractional boundaries, single failed round, detached bursts');
for(const defect of ['source','mute','speed','quiet','end','start','custom','jump','restart','incomplete','midWait']){
  const r=run(0,defect);
  assert.equal(r.kind,'review',defect);
  if(defect==='quiet')assert.match(r.reason,/2회차/);
}
const recovered=run(1,'cold');
assert.equal(recovered.kind,'signal');
assert.equal(recovered.takes.length,5);
assert.equal(run(1,'partial').kind,'review');
console.log('PASS 02 empty connections excluded, interrupted audio still flagged');
for(const n of [0,1,4,6])assert.equal(run(0,'',n).kind,'review');
console.log('PASS 100 matching IDs and ranges, 500 signal passes and 500 clock-only passes');
console.log('PASS truncated starts/ends (60 ms), silence, flat/reversed level traces, missing data, wrong source, mute, speed, interruptions, repeat count and custom offsets');
