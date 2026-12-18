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

const libraryViews=(()=>{
  const subjects={sounds:'발음 편',syntax:'어순 편',listening:'듣기',daily:'일상 편',drama:'중드 편'};
  const types={videos:'추천 영상',sites:'추천 사이트',culture:'문화',home:'내 문장'};
  const statuses={linked:'탭 연결',external:'원본만',personal:'내 문장'};
  const kind=$('allKind'),category=$('allCategory'),status=$('allLink'),query=$('allQuery');
  const linkType=r=>r.kind==='home'?'personal':r.tab?'linked':'external';
  const norm=s=>s.normalize('NFKC').toLowerCase().replace(/\s+/g,'');
  let rows=[];

  function anchor(url,label,cls){
    return '<a class="'+cls+'" href="'+esc(url)+'" target="_blank" rel="noopener noreferrer">'+esc(label)+' <span aria-hidden="true">↗</span></a>';
  }
  function renderRow(row,related){
    const {item,i,kind,category,tab,sound,extra}=row;
    const mine=kind==='home',title=mine?item.zh:item.name;
    const note=mine?[item.py,item.ko,item.cue].filter(Boolean).join(' · '):item.note;
    const label=kind==='sites'?'사이트':mine?'내 문장':'영상';
    const topic=related?'':'<span class="resourceTopic">'+esc(category)+'</span>';
    const open=tab&&!related?'<button class="resourceLesson" data-go="'+tab+'" data-sound="'+(sound||'')+'">'+
      subjects[tab].replace(' 편','')+(sound?' '+sound:'')+' 연습 ›</button>':'';
    const manage=related?'':'<button class="resourceEdit" data-kind="'+kind+'" data-row="'+i+'" aria-label="'+esc(title)+' 관리">관리</button>';
    const other=extra&&!related?anchor(extra,tab?'원본 듣기':'추천 영상','resourceExtra'):'';
    const heading=mine?'<strong lang="zh-CN" class="resourceTitle">'+esc(title)+'</strong>':anchor(item.url,title,'resourceTitle');
    return '<li class="resourceRow">'+
      '<div class="resourceInfo"><div class="resourceMeta"><span class="resourceType" data-type="'+kind+'">'+label+'</span>'+topic+'</div>'+
      heading+(note?'<p class="resourceNote">'+esc(note)+'</p>':'')+'</div>'+
      (related?'':'<div class="resourceActions">'+other+open+manage+'</div>')+'</li>';
  }
  function render(){
    const terms=query.value.trim().split(/\s+/).map(norm);
    const matched=rows.filter(r=>{
      if(kind.value&&r.kind!==kind.value||category.value&&r.category!==category.value||status.value&&linkType(r)!==status.value)return false;
      if(!terms[0])return true;
      const x=r.item;
      const value=norm([x.name,x.note,x.url,x.zh,x.py,x.ko,x.cue,types[r.kind],r.category].join(' '));
      return terms.every(term=>value.includes(term));
    });
    const filtered=matched.length!==rows.length;
    txt('allCount',filtered?matched.length+' / '+rows.length:rows.length+'건');
    $('allEmpty').hidden=!!matched.length;
    $('clearLibrary').disabled=!(kind.value||category.value||status.value||query.value);
    $('allRows').innerHTML=matched.map(r=>renderRow(r,false)).join('');
  }
  function choicesFor(select,title,options){
    const before=select.value;
    select.replaceChildren(new Option(title,''));
    for(const [key,label] of options)select.add(new Option(label,key));
    if([...select.options].some(o=>o.value===before))select.value=before;
  }
  function showAll(){
    rows=libraryRows();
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
    $('relatedRows').innerHTML=matches.map(r=>renderRow(r,true)).join('');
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
  $('clearLibrary').onclick=()=>{reset();render()};
  query.oninput=kind.onchange=category.onchange=status.onchange=render;
  return {showAll,showRelated};
})();
