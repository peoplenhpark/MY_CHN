'use strict';
(()=>{
  const widget=document.currentScript.hasAttribute('data-widget')||document.documentElement.dataset.surface==='widget';
  const base='https://zh.dict.naver.com/#/search?query=';
  const element=node=>node?.nodeType===1?node:node?.parentElement;
  let gesture,timer,expires,pending;
  function clear(){
    clearTimeout(timer);clearTimeout(expires);
    if(gesture?.root){
      clearTimeout(gesture.hold);
      gesture.root.classList.remove('chn-press');
      gesture.preview?.remove();
      if(gesture.range)window.CSS?.highlights?.delete('chn-word');
    }
    gesture=null;pending=null;timer=null;
  }
  // Android may take over text selection before the page sees a range or
  // touchend. Own the hold on read-only text, but never cancel a tap or pan.
  const HOLD=440,SLOP=10;
  const clean=text=>text.replace(/[\u2005\u200B\u2060\uFEFF]/gu,'').replace(/\s+/gu,' ').trim();
  const letters=/[\p{L}\p{N}]/u;
  const segmenter=typeof Intl.Segmenter==='function'?new Intl.Segmenter('zh',{granularity:'word'}):null;
  function wordAt(text,index){
    const part=segmenter?.segment(text).containing(index);
    if(part?.isWordLike)return [part.index,part.index+part.segment.length];
    // Older WebViews can still use the spaces between speaking groups.
    for(const token of text.matchAll(/[\p{L}\p{N}\p{M}]+/gu)){
      const end=token.index+token[0].length;
      if(index>=token.index&&index<end)return [token.index,end];
    }
  }
  function readLine(root){
    // A single word can span multiple <em> tags in a speaking hint.
    const chars=[];
    let text='';
    function collect(parent){
      for(const node of parent.childNodes){
        if(node.nodeType===3){
          let offset=0;
          for(const letter of node.data){
            const end=offset+letter.length;
            if(!/[\u200B\u2060\uFEFF]/u.test(letter)){
              chars.push({node,offset,end,index:text.length});
              text+=letter;
            }
            offset=end;
          }
        }else if(node.nodeType===1){
          if(node.matches('em,mark,strong,b,i,span,small,u,ruby,sub,sup')&&node.getClientRects().length)collect(node);
          else text+='\n';
        }
      }
    }
    collect(root);
    return {chars,text};
  }
  function hit(line,point){
    const {clientX:x,clientY:y}=point;
    const range=document.createRange();
    for(const c of line.chars){
      range.setStart(c.node,c.offset);range.setEnd(c.node,c.end);
      for(const rect of range.getClientRects()){
        if(x>=rect.left&&x<rect.right&&y>=rect.top-2&&y<=rect.bottom+2)return c;
      }
    }
  }
  function highlight(g,from,to){
    const {chars,text}=g.line;
    const first=chars.find(c=>c.index===from),last=chars.find(c=>c.index+c.end-c.offset===to);
    const word=clean(text.slice(from,to));
    if(!first||!last||!letters.test(word))return;
    const r=document.createRange();
    r.setStart(first.node,first.offset);r.setEnd(last.node,last.end);
    if(clean(r.toString())!==word)return;
    g.range=r;g.word=word;
    if(window.CSS?.highlights)CSS.highlights.set('chn-word',new Highlight(r));
    if(!g.preview){
      const tip=g.preview=document.createElement('span');
      tip.className='chn-preview';tip.setAttribute('aria-hidden','true');
      (g.root.closest('dialog[open]')||document.body).append(tip);
    }
    const tip=g.preview;
    tip.textContent=word;
    const left=Math.min(innerWidth-tip.offsetWidth-6,g.x-tip.offsetWidth/2);
    tip.style.left=Math.max(6,left)+'px';
    tip.style.top=(g.y>tip.offsetHeight+55?g.y-tip.offsetHeight-48:g.y+44)+'px';
  }
  function hold(g){
    if(g!==gesture||g.range||!g.root.isConnected||document.hidden)return;
    g.line=readLine(g.root);
    const start=hit(g.line,{clientX:g.x,clientY:g.y});
    const bounds=start&&wordAt(g.line.text,start.index);
    if(!bounds)return;
    g.bounds=bounds;
    highlight(g,...bounds);
  }
  function arm(g,point){
    if(!Number.isFinite(point.clientX)||!Number.isFinite(point.clientY))return;
    const root=g.target.closest('[lang="zh-CN"],.cn')||g.target.closest('em,mark')?.parentElement||g.target;
    if(root.isContentEditable||root.closest('input,textarea,select,option,[contenteditable],iframe,video,audio,svg,[hidden]')||
       !root.firstChild||root===document.body||root===document.documentElement)return;
    g.root=root;g.x=point.clientX;g.y=point.clientY;
    root.classList.add('chn-press');
    g.hold=setTimeout(()=>hold(g),HOLD);
  }
  function move(e){
    const g=gesture;
    if(!g?.root)return;
    if(e.touches.length!==1||!g.root.isConnected)return clear();
    const pt=e.touches[0];
    const distance=Math.hypot(pt.clientX-g.x,pt.clientY-g.y);
    if(!g.range){
      if(distance>SLOP)clear();
      return;
    }
    if(e.cancelable)e.preventDefault();
    if(distance<=SLOP&&!g.drag)return;
    g.drag=true;
    const c=hit(g.line,pt);
    if(c)highlight(g,Math.min(g.bounds[0],c.index),Math.max(g.bounds[1],c.index+c.end-c.offset));
  }
  function finish(e){
    const g=gesture;
    if(!g?.root)return release(true,e.type==='touchcancel');
    const cancelled=e.type==='touchcancel';
    if(!cancelled&&!g.range&&performance.now()-g.down>=HOLD)hold(g);
    if(!g.range||cancelled&&!g.menu)return clear();
    if(e.cancelable)e.preventDefault();
    const valid=g.root.isConnected&&!document.hidden&&clean(g.range.toString())===g.word;
    clear();
    if(valid)open(g.word,true);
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
    word=clean(word);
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
  function open(word,touch){
    const url=base+encodeURIComponent(word);
    if(widget){
      pending={url,until:performance.now()+2000};
    }else if(!touch){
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
    if(touch)arm(gesture,e.touches[0]);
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
      open(word,g.touch);
    },g.touch?700:240);
  }
  function changed(){
    if(!gesture||gesture.root)return;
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
  const active={capture:true,passive:false};
  document.addEventListener('touchstart',e=>{
    if(e.touches.length===1)begin(e,true);else clear();
  },capture);
  document.addEventListener('touchmove',move,active);
  document.addEventListener('touchend',e=>{if(!e.touches.length)finish(e)},active);
  document.addEventListener('touchcancel',finish,capture);
  document.addEventListener('selectstart',e=>{
    if(gesture?.root&&gesture.root.contains(e.target))e.preventDefault();
  },true);
  document.addEventListener('contextmenu',e=>{
    const g=gesture;
    if(!g?.touch||!e.isTrusted)return;
    g.menu=true;
    if(g.root){
      e.preventDefault();
      hold(g);
    }
  },true);
  document.addEventListener('scroll',()=>{if(gesture?.root)clear()},true);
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
