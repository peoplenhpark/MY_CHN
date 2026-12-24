'use strict';
// Group by sentence, retaining the original records for each skill and course.
function reviewKey(zh){
  const s=zh.normalize('NFC').replace(/\s/g,'').replace(/[。！？.!?]+$/u,'')||zh;
  let a=2166136261,b=5381;
  for(const c of s){a=Math.imul(a^c.codePointAt(0),16777619);b=Math.imul(b,33)^c.codePointAt(0)}
  return (a>>>0).toString(36)+'-'+(b>>>0).toString(36);
}
function reviewTask(x,skill,area,today){
  const r=skill==='듣기'?x.heard:x;
  if(!r)return;
  const step=dueStep(r,today);
  if(!needsReview(r,today,step))return;
  const dates=[];
  if(step)dates.push(shiftDay(r.first,step));
  if(r.revisit)dates.push(r.revisit);
  if(!r.first&&r.day&&r.day<today)dates.push(shiftDay(r.day,1));
  const date=dates.sort()[0]||today;
  const bucket=r.misses>=3?'집중 복습':date<today?'밀린 복습':r.review||r.misses?'다시 연습':step?step+'일차':'다음 날 확인';
  const rank=['집중 복습','밀린 복습','다시 연습','다음 날 확인','2일차','7일차','11일차'].indexOf(bucket);
  return {x,r,area,skill,step,bucket,rank,date};
}
function reviewPlan(courses,today,done={}){
  const grouped=new Map();
  for(const [area,rows] of Object.entries(courses)){
    for(const x of rows){
      const id=reviewKey(x.zh);
      if(done[id])continue;
      for(const skill of ['말하기','듣기']){
        const task=reviewTask(x,skill,area,today);
        if(!task)continue;
        if(!grouped.has(id))grouped.set(id,[]);
        grouped.get(id).push(task);
      }
    }
  }
  const compare=(a,b)=>a.rank-b.rank||a.date.localeCompare(b.date)||(b.r.misses||0)-(a.r.misses||0);
  return [...grouped].map(([id,tasks])=>{
    const top=tasks.sort(compare)[0];
    // Different milestones for one sentence are spread across calendar days.
    return {...top,id,tasks:tasks.filter(t=>t.step===top.step)};
  }).sort(compare);
}
function mergeReviewDays(log,extra,today){
  if(!extra||typeof extra!=='object')return;
  for(const [day,entry] of Object.entries(extra)){
    if(!drValid(day)||day>today||day<shiftDay(today,-6)||!Number.isSafeInteger(entry?.planned)||entry.planned<0)continue;
    const item=log[day]??={planned:0,done:{}};
    for(const [id,result] of Object.entries(entry.done||{})){
      if(/^[0-9a-z]+-[0-9a-z]+$/.test(id)&&[1,2].includes(result))item.done[id]=result;
    }
    item.planned=Math.max(item.planned,entry.planned,Object.keys(item.done).length);
  }
}

