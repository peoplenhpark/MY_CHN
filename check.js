'use strict';
// Isolated from the learning session. The only write is the device check report.
const widgetCheck=document.documentElement.dataset.surface==='widget';
let checkingRow;
function reviewKey(zh){
  if(widgetCheck)return String(checkingRow.id);
  const s=zh.normalize('NFC').replace(/\s/g,'').replace(/[。！？.!?]+$/u,'')||zh;
  let a=2166136261,b=5381;
  for(const c of s){a=Math.imul(a^c.codePointAt(0),16777619);b=Math.imul(b,33)^c.codePointAt(0)}
  return (a>>>0).toString(36)+'-'+(b>>>0).toString(36);
}
(()=>{
  const $=id=>document.getElementById(id);
  // Keep fixed-window results on the device but never reuse them as ±5% passes.
  const page=widgetCheck?'위젯':'앱',key='mychn.check.41.'+(widgetCheck?'widget':'app');
  const numbers=fiveCourse.map((_,i)=>i),size=numbers.length;
  const title={review:'확인 필요',signal:'음성 검사 통과',time:'구간만 확인'};
  const num=i=>String(i+1).padStart(2,'0');
  const status=t=>{$('message').textContent=t};
  const mode=()=>document.querySelector('input:checked').value;
  const signature=checkLevels.map(x=>[x.id,x.yt,x.a,x.b].join('.')).join('/');
  const reports={signal:{},time:{}};
  let records=reports.signal,queue=[],filter='all',serial=0,busy=false,player,lock,deadline,loop,sessionMode;
  let stream,ctx,tap,meter,levels=[],origin,noise=-80,quiet=0;
  $('surface').textContent=page+' · 100문장';
  $('back').hidden=widgetCheck;
  $('intro').textContent=page+'에서 01~100번의 시작·종료·길이를 회차별로 자동 판정합니다. '+(widgetCheck?'앱 검사는 자료함 → 말하기 100에서 시작하세요.':'위젯 검사는 MY CHN 말하기 → 원어민 음성 검사에서 시작하세요.');
  const rule='문장 길이의 ±5% · 한 문장씩 5회';
  function limit(i){
    const {lengthMs,toleranceMs}=playbackCheck.bounds(checkLevels[i]);
    return (lengthMs/1000)+'초 · 허용 ±'+toleranceMs+'ms';
  }
  function covers(i){return !!records[i]}
  function store(){
    try{localStorage.setItem(key,JSON.stringify({signature,reports,mode:sessionMode}))}
    catch{$('storeWarning').hidden=false}
  }
  try{
    const saved=JSON.parse(localStorage.getItem(key));
    if(saved?.signature===signature&&saved.reports){
      for(const m of ['time','signal'])for(const i of numbers){
        const r=saved.reports[m]?.[i];
        if(r&&Object.hasOwn(title,r.kind)&&Array.isArray(r.takes)&&r.mode===m&&
            r.toleranceMs===playbackCheck.bounds(checkLevels[i]).toleranceMs&&
            (r.kind==='review'||(r.kind===m&&r.count===5&&r.takes.length===5&&
             r.takes.every((t,j)=>t.round===j+1&&!t.reason&&Number.isFinite(t.maxPct)&&t.maxPct<=5+1e-9&&
               (m==='time'||t.head&&t.tail)))))reports[m][i]=r;
      }
      if(saved.mode==='time')document.querySelector('[value=time]').checked=true;
    }
  }catch{}
  records=reports[mode()];
  const pending=()=>numbers.filter(i=>!covers(i));
  const need=()=>numbers.filter(i=>records[i]?.kind==='review');
  function draw(){
    const count=Object.keys(records).length;
    $('track').value=count;
    $('progress').textContent=page+' · 검사한 문장 '+count+' / '+size;
    $('percent').textContent=Math.floor(count*100/size)+'%';
    $('matched').textContent=numbers.filter(i=>records[i]?.kind==='signal').length;
    $('timed').textContent=numbers.filter(i=>records[i]?.kind==='time').length;
    $('failed').textContent=need().length;
    $('start').hidden=busy||!pending().length;
    $('start').textContent=(pending().length===size?'전체 검사 시작':'이어서 검사')+' · '+pending().length+'문장';
    $('retry').hidden=busy||!need().length;
    $('restart').hidden=busy||count===0;
    $('playing').hidden=$('pause').hidden=!busy;
    document.body.classList.toggle('running',busy);
    if(!busy){
      $('rule').textContent=rule;
      const verdict=$('verdict'),issues=need().length;
      verdict.hidden=count!==size;
      verdict.className=issues?'review':mode()==='signal'?'signal':'';
      verdict.textContent=issues?issues+'문장 확인 필요 · 아래에서 해당 문장만 다시 검사할 수 있어요.':
        mode()==='signal'?page+' 100문장 · 500회 모두 ±5% 이내예요. 첫소리와 말끝을 포함해 음량이 일치했어요.':
        '500회 구간과 횟수만 확인했어요. 소리 잘림은 스피커 검사에서 확인하세요.';
      renderList();
    }
  }
  function describe(i){
    const r=records[i],ref=checkLevels[i];
    const details=[num(i)+'번 · '+ref.a+'~'+ref.b+'초 · '+limit(i)];
    if(!r)return details[0]+' · 미검사';
    details.push(title[r.kind]+' · 완료 '+r.count+'회 · '+new Date(r.at).toLocaleString('ko-KR'));
    if(r.reason)details.push(r.reason);
    if(r.previous)details.push('직전 검사 · '+r.previous);
    const delta=x=>Number.isFinite(x)?(x>0?'+':'')+Number(x.toFixed(2))+'ms':'미측정';
    for(const t of r.takes){
      details.push(t.round+'회 '+(t.start??'—')+'~'+(t.end??'—')+'초'+
        (t.maxPct==null?'':' · 최대 편차 '+t.maxPct.toFixed(2)+'%'));
      details.push(['시작','끝','길이'].map((k,j)=>k+' '+delta(t.offsets[j])).join(' · '));
      if(t.similarity!==undefined)details.push('첫소리 '+(t.head?'일치':'확인 필요')+' · 말끝 '+
        (t.tail?'일치':'확인 필요')+' · 음량 유사도 '+t.similarity+'/100');
      if(t.reason)details.push(t.reason);
    }
    return details.join('\n');
  }
  function renderList(){
    const box=$('list');box.replaceChildren();
    for(const i of numbers){
      const r=records[i];
      if(filter==='rest'&&r||filter==='review'&&r?.kind!=='review')continue;
      const item=document.createElement('details'),summary=document.createElement('summary');
      summary.className='entry';
      for(const [tag,text] of [['small',num(i)],['span',fiveCourse[i].zh],['b',r?title[r.kind]:'미검사']]){
        const e=document.createElement(tag);e.textContent=text;
        if(tag==='b'&&r)e.className=r.kind;
        summary.append(e);
      }
      const detail=document.createElement('p');detail.textContent=describe(i);
      const play=document.createElement('button');play.className='secondary';play.textContent=num(i)+'번만 검사';
      play.onclick=()=>run([i]);
      item.append(summary,detail,play);box.append(item);
    }
    if(!box.childElementCount)box.textContent='이 조건에 해당하는 문장이 없습니다.';
  }
  function release(){
    if(tap){tap.port.onmessage=null;tap.disconnect();tap=null}
    if(meter){meter.disconnect();meter=null}
    if(stream){stream.getTracks().forEach(t=>t.stop());stream=null}
    if(ctx){ctx.close().catch(()=>{});ctx=null}
    if(lock){lock.release().catch(()=>{});lock=null}
    levels=[];
  }
  function alive(id){return id===serial&&busy}
  async function listen(id){
    if(!navigator.mediaDevices?.getUserMedia||!window.AudioContext)throw Error('unsupported');
    ctx=new AudioContext();
    const audio=ctx;await audio.resume();
    if(!alive(id))return;
    const input=await navigator.mediaDevices.getUserMedia({video:false,
      audio:{echoCancellation:false,noiseSuppression:false,autoGainControl:false,channelCount:1}});
    if(!alive(id)){input.getTracks().forEach(t=>t.stop());return}
    stream=input;
    input.getAudioTracks()[0].onended=()=>{if(alive(id))stop('마이크 연결이 끊겼습니다. 다시 시작하세요.')};
    await audio.audioWorklet.addModule('./check-meter.js');
    if(!alive(id))return;
    meter=audio.createMediaStreamSource(input);
    tap=new AudioWorkletNode(audio,'level-reader');
    origin=performance.now()-audio.currentTime*1000;
    tap.port.onmessage=e=>{if(alive(id))levels.push([origin+e.data[0],e.data[1]])};
    meter.connect(tap);tap.connect(audio.destination);
    status('주변 소리 측정 중 · 잠시 조용히 해 주세요.');
    await new Promise(r=>setTimeout(r,1400));
    if(!alive(id))return;
    if(levels.length<24||audio.state!=='running')throw Error('missing');
    const ambient=levels.slice(-50).map(x=>x[1]).sort((x,y)=>x-y);
    noise=ambient[Math.floor(ambient.length*.65)];
    if(noise> -27)throw Error('noise');
  }
  function clearPlayer(){
    clearTimeout(deadline);clearTimeout(loop);
    if(player){const old=player;player=null;old.destroy()}
    $('player').replaceChildren();
  }
  function stop(text){
    ++serial;busy=false;clearPlayer();release();draw();status(text);
  }
  async function run(todo){
    if(!todo.length||busy)return;
    if(!navigator.onLine){status('인터넷에 연결한 뒤 다시 시작하세요.');return}
    if(document.hidden)return;
    busy=true;sessionMode=mode();queue=todo.slice();quiet=0;
    const id=++serial;draw();window.scrollTo(0,0);
    status('검사 준비 중');$('sentence').textContent='';$('live').textContent='';
    navigator.wakeLock?.request('screen').then(token=>{if(alive(id))lock=token;else token.release()}).catch(()=>{});
    if(sessionMode==='signal'){
      try{await listen(id)}
      catch(e){
        if(alive(id))stop(e.message==='noise'?'주변 소리가 큽니다. 조용한 곳에서 다시 시작하세요.':
          '마이크를 사용할 수 없습니다. 마이크 권한을 확인하거나 구간과 횟수만 선택하세요.');
        return;
      }
    }
    if(alive(id))next(id);
  }
  function next(id){
    if(!alive(id))return;
    if(!queue.length){
      stop('검사 종료 · '+(need().length?'확인 필요한 문장 '+need().length+'개를 다시 검사할 수 있습니다.':'아래에서 문장별 결과를 볼 수 있습니다.'));
      return;
    }
    if(document.hidden||!navigator.onLine){stop('화면이나 연결이 바뀌어 멈췄습니다.');return}
    const i=queue.shift(),ref=checkLevels[i],row=fiveCourse[i];
    checkingRow=row;
    levels=[];
    if(ctx){
      if(ctx.state!=='running'){stop('음량 측정이 멈췄습니다. 다시 시작하세요.');return}
      origin=performance.now()-ctx.currentTime*1000;
    }
    $('rule').textContent=num(i)+'번 · '+limit(i);
    const trace=playbackCheck.trace(row,ref);
    const host=$('player');
    status(page+' '+num(i)+'번 · 이번 검사 '+(queue.length+1)+'문장 남음');
    $('sentence').textContent=row.zh;
    $('live').textContent=sessionMode==='signal'?'스피커 소리 측정 중':'구간과 횟수만 검사 중';
    const [a,b]=row.range;
    const url='https://www.youtube.com/watch?v='+row.yt+'&start='+a+'&end='+b;
    player=originalAudio.mount(host,url,row.zh,null,()=>{},5,trace);
    if(!player){stop('연결된 원본이 없습니다.');return}
    host.querySelector('.clipFrame').scrollIntoView({block:'nearest'});
    player.play();
    function finish(error){
      if(!alive(id))return;
      clearTimeout(deadline);clearTimeout(loop);
      const report=trace.report();
      if(error)report.reason=error.split(' · 다시 듣기')[0];
      // Wait for the last acoustic samples before closing the microphone.
      loop=setTimeout(()=>{
        if(!alive(id))return;
        const r=playbackCheck.evaluate(ref,report,sessionMode==='signal'?levels:null,noise);
        const prior=records[i];
        if(prior?.reason)r.previous=prior.reason;
        records[i]={...r,mode:sessionMode,at:Date.now()};
        store();clearPlayer();draw();
        quiet=r.reason.includes('음량 부족')?quiet+1:0;
        if(quiet>=3&&queue.length){stop('세 문장 연속으로 소리가 약했습니다. 스피커와 주변 소음을 확인하고 이어서 검사하세요.');return}
        next(id);
      },550);
    }
    function monitor(){
      if(!alive(id))return;
      const s=host.querySelector('.clipStatus')?.textContent||'';
      if(s==='5회 완료'){finish('');return}
      if(s.includes('버튼을 눌러 주세요')){
        $('live').textContent='자동 재생이 차단됐습니다. 영상 안의 재생 버튼을 누르세요.';
      }else if(/오류|지연|일시 정지|다시 듣기를/.test(s)){finish(s);return}
      loop=setTimeout(monitor,100);
    }
    deadline=setTimeout(()=>finish('재생 시간 초과'),row.yt==='n37Ebggrz6E'?120000:80000);monitor();
  }
  $('pause').onclick=()=>stop('일시 정지 · 끝낸 문장은 저장했습니다.');
  $('start').onclick=()=>run(pending());
  $('retry').onclick=()=>run(need());
  $('restart').onclick=()=>{
    if(!confirm('선택한 검사 방법의 결과만 지우고 01번부터 검사할까요? 학습 기록은 유지됩니다.'))return;
    sessionMode=mode();records=reports[sessionMode]={};store();run(numbers);
  };
  document.querySelectorAll('input').forEach(input=>input.onchange=()=>{
    records=reports[mode()];status('선택한 검사 방법의 결과를 표시합니다.');draw();
  });
  document.querySelectorAll('[data-filter]').forEach(button=>button.onclick=()=>{
    filter=button.dataset.filter;
    document.querySelectorAll('[data-filter]').forEach(b=>b.setAttribute('aria-pressed',String(button===b)));
    renderList();
  });
  $('copy').onclick=async()=>{
    const text='MY CHN · 문장별 ±5% · '+page+(mode()==='signal'?' 스피커 소리와 구간':' 구간과 횟수')+' 검사\n'+numbers.map(describe).join('\n');
    try{await navigator.clipboard.writeText(text);$('copy').textContent='복사 완료'}
    catch{$('report').value=text;$('report').hidden=false;$('report').select()}
  };
  function suspend(){if(busy)stop('화면 이동으로 멈췄습니다. 검사 결과는 이 기기에 남습니다.')}
  document.addEventListener('visibilitychange',()=>{if(document.hidden)suspend()});
  window.addEventListener('pagehide',suspend);
  window.addEventListener('offline',()=>{if(busy)stop('연결이 끊겨 멈췄습니다. 다시 연결하고 이어서 검사하세요.')});
  window.addEventListener('mychn-pause',suspend);
  if(size!==100||checkLevels.length!==size||numbers.some(i=>{
    const x=fiveCourse[i],r=checkLevels[i];
    return r.id!==x.id||r.yt!==x.yt||r.a!==x.range[0]||r.b!==x.range[1];
  })){
    $('start').disabled=true;status('검사 기준과 문장 목록이 다릅니다. 최신 버전으로 업데이트하세요.');return;
  }
  draw();
})();
