'use strict';
// Run with node tests/clip.cjs. No third-party account, network or device data.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const file=name=>fs.readFileSync(path.join(__dirname,'..',name),'utf8');
const lessons=vm.runInNewContext(file('five.js')+'\nfiveCourse');
const code=new vm.Script(file('clip.js')+'\noriginalAudio');

async function fixture({yt,range:[a,b],zh},defer=false,coarse=false){
  let now=0,seq=0;
  const timers=new Map(),nodes={},players=[],starts=[],events={};
  function timer(fn,delay,repeat=false){
    timers.set(++seq,{fn,due:now+delay,repeat:repeat?delay:0});
    return seq;
  }
  function advance(ms){
    const end=now+ms;
    for(;;){
      const hit=[...timers.entries()].filter(([,t])=>t.due<=end).sort((x,y)=>x[1].due-y[1].due)[0];
      if(!hit)break;
      const [id,t]=hit;
      now=t.due;
      if(t.repeat)t.due+=t.repeat;else timers.delete(id);
      t.fn();
    }
    now=end;
  }
  const get=k=>nodes[k]??={replaceChildren(){}};
  const host={querySelector:get,querySelectorAll:()=>[],replaceChildren(){}};
  const document={hidden:false,addEventListener:(k,fn)=>events[k]=fn,removeEventListener:k=>delete events[k]};
  class Player{
    constructor(el,config){
      this.e=config.events;
      this.time=0;
      this.state=-1;
      assert.equal(config.videoId,yt);
      if(!defer)this.cueVideoById=undefined;
      players.push(this);
    }
    getDuration(){return 4000}
    getAvailablePlaybackRates(){return []}
    getCurrentTime(){return this.time}
    getPlayerState(){return this.state}
    getPlaybackRate(){return 1}
    enter(state){this.state=state;this.e.onStateChange({data:state})}
    loadVideoById(args){
      assert.equal(args.videoId,yt);
      if(yt==='n37Ebggrz6E')assert(!('endSeconds' in args));
      else assert.equal(args.endSeconds,b);
      if(defer===true&&players.length===1){
        this.seekTo(args.startSeconds);this.enter(-1);return;
      }
      this.seekTo(args.startSeconds);
      this.playVideo();
    }
    cueVideoById(args){
      assert.equal(args.videoId,yt);
      assert.equal(args.startSeconds,a);
      if(defer==='initial')assert.equal(args.endSeconds,b);
      else assert(!('endSeconds' in args));
      this.cued=true;
      this.seekTo(args.startSeconds);
    }
    seekTo(t){assert.equal(t,a);this.time=t}
    playVideo(){starts.push(this.time);this.enter(1)}
    pauseVideo(){this.enter(2)}
    destroy(){this.destroyed=true}
  }
  const context={Date:{now:()=>now},URL,URLSearchParams,document,location:{origin:'https://test.invalid'},
    window:{YT:{Player}},reviewKey:()=>zh,localStorage:{getItem:()=>null},setTimeout:timer,setInterval:(fn,ms)=>timer(fn,ms,true),
    clearTimeout:k=>timers.delete(k),clearInterval:k=>timers.delete(k)};
  const channels=new Set();
  if(coarse){
    context.setTimeout=(fn,delay)=>timer(fn,Math.ceil((now+delay)/16)*16-now);
    context.performance={now:()=>now};
    context.MessageChannel=class {
      constructor(){
        channels.add(this);
        let pending;
        this.port1={close:()=>{timers.delete(pending);channels.delete(this)}};
        this.port2={postMessage:()=>{pending=timer(()=>this.port1.onmessage(),1)},close:()=>{}};
      }
    };
  }
  const app=code.runInNewContext(context);
  const clip=app.mount(host,'https://www.youtube.com/watch?v='+yt+'&start='+a+'&end='+b,zh,null,()=>{},5);
  clip.play();
  await Promise.resolve();
  const current=()=>players.at(-1);
  current().e.onReady();
  const status=()=>get('.clipStatus').textContent;
  function pass(n,pauseAtEnd=false,buffer=false){
    const p=current();
    assert.equal(status(),'영상 반복 '+n+' / 5');
    assert.equal(p.time,a);
    for(let t=a+0.1;t<b-0.02;t+=0.1){p.time=t;advance(100)}
    p.time=b;
    if(pauseAtEnd)p.enter(2);
    else advance(30);
    assert.equal(p.state,2);
    // A PAUSED event followed by ENDED should not advance two passes.
    p.enter(0);
    advance(330);
    if(buffer)assert.equal(p.state,3);
    else assert.equal(status(),n===5?'5회 완료':'영상 반복 '+(n+1)+' / 5');
  }
  function dispose(){
    clip.destroy();
    assert.equal(timers.size,0);
    assert.equal(channels.size,0);
    assert(!events.visibilitychange);
  }
  return {status,pass,current,advance,players,starts,dispose,clip,events,document,get,channels};
}

