// Run with node tests/review.cjs. Exercise the same functions shipped in the static page.
const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const html = fs.readFileSync('index.html','utf8');
for (const [,script] of html.matchAll(/<script>([\s\S]*?)<\/script>/g)) new vm.Script(script);
const sw = fs.readFileSync('sw.js','utf8');
new vm.Script(sw);
for(const f of vm.runInNewContext(sw.split('const base')[0]+'files'))assert(fs.existsSync(f),f);
const ids = Array.from(html.split('<script>')[0].matchAll(/\bid="([^"]+)"/g),m=>m[1]);
assert.equal(new Set(ids).size,ids.length);
const core = html.slice(html.indexOf('const drSite='),html.indexOf('// End review rules'));
const helpers = html.slice(html.indexOf('function safeSource'),html.indexOf('function paintArchive'));
const {videoKey,installStudySite,installShelfSites,mergeSites,installShelfVideos,mergeVideos,moveGolfToShelf,pinFeaturedSites}=vm.runInNewContext(
  html.slice(html.indexOf('function videoKey('),html.indexOf('function addRecommendations('))+
  html.slice(html.indexOf('function mergeVideos('),html.indexOf('const videoCategory='))+
  html.slice(html.indexOf('const janeSite='),html.indexOf('function renderSites('))+
  '\n({videoKey,installStudySite,installShelfSites,mergeSites,installShelfVideos,mergeVideos,moveGolfToShelf,pinFeaturedSites})',{URL});
const recommended=[];
installStudySite(recommended,3);
assert.equal(recommended[0].category,'공부 방법론');
recommended[0].url+='?si=old';
recommended[0].name='saved';
installStudySite(recommended,3);
assert.equal(recommended.length,1);
const channelIdentity=vm.runInNewContext(
  html.slice(html.indexOf('function channelKey('),html.indexOf('function addRecommendations('))+'\nchannelKey',{URL});
assert.equal(channelIdentity('https://www.youtube.com/@Test/videos'),channelIdentity('https://m.youtube.com/@test?si=old'));
assert.equal(channelIdentity('https://www.youtube.com/channel/UCAbC/videos'),channelIdentity('https://youtube.com/channel/UCAbC'));
assert.notEqual(channelIdentity('https://youtube.com/channel/UCAbC'),channelIdentity('https://youtube.com/channel/UCabc'));
const removed=[];
installStudySite(removed,4);
assert.equal(removed.length,0);
const existingVideo=[{name:'saved',url:'https://youtu.be/L80QQ9s_FNk?si=old'}];
installStudySite(existingVideo,3);
assert.equal(existingVideo.length,1);
const batch11Ids=["t28V2A7o3w0","63BnHOuyf9Y","-yE1hsHicck","CBSIGD81hQk","at6QzYcf_JA","Y68vdLIwehc","JTCOPG15vq4","C7ltEALDKQE","O4hyP6AwpUw","Muy9uDA5x5c","pOpZbYr3R0c","q1PFyYTdzyU","tFziROEnm7Y"];
const clipId=v=>videoKey(v.url).slice(3);
const golfIds=["09u_6mBmqwQ","sZLu1d9VJJc","PL_ObNb6FVE","l9mamvcNR_E","wEXs0xpNeqw"];
const golfChannels=[["UCtOh9kANDeCPcNDWOcj17wA","MandarinLeapwJuzi"],["UCO-rtGE2uMosmCuGez36jxw","bangawoonchinese"],["UC8cHPlNJsf3s9Gr99A86J0g","TV-or3cy"],["UC749_b4zLFSMMxzHvszGR2Q","winwinchina"]];
const golfVideos=[],golfSites=[];
installShelfVideos(golfVideos,13);
installShelfSites(golfSites,13);
assert.deepEqual(golfVideos.map(clipId),golfIds);
assert.deepEqual(golfSites.map(v=>channelIdentity(v.url)),golfChannels.map(([,h])=>'@'+h.toLowerCase()));
assert(golfVideos.every(v=>v.name.includes('골프')&&v.category==='골프'&&!('batch' in v)));
assert(golfSites.every(v=>v.category==='골프'&&!('batch' in v)));
assert.match(golfVideos[1].note,/AI 음성.*성조/);
const savedGolf={url:'https://youtu.be/'+golfIds[1]+'?si=keep',name:'내 영상',note:'스코어',category:'개인'};
const savedGolfSite={url:'https://youtube.com/channel/'+golfChannels[1][0]+'/videos',name:'내 채널',note:'기존 메모',category:'개인'};
const oldGolf=[{...savedGolf,category:'단어 공부'},...golfVideos.slice(2).map(v=>({...v,category:'단어 공부'}))];
const oldSites=[{...savedGolfSite,category:'단어 공부'}];
const originalNotes=oldGolf.map(v=>v.note);
const originalTitle=oldGolf[0].name;
installShelfVideos(oldGolf,14);
installShelfSites(oldSites,14);
moveGolfToShelf(oldGolf,oldSites,14);
assert.deepEqual(oldGolf.map(clipId),golfIds.slice(1),'do not restore deleted videos');
assert.equal(oldSites.length,1);
assert.equal(oldGolf[0].name,originalTitle);
assert.deepEqual(oldGolf.map(v=>v.note),originalNotes);
assert.equal(oldSites[0].note,savedGolfSite.note);
assert([...oldGolf,...oldSites].every(v=>v.category==='골프'));
const other={...oldGolf[0],category:'내 자료'},kept={...oldGolf[1],category:'단어 공부'};
const plain={name:'골프 메모',url:'https://example.org/golf',category:'단어 공부'};
moveGolfToShelf([other,plain],[],14);
moveGolfToShelf([kept],[],15);
assert.equal(other.category,'내 자료');
assert.equal(plain.category,'단어 공부');
assert.equal(kept.category,'단어 공부');
const importedGolf=[{...savedGolf,category:'단어 공부'}],importedSites=[{...savedGolfSite,category:'단어 공부'}];
moveGolfToShelf(importedGolf,importedSites);
const defaultsAgain=structuredClone(golfVideos),sitesAgain=structuredClone(golfSites);
mergeVideos(defaultsAgain,importedGolf,true);
mergeSites(sitesAgain,importedSites,true);
assert.equal(defaultsAgain.length,5);
assert.equal(sitesAgain.length,4);
assert.deepEqual(defaultsAgain[1],{...savedGolf,category:'골프'});
assert.deepEqual(sitesAgain[1],{...savedGolfSite,category:'골프'});
assert.match(html,/data-view="golf"[^>]*>골프<\/button>/);
console.log('OK: migrate golf library and backups, preserve deletions, edited labels and categories');
const personalGolf=[{...savedGolf}],personalSites=[{...savedGolfSite}];
installShelfVideos(personalGolf,13);
installShelfSites(personalSites,13);
assert.deepEqual(personalGolf,[savedGolf,...golfVideos.filter(v=>clipId(v)!==golfIds[1])]);
assert.deepEqual(personalSites,[savedGolfSite,golfSites[0],...golfSites.slice(2)]);
const restoredGolf=structuredClone(golfVideos),restoredGolfSites=structuredClone(golfSites);
mergeVideos(restoredGolf,[savedGolf],true);
mergeSites(restoredGolfSites,[savedGolfSite],true);
assert.equal(restoredGolf.length,5);
assert.equal(restoredGolfSites.length,4);
assert.deepEqual(restoredGolf[1],savedGolf);
assert.deepEqual(restoredGolfSites[1],savedGolfSite);
const batch13Videos=[],batch13Sites=[];
installShelfVideos(batch13Videos,12);
installShelfSites(batch13Sites,12);
assert.deepEqual(batch13Videos.map(clipId),['L80QQ9s_FNk',...golfIds]);
assert.equal(batch13Videos[0].category,'공부 방법론');
assert.match(batch13Videos[0].note,/방구석 중국어/);
assert.deepEqual(batch13Sites,golfSites);
const janeAlias='https://www.youtube.com/channel/UCeR7HwTXYackQeVVLUczS6w/videos';
assert.equal(channelIdentity(janeAlias),channelIdentity(recommended[0].url));
const myJane={...existingVideo[0],category:'내 듣기',note:'내 메모'};
const janeCopies=[{...myJane}];
installShelfVideos(janeCopies,12);
assert.deepEqual(janeCopies,[myJane,...golfVideos]);
const restoredJane=structuredClone(batch13Videos);
mergeVideos(restoredJane,[myJane],true);
assert.deepEqual(restoredJane,[myJane,...structuredClone(golfVideos)]);
const since11Videos=[],batch12Sites=[];
installShelfVideos(since11Videos,11);
installShelfSites(batch12Sites,11);
assert.deepEqual(since11Videos.map(clipId),['aBBLePTeMOA','L80QQ9s_FNk',...golfIds]);
assert.equal(since11Videos[0].category,'듣기');
assert.match(since11Videos[0].name,/귀뚫기 4단계/);
assert.equal(batch12Sites.length,1+golfSites.length);
assert.deepEqual(batch12Sites.slice(1),golfSites);
assert.equal(batch12Sites[0].name,'입터지는 중국어');
assert.equal(batch12Sites[0].category,'듣기');
assert.equal(channelIdentity(batch12Sites[0].url),'@입터지는중국어');
const earClip={url:'https://youtu.be/aBBLePTeMOA?si=old',name:'귀뚫기',category:'듣기 편',note:'기존 메모'};
const earSite={url:'https://youtube.com/channel/UC8isuoNMc7FW9bZNaeJ7ctg/videos',name:'내 듣기',category:'개인',note:'채널 메모'};
const mineClips=[{...earClip}],mineSites=[{...earSite}];
installShelfVideos(mineClips,11);
installShelfSites(mineSites,11);
assert.deepEqual(mineClips,[earClip,...batch13Videos]);
assert.deepEqual(mineSites,[earSite,...golfSites]);
const backupClips=structuredClone(since11Videos),backupSites=structuredClone(batch12Sites);
mergeVideos(backupClips,[earClip],true);
mergeSites(backupSites,[earSite],true);
assert.deepEqual(backupClips,[earClip,...structuredClone(batch13Videos)]);
assert.deepEqual(backupSites,[earSite,...structuredClone(golfSites)]);
const since10Videos=[],since10Sites=[];
installShelfVideos(since10Videos,10);
installShelfSites(since10Sites,10);
assert.deepEqual(since10Videos.map(clipId),[...batch11Ids,...since11Videos.map(clipId)]);
assert.equal(new Set(batch11Ids).size,13);
assert.equal(since10Videos.filter(v=>v.url.includes('/shorts/')).length,7);
assert.deepEqual(since10Sites.slice(1),batch12Sites);
assert.equal(since10Sites[0].url,'https://www.youtube.com/@hongmei.studio');
assert.equal(since10Sites[0].category,'발음 편');
const myShort={url:'https://youtu.be/-yE1hsHicck?si=old',name:'나의 2성',category:'복습',note:'내 발음 메모'};
const clips11=[{...myShort}];
installShelfVideos(clips11,10);
assert.equal(clips11.length,since10Videos.length);
assert.deepEqual(clips11[0],myShort);
const restored11=structuredClone(since10Videos);
mergeVideos(restored11,[myShort],true);
assert.deepEqual(restored11.find(v=>clipId(v)==='-yE1hsHicck'),myShort);
const savedCoach={url:'https://youtube.com/channel/UCq1rXvnh1fPw6YCNbb4GcrQ',name:'내 수업',category:'복습',note:'원래 메모'};
const coaches=[{...savedCoach}];
installShelfSites(coaches,10);
assert.deepEqual(coaches,[savedCoach,...batch12Sites]);
const deleted=clips11.slice(1,-1),removedSite=[];
installShelfVideos(deleted,14);
installShelfSites(removedSite,14);
assert.deepEqual(deleted,clips11.slice(1,-1));
assert.equal(removedSite.length,0);
const latestIds=["FYtjACVh5kI","BKvvynV7aLo","1TjOd82LNF8","lhfMDNycmsk","IZBXug4J9eo",...batch11Ids,'aBBLePTeMOA','L80QQ9s_FNk',...golfIds];
const latestCategories=['듣기','듣기','듣기','단어 공부','공부 방법론',...Array(12).fill('발음 편'),'일상 편','듣기','공부 방법론',...Array(5).fill('골프')];
const nextVideos=[],nextSites=[];
installShelfVideos(nextVideos,9);
installShelfSites(nextSites,9);
assert.deepEqual(nextVideos.map(clipId),latestIds);
assert.deepEqual(nextVideos.map(v=>v.category),latestCategories);
assert.deepEqual(nextSites.slice(1),since10Sites);
assert.equal(nextSites[0].url,'https://www.youtube.com/@YunChineseStories/videos');
assert.equal(nextSites[0].category,'듣기');
const customYun={url:'https://youtube.com/channel/UCDP-hyB52kR_arwiD6y475g',name:'내 팟캐스트',category:'개인',note:'내 메모'};
const existingYun=[{...customYun}];
installShelfSites(existingYun,9);
assert.deepEqual(existingYun,[customYun,...since10Sites]);
mergeSites(nextSites,[customYun],true);
assert.deepEqual(nextSites,[customYun,...since10Sites]);
const oldVlog={url:'https://youtu.be/1TjOd82LNF8?si=abc',name:'브이로그',category:'개인',note:'내 메모'};
const myVideos=[{...oldVlog}];
installShelfVideos(myVideos,9);
assert.equal(myVideos.length,latestIds.length);
assert.deepEqual(myVideos[0],oldVlog);
myVideos.pop();
installShelfVideos(myVideos,14);
assert.equal(myVideos.length,latestIds.length-1);
const afterBatch8=[];
installShelfVideos(afterBatch8,8);
const addedIds=['8Y3Uyw6Wtfg','v-Nk41XXt7M'];
assert.deepEqual(afterBatch8.map(clipId),[...addedIds,...latestIds]);
assert.deepEqual(afterBatch8.map(v=>v.category),['듣기','단어 공부',...latestCategories]);
assert(afterBatch8.slice(0,2).every(v=>v.note==='쓰이는 중국어만 알고싶다'&&!('batch' in v)));
const customClip={name:'원어민 듣기',url:'https://youtu.be/8Y3Uyw6Wtfg?si=old',category:'개인',note:'기존 메모'};
const existingClips=[{...customClip}];
installShelfVideos(existingClips,8);
assert.equal(existingClips.length,2+latestIds.length);
assert.deepEqual(existingClips[0],customClip);
existingClips.splice(1,1);
installShelfVideos(existingClips,9);
assert.deepEqual(existingClips,[customClip,...nextVideos]);
const shelfVideos=[];
installShelfVideos(shelfVideos);
assert.equal(shelfVideos.slice(0,9).map(v=>v.category).join(','),'문화,단어 공부,발음 편,어순 편,중드 편,공부 방법론,발음 편,발음 편,공부 방법론');
const oldMap={url:'https://youtu.be/-MNnbVUHlDc?si=old',name:'내 지도',note:'북쪽부터',category:'기타'};
const savedClips=[{...oldMap},{url:'https://m.youtube.com/shorts/JkdKGzWwa6U',name:'기존 단어',category:'복습',note:'내 메모'}];
installShelfVideos(savedClips,4);
assert.equal(savedClips.length,21+latestIds.length);
assert.deepEqual(savedClips[0],{...oldMap,category:'문화'});
assert.equal(savedClips[1].category,'복습');
assert.equal(savedClips[1].note,'내 메모');
mergeVideos(shelfVideos,savedClips,true);
assert.equal(shelfVideos.length,21+latestIds.length);
assert.equal(shelfVideos[0].note,'북쪽부터');
mergeVideos(shelfVideos,[{...oldMap,note:'덮어쓰지 않기'}],true);
assert.equal(shelfVideos[0].note,'북쪽부터');
savedClips.shift();
installShelfVideos(savedClips,5);
assert.equal(savedClips.length,20+latestIds.length);
assert(!savedClips.some(v=>v.url.includes('-MNnbVUHlDc')));
const priorClip={name:'직접 저장한 제목',url:'https://youtu.be/32AXt6zCig4?si=old',category:'내 분류',note:'기존 메모'};
const recent=[{...priorClip}];
installShelfVideos(recent,5);
assert.deepEqual(recent[0],priorClip);
assert.equal(recent.length,18+latestIds.length);
assert.deepEqual(recent.slice(0,6).map(v=>v.url.includes('32AXt6zCig4')?'32AXt6zCig4':new URL(v.url).searchParams.get('v')),
  ['32AXt6zCig4','zG1RFYs4om0','29mCJIpSf7I','LUGoqHr9d_A','OI1lA9kJ--Y','0vxM8ZEvKGw']);
