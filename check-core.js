'use strict';
// Evidence for a single uninterrupted attempt. Times are on the media clock
// except for startMs, which maps the reference to the device's monotonic clock.
const playbackCheck=(()=>{
  // The lesson length is fixed by the source, never by a measured or edited
  // take. Compare before formatting (the 970 ms clip allows exactly 48.5 ms).
  function bounds(ref){
    const lengthMs=Math.round((ref.b-ref.a)*1000);
    return {lengthMs,toleranceMs:lengthMs/20};
  }
  function timing(ref,start,end){
    const {lengthMs,toleranceMs}=bounds(ref);
    const errors=[];
    // Remove only floating-point cancellation at long source offsets.
    const ms=seconds=>Math.round(seconds*1e9)/1e6;
    const offsets=[ms(start-ref.a),ms(end-ref.b),ms((end-start)-(ref.b-ref.a))];
    const labels=['시작 위치','종료 위치','재생 길이'];
    offsets.forEach((offset,i)=>{
      if(!Number.isFinite(offset))errors.push(labels[i]+' 미측정');
      else if(Math.abs(offset)>toleranceMs)errors.push(labels[i]+' ±5% 초과');
    });
    const maxPct=100*Math.max(...offsets.map(Math.abs))/lengthMs;
    return {offsets,maxPct:Number.isFinite(maxPct)?maxPct:null,reason:errors.join(' · ')};
  }
  function trace(row,ref,clock=()=>performance.now()){
    const {toleranceMs}=bounds(ref);
    const rounds=[];
    let current,issue='',retry=false;
    function flag(message){if(!issue)issue=message}
    function begin(number,a,b){
      if(number!==rounds.length+1||current&&!current.end)retry=true;
      if(a!==ref.a||b!==ref.b)flag('기기에서 조정한 구간');
      current={number,low:Infinity,first:null,end:null,count:0,source:false,level:false};
      rounds.push(current);
    }
    // A failed connection with no playing frames is not a partial take.
    // Keep interrupted speech in the evidence so it can never silently pass.
    function reconnect(number){
      if(current?.number===number&&current.end===null&&!current.played){
        rounds.pop();current=rounds.at(-1);
      }
    }
    function sample(number,state,time,player){
      const q=current;
      if(!q||q.number!==number||!Number.isFinite(time))return;
      if(state===1)q.played=true;
      // A cue can be reported before PLAYING. A later seek cannot repair a
      // missed start. Never treat the default idle clock at zero as a cue.
      if(!q.count&&(state===1||((state===3||state===5||state===-1)&&
          Math.abs(time-ref.a)<=.025)))q.low=Math.min(q.low,time);
      // A seek may report PLAYING for a few frames at the exact cue, then
      // BUFFERING at the same cue. Do not time the wait as speech. Keep played
      // and all evidence of mute/source errors and of any actual progress.
      if(state===3&&q.count&&Math.abs(time-ref.a)<=.025&&
          Math.abs(q.first-ref.a)<=.055&&Math.abs(q.last-ref.a)<=.055){
        q.count=0;
        q.first=null;
      }
      if(state!==1)return;
      if(time<ref.a-toleranceMs/1000-1e-9||time>ref.b+toleranceMs/1000+1e-9)
        flag(number+'회차 재생 위치 ±5% 초과');
      if(time<ref.a-.5||time>ref.b+.6)return;
      const now=clock();
      if(q.count){
        if(time<q.last-.10||time-q.last>.20+(now-q.at)/1000)flag('재생 위치 건너뜀');
        if(now-q.at>420)flag('재생 신호 끊김');
      }else{
        q.first=time;
        q.startMs=now-(time-ref.a)*1000;
      }
      if(q.count%12===0){
        try{
          const url=new URL(player.getVideoUrl());
          if(url.searchParams.get('v')===row.yt)q.source=true;
          else if(url.searchParams.has('v'))flag('원본 영상 불일치');
          if(player.isMuted()!==false||!(player.getVolume()>0))flag('재생기 음소거');
          else q.level=true;
          if(player.getPlaybackRate()!==1)flag('재생 속도 변경');
        }catch{flag('재생 상태 미확인')}
      }
      q.last=time;q.at=now;q.count++;
    }
    function end(number,time){
      const q=current;
      if(!q||q.number!==number||q.end!==null){flag('중복 종료');return}
      q.end=time;
      const t=timing(ref,q.low,time);
      // Detect buffering or jumps even when the two endpoints look correct.
      const drift=(clock()-q.startMs)-(time-ref.a)*1000;
      if(!q.source||!q.level||q.count<12||!Number.isFinite(q.first))q.issue='재생 자료 부족';
      else if(t.reason)q.issue=t.reason;
      else if(!Number.isFinite(drift)||Math.abs(drift)>toleranceMs+1e-6)q.issue='재생 시계 차이 ±5% 초과';
      else if(q.first-ref.a>.45)q.issue='첫 재생 신호 지연';
      if(q.issue)flag(number+'회차 '+q.issue);
    }
    function report(){
      const count=rounds.filter(q=>q.end!==null).length;
      return {count,rounds,reason:retry?'회차 도중 다시 시작':issue||
        (count===5&&rounds.length===5?'':'반복 횟수 확인')};
    }
    return {begin,reconnect,sample,end,report};
  }
  // Compare loudness contours, never raw speech. A narrow lag search accounts
  // for speaker, microphone and YouTube clock delays without stretching a take.
  function match(ref,levels,startMs,noise){
    const original=ref.db, peak=Math.max(...original);
    const active=v=>v>=Math.max(-41,peak-26);
    const left=original.findIndex(active),right=original.findLastIndex(active);
    const bins=Array(original.length+46).fill(-110);
    for(const [when,db] of levels){
      const k=Math.floor((when-startMs+1e-6)/20)+16;
      if(k>=0&&k<bins.length&&Number.isFinite(db))bins[k]=Math.max(bins[k],db);
    }
    const floor=Number.isFinite(noise)?Math.max(-90,noise):-60;
    const top=Math.max(...bins);
    if(left<0||right-left<15||top<floor+12||top< -72)return {reason:'음량 부족 또는 주변 소음'};
    const shape=(xs,base)=>xs.map((x,i)=>(
      Math.max(base,x)*2+Math.max(base,xs[i-1]??x)+Math.max(base,xs[i+1]??x))/4);
    const x=shape(original,peak-30),y=shape(bins,Math.max(floor,top-30));
    let best=-1,offset=0;
    for(let j=5;j<=36;j++){
      let sx=0,sy=0,xx=0,yy=0,xy=0;
      let n=0,delta=0,refEnergy=0,obsEnergy=0;
      const d=3;
      for(let i=1;i<x.length-1;i++){
        if(bins[j+i]===-110||bins[j+i-1]===-110||bins[j+i+1]===-110)continue;
        const u=x[i],v=y[j+i];n++;
        sx+=u;sy+=v;xx+=u*u;yy+=v*v;xy+=u*v;
        if(i>=left+d&&i<=right&&bins[j+i-d]!==-110){
          const a=x[i]-x[i-d],b=y[j+i]-y[j+i-d];
          delta+=a*b;refEnergy+=a*a;obsEnergy+=b*b;
        }
      }
      if(n<x.length*.50||yy-sy*sy/n<n*2)continue;
      const corr=(xy-sx*sy/n)/Math.sqrt(Math.max(.001,(xx-sx*sx/n)*(yy-sy*sy/n)));
      const timing=delta/Math.sqrt(Math.max(.001,refEnergy*obsEnergy));
      const score=Math.min(corr, .5*corr+.5*timing,timing+.13);
      if(score>best){best=score;offset=j}
    }
    if(best<0)return {reason:'음량 변화 또는 측정값 부족'};
    const result={similarity:Math.round(best*100),lag:(offset-16)*20};
    const cut=bins.slice(offset,offset+x.length);
    const problems=[];
    if(cut.slice(left,right+1).includes(-110))problems.push('측정 누락');
    const audible=Math.max(floor+5,top-29);
    function edge(front){
      const i=front?left:right;
      const a=Math.max(0,i-1),b=i+2;
      const signal=Math.max(...cut.slice(a,b)),target=Math.max(...original.slice(a,b));
      // Require energy inside the original phrase too. An adjacent voice
      // outside it must not fill in a missing first or last syllable.
      const begin=front?left:Math.max(left,right-2),end=front?left+3:right+1;
      const energy=(data,peak)=>data.slice(begin,end).reduce((s,v)=>s+10**((v-peak)/10),0);
      return signal>=audible&&signal-top>=target-peak-12&&
        energy(cut,top)>=energy(original,peak)*.063;
    }
    result.head=edge(true);result.tail=edge(false);
    if(!result.head)problems.push('첫소리 확인');
    if(!result.tail)problems.push('말끝 확인');
    let missing=0;
    for(let i=left;i<=right;i++){
      missing=active(original[i])&&cut[i]<audible?missing+1:0;
      if(missing>=3){problems.push('도중 음량 끊김');break}
    }
    if(best<.83)problems.push('원본 음량 패턴 차이');
    if(Number.isFinite(ref.a)&&Number.isFinite(ref.b)){
      const {lengthMs,toleranceMs}=bounds(ref);
      const at=startMs+result.lag;
      // The microphone latency is a constant shift, not part of the
      // tolerance. Check the observed sound on both sides of that window.
      let before=0,after=0;
      for(const [when,db] of levels){
        const t=when-at;
        if(t< -150||t>lengthMs+150||db<Math.max(floor+8,top-28))continue;
        before=Math.max(before,-t);after=Math.max(after,t-lengthMs);
      }
      result.extraMs=Math.max(before,after);
      if(before>toleranceMs)problems.push('시작 전 소리 ±5% 초과');
      if(after>toleranceMs)problems.push('종료 후 소리 ±5% 초과');
    }
    return {...result,reason:problems.join(' · ')};
  }
  function evaluate(ref,report,levels,noise){
    const takes=report.rounds.map((q,i)=>{
      const start=Number.isFinite(q.low)?q.low:null,end=Number.isFinite(q.end)?q.end:null;
      const t=timing(ref,start??NaN,end??NaN);
      const audio=levels&&end!==null&&Number.isFinite(q.startMs)?
        match(ref,levels,q.startMs,noise):levels?{reason:'음량 미측정'}:{};
      const reason=[q.number!==i+1?'회차 순서 확인':'',q.issue||t.reason,audio.reason].filter(Boolean).join(' · ');
      return {...t,...audio,round:q.number,start,end,reason};
    });
    const fail=takes.findIndex(q=>q.reason);
    let reason=report.reason||(takes.length!==5||report.count!==5?'반복 횟수 확인':
      fail>=0?(fail+1)+'회차 '+takes[fail].reason:'');
    if(!reason&&levels){
      // Also catch separate bursts while the video is being cued or
      // between repetitions. A noise warning is never a positive match.
      const starts=takes.map((t,i)=>report.rounds[i].startMs+t.lag);
      const {lengthMs}=bounds(ref);
      let burst=null;
      for(const [when,db] of levels){
        if(db<Math.max(noise+12,-50)||starts.some(at=>when>=at-150&&when<=at+lengthMs+150)){
          burst=null;continue;
        }
        burst??=when;
        if(when-burst>=30){reason='회차 밖의 소리 또는 주변 소음';break}
      }
    }
    return {...bounds(ref),takes,count:report.count,reason,kind:reason?'review':levels?'signal':'time'};
  }
  return {trace,match,evaluate,bounds,timing};
})();
