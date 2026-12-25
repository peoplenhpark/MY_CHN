'use strict';
// Evidence for a single uninterrupted attempt. Times are on the media clock
// except for startMs, which maps the reference to the device's monotonic clock.
const playbackCheck=(()=>{
  function trace(row,ref,clock=()=>performance.now()){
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
      if(time>=ref.a-.06&&time<=ref.a+.55)q.low=Math.min(q.low,time);
      // A seek may report PLAYING for a few frames at the exact cue, then
      // BUFFERING at the same cue. Do not time the wait as speech. Keep played
      // and all evidence of mute/source errors and of any actual progress.
      if(state===3&&q.count&&Math.abs(time-ref.a)<=.025&&
          Math.abs(q.first-ref.a)<=.055&&Math.abs(q.last-ref.a)<=.055){
        q.count=0;
        q.first=null;
      }
      if(state!==1||time<ref.a-.13||time>ref.b+.6)return;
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
      const duration=(clock()-q.startMs)/1000;
      if(!q.source||!q.level||q.count<12||!Number.isFinite(q.first))flag('재생 자료 부족');
      else if(Math.abs(q.low-ref.a)>.055||q.first>ref.a+.45)flag('시작 위치 확인');
      else if(!Number.isFinite(time)||time<ref.b-.055||time>ref.b+.12)flag('종료 위치 확인');
      else if(Math.abs(duration-(ref.b-ref.a))>.28)flag('재생 시간 차이');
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
      const k=Math.floor((when-startMs)/20)+16;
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
    if(cut.filter(db=>db===-110).length>x.length*.15)problems.push('측정 누락');
    const audible=Math.max(floor+5,top-29);
    function edge(front){
      const i=front?left:right;
      const a=Math.max(0,i-1),b=i+2;
      const signal=Math.max(...cut.slice(a,b)),target=Math.max(...original.slice(a,b));
      return signal>=audible && signal-top>=target-peak-12;
    }
    if(!edge(true))problems.push('첫소리 확인');
    if(!edge(false))problems.push('말끝 확인');
    let missing=0;
    for(let i=left;i<=right;i++){
      missing=active(original[i])&&cut[i]<audible?missing+1:0;
      if(missing>=6){problems.push('도중 음량 끊김');break}
    }
    if(best<.83)problems.push('원본 음량 패턴 차이');
    return {...result,reason:problems.join(' · ')};
  }
  function evaluate(ref,report,levels,noise){
    const takes=report.rounds.map(q=>{
      const timing={round:q.number,start:Number.isFinite(q.low)?+q.low.toFixed(3):null,end:Number.isFinite(q.end)?+q.end.toFixed(3):null};
      return levels&&q.end!=null&&Number.isFinite(q.startMs)?
        {...timing,...match(ref,levels,q.startMs,noise)}:timing;
    });
    const fail=takes.findIndex(q=>q.reason);
    const reason=report.reason||(fail>=0?(fail+1)+'회차 '+takes[fail].reason:'');
    return {takes,count:report.count,reason,kind:reason?'review':levels?'signal':'time'};
  }
  return {trace,match,evaluate};
})();