assert(recent.every(v=>!('batch' in v)));
mergeVideos(shelfVideos,[priorClip],true);
assert.equal(shelfVideos.find(v=>v.url.includes('32AXt6zCig4')).note,'기존 메모');
recent.pop();
installShelfVideos(recent,14);
assert.equal(recent.length,17+latestIds.length);
const method=[];
installShelfVideos(method,6);
assert.equal(method.length,13+latestIds.length);
assert.equal(method[0].url,'https://www.youtube.com/watch?v=0vxM8ZEvKGw');
assert.equal(method[0].category,'공부 방법론');
const myClip={url:'https://youtu.be/0vxM8ZEvKGw?si=old',category:'보관',name:'내 공부법',note:'원래 메모'};
const unchanged=[{...myClip}];
installShelfVideos(unchanged,6);
assert.deepEqual(unchanged.filter(v=>v.url.includes("0vxM8ZEvKGw")),[myClip]);
const fromPublic=[];
installShelfSites(fromPublic,5);
assert.deepEqual(fromPublic.map(s=>s.url),['https://www.youtube.com/@yixi2028/videos','https://www.youtube.com/@chaitea_chinese/videos','https://www.youtube.com/@YunChineseStories/videos',...since10Sites.map(s=>s.url)]);
assert(fromPublic.every(s=>!('batch' in s)));
const yixi=[],channel='https://www.youtube.com/channel/UCKFB_rVEFEF3l-onQGvGx1A';
installShelfSites(yixi,6);
assert.equal(yixi[0].url,'https://www.youtube.com/@yixi2028/videos');
assert.equal(channelIdentity(channel),channelIdentity(yixi[0].url));
assert.equal(channelIdentity(channel),channelIdentity('https://m.youtube.com/%40YiXi2028?si=old'));
const savedSite={url:channel,name:'내 강연',category:'개인',note:'원래 강연 메모'};
const siteRows=[[fromPublic[1],7],[savedSite,11],[{url:'https://www.youtube.com/@other'},2]];
pinFeaturedSites(siteRows);
assert.deepEqual(siteRows.map(([,i])=>i),[11,7,2]);
pinFeaturedSites(siteRows);
assert.deepEqual(siteRows.map(([,i])=>i),[11,7,2]);
const yunRow=[fromPublic[2],12];
const both=[yunRow,siteRows[1],siteRows[0],siteRows[2]];
pinFeaturedSites(both);
assert.deepEqual(both.map(([,i])=>i),[11,12,7,2]);
pinFeaturedSites(both);
assert.deepEqual(both.map(([,i])=>i),[11,12,7,2]);
const onlyYun=[siteRows[1],[{url:'https://youtube.com/channel/UCDP-hyB52kR_arwiD6y475g'},12]];
pinFeaturedSites(onlyYun);
assert.deepEqual(onlyYun.map(([,i])=>i),[12,7]);
const otherRows=siteRows.slice(1);
pinFeaturedSites(otherRows);
assert.deepEqual(otherRows.map(([,i])=>i),[7,2]);
mergeSites(yixi,[{...savedSite}],true);
installShelfSites(yixi,6);
mergeSites(yixi,[{...savedSite,note:'나중 메모'}],true);
assert.deepEqual(yixi,[savedSite,...fromPublic.slice(1)]);
yixi.shift();installShelfSites(yixi,7);assert.deepEqual(yixi,fromPublic.slice(1));
const newVideos=[];
installShelfVideos(newVideos,7);
assert.deepEqual(newVideos.map(clipId),["Pi2lV3H_6gM","0b7IPUJqp0E","wGvqE-kcW1I","z3bLgcHSXe0","cqIhBVsstsY","fE_eB4NOnAk","PCfWhIfU32Q","n37Ebggrz6E","wM6JjXC2wqM","ahU3yQ-Rzqo",...addedIds,...latestIds]);
assert.equal(newVideos.map(v=>v.category).join(','),'단어 공부,일상 편,어순 편,어순 편,단어 공부,듣기,발음 편,일상 편,듣기,단어 공부,듣기,단어 공부,'+latestCategories.join(','));
const earlier={name:'내 발음 영상',url:'https://youtu.be/PCfWhIfU32Q?si=old',note:'원래 메모',category:'내 복습'};
const imported=[{...earlier}];
installShelfVideos(imported,7);
assert.equal(imported.length,12+latestIds.length);
assert.deepEqual(imported[0],earlier);
const channelAliases=[["UCKlkq5f_g8lufQfXnFYcG3Q","realchinese2534"],["UCwk1mPtTL0VpxHh1uXrYOLw","langdyssja"],["UC8T0Jmj27LQMdpSeAuTcnSg","chaitea_chinese"],
  ["UC_x80P9ENXiFDnkNRMmufKw","Hongmeizhixing"],["UCpCptm9uaD4s93YMAk5jiiw","mimi_Chinese"],["UCq1rXvnh1fPw6YCNbb4GcrQ","hongmei.studio"],...golfChannels];
