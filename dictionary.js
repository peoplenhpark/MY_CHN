'use strict';
// The widget hands external navigation to Android in its main frame.
(()=>{
  const widget=document.currentScript.hasAttribute('data-widget')||document.documentElement.dataset.surface==='widget';
  const link=document.createElement('a');
  link.id='wordLookup';
  link.target=widget?'_self':'_blank';
  link.rel='noopener noreferrer';
  link.innerHTML='<span lang="zh-CN"></span>네이버 중국어사전 <span aria-hidden="true">↗</span>';
  const label=link.firstElementChild;
  const element=node=>node?.nodeType===1?node:node?.parentElement;
  function query(text){
    // Remove the visual spacers in speaking hints. Preserve word boundaries,
    // diacritics, numbers and punctuation in full sentences and translations.
    const word=text.replace(/[\u2005\u200B\u2060\uFEFF]/gu,'').replace(/\s+/gu,' ').trim();
    return /[\p{L}\p{N}]/u.test(word)?word:'';
  }
  function selected(){
    const field=document.activeElement;
    if(field?.matches('input,textarea')){
      if(field.matches('input[type]:not([type=text]):not([type=search]),[inputmode=url],#appURL,#report')||
          field.closest('[hidden]')||field.selectionStart===field.selectionEnd)return;
      const word=query(field.value.slice(field.selectionStart,field.selectionEnd));
      return word?{line:field,word,r:field}:null;
    }
    const s=window.getSelection();
    if(!s||s.rangeCount!==1||s.isCollapsed)return;
    const r=s.getRangeAt(0),line=element(r.commonAncestorContainer);
    if(!line||line.closest('#wordLookup,[hidden],input,textarea,script,style')||
        link.isConnected&&r.intersectsNode(link))return;
    const word=query(s.toString());
    if(!word)return;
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
    const top=below+height<=y+h-12?below:above>=y+12?above:
      (box.top-y>y+h-box.bottom?box.top-height-8:box.bottom+8);
    link.style.left=Math.max(x+12,Math.min(x+w-width-12,(box.left+box.right-width)/2))+'px';
    link.style.top=Math.max(y+12,Math.min(y+h-height-12,top))+'px';
  }
  // Keep the selected text while the browser transfers a touch to the link.
  link.addEventListener('pointerdown',e=>e.preventDefault());
  link.addEventListener('click',()=>setTimeout(hide,0));
  document.addEventListener('selectionchange',show);
  document.addEventListener('select',show,true);
  document.addEventListener('input',hide,true);
  document.addEventListener('focusout',e=>{if(e.target.matches('input,textarea')&&e.relatedTarget!==link)hide()},true);
  document.addEventListener('click',e=>{
    if(link.contains(e.target))return;
    // Dragging across a replay button or course link must not activate it.
    const selection=e.detail&&selected();
    const control=e.target.closest('a,button,summary,label,[role=button],[onclick]');
    if(selection&&selection.r!==selection.line&&
        (control?selection.r.intersectsNode(control):selection.line===e.target)){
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
