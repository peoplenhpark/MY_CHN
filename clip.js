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
  let wantedRate=1, preferredCount=3;
  function mount(host,source,phrase,back,onStart,fixedCount=0){
    let repeats=fixedCount||preferredCount;
    const playLabel=fixedCount?'원어민 '+fixedCount+'회 듣기':'구간 재생';
    const clip=segment(source);
    if(!clip)return;
    const storage='mychn.clip.'+clip.id+'.'+clip.a+'.'+clip.b+'.'+reviewKey(phrase);
    let {a,b}=clip;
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
      clearTimeout(gap);gap=null;
    }
    function pause(){
      cancelGap();
      pendingPlay=false;
      running=false;armed=false;
      clearInterval(timer);
      play.textContent=playLabel;
      if(ready)yt.pauseVideo();
    }
    function fail(code){
      if(dead)return;
      if(fixedCount&&ready&&running&&code===5&&!retried){
        retried=true; cancelGap(); armed=false; load(); return;
      }
      if(fixedCount&&ready){
        pause();say('재생 오류'+(typeof code==='number'?' '+code:'')+' · 아래 YouTube 원본을 열어 보세요. 원본에서는 자동 반복되지 않아요.');return;
      }
      cancelGap();clearTimeout(deadline);clearInterval(timer);
      ready=running=false;
      play.disabled=rate.disabled=true;
      say(fixedCount?'원본 영상에 연결하지 못했어요. 인터넷 연결을 확인하거나 YouTube에서 열어 주세요.':'앱에서 재생할 수 없어요. 기기 음성이나 YouTube를 이용하세요.');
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
    function tick(){
      if(!running||dead||gap)return;
      const now=yt.getCurrentTime();
      if(!Number.isFinite(now))return;
      if(!armed&&now>=a-0.25&&now<b&&(!fixedCount||(now<=a+0.45&&yt.getPlayerState()===1))){armed=true;if(fixedCount)info()}
      if(armed&&now>=b){next();return}
      if(fixedCount&&!armed&&Date.now()>seekUntil&&yt.getPlayerState()===1&&now>a+0.45){
        fail(5);return;
      }
      if(!fixedCount&&Date.now()>seekUntil&&(now<a-0.5||now>=b)&&yt.getPlayerState()===1){
        seekUntil=Date.now()+1800;yt.seekTo(a,true);
      }
    }
    function load(){
      seekUntil=Date.now()+1800;
      say(retried?'다시 연결 중… 아래 YouTube 원본에서도 들을 수 있어요.':'원본 시작 대기 중…');
      yt.loadVideoById({videoId:clip.id,startSeconds:a,endSeconds:b});
    }
    function seek(){
      seekUntil=Date.now()+1800;
      armed=false;
      if(fixedCount&&round===1){
        load();
      }else{
        yt.seekTo(a,true);
        yt.playVideo();
      }
      if(!fixedCount)info();
    }
    function start(manual){
      const duration=yt.getDuration();
      if(!fixedCount&&duration&&a>=duration){pause();say('시작 시간을 영상 길이 안으로 조정하세요.');return}
      onStart();
      running=true;retried=false;round=1;armed=false;
      clearInterval(timer);
      timer=setInterval(tick,fixedCount?16:70);
      play.textContent='정지';
      if(manual||fixedCount)seek();else{info();tick()}
    }
    play.onclick=()=>{
      if(running){pause();say('');return}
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
    deadline=setTimeout(fail,18000);
    api().then(YT=>{
      if(dead)return;
      yt=new YT.Player(el('.clipMount'),{
        width:'100%',height:'100%',videoId:clip.id,
        playerVars:{playsinline:1,rel:0,origin:location.origin,start:Math.floor(a)},
        events:{
          onReady(){
            if(dead)return;
            clearTimeout(deadline);
            ready=true;play.disabled=false;
            syncRates();say('');
            if(pendingPlay&&!document.hidden){pendingPlay=false;start(true)}
          },
          onStateChange({data}){
            if(dead||!ready)return;
            if(data===1){
              syncRates();
              if(running&&fixedCount){tick();return}
              if(!running&&!el('.clipAdjust').open)start(false);
              else if(!running)stop();
            }
            if(data===2&&running&&!gap&&yt.getPlayerState()===2&&(!fixedCount||armed||Date.now()>seekUntil)){pause();say('')}
            if(data===0&&running&&!gap){
              if(!fixedCount||armed&&yt.getCurrentTime()>=b-0.12)next();
              else if(Date.now()>seekUntil)fail(5);
            }
          },
          onPlaybackRateChange({data}){
            if(!dead&&ready&&data>0){rate.value=String(data);wantedRate=data}
          },
          onAutoplayBlocked(){if(!dead){pause();say('영상 안의 재생 버튼을 눌러 주세요.')}},
          onError({data}={}){fail(data)}
        }
      });
    }).catch(fail);
    return {
      play(){
        if(dead||running)return;
        if(ready)start(true);
        else pendingPlay=true;
      },
      pause(){pendingPlay=false;if(ready){pause();say('')}},
      destroy(){
        dead=true;cancelGap();clearTimeout(deadline);clearInterval(timer);
        yt?.destroy?.();host.replaceChildren();
      }
    };
  }
  return {segment,mount};
})();
