'use strict';
// Read a pending position on this phone. No launch intent runs on page load.
(()=>{
  if($('resumePanel').hidden||!window.isSecureContext||window.top!==window||!crypto.subtle)return;
  const setting='mychn.widget.auto.v1',pair='mychn.widget.pair.v1';
  const button=$('widgetAuto'),off=$('autoOff');
  const read=k=>{try{return localStorage.getItem(k)}catch{return null}};
  const active=()=>read(setting)==='on';
  const testing=()=>Number(read(setting))>Date.now();
  const note=s=>txt('autoStatus',s);
  const initial=$('autoStatus').textContent;
  function panel(){
    const on=active(),trial=testing();
    button.hidden=false;
    button.textContent=trial?'접근 허용하고 연결':on?'다시 연결':'자동 연동 켜기';
    off.hidden=!on&&!trial;
    off.textContent=trial?'취소':'자동 연동 끄기';
    $('resumeWidget').hidden=trial;
    note(trial?'위젯에서 연결을 확인한 뒤 이 버튼을 누르세요. 기기 또는 로컬 네트워크 접근 요청이 뜨면 허용해 주세요.':
      on?'자동 연동 중 · ‘완료’ 후 MY CHN을 열면 현재 문장이 표시돼요. 연결이 끊기면 다시 연결하세요.':initial);
  }
  panel();
  const encode=s=>new TextEncoder().encode(s);
  const hex=a=>Array.from(new Uint8Array(a),x=>x.toString(16).padStart(2,'0')).join('');
  async function exchange(key,command,interactive){
    const request=command+':'+Date.now()+':'+hex(crypto.getRandomValues(new Uint8Array(16)));
    const mac=await crypto.subtle.sign('HMAC',key,encode('MYCHN/1 '+request));
    const controller=new AbortController();
    const timer=setTimeout(()=>controller.abort(),interactive?45000:2500);
    try{
      // A simple CORS request with no credentials, referrer, redirect or pairing key.
      const response=await fetch('http://127.0.0.1:27843/mychn/v1',{
        method:'POST',mode:'cors',credentials:'omit',redirect:'error',cache:'no-store',
        referrerPolicy:'no-referrer',signal:controller.signal,body:request+' '+hex(mac)
      });
      if(!response.ok||Number(response.headers.get('content-length'))>256)throw Error();
      const result=/^([0-9,]+|ok|newer) ([0-9a-f]{64})$/.exec(await response.text());
      if(!result)throw Error();
      const signature=Uint8Array.from(result[2].match(/../g),x=>parseInt(x,16));
      if(!await crypto.subtle.verify('HMAC',key,signature,encode('MYCHN/1 '+request+' '+result[1])))throw Error();
      return result[1];
    }finally{clearTimeout(timer)}
  }
  async function permission(){
    try{return (await navigator.permissions.query({name:'loopback-network'})).state}
    catch{return 'unknown'} // Older browsers use their own permission prompt.
  }
  let generation=0,running=false;
  const paused=()=>document.hidden||!$('practice').hidden||document.querySelector('dialog[open]');
  const reviewing=()=>!$('speaking').hidden&&['due','stars','archive'].includes($('speakGroup')?.value);
  async function pull(interactive=false,open=true){
    const secret=read(pair);
    if(running||paused()||!active()&&!testing()||!/^[a-f0-9]{32}$/.test(secret))return;
    const ticket=generation,trial=testing();
    const valid=()=>ticket===generation&&!paused()&&read(pair)===secret&&(active()||testing());
    running=true;
    try{
      const state=await permission();
      if(state==='denied'){
        note('브라우저의 MY CHN 사이트 설정에서 기기 또는 로컬 네트워크 접근을 허용한 뒤 다시 연결하세요.');
        return;
      }
      if(!interactive&&(state==='prompt'||trial&&state==='unknown')){
        if(!trial)note('기기 접근 권한이 필요해요. 다시 연결을 눌러 허용해 주세요.');
        return;
      }
      const key=await crypto.subtle.importKey('raw',encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign','verify']);
      for(let attempt=0;attempt<3&&valid();attempt++){
        let packet;
        try{packet=await exchange(key,'read',interactive)}
        catch(error){
          // The browser may become visible a moment before Android is ready.
          if(error.name!=='TypeError'||attempt!==0||!valid()||await permission()==='denied')throw error;
          await new Promise(resolve=>setTimeout(resolve,450));
          continue;
        }
        if(!valid())return;
        const fields=packet.split(',').map(Number);
        if(fields.length!==8||!fields.every(Number.isSafeInteger))throw Error();
        const [version,number,group,first,at,start,day,rev]=fields;
        if(!widgetArchive.receiveCursor(number,group,first,at,start,day,rev)){
          const now=widgetArchive.currentCourse();
          if(now?.number!==group||now.blockDay!==first||widgetArchive.currentItem(now)!==fiveCourse[number-1])throw Error();
        }
        // A second Done can race the fetch. Only acknowledge the revision saved above.
        const ack=await exchange(key,'ack:'+version+':'+first,false);
        if(ack==='newer')continue;
        if(ack!=='ok')throw Error();
        if(trial&&testing()&&read(pair)===secret)localStorage.setItem(setting,'on');
        panel();
        if(!valid())return;
        if(open&&!reviewing())speaking.practiceWidget(false);
        else if(!$('speaking').hidden)speaking.refreshWidget(true);
        else if(!$('library').hidden&&!$('speakingList').hidden)libraryViews.showCourse();
        return;
      }
    }catch{
      // No listener is normal when there is no new position. Never advance or
      // grade a row based on an unsuccessful request.
      if(trial&&valid()){
        note('연결을 확인하지 못했어요. 빌드 34 이상에서 잠금화면 말하기와 기기 접근을 허용한 뒤 다시 시도하세요.');
        button.textContent='다시 연결';
        localStorage.removeItem(setting);
      }
    }finally{if(ticket===generation)running=false}
  }
  function cancel(){generation++;running=false}
  button.onclick=()=>{
    try{
      if(testing()){pull(true);return}
      cancel();
      localStorage.setItem(setting,String(Date.now()+300000));
      panel();
      libraryViews.configureAuto(true);
    }catch{$('storage').hidden=false}
  };
  off.onclick=()=>{
    cancel();
    try{localStorage.removeItem(setting);panel();libraryViews.configureAuto(false)}
    catch{$('storage').hidden=false}
  };
  // Explicit destinations, edits and user navigation take precedence over a slow read.
  const linked=!!location.hash;
  let first=true,lastForeground=0;
  function foreground(){
    if(document.hidden)return;
    lastForeground=Date.now();
    const open=!location.hash&&!(first&&linked);
    if(first&&open&&active()&&!paused()&&!reviewing()&&widgetArchive.currentCourse()?.source==='widget')
      speaking.practiceWidget(false);
    first=false;
    if(open||active())pull(false,open);
  }
  window.addEventListener('storage',e=>{if(e.key===setting||e.key===null){cancel();panel()}});
  window.addEventListener('hashchange',cancel);
  document.addEventListener('pointerdown',cancel,true);
  document.addEventListener('keydown',cancel,true);
  document.addEventListener('visibilitychange',()=>document.hidden?cancel():foreground());
  window.addEventListener('pageshow',foreground);
  // Some launchers restore window focus without a new navigation.
  window.addEventListener('focus',()=>{
    if(!first&&Date.now()-lastForeground>800&&!running&&active())foreground();
  });
  window.addEventListener('pagehide',cancel);
})();
