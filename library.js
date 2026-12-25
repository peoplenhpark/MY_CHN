'use strict';

// Build views from the same arrays used by the editors and the v1 backup.
// Keep the original array index even after grouping, pinning and filtering.
function libraryRows(category=''){
  const rows=[];
  const order=categoryOrder();
  const clips=[],channels=[];
  for(const [items,group] of [[videos,clips],[sites,channels]]){
    items.forEach((item,i)=>{
      const name=categoryName(item.category);
      if(!category||name===category)group.push([item,i,name]);
    });
    group.sort((a,b)=>order.indexOf(a[2])-order.indexOf(b[2]));
  }
  for(const course of videoCourses.values())orderCourseVideos(clips,course);
  pinFeaturedSites(channels);
  for(const [item,i,name] of clips){
    const lesson=videoLesson(item);
    const kind=name==='문화'?'culture':name==='골프'?'golf':'videos';
    const words=kind==='golf'&&typeof golfWords!=='undefined'?golfWords.get(videoKey(item.url)):undefined;
    rows.push({item,i,category:name,kind,words,tab:lesson?.[3],sound:lesson?.[4]});
  }
  for(const [item,i,name] of channels){
    const {tab,extra}=siteLinks(item);
    rows.push({item,i,category:name,kind:'sites',tab,extra});
  }
  // Personal topics are free text. They do not assign a sentence to a course.
  if(!category)data.forEach((item,i)=>rows.push({item,i,category:item.topic,kind:'home'}));
  return rows;
}