for(const [id,handle] of channelAliases){
  assert.equal(channelIdentity('https://youtube.com/channel/'+id+'/videos'),channelIdentity('https://m.youtube.com/@'+handle));
}
const myChannels=channelAliases.slice(0,2).map(([id])=>({url:'https://www.youtube.com/channel/'+id,note:'내 채널 메모',name:'저장된 채널',category:'개인'}));
const librarySites=structuredClone(myChannels);
installShelfSites(librarySites,7);
assert.equal(librarySites.length,6+golfSites.length);
assert.deepEqual(librarySites.slice(0,2),myChannels);
assert.equal(librarySites[2].url,'https://www.youtube.com/@chaitea_chinese/videos');
assert.equal(librarySites[2].category,'공부 방법론');
mergeSites(librarySites,[{url:'https://youtube.com/@chaitea_chinese',name:'차이티',note:'내 방법',category:'복습'}],true);
assert.equal(librarySites.length,6+golfSites.length);
assert.equal(librarySites[2].note,'내 방법');
librarySites.splice(2,1);
installShelfSites(librarySites,8);
assert.equal(librarySites.length,5+golfSites.length);
assert.equal(librarySites[2].name,'Yun Chinese Stories');
const fromBatch5=[];
installShelfVideos(fromBatch5,5);
assert.deepEqual(fromBatch5.map(clipId),["32AXt6zCig4","zG1RFYs4om0","29mCJIpSf7I","LUGoqHr9d_A","OI1lA9kJ--Y","0vxM8ZEvKGw","Pi2lV3H_6gM","0b7IPUJqp0E","wGvqE-kcW1I","z3bLgcHSXe0","cqIhBVsstsY","fE_eB4NOnAk","PCfWhIfU32Q","n37Ebggrz6E","wM6JjXC2wqM","ahU3yQ-Rzqo",...addedIds,...latestIds]);
assert(!fromBatch5.some(v=>'batch' in v));
console.log('OK: batches 5–14, Shorts, channel aliases, custom notes and removals');

