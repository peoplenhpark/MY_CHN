'use strict';
(()=>{
  // Numbers refer to the original five videos, independent of the user's list order.
  const sources=[
    '스윙·퍼팅', '홀·타수', '코스·구질', '필드 용어', '실전 회화'
  ];
  // Reuse the cards' readings when only the source and Chinese form are given.
  const featured=new Map([...golfWords.values()].flat().map(word=>[word[0],word]));
  const topics=[
    ['기본 용어와 비용',[
      ['1','高尔夫'],
      ['1','打高尔夫',"dǎ gāo'ěrfū",'골프를 치다'],
      ['5','打球','dǎ qiú','공을 치다'],
      ['1','新手','xīnshǒu','초보자'],
      ['1','教练','jiàoliàn','코치'],
      ['2','业余高尔夫球手',"yèyú gāo'ěrfū qiúshǒu",'아마추어 골퍼'],
      ['2','职业球员','zhíyè qiúyuán','프로 선수'],
      ['2','果岭费','guǒlǐng fèi','그린피'],
      ['2','球童费','qiútóng fèi','캐디피'],
      ['2','球车费','qiúchē fèi','카트비']
    ]],
    ['클럽과 장비',[
      ['1','球杆'],
      ['2','开球杆','kāiqiúgān','드라이버'],
      ['2','木杆','mùgān','우드'],
      ['24','铁杆'],
      ['45','七号铁杆'],
      ['4','七铁','qī tiě','7번 아이언의 줄임말'],
      ['5','七号铁头球杆','qī hào tiětóu qiúgān','7번 아이언을 풀어 쓴 말'],
      ['5','铁头球杆','tiětóu qiúgān','아이언 클럽'],
      ['25','劈起杆','pīqǐgān','피칭 웨지 (P)'],
      ['2','挖起杆','wāqǐgān','웨지'],
      ['2','沙杆','shāgān','샌드 웨지 (S)'],
      ['5','沙坑杆','shākēnggān','벙커용 웨지 (S)'],
      ['125','推杆','tuīgān','퍼터, 퍼팅하다'],
      ['3','旗杆','qígān','핀, 깃대'],
      ['1','旗','qí','깃발']
    ]],
    ['코스와 거리',[
      ['2','九洞','jiǔ dòng','9홀'],
      ['2','十八洞','shíbā dòng','18홀'],
      ['2','三杆洞'],
      ['2','四杆洞','sì gān dòng','파 4 홀'],
      ['24','五杆洞','wǔ gān dòng','파 5 홀'],
      ['4','右狗腿洞','yòu gǒutuǐ dòng','오른쪽으로 꺾인 도그레그 홀'],
      ['3','球道区'],
      ['34','球道','qiúdào','페어웨이'],
      ['4','球道上','qiúdào shang','페어웨이 위에'],
      ['3','长草区'],
      ['4','长草','chángcǎo','긴 잔디, 러프'],
      ['34','沙坑'],
      ['12','果岭'],
      ['3','障碍区',"zhàng'àiqū",'해저드, 장애 구역'],
      ['5','水障碍区',"shuǐ zhàng'àiqū",'워터 해저드'],
      ['3','界外','jièwài','코스 경계 밖 (OB)'],
      ['1','距离','jùlí','거리'],
      ['4','码','mǎ','야드'],
      ['4','全场有多长？','Quánchǎng yǒu duō cháng','전체 길이가 얼마예요?'],
      ['5','上坡'],
      ['5','下坡','xiàpō','내리막'],
      ['5','很陡','hěn dǒu','경사가 가파르다'],
      ['5','上坡很陡','shàngpō hěn dǒu','오르막이 가팔라요'],
      ['5','下坡很陡','xiàpō hěn dǒu','내리막이 가팔라요'],
      ['4','顺风','shùnfēng','뒷바람'],
      ['4','顶风','dǐngfēng','맞바람']
    ]],
    ['타수와 점수',[
      ['3','单差点','dān chàdiǎn','싱글 핸디캡'],
      ['3','标准杆','biāozhǔngān','기준 타수, 파 (±0)'],
      ['2','帕','pà','파의 음역'],
      ['3','低于标准杆','dīyú biāozhǔngān','언더파'],
      ['3','高于标准杆','gāoyú biāozhǔngān','오버파'],
      ['2','柏忌','bójì','보기 (+1)'],
      ['2','双柏忌','shuāng bójì','더블 보기 (+2)'],
      ['2','三柏忌','sān bójì','트리플 보기 (+3)'],
      ['2','双帕','shuāng pà','더블 파, 기준 타수의 두 배'],
      ['2','小鸟'],
      ['4','小鸟球','xiǎoniǎoqiú','버디 (−1)'],
      ['2','老鹰','lǎoyīng','이글 (−2)'],
      ['4','老鹰球','lǎoyīngqiú','이글 (−2)'],
      ['2','信天翁','xìntiānwēng','앨버트로스 (−3)'],
      ['2','一杆进洞','yì gān jìn dòng','홀인원'],
      ['4','二上','èr shàng','투 온, 두 타 만에 그린에 올리기']
    ]],
    ['자세와 스윙',[
      ['5','热身运动','rèshēn yùndòng','준비 운동'],
      ['1','握','wò','쥐다, 잡다'],
      ['1','握稳','wò wěn','안정적으로 쥐다'],
      ['1','姿势','zīshì','자세'],
      ['1','站姿','zhànzī','서 있는 자세, 스탠스'],
      ['1','调整','tiáozhěng','조정하다'],
      ['1','放松手腕','fàngsōng shǒuwàn','손목에 힘을 빼다'],
      ['1','双脚与肩同宽','shuāngjiǎo yǔ jiān tóng kuān','두 발을 어깨너비로 벌리다'],
      ['1','膝盖微屈','xīgài wēi qū','무릎을 살짝 굽히다'],
      ['1','重心','zhòngxīn','몸의 무게중심'],
      ['1','前脚掌','qiánjiǎozhǎng','발바닥 앞쪽'],
      ['1','手臂','shǒubì','팔'],
      ['1','盯住球','dīngzhù qiú','공에 시선을 고정하다'],
      ['1','挥杆'],
      ['1','真球','zhēn qiú','실제 골프공'],
      ['1','挥杆轨迹','huīgān guǐjì','스윙 궤도'],
      ['1','收杆','shōugān','스윙을 마무리하다, 피니시'],
      ['1','收杆太急','shōugān tài jí','스윙을 너무 급하게 마치다'],
      ['1','转体','zhuǎntǐ','몸통을 회전하다'],
      ['1','身体转动','shēntǐ zhuǎndòng','몸의 회전'],
      ['1','节奏','jiézòu','리듬, 템포'],
      ['1','用腰发力','yòng yāo fālì','허리 회전으로 힘을 내다'],
      ['1','练习挥杆','liànxí huīgān','연습 스윙을 하다'],
      ['1','肌肉记忆','jīròu jìyì','근육 기억'],
      ['1','固定动作','gùdìng dòngzuò','동작을 일정하게 하다']
    ]],
    ['샷과 구질',[
      ['13','击球','jīqiú','공을 치다, 타격'],
      ['3','近距离击球','jìn jùlí jīqiú','짧은 거리의 어프로치 샷'],
      ['5','近距离切球','jìn jùlí qiēqiú','그린 근처에서 하는 칩샷'],
      ['4','直攻','zhígōng','목표를 바로 공략하다'],
      ['3','左曲','zuǒqū','드로우, 왼쪽으로 휘는 샷'],
      ['3','右曲','yòuqū','페이드, 오른쪽으로 휘는 샷'],
      ['3','左扎','zuǒ zhā','왼쪽으로 급히 감기는 훅'],
      ['3','大右曲','dà yòuqū','오른쪽으로 크게 휘는 슬라이스'],
      ['3','相克球','xiāngkèqiú','생크, 클럽 목에 맞는 샷'],
      ['3','啃地','kěn dì','뒤땅, 공 뒤 지면을 먼저 치다'],
      ['3','低飞','dī fēi','낮게 날아가는 펀치 샷'],
      ['4','打薄了','dǎ báo le','공이 얇게 맞았다'],
      ['1','没击到球','méi jī dào qiú','헛스윙했다'],
      ['1','击中球','jīzhòng qiú','공을 맞히다'],
      ['1','没飞远','méi fēi yuǎn','멀리 날아가지 않았다'],
      ['1','方向偏右','fāngxiàng piān yòu','방향이 오른쪽으로 치우치다'],
      ['3','抛球','pāoqiú','드롭하다']
    ]],
    ['필드에서 하는 말',[
      ['5','进入水障碍区',"jìnrù shuǐ zhàng'àiqū",'워터 해저드에 빠지다'],
      ['5','打球顺序','dǎqiú shùnxù','치는 순서'],
      ['4','瞄哪儿啊？','Miáo nǎr a','어디를 겨냥할까요?'],
      ['4','给我七铁','gěi wǒ qī tiě','7번 아이언 주세요'],
      ['5','用什么杆？','Yòng shén me gān','어떤 클럽을 쓰세요?'],
      ['5','请给我推杆','qǐng gěi wǒ tuīgān','퍼터 주세요'],
      ['4','我要推','wǒ yào tuī','퍼팅할게요'],
      ['4','我要切吧','wǒ yào qiē ba','어프로치할게요'],
      ['45','好球'],
      ['4','漂亮','piào liang','멋지네요!'],
      ['5','打得真好','dǎ de zhēn hǎo','정말 잘 치셨네요!'],
      ['5','太厉害了','tài lì hai le','정말 대단하네요!'],
      ['5','太可惜了','tài kěxī le','정말 아깝네요!'],
      ['5','球出界了','qiú chūjiè le','공이 OB가 났어요'],
      ['5','再打一次','zài dǎ yí cì','한 번 더 치세요'],
      ['5','前面的风很大','qiánmiàn de fēng hěn dà','앞에서 바람이 세게 불어요'],
      ['5','后面的风不大','hòumiàn de fēng bú dà','뒤에서 부는 바람은 약해요'],
      ['5','还有几个？','Hái yǒu jǐ ge','몇 개 남았나요?'],
      ['5','是上坡还是下坡？','Shì shàngpō hái shi xiàpō','오르막인가요, 내리막인가요?']
    ]]
  ];
  // Repeated lines appear once. Video 1 and 4 use on-screen captions,
  // video 5 uses the creator's written lesson. Punctuation is normalized.
  const sentences=[
    ['그립과 자세',[
      ['1','我们从基础开始。','Wǒmen cóng jīchǔ kāishǐ.','기초부터 시작해요.'],
      ['1','球杆这样握。','Qiúgān zhèyàng wò.','골프채는 이렇게 잡으세요.'],
      ['1','这样吗？','Zhèyàng ma?','이렇게요?'],
      ['1','感觉有点别扭。','Gǎnjué yǒudiǎn bièniu.','좀 어색한 느낌이에요.'],
      ['1','姿势对的，但要握稳，别太紧。','Zīshì duì de, dàn yào wò wěn, bié tài jǐn.','자세는 맞아요. 안정적으로 잡되 너무 꽉 쥐지 마세요.'],
      ['1','放松手腕。','Fàngsōng shǒuwàn.','손목에 힘을 빼세요.'],
      ['1','站姿需要调整吗？','Zhànzī xūyào tiáozhěng ma?','서 있는 자세를 바꿔야 하나요?'],
      ['1','双脚与肩同宽。','Shuāngjiǎo yǔ jiān tóng kuān.','두 발을 어깨너비로 벌리세요.'],
      ['1','膝盖微屈。','Xīgài wēi qū.','무릎을 살짝 굽히세요.'],
      ['1','重心放前脚掌。','Zhòngxīn fàng qiánjiǎozhǎng.','무게중심을 발바닥 앞쪽에 두세요.']
    ]],
    ['스윙 연습과 자세 교정',[
      ['1','好的，我试挥杆。','Hǎo de, wǒ shì huīgān.','네, 스윙해 볼게요.'],
      ['1','哎呀，没击到球！','Āiyā, méi jī dào qiú!','아이고, 공을 못 맞혔어요!'],
      ['1','眼睛盯住球，别移开。','Yǎnjing dīngzhù qiú, bié yíkāi.','공을 똑바로 보고 시선을 떼지 마세요.'],
      ['1','我再试一次。','Wǒ zài shì yí cì.','한 번 더 해 볼게요.'],
      ['1','这次挥杆轨迹很流畅。','Zhè cì huīgān guǐjì hěn liúchàng.','이번엔 스윙 궤도가 아주 부드러웠어요.'],
      ['1','谢谢教练！','Xièxie jiàoliàn!','감사합니다, 코치님!'],
      ['1','但球没飞远。','Dàn qiú méi fēi yuǎn.','그런데 공이 멀리 안 갔어요.'],
      ['1','别急！','Bié jí!','서두르지 마세요!'],
      ['1','先练动作标准度。','Xiān liàn dòngzuò biāozhǔndù.','우선 정확한 동작부터 연습하세요.'],
      ['1','距离慢慢来。','Jùlí mànmàn lái.','비거리는 천천히 늘려 가면 돼요.'],
      ['1','用腰发力，别只用手臂。','Yòng yāo fālì, bié zhǐ yòng shǒubì.','팔로만 치지 말고 허리에서 힘을 내세요.'],
      ['1','感受身体转动。','Gǎnshòu shēntǐ zhuǎndòng.','몸이 돌아가는 걸 느껴 보세요.'],
      ['1','保持这个转体节奏。','Bǎochí zhège zhuǎntǐ jiézòu.','지금의 몸통 회전 리듬을 유지하세요.'],
      ['1','再来五次练习挥杆。','Zài lái wǔ cì liànxí huīgān.','연습 스윙을 다섯 번 더 해 보세요.']
    ]],
    ['방향 잡기와 레슨 마무리',[
      ['1','这次击中球了！','Zhè cì jīzhòng qiú le!','이번엔 공을 맞혔어요!'],
      ['1','但方向偏右。','Dàn fāngxiàng piān yòu.','그런데 오른쪽으로 치우쳤어요.'],
      ['1','因为收杆太急。','Yīnwèi shōugān tài jí.','스윙을 너무 급하게 마쳐서 그래요.'],
      ['1','想象球飞向果岭旗杆。','Xiǎngxiàng qiú fēixiàng guǒlǐng qígān.','공이 그린의 깃대를 향해 날아가는 모습을 상상하세요.'],
      ['1','现在用真球试试？','Xiànzài yòng zhēn qiú shìshi?','이제 실제 골프공으로 해 볼까요?'],
      ['1','当然！','Dāngrán!','물론이죠!'],
      ['1','进步神速！','Jìnbù shénsù!','정말 빠르게 느시네요!'],
      ['1','下次课练推杆如何？','Xià cì kè liàn tuīgān rúhé?','다음 수업에는 퍼팅을 연습해 볼까요?'],
      ['1','太好了！','Tài hǎo le!','정말 좋아요!'],
      ['1','今天收获满满。','Jīntiān shōuhuò mǎnmǎn.','오늘 정말 많이 배웠어요.']
    ]],
    ['라운드 시작과 순서 정하기',[
      ['5','很高兴认识大家。','Hěn gāoxìng rènshi dàjiā.','여러분, 만나서 반갑습니다.'],
      ['5','在开始打球前，请先做热身运动。','Zài kāishǐ dǎqiú qián, qǐng xiān zuò rèshēn yùndòng.','공을 치기 전에 몸부터 풀어 주세요.'],
      ['5','让我们决定一下打球顺序。','Ràng wǒmen juédìng yíxià dǎqiú shùnxù.','어떤 순서로 칠지 정해 봅시다.'],
      ['5','由车先生开始。','Yóu Chē xiānsheng kāishǐ.','차 선생님부터 시작하시죠.']
    ]],
    ['거리와 목표 확인',[
      ['4','全场有多长？','Quánchǎng yǒu duō cháng?','전체 길이가 얼마예요?'],
      ['4','瞄哪儿啊？','Miáo nǎr a?','어디를 겨냥할까요?'],
      ['4','给我七铁。','Gěi wǒ qī tiě.','7번 아이언 주세요.']
    ]],
    ['클럽 선택과 요청',[
      ['5','还有几个？','Hái yǒu jǐ ge?','몇 개 남았나요?'],
      ['5','请给我七号铁头球杆。','Qǐng gěi wǒ qī hào tiětóu qiúgān.','7번 아이언을 주세요.'],
      ['5','近距离切球时，您用什么杆？','Jìn jùlí qiēqiú shí, nín yòng shénme gān?','짧은 어프로치 샷을 할 때 어떤 클럽을 쓰세요?'],
      ['5','我要用劈起杆。','Wǒ yào yòng pīqǐgān.','저는 피칭 웨지를 쓸게요.'],
      ['5','我要用沙坑杆。','Wǒ yào yòng shākēnggān.','저는 샌드 웨지를 쓸게요.'],
      ['5','请给我推杆。','Qǐng gěi wǒ tuīgān.','퍼터를 주세요.']
    ]],
    ['칭찬과 실수에 반응하기',[
      ['45','好球！','Hǎo qiú!','굿 샷!'],
      ['14','漂亮！','Piàoliang!','멋져요!'],
      ['5','哇，打得真好！','Wa, dǎ de zhēn hǎo!','와, 정말 잘 치셨네요!'],
      ['5','太厉害了！','Tài lìhai le!','정말 대단하시네요!'],
      ['4','打薄了。','Dǎ báo le.','공이 얇게 맞았어요.'],
      ['5','哎哟，太可惜了！','Āiyō, tài kěxī le!','아이고, 정말 아깝네요!'],
      ['5','球出界了。','Qiú chūjiè le.','공이 경계 밖으로 나갔어요. OB예요.'],
      ['5','请准备一下，再打一次。','Qǐng zhǔnbèi yíxià, zài dǎ yí cì.','준비하시고 한 번 더 치세요.']
    ]],
    ['바람과 그린 경사',[
      ['5','前面的风很大。','Qiánmiàn de fēng hěn dà.','앞에서 바람이 세게 불어요.'],
      ['5','后面的风不大。','Hòumiàn de fēng bú dà.','뒤에서 부는 바람은 약해요.'],
      ['5','是上坡还是下坡？','Shì shàngpō háishi xiàpō?','오르막인가요, 내리막인가요?'],
      ['5','上坡很陡。','Shàngpō hěn dǒu.','오르막이 가팔라요.'],
      ['5','下坡很陡。','Xiàpō hěn dǒu.','내리막이 가팔라요.']
    ]],
    ['어프로치와 퍼팅',[
      ['4','我要切吧。','Wǒ yào qiē ba.','제가 어프로치할게요.'],
      ['4','我要推。','Wǒ yào tuī.','제가 퍼팅할게요.']
    ]]
  ];
  const dialog=$('golfGlossary'),query=$('golfFind'),filter=$('golfFilter'),body=$('golfEntries');
  const clean=s=>s.toLowerCase().normalize('NFD').replace(/[\p{M}\p{P}\s]/gu,'').normalize('NFC');
  function makeRows(groups){
    return groups.flatMap(([topic,lines],index)=>lines.map(([source,form,reading,meaning])=>{
      const [zh,py,ko]=reading?[form,reading,meaning]:featured.get(form);
      return {topic,index,source,zh,py,ko,search:[zh,py,ko].map(clean)};
    }));
  }
  const words=makeRows(topics),phrases=makeRows(sentences);
  let entries=words;
  // One pack for both tables. Use the Chinese text, never the filtered row number.
  const voiceStatus=$('golfVoiceStatus')||document.createElement('div');
  const hint=voiceStatus.textContent;
  dialog.querySelector('.golfFilters').insertAdjacentHTML('afterend',
    '<div class="golfPlayback" role="group" aria-label="골프 발음 재생 설정">'+
    '<label>속도<select id="golfRate" aria-label="골프 재생 속도"></select></label>'+
    '<label>반복<select id="golfCountTimes" aria-label="골프 반복 횟수"></select></label>'+
    '<button type="button" id="golfStop" disabled>■ 정지</button></div>');
  const rate=$('golfRate'),count=$('golfCountTimes'),stopButton=$('golfStop');
  const prefs='mychn.golf.voice.v1';
  choices(rate.id,[0.5,0.65,0.75,0.8,0.85,0.9,0.95,1,1.1,1.2,1.25,1.5,1.75,2],'배');
  choices(count.id,[1,2,3,4,5,6,7,8,9,10],'회');
  rate.value='1';
  count.value='5';
  try{
    const saved=JSON.parse(localStorage.getItem(prefs)||'{}');
    if([...rate.options].some(o=>o.value===saved.rate))rate.value=saved.rate;
    if([...count.options].some(o=>o.value===saved.count))count.value=saved.count;
  }catch{}
  let pack,playing;
  function progress(job){
    const label=job.device?'기기 합성음':'중국어 합성음';
    const state=job.timer?'반복 대기':'재생 중';
    voiceStatus.textContent=label+' '+state+' · '+(job.completed+1)+' / '+count.value+'회';
  }
  rate.onchange=count.onchange=()=>{
    try{localStorage.setItem(prefs,JSON.stringify({rate:rate.value,count:count.value}))}catch{}
    if(!playing)return;
    if(playing.completed>=Number(count.value))return endVoice();
    if(playing.player)playing.player.playbackRate=Number(rate.value);
    if(playing.device||playing.player)progress(playing);
  };
  stopButton.onclick=()=>endVoice();
  function loadVoice(){
    if(!pack)pack=fetch('./golf-voice-1.json',{signal:AbortSignal.timeout?.(12000)}).then(response=>{
      if(!response.ok)throw Error('Golf audio unavailable');
      return response.json();
    }).catch(()=>{pack=null;return null});
    return pack;
  }
  function endVoice(message=hint){
    const job=playing;
    playing=null;
    stopButton.disabled=true;
    if(job){
      clearTimeout(job.timer);
      job.row.classList.remove('golfPlaying');
      if(job.player){
        job.player.onended=job.player.onerror=null;
        job.player.pause();
      }
      if(job.device)stop();
    }
    voiceStatus.textContent=message;
  }
  async function playRow(row){
    endVoice();
    const zh=row.querySelector('[lang="zh-CN"]').textContent;
    const job=playing={row,completed:0};
    stopButton.disabled=false;
    row.classList.add('golfPlaying');
    voiceStatus.textContent='중국어 발음을 준비하고 있어요…';
    const clips=await loadVoice();
    if(playing!==job)return;
    // Count completed playback, not elapsed time. A speed change may occur mid-clip.
    function finish(){
      if(playing!==job)return;
      job.completed++;
      if(job.completed>=Number(count.value))return endVoice();
      job.timer=setTimeout(next,500);
      progress(job);
    }
    function useDevice(){
      if(playing!==job||job.device)return;
      if(job.player){
        job.player.onended=job.player.onerror=null;
        job.player.pause();
        job.player=null;
      }
      job.device=true;
      next();
    }
    async function next(){
      if(playing!==job)return;
      job.timer=null;
      progress(job);
      if(job.device){
        speakOnce(zh,Number(rate.value),finish,()=>{
          if(playing===job)endVoice('음성을 불러오지 못했어요. 인터넷 연결 후 다시 터치하세요.');
        });
        return;
      }
      try{
        if(!job.player){
          job.player=new Audio('data:audio/mpeg;base64,'+clips[zh]);
          job.player.onended=finish;
          job.player.onerror=useDevice;
        }else job.player.currentTime=0;
        job.player.playbackRate=Number(rate.value);
        await job.player.play();
      }catch{useDevice()}
    }
    if(!clips?.[zh])return useDevice();
    next();
  }
  body.addEventListener('click',e=>{
    const row=e.target.closest('tr.golfEntry');
    if(!row||!dialog.open||(e.detail&&window.getSelection()?.isCollapsed===false))return;
    playRow(row);
  });
  dialog.addEventListener('close',()=>endVoice());
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&playing)endVoice()});
  window.addEventListener('pagehide',()=>endVoice());
  function options(label,values,prefix){
    const group=document.createElement('optgroup');
    group.label=label;
    values.forEach((title,i)=>{
      if(prefix==='video'&&!entries.some(row=>row.source.includes(String(i+1))))return;
      group.append(new Option(prefix==='video'?(i+1)+' · '+title:title,prefix+(i+1)));
    });
    filter.append(group);
  }
  function render(){
    endVoice();
    const terms=query.value.trim().split(/\s+/).map(clean).filter(Boolean);
    const choice=filter.value;
    const rows=entries.filter(word=>{
      if(choice.startsWith('topic')&&choice!=='topic'+(word.index+1))return false;
      if(choice.startsWith('video')&&!word.source.includes(choice.slice(5)))return false;
      return terms.every(term=>word.search.some(text=>text.includes(term)));
    });
    let topic='';
    body.innerHTML=rows.map(word=>{
      const {zh,py,ko}=word;
      let label='';
      if(topic!==word.topic){
        topic=word.topic;
        label='<tr class="golfTopic"><th colspan="3">'+esc(topic)+
          (topic==='샷과 구질'?' <small>구질 방향은 오른손잡이 기준</small>':'')+'</th></tr>';
      }
      return label+'<tr class="golfEntry"><th scope="row">'+
        '<button class="golfPlay" type="button" aria-label="'+esc(zh)+' 발음 듣기">'+
        '<span lang="zh-CN">'+esc(zh)+'</span></button></th>'+
        '<td><span lang="zh-Latn">'+esc(py)+'</span></td><td>'+esc(ko)+'</td></tr>';
    }).join('');
    txt('golfMatches',(choice||terms.length?rows.length+' / ':'')+entries.length+'개');
    $('golfNoResults').hidden=!!rows.length;
    dialog.querySelector('.golfScroll').scrollTop=0;
  }
  function reset(){
    filter.value=query.value='';
    render();
  }
  function show(useSentences){
    loadVoice();
    entries=useSentences?phrases:words;
    $('golfWordsMode').setAttribute('aria-pressed',String(!useSentences));
    $('golfSentencesMode').setAttribute('aria-pressed',String(useSentences));
    $('golfTable').setAttribute('aria-label',useSentences?'골프 문장표':'골프 용어표');
    $('golfTable').classList.toggle('sentenceTable',useSentences);
    filter.replaceChildren(new Option('전체 보기',''));
    options(useSentences?'상황별':'주제별',(useSentences?sentences:topics).map(([name])=>name),'topic');
    options('영상별',sources,'video');
    reset();
    if(!dialog.open)dialog.showModal();
  }
  query.oninput=filter.onchange=render;
  $('golfReset').onclick=reset;
  $('golfTermsClose').onclick=()=>dialog.close();
  txt('golfTermTotal',words.length+'개');
  txt('golfSentenceTotal',phrases.length+'개');
  $('golfTermsOpen').onclick=$('golfWordsMode').onclick=()=>show(false);
  $('golfSentencesOpen').onclick=$('golfSentencesMode').onclick=()=>show(true);
  $('golfTermsOpen').hidden=$('golfSentencesOpen').hidden=false;
})();
