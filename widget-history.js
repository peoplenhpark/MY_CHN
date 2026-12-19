'use strict';
// The widget passes a local start day and five built-in lesson indices, never grades.
const widgetArchive=(()=>{
  const key='mychn.widget.v1';
  const lesson=n=>n>=55?fiveLessons[n-55]:n<25?dayRows.find(r=>r.id===n+1):sentences.find(r=>r.id===n-24);
  const route=n=>n>=55?'speak/'+(n-54):n<25?'listen/daily/'+(n+1):'listen/syntax/'+(n-24);
  const date=day=>new Date(day*86400000).toISOString().slice(0,10);
  function valid(row){
    if(typeof row!=='string'||!/^[1-9]\d{0,4}(?:-(?:0|[1-9]\d{0,2})){5}$/.test(row))return false;
    const [,a,b,c,d,e]=row.split('-').map(Number);
    if(a>=55){
      // Build 22 links and history still refer to the original six sets.
      if(a<=80&&(a-55)%5===0&&b===a+1&&c===a+2&&d===a+3&&e===a+4)return true;
      const offset=fiveCourse.indexOf(lesson(a));
      return offset>=0&&offset%5===0&&[a,b,c,d,e].every((id,i)=>lesson(id)===fiveCourse[offset+i]);
    }
    return a<b&&b<c&&c<25&&Math.floor(a/5)===Math.floor(c/5)&&
      d>=25&&d<55&&e>=25&&e<55&&d!==e&&lesson(d)?.kind===lesson(e)?.kind;
  }
  const clean=values=>Array.isArray(values)?[...new Set(values.filter(valid))]:[];
  function normalize(sets,stars){
    const rows=clean(sets).sort((a,b)=>parseInt(b,10)-parseInt(a,10));
    const seen=new Set(rows.flatMap(s=>s.split('-').slice(1).map(Number)));
    return {sets:rows,stars:[...new Set(Array.isArray(stars)?stars.filter(n=>seen.has(n)):[])]};
  }
  function read(){
    try{
      const data=JSON.parse(localStorage.getItem(key)||'{}');
      return normalize(data.sets,data.stars);
    }catch{
      $('storage').hidden=false;
      return {sets:[],stars:[]};
    }
  }
  function saveLog(data){
    try{localStorage.setItem(key,JSON.stringify(data));return true}
    catch{$('storage').hidden=false;return false}
  }
  function merge(incoming){
    if(!Array.isArray(incoming?.sets))return 0;
    const old=read();
    const stars=Array.isArray(incoming.stars)?incoming.stars:[];
    const next=normalize(old.sets.concat(incoming.sets),old.stars.concat(stars));
    if(next.sets.length===old.sets.length&&next.stars.length===old.stars.length)return 0;
    return saveLog(next)?next.sets.length-old.sets.length:-1;
  }
  function receive(payload){
    const sets=payload.split('.');
    if(sets.length>60||!sets.every(valid))return '위젯 기록 형식을 확인해 주세요.';
    const added=merge({sets});
    if(added<0)return '저장 공간을 확인하고 위젯에서 다시 보내 주세요.';
    return added?'새 묶음 '+added+'개를 저장했어요.':'모두 저장된 묶음이에요.';
  }
  let limit=8;
  const favorites=()=>$('widgetStars').getAttribute('aria-pressed')==='true';
  function article(n,star){
    const r=lesson(n);
    return '<article><span class="cn" lang="zh-CN">'+esc(r.zh)+'</span>'+
      '<div class="pinyin">'+esc(r.py)+'</div>'+esc(r.ko)+
      '<div class="spread"><a href="#'+route(n)+'">'+(n<55?'다시 듣기':fiveCourse.includes(r)?'말하기 복습':'과거 기록 보기')+' ›</a>'+
      '<button class="widgetStar" data-star="'+n+'" aria-pressed="'+star+'">'+
      (star?'★':'☆')+' 즐겨찾기</button></div></article>';
  }
  function show(message='',keepOpen=false){
    const {sets,stars}=read(),today=localDay(),ids=new Set();
    const expanded=new Set([...$('widgetRows').querySelectorAll('details[open]')].map(el=>el.dataset.set));
    const q=$('widgetSearch').value.trim().toLowerCase();
    const groups=[];
    for(const s of sets){
      const [day,...all]=s.split('-').map(Number);
      all.forEach(n=>ids.add(n));
      const period=date(day)+' ~ '+date(day+2);
      const matchDate=[0,1,2].some(i=>date(day+i).includes(q));
      const rows=all.filter(n=>{
        if(favorites()&&!stars.includes(n))return false;
        const r=lesson(n);
        return matchDate||[r.zh,r.py,r.ko].some(v=>v.toLowerCase().includes(q));
      });
      if(!rows.length)continue;
      const current=date(day)<=today&&today<=date(day+2);
      groups.push({s,period,current,rows});
    }
    txt('widgetCount',sets.length+'묶음 · '+ids.size+'문장');
    txt('widgetStatus',message||(sets.length?'3일마다 고른 다섯 문장입니다. 전체 문장 수는 중복을 제외합니다.':
      '위젯에서 MY CHN을 열거나 위젯 앱에서 ‘기록 보내기’를 누르면 다섯 문장이 날짜별로 쌓여요.'));
    $('widgetFilter').hidden=!sets.length;
    $('widgetMore').hidden=groups.length<=limit;
    $('widgetRows').innerHTML=groups.slice(0,limit).map(({s,period,current,rows},i)=>{
      const open=keepOpen?expanded.has(s):i===0||!!q||favorites();
      return '<details data-set="'+s+'"'+(open?' open':'')+'><summary>'+period+
        '<span>'+(current?'진행 중 · ':'')+rows.length+'문장</span></summary>'+
        rows.map(n=>article(n,stars.includes(n))).join('')+'</details>';
    }).join('')||(sets.length?'<p>조건에 맞는 문장이 없어요.</p>':'');
  }
  $('widgetSearch').oninput=()=>{limit=8;show()};
  $('widgetStars').onclick=()=>{
    $('widgetStars').setAttribute('aria-pressed',String(!favorites()));
    limit=8;show();
  };
  $('widgetMore').onclick=()=>{limit+=8;show('',true)};
  $('widgetRows').onclick=e=>{
    const button=e.target.closest('[data-star]');
    if(!button)return;
    const log=read(),id=Number(button.dataset.star);
    const add=!log.stars.includes(id);
    log.stars=add?log.stars.concat(id):log.stars.filter(n=>n!==id);
    if(!saveLog(log))return;
    if(favorites())return show('',true);
    for(const el of $('widgetRows').querySelectorAll('[data-star="'+id+'"]')){
      el.setAttribute('aria-pressed',String(add));
      el.textContent=(add?'★':'☆')+' 즐겨찾기';
    }
  };
  window.addEventListener('storage',e=>{
    if(e.key===key&&!$('widgetLog').hidden)show('',true);
  });
  return {read,merge,receive,show};
})();
