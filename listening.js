'use strict';
const listening = (() => {
  // Boundaries are keyed by the original text, never by list position.
  const chunks = new Map(`音响效果/非常好。
我买的/是爆米花。
我要先拿/两个吸管。
那我们/就喝/一般的可乐。
可以/在现场/购票。
那个品牌/我/想不起来了。
我觉得/加了很多/奶味的香精。
这个/是羽绒马甲。
然后/我拿出/餐具。
这个/是番茄海鲜意面。
这个/是冷冻蓝莓。
会有/很多的产品/做活动。
这边/就是肉类了。
最近/在网上/非常火。
我/尝一下。
那我们/先做一下/热身运动。
配着五花肉吃/会很好吃。
他负责烤肉，/我负责吃。
要烤熟了/再吃。
这肉/很劲道。
有很多人/在运动。
但还是要/坚持下去。
把黄油/抹上去。
我/坐在公园的椅子上/晒太阳。
花/还开着。
我/下班以后/给你/打电话。
我/下班以后/在地铁站/给你/打电话。
我/一会儿/给老师/发消息。
我/一会儿/再用微信/给老师/发消息。
我/一会儿/再给老师/发消息。
我/周末/给孩子/做饭。
我/周末/经常在家/给孩子/做饭。
我/今天晚上/跟朋友/吃饭。
我/今天晚上/在外边/跟朋友/吃饭。
我今晚/要在外边/跟朋友/吃饭。
我/经常/跟朋友/聊天儿。
我/下班以后/经常用微信/跟中国朋友/聊天。
我/下班以后/经常/跟朋友/聊天儿。
我不想/跟我老公/吵架。
我真的/不想再/跟我老公/吵架。
我/对汉语/很感兴趣。
我最近/对用汉语聊天/很感兴趣。
我/对这次考试结果/特别满意。
我/对中国文化/不太了解。
这本书/对学习汉语/很有帮助。
我想/跟你/说一件事。
我今天想/跟你/说一件/很重要的事。
我应该/跟他/道歉。
我也要/跟他/道歉。
他/对我/特别好。
他平时/对我/真的很好。
我/对你/很有信心。
我一直/对你/有信心。
他/对我/有点儿不满。
他最近/对我/有点儿不满。`.split('\n').map(line=>[line.replaceAll('/',''),line.split('/')]));
  const hints = new Map([
    ['那个品牌我想不起来了。','想不起来는 ‘생각이 안 나다’라는 뜻이에요. 想과 起来 사이의 不를 들어 보세요.'],
    ['他负责烤肉，我负责吃。','두 번 나오는 负责 뒤에 각각 무슨 행동이 오는지 들어 보세요.'],
    ['把黄油抹上去。','抹上去를 한 덩어리로 들어 보세요. 위에 펴 바르는 동작이에요.'],
    ['要烤熟了再吃。','烤熟은 다 익도록 굽는 것, 再吃는 그 뒤에 먹는다는 뜻이에요.'],
    ['我要先拿两个吸管。','两个에서 个가 가볍게 들려요. 수량과 물건을 함께 들어 보세요.'],
    ['我下班以后在地铁站给你打电话。','下班以后는 시간, 在地铁站은 장소, 给你는 전화를 받을 사람이에요.']
  ]);
  const root=$('listening');
  let guided=null;
  function guide(x,host,onGrade){
    const marker=document.createComment('listening');
    root.before(marker);
    guided={marker,onGrade,row,group,index,step,speed,notice,recalled,hidden:root.hidden,cursor:listenCursor};
    host.append(root);
    root.hidden=false;
    group='daily';
    choose([x],0);
    listenCursor=guided.cursor;
  }
  function release(){
    if(!guided)return;
    halt();
    leave();
    guided.marker.replaceWith(root);
    root.hidden=guided.hidden;
    ({row,group,index,step,speed,notice,recalled}=guided);
    guided=null;
    if(!root.hidden)show();
  }
  const groups=()=>({daily:dayRows,syntax:sentences,drama:drRows,mine:data});
  const names={daily:'일상',syntax:'어순',drama:'중드',mine:'내 문장',due:'오늘 복습'};
  const labels=['그냥 듣기','나누어 이해하기','따라 말하기','다시 듣기'];
  const tips=['어떤 상황인지 떠올려 보세요.','놓친 부분을 눌러 다시 들어 보세요.','한 번 듣고 같은 리듬으로 말해 보세요.','이제 소리만 듣고 뜻이 떠오르나요?'];
  let group='daily', row, index=0, step=0, speed=0.85, playing=false, notice='', recalled=false;
  const parts=x=>chunks.get(x.zh)||x.zh.split(/(?<=[，。！？；、,!?;])|\n/u).filter(s=>s.trim());
  const due=(x,today=localDay())=>!!x.heard && (x.heard.revisit ? x.heard.revisit<=today : !!dueStep(x.heard,today));
  function pools(){
    const sets=groups();
    sets.due=reviewHub.scheduled(Object.values(sets).flat(),'듣기');
    return sets;
  }
  function restore(saved){
    if(!saved)return;
    const all=groups();
    for(const [key,records] of Object.entries({daily:saved.dayRows,syntax:saved.sentences,drama:saved.drRows,mine:saved.data})){
      if(!Array.isArray(records))continue;
      const id=x=>key==='mine'?signature(x):key==='drama'?JSON.stringify([x.day,x.zh]):x.zh;
      const lookup=new Map(all[key].map(x=>[id(x),x]));
      for(const r of records){
        const h=r?.heard;
        if(!h||!Number.isSafeInteger(h.count)||h.count<0||(!h.count&&(!drValid(h.first)||!drValid(h.revisit)))||!Number.isSafeInteger(h.at))continue;
        const x=lookup.get(id(r));
        if(!x||x.heard?.at>=h.at)continue;
        x.heard={...historyOf(h),at:h.at,count:h.count,review:h.review===true};
      }
    }
  }
  const fold=(title,value)=>value?'<details><summary>'+title+'</summary><p>'+esc(value)+'</p></details>':'';
  function show(){
    const sets=pools();
    if(!row){
      if(sets.due.length)group='due';
      else if(Object.hasOwn(sets,listenCursor?.group)&&sets[listenCursor.group].length){
        group=listenCursor.group;
        row=sets[group][listenCursor.index];
      }
    }
    if(!sets[group]?.length)group='daily';
    const list=sets[group];
    if(!list.includes(row)){
      const next=list.find(x=>!x.heard);
      choose(list,group==='due'?0:Math.max(0,list.indexOf(next)));
    }else{
      index=list.indexOf(row);
      render();
    }
  }
  function selectRow(list,i){
    index=(i+list.length)%list.length;
    row=list[index];
    step=0;
    recalled=false;
    speed=row.heard && dueStep(row.heard)>=7?1:0.85;
    listenCursor={group,index};
    notice='';
  }
  function choose(list,i){
    selectRow(list,i);
    render();
  }
  let showText=true;
  let video=null,original=false,videoRow=null;
  // A widget link identifies one built-in lesson. Never load private rows or grade on open.
  function openLinkedSentence(){
    // The widget sends a local day and selection timestamp in the fragment only.
    // Accept them on the calendar and widget body, never on arbitrary lesson links.
    const change=/^(#library\/speaking\/schedule\?|#speak\/widget\/[1-9]\d*\?|#listen\/five\/[1-9]\d*\?sets=[0-9.-]+&)start=([1-9]\d?|100)&day=([1-9]\d{0,4})&rev=([1-9]\d{12})$/.exec(location.hash);
    const position=/^#speak\/position\/([1-9]\d?|100)\?group=([1-9]\d?|100)&first=([1-9]\d{0,4})&at=([1-9]\d{12})(?:&start=([1-9]\d?|100)&day=([1-9]\d{0,4})&rev=([1-9]\d{12}))?$/.exec(location.hash);
    const route=position?'#speak/widget':change?change[1].slice(0,-1):location.hash;
    const body=/^#speak\/widget\/([1-9]\d*)(?:\?start=([1-9]\d?|100))?$/.exec(route);
    // Only the explicit native-audio button requests playback, never a regular lesson link.
    const play=/^#speak\/[1-9]\d*\/play(?:\?|$)/.test(location.hash);
    // Do not consume an unlock-time playback request while the player cannot start.
    // The URL stays pending until visible, or is superseded by a newer link.
    if(play&&document.hidden)return;
    const hash=body?'#listen/five/'+body[1]:route.replace(/^#speak\/([1-9]\d*)(?:\/play)?(?=\?|$)/,'#listen/five/$1');
    const schedule=hash==='#library/speaking/schedule';
    const catalog=schedule||hash==='#library/speaking',widgetFive=hash==='#speak/widget';
    const target=/^#(?:listen\/(daily|syntax|five)\/([1-9]\d*)|widget)(?:\?sets=([0-9.-]+))?$/.exec(hash);
    const golfTerms=hash==='#library/golf/terms';
    const golfSentences=hash==='#library/golf/sentences';
    const golf=golfTerms||golfSentences||hash==='#library/golf';
    if(!target&&!catalog&&!widgetFive&&!golf)return;
    const isSpeaking=target?.[1]==='five';
    const list=isSpeaking?fiveLessons:target?.[1]&&groups()[target[1]];
    const i=list?.findIndex(x=>x.id===Number(target[2]));
    if(list&&i<0)return;
    const dialog=document.querySelector('dialog[open]');
    if(dialog){
      // Allow an unfinished edit to be saved or cancelled by the user first.
      dialog.addEventListener('close',openLinkedSentence,{once:true});
      if(!position&&['voiceDialog','reviewDialog','installHelp'].includes(dialog.id))dialog.close();
      return;
    }
    if(position){
      const applied=widgetArchive.receiveCursor(...position.slice(1).map(Number));
      history.replaceState(history.state,'',location.pathname+location.search);
      if(applied&&$('practice').hidden)speaking.practiceWidget(false);
      return;
    }
    const accepted=!change||widgetArchive.syncStart(Number(change[2]),Number(change[3]),Number(change[4]),list?.[i]);
    if(!$('practice').hidden)home();
    if(golf){
      shelf('golf');
      goTab('library');
      if(golfTerms)$('golfTermsOpen')?.click();
      if(golfSentences)$('golfSentencesOpen')?.click();
      history.replaceState(history.state,'',location.pathname+location.search);
      return;
    }
    if(catalog||widgetFive){
      if(widgetFive)speaking.practiceWidget();
      else if(schedule){
        if(change&&accepted){
          const now=widgetArchive.currentCourse();
          if(now)speaking.open(widgetArchive.currentItem(now)||now.lessons[0],true);
        }
        libraryViews.openCalendar();
      }
      else libraryViews.openCourse('');
      history.replaceState(history.state,'',location.pathname+location.search);
      return;
    }
    const installedBody=location.hash.startsWith('#listen/five/')&&!!target[3];
    const message=target[3]&&accepted?widgetArchive.receive(target[3],installedBody?list[i]:undefined):'';
    if(!list){
      $('widgetSearch').value='';
      $('widgetStars').setAttribute('aria-pressed','false');
      shelf('widgetLog');
      goTab('library');
      widgetArchive.show(message);
      history.replaceState(history.state,'',location.pathname+location.search);
      return;
    }
    if(isSpeaking){
      const item=list[i];
      if(body&&!change&&fiveCourse.includes(item))widgetArchive.rememberTap(item,Number(body[2]));
      // An intentional body tap can be the first contact after several silent
      // completions. Remember this row, without sending a move back to Android.
      if(accepted&&(installedBody||body&&change)){
        const active=widgetArchive.currentCourse();
        if(active?.source==='widget'&&active.lessons.includes(item))widgetArchive.moveCursor(item,active);
      }
      const activeRow=!$('speakingList').hidden&&!$('library').hidden&&widgetArchive.currentCourse()?.lessons.includes(item);
      speaking.open(item,!!body||installedBody||activeRow);
      goTab('speaking');
      if(play)$('fiveJump').click();
    }else{
      original=false;
      showText=true;
      group=target[1];
      selectRow(list,i);
      goTab('listening');
    }
    // A second tap on the same sentence should also return to step one.
    history.replaceState(history.state,'',location.pathname+location.search);
  }
  document.addEventListener('DOMContentLoaded',openLinkedSentence,{once:true});
  window.addEventListener('hashchange',openLinkedSentence);
  document.addEventListener('visibilitychange',()=>{
    if(!document.hidden&&location.hash.startsWith('#speak/'))openLinkedSentence();
  });
  function leave(){
    video?.destroy();
    video=videoRow=null;
    root.classList.remove('hasVideo');
  }
  function halt(){
    video?.pause();
    root.querySelector('.active[data-part]')?.classList.remove('active');
    stop();
    playing=false;
  }
  function navigation(sets,list){
    return `
      <div class="listenNav">
        <select id="listenGroup" aria-label="듣기 자료">${Object.keys(names).filter(k=>k!=='due'||sets[k].length).map(k=>'<option value="'+k+'" '+(k===group?'selected':sets[k].length?'':'disabled')+'>'+names[k]+' ('+sets[k].length+')</option>').join('')}</select>
        <button id="listenPrev" aria-label="이전 문장" ${list.length===1?'disabled':''}>‹</button>
        <span>${index+1} / ${list.length}</span>
        <button id="listenNext" aria-label="다음 문장" ${list.length===1?'disabled':''}>›</button>
      </div>`;
  }
  function render(){
    halt();
    const sets=pools(), list=sets[group];
    const extra=step===1||step===2;
    const source=safeSource(sourceOf(row));
    const phrase=parts(row);
    const h=row.heard;
    const tag=due(row)?(h.misses?'다시 연습':'오늘 복습'):h?(h.review||!h.count?'복습 예정':'들었어요'):'';
    const day=h&&due(row)?dueStep(h):0;
    const cue=day===2?row.ko:day===11?(row.place||row.ko):'';
    const recall=step===2&&cue&&!recalled;
    let tip=tips[step];
    if(step===1&&phrase.length===1)tip='문장을 눌러 다시 들어 보세요.';
    if(step===2&&day===7)tip='자연스러운 속도로 리듬을 맞춰 보세요.';
    if(recall)tip=day===2?'뜻을 보고 먼저 말해 보세요.':'장면을 떠올리며 한 문장으로 말해 보세요.';
    const note=hints.get(row.zh)||row.note;
    const info=step===1?'<div class="listenInfo">'+fold('병음',row.py)+fold('뜻',row.ko)+(note?fold('표현 설명',note):detailsOf(row))+'</div>':'';
    const buttons=recall?'<p class="listenCue">'+esc(cue)+'</p><button class="soft" id="listenReveal">문장 확인</button>':extra?'<div class="listenChunks" lang="zh-CN">'+phrase.map((s,i)=>'<button data-part="'+i+'">'+esc(s)+'</button>').join('')+'</div>':'';
    const embed=originalAudio.segment(source);
    const line=extra?'':`<div class="listenText" ${showText?'':'hidden'}>${spokenLine(row.zh)}</div>
      <button class="bare" id="listenTextToggle" aria-expanded="${showText}">${showText?'문장 가리기':'문장 보기'}</button>`;
    const markup=`
      ${navigation(sets,list)}
      ${sets.due.length && group!=='due'?'<button id="listenDue" class="soft">오늘 듣기 복습 '+sets.due.length+'개</button>':''}
      <section class="listenPanel">
        <div class="listenTrack" aria-hidden="true">${labels.map((_,i)=>'<i class="'+(i<=step?'filled':'')+'"></i>').join('')}</div>
        <div class="spread"><small>${step+1} / 4 단계</small><small>${day?day+'일 복습':tag}</small></div>
        <h1 aria-live="polite">${labels[step]}</h1>
        <p class="listenTip">${tip}</p>
        ${line}${buttons}
        ${extra&&!recall&&original&&embed?'<button class="bare" id="listenWhole">▶ 기기 음성으로 듣기</button>':''}
        <div id="clipHost" hidden></div>
        <button class="listenPlay" id="listenPlay" aria-label="문장 듣기"><svg viewBox="0 0 32 32" width="32" height="32" aria-hidden="true"><path fill="currentColor" d="M9 4L28 16 9 28Z"/></svg></button>
        <div class="listenLinks"><span>기기 음성</span>${source?'<a id="listenSource" href="'+esc(source)+'" target="_blank" rel="noopener noreferrer">'+(embed?'원본 영상':'원본 듣기 ↗')+'</a>':''}</div>
        ${info}
        <p id="listenMessage" role="status">${esc(notice)}</p>
        <div class="listenActions">
          ${step===3?'<button id="listenHard">다시 연습</button><button class="main" id="listenOK">들려요</button>':
            (step?'<button id="listenBack">이전</button>':'')+'<button class="main" id="listenForward">'+['원문 확인','따라 말하기','다시 듣기'][step]+'</button>'}
        </div>
        ${step===3?'<button class="bare" id="listenBack">따라 말하기로 돌아가기</button>':''}
      </section>`;
    // Keep the live iframe attached while advancing through the four steps.
    if(video&&original&&videoRow===row&&embed){
      const fresh=document.createElement('div');
      fresh.innerHTML=markup;
      const panel=root.querySelector('.listenPanel'),host=$('clipHost');
      for(const child of [...panel.children])if(child!==host)child.remove();
      const next=fresh.querySelector('.listenPanel');
      while(next.firstElementChild.id!=='clipHost')panel.insertBefore(next.firstElementChild,host);
      next.firstElementChild.remove();
      panel.append(...next.children);
      return;
    }
    leave();
    $('listenPractice').innerHTML=markup;
    if(original&&embed){
      root.classList.add('hasVideo');
      videoRow=row;
      const host=$('clipHost');
      host.hidden=false;
      video=originalAudio.mount(host,source,row.zh,()=>{original=false;render()},()=>{
        stop();playing=false;
        root.querySelector('.listenChunks .active')?.classList.remove('active');
        txt('listenMessage','');
      });
    }
  }
  function play(text,part=null){
    if(video){
      const i=part?.dataset.part;
      original=false;
      render();
      if(i!==undefined)part=root.querySelector('[data-part="'+i+'"]');
    }
    halt();
    notice='';
    const toggle=$('listenPlay');
    const status=$('listenMessage');

    function reset(message){
      playing=false;
      toggle.classList.remove('active');
      toggle.setAttribute('aria-label','문장 듣기');
      toggle.querySelector('path').setAttribute('d','M9 4L28 16 9 28Z');
      part?.classList.remove('active');
      status.textContent=message;
    }
    const manual=()=>reset($('listenSource')?'기기 음성을 사용할 수 없어요. 원본 듣기를 눌러 주세요.':'기기에서 중국어 음성을 설정해 주세요.');
    if(!synth || !window.SpeechSynthesisUtterance){manual();return}
    playing=true;
    toggle.classList.add('active');
    toggle.setAttribute('aria-label','재생 중지');
    toggle.querySelector('path').setAttribute('d','M7 7H25V25H7Z');
    status.textContent='';
    part?.classList.add('active');
    audio(text,()=>reset(step===2?'이제 따라 말해 보세요.':''),step===2?speed:1,manual,{
      cancel:()=>reset('')
    });
  }
  function grade(ok){
    if(guided){guided.onGrade(ok);return}
    const logged=reviewHub?.ordinary(row,'듣기',ok);
    const today=localDay();
    const h=row.heard||{count:0,...historyOf({})};
    const first=!h.first;
    recordResult(h,ok,dueStep(h,today),today);
    if(first&&ok)h.revisit=shiftDay(today,1);
    h.at=Date.now();
    row.heard=h;
    logged?.();
    const list=pools()[group];
    const old=group;
    if(!list.length)group='daily';
    const next=list.length?list:dayRows;
    const pick=old==='due'?Math.min(index,next.length-1):(index+1)%next.length;
    choose(next,pick);
    save();
    const msg=!ok?'내일 다시 연습해요.':first?'내일 한 번 더 들어 보세요.':'듣기 기록을 저장했어요.';
    notice=(old==='due'&&!list.length?'오늘 복습을 마쳤어요. ':'')+msg;
    txt('listenMessage',notice);
  }
  root.onchange=e=>{
    if(e.target.id==='listenGroup'){group=e.target.value;choose(pools()[group],0);save()}
  };
  root.onclick=e=>{
    const b=e.target.closest('button,a');
    if(!b)return;
    if(b.classList.contains('spoken')||b.id==='listenWhole'){play(row.zh);return}
    if(b.dataset.part!==undefined){play(parts(row)[+b.dataset.part],b);return}
    switch(b.id){
      case 'listenSource':
        if(originalAudio.segment(b.href)){e.preventDefault();original=true;notice='';render();return}
        if(playing){halt();window.setTimeout(()=>{if(current==='listening'&&!playing)render()},0)}return;
      case 'listenTextToggle':
        showText=!showText;
        root.querySelector('.listenText').hidden=!showText;
        b.textContent=showText?'문장 가리기':'문장 보기';
        b.setAttribute('aria-expanded',String(showText));
        return;
      case 'listenReveal': recalled=true;render();return;
      case 'listenPlay': if(playing)render();else play(row.zh);return;
      case 'listenPrev': choose(pools()[group],index-1);break;
      case 'listenNext': choose(pools()[group],index+1);break;
      case 'listenDue': group='due';choose(pools().due,0);break;
      case 'listenForward': step++;notice='';render();break;
      case 'listenBack': step--;render();break;
      case 'listenHard': grade(false);break;
      case 'listenOK': grade(true);break;
      default:return;
    }
    if(['listenPrev','listenNext','listenDue'].includes(b.id))save();
    if(guided)$('reviewDialog').scrollTop=0;else window.scrollTo(0,0);
  };
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden)video?.pause();
    if(!document.hidden&&video)return;
    if(guided){if(document.hidden&&playing)render();return}
    if(current!=='listening'||$('reviewDialog').open)return;
    if(document.hidden&&playing)render();
    if(!document.hidden)show();
  });
  try{const saved=initialState;restore(saved);listenCursor=saved.listenCursor}catch{$('storage').hidden=false}
  return {show,restore,guide,release,leave};
})();
