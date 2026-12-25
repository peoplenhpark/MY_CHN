'use strict';
// The widget hands external navigation to Android in its main frame.
(()=>{
  const widget=document.currentScript.hasAttribute('data-widget');
  const link=document.createElement('a');
  link.id='wordLookup';
  link.target=widget?'_self':'_blank';
  link.rel='noopener noreferrer';
  link.innerHTML='<span lang="zh-CN"></span>네이버 중국어사전 <span aria-hidden="true">↗</span>';
  const label=link.firstElementChild;
  const row=node=>(node?.nodeType===1?node:node?.parentElement)
    ?.closest('.cn,[lang="zh-CN"]:not(.listenChunks),.listenChunks button');
  function selected(){
    const s=window.getSelection();
    if(!s||s.rangeCount!==1||s.isCollapsed)return;
    const r=s.getRangeAt(0),line=row(r.startContainer);
    if(!line||line!==row(r.endContainer)||line.closest('#wordLookup,[hidden],[contenteditable],input,textarea'))return;
    // A phrase can cross emphasis tags and the thin spaces used in speaking hints.
    const word=r.toString().replace(/[\s\u200B]/gu,'').replace(/^\p{P}+|\p{P}+$/gu,'');
    if(!/^\p{Script=Han}+$/u.test(word))return;
    return {line,word,r};
  }
  function hide(){link.remove()}
  function show(){
    const selection=selected();
    if(!selection)return hide();
    const {line,word,r}=selection;
    const box=r.getBoundingClientRect(),view=window.visualViewport;
    const x=view?.offsetLeft||0,y=view?.offsetTop||0;
    const w=view?.width||innerWidth,h=view?.height||innerHeight;
    if(!box.width||!box.height||box.bottom<=y||box.top>=y+h)return hide();
    label.textContent=word;
    link.href='https://zh.dict.naver.com/#/search?query='+encodeURIComponent(word);
    link.setAttribute('aria-label',word+' 네이버 중국어사전에서 검색'+(widget?'':' (새 탭)'));
    const parent=line.closest('dialog[open]')||document.body;
    if(link.parentNode!==parent)parent.append(link);
    link.style.maxWidth=Math.max(0,w-24)+'px';
    const {width,height}=link.getBoundingClientRect();
    // Leave the handles and the system's copy menu available.
    const below=box.bottom+32,above=box.top-height-68;
    const top=below+height<=y+h-12?below:above;
    link.style.left=Math.max(x+12,Math.min(x+w-width-12,(box.left+box.right-width)/2))+'px';
    link.style.top=Math.max(y+12,Math.min(y+h-height-12,top))+'px';
  }
  // Keep the selected text while the browser transfers a touch to the link.
  link.addEventListener('pointerdown',e=>e.preventDefault());
  link.addEventListener('click',()=>setTimeout(hide,0));
  document.addEventListener('selectionchange',show);
  document.addEventListener('click',e=>{
    if(link.contains(e.target))return;
    // Dragging across a replay button or course link must not activate it.
    if(e.detail&&selected()?.line.contains(e.target)){
      e.preventDefault();
      e.stopImmediatePropagation();
      return;
    }
    hide();
  },true);
  document.addEventListener('keydown',e=>{if(e.key==='Escape')hide()});
  function reposition(){if(link.isConnected)show()}
  document.addEventListener('scroll',reposition,true);
  window.addEventListener('resize',reposition);
  window.visualViewport?.addEventListener('resize',reposition);
  window.visualViewport?.addEventListener('scroll',reposition);
  window.addEventListener('hashchange',hide);
  document.addEventListener('close',hide,true);
  document.addEventListener('visibilitychange',hide);
})();
