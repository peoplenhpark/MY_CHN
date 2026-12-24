'use strict';
const speaking=(()=>{
  const root=$('speaking');
  let row=fiveCourse[0],group='all',video=null,historyOnly=false,shownStart;
  const names={all:'전체 문장',currentFive:'현재 위젯',widget:'위젯 누적',stars:'즐겨찾기',due:'오늘 복습'};
  fiveStages.forEach((_,i)=>{names['stage'+(i+1)]=(i+1)+'단계 연습'});
  const widgetLabel=now=>(now?.source==='estimate'?'위젯 예상':names.currentFive)+' 5문장';
  function pools(){
    const archive=widgetArchive.read(),{sets,stars}=archive;
    const now=widgetArchive.currentCourse(archive);
    // Speaking lesson IDs start at widget slot 55.
    const lessons=ids=>[...new Set(ids)].filter(n=>n>=55).map(n=>fiveLessons[n-55]).filter(x=>fiveCourse.includes(x));
    return {now,sets:{
      all:fiveCourse,
      ...Object.fromEntries(fiveStages.map((_,i)=>['stage'+(i+1),fiveCourse.slice(i*20,i*20+20)])),
      currentFive:now?.lessons||[],
      archive:historyOnly?[row]:[],
      widget:lessons(sets.flatMap(s=>s.split('-').slice(1).map(Number))),
      stars:lessons(stars),
      due:reviewHub.scheduled(fiveCourse,'말하기')
    }};
  }
  function practiceWidget(){
    row=widgetArchive.currentCourse()?.lessons[0]||fiveCourse[0];
    historyOnly=false;
    group='currentFive';
    goTab('speaking');
    save();
  }
  function refreshWidget(){
    if(!$('speakGroup'))return;
    const now=widgetArchive.currentCourse();
    const needsSetup=!!$('speakSetup');
    const changed=now ? needsSetup||shownStart!==now.number||!now.lessons.includes(row) : !needsSetup;
    if(group==='currentFive'&&changed){
      show();
      return;
    }
    // Do not reset an open hint or restart a clip when only the source label changes.
    $('speakGroup').querySelector('[value="currentFive"]').textContent=widgetLabel(now);
  }
  function snapshot(){
    const records=fiveLessons.filter(x=>x.count).map(x=>({
      id:x.id,count:x.count,review:x.review,...historyOf(x)
    }));
    return {id:group==='archive'?fiveCourse[0].id:row.id,group:group==='archive'?'all':group,records};
  }
  function restore(saved){
    if(!Array.isArray(saved?.records))return;
    for(const r of saved.records){
      const x=fiveLessons.find(x=>x.id===r?.id);
      if(x&&Number.isSafeInteger(r.count)&&r.count>x.count){
        Object.assign(x,historyOf(r),{count:r.count,review:r.review===true});
      }
    }
  }
  function open(x,widgetBody=false){
    row=x;
    historyOnly=!fiveCourse.includes(x);
    if(!historyOnly&&(widgetBody||group==='currentFive')&&widgetArchive.currentCourse()?.lessons.includes(x)){
      group='currentFive';
      return;
    }
    group=historyOnly?'archive':'all';
  }
  function leave(){
    video?.destroy();
    video=null;
    root.replaceChildren();
  }
  function stages(x){
    return x.steps.map(([zh,ko,py],i)=>{
      const previous=i?x.steps[i-1][0]:'';
      let pos=0;
      const words=Array.from(fiveDisplay(x,zh),c=>{
        if(c==='\u2005')return c;
        if(c===previous[pos]){pos++;return esc(c)}
        return '<em>'+esc(c)+'</em>';
      }).join('');
      return '<li hidden><span>'+(i+1)+'</span><div><b lang="zh-CN">'+words+'</b><p>'+esc(py)+'</p>'+esc(ko)+'</div></li>';
    }).join('');
  }
  function show(message=''){
    leave();
    const {sets,now}=pools();
    shownStart=now?.number;
    if(group!=='currentFive'&&!sets[group]?.length)group='all';
    historyOnly=false;
    const list=sets[group];
    const options=(group==='archive'?'<option value="archive" selected disabled>과거 기록</option>':'')+
      Object.entries(names).map(([key,title])=>{
        const label=key==='currentFive'?widgetLabel(now):title+' ('+sets[key].length+')';
        const disabled=key!=='currentFive'&&!sets[key].length;
        const state=key===group?'selected':disabled?'disabled':'';
        return '<option value="'+key+'" '+state+'>'+label+'</option>';
      }).join('');
    const picker='<select id="speakGroup" class="'+(group==='currentFive'?'widgetFive':'')+
      '" aria-label="말하기 자료">'+options+'</select>';
    function selectGroup(e){
      group=e.target.value;
      const first=group==='currentFive'?widgetArchive.currentCourse()?.lessons[0]:sets[group][0];
      move(first||fiveCourse[0]);
    }
    if(!list.length){
      // Never fall back to an unrelated group if the device has no current widget record.
      root.innerHTML='<div class="listenNav">'+picker+'</div><section class="listenPanel">'+
        '<p>위젯의 5문장을 확인하려면 위젯 본문을 눌러 MY CHN을 열거나 묶음과 일차를 맞춰 주세요.</p>'+
        '<button id="speakSetup" class="soft">위젯 5문장 맞추기 ›</button></section>';
      $('speakGroup').onchange=selectGroup;
      $('speakSetup').onclick=()=>{
        libraryViews.openCourse('');
        const sync=$('courseSync');
        sync.open=true;
        sync.scrollIntoView({block:'center'});
        $('courseSyncSet').focus({preventScroll:true});
      };
      return;
    }
    if(!list.includes(row))row=list[0];
    const index=list.indexOf(row),total=row.steps.length;
    const number=fiveCourse.indexOf(row)+1;
    const planned=now&&number?widgetArchive.coursePlan().groups.find(g=>g.lessons.includes(row)):null;
    const groupLabel=group==='currentFive'&&now?now.range:(planned?.order||Math.ceil(number/5))+'묶음';
    const position=number?String(number).padStart(2,'0')+'번 · '+groupLabel:'과거 기록';
    root.innerHTML=`
      <div class="listenNav">
        ${picker}
        <button id="speakPrev" aria-label="이전 문장" ${list.length===1?'disabled':''}>‹</button>
        <span>${index+1} / ${list.length}</span>
        <button id="speakNext" aria-label="다음 문장" ${list.length===1?'disabled':''}>›</button>
      </div>
      ${number?speakingGuide(Math.ceil(number/20),true):''}
      <section class="listenPanel fivePanel">
        <div class="fiveTitle"><span>${position} · ${esc(row.topic)}</span>
          <button id="fiveJump" class="bare">▶ 원어민 5회 듣기</button></div>
        <h1>${esc(row.ko)}</h1>
        <p id="speakCue"></p>
        <div id="speakTrack" aria-hidden="true">${'<i></i>'.repeat(total)}</div>
        <ol id="fiveSteps" aria-live="polite">${stages(row)}</ol>
        <div class="fiveTip" hidden>${esc(row.tip)}</div>
        <div class="speakTools">
          <button id="speakHint" class="soft" aria-controls="fiveSteps"></button>
          <button id="fiveHide" class="bare" aria-controls="fiveSteps"></button>
        </div>
        <div id="speakClip" hidden></div>
      </section>
      <div class="speakGrade">
        <button id="speakRetry">다시 연습</button><button id="speakPass" class="main">익혔어요</button>
      </div>
      <div class="speakFoot"><span role="status"></span><button id="speakList" class="bare">100문장 목록 ›</button><button id="speakCalendar" class="bare">60일 일정 ›</button><button id="speakLog" class="bare">위젯 기록 ›</button></div>`;
    if(group==='archive')root.querySelector('.speakGrade').remove();
    root.querySelector('[role=status]').textContent=message||(row.count?'이 문장 연습 '+row.count+'회':'');
    let revealed=0;
    const hint=$('speakHint'),toggle=$('fiveHide'),host=$('speakClip');
    function reveal(n){
      revealed=n;
      const full=n===total;
      for(const [i,item] of [...$('fiveSteps').children].entries())item.hidden=i>=n;
      for(const [i,bar] of [...$('speakTrack').children].entries())bar.classList.toggle('filled',i<n);
      txt('speakCue',n?'보라색 표현을 더해 말해 보세요.':'뜻을 보고 중국어로 말해 보세요.');
      root.querySelector('.fiveTip').hidden=!full;
      hint.hidden=full;
      hint.textContent='힌트 '+Math.min(n+1,total)+' / '+total;
      toggle.textContent=full?'문장 가리기':n?'전체 보기':'문장 보기';
      toggle.setAttribute('aria-expanded',String(full));
      if(!n){
        video?.destroy();video=null;host.hidden=true;
      }
    }
    reveal(0);
    hint.onclick=()=>{reveal(revealed+1);toggle.scrollIntoView({block:'nearest'})};
    toggle.onclick=()=>{
      reveal(revealed===total?0:total);
      root.querySelector('h1').scrollIntoView({block:'nearest'});
    };
    $('fiveJump').onclick=()=>{
      host.hidden=false;
      if(!video){
        const [a,b]=row.range;
        const src='https://www.youtube.com/watch?v='+row.yt+'&start='+a+'&end='+b;
        video=originalAudio.mount(host,src,row.zh,null,stop,5);
      }
      host.scrollIntoView({block:'center'});
      video.play();
    };
    function move(x,msg){
      row=x;
      show(msg);
      save();
      window.scrollTo(0,0);
    }
    $('speakPrev').onclick=()=>move(list[(index+list.length-1)%list.length]);
    $('speakNext').onclick=()=>move(list[(index+1)%list.length]);
    $('speakGroup').onchange=selectGroup;
    $('speakList').onclick=()=>libraryViews.openCourse(undefined,row.id);
    $('speakCalendar').onclick=()=>libraryViews.openCalendar();
    $('speakLog').onclick=()=>{
      $('widgetSearch').value='';
      $('widgetStars').setAttribute('aria-pressed','false');
      shelf('widgetLog');goTab('library');save();
    };
    function grade(ok){
      const logged=reviewHub.ordinary(row,'말하기',ok);
      recordResult(row,ok,dueStep(row));
      logged();
      const next=group==='due'?pools().sets.due[0]:list[(index+1)%list.length];
      if(!next)group='all';
      move(next||row,ok?(next?'말하기 기록을 저장했어요.':'오늘 말하기 복습을 마쳤어요.'):'내일 다시 연습해요.');
    }
    if(group==='archive')return;
    $('speakRetry').onclick=()=>grade(false);
    $('speakPass').onclick=()=>grade(true);
  }
  const saved=initialState.speaking;
  restore(saved);
  const old=listenCursor?.group==='five';
  if(old){
    if(!saved)row=fiveLessons[listenCursor.index]||row;
    if(current==='listening')current='speaking';
    listenCursor=undefined;
  }
  if(saved){
    row=fiveLessons.find(x=>x.id===saved.id)||row;
    if(Object.hasOwn(names,saved.group))group=saved.group;
  }
  // Resume a build 22 position in the new course without reassigning its records.
  // Direct links to archived sentences are handled independently by open().
  if(group==='all'&&!fiveCourse.includes(row))row=fiveLessons[fiveSetIds.flat()[row.id-1]-1]||fiveCourse[0];
  document.addEventListener('visibilitychange',()=>{if(document.hidden)video?.pause()});
  return {show,open,leave,snapshot,restore,practiceWidget,refreshWidget};
})();
