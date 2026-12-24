'use strict';
// The widget passes a local start day and five built-in lesson indices, never grades.
const widgetArchive=(()=>{
  const key='mychn.widget.v1';
  const lesson=n=>n>=55?fiveLessons[n-55]:n<25?dayRows.find(r=>r.id===n+1):sentences.find(r=>r.id===n-24);
  const route=n=>n>=55?'speak/'+(n-54):n<25?'listen/daily/'+(n+1):'listen/syntax/'+(n-24);
  const date=day=>new Date(day*86400000).toISOString().slice(0,10);
  // Android LocalDate.toEpochDay counts local calendar days, independent of DST.
  const todayIndex=()=>Date.parse(localDay()+'T00:00:00Z')/86400000;
  const scheduleKey='mychn.widget.schedule.v1';
  // A widget block may start on any display number. Stored IDs never change.
  function block(number){
    const offset=number-1;
    const lessons=Array.from({length:5},(_,i)=>fiveCourse[(offset+i)%fiveCourse.length]);
    const pad=n=>String(n).padStart(2,'0');
    const end=number+4;
    const range=end<=fiveCourse.length?pad(number)+'~'+pad(end)+'번':
      (number===fiveCourse.length?pad(number):pad(number)+'~'+fiveCourse.length)+'번 · '+
      (end-fiveCourse.length===1?'01':'01~'+pad(end-fiveCourse.length))+'번';
    return {number,range,lessons,set:offset%5===0?offset/5+1:null};
  }
  function activeStart(ids){
    if(ids.length!==5)return 0;
    const offset=fiveCourse.indexOf(lesson(ids[0]));
    if(offset>=0&&ids.every((n,i)=>lesson(n)===fiveCourse[(offset+i)%fiveCourse.length]))return offset+1;
    // Build 34 could start anywhere. Keep the old history intact but project
    // its complete, ordered window to the same number in the new course.
    const old=fivePreviousIds.indexOf(ids[0]-54);
    if(old<0||!ids.every((n,i)=>n===54+fivePreviousIds[(old+i)%fivePreviousIds.length]))return 0;
    return old+1;
  }
  // Only an explicit start sets the anchor. A new assignment, backup or
  // stale tap cannot restart the clock.
  const selectionKey='mychn.widget.selection.v1';
  let unsaved=null;
  function validSelection(s,today){
    return Number.isInteger(s?.number)&&s.number>=1&&s.number<=fiveCourse.length&&
      Number.isInteger(s.start)&&s.start>0&&s.start<=today&&Number.isSafeInteger(s.rev)&&
      // The widget uses a local epoch day and a UTC timestamp (UTC−12 to UTC+14).
      s.rev>=s.start*86400000-14*3600000&&s.rev<(s.start+1)*86400000+12*3600000;
  }
  function selection(today){
    let saved;
    try{saved=JSON.parse(localStorage.getItem(selectionKey))}catch{}
    if(validSelection(unsaved,today)&&(!validSelection(saved,today)||unsaved.rev>saved.rev))return unsaved;
    return validSelection(saved,today)?saved:null;
  }
  function startHere(number){
    return syncStart(number,todayIndex(),Date.now(),null,true);
  }
  function syncStart(number,start,rev,item,local=false){
    const today=todayIndex(),next={number,start,rev};
    if(local)next.local=true;
    if(!validSelection(next,today)||rev>Date.now()+60000)return false;
    if(item&&!advance(number,start,today,'selection').lessons.includes(item))return false;
    const previous=selection(today);
    if(previous&&rev<=previous.rev)return rev===previous.rev&&number===previous.number&&start===previous.start;
    try{
      localStorage.setItem(selectionKey,JSON.stringify(next));
      unsaved=null;
    }catch{unsaved=next;$('storage').hidden=false}
    rememberTap(null);
    return true;
  }
  // The cursor belongs to one dated five-sentence block. A position update is
  // independent of the 60-day anchor, widget archive and the review database.
  const cursorKey='mychn.widget.cursor.v1';
  function validCursor(c,today){
    return Number.isInteger(c?.group)&&c.group>=1&&c.group<=fiveCourse.length&&
      Number.isInteger(c.number)&&c.number>=1&&c.number<=fiveCourse.length&&
      (c.number-c.group+fiveCourse.length)%fiveCourse.length<5&&
      Number.isInteger(c.first)&&c.first>0&&c.first<=today&&
      Number.isSafeInteger(c.at)&&c.at>=c.first*86400000-14*3600000&&
      c.at<(c.first+3)*86400000+12*3600000&&c.at<=Date.now()+60000;
  }
  function cursor(today){
    try{
      const c=JSON.parse(localStorage.getItem(cursorKey));
      if(validCursor(c,today))return c;
    }catch{}
    return null;
  }
  function currentItem(now=currentCourse()){
    if(!now?.day)return null;
    const today=todayIndex(),c=cursor(today);
    if(!c||c.first!==now.blockDay||c.group!==now.number||c.at<=(selection(today)?.rev||0))return null;
    return fiveCourse[c.number-1];
  }
  function saveCursor(c){
    try{localStorage.setItem(cursorKey,JSON.stringify(c));return true}
    catch{$('storage').hidden=false;return false}
  }
  function moveCursor(item,now){
    if(!now?.day||!now.lessons.includes(item))return;
    const today=todayIndex(),latest=cursor(today);
    const at=Math.max(Date.now(),(latest?.at||0)+1,(selection(today)?.rev||0)+1);
    const c={number:fiveCourse.indexOf(item)+1,group:now.number,first:now.blockDay,at};
    if(!validCursor(c,today)||today-c.first>=3)return;
    if(now.origin==='position'){c.widget=true;c.anchor=now.anchor}
    saveCursor(c);
    return c;
  }
  function receiveCursor(number,group,first,at,start,day,rev){
    const today=todayIndex(),c={number,group,first,at,widget:true};
    if(!validCursor(c,today)||today-first>=3||at<=(cursor(today)?.at||0))return false;
    const selected=selection(today);
    if(at<=(selected?.rev||0))return false;
    if(rev){
      if(!validSelection({number:start,start:day,rev},today)||rev>=at)return false;
      const expected=advance(start,day,today,'selection');
      if(expected.number!==group||expected.blockDay!==first||!syncStart(start,day,rev))return false;
    }else if(selected){
      const now=advance(selected.number,selected.start,today,'selection');
      if(now.number!==group||now.blockDay!==first)return false;
    }
    if(!selected&&!rev){
      const known=scheduledCourse(read(),today);
      if(known?.number===group&&known.blockDay===first)c.anchor=known.anchor;
    }
    rememberTap(null);
    return saveCursor(c);
  }
  // Older browser-only links may still need a manual date. Keep it out of history.
  function setSchedule(set,day){
    if(!Number.isInteger(set)||set<1||set>fiveCourse.length/5||![1,2,3].includes(day))return false;
    return setStart((set-1)*5+1,day);
  }
  function setStart(number,day){
    if(!Number.isInteger(number)||number<1||number>fiveCourse.length||![1,2,3].includes(day))return false;
    const ids=block(number).lessons.map(r=>r.id+54);
    try{
      const matched=todayIndex();
      localStorage.setItem(scheduleKey,JSON.stringify({matched,row:[matched-day+1,...ids].join('-')}));
      rememberTap(null);
      return true;
    }catch{return false}
  }
  // Legacy browser links may specify just the first display number.
  // Keep only a same-day selection for this tab. Never invent a three-day record.
  const tapKey='mychn.widget.tap.v1';
  let tapped=null;
  try{tapped=JSON.parse(sessionStorage.getItem(tapKey))}catch{}
  function rememberTap(item,number){
    tapped=item?{day:todayIndex(),id:item.id,number}:null;
    try{
      if(tapped)sessionStorage.setItem(tapKey,JSON.stringify(tapped));
      else sessionStorage.removeItem(tapKey);
    }catch{}
  }
  function currentCourse(archive=read()){
    const today=todayIndex();
    const schedule=scheduledCourse(archive,today);
    if(schedule?.origin==='selection'||tapped?.day!==today)return schedule;
    const index=fiveCourse.findIndex(r=>r.id===tapped.id);
    if(index<0)return schedule;
    let number=tapped.number;
    if(!Number.isInteger(number)||number<1||number>fiveCourse.length||!block(number).lessons.includes(fiveCourse[index])){
      number=schedule?.lessons.includes(fiveCourse[index])&&schedule.source!=='estimate'?schedule.number:index-index%5+1;
    }
    if(schedule?.number===number&&schedule.source!=='estimate')return schedule;
    return {...block(number),source:'tap'};
  }
  function scheduledCourse({sets,restart},today){
    const selected=selection(today);
    if(selected){
      const current=advance(selected.number,selected.start,today,'selection');
      if(selected.local===true)current.source='local';
      return current;
    }
    // Build 22 and 23 may have the same start date after an upgrade.
    // Require an exact match to all five IDs of a known course edition.
    let first,confirmed;
    for(const s of sets){
      const [start,...ids]=s.split('-').map(Number);
      if(start>today)continue;
      if(first===undefined)first=start;
      if(start!==first)break;
      const set=activeStart(ids);
      if(!set)continue;
      // The widget sends the selected set before earlier sets from the same day.
      if(s===restart){confirmed=set;break}
      if(confirmed&&confirmed!==set){confirmed=0;break}
      confirmed=set;
    }
    let source='widget';
    if(!confirmed||today-first>=3){
      let manual;
      try{manual=JSON.parse(localStorage.getItem(scheduleKey))}catch{}
      if(valid(manual?.row)&&Number.isInteger(manual.matched)&&manual.matched<=today&&
         // An earlier manual choice on restart day must not take over on day four.
         (first===undefined||manual.matched>first||(!confirmed&&manual.matched===first))){
        const [start,...ids]=manual.row.split('-').map(Number);
        const set=activeStart(ids);
        if(set&&start<=manual.matched&&manual.matched-start<3){
          first=start;confirmed=set;source='manual';
        }
      }
    }
    const known=confirmed?advance(confirmed,first,today,source):null;
    // An upgraded widget can send a dated position before any start has been
    // selected. Keep an already matching schedule, including its earlier days.
    const c=cursor(today);
    if(c?.widget&&(!known||first<=c.first)){
      const active=advance(c.group,c.first,today,'position');
      if(!known||known.number!==active.number||known.blockDay!==active.blockDay){
        if(Number.isInteger(c.anchor)&&c.anchor>0&&c.anchor<=c.first&&(c.first-c.anchor)%3===0)active.anchor=c.anchor;
        return active;
      }
    }
    return known;
  }
  function advance(confirmed,first,today,origin){
    const periods=Math.floor((today-first)/3);
    const number=(confirmed-1+periods*5)%fiveCourse.length+1;
    const start=first+periods*3;
    return {...block(number),blockDay:start,day:today-start+1,from:date(start),to:date(start+2),anchor:first,origin,
      source:origin==='selection'||origin==='position'?'widget':periods?'estimate':origin};
  }
  // Reconstruct the selected sequence from dated assignments, without creating history.
  // An older row is part of this run only if its day AND first ID fit the same cadence.
  function coursePlan(archive=read()){
    const today=todayIndex();
    let now=currentCourse(archive);
    if(now?.source==='tap'){
      const known=scheduledCourse(archive,today);
      if(known?.number===now.number)now=known;
    }
    const length=fiveCourse.length/5,days=length*3;
    let firstNumber=now?.number||1,firstDay,day;
    if(now?.day){
      const currentDay=today-now.day+1;
      let anchor=currentDay;
      if(now.origin==='manual'||now.origin==='selection'||now.origin==='position'){
        anchor=now.anchor;
      }else{
        for(let i=0;i<archive.sets.length;i++){
          const row=archive.sets[i];
          const [start,...ids]=row.split('-').map(Number);
          if(start>currentDay)continue;
          const number=activeStart(ids),gap=currentDay-start;
          if(!number){
            // Older builds may have archived a retired set on the migration date.
            if(archive.sets[i+1]?.startsWith(start+'-'))continue;
            break;
          }
          if(gap%3||(number-1+gap/3*5)%fiveCourse.length+1!==now.number)break;
          anchor=start;
          // A re-selection on this date supersedes all earlier assignments.
          if(row===archive.restart||archive.sets[i+1]?.startsWith(start+'-'))break;
        }
      }
      day=(today-anchor)%days+1;
      firstDay=today-day+1;
      firstNumber=(now.number-1-Math.floor((day-1)/3)*5+fiveCourse.length)%fiveCourse.length+1;
    }
    const groups=Array.from({length},(_,i)=>{
      const number=(firstNumber-1+i*5)%fiveCourse.length+1;
      const start=i*3+1,finish=start+2;
      return {...block(number),order:i+1,start,finish,
        from:day?date(firstDay+start-1):'',to:day?date(firstDay+finish-1):'',
        current:!!now&&(day?day>=start&&day<=finish:i===0)};
    });
    return {now,firstNumber,day,groups,from:groups[0].from,to:groups[length-1].to};
  }
  function valid(row){
    if(typeof row!=='string'||!/^[1-9]\d{0,4}(?:-(?:0|[1-9]\d{0,2})){5}$/.test(row))return false;
    const [,a,b,c,d,e]=row.split('-').map(Number);
    if(a>=55){
      // Build 22 links and history still refer to the original six sets.
      if(a<=80&&(a-55)%5===0&&b===a+1&&c===a+2&&d===a+3&&e===a+4)return true;
      return !!activeStart([a,b,c,d,e]);
    }
    return a<b&&b<c&&c<25&&Math.floor(a/5)===Math.floor(c/5)&&
      d>=25&&d<55&&e>=25&&e<55&&d!==e&&lesson(d)?.kind===lesson(e)?.kind;
  }
  const clean=values=>Array.isArray(values)?[...new Set(values.filter(valid))]:[];
  function normalize(sets,stars,restart){
    const rows=clean(sets).sort((a,b)=>parseInt(b,10)-parseInt(a,10));
    const seen=new Set(rows.flatMap(s=>s.split('-').slice(1).map(Number)));
    const data={sets:rows,stars:[...new Set(Array.isArray(stars)?stars.filter(n=>seen.has(n)):[])]};
    if(rows.includes(restart)&&activeStart(restart.split('-').slice(1).map(Number))>0){
      data.restart=restart;
      // Keep the restart ahead of any other assignment on that date, including after restore.
      const i=rows.indexOf(restart),first=rows.findIndex(s=>parseInt(s,10)===parseInt(restart,10));
      if(i>first)rows.splice(first,0,rows.splice(i,1)[0]);
    }
    return data;
  }
  function read(){
    try{
      const data=JSON.parse(localStorage.getItem(key)||'{}');
      return normalize(data.sets,data.stars,data.restart);
    }catch{
      $('storage').hidden=false;
      return {sets:[],stars:[]};
    }
  }
  function saveLog(data){
    try{localStorage.setItem(key,JSON.stringify(data));return true}
    catch{$('storage').hidden=false;return false}
  }
  function merge(incoming,fromWidget=false){
    if(!Array.isArray(incoming?.sets))return 0;
    const old=read();
    const stars=Array.isArray(incoming.stars)?incoming.stars:[];
    const marker=incoming.restart&&normalize(incoming.sets,[],incoming.restart).restart;
    // A new selection can replace today's anchor even if both rows already exist.
    // Importing a backup for the same date must not undo a newer selection.
    const delta=parseInt(marker,10)-parseInt(old.restart,10);
    const restart=marker&&(!old.restart||delta>0||(fromWidget&&delta===0))?marker:old.restart;
    const next=normalize(old.sets.concat(incoming.sets),old.stars.concat(stars),restart);
    if(next.sets.length===old.sets.length&&next.stars.length===old.stars.length&&next.restart===old.restart)return 0;
    return saveLog(next)?next.sets.length-old.sets.length:-1;
  }
  function receive(payload,tappedLesson){
    const sets=payload.split('.');
    if(sets.length>60||!sets.every(valid))return '위젯 기록 형식을 확인해 주세요.';
    // Only a single newest-first transmission can confirm a same-day restart.
    // Separate imports with conflicting schedules remain ambiguous.
    const [head,prior]=sets;
    const restart=prior&&head!==prior&&parseInt(head,10)===parseInt(prior,10)?head:undefined;
    const batch=normalize(sets,[],restart);
    const added=merge(batch,true);
    const incoming=scheduledCourse(batch,todayIndex());
    if(incoming?.source==='widget'){
      // A current widget link is sufficient even if an old backup conflicts, or storage is full.
      rememberTap(incoming.lessons.includes(tappedLesson)?tappedLesson:null,incoming.number);
    }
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
    const archive=read(),{sets,stars}=archive,today=localDay(),ids=new Set();
    const now=scheduledCourse(archive,todayIndex());
    const currentRow=now?.source==='widget'?[todayIndex()-now.day+1,...now.lessons.map(r=>r.id+54)].join('-'):null;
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
      const current=now?.source!=='local'&&(currentRow?s===currentRow:date(day)<=today&&today<=date(day+2));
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
    if(e.key===cursorKey){
      if(!$('library').hidden&&!$('speakingList').hidden)libraryViews.showCourse();
      if(!$('speaking').hidden)speaking.refreshWidget(true);
      return;
    }
    if(e.key!==key&&e.key!==scheduleKey&&e.key!==selectionKey&&e.key!==null)return;
    if(e.key===selectionKey||e.key===null)unsaved=null;
    if(e.key===scheduleKey||e.key===null||scheduledCourse(read(),todayIndex())?.source==='widget')rememberTap(null);
    if(e.key!==scheduleKey&&!$('widgetLog').hidden)show('',true);
    if(!$('library').hidden&&!$('speakingList').hidden){
      // Android may have returned to a second tab of the same browser.
      if(e.key===selectionKey&&e.newValue&&$('courseStart').open&&!$('startHelp').hidden)libraryViews.openCalendar();
      else libraryViews.showCourse();
    }
    if(!$('speaking').hidden)speaking.refreshWidget();
  });
  return {read,merge,receive,show,currentCourse,coursePlan,block,currentItem,moveCursor,receiveCursor,setSchedule,setStart,startHere,syncStart,rememberTap};
})();
