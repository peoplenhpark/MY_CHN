'use strict';
// Original lesson links still point to the lesson introductions. For listening,
// use a spoken take inside each lesson. Boundaries can be fine-tuned per device.
const originalAudio=(()=>{
  const syntax={
    5:[13.5,19],37:[46,52.5],73:[82,87.5],106:[116,122.5],143:[152,157.5],
    176:[184,189],207:[216,222.5],242:[250,256],275:[284,290.5],310:[319,325],
    345:[353,358.5],376:[386,393.5],416:[425,431.5],451:[467,472.5],483:[493,499],
    518:[526,531.5],549:[558,565],586:[595,601.5],620:[629,635],653:[671,677.5],
    688:[704,710],720:[738,745.5],757:[765,770],787:[796,801],818:[826,831],
    847:[871,877],880:[902,907.5],910:[920,925.5],941:[957,962.5],972:[988,994]
  };
  const daily={
    20:24,32:36,46:50.5,58:63,74:78,263:268,277:283,319:323,457:461,544:549,
    660:664,743:748,767:771,995:999,1025:1028,1884:1890,2015:2020,2028:2033,
    2057:2061,2100:2104,2185:2189,2334:2338,2440:2444,2583:2589,2620:2624
  };
  function seconds(s){
    if(!s)return 0;
    if(/^\d+(?:\.\d+)?s?$/.test(s))return parseFloat(s);
    const m=/^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?$/.exec(s);
    return m?Number(m[1]||0)*3600+Number(m[2]||0)*60+Number(m[3]||0):0;
  }
  function segment(source){
    if(!source)return null;
    let url;
    try{url=new URL(source)}catch{return null}
    const path=url.pathname.split('/');
    const id=url.hostname==='youtu.be'?path[1]:
      /^(?:www\.|m\.|music\.)?youtube(?:-nocookie)?\.com$/.test(url.hostname)?
      (path[1]==='watch'?url.searchParams.get('v'):['shorts','embed','live'].includes(path[1])?path[2]:''):'';
    if(url.protocol!=='https:'||!/^[-\w]{11}$/.test(id||''))return null;
    const q=url.searchParams;
    const t=seconds(q.get('start')||q.get('t')||new URLSearchParams(url.hash.slice(1)).get('t'));
    if(!Number.isFinite(t)||t>604800)return null;
    const end=seconds(q.get('end'));
    const fixed=id==='qIeQ3sYsBhk'?syntax[t]:id==='JrbyqOrZF6s'&&daily[t]?[t-0.5,daily[t]]:null;
    const [a,b]=end>t&&end<=604800?[t,end]:fixed||[t,t+6];
    return {id,a,b};
  }

  let pending;
  function api(){
    if(window.YT?.Player)return Promise.resolve(window.YT);
    if(!pending)pending=new Promise((resolve,reject)=>{
      const script=document.createElement('script');
      function fail(){clearTimeout(timeout);script.remove();pending=null;reject(new Error('YouTube'))}
      const timeout=setTimeout(fail,14000);
      window.onYouTubeIframeAPIReady=()=>{clearTimeout(timeout);resolve(window.YT)};
      script.src='https://www.youtube.com/iframe_api';
      script.onerror=fail;
      document.head.append(script);
    });
    return pending;
  }
  function time(v){
    const cs=Math.round(v*100);
    return Math.floor(cs/6000)+':'+String(Math.floor(cs/100)%60).padStart(2,'0')+
      (cs%100?'.'+String(cs%100).padStart(2,'0').replace(/0$/,''):'');
  }
  // In these consecutive exchanges the tab output continued into the next
  // line after the player clock reached the stop point. Keep the source cue,
  // reference and personal adjustments intact. Only anticipate the pause
  // command on the measured, normal-speed presets, by at most 50 ms or 5%.
  const closeDialogue=new Set([
    'etYCAHygVTQ:6.18:8.16', // 12
    '8aa0NbMhWeY:0:1.88', // 16
    'E2RAStQzjX8:4.98:5.95', // 18
    't4J4HkTjX-E:5.76:7.32', // 26
    'uenpT6Dh1ZU:15.26:16.85', // 27
    'emJYqx7k-Us:4.16:7.15', // 42
    '1a1jMa1MjB8:1.13:3.22', // 52
    'wtQy5Rgx52o:3.78:5.33', // 53
    '7i0a1W6zp8s:5.42:8.01', // 54
    'Ym5XzI2GOT0:11.65:14.04', // 56
    'uenpT6Dh1ZU:7.4:9.52', // 65
    'SvS5x-A5N5A:0:2.26', // 68
    'WFpefIHC_Vk:0:1.56', // 79
    'uMwnLqzwIlk:24.32:25.78', // 87
    '2-mHFRhXfng:0:3.49', // 89
    'Uy0cISmi3gA:14.28:16.36', // 92
    'D4pQkyd5V0E:0:2.23', // 93
    'QWt4coAq6FY:0:1.48', // 99
  ]);
  let wantedRate=1, preferredCount=3;
  function mount(host,source,phrase,back,onStart,fixedCount=0,probe=null){
    let repeats=fixedCount||preferredCount;
    const playLabel=fixedCount?'원어민 '+fixedCount+'회 듣기':'구간 재생';
    const clip=segment(source);
    if(!clip)return;
    const storage='mychn.clip.'+clip.id+'.'+clip.a+'.'+clip.b+'.'+reviewKey(phrase);
    let {a,b}=clip;
    // The long lesson sometimes pauses at YouTube's endSeconds before ENDED.
    // Give its stop boundary to one clock, including the very first pass.
    const longLesson=fixedCount&&clip.id==='n37Ebggrz6E';
    // A deep link into the long lesson can be slow to produce its first
    // frame. On reconnect, cue the exact fractional range before playing it.
    const deep=longLesson&&clip.a>=60;
    const anticipate=fixedCount&&closeDialogue.has([clip.id,clip.a,clip.b].join(':'));
    const cueOnStart=clip.id==='1a1jMa1MjB8'&&clip.a===1.13&&clip.b===3.22||
      clip.id==='t4J4HkTjX-E'&&clip.a===5.76&&clip.b===7.32;
    function stopAt(){
      if(!anticipate||a!==clip.a||b!==clip.b||yt.getPlaybackRate()!==1)return b;
      return b-Math.min(.05,(b-a)*.05);
    }
    let bufferedAt=null,cueTimer=null,awaitCue=false,waiting=false,edgeTimer=null;
    let edgeChannel=null,stalledEdge=null;
    function clearEdge(){
      clearTimeout(edgeTimer);edgeTimer=null;
      if(edgeChannel){
        edgeChannel.port1.close();edgeChannel.port2.close();edgeChannel=null;
      }
    }
    function watchEdge(now,target){
      if(edgeTimer!==null||edgeChannel||stalledEdge===now)return;
      const until=target-now;
      // A nested timeout can land a full browser tick late. Wake just
      // before the last tick, then yield between media-clock checks.
      if(until>.018||typeof MessageChannel==='undefined'){
        edgeTimer=setTimeout(()=>{
          edgeTimer=null;tick();
        },Math.max(2,Math.floor(until*1000)-(until>.018?18:2)));
        return;
      }
      const channel=edgeChannel=new MessageChannel(),limit=performance.now()+20;
      channel.port1.onmessage=()=>{
        if(channel!==edgeChannel)return;
        // Let the regular poll handle a stalled or buffering player.
        if(yt.getPlayerState()!==1){clearEdge();return}
        const position=yt.getCurrentTime();
        if(position<target){
          if(performance.now()>=limit){stalledEdge=position;clearEdge();return}
          channel.port2.postMessage(0);return;
        }
        clearEdge();tick();
      };
      channel.port2.postMessage(0);
    }
    function clearCue(){
      clearTimeout(cueTimer);cueTimer=null;awaitCue=false;
    }
    let apiRef,generation=0,lastProgress=0,lastTime=0,resumeRound=0,corrections=0;
    const step=fixedCount?0.05:0.5;
    let pendingPlay=false,gap,yt,dead=false,ready=false,running=false,timer,deadline,round=0,armed=false,seekUntil=0,retried=false;
    try{
      const r=JSON.parse(localStorage.getItem(storage));
      if(Number.isFinite(r?.a)&&Number.isFinite(r.b)&&r.a>=0&&r.b-r.a>=0.5&&r.b<=604800)({a,b}=r);
    }catch{}
    host.innerHTML=`<div class="clipFrame"><div class="clipMount"></div></div>
      <div class="clipBar">
        <button class="main clipPlay" disabled>${playLabel}</button>
        <select aria-label="원본 배속" class="clipRate" disabled><option>1배</option></select>
        <select aria-label="영상 반복 횟수" class="clipCount"><option value="1">1회</option><option value="3">3회</option><option value="5">5회</option><option value="0">계속</option></select>
      </div>
      <div class="clipStatus" role="status">원본 연결 중…</div>
      <details class="clipAdjust"><summary></summary>
        ${['시작','끝'].map((label,i)=>'<div class="clipLine"><span>'+label+'</span><button data-bound="'+i+'" data-delta="-'+step+'" aria-label="'+label+' '+step+'초 앞당기기">−</button><b></b><button data-bound="'+i+'" data-delta="'+step+'" aria-label="'+label+' '+step+'초 늦추기">＋</button><button data-bound="'+i+'" aria-label="현재 위치를 '+label+'으로 지정">현재</button></div>').join('')}
        <button class="bare clipReset">기본 구간 복원</button>
      </details>
      <div class="clipLinks"><button class="bare clipBack">기기 음성</button><a target="_blank" rel="noopener noreferrer">YouTube ↗</a></div>`;
    const el=s=>host.querySelector(s), play=el('.clipPlay'),rate=el('.clipRate'),count=el('.clipCount'),status=el('.clipStatus');
    const say=s=>{if(!dead)status.textContent=s};
    const originalLink=el('.clipLinks a');
    function range(){
      el('summary').textContent=time(a)+' – '+time(b)+' · 구간 조정';
      host.querySelectorAll('.clipLine b').forEach((e,i)=>e.textContent=time(i?b:a));
      originalLink.href='https://www.youtube.com/watch?v='+clip.id+'&t='+Math.floor(a)+'s';
      if(fixedCount)originalLink.textContent='YouTube 원본 '+time(a)+' – '+time(b)+' ↗';
    }
    range();
    count.value=String(repeats);
    if(fixedCount){
      count.hidden=true;
      el('.clipBack').hidden=true;
      originalLink.title='쓰이는 중국어만 알고싶다 · 원본에서 시작 시각 열기 (자동 반복 없음)';
    }
    el('.clipBack').onclick=back;
    function cancelGap(){
      clearEdge();
      clearCue();
      clearTimeout(gap);gap=null;
    }
    function pause(){
      resumeRound=0;
      cancelGap();
      pendingPlay=false;
      running=false;armed=false;
      clearInterval(timer);
      play.textContent=playLabel;
      if(ready)yt.pauseVideo();
    }
    function interrupt(message){
      const interrupted=running?round:resumeRound;
      pause();
      resumeRound=interrupted;
      if(resumeRound)play.textContent=resumeRound+'회차부터 다시 듣기';
      say(message);
    }
    function fail(code){
      if(dead)return;
      if(fixedCount&&(running||pendingPlay)&&!retried&&apiRef&&(code===5||code==='timeout')){
        // Discard the stalled iframe and its delayed events. Only replay the
        // interrupted pass. A user stop still cancels this pending request.
        retried=true;cancelGap();clearInterval(timer);clearTimeout(deadline);
        resumeRound=round||1;
        probe?.reconnect?.(resumeRound);
        armed=running=ready=false;pendingPlay=true;
        ++generation;
        yt?.destroy?.();
        el('.clipFrame').innerHTML='<div class="clipMount"></div>';
        say(resumeRound+'회차 원본 다시 연결 중…');
        connect(apiRef);
        return;
      }
      if(fixedCount){
        clearTimeout(deadline);
        const message=typeof code==='number'?'YouTube 오류 '+code:
          deep&&waiting?'원본 구간 연결 지연':'영상 연결 지연';
        if(ready)interrupt(message+' · 다시 듣기를 누르거나 아래 원본을 열어 주세요.');
        else{
          pause();play.disabled=false;rate.disabled=true;
          say(message+' · 재생 버튼으로 다시 연결해 주세요.');
        }
        return;
      }
      cancelGap();clearTimeout(deadline);clearInterval(timer);
      ready=running=false;
      play.disabled=rate.disabled=true;
      say('앱에서 재생할 수 없어요. 기기 음성이나 YouTube를 이용하세요.');
    }
    function syncRates(){
      const rates=yt.getAvailablePlaybackRates()||[];
      if(!rates.length)return;
      rate.replaceChildren(...rates.map(n=>new Option(n+'배',n)));
      rate.disabled=rates.length<2;
      rate.value=String(rates.includes(wantedRate)?wantedRate:1);
      if(yt.getPlaybackRate()!==+rate.value)yt.setPlaybackRate(+rate.value);
    }
    function info(){say('영상 반복 '+round+(repeats?' / '+repeats:' · 계속'))}
    function next(){
      if(!running||!armed)return;
      clearEdge();
      probe?.end(round,yt.getCurrentTime());
      armed=false;
      if(repeats&&round>=repeats){pause();say(round+'회 완료');return}
      if(!fixedCount){round++;seek();return}
      // Leave a short silence between full sentences. Ignore the pause event
      // and the previous timestamp until playback has returned to the start.
      gap=setTimeout(()=>{
        gap=null;
        if(dead||!running)return;
        round++;seek();
      },320);
      yt.pauseVideo();
    }
    function checkPass(now){
      const state=yt.getPlayerState(),ms=Date.now();
      probe?.sample(round,state,now,yt);
      // A buffered seek can report the exact start well before PLAYING.
      // Keep that evidence for this seek only, so a delayed notification
      // does not restart a sentence which is already playing normally.
      if(!armed&&((!longLesson&&round>1&&state===3)||
          (deep&&(state===3||state===-1)))&&Math.abs(now-a)<0.025){
        bufferedAt??=ms;
      }
      if(state===1&&Number.isFinite(now)){
        clearCue();
        if(!armed){
          const delayed=bufferedAt!==null&&now<=a+(deep?0.45:0.65)&&
            now-a<=(ms-bufferedAt)/1000*(yt.getPlaybackRate()||1)+0.08;
          if(now>=a-(deep?0.055:0.12)&&(now<=a+(deep?0.055:0.45)||delayed)&&now<b){
            armed=true;waiting=false;lastProgress=ms;lastTime=now;info();
          }else if(ms>seekUntil){
            correct();return;
          }
        }else{
          // Disregard scrubs, stale positions and discontinuities. An
          // interrupted sentence never counts as a completed repetition.
          if(now<lastTime-0.18||now-lastTime>Math.max(0.5,(ms-lastProgress)/1000*(yt.getPlaybackRate()||1)+0.32)){
            correct();return;
          }
          if(now>lastTime+0.005){lastTime=now;lastProgress=ms}
          const target=stopAt(),until=target-now;
          if(until<=0){next();return}
          // A 16 ms poll can consume a third of the tolerance on a subsecond
          // exchange. Recheck the media clock at the boundary. Never use
          // elapsed wall time to end a buffered or interrupted sentence.
          if(target<b&&b-a<1&&until<.09)watchEdge(now,target);
        }
      }
      // Keep slow initial buffering separate from stalling mid-sentence.
      if(waiting&&ms-lastProgress>5000&&!awaitCue&&status.textContent.indexOf('불러오는 중')===-1)
        say(round+'회차 원본 구간을 불러오는 중…');
      if(ms-lastProgress>(waiting?22000:12500))fail('timeout');
    }
    function correct(){
      clearEdge();
      clearCue();waiting=false;
      if(++corrections>2){fail(5);return}
      probe?.begin(round,a,b);
      bufferedAt=stalledEdge=null;armed=false;lastProgress=Date.now();seekUntil=lastProgress+500;
      say(round+'회차 시작 위치 조정 중…');
      yt.seekTo(a,true);yt.playVideo();
    }
    function tick(){
      if(!running||dead||gap||!ready)return;
      const now=yt.getCurrentTime();
      if(fixedCount){checkPass(now);return}
      if(!Number.isFinite(now))return;
      if(!armed&&now>=a-0.25&&now<b)armed=true;
      if(armed&&now>=b){next();return}
      if(Date.now()>seekUntil&&(now<a-0.5||now>=b)&&yt.getPlayerState()===1){
        seekUntil=Date.now()+1800;yt.seekTo(a,true);
      }
    }
    function seek(initial=false){
      clearCue();waiting=deep&&initial;
      lastProgress=Date.now();seekUntil=lastProgress+(fixedCount?650:1800);
      probe?.begin(round,a,b);
      bufferedAt=stalledEdge=null;armed=false;corrections=0;
      if(fixedCount&&initial){
        say(round===1?'원본 시작 대기 중…':round+'회차 이어서 재생 준비 중…');
        const args={videoId:clip.id,startSeconds:a};
        if(!longLesson)args.endSeconds=b;
        // Prepare the requested fractional cue before starting exchanges
        // where loading directly can produce a separate audio fragment.
        const setup=cueOnStart&&a===clip.a&&b===clip.b;
        if((setup||waiting&&retried)&&typeof yt.cueVideoById==='function'){
          awaitCue=true;
          say(round+'회차 원본 구간 준비 중…');
          // Some players never signal CUED. Bound that wait and discard
          // the callback on stop, player replacement or a late notification.
          cueTimer=setTimeout(()=>{
            if(dead||!running||!awaitCue)return;
            clearCue();
            yt.loadVideoById(args);
          },3500);
          yt.cueVideoById(args);
        }else yt.loadVideoById(args);
      }else{
        yt.seekTo(a,true);yt.playVideo();
      }
      if(!fixedCount)info();
    }
    function start(manual,recovering=false){
      const duration=yt.getDuration();
      if(!fixedCount&&duration&&a>=duration){pause();say('시작 시간을 영상 길이 안으로 조정하세요.');return}
      onStart();
      running=true;if(!recovering)retried=false;
      round=resumeRound||1;resumeRound=0;armed=false;
      clearInterval(timer);
      timer=setInterval(tick,fixedCount?16:70);
      play.textContent='정지';
      if(manual||fixedCount)seek(true);else{info();tick()}
    }
    play.onclick=()=>{
      if(running||pendingPlay){pause();say('');return}
      if(!ready){retryConnection();return}
      start(true);
    };
    count.onchange=()=>{
      if(fixedCount)return;
      preferredCount=repeats=Number(count.value);
      if(running){round=1;info()}
    };
    rate.onchange=()=>{
      wantedRate=Number(rate.value);
      yt.setPlaybackRate(wantedRate);
    };
    el('.clipAdjust').onclick=e=>{
      const btn=e.target.closest('button');
      if(!btn)return;
      const reset=btn.classList.contains('clipReset');
      let left=clip.a,right=clip.b;
      if(!reset){
        const end=btn.dataset.bound==='1';
        if(!btn.dataset.delta&&!ready){say('영상 연결 후 현재 위치를 지정하세요.');return}
        const pos=btn.dataset.delta?(end?b:a)+Number(btn.dataset.delta):yt.getCurrentTime();
        const v=fixedCount?Math.round(pos*100)/100:Math.round(pos*10)/10;
        left=end?a:v;
        right=end?v:b;
        const duration=ready&&yt.getDuration();
        if(!Number.isFinite(v)||left<0||right-left<0.5||right>604800||(duration&&v>duration)){
          say('영상 안에서 0.5초 이상 지정하세요.');return;
        }
      }
      pause();a=left;b=right;range();
      try{
        if(reset)localStorage.removeItem(storage);
        else localStorage.setItem(storage,JSON.stringify({a,b}));
        say(reset?'기본 구간으로 복원했어요.':'이 기기에 저장했어요.');
      }catch{say('이 기기에 저장할 수 없어요.')}
    };
    function retryConnection(){
      pendingPlay=true;retried=false;play.disabled=true;
      ++generation;yt?.destroy?.();
      el('.clipFrame').innerHTML='<div class="clipMount"></div>';
      say('원본 연결 중…');attach();
    }
    function connect(YT){
      if(dead)return;
      apiRef=YT;
      const current=++generation;
      const active=()=>!dead&&generation===current;
      clearTimeout(deadline);
      deadline=setTimeout(()=>{if(active())fail('timeout')},18000);
      yt=new YT.Player(el('.clipMount'),{
        width:'100%',height:'100%',videoId:clip.id,
        playerVars:{playsinline:1,rel:0,origin:location.origin,start:Math.floor(a)},
        events:{
          onReady(){
            if(!active())return;
            clearTimeout(deadline);
            ready=true;play.disabled=false;
            syncRates();say('');
            if(pendingPlay&&!document.hidden){pendingPlay=false;start(true,retried)}
          },
          onStateChange({data}){
            if(!active()||!ready)return;
            if(data===5&&running&&awaitCue){
              clearCue();lastProgress=Date.now();seekUntil=lastProgress+650;
              yt.playVideo();return;
            }
            if(data===1){
              syncRates();
              if(running&&fixedCount){tick();return}
              if(!running&&!el('.clipAdjust').open)start(false);
              else if(!running)stop();
            }
            if(!running||gap||data!==0&&data!==2)return;
            if(data===2&&yt.getPlayerState()!==2)return;
            if(!fixedCount){
              if(data===0)next();else{pause();say('')}
              return;
            }
            const now=yt.getCurrentTime();
            if(armed&&now>=b-(deep?0.04:0.08)&&now<=b+0.35&&lastTime>=b-0.45){next();return}
            if(data===0&&Date.now()>seekUntil){correct();return}
            if(data===2&&armed)interrupt(round+'회차 일시 정지');
          },
          onPlaybackRateChange({data}){
            if(active()&&ready&&data>0){rate.value=String(data);wantedRate=data}
          },
          onAutoplayBlocked(){if(active())interrupt('영상 안의 재생 버튼을 눌러 주세요.')},
          onError({data}={}){if(active())fail(data)}
        }
      });
    }
    function attach(){
      const expected=generation;
      api().then(YT=>{if(expected===generation)connect(YT)}).catch(fail);
    }
    function hide(){
      if(document.hidden&&running)pause();
    }
    if(fixedCount)document.addEventListener('visibilitychange',hide);
    attach();
    return {
      play(){
        if(dead||running||pendingPlay)return;
        if(ready)start(true);
        else if(!play.disabled)retryConnection();
        else pendingPlay=true;
      },
      pause(){pause();say('')},
      destroy(){
        dead=true;document.removeEventListener('visibilitychange',hide);cancelGap();clearTimeout(deadline);clearInterval(timer);
        yt?.destroy?.();host.replaceChildren();
      }
    };
  }
  return {segment,mount};
})();
