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
    rows.push({item,i,category:name,kind:name==='문화'?'culture':'videos',tab:lesson?.[3],sound:lesson?.[4]});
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
  const types={speaking:'말하기',videos:'추천 영상',sites:'추천 사이트',culture:'문화',home:'내 문장'};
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
    selectedStage=0;
    search.value=bundle.value='';
    showCourse();
  };
  function courseLine({item,number}){
    const length=item.zh.match(/\p{Script=Han}/gu).length;
    return '<a class="courseLine" href="#speak/'+item.id+'">'+
      '<span class="courseNo">'+String(number).padStart(2,'0')+'</span><span class="courseText">'+
      '<strong lang="zh-CN" class="cn">'+esc(fiveDisplay(item,item.zh))+'</strong>'+
      '<span>'+esc(item.ko)+'</span><small>한자 '+length+'자 · 힌트 '+item.steps.length+'단계</small></span>'+
      '<span aria-hidden="true" class="courseArrow">›</span></a>';
  }
  function showCourse(){
    const all=entries(),term=simple(search.value),set=Number(bundle.value);
    const now=widgetArchive.currentCourse();
    const label=now?.source==='estimate'?'위젯 예상':'현재 위젯';
    if(!stages.innerHTML){
      stages.innerHTML=['전체',...fiveStages.map((_,i)=>(i+1)+'단계')].map((name,i)=>
        '<button data-stage="'+i+'" aria-controls="courseRows">'+name+'</button>').join('');
    }
    for(const button of stages.children)button.setAttribute('aria-pressed',Number(button.dataset.stage)===selectedStage);
    if(bundle.options.length===1){
      for(const r of all)if((r.number-1)%5===0){
        const title=r.set+'묶음 · '+r.item.topic;
        bundle.add(new Option(title,r.set));
      }
      for(const r of all)syncSet.add(new Option(String(r.number).padStart(2,'0')+'번부터 · '+r.stage+'단계',r.number));
    }
    for(let i=1;i<bundle.options.length;i++){
      bundle.options[i].text=(i===now?.set?label+' · ':'')+i+'묶음 · '+all[(i-1)*5].item.topic;
    }
    sync.hidden=now?.source==='widget';
    if(sync.hidden)sync.open=false;
    txt('courseSyncTitle',now?'위젯 묶음 다시 맞추기':'위젯 5문장 맞추기');
    const matches=all.filter(r=>(!selectedStage||r.stage===selectedStage)&&(!set||r.set===set)&&matchesCourse(r,term));
    txt('courseCount',matches.length+' / '+all.length);
    $('courseClear').disabled=!(search.value||set||selectedStage);
    // Move matching rows to the top without changing the course, grades or link IDs.
    const pinned=now?now.lessons.map(item=>matches.find(r=>r.item===item)).filter(Boolean):[];
    let html='',guidedStage=0;
    if(pinned.length){
      const mmdd=date=>date.slice(5).replace('-','.');
      const timing=now.source==='tap'?'오늘 위젯에서 연결':mmdd(now.from)+'~'+mmdd(now.to)+' · '+now.day+'일차';
      const stage=pinned[0].stage;
      if(selectedStage||!matches.some(r=>r.stage===stage&&!pinned.includes(r))){
        guidedStage=stage;
        html+=speakingGuide(stage);
      }
      html+='<section class="courseNow" aria-labelledby="courseNowHeading">'+
        '<h4 class="courseSet" id="courseNowHeading"><span>'+label+'</span><small>'+timing+'</small></h4>'+
        '<div class="courseNowTools"><span>'+(now.set?stage+'단계 · '+now.set+'묶음 · '+esc(pinned[0].item.topic):'위젯 '+now.range)+'</span>'+
        '<a href="#speak/widget" id="practiceFive">5문장 연습 ›</a></div>'+
        pinned.map(courseLine).join('')+'</section>';
    }
    let last=0,lastStage=0;
    for(const r of matches){
      if(pinned.includes(r))continue;
      if(r.stage!==lastStage){
        lastStage=r.stage;
        if(lastStage!==guidedStage)html+=speakingGuide(lastStage);
      }
      if(r.set!==last){
        last=r.set;
        html+='<h4 class="courseSet"><span>'+last+'묶음</span>'+esc(r.item.topic)+
          '<small>'+(last*3-2)+'~'+last*3+'일차</small></h4>';
      }
      html+=courseLine(r);
    }
    $('courseRows').innerHTML=html||'<p class="empty">맞는 문장이 없어요. 검색어나 묶음을 바꿔 보세요.</p>';
  }
  function openCourse(q,id){
    if(q!==undefined){search.value=q;bundle.value='';selectedStage=0}
    if(id&&!$('courseRows').querySelector('a[href="#speak/'+id+'"]')){
      search.value=bundle.value='';selectedStage=0;
    }
    shelf('speakingList');
    if(current!=='library'){goTab('library');save()}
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
    if(bundle.value)selectedStage=Math.ceil(Number(bundle.value)/4);
    else selectedStage=0;
    showCourse();
  };
  $('courseClear').onclick=()=>{selectedStage=0;search.value=bundle.value='';showCourse()};

  function anchor(url,label,cls,segment){
    return '<a class="'+cls+'" href="'+esc(segment?.url||url)+'" target="_blank" rel="noopener noreferrer">'+esc(label)+'&nbsp;<span aria-hidden="true">↗</span>'+(segment?.detail||'')+'</a>';
  }
  function renderRow(row,related,byStage,segment){
    const {item,i,kind,category,tab,sound,extra}=row;
    if(kind==='speaking'){
      return '<li class="resourceRow"><div class="resourceInfo"><span class="resourceType">말하기</span>'+
        '<strong class="resourceTitle">말하기 100문장</strong><p class="resourceNote">5단계 · 5문장씩 20묶음 · 60일 과정</p></div>'+
        '<div class="resourceActions"><button class="resourceLesson" data-course>목록 보기 ›</button></div></li>';
    }
    const mine=kind==='home',title=mine?item.zh:videoHeading(item,segment);
    const note=mine?[item.py,item.ko,item.cue].filter(Boolean).join(' · '):item.note;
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
      (related?'':'<div class="resourceActions">'+other+open+manage+'</div>')+'</li>';
  }
  function resourceList(items,related,course){
    const renderList=(group,segment)=>group.length?'<ol class="resourceList">'+group.map(r=>renderRow(r,related,!!course,segment)).join('')+'</ol>':'';
    return course?courseSections(course,items,r=>r.kind==='videos'||r.kind==='culture'?r.item:null,renderList):renderList(items);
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
      const value=norm([x.name,x.note,x.url,x.zh,x.py,x.ko,x.cue,types[r.kind],r.category].join(' '));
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
  $('allRows').onclick=e=>{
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
  return {showAll,showRelated,showCourse,openCourse};
})();
