'use strict';
(()=>{
  const widget=document.currentScript.hasAttribute('data-widget')||document.documentElement.dataset.surface==='widget';
  const base='https://zh.dict.naver.com/#/search?query=';
  const element=node=>node?.nodeType===1?node:node?.parentElement;
  let gesture,timer,expires,pending;
  function clear(){
    clearTimeout(timer);clearTimeout(expires);
    gesture=null;pending=null;
  }
  function selected(){
    const field=document.activeElement;
    let word,range,line;
    if(field?.matches('input,textarea')){
      if(field.matches('input[type]:not([type=text]):not([type=search]),[inputmode=url],#appURL,#report')||
          field.closest('[hidden]')||field.selectionStart===field.selectionEnd)return;
      word=field.value.slice(field.selectionStart,field.selectionEnd);
      line=field;
    }else{
      const s=window.getSelection();
      if(!s||s.rangeCount!==1||s.isCollapsed)return;
      range=s.getRangeAt(0);
      line=element(range.commonAncestorContainer);
      if(!line||line.closest('[hidden],input,textarea,script,style,dialog:not([open])'))return;
      word=s.toString();
    }
    word=word.replace(/[\u2005\u200B\u2060\uFEFF]/gu,'').replace(/\s+/gu,' ').trim();
    if(!/[\p{L}\p{N}]/u.test(word)||!line.getClientRects().length)return;
    return {line,range,word};
  }
  function matches(s,target){
    return s&&(s.range?s.range.intersectsNode(target):s.line===target);
  }
  // A delayed WebView navigation may no longer carry hasGesture(). The
  // native host validates and consumes the exact URL from its own document.
  if(widget)window.myChnTakeLookup=()=>{
    const url=pending&&performance.now()<pending.until?pending.url:'';
    pending=null;
    return url;
  };
  function open(word){
    const url=base+encodeURIComponent(word);
    if(widget){
      pending={url,until:performance.now()+2000};
    }else{
      // Preserve an open lesson or editor when a new tab is available.
      const tab=window.open('about:blank','_blank');
      if(tab){
        tab.opener=null;
        tab.location.replace(url);
        return;
      }
    }
    // Mobile popup restrictions must not require a second tap.
    const a=document.createElement('a');
    a.href=url;a.rel='noreferrer noopener';a.target='_self';a.click();
  }
  function begin(e,touch){
    if(!e.isTrusted)return;
    const adjust=gesture?.released&&!!timer;
    clear();
    const target=element(e.target);
    if(!target||target.closest('select,option,iframe,[hidden]'))return;
    gesture={target,touch,adjust,down:performance.now(),initial:selected()?.word};
    expires=setTimeout(clear,30000);
  }
  function schedule(){
    clearTimeout(timer);timer=null;
    const g=gesture;
    if(!g?.released)return;
    const s=selected();
    if(!matches(s,g.target)||s.word===g.initial&&!g.changed)return;
    // Handle drags may generate several selectionchanges after touchend.
    // Restart the quiet period and use only the final, still-visible range.
    const word=s.word;
    timer=setTimeout(()=>{
      const now=selected();
      if(document.hidden||g!==gesture||!matches(now,g.target)||now.word!==word)return clear();
      clear();
      open(word);
    },g.touch?700:240);
  }
  function changed(){
    if(!gesture)return;
    if(selected()?.word!==gesture.initial)gesture.changed=true;
    schedule();
  }
  function release(touch,cancelled=false){
    const g=gesture;
    if(!g||g.touch!==touch||g.released)return;
    const held=performance.now()-g.down>=300;
    if(touch&&!held&&!g.adjust&&!g.menu||cancelled&&!g.menu&&!selected())return clear();
    g.released=true;
    clearTimeout(expires);
    expires=setTimeout(clear,5000);
    schedule();
  }
  const capture={capture:true,passive:true};
  // Use touchend on phones: browsers can cancel pointer events as soon as
  // native selection starts. Ignore the compatibility mouse events.
  document.addEventListener('touchstart',e=>{
    if(e.touches.length===1)begin(e,true);else clear();
  },capture);
  document.addEventListener('touchend',e=>{if(!e.touches.length)release(true)},capture);
  document.addEventListener('touchcancel',()=>release(true,true),capture);
  document.addEventListener('contextmenu',e=>{
    if(gesture?.touch&&e.isTrusted)gesture.menu=true;
  },capture);
  document.addEventListener('pointerdown',e=>{
    if(e.pointerType==='touch')return;
    if(e.button===0&&e.isPrimary)begin(e,false);else clear();
  },capture);
  document.addEventListener('pointerup',e=>{if(e.pointerType!=='touch')release(false)},capture);
  document.addEventListener('pointercancel',e=>{if(e.pointerType!=='touch')clear()},capture);
  document.addEventListener('selectionchange',changed,true);
  document.addEventListener('select',changed,true);
  document.addEventListener('click',e=>{
    // Finishing a drag on an audio button or a course link must not play
    // audio or navigate to the lesson before the dictionary opens.
    const control=element(e.target)?.closest('a,button,summary,label,[role=button],[onclick]');
    if(e.detail&&gesture&&control&&matches(selected(),control)){
      e.preventDefault();e.stopImmediatePropagation();
    }
  },true);
  for(const event of ['input','keydown','copy','cut','paste','close','visibilitychange'])
    document.addEventListener(event,clear,true);
  for(const event of ['pagehide','hashchange','popstate'])window.addEventListener(event,clear);
})();