reviewHub=(()=>{
  const dialog=$('reviewDialog'),body=$('reviewBody'),head=$('reviewTitle');
  const courses=()=>({'발음':drills,'어순':sentences,'말하기':fiveReviewCourse,'일상':dayRows,'중드':drRows,'내 문장':data});
  const scope=['발음','어순','듣기','말하기','일상','중드','내 문장'];
  const areaOf=t=>t.skill==='듣기'?'듣기':t.area;
  let batch=[],active=null,filter=null,handled=0,failed=0,sessionDay='',timer;
  let log={};
  const count=item=>Object.keys(item.done).length;
  // Reuse one plan for the header, lists and listening stages until records or date change.
  let lastPlan=null;
  function snapshot(rebuild=false){
    const date=localDay();
    if(!rebuild&&lastPlan?.date===date)return lastPlan;
    for(const d of Object.keys(log))if(d<shiftDay(date,-6))delete log[d];
    const stats=log[date]??={planned:0,done:{}};
    const list=reviewPlan(courses(),date,stats.done);
    const finished=count(stats);
    stats.planned=finished+list.length;
    lastPlan={list,stats,finished,date};
    return lastPlan;
  }
  // Per-course buttons project the same tasks used by the daily set.
  function scheduled(rows,skill){
    const selected=new Set(rows),result=new Set();
    for(const entry of snapshot().list){
      for(const task of entry.tasks){
        if(task.skill===skill&&selected.has(task.x))result.add(task.x);
      }
    }
    return [...result];
  }
  function refresh({list}=snapshot(true)){
    txt('reviewCount',list.length);
    $('reviewOpen').setAttribute('aria-label','오늘 복습 '+list.length+'개');
    return log;
  }
  function restore(extra){
    mergeReviewDays(log,extra,localDay());
    refresh();
  }
  function mark(id,ok){
    // save() refreshes the counters once after the grade is complete.
    lastPlan=null;
    const stats=log[localDay()]??={planned:0,done:{}};
    stats.done[id]=ok?1:2;
  }
  function nextDayListening(x,today){
    if(x.heard||drills.includes(x)||fiveLessons.includes(x)||x.first!==today)return;
    x.heard={...historyOf({}),first:today,revisit:shiftDay(today,1),count:0,at:Date.now()};
  }
  function ordinary(x,skill,ok){
    const id=reviewKey(x.zh);
    const entry=snapshot().list.find(e=>e.id===id);
    const first=skill==='말하기'&&ok&&!x.first;
    const scheduled=entry?.tasks.some(t=>t.x===x&&t.skill===skill);
    return ()=>{
      lastPlan=null;
      if(first)nextDayListening(x,localDay());
      if(scheduled&&!snapshot().list.some(e=>e.id===id))mark(id,ok);
    };
  }
  function statsTable(list){
    const counts=new Map(),finished=new Set();
    for(const [area,rows] of Object.entries(courses()))for(const x of rows){
      for(const [name,r] of [[area,x],['듣기',x.heard]]){
        if(!r?.first)continue;
        const id=reviewKey(x.zh);
        if(drSteps.every(n=>r.done?.includes(n)))finished.add(id);
        for(const n of drSteps){
          const key=name+n;
          if(!counts.has(key))counts.set(key,{total:new Set(),done:new Set()});
          const cell=counts.get(key);
          cell.total.add(id);
          if(r.done?.includes(n))cell.done.add(id);
        }
      }
    }
    const week=Object.values(log);
    const planned=week.reduce((s,v)=>s+v.planned,0),actual=week.reduce((s,v)=>s+count(v),0);
    const row=name=>'<tr><th scope="row">'+name+'</th>'+drSteps.map(n=>{
      const c=counts.get(name+n);
      const ready=list.filter(e=>e.step===n&&e.tasks.some(t=>areaOf(t)===name)).length;
      const value=c?c.done.size+' / '+c.total.size:'–';
      return '<td><button data-area="'+name+'" data-day="'+n+'" '+(ready?'':'disabled')+' aria-label="'+name+' '+n+'일차 복습 '+ready+'개">'+value+'</button></td>';
    }).join('')+'</tr>';
    return `<details class="reviewStats"><summary>복습 현황 상세보기</summary>
      <p>단계별 통과 / 시작 · 색이 있는 칸을 누르면 해당 복습을 시작해요.</p>
      <table><thead><tr><th>영역</th><th>2일</th><th>7일</th><th>11일</th></tr></thead><tbody>${scope.map(row).join('')}</tbody></table>
      <div class="spread"><span>최근 7일 이행률</span><b>${planned?Math.round(100*actual/planned)+'% · '+actual+'/'+planned:'기록 없음'}</b></div>
      <small>앱을 연 날의 복습 대상 중 연습한 비율이에요. 다시 연습도 포함해요.</small>
      <div class="spread"><span>11일차까지 통과한 문장</span><b>${finished.size}개</b></div>
      <small>듣기나 말하기 중 한 영역 이상을 마친 문장을 세요.</small></details>`;
  }
  function resetView(title,exercise=false){
    stop();
    listening.release();
    placeVoiceTools(dialog.querySelector('.reviewHeader'),exercise);
    txt('reviewTitle',title);
    dialog.scrollTop=0;
  }
  function upcoming(){
    const today=localDay(),tomorrow=shiftDay(today,1);
    const byDay=new Map();
    for(const rows of Object.values(courses()))for(const x of rows)for(const r of [x,x.heard]){
      if(!r)continue;
      const n=r.first&&drSteps.find(d=>!r.done?.includes(d));
      const scheduled=n?shiftDay(r.first,n):'';
      const date=r.revisit||(scheduled&&scheduled<=today?tomorrow:scheduled)||(!r.first&&r.day?shiftDay(r.day,1):'');
      if(!date||date<tomorrow)continue;
      if(!byDay.has(date))byDay.set(date,new Set());
      byDay.get(date).add(reviewKey(x.zh));
    }
    const next=[...byDay.keys()].sort()[0];
    return next?(next===tomorrow?'내일':next.slice(5).replace('-','/'))+' 복습 예정 '+byDay.get(next).size+'개':'새 문장을 연습하면 다음 복습일이 정해져요.';
  }
  function dashboard(message=''){
    active=null;
    batch=[];
    filter=null;
    resetView('오늘 복습');
    const summary=snapshot();
    const {stats,finished,list}=summary;
    const groups=new Map();
    for(const e of list)groups.set(e.bucket,(groups.get(e.bucket)||0)+1);
    const waiting=Object.values(stats.done).filter(v=>v===2).length;
    const actions=[...groups].map(([name,n])=>'<button class="reviewGroup" data-bucket="'+name+'"><span>'+name+'</span><b>'+n+'개　›</b></button>').join('');
    body.innerHTML=`
      ${message?'<p class="reviewNotice" role="status">'+esc(message)+'</p>':''}
      <div class="reviewProgress"><div class="spread"><b>오늘 연습</b><strong>${finished} / ${stats.planned}</strong></div>
      <progress max="${stats.planned||1}" value="${finished}"></progress>
      <span>${waiting?'내일 다시 연습 '+waiting+'개':list.length>15?'밀린 복습부터 5개씩 해보세요.':'하루 10~15개를 권장해요.'}</span></div>
      ${list.length?`<button class="main reviewStart" id="reviewStart">${Math.min(5,list.length)}문장 ${finished?'이어서 복습':'복습 시작'}</button><details class="reviewStats"><summary>복습 대상별 보기</summary><div class="reviewGroups">${actions}</div></details>`:
        '<div class="reviewEmpty">'+(finished?'오늘 복습을 마쳤어요.':'오늘 복습할 문장이 없어요.')+'<p class="muted spaced">'+upcoming()+'</p></div>'}
      ${statsTable(list)}`;
    refresh(summary);
  }
  function start(match){
    filter=match;
    sessionDay=localDay();
    const available=snapshot().list.filter(match);
    batch=available.slice(0,5);
    if(!batch.length){dashboard();return}
    handled=0;failed=0;
    runItem();
  }
  function runItem(){
    if(sessionDay!==localDay()){dashboard('날짜가 바뀌어 오늘 일정으로 갱신했어요.');return}
    if(handled===batch.length){
      const left=snapshot().list.filter(filter).length;
      const msg=handled+'개 연습 · '+(handled-failed)+'개 통과'+(failed?' · 내일 재연습 '+failed+'개':'');
      if(!left){dashboard(msg);return}
      resetView('한 세트 완료');
      body.innerHTML='<p class="reviewEmpty">'+msg+'</p><button class="main reviewStart" id="reviewMore">다음 '+Math.min(5,left)+'개 복습</button><button class="bare reviewStart" id="reviewHome">현황 보기</button>';
      active=null;
      return;
    }
    active=batch[handled];
    active.retry=false;
    const hear=active.tasks.find(t=>t.skill==='듣기');
    if(hear){
      resetView((handled+1)+' / '+batch.length+' · 듣기',true);
      body.replaceChildren();
      listening.guide(hear.x,body,ok=>gradeTask('듣기',ok));
    }else speak();
  }
  function speak(){
    const t=active.tasks.find(v=>v.skill==='말하기');
    const x=t.x;
    const day=t.step;
    resetView((handled+1)+' / '+batch.length+' · '+t.area,true);
    const prompt=day===11?(x.place||x.cue||x.ko):x.ko;
    const title=day===7?'원속도로 따라 말하기':day===11?'장면을 떠올려 말하기':day===2?'뜻을 보고 말하기':'소리 내어 말하기';
    const src=safeSource(sourceOf(x));
    body.innerHTML=`<section class="reviewSpeak">
      <span class="chip">${day?day+'일차 · ':''}${esc(active.bucket===day+'일차'?'말하기':active.bucket)}</span>
      <h2>${title}</h2>
      <div class="reviewPrompt">${day===7?spokenLine(x.zh):esc(prompt||'소리를 듣고 따라 해 보세요.')}</div>
      <div class="row center"><button class="soft" id="reviewAudio">▶ 문장 듣기</button>${src?'<a class="original" href="'+esc(src)+'" target="_blank" rel="noopener noreferrer">원본 듣기 ↗</a>':''}</div>
      <p role="status" id="reviewError"></p>
      <button class="main reviewStart" id="reviewReveal">답 확인</button>
      <div id="reviewAnswer" hidden>${spokenLine(x.zh)}<p>${esc(x.py||'')}</p><p>${esc(x.ko||'')}</p>
        <div class="reviewGrade"><button id="reviewRetry">다시 연습</button><button class="main" id="reviewPass">익혔어요</button></div>
      </div></section>`;
    body.querySelectorAll('.spoken').forEach(b=>b.onclick=()=>$('reviewAudio').click());
    $('reviewAudio').onclick=()=>{
      stop();
      audio(x.zh,()=>{},1,()=>txt('reviewError','중국어 음성을 재생할 수 없어요. 답을 확인해 주세요.'));
    };
    $('reviewReveal').onclick=()=>{
      if(day===7)body.querySelector('.reviewPrompt').hidden=true;
      $('reviewAnswer').hidden=false;
      $('reviewReveal').hidden=true;
      $('reviewAnswer').scrollIntoView({block:'nearest'});
    };
    $('reviewRetry').onclick=()=>gradeTask('말하기',false);
    $('reviewPass').onclick=()=>gradeTask('말하기',true);
  }
  function gradeTask(skill,ok){
    stop();
    if(sessionDay!==localDay()){dashboard('날짜가 바뀌어 오늘 일정으로 갱신했어요.');return}
    const today=localDay();
    for(const task of active.tasks.filter(t=>t.skill===skill)){
      const r=task.r,first=!r.first;
      recordResult(r,ok,task.step,today);
      if(skill==='말하기'&&first&&ok)nextDayListening(task.x,today);
      if(skill==='듣기'){
        r.at=Date.now();
        if(first&&ok)r.revisit=shiftDay(today,1);
      }
    }
    if(!ok)active.retry=true;
    if(skill==='듣기'&&active.tasks.some(t=>t.skill==='말하기')){
      save();
      speak();
      return;
    }
    mark(active.id,!active.retry);
    if(active.retry)failed++;
    handled++;
    save();
    runItem();
  }
  body.addEventListener('click',e=>{
    const b=e.target.closest('button');
    if(!b)return;
    const {bucket,area,day}=b.dataset;
    if(bucket)start(v=>v.bucket===bucket);
    else if(area)start(v=>v.step===+day&&v.tasks.some(t=>areaOf(t)===area));
    else if(b.id==='reviewStart')start(()=>true);
    else if(b.id==='reviewMore')start(filter);
    else if(b.id==='reviewHome')dashboard();
  });
  $('reviewOpen').onclick=()=>{
    listening.leave();speaking.leave();
    if(!$('practice').hidden)return;
    dashboard();
    dialog.showModal();
  };
  $('reviewClose').onclick=()=>dialog.close();
  dialog.onclose=()=>{
    active=null;
    listening.release();
    stop();
    goTab(current);
    draw();
    save();
  };
  let last=localDay();
  function rollover(){
    clearTimeout(timer);
    const now=new Date();
    if(last!==localDay()){
      last=localDay();
      if(dialog.open)dashboard('오늘 일정으로 갱신했어요.');
      else if($('practice').hidden)goTab(current);
      save();
    }
    timer=setTimeout(rollover,new Date(now.getFullYear(),now.getMonth(),now.getDate()+1)-now+100);
  }
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)rollover()});
  rollover();
  try{
    const saved=initialState;
    restore(saved.reviewDays);
    // Keep the day's denominator even if the app closes before the first exercise.
    if(log[last].planned && !saved.reviewDays?.[last]){
      saved.reviewDays=log;
      localStorage.setItem(key,JSON.stringify(saved));
    }
  }catch{$('storage').hidden=false}
  return {refresh,restore,ordinary,scheduled};
})();