// Course stages describe 20 sentences each. Hint steps belong to a single sentence.
function speakingGuide(stage,compact=false){
  const {title,goal,point,related,criterion}=fiveStages[stage-1];
  const heading='<span>'+stage+'단계</span>'+esc(title);
  const body='<p><b>학습 목표</b> '+esc(goal)+'</p><p><b>학습 포인트</b> '+esc(point)+'</p>'+
    '<p class="studyRelated"><b>관련 학습편</b> '+esc(related)+'</p>'+
    '<p><b>완성 기준</b> '+esc(criterion)+'</p>';
  return compact?'<details class="pronIntro speakGuide"><summary>'+heading+'</summary>'+body+'</details>':
    '<div class="pronIntro speakGuide"><h3>'+heading+'</h3>'+body+'</div>';
}
const libraryViews=(()=>{
  const subjects={sounds:'발음 편',syntax:'어순 편',listening:'듣기',daily:'일상 편',drama:'중드 편'};
  const types={speaking:'말하기',videos:'추천 영상',sites:'추천 사이트',culture:'문화',golf:'골프',home:'내 문장'};
  const statuses={linked:'탭 연결',external:'원본만',personal:'내 문장'};
  const kind=$('allKind'),category=$('allCategory'),status=$('allLink'),query=$('allQuery');
  const shortcuts=[['vocabOpen','단어 공부'],['methodOpen','공부 방법론']];
  const linkType=r=>r.kind==='home'?'personal':r.tab?'linked':'external';
  const norm=s=>s.normalize('NFKC').toLowerCase().replace(/\s+/g,'');
  let rows=[];

  // IDs in saved data and widget links are stable. List numbers follow the active course.
  const search=$('courseQuery'),bundle=$('courseGroup');
  const simple=s=>norm(s).normalize('NFD').replace(/[\p{M}\p{P}]/gu,'');
  const stages=$('courseStages');
  let course,selectedStage=0;
  function entries(){
    if(!course)course=fiveCourse.map((item,i)=>({
      item,number:i+1,set:Math.floor(i/5)+1,stage:Math.floor(i/20)+1,
      key:simple([item.zh,item.py,item.ko,item.topic].join(' '))
    }));
    return course;
  }
  function matchesCourse(row,q){
    return /^\d+$/.test(q)?row.number===Number(q):row.key.includes(q);
  }
  const sync=$('courseSync'),syncSet=$('courseSyncSet'),syncDay=$('courseSyncDay');
  syncSet.onchange=syncDay.onchange=()=>{
    $('courseSyncSave').disabled=!(syncSet.value&&syncDay.value);
  };
  $('courseSyncSave').onclick=()=>{
    if(!widgetArchive.setStart(Number(syncSet.value),Number(syncDay.value))){
      txt('courseSyncError','기기에 저장하지 못했어요. 저장 공간을 확인해 주세요.');
      $('courseSyncError').hidden=false;
      return;
    }
    $('courseSyncError').hidden=true;
    sync.open=false;
    calendar.open=true;
    selectedStage=0;
    search.value=bundle.value='';
    showCourse();
    planCard.scrollIntoView({block:'start'});
  };
  const picker=$('courseStart'),levels=$('startLevels'),numbers=$('startNumbers');
  const android=()=>typeof navigator!=='undefined'&&(navigator.userAgentData?.platform==='Android'||/Android/i.test(navigator.userAgent));
  const padded=n=>String(n).padStart(2,'0');
  let choice=1,initial=1;
  function previewChoice(n){
    if(!Number.isInteger(n)||n<1||n>fiveCourse.length)return;
    choice=n;
    const level=Math.floor((n-1)/20),first=level*20+1;
    if(!levels.children.length){
      levels.innerHTML=fiveStages.map((stage,i)=>'<button type="button" data-level="'+i+'">'+(i+1)+'단계</button>').join('');
      numbers.innerHTML='<button type="button"></button>'.repeat(20);
    }
    for(const b of levels.children)b.setAttribute('aria-pressed',Number(b.dataset.level)===level);
    txt('startTitle',fiveStages[level].title);
    const group=widgetArchive.block(n),next=widgetArchive.block((n+4)%fiveCourse.length+1);
    for(let i=0;i<20;i++){
      const b=numbers.children[i],num=first+i;
      b.dataset.number=num;
      b.textContent=padded(num);
      b.setAttribute('aria-label',padded(num)+'번 · '+fiveCourse[num-1].ko);
      b.setAttribute('aria-pressed',num===n);
      b.classList.toggle('inGroup',group.lessons.includes(fiveCourse[num-1]));
    }
    const item=group.lessons[0];
    $('startPreview').innerHTML='<strong lang="zh-CN" class="cn">'+esc(fiveDisplay(item,item.zh))+'</strong>'+
      '<span>'+esc(item.ko)+'</span><div>오늘부터 3일간 <b>'+group.range+'</b></div>'+
      '<div>4일차부터 <b>'+next.range+'</b></div>';
    $('startHelp').hidden=true;
  }
  picker.ontoggle=()=>{
    if(!picker.open)return;
    calendar.open=false;
    sync.open=false;
    initial=widgetArchive.coursePlan().now?.number||1;
    const filtered=selectedStage&&Math.ceil(initial/20)!==selectedStage;
    previewChoice(filtered?(selectedStage-1)*20+1:initial);
    txt('startNote',android()?'처음 한 번만 위젯에서 ‘연결하고 시작’을 눌러 주세요. 학습 기록과 복습 일정은 그대로 유지돼요.':
      '이 기기의 일정만 바뀌어요. 위젯과 함께 바꾸려면 갤럭시에서 열어 주세요.');
    picker.scrollIntoView({block:'start'});
  };
  levels.onclick=e=>{
    const index=Number(e.target.dataset.level);
    if(!Number.isInteger(index)||Math.floor((choice-1)/20)===index)return;
    previewChoice(Math.floor((initial-1)/20)===index?initial:index*20+1);
  };
  numbers.onclick=e=>previewChoice(Number(e.target.dataset.number));
  $('startCancel').onclick=()=>{
    picker.open=false;
    picker.querySelector('summary').focus();
  };
  // Only a direct user action opens the package. Never forward a URL fragment
  // or a storage event to Android. The widget confirms via its calendar link.
  function pairKey(){
    const linkKey='mychn.widget.pair.v1';
    let key=localStorage.getItem(linkKey);
    if(!/^[0-9a-f]{32}$/.test(key)){
      const random=crypto.getRandomValues(new Uint8Array(16));
      key=Array.from(random,x=>x.toString(16).padStart(2,'0')).join('');
      localStorage.setItem(linkKey,key);
    }
    return key;
  }
  function courseIntent(number,cursor,auto){
    const key=pairKey();
    const fallback=encodeURIComponent('https://peoplenhpark.github.io/MY_CHN/'+(cursor?'#speak/widget':'#widget'));
    const path=auto?'auto/'+auto+'/'+Date.now():cursor?'move/'+cursor.group+'/'+cursor.first+'/'+number+'/'+cursor.at:'start/'+number+'/'+Date.now();
    return 'intent://speaking/'+path+
      '#Intent;scheme=mychn-course;package=io.github.peoplenhpark.mychn.lockpreview;S.courseKey='+key+
      ';S.browser_fallback_url='+fallback+';end';
  }
  function configureAuto(enable){
    if(android())location.assign(courseIntent(null,null,enable?'on':'off'));
  }
  // This read-only request is made only from a foreground user gesture.
  // The widget supplies the number at launch, even if this tab has an old one.
  function resumeWidget(){
    if(!android())return;
    const fallback=encodeURIComponent('https://peoplenhpark.github.io/MY_CHN/#speak/widget');
    location.assign('intent://speaking/resume#Intent;scheme=mychn-course;package=io.github.peoplenhpark.mychn.lockpreview;S.browser_fallback_url='+fallback+';end');
  }
  $('resumePanel').hidden=!android();
  $('resumeWidget').onclick=resumeWidget;
  $('courseRows').onclick=e=>{
    if(!android()||!e.target.closest('#practiceFive'))return;
    e.preventDefault();
    speaking.practiceWidget();
    resumeWidget();
  };
  function moveWidget(cursor){
    if(!android())return;
    try{location.assign(courseIntent(cursor.number,cursor))}
    catch{$('storage').hidden=false}
  }
  $('startApply').onclick=()=>{
    if(!picker.open)return;
    if(!android()){
      if(widgetArchive.startHere(choice))openCalendar();
      return;
    }
    $('startHelp').hidden=false;
    try{location.assign(courseIntent(choice))}
    catch{$('storage').hidden=false}
  };
  function courseLine({item,number,stage},showStage=false,active=false){
    const length=item.zh.match(/\p{Script=Han}/gu).length;
    return '<a class="courseLine" href="#speak/'+item.id+'"'+(active?' aria-current="step"':'')+'>'+
      '<span class="courseNo">'+String(number).padStart(2,'0')+'</span><span class="courseText">'+
      '<strong lang="zh-CN" class="cn">'+esc(fiveDisplay(item,item.zh))+'</strong>'+
      '<span>'+esc(item.ko)+'</span><small>'+(active?'학습 중 · ':'')+(showStage?stage+'단계 · ':'')+'한자 '+length+'자 · 힌트 '+item.steps.length+'단계</small></span>'+
      '<span aria-hidden="true" class="courseArrow">›</span></a>';
  }
  const planCard=$('coursePlan'),calendar=$('courseCalendar'),agenda=$('courseAgenda');
  const shortDate=date=>date.slice(5).replace('-','.');
  const period=g=>g.start+'~'+g.finish+'일차';
  const dates=g=>g.from?shortDate(g.from)+'~'+shortDate(g.to):'';
  function planLabel(now){
    if(now?.source==='local')return '이 기기';
    if(now?.origin==='selection')return '위젯 자동 연동';
    if(now?.source==='estimate')return '위젯 예상';
    return now?.source==='manual'?'직접 맞춤':'현재 위젯';
  }
  let lastPlanKey='';
  function showCalendar(plan){
    const {groups,day,from,to,now,firstNumber}=plan;
    const item=widgetArchive.currentItem(now);
    const key=[from,to,day,firstNumber,now?.source,now?.origin,item?.id].join('/');
    if(key===lastPlanKey)return;
    lastPlanKey=key;
    const active=groups.find(g=>g.current);
    const heading=now?.source==='local'?'60일 학습 일정':now?'위젯 학습 일정':'60일 학습 순서';
    const tag=day?day+'일차 / 60일':now?'위젯에서 연결':'기본 순서';
    const span=day?from.replaceAll('-','.')+' ~ '+to.replaceAll('-','.'):'5문장씩 3일 · 총 20묶음';
    const summary=active?'<div class="planCurrent"><div><span>'+planLabel(now)+
      (day?' · '+active.order+'묶음 · '+now.day+'일차':'')+'</span><b>'+active.range+'</b>'+
      (item?'<span>현재 '+padded(fiveCourse.indexOf(item)+1)+'번 · '+(now.lessons.indexOf(item)+1)+' / 5</span>':'')+'</div>'+
      '<button type="button" class="soft" data-period="'+active.order+'">이 묶음 보기</button></div>':'';
    $('coursePlanHead').innerHTML='<div class="planTitle"><strong>'+heading+'</strong><span>'+tag+'</span></div>'+
      '<div class="planDates">'+String(firstNumber).padStart(2,'0')+'번 시작 · '+span+'</div>'+
      (day?'<div class="planTrack" aria-hidden="true">'+groups.map(g=>'<i class="'+(g.current?'today':g.finish<day?'past':'')+'"></i>').join('')+'</div>':'')+
      summary+(!day?'<p>아래에서 시작 번호를 고르면 오늘부터 60일 일정이 만들어져요. <button type="button" class="bare" id="matchDates">직접 날짜 맞추기</button></p>':'');
    if(!day&&now?.number){
      syncSet.value=String(now.number);
      syncDay.value='';
      $('courseSyncSave').disabled=true;
    }
    agenda.innerHTML='<p>묶음을 누르면 해당 다섯 문장으로 이동해요. 복습 일정은 그대로 유지돼요.</p>'+
      groups.map(g=>'<button type="button" data-period="'+g.order+'"'+(g.current?' aria-current="true"':'')+'>'+
        '<span class="planOrder">'+String(g.order).padStart(2,'0')+'</span>'+
        '<span><b>'+g.range+'</b><small>'+period(g)+'</small></span>'+
        '<span class="planDate">'+(g.current?'<em>'+(day?'오늘':'현재')+'</em>':'')+dates(g)+'</span>'+
        '<span aria-hidden="true">›</span></button>').join('');
  }
  function openCalendar(){
    picker.open=false;
    // Opening a schedule must not write a possibly stale snapshot of another tab's grades.
    openCourse('',undefined,false);
    calendar.open=true;
    planCard.scrollIntoView({block:'start'});
    calendar.querySelector('summary').focus({preventScroll:true});
  }
  planCard.onclick=e=>{
    if(e.target.closest('#matchDates')){
      calendar.open=false;
      sync.open=true;
      sync.scrollIntoView({block:'center'});
      syncSet.focus({preventScroll:true});
      return;
    }
    const selected=e.target.closest('button[data-period]');
    if(!selected)return;
    selectedStage=0;
    search.value='';
    bundle.value=selected.dataset.period;
    calendar.open=false;
    showCourse();
    bundle.focus({preventScroll:true});
    bundle.scrollIntoView({block:'center'});
  };
  function showCourse(){
    const all=entries(),term=simple(search.value);
    const plan=widgetArchive.coursePlan(),{groups,now}=plan;
    const currentItem=widgetArchive.currentItem(now);
    if(!stages.innerHTML){
      stages.innerHTML=['전체',...fiveStages.map((_,i)=>(i+1)+'단계')].map((name,i)=>
        '<button data-stage="'+i+'" aria-controls="courseRows">'+name+'</button>').join('');
    }
    for(const button of stages.children)button.setAttribute('aria-pressed',Number(button.dataset.stage)===selectedStage);
    if(bundle.options.length===1){
      for(const g of groups)bundle.add(new Option('',g.order));
      for(const r of all)syncSet.add(new Option(String(r.number).padStart(2,'0')+'번부터 · '+r.stage+'단계',r.number));
    }
    showCalendar(plan);
    if(bundle.dataset&&bundle.dataset.start!==String(plan.firstNumber)){
      bundle.dataset.start=String(plan.firstNumber);
      bundle.value='';
    }
    for(const g of groups){
      bundle.options[g.order].text=(g.current?planLabel(now)+' · ':'')+g.order+'묶음 · '+(now?g.range:g.lessons[0].topic);
    }
    sync.hidden=now?.source==='widget'||now?.source==='local';
    if(sync.hidden)sync.open=false;
    txt('courseSyncTitle',now?'위젯 묶음 다시 맞추기':'위젯 5문장 맞추기');
    const set=Number(bundle.value);
    const shownStages=new Set();
    let html='',count=0;
    for(const g of groups){
      if(set&&set!==g.order)continue;
      const matches=g.lessons.map(item=>all[fiveCourse.indexOf(item)])
        .filter(r=>(!selectedStage||r.stage===selectedStage)&&matchesCourse(r,term));
      if(!matches.length)continue;
      count+=matches.length;
      for(const {stage} of matches){
        if(shownStages.has(stage))continue;
        shownStages.add(stage);
        html+=speakingGuide(stage,!!now);
      }
      const lines=matches.map(r=>courseLine(r,!!now,g.current&&r.item===currentItem)).join('');
      const timing=period(g)+(g.from?' · '+dates(g):'');
      if(g.current){
        const status=now.source==='tap'?'오늘 위젯에서 연결':dates(g)+' · '+now.day+'일차';
        html+='<section class="courseNow" aria-labelledby="courseNowHeading">'+
          '<h4 class="courseSet" id="courseNowHeading"><span>'+planLabel(now)+'</span><small>'+status+'</small></h4>'+
          '<div class="courseNowTools"><span>'+g.order+'묶음 · '+g.range+' · '+period(g)+'</span>'+
          '<a href="#speak/widget" id="practiceFive">'+(currentItem?padded(fiveCourse.indexOf(currentItem)+1)+'번 이어서':'5문장 연습')+' ›</a></div>'+lines+'</section>';
      }else{
        html+='<h4 class="courseSet"><span>'+g.order+'묶음</span>'+(now?g.range:esc(matches[0].item.topic))+
          '<small>'+timing+'</small></h4>'+lines;
      }
    }
    txt('courseCount',count+' / '+all.length);
    $('courseClear').disabled=!(search.value||set||selectedStage);
    $('courseRows').innerHTML=html||'<p class="empty">맞는 문장이 없어요. 검색어나 묶음을 바꿔 보세요.</p>';
  }
  function openCourse(q,id,saveTab=true){
    if(q!==undefined){search.value=q;bundle.value='';selectedStage=0}
    if(id&&!$('courseRows').querySelector('a[href="#speak/'+id+'"]')){
      search.value=bundle.value='';selectedStage=0;
    }
    shelf('speakingList');
    if(current!=='library'){goTab('library');if(saveTab)save()}
    if(id){
      const link=$('courseRows').querySelector('a[href="#speak/'+id+'"]');
      if(link){link.focus({preventScroll:true});link.scrollIntoView({block:'center'})}
    }else window.scrollTo(0,0);
  }
  stages.onclick=e=>{
    const stage=e.target.dataset.stage;
    if(stage===undefined)return;
    selectedStage=Number(stage);
    bundle.value='';
    showCourse();
  };
  search.oninput=showCourse;
  bundle.onchange=()=>{
    selectedStage=0;
    showCourse();
  };
  $('courseClear').onclick=()=>{selectedStage=0;search.value=bundle.value='';showCourse()};

  function anchor(url,label,cls,segment){
    return '<a class="'+cls+'" href="'+esc(segment?.url||url)+'" target="_blank" rel="noopener noreferrer">'+esc(label)+'&nbsp;<span aria-hidden="true">↗</span>'+(segment?.detail||'')+'</a>';
  }
  function golfCaption(item){
    // Shorten only built-in descriptions. Keep learner notes and the original
    // resource records intact for management, exports and backup merging.
    const original=shelfDefaults.find(v=>v.category==='골프'&&videoKey(v.url)===videoKey(item.url));
    if(!original||item.note!==original.note)return item.note;
    const credit=item.note.split(' · ').slice(0,2).join(' · ');
    return item.note.includes('AI 음성')?credit+' · AI 음성의 성조가 일부 부정확할 수 있어요.':credit;
  }
  function renderRow(row,related,byStage,segment){
    const {item,i,kind,category,tab,sound,extra}=row;
    if(kind==='speaking'){
      return '<li class="resourceRow"><div class="resourceInfo"><span class="resourceType">말하기</span>'+
        '<strong class="resourceTitle">말하기 100문장</strong><p class="resourceNote">5단계 · 5문장씩 20묶음 · 60일 과정</p></div>'+
        '<div class="resourceActions"><button class="resourceLesson" data-course>목록 보기 ›</button></div></li>';
    }
    const mine=kind==='home',title=mine?item.zh:videoHeading(item,segment);
    const note=mine?[item.py,item.ko,item.cue].filter(Boolean).join(' · '):kind==='golf'?golfCaption(item):item.note;
    const entry=(kind==='videos'||kind==='culture')&&videoEntry(item);
    const label=kind==='sites'?'사이트':mine?'내 문장':'영상';
    const topic=related||(entry&&byStage)?'':'<span class="resourceTopic">'+esc(category)+'</span>';
    const badge=entry&&byStage?'<span class="pronNo" data-type="'+kind+'">'+entry.number+(segment?.suffix||'')+'</span>':
      '<span class="resourceType" data-type="'+kind+'">'+label+(entry?' '+entry.number:'')+'</span>';
    const open=tab&&!related?'<button class="resourceLesson" data-go="'+tab+'" data-sound="'+(sound||'')+'">'+
      subjects[tab].replace(' 편','')+(sound?' '+sound:'')+' 연습 ›</button>':'';
    const manage=related?'':'<button class="resourceEdit" data-kind="'+kind+'" data-row="'+i+'" aria-label="'+esc(title)+' 관리">관리</button>';
    const other=extra&&!related?anchor(extra,tab?'원본 듣기':'추천 영상','resourceExtra'):'';
    const heading=mine?'<strong lang="zh-CN" class="resourceTitle">'+esc(title)+'</strong>':anchor(item.url,title,'resourceTitle',segment);
    return '<li class="resourceRow">'+
      '<div class="resourceInfo"><div class="resourceMeta">'+badge+topic+'</div>'+
      heading+(note?'<p class="resourceNote">'+esc(note)+'</p>':'')+(segment?.review||'')+'</div>'+
      (related?'':'<div class="resourceActions">'+other+open+manage+'</div>')+
      (row.words?golfWordList(row.words):'')+'</li>';
  }
  function resourceList(items,related,course){
    const renderList=(group,segment)=>group.length?'<ol class="resourceList">'+group.map(r=>renderRow(r,related,!!course,segment)).join('')+'</ol>':'';
    return course?courseSections(course,items,r=>r.kind==='videos'||r.kind==='culture'?r.item:null,renderList):renderList(items);
  }
  function showGolf(){
    const all=libraryRows('골프');
    const clips=all.filter(r=>r.kind==='golf'),channels=all.filter(r=>r.kind==='sites');
    txt('golfCount',clips.length+'편');
    $('golfList').innerHTML=resourceList(clips,false)||'<p class="guide">골프 영상을 추가해 주세요.</p>';
    $('golfSources').hidden=!channels.length;
    txt('golfSiteCount',channels.length+'개');
    $('golfSites').innerHTML=resourceList(channels,false);
  }
  function courseTerm(){
    const q=simple(query.value);
    return q&&simple('말하기 100문장').includes(q)&&!/^\d+$/.test(q)?'':q;
  }
  function render(){
    const terms=query.value.trim().split(/\s+/).map(norm);
    const matched=rows.filter(r=>{
      if(kind.value&&r.kind!==kind.value||category.value&&r.category!==category.value||status.value&&linkType(r)!==status.value)return false;
      if(!terms[0])return true;
      if(r.kind==='speaking'){
        const q=courseTerm();
        return !q||entries().some(row=>matchesCourse(row,q));
      }
      const x=r.item;
      const words=r.words?.flatMap(([zh,py,ko])=>[zh,py,simple(py),ko]).join(' ');
      const value=norm([x.name,x.note,x.url,x.zh,x.py,x.ko,x.cue,types[r.kind],r.category,words].join(' '));
      return terms.every(term=>value.includes(term));
    });
    const filtered=matched.length!==rows.length;
    txt('allCount',filtered?matched.length+' / '+rows.length:rows.length+'건');
    $('allEmpty').hidden=!!matched.length;
    const unfiltered=!(kind.value||category.value||status.value||query.value);
    for(const [id,subject] of shortcuts){
      $(id).hidden=!unfiltered||!rows.some(r=>r.kind==='videos'&&r.category===subject&&videoEntry(r.item));
    }
    const showShortcuts=shortcuts.some(([id])=>!$(id).hidden);
    $('courseShortcuts').hidden=!showShortcuts;
    $('clearLibrary').hidden=showShortcuts;
    $('clearLibrary').disabled=unfiltered;
    const subject=category.value||(kind.value==='culture'?'문화':'');
    $('allRows').innerHTML=resourceList(matched,false,videoCourses.get(subject));
  }
  function choicesFor(select,title,options){
    const before=select.value;
    select.replaceChildren(new Option(title,''));
    for(const [key,label] of options)select.add(new Option(label,key));
    if([...select.options].some(o=>o.value===before))select.value=before;
  }
  function showAll(){
    rows=libraryRows();
    // Index the built-in collection once, outside personal notes and editable resources.
    rows.push({kind:'speaking',category:'말하기',tab:'speaking'});
    const names=new Set(rows.map(r=>r.category));
    choicesFor(kind,'종류 전체',Object.entries(types));
    choicesFor(category,'분류 전체',[...names].map(name=>[name,name]));
    choicesFor(status,'연결 전체',Object.entries(statuses));
    render();
  }
  function reset(){
    kind.value=category.value=status.value=query.value='';
  }
  function showRelated(tab){
    const subject=subjects[tab];
    const matches=subject?libraryRows(subject):[];
    $('related').hidden=!matches.length;
    $('related').classList.toggle('listenWidth',tab==='listening');
    txt('relatedCount',matches.length+'건');
    const course=videoCourses.get(subject);
    if(course)$(tab).querySelector('.videoJump').hidden=!matches.some(r=>r.kind==='videos'&&videoEntry(r.item));
    $('relatedRows').innerHTML=resourceList(matches,true,course);
  }
  $('relatedOpen').onclick=()=>{
    const subject=subjects[current];
    reset();
    shelf('libraryAll');
    goTab('library');
    category.value=subject;
    render();
    save();
  };
  $('golfAdd').onclick=()=>editSite(-1,true,'골프');
  $('allRows').onclick=$('golfList').onclick=$('golfSites').onclick=e=>{
    const button=e.target.closest('button');
    if(!button)return;
    if(button.hasAttribute('data-course'))return openCourse(courseTerm()?query.value:'');
    const {go,sound,kind,row}=button.dataset;
    if(go){
      if(sound)selectSound(sound);
      goTab(go);save();
    }else if(kind==='home')openEditor(data[+row]);
    else editSite(+row,kind!=='sites');
  };
  $('editor').addEventListener('close',()=>{
    if(current==='library'&&!$('libraryAll').hidden)showAll();
  });
  for(const [id,subject] of shortcuts){
    $(id).onclick=()=>{
      category.value=subject;
      render();
      jumpToSection($('libraryAll'));
    };
  }
  $('clearLibrary').onclick=()=>{
    const previous=category.value;
    reset();render();
    const available=shortcuts.filter(([id])=>!$(id).hidden);
    const target=available.find(([,subject])=>subject===previous)||available[0];
    if(target)$(target[0]).focus({preventScroll:true});
  };
  query.oninput=kind.onchange=category.onchange=status.onchange=render;
  return {showAll,showGolf,showRelated,showCourse,openCourse,openCalendar,moveWidget,resumeWidget,configureAuto};
})();