(async()=>{
  const long=lessons.filter(r=>r.yt==='n37Ebggrz6E');
  assert.equal(long.length,39);
  for(const r of lessons){
    const f=await fixture(r);
    for(let n=1;n<=5;n++)f.pass(n,n%2===1);
    assert.deepEqual(f.starts,Array(5).fill(r.range[0]));
    f.dispose();
  }
  console.log('PASS 100 original ranges, five full passes, PAUSED before ENDED, no double count');
  for(const r of long){
    for(let interrupted=1;interrupted<=5;interrupted++){
      const f=await fixture(r);
      for(let n=1;n<interrupted;n++)f.pass(n);
      const old=f.current();
      old.time+=0.1;
      f.advance(120);
      old.e.onError({data:5});
      assert(old.destroyed);
      assert.equal(f.players.length,2);
      f.current().e.onReady();
      old.enter(1);
      old.enter(0);
      old.e.onError({data:5});
      for(let n=interrupted;n<=5;n++)f.pass(n);
      assert.equal(f.starts.length,6); // one interrupted, five complete
      f.dispose();
    }
  }
  console.log('PASS 195 recoveries at every round, stale iframe events ignored');
  {
    const short=lessons[44], [a,b]=short.range;
    const f=await fixture(short);
    const p=f.current(), play=p.playVideo.bind(p);
    p.playVideo=()=>{p.enter(3);f.starts.push(p.time)};
    f.pass(1,false,true);
    f.advance(690);
    p.time=a+0.52;p.enter(1);
    assert.equal(f.starts.length,2);
    // Deliver normal progress after the late PLAYING notification.
    p.playVideo=play;
    for(let t=a+0.62;t<b;t+=0.1){p.time=t;f.advance(100)}
    p.time=b;f.advance(360);
    assert.equal(f.starts.length,3);
    for(let i=3;i<=5;i++)f.pass(i);
    assert.equal(f.starts.length,5);
    f.dispose();
  }
  {
    // A late notification without a matching buffered start must still seek back.
    const short=lessons[44], [a]=short.range;
    const f=await fixture(short);
    const p=f.current(), play=p.playVideo.bind(p);
    p.playVideo=()=>{p.time=a+0.3;p.enter(3);f.starts.push(p.time)};
    f.pass(1,false,true);
    f.advance(690);
    p.playVideo=play;
    p.time=a+0.52;p.enter(1);
    assert.equal(f.starts.length,3);
    assert.equal(p.time,a);
    for(let i=2;i<=5;i++)f.pass(i);
    assert.equal(f.starts.length,6);
    f.dispose();
  }
  console.log('PASS delayed PLAYING after exact buffered start, five starts and no extra fragment');
  for(const index of [25,51]){
    const lesson=lessons[index];
    const f=await fixture(lesson,'initial');
    assert.equal(f.current().cued,true);
    assert.equal(f.starts.length,0);
    f.current().enter(5);
    for(let n=1;n<=5;n++)f.pass(n);
    assert.deepEqual(f.starts,Array(5).fill(lesson.range[0]));
    f.dispose();
    const stalled=await fixture(lesson,'initial');
    stalled.advance(3500);
    for(let n=1;n<=5;n++)stalled.pass(n);
    stalled.dispose();
  }
  {
    // Replay the measured pause-to-output delay in a synthetic player.
    // Do not change the lesson, a user adjustment, or any slower playback.
    for(const index of [15,17,25,26,51,52]){
      const r=lessons[index], [a,b]=r.range;
      const f=await fixture(r);
      for(let n=1;n<=5;n++){
        const p=f.current();
        let ms=0;
        while(p.state===1&&ms<=5000){
          ms+=16;
          p.time=a+ms/1000;
          f.advance(16);
        }
        assert.equal(p.state,2);
        assert(b-p.time<=Math.min(.05,(b-a)*.05)+1e-6&&p.time<b-.02);
        for(const buffer of [.065,.075,.08]){
          assert(p.time+buffer>=b&&p.time+buffer-b<=(b-a)*.05+.0001);
        }
        f.advance(320);
      }
      assert.equal(f.starts.length,5);
      assert.equal(f.status(),'5회 완료');
      f.dispose();
    }
    const slow=await fixture(lessons[17]);
    const p=slow.current(), [a,b]=lessons[17].range;
    p.getPlaybackRate=()=>.75;
    for(let t=a+.05;t<b;t+=.05){p.time=t;slow.advance(65)}
    p.time=b-.02;slow.advance(20);
    assert.equal(p.state,1);
    p.time=b;slow.advance(20);
    assert.equal(p.state,2);
    slow.dispose();
  }
  {
    // Move the media clock independently of the 16 ms interval. The regular
    // poll misses the boundary on most start phases of the 970 ms sentence.
    const short=lessons[17],[a,b]=short.range;
    for(const coarse of [true,false])for(let phase=0;phase<16;phase++){
      const f=await fixture(short,false,coarse),p=f.current();
      f.advance(phase);
      for(let ms=1;p.state===1&&ms<=1000;ms++){
        p.time=a+ms/1000;
        f.advance(1);
      }
      assert.equal(p.state,2);
      assert(b-p.time<=.0485&&b-p.time>=.045,'start phase '+phase);
      f.dispose();
    }
    for(const action of ['stop','buffer','destroy','stall']){
      const f=await fixture(short,false,true),p=f.current();
      for(let ms=1;ms<=915;ms++){p.time=a+ms/1000;f.advance(1)}
      assert.equal(f.channels.size,1);
      if(action==='destroy')f.dispose();
      else{
        if(action==='stop')f.clip.pause();
        else if(action==='buffer')p.enter(3);
        f.advance(700);
        assert.equal(f.starts.length,1);
        assert.equal(f.channels.size,0);
        assert.equal(p.state,action==='stop'?2:action==='stall'?1:3);
        f.dispose();
      }
    }
  }
  console.log('PASS cue before 26 and 52, 32 stop phases for 18, coarse timers, cancel, stall, buffering and slower playback');
  const r=long[0];
  assert.equal(r.id,116);
  assert.deepEqual(Array.from(r.range),[407.25,410.25]);
  {
    const f=await fixture(r,true);
    f.advance(15000);
    assert.equal(f.players.length,1);
    assert.match(f.status(),/불러오는 중/);
    f.current().playVideo();
    for(let n=1;n<=5;n++)f.pass(n);
    assert.deepEqual(f.starts,Array(5).fill(407.25));
    f.dispose();
  }
  for(const mode of ['timeout','error','missing cue','pause']){
    const f=await fixture(r,true);
    const old=f.current();
    if(mode==='timeout')f.advance(22100);
    else old.e.onError({data:5});
    assert(old.destroyed);
    const p=f.current();p.e.onReady();
    assert(p.cued);
    assert.equal(f.starts.length,0);
    old.enter(5);
    if(mode==='pause'){
      f.clip.pause();p.enter(5);f.advance(5000);
      assert.equal(f.starts.length,0);
    }else{
      if(mode==='missing cue')f.advance(3510);
      else p.enter(5);
      for(let n=1;n<=5;n++)f.pass(n);
      assert.deepEqual(f.starts,Array(5).fill(407.25));
    }
    f.dispose();
  }
  console.log('PASS 02 slow loading, timeout, error 5, cue fallback, stop, exact 407.25–410.25 five times');
  {
    const f=await fixture(r);
    f.pass(1);
    f.current().time=r.range[1]+0.2;
    f.advance(32);
    assert.equal(f.current().time,r.range[0]);
    f.advance(24);
    for(let n=2;n<=5;n++)f.pass(n);
    assert.equal(f.starts.length,6);
    f.dispose();
  }
  {
    const f=await fixture(r);
    f.current().enter(3);
    f.advance(13000);
    assert.equal(f.players.length,2);
    f.clip.pause();
    f.current().e.onReady();
    assert.equal(f.starts.length,1);
    f.dispose();
  }
  {
    const f=await fixture(r);
    f.pass(1);
    f.current().e.onError({data:5});
    f.current().e.onReady();
    f.current().e.onError({data:5});
    assert.match(f.status(),/오류 5/);
    f.get('.clipPlay').onclick();
    for(let n=2;n<=5;n++)f.pass(n);
    f.dispose();
  }
  {
    const f=await fixture(r);
    f.document.hidden=true;
    f.events.visibilitychange();
    f.advance(24000);
    assert.equal(f.starts.length,1);
    assert.equal(f.current().state,2);
    f.dispose();
  }
  console.log('PASS skipped interval correction, stall timeout, cancel, manual retry and app hidden');
})().catch(e=>{console.error(e);process.exitCode=1});