// Exercise the same category rules and row indices as both library views.
{
  const lib=fs.readFileSync('library.js','utf8');
  new vm.Script(lib);
  assert(sw.includes("'./library.js'"));
  const videos=[
    {url:'https://example.org/map',category:'문화'},
    {url:'https://youtu.be/abc?si=test',category:'중드'},
    {url:'https://example.org/listen',category:'듣기 편'}
  ];
  const sites=[
    {url:'https://www.youtube.com/@YunChineseStories/videos',category:'듣기'},
    {url:'https://www.youtube.com/@yixi2028/videos',category:'듣기'},
    {url:'https://example.org/channel',category:'중드 편'}
  ];
  const data=[{zh:'你好',topic:'중드 편'}];
  const originals=[['https://www.youtube.com/watch?v=abc','제목',sites[2],'drama']];
  const {libraryRows:rows,videoEntry,videoCourses,courseSections,videoHeading}=vm.runInNewContext(
    html.slice(html.indexOf('function videoKey('),html.indexOf('function addRecommendations('))+
    html.slice(html.indexOf('const commonCategories='),html.indexOf('function categoryRows('))+
    html.slice(html.indexOf('function videoLesson('),html.indexOf('function videoCards('))+
    html.slice(html.indexOf('const janeSite='),html.indexOf('function renderSites('))+
    lib.slice(0,lib.indexOf('const libraryViews='))+'\n({libraryRows,videoEntry,videoCourses,courseSections,videoHeading})',
    {URL,videos,sites,data,originals});
  assert.equal(rows().length,7);
  assert.equal(rows().filter(r=>r.kind==='culture').length,1);
  assert.equal(rows().filter(r=>r.kind==='home')[0].item,data[0]);
  assert.equal(rows('중드 편').map(r=>r.tab).join(','),'drama,drama');
  assert.equal(rows('듣기').map(r=>r.kind+r.i).join(','),'videos2,sites1,sites0');
  assert.equal(rows('듣기')[1].item,sites[1]);
  videos[1].category='일상';
  assert.equal(rows('중드 편').length,1);
  assert.equal(rows('일상 편')[0].item,videos[1]);
  videos.splice(1,1);
  assert.equal(rows('일상 편').length,0);
  assert.equal(rows('듣기')[0].i,1);
  const part1={url:'https://youtu.be/LUGoqHr9d_A',category:'발음 편'};
  const part2=since10Videos[0],personal={url:'https://example.org/mine',category:'발음'};
  videos.push(part2,personal,part1);
  const before=videos.slice();
  assert.deepEqual(Array.from(rows('발음 편'),r=>r.item),[part1,personal,part2]);
  assert.deepEqual(Array.from(rows().filter(r=>r.category==='발음 편'),r=>r.i),[4,3,2]);
  assert.deepEqual(videos,before);
  videos[4]={...part1,category:'개인'};
  assert.deepEqual(Array.from(rows('발음 편'),r=>r.item),[part2,personal]);
  console.log('OK: library, pronunciation order, category changes, pinning, lesson links, culture and personal rows');

  // Numbers belong to the source videos even when a search or deletion hides a row.
  const lessons=[
    ['LUGoqHr9d_A','t28V2A7o3w0','63BnHOuyf9Y'],
    ['-yE1hsHicck','CBSIGD81hQk','at6QzYcf_JA','Y68vdLIwehc','JTCOPG15vq4','C7ltEALDKQE','O4hyP6AwpUw'],
    ['s0d6MN9FTk4','w1XPW1dKas0','cczBW_qhSuE','q0vNa7IAPbY','OI1lA9kJ--Y'],
    ['CSVslFfPNJk','2VdpHmBw780','2UJa5GDRqa8','PCfWhIfU32Q'],
    ['Muy9uDA5x5c','pOpZbYr3R0c','q1PFyYTdzyU','z7b5Yvd3hqU']
  ];
  const ordered=lessons.flat().map(id=>({url:'https://youtu.be/'+id+'?si=test',category:'발음 편'}));
  assert.deepEqual(ordered.map(v=>videoEntry(v).number),ordered.map((_,i)=>String(i+1).padStart(2,'0')));
  assert.deepEqual(ordered.flatMap(v=>videoEntry(v).steps),lessons.flatMap((group,i)=>group.map(()=>i+1)));
  assert.equal(videoEntry(personal),undefined);
  assert.equal(videoEntry({...part1,category:'일상 편'}),undefined);
  const sections=(items,category='발음 편')=>courseSections(videoCourses.get(category),items,v=>v,
    group=>group.map(v=>videoEntry(v)?.number||'extra').join(','));
  const full=sections(ordered);
  assert.equal((full.match(/학습 포인트/g)||[]).length,5);
  assert.match(full,/20,21,22,23/);
  const filtered=sections([ordered[7],personal,ordered[10]]);
  assert.deepEqual(Array.from(filtered.matchAll(/data-step="(\d)"/g),m=>m[1]),['2','3']);
  assert.match(filtered,/08<\/section>/);
  assert.match(filtered,/11<\/section>/);
  assert.equal(filtered.split('extra').length,2);
  assert.equal(sections([]),'');
  console.log('OK: five pronunciation stages, 23 source numbers, filtered groups and unnumbered extras');

  // A second numbered course must never shift or interleave pronunciation videos.
  const syntaxIds=['vQNdc8SQVsg','wGvqE-kcW1I','qIeQ3sYsBhk','z3bLgcHSXe0','uf9C7msSGGY','32AXt6zCig4'];
  const syntax=syntaxIds.map(id=>({url:'https://www.youtube.com/watch?v='+id,category:'어순 편'}));
  originals.push([syntax[2].url,'给 · 跟 · 对',sites[2],'syntax']);
  const extra={url:'https://example.org/syntax',category:'어순'};
  videos.push(syntax[2],extra,syntax[0],syntax[4],syntax[5],syntax[1],syntax[3]);
  const saved=videos.slice();
  const display=rows('어순 편');
  assert.deepEqual(Array.from(display,r=>r.item),[syntax[0],extra,...syntax.slice(1)]);
  assert.deepEqual(Array.from(display,r=>videoEntry(r.item)?.number),['01',undefined,'02','03','04','05','06']);
  assert.deepEqual(syntax.flatMap(v=>videoEntry(v).steps),[1,1,2,3,4,5]);
  assert.equal(display.find(r=>r.tab==='syntax').item,syntax[2]);
  assert.deepEqual(Array.from(rows().filter(r=>r.category==='어순 편'),r=>r.item),Array.from(display,r=>r.item));
  assert.deepEqual(Array.from(rows('발음 편'),r=>r.item),[part2,personal]);
  assert(rows().filter(r=>r.kind==='videos').every(r=>r.item===videos[r.i]));
  assert.deepEqual(videos,saved);
  const syntaxHTML=sections(Array.from(display,r=>r.item),'어순 편');
  assert.equal((syntaxHTML.match(/학습 포인트/g)||[]).length,5);
  assert.match(syntaxHTML,/01,02<\/section>/);
  assert.match(syntaxHTML,/그 밖의 어순 자료/);
  const onlyLast=sections([syntax[5]],'어순 편');
  assert.match(onlyLast,/data-step="5"/);
  assert.match(onlyLast,/06<\/section>/);
  assert.equal((onlyLast.match(/학습 포인트/g)||[]).length,1);
  assert.equal(videoEntry({...syntax[0],category:'발음 편'}),undefined);
  assert.equal(videoEntry({...syntax[2],url:'https://youtu.be/qIeQ3sYsBhk?si=old'}).number,'03');
  console.log('OK: word order stages, stable IDs, independent numbering and the 30-sentence lesson link');

  const listeningIds=['aBBLePTeMOA','Y5ORDpNk5Dw','B3IBOdTEf24','BKvvynV7aLo','1TjOd82LNF8','8Y3Uyw6Wtfg','FYtjACVh5kI','fE_eB4NOnAk','wM6JjXC2wqM'];
  videos.push(...listeningIds.slice(1).reverse().map(id=>({url:'https://youtu.be/'+id,category:'듣기'})),earClip);
  sites.push(...batch12Sites);
  const listening=Array.from(rows('듣기').filter(r=>r.kind==='videos'&&videoEntry(r.item)),r=>r.item);
  assert.deepEqual(listening.map(clipId),listeningIds);
  assert.deepEqual(listening.map(v=>videoEntry(v).number),['01','02','03','04','05','06','07','08','09']);
  assert.deepEqual(listening.flatMap(v=>videoEntry(v).steps),[1,1,1,2,3,3,4,4,5]);
  assert.equal((sections(listening,'듣기').match(/학습 포인트/g)||[]).length,5);
  assert.match(sections(listening.slice(1,3),'듣기'),/02,03<\/section>/);
  assert.deepEqual(Array.from(rows('듣기').filter(r=>r.kind==='sites'),r=>r.item),[sites[1],sites[0],batch12Sites[0]]);
  assert.equal(videoEntry({...earClip,category:'어순 편'}),undefined);
  console.log('OK: listening stages, stable numbers, separate video IDs and unnumbered sites');

  const dailyIds=['tFziROEnm7Y','IiKZF6s8GzU','9ixi7fOsyTA','JrbyqOrZF6s','0b7IPUJqp0E','ILU_5_FEVms','-fumK9gm7kk','n37Ebggrz6E'];
  const daily=dailyIds.map(id=>({url:'https://youtu.be/'+id+'?si=test',category:'일상 편'}));
  const dayVideo=html.match(/dayVideo='([^']+)'/)[1];
  originals.push([dayVideo,'다섯 장면으로 배우는 일상 표현',sites[2],'daily']);
  videos.push(...daily.slice().reverse());
  const stored=videos.slice();
  const dailyRows=rows('일상 편');
  assert.deepEqual(Array.from(dailyRows,r=>r.item),daily);
  assert.deepEqual(daily.map(v=>videoEntry(v).number),['01','02','03','04','05','06','07','08']);
  assert.deepEqual(daily.flatMap(v=>videoEntry(v).steps),[1,1,2,3,3,4,4,5]);
  assert.deepEqual(Array.from(dailyRows.filter(r=>r.tab==='daily'),r=>r.item),[daily[3]]);
  assert.equal((sections(daily,'일상 편').match(/학습 포인트/g)||[]).length,5);
  assert.match(sections(daily.slice(3,5),'일상 편'),/data-step="3".*04,05<\/section>/);
  assert.deepEqual(Array.from(rows().filter(r=>r.category==='일상 편'),r=>r.item),daily);
  assert.deepEqual(videos,stored);
  assert.equal(videoEntry({...daily[0],category:'발음 편'}),undefined);
  console.log('OK: daily stages, filtered numbers, source order and the 25-sentence lesson link');

  const dramaIds=['GtnAyYCk80k','vp6LmZm4bdc','zG1RFYs4om0'];
  const drama=dramaIds.map(id=>({url:'https://youtu.be/'+id+'?t=12&si=old',category:'중드 편'}));
  originals.push(['https://www.youtube.com/shorts/GtnAyYCk80k','하루 세 문장',sites[2],'drama']);
  videos.push(drama[2],drama[0],drama[1]);
  const beforeDrama=structuredClone(videos);
  const course=videoCourses.get('중드 편');
  assert.equal(course.index.size,3);
  const savedDrama=rows('중드 편').filter(r=>r.kind==='videos');
  assert.deepEqual(Array.from(savedDrama,r=>r.item),drama);
  assert.deepEqual(drama.map(v=>Array.from(videoEntry(v).steps)),[[1],[2,3],[4,5]]);
  assert.equal(savedDrama.find(r=>r.tab==='drama').item,drama[0]);
  const clips=[];
  const staged=courseSections(course,savedDrama,r=>r.item,(group,segment)=>{
    const {item,i}=group[0];
    assert.equal(group.length,1);
    assert.equal(item,videos[i]);
    assert.equal(videoKey(segment.url),videoKey(item.url));
    clips.push([videoEntry(item).number,new URL(segment.url).searchParams.get('t'),segment.detail.replace(/<[^>]*>/g,'')]);
    return segment.detail;
  });
  assert.match(staged,/영상 3편 · 학습 구간 5개/);
  assert.equal((staged.match(/학습 포인트/g)||[]).length,5);
  assert.deepEqual(clips,[
    ['01',null,'학습 구간 00:00~00:20'],
    ['02',null,'학습 구간 전반 · 00:00~02:39'],
    ['02','159s','학습 구간 후반 · 02:39~04:53'],
    ['03',null,'학습 구간 전반 · 00:00~21:05'],
    ['03','1265s','학습 구간 후반 · 21:05~35:39']
  ]);
  const filteredDrama=sections([drama[2]],'중드 편');
  assert.deepEqual(Array.from(filteredDrama.matchAll(/data-step="(\d)"/g),m=>m[1]),['4','5']);
  assert.equal((filteredDrama.match(/03<\/section>/g)||[]).length,2);
  assert.deepEqual(structuredClone(videos),beforeDrama);
  drama[1].category='개인';
  assert.deepEqual(Array.from(rows('중드 편').filter(r=>r.kind==='videos'),r=>r.item),[drama[0],drama[2]]);
  assert.equal(videoEntry(drama[2]).number,'03');
  console.log('OK: three drama videos, five time ranges, stable edit indices and filtered segments');

  const vocabIds=['MYUX6HFXKxc','Pi2lV3H_6gM','JkdKGzWwa6U','ahU3yQ-Rzqo','cqIhBVsstsY','lhfMDNycmsk','v-Nk41XXt7M'];
  const vocab=vocabIds.map(id=>({url:'https://youtu.be/'+id+'?si=old',category:'단어 공부'}));
  const myWord={url:'https://example.org/word',category:'단어 공부',name:'내 단어'};
  videos.push(vocab.at(-1),myWord,...vocab.slice(0,-1).reverse());
  const storedWords=videos.slice();
  const wordLibrary=rows('단어 공부');
  const wordRows=wordLibrary.filter(r=>r.kind==='videos');
  assert(!wordLibrary.some(r=>golfSites.includes(r.item)));
  assert(!wordLibrary.some(r=>golfVideos.includes(r.item)));
  assert.equal(videoCourses.get('단어 공부').tab,null);
  assert.deepEqual(Array.from(wordRows,r=>r.item),[vocab[0],myWord,...vocab.slice(1)]);
  assert(wordRows.every(r=>!r.tab&&r.item===videos[r.i]));
  assert.deepEqual(vocab.map(v=>videoEntry(v).number),['01','02','03','04','05','06','07']);
  assert.deepEqual(vocab.flatMap(v=>videoEntry(v).steps),[1,2,2,3,4,4,5]);
  const wordHTML=sections(Array.from(wordRows,r=>r.item),'단어 공부');
  assert.equal((wordHTML.match(/학습 포인트/g)||[]).length,5);
  assert.match(wordHTML,/그 밖의 단어 공부 자료/);
  assert.match(wordHTML,/幅\(fú\).*2성/);
  const adverb=sections([vocab[5]],'단어 공부');
  assert.match(adverb,/data-step="4".*06<\/section>/);
  assert.equal((adverb.match(/학습 포인트/g)||[]).length,1);
  assert.deepEqual(videos,storedWords);
  assert.equal(videoEntry({...vocab[1],category:'개인'}),undefined);
  assert.match(wordHTML,/data-step="5".*07<\/section>/);
  videos.push(...golfVideos);
  const golfRows=rows('골프');
  assert.deepEqual(Array.from(golfRows,r=>r.item),[...golfVideos,...golfSites]);
  assert.equal(videoCourses.has('골프'),false);
  assert(golfRows.every(r=>!videoEntry(r.item)&&!r.tab&&r.item===(r.kind==='sites'?sites:videos)[r.i]));
  assert(!rows('단어 공부').some(r=>golfVideos.includes(r.item)));
  assert.equal(golfRows.filter(r=>r.kind==='golf').length,5);
  console.log('OK: seven vocabulary videos in five stages, independent golf shelf with no course numbers');

  const methodIds=['0vxM8ZEvKGw','U4vEOqFxcD8','zSBC-qQM0rk','L80QQ9s_FNk','29mCJIpSf7I','IZBXug4J9eo'];
  const study=methodIds.map(id=>({url:'https://youtu.be/'+id+'?si=old',category:'공부 방법론'}));
  videos.push(...study.slice().reverse());
  sites.push({...recommended[0],url:janeAlias});
  const methodRows=rows('공부 방법론');
  assert.equal(methodRows.length,7);
  assert.equal(methodRows[6].kind,'sites');
  assert.equal(clipId({url:methodRows[6].extra}),methodIds[3]);
  assert.deepEqual(Array.from(methodRows.slice(0,6),r=>r.item),study);
  assert(methodRows.slice(0,6).every(r=>r.item===videos[r.i]));
  assert.deepEqual(study.flatMap(v=>videoEntry(v).steps),[1,2,3,3,4,5]);
  assert.deepEqual(study.map(v=>videoEntry(v).number),['01','02','03','04','05','06']);
  const methodHTML=sections(study,'공부 방법론');
  assert.equal((methodHTML.match(/학습 포인트/g)||[]).length,5);
  assert.equal((methodHTML.match(/관련 학습편/g)||[]).length,5);
  assert.match(methodHTML,/03,04<\/section>/);
  const janeOnly=sections([study[3]],'공부 방법론');
  assert.match(janeOnly,/data-step="3".*관련 학습편.*귀뚫기 4단계.*04<\/section>/);
  assert.equal((janeOnly.match(/관련 학습편/g)||[]).length,1);
  assert.equal(videoEntry(myJane),undefined);
  assert(!wordHTML.includes('관련 학습편'));
  console.log('OK: study methods, six videos, five related study guides and original site recommendation');

  const map={...oldMap,category:'문화'};
  videos.push(map);
  const culture=videoCourses.get('문화'),savedMap=rows('문화');
  assert.equal(culture.index.size,1);
  assert.deepEqual(Array.from(videoEntry(map).steps),[1,2,3,4,5]);
  assert.equal(savedMap.length,2); // One personal link and a single saved source.
  const segments=[];
  const cultureHTML=courseSections(culture,savedMap,r=>r.item,(group,segment)=>{
    if(!segment)return 'personal';
    assert.equal(group.length,1);
    assert.equal(videos[group[0].i],map);
    assert.equal(videoKey(segment.url),videoKey(map.url));
    assert.equal(videoHeading(map,segment),oldMap.name);
    const start=Number.parseInt(new URL(segment.url).searchParams.get('t')||'0');
    const review=segment.review.match(/&t=(\d+)s/);
    segments.push([videoEntry(map).number+segment.suffix,start,review?Number(review[1]):null,
      segment.detail.replace(/<[^>]+>/g,'')]);
    return segment.detail+segment.review;
  });
  assert.deepEqual(segments,[
    ['01-①',0,null,'학습 구간 00:00~01:28'],
    ['01-②',88,254,'학습 구간 01:28~04:52'],
    ['01-③',292,448,'학습 구간 04:52~07:52'],
    ['01-④',472,602,'학습 구간 07:52~10:44'],
    ['01-⑤',644,666,'학습 구간 10:44~12:41']
  ]);
  assert.match(cultureHTML,/영상 1편 · 학습 구간 5개/);
  for(const label of ['학습 포인트','관련 학습편','주요 중국어 어휘','실전 회화 예시']){
    assert.equal(cultureHTML.split(label).length-1,5);
  }
  assert.match(cultureHTML,/陕西.*Shǎnxī.*山西.*Shānxī/);
  assert.match(cultureHTML,/我想去四川旅游。.*쓰촨으로 여행 가고 싶어요/);
  assert.match(cultureHTML,/그 밖의 문화 자료.*personal/);
  for(const stage of culture.stages){
    assert(stage.words.length&&stage.examples.length&&stage.examples.length%2===0);
    assert([...stage.words,...stage.examples].every(line=>line.length===3&&line.every(Boolean)));
  }
  map.category='기타';
  assert.equal(videoEntry(map),undefined);
  assert(!sections(Array.from(rows('문화'),r=>r.item),'문화').includes('pronStage'));
  console.log('OK: culture, one source, five chapter links, four review times, vocabulary, dialogue and user edits');
}
const ctx = {URL};
vm.runInNewContext(html.slice(html.indexOf('function make('),html.indexOf('const signature=')),ctx);
vm.runInNewContext(core+helpers+'\nthis.rows=drRows;',ctx);
const {planFor,recordResult,reviewQueue,historyOf,dueStep,safeSource,loadDrama,rows} = ctx;
const start='2026-12-25', row={count:0,best:1,...historyOf({})};
recordResult(row,true,0,start);
assert.equal(dueStep(row,'2026-12-26'),0);
assert.equal(planFor(row,true,0,0,'2026-12-27').mode,1);
assert.equal(planFor(row,false,0,0,'2026-12-27').mode,0);
recordResult(row,true,2,'2026-12-27');
assert.equal(planFor(row,true,0,0,'2027-01-01').level,1);
recordResult(row,true,7,'2027-01-01');
assert.equal(planFor(row,true,0,0,'2027-01-05').step,11);
recordResult(row,true,11,'2027-01-05');
assert.equal(reviewQueue([row],'2027-01-06').length,0);
const hard={count:0};
for(let i=0;i<3;i++)recordResult(hard,false,0,start);
assert.equal(hard.misses,3);
// Available for manual practice right away, scheduled for tomorrow.
assert.equal(hard.review,true);
assert.equal(reviewQueue([hard],start).length,0);
assert.equal(reviewQueue([{review:true},hard],'2026-12-26')[0],hard);
recordResult(hard,true,0,start);
assert.equal(hard.misses,0);
assert.equal(reviewQueue([hard],start).length,0);
assert.equal(reviewQueue([hard],'2026-12-26').length,1);
recordResult(hard,true,0,'2026-12-26');
assert.equal(reviewQueue([hard],'2026-12-26').length,0);
assert.equal(dueStep(hard,'2027-02-01'),2);
recordResult(hard,true,2,'2027-02-01');
assert.equal(dueStep(hard,'2027-02-01'),0);
assert.equal(dueStep(hard,'2027-02-02'),7);
assert.equal(safeSource('javascript:alert(1)'),'');
assert.equal(safeSource('https://a:b@example.com/'),'');
const old={topic:'A',day:start,first:start,done:[2],zh:'你好',ko:'안녕',py:'',count:4,best:2};
loadDrama([old,{...old,day:'2026-12-26',episode:'1화',place:'인사',source:'https://example.org/',misses:3}]);
assert.equal(rows[0].count,4);
assert.equal(dueStep(rows[0],'2027-01-03'),7);
assert.equal(rows[1].place,'인사');
assert.equal(rows[1].misses,3);
assert.equal(rows[1].source,'https://example.org/');
console.log('OK: scripts, shell, IDs, review calendar, delays, misses, legacy and current records, URL safety');

// Keep the listening list tied to the original, timestamped lesson texts.
const listeningScript = fs.readFileSync('listening.js','utf8');
new vm.Script(listeningScript);
const boundaryCode = listeningScript.slice(listeningScript.indexOf('const chunks ='),listeningScript.indexOf('const hints ='));
const boundaries = vm.runInNewContext(boundaryCode+'\nchunks');
const builtIn = ['dayRows','sentences'].flatMap(key=>{
  const start = html.indexOf(key+'=[')+key.length+1;
  return JSON.parse(html.slice(start,html.indexOf(']',start)+1));
});
assert.equal(boundaries.size,builtIn.length);
const {segment}=vm.runInNewContext(fs.readFileSync('clip.js','utf8')+'\noriginalAudio',{URL,URLSearchParams});
assert.equal(segment('https://youtube.com.example/watch?v=JrbyqOrZF6s'),null);
assert.equal(segment('https://youtu.be/JrbyqOrZF6s?t=1m2s&end=65').b,65);
assert.equal(segment('https://youtube.com/shorts/w1XPW1dKas0#t=3').a,3);
const {fiveLessons:course,fiveCourse,fiveGroups,fiveDisplay,fiveStages,fivePreviousIds,fiveReviewCourse}=vm.runInNewContext(fs.readFileSync('five.js','utf8')+'\n({fiveLessons,fiveCourse,fiveGroups,fiveDisplay,fiveStages,fivePreviousIds,fiveReviewCourse})');
assert.deepEqual(Array.from(fivePreviousIds),[66,67,68,69,70,71,72,73,74,75,41,42,43,44,45,91,92,93,94,95,31,32,33,34,35,1,101,102,103,5,110,111,18,19,20,61,62,63,64,65,86,87,88,89,90,51,52,53,54,55,46,47,48,49,50,76,77,78,79,80,104,105,8,106,10,81,82,83,84,85,56,57,58,59,60,107,108,13,14,109,96,97,98,99,100,26,27,115,29,30,112,113,23,114,25,36,37,38,39,40]);
assert.equal(fiveStages.length,5);
assert(fiveStages.every(s=>s.sets.length===4&&s.title&&s.goal&&s.point&&s.related&&s.criterion));
assert.deepEqual(Array.from(fiveCourse,r=>r.id),[20,116,117,118,2,73,75,119,120,121,122,123,69,124,125,18,67,126,9,127,128,3,129,5,130,131,132,133,34,86,134,135,97,136,137,138,139,140,141,8,61,41,35,62,142,143,144,76,77,145,146,45,147,148,149,91,47,150,151,87,152,153,6,10,154,106,13,14,155,56,156,157,158,159,114,1,160,161,15,27,19,162,59,60,40,163,164,165,23,22,21,24,30,166,167,26,168,68,70,112]);
assert.equal(course.length,168);
assert.equal(fiveReviewCourse.length,161);
assert(fivePreviousIds.every(id=>fiveReviewCourse.includes(course[id-1])));
assert.equal(fiveCourse.length,100);
assert.equal(new Set(fiveCourse).size,100);
for(const [i,r] of fiveCourse.entries()){
  assert(r.zh.replace(/[^\p{Script=Han}]/gu,'').length>=8,r.zh);
  assert.equal(r.topic,fiveCourse[i-i%5].topic);
}
// Exercise the collection from the same fiveCourse that feeds the widget.
{
  const controls=new Map();
  const $=id=>{
    if(!controls.has(id))controls.set(id,{
      value:'',options:[{}],children:[],add(option){this.options.push(option)},addEventListener(){}
    });
    return controls.get(id);
  };
  const values=new Map(),storageKey='mychn.widget.v1';
  const localStorage={getItem:key=>values.get(key)||null,setItem:(key,v)=>values.set(key,v)};
  const sent=[];
  let today=20780;
  const widgetArchive=vm.runInNewContext(fs.readFileSync('widget-history.js','utf8')+'\nwidgetArchive',{
     $,fiveCourse,fivePreviousIds,fiveLessons:course,dayRows:[],sentences:[],localStorage,window:{addEventListener(){}},
    localDay:()=>new Date(today*86400000).toISOString().slice(0,10)
  });
  const library=vm.runInNewContext(fs.readFileSync('library.js','utf8')+'\nlibraryViews',{
    $,fiveCourse,fiveDisplay,fiveStages,widgetArchive,esc:String,txt:(id,value)=>{$(id).textContent=value},
    localStorage,navigator:{userAgent:'Android'},crypto:require('node:crypto').webcrypto,
    location:{assign:href=>sent.push(href)},
    Option:function(label,value){this.text=label;this.value=value}
  });
  const links=()=>[...$('courseRows').innerHTML.matchAll(/href="#speak\/(\d+)"/g)].map(m=>Number(m[1]));
  library.showCourse();
  assert.equal($('courseGroup').options.length,21);
  assert.deepEqual(links(),Array.from(fiveCourse,r=>r.id));
  assert.equal($('courseCount').textContent,'100 / 100');
  for(const label of ['학습 목표','학습 포인트','관련 학습편','완성 기준']){
    assert.equal($('courseRows').innerHTML.split(label).length-1,5);
  }
  for(const [i,stage] of fiveStages.entries()){
    $('courseStages').onclick({target:{dataset:{stage:String(i+1)}}});
    assert.deepEqual(links(),Array.from(fiveCourse.slice(i*20,i*20+20),x=>x.id));
    assert($('courseRows').innerHTML.includes(stage.title));
    assert.equal($('courseCount').textContent,'20 / 100');
  }
  $('courseClear').onclick();
  for(const [i,r] of fiveCourse.entries()){
    $('courseQuery').value=String(i+1);
    $('courseQuery').oninput();
    assert.deepEqual(links(),[r.id]);
    assert($('courseRows').innerHTML.includes(fiveDisplay(r,r.zh)));
  }
  $('courseClear').onclick();
  for(let i=0;i<20;i++){
    $('courseGroup').value=String(i+1);
    $('courseGroup').onchange();
    assert.deepEqual(links(),Array.from(fiveCourse.slice(i*5,i*5+5),r=>r.id));
  }
  $('courseClear').onclick();
  for(const word of ['wo you yi jian','我 有一件','너한테 할 말']){
    $('courseQuery').value=word;
    $('courseQuery').oninput();
    assert(links().includes(1));
  }
  assert.equal($('courseGroup').options.length,21);
  $('courseClear').onclick();
  const pack=(set,day)=>[day,...fiveCourse.slice((set-1)*5,set*5).map(x=>x.id+54)].join('-');
  const old=today+'-55-56-57-58-59';
  const current=()=>widgetArchive.currentCourse();
  assert.equal(current(),null);
  // A restored build 34 window keeps its start number, date and actual archived IDs.
  for(let offset=0;offset<100;offset++){
    const ids=Array.from({length:5},(_,j)=>54+fivePreviousIds[(offset+j)%100]);
    const row=[today-1,...ids].join('-');
    const saved=JSON.stringify({sets:[row],stars:ids,restart:row});
    values.set(storageKey,saved);
    assert.equal(current().number,offset+1);
    assert.equal(current().day,2);
    assert.deepEqual(Array.from(widgetArchive.read().stars),ids);
    assert.deepEqual(Array.from(widgetArchive.read().sets),[row]);
    today+=2;
    assert.equal(current().number,(offset+5)%100+1);
    assert.equal(current().day,1);
    assert.equal(values.get(storageKey),saved);
    today-=2;
  }
  values.clear();
  // Build 24's first set is now set 6. Its start day, IDs and stars are unchanged.
  const from24=[today-1,55,155,156,157,59].join('-');
  const backup24=JSON.stringify({sets:[from24],stars:[155]});
  values.set(storageKey,backup24);
  assert.equal(current().set,6);
  assert.equal(current().day,2);
  today+=2;
  assert.equal(current().set,7);
  assert.equal(current().day,1);
  assert.equal(values.get(storageKey),backup24);
  values.clear();today-=2;
  widgetArchive.receive(old);
  assert.equal(current(),null);
  assert.equal(widgetArchive.setSchedule(0,1),false);
  assert.equal(widgetArchive.setSchedule(21,3),false);
  assert.equal(widgetArchive.setSchedule(1,4),false);
  const before=values.get(storageKey);
  assert(widgetArchive.setSchedule(20,2));
  assert.equal(values.get(storageKey),before);
  assert.equal(current().source,'manual');
  today+=2;
  assert.equal(current().set,1);
  assert.equal(current().day,1);
  assert.equal(current().source,'estimate');
  widgetArchive.receive([pack(16,today+1),pack(7,today),pack(6,today-3)].join('.'));
  assert.equal(current().set,7);
  assert.equal(current().source,'widget');
  widgetArchive.receive(pack(8,today));
  assert.equal(current(),null);
  values.clear();
  widgetArchive.receive(old.replace(/^\d+/,today)+'.'+pack(1,today));
  assert.equal(current().set,1);
  const start=today;
  for(let i=0;i<60;i++){
    today=start+i;
    const set=Math.floor(i/3)+1,day=1+i%3;
    if(day===1)widgetArchive.receive(pack(set,today));
    library.showCourse();
    assert.equal(current().set,set);
    assert.equal(current().day,day);
    assert.deepEqual(Array.from(current().lessons,r=>r.id),Array.from(fiveCourse.slice((set-1)*5,set*5),r=>r.id));
    assert.equal(current().source,'widget');
    assert.equal(links().length,100);
    assert.equal(new Set(links()).size,100);
    assert.deepEqual(links(),Array.from(fiveCourse,r=>r.id));
    const active=widgetArchive.coursePlan().groups.find(g=>g.current);
    assert.equal(active.order,set);
    assert.deepEqual(links().slice((set-1)*5,set*5),Array.from(active.lessons,r=>r.id));
    assert($('courseRows').innerHTML.includes('현재 위젯'));
    assert($('courseRows').innerHTML.includes('href="#speak/widget"'));
  }
  today++;
  assert.equal(current().source,'estimate');
  assert.equal(current().set,1);
  library.showCourse();
  assert($('courseRows').innerHTML.includes('위젯 예상'));
  assert(!$('courseRows').innerHTML.includes('현재 위젯'));
  assert.equal(widgetArchive.read().sets.length,21);
  const oldRecords=values.get(storageKey);
  for(const [i,item] of fiveCourse.entries()){
    widgetArchive.rememberTap(item);
    assert.equal(current().set,Math.floor(i/5)+1);
    assert.equal(current().lessons[i%5],item);
    assert.equal(current().source,'tap');
  }
  library.showCourse();
  assert($('courseRows').innerHTML.includes('오늘 위젯에서 연결'));
  assert.equal(values.get(storageKey),oldRecords);
  today++;
  assert.equal(current().source,'estimate');
  widgetArchive.receive(pack(4,today),fiveCourse[18]);
  assert.equal(current().source,'widget');
  assert.equal(current().lessons[3],fiveCourse[18]);
  widgetArchive.receive(pack(5,today),fiveCourse[24]);
  assert.equal(current().lessons[4],fiveCourse[24]);
  assert.equal(current().source,'tap');
  // Build 27 can replace a set on day 1. Keep both assignments and all existing grades.
  values.clear();
  widgetArchive.rememberTap(null);
  const prior=pack(6,today),firstDay=pack(1,today),earlier=pack(5,today-3);
  const archived={sets:[prior,earlier],stars:[fiveCourse[26].id+54]};
  const historyBefore=JSON.stringify(course);
  assert(widgetArchive.setSchedule(6,1));
  widgetArchive.merge(archived);
  assert.equal(current().set,6);
  const packet=[firstDay,prior,earlier].join('.');
  widgetArchive.receive(packet,fiveCourse[0]);
  assert.equal(current().set,1);
  assert.equal(current().day,1);
  assert.equal(current().source,'widget');
  assert.equal(current().lessons[0].id,20);
  assert.deepEqual([...widgetArchive.read().sets],[firstDay,prior,earlier]);
  assert.deepEqual([...widgetArchive.read().stars],[fiveCourse[26].id+54]);
  const restartBackup=JSON.parse(values.get(storageKey));
  widgetArchive.receive(packet);
  assert.equal(values.get(storageKey),JSON.stringify(restartBackup));
  today+=3;
  assert.equal(current().set,2);
  today-=3;
  values.clear();
  widgetArchive.merge(archived);
  widgetArchive.merge(restartBackup);
  assert.equal(current().set,1);
  for(let i=1;i<=3;i++){
    today++;
    assert.equal(current().set,i===3?2:1);
    assert.equal(current().day,i%3+1);
  }
  widgetArchive.receive(pack(2,today));
  assert.equal(current().source,'widget');
  assert.equal(current().set,2);
  assert.equal(JSON.stringify(course),historyBefore);
  assert.deepEqual([...widgetArchive.read().stars],[fiveCourse[26].id+54]);
  // A new selection may return to an existing set from today. Only the direct
  // widget transmission is authoritative if a backup has a conflicting anchor.
  const rows=[pack(2,today)];
  let priorBackup;
  for(const set of [5,20,2,5,1,20]){
    const selected=pack(set,today);
    const oldIndex=rows.indexOf(selected);
    if(oldIndex>=0)rows.splice(oldIndex,1);
    rows.unshift(selected);
    widgetArchive.receive(rows.join('.'),fiveCourse[set*5-1]);
    if(priorBackup)widgetArchive.merge(priorBackup);
    assert.equal(current().source,'widget');
    assert.equal(current().set,set);
    assert.equal(current().day,1);
    assert.deepEqual([...widgetArchive.read().sets].slice(0,rows.length),rows);
    assert.equal(widgetArchive.read().sets.length,rows.length+3);
    assert.deepEqual([...widgetArchive.read().stars],[fiveCourse[26].id+54]);
    priorBackup=widgetArchive.read();
  }
  today+=3;
  assert.equal(current().set,1);
  assert.equal(JSON.stringify(course),historyBefore);
  const rolling=(number,day)=>[day,...Array.from({length:5},(_,i)=>fiveCourse[(number-1+i)%100].id+54)].join('-');
  const displayNumbers=()=>Array.from(current().lessons,item=>fiveCourse.indexOf(item)+1);
  const anchor=today;
  const priorRows=widgetArchive.read().sets;
  const row23=rolling(23,today);
  widgetArchive.receive([row23,...priorRows].join('.'),fiveCourse[22]);
  const saved23=widgetArchive.read();
  assert.deepEqual([...saved23.stars],[fiveCourse[26].id+54]);
  assert.deepEqual([...saved23.sets].slice(1),[...priorRows]);
  for(let i=0;i<=60;i++){
    today=anchor+i;
    assert.equal(current().day,1+i%3);
    assert.equal(current().source,i<3?'widget':'estimate');
    assert.deepEqual(displayNumbers(),Array.from({length:5},(_,j)=>(22+Math.floor(i/3)*5+j)%100+1));
  }
  today=anchor;
  for(const number of [28,98,19,100,23]){
    const head=rolling(number,today);
    widgetArchive.receive([head,...widgetArchive.read().sets.filter(s=>s!==head)].join('.'),fiveCourse[number-1]);
    assert.equal(current().number,number);
    assert.equal(current().source,'widget');
    library.showCourse();
    assert.deepEqual(links().slice(0,5),Array.from(current().lessons,item=>item.id));
    assert.equal(new Set(links()).size,100);
    assert.equal(links().length,100);
  }
  assert.deepEqual(displayNumbers(),[23,24,25,26,27]);
  assert.deepEqual([...widgetArchive.read().stars],[fiveCourse[26].id+54]);
  const after=JSON.parse(values.get(storageKey));
  values.clear();widgetArchive.rememberTap(null);
  widgetArchive.merge(after);
  assert.deepEqual(displayNumbers(),[23,24,25,26,27]);
  assert.equal(JSON.stringify(course),historyBefore);
  values.clear();
  assert(widgetArchive.setStart(23,1));
  assert.deepEqual(displayNumbers(),[23,24,25,26,27]);
  today+=3;
  assert.deepEqual(displayNumbers(),[28,29,30,31,32]);
  for(let n=1;n<=100;n++){
    const last=fiveCourse[(n+3)%100];
    widgetArchive.rememberTap(last,n);
    assert.equal(current().number,n);
    assert.equal(current().lessons[4],last);
  }
  assert.equal(widgetArchive.read().sets.length,0);
  // The 60-day calendar follows the first choice rather than sliding by five on every refresh.
  const dayOf=s=>Date.parse(s+'T00:00:00Z')/86400000;
  const iso=d=>new Date(d*86400000).toISOString().slice(0,10);
  for(const origin of [1,19,23,98,100]){
    values.clear();widgetArchive.rememberTap(null);
    const startDay=dayOf('2026-12-24');
    const expected=Array.from({length:100},(_,i)=>fiveCourse[(origin-1+i)%100].id);
    for(let elapsed=0;elapsed<=62;elapsed++){
      today=startDay+elapsed;
      if(!(elapsed%3)&&elapsed!==6&&elapsed!==12){
        const head=rolling((origin-1+elapsed/3*5)%100+1,today);
        widgetArchive.receive(head);
      }
      const savedBefore=JSON.stringify([...values]);
      const plan=widgetArchive.coursePlan();
      assert.equal(plan.firstNumber,origin);
      assert.equal(plan.from,iso(startDay+Math.floor(elapsed/60)*60));
      assert.equal(plan.to,iso(startDay+Math.floor(elapsed/60)*60+59));
      assert.equal(plan.day,elapsed%60+1);
      assert.equal(plan.groups.length,20);
      const active=plan.groups.filter(g=>g.current);
      assert.equal(active.length,1);
      assert.equal(active[0].order,Math.floor(elapsed%60/3)+1);
      assert.equal(active[0].number,current().number);
      for(const [index,g] of plan.groups.entries()){
        assert.equal(g.from,iso(dayOf(plan.from)+index*3));
        assert.equal(g.to,iso(dayOf(g.from)+2));
        assert.deepEqual(Array.from(g.lessons,x=>x.id),expected.slice(index*5,index*5+5));
      }
      library.showCourse();
      assert.deepEqual(links(),expected);
      assert.equal($('courseAgenda').innerHTML.split('data-period=').length-1,20);
      assert.equal(JSON.stringify([...values]),savedBefore);
    }
  }
  values.clear();widgetArchive.rememberTap(null);
  today=dayOf('2028-02-28');
  assert(widgetArchive.setStart(23,1));
  assert.equal(widgetArchive.coursePlan().groups[0].to,'2028-03-01');
  today+=3;
  assert.equal(widgetArchive.coursePlan().groups[1].from,'2028-03-02');
  assert.equal(widgetArchive.coursePlan().day,4);
  assert.equal(widgetArchive.read().sets.length,0);
  widgetArchive.rememberTap(fiveCourse[98],98);
  const untimed=widgetArchive.coursePlan();
  assert.equal(untimed.firstNumber,98);
  assert(untimed.groups.every(g=>!g.from&&!g.to));
  widgetArchive.rememberTap(null);
  widgetArchive.receive(rolling(28,today)+'.'+rolling(23,today-3));
  assert.equal(widgetArchive.coursePlan().day,4);
  widgetArchive.receive(rolling(63,today)+'.'+rolling(28,today)+'.'+rolling(23,today-3));
  const changed=widgetArchive.coursePlan();
  assert.equal(changed.firstNumber,63);
  assert.equal(changed.day,1);
  assert.equal(widgetArchive.read().sets.length,3);
  assert.equal(JSON.stringify(course),historyBefore);
  // A confirmed widget selection is independent of both grades and archive merging.
  values.clear();widgetArchive.rememberTap(null);
  const selectedDay=today=dayOf('2024-02-28'),revision=today*86400000+3600000;
  assert(widgetArchive.setStart(1,2));
  widgetArchive.merge({sets:[rolling(26,today),rolling(18,today-3)],stars:[fiveCourse[26].id+54]});
  widgetArchive.rememberTap(fiveCourse[27],28);
  const beforeSelection=values.get(storageKey),oldManual=values.get('mychn.widget.schedule.v1');
  assert(widgetArchive.syncStart(23,today,revision));
  assert.deepEqual(displayNumbers(),[23,24,25,26,27]);
  assert.equal(widgetArchive.coursePlan().day,1);
  assert.equal(widgetArchive.coursePlan().groups[0].to,'2024-03-01');
  for(const [index,n] of [98,100,1,23].entries()){
    const latest=revision+index+1;
    assert(widgetArchive.syncStart(n,today,latest));
    assert(widgetArchive.syncStart(n,today,latest));
    assert(!widgetArchive.syncStart(5,today,latest-1));
    assert(!widgetArchive.syncStart(4,today,latest));
    assert.equal(widgetArchive.coursePlan().firstNumber,n);
    assert.equal(widgetArchive.coursePlan().day,1);
  }
  for(const [n,d,r] of [[0,today,revision+6],[101,today,revision+6],[3.5,today,revision+6],
    [42,today+1,revision+86400000],[42,today,revision+2*86400000],[42,0,revision+9]]){
    assert(!widgetArchive.syncStart(n,d,r));
  }
  assert(!widgetArchive.syncStart(55,today,revision+100,fiveCourse[0]));
  assert.equal(values.get(storageKey),beforeSelection);
  assert.equal(values.get('mychn.widget.schedule.v1'),oldManual);
  for(let i=0;i<=60;i++){
    today=selectedDay+i;
    widgetArchive.rememberTap(fiveCourse[97],98);
    const plan=widgetArchive.coursePlan();
    assert.equal(plan.firstNumber,23);
    assert.equal(plan.day,i%60+1);
    assert.equal(plan.groups.filter(g=>g.current).length,1);
    assert.equal(plan.now.number,(22+Math.floor(i/3)*5)%100+1);
    assert.equal(plan.now.day,i%3+1);
    assert.equal(plan.now.source,'widget');
    assert.equal(plan.now.origin,'selection');
    library.showCourse();
    assert($('courseSync').hidden);
    assert.equal(links()[0],fiveCourse[22].id);
    assert.equal(new Set(links()).size,100);
    assert.equal(values.get(storageKey),beforeSelection);
  }
  // A fresh selection of the expected next group is still day one.
  today=selectedDay+3;
  widgetArchive.receive(rolling(28,today)+'.'+rolling(23,selectedDay));
  assert.equal(widgetArchive.coursePlan().day,4);
  assert(widgetArchive.syncStart(28,today,revision+3*86400000));
  assert.equal(widgetArchive.coursePlan().firstNumber,28);
  assert.equal(widgetArchive.coursePlan().day,1);
  assert.equal(JSON.stringify(course),historyBefore);
  // A preview or an outgoing request cannot replace the stored schedule. Only
  // Android's return link confirms it. This fake browser never contacts a device.
  today=Math.floor(Date.now()/86400000);
  const fakeButton=()=>({dataset:{},setAttribute(){},classList:{toggle(){}}});
  const picker=$('courseStart');
  picker.scrollIntoView=()=>{};
  $('startLevels').children=Array.from({length:5},(_,i)=>({dataset:{level:i},setAttribute(){}}));
  $('startNumbers').children=Array.from({length:20},fakeButton);
  const beforeWeb=values.get(storageKey),beforeGrade=JSON.stringify(course);
  const savedAnchor=values.get('mychn.widget.selection.v1');
  picker.open=true;picker.ontoggle();
  for(let stage=0;stage<5;stage++){
    $('startLevels').onclick({target:$('startLevels').children[stage]});
    assert.equal($('startTitle').textContent,fiveStages[stage].title);
    for(let i=0;i<20;i++){
      const b=$('startNumbers').children[i],n=stage*20+i+1;
      assert.equal(Number(b.dataset.number),n);
      $('startNumbers').onclick({target:b});
      assert($('startPreview').innerHTML.includes(widgetArchive.block(n).range));
      assert($('startPreview').innerHTML.includes(widgetArchive.block((n+4)%100+1).range));
    }
  }
  assert.equal(sent.length,0);
  $('startApply').onclick();
  assert.match(sent[0],/^intent:\/\/speaking\/start\/100\/\d{13}#Intent;scheme=mychn-course;package=io\.github\.peoplenhpark\.mychn\.lockpreview;S\.courseKey=[0-9a-f]{32};S\.browser_fallback_url=https%3A%2F%2Fpeoplenhpark.github.io%2FMY_CHN%2F%23widget;end$/);
  const pair=values.get('mychn.widget.pair.v1');
  $('startLevels').onclick({target:$('startLevels').children[1]});
  $('startNumbers').onclick({target:$('startNumbers').children[2]});
  $('startApply').onclick();
  assert.equal(sent.length,2);
  assert(sent[1].includes('/start/23/')&&sent[1].includes('S.courseKey='+pair+';'));
  assert.equal(values.get('mychn.widget.selection.v1'),savedAnchor);
  assert(widgetArchive.syncStart(23,today,Date.now()));
  assert.deepEqual(displayNumbers(),[23,24,25,26,27]);
  today+=3;
  assert.deepEqual(displayNumbers(),[28,29,30,31,32]);
  assert.equal(widgetArchive.coursePlan().day,4);
  assert.equal(sent.length,2);
  assert.equal(values.get(storageKey),beforeWeb);
  assert.equal(JSON.stringify(course),beforeGrade);
  // The position has a separate clock and is valid for just one dated group.
  const oldSelection=values.get('mychn.widget.selection.v1');
  const pinned=widgetArchive.coursePlan();
  today-=3;
  const received=Date.now()+1000;
  assert(widgetArchive.receiveCursor(24,23,today,received));
  assert.equal(widgetArchive.currentItem(),fiveCourse[23]);
  assert(!widgetArchive.receiveCursor(25,23,today,received));
  assert(!widgetArchive.receiveCursor(28,23,today,received+1));
  assert(!widgetArchive.receiveCursor(24,23,today-1,received+2));
  const moved=widgetArchive.moveCursor(fiveCourse[26],current());
  assert.equal(moved.number,27);
  assert.equal(widgetArchive.currentItem(),fiveCourse[26]);
  assert.equal(widgetArchive.moveCursor(fiveCourse[27],current()),undefined);
  library.showCourse();
  assert($('courseRows').innerHTML.includes('27번 이어서'));
  assert($('courseRows').innerHTML.includes('aria-current="step"'));
  assert.equal(values.get('mychn.widget.selection.v1'),oldSelection);
  assert.equal(values.get(storageKey),beforeWeb);
  assert.equal(JSON.stringify(course),beforeGrade);
  today+=2;
  assert.equal(widgetArchive.currentItem(),fiveCourse[26]);
  today++;
  assert.equal(widgetArchive.currentItem(),null);
  assert.equal(widgetArchive.coursePlan().from,pinned.from);
  assert.equal(widgetArchive.coursePlan().day,4);
  assert.equal(current().number,28);
  values.clear();widgetArchive.rememberTap(null);
  today=dayOf('2024-02-28');
  const legacyTime=today*86400000+36000000;
  assert(widgetArchive.receiveCursor(1,98,today,legacyTime));
  assert.equal(widgetArchive.currentItem(),fiveCourse[0]);
  today+=3;
  assert(widgetArchive.receiveCursor(4,3,today,legacyTime+3*86400000));
  assert.equal(widgetArchive.coursePlan().firstNumber,98);
  assert.equal(widgetArchive.coursePlan().day,4);
  assert.equal(widgetArchive.currentItem(),fiveCourse[3]);
  assert.equal(widgetArchive.read().sets.length,0);
  assert(widgetArchive.syncStart(3,today,legacyTime+3*86400000+1000));
  assert.equal(widgetArchive.currentItem(),null);
  assert.equal(widgetArchive.coursePlan().day,1);
  const storedBeforeResume=JSON.stringify([...values]);
  assert.equal(sent.length,2);
  assert.equal($('resumePanel').hidden,false);
  $('resumeWidget').onclick();
  assert.equal(sent[2],'intent://speaking/resume#Intent;scheme=mychn-course;package=io.github.peoplenhpark.mychn.lockpreview;S.browser_fallback_url=https%3A%2F%2Fpeoplenhpark.github.io%2FMY_CHN%2F%23speak%2Fwidget;end');
  assert.equal(JSON.stringify([...values]),storedBeforeResume);
  assert.equal(JSON.stringify(course),beforeGrade);
  assert(widgetArchive.receiveCursor(5,3,today,legacyTime+3*86400000+2000));
  assert.equal(widgetArchive.currentItem(),fiveCourse[4]);
  assert.equal(widgetArchive.coursePlan().day,1);
  assert.equal(widgetArchive.read().sets.length,0);
  assert.equal(sent.length,3);
  console.log('OK: explicit read-only widget resume, no stale payload, no grade write or automatic echo');
  console.log('OK: dated position independent of schedule, day three, rollover, stale/duplicate, wrap and no grade or archive writes');
  console.log('OK: all stage previews, package-scoped start, same browser, no writes before confirmation, no sync loop');
  console.log('OK: widget auto-sync, stale link rejection, explicit restart, 60 days without taps, no archive or grade writes');
  console.log('OK: dated 60-day course, skipped syncs, same-day changes, cross-year, leap day, rollover and read-only rendering');
  console.log('OK: non-aligned five-sentence windows, exact links, days 1-61, wraparound, backup and manual sync');
  console.log('OK: selecting any group, same-day switch and return, backup conflict, 100 to 01');
  console.log('OK: day-one widget restart, saved archive, stars, restored schedule, day four and unchanged grades');
  console.log('OK: exact tapped sentence across 100 widget links, no synthetic history, expiry and sync');
  console.log('OK: widget groups, 60 days, no duplicates, legacy, missing, conflict, date rollover and manual match');
  console.log('OK: active speaking library, all practice IDs, numbered search, 20 sets and text filters');
}
assert.equal(fiveGroups.length,course.length);
assert.equal(fiveDisplay(course[0],course[0].zh),'我\u2005有一件事情\u2005要\u2005跟你\u2005说');
assert.equal(fiveDisplay(course[0],course[0].steps[2][0]),'要\u2005跟你\u2005说');
assert.equal(fiveDisplay(course[11],'送了很多东西'),'送了\u2005很多\u2005东西');
assert.equal(new Set(course.map(r=>r.zh)).size,168);
for(const [i,r] of course.entries()){
  assert.equal(r.id,i+1);

  assert(r.steps.length>=1);
  assert.equal(r.zh,r.steps.at(-1)[0]);
  assert.equal(fiveDisplay(r,r.zh),fiveGroups[i].replaceAll(' ','\u2005'));
  assert(fiveDisplay(r,r.zh).includes('\u2005'));
  assert.equal(r.ko,r.steps.at(-1)[1]);
  assert.equal(r.py,r.steps.at(-1)[2]);
  let previous='';
  for(const [zh,ko,py] of r.steps){
    const shown=fiveDisplay(r,zh);
    assert.equal(shown.replaceAll('\u2005',''),zh);
    assert(shown.split('\u2005').every(Boolean));
    assert(zh.length>previous.length && ko && py);
    assert.equal(py.split(' ').length,zh.replace(/[，。！？]/g,'').replace(/([事会哪点面口块这阶见半])儿/g,'$1').length);
    let pos=0;
    for(const c of zh)if(c===previous[pos])pos++;
    assert.equal(pos,previous.length);
    previous=zh;
  }
  const [a,b]=r.range;
  const clip=segment('https://www.youtube.com/watch?v='+r.yt+'&start='+a+'&end='+b);
  assert(clip.id===r.yt&&a>=0&&clip.a===a&&clip.b===b&&b-a>=0.5);
}
new vm.Script(fs.readFileSync('speaking.js','utf8'));
assert(!listeningScript.includes('renderFive'));
assert(html.includes('data-tab="speaking"')&&sw.includes("'./speaking.js'"));
console.log('OK: 100 active lessons, 68 archived, stable IDs, cumulative phrases, pinyin, video ranges and separate tabs');
for(const [i,x] of builtIn.entries()){
  const id=i<25?'JrbyqOrZF6s':'qIeQ3sYsBhk';
  const clip=segment('https://youtu.be/'+id+'?t='+x.t+'s');
  assert(clip.a!==x.t&&clip.b>clip.a&&clip.b<=x.t+30,x.zh);
}
for(const x of builtIn){
  const parts=boundaries.get(x.zh);
  assert(parts?.length>1 && parts.every(Boolean),x.zh);
  assert.equal(parts.join(''),x.zh);
  assert(Number.isInteger(x.t));
}
const isDue=vm.runInNewContext(listeningScript.slice(listeningScript.indexOf('const due='),listeningScript.indexOf('function pools()'))+'\ndue',{dueStep});
const spoken={count:4,heard:{count:0,...historyOf({})}};
recordResult(spoken.heard,true,0,start);
spoken.heard.revisit='2026-12-26';
assert.equal(isDue(spoken,start),false);
assert.equal(isDue(spoken,'2026-12-26'),true);
recordResult(spoken.heard,true,0,'2026-12-26');
assert.equal(isDue(spoken,'2026-12-26'),false);
assert.equal(isDue(spoken,'2026-12-27'),true);
assert.equal(spoken.count,4);
console.log('OK: listening chunks, separate review and next-day recall');

const hubCode=fs.readFileSync('review.js','utf8');
new vm.Script(hubCode);
vm.runInNewContext(hubCode.slice(0,hubCode.indexOf('reviewHub=(()=>')),ctx);
const {reviewPlan,reviewKey,mergeReviewDays}=ctx;
const today='2027-01-05';
const sample=(zh,days,extra={})=>({zh,count:1,first:ctx.shiftDay(today,-days),done:[],...extra});
const set={'어순':[sample('我懂了。',2),sample('去哪儿？',7,{done:[2]})],
  '일상':[sample('你好吗？',4),sample('你好',2,{misses:3,review:true}),sample('再见',11,{done:[2,7]})],
  '중드':[sample('我懂了',2,{heard:sample('',2)})],
  '내 문장':[{zh:'今天',review:true,revisit:today},{zh:'下次',review:true,revisit:'2027-01-06'}]};
const plan=reviewPlan(set,today);
assert.deepEqual(Array.from(plan,x=>x.bucket),['집중 복습','밀린 복습','다시 연습','2일차','7일차','11일차']);
assert.equal(plan[3].tasks.length,3);
assert.equal(reviewPlan(set,today,{[reviewKey('我懂了')]:1}).length,5);
for(const skill of ['말하기','듣기']){
  const r=sample('测试',2);
  const item=skill==='듣기'?{zh:r.zh,heard:r}:r;
  recordResult(r,false,2,today);
  assert.equal(reviewPlan({a:[item]},today).length,0);
  assert.equal(reviewPlan({a:[item]},ctx.shiftDay(today,1))[0].skill,skill);
}
assert.equal([html,hubCode,listeningScript].join('\n').split('localStorage.getItem(key)').length-1,1);
const journal={};
mergeReviewDays(journal,{[today]:{planned:2,done:{[plan[0].id]:1}},'2026-12-29':{planned:1}},today);
assert.deepEqual(Object.keys(journal),[today]);
assert.equal(journal[today].done[plan[0].id],1);
assert.equal(reviewPlan({a:[sample('好',12,{lastStep:today})]},today).length,0);
console.log('OK: unified priority, day boundary, shared skills, duplicate rows and weekly journal');

// Drive the shipped speech scheduler with a deterministic synthesis queue.
{
  const controls={state:{textContent:'듣기'},voiceGap:{value:'3'},voiceRate:{value:'0.75'},voiceCount:{value:'3'},voiceDialog:{},voiceStop:{},voiceGapRow:{}};
  const pending=new Map(),spoken=[];
  let id=0,completed=0,delay,now=0;
  const context={
    voicePrefs:'mychn.voice.v1',localStorage:{setItem(key,value){
      assert.equal(key,'mychn.voice.v1');
      assert.equal(JSON.parse(value).voiceCount,controls.voiceCount.value);
    }},
    $:name=>controls[name],txt:(name,value)=>controls[name].textContent=value,
    synth:{getVoices:()=>[],speak:u=>spoken.push(u),cancel(){}},
    document:{querySelector:()=>null}, SpeechSynthesisUtterance:class{constructor(text){this.text=text}},
    performance:{now:()=>now},syllables:s=>s.length,
    setTimeout:(fn,ms)=>{delay=ms;pending.set(++id,fn);return id},clearTimeout:key=>pending.delete(key)
  };
  context.window=context;
  vm.runInNewContext('let clock,watch,voiceActive;const voiceDialog=$("voiceDialog"),voiceRate=$("voiceRate"),voiceCount=$("voiceCount"),voiceGap=$("voiceGap");'+
    html.slice(html.indexOf('function stop(){'),html.indexOf('// Voice repetitions'))+
    html.slice(html.indexOf('function updateVoiceGap()'),html.indexOf('updateVoiceGap();'))+
    html.slice(html.indexOf('let voiceJob='),html.indexOf('function countdown(')),context);
  function advance(){
    const [key,fn]=pending.entries().next().value;
    pending.delete(key);fn();
  }
  controls.voiceCount.value='1';
  controls.voiceDialog.onchange({target:controls.voiceCount});
  assert.ok(controls.voiceGapRow.hidden);
  controls.voiceCount.value='3';
  controls.voiceDialog.onchange({target:controls.voiceCount});
  assert.ok(!controls.voiceGapRow.hidden);
  const startVoice=()=>context.audio('你好',()=>completed++,1);
  startVoice();
  for(let i=0;i<3;i++){
    assert.equal(spoken[i].lang,'zh-CN');
    assert.equal(spoken[i].rate,0.75);
    spoken[i].onend();
    if(i<2){
      assert.equal(delay,3000);
      assert.equal(completed,0);
      assert.equal(controls.state.textContent,'지금 따라 말해 보세요');
      advance();
      assert.equal(controls.state.textContent,'듣기');
    }
  }
  assert.equal(completed,1);
  assert.equal(pending.size,0);
  startVoice();
  const stale=spoken.at(-1);
  controls.voiceRate.value='0';
  vm.runInNewContext('voiceJob.restart()',context);
  stale.onend();
  assert.equal(spoken.at(-1).rate,1);
  controls.voiceGap.value='auto';
  spoken.at(-1).onend();
  assert.equal(delay,1700);
  now=400;
  controls.voiceGap.value='2';
  vm.runInNewContext('voiceJob.reschedule()',context);
  assert.equal(delay,1600);
  assert.equal(pending.size,1);
  controls.voiceGap.value='0';
  vm.runInNewContext('voiceJob.reschedule()',context);
  assert.equal(delay,0);
  context.stop();
  assert.equal(pending.size,0);
  assert.equal(completed,1);
  assert(controls.voiceStop.hidden);
  console.log('OK: Chinese voice speed, repeats, restart, stale callbacks and cancellation');
}
