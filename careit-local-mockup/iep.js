/* IEP 실행 계획 목업. 법령·고시의 구성 원칙 + 교사 입력 + 자체 작성 규칙을 사용합니다.
 * 모델 호출, 웹 검색, 기존 일지 분석은 하지 않습니다. */
'use strict';
function createCareitIEP({state,persist,toast,dialog,escapeHTML:esc,registerEdits,ageBands}) {
  const $=(s,r=root)=>r?.querySelector(s);
  const $$=(s,r=root)=>[...(r?.querySelectorAll(s)||[])];
  const clone=v=>JSON.parse(JSON.stringify(v));
  const INPUT_FIELDS={semesterGoal:'semesterGoal',monthGoal:'monthGoal',baseline:'observation',strength:'strength',familyRequest:'familyRequest',participationNeeds:'participationNeeds'};
  // 계획 구성에 사용할 입력을 명시적으로 제한합니다. 대상 구분명·기존 메모·일지 원문은 읽지 않습니다.
  const PLANNING_LABELS={ageBand:'연령대',semesterGoal:'기존 IEP 목표',monthGoal:'월 목표',observation:'목표 관련 관찰',strength:'흥미와 강점',familyRequest:'보호자의 교육적 요청',participationNeeds:'활동 참여·안전 지원'};
  const OPTIONAL_CONTEXT_FIELDS=['familyRequest','participationNeeds'];
  const OPTIONAL_PRINT_FIELDS=['strength','semesterGoal',...OPTIONAL_CONTEXT_FIELDS];
  const REQUIRED_FIELDS=['baseline','monthGoal','activity','content','support','evaluationMethod','criterion'];
  const INPUT_LIMITS={observation:500,strength:500,monthGoal:500,semesterGoal:500,familyRequest:500,participationNeeds:500};
  const normalizeText=value=>String(value??'').replace(/\r\n?/g,'\n').normalize('NFC');
  // 일지의 value.length + 브라우저 maxlength와 같은 기준을 사용합니다.
  const textLength=value=>String(value??'').replace(/\r\n?/g,'\n').length;
  function constrainInput(el){
    const limit=el.maxLength;
    if(limit<1)return;
    if(el.value.length<=limit){delete el.dataset.iepPreserveLong;return;}
    if(el.dataset.iepPreserveLong)return;
    const caret=Math.min(el.selectionStart,limit);
    el.value=el.value.slice(0,limit).replace(/[\uD800-\uDBFF]$/,'');
    el.setSelectionRange(Math.min(caret,el.value.length),Math.min(caret,el.value.length));
  }
  const EMPTY_LABELS={semesterGoal:'기존 IEP 목표가 있으면 연결해 주세요.',nuri:'교사가 관련 누리과정을 확인해 주세요.',evaluationResult:'활동 후 실제 관찰을 기록해 주세요.'};
  const SOURCE_POLICY='law-own-2026-09-23';
  const SOURCES=[
    {id:'iep',label:'IEP 구성 요소',title:'장애인 등에 대한 특수교육법 시행규칙',meta:'제4조 · 개별화교육지원팀의 구성 등',
      url:'https://law.go.kr/LSW/lumLsLinkPop.do?chrClsCd=010202&lspttninfSeq=118478',
      principle:'개별화교육계획에는 현재 학습 수행 수준, 교육목표·내용·방법·평가계획 등이 포함됩니다.',
      application:'계획의 기본 항목을 구분하는 근거예요. 이 화면은 월간 실행을 돕는 자체 양식이며, 학교의 인적사항·지원팀·관련서비스 등 공식 IEP 전체를 대신하지 않아요.',
      usage:'법령 원문 · 저작권법 제7조 제1호에 따라 저작권 보호 대상에서 제외됩니다.'},
    {id:'nuri',label:'누리과정 고시',title:'유치원 교육과정',meta:'교육부 고시 제2019-189호 · 제1장 Ⅱ. 운영',
      url:'https://www.law.go.kr/LSW/admRulInfoP.do?admRulSeq=2100000180641&chrClsCd=010201',
      principle:'유아의 흥미에 따른 놀이 참여와 개별 특성에 맞는 배움을 지원하고, 평가를 교육과정 운영 개선에 활용하도록 정하고 있어요.',
      application:'목표에 연결할 영역·내용과 활동·지원·관찰 방법을 제안하고 교사가 수정하도록 구성했어요. 특정 활동의 효과나 성공 기준을 이 고시에서 도출하지 않아요.',
      usage:'고시 원문 · 저작권법 제7조 제2호에 따라 저작권 보호 대상에서 제외됩니다. 별도 해설서·활동집은 포함하지 않아요.'},
    {id:'own',label:'케어릿 자체 구성',title:'케어릿 실행 계획 구성',meta:'교사 입력 · 자체 작성 양식과 합성 예시',
      principle:'입력한 관찰과 목표를 활동·지원·기록 항목에 연결합니다. 기간, 목표의 기준과 실제 관찰 결과는 교사가 정해요.',
      application:'월 목표 연결, 준비·진행·반응별 지원, 조건부 다음 계획과 표 화면은 케어릿 목업에서 작성한 구성이에요. 외부 활동집의 예시나 번역문을 제공하지 않아요.',
      usage:'자체 작성한 목업 내용입니다. 교육적 효과나 전문가 검증이 완료되었다는 뜻은 아니에요.'}
  ];
  // 이전 저장본의 출처를 새 근거로 바꿔 표시하지 않습니다. 원문·요약은 보관하지 않습니다.
  const RETIRED_SOURCES=[
    {id:'template',label:'이전 양식 참고',title:'2023 유치원 업무길라잡이',meta:'인천광역시교육청유아교육진흥원 · 이전 참고 이력',usage:'판권면에 무단 복제·배포 금지가 있어 신규 계획의 자료에서 제외했어요.'},
    {id:'curriculum',label:'이전 해설서 참고',title:'2022 개정 특수교육 교육과정 총론 해설',meta:'이전 참고 이력',usage:'상업적 가공·재사용 조건을 확인하지 못해 신규 계획의 자료에서 제외했어요.'},
    {id:'dec',label:'이전 DEC 참고',title:'DEC Recommended Practices',meta:'2014 권고안 · 이전 참고 이력',usage:'2020 판권 재배포판에 상업 이용 시 사전 서면허가가 필요하다고 명시되어 신규 계획의 자료에서 제외했어요.'}
  ];
  const legacyResult=r=>!!r&&r.sourcePolicy!==SOURCE_POLICY;
  const resultSourceIds=r=>r?.sourceIds||['template','curriculum','dec','iep'];
  const calendar='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>';
  let root,index=0,view='form',documentView=false,savedPlanId=null,saving=false,starting=false,jobTimer,settling=false;
  const aiDraftIds=new WeakMap();
  state.iep ||= {drafts:{},plans:[]};
  state.iep.savedDrafts ||= {};
  // 이용권과 작업 상태는 로컬 시연용입니다. 실제 결제·권한 검증은 연결하지 않습니다.
  state.iep.usage ||= {tier:'starter',cycleStart:'2026-09-26',cycleEnd:'2026-10-26',anchorDay:26,jobs:[]};
  const usage=()=>state.iep.usage;
  const liveRoot=()=>root?.isConnected;
  function nextBillingDate(value,anchor=26){const [y,m]=value.split('-').map(Number),date=new Date(Date.UTC(y,m,0));date.setUTCDate(Math.min(anchor,date.getUTCDate()));date.setUTCMonth(m,Math.min(anchor,new Date(Date.UTC(y,m+1,0)).getUTCDate()));return date.toISOString().slice(0,10);}
  function quota(recipient=index){
    const u=usage(),jobs=u.jobs.filter(j=>j.cycle===u.cycleStart&&['running','success'].includes(j.status));
    return {used:jobs.some(j=>j.recipient===recipient),total:jobs.length,limit:u.tier==='pro'?15:5,busy:u.jobs.some(j=>j.status==='running'),cooldown:u.blockedUntil>Date.now()};
  }
  function generatedForMonth(recipient=index,month=draft().input.month?.from?.slice(0,7)){
    const job=usage().jobs.find(j=>j.recipient===recipient&&j.status==='success'&&j.input.month.from.slice(0,7)===month);
    if(job)return job;
    const legacy=state.iep.plans.find(p=>p.recipient===recipient&&p.result.proposalMode==='mockup'&&p.result.input.month.from.slice(0,7)===month);
    return legacy?{planId:legacy.id}:null;
  }
  function generationMessage(){
    const q=quota(),u=usage();
    if(q.busy)return '계획을 작성하고 있어요';
    if(q.cooldown)return 'AI 작성이 잠시 지연되고 있어요. 잠시 후 다시 시도해 주세요.';
    if(q.used||q.total>=q.limit)return `이번 이용기간 사용 완료 · 다음 이용 ${Number(u.cycleEnd.slice(5,7))}월 ${Number(u.cycleEnd.slice(8))}일`;
    const last=u.jobs.filter(j=>j.recipient===index).at(-1);
    return last?.status==='failed'?'계획을 완성하지 못했어요. 이용 횟수는 그대로예요.':'이번 이용기간 생성 가능';
  }
  function blank() {return {example:false,input:{month:{from:'2026-09-01',to:'2026-09-30'},ageBand:'',semesterGoal:'',monthGoal:'',observation:'',strength:'',familyRequest:'',participationNeeds:''},result:null,savedId:null};}
  function sample() {
    const d=blank();d.example=true;
    Object.assign(d.input,{
      monthGoal:'놀이 중 도움이 필요할 때 손짓·그림·말 중 자신이 사용할 수 있는 방식으로 도움을 요청한다.',
      observation:'자동차 놀이를 즐겨 선택한다. 연결이 어려울 때 교사의 손을 끌어오며, 교사가 도움 요청 그림을 보여 주면 그림을 가리킨다.',
      strength:'자동차를 고르고 길을 만드는 놀이에 관심이 많다. 익숙한 그림을 가리켜 원하는 것을 표현한다.'
    });return d;
  }
  function workspaceDraft() {const d=state.iep.drafts[index] ||= index===0?sample():blank();d.input={...blank().input,...d.input};return d;}
  function draft() {return savedPlanId?state.iep.savedDrafts[savedPlanId]:workspaceDraft();}
  const inSavedTab=()=>view==='saved'||!!savedPlanId;
  function openSavedPlan(plan) {
    savedPlanId=plan.id;
    state.iep.savedDrafts[plan.id] ||= {example:plan.result.example,input:clone(plan.result.input),result:clone(plan.result),savedId:plan.id};
    view=draft().dirtyInput?'form':'result';documentView=false;
  }
  function planningInput(input) {
    const result={};
    result.month={from:input.month?.from||'',to:input.month?.to||''};
    for(const key of Object.keys(PLANNING_LABELS))result[key]=typeof input[key]==='string'?input[key]:'';
    // 이전 계획의 작성 당시 연령 표기는 보존하고, 새 선택에는 공통 연령 구간을 사용합니다.
    if(!ageBands.includes(result.ageBand)&&!['만 3세','만 4세','만 5세','만 6~7세','만 8~12세'].includes(result.ageBand))result.ageBand='';
    return result;
  }
  function currentPlanningInput(){return planningInput({...draft().input,ageBand:state.recipients[index].ageBand||draft().input.ageBand});}
  const fieldsOf=r=>r.sections.flatMap(s=>s.fields);
  const valueOf=(r,key)=>fieldsOf(r).find(f=>f[0]===key)?.[2]||'';
  // 이전 주간 내용은 로컬 보관본에 남기고, 화면·계획 입력·내려받기에는 월 계획만 사용합니다.
  const oldSampleCriterion='도움이 필요한 상황에서 요청이 나타났는가? 손짓·그림·말 중 어떤 방식이었는가? 추가 시범 전인지 후인지, 제공한 도움은 무엇인지 살펴본다. 이번 주는 수행 수준을 확인하고 다음 주의 성공 기준은 관찰 후 정한다.';
  function monthlyInput(input) {
    return planningInput({...blank().input,...input});
  }
  function migrateResult(old) {
    if(!old||old.schemaVersion===4)return old;
    const next=buildResult(monthlyInput(old.input),old.example);
    const previousDefaults={
      connection:[
        '월 목표의 도움 요청을 이번 주에는 익숙한 자동차 놀이에서 시도한다. 그림 제시·시범 전후의 표현을 살펴 다음 주 지원을 결정한다.',
        '월 목표의 일부를 입력한 이번 주 활동에서 시도한다. 현재 수행 모습과 비교해 참여와 도움 정도를 살피고 다음 주 목표·지원을 조정한다.'
      ],
      steps:[`1. ‘${old.input.context}’에서 유아가 참여할 수 있는 자료와 장면을 준비한다.\n2. 이번 주 목표를 자연스럽게 시도할 기회를 살핀다. 목표 행동: ${old.input.weekGoal}\n3. 아래 교사의 지원을 적용하며 실제 반응과 제공한 도움을 기록한다.\n4. 참여가 어려우면 자료·환경·지원이 적절한지 확인하고 조정한다.`],
      observe:['활동 직후 관찰을 기록하고 주 계획이 끝날 때 현행수준과 비교한다. 같은 표현 방식에서 추가 도움의 종류·정도가 어떻게 달랐는지 살핀다.'],
      criterion:[oldSampleCriterion]
    };
    for(const f of fieldsOf(next)){
      const previous=fieldsOf(old).find(x=>x[0]===f[0]);
      if(previous&&(old.editedFields?.includes(f[0])||!previousDefaults[f[0]]?.includes(previous[2])))f[2]=previous[2];
      if(INPUT_FIELDS[f[0]])next.input[INPUT_FIELDS[f[0]]]=f[2];
    }
    for(const s of next.sections)s.sources=old.sections.find(x=>x.key===s.key)?.sources||resultSourceIds(old);
    return {...old,...next,sourcePolicy:old.sourcePolicy||null,sourceIds:resultSourceIds(old),confirmed:old.schemaVersion>=2?old.confirmed:false,migrated:old.schemaVersion>=2?old.migrated:true,editedFields:(old.editedFields||[]).filter(key=>key!=='weekGoal')};
  }
  let migrated=false;
  function archiveMonthly(group,key,value) {
    state.iep.monthlyArchive ||= {drafts:{},savedDrafts:{},plans:{}};
    state.iep.monthlyArchive[group][key] ||= clone(value);
    migrated=true;
  }
  for(const group of ['drafts','savedDrafts'])for(const [key,d] of Object.entries(state.iep[group])){
    if((d.result&&d.result.schemaVersion!==4)||'week' in d.input||'weekGoal' in d.input){
      archiveMonthly(group,key,d);d.input=monthlyInput(d.input);d.result=migrateResult(d.result);
    }
  }
  for(const p of state.iep.plans){if(p.result.schemaVersion!==4){archiveMonthly('plans',p.id,p);p.result=migrateResult(p.result);}}
  if(migrated)persist();
  const fmt=date=>date?(validDate(date)?date.replaceAll('-','.'):'날짜 확인 필요'):'날짜 선택';
  const period=r=>r?.from&&r?.to?`${fmt(r.from)} ~ ${fmt(r.to)}`:'날짜 선택';
  const labelHTML=label=>esc(label.replace(' · 선택',' (선택)')).replace(/ \(선택\)$/, ' <span class="iep-optional">(선택)</span>');
  function field(key,label,{required=false,rows=3,placeholder='',help=''}={}) {
    const id=`iep-${key}`,limit=INPUT_LIMITS[key],value=draft().input[key];
    return `<div class="field iep-field"><div class="field-heading"><label for="${id}">${labelHTML(label)}${required?'<span class="iep-required"> (필수)</span>':''}</label><small class="field-limit" id="${id}-limit">${textLength(value)}/${limit}자</small></div><textarea id="${id}" name="${key}" rows="${rows}" maxlength="${limit}" ${textLength(value)>limit?'data-iep-preserve-long="true"':''} ${required?'required':''} aria-describedby="${id}-limit${help?` ${id}-help`:''}" placeholder="${esc(placeholder)}">${esc(value)}</textarea>${help?`<p id="${id}-help" class="iep-help">${help}</p>`:''}</div>`;
  }
  function rangeField(key,label) {return `<div class="field iep-field"><span id="iep-${key}-label">${label}</span><div class="datefield"><button id="iep-${key}-date" type="button" class="datefield-trigger" data-action="date" data-date-range="iep-${key}" aria-haspopup="dialog" aria-expanded="false" aria-labelledby="iep-${key}-label iep-${key}-value"><span id="iep-${key}-value">${period(draft().input[key])}</span>${calendar}</button></div></div>`;}
  function shell() {
    if(!root)return;
    const count=state.iep.plans.filter(p=>p.recipient===index).length;
    root.innerHTML=`<header class="page-header"><div class="iep-title"><h1>월간 계획</h1></div><div class="iep-inline-actions"><a class="button tertiary" href="#/iep?recipient=${index}">학기별 IEP</a><button type="button" class="button secondary" data-iep-action="new">새 계획</button></div></header>
      <div class="iep-tabs-row"><div class="record-tabs" aria-label="IEP 화면"><button type="button" data-iep-action="workspace" aria-pressed="${!inSavedTab()}">계획 작성</button><button type="button" data-iep-action="saved" aria-pressed="${inSavedTab()}">저장한 계획 <span>${count}</span></button></div></div>
      <section class="iep-card iep-recipient-bar ${view==='saved'?'':'iep-recipient-bar--period'}" aria-label="IEP 대상 및 기간"><div class="field iep-field"><span>관리대상</span><div class="dropdown"><button type="button" class="dropdown-trigger" data-options="recipients" aria-label="관리대상" aria-haspopup="listbox" aria-expanded="false"><span>${esc(state.recipients[index].name)}</span></button></div></div><div class="field iep-field"><span id="iep-age-label">연령대</span><div class="dropdown"><button id="iep-age-band" type="button" class="dropdown-trigger" data-options="recipient-age-band" data-iep-age data-value="${esc(state.recipients[index].ageBand||'')}" aria-labelledby="iep-age-label iep-age-value" aria-haspopup="listbox" aria-expanded="false"><span id="iep-age-value">${esc(state.recipients[index].ageBand||'연령대 선택')}</span></button></div></div>${view==='saved'?'':rangeField('month','월 계획 기간')}</section>
      <div id="iep-content"></div>`;
    if(view==='saved')renderSaved();else if(view==='result'&&draft().result)renderResult();else renderForm();
    const range=draft().input.month;
    if(view!=='saved'&&(range?.from||range?.to))setFieldError($('#iep-month-date'),periodError(draft().input));
    registerEdits();refreshMockControls();
  }
  function renderForm() {
    const d=draft();
    $('#iep-content').innerHTML=`<form id="iep-form" novalidate>
      ${savedPlanId?'<div class="iep-card-heading"><h2>저장한 계획 수정</h2></div>':''}

      <section class="iep-card"><div class="iep-card-heading"><h2>1. 현행수준</h2>${savedPlanId?'':'<button type="button" class="button tertiary" data-iep-action="example">예시 불러오기</button>'}</div><div class="iep-two-col">${field('observation','목표와 관련된 현재 수행 모습',{required:true,placeholder:'예: 도움 요청 그림을 보여 주면 그림을 가리켜요.'})}${field('strength','흥미와 강점 (선택)',{placeholder:'예: 자동차 놀이를 좋아하고, 익숙한 그림으로 원하는 것을 표현해요.'})}</div><details class="iep-optional-context" ${d.input.familyRequest||d.input.participationNeeds?'open':''}><summary>목표에 필요한 추가 정보</summary><div class="iep-two-col">${field('familyRequest','보호자의 교육적 요청 (선택)',{rows:2,placeholder:'예: 가정에서도 그림으로 도움을 요청해 보길 원함'})}${field('participationNeeds','활동 참여·안전에 필요한 지원 (선택)',{rows:2,placeholder:'예: 앉아서 참여할 수 있는 자리 마련, 소음이 적은 공간 사용'})}</div></details></section>
      <section class="iep-card"><div class="iep-card-heading"><h2>2. 교육목표</h2><button type="button" class="button tertiary" data-action="iep-ai-help" data-iep-help="goal">목표 함께 정하기</button></div>
        <div class="iep-two-col">${field('monthGoal','월 목표',{required:true,placeholder:'예: 놀이 중 도움이 필요할 때 그림이나 말로 도움을 요청해요.'})}${field('semesterGoal','연결할 기존 IEP 목표 (선택)',{placeholder:'예: 일상생활에서 자신의 요구를 그림이나 말로 표현해요.'})}</div>
      </section>
      ${generationActions(d)}
    </form>`;
  }
  function generationActions(d){return `<div class="iep-card iep-action-bar" data-iep-generation><div><strong role="status">${d.result?'수정한 입력을 계획에 반영해요':generationMessage()}</strong></div><div class="iep-inline-actions">${d.result?'':`${generatedForMonth()?'<button type="button" class="button tertiary" data-iep-action="generated">계획 보기</button>':''}<button type="button" class="button secondary" data-iep-action="manual">직접 작성</button>`}<button type="submit" class="button primary" ${!d.result&&(starting||quota().busy||quota().used||quota().total>=quota().limit||quota().cooldown||generatedForMonth())?'disabled':''}>${d.result?'변경 내용 반영':quota().busy?'작성 중…':'AI 계획 만들기'}</button></div></div>`;}
  // AI 연동 전 목업: 교사 입력에 맞는 자체 작성 제안 예시만 구성합니다.
  // 교육과정 연결은 기존에 대조한 고시의 영역·내용 범위이며, 수행 사실은 생성하지 않습니다.
  function proposePlan(i) {
    const request=/요청|의사소통|표현|전달/.test(i.monthGoal);
    const peer=/친구|또래|함께|차례|번갈/.test(i.monthGoal);
    const routine=/정리|씻기|손 씻|입기|신발|스스로/.test(i.monthGoal);
    const car=request&&/자동차/.test(i.observation+' '+i.strength);
    const p={
      nuri:'목표의 행동과 놀이 맥락에 맞는 누리과정 영역·내용을 확인해 연결한다.',
      context:'유아가 선택한 익숙한 놀이에서 월 목표를 시도하는 활동',
      educationContent:`월 목표: ${i.monthGoal}\n익숙한 활동에서 목표 행동을 시도하고, 필요한 도움을 받으며 참여를 이어 가는 경험을 한다.`,
      materials:'유아가 선택한 놀이 자료, 활동 순서를 보여 줄 사진이나 실물, 관찰 기록지',
      practice:'월 목표의 행동을 시도할 수 있는 자연스러운 장면을 마련하고 스스로 반응할 여유를 준다.',
      support:'현재 수행 모습에서 확인된 표현과 참여 방식을 활용한다. 어려운 부분은 짧게 시범을 보이거나 자료를 조정하고, 유아의 반응에 따라 도움의 양을 조절한다.'
    };
    if(request)Object.assign(p,{
      nuri:'의사소통 > 듣기와 말하기\n놀이 상황에서 자신의 생각과 필요를 상대에게 표현하는 경험과 연결한다.',
      context:car?'자유놀이 시간의 자동차 길 만들기':'좋아하는 놀이 자료를 고르고 필요한 도움이나 자료를 요청하는 놀이',
      educationContent:'도움이나 자료가 필요한 장면에서 손짓·그림·말 등 사용할 수 있는 방식으로 의사를 전하고, 상대의 반응을 확인하며 놀이를 이어 간다.',
      materials:car?'자동차와 연결 길, 유아가 사용하는 의사소통 자료, 관찰 기록지':'유아가 선택한 놀이 자료, 필요한 경우 선택을 돕는 사진·실물, 관찰 기록지',
      practice:'도움이나 자료가 실제로 필요한 장면에서 유아가 먼저 표현하는지 살핀다. 요청하면 필요한 도움이나 자료를 제공해 놀이를 이어 간다.',
      support:'표현할 여유를 주고 손짓·그림·말 등 유아가 사용하는 방식을 받아들인다. 어려우면 익숙한 의사소통 자료나 짧은 시범을 제안한다. 요청을 반복 요구하거나 필요한 도움을 보류하지 않는다.'
    });
    else if(peer)Object.assign(p,{
      nuri:'사회관계 > 더불어 생활하기\n친구와 서로 도우며 놀이하고, 함께 정한 약속을 경험하는 내용과 연결한다.',
      context:'친구와 번갈아 놀이 자료를 사용하며 함께 만들기',
      educationContent:'친구의 행동을 살펴 자신의 차례에 참여하고, 필요한 자료나 도움을 주고받으며 공동 놀이를 이어 간다.',
      materials:'함께 고른 블록·만들기 자료, 필요한 경우 차례를 알려 주는 사진·표시, 관찰 기록지',
      practice:'교사가 자료를 주고받는 모습을 짧게 보여 준 뒤, 유아와 친구가 참여할 순서와 역할을 함께 정한다. 각자의 반응과 놀이 제안을 살핀다.',
      support:'또래와 가까이에서 병행 놀이할 기회부터 마련하고, 참여가 이어지면 함께 사용할 자료나 역할을 제안한다. 기다림이 어려우면 차례를 시각적으로 알려 주고 기다리는 동안 할 수 있는 역할을 제공한다.'
    });
    else if(routine)Object.assign(p,{
      nuri:'사회관계 > 나를 알고 존중하기\n생활 속에서 자신이 할 수 있는 일을 스스로 해 보는 경험과 연결한다.',
      context:'일과 전환 시간에 월 목표와 관련된 생활 행동을 순서대로 해 보기',
      educationContent:`월 목표인 ‘${i.monthGoal}’을 작은 행동으로 나누고, 스스로 할 수 있는 부분부터 시도하며 어려운 단계에서는 도움을 요청한다.`,
      materials:'해당 일과에서 실제 사용하는 물품, 필요하면 행동 순서를 보여 주는 사진, 관찰 기록지',
      practice:'일과의 시작 신호와 필요한 물품을 함께 확인한다. 유아가 스스로 하는 단계를 살피고, 어려운 단계만 짧게 보여 준다.',
      support:'현재 가능한 행동부터 참여하도록 하고 도움이 필요한 단계만 지원한다. 사진·실물·시범 중 유아에게 맞는 방법을 선택하며, 반응을 보면서 추가 도움을 조절한다.'
    });
    p.evaluationMethod=`‘${p.context}’에서 월 목표와 관련된 장면을 관찰한다. 활동 직후 날짜·상황, 실제 행동, 제공한 도움과 반응을 누가 기록한다. 관찰 기회가 없었던 날은 구분한다.`;
    p.criterion=`관찰할 목표: ${i.monthGoal}\n어떤 상황에서 목표 행동이 나타나는지, 스스로 한 부분과 도움 뒤에 한 부분을 구분한다. 계획 시작과 종료 시점의 참여 모습·도움 정도를 비교하며, 교사가 정한 성공 기준이 있으면 함께 확인한다.`;
    return p;
  }
  function buildResult(input=currentPlanningInput(),example=draft().example) {
    const i=planningInput(input),s=sample().input,p=proposePlan(i);
    const carExample=['monthGoal','observation','strength'].every(k=>i[k]===s[k]);
    return {schemaVersion:4,proposalMode:'mockup',sourcePolicy:SOURCE_POLICY,input:i,example,sourceIds:SOURCES.map(s=>s.id),confirmed:false,sections:[
      {key:'present',title:'현행수준',sources:['iep','own'],fields:[['baseline','목표와 관련된 현재 수행 모습',i.observation],['strength','흥미와 강점',i.strength],['familyRequest','보호자의 교육적 요청 (선택)',i.familyRequest]]},
      {key:'goals',title:'교육목표',sources:['iep','own'],fields:[
        ['semesterGoal','연결할 기존 IEP 목표',i.semesterGoal],['monthGoal','월 목표',i.monthGoal],
        ['connection','목표 연결',carExample?'한 달 동안 익숙한 자동차 놀이에서 도움 요청을 시도한다. 그림 제시·시범 전후의 표현과 도움 정도의 변화를 살펴 다음 달 목표와 지원을 결정한다.':'제안한 활동에서 월 목표를 자연스럽게 시도한다. 한 달 동안 참여와 도움 정도를 살피고 현행수준과 비교해 다음 달 목표와 지원을 조정한다.']]},
      {key:'curriculum',title:'관련 누리과정',sources:['nuri'],fields:[['nuri','영역·내용과 연결점',p.nuri]]},
      {key:'content',title:'교육내용',sources:['iep','nuri','own'],fields:[['activity','활동과 실행 상황',p.context],['content','배울 내용',p.educationContent]]},
      {key:'method',title:'교육방법',sources:['iep','nuri','own'],fields:[
        ['materials','준비할 자료',p.materials],
        ['prepare','준비·환경',carExample?'익숙한 자동차와 연결 길을 고를 수 있게 준비한다. 도움 요청 그림을 유아가 볼 수 있고 사용할 수 있는 곳에 둔다. 자유놀이 중 실제로 도움이 필요한 장면에서 목표를 시도한다.':`${p.context}에 참여할 수 있도록 자료와 환경을 준비한다.${i.strength?' 입력한 흥미와 강점을 활용한다: '+i.strength:''}${i.participationNeeds?' 참여에 필요한 지원을 반영한다: '+i.participationNeeds:''}`],
        ['steps','진행 순서',carExample?'1. 유아가 고른 자동차로 길 만들기를 시작하고 관심과 참여를 살핀다.\n2. 길 연결 등에서 실제 도움이 필요한 장면이 생기면 표현할 여유를 준다.\n3. 먼저 나온 손짓·그림·말을 살핀다. 요청이 나오면 필요한 도움을 제공해 놀이를 이어 간다.\n4. 표현이 어려우면 제안한 지원에 따라 의사소통 자료를 보여 주거나 짧게 시범을 보인다. 이후 반응과 제공한 도움을 함께 기록한다.':`1. ${p.context}에 함께 참여할지 제안하고 유아가 사용할 자료를 선택하도록 한다.\n2. ${p.practice}\n3. ${p.support}\n4. 활동 직후 실제 반응과 도움 정도를 기록하고, 다음 활동에서 유지하거나 바꿀 지원을 정한다.`],
        ['support','교사의 지원',p.support],['participationNeeds','활동 참여·안전에 필요한 지원 (선택)',i.participationNeeds],
        ['responseSupport','반응별 지원',carExample?'스스로 요청하면 → 손짓·그림·말을 모두 유효한 표현으로 받아들이고 필요한 도움을 제공한다.\n그림 제시나 시범 뒤 요청하면 → 도움을 제공하고 어떤 지원 뒤에 표현했는지 기록한다.\n표현이 어렵거나 참여가 줄면 → 요청을 반복 요구하지 않고 필요한 도움과 놀이 접근성을 점검한다. 익숙한 의사소통 도구는 유지한다.':'목표와 관련된 행동이 나오면 → 실제 표현과 참여를 확인하고 필요한 지원을 이어 간다.\n지원 후 반응이 나오면 → 어떤 도움을 제공했는지 구분해 기록한다.\n반응이 어렵거나 참여가 줄면 → 자료·환경·지원 방법을 다시 살피고 유아에게 맞게 조정한다.']
      ]},
      {key:'evaluation',title:'평가계획',sources:['iep','nuri','own'],fields:[
        ['evaluationMethod','평가방법',p.evaluationMethod],
        ['criterion','평가초점',p.criterion],
        ['observe','기록과 검토 시점','활동 직후 관찰을 기록하고 월 계획이 끝날 때 현행수준과 비교한다. 같은 표현 방식에서 추가 도움의 종류·정도가 어떻게 달랐는지 살핀다.']
      ]},
      {key:'review',title:'평가결과',sources:['iep','own'],fields:[
        ['evaluationResult','실제 관찰과 평가', ''],
        ['adjust','다음 달 계획 검토 · 관찰 후 결정',carExample?'추가 시범 없이 요청한 장면이 관찰되면 → 다른 익숙한 장면에서도 같은 표현이 나오는지 살펴볼지 검토한다.\n그림 제시·시범 후 요청한 경우가 주로 관찰되면 → 익숙한 의사소통 도구를 유지하고 추가 도움의 정도를 조정할지 검토한다.\n참여가 어렵거나 관찰 기회가 부족하면 → 환경과 지원을 점검하고 추가 관찰한다. 목표 달성을 판정하거나 난이도를 자동으로 높이지 않는다.':'실제 관찰을 현행수준과 비교해 목표·활동·지원을 유지할지 조정할지 결정한다. 도움이 필요했던 조건과 참여를 함께 살핀다. 관찰 기회가 부족하면 추가로 관찰하며 달성을 단정하거나 난이도를 자동으로 높이지 않는다.']
      ]}
    ]};
  }
  function resultField(section,f) {
    const [key,label,value]=f,id=`iep-result-${key}`;
    const placeholder=EMPTY_LABELS[key]||'필요한 내용을 입력해 주세요.';
    return `<div class="iep-result-field iep-field" data-field-key="${key}"><div class="field-heading"><label for="${id}">${labelHTML(label)}</label><small class="field-limit" id="${id}-limit">${textLength(value)}/2400자</small></div><textarea id="${id}" rows="${value.length>160?6:3}" maxlength="2400" ${textLength(value)>2400?'data-iep-preserve-long="true"':''} aria-describedby="${id}-limit" data-iep-section="${section.key}" data-iep-field="${key}" placeholder="${placeholder}">${esc(value)}</textarea></div>`;
  }
  function planTable(r) {
    return `<table class="iep-plan-table"><caption>개별화교육 실행 계획 · ${esc(state.recipients[index].name)}</caption><colgroup><col class="iep-table-section"><col class="iep-table-label"><col></colgroup><thead><tr><th scope="col">구분</th><th scope="col">항목</th><th scope="col">계획 및 기록</th></tr></thead>${r.sections.map((s,n)=>{const fields=s.fields.filter(f=>!OPTIONAL_PRINT_FIELDS.includes(f[0])||String(f[2]??'').trim());return `<tbody>${fields.map((f,j)=>`<tr>${j===0?`<th scope="rowgroup" rowspan="${fields.length}">${n+1}. ${s.title}</th>`:''}<th scope="row">${labelHTML(f[1])}${f[0]==='evaluationResult'&&r===draft().result&&needsGoalDecision(draft())?' · 이전 목표 기록 (확인 중)':''}</th><td>${esc(String(f[2]??'').trim()?f[2]:f[0]==='evaluationResult'?'미기록':'—')}</td></tr>`).join('')}</tbody>`;}).join('')}</table>`;
  }
  function renderResult() {
    const d=draft(),r=d.result;
    $('#iep-content').innerHTML=`
      <section class="iep-card iep-result-header"><div><div class="iep-card-heading"><h2>${esc(state.recipients[index].name)}의 월간 계획</h2><span class="workflow-badge" data-iep-status>${r.confirmed?'검토 완료':d.editSessionFields?.length?'수정 중':'초안 검토'}</span>${r.proposalMode==='mockup'?'<span class="workflow-badge">제안 예시</span>':r.example?'<span class="workflow-badge">예시</span>':''}</div><p class="iep-help">${period(r.input.month)}</p><p class="iep-help">작성 당시 연령대 · ${esc(r.input.ageBand||'미기록')}</p></div><div class="iep-inline-actions"><button type="button" class="button tertiary" data-iep-action="edit-input">입력 수정</button><button type="button" class="button tertiary" data-iep-action="document">${documentView?'카드로 보기':'계획서 보기'}</button><button type="button" class="button tertiary" data-iep-action="download">계획서 내려받기</button></div></section>
      ${r.migrated?'<p class="iep-demo-note">기존 내용을 새 양식으로 옮겼어요. 추가된 항목을 확인한 뒤 다시 검토 완료해 주세요.</p>':''}
      ${documentView?`<section class="iep-card"><div class="iep-card-heading"><h2>계획서 미리보기</h2><span class="iep-help">HTML 문서 · 인쇄 시 PDF 저장 가능</span></div><div class="iep-table-scroll" tabindex="0" role="region" aria-label="IEP 계획서 표">${planTable(r)}</div></section>`:resultCards(r)}
      ${historyHTML(r)}${sourceHTML(r)}<div data-iep-review-notice></div><div data-iep-goal-choice></div>
      <div class="iep-card iep-action-bar" data-iep-savebar><div><strong data-iep-save-message>${r.confirmed?'저장한 계획이에요':'수정한 내용을 확인하고 저장해 주세요'}</strong></div><button type="button" class="button primary" data-iep-action="save" ${r.confirmed?'disabled':''}>${r.confirmed?'저장 완료':savedPlanId?'변경 내용 저장':'검토 완료하고 저장'}</button></div>`;
    refreshReviewUI();
  }
  function sourceHTML(r){
    const sources=resultSourceIds(r).map(id=>[...SOURCES,...RETIRED_SOURCES].find(source=>source.id===id)).filter(Boolean);
    if(!sources.length)return '';
    return `<details class="iep-card iep-sources"><summary>계획 구성에 참고한 자료</summary><ul>${sources.map(source=>`<li>${source.url?`<a href="${esc(source.url)}" target="_blank" rel="noopener noreferrer">${esc(source.title)}</a>`:esc(source.title)} <span>${esc(source.meta||'')}</span>${source.principle?`<p>${esc(source.principle)}</p>`:''}</li>`).join('')}</ul><p class="iep-help">교육과정 연결과 계획 내용은 작성자가 확인해 주세요.</p></details>`;
  }
  function resultCards(r){
    const fieldHTML=keys=>keys.map(key=>{const s=r.sections.find(s=>s.fields.some(f=>f[0]===key));return resultField(s,s.fields.find(f=>f[0]===key));}).join('');
    const group=(title,keys,{collapsed=false,summary='',review='',help=''}={})=>`<${collapsed?'details':'section'} class="iep-card iep-result-group" ${review?`data-review-group="${review}"`:''}>${collapsed?`<summary><strong>${title}</strong>${summary?`<span class="iep-summary">${esc(summary)}</span>`:''}</summary>`:`<div class="iep-card-heading"><h2>${title}</h2>${review?`<span data-review-label="${review}"></span>`:''}${help?`<button type="button" class="button tertiary" data-action="iep-ai-help" data-iep-help="${help}">케어릿 AI에 요청</button>`:''}</div>`}<div class="iep-result-fields iep-two-col">${fieldHTML(keys)}</div>${review?`<button type="button" class="button tertiary iep-review-button" data-iep-action="reviewed" data-section="${review}" hidden>내용 확인 완료</button>`:''}</${collapsed?'details':'section'}>`;
    return group('현행수준·교육목표',['baseline','strength','monthGoal','semesterGoal','familyRequest','connection'],{collapsed:true,summary:valueOf(r,'monthGoal')||'월 목표 미작성'})+
      group('활동 계획',['activity','content'],{review:'content',help:'activity'})+
      group('진행 방법·교사 지원',['steps','support','participationNeeds','responseSupport'],{review:'method'})+
      group('평가방법·평가초점',['evaluationMethod','criterion','observe'],{review:'evaluation',help:'evaluation'})+
      group('교육과정 연결·세부 준비',['nuri','materials','prepare'],{collapsed:true,summary:'교육과정 연결, 준비할 자료와 환경'})+
      group('실제 관찰·다음 달 검토',['evaluationResult','adjust'],{collapsed:!valueOf(r,'evaluationResult').trim(),summary:valueOf(r,'evaluationResult').trim()?'관찰 기록 있음':'실제 관찰 미기록'});
  }
  function historyHTML(r){
    return r.goalHistory?.length?`<details class="iep-card iep-goal-history"><summary>이전 목표 기록 ${r.goalHistory.length}건</summary>${r.goalHistory.map(h=>`<article><h3>${esc(valueOf(h.result,'monthGoal'))}</h3><p class="iep-help">${esc(new Date(h.at).toLocaleDateString('ko-KR'))} 보관</p><div class="iep-table-scroll" tabindex="0" role="region" aria-label="이전 목표 계획서">${planTable(h.result)}</div></article>`).join('')}</details>`:'';
  }
  function captureGoalBaseline(d){
    if(d.result&&(!d.goalBaseline||valueOf(d.goalBaseline,'monthGoal')===valueOf(d.result,'monthGoal')))d.goalBaseline=clone({...d.result,goalHistory:undefined});
  }
  function needsGoalDecision(d){return !!d.goalBaseline&&valueOf(d.goalBaseline,'monthGoal')!==valueOf(d.result,'monthGoal')&&!!valueOf(d.goalBaseline,'evaluationResult').trim();}
  function markReview(d){d.result.needsReview=['content','method','evaluation'];d.result.confirmed=false;}
  function refreshReviewUI(){
    if(!liveRoot()||view!=='result')return;
    const d=draft(),r=d.result,needs=r.needsReview||[];
    const summary=$('.iep-result-group>summary .iep-summary');if(summary)summary.textContent=valueOf(r,'monthGoal')||'월 목표 미작성';
    for(const el of $$('[data-review-label]'))el.innerHTML=needs.includes(el.dataset.reviewLabel)?'<span class="workflow-badge">다시 확인</span>':'';
    for(const el of $$('[data-iep-action="reviewed"]'))el.hidden=!needs.includes(el.dataset.section);
    const notice=$('[data-iep-review-notice]');
    if(notice)notice.innerHTML=needs.length?`<p class="iep-review-note">입력 내용이 바뀌었어요. 활동·지원·평가를 확인해 주세요.${documentView?'<button type="button" class="button tertiary" data-iep-action="document">계획 확인하기</button>':''}</p>`:'';
    const choice=$('[data-iep-goal-choice]');
    if(choice)choice.innerHTML=needsGoalDecision(d)?`<fieldset class="iep-card iep-goal-choice"><legend>월 목표가 바뀌었어요</legend><p>기존 관찰 기록을 어떻게 이어 갈까요?</p><label><input type="radio" name="iep-goal-decision" value="wording" ${d.goalDecision==='wording'?'checked':''}> 표현만 수정 · 기존 관찰 유지</label><label><input type="radio" name="iep-goal-decision" value="changed" ${d.goalDecision==='changed'?'checked':''}> 목표 변경 · 이전 기록 보관 후 새 관찰 시작</label></fieldset>`:'';
    // 목표 의미를 정하기 전에는 이전 관찰에 새 관찰을 섞어 입력하지 않습니다.
    const evaluation=$('#iep-result-evaluationResult');if(evaluation){evaluation.readOnly=needsGoalDecision(d)&&d.goalDecision!=='wording';evaluation.title=evaluation.readOnly?'저장 영역에서 목표 변경 여부를 정한 뒤 관찰을 기록해 주세요.':'';$('label[for="iep-result-evaluationResult"]').textContent=needsGoalDecision(d)?'실제 관찰과 평가 · 이전 목표 기록':'실제 관찰과 평가';}
  }
  function focusControl(control){
    if(!control)return;
    let parent=control.parentElement;while(parent&&parent!==root){if(parent.tagName==='DETAILS')parent.open=true;parent=parent.parentElement;}
    control.focus({preventScroll:true});control.scrollIntoView({block:'center'});
  }
  function renderSaved() {
    const plans=state.iep.plans.filter(p=>p.recipient===index);
    $('#iep-content').innerHTML=plans.length?`<div class="iep-saved-list">${plans.map(p=>`<article class="iep-card iep-saved-card"><div><div class="iep-card-heading"><h2>${period(p.result.input.month)} 월간 계획</h2><span class="workflow-badge">${state.iep.savedDrafts[p.id]?.dirtyInput||state.iep.savedDrafts[p.id]?.editSessionFields?.length?'수정 중':p.result.confirmed?'검토 완료':'초안 검토'}</span></div><p>${esc(valueOf(p.result,'monthGoal'))}</p><span class="iep-help">${p.result.example?'목업 예시 · ':''}${esc(new Date(p.updatedAt).toLocaleDateString('ko-KR'))} 저장</span></div><div class="iep-inline-actions"><button type="button" class="button tertiary" data-iep-action="open" data-plan-id="${p.id}">계획 보기</button><button type="button" class="button secondary" data-iep-action="copy" data-plan-id="${p.id}">다음 달 계획으로 복사</button></div></article>`).join('')}</div>`:`<section class="iep-card iep-empty"><h2>저장한 계획이 없어요</h2><p class="iep-help">월 목표를 입력하고 검토한 계획을 저장해 보세요.</p><button type="button" class="button primary" data-iep-action="workspace">계획 작성하기</button></section>`;
  }
  function validDate(value) {
    if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value))return false;
    const [year,month,day]=value.split('-').map(Number);
    if(year<1||month<1||month>12||day<1)return false;
    const leap=year%4===0&&(year%100!==0||year%400===0);
    return day<=[31,leap?29:28,31,30,31,30,31,31,30,31,30,31][month-1];
  }
  function periodError(i) {
    if(!i.month?.from||!i.month?.to)return '월 계획 기간을 선택해 주세요.';
    if(!validDate(i.month.from)||!validDate(i.month.to))return '올바른 날짜로 월 계획 기간을 다시 선택해 주세요.';
    if(i.month.from>i.month.to)return '종료일은 시작일 이후로 선택해 주세요.';
    if(i.month.from.slice(0,7)!==i.month.to.slice(0,7))return '월 계획 기간은 같은 달 안에서 선택해 주세요.';
    return '';
  }
  function setFieldError(control,message) {
    if(!control)return;
    const id=control.id+'-error',existing=$('#'+id);
    const describedBy=(control.getAttribute('aria-describedby')||'').split(' ').filter(value=>value&&value!==id);
    if(!message){
      existing?.remove();control.removeAttribute('aria-invalid');
    }else{
      const hint=existing||document.createElement('p');
      hint.id=id;hint.className='iep-field-error';hint.setAttribute('role','alert');
      hint.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v6M12 17h.01"/></svg>';
      hint.append(document.createTextNode(message));
      if(!existing)control.closest('.iep-field').append(hint);
      control.setAttribute('aria-invalid','true');describedBy.push(id);
    }
    if(describedBy.length)control.setAttribute('aria-describedby',describedBy.join(' '));else control.removeAttribute('aria-describedby');
  }
  function validateInput(enforceLimits=true) {
    const i=draft().input;
    const checks=[
      [$('#iep-age-band'),ageBands.includes(state.recipients[index].ageBand)?'':'연령대를 선택해 주세요.'],
      [$('#iep-month-date'),periodError(i)],
      [$('#iep-observation'),i.observation.trim()?'':'현재 수행 모습을 입력해 주세요.'],
      [$('#iep-monthGoal'),i.monthGoal.trim()?'':'월 목표를 입력해 주세요.']
    ];
    if(enforceLimits)for(const [key,limit] of Object.entries(INPUT_LIMITS)){const control=$('#iep-'+key),message=textLength(i[key])>limit?`최대 ${limit}자까지 입력할 수 있어요.`:'';if(message||!checks.some(([el])=>el===control))checks.push([control,message]);}
    for(const [control,message] of checks)setFieldError(control,message);
    const missing=checks.find(([,message])=>message);
    if(missing){focusControl(missing[0]);return false;}return true;
  }
  function applyInputs(d,input){
    if(d.result.input.monthGoal!==input.monthGoal)captureGoalBaseline(d);
    if(['monthGoal','observation','participationNeeds','ageBand'].some(key=>d.result.input[key]!==input[key]))markReview(d);
    if(d.result.input.monthGoal!==input.monthGoal)delete d.goalDecision;
    for(const f of fieldsOf(d.result))if(INPUT_FIELDS[f[0]]){if(f[2]!==input[INPUT_FIELDS[f[0]]]){d.editSessionFields ||= [];if(!d.editSessionFields.includes(f[0]))d.editSessionFields.push(f[0]);}f[2]=input[INPUT_FIELDS[f[0]]];}
    d.result.input=clone(input);d.input=clone(input);d.dirtyInput=false;d.result.confirmed=false;
  }
  async function createPlan(event) {
    event.preventDefault();if(starting)return;
    const d=draft();if(!validateInput(!d.result))return;
    if(d.result){applyInputs(d,currentPlanningInput());if(await persist()===false)return;documentView=false;view='result';shell();focusHeading();return;}
    const existing=generatedForMonth();if(existing){openGenerated(existing);return;}
    const q=quota();if(q.busy||q.used||q.total>=q.limit||q.cooldown){shell();return;}
    starting=true;
    const snapshot=currentPlanningInput();for(const key of Object.keys(INPUT_LIMITS))snapshot[key]=normalizeText(snapshot[key]);
    const job={id:crypto.randomUUID(),recipient:index,cycle:usage().cycleStart,input:snapshot,sourceInput:clone(d.input),example:d.example,status:'running',finishAt:Date.now()+1400,outcome:usage().nextOutcome||'success',startedAt:Date.now()};
    usage().jobs.push(job);usage().nextOutcome='success';d.pendingJob=job.id;
    const saved=await persist();starting=false;
    if(saved===false){usage().jobs=usage().jobs.filter(j=>j.id!==job.id);delete d.pendingJob;return;}
    if(liveRoot())shell();scheduleJob();
  }
  function scheduleJob(){
    clearTimeout(jobTimer);const job=usage().jobs.find(j=>j.status==='running');
    if(job&&!settling)jobTimer=setTimeout(()=>finishJob(job.id),Math.max(0,job.finishAt-Date.now()));
    else if(!job&&usage().blockedUntil>Date.now())jobTimer=setTimeout(()=>{if(liveRoot()&&view==='form'){const controls=$('[data-iep-generation]');if(controls)controls.outerHTML=generationActions(draft());}},usage().blockedUntil-Date.now()+1);
  }
  async function finishJob(id){
    const job=usage().jobs.find(j=>j.id===id);if(!job||job.status!=='running'||settling)return;
    settling=true;const before=clone(state.iep);
    const d=state.iep.drafts[job.recipient];
    if(job.outcome==='failure'){
      job.status='failed';job.finishedAt=Date.now();
      const recent=usage().jobs.filter(j=>j.finishedAt>Date.now()-3600000).slice(-3);
      if(recent.length===3&&recent.every(j=>j.status==='failed'))usage().blockedUntil=Date.now()+600000;
    }else{
      const r=buildResult(job.input,job.example);r.generationId=job.id;
      const plan={id:crypto.randomUUID(),recipient:job.recipient,result:r,updatedAt:new Date().toISOString()};
      state.iep.plans.unshift(plan);job.status='success';job.planId=plan.id;job.finishedAt=Date.now();
    }
    // 입력 수정·대상 전환 후의 작업 영역은 덮어쓰지 않고 시작 당시 입력과 결과를 보관합니다.
    const attach=d?.pendingJob===job.id&&!d.result&&JSON.stringify(d.input)===JSON.stringify(job.sourceInput);
    if(d?.pendingJob===job.id)delete d.pendingJob;
    if(attach&&job.status==='success')state.iep.drafts[job.recipient]=blank();
    const saved=await persist();settling=false;
    if(saved===false){state.iep=before;return;}
    if(liveRoot()){
      if(attach&&index===job.recipient&&!savedPlanId&&view==='form'&&job.status==='success'){openGenerated(job,false);shell();focusHeading();}
      else if(view==='saved')renderSaved();
      else if(view==='form'){const controls=$('[data-iep-generation]');if(controls)controls.outerHTML=generationActions(draft());}
      const count=$('[data-iep-action="saved"] span');if(count)count.textContent=state.iep.plans.filter(p=>p.recipient===index).length;
      if(index===job.recipient)toast(job.status==='success'?'계획을 만들었어요. 저장한 계획에서 확인할 수 있어요.':'계획을 완성하지 못했어요. 이용 횟수는 그대로예요.');
    }
    refreshMockControls();scheduleJob();
  }
  function openGenerated(job,render=true){
    const plan=state.iep.plans.find(p=>p.id===job.planId&&p.recipient===index);if(!plan)return;
    openSavedPlan(plan);if(render){shell();focusHeading();}
  }
  async function manualPlan(){
    if(!validateInput(false))return;
    const d=draft(),r=buildResult(currentPlanningInput(),false);
    for(const f of fieldsOf(r))if(!INPUT_FIELDS[f[0]])f[2]='';
    r.proposalMode='manual';d.result=r;d.input=clone(r.input);d.dirtyInput=false;view='result';documentView=false;
    if(await persist()===false)return;shell();focusHeading();
  }
  function nextMonthRange(range){
    const [year,month]=range.from.split('-').map(Number);
    const from=new Date(Date.UTC(year,month,1)).toISOString().slice(0,10),to=new Date(Date.UTC(year,month+1,0)).toISOString().slice(0,10);
    return {from,to};
  }
  async function copyNextMonth(plan,force=false){
    if(!plan||periodError(plan.result.input))return;
    const month=nextMonthRange(plan.result.input.month),existing=state.iep.plans.find(p=>p.recipient===index&&p.result.input.month.from.slice(0,7)===month.from.slice(0,7));
    const workspace=workspaceDraft(),busyWorkspace=workspace.input.month.from.slice(0,7)===month.from.slice(0,7)&&(workspace.result||workspace.input.observation.trim()||workspace.input.monthGoal.trim());
    if(!force&&(existing||busyWorkspace)){
      dialog('다음 달에 작성 중인 계획이 있어요',`<p>기존 내용을 이어서 수정하거나 별도 사본을 만들 수 있어요.</p><button type="button" class="button secondary" id="iep-separate-copy">별도 사본 만들기</button>`,'기존 계획 열기',()=>{if(existing)openSavedPlan(existing);else {savedPlanId=null;view=workspace.result?'result':'form';}shell();});
      document.getElementById('iep-separate-copy').onclick=event=>{event.target.closest('dialog').close();copyNextMonth(plan,true);};return;
    }
    const before=clone(state.iep),sourceDraft=state.iep.savedDrafts[plan.id],r=clone(sourceDraft?.result||plan.result);
    if(sourceDraft?.dirtyInput)applyInputs({result:r,input:clone(sourceDraft.input)},planningInput(sourceDraft.input));
    r.input.month=month;r.confirmed=false;r.needsReview=['content','method','evaluation'];r.proposalMode='copy';delete r.generationId;delete r.goalHistory;
    fieldsOf(r).find(f=>f[0]==='evaluationResult')[2]='';
    const item={id:crypto.randomUUID(),recipient:index,result:r,updatedAt:new Date().toISOString()};state.iep.plans.unshift(item);
    if(await persist()===false){state.iep=before;return;}openSavedPlan(item);shell();focusHeading();toast('다음 달 초안을 만들었어요. 실제 관찰은 비워 두었어요.');
  }
  async function savePlan() {
    if(saving)return;
    const d=draft(),r=d.result;
    const rangeError=periodError(r.input);if(rangeError){setFieldError($('#iep-month-date'),rangeError);$('#iep-month-date').focus();return;}
    const missing=REQUIRED_FIELDS.find(key=>!valueOf(r,key).trim());
    if(missing){documentView=false;renderResult();const control=$(`#iep-result-${missing}`);setFieldError(control,'필수 내용을 입력해 주세요.');focusControl(control);return;}
    const over=fieldsOf(r).find(f=>textLength(f[2])>2400&&d.editSessionFields?.includes(f[0]));
    if(over){documentView=false;renderResult();const control=$(`#iep-result-${over[0]}`);setFieldError(control,'최대 2400자까지 입력할 수 있어요.');focusControl(control);return;}
    if(r.needsReview?.length){documentView=false;renderResult();focusControl($(`[data-section="${r.needsReview[0]}"]`));toast('다시 확인 표시가 있는 활동·지원·평가를 확인해 주세요.');return;}
    if(needsGoalDecision(d)&&!d.goalDecision){refreshReviewUI();focusControl($('[name="iep-goal-decision"]'));toast('월 목표 변경 여부를 선택해 주세요.');return;}
    const before=clone(state.iep),savingRecipient=index;
    saving=true;
    const saveRoot=root,saveButton=root?.querySelector('[data-iep-action="save"]');
    if(saveRoot)saveRoot.inert=true;if(saveButton)saveButton.disabled=true;
    if(needsGoalDecision(d)&&d.goalDecision==='changed'){
      const previousGoal=clone(d.goalBaseline);fieldsOf(previousGoal).find(f=>f[0]==='evaluationResult')[2]=valueOf(r,'evaluationResult');
      r.goalHistory ||= [];r.goalHistory.push({at:new Date().toISOString(),result:previousGoal});
      fieldsOf(r).find(f=>f[0]==='evaluationResult')[2]='';
    }
    r.confirmed=true;r.migrated=false;
    const previous=state.iep.plans.find(p=>p.id===d.savedId);
    const item={id:previous?.id||crypto.randomUUID(),recipient:index,result:clone(r),updatedAt:new Date().toISOString()};
    if(previous)Object.assign(previous,item);else state.iep.plans.unshift(item);
    if(!savedPlanId)state.iep.drafts[index]=blank();
    state.iep.savedDrafts[item.id]={example:r.example,input:clone(r.input),result:clone(r),savedId:item.id};
    const saved=await persist();saving=false;if(saveRoot)saveRoot.inert=false;
    if(saved===false){state.iep=before;if(saveButton)saveButton.disabled=false;return;}
    if(index===savingRecipient&&root===saveRoot){savedPlanId=item.id;view='result';shell();focusHeading();}toast('저장한 계획에 보관했어요.');
  }
  function download() {
    const r=draft().result;
    const rangeError=periodError(r.input);if(rangeError){setFieldError($('#iep-month-date'),rangeError);$('#iep-month-date').focus();return;}
    const html=`<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>케어릿 IEP 월간 실행 계획</title><style>
      *{box-sizing:border-box}body{margin:0;background:#f5f7f9;color:#16202a;font:14px/1.7 'Malgun Gothic',sans-serif}main{max-width:1000px;margin:32px auto;background:#fff;padding:36px}h1{font-size:24px;margin:0 0 12px}h2{font-size:20px}p{margin:8px 0}.note{color:#617080}.print-note{padding:12px 16px;background:#edf2f4;border-radius:8px}.iep-plan-table{width:100%;border-collapse:collapse;table-layout:fixed;margin-top:24px}.iep-plan-table caption{text-align:left;font-weight:bold;font-size:20px;margin-bottom:12px}.iep-table-section{width:16%}.iep-table-label{width:22%}th,td{border:1px solid #d9dfe3;padding:12px;text-align:left;vertical-align:top;white-space:pre-wrap;overflow-wrap:anywhere}th{background:#edf2f4}thead th{background:#eaf6f0;color:#00845e}a{color:#00845e}.iep-optional{color:#06784f}tr{break-inside:avoid}thead{display:table-header-group}@media(max-width:640px){main{margin:0;padding:16px}.table-scroll{overflow-x:auto}.iep-plan-table{min-width:650px}}@page{size:A4;margin:14mm}@media print{body{background:white}main{margin:0;padding:0;max-width:none}.print-note{display:none}.table-scroll{overflow:visible}.iep-plan-table{min-width:0}a{text-decoration:none}h1,h2,caption{break-after:avoid}}
      </style></head><body><main><h1>IEP 월간 실행 계획</h1><p><strong>대상 구분명</strong> ${esc(state.recipients[index].name)} · 연령대 ${esc(r.input.ageBand||'미설정')}</p><p>월 계획: ${period(r.input.month)}</p><p>상태: ${r.confirmed?'교사 검토 완료':'초안 · 검토 전'}</p><p class="print-note">이 문서는 목업에서 작성한 계획서예요. 목업의 계획 본문에서 바로 수정할 수 있어요. 브라우저 인쇄(Ctrl+P)에서 PDF로 저장할 수 있어요.</p>${r.example?'<p class="note">합성 예시 · 실제 아동의 관찰 기록이 아닙니다.</p>':''}<div class="table-scroll">${planTable(r)}</div><p class="note">학교의 공식 IEP 확정 절차는 별도로 진행합니다.</p></main></body></html>`;
    const url=URL.createObjectURL(new Blob(['\ufeff'+html],{type:'text/html;charset=utf-8'}));
    const a=document.createElement('a');a.href=url;a.download=`케어릿-IEP-월간계획서-${r.input.month.from}.html`;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);toast('표 형태의 HTML 계획서를 내려받았어요.');
  }
  function focusHeading() {const heading=$(savedPlanId?'.page-header h1':'#iep-content h2');if(heading){heading.tabIndex=-1;heading.focus({preventScroll:true});heading.scrollIntoView({block:'start'});}}
  function replaceDraft(next,message) {
    const replace=()=>{state.iep.drafts[index]=next;savedPlanId=null;view='form';persist();shell();};
    const d=workspaceDraft(),hasContent=d.result||Object.entries(d.input).some(([k,v])=>typeof v==='string'&&v.trim());
    if(hasContent)dialog('작성 중인 계획을 바꿀까요?',`<p>${message} 저장한 계획은 그대로 남아요.</p>`,'바꾸기',replace);else replace();
  }
  function click(event) {
    if(document.body.classList.contains('mockup-editing'))return;
    const b=event.target.closest('[data-iep-action]');if(!b)return;
    const action=b.dataset.iepAction;
    if(action==='saved'){savedPlanId=null;view='saved';shell();}
    else if(action==='workspace'){savedPlanId=null;view=draft().result&&!draft().dirtyInput?'result':'form';shell();}
    else if(action==='edit-input'){view='form';shell();focusHeading();}
    else if(action==='example')replaceDraft(sample(),'입력한 내용을 도움 요청 목표의 합성 예시로 바꿔요.');
    else if(action==='new')replaceDraft(blank(),'현재 작성 중인 초안을 비우고 새 계획을 시작해요.');
    else if(action==='document'){documentView=!documentView;renderResult();registerEdits();focusHeading();}
    else if(action==='save')savePlan();
    else if(action==='download')download();
    else if(action==='manual')manualPlan();
    else if(action==='generated'){const job=generatedForMonth();if(job)openGenerated(job);}
    else if(action==='reviewed'){draft().result.needsReview=(draft().result.needsReview||[]).filter(key=>key!==b.dataset.section);persist();refreshReviewUI();}
    else if(action==='copy'){const plan=state.iep.plans.find(p=>p.id===b.dataset.planId&&p.recipient===index);copyNextMonth(plan);}
    else if(action==='open'){
      const p=state.iep.plans.find(p=>p.id===b.dataset.planId&&p.recipient===index);if(!p)return;
      openSavedPlan(p);persist();shell();focusHeading();
    }
  }
  function input(event) {
    if(document.body.classList.contains('mockup-editing'))return;
    const el=event.target,d=draft();
    if(el.tagName==='TEXTAREA'&&!event.isComposing)constrainInput(el);
    if(el.name==='iep-goal-decision'){d.goalDecision=el.value;persist();refreshReviewUI();return;}
    if(el.closest('#iep-form')&&Object.hasOwn(INPUT_LIMITS,el.name)){d.input[el.name]=el.value;d.dirtyInput=true;if(!event.isComposing)setFieldError(el,'');persist();}
    if(el.dataset.iepField){
      const section=d.result.sections.find(s=>s.key===el.dataset.iepSection),field=section.fields.find(f=>f[0]===el.dataset.iepField);
      if(field[0]==='evaluationResult'&&el.readOnly)return;
      if(field[0]==='monthGoal'&&field[2]!==el.value)captureGoalBaseline(d);
      if(['monthGoal','baseline','participationNeeds'].includes(field[0])&&field[2]!==el.value)markReview(d);
      if(field[0]==='monthGoal'&&field[2]!==el.value)delete d.goalDecision;
      field[2]=el.value;d.result.confirmed=false;
      d.editSessionFields ||= [];if(!d.editSessionFields.includes(field[0]))d.editSessionFields.push(field[0]);
      d.result.editedFields ||= [];if(!d.result.editedFields.includes(field[0]))d.result.editedFields.push(field[0]);
      if(INPUT_FIELDS[field[0]]){d.input[INPUT_FIELDS[field[0]]]=el.value;d.result.input[INPUT_FIELDS[field[0]]]=el.value;}
      $('[data-iep-status]').textContent=savedPlanId?'수정 중':'초안 검토';
      $('[data-iep-savebar]').hidden=false;
      const b=$('[data-iep-action="save"]');b.disabled=false;b.textContent=savedPlanId?'변경 내용 저장':'검토 완료하고 저장';
      $('[data-iep-save-message]').textContent='수정한 내용을 확인하고 저장해 주세요';
      if(!event.isComposing)setFieldError(el,'');refreshReviewUI();persist();
    }
  }
  function refreshMockControls(){
    const status=document.getElementById('iep-mock-status');if(!status)return;
    const q=quota(),u=usage();status.textContent=`${u.cycleStart} ~ ${u.cycleEnd} · ${q.total}/${q.limit}회${q.busy?' · 생성 중':''}`;
    document.getElementById('iep-mock-tier').value=u.tier;
    document.getElementById('iep-mock-outcome').value=u.nextOutcome||'success';
    document.getElementById('iep-mock-cycle').disabled=q.busy||starting||settling;
  }
  return {
    aiContext(kind){
      if(!root?.isConnected||view==='saved')return null;
      const d=draft();if(!aiDraftIds.has(d))aiDraftIds.set(d,crypto.randomUUID());
      const target=kind==='goal'?(view==='form'?'iep-monthGoal':'iep-result-monthGoal'):view==='result'?(kind==='activity'?'iep-result-activity':kind==='evaluation'?'iep-result-evaluationMethod':''):'';
      const control=target&&document.getElementById(target);if(!control)return null;
      return {draftId:aiDraftIds.get(d),recipient:index,target,original:control.value,observation:d.input.observation,goal:d.input.monthGoal,month:JSON.stringify(d.input.month)};
    },
    mount(element,recipient) {
      root=element;index=recipient;
      if(savedPlanId&&!state.iep.plans.some(p=>p.id===savedPlanId&&p.recipient===index)){savedPlanId=null;view='saved';}
      // 이전 버전에서 작성 탭에 남아 있던 저장본·수정 중 사본을 옮깁니다.
      const old=workspaceDraft(),saved=state.iep.plans.find(p=>p.id===old.savedId&&p.recipient===index);
      if(saved){state.iep.savedDrafts[saved.id] ||= clone(old);state.iep.drafts[index]=blank();openSavedPlan(saved);persist();}
      view=view==='saved'?'saved':draft().result&&!draft().dirtyInput?'result':'form';shell();root.addEventListener('click',click);root.addEventListener('input',input);root.addEventListener('submit',createPlan);
      root.addEventListener('compositionend',event=>{const el=event.target;if(el.tagName==='TEXTAREA'&&!document.body.classList.contains('mockup-editing'))el.dispatchEvent(new Event('input',{bubbles:true}));});scheduleJob();
    },
    async simulate(action,value){
      if(quota().busy||starting||settling){toast('진행 중인 계획이 완료된 뒤 변경해 주세요.');refreshMockControls();return;}
      if(action==='tier')usage().tier=value==='pro'?'pro':'starter';
      else if(action==='outcome')usage().nextOutcome=value==='failure'?'failure':'success';
      else if(action==='cycle'){usage().cycleStart=usage().cycleEnd;usage().cycleEnd=nextBillingDate(usage().cycleEnd,usage().anchorDay);delete usage().blockedUntil;}
      if(await persist()===false)return;if(liveRoot())shell();refreshMockControls();
    },
    getRange(key){return draft().input[key] ||= {from:'',to:''};},
    validDate,
    setAgeBand(value){
      if(!ageBands.includes(value)||state.recipients[index].ageBand===value)return;
      state.recipients[index].ageBand=value;
      setFieldError($('#iep-age-band'),'');
      if(view!=='saved'){
        const d=draft();d.input.ageBand=value;
        if(view==='result'&&d.result){d.result.input.ageBand=value;markReview(d);renderResult();registerEdits();}
        else d.dirtyInput=true;
      }
      persist();
    },
    commitRange(key){
      const d=draft();$(`#iep-${key}-value`).textContent=period(d.input[key]);
      const control=$(`#iep-${key}-date`);if(control?.hasAttribute('aria-invalid'))setFieldError(control,periodError(d.input));
      if(view==='result'&&d.result){d.result.input[key]=clone(d.input[key]);d.result.confirmed=false;renderResult();registerEdits();}
      else d.dirtyInput=true;
      persist();
    }
  };
}

/* 학기별 IEP는 기존 월간 계획과 별도로 보관합니다. 외부 AI 호출은 없습니다. */
function createCareitSemesterIEP({state,persist,toast,dialog,escapeHTML:esc,registerEdits,journalRows,reportRecords,reportSummary,currentDate,openTypePicker}) {
  const $=(selector,scope=root)=>scope?.querySelector(selector);
  const $$=(selector,scope=root)=>[...(scope?.querySelectorAll(selector)||[])];
  const uid=()=>crypto.randomUUID();
  const areas=['인지','의사소통','사회성','운동 (대근육/소근육)','적응행동'];
  const formerAreas=['인지','의사소통','사회정서','운동','적응행동'];
  const previousAreas=['신체운동·건강','의사소통','사회관계','예술경험','자연탐구'];
  const levels={k:'유특',e:'초특',s:'중특'};
  const school=()=>plan.level==='e'||plan.level==='s';
  const schoolSteps=['placement','related','current','plan','monthly','assessment'];
  function useLevel(level){
    stepNames=baseSteps.map(pair=>[...pair]);
    personalFields=[...baseFields];personalGroups=structuredClone(baseGroups);
    if(level==='k')return;
    stepNames=stepNames.filter(([id])=>id!=='services'&&id!=='meeting');
    stepNames.splice(2,0,['related','관련서비스']);
    stepNames.find(([id])=>id==='plan')[1]='학기별 교육계획';
    stepNames.splice(stepNames.findIndex(([id])=>id==='assessment'),0,['monthly','월별 교육계획']);
    personalFields=personalFields.map(([k,label,t])=>[k,({className:'학년·반',guardianRelationship:'학생과의 관계',teacherName:'특수교사'})[k]||label,t]);
    function add(group,fields){
      let entry=personalGroups.find(([name])=>name===group);
      if(!entry){entry=[group,[]];personalGroups.push(entry);}
      entry[1].push(...Object.keys(fields));personalFields.push(...Object.entries(fields));
    }
    add('기본 정보',{schoolName:'학교명',homeroom:'담임교사'});
    add('보호자·가족',{caregiver:'주양육자'});
    add('진단·검사',{area:'평가 영역',tester:'평가자'});
    add('학생 배경정보',{interest:'흥미 및 강점',educationNeeds:'교육적 지원 요구',wish:'학생 희망사항'});
    if(level==='s')add('진로 및 진학',{career:'관심 분야',path:'희망 진학 방향',job:'희망 직업',training:'희망 직업교육',parentCareer:'보호자 진로 의견'});
  }
  const defaultTemplates={k:'유특 · 케어릿 기본',e:'초특 · 케어릿 기본',s:'중특 · 케어릿 기본',p1:'개인 템플릿 1',p2:'개인 템플릿 2'};
  const templates={...defaultTemplates};
  const templateNames=state.iep.templateNames ||= {};
  for(const id of Object.keys(templates))if(templateNames[id])templates[id]=templateNames[id];
  const templateOf=p=>p?.templateId||p?.level||'k';
  const personalTemplates=state.iep.personalTemplates ||= {};
  function templateHeader(years){
    const period=years.flatMap(y=>[1,2].map(t=>`<option value="${y}-${t}" ${y===plan.year&&t===plan.term?'selected':''}>${y}년 ${t}학기</option>`)).join('');
    const options=Object.entries(templates).map(([id,label])=>`<option value="${id}" ${id===templateOf(plan)?'selected':''}>${esc(label)}</option>`).join('');
    const picker=(key,label,items)=>`<div class="field iep-field"><label for="iew-${key}">${label}</label><div class="iew-select"><select id="iew-${key}" data-iew-switch="${key}">${items}</select></div></div>`;
    return picker('period','학년도·학기',period)+picker('template','템플릿',options);
  }
  function templateEditActions(){
    const reset=library?'<button type="button" class="button secondary" data-iew-action="reset-template">초기화</button>':'';
    return library?reset:'<button type="button" class="button secondary" data-iew-action="cancel-form-edit">취소</button>';
  }
  function resetLibraryTemplate(){
    const editor=library,id=editor.id;
    const message=levels[id]?'이름과 양식을 케어릿 기본값으로 되돌려요.':'이름과 양식을 초기화해요. 다음 편집 때 시작 양식을 다시 선택할 수 있어요.';
    dialog('템플릿을 초기화할까요?',`<p>${message} 학생별 IEP와 관리대상 연결은 유지돼요.</p>`,'초기화',async()=>{
      if(saving||editor!==library)return;
      const previous=personalTemplates[id],name=templateNames[id];
      saving=true;
      delete personalTemplates[id];
      delete templateNames[id];
      let saved=false;
      try{saved=await persist();}catch{}finally{saving=false;}
      if(!saved){
        if(previous)personalTemplates[id]=previous;
        if(name)templateNames[id]=name;
        toast('템플릿을 초기화하지 못했어요.');return;
      }
      templates[id]=defaultTemplates[id];
      if(editor===library&&root.isConnected)editor.close();
      toast('템플릿을 초기화했어요.');
    },true);
  }
  function prepareTemplate(id,ready,draft=false){
    if(!Object.hasOwn(templates,id))return;
    if(!levels[id]&&!personalTemplates[id]){
      dialog(templates[id],'<p>시작할 기본 양식을 선택해 주세요.</p><div class="iew-levels">'+Object.entries(levels).map(([key,name])=>`<button type="button" class="button secondary" data-base="${key}">${name}</button>`).join('')+'</div>',null);
      const modal=document.getElementById('mockup-dialog');
      modal.querySelectorAll('[data-base]').forEach(button=>button.onclick=()=>{
        personalTemplates[id]={level:button.dataset.base};persist();
        modal.close();ready(button.dataset.base);
      });
      return;
    }
    ready();
  }
  function switchTemplate(id){
    if(id===templateOf(plan))return;
    if(!levels[id]&&!personalTemplates[id]){shell();prepareTemplate(id,()=>switchTemplate(id));return;}
    section=recordsFrom=reportFrom='personal';schoolOutput='all';currentSideOpen=goalSideOpen=false;currentSideDomain=null;
    stageGridSelection=[];stageGridKey=null;personalGridSelection=[];observationDrafts.clear();
    choose(plan.year,plan.term,id);shell();
  }
  // Only reuse structure for new plans. Free cells can contain student notes.
  function rememberTemplate(id=plan.templateId){
    if(!id)return;
    const formSettings=structuredClone(plan.formSettings||{});
    function clearNotes(cell){
      if(cell.kind==='blank')delete cell.text;
      cell.merged?.forEach(clearNotes);
    }
    const grid=formSettings.personalGrid;
    grid?.cells.forEach(clearNotes);grid?.archived?.forEach(clearNotes);
    personalTemplates[id]={
      level:plan.level,formSettings,
      domains:plan.domains.map(({id,name,schoolGoalCount})=>({id,name,schoolGoalCount})),
      customSteps:(plan.customSteps||[]).map(({id,name})=>({id,name,content:''})),
      adjust:plan.adjust,timetable:plan.timetable
    };
    return persist();
  }
  function newTemplatePlan(year,term,id,base){
    const template=personalTemplates[id],fresh=planFor(index,year,term,template?.level||base||(levels[id]&&id)||state.iep.selectedSemester?.[index]?.level||'k');
    if(!levels[id])fresh.templateId=id;
    if(!template)return fresh;
    if(template.domains){
      Object.assign(fresh,structuredClone(template));
      fresh.domains=fresh.domains.map(item=>({...domain(item.name),...item}));
    }
    return fresh;
  }
  function openSettings(){
    const id=templateOf(plan);
    dialog('IEP 설정',`<div class="iew-levels">${Object.entries(levels).map(([key,name])=>`<button type="button" class="button ${key===id?'primary':'secondary'}" aria-pressed="${key===id}" data-level="${key}">${name}</button>`).join('')}</div><p class="iep-help">학생과 학기별로 각 템플릿의 작성 내용이 따로 저장돼요.</p><button type="button" class="button tertiary" id="iew-reset-level">${esc(levels[id]||templates[id])} IEP 초기화</button>`,null);
    const modal=document.getElementById('mockup-dialog');
    modal.querySelector('[aria-pressed="true"][data-level]')?.focus();
    modal.querySelectorAll('[data-level]').forEach(b=>b.onclick=()=>{modal.close();switchTemplate(b.dataset.level);});
    modal.querySelector('#iew-reset-level').onclick=()=>{modal.close();resetLevel();};
  }
  function resetLevel(){
    dialog((levels[templateOf(plan)]||templates[templateOf(plan)])+' IEP를 초기화할까요?', '<p>현재 학생의 이번 학기 선택 양식과 작성 내용, 연결 자료만 초기화돼요. 다른 양식은 유지돼요.</p>','초기화',async()=>{
      if(saving)return;
      const previous=plan,position=state.iep.semesterPlans.indexOf(previous);
      const fresh=newTemplatePlan(previous.year,previous.term,templateOf(previous));
      state.iep.semesterPlans[position]=fresh;saving=true;
      let saved=false;try{saved=await persist();}catch{}finally{saving=false;}
      if(!saved){state.iep.semesterPlans[position]=previous;toast('초기화하지 못했어요.');return;}
      if(plan===previous){section='personal';observationDrafts.clear();choose(fresh.year,fresh.term);shell();}
    },true);
  }

  // Stable field keys keep subject, month and report values independent of visual cell positions.
  function supportPairs(original,fields){
    const cells=[],cols=4;
    let row=0;
    for(let start=0;start<fields.length;start+=original.cols){
      for(let i=0;i<original.cols;i++){
        const [key,label]=fields[start+i],ref='school:'+key;
        const wide=original.cols%2===1&&(original.cols===5?i===0:i===original.cols-1);
        const col=wide?0:((original.cols===5?i-1:i)%2)*2;
        for(const kind of ['label','value']){
          const value=kind==='value';
          cells.push({id:kind+':'+ref,kind,ref,label,row,col:col+Number(value),rowspan:1,colspan:wide&&value?3:1});
        }
        if(wide||col===2)row++;
      }
    }
    return {...original,cells,rows:row,cols,widths:[13,32,13,32].map(n=>n*100/90)};
  }
  function isDefaultSupportGrid(saved,original){
    return saved&&saved.rows===original.rows&&saved.cols===original.cols&&!saved.archived?.length&&!saved.rowHeights?.some(Boolean)
      &&JSON.stringify(saved.widths)===JSON.stringify(original.widths)&&saved.cells.length===original.cells.length
      &&original.cells.every((cell,i)=>!saved.cells[i].merged&&!saved.cells[i].fill&&['id','kind','ref','row','col','rowspan','colspan'].every(k=>cell[k]===saved.cells[i][k]));
  }
  function schoolCards(step){
    const cards=[],v=plan.schoolValues;
    const card=(id,title,subject=null)=>{const item={id:'builtin:'+step+':school-'+id,title,subject,tables:[]};cards.push(item);return item;};
    function table(item,headers,rows,widths,slot=item.tables.length){
      const cells=[],fields=[],cols=headers.length;
      function put(kind,key,label,row,col,rowspan=1){
        const ref='school:'+key;
        cells.push({id:kind+':'+ref,kind,ref,label,row,col,rowspan,colspan:1});
      }
      rows.forEach((keys,r)=>keys.forEach((entry,c)=>{
        if(!entry)return;
        const [key,initial,span]=Array.isArray(entry)?entry:[entry];
        if(initial!==undefined)v[key]=initial;
        if(!r)put('label',key,headers[c],0,c);
        put('value',key,headers[c],r+1,c,span);
        fields.push([key,headers[c],initial!==undefined]);
      }));
      const refs=fields.map(([key])=>'school:'+key);
      const layout={rows:rows.length+1,cols,cells,widths,contextRefs:refs,knownRefs:[...refs]};
      const rangeKey=headers[0]==='월'?'-'+schoolMonths().join('-'):'';
      const key=step+'|'+item.id+'|'+slot+rangeKey;
      if(step==='related'){
        const saved=plan.formSettings?.stageGrids?.[key];
        const upgrade=isDefaultSupportGrid(saved,supportPairs(layout,fields))&&!fields.some(([key])=>fieldSetting('school',key).title);
        item.tables.push({fields,layout,key,upgrade});
      }else if(step==='current'||step==='plan'||(step==='placement'&&headers[0]!=='교시')){
        let paired=supportPairs(layout,fields);
        const saved=plan.formSettings?.stageGrids?.[key];
        let upgrade=isDefaultSupportGrid(saved,layout);
        if(step==='current'&&saved){
          const retired='school:'+item.subject.id+'_current';
          if(saved.cells.flatMap(personalLayoutOps.parts).some(p=>p.ref===retired)){
            // Replace either former three-field preset, retaining custom cells and their IDs.
            const oldRefs=[refs[0],retired,refs[1]];
            const old={rows:2,cols:3,cells:oldRefs.flatMap((ref,col)=>['label','value'].map((kind,row)=>({id:kind+':'+ref,kind,ref,row,col,rowspan:1,colspan:1})))};
            upgrade=isDefaultSupportGrid(saved,old)||isDefaultSupportGrid(saved,supportPairs(old,oldRefs.map(ref=>[ref.slice(7)])));
            if(!upgrade){
              paired=structuredClone(saved);upgrade=true;
              for(const part of paired.cells.flatMap(personalLayoutOps.parts)){
                if(part.ref===retired){part.kind='blank';delete part.ref;delete part.label;}
                else if(part.kind==='label'&&part.ref===refs[1])part.label='지도점';
              }
            }
          }
        }
        item.tables.push({fields,layout:paired,key,upgrade});
      }else item.tables.push({fields,layout,key});
    }
    if(step==='related'){
      table(card('service','특수교육 관련서비스'),['서비스 구분','지원 내용','제공기관·장소','요일 및 시간','지원 기간'],['치료지원','지원인력','통학지원','방과후 교육','보조공학기기','기타'].map((name,i)=>{
        const key='service'+i;v[key]??=name;return [key,key+'Detail',key+'Place',key+'Time',key+'Period'];
      }),[16,28,20,18,18]);
      return cards;
    }
    if(step==='placement'){
      const base=card('base','교육 배치 및 교육과정');
      table(base,['교육 배치','적용 교육과정','통합교육 지원 계획'],[['placement','curriculum','integration']]);
      table(base,['교육 시작일','교육 종료일','담당교사'],[['start','end','teacher']]);
      for(const d of plan.domains)table(card('course-'+d.id,d.name,d),['주당 시수','교육 장소','담당교사','비고'],[['hours','place','teacher','notes'].map(k=>d.id+'_'+k)],[15,25,25,35]);
      if(plan.adjust)table(card('adjust','평가조정 계획'),['대상 교과','평가 유형','평가조정 내용','세부 지원사항'],[1,2].map(i=>['subject','type','adjust','detail'].map(k=>k+i)));
      if(plan.timetable)table(card('schedule','시간표'),['교시','월','화','수','목','금'],Array.from({length:7},(_,i)=>[[ 'period'+i,(i+1)+'교시'],...[1,2,3,4,5].map(n=>'time'+i+'_'+n)]));
      return cards;
    }
    for(const d of plan.domains){
      const item=card(d.id,d.name,d),prefix=d.id+'_',keys=(...names)=>names.map(n=>prefix+n);
      if(step==='current')table(item,['강점','지도점'],[keys('strength','needs')]);
      if(step==='plan'){
        table(item,['연간 교육목표','학기 교육목표'],[keys('annual','term')]);
        table(item,['교육내용','교육방법','교수·학습 자료'],[keys('content','method','materials')]);
        table(item,['평가 방법','평가 기준','평가 시기'],[keys('evaluation','criterion','timing')]);
      }
      if(step==='plan'||step==='assessment'){
        for(let i=2;i<=(d.schoolGoalCount||1);i++){
          const extra=card(d.id+'-goal'+i,d.name+' · 학기목표 '+i);extra.domainId=d.id;
          if(step==='plan'){
            table(extra,['학기 교육목표','교육내용','교육방법','교수·학습 자료'],[keys('term'+i,'content'+i,'method'+i,'materials'+i)]);
            table(extra,['평가 방법','평가 기준','평가 시기'],[keys('evaluation'+i,'criterion'+i,'timing'+i)]);
          }else table(extra,['학기 교육목표','학기말 평가 결과','차기 지도 방향'],[[[prefix+'linkedTerm'+i,v[prefix+'term'+i]||''],...keys('final'+i,'future'+i)]]);
        }
      }
      if(step==='monthly'||step==='assessment'){
        const assessment=step==='assessment';
        const rows=schoolMonths().map(n=>{
          const k=prefix+n+'_';
          return [[k+'month',n+'월'],assessment?[k+'linked',v[k+'goal']||'']:k+'goal',...(assessment?['result','status','support']:['content','method','evaluation']).map(x=>k+x)];
        });
        table(item,assessment?['월','월별 교육목표','평가 결과','성취 수준','지원 및 지도사항']:['월','월별 교육목표','교육내용','교육방법','평가계획'],rows,[9,26,25,17,23]);
        if(assessment){
          table(item,['날짜','수업·활동 장면','관찰 내용','다음 지원'],[1,2].map(i=>keys('date'+i,'scene'+i,'observe'+i,'next'+i)),[16,24,35,25]);
          // Keep legacy observation rows only when used. The final assessment always owns slot 2.
          const observation=item.tables.at(-1),saved=plan.formSettings?.stageGrids?.[observation.key];
          const used=observation.fields.some(([key])=>v[key]?.trim()||fieldSetting('school',key).title);
          if(!used&&(!saved||isDefaultSupportGrid(saved,observation.layout)))item.tables.pop();
          table(item,['학기 교육목표','학기말 평가 결과','차기 지도 방향'],[[[prefix+'linkedTerm',v[prefix+'term']||''],...keys('final','future')]],undefined,2);
        }
      }
    }
    if(step==='assessment')table(card('summary','종합 평가'),['종합 학업성취도','변화 및 성장','지속적인 지원','다음 학기 지도 방향'],[['achievement','growth','support','future']]);
    return cards;
  }
  function schoolMonths(){
    const range=months(),v=plan.schoolValues;
    const parse=value=>Number(value?.match(/^\d{4}[-./ ]+(\d{1,2})/)?.[1]);
    const start=range.indexOf(parse(v.start)),end=range.indexOf(parse(v.end));
    return range.slice(Math.max(0,start),end>=Math.max(start,0)?end+1:range.length);
  }
  function schoolContext(){
    const entries=[];
    for(const step of orderedSteps().filter(id=>schoolSteps.includes(id))){
      for(const card of schoolCards(step)){
        if(builderSectionHidden(card.id))continue;
        for(const table of card.tables){
          const saved=plan.formSettings?.stageGrids?.[table.key];
          const visible=saved&&new Set(saved.cells.flatMap(personalLayoutOps.parts).filter(p=>p.kind==='value').map(p=>p.ref));
          for(const [key,label,locked] of table.fields){
            if(locked||fieldHidden('school',key)||visible&&!visible.has('school:'+key))continue;
            const value=(plan.schoolValues[key]||'').slice(0,800);
            if(!value)continue;
            const month=key.match(/_(\d+)_/);
            entries.push({step,section:card.title,key,title:(month?month[1]+'월 ':'')+fieldTitle('school',key,label),value});
          }
        }
      }
    }
    return entries;
  }
  function schoolDomain(d,entries){
    const values=Object.fromEntries(entries.map(item=>[item.key,item.value]));
    const read=k=>values[d.id+'_'+k]||'';
    return {id:d.id,name:d.name,strength:read('strength'),needs:read('needs'),longGoal:read('annual'),goals:[{id:d.goals[0].id,text:read('term'),criterion:read('criterion'),evaluation:read('evaluation')}]};
  }
  // Each editable grid retains its own saved coordinates. Project its column
  // boundaries onto one document table, including rows with vertical merges.
  function schoolSheet(groups,report=false,step=section){
    const compactSubject=step==='monthly'||step==='assessment';
    const sideWidth=compactSubject?7:['placement','related','current','plan'].includes(step)?10:14;
    const sheet=document.createElement('table'),columns=document.createElement('colgroup'),grids=[];
    sheet.className='iew-free-table iew-school-sheet '+(report?'iew-stage-report-table':'iew-stage-grid');
    if(sideWidth===10)sheet.classList.add('iew-school-support');
    sheet.append(columns);
    for(const {label,tables,id,domain} of groups){
      const body=sheet.createTBody(),side=document.createElement('th');
      if(id)body.dataset.builderSection=id;
      if(domain)body.dataset.schoolDomain=domain;
      side.className='iew-free-group';side.scope='rowgroup';side.append(label);
      for(const table of tables){
        const rows=[...table.tBodies[0].rows],cols=[...table.querySelectorAll('col')];
        const occupied=[],cells=[];
        rows.forEach((row,r)=>{
          let col=0;
          for(const cell of row.cells){
            while(occupied[col]>r)col++;
            const end=col+cell.colSpan;
            cells.push({cell,col,end});
            while(col<end)occupied[col++]=r+cell.rowSpan;
          }
          if(table.dataset.stageGrid)row.dataset.stageGrid=table.dataset.stageGrid;
          body.append(row);
        });
        grids.push({rows,cols,cells});
      }
      if(!body.rows.length){body.remove();continue;}
      side.rowSpan=body.rows.length;body.rows[0].prepend(side);
    }
    function align(){
      const boundaries=new Set([0,100000]);
      for(const grid of grids){
        let offset=0;grid.points=[0];
        grid.cols.forEach((col,i)=>{
          offset+=parseFloat(col.style.width);
          const point=i===grid.cols.length-1?100000:Math.round(offset*1000);
          boundaries.add(point);grid.points.push(point);
        });
      }
      const stops=[...boundaries].sort((a,b)=>a-b);
      columns.replaceChildren();
      function column(width){const col=document.createElement('col');col.style.width=width+'%';columns.append(col);}
      column(sideWidth);
      for(let i=1;i<stops.length;i++)column((stops[i]-stops[i-1])*(100-sideWidth)/100000);
      for(const {points,cells} of grids)for(const {cell,col,end} of cells)cell.colSpan=stops.indexOf(points[end])-stops.indexOf(points[col]);
    }
    align();
    if(formEditing&&!report)for(const grid of grids){
      const key=grid.rows[0]?.dataset.stageGrid,layout=plan.formSettings?.stageGrids?.[key];
      if(layout)setupStageGrid(sheet,key,layout,{...grid,align,sideWidth});
    }
    return sheet;
  }
  function joinSchoolStage(){
    const host=$('#iew-content'),head=host.querySelector('.iew-school-head'),groups=[];
    if(!head)return;
    head.querySelector('[data-builder-drag]')?.remove();
    for(const card of host.querySelectorAll(':scope > .iew-school-card,:scope > .iew-builder-section')){
      const tables=[...card.querySelectorAll(':scope > .iew-stage-grid')];
      if(!tables.length)continue;
      const label=document.createElement('div'),heading=card.querySelector('.iep-card-heading');
      label.className='iew-school-label';
      const title=heading.querySelector('h2');
      label.append(title);
      if(heading.children.length){
        const controls=document.createElement('div');controls.className='iew-school-actions';
        controls.append(...heading.children);label.append(controls);
      }
      groups.push({label,tables,id:card.dataset.builderSection,domain:card.dataset.schoolDomain});
      card.remove();
    }
    const scroll=document.createElement('div');scroll.className='iew-school-scroll';
    scroll.append(schoolSheet(groups));head.append(scroll);
    if(section==='plan'||usesGoalPreview())attachPreview(head,domainId);
  }
  let schoolOutput='all';
  const schoolAction=(action,label,id='',pressed=false)=>`<button type="button" class="button ${pressed?'primary':'secondary'}" data-iew-action="${action}" data-iew-id="${id}">${label}</button>`;
  function schoolHTML(){
    const buttons=[];
    if(section==='placement'){
      buttons.push(schoolAction('school-toggle','평가조정','adjust',plan.adjust));
      buttons.push(schoolAction('school-toggle','시간표','timetable',plan.timetable));
    }
    const heading=`<div class="iep-card-heading"><h2 data-iew-step="${section}"></h2><div class="iep-inline-actions">${buttons.join('')}</div></div>`;
    const body=schoolCards(section).map(({id,title,subject,domainId,tables})=>{
      const controls=subject&&formEditing?`<button type="button" class="iew-form-edit-control" data-iew-action="rename-domain" data-iew-id="${subject.id}" aria-label="${esc(title)} 영역 이름 수정">${editIcon}</button><button type="button" class="iew-form-edit-control iew-form-delete" data-iew-action="remove-domain" data-iew-id="${subject.id}" aria-label="${esc(title)} 영역 삭제">${deleteIcon}</button>`:'';
      return `<section class="iep-card iew-school-card" data-school-id="${id}" data-school-domain="${subject?.id||domainId||''}"><div class="iep-card-heading"><h2>${esc(title)}</h2>${controls}</div>${tables.map(({fields,layout},i)=>`<div class="iep-two-col" data-school-grid="${i}">${fields.map(([key,label,locked])=>field(label,plan.schoolValues,key,`data-iew-scope="school" data-iew-key="${key}" ${locked?'readonly':''}`)).join('')}</div>`).join('')}</section>`;
    }).join('');
    return `<section class="iep-card iew-school-head">${heading}</section>${body}`;
  }
  function schoolReport(schoolOutput){
    const options={all:'전체 종합보고서',plan:'개별화교육계획서',annual:'연간 개별화교육계획서',monthly:'월별 교육계획 및 평가서',notice:'학기말 평가 결과 통지서'};
    const v=plan.schoolValues;
    const header=outputHeader(options);
    const block=(title,html,step='')=>`<section class="iep-card iew-report-section" data-step="${esc(step)}"><h2>${esc(title)}</h2>${html}</section>`;
    const steps=orderedSteps();
    if(schoolOutput==='notice'||schoolOutput==='annual'){
      const annual=schoolOutput==='annual';
      const cols=annual?[['current','strength','강점'],['current','needs','지도점'],['plan','annual','연간 교육목표'],['assessment','final','평가']]:[['plan','term','학기 교육목표'],['assessment','final','평가 결과'],['assessment','future','차기 지도 방향']];
      return header+block(annual?'연간 교육목표 및 평가':'학기말 평가',`<table class="iew-free-table"><thead><tr><th>교과·영역</th>${cols.map(c=>'<th>'+c[2]+'</th>').join('')}</tr></thead><tbody>${plan.domains.map(d=>`<tr><th>${esc(d.name)}</th>${cols.map(([s,k])=>`<td>${steps.includes(s)?Array.from({length:['term','final','future'].includes(k)?d.schoolGoalCount||1:1},(_,i)=>{
        const key=d.id+'_'+k+(i?i+1:'');
        return !fieldHidden('school',key)&&stageFieldAllowed(s,'school',key)?esc(v[key]||''):'';
      }).filter(Boolean).join('<br>'):''}</td>`).join('')}</tr>`).join('')}</tbody></table>`);
    }
    const result=[];
    for(const step of steps){
      if(['meeting','document'].includes(step)||schoolOutput==='plan'&&step==='assessment'||schoolOutput==='monthly'&&!['monthly','assessment'].includes(step))continue;
      if(!schoolSteps.includes(step)&&step!=='personal'){result.push(block(stepTitle(step),esc(plan.customSteps?.find(x=>x.id===step)?.content||'')));}
      if(step==='personal'){result.push(block(stepTitle(step),personalGridTable(plan.formSettings?.personalGrid||personalGridInitial(),true),'personal'));continue;}
      const cards=schoolSteps.includes(step)?schoolCards(step):[];
      for(const extra of builder().sections.filter(x=>x.step===step&&!x.hidden))cards.push({id:'custom:'+extra.id,title:extra.title,tables:[]});
      const order=builder().sectionOrder[step]||[],rank=id=>order.includes(id)?order.indexOf(id):Infinity;
      cards.sort((a,b)=>rank(a.id)-rank(b.id));
      const groups=[];
      for(const item of cards){
        if(builderSectionHidden(item.id))continue;
        const tables=item.tables.length?item.tables:[{key:step+'|'+item.id+'|0'}];
        const html=tables.map(({key,layout,upgrade})=>stageGridReport(key,{schoolLayout:layout,upgrade})).join('');
        if(html){
          const wrapper=document.createElement('div');wrapper.innerHTML=html;
          groups.push({label:plan.formSettings?.sections?.[step+':'+item.title]||item.title,tables:[...wrapper.children]});
        }
      }
      if(groups.length)result.push(block(stepTitle(step),schoolSheet(groups,true,step).outerHTML,step));
    }
    return header+result.join('')+'<div id="iew-document-builder"></div>';
  }
  let stepNames,personalFields,personalGroups;
  const baseSteps=[['personal','인적사항·배경정보'],['placement','교육지원 계획'],['services','관련서비스'],['current','현행수준'],['plan','교육목표·지도계획'],['meeting','지원팀 회의록'],['assessment','교육 평가'],['document','종합보고서·내보내기']];
  const stepTitle=id=>{const label=stepNames.find(([key])=>key===id)?.[1]||plan.customSteps?.find(item=>item.id===id)?.name||id;return plan.formSettings?.steps?.[id]||plan.formSettings?.sections?.[`${id}:${label}`]||label;};
  const orderedSteps=()=>{const hidden=plan.formSettings?.hiddenSteps||[],ids=[...stepNames.map(([id])=>id),...(plan.customSteps||[]).map(item=>item.id)].filter(id=>!hidden.includes(id));const saved=plan.formSettings?.stepOrder||[];return [...new Set([...saved.filter(id=>ids.includes(id)),...ids])];};
  const goalLimit=10,domainLimit=10;
  const goal=()=>({id:uid(),text:'',assessmentText:'',period:'',supportLevel:'',criterion:'',activity:'',method:'',evaluation:'',months:{},observations:[]});
  const newObservation=()=>({id:uid(),month,date:'',situation:'',behavior:'',support:'',evidence:''});
  const observationDrafts=new Map();
  function observationState(g){
    const key=`${g.id}:${month}`;
    if(!observationDrafts.has(key))observationDrafts.set(key,{drafts:[],order:g.observations.filter(item=>Number(item.month)===month).map(item=>item.id)});
    const state=observationDrafts.get(key);
    if(!state.order.length){const draft=newObservation();state.drafts.push(draft);state.order.push(draft.id);}
    if(!state.order.includes(state.selected))state.selected=state.order[0];
    return state;
  }
  const domain=name=>({id:uid(),name,strength:'',needs:'',current:'',longGoal:'',assessmentLongGoal:'',goals:[goal()]});
  const planFor=(recipient,year,term,level='k')=>({id:uid(),recipient,year,term,level,personal:{},...(level==='k'?{}:{schoolValues:{}}),domains:(level==='k'?areas:level==='e'?['국어','수학','학교생활 적응']:['국어','수학','진로·직업']).map(domain),support:{},meeting:{},references:[],revision:0,savedRevision:null});
  let root,index,plan,section='personal',recordsFrom='personal',reportFrom='personal',domainId,goalId,month,saving=false,formEditing=false,draggedStep=null,dragScrollTimer=null,dragScrollDirection=0,stageObserver=null,fieldSizeObserver=null;
  state.iep.semesterPlans ||= [];
  const activeDomain=()=>plan.domains.find(item=>item.id===domainId)||plan.domains[0];
  const activeGoal=()=>activeDomain()?.goals.find(item=>item.id===goalId)||activeDomain()?.goals[0];
  const goalWithSupport=g=>[String(g?.text||'').trim(),String(g?.instructionSupport||'').trim()?`지원 방법: ${String(g.instructionSupport).trim()}`:''].filter(Boolean).join('\n');
  const months=()=>plan.term===1?[3,4,5,6,7,8]:[9,10,11,12,1,2];
  function prepareSchoolDefaults(){
    const v=plan.schoolValues ||= {},settings=plan.formSettings,grid=settings?.personalGrid;
    const dates=[['educationStart','start'],['educationEnd','end']];
    // Preserve custom layouts and conflicting dates until the teacher resolves them.
    const keepDates=settings?.personalGroups?.['교육 기간·담당자']||dates.some(([key,target])=>fieldSetting('personal',key).title||fieldHidden('personal',key)||
      (plan.personal[key]&&v[target]&&plan.personal[key]!==v[target]))
      ||(grid&&grid.cells.flatMap(personalLayoutOps.parts).some(p=>p.ref==='personal:educationStart'||p.ref==='personal:educationEnd')&&!isDefaultSupportGrid(grid,personalGridInitial()));
    for(const [key,target] of dates){
      if(plan.personal[key]&&(!v[target]&&(!keepDates||v[target]==null)))v[target]=plan.personal[key];
      if(!keepDates)delete plan.personal[key];
    }
    if(!keepDates){
      personalFields=personalFields.filter(([id])=>!dates.some(([key])=>key===id));
      const group=personalGroups.find(([name])=>name==='교육 기간·담당자');
      group[0]='작성 정보';group[1]=['writtenDate','writer','teacherName'];
      if(grid?.cells.some(cell=>cell.ref==='personal:educationStart'||cell.ref==='personal:educationEnd'))settings.personalGrid=personalGridInitial();
    }
    if(plan.level==='s'&&plan.adjust==null){
      const saved=settings?.stageGrids?.['placement|builtin:placement:school-adjust|0'];
      const fields=[1,2].flatMap(i=>['subject','type','adjust','detail'].map(key=>[key+i]));
      plan.adjust=fields.some(([key])=>v[key]||fieldSetting('school',key).title)
        ||!!(saved&&!isDefaultSupportGrid(saved,supportPairs({cols:4},fields)));
    }
  }
  function moveSchoolServices(){
    const settings=plan.formSettings;
    if(!settings)return;
    const order=settings.stepOrder;
    if(order&&!order.includes('related')&&!settings.hiddenSteps?.includes('related')){
      const i=order.indexOf('placement');
      order.splice(i<0?2:i+1,0,'related');
    }
    const before='builtin:placement:school-service',after='builtin:related:school-service';
    function move(map,from,to){
      if(map&&Object.hasOwn(map,from)&&!Object.hasOwn(map,to)){map[to]=map[from];delete map[from];}
    }
    for(const map of [settings.stageGrids,plan.stageGridValues])move(map,'placement|'+before+'|0','related|'+after+'|0');
    move(settings.sections,'placement:특수교육 관련서비스','related:특수교육 관련서비스');
    const builder=settings.builder;
    if(!builder)return;
    move(builder.fieldOrder,before,after);
    for(const field of builder.fields||[])if(field.sectionId===before){field.step='related';field.sectionId=after;}
    if(builder.hiddenSections?.includes(before))builder.hiddenSections=builder.hiddenSections.map(id=>id===before?after:id);
    if(builder.sectionOrder?.placement?.includes(before))builder.sectionOrder.placement=builder.sectionOrder.placement.filter(id=>id!==before);
  }
  function choose(year,term,id=templateOf(state.iep.selectedSemester?.[index])){
    if(library)plan=newTemplatePlan(year,term,library.id,library.base);
    else plan=state.iep.semesterPlans.find(p=>p.recipient===index&&p.year===year&&p.term===term&&templateOf(p)===id);
    if(!plan){plan=newTemplatePlan(year,term,id);state.iep.semesterPlans.push(plan);}
    useLevel(plan.level||'k');
    plan.personal ||= {};plan.support ||= {};plan.meeting ||= {};plan.references ||= [];
    if(school()){moveSchoolServices();prepareSchoolDefaults();}
    if(Object.hasOwn(plan.support,'therapyDetails')){const details=String(plan.support.therapyDetails||'').trim();if(details)plan.support.therapy=[String(plan.support.therapy||'').trim(),details].filter(Boolean).join('\n');delete plan.support.therapyDetails;}
    if(!school()){
    const empty=value=>value==null||value===''||(Array.isArray(value)?value.every(empty):typeof value==='object'&&Object.entries(value).every(([key,item])=>key==='id'||empty(item)));
    if(plan.domains.length===previousAreas.length&&plan.domains.every((d,i)=>d.name===previousAreas[i])){
      plan.domains.forEach((d,i)=>{
        if(d.name===formerAreas[i]||plan.domains.some(other=>other!==d&&other.name===formerAreas[i]))return;
        if(d.goals.length===1&&!plan.references.some(ref=>ref.domainId===d.id)&&Object.entries(d).every(([key,value])=>key==='id'||key==='name'||empty(value)))d.name=formerAreas[i];
      });
      formerAreas.forEach(name=>{if(plan.domains.length<domainLimit&&!plan.domains.some(d=>d.name===name))plan.domains.push(domain(name));});
    }
    const existingMotor=plan.domains.find(d=>d.name==='신체운동·건강'),newMotor=plan.domains.find(d=>d.name==='운동');
    if(plan.domains.length===formerAreas.length+1&&existingMotor&&newMotor&&formerAreas.every(name=>plan.domains.filter(d=>d.name===name).length===1)&&newMotor.goals.length===1&&!plan.references.some(ref=>ref.domainId===newMotor.id)&&Object.entries(newMotor).every(([key,value])=>key==='id'||key==='name'||empty(value))){
      existingMotor.name='운동';plan.domains=plan.domains.filter(d=>d!==newMotor);
      plan.domains.sort((a,b)=>formerAreas.indexOf(a.name)-formerAreas.indexOf(b.name));
    }
    for(const [oldName,newName] of [['사회정서','사회성'],['운동 (대근육·소근육)','운동 (대근육/소근육)'],['운동(대근육,소근육)','운동 (대근육/소근육)'],['운동','운동 (대근육/소근육)']]){
      const existing=plan.domains.find(item=>item.name===oldName);
      if(existing&&!plan.domains.some(item=>item!==existing&&item.name===newName))existing.name=newName;
    }
    for(const d of plan.domains){if(!Object.hasOwn(d,'assessmentLongGoal'))d.assessmentLongGoal=String(d.longGoal||'');for(const g of d.goals||[])if(!Object.hasOwn(g,'assessmentText'))g.assessmentText=goalWithSupport(g);}
    }
    const normalizedGrids=Object.values(plan.formSettings?.stageGrids||{}).map(uniformStageGrid).some(Boolean);if(normalizedGrids)plan.revision=(Number(plan.revision)||0)+1;
    if(!library){state.iep.selectedSemester ||= {};state.iep.selectedSemester[index]={year,term,level:plan.level||'k',templateId:plan.templateId};persist();}
    domainId=plan.domains[0]?.id;goalId=activeDomain()?.goals[0]?.id;month=months()[0];
    if(section!=='records'&&!orderedSteps().includes(section))section=orderedSteps()[0];
  }
  const isDirty=()=>!!plan&&plan.revision>0&&plan.revision!==plan.savedRevision;
  let library=null,formStart=null,formHistory=[],formHistoryLast=null,formHistoryRestoring=false,undoListenerInstalled=false;
  const formSnapshot=()=>structuredClone(plan.formSettings||{});
  function trackFormChange(){if(!formEditing||formHistoryRestoring||formHistoryLast===null)return;const current=formSnapshot();if(JSON.stringify(current)!==JSON.stringify(formHistoryLast)){formHistory.push(formHistoryLast);if(formHistory.length>100)formHistory.shift();formHistoryLast=current;}}
  function touch(){
    trackFormChange();plan.savedRevision=++plan.revision;plan.savedAt=new Date().toISOString();
    if(!library){persist();return;}
    const editor=library,id=editor.id,version=plan.revision;
    templates[id]=templateNames[id]=editor.name;
    const status=message=>{if(editor===library&&version===plan.revision){editor.status=message;const el=root.querySelector('[data-auto-status]');if(el)el.textContent=message;}};
    status('저장 중…');
    rememberTemplate(id).then(ok=>status(ok?'저장됨':'저장 실패'));
  }
  function undoForm(event){if(!formEditing||!root?.isConnected||!(event.ctrlKey||event.metaKey)||event.altKey||event.shiftKey||event.key.toLowerCase()!=='z'||!formHistory.length)return;const target=event.target;if(target!==document.body&&!root.contains(target))return;if(target.closest?.('input,textarea,[contenteditable="true"]'))return;event.preventDefault();event.stopPropagation();const contentScroll=($('.iew-stage-scroll')||$('#iew-content'))?.scrollTop||0,personalScroll=$('.iew-free-scroll')?.scrollTop||0,pageX=window.scrollX,pageY=window.scrollY;formHistoryRestoring=true;plan.formSettings=formHistory.pop();personalGridSelection=[];personalGridActiveCellId=null;stageGridSelection=[];stageGridActive=null;stageGridKey=null;touch();shell();const content=$('.iew-stage-scroll')||$('#iew-content'),personal=$('.iew-free-scroll');if(content)content.scrollTop=contentScroll;if(personal)personal.scrollTop=personalScroll;window.scrollTo(pageX,pageY);formHistoryLast=formSnapshot();formHistoryRestoring=false;toast('양식 변경을 되돌렸어요.');}
  function cancelForm(){if(!formStart)return;dialog('양식 편집을 취소할까요?','<p>편집 시작 후 변경한 내용이 되돌아가요.</p>','편집 취소',()=>{if(library){library.close();return;}const original=structuredClone(formStart),revision=plan.revision;for(const key of Object.keys(plan))delete plan[key];Object.assign(plan,original);plan.revision=revision;formEditing=false;formStart=null;formHistory=[];formHistoryLast=null;personalGridSelection=[];personalGridActiveCellId=null;stageGridSelection=[];stageGridActive=null;stageGridKey=null;touch();shell();});}

  async function saveSemester(){
    if(saving)return false;
    if(!isDirty())return true;
    const savingPlan=plan,previous=savingPlan.savedRevision,previousAt=savingPlan.savedAt;
    saving=true;savingPlan.savedRevision=savingPlan.revision;savingPlan.savedAt=new Date().toISOString();
    let saved=false;try{saved=await persist();}catch{}
    if(!saved){savingPlan.savedRevision=previous;savingPlan.savedAt=previousAt;}
    saving=false;
    if(saved)toast('IEP를 저장했어요.');
    return !!saved;
  }
  const value=(obj,key)=>esc(obj?.[key]||'');
  const fieldSetting=(scope,key)=>plan.formSettings?.fields?.[`${scope}:${key}`]||{};
  const fieldHidden=(scope,key)=>!!fieldSetting(scope,key).hidden;
  const fieldTitle=(scope,key,label)=>fieldHidden(scope,key)?'':fieldSetting(scope,key).title||label;
  const fieldRequired=()=>false;
  const builder=()=>{const settings=plan.formSettings ||= {};const data=settings.builder ||= {};data.sections ||= [];data.fields ||= [];data.sectionOrder ||= {};data.fieldOrder ||= {};data.hiddenSections ||= [];plan.builderValues ||= {};return data;};
  const builderSectionHidden=id=>builder().hiddenSections.includes(id);
  const builderScoped=()=>['current','plan','assessment'].includes(section);
  const builderSlot=step=>!school()&&['current','plan','assessment'].includes(step)?(activeDomain()?.id||'plan'):'plan';
  const builderValue=item=>plan.builderValues?.[item.id]?.[builderSlot(item.step)]||'';
  const builderParse=value=>{try{return JSON.parse(value);}catch{return null;}};
  function builderDisplay(item,value){
    if(!value)return '';
    const parsed=builderParse(value);
    if(item.type==='personal-table'&&Array.isArray(parsed))return parsed.map(row=>row.map((cell,i)=>`${item.columns[i]}: ${cell||''}`).join(' · ')).join('\n');
    if(item.type==='choice'&&item.multiple&&Array.isArray(parsed))return parsed.join(', ');
    if((item.type==='time'||item.type==='duration')&&parsed&&typeof parsed==='object'){
      if(item.type==='time')return [parsed.hour||parsed.minute?parsed.period:'',parsed.hour?`${parsed.hour}시`:'',parsed.minute?`${parsed.minute}분`:''].filter(Boolean).join(' ');
      return [['hour','시간'],['minute','분'],['second','초']].map(([key,label])=>parsed[key]!==''&&parsed[key]!=null?`${parsed[key]}${label}`:'').filter(Boolean).join(' ');
    }
    if(item.type==='number'&&item.unit)return `${value} ${item.unit}`;
    return String(value);
  }
  const builderAllowed=item=>!item.domainId||item.domainId===activeDomain()?.id;
  const builderSectionTitle=item=>{const owner=builder().sections.find(row=>`custom:${row.id}`===item.sectionId);if(owner)return owner.title;if(item.sectionId===`builtin:${item.step}:main`)return stepTitle(item.step);const prefix=`builtin:${item.step}:${item.step}:`;if(item.sectionId.startsWith(prefix)){const original=item.sectionId.slice(prefix.length);return plan.formSettings?.sections?.[`${item.step}:${original}`]||original;}return item.sectionTitle||stepTitle(item.step);};
  const editIcon='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9M16.5 3.5a2.12 2.12 0 0 1 3 3L8 18l-4 1 1-4Z"/></svg>';
  const deleteIcon='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>';
  const fieldEdit=(scope,key,label,required)=>formEditing?`<button type="button" class="iew-form-edit-control" data-iew-action="edit-field" data-iew-scope="${esc(scope)}" data-iew-key="${esc(key)}" data-iew-label="${esc(label)}" data-iew-required="${required}" aria-label="${esc(label)} 항목 설정">${editIcon}</button><button type="button" class="iew-form-edit-control iew-form-delete" data-iew-action="delete-field" data-iew-scope="${esc(scope)}" data-iew-key="${esc(key)}" data-iew-label="${esc(label)}" aria-label="${esc(label)} 항목 삭제">${deleteIcon}</button>`:'';
  const fieldHeader=(id,scope,key,label,required,hideOptional=false)=>{const inline=formEditing&&section==='personal'&&['personal','builder'].includes(scope);const title=inline?`<label class="sr-only" for="${esc(id)}">${esc(label)}</label><span contenteditable="true" role="textbox" aria-label="${esc(label)} 항목명" data-personal-title-scope="${esc(scope)}" data-personal-title-key="${esc(key)}">${esc(label)}</span>`:`<label for="${esc(id)}">${esc(label)}</label>`;return `<div class="iew-form-label">${title}${fieldEdit(scope,key,label,required)}</div>`;};
  function dateControl(id,label,saved,attrs,required=false){
    const valid=/^\d{4}-\d{2}-\d{2}$/.test(saved)&&!Number.isNaN(Date.parse(saved))&&new Date(saved).toISOString().slice(0,10)===saved;
    const shown=valid?`${saved.slice(0,4)}년 ${Number(saved.slice(5,7))}월 ${Number(saved.slice(8,10))}일`:saved||'날짜 선택';
    return `<div class="datefield iew-datefield"><input type="hidden" ${attrs} value="${esc(saved)}"><button id="${esc(id)}" type="button" class="datefield-trigger" data-action="date" data-iep-single-date data-value="${esc(saved)}" aria-label="${esc(label)}${required?' (필수)':''}" aria-haspopup="dialog" aria-expanded="false"><span>${esc(shown)}</span><svg viewBox="30 -930 900 900" fill="currentColor" aria-hidden="true"><path d="M200-80q-33 0-56.5-23.5T120-160v-560q0-33 23.5-56.5T200-800h40v-80h80v80h320v-80h80v80h40q33 0 56.5 23.5T840-720v560q0 33-23.5 56.5T760-80H200Zm0-80h560v-400H200v400Zm0-480h560v-80H200v80Zm0 0v-80 80Z"/></svg></button></div>`;
  }
  function field(label,obj,key,extra='',valueKey=key,type='textarea',placeholder=''){
    const id=`iew-${key}`;
    const scope=extra.match(/data-iew-scope="([^"]+)"/)?.[1],required=fieldRequired(scope,valueKey);
    if(fieldHidden(scope,valueKey))return '';
    label=fieldTitle(scope,valueKey,label);
    const saved=String(obj?.[valueKey]||'');
    if((scope==='personal'||scope==='support'||scope==='meeting')&&(type==='text'||type==='birthday'))type='textarea';
    if(type==='text'&&/[\r\n]/.test(saved))type='textarea';
    if(type==='birthday')type=/[\r\n]/.test(saved)?'textarea':'birthday';
    const attrs=`${extra} ${required?'aria-required="true"':''}`;
    const hint=placeholder?`placeholder="${esc(placeholder)}"`:'';
    const control=type==='date'?dateControl(id,label,saved,attrs,required):type==='textarea'?`<textarea id="${id}" maxlength="${scope==='goal'&&valueKey==='text'?5000:2400}" rows="${scope==='personal'?1:3}" ${hint} ${attrs}>${value(obj,valueKey)}</textarea>`:`<input id="${id}" type="${type==='birthday'?'text':type}" ${type==='birthday'?'inputmode="numeric" autocomplete="bday"':type==='text'?'maxlength="2400"':''} ${hint} value="${value(obj,valueKey)}" ${attrs}>`;
    const heading=fieldHeader(id,scope,valueKey,label,required,scope==='personal');
    return `<div class="field iep-field">${heading}${control}</div>`;
  }
  const baseFields=[['name','이름','text'],['sex','성별','text'],['birth','생년월일','birthday'],['age','연령','text'],['className','학급명','text'],['address','주소','text'],['phone','연락처','text'],['guardianName','보호자 성명','text'],['guardianRelationship','유아와의 관계','text'],['guardianPhone','보호자 연락처','text'],['emergencyPhone','비상연락처','text'],['familyNotes','가족사항'],['disability','장애유형','text'],['placement','특수교육 선정유형','text'],['degree','장애 정도','text'],['welfareCard','복지카드 여부','text'],['medication','복용 약물'],['assessmentTool','진단·검사 도구','text'],['assessmentDate','검사일','text'],['assessmentResult','검사 결과'],['guardianGoal','보호자 교육목표 요청'],['guardianDaily','보호자 생활지도 요청'],['guardianOther','보호자 기타 요청'],['educationStart','교육 시작일','text'],['educationEnd','교육 종료일','text'],['writtenDate','작성일','text'],['writer','작성자','text'],['teacherName','담당교사','text']];
  const baseGroups=[['기본 정보',['name','sex','birth','age','className','address','phone']],['보호자·가족',['guardianName','guardianRelationship','guardianPhone','emergencyPhone','familyNotes']],['장애·건강',['disability','placement','degree','welfareCard','medication']],['진단·검사',['assessmentTool','assessmentDate','assessmentResult']],['보호자 요청',['guardianGoal','guardianDaily','guardianOther']],['교육 기간·담당자',['educationStart','educationEnd','writtenDate','writer','teacherName']]];
  const personalGroupOf=key=>personalGroups.find(([,keys])=>keys.includes(key))?.[0]||'추가 항목';
  const personalGroupTitle=group=>plan.formSettings?.personalGroups?.[group]||group;
  const personalLayoutOps=(()=>{
/** Pure table layout operations. Cell payloads remain attached to their IDs. */
function validate(grid){
 const ids=new Set(),map=Array.from({length:grid.rows},()=>Array(grid.cols).fill(null));
 for(const cell of grid.cells){
  if(ids.has(cell.id)||!Number.isInteger(cell.row)||!Number.isInteger(cell.col)||!Number.isInteger(cell.rowspan)||!Number.isInteger(cell.colspan)||cell.row<0||cell.col<0||cell.rowspan<1||cell.colspan<1||cell.row+cell.rowspan>grid.rows||cell.col+cell.colspan>grid.cols)throw Error('Invalid table cell');
  ids.add(cell.id);for(let r=cell.row;r<cell.row+cell.rowspan;r++)for(let c=cell.col;c<cell.col+cell.colspan;c++){if(map[r][c])throw Error('Overlapping cells');map[r][c]=cell.id;}
 }
 if(map.some(row=>row.some(cell=>!cell)))throw Error('Table has gaps');return map;
}
function copy(grid){return structuredClone(grid)}
// Geometry stores references only; the actual IEP values remain in their original fields.
function fromGroups(groups){
 const cells=[];let row=0;
 for(const group of groups){
  const start=row;let pending=null;
  const finish=()=>{if(!pending)return;cells.push({id:`label:${pending.id}`,kind:'label',ref:pending.id,row,col:1,rowspan:1,colspan:1},{id:`value:${pending.id}`,kind:'value',ref:pending.id,row,col:2,rowspan:1,colspan:3});row++;pending=null;};
  for(const field of group.fields){
   if(field.wide){finish();cells.push({id:`label:${field.id}`,kind:'label',ref:field.id,row,col:1,rowspan:1,colspan:1},{id:`value:${field.id}`,kind:'value',ref:field.id,row,col:2,rowspan:1,colspan:3});row++;}
   else if(!pending)pending=field;
   else{cells.push({id:`label:${pending.id}`,kind:'label',ref:pending.id,row,col:1,rowspan:1,colspan:1},{id:`value:${pending.id}`,kind:'value',ref:pending.id,row,col:2,rowspan:1,colspan:1},{id:`label:${field.id}`,kind:'label',ref:field.id,row,col:3,rowspan:1,colspan:1},{id:`value:${field.id}`,kind:'value',ref:field.id,row,col:4,rowspan:1,colspan:1});row++;pending=null;}
  }
  finish();if(row>start)cells.push({id:`group:${group.id}`,kind:'group',ref:group.id,row:start,col:0,rowspan:row-start,colspan:1});
 }
 if(!row)throw Error('Table has no fields');const layout={rows:row,cols:5,cells};validate(layout);return layout;
}
function fresh(id,row,col){return {id,row,col,rowspan:1,colspan:1,kind:'blank'}}
function insert(grid,axis,index,newId){
 const out=copy(grid),size=axis==='row'?'rows':'cols',pos=axis==='row'?'row':'col',span=axis==='row'?'rowspan':'colspan';if(!Number.isInteger(index)||index<0||index>out[size])throw Error('Invalid insertion');validate(out);
 const shift=(cell,delta)=>{cell[pos]+=delta;if(cell.merged)cell.merged.forEach(part=>shift(part,delta));};
 const expand=cell=>{if(!cell.merged)return;for(const part of cell.merged){if(part[pos]<index&&part[pos]+part[span]>index){part[span]++;expand(part);}else if(part[pos]>=index)shift(part,1);}const covered=(r,c)=>cell.merged.some(part=>part.row<=r&&r<part.row+part.rowspan&&part.col<=c&&c<part.col+part.colspan);if(axis==='row'){for(let c=cell.col;c<cell.col+cell.colspan;c++)if(!covered(index,c))cell.merged.push(fresh(newId(),index,c));}else{for(let r=cell.row;r<cell.row+cell.rowspan;r++)if(!covered(r,index))cell.merged.push(fresh(newId(),r,index));}};
 for(const cell of out.cells){if(cell[pos]<index&&cell[pos]+cell[span]>index){cell[span]++;expand(cell);}else if(cell[pos]>=index)shift(cell,1);}out[size]++;
 const occupied=Array.from({length:out.rows},()=>Array(out.cols).fill(false));for(const cell of out.cells)for(let r=cell.row;r<cell.row+cell.rowspan;r++)for(let c=cell.col;c<cell.col+cell.colspan;c++)occupied[r][c]=true;
 for(let r=0;r<out.rows;r++)for(let c=0;c<out.cols;c++)if(!occupied[r][c])out.cells.push(fresh(newId(),r,c));validate(out);return out;
}
function remove(grid,axis,index){
 const out=copy(grid),size=axis==='row'?'rows':'cols',pos=axis==='row'?'row':'col',span=axis==='row'?'rowspan':'colspan';validate(out);if(out[size]<=1||!Number.isInteger(index)||index<0||index>=out[size])throw Error('Invalid deletion');
 const shift=cell=>{cell[pos]--;if(cell.merged)cell.merged.forEach(shift);};
 out.archived ||= [];const reduce=cell=>{if(cell[pos]>index)shift(cell);else if(cell[pos]<=index&&cell[pos]+cell[span]>index){if(cell[span]>1){cell[span]--;if(cell.merged)cell.merged=cell.merged.filter(reduce);}else{out.archived.push(cell);return false;}}return true;};out.cells=out.cells.filter(reduce);out[size]--;validate(out);return out;
}
function merge(grid,top,left,bottom,right){
 const out=copy(grid);validate(out);if(top<0||left<0||bottom>=out.rows||right>=out.cols||top>bottom||left>right)throw Error('Invalid selection');
 const cells=out.cells.filter(c=>c.row<=bottom&&c.row+c.rowspan>top&&c.col<=right&&c.col+c.colspan>left);
 if(cells.length<2||cells.some(c=>c.row<top||c.col<left||c.row+c.rowspan>bottom+1||c.col+c.colspan>right+1))throw Error('Selection must include complete cells');
 const anchor=cells.find(c=>c.row===top&&c.col===left);anchor.merged=cells.map(copy);anchor.rowspan=bottom-top+1;anchor.colspan=right-left+1;out.cells=out.cells.filter(c=>c===anchor||!cells.includes(c));validate(out);return out;
}
// Read the pieces as one editable text while preserving their original field references.
function parts(cell){return cell.merged?cell.merged.flatMap(parts):[cell];}
function mergedText(cell,read){return parts(cell).map(read).filter(value=>String(value??'').trim()).join(' ');}
function split(grid,id){
 const out=copy(grid);validate(out);const cell=out.cells.find(c=>c.id===id);if(!cell)throw Error('Cell cannot be split');
 if(!cell.merged){if(cell.rowspan===1&&cell.colspan===1)throw Error('Cell cannot be split');const blanks=[];for(let r=cell.row;r<cell.row+cell.rowspan;r++)for(let c=cell.col;c<cell.col+cell.colspan;c++)if(r!==cell.row||c!==cell.col)blanks.push(fresh(`split-${cell.id}-${r}-${c}`,r,c));cell.rowspan=1;cell.colspan=1;out.cells.push(...blanks);validate(out);return out;}
 const restored=cell.merged.map(copy),first=restored.find(item=>item.id===cell.id);
 if(first)for(const [key,value] of Object.entries(cell))if(!['row','col','rowspan','colspan','merged'].includes(key))first[key]=copy(value);
 out.cells.splice(out.cells.indexOf(cell),1,...restored);validate(out);return out;
}
function divide(grid,id,rowCount,colCount,newId){
 const out=copy(grid);validate(out);const target=out.cells.find(c=>c.id===id);if(!target)throw Error('셀을 찾을 수 없어요.');
 const original=copy(target),expand=(axis,count)=>{const pos=axis==='row'?'row':'col',span=axis==='row'?'rowspan':'colspan',size=axis==='row'?'rows':'cols',at=original[pos]+original[span]-1,extra=Math.max(0,count-original[span]);if(!extra)return;
  const remap=cell=>{const start=cell[pos],end=start+cell[span],boundary=i=>i+(i>at?extra:0);cell[pos]=boundary(start);cell[span]=boundary(end)-boundary(start);if(cell.merged)cell.merged.forEach(remap);};out.cells.forEach(remap);out[size]+=extra;
  const arr=axis==='row'?out.rowHeights:out.widths;if(Array.isArray(arr)){const old=arr[at]||0;arr.splice(at,1,...Array(extra+1).fill(old/(extra+1)));}};
 expand('row',rowCount);expand('col',colCount);
 const cell=out.cells.find(c=>c.id===id),partition=(start,span,count)=>Array.from({length:count},(_,i)=>[start+Math.floor(i*span/count),start+Math.floor((i+1)*span/count)]),rs=partition(cell.row,cell.rowspan,rowCount),cs=partition(cell.col,cell.colspan,colCount),pieces=cell.merged?cell.merged.flatMap(parts):null;
 if(pieces){const anchor=pieces.find(part=>part.id===cell.id);if(anchor)for(const [key,value] of Object.entries(cell))if(!['row','col','rowspan','colspan','merged'].includes(key))anchor[key]=copy(value);}
 const created=[];for(const [r0,r1] of rs)for(const [c0,c1] of cs){let item;if(pieces){const inside=pieces.filter(part=>part.row>=r0&&part.col>=c0&&part.row+part.rowspan<=r1&&part.col+part.colspan<=c1),cross=pieces.some(part=>part.row<r1&&part.row+part.rowspan>r0&&part.col<c1&&part.col+part.colspan>c0&&!inside.includes(part));if(cross)throw Error('기존 합친 셀의 경계에 맞춰 나눠 주세요.');if(inside.length===1&&inside[0].row===r0&&inside[0].col===c0&&inside[0].rowspan===r1-r0&&inside[0].colspan===c1-c0)item=copy(inside[0]);else if(inside.length){item={...fresh(newId(),r0,c0),rowspan:r1-r0,colspan:c1-c0,merged:inside.map(copy)};}else item={...fresh(newId(),r0,c0),rowspan:r1-r0,colspan:c1-c0};}else if(!created.length)item={...cell,row:r0,col:c0,rowspan:r1-r0,colspan:c1-c0};else item={...fresh(newId(),r0,c0),rowspan:r1-r0,colspan:c1-c0,fill:cell.fill};created.push(item);}
 out.cells.splice(out.cells.indexOf(cell),1,...created);validate(out);return out;
}
return {validate,fromGroups,insert,remove,merge,split,divide,parts,mergedText};

})();

  const personalCovered=(key,label,values=plan.personal)=>!String(values?.[key]??'').trim()&&builder().fields.some(item=>item.step==='personal'&&!builderSectionHidden(item.sectionId)&&!fieldHidden('builder',item.id)&&builderAllowed(item)&&fieldTitle('builder',item.id,item.title).trim()===fieldTitle('personal',key,label).trim());
  const placementFields=[['integrationType','통합유형','text'],['educationProvision','교육제공'],['educationStart','교육 시작일','text'],['educationEnd','교육 종결일','text'],['responsibleTeacher','담당교사','text']];
  const supportFields=[['therapyGroup','치료지원'],['therapy','영역'],['therapyMethod','지원 방법'],['therapyProvider','기관명','text'],['therapySchedule','주당 횟수','text'],['therapyDay','요일','text'],['therapy2','영역 2'],['therapyMethod2','지원 방법 2'],['therapyProvider2','기관명 2','text'],['therapySchedule2','주당 횟수 2','text'],['therapyDay2','요일 2','text'],['afterSchool','방과후 과정'],['transport','통학지원'],['personnel','특수교육지원인력']];
  const meetingFields=[['date','회의 날짜','date'],['place','회의 장소','text'],['notes','원문 메모'],['participants','참석자 역할'],['parent','보호자 의견'],['teacher','교사 의견'],['services','관련서비스 의견'],['strength','논의한 강점'],['needs','논의한 지원 요구'],['placement','배치·통합 지원'],['agreement','합의 목표'],['home','가정 연계'],['decisions','결정 사항'],['followup','후속 조치']];
  let personalGridSelection=[],personalGridActiveCellId=null;
  function personalGridInitial(){
    const groups=personalGroups.map(([name])=>({id:name,fields:[]}));
    const add=(group,field)=>{let entry=groups.find(g=>g.id===group);if(!entry){entry={id:group,fields:[]};groups.push(entry);}entry.fields.push(field);};
    for(const [key,label] of personalFields)if(!fieldHidden('personal',key)&&!personalCovered(key,label))add(personalGroupOf(key),{id:`personal:${key}`,wide:key==='name'});
    for(const item of builder().fields.filter(item=>item.step==='personal'&&item.sectionId==='builtin:personal:main'&&!fieldHidden('builder',item.id)&&builderAllowed(item)))add(item.personalGroup||'추가 항목',{id:`builder:${item.id}`,wide:!!item.personalWide||item.type==='personal-table'});
    const order=builder().fieldOrder['builtin:personal:main']||[],rank=field=>{const [scope,...rest]=field.id.split(':'),id=scope==='builder'?`custom:${rest.join(':')}`:`builtin:${field.id}`,index=order.indexOf(id);return index<0?Number.MAX_SAFE_INTEGER:index;};groups.forEach(group=>group.fields.sort((a,b)=>rank(a)-rank(b)));
    return personalLayoutOps.fromGroups(groups);
  }
  function personalGridRead(cell){
    if(cell.kind==='blank')return cell.text||'';
    if(cell.kind==='group')return personalGroupTitle(cell.ref);
    const at=cell.ref.indexOf(':'),scope=cell.ref.slice(0,at),key=cell.ref.slice(at+1),item=scope==='builder'?builder().fields.find(field=>field.id===key):null,definition=personalFields.find(([id])=>id===key);
    if(cell.kind==='label')return fieldTitle(scope,key,item?.title||definition?.[1]||key);
    return scope==='builder'?builderDisplay(item||{},builderValue(item||{})):String(key==='name'?(plan.personal.name??state.recipients[index]?.name??''):(plan.personal[key]??''));
  }
  function personalGridWrite(cell,text){
    if(cell.kind==='blank'){cell.text=text;return;}
    if(cell.kind==='group'){(plan.formSettings.personalGroups ||= {})[cell.ref]=text;return;}
    const at=cell.ref.indexOf(':'),scope=cell.ref.slice(0,at),key=cell.ref.slice(at+1);
    if(cell.kind==='label'){const fields=(plan.formSettings.fields ||= {});fields[cell.ref]={...fields[cell.ref],title:text};return;}
    if(scope==='personal')plan.personal[key]=text;
    else if(scope==='builder'){const item=builder().fields.find(field=>field.id===key);if(item?.type==='personal-table')return;((plan.builderValues ||= {})[key] ||= {})[builderSlot('personal')]=text;}
  }
  const cellFillStyle=cell=>cell.fill==='gray'?' style="background:#edf2f4;print-color-adjust:exact;-webkit-print-color-adjust:exact"':cell.fill==='white'?' style="background:#fff;print-color-adjust:exact;-webkit-print-color-adjust:exact"':'';
  const cellFillMenu=()=>`<details class="iew-cell-fill"><summary class="button secondary">셀 배경색</summary><div class="iew-cell-fill-menu"><button type="button" data-iew-action="cell-fill" data-iew-fill="gray"><span class="iew-fill-swatch gray"></span>회색</button><button type="button" data-iew-action="cell-fill" data-iew-fill="white"><span class="iew-fill-swatch white"></span>흰색</button></div></details>`;
  function personalGridTable(layout,report=false){
    const map=personalLayoutOps.validate(layout),cells=new Map(layout.cells.map(cell=>[cell.id,cell]));
    const rows=Array.from({length:layout.rows},(_,r)=>`<tr${layout.rowHeights?.[r]?` style="height:${Number(layout.rowHeights[r])}px"`:''}>${Array.from({length:layout.cols},(_,c)=>{const cell=cells.get(map[r][c]);if(cell.row!==r||cell.col!==c)return '';const pieces=personalLayoutOps.parts(cell),visible=pieces.filter(part=>String(personalGridRead(part)).trim()),editable=visible.length?visible:[pieces[0]],value=editable.map(personalGridRead).join(' '),header=pieces.every(part=>part.kind==='label'||part.kind==='group');
      const special=pieces.length===1&&pieces[0].kind==='value'&&pieces[0].ref?.startsWith('builder:')?builder().fields.find(item=>`builder:${item.id}`===pieces[0].ref&&item.type==='personal-table'):null;
      if(report){const parsed=special?builderParse(builderValue(special)):null,nested=special?`<table class="iew-personal-report-nested"><thead><tr>${special.columns.map(column=>`<th>${esc(column)}</th>`).join('')}</tr></thead><tbody>${(Array.isArray(parsed)&&parsed.length?parsed:[special.columns.map(()=> '')]).map(row=>`<tr>${special.columns.map((_,i)=>`<td>${esc(row[i]||'')}</td>`).join('')}</tr>`).join('')}</tbody></table>`:esc(value);return `<${header?'th':'td'} rowspan="${cell.rowspan}" colspan="${cell.colspan}"${pieces.every(part=>part.kind==='group')?' class="iew-free-group"':''}${cellFillStyle(cell)}>${nested}</${header?'th':'td'}>`;}
      const selected=personalGridSelection.includes(cell.id),template=special?document.createElement('template'):null;if(template)template.innerHTML=builderFieldHTML(special);const nested=template?template.content.querySelector('.iew-personal-custom-table')?.outerHTML:'';
      return `<td rowspan="${cell.rowspan}" colspan="${cell.colspan}" data-grid-cell="${esc(cell.id)}" ${cell.fill?`data-cell-fill="${esc(cell.fill)}"`: ''} ${formEditing?'tabindex="0"':''} class="${header?'iew-free-heading':''}${pieces.every(part=>part.kind==='group')?' iew-free-group':''}${selected?' is-selected':''}">${nested?`<div class="iew-builder-item">${nested}</div>`:`<textarea rows="1" data-grid-content="${esc(cell.id)}" data-grid-parts="${esc(JSON.stringify(editable.map(part=>part.id)))}" aria-label="${esc(cell.kind==='value'?personalGridRead({kind:'label',ref:cell.ref}):cell.kind==='label'?`${value} 항목명`:cell.kind==='group'?`${value} 구분명`:value||'빈 셀')}">${value.startsWith('\n')?'\n':''}${esc(value)}</textarea>`}${formEditing?`${cell.col+cell.colspan<layout.cols?`<span class="iew-free-resize-col" data-free-col="${cell.col+cell.colspan}"></span>`:''}<span class="iew-free-resize-row" data-free-row="${cell.row+cell.rowspan-1}"></span>`:''}</td>`;
    }).join('')}</tr>`).join('');
    const widths=Array.isArray(layout.widths)&&layout.widths.length===layout.cols?layout.widths:layout.cols===5?[10,13,32,13,32]:Array(layout.cols).fill(100/layout.cols);return `<table class="iew-free-table" ${report?'':'data-free-personal-table'}><colgroup>${widths.map(width=>`<col style="width:${width}%">`).join('')}</colgroup><tbody>${rows}</tbody></table>`;
  }
  function personalGridHTML(){
    const layout=plan.formSettings.personalGrid,tools=formEditing?`<div class="iew-free-toolbar">${[['personal-grid-merge','셀 합치기'],['personal-grid-split','셀 나누기'],['personal-grid-row-add','줄 추가'],['personal-grid-col-add','칸 추가'],['personal-grid-row-delete','줄 삭제'],['personal-grid-col-delete','칸 삭제']].map(([action,label])=>`<button type="button" class="button secondary" data-iew-action="${action}">${label}</button>`).join('')}${cellFillMenu()}<span>Ctrl+클릭·드래그로 선택</span><button type="button" class="button primary iew-free-complete" data-iew-action="toggle-form-edit">완료</button>${templateEditActions()}</div>`:'';
    return `<section class="iep-card iew-free-card">${tools}<div class="iew-free-scroll"><div class="iep-card-heading"><h2 data-iew-step="personal">${esc(stepTitle('personal'))}</h2></div>${personalGridTable(layout)}</div></section>`;
  }
  function contextFields(kind){
    if(kind==='personal'&&school()&&!plan.formSettings?.personalGrid)(plan.formSettings ||= {}).personalGrid=personalGridInitial();
    if(kind==='personal'&&plan.formSettings?.personalGrid)return personalGridHTML();
    const s=plan.support,m=plan.meeting;
    const fields=(items,obj,scope)=>items.map(([key,label,type,placeholder])=>{
      if(fieldHidden(scope,key)||(kind==='personal'&&personalCovered(key,label,obj)))return '';
      const attrs=`data-iew-scope="${scope}" data-iew-key="${key}"`;
      if(type==='sex'&&!/[\r\n]/.test(obj[key]||'')){
        const options=['남성','여성'],saved=obj[key]||'';
        if(saved&&saved!=='기타'&&!options.includes(saved))options.push(saved);
        const title=fieldTitle(scope,key,label),required=fieldRequired(scope,key);
        return `<div class="field iep-field">${fieldHeader('iew-sex',scope,key,title,required,true)}<div class="iew-select"><select id="iew-sex" ${attrs} ${required?'aria-required="true"':''}><option value="">선택해 주세요</option>${saved==='기타'?'<option value="기타" selected hidden>기타</option>':''}${options.map(option=>`<option value="${esc(option)}" ${option===saved?'selected':''}>${esc(option)}</option>`).join('')}</select></div></div>`;
      }
      return field(label,obj,key,attrs,key,type==='sex'?'textarea':type,placeholder);
    }).join('');
    const configs={personal:['인적사항',{...plan.personal,name:plan.personal.name??state.recipients[index]?.name??''},personalFields,'personal',''],placement:['배치·지원계획',s,placementFields,'support',''],services:['관련서비스',s,supportFields,'support',''],meeting:['지원팀 회의록',m,meetingFields,'meeting','']};
    const [title,obj,items,scope,help]=configs[kind];
    if(kind==='meeting')return `<section class="iep-card"><div class="iep-card-heading"><div><h2 data-iew-step="${kind}">${title}</h2></div></div><div class="iep-two-col">${fields(items.slice(0,4),obj,scope)}</div></section><section class="iep-card"><div class="iep-card-heading"><h2>의견과 논의</h2></div><div class="iep-two-col">${fields(items.slice(4,10),obj,scope)}</div></section><section class="iep-card"><div class="iep-card-heading"><h2>합의와 후속 조치</h2></div><div class="iep-two-col">${fields(items.slice(10),obj,scope)}</div></section>`;
    return `<section class="iep-card" data-iew-owner="${kind}"><div class="iep-card-heading"><div><h2 ${kind===section?`data-iew-step="${kind}"`:''}>${kind===section?title:esc(stepTitle(kind))}</h2>${help?`<p class="iep-help">${esc(help)}</p>`:''}</div></div><div class="iep-two-col${kind==='personal'?' iew-personal-fields':kind==='placement'?' iew-placement-fields':''}">${fields(items,obj,scope)}</div></section>`;
  }
  function customStepHTML(id){
    const item=plan.customSteps?.find(step=>step.id===id);
    if(!item)return '';
    const scope=`custom:${id}`,content=fieldHidden(scope,'content')?'':`<div class="field iep-field">${fieldHeader('iew-custom-content',scope,'content',fieldTitle(scope,'content','내용'),false)}<textarea id="iew-custom-content" maxlength="2400" rows="3" data-iew-scope="${esc(scope)}" data-iew-step="${esc(id)}" data-iew-key="content">${value(item,'content')}</textarea></div>`;
    return `<section class="iep-card"><div class="iep-card-heading"><h2 data-iew-step="${esc(id)}">${esc(stepTitle(id))}</h2></div>${content}</section>`;
  }
  function observationHTML(observation,single=false){
    const f=(key,label,placeholder='')=>{if(fieldHidden('observation',key))return '';const required=fieldRequired('observation',key,key==='behavior'),id=`iew-observation-${key}-${observation.id}`,attrs=`data-iew-scope="observation" data-iew-observation="${esc(observation.id)}" data-iew-key="${key}"`;label=fieldTitle('observation',key,label);return `<div class="iew-observation-field">${fieldHeader(id,'observation',key,label,required)}<textarea id="${esc(id)}" rows="2" maxlength="1200" ${attrs} ${required?'aria-required="true"':''} placeholder="${esc(placeholder)}">${value(observation,key)}</textarea></div>`;};
    return `<article class="iew-observation">${single?'':`<div class="iew-row iew-observation-header"><strong>관찰 기록</strong><button type="button" class="button danger" data-iew-action="remove-observation" data-iew-id="${esc(observation.id)}">삭제</button></div>`}<div class="iep-two-col">${f('situation','어떤 상황이었나요?')}${f('behavior','실제 행동')}${f('support','제공한 도움')}${f('evidence','근거 또는 메모')}</div></article>`;
  }

  let currentSideOpen=false,goalSideOpen=false,currentSideDomain=null;
  const usesGoalPreview=()=>section==='assessment'||section==='monthly';
  function schoolPreview(body,d){
    const goals=usesGoalPreview(),step=goals?'plan':'current';
    const fields=goals?[['annual','연간 교육목표'],['term','학기 교육목표']]:[['strength','강점'],['needs','지도점']];
    if(goals)for(let i=2;i<=(d.schoolGoalCount||1);i++)fields.push(['term'+i,'학기 교육목표 '+i]);
    const rows=[];
    for(const [suffix,title] of fields){
      const key=d.id+'_'+suffix,extra=suffix.match(/^term(\d+)$/);
      const owner='builtin:'+step+':school-'+d.id+(extra?'-goal'+extra[1]:'');
      if(!orderedSteps().includes(step)||builderSectionHidden(owner)||fieldHidden('school',key)||!stageFieldAllowed(step,'school',key))continue;
      const value=String(plan.schoolValues[key]||'').trim();
      rows.push(`<div class="iew-plan-preview-section"><strong>${esc(fieldTitle('school',key,title))}</strong><p${value?'':' class="iew-plan-preview-empty"'}>${esc(value||'작성된 내용이 없어요.')}</p></div>`);
    }
    body.innerHTML=rows.join('')||`<p>볼 수 있는 ${goals?'교육목표가':'현행수준이'} 없어요.</p>`;
  }
  function attachPreview(group,previouslyActiveDomain){
    const isGoalPreview=usesGoalPreview(),sideOpen=isGoalPreview?goalSideOpen:currentSideOpen;const head=group.querySelector(':scope > .iep-card-heading'),toggle=document.createElement('button');toggle.type='button';toggle.className='button secondary iew-current-side-toggle';toggle.dataset.iewAction='toggle-current-side';toggle.setAttribute('aria-pressed',String(sideOpen));toggle.textContent=isGoalPreview?'교육목표 같이 보기':'현행수준 같이 보기';head.append(toggle);const wrapper=document.createElement('div');wrapper.className='iew-plan-layout';group.before(wrapper);wrapper.append(group);if(sideOpen){const panel=document.createElement('aside');panel.className='iep-card iew-plan-preview';panel.setAttribute('aria-label',isGoalPreview?'교육목표 같이 보기':'현행수준 같이 보기');panel.innerHTML=`<div class="iep-card-heading"><h2>${isGoalPreview?'교육목표':'현행수준'}</h2><button type="button" class="iew-form-edit-control" data-iew-action="toggle-current-side" aria-label="${isGoalPreview?'교육목표 닫기':'현행수준 닫기'}">${deleteIcon}</button></div><div class="iew-plan-preview-picker"><details class="iew-plan-preview-dropdown"><summary aria-label="${isGoalPreview?'교육목표 영역 선택':'현행수준 영역 선택'}"><span class="iew-plan-preview-selected"></span></summary><div class="iew-plan-preview-domains">${plan.domains.map(item=>`<button type="button" data-iew-action="preview-domain" data-iew-id="${esc(item.id)}" aria-pressed="false">${esc(item.name)}</button>`).join('')}</div></details></div><div class="iew-plan-preview-body"></div>`;wrapper.append(panel);currentSideDomain=plan.domains.some(item=>item.id===currentSideDomain)?currentSideDomain:previouslyActiveDomain;updateCurrentSide();}
    return wrapper;
  }
  function updateCurrentSide(){const panel=root?.querySelector('.iew-plan-preview');if(!panel)return;const d=plan.domains.find(item=>item.id===currentSideDomain)||activeDomain();if(!d)return;currentSideDomain=d.id;panel.querySelectorAll('[data-iew-action="preview-domain"]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.iewId===d.id)));const selected=panel.querySelector('.iew-plan-preview-selected');if(selected)selected.textContent=d.name;const body=panel.querySelector('.iew-plan-preview-body');if(school())return schoolPreview(body,d);const available=orderedSteps().includes('current')&&!builderSectionHidden('builtin:current:main'),items=available?[['strength','강점'],['needs','지도점']].filter(([key])=>!fieldHidden('domain',key)):[];if(section==='assessment'){const long=String(d.longGoal||'').trim(),goals=d.goals||[];body.innerHTML=`<div class="iew-plan-preview-section"><strong>장기목적</strong><p${long?'':' class="iew-plan-preview-empty"'}>${esc(long||'작성된 내용이 없어요.')}</p></div><div class="iew-plan-preview-section"><strong>단기목표</strong>${goals.length?goals.map((goal,i)=>`<p>${goals.length>1?`목표 ${i+1}: `:''}${esc(goalWithSupport(goal).trim()||'작성된 내용이 없어요.')}</p>`).join(''):'<p class="iew-plan-preview-empty">작성된 내용이 없어요.</p>'}</div>`;return;}body.innerHTML=items.length?items.map(([key,title])=>`<div class="iew-plan-preview-section"><strong>${esc(fieldTitle('domain',key,title))}</strong><p${String(d[key]||'').trim()?'':' class="iew-plan-preview-empty"'}>${esc(String(d[key]||'').trim()||'작성된 내용이 없어요.')}</p></div>`).join(''):'<p>볼 수 있는 현행수준이 없어요.</p>';}
  const domainViews=new Map(),assessmentDetailsOpen=new Set();
  function activateDomain(id){const d=plan.domains.find(item=>item.id===id);if(!d)return;domainId=id;const view=domainViews.get(id)||{};goalId=d.goals.some(g=>g.id===view.goalId)?view.goalId:d.goals[0]?.id;month=view.month||months()[0];}
  function syncDomain(target){if(school()){const id=target?.closest?.('[data-school-domain]')?.dataset.schoolDomain;if(id){activateDomain(id);if(currentSideDomain!==id&&root.querySelector('.iew-plan-preview')){currentSideDomain=id;updateCurrentSide();}}return;}const area=target?.closest?.('[data-workspace-domain]');if(area){activateDomain(area.dataset.workspaceDomain);if(((section==='plan'&&currentSideOpen)||(section==='assessment'&&goalSideOpen))&&currentSideDomain!==domainId){currentSideDomain=domainId;updateCurrentSide();}}}
  function workspaceHTML(kind){
    const d=activeDomain(),g=activeGoal();if(!d||!g)return '<section class="iep-card">영역을 추가해 주세요.</section>';
    const options=d.goals.length>1?d.goals.map((item,i)=>`<button type="button" class="iew-goal-tab ${item.id===g.id?'active':''}" data-iew-action="goal" data-iew-id="${esc(item.id)}" aria-pressed="${item.id===g.id}">목표 ${i+1}</button>`).join(''):'';
    const assessmentOptions=d.goals.length>1?d.goals.map((item,i)=>`<button type="button" class="iew-goal-tab ${item.id===g.id?'active':''}" data-iew-action="goal" data-iew-id="${esc(item.id)}" aria-pressed="${item.id===g.id}">목표 ${i+1}</button>`).join(''):'';
    const selectedGoalLabel=`목표 ${d.goals.indexOf(g)+1}`;
    const monthsHTML=months().map(n=>`<option value="${n}" ${n===month?'selected':''}>${n}월</option>`).join('');
    const monthly=g.months?.[month]||{};
    const current=`<section class="iep-card"><div class="iep-card-heading"><h2 data-iew-step="current">${esc(d.name)} · ${esc(stepTitle("current"))}</h2></div><div class="iep-two-col">${field('강점',d,'strength','data-iew-scope="domain" data-iew-key="strength"')}${field('지도점',d,'needs','data-iew-scope="domain" data-iew-key="needs"')}</div></section>`;
    const currentVisible=orderedSteps().includes('current')&&!builderSectionHidden('builtin:current:main');
    const currentRows=currentVisible?[['strength','강점'],['needs','지도점']].filter(([key])=>!fieldHidden('domain',key)):[];
    const currentPreview=currentRows.length?`<details class="iew-current-preview"><summary>${esc(stepTitle('current'))} 보기</summary><div class="iew-current-preview-content">${currentRows.map(([key,label])=>`<div><strong>${esc(fieldTitle('domain',key,label))}</strong><p>${esc(String(d[key]||'').trim()||'작성된 내용이 없어요.')}</p></div>`).join('')}</div></details>`:'';
    const planning=`<section class="iep-card"><div class="iep-card-heading"><div><h2 data-iew-step="plan">${esc(d.name)} · ${esc(stepTitle("plan"))}</h2></div></div>${currentPreview}<div class="iew-section-divider iep-two-col iew-long-goal-table">${field('장기목적',d,'longGoal','data-iew-scope="domain" data-iew-key="longGoal"')}${field('교육방법',g,'method','data-iew-scope="goal" data-iew-key="method"')}</div></section>
      <section class="iep-card"><div class="iep-card-heading"><h2>단기목표</h2><div class="iep-inline-actions">${options?'<button type="button" class="button danger" data-iew-action="remove-goal">삭제</button>':''}</div></div>${options?`<div class="iew-goals">${options}</div>`:''}<div class="iep-two-col iew-goal-fields">${field('단기목표',{...g,text:goalWithSupport(g)},'goal-text','data-iew-scope="goal" data-iew-key="text"','text')}${field('평가 방법',g,'plan-evaluation','data-iew-scope="goal" data-iew-key="evaluation"','evaluation')}${field('평가 기준',g,'criterion','data-iew-scope="goal" data-iew-key="criterion"')}</div></section>
      `;
    const observationView=kind==='assessment'?observationState(g):null,selectedObservation=observationView?.selected,observation=kind==='assessment'?(g.observations.find(item=>item.id===selectedObservation)||observationView.drafts.find(item=>item.id===selectedObservation)):null;
    const observationTabs=observationView?.order.length>1?`<div class="iew-goals">${observationView.order.map((id,i)=>`<button type="button" class="iew-goal-tab ${id===selectedObservation?'active':''}" data-iew-action="observation" data-iew-id="${esc(id)}" aria-pressed="${id===selectedObservation}">관찰 ${i+1}</button>`).join('')}</div>`:'';
    const unassigned=kind==='assessment'?g.observations.filter(item=>!months().includes(Number(item.month))):[];
    const assessment=kind==='assessment'?`<section class="iep-card"><div class="iep-card-heading iew-assessment-heading"><h2 data-iew-step="assessment">${esc(d.name)} · ${esc(stepTitle("assessment"))}</h2></div>${assessmentOptions?`<div class="iew-goals">${assessmentOptions}</div>`:''}<div class="iew-assessment-goal"><span>${esc(fieldTitle('domain','longGoal','장기목적'))}</span><p>${esc(String(d.longGoal||'').trim()||'작성한 장기목적이 없어요.')}</p></div><div class="iew-assessment-goal"><span>${esc(fieldTitle('goal','text','단기목표'))}</span><p>${esc(goalWithSupport(g).trim()||'작성한 단기목표가 없어요.')}</p></div></section><section class="iep-card"><div class="iep-card-heading"><h2>평가 계획</h2></div><div class="iep-two-col">${field('평가 방법',g,'assessment-method','data-iew-scope="goal" data-iew-key="evaluation"','evaluation')}${field('평가 기준',g,'assessment-criterion','data-iew-scope="goal" data-iew-key="criterion"','criterion')}</div></section><section class="iep-card"><div class="iep-card-heading"><h2>월별 계획과 평가${assessmentOptions?` · ${esc(selectedGoalLabel)}`:''}</h2><div class="iew-assessment-context"><label class="iew-month"><span class="sr-only">월 선택</span><select data-iew-switch="month">${monthsHTML}</select></label></div></div><div class="iep-two-col">${field('월 평가',monthly,'monthly-evaluation','data-iew-scope="month" data-iew-key="evaluation"','evaluation')}${field('수행 및 지원 수준',monthly,'monthly-status','data-iew-scope="month" data-iew-key="status"','status')}${field('월 목표',monthly,'monthly-goal','data-iew-scope="month" data-iew-key="goal"','goal')}${field('월 실행계획',monthly,'monthly-plan','data-iew-scope="month" data-iew-key="plan"','plan')}</div></section>
      <section class="iep-card"><div class="iep-card-heading"><h2>${month}월 관찰${assessmentOptions?` · ${esc(selectedGoalLabel)}`:''}</h2><div class="iep-inline-actions"><button type="button" class="button secondary iew-secondary" data-iew-action="add-observation">관찰 추가</button><button type="button" class="button danger" data-iew-action="remove-observation" data-iew-id="${esc(selectedObservation)}" ${observationView.order.length===1&&observationView.drafts.some(item=>item.id===selectedObservation)?'hidden':''}>삭제</button></div></div>${observationTabs}${observation?observationHTML(observation,true):''}</section>${unassigned.length?`<section class="iep-card"><div class="iep-card-heading"><h2>월 미지정 관찰</h2></div><p class="iep-help iew-unassigned-help">기존 관찰의 월을 선택하면 해당 월로 이동해요.</p>${unassigned.map(item=>`<div class="iew-unassigned"><label class="iew-assign-month"><span>관찰 월${item.date?` · ${esc(item.date)}`:''}</span><select data-iew-assign-month="${esc(item.id)}"><option value="">선택해 주세요</option>${months().map(n=>`<option value="${n}">${n}월</option>`).join('')}</select></label>${observationHTML(item)}</div>`).join('')}</section>`:''}<section class="iep-card"><div class="iep-card-heading"><h2>학기말 평가</h2></div><div class="iep-two-col">${field('영역별 누가기록',d,'cumulative','data-iew-scope="domain" data-iew-key="cumulative"')}${field('학기말 평가 보고',d,'semesterEvaluation','data-iew-scope="domain" data-iew-key="semesterEvaluation"')}${field('추후 지도 방향',d,'futureInstruction','data-iew-scope="domain" data-iew-key="futureInstruction"')}</div></section>`:'';
    return `<div class="iew-content">${kind==='current'?current:kind==='assessment'?assessment:planning}</div>`;
  }
  function assessmentSheetHTML(){
    const ms=[3,4,5,6,7],rows=plan.domains.map(d=>{const goals=d.goals||[];return goals.map((g,i)=>`<tr>${i===0?`<th scope="rowgroup" rowspan="${goals.length}">${esc(d.name)}</th><td rowspan="${goals.length}"><textarea rows="1" maxlength="2400" aria-label="${esc(d.name)} 장기목적" data-sheet-domain="${esc(d.id)}" data-sheet-key="longGoal">${esc(d.assessmentLongGoal||'')}</textarea></td>`:''}<td><textarea rows="1" maxlength="2400" aria-label="${esc(d.name)} 단기목표 ${i+1}" data-sheet-domain="${esc(d.id)}" data-sheet-goal="${esc(g.id)}" data-sheet-key="text">${esc(g.assessmentText||'')}</textarea></td><td><textarea rows="1" maxlength="1200" aria-label="${esc(d.name)} 지도 상황" data-sheet-domain="${esc(d.id)}" data-sheet-goal="${esc(g.id)}" data-sheet-key="instructionContext">${esc(g.instructionContext||'')}</textarea></td>${ms.map(n=>`<td><textarea rows="1" maxlength="2400" aria-label="${esc(d.name)} ${n}월 평가" data-sheet-domain="${esc(d.id)}" data-sheet-goal="${esc(g.id)}" data-sheet-key="evaluation" data-sheet-month="${n}">${esc(g.months?.[n]?.evaluation||'')}</textarea></td>`).join('')}</tr>`).join('');}).join('');
    return `<div class="iew-assessment-sheet-scroll"><table class="iew-free-table iew-assessment-sheet"><colgroup><col class="iew-sheet-domain"><col class="iew-sheet-long"><col class="iew-sheet-short"><col class="iew-sheet-context">${ms.map(()=>'<col class="iew-sheet-month">').join('')}</colgroup><thead><tr><th rowspan="2">영역</th><th rowspan="2">장기목적</th><th rowspan="2">단기목표</th><th rowspan="2">지도 상황</th><th colspan="${ms.length}">평가</th></tr><tr>${ms.map(n=>`<th>${n}월</th>`).join('')}</tr></thead><tbody>${rows}</tbody></table></div>`;
  }
  function hash(text){let a=2166136261,b=5381;for(const c of String(text)){const n=c.charCodeAt(0);a=Math.imul(a^n,16777619);b=Math.imul(b^n,33);}return `${a>>>0}-${b>>>0}`;}
  function records(){
    const reports=reportRecords(index).map(item=>{const summary=reportSummary(index,item);return {kind:'report',key:`report:${item.id}`,title:`리포트 · ${item.from} ~ ${item.to}`,meta:`작성일 ${item.generated||'확인 불가'}`,from:item.from||'',to:item.to||'',generated:item.generated||'',text:`작성일 ${item.generated}${summary?'\n'+summary:'\n확인할 수 있는 분석 내용이 없어요.'}`,summary,fingerprint:hash(JSON.stringify([item.id,item.from,item.to,item.generated,item.version,summary])),href:`#/reports?recipient=${index}&report=${encodeURIComponent(item.id)}&from=${item.from}`};});
    return reports;
  }
  function recordsHTML(){
    const available=records(),attached=(plan.references||[]).filter(ref=>ref.kind==='report');
    const files=(plan.references||[]).filter(ref=>ref.kind==='file');
    const fileList=files.map(ref=>`<article class="iew-reference"><div class="iew-linked-row"><div class="iew-linked-copy"><strong>${esc(ref.title)}</strong><p class="iep-help iew-linked-meta">파일 수정일 ${esc(ref.createdAt||'미상')}${ref.truncated?' · 앞부분만 보관':''}</p></div><button type="button" class="button secondary iew-secondary" data-iew-action="detach" data-iew-id="${esc(ref.id)}">연결 해제</button></div><details><summary>내용 보기</summary><div class="iew-record-details"><p>${esc(ref.text)}</p></div></details></article>`).join('');
    const currentGoal=activeGoal(),currentDomain=activeDomain();
    const selected=attached.map(ref=>{
      const record=available.find(item=>item.key===ref.key),changed=record&&record.fingerprint!==ref.fingerprint;
      const linkedDomain=plan.domains.find(item=>item.id===ref.domainId),linkedGoal=linkedDomain?.goals.find(item=>item.id===ref.goalId);
      const location=linkedDomain?`${esc(linkedDomain.name)}${linkedGoal?' · '+esc(linkedGoal.text||'단기목표'):''}`:'계획 전체';
      return `<article class="iew-reference"><div class="iew-linked-row"><div class="iew-linked-copy"><strong>${esc(ref.title.replace(/^리포트 · /,''))}</strong><p class="iep-help iew-linked-meta">${record?`<span>${esc(record.meta)}</span>`:''}<span>${location}</span></p>${!record?'<p class="iep-help">원본이 변경되었거나 삭제되어 확인할 수 없어요</p>':changed?'<p class="iep-help">원본이 변경되었어요. 현재 내용을 확인해 주세요.</p>':''}</div><button type="button" class="button secondary iew-secondary" data-iew-action="detach" data-iew-id="${esc(ref.id)}">연결 해제</button></div>${record?`<details><summary>내용 보기</summary><div class="iew-record-details"><p>${esc(record.summary||'확인할 수 있는 분석 내용이 없어요.')}</p><a href="${esc(record.href)}">원본 화면 열기</a></div></details>`:''}</article>`;
    }).join('');
    const selectable=available.filter(item=>!attached.some(ref=>ref.key===item.key));
    const candidates=selectable.map(item=>`<article class="iew-reference" data-iew-record-type="${item.kind}"><label class="iew-record-choice"><input type="checkbox" data-iew-record="${esc(item.key)}"><span><strong>${esc(item.title.replace(/^리포트 · /,''))}</strong><small>${esc(item.meta)}</small></span></label><details><summary>내용 보기</summary><div class="iew-record-details"><p>${esc(item.summary||'확인할 수 있는 분석 내용이 없어요.')}</p><a href="${esc(item.href)}">원본 화면 열기</a></div></details></article>`).join('');
    return `<section class="iep-card iew-linked-reports"><div class="iep-card-heading"><h2>연결한 자료</h2><button type="button" class="button secondary iew-secondary" data-iew-action="choose-reference-file">파일 추가</button><input type="file" accept=".txt,.pdf,.docx,.hwpx,.hwp" data-iew-reference-file hidden></div><p class="iep-help">PDF, Word, HWPX, 텍스트 파일에서 추출한 내용을 AI가 참고해요.</p>${fileList}${selected||(!fileList?'<p class="iep-help">연결한 자료가 없어요.</p>':'')}</section><section class="iep-card iew-report-picker"><div class="iep-card-heading"><h2>리포트 선택</h2><button type="button" class="button primary" data-iew-action="attach" disabled>선택한 기록 연결 <span data-iew-selected-count>0</span></button></div><div class="iew-record-filters"><div class="iew-target"><label for="iew-reference-target">연결할 위치</label><select id="iew-reference-target"><option value="plan">계획 전체</option><option value="goal">${esc(currentDomain?.name||'영역')} · ${esc(currentGoal?.text||'선택한 목표')}</option></select></div><label class="iew-search">검색<input type="search" data-iew-filter="query" placeholder="날짜나 내용 검색"></label></div>${selectable.length?`<div class="iew-record-list-toolbar"><label><input type="checkbox" data-iew-select-all> 표시된 리포트 전체 선택</label><span aria-live="polite"><span data-iew-selected-count>0</span>개 선택</span></div><p class="iep-help iew-hidden-selection" data-iew-hidden-selection hidden>검색으로 가려진 리포트의 선택도 유지돼요.</p><div class="iew-record-list">${candidates}</div><p class="iep-help iew-record-empty" data-iew-no-results hidden>검색 결과가 없어요.</p>`:`<p class="iep-help">${available.length?'모든 리포트가 연결되었어요.':'선택할 수 있는 저장된 리포트가 없어요.'}</p>`}</section>`;
  }
  function stageFieldAllowed(step,scope,key){
    if(step==='plan'&&scope==='goal'&&['instructionContext','activity'].includes(key))return false;
    const ref=`${scope}:${key}`,grids=Object.entries(plan.formSettings?.stageGrids||{}).filter(([id,grid])=>id.startsWith(`${step}|`)&&(grid.knownRefs||grid.contextRefs||[]).includes(ref));
    return !grids.length||grids.some(([,grid])=>grid.cells.flatMap(personalLayoutOps.parts).some(part=>part.kind==='value'&&part.ref===ref));
  }
  function stageBlankContext(){
    const entries=[];for(const [key,grid] of Object.entries(plan.formSettings?.stageGrids||{})){const [step,sectionId]=key.split('|'),owner=builder().sections.find(item=>`custom:${item.id}`===sectionId);if(step==='meeting'||!orderedSteps().includes(step)||!stageGridSections.includes(step)||builderSectionHidden(sectionId)||owner?.hidden||(owner?.domainId&&owner.domainId!==activeDomain()?.id))continue;const refs=grid.contextRefs||grid.cells.flatMap(personalLayoutOps.parts).map(part=>part.ref||''),slot=stageGridSlot(refs,null,step),slots=plan.stageGridValues?.[key]||{},values=slots[slot]||(['current','plan','assessment'].includes(step)?slots.plan:null)||{};for(const cell of grid.cells)for(const part of personalLayoutOps.parts(cell))if(part.kind==='blank'&&String(values[part.id]||'').trim())entries.push({step,title:'표에 직접 입력한 내용',value:String(values[part.id])});}return entries;
  }
  function stageMonthlyGridKey(domain,goal){
    const base='assessment|builtin:assessment:assessment:월별 계획과 평가',prefix=`${domain?.id}:${goal?.id}:`,grids=plan.formSettings?.stageGrids||{},values=plan.stageGridValues||{};
    const old=Object.keys(grids).find(key=>key.startsWith(`${base} · 목표 `)&&Object.keys(values[key]||{}).some(slot=>slot.startsWith(prefix)));
    if(old)return old;const index=domain?.goals?.findIndex(item=>item.id===goal?.id),legacy=`${base} · 목표 ${(index??-1)+1}|0`;return domain?.goals?.length>1&&grids[legacy]?legacy:`${base}|0`;
  }
  function stageGridLayoutForReport(key,context={}){
    const stored=plan.formSettings?.stageGrids?.[key];if(stored){const requested={
      'current|builtin:current:main|0':['domain:strength','domain:needs'],
      'plan|builtin:plan:main|0':['domain:longGoal','goal:method'],
      'plan|builtin:plan:plan:단기목표|0':['goal:text','goal:evaluation','goal:criterion'],
      'placement|builtin:placement:main|0':placementFields.map(([field])=>`support:${field}`),
      'services|builtin:services:main|0':supportFields.map(([field])=>`support:${field}`)
    }[key];const refs=requested?.filter(ref=>{const [scope,...field]=ref.split(':');return !fieldHidden(scope,field.join(':'));});const migrated=refs?.length?migrateRequestedStageGrid(key,stored,refs):stored;return migrated!==stored?migrated:key==='plan|builtin:plan:plan:단기목표|0'?cleanGoalGrid(stored):stored;}

    const [step,rawSection]=key.split('|'),part=rawSection?.replace(/ · 목표 \d+$/,''),d=context.domain;
    let scope='',defs=[];
    if(part==='builtin:placement:main'){scope='support';defs=placementFields;}
    else if(part==='builtin:services:main'){scope='support';defs=supportFields;}
    else if(part==='builtin:meeting:main'){scope='meeting';defs=meetingFields.slice(0,4);}
    else if(part==='builtin:meeting:meeting:의견과 논의'){scope='meeting';defs=meetingFields.slice(4,10);}
    else if(part==='builtin:meeting:meeting:합의와 후속 조치'){scope='meeting';defs=meetingFields.slice(10);}
    else if(part==='builtin:current:main'){scope='domain';defs=[['strength','강점'],['needs','지도점']];}
    else if(part==='builtin:plan:main'){scope='domain';defs=[['longGoal','장기목적']];}
    else if(part==='builtin:plan:plan:단기목표'){scope='goal';defs=[['text','단기목표'],['evaluation','평가 방법'],['criterion','평가 기준']];}
    else if(part==='builtin:assessment:assessment:평가 계획'){scope='goal';defs=[['evaluation','평가 방법'],['criterion','평가 기준']];}
    else if(part==='builtin:assessment:assessment:월별 계획과 평가'){scope='month';defs=[['evaluation','월 평가'],['status','수행 및 지원 수준'],['goal','월 목표'],['plan','월 실행계획']];}
    else if(part==='builtin:assessment:monthly-observation'||part==='builtin:assessment:assessment:월 미지정 관찰'){scope='observation';defs=[['situation','어떤 상황이었나요?'],['behavior','실제 행동'],['support','제공한 도움'],['evidence','근거 또는 메모']];}
    else if(part==='builtin:assessment:assessment:학기말 평가'){scope='domain';defs=[['cumulative','영역별 누가기록'],['semesterEvaluation','학기말 평가 보고'],['futureInstruction','추후 지도 방향']];}
    const labels=new Map(defs.filter(([id])=>!fieldHidden(scope,id)).map(([id,title])=>[`${scope}:${id}`,title]));
    for(const item of builder().fields.filter(item=>item.step===step&&item.sectionId===part&&!fieldHidden('builder',item.id)&&(!item.domainId||item.domainId===d?.id))){const owner=builder().sections.find(entry=>`custom:${entry.id}`===item.sectionId);if(owner?.hidden||(owner?.domainId&&owner.domainId!==d?.id))continue;labels.set(`builder:${item.id}`,item.title);}
    if(part==='builtin:plan:main'&&!fieldHidden('goal','method'))labels.set('goal:method','교육방법');
    const refs=[...labels.keys()];if(!refs.length)return null;const layout=stageGridInitial(refs);for(const cell of layout.cells)for(const part of personalLayoutOps.parts(cell))if(part.ref)part.label=labels.get(part.ref)||part.ref;return layout;
  }

  function stageGridReport(key,context={}){
    const saved=plan.formSettings?.stageGrids?.[key],layout=context.schoolLayout&&(!saved||context.upgrade)?context.schoolLayout:stageGridLayoutForReport(key,context);if(!layout)return '';
    const {domain:d,goal:g,month:n,observation:o}=context,parts=layout.cells.flatMap(personalLayoutOps.parts),refs=layout.contextRefs||parts.map(part=>part.ref||''),slot=school()?'plan':refs.some(ref=>ref.startsWith('observation:'))?`${d?.id}:${g?.id}:obs:${o?.id}`:refs.some(ref=>ref.startsWith('month:'))?`${d?.id}:${g?.id}:${n}`:refs.some(ref=>ref.startsWith('goal:'))?`${d?.id}:${g?.id}`:refs.some(ref=>ref.startsWith('domain:'))?`${d?.id}`:['current','plan','assessment'].includes(key.split('|')[0])?`${d?.id}`:'plan',slots=plan.stageGridValues?.[key]||{},legacySlot=slot.includes(':obs:')?Object.keys(slots).find(value=>value.startsWith(`${d?.id}:${g?.id}:`)&&value.endsWith(`:${o?.id}`)):null,values=slots[slot]||slots[legacySlot]||(['current','plan','assessment'].includes(key.split('|')[0])?slots.plan:null)||{};
    const objectFor=scope=>scope==='school'?plan.schoolValues:scope==='support'?plan.support:scope==='meeting'?plan.meeting:scope==='domain'?d:scope==='goal'?g:scope==='month'?g?.months?.[n]:scope==='observation'?o:null;
    const read=part=>{if(part.kind==='blank')return String(values[part.id]||'');if(!part.ref)return '';const at=part.ref.indexOf(':'),scope=part.ref.slice(0,at),field=part.ref.slice(at+1);if(fieldHidden(scope,field))return '';const item=scope==='builder'?builder().fields.find(entry=>entry.id===field):null;if(part.kind==='label')return fieldTitle(scope,field,part.label||item?.title||[...placementFields,...supportFields,...meetingFields].find(([id])=>id===field)?.[1]||field);if(scope==='builder')return builderDisplay(item||{},plan.builderValues?.[field]?.[d?.id||'plan']||'');const obj=objectFor(scope);return String(scope==='goal'&&field==='text'?goalWithSupport(obj):obj?.[field]??'');};
    if(!school()&&!saved&&!parts.some(part=>part.kind!=='label'&&String(read(part)).trim()))return '';
    const map=personalLayoutOps.validate(layout),cells=new Map(layout.cells.map(cell=>[cell.id,cell])),rows=Array.from({length:layout.rows},(_,r)=>`<tr${layout.rowHeights?.[r]?` style="height:${Number(layout.rowHeights[r])}px"`:''}>${Array.from({length:layout.cols},(_,c)=>{const cell=cells.get(map[r][c]);if(cell.row!==r||cell.col!==c)return '';const pieces=personalLayoutOps.parts(cell),header=pieces.every(part=>part.kind==='label'),content=pieces.map(read).filter(text=>String(text).trim()).join(' '),tag=header?'th':'td';return `<${tag} rowspan="${cell.rowspan}" colspan="${cell.colspan}"${cellFillStyle(cell)}>${esc(content)}</${tag}>`;}).join('')}</tr>`).join('');
    const widths=layout.widths?.length===layout.cols?layout.widths:Array(layout.cols).fill(100/layout.cols);return `<table class="iew-free-table iew-stage-report-table"><colgroup>${widths.map(width=>`<col style="width:${Number(width)}%">`).join('')}</colgroup><tbody>${rows}</tbody></table>`;
  }

  function reportFile(content){
      content.querySelectorAll('#iew-document-builder [data-builder-item^="custom:"]').forEach(node=>{const id=node.dataset.builderItem.slice(7),item=builder().fields.find(field=>field.id===id),value=item?builderDisplay(item,builderValue(item)):'';if(!item||!value){node.remove();return;}const dl=document.createElement('dl'),row=document.createElement('div'),dt=document.createElement('dt'),dd=document.createElement('dd');dl.className='iew-report-rows';dt.textContent=fieldTitle('builder',id,item.title);dd.textContent=value;row.append(dt,dd);dl.append(row);node.replaceWith(dl);});
      content.querySelectorAll('.iew-export-bar,.iew-pages,#iew-neis,button,.iew-output-options,.iew-download-hint,.iew-review-summary,.iew-report-link').forEach(el=>el.remove());content.querySelectorAll('.is-collapsed').forEach(el=>el.classList.remove('is-collapsed'));
      return `<!doctype html><html lang="ko"><head><meta charset="utf-8"><title>IEP 계획서</title><style>body{font:16px/1.7 sans-serif;max-width:900px;margin:40px auto;padding:0 20px}section{margin:28px 0}h2{font-size:20px}h3{font-size:16px;margin:24px 0 8px}.iew-report-rows{margin:0}.iew-report-rows>div{display:grid;grid-template-columns:160px 1fr;gap:16px;padding:10px 0;border-bottom:1px solid #ddd}dt{font-weight:600}dd{margin:0;white-space:pre-wrap;overflow-wrap:anywhere}.iew-report-data-table { width:100%; border-collapse:collapse; table-layout:fixed; } .iew-report-data-table .iew-report-label-col { width:160px; } .iew-report-data-table :is(th,td) { border:1px solid #c2c2c2; padding:10px 12px; text-align:left; vertical-align:middle; white-space:pre-wrap; overflow-wrap:anywhere; } .iew-report-data-table th { background:#edf2f4; font-weight:600; }.iew-personal-report-table{width:100%;border-collapse:collapse;table-layout:fixed}.iew-personal-group-col{width:110px}.iew-personal-label-col{width:160px}.iew-free-table{width:100%;border-collapse:collapse;table-layout:fixed}.iew-free-table th,.iew-free-table td{border:1px solid #c2c2c2;padding:9px 12px;white-space:pre-wrap;overflow-wrap:anywhere;text-align:left;vertical-align:middle}.iew-free-table th{background:#f0f5f2}.iew-personal-report-nested{width:100%;border-collapse:collapse;table-layout:fixed}.iew-personal-report-nested th,.iew-personal-report-nested td{width:auto!important;border:1px solid #c2c2c2;padding:6px}.iew-personal-report-table th,.iew-personal-report-table td{border:1px solid #c2c2c2;padding:9px 12px;text-align:left;vertical-align:middle;white-space:pre-wrap;overflow-wrap:anywhere}.iew-personal-report-table th{width:160px;background:#f0f5f2;font-weight:600}.iew-free-table .iew-free-group,.iew-free-table th[scope="rowgroup"],.iew-personal-report-table th.iew-personal-report-group-cell{text-align:center;vertical-align:middle;padding-inline:5px;word-break:keep-all}.iew-personal-report-table th.iew-personal-report-group-cell{width:auto;background:#e8ecef;vertical-align:middle}.iew-report-assessment-sheet{table-layout:fixed;font-size:10px}.iew-report-assessment-sheet th,.iew-report-assessment-sheet td{padding:5px 3px;overflow-wrap:anywhere}.iew-report-empty,.iep-help{color:#666}@page{size:A4;margin:12mm}@media(max-width:540px){.iew-report-rows>div{grid-template-columns:1fr;gap:2px}}body{color:#16202a;font:14px/1.65 "Malgun Gothic",sans-serif}h1{text-align:center;font-size:23px;letter-spacing:.08em}h2,h3{break-after:avoid}tr{break-inside:avoid}.iew-school-sheet :is(th,td){padding:8px 6px}@media print{body{margin:0;padding:0}th,td{print-color-adjust:exact}}</style></head><body>${content.innerHTML}</body></html>`;
  }
  function outputHeader(options){
    const icons={
      print:'M5 9V3h14v6M5 17H2V9h20v8h-3M5 14h14v7H5zM17 11.5h1',
      hwp:'M12 3v12m-5-5 5 5 5-5M4 15v6h16v-6',
      neis:'M9 5h6V3H9zM8 5H5v16h14V5h-3M9 11h6m-6 5h4'
    };
    const tool=(action,text)=>`<button type="button" class="button secondary" data-iew-action="${action}" ${action==='neis'?'aria-expanded="false" aria-controls="iew-neis"':''}><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="${icons[action]}"/></svg>${text}</button>`;
    const title=options?.[schoolOutput]||'개별화교육계획서';
    const person=plan.personal.name??state.recipients[index].name;
    return `<div class="iep-card iew-export-bar"><div class="iew-export-heading">PDF 미리보기</div>
      ${options?`<label class="iew-export-select"><select aria-label="문서 종류">${Object.entries(options).map(([id,name])=>`<option value="${id}" ${schoolOutput===id?'selected':''}>${name}</option>`).join('')}</select></label>`:''}
      <div class="iew-export-tools">${tool('print','인쇄 · PDF')}${tool('hwp','한글 HWP')}${tool('neis','나이스용')}</div></div>
      <div id="iew-neis" hidden></div>
      <section class="iep-card iew-document-view"><h2>${title}</h2><p>${esc(person)} · ${levels[plan.level]} · ${plan.year}학년도 ${plan.term}학기</p></section>`;
  }
  function setupOutput(){
    const host=root.querySelector('#iew-content'),select=host.querySelector('.iew-export-select select');
    if(select)select.onchange=()=>{schoolOutput=select.value;shell();};
    const link=document.createElement('button');
    link.type='button';link.className='button tertiary iew-html-download';link.dataset.iewAction='download';link.textContent='HTML 내려받기';
    host.append(link);
    if(!formEditing)mountPages(host);
  }
  function mountPages(host){
    const view=document.createElement('div');
    view.className='iew-pages';
    view.innerHTML=`<div class="iew-page-tools"><span>A4 <span>210 × 297 mm</span></span>
      <div><button type="button" aria-label="이전 쪽" disabled>‹</button>
      <output>문서 준비 중…</output><button type="button" aria-label="다음 쪽" disabled>›</button></div></div>
      <div class="iew-paper-stack" tabindex="0" aria-label="인쇄 미리보기"></div>`;
    host.querySelector('#iew-neis').after(view);
    const stack=view.querySelector('.iew-paper-stack'),counter=view.querySelector('output');
    const [prev,next]=view.querySelectorAll('button');
    const print=host.querySelector('[data-iew-action="print"]'),hwp=host.querySelector('[data-iew-action="hwp"]');
    let current=0,job,timer;
    const sync=()=>{
      const first=stack.firstElementChild;
      if(!first)return;
      const stride=(stack.children[1]?.offsetTop-first.offsetTop)||first.offsetHeight;
      current=Math.min(stack.childElementCount-1,Math.max(0,Math.floor((stack.scrollTop+stack.clientHeight/2)/stride)));
      counter.textContent=(current+1)+' / '+stack.childElementCount+'쪽';
      prev.disabled=!current;next.disabled=current===stack.childElementCount-1;
    };
    stack.onscroll=sync;
    const move=delta=>{
      const page=stack.children[current+delta];
      if(page)stack.scrollTop=page.offsetTop-stack.firstElementChild.offsetTop;
    };
    prev.onclick=()=>move(-1);next.onclick=()=>move(1);
    function scale(){
      const first=stack.firstElementChild;
      if(!first)return;
      const width=first.firstElementChild.offsetWidth;
      const ratio=Math.min(1,first.clientWidth/width);
      stack.style.setProperty('--sheet-scale',ratio);
      stack.style.setProperty('--sheet-height',first.firstElementChild.offsetHeight*ratio+'px');
      sync();
    }
    const observer=new ResizeObserver(()=>{if(stack.isConnected)scale();else observer.disconnect();});
    observer.observe(stack);
    const fields=host.querySelector('#iew-document-builder');
    async function render(){
      const token=job={};print.disabled=true;
      try{
        await document.fonts.ready;
        if(!host.isConnected||job!==token)return;
        pdfSheets(host,stack);
        host.classList.add('iew-paginated');
        stack.scrollTop=0;scale();
      }catch(error){
        host.classList.remove('iew-paginated');
        view.hidden=true;toast('A4 미리보기를 열 수 없어 기본 문서로 표시합니다.');
      }finally{if(job===token)print.disabled=false;}
    }
    hwp.onclick=async()=>{
      const label=hwp.innerHTML;
      hwp.disabled=true;hwp.textContent='변환 중…';
      try{
        const bytes=await buildHwp(host);
        if(hwp.isConnected)saveOutput(new Blob([bytes],{type:'application/x-hwp'}),host.querySelector('.iew-document-view h2').textContent+'.hwp');
      }catch{toast('한글 문서를 만들지 못했어요. 케어릿 서버 연결을 확인해 주세요.');}
      finally{hwp.disabled=false;hwp.innerHTML=label;}
    };
    if(fields)fields.oninput=fields.onchange=()=>{
      job=null;clearTimeout(timer);print.disabled=true;
      timer=setTimeout(render,250);
    };
    host.classList.add('iew-paginated');
    render();
  }
  // Paginate at native A4 width. Only the outer screen view scales down.
  function pdfSheets(host,stack){
    const html=reportFile(host.cloneNode(true));
    const doc=new DOMParser().parseFromString(html,'text/html');
    stack.replaceChildren();
    let body;
    function page(){
      const wrap=document.createElement('div');
      wrap.className='iew-page-wrap';
      wrap.innerHTML='<div class="iew-pdf-sheet"><div class="iew-pdf-body"></div><div class="iew-page-number">'+(stack.childElementCount+1)+'</div></div>';
      stack.append(wrap);
      body=wrap.querySelector('.iew-pdf-body');
    }
    page();
    const fits=()=>body.scrollHeight<=body.clientHeight;
    const title=document.createElement('header');
    title.innerHTML=doc.querySelector('.iew-document-view').innerHTML;
    body.append(title);
    const headings=[];
    function insert(block){
      const prior=body.childElementCount;
      body.append(...headings,block);
      if(!fits()&&prior){page();body.append(...headings,block);}
      headings.length=0;
    }
    // Split an exceptionally long row at a measured text boundary without losing content.
    function flowText(container,fields,continuation){
      let values=fields.map(el=>Array.from(el.innerText));
      while(!fits()){
        let low=0,high=Math.max(...values.map(v=>v.length));
        const fill=n=>fields.forEach((el,i)=>el.textContent=values[i].slice(0,n).join(''));
        while(low<high){
          const n=Math.ceil((low+high)/2);
          fill(n);
          if(fits())low=n;else high=n-1;
        }
        if(!low||low===Math.max(...values.map(v=>v.length))){fill(Infinity);break;}
        fill(low);
        const next=container.cloneNode(true);
        page();body.append(next);
        container=next;
        fields=continuation(next);
        values=values.map((v,i)=>fields[i].tagName==='TH'&&v.length<=low?v:v.slice(low));
        fill(Infinity);
      }
    }
    function tablePages(source){
      const base=document.createElement('table');
      if(source.matches('.iew-report-assessment-sheet'))base.className='pdf-assessment';
      for(const child of source.children)if(child.matches('colgroup,thead'))base.append(child.cloneNode(true));
      if(source.closest('[data-step="personal"]')){
        const cols=base.querySelectorAll('col');
        if(cols.length===5&&cols[0].style.width==='10%'&&cols[1].style.width==='13%'){
          cols.forEach((col,i)=>col.style.width=[13,17,26.5,17,26.5][i]+'%');
        }
      }
      if(source.matches('.iew-school-sheet')){
        const cols=[...base.querySelectorAll('col')],first=parseFloat(cols[0]?.style.width);
        if(first<12){
          for(const col of cols.slice(1))col.style.width=parseFloat(col.style.width)*88/(100-first)+'%';
          cols[0].style.width='12%';
        }
      }
      const heading=headings.at(-1);
      const nextPage=()=>{
        page();
        if(heading){
          const repeated=heading.cloneNode(true);
          repeated.textContent+=' (계속)';
          body.append(repeated);
        }
      };
      let table=null;
      function place(group){
        if(!table){
          table=base.cloneNode(true);table.append(group);insert(table);
        }else{
          table.append(group);
          if(!fits()){nextPage();table=base.cloneNode(true);table.append(group);body.append(table);}
        }
      }
      for(const section of source.tBodies){
        const rows=[...section.rows];
        for(let i=0;i<rows.length;){
          // Keep merged categories together whenever they fit on a fresh page.
          const group=document.createElement('tbody');
          let end=i+1;
          for(let j=i;j<Math.min(end,rows.length);j++){
            const row=rows[j].cloneNode(true);
            for(const cell of row.cells)end=Math.max(end,j+cell.rowSpan);
            group.append(row);
          }
          i=end;
          place(group);
          if(fits())continue;
          // Rebuild spanning cells at each continuation, including subject names.
          group.remove();
          const active=[];
          for(const original of group.rows){
            const row=document.createElement('tr');
            let c=0;
            const carry=()=>{
              while(active[c]?.left){
                const item=active[c];item.left--;
                row.append(item.cell.cloneNode(true));c+=item.cell.colSpan;
              }
            };
            for(const originalCell of original.cells){
              carry();
              const cell=originalCell.cloneNode(true);
              if(cell.rowSpan>1)active[c]={left:cell.rowSpan-1,cell};
              cell.rowSpan=1;
              row.append(cell);c+=cell.colSpan;
            }
            carry();
            const part=document.createElement('tbody');part.append(row);
            if(!table.tBodies.length)table.append(part);else place(part);
            if(!fits()){
              const cells=t=>[...t.tBodies[0].rows[0].cells];
              flowText(table,cells(table),cells);
              table=body.lastElementChild;
            }
          }
        }
      }
    }
    for(const node of doc.body.querySelectorAll('h2,h3,p,table,dt,dd')){
      if(node.closest('.iew-document-view')||node.parentElement.closest('table'))continue;
      if(node.matches('table')){tablePages(node);continue;}
      const tag=node.matches('h2,h3,dt')?(node.matches('h2')?'h2':'h3'):'p';
      const block=document.createElement(tag);
      block.textContent=node.textContent;
      if(tag!=='p')headings.push(block);
      else{insert(block);if(!fits())flowText(block,[block],el=>[el]);}
    }
    if(headings.length)insert(document.createElement('p'));
  }
  // Read printable cells only. Removed fields and unrelated student data never enter the copy list.
  function neisRows(host){
    const rows=[];
    for(const section of host.querySelectorAll('.iew-report-section')){
      if(section.matches('.iew-empty-domains,.iew-personal-report')||section.querySelector('.iew-personal-report-table')||section.dataset.step==='personal')continue;
      const title=section.querySelector('h2')?.textContent.trim();
      let heading='';
      for(const block of section.querySelectorAll('h3,table')){
        if(block.tagName==='H3'){heading=block.textContent.trim();continue;}
        if(block.parentElement.closest('table'))continue;
        for(const body of block.tBodies){
          let group='',headers=Array.from(block.tHead?.rows[0]?.cells||[],cell=>cell.textContent.trim());
          for(const tr of body.rows){
            const cells=[...tr.cells],side=cells.find(c=>c.matches('.iew-free-group,[scope="rowgroup"]'));
            if(side)group=side.textContent.trim();
            const rest=cells.filter(c=>c!==side);
            if(rest.every(c=>c.tagName==='TH')){headers=rest.map(c=>c.textContent.trim());continue;}
            let label='',month='';
            rest.forEach((cell,i)=>{
              const value=Array.from(cell.childNodes,n=>n.nodeName==='BR'?'\n':n.textContent).join('').trim();
              if(i===0&&headers[0]==='교과·영역'){group=value;return;}
              if(cell.tagName==='TH'){label=value;return;}
              if(section.dataset.step==='assessment'&&schoolOutput==='all'&&headers[i]==='월별 교육목표'&&host.querySelector('[data-step="monthly"]'))return;
              if(i===0&&['월','서비스 구분','교시'].includes(headers[0])){month=value;return;}
              if(!value||value==='미작성')return;
              rows.push({group:[title,group,heading,month].filter(Boolean).join(' · '),label:label||headers[i]||'내용',value});
            });
          }
        }
      }
    }
    return rows;
  }
  function showNeis(button){
    const panel=root.querySelector('#iew-neis');
    panel.hidden=!panel.hidden;
    button.setAttribute('aria-expanded',String(!panel.hidden));
    if(panel.hidden){panel.replaceChildren();return;}
    const rows=neisRows(root.querySelector('#iew-content'));
    let last='';
    panel.innerHTML='<div class="iew-neis-heading"><h3>나이스 입력용</h3><button class="button secondary" type="button" data-neis-save>TXT 저장</button></div>'+
      (rows.length?'<p>항목별로 복사해 나이스에 붙여넣으세요.</p><div class="iew-copy-list">'+rows.map(({group,label,value},i)=>{
        const heading=last!==group?'<h4>'+esc(group)+'</h4>':'';last=group;
        return heading+'<div class="iew-copy-row"><strong>'+esc(label)+'</strong><span>'+esc(value)+'</span><button type="button" class="button secondary" data-copy-row="'+i+'">복사</button></div>';
      }).join('')+'</div>':'<p>이 문서에 복사할 교육계획이나 평가 내용이 없습니다.</p>');
    const save=panel.querySelector('[data-neis-save]');save.hidden=!rows.length;
    save.onclick=()=>saveOutput(new Blob(['\ufeff'+rows.map(r=>'['+r.group+'] '+r.label+'\r\n'+r.value).join('\r\n\r\n')],{type:'text/plain;charset=utf-8'}),'나이스용.txt');
    panel.onclick=async e=>{
      const target=e.target.closest('[data-copy-row]');if(!target)return;
      try{await navigator.clipboard.writeText(rows[target.dataset.copyRow].value);toast('복사했어요.');}
      catch{const range=document.createRange();range.selectNodeContents(target.previousElementSibling);const sel=window.getSelection();sel.removeAllRanges();sel.addRange(range);toast('선택한 내용을 복사해 주세요.');}
    };
  }
  function saveOutput(blob,suffix){
    const url=URL.createObjectURL(blob),a=document.createElement('a');
    a.href=url;a.download='케어릿-IEP-'+plan.year+'-'+plan.term+'학기-'+suffix;a.click();
    setTimeout(()=>URL.revokeObjectURL(url),30000);
  }
  function convertHwp(payload){
    return new Promise((resolve,reject)=>{
      const worker=new Worker('./assets/iep-hwp-worker.js',{type:'module'});
      const finish=()=>{clearTimeout(timer);worker.terminate();};
      const timer=setTimeout(()=>{finish();reject(Error('HWP timeout'));},60000);
      worker.onmessage=({data})=>{finish();if(data.error)reject(Error(data.error));else resolve(data);};
      worker.onerror=()=>{finish();reject(Error('HWP worker'));};
      worker.postMessage(payload);
    });
  }
  // The HWP importer reads individual cell widths, not the HTML colgroup.
  // Track occupied columns so row-spanning labels do not shift subsequent rows.
  function paperColumns(table){
    const cols=Array.from(table.querySelectorAll(':scope > colgroup > col'),col=>parseFloat(col.style.width)||0);
    if(!cols.length||cols.some(w=>!w))return null;
    if(table.closest('[data-step="personal"]')&&cols.length===5&&cols[0]===10&&cols[1]===13)cols.splice(0,5,14,18,25,18,25);
    const total=cols.reduce((a,b)=>a+b,0);
    const first=table.matches('.iew-school-sheet')?Math.max(cols[0]/total,.125):cols[0]/total;
    const stops=[0,Math.round(first*648)];
    let offset=0;
    for(const width of cols.slice(1)){
      offset+=width;
      stops.push(Math.round(648*(first+(1-first)*offset/(total-cols[0]))));
    }
    const until=[];
    return (cell,row,start)=>{
      while(until[start]>row)start++;
      const end=start+cell.colSpan;
      for(let c=start;c<end;c++)until[c]=row+cell.rowSpan;
      return {end,width:stops[end]-stops[start]};
    };
  }
  function buildHwp(host){
      const source=reportFile(host.cloneNode(true)),tables=[];
      const body=new DOMParser().parseFromString(source,'text/html').body;
      const blocks=[];
      for(const node of body.querySelectorAll('h2,h3,p,table,dt,dd')){
        if(node.parentElement.closest('table'))continue;
        if(node.tagName==='TABLE'){
          const table=document.createElement('table');table.setAttribute('border','1');
          const header=[],center=[],sizes=[];
          tables.push({header,center,sizes,heading:blocks.at(-1)?.startsWith('<p ')||false});
          const column=paperColumns(node);
          let index=0;
          for(const tr of node.rows){
            const row=table.insertRow();
            let start=0;
            for(const cell of tr.cells){
              const td=row.insertCell(),head=cell.tagName==='TH';
              if(head)header.push(index);
              if(cell.matches('.iew-free-group,[scope=rowgroup]'))center.push(index);
              index++;
              td.rowSpan=cell.rowSpan;td.colSpan=cell.colSpan;
              td.style.cssText='border:1px solid #b2bec4;padding:5px;font-size:10pt;text-align:left;'+(head?'background-color:#edf2f4;font-weight:bold;':'background-color:#ffffff;')+(cell.matches('.iew-free-group,[scope=rowgroup]')?'text-align:center;':'');
              if(column){
                const {end,width}=column(cell,tr.rowIndex,start);
                if(width>0)td.style.width=width+'px';
                sizes.push({width,span:cell.rowSpan,row:tr.rowIndex});
                start=end;
              }
              const copy=cell.cloneNode(true);copy.querySelectorAll('br').forEach(br=>br.replaceWith('\n'));
              copy.querySelectorAll('td,th').forEach(c=>c.append(' '));
              td.innerHTML=esc(copy.textContent).replace(/\n/g,'<br>')||'&nbsp;';
            }
          }
          blocks.push(table.outerHTML);
        }else{
          const style=node.closest('.iew-document-view')?'text-align:center;':'';
          const size=node.matches('h2,h3')?'font-size:14pt;font-weight:bold;':'font-size:10pt;';
          blocks.push('<p style="'+style+size+'">'+esc(node.textContent.trim()).replace(/\n/g,'<br>')+'</p>');
        }
      }
      return convertHwp({html:blocks.join(''),tables});
  }
  function documentHTML(){
    const hasValue=value=>value!=null&&String(value).trim()!=='';
    const rows=items=>{const present=items.filter(([label,value,required])=>label&&(required||hasValue(value)));return present.length?`<table class="iew-report-data-table"><colgroup><col class="iew-report-label-col"><col></colgroup><tbody>${present.map(([label,value])=>`<tr><th scope="row">${esc(label)}</th><td${hasValue(value)?'':' class="iew-report-empty"'}>${esc(hasValue(value)?String(value):'미작성')}</td></tr>`).join('')}</tbody></table>`:'';};
    const visibleStep=id=>id!=='meeting'&&orderedSteps().includes(id);
    const included=new Set(),data=builder();
    const reportGrid=(key,context={})=>{const html=stageGridReport(key,context),layout=stageGridLayoutForReport(key,context);if(html&&layout)for(const cell of layout.cells)for(const part of personalLayoutOps.parts(cell))if(part.kind==='value'&&part.ref?.startsWith('builder:'))included.add(`${part.ref.slice('builder:'.length)}:${context.domain?.id||'plan'}`);return html;};
    const addedRows=(sectionId,slot)=>data.fields.filter(item=>item.sectionId===sectionId&&visibleStep(item.step)&&stageFieldAllowed(item.step,'builder',item.id)&&!builderSectionHidden(sectionId)&&!fieldHidden('builder',item.id)&&(!item.domainId||item.domainId===slot)&&hasValue(builderDisplay(item,plan.builderValues?.[item.id]?.[slot]))).map(item=>{included.add(`${item.id}:${slot}`);return [fieldTitle('builder',item.id,item.title),builderDisplay(item,plan.builderValues[item.id][slot])];});
    const goalVisible=visibleStep('plan')&&!builderSectionHidden('builtin:plan:plan:단기목표');
    const assessmentVisible=visibleStep('assessment')&&!builderSectionHidden('builtin:assessment:assessment:평가 계획');
    const monthlyVisible=visibleStep('assessment')&&!builderSectionHidden('builtin:assessment:assessment:월별 계획과 평가');
    const observationVisible=visibleStep('assessment')&&!builderSectionHidden('builtin:assessment:monthly-observation');
    const goalHasContent=g=>[g.text,g.assessmentText,g.period,g.supportLevel,g.criterion,g.activity,g.method,g.evaluation,g.instructionContext,g.instructionSupport].some(hasValue)||Object.values(g.months||{}).some(m=>hasValue(m.goal)||hasValue(m.plan)||hasValue(m.evaluation)||hasValue(m.status))||g.observations.some(o=>Object.entries(o).some(([key,value])=>key!=='id'&&key!=='month'&&hasValue(value)));
    const domainHasContent=d=>[d.current,d.strength,d.needs,d.educationalContent,d.nuri,d.longGoal,d.assessmentLongGoal,d.cumulative,d.semesterEvaluation,d.futureInstruction].some(hasValue)||d.goals.some(goalHasContent)||Object.values(plan.stageGridValues||{}).some(slots=>Object.entries(slots).some(([slot,values])=>(slot===d.id||slot.startsWith(`${d.id}:`))&&Object.values(values).some(hasValue)));
    const started=plan.domains.filter(domainHasContent),empty=plan.domains.filter(d=>!domainHasContent(d));
    const block=(heading,items)=>{const content=rows(items);return content?`<div class="iew-report-block"><h3>${esc(heading)}</h3>${content}</div>`:'';};
    const ds=started.map(d=>{
      const current=visibleStep('current')&&!builderSectionHidden('builtin:current:main')?(reportGrid('current|builtin:current:main|0',{domain:d})||block(plan.formSettings?.sections?.['current:현재 모습']||stepTitle('current'),[['현재 수행 모습',d.current],[fieldTitle('domain','strength','강점'),d.strength,fieldRequired('domain','strength')],[fieldTitle('domain','needs','지도점'),d.needs,fieldRequired('domain','needs')],[fieldTitle('domain','educationalContent','교육내용'),d.educationalContent],...addedRows('builtin:current:main',d.id)])):'';
      const goalSections=d.goals.map((g,i)=>{
        const order=months(),monthRows=Object.entries(g.months||{}).sort(([a],[b])=>(order.indexOf(Number(a))<0?12:order.indexOf(Number(a)))-(order.indexOf(Number(b))<0?12:order.indexOf(Number(b)))).flatMap(([n,m])=>[[fieldHidden('month','goal')?'':`${n}월 · ${fieldTitle('month','goal','월 목표')}`,m.goal],[fieldHidden('month','plan')?'':`${n}월 · ${fieldTitle('month','plan','월 실행계획')}`,m.plan],[fieldHidden('month','evaluation')?'':`${n}월 · ${fieldTitle('month','evaluation','월 평가')}`,m.evaluation],[fieldHidden('month','status')?'':`${n}월 · ${fieldTitle('month','status','수행 및 지원 수준')}`,m.status]]);
        const observations=g.observations.map((o,j)=>[`${o.month?`${o.month}월`:'월 미지정'} 관찰 ${j+1}`,[o.date,!fieldHidden('observation','situation')&&o.situation&&`${fieldTitle('observation','situation','어떤 상황이었나요?')}: ${o.situation}`,!fieldHidden('observation','behavior')&&o.behavior&&`${fieldTitle('observation','behavior','실제 행동')}: ${o.behavior}`,!fieldHidden('observation','support')&&o.support&&`${fieldTitle('observation','support','제공한 도움')}: ${o.support}`,!fieldHidden('observation','evidence')&&o.evidence&&`${fieldTitle('observation','evidence','근거 또는 메모')}: ${o.evidence}`].filter(Boolean).join('\n')]);
        const evaluationTitle=plan.formSettings?.sections?.['assessment:평가 계획']||'평가 계획',goalTable=goalVisible?reportGrid('plan|builtin:plan:plan:단기목표|0',{domain:d,goal:g}):'';
        return `<div class="iew-report-goal"><h3>${esc(plan.formSettings?.sections?.['plan:단기목표']||'단기목표')} ${i+1}</h3>${goalVisible?(goalTable||rows([[fieldTitle('goal','text','단기목표'),goalWithSupport(g),fieldRequired('goal','text')],['지원 수준',g.supportLevel],['기간',g.period],...[]])):''}${goalTable?rows([['지원 수준',g.supportLevel],['기간',g.period]]):''}${visibleStep('plan')&&!goalTable?block('교육계획',[['교육방법과 지원',g.method]]):''}${assessmentVisible?(reportGrid('assessment|builtin:assessment:assessment:평가 계획|0',{domain:d,goal:g})||block(evaluationTitle,[[fieldTitle('goal','evaluation','평가 방법'),g.evaluation,fieldRequired('goal','evaluation')],[fieldTitle('goal','criterion','평가 기준'),g.criterion,fieldRequired('goal','criterion')]])):''}${assessmentVisible&&(hasValue(d.assessmentLongGoal)||hasValue(g.assessmentText)||hasValue(g.instructionContext))?rows([['평가 장기목적',d.assessmentLongGoal],['평가 단기목표',g.assessmentText],['지도 상황',g.instructionContext]]):''}${monthlyVisible?(([...new Set([...Object.keys(g.months||{}),...Object.entries(plan.stageGridValues?.[stageMonthlyGridKey(d,g)]||{}).filter(([slot,values])=>slot.startsWith(`${d.id}:${g.id}:`)&&Object.values(values).some(hasValue)).map(([slot])=>slot.slice(`${d.id}:${g.id}:`.length))])].sort((a,b)=>order.indexOf(Number(a))-order.indexOf(Number(b))).map(n=>`<h4>${esc(n)}월 계획과 평가</h4>${reportGrid(stageMonthlyGridKey(d,g),{domain:d,goal:g,month:n})||block(`${n}월 계획과 평가`,monthRows.filter(([label])=>label.startsWith(`${n}월`)))}`).join(''))):''}${observationVisible?((g.observations.map((o,j)=>`<h4>${o.month?`${esc(o.month)}월`:'월 미지정'} 관찰 ${j+1}${o.date?` · ${esc(o.date)}`:''}</h4>${reportGrid(!months().includes(Number(o.month))&&plan.formSettings?.stageGrids?.[`assessment|builtin:assessment:assessment:월 미지정 관찰|${g.observations.filter(item=>!months().includes(Number(item.month))).indexOf(o)}`]?`assessment|builtin:assessment:assessment:월 미지정 관찰|${g.observations.filter(item=>!months().includes(Number(item.month))).indexOf(o)}`:'assessment|builtin:assessment:monthly-observation|0',{domain:d,goal:g,month:o.month,observation:o})||block('관찰',[observations[j]])}`).join(''))):''}</div>`;
      }).join('');
      const goals=(visibleStep('plan')&&!builderSectionHidden('builtin:plan:main')?(reportGrid('plan|builtin:plan:main|0',{domain:d,goal:d.goals[0]})||block('목표',[[fieldTitle('domain','nuri','누리과정 관련 요소'),d.nuri],[fieldTitle('domain','longGoal','장기목적'),d.longGoal,fieldRequired('domain','longGoal')],...addedRows('builtin:plan:main',d.id)])):'')+((visibleStep('plan')||visibleStep('assessment'))?goalSections:'');
      const evaluation=visibleStep('assessment')&&!builderSectionHidden('builtin:assessment:assessment:학기말 평가')?(reportGrid('assessment|builtin:assessment:assessment:학기말 평가|0',{domain:d})||block('학기말 평가',[[fieldTitle('domain','cumulative','영역별 누가기록'),d.cumulative],[fieldTitle('domain','semesterEvaluation','학기말 평가 보고'),d.semesterEvaluation],[fieldTitle('domain','futureInstruction','추후 지도 방향'),d.futureInstruction]])):'';
      return `<section class="iep-card iew-report-section iew-report-domain"><div class="iep-card-heading"><h2>${esc(d.name)}</h2><div class="iep-inline-actions"><button type="button" class="button secondary iew-secondary" data-iew-action="copy-domain" data-iew-id="${esc(d.id)}">영역 내용 복사</button><button type="button" class="iew-report-toggle" data-iew-action="toggle-report" aria-expanded="true" aria-label="${esc(d.name)} 내용 접기">접기 <span aria-hidden="true">⌃</span></button></div></div><div class="iew-report-body">${current}${goals}${evaluation}</div></section>`;
    }).join('')+(empty.length?`<section class="iep-card iew-report-section iew-empty-domains"><h2>미작성 영역</h2><p class="iep-help">${empty.map(d=>esc(d.name)).join(' · ')}</p></section>`:'');
    const labels={sex:'성별',birth:'생년월일',className:'학급명',disability:'장애유형',degree:'장애 정도',special:'특수학급 참여 계획',specialTeacher:'특수학급 담당 교사',integrated:'통합학급 참여 계획',integratedTeacher:'통합학급 담당 교사',therapy:'치료지원',afterSchool:'방과후과정 지원 계획',transport:'통학지원',personnel:'지원인력 배치 계획',assistive:'보조공학',family:'가족·상담·정보접근',notes:'원문 메모',date:'회의 날짜',place:'회의 장소',participants:'참석자 역할',parent:'보호자 의견',teacher:'교사 의견',services:'관련서비스 의견',strength:'논의한 강점',needs:'논의한 지원 요구',agreement:'합의 목표',home:'가정 연계',decisions:'결정 사항',followup:'후속 조치'};
    const reportFields=(scope,items,defs)=>rows(Object.entries(items).filter(([key])=>!fieldHidden(scope,key)&&defs.some(([id])=>id===key)).map(([key,value])=>[fieldTitle(scope,key,defs.find(([id])=>id===key)?.[1]||key),value,fieldRequired(scope,key)]));
    const reportContextGrids=(scope,items)=>{
      if(scope==='support')return [['placement',placementFields,'배치·통합 지원'],['services',supportFields,'관련서비스']].filter(([step])=>visibleStep(step)&&!builderSectionHidden(`builtin:${step}:main`)).map(([step,defs,title])=>{const grid=reportGrid(`${step}|builtin:${step}:main|0`);return grid?`<h3>${esc(title)}</h3>${grid}`:reportFields('support',items,defs)+rows(addedRows(`builtin:${step}:main`,'plan'));}).join('')+rows(Object.entries(items).filter(([key])=>!fieldHidden('support',key)&&![...placementFields,...supportFields].some(([id])=>id===key)).map(([key,value])=>[fieldTitle('support',key,key),value]));
      if(scope==='meeting')return [['main',meetingFields.slice(0,4)],['meeting:의견과 논의',meetingFields.slice(4,10)],['meeting:합의와 후속 조치',meetingFields.slice(10)]].filter(([part])=>!builderSectionHidden(`builtin:meeting:${part}`)).map(([part,defs])=>reportGrid(`meeting|builtin:meeting:${part}|0`)||(reportFields('meeting',items,defs)+rows(addedRows(`builtin:meeting:${part}`,'plan')))).join('')+rows(Object.entries(items).filter(([key])=>!fieldHidden('meeting',key)&&!meetingFields.some(([id])=>id===key)).map(([key,value])=>[fieldTitle('meeting',key,key),value]));
      return '';
    };
    const groups=[[stepTitle('personal'),visibleStep('personal')?plan.personal:{},'특수교육 선정유형','personal'],['교육지원 계획',Object.fromEntries(Object.entries(plan.support).filter(([key])=>(placementFields.some(([id])=>id===key)?visibleStep('placement'):visibleStep('services')))),'선정·배치 영역','support'],].map(([label,items,placement,scope])=>{if(scope==='personal'&&(!visibleStep('personal')||builderSectionHidden('builtin:personal:main')))return '';const extra=scope==='personal'?addedRows('builtin:personal:main','plan'):scope==='support'?[...addedRows('builtin:placement:main','plan'),...addedRows('builtin:services:main','plan')]:addedRows('builtin:meeting:main','plan');const personalItems=scope==='personal'?[...personalFields.filter(([key,title])=>!fieldHidden('personal',key)&&!personalCovered(key,title,items)).map(([key,title])=>[fieldTitle('personal',key,title),key==='name'?(items.name??state.recipients[index]?.name??''):(items[key]||''),personalGroupOf(key)]),...Object.entries(items).filter(([key])=>!personalFields.some(([id])=>id===key)&&!fieldHidden('personal',key)).map(([key,value])=>[fieldTitle('personal',key,labels[key]||key),value,'추가 항목']),...builder().fields.filter(item=>item.sectionId==='builtin:personal:main'&&!fieldHidden('builder',item.id)&&builderAllowed(item)).map(item=>[fieldTitle('builder',item.id,item.title),builderDisplay(item,builderValue(item)),item.personalGroup||'추가 항목',item])]:[];personalItems.sort((a,b)=>{const groups=[...personalGroups.map(([group])=>group),...personalItems.map(row=>row[2])];return groups.indexOf(a[2])-groups.indexOf(b[2]);});let lastPersonalGroup='';const content=scope==='personal'?(plan.formSettings?.personalGrid?personalGridTable(plan.formSettings.personalGrid,true):`<table class="iew-personal-report-table" aria-label="${esc(label)}"><colgroup><col class="iew-personal-group-col"><col class="iew-personal-label-col"><col></colgroup><tbody>${personalItems.map(([title,value,group,item])=>{const heading=group!==lastPersonalGroup?`<th class="iew-personal-report-group-cell" rowspan="${personalItems.filter(row=>row[2]===group).length}" scope="rowgroup">${esc(personalGroupTitle(group))}</th>`:'';lastPersonalGroup=group;const data=item?.type==='personal-table'?builderParse(builderValue(item)):null,table=Array.isArray(data)?`<table class="iew-personal-report-nested"><thead><tr>${item.columns.map(column=>`<th>${esc(column)}</th>`).join('')}</tr></thead><tbody>${data.map(row=>`<tr>${item.columns.map((_,i)=>`<td>${esc(row[i]||'')}</td>`).join('')}</tr>`).join('')}</tbody></table>`:'';return `<tr>${heading}<th scope="row">${esc(title)}</th><td${hasValue(value)?'':' class="iew-report-empty"'}>${table||esc(hasValue(value)?String(value):'미작성')}</td></tr>`;}).join('')}</tbody></table>`):((scope==='support'||scope==='meeting')?reportContextGrids(scope,items):rows([...Object.entries(items).filter(([key])=>scope!=='meeting'||(!meetingFields.slice(4,10).some(([id])=>id===key)||!builderSectionHidden('builtin:meeting:meeting:의견과 논의'))&&(!meetingFields.slice(10).some(([id])=>id===key)||!builderSectionHidden('builtin:meeting:meeting:합의와 후속 조치'))).map(([key,value])=>[fieldTitle(scope,key,key==='placement'?placement:labels[key]||placementFields.find(([id])=>id===key)?.[1]||supportFields.find(([id])=>id===key)?.[1]||key),value,fieldRequired(scope,key)]),...extra]));return content?`<section class="iep-card iew-report-section${scope==='personal'?' iew-personal-report':''}"><div class="iep-card-heading"><h2>${esc(label)}</h2></div>${content}</section>`:'';}).join('');
    const available=records(),reportReferences=plan.references.filter(ref=>ref.kind==='report'),refs=reportReferences.length?`<section class="iep-card iew-report-section"><div class="iep-card-heading"><h2>참고 리포트</h2></div><dl class="iew-report-rows">${reportReferences.map(ref=>{const source=available.find(item=>item.key===ref.key),status=!source?'원본을 확인할 수 없음':source.fingerprint!==ref.fingerprint?'원본 변경됨 · 확인 필요':'연결됨';return `<div><dt>${esc(ref.title)}</dt><dd>${esc(status)}${source?`<span class="iew-report-link"> · <a href="${esc(source.href)}">원본 보기</a></span>`:''}</dd></div>`;}).join('')}</dl></section>`:'';
    const custom=orderedSteps().map(id=>plan.customSteps?.find(step=>step.id===id)).filter(item=>item&&!fieldHidden(`custom:${item.id}`,'content')&&hasValue(item.content)).map(item=>`<section class="iep-card iew-report-section"><div class="iep-card-heading"><h2>${esc(stepTitle(item.id))}</h2></div>${rows([[fieldTitle(`custom:${item.id}`,'content','내용'),item.content]])}</section>`).join('');
    const addedGroups=new Map();
    for(const item of data.fields){
      if(item.step==='document'||!visibleStep(item.step)||!stageFieldAllowed(item.step,'builder',item.id)||builderSectionHidden(item.sectionId)||fieldHidden('builder',item.id))continue;
      const owner=data.sections.find(row=>`custom:${row.id}`===item.sectionId);if(owner?.hidden)continue;
      const domains=['current','plan','assessment'].includes(item.step)?plan.domains:[{id:'plan',name:''}];
      for(const domain of domains){if((item.domainId&&item.domainId!==domain.id)||(owner?.domainId&&owner.domainId!==domain.id))continue;
        const content=builderDisplay(item,plan.builderValues?.[item.id]?.[domain.id]);if(!hasValue(content)||included.has(`${item.id}:${domain.id}`))continue;
        const key=`${item.sectionId}:${domain.id}`,heading=[domain.name,builderSectionTitle(item)].filter(Boolean).join(' · ');
        if(!addedGroups.has(key))addedGroups.set(key,{heading,items:[],sectionId:item.sectionId,step:item.step,domain:domain.id==='plan'?null:domain});addedGroups.get(key).items.push([fieldTitle('builder',item.id,item.title),content]);
      }
    }
    for(const [gridKey,layout] of Object.entries(plan.formSettings?.stageGrids||{})){
      const [step,sectionId]=gridKey.split('|'),owner=data.sections.find(item=>`custom:${item.id}`===sectionId);
      if(!owner||owner.hidden||!visibleStep(step)||builderSectionHidden(sectionId))continue;
      const domains=['current','plan','assessment'].includes(step)?plan.domains:[{id:'plan',name:''}];
      for(const domain of domains){if(owner.domainId&&owner.domainId!==domain.id)continue;const slots=plan.stageGridValues?.[gridKey]||{},slot=domain.id,values=slots[slot]||slots.plan||{};if(!layout.cells.flatMap(personalLayoutOps.parts).some(part=>part.kind==='blank'&&hasValue(values[part.id])))continue;const key=`${sectionId}:${domain.id}`;if(!addedGroups.has(key))addedGroups.set(key,{heading:[domain.name,owner.title].filter(Boolean).join(' · '),items:[],sectionId,step,domain:domain.id==='plan'?null:domain});}
    }
    const added=Array.from(addedGroups.values(),group=>`<section class="iep-card iew-report-section"><div class="iep-card-heading"><h2>${esc(group.heading)}</h2></div>${reportGrid(`${group.step}|${group.sectionId}|0`,{domain:group.domain})||rows(group.items)}</section>`).join('');
    const assessmentSheet=visibleStep('assessment')?`<section class="iep-card iew-report-section"><div class="iep-card-heading"><h2>교육 평가</h2></div><table class="iew-free-table iew-report-assessment-sheet"><colgroup><col style="width:9%"><col style="width:16%"><col style="width:25%"><col style="width:15%">${[3,4,5,6,7].map(()=>'<col style="width:7%">').join('')}</colgroup><thead><tr><th rowspan="2">영역</th><th rowspan="2">장기목적</th><th rowspan="2">단기목표</th><th rowspan="2">지도 상황</th><th colspan="5">평가</th></tr><tr>${[3,4,5,6,7].map(n=>`<th>${n}월</th>`).join('')}</tr></thead><tbody>${plan.domains.map(d=>(d.goals||[]).map((g,i)=>`<tr>${i===0?`<th scope="rowgroup" rowspan="${d.goals.length}">${esc(d.name)}</th><td rowspan="${d.goals.length}">${esc(d.assessmentLongGoal||'')}</td>`:''}<td>${esc(g.assessmentText||'')}</td><td>${esc(g.instructionContext||'')}</td>${[3,4,5,6,7].map(n=>`<td>${esc(g.months?.[n]?.evaluation||'')}</td>`).join('')}</tr>`).join('')).join('')}</tbody></table></section>`:'';
    return `${outputHeader()}${groups}${ds}${assessmentSheet}${custom}${added}${refs}<div id="iew-document-builder"></div>`;
  }
  function setupStageScrolling(bar){
    const nav=bar.closest('.iew-stage-nav'),arrows=nav.querySelectorAll('.iew-stage-arrow');
    const update=()=>{
      if(!nav.isConnected){stageObserver?.disconnect();return;}
      const addWidth=nav.querySelector('.iew-add-step')?.offsetWidth||0,overflow=bar.scrollWidth>nav.clientWidth-addWidth+1;
      arrows.forEach(button=>{button.hidden=!overflow;});
      arrows[0].disabled=bar.scrollLeft<=1;
      arrows[1].disabled=bar.scrollLeft+bar.clientWidth>=bar.scrollWidth-1;
    };
    bar.addEventListener('scroll',update,{passive:true});
    stageObserver=new ResizeObserver(update);stageObserver.observe(nav);stageObserver.observe(bar);update();
  }
  function sizeLongFields(){
    if(!root?.isConnected)return;
    const areas=[...root.querySelectorAll('#iew-content textarea')].filter(el=>!el.closest('.iew-three-goals')),shortInputs=[...root.querySelectorAll('#iew-content .iew-stage-grid input:not([type=hidden]):not([type=checkbox]):not([type=radio])')].filter(el=>!el.closest('[hidden]')),freeAreas=areas.filter(el=>el.matches('.iew-free-table > tbody > tr > td > textarea[data-grid-content], .iew-assessment-sheet td > textarea')||(el.closest('.iew-stage-grid td[data-stage-cell]')&&!el.closest('[hidden]')));
    freeAreas.forEach(el=>{el.style.paddingTop='';el.style.paddingBottom='';});
    areas.forEach(el=>{el.style.height='';el.style.overflowY='hidden';});shortInputs.forEach(el=>{el.style.height='';});
    const rows=new Map();
    areas.forEach(el=>{
      const field=el.parentElement,grid=field.parentElement;
      const key=grid?.classList.contains('iep-two-col')?grid:null;
      const row=key?Math.round(field.getBoundingClientRect().top):0;
      if(!rows.has(key||el))rows.set(key||el,new Map());
      const groups=rows.get(key||el);if(!groups.has(row))groups.set(row,[]);groups.get(row).push(el);
    });
    rows.forEach(groups=>groups.forEach(group=>{
      const limit=group[0].closest('.iew-personal-fields,.iew-free-table')?Infinity:280;
      const height=Math.min(limit,Math.max(...group.map(el=>Math.max(el.offsetHeight,el.scrollHeight))));
      group.forEach(el=>{el.style.height=`${height}px`;el.style.overflowY=el.scrollHeight>height?'auto':'hidden';});
    }));
    const cellSizes=freeAreas.map(el=>{const cell=el.closest('.iew-stage-grid td[data-stage-cell]')||el.parentElement,style=getComputedStyle(cell),height=cell.closest('[data-free-personal-table]')?cell.getBoundingClientRect().height-(parseFloat(style.borderTopWidth)||0)-(parseFloat(style.borderBottomWidth)||0):cell.clientHeight;return {el,height,content:el.scrollHeight,padding:parseFloat(getComputedStyle(el).paddingTop)||0};});
    cellSizes.forEach(({el,height,content,padding})=>{const extra=Math.max(0,(height-content)/2);el.style.height=`${height}px`;el.style.paddingTop=`${padding+extra}px`;el.style.paddingBottom=`${padding+extra}px`;});shortInputs.forEach(el=>{const td=el.closest('td[data-stage-cell]');if(td)el.style.height=`${td.clientHeight}px`;});
  }
  function setupPersonalResize(){
    const grid=root.querySelector('.iew-personal-fields');if(!grid)return;
    const settings=plan.formSettings?.personalTableSize||{},items=[...grid.querySelectorAll(':scope > .iep-field')];
    const apply=()=>{grid.style.setProperty('--personal-group-width',`${settings.group||110}px`);grid.style.setProperty('--personal-label-width',`${settings.label||145}px`);grid.style.setProperty('--personal-split',`${settings.split||50}%`);items.forEach(el=>{el.style.minHeight=settings.rows?.[el.dataset.builderItem]?`${settings.rows[el.dataset.builderItem]}px`:'';});};apply();
    if(!formEditing)return;
    const edge=e=>{
      const el=e.target.closest('.iep-field,.iew-personal-group');if(!el||!grid.contains(el))return null;
      const rect=el.getBoundingClientRect(),label=el.querySelector('.iew-form-label'),lr=label?.getBoundingClientRect(),gr=grid.getBoundingClientRect(),t=5;
      if(el.classList.contains('iew-personal-group')&&Math.abs(e.clientX-rect.right)<t&&innerWidth>700)return {kind:'group'};
      if(lr&&Math.abs(e.clientX-lr.right)<t&&innerWidth>700)return {kind:'label',el};
      if(lr&&!el.classList.contains('iew-personal-wide')&&Math.abs(e.clientX-rect.right)<t&&rect.right<gr.right-10&&innerWidth>700)return {kind:'split'};
      if(lr&&Math.abs(e.clientY-rect.bottom)<t)return {kind:'row',el};
      return null;
    };
    grid.addEventListener('pointermove',e=>{if(e.buttons)return;const hit=edge(e);grid.style.cursor=hit?(hit.kind==='row'?'row-resize':'col-resize'):'';grid.classList.toggle('iew-resize-row',hit?.kind==='row');grid.classList.toggle('iew-resize-col',!!hit&&hit.kind!=='row');});
    grid.addEventListener('pointerleave',()=>{grid.style.cursor='';grid.classList.remove('iew-resize-row','iew-resize-col');});
    grid.addEventListener('pointerdown',e=>{
      if(e.button!==0)return;const hit=edge(e);if(!hit)return;e.preventDefault();e.stopPropagation();
      const startX=e.clientX,startY=e.clientY,rect=grid.getBoundingClientRect(),group=grid.querySelector('.iew-personal-group').getBoundingClientRect().width;
      const initial=hit.kind==='group'?group:hit.kind==='label'?hit.el?.querySelector('.iew-form-label')?.getBoundingClientRect().width||Number(settings.label||145):hit.kind==='split'?Number(settings.split||50):hit.el.getBoundingClientRect().height;
      const row=hit.kind==='row'?items.filter(item=>Math.abs(item.getBoundingClientRect().top-hit.el.getBoundingClientRect().top)<2):[];
      let changed=false;
      const move=ev=>{const dx=ev.clientX-startX,dy=ev.clientY-startY;if(Math.abs(dx)+Math.abs(dy)<1)return;changed=true;
        if(hit.kind==='group')settings.group=Math.round(Math.max(65,Math.min(220,initial+dx)));
        else if(hit.kind==='label')settings.label=Math.round(Math.max(75,Math.min(230,initial+dx)));
        else if(hit.kind==='split')settings.split=Math.max(30,Math.min(70,initial+dx/(rect.width-group)*100));
        else{settings.rows ||= {};const height=Math.round(Math.max(50,initial+dy));row.forEach(item=>settings.rows[item.dataset.builderItem]=height);}
        apply();};
      const end=()=>{window.removeEventListener('pointermove',move);window.removeEventListener('pointerup',end);window.removeEventListener('pointercancel',end);document.body.style.cursor='';if(changed){(plan.formSettings ||= {}).personalTableSize=settings;touch();sizeLongFields();}};
      document.body.style.cursor=hit.kind==='row'?'row-resize':'col-resize';window.addEventListener('pointermove',move);window.addEventListener('pointerup',end);window.addEventListener('pointercancel',end);
    });
  }
  function setupFreeGridResize(){
    const table=root.querySelector('[data-free-personal-table]'),layout=plan.formSettings?.personalGrid;if(!table||!layout)return;
    const cols=[...table.querySelectorAll(':scope > colgroup > col')],rows=[...table.querySelectorAll(':scope > tbody > tr')];
    (layout.rowHeights||[]).forEach((height,i)=>{if(rows[i]&&height)rows[i].style.height=`${height}px`;});
    if(!formEditing)return;
    const showSelection=ids=>{personalGridSelection=ids;table.querySelectorAll('[data-grid-cell]').forEach(el=>{const selected=ids.includes(el.dataset.gridCell);el.classList.toggle('is-selected',selected);el.setAttribute('aria-selected',String(selected));});};
    const toggleSelection=id=>showSelection(personalGridSelection.includes(id)?personalGridSelection.filter(item=>item!==id):[...personalGridSelection,id]);
    let anchorCell=null,activeCell=null,blockMode=0;
    const focusCell=id=>[...table.querySelectorAll('td[data-grid-cell]')].find(el=>el.dataset.gridCell===id)?.focus({preventScroll:true});
    const range=(start,end)=>{let top=Math.min(start.row,end.row),left=Math.min(start.col,end.col),bottom=Math.max(start.row+start.rowspan-1,end.row+end.rowspan-1),right=Math.max(start.col+start.colspan-1,end.col+end.colspan-1),changed=true;while(changed){changed=false;for(const cell of layout.cells){if(cell.row<=bottom&&cell.row+cell.rowspan>top&&cell.col<=right&&cell.col+cell.colspan>left){const t=Math.min(top,cell.row),l=Math.min(left,cell.col),b=Math.max(bottom,cell.row+cell.rowspan-1),r=Math.max(right,cell.col+cell.colspan-1);if(t!==top||l!==left||b!==bottom||r!==right){top=t;left=l;bottom=b;right=r;changed=true;}}}}return layout.cells.filter(cell=>cell.row<=bottom&&cell.row+cell.rowspan>top&&cell.col<=right&&cell.col+cell.colspan>left).map(cell=>cell.id);};
    table.addEventListener('pointerdown',event=>{if(event.button!==0||event.target.closest('[data-free-col],[data-free-row],button'))return;const td=event.target.closest('td[data-grid-cell]');if(!td||!table.contains(td))return;const start=layout.cells.find(cell=>cell.id===td.dataset.gridCell);if(!start)return;personalGridActiveCellId=start.id;const ctrl=event.ctrlKey,shift=event.shiftKey;if(ctrl||shift)event.preventDefault();let moved=false;const x=event.clientX,y=event.clientY;
      const move=e=>{if(Math.hypot(e.clientX-x,e.clientY-y)<5)return;const hit=document.elementFromPoint(e.clientX,e.clientY)?.closest('td[data-grid-cell]'),end=layout.cells.find(cell=>cell.id===hit?.dataset.gridCell);if(!end||!table.contains(hit)||end.id===start.id&&!moved)return;moved=true;e.preventDefault();window.getSelection()?.removeAllRanges();anchorCell=start;activeCell=end;personalGridActiveCellId=end.id;blockMode=2;showSelection(range(start,end));};
      const end=()=>{window.removeEventListener('pointermove',move);window.removeEventListener('pointerup',end);window.removeEventListener('pointercancel',end);if(!moved){activeCell=start;if(ctrl){anchorCell=start;blockMode=1;toggleSelection(start.id);focusCell(start.id);}else if(shift&&anchorCell){blockMode=2;showSelection(range(anchorCell,start));focusCell(start.id);}else{anchorCell=start;blockMode=0;showSelection([]);}}else{window.getSelection()?.removeAllRanges();if(activeCell)focusCell(activeCell.id);}};window.addEventListener('pointermove',move,{passive:false});window.addEventListener('pointerup',end);window.addEventListener('pointercancel',end);
    });
    table.addEventListener('focusin',event=>{const td=event.target.closest('td[data-grid-cell]');if(td&&table.contains(td))personalGridActiveCellId=td.dataset.gridCell;});
    table.addEventListener('keydown',event=>{
      const target=event.target.closest('td[data-grid-cell]'),cell=layout.cells.find(item=>item.id===target?.dataset.gridCell);if(!cell)return;
      if(event.key==='Escape'&&personalGridSelection.length){event.preventDefault();event.stopPropagation();showSelection([]);blockMode=0;anchorCell=null;activeCell=cell;return;}
      if(event.key==='F5'){event.preventDefault();event.stopPropagation();if(!blockMode){anchorCell=cell;activeCell=cell;blockMode=event.shiftKey?2:1;showSelection([cell.id]);}else if(blockMode===1)blockMode=2;else if(blockMode===2){blockMode=3;showSelection(layout.cells.map(item=>item.id));}else{blockMode=1;anchorCell=cell;activeCell=cell;showSelection([cell.id]);}focusCell((activeCell||cell).id);return;}
      if(event.key==='F3'&&blockMode){event.preventDefault();blockMode=2;return;}
      if(blockMode&&(event.key==='F7'||event.key==='F8')){event.preventDefault();const current=activeCell||cell,map=personalLayoutOps.validate(layout),ids=event.key==='F8'?map[current.row]:map.map(row=>row[current.col]);showSelection([...new Set(ids)]);blockMode=2;return;}
      if(blockMode&&['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(event.key)){event.preventDefault();const current=activeCell||cell,map=personalLayoutOps.validate(layout),r=event.key==='ArrowUp'?current.row-1:event.key==='ArrowDown'?current.row+current.rowspan:current.row,c=event.key==='ArrowLeft'?current.col-1:event.key==='ArrowRight'?current.col+current.colspan:current.col;if(r<0||c<0||r>=layout.rows||c>=layout.cols)return;const next=layout.cells.find(item=>item.id===map[r][c]);if(!next)return;activeCell=next;personalGridActiveCellId=next.id;if(blockMode>=2||event.shiftKey)showSelection(range(anchorCell||cell,next));else{anchorCell=next;showSelection([next.id]);}focusCell(next.id);return;}
      if(event.target.matches('td[data-grid-cell]')&&(event.key===' '||event.key==='Enter')){event.preventDefault();anchorCell=cell;activeCell=cell;blockMode=1;toggleSelection(cell.id);}
    });
    table.addEventListener('pointerdown',event=>{const handle=event.target.closest('[data-free-col],[data-free-row]');if(!handle||event.button!==0)return;event.preventDefault();event.stopPropagation();
      const column=handle.hasAttribute('data-free-col'),index=Number(column?handle.dataset.freeCol:handle.dataset.freeRow),start=column?event.clientX:event.clientY,width=table.getBoundingClientRect().width;
      const original=column?cols.map(col=>col.getBoundingClientRect().width/width*100):rows.map(row=>row.getBoundingClientRect().height);let changed=false;
      const move=e=>{const delta=(column?e.clientX:e.clientY)-start;if(Math.abs(delta)<1)return;changed=true;if(column){const change=delta/width*100,left=Math.max(4,Math.min(original[index-1]+original[index]-4,original[index-1]+change));layout.widths=[...original];layout.widths[index-1]=left;layout.widths[index]=original[index-1]+original[index]-left;cols.forEach((col,i)=>col.style.width=`${layout.widths[i]}%`);}else{layout.rowHeights ||= [];layout.rowHeights[index]=Math.max(52,original[index]+delta);rows[index].style.height=`${layout.rowHeights[index]}px`;}};
      const end=()=>{window.removeEventListener('pointermove',move);window.removeEventListener('pointerup',end);window.removeEventListener('pointercancel',end);if(changed){touch();sizeLongFields();}};window.addEventListener('pointermove',move);window.addEventListener('pointerup',end);window.addEventListener('pointercancel',end);
    });
  }
  // Store table geometry separately from field values so existing IEP and AI bindings remain intact.
  let stageGridSelection=[],stageGridActive=null,stageGridKey=null;
  const stageGridSections=['monthly','related','placement','services','meeting','current','plan','assessment'];
  const stageGridSlot=(refs,observationId=null,step=section)=>school()?'plan':refs.some(ref=>ref.startsWith('observation:'))?`${domainId}:${goalId}:obs:${observationId||observationState(activeGoal()).selected}`:refs.some(ref=>ref.startsWith('month:'))?`${domainId}:${goalId}:${month}`:refs.some(ref=>ref.startsWith('goal:'))?`${domainId}:${goalId}`:refs.some(ref=>ref.startsWith('domain:'))?`${domainId}`:['current','plan','assessment'].includes(step)?`${domainId}`:'plan';
  // Rearrange only the original untouched header pattern; preserve edited cells and values.
  function uniformStageGrid(layout){
    if(!layout||layout.cols!==4||layout.rows<2||!Array.isArray(layout.cells))return false;
    const refs=layout.contextRefs||layout.knownRefs||[],two=[['domain:strength','domain:needs'],['goal:text','goal:criterion'],['domain:nuri','domain:longGoal'],['support:integrationType','support:integrationTime'],['goal:evaluation','goal:criterion']],four=[['support:therapy','support:therapyProvider','support:therapySchedule','support:therapyMethod'],['month:goal','month:plan','month:evaluation','month:status']];
    const matches=options=>options.find(group=>group.every((ref,i)=>refs[i]===ref));const group=matches(four)||matches(two);if(!group)return false;const count=group.length,span=4/count;
    const cells=[];for(let i=0;i<count;i++){const ref=group[i],header=layout.cells.find(cell=>cell.kind==='label'&&cell.ref===ref),value=layout.cells.find(cell=>cell.kind==='value'&&cell.ref===ref);if(!header||!value||header.merged||value.merged||header.row!==0||value.row!==1||header.col!==i*span||value.col!==i*span||header.rowspan!==1||value.rowspan!==1||header.colspan!==span||value.colspan!==span)return false;cells.push(header,value);}
    if(layout.cells.some(cell=>cell.row<2&&!cells.includes(cell)))return false;
    const copy=structuredClone(layout),find=(kind,ref)=>copy.cells.find(cell=>cell.kind===kind&&cell.ref===ref);
    for(let i=0;i<count;i++){const row=Math.floor(i/2),col=(i%2)*2,header=find('label',group[i]),value=find('value',group[i]);Object.assign(header,{row,col,colspan:1});Object.assign(value,{row,col:col+1,colspan:1});}
    if(count===2){const shift=cell=>{if(cell.row>=2)cell.row--;if(cell.merged)cell.merged.forEach(shift);};copy.cells.filter(cell=>!cells.some(original=>original.id===cell.id)).forEach(shift);copy.rows--;}
    if(Array.isArray(copy.rowHeights)){const [first=0,second=0,...rest]=copy.rowHeights,height=Math.max(first||0,second||0);copy.rowHeights=count===2?[height,...rest]:[height,height,...rest];}
    if(count===4&&Array.isArray(copy.widths)&&copy.widths.every(width=>width===25))copy.widths=[16,34,16,34];
    try{personalLayoutOps.validate(copy);}catch{return false;}Object.assign(layout,copy);return true;
  }
  function cleanGoalGrid(layout){
    const removed=new Set(['goal:instructionContext','goal:activity']);
    if(!layout.cells.some(cell=>personalLayoutOps.parts(cell).some(part=>removed.has(part.ref))))return layout;
    const old=['goal:text','goal:criterion','goal:instructionContext','goal:evaluation','goal:activity','goal:method'];
    const standard=layout.rows===3&&layout.cols===4&&layout.cells.length===12&&layout.cells.every(cell=>!cell.merged&&cell.rowspan===1&&cell.colspan===1&&old[cell.row*2+Math.floor(cell.col/2)]===cell.ref&&cell.kind===(cell.col%2?'value':'label'));
    if(standard){const next=stageGridInitial(['goal:text','goal:criterion','goal:evaluation','goal:method']);next.widths=layout.widths;next.rowHeights=layout.rowHeights?.slice(0,2);next.archived=[...(layout.archived||[]),...layout.cells.filter(cell=>removed.has(cell.ref))];return next;}
    const next=structuredClone(layout);for(const cell of next.cells){const parts=personalLayoutOps.parts(cell),keep=parts.filter(part=>!removed.has(part.ref));if(keep.length===parts.length)continue;if(!keep.length){cell.kind='blank';cell.ref=undefined;cell.merged=undefined;cell.id=`removed:${cell.id}`;}else cell.merged=keep;}
    next.knownRefs=(next.knownRefs||[]).filter(ref=>!removed.has(ref));next.contextRefs=(next.contextRefs||[]).filter(ref=>!removed.has(ref));return next;
  }
  function stageGridInitial(refs){
    if(['support:therapyGroup','support:therapy','support:therapyMethod','support:therapyProvider','support:therapySchedule','support:therapyDay','support:therapy2','support:therapyMethod2','support:therapyProvider2','support:therapySchedule2','support:therapyDay2'].every((ref,i)=>refs[i]===ref)){
      const cells=[{id:'label:support:therapyGroup',kind:'label',ref:'support:therapyGroup',row:0,col:0,rowspan:3,colspan:1}];
      for(let i=0;i<5;i++){const ref=refs[i+1],second=refs[i+6];cells.push({id:`label:${ref}`,kind:'label',ref,row:0,col:i+1,rowspan:1,colspan:1},{id:`value:${ref}`,kind:'value',ref,row:1,col:i+1,rowspan:1,colspan:1},{id:`value:${second}`,kind:'value',ref:second,row:2,col:i+1,rowspan:1,colspan:1});}
      for(let i=11;i<refs.length;i++){const ref=refs[i],row=i-8;cells.push({id:`label:${ref}`,kind:'label',ref,row,col:0,rowspan:1,colspan:1},{id:`value:${ref}`,kind:'value',ref,row,col:1,rowspan:1,colspan:5});}
      const grid={rows:Math.max(3,refs.length-8),cols:6,cells,knownRefs:[...refs],contextRefs:[...refs],widths:[16,12,20,20,16,16]};personalLayoutOps.validate(grid);return grid;
    }
    const cells=[];let row=0;
    const wide=refs[0]==='domain:strength'&&refs[1]==='domain:needs'?new Set(refs):refs[0]==='goal:text'?new Set(['goal:text']):new Set();
    for(let i=0;i<refs.length;){if(wide.has(refs[i])){const ref=refs[i++];cells.push({id:`label:${ref}`,kind:'label',ref,row,col:0,rowspan:1,colspan:1},{id:`value:${ref}`,kind:'value',ref,row,col:1,rowspan:1,colspan:3});row++;continue;}

      for(let j=0;j<2&&i+j<refs.length;j++){
        const ref=refs[i+j],col=j*2,last=i+j===refs.length-1&&j===0;
        cells.push({id:`label:${ref}`,kind:'label',ref,row,col,rowspan:1,colspan:1},{id:`value:${ref}`,kind:'value',ref,row,col:col+1,rowspan:1,colspan:last?3:1});
      }row++;i+=2;
    }
    const grid={rows:row,cols:4,cells,knownRefs:[...refs],contextRefs:[...refs],widths:[16,34,16,34]};personalLayoutOps.validate(grid);return grid;
  }
  function migrateRequestedStageGrid(key,layout,refs){
    if(!['current|builtin:current:main|0','plan|builtin:plan:main|0','plan|builtin:plan:plan:단기목표|0','placement|builtin:placement:main|0','services|builtin:services:main|0'].includes(key)||!layout||layout.cols!==4||!Array.isArray(layout.cells))return layout;
    const oldRefs=layout.contextRefs||layout.knownRefs||[], allowed={ 'current|builtin:current:main|0':['domain:strength','domain:needs','domain:educationalContent'], 'plan|builtin:plan:main|0':['domain:longGoal','domain:nuri'], 'plan|builtin:plan:plan:단기목표|0':['goal:text','goal:criterion','goal:evaluation','goal:method'], 'placement|builtin:placement:main|0':['support:integrationType','support:integrationTime','support:special','support:integrated','support:specialTeacher','support:integratedTeacher','support:dailySchedule','support:participationSupport','support:instructionAdaptation','support:safetySupport'], 'services|builtin:services:main|0':['support:therapy','support:therapyProvider','support:therapySchedule','support:therapyMethod','support:afterSchool','support:transport','support:personnel','support:assistive','support:family','support:servicePeriod','support:serviceNotes']}[key];
    if(!oldRefs.length||oldRefs.some(ref=>!allowed.includes(ref))||layout.cells.some(c=>c.merged||!['label','value'].includes(c.kind)||c.rowspan!==1))return layout;
    const old=[];for(let i=0;i<oldRefs.length;i++){const ref=oldRefs[i],row=Math.floor(i/2),col=(i%2)*2,last=i===oldRefs.length-1&&oldRefs.length%2===1;old.push({kind:'label',ref,row,col,colspan:1},{kind:'value',ref,row,col:col+1,colspan:last?3:1});}
    if(layout.cells.length!==old.length||!old.every(x=>layout.cells.some(c=>c.kind===x.kind&&c.ref===x.ref&&c.row===x.row&&c.col===x.col&&c.colspan===x.colspan)))return layout;
    if(JSON.stringify(oldRefs)===JSON.stringify(refs)&&!['current|builtin:current:main|0','plan|builtin:plan:plan:단기목표|0'].includes(key))return layout;
    const next=stageGridInitial(refs);if(next.cols===4&&layout.widths?.length===4)next.widths=[...layout.widths];next.archived=[...(layout.archived||[]),...layout.cells];return next;
  }
  function stageGridAppendNew(grid,refs){
    const fresh=refs.filter(ref=>!grid.knownRefs.includes(ref));
    for(const ref of fresh){const row=grid.rows++;grid.cells.push({id:`label:${ref}`,kind:'label',ref,row,col:0,rowspan:1,colspan:1},{id:`value:${ref}`,kind:'value',ref,row,col:1,rowspan:1,colspan:grid.cols-1});grid.knownRefs.push(ref);(grid.contextRefs ||= []).push(ref);}
    personalLayoutOps.validate(grid);
  }
  function stageGridValues(key,slot){const slots=((plan.stageGridValues ||= {})[key] ||= {});if(!slots[slot]&&slot!=='plan'&&!slot.includes(':')&&['current','plan','assessment'].includes(key.split('|')[0])&&slots.plan)slots[slot]={...slots.plan};if(!slots[slot]&&slot.includes(':obs:')){const [prefix,id]=slot.split(':obs:'),legacy=Object.keys(slots).find(value=>value.startsWith(`${prefix}:`)&&value.endsWith(`:${id}`));if(legacy)slots[slot]={...slots[legacy]};}return slots[slot] ||= {};}
  function ensureStageObservation(){const g=activeGoal(),state=observationState(g),draft=state.drafts.find(item=>item.id===state.selected);if(!draft)return;const position=state.order.indexOf(draft.id),savedBefore=state.order.slice(0,position).filter(id=>g.observations.some(item=>item.id===id)).length;g.observations.splice(savedBefore,0,draft);state.drafts=state.drafts.filter(item=>item!==draft);const remove=$$('[data-iew-action="remove-observation"]').find(button=>button.dataset.iewId===draft.id);if(remove)remove.hidden=false;}
  function decorateStageTables(targetHost=null){
    if(!stageGridSections.includes(section))return;
    const specs=school()&&schoolSteps.includes(section)?new Map(schoolCards(section).map(item=>[item.id,item])):null;
    const host=targetHost||$('#iew-content');if(!host)return;
    if(formEditing&&!targetHost){const toolbar=document.createElement('div');toolbar.className='iew-stage-grid-toolbar';toolbar.innerHTML=`${[['merge','셀 합치기'],['split','셀 나누기'],['row-add','줄 추가'],['col-add','칸 추가'],['row-delete','줄 삭제'],['col-delete','칸 삭제']].map(([key,label])=>`<button type="button" class="button secondary" data-iew-action="stage-grid-${key}">${label}</button>`).join('')}${cellFillMenu()}<span>Ctrl+클릭·드래그로 선택</span><button type="button" class="button primary iew-stage-grid-complete" data-iew-action="toggle-form-edit">완료</button>${templateEditActions()}`;host.prepend(toolbar);}
    for(const card of host.querySelectorAll('.iep-card[data-builder-section]')){
      const grids=[...card.querySelectorAll('.iep-two-col')];
      grids.forEach((grid,gridIndex)=>{
        if(grid.closest('.iew-free-card'))return;
        const spec=specs?.get(card.dataset.schoolId)?.tables[gridIndex];
        const owner=card.dataset.iewOwner||section,rawKey=spec?.key||`${owner}|${card.dataset.builderSection}|${gridIndex}`,key=owner==='assessment'&&/^assessment\|builtin:assessment:assessment:월별 계획과 평가(?: · 목표 \d+)?\|0$/.test(rawKey)?stageMonthlyGridKey(activeDomain(),activeGoal()):rawKey,saved=plan.formSettings?.stageGrids?.[key];
        const items=[...grid.children].filter(el=>el.matches('.field,.iew-observation-field')&&el.querySelector('textarea[data-iew-scope],input[data-iew-scope],select[data-iew-scope]'));
        if(!items.length&&!saved)return;
        const data=new Map();
        for(const item of items){const input=item.querySelector('textarea[data-iew-scope],input[data-iew-scope],select[data-iew-scope]'),header=item.querySelector('.iew-form-label');if(!input||!header)continue;const ref=`${input.dataset.iewScope}:${input.dataset.iewKey}`;if(data.has(ref))continue;const title=header.querySelector('label')?.textContent.trim()||ref;if(!input.hasAttribute('aria-label'))input.setAttribute('aria-label',title);header.querySelectorAll('[data-builder-drag="field"]').forEach(el=>el.remove());if(formEditing&&input.dataset.iewScope!=='builder')header.querySelectorAll('[data-iew-action="edit-field"]').forEach(el=>el.remove());if(formEditing){const label=header.querySelector('label');if(label){const text=document.createElement('span');text.textContent=title;text.contentEditable='true';text.setAttribute('role','textbox');text.setAttribute('aria-label',`${title} 항목명`);text.dataset.personalTitleScope=input.dataset.iewScope;text.dataset.personalTitleKey=input.dataset.iewKey;label.classList.add('sr-only');label.after(text);}}data.set(ref,{item,input,header,title});header.remove();}
        for(const {input} of data.values())if(input.tagName==='TEXTAREA')input.rows=key==='plan|builtin:plan:plan:단기목표|0'?3:1;
        const refs=[...data.keys()];if(!refs.length&&!saved)return;
        let layout=saved&&!spec?.upgrade?migrateRequestedStageGrid(key,saved,refs):spec?.layout||stageGridInitial(refs);if(saved&&layout!==saved){plan.formSettings.stageGrids[key]=layout;touch();}if(saved&&['placement|builtin:placement:main|0','services|builtin:services:main|0'].includes(key)&&JSON.stringify(layout.widths)==='[18,32,18,32]'){layout.widths=[16,34,16,34];touch();}
        if(saved&&key==='plan|builtin:plan:main|0'&&layout.cols===4&&layout.rows===1&&layout.cells.length===4){const expected=[['label','domain:nuri',0],['value','domain:nuri',1],['label','domain:longGoal',2],['value','domain:longGoal',3]],cells=expected.map(([kind,ref,col])=>layout.cells.find(cell=>cell.kind===kind&&cell.ref===ref&&cell.row===0&&cell.col===col&&cell.rowspan===1&&cell.colspan===1&&!cell.merged));if(cells.every(Boolean)){cells[0].col=2;cells[1].col=3;cells[2].col=0;cells[3].col=1;touch();}}
        if(saved||spec){layout.knownRefs ||= [...new Set([...layout.cells,...(layout.archived||[])].flatMap(personalLayoutOps.parts).map(p=>p.ref).filter(Boolean))];stageGridAppendNew(layout,refs);}
        if(!saved&&formEditing){((plan.formSettings ||= {}).stageGrids ||= {})[key]=layout;if(!library)touch();}
        for(const cell of layout.cells)for(const part of personalLayoutOps.parts(cell))if(part.ref&&data.has(part.ref)&&!part.label)part.label=data.get(part.ref).title;
        layout.contextRefs ||= [...refs];const observationId=[...data.values()].find(value=>value.input.dataset.iewObservation)?.input.dataset.iewObservation,slot=stageGridSlot(layout.contextRefs,observationId),values=stageGridValues(key,slot),map=personalLayoutOps.validate(layout),cells=new Map(layout.cells.map(c=>[c.id,c]));
        const table=document.createElement('table');table.className='iew-free-table iew-stage-grid';table.dataset.stageGrid=key;table.dataset.stageSlot=slot;const columns=document.createElement('colgroup');for(const width of (layout.widths?.length===layout.cols?layout.widths:Array(layout.cols).fill(100/layout.cols))){const col=document.createElement('col');col.style.width=`${width}%`;columns.append(col);}table.append(columns);const body=document.createElement('tbody');table.append(body);
        for(let row=0;row<layout.rows;row++){const tr=document.createElement('tr');if(layout.rowHeights?.[row])tr.style.height=`${layout.rowHeights[row]}px`;body.append(tr);for(let col=0;col<layout.cols;col++){const cell=cells.get(map[row][col]);if(cell.row!==row||cell.col!==col)continue;const td=document.createElement('td');td.rowSpan=cell.rowspan;td.colSpan=cell.colspan;td.dataset.stageCell=cell.id;if(cell.fill)td.dataset.cellFill=cell.fill;if(formEditing)td.tabIndex=0;const parts=personalLayoutOps.parts(cell);if(parts.every(part=>part.kind==='label'))td.classList.add('iew-free-heading');if(stageGridKey===key&&stageGridSelection.includes(cell.id))td.classList.add('is-selected');
          const inner=document.createElement('div');inner.className='iew-stage-grid-parts';td.append(inner);
          const canCombine=parts.length>1&&!parts.some(p=>data.get(p.ref)?.input?.readOnly)&&parts.every(part=>part.kind==='blank'||part.kind==='label'||(data.get(part.ref)?.input?.matches('textarea,input[type="text"]')&&!data.get(part.ref)?.item?.querySelector('.iew-builder-composite,.iew-builder-choice,.iew-personal-custom-table')));
          if(canCombine){
            const read=part=>part.kind==='blank'?String(values[part.id]||''):part.kind==='label'?String(data.get(part.ref)?.header.querySelector('[data-personal-title-key]')?.textContent??data.get(part.ref)?.title??''):String(data.get(part.ref)?.input?.value||'');
            const activeParts=()=>{const present=parts.filter(part=>String(read(part)).trim());return present.length?present:[parts[0]];};
            const text=document.createElement('textarea');text.rows=1;text.value=activeParts().map(read).join(' ');text.dataset.stageMergedControl='';text.setAttribute('aria-label','합친 셀');inner.append(text);const hidden=document.createElement('div');hidden.hidden=true;hidden.dataset.stageMergedHidden='';td.append(hidden);
            for(const part of parts){const source=data.get(part.ref);if(!source)continue;if(part.kind==='label')hidden.append(source.header);else if(part.kind==='value')hidden.append(source.item);}
            text.addEventListener('input',()=>{const editable=activeParts(),before=editable.map(read).join(' '),after=text.value;let start=0;while(start<before.length&&start<after.length&&before[start]===after[start])start++;let suffix=0;while(suffix<before.length-start&&suffix<after.length-start&&before[before.length-1-suffix]===after[after.length-1-suffix])suffix++;const end=before.length-suffix,inserted=after.slice(start,after.length-suffix);let offset=0,target=-1;for(let i=0;i<editable.length;i++){const finish=offset+read(editable[i]).length;if(start>=offset&&end<=finish){target=i;break;}offset=finish+1;}if(target<0){text.value=before;toast('여러 항목의 경계를 함께 수정하려면 셀을 먼저 나눠 주세요.');return;}const part=editable[target],updated=read(part).slice(0,start-offset)+inserted+read(part).slice(end-offset);if(part.kind==='blank'){if(updated.trim()&&refs.some(ref=>ref.startsWith('observation:')))ensureStageObservation();values[part.id]=updated;touch();}else if(part.kind==='label'){const source=data.get(part.ref),[scope,...rest]=part.ref.split(':'),fieldKey=rest.join(':'),settings=(plan.formSettings.fields ||= {});settings[part.ref]={...settings[part.ref],title:updated};source.title=updated;const visible=source.header.querySelector('[data-personal-title-key]')||source.header.querySelector('label');if(visible)visible.textContent=updated;touch();}else{const input=data.get(part.ref).input;input.value=updated;input.dispatchEvent(new Event('input',{bubbles:true}));}});
            hidden.addEventListener('input',event=>{if(event.target!==text&&document.activeElement!==text)text.value=activeParts().map(read).join(' ');});
          }else for(const part of parts){const source=data.get(part.ref);if(part.kind==='blank'){const text=document.createElement('textarea');text.rows=1;text.value=values[part.id]||'';text.dataset.stageBlank=part.id;text.setAttribute('aria-label','빈 셀');inner.append(text);}else if(source){if(part.kind==='label')inner.append(source.header);else inner.append(source.item);}}
          if(formEditing){if(cell.col+cell.colspan<layout.cols){const h=document.createElement('span');h.className='iew-free-resize-col';h.dataset.stageCol=String(cell.col+cell.colspan);td.append(h);}const h=document.createElement('span');h.className='iew-free-resize-row';h.dataset.stageRow=String(cell.row+cell.rowspan-1);td.append(h);}
          tr.append(td);
        }}
        if(section==='plan'&&key==='plan|builtin:plan:plan:단기목표|0'&&!formEditing){
          const target=table.querySelector('[data-stage-cell="value:goal:text"] .iew-stage-grid-parts');
          const domain=activeDomain();
          if(target&&domain){
            const existing=target.querySelector('[data-iew-scope="goal"][data-iew-key="text"]');
            if(existing){const list=document.createElement('div');list.className='iew-three-goals';
              for(let i=0;i<Math.max(3,domain.goals.length);i++){const input=document.createElement('textarea');input.rows=1;input.maxLength=2400;input.value=domain.goals[i]?goalWithSupport(domain.goals[i]):'';input.dataset.planGoalDomain=domain.id;input.dataset.planGoalIndex=String(i);input.setAttribute('aria-label',`${domain.name} 단기목표 ${i+1}`);list.append(input);}
              target.replaceChildren(list);
            }
          }
        }
        grid.replaceWith(table);
        const joined=school()&&schoolSteps.includes(section);
        for(const target of joined?[...body.rows]:[table])target.addEventListener('input',event=>{const blank=event.target.closest('[data-stage-blank]');if(blank){if(blank.value.trim()&&refs.some(ref=>ref.startsWith('observation:')))ensureStageObservation();values[blank.dataset.stageBlank]=blank.value;touch();}});
        if(formEditing&&!joined)setupStageGrid(table,key,layout);
      });
    }
  }
  function setupStageGrid(table,key,layout,group=null){
    const targets=group?.rows||[table];
    const listen=(type,handler)=>targets.forEach(el=>el.addEventListener(type,handler));
    const belongs=cell=>group?targets.includes(cell.closest('tr')):cell.closest('table')===table;
    const gridCells=()=>targets.flatMap(el=>[...el.querySelectorAll('[data-stage-cell]')]);
    const select=ids=>{stageGridKey=key;stageGridSelection=ids;for(const other of root.querySelectorAll('.iew-stage-grid [data-stage-cell]'))other.classList.toggle('is-selected',belongs(other)&&ids.includes(other.dataset.stageCell));};
    const range=(a,b)=>{let top=Math.min(a.row,b.row),left=Math.min(a.col,b.col),bottom=Math.max(a.row+a.rowspan-1,b.row+b.rowspan-1),right=Math.max(a.col+a.colspan-1,b.col+b.colspan-1),changed=true;while(changed){changed=false;for(const c of layout.cells)if(c.row<=bottom&&c.row+c.rowspan>top&&c.col<=right&&c.col+c.colspan>left){const next=[Math.min(top,c.row),Math.min(left,c.col),Math.max(bottom,c.row+c.rowspan-1),Math.max(right,c.col+c.colspan-1)];if(next[0]!==top||next[1]!==left||next[2]!==bottom||next[3]!==right){[top,left,bottom,right]=next;changed=true;}}}return layout.cells.filter(c=>c.row<=bottom&&c.row+c.rowspan>top&&c.col<=right&&c.col+c.colspan>left).map(c=>c.id);};
    let anchor=null;
    listen('pointerdown',event=>{if(event.button!==0||event.target.closest('[data-stage-col],[data-stage-row],button'))return;const td=event.target.closest('[data-stage-cell]'),start=layout.cells.find(c=>c.id===td?.dataset.stageCell);if(!start)return;if(stageGridKey!==key){stageGridSelection=[];anchor=null;}stageGridKey=key;stageGridActive=start.id;const x=event.clientX,y=event.clientY,ctrl=event.ctrlKey,shift=event.shiftKey;if(ctrl||shift)event.preventDefault();let moved=false;const move=e=>{if(Math.hypot(e.clientX-x,e.clientY-y)<5)return;const hit=document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-stage-cell]'),end=layout.cells.find(c=>c.id===hit?.dataset.stageCell);if(!end||!belongs(hit)||(end.id===start.id&&!moved))return;moved=true;e.preventDefault();window.getSelection()?.removeAllRanges();stageGridActive=end.id;anchor=start;select(range(start,end));};const end=()=>{window.removeEventListener('pointermove',move);window.removeEventListener('pointerup',end);window.removeEventListener('pointercancel',end);if(!moved){if(ctrl){anchor=start;select(stageGridSelection.includes(start.id)?stageGridSelection.filter(id=>id!==start.id):[...stageGridSelection,start.id]);td.focus({preventScroll:true});}else if(shift&&anchor){select(range(anchor,start));td.focus({preventScroll:true});}else{anchor=start;select([]);}}else{window.getSelection()?.removeAllRanges();[...gridCells()].find(el=>el.dataset.stageCell===stageGridActive)?.focus({preventScroll:true});}};window.addEventListener('pointermove',move,{passive:false});window.addEventListener('pointerup',end);window.addEventListener('pointercancel',end);});
    listen('focusin',event=>{const td=event.target.closest('[data-stage-cell]');if(td){stageGridKey=key;stageGridActive=td.dataset.stageCell;}});
    let blockMode=0,activeCell=null;
    listen('keydown',event=>{const td=event.target.closest('[data-stage-cell]'),cell=layout.cells.find(item=>item.id===td?.dataset.stageCell);if(!cell)return;const focus=id=>[...gridCells()].find(el=>el.dataset.stageCell===id)?.focus({preventScroll:true});
      if(event.key==='Escape'&&stageGridSelection.length){event.preventDefault();event.stopPropagation();select([]);blockMode=0;anchor=null;return;}
      if(event.key==='F5'){event.preventDefault();event.stopPropagation();if(!blockMode){anchor=cell;activeCell=cell;blockMode=event.shiftKey?2:1;select([cell.id]);}else if(blockMode===1)blockMode=2;else if(blockMode===2){blockMode=3;select(layout.cells.map(item=>item.id));}else{blockMode=1;anchor=cell;activeCell=cell;select([cell.id]);}focus((activeCell||cell).id);return;}
      if(event.key==='F3'&&blockMode){event.preventDefault();blockMode=2;return;}
      if(blockMode&&(event.key==='F7'||event.key==='F8')){event.preventDefault();const current=activeCell||cell,map=personalLayoutOps.validate(layout),ids=event.key==='F8'?map[current.row]:map.map(row=>row[current.col]);select([...new Set(ids)]);blockMode=2;return;}
      if(blockMode&&['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(event.key)){event.preventDefault();const current=activeCell||cell,map=personalLayoutOps.validate(layout),r=event.key==='ArrowUp'?current.row-1:event.key==='ArrowDown'?current.row+current.rowspan:current.row,c=event.key==='ArrowLeft'?current.col-1:event.key==='ArrowRight'?current.col+current.colspan:current.col;if(r<0||c<0||r>=layout.rows||c>=layout.cols)return;const next=layout.cells.find(item=>item.id===map[r][c]);if(!next)return;activeCell=next;stageGridActive=next.id;if(blockMode>=2||event.shiftKey)select(range(anchor||cell,next));else{anchor=next;select([next.id]);}focus(next.id);return;}
      if(event.target.matches('[data-stage-cell]')&&(event.key===' '||event.key==='Enter')){event.preventDefault();anchor=cell;activeCell=cell;blockMode=1;select(stageGridSelection.includes(cell.id)?stageGridSelection.filter(id=>id!==cell.id):[...stageGridSelection,cell.id]);}
    });
    listen('pointerdown',event=>{const h=event.target.closest('[data-stage-col],[data-stage-row]');if(!h||event.button!==0)return;event.preventDefault();event.stopPropagation();const column=h.hasAttribute('data-stage-col'),index=Number(column?h.dataset.stageCol:h.dataset.stageRow),start=column?event.clientX:event.clientY,cols=group?.cols||[...table.querySelectorAll('col')],rows=group?.rows||[...table.querySelectorAll('tbody>tr')],width=table.getBoundingClientRect().width*(group?1-group.sideWidth/100:1),original=column?cols.map(el=>group?parseFloat(el.style.width):el.getBoundingClientRect().width/width*100):rows.map(el=>el.getBoundingClientRect().height);let changed=false;const move=e=>{const delta=(column?e.clientX:e.clientY)-start;if(Math.abs(delta)<1)return;changed=true;if(column){const left=Math.max(4,Math.min(original[index-1]+original[index]-4,original[index-1]+delta/width*100));layout.widths=[...original];layout.widths[index-1]=left;layout.widths[index]=original[index-1]+original[index]-left;cols.forEach((el,i)=>el.style.width=`${layout.widths[i]}%`);group?.align();}else{layout.rowHeights ||= [];layout.rowHeights[index]=Math.max(52,original[index]+delta);rows[index].style.height=`${layout.rowHeights[index]}px`;}};const end=()=>{window.removeEventListener('pointermove',move);window.removeEventListener('pointerup',end);if(changed){touch();sizeLongFields();}};window.addEventListener('pointermove',move);window.addEventListener('pointerup',end);});
  }
  let gridRequest=null;
  function insertGridCount(layout,axis,position,count){let next=layout;for(let i=0;i<count;i++)next=personalLayoutOps.insert(next,axis,position+i,uid);if(axis==='row'&&Array.isArray(next.rowHeights))next.rowHeights.splice(position,0,...Array(count).fill(0));if(axis==='col'&&Array.isArray(next.widths)){const before=Math.max(0,position-1),width=next.widths[before]/(count+1);next.widths[before]=width;next.widths.splice(position,0,...Array(count).fill(width));}return next;}
  function askGridCount(button,action){const personal=action.startsWith('personal-'),layout=personal?plan.formSettings?.personalGrid:plan.formSettings?.stageGrids?.[stageGridKey],ids=personal?personalGridSelection:stageGridSelection,selected=layout?.cells.filter(cell=>ids.includes(cell.id))||[],split=action.endsWith('-split');if(!selected.length){toast('먼저 편집할 셀을 선택해 주세요.');return;}if(split&&selected.length!==1){toast('나눌 셀 하나를 선택해 주세요.');return;}
   const countField=(id,label,max,value)=>`<label><span>${label}</span><div class="iew-grid-count-control"><input id="${id}" type="number" min="1" max="${max}" step="1" value="${value}"></div></label>`;
   const isRow=action.endsWith('-row-add'),title=split?'셀 나누기':isRow?'줄 추가':'칸 추가',fields=split?countField('iew-grid-rows','줄 수',10,1)+countField('iew-grid-cols','칸 수',10,2):countField('iew-grid-count',isRow?'추가할 줄 수':'추가할 칸 수',20,1);
   dialog(title,`<div class="mockup-dialog-fields iew-grid-count-dialog">${fields}</div>`,split?'나누기':'추가',()=>{const number=id=>Number(document.getElementById(id)?.value);gridRequest=split?{rows:number('iew-grid-rows'),cols:number('iew-grid-cols')}:{count:number('iew-grid-count')};try{click({target:button});}finally{gridRequest=null;}});
   const modal=document.getElementById('mockup-dialog'),inputs=[...modal.querySelectorAll('.iew-grid-count-dialog input')],confirm=modal.querySelector('[data-action="confirm-dialog"]'),valid=()=>{const nums=inputs.map(input=>Number(input.value));confirm.disabled=inputs.some((input,i)=>!input.value||!Number.isInteger(nums[i])||nums[i]<1||nums[i]>Number(input.max))||(split&&nums[0]===1&&nums[1]===1);};inputs.forEach(input=>input.addEventListener('input',valid));valid();inputs[0]?.select();
  }
  function stageGridAction(action){
    const layout=plan.formSettings?.stageGrids?.[stageGridKey],selected=layout?.cells.filter(c=>stageGridSelection.includes(c.id))||[];if(!layout||!selected.length){toast('먼저 편집할 셀을 선택해 주세요.');return;}
    const first=selected[0];let next;try{
      if(action==='merge'){if(selected.length<2){toast('합칠 셀을 두 개 이상 선택해 주세요.');return;}const top=Math.min(...selected.map(c=>c.row)),left=Math.min(...selected.map(c=>c.col)),bottom=Math.max(...selected.map(c=>c.row+c.rowspan-1)),right=Math.max(...selected.map(c=>c.col+c.colspan-1)),inside=layout.cells.filter(c=>c.row<=bottom&&c.row+c.rowspan>top&&c.col<=right&&c.col+c.colspan>left);if(inside.some(c=>!stageGridSelection.includes(c.id))){toast('이어진 직사각형 셀을 모두 선택해 주세요.');return;}next=personalLayoutOps.merge(layout,top,left,bottom,right);}
      else if(action==='split'){if(selected.length!==1){toast('나눌 셀 하나를 선택해 주세요.');return;}next=personalLayoutOps.divide(layout,first.id,gridRequest.rows,gridRequest.cols,uid);}
      else if(action==='row-add')next=insertGridCount(layout,'row',first.row+first.rowspan,gridRequest.count);
      else if(action==='col-add')next=insertGridCount(layout,'col',first.col+first.colspan,gridRequest.count);
      else if(action==='row-delete'||action==='col-delete'){const axis=action==='row-delete'?'row':'col',position=axis==='row'?first.row:first.col;next=personalLayoutOps.remove(layout,axis,position);dialog(axis==='row'?'줄을 삭제할까요?':'칸을 삭제할까요?','<p>선택한 줄이나 칸은 화면에서 제외돼요. 기존 입력값은 보관돼요.</p>','삭제',()=>{if(axis==='row'&&Array.isArray(next.rowHeights))next.rowHeights.splice(position,1);if(axis==='col'&&Array.isArray(next.widths)){const removed=next.widths.splice(position,1)[0]||0;if(next.widths.length)next.widths[Math.min(position,next.widths.length-1)]+=removed;}plan.formSettings.stageGrids[stageGridKey]=next;stageGridSelection=[];touch();shell();},true);return;}else return;
    }catch(error){toast(error.message.includes('경계')?error.message:'선택한 셀은 이 작업을 할 수 없어요.');return;}
    plan.formSettings.stageGrids[stageGridKey]=next;stageGridSelection=[];touch();shell();
  }

  function shell(){
    if(!root?.isConnected)return;
    if(formEditing&&section==='personal'&&!plan.formSettings?.personalGrid){(plan.formSettings ||= {}).personalGrid=personalGridInitial();personalGridSelection=[];if(!library)touch();}
    stageObserver?.disconnect();
    const availableYears=[...new Set([plan.year-1,plan.year,plan.year+1,...state.iep.semesterPlans.filter(p=>p.recipient===index).map(p=>p.year)])].sort((a,b)=>a-b);
    const previousScroll=$('.iew-tabs')?.scrollLeft||0,previousGoalScroll=$('.iew-goals')?.scrollLeft||0;
    const allSteps=orderedSteps().filter(id=>id!=='meeting'), supportSteps=['placement','services'].filter(id=>allSteps.includes(id));
    const tabIds=[...new Set(allSteps.filter(id=>id!=='document').map(id=>supportSteps.includes(id)?supportSteps[0]:id))];
    const tabs=tabIds.map(id=>[id,!school()&&supportSteps.includes(id)?'교육지원 계획':stepTitle(id)]);
    const activeSection=section==='document'?reportFrom:section==='records'?(recordsFrom==='document'?reportFrom:recordsFrom):section;
    const currentStep=tabs.findIndex(([id])=>id===activeSection||(supportSteps.includes(id)&&supportSteps.includes(activeSection)));
    const returnLabel=tabs.find(([id])=>id===recordsFrom)?.[1]||'인적사항';
    const previouslyActiveDomain=domainId;
    root.innerHTML=`${library?`<header class="care-editor-head"><button type="button" data-iew-action="toggle-form-edit">← 템플릿 목록</button><h1>IEP 템플릿 편집</h1><span role="status" data-auto-status>${library.status||'자동저장'}</span></header><div class="iep-card-heading care-editor-controls"><div class="dropdown iep-library-picker"><button class="dropdown-trigger" type="button" data-options="iep-library" data-value="${library.id}" aria-label="IEP 템플릿 선택" aria-haspopup="listbox" aria-expanded="false"><span data-template-name>${esc(library.name)}</span></button></div><button type="button" class="button secondary" data-iew-action="rename-template" aria-label="템플릿 이름 수정">수정</button></div>`:`<header class="page-header"><div class="iep-title"><h1>IEP</h1></div></header><section class="iep-card iew-toolbar"><div class="field iep-field"><span>관리대상</span><div class="dropdown"><button type="button" class="dropdown-trigger" data-options="recipients" aria-label="관리대상" aria-haspopup="listbox" aria-expanded="false"><span>${esc(state.recipients[index].name)}</span></button></div></div>${templateHeader(availableYears)}<div class="iew-save"><div class="iew-toolbar-actions"><button type="button" class="button secondary" data-action="iep-ai-open">AI 작성 도움</button><button type="button" class="button secondary iew-secondary" data-iew-action="section" data-iew-id="records">자료 연결${plan.references.length?' '+plan.references.length:''}</button></div></div></section>`}<div class="iew-stage-bar"><div class="iew-stage-nav"><button type="button" class="iew-stage-arrow" data-iew-action="scroll-steps" data-iew-direction="-1" aria-label="이전 단계 보기" hidden><svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 4 6 8l4 4"/></svg></button><div class="record-tabs iew-tabs" aria-label="IEP 단계">${tabs.map(([id,label],i)=>`<button type="button" data-iew-action="section" data-iew-id="${esc(id)}" data-iew-reached="${i<=currentStep}" aria-pressed="${i===currentStep}" ${formEditing?'draggable="true" aria-description="끌어서 순서 변경 · Alt와 방향키로 이동"':''}>${formEditing?'<span class="iew-step-handle" aria-hidden="true"><svg viewBox="0 0 16 10" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><path d="M3 3h10M3 7h10"/></svg></span>':''}${i+1}. ${esc(label)}</button>`).join('')}</div>${formEditing?'<button type="button" class="iew-add-step" data-iew-action="add-step" aria-label="단계 추가" title="단계 추가"><svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M8 3v10M3 8h10"/></svg></button>':''}<button type="button" class="iew-stage-arrow" data-iew-action="scroll-steps" data-iew-direction="1" aria-label="다음 단계 보기" hidden><svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 4l4 4-4 4"/></svg></button></div><div class="iew-stage-actions">${!library&&allSteps.includes('document')?`<button type="button" class="button secondary iew-report-button" data-iew-action="section" data-iew-id="document" aria-pressed="${section==='document'}">${section==='document'?'← 작성으로 돌아가기':'미리보기·내보내기'}</button>`:''}${formEditing&&(section==='personal'||stageGridSections.includes(section))?'':`<button type="button" class="button primary" data-iew-action="toggle-form-edit">${formEditing?'완료':'양식 편집'}</button>${formEditing?templateEditActions():''}`}</div></div><div id="iew-content" class="${stageGridSections.includes(section)?'iew-table-stage':''}">${school()&&schoolSteps.includes(section)?schoolHTML():school()&&section==='document'?schoolReport(schoolOutput):['plan','current','assessment'].includes(section)?plan.domains.map(item=>{activateDomain(item.id);return `<div class="iew-domain-block" data-workspace-domain="${esc(item.id)}"><div class="iew-domain-heading"><h2>${esc(item.name)}</h2>${formEditing?`<button type="button" class="iew-form-edit-control" data-iew-action="rename-domain" data-iew-id="${esc(item.id)}" aria-label="${esc(item.name)} 영역 이름 수정">${editIcon}</button><button type="button" class="iew-form-edit-control iew-form-delete" data-iew-action="remove-domain" data-iew-id="${esc(item.id)}" aria-label="${esc(item.name)} 영역 삭제">${deleteIcon}</button>`:''}</div>${workspaceHTML(section)}</div>`;}).join('')+(section==='current'?'<button type="button" class="button secondary iew-add-domain-bottom" data-iew-action="add-domain">영역 추가</button>':''):supportSteps.includes(section)?supportSteps.map(id=>contextFields(id)).join(''):section==='personal'?contextFields(section):section==='records'?`<button type="button" class="button tertiary iew-record-back" data-iew-action="section" data-iew-id="${recordsFrom}">← ${esc(returnLabel)}</button>${recordsHTML()}`:section==='document'?documentHTML():customStepHTML(section)}</div><div class="iew-mockup-reset"><button type="button" data-action="ai-qa-reset">토큰 초기화</button><button type="button" data-iew-action="iep-settings" ${formEditing||saving?'disabled':''}>IEP 설정</button></div>`;
    if(library){root.classList.add('care-library-iep');root.querySelector('.iew-mockup-reset')?.remove();}
    const domainBlocks=[...root.querySelectorAll('[data-workspace-domain]')];
    decorateFormHeadings();
    if(domainBlocks.length){const content=$('#iew-content');if(formEditing){const toolbar=document.createElement('div');toolbar.className='iew-stage-grid-toolbar';toolbar.innerHTML=`${[['merge','셀 합치기'],['split','셀 나누기'],['row-add','줄 추가'],['col-add','칸 추가'],['row-delete','줄 삭제'],['col-delete','칸 삭제']].map(([key,label])=>`<button type="button" class="button secondary" data-iew-action="stage-grid-${key}">${label}</button>`).join('')}${cellFillMenu()}<span>Ctrl+클릭·드래그로 선택</span><button type="button" class="button primary iew-stage-grid-complete" data-iew-action="toggle-form-edit">완료</button>${templateEditActions()}`;content.prepend(toolbar);}for(const block of domainBlocks){activateDomain(block.dataset.workspaceDomain);const host=block.querySelector('.iew-content');if(['current','plan','assessment'].includes(section)){const outer=block.querySelector('.iew-domain-heading'),title=host.querySelector(`h2[data-iew-step="${section}"]`);if(outer&&title){title.textContent=activeDomain().name;for(const button of outer.querySelectorAll('button'))title.append(' ',button);outer.remove();}}decorateBuilder(host);decorateStageTables(host);if(section==='assessment'&&!formEditing){const monthlyCard=host.querySelector('[data-builder-section="builtin:assessment:assessment:월별 계획과 평가"]'),observationCard=host.querySelector('[data-builder-section="builtin:assessment:monthly-observation"]');if(monthlyCard){const goal=activeGoal(),table=document.createElement('table');table.className='iew-free-table iew-assessment-month-summary';table.innerHTML=`<thead><tr><th>월</th><th>서술 평가</th><th>수행 및 지원 수준</th></tr></thead><tbody>${months().map(n=>`<tr><th>${n}월</th><td><textarea rows="1" maxlength="2400" aria-label="${n}월 서술 평가" data-assessment-month="${n}" data-assessment-key="evaluation">${esc(goal.months?.[n]?.evaluation||'')}</textarea></td><td><textarea rows="1" maxlength="2400" aria-label="${n}월 수행 및 지원 수준" data-assessment-month="${n}" data-assessment-key="status">${esc(goal.months?.[n]?.status||'')}</textarea></td></tr>`).join('')}</tbody>`;const title=document.createElement('div');title.className='iew-assessment-summary-title';title.textContent='월별 평가';const monthlyGroup=document.createElement('div');monthlyGroup.className='iew-assessment-month-group';monthlyGroup.append(title,table);monthlyCard.before(monthlyGroup);const details=document.createElement('details');details.className='iew-assessment-extra';details.hidden=true;const detailsDomain=domainId;details.open=assessmentDetailsOpen.has(detailsDomain);details.addEventListener('toggle',()=>{if(details.open)assessmentDetailsOpen.add(detailsDomain);else assessmentDetailsOpen.delete(detailsDomain);});details.innerHTML='<summary>월별 계획과 관찰 기록 보기</summary>';monthlyCard.before(details);details.append(monthlyCard);if(observationCard)details.append(observationCard);}}if(section==='plan'){const main=host.querySelector(':scope > [data-builder-section="builtin:plan:main"]'),goals=host.querySelector(':scope > [data-builder-section="builtin:plan:plan:단기목표"]');if(main&&goals&&main.nextElementSibling===goals){const group=document.createElement('div');group.className='iew-planning-group';main.before(group);group.append(main,goals);}}for(const el of block.querySelectorAll('[id]')){const old=el.id;el.id=`${old}-${block.dataset.workspaceDomain}`;for(const label of block.querySelectorAll('label'))if(label.htmlFor===old)label.htmlFor=el.id;}}}else{decorateBuilder();decorateStageTables();
      if(supportSteps.includes(section)){const host=$('#iew-content'),main=host.querySelector(':scope > [data-builder-section="builtin:placement:main"]'),services=host.querySelector(':scope > [data-builder-section="builtin:services:main"]');if(main&&services&&main.nextElementSibling===services){const group=document.createElement('div');group.className='iew-support-group';main.before(group);const title=main.querySelector(':scope > .iep-card-heading');if(title)group.append(title);group.append(services,main);main.classList.add('iew-support-card','iew-support-last');services.classList.add('iew-support-card','iew-support-services');const first=document.createElement('div');first.className='iew-support-label';first.textContent='통합·교육제공';main.prepend(first);const label=document.createElement('div');label.className='iew-support-label';const heading=services.querySelector(':scope > .iep-card-heading');if(heading)label.append(heading);services.prepend(label);}}
    }
    if(['current','plan','assessment'].includes(section)&&domainBlocks.length&&domainBlocks.every(block=>block.querySelector(`[data-builder-section="builtin:${section}:main"]`))){const content=$('#iew-content'),group=document.createElement('section');group.className=`iep-card iew-current-group${section==='plan'?' iew-plan-column-group':section==='assessment'?' iew-assessment-column-group':''}`;const title=stepTitle(section),number=tabs.findIndex(([id])=>id===section)+1;group.innerHTML=`<div class="iep-card-heading"><h2>${number}. ${esc(title)}${formEditing?` <button type="button" class="iew-form-edit-control" data-iew-action="edit-step" data-iew-step="${section}" data-iew-label="${esc(title)}" aria-label="${esc(title)} 제목 수정">${editIcon}</button>`:''}</h2>${formEditing?`<button type="button" class="iew-form-edit-control iew-form-delete iew-stage-delete" data-iew-action="delete-step" data-iew-step="${section}" data-iew-label="${esc(title)}" aria-label="${esc(title)} 단계 삭제">${deleteIcon}</button>`:''}</div>`;domainBlocks[0].before(group);for(const block of domainBlocks){const main=block.querySelector(`[data-builder-section="builtin:${section}:main"]`),heading=main.querySelector(':scope > .iep-card-heading'),domainTitle=heading?.querySelector('h2'),label=document.createElement('div');label.className='iew-current-label';if(domainTitle)label.append(domainTitle);if(section==='plan'){const preview=main.querySelector('.iew-current-preview');if(preview)preview.remove();const goals=block.querySelector('[data-builder-section="builtin:plan:plan:단기목표"]');if(goals&&!formEditing&&!goals.querySelector('.iew-goals'))goals.querySelector(':scope > .iep-card-heading')?.remove();}heading?.remove();block.prepend(label);group.append(block);}if(section==='assessment'&&!formEditing){for(const block of domainBlocks)block.hidden=true;group.insertAdjacentHTML('beforeend',assessmentSheetHTML());}if(section==='plan'||section==='assessment'){const wrapper=attachPreview(group,previouslyActiveDomain);if(formEditing)wrapper.insertAdjacentHTML('afterend','<button type="button" class="iew-builder-add iew-builder-add-section" data-iew-action="add-builder-section">+ 섹션 추가</button>');}else if(formEditing)group.insertAdjacentHTML('afterend','<button type="button" class="iew-builder-add iew-builder-add-section" data-iew-action="add-builder-section">+ 섹션 추가</button>');}
    if(school()&&schoolSteps.includes(section))joinSchoolStage();
    if(domainBlocks.length)activateDomain(previouslyActiveDomain);
    if(formEditing&&stageGridSections.includes(section)){const content=$('#iew-content'),toolbar=content?.querySelector(':scope > .iew-stage-grid-toolbar');if(toolbar){const scroll=document.createElement('div');scroll.className='iew-stage-scroll';for(const child of [...content.children])if(child!==toolbar)scroll.append(child);content.append(scroll);}}
    if(formEditing)root.querySelectorAll('.iew-toolbar [data-iew-switch]').forEach(el=>el.disabled=true);
    registerEdits();enhanceSelects();setupPersonalResize();setupFreeGridResize();sizeLongFields();
    fieldSizeObserver?.disconnect();let fieldWidth=root.clientWidth;
    const observedCellHeights=new WeakMap();let sizeFrame=0;fieldSizeObserver=new ResizeObserver(entries=>{if(!root?.isConnected){fieldSizeObserver?.disconnect();return;}let changed=false;for(const entry of entries){if(entry.target===root){if(root.clientWidth!==fieldWidth){fieldWidth=root.clientWidth;changed=true;}}else{const height=entry.target.clientHeight;if(observedCellHeights.get(entry.target)!==height){observedCellHeights.set(entry.target,height);changed=true;}}}if(changed&&!sizeFrame)sizeFrame=requestAnimationFrame(()=>{sizeFrame=0;sizeLongFields();});});fieldSizeObserver.observe(root);root.querySelectorAll('#iew-content td:has(textarea)').forEach(cell=>fieldSizeObserver.observe(cell));
    const tabBar=$('.iew-tabs'),activeTab=$('button[aria-pressed="true"]',tabBar);tabBar.scrollLeft=previousScroll;
    setupStageScrolling(tabBar);
    if(section==='document')setupOutput();
    if(activeTab){const bar=tabBar.getBoundingClientRect(),tab=activeTab.getBoundingClientRect();if(tab.right>bar.right)tabBar.scrollLeft+=tab.right-bar.right;else if(tab.left<bar.left)tabBar.scrollLeft-=bar.left-tab.left;}
    const goalBar=$('.iew-goals'),activeGoalTab=$('button[aria-pressed="true"]',goalBar);
    if(goalBar&&activeGoalTab){goalBar.scrollLeft=previousGoalScroll;const bar=goalBar.getBoundingClientRect(),tab=activeGoalTab.getBoundingClientRect();if(tab.right>bar.right)goalBar.scrollLeft+=tab.right-bar.right;else if(tab.left<bar.left)goalBar.scrollLeft-=bar.left-tab.left;}
  }
  function decorateFormHeadings(){
    root.classList.toggle('iew-form-editing',formEditing);
    const selectedName=activeDomain()?.name;
    $$('#iew-content .iep-card h2, #iew-content .iep-card h3').forEach(heading=>{
      if(heading.dataset.iewStep){
        const id=heading.dataset.iewStep,title=stepTitle(id);
        const supportIds=['placement','services'].filter(key=>orderedSteps().includes(key));
        const visibleIds=[...new Set(orderedSteps().filter(key=>key!=='document'&&key!=='meeting').map(key=>supportIds.includes(key)?supportIds[0]:key))];
        const number=visibleIds.indexOf(supportIds.includes(id)?supportIds[0]:id)+1;
        heading.textContent=id==='document'?title:`${number}. ${title}`;
        if(id==='document')return;
        heading.dataset.iewHeadingStep=id;
        if(formEditing){const button=document.createElement('button');button.type='button';button.className='iew-form-edit-control';button.dataset.iewAction='edit-step';button.dataset.iewStep=id;button.dataset.iewLabel=title;button.setAttribute('aria-label',`${title} 제목 수정`);button.innerHTML=editIcon;heading.append(' ',button);
          const header=heading.closest('.iep-card-heading');if(header){const remove=document.createElement('button');remove.type='button';remove.className='iew-form-edit-control iew-form-delete iew-stage-delete';remove.dataset.iewAction='delete-step';remove.dataset.iewStep=id;remove.dataset.iewLabel=title;remove.setAttribute('aria-label',`${title} 단계 삭제`);remove.disabled=orderedSteps().length<=1;remove.innerHTML=deleteIcon;header.append(remove);}}
        return;
      }
      if(heading.closest('[data-school-id]')&&heading.parentElement.querySelector('[data-iew-action=rename-domain]'))return;
      if(heading.closest('.iew-domains, .iew-report-domain, .iew-empty-domains')||heading.textContent.includes(selectedName||'\u0000'))return;
      const original=heading.textContent.trim();if(!original)return;
      const key=`${section}:${original}`,title=plan.formSettings?.sections?.[key]||original;
      heading.dataset.iewHeadingKey=key;
      heading.textContent=title;
      if(formEditing){const button=document.createElement('button');button.type='button';button.className='iew-form-edit-control';button.dataset.iewAction='edit-heading';button.dataset.iewKey=key;button.dataset.iewLabel=title;button.setAttribute('aria-label',`${title} 제목 수정`);button.innerHTML=editIcon;heading.append(' ',button);}
    });
  }
  function builderFieldHTML(item){
    const scope='builder',key=item.id,label=fieldTitle(scope,key,item.title),id=`iew-builder-${item.id}`,saved=builderValue(item),attrs=`data-iew-scope="builder" data-iew-key="${esc(item.id)}"`;
    if(!label)return '';
    let control;
    if(item.type==='personal-table'){const parsed=builderParse(saved),rows=Array.isArray(parsed)&&parsed.length?parsed:[item.columns.map(()=> '')];control=`<div class="iew-personal-custom-table"><table><thead><tr>${item.columns.map((column,c)=>`<th>${formEditing?`<div class="iew-table-column-heading"><input value="${esc(column)}" maxlength="60" data-personal-column="${c}" data-builder-id="${esc(item.id)}" aria-label="${esc(column)} 칸 제목"><button type="button" data-iew-action="personal-table-delete-column" data-builder-id="${esc(item.id)}" data-table-index="${c}" aria-label="${esc(column)} 칸 삭제">×</button></div>`:esc(column)}</th>`).join('')}${formEditing?'<th class="iew-table-row-action"></th>':''}</tr></thead><tbody>${rows.map((row,r)=>`<tr>${item.columns.map((column,c)=>`<td><textarea rows="1" maxlength="2400" ${attrs} data-table-row="${r}" data-table-col="${c}" aria-label="${esc(label)} ${esc(column)} ${r+1}행">${esc(row[c]||'')}</textarea></td>`).join('')}${formEditing?`<td class="iew-table-row-action"><button type="button" data-iew-action="personal-table-delete-row" data-builder-id="${esc(item.id)}" data-table-index="${r}" aria-label="${r+1}번째 줄 삭제">×</button></td>`:''}</tr>`).join('')}</tbody></table><div class="iew-table-actions"><button type="button" class="button secondary" data-iew-action="personal-table-add-row" data-builder-id="${esc(item.id)}">+ 줄 추가</button>${formEditing?`<button type="button" class="button secondary" data-iew-action="personal-table-add-column" data-builder-id="${esc(item.id)}">+ 칸 추가</button>`:''}</div></div>`;}
    else if(item.type==='long'||(item.type==='text'&&(item.textSize!=='short'||section==='personal')))control=`<textarea id="${esc(id)}" rows="${section==='personal'?1:3}" maxlength="2400" ${attrs}>${esc(saved)}</textarea>`;
    else if(item.type==='date')control=dateControl(id,label,saved,attrs);
    else if(item.type==='choice'&&item.choiceStyle==='chips'){
      const selected=item.multiple?(Array.isArray(builderParse(saved))?builderParse(saved):[]):saved?[saved]:[],choices=[...new Set([...item.options,...selected])];
      control=`<div class="journal-choice-chips iew-builder-choice" role="group" aria-label="${esc(label)}">${choices.map((option,i)=>`<label><input class="sr-only" type="${item.multiple?'checkbox':'radio'}" name="${esc(id)}" value="${esc(option)}" ${attrs} ${selected.includes(option)?'checked':''}><span>${esc(option)}</span></label>`).join('')}</div>`;
    }
    else if(item.type==='choice')control=`<div class="iew-select"><select id="${esc(id)}" ${attrs}><option value="">선택해 주세요</option>${saved&&!item.options.includes(saved)?`<option value="${esc(saved)}" selected>${esc(saved)}</option>`:''}${item.options.map(option=>`<option value="${esc(option)}" ${option===saved?'selected':''}>${esc(option)}</option>`).join('')}</select></div>`;
    else if(item.type==='time'||item.type==='duration'){
      const value=builderParse(saved)||{},time=item.type==='time',parts=time?[['hour','시',1,12],['minute','분',0,59]]:[['hour','시간',0,null],['minute','분',0,59],['second','초',0,59]];
      const period=time?`<div class="iew-select"><select id="${esc(id)}" ${attrs} data-builder-part="period" aria-label="${esc(label)} 오전 또는 오후"><option ${value.period!=='오후'?'selected':''}>오전</option><option ${value.period==='오후'?'selected':''}>오후</option></select></div>`:'';
      control=`<div class="iew-builder-composite ${time?'timefield-parts':'quick-check-duration-row'}">${period}${parts.map(([part,unit,min,max])=>`<label class="quick-check-duration-part"><input type="number" inputmode="numeric" step="1" min="${min}" ${max==null?'':`max="${max}"`} ${attrs} data-builder-part="${part}" aria-label="${esc(label)} ${unit}" value="${esc(value[part]??'')}"><span aria-hidden="true">${unit}</span></label>`).join('')}</div>`;
    }
    else if(item.type==='number')control=`<div class="quick-check-number-control iew-builder-number"><input id="${esc(id)}" type="number" step="any" inputmode="decimal" ${attrs} value="${esc(saved)}">${item.unit?`<span class="quick-check-unit">${esc(item.unit)}</span>`:''}</div>`;
    else if(item.type==='scale'){
      const min=Number.isInteger(item.min)?item.min:1,max=Number.isInteger(item.max)?item.max:5;
      const previous=saved&&(Number(saved)<min||Number(saved)>max)?`<p class="iep-help">기존 값: ${esc(saved)}</p>`:'';
      control=`<div class="quick-check-slider"><div class="quick-check-slider-ticks">${Array.from({length:max-min+1},(_,i)=>`<button type="button" data-iew-action="builder-scale" data-builder-id="${esc(item.id)}" data-builder-value="${min+i}" aria-label="${esc(label)} ${min+i}" aria-pressed="${saved===String(min+i)}">${min+i}</button>`).join('')}</div>${previous}${item.scaleStart||item.scaleEnd?`<div class="quick-check-scale-labels"><span>${esc(item.scaleStart||'')}</span><span>${esc(item.scaleEnd||'')}</span></div>`:''}</div>`;
    }
    else control=`<input id="${esc(id)}" type="text" maxlength="2400" ${attrs} value="${esc(saved)}">`;
    return `<div class="field iep-field iew-builder-item" data-builder-item="custom:${esc(item.id)}">${fieldHeader(id,scope,key,label,false)}${control}<span class="iew-builder-print-value">${esc(builderDisplay(item,saved))}</span></div>`;
  }
  function builderMoveControls(kind,id,label,index,total){
    return `<button class="iew-builder-move" type="button" data-builder-drag="${kind}" data-builder-id="${esc(id)}" aria-label="${esc(label)} 순서 바꾸기" aria-description="${index+1}번째예요. 끌어서 옮기거나 방향키로 옮길 수 있어요." title="끌어서 순서 변경"><svg viewBox="30 -930 900 900" fill="currentColor" aria-hidden="true"><path d="M200-360q-17 0-28.5-11.5T160-400q0-17 11.5-28.5T200-440h560q17 0 28.5 11.5T800-400q0 17-11.5 28.5T760-360H200Zm0-160q-17 0-28.5-11.5T160-560q0-17 11.5-28.5T200-600h560q17 0 28.5 11.5T800-560q0 17-11.5 28.5T760-520H200Z"/></svg></button>`;
  }
  function decorateBuilder(targetHost=null){
    if(section==='records')return;
    const host=targetHost||(section==='document'?$('#iew-document-builder'):$('#iew-content .iew-content')||$('#iew-content'));if(!host)return;
    const data=builder();let cards=Array.from(host.children).filter(el=>el.matches('.iep-card'));
    cards.forEach((card,i)=>{if(card.dataset.schoolId){card.dataset.builderSection=card.dataset.schoolId;return;}const owner=card.dataset.iewOwner||section,heading=card.querySelector('h2');let part=owner!==section||heading?.dataset.iewStep?'main':heading?.dataset.iewHeadingKey||heading?.textContent.trim()||String(i);if(/^(?:assessment:)?\d+월 관찰/.test(part))part='monthly-observation';card.dataset.builderSection=`builtin:${owner}:${part}`;});
    cards=cards.filter(card=>{if(!builderSectionHidden(card.dataset.builderSection))return true;card.remove();return false;});
    for(const item of data.sections.filter(item=>(item.step===section||(['placement','services'].includes(section)&&item.step==='services'&&orderedSteps().includes('services')))&&!item.hidden&&builderAllowed(item))){
      const card=document.createElement('section');card.className='iep-card iew-builder-section';card.dataset.builderSection=`custom:${item.id}`;card.dataset.iewOwner=item.step;
      card.innerHTML=`<div class="iep-card-heading"><h2>${esc(item.title)}${formEditing?` <button type="button" class="iew-form-edit-control" data-iew-action="edit-builder-section" data-builder-id="${esc(item.id)}" aria-label="${esc(item.title)} 제목 수정">${editIcon}</button>`:''}</h2>${formEditing?`<button type="button" class="iew-form-edit-control iew-form-delete" data-iew-action="delete-builder-section" data-builder-id="${esc(item.id)}" aria-label="${esc(item.title)} 섹션 삭제">${deleteIcon}</button>`:''}</div><div class="iep-two-col"></div>`;
      host.append(card);cards.push(card);
    }
    const sectionOrder=data.sectionOrder[section]||[],rank=id=>{const n=sectionOrder.indexOf(id);return n<0?Number.MAX_SAFE_INTEGER:n;};
    cards.sort((a,b)=>rank(a.dataset.builderSection)-rank(b.dataset.builderSection));cards.forEach(card=>host.append(card));
    cards.forEach((card,cardIndex)=>{
      if(card.querySelector('[data-free-personal-table]'))return;
      const id=card.dataset.builderSection;
      const sectionHeading=card.querySelector('h2');card.dataset.builderTitle=sectionHeading?.dataset.iewStep?stepTitle(section):sectionHeading?[...sectionHeading.childNodes].filter(node=>node.nodeType===Node.TEXT_NODE).map(node=>node.textContent).join('').trim():stepTitle(section);
      let grid=card.querySelector(':scope > .iep-two-col');
      if(!grid){grid=document.createElement('div');grid.className='iep-two-col iew-builder-grid';card.append(grid);}
      const existing=Array.from(grid.children).filter(el=>el.matches('.iep-field,.iew-observation-field'));
      existing.forEach((el,i)=>{const input=el.querySelector('[data-iew-scope][data-iew-key]');el.dataset.builderItem=input?`builtin:${input.dataset.iewScope}:${input.dataset.iewKey}`:`builtin:${id}:${i}`;});
      data.fields.filter(item=>item.sectionId===id&&!fieldHidden('builder',item.id)&&builderAllowed(item)).forEach(item=>grid.insertAdjacentHTML('beforeend',builderFieldHTML(item)));
      const items=Array.from(grid.children).filter(el=>el.dataset.builderItem),order=data.fieldOrder[id]||[],itemRank=key=>{const n=order.indexOf(key);return n<0?Number.MAX_SAFE_INTEGER:n;};
      items.sort((a,b)=>itemRank(a.dataset.builderItem)-itemRank(b.dataset.builderItem));
      if(section==='personal'&&id==='builtin:personal:main'){const groupFor=el=>{const control=el.querySelector('[data-iew-scope][data-iew-key]');return control?.dataset.iewScope==='personal'?personalGroupOf(control.dataset.iewKey):data.fields.find(field=>field.id===control?.dataset.iewKey)?.personalGroup||'추가 항목';};const groups=[...personalGroups.map(([group])=>group),...items.map(groupFor)].filter((group,i,all)=>all.indexOf(group)===i);items.sort((a,b)=>groups.indexOf(groupFor(a))-groups.indexOf(groupFor(b)));}items.forEach(item=>grid.append(item));
      if(section==='personal'&&id==='builtin:personal:main'){
        let group='',groupItems=[],heading=null,rows=0;
        const finishSegment=()=>{if(groupItems.length%2)groupItems[groupItems.length-1].classList.add('iew-personal-wide');rows+=Math.ceil(groupItems.length/2);groupItems=[];};
        const finish=()=>{finishSegment();if(heading)heading.style.gridRow=`span ${rows}`;rows=0;};
        for(const item of items){const control=item.querySelector('[data-iew-scope][data-iew-key]'),next=control?.dataset.iewScope==='personal'?personalGroupOf(control.dataset.iewKey):data.fields.find(field=>field.id===control?.dataset.iewKey)?.personalGroup||'추가 항목';if(next!==group){finish();group=next;groupItems=[];heading=document.createElement('div');heading.className='iew-personal-group';heading.dataset.personalGroup=group;const title=document.createElement('span');title.textContent=personalGroupTitle(group);heading.append(title);if(formEditing){title.contentEditable='true';title.setAttribute('role','textbox');title.setAttribute('aria-label',`${group} 구분명`);title.dataset.personalGroupTitle=group;heading.insertAdjacentHTML('beforeend',`<button type="button" class="iew-form-edit-control iew-form-delete" data-iew-action="delete-personal-group" data-iew-key="${esc(group)}" aria-label="${esc(personalGroupTitle(group))} 구분 삭제">${deleteIcon}</button>`);}item.before(heading);}if((control?.dataset.iewScope==='personal'&&control.dataset.iewKey==='name')||(control?.dataset.iewScope==='builder'&&data.fields.find(field=>field.id===control.dataset.iewKey)?.personalWide)){finishSegment();rows++;item.classList.add('iew-personal-wide');}else groupItems.push(item);}finish();
      }
      if(formEditing&&section==='personal'&&id==='builtin:personal:main'){
        const groupOf=el=>{let previous=el.previousElementSibling;while(previous&&!previous.classList.contains('iew-personal-group'))previous=previous.previousElementSibling;return previous?.dataset.personalGroup;};
        let dragged=null;items.forEach(item=>{const label=item.querySelector('.iew-form-label');if(!label)return;label.draggable=true;label.addEventListener('dragstart',event=>{dragged=item;event.stopPropagation();event.dataTransfer.effectAllowed='move';event.dataTransfer.setData('text/plain',item.dataset.builderItem);});label.addEventListener('dragover',event=>{if(dragged&&dragged!==item&&groupOf(dragged)===groupOf(item)){event.preventDefault();event.dataTransfer.dropEffect='move';}});label.addEventListener('drop',event=>{if(!dragged||dragged===item||groupOf(dragged)!==groupOf(item))return;event.preventDefault();event.stopPropagation();const order=items.map(el=>el.dataset.builderItem),from=order.indexOf(dragged.dataset.builderItem),to=order.indexOf(item.dataset.builderItem);order.splice(from,1);order.splice(to,0,dragged.dataset.builderItem);data.fieldOrder[id]=order;dragged=null;touch();shell();});label.addEventListener('dragend',()=>{dragged=null;});});
      }
      if(formEditing){
        items.forEach((item,itemIndex)=>{const header=item.querySelector('.iew-form-label'),label=header?.querySelector('label')?.textContent.trim()||'항목';if(header&&items.length>1)header.insertAdjacentHTML('afterbegin',builderMoveControls('field',item.dataset.builderItem,label,itemIndex,items.length));});
        const heading=card.querySelector('.iep-card-heading');if(heading&&cards.length>1)heading.insertAdjacentHTML('afterbegin',builderMoveControls('section',id,card.dataset.builderTitle||'섹션',cardIndex,cards.length));
        if(heading&&!heading.querySelector('[data-iew-action=remove-domain]')&&id.startsWith('builtin:')&&!heading.querySelector('[data-iew-step]'))heading.insertAdjacentHTML('beforeend',`<button type="button" class="iew-form-edit-control iew-form-delete iew-stage-delete" data-iew-action="delete-builtin-section" data-builder-section="${esc(id)}" data-builder-title="${esc(card.dataset.builderTitle)}" aria-label="${esc(card.dataset.builderTitle)} 섹션 삭제">${deleteIcon}</button>`);
        card.insertAdjacentHTML('beforeend',`<button type="button" class="iew-builder-add" data-iew-action="add-builder-field" data-builder-section="${esc(id)}" data-builder-title="${esc(card.dataset.builderTitle)}">+ 항목 추가</button>`);
      }
    });
    if(formEditing)host.insertAdjacentHTML('beforeend','<button type="button" class="iew-builder-add iew-builder-add-section" data-iew-action="add-builder-section">+ 섹션 추가</button>');
  }
  const builderTypes=[['choice','선택형','정해 둔 항목 중에서 선택'],['text','텍스트','한 줄 또는 여러 줄 입력'],['time','시각','몇 시인지 입력'],['duration','시간 길이','시간·분·초 입력'],['number','숫자','횟수나 양 입력'],['scale','척도','교사가 정한 단계 선택'],['date','날짜','날짜 선택']];
  function builderSettingsHTML(item={},editing=false){
    const textSize=item.type==='short'?'short':item.type==='long'?'long':item.textSize||'long';
    return `<div class="iew-builder-settings" data-builder-settings="text"><fieldset class="iew-builder-scope"><legend>입력칸 크기</legend><div class="choice-mode quick-check-mode"><label><input class="sr-only" type="radio" name="iew-builder-text-size" value="short" ${textSize==='short'?'checked':''}><span>짧은 글</span></label><label><input class="sr-only" type="radio" name="iew-builder-text-size" value="long" ${textSize==='long'?'checked':''}><span>긴 글</span></label></div></fieldset></div>
      <div class="iew-builder-settings" data-builder-settings="choice"><label><span>선택지</span><textarea id="iew-builder-options" rows="3" placeholder="선택지를 한 줄씩 입력해 주세요">${esc((item.options||[]).join('\n'))}</textarea></label>${editing?'':`<fieldset class="iew-builder-scope"><legend>선택 방식</legend><div class="choice-mode quick-check-mode"><label><input class="sr-only" type="radio" name="iew-builder-choice-mode" value="single" checked><span>하나만 선택</span></label><label><input class="sr-only" type="radio" name="iew-builder-choice-mode" value="multiple"><span>여러 개 선택</span></label></div></fieldset>`}</div>
      <div class="iew-builder-settings" data-builder-settings="number"><label><span>단위</span><input id="iew-builder-unit" maxlength="10" value="${esc(item.unit||'')}"></label></div>
      <div class="iew-builder-settings" data-builder-settings="scale"><div class="iew-builder-scale-settings"><label><span>최솟값</span><input id="iew-builder-min" type="number" step="1" value="${esc(item.min??1)}"></label><label><span>최댓값</span><input id="iew-builder-max" type="number" step="1" value="${esc(item.max??5)}"></label><label><span>낮은 단계 설명</span><input id="iew-builder-scale-start" maxlength="30" value="${esc(item.scaleStart||'')}"></label><label><span>높은 단계 설명</span><input id="iew-builder-scale-end" maxlength="30" value="${esc(item.scaleEnd||'')}"></label></div><p class="iep-help">척도는 2~11단계로 설정해 주세요.</p></div>`;
  }
  function builderSettings(modal,type,minChoices=2){
    const text=type==='short'||type==='long'?'text':type;
    modal.querySelectorAll('[data-builder-settings]').forEach(row=>row.hidden=row.dataset.builderSettings!==text);
    const choices=[...new Set((modal.querySelector('#iew-builder-options')?.value||'').split(/\r?\n/).map(value=>value.trim()).filter(Boolean))];
    const minInput=modal.querySelector('#iew-builder-min'),maxInput=modal.querySelector('#iew-builder-max'),min=Number(minInput?.value),max=Number(maxInput?.value);
    return {type:text,textSize:modal.querySelector('[name="iew-builder-text-size"]:checked')?.value||'long',options:choices,multiple:modal.querySelector('[name="iew-builder-choice-mode"]:checked')?.value==='multiple',unit:modal.querySelector('#iew-builder-unit')?.value.trim()||'',min,max,scaleStart:modal.querySelector('#iew-builder-scale-start')?.value.trim()||'',scaleEnd:modal.querySelector('#iew-builder-scale-end')?.value.trim()||'',valid:(text!=='choice'||choices.length>=minChoices)&&(text!=='scale'||(minInput?.value!==''&&maxInput?.value!==''&&Number.isInteger(min)&&Number.isInteger(max)&&max-min>=1&&max-min<=10))};
  }
  function applyBuilderSettings(item,settings){
    if(settings.type==='text'){item.type='text';item.textSize=settings.textSize;}
    if(settings.type==='choice')item.options=settings.options;
    if(settings.type==='number')item.unit=settings.unit;
    if(settings.type==='scale'){item.min=settings.min;item.max=settings.max;item.scaleStart=settings.scaleStart;item.scaleEnd=settings.scaleEnd;}
  }
  function editFormName(kind,key,label,required){
    const field=kind==='fields';
    const customField=field&&key.startsWith('builder:')?builder().fields.find(item=>`builder:${item.id}`===key):null;
    const options=customField?builderSettingsHTML(customField,true):'';
    const html=`<div class="mockup-dialog-fields"><label><span class="sr-only">${field?'항목 이름':'이름'}</span><input id="iew-form-name" maxlength="60" value="${esc(label)}"></label>${options}${field&&!customField?`<p class="iep-help">같은 항목이 다른 단계에 있으면 함께 적용돼요.</p>`:''}</div>`;
    dialog(field?'항목 설정':'이름 수정',html ,'적용',()=>{
      const name=document.getElementById('iew-form-name')?.value.trim();
      if(!name){toast('이름을 입력해 주세요.');return;}
      if(customField){const updated=builderSettings(document.getElementById('mockup-dialog'),customField.type,1);if(!updated.valid)return;applyBuilderSettings(customField,updated);}
      const settings=plan.formSettings ||= {};settings[kind] ||= {};
      settings[kind][key]=field?{...settings[kind][key],title:name}:name;
      if(kind==='steps'){const original=stepNames.find(([id])=>id===key)?.[1];if(original&&settings.sections)delete settings.sections[`${key}:${original}`];}
      touch();shell();
    });
    if(customField){const modal=document.getElementById('mockup-dialog'),confirm=modal.querySelector('[data-action="confirm-dialog"]'),name=modal.querySelector('#iew-form-name');const validate=()=>{const settings=builderSettings(modal,customField.type,1);confirm.disabled=!name.value.trim()||!settings.valid;};modal.querySelectorAll('input,textarea').forEach(input=>{input.addEventListener('input',validate);input.addEventListener('change',validate);});validate();}
  }
  function confirmFormDelete(kind,key,label){
    const subject=kind==='steps'?'단계':'항목';
    dialog(`${subject}를 삭제할까요?`,`<p>‘${esc(label)}’ ${subject}이 이 계획의 화면과 산출물에서 제외돼요. 기존 내용은 보관돼요.</p>`,'삭제',()=>{
      const settings=plan.formSettings ||= {};
      if(kind==='steps'){
        const order=orderedSteps().filter(id=>id!=='meeting'),position=order.indexOf(key);if(position<0||order.length<=1)return;
        (settings.hiddenSteps ||= []).push(key);const remaining=orderedSteps().filter(id=>id!=='meeting');section=remaining[Math.min(position,remaining.length-1)];
      }else{settings.fields ||= {};settings.fields[key]={...settings.fields[key],hidden:true};}
      touch();shell();toast(`${subject}을 삭제했어요.`);
    },true);
  }
  function scopePicker(){return !school()&&builderScoped()?`<fieldset class="iew-builder-scope"><legend>적용할 영역</legend><div class="choice-mode quick-check-mode"><label><input class="sr-only" type="radio" name="iew-builder-scope" value="all" checked><span>모든 영역</span></label><label><input class="sr-only" type="radio" name="iew-builder-scope" value="one"><span>${esc(activeDomain()?.name||'현재 영역')}만</span></label></div></fieldset>`:'';}
  function addBuilderSection(){
    const target=section;
    dialog('섹션 추가',`<div class="mockup-dialog-fields"><label><span class="sr-only">섹션 이름</span><input id="iew-builder-name" maxlength="60" placeholder="섹션 이름"></label>${scopePicker()}</div>`,'추가',()=>{
      const title=document.getElementById('iew-builder-name')?.value.trim();if(!title){toast('섹션 이름을 입력해 주세요.');return;}
      const domainId=document.querySelector('[name="iew-builder-scope"]:checked')?.value==='one'?activeDomain()?.id:null;
      const id=uid();builder().sections.push({id,step:target,title,domainId});if(stageGridSections.includes(target)){const cells=Array.from({length:4},(_,col)=>({id:`blank-${uid()}`,kind:'blank',row:0,col,rowspan:1,colspan:1}));((plan.formSettings ||= {}).stageGrids ||= {})[`${target}|custom:${id}|0`]={rows:1,cols:4,cells,knownRefs:[],contextRefs:[],widths:[16,34,16,34]};}touch();shell();
    });
    const modal=document.getElementById('mockup-dialog'),name=modal.querySelector('#iew-builder-name'),confirm=modal.querySelector('[data-action="confirm-dialog"]');
    const validate=()=>{confirm.disabled=!name.value.trim();};name.addEventListener('input',validate);validate();name.focus();
  }
  function addBuilderField(sectionId,sectionTitle){
    const target=section,owner=builder().sections.find(item=>`custom:${item.id}`===sectionId);
    const picker=owner?.domainId?'':scopePicker();
    const groups=[...personalGroups.map(([group])=>group),...builder().fields.filter(item=>item.step==='personal'&&item.personalGroup).map(item=>item.personalGroup),'추가 항목'].filter((item,index,all)=>all.indexOf(item)===index);
    const personalOptions=target==='personal'&&sectionId==='builtin:personal:main'?`<label><span>구분</span><select id="iew-personal-group">${groups.map(group=>`<option value="${esc(group)}">${esc(personalGroupTitle(group))}</option>`).join('')}<option value="__new__">새 구분 만들기</option></select></label><label id="iew-new-group-wrap" hidden><span>새 구분 이름</span><input id="iew-new-group" maxlength="60"></label><label><span>항목 너비</span><select id="iew-personal-width"><option value="half">반 줄</option><option value="wide">한 줄</option></select></label><label><span>구성</span><select id="iew-personal-kind"><option value="text">텍스트</option><option value="personal-table">표 형태</option></select></label><label id="iew-personal-columns-wrap" hidden><span>표의 열 이름 (한 줄에 하나씩)</span><textarea id="iew-personal-columns" rows="3"></textarea></label>`:'';
    dialog('항목 추가',`<div class="mockup-dialog-fields${personalOptions?' iew-personal-add-dialog':''}"><label><span class="sr-only">항목 이름</span><input id="iew-builder-name" maxlength="60" placeholder="항목 이름"></label>${target==='personal'?'':`<label><span>입력 방식</span><button id="iew-builder-type-button" class="dropdown-trigger iew-builder-type-trigger" type="button" aria-haspopup="dialog"><span>텍스트</span></button><input type="hidden" id="iew-builder-type" value="text"></label>${builderSettingsHTML()}`}${personalOptions}${picker}</div>`,'추가',()=>{
      const title=document.getElementById('iew-builder-name')?.value.trim(),type=document.getElementById('iew-personal-kind')?.value||document.getElementById('iew-builder-type')?.value||'text',settings=builderSettings(document.getElementById('mockup-dialog'),type);
      if(!title||!settings.valid)return;
      const domainId=owner?.domainId||(document.querySelector('[name="iew-builder-scope"]:checked')?.value==='one'?activeDomain()?.id:null);
      const item={id:uid(),step:target,sectionId,sectionTitle,title,type,options:[],domainId};const groupSelect=document.getElementById('iew-personal-group');if(groupSelect){item.personalGroup=groupSelect.value==='__new__'?document.getElementById('iew-new-group').value.trim():groupSelect.value;if(!item.personalGroup)return;item.personalWide=document.getElementById('iew-personal-width').value==='wide'||type==='personal-table';if(type==='personal-table'){item.columns=document.getElementById('iew-personal-columns').value.split(/\r?\n/).map(x=>x.trim()).filter(Boolean);if(!item.columns.length)return;}}applyBuilderSettings(item,settings);if(type==='choice'){item.multiple=settings.multiple;item.choiceStyle='chips';}builder().fields.push(item);touch();shell();
    });
    const modal=document.getElementById('mockup-dialog'),name=modal.querySelector('#iew-builder-name'),confirm=modal.querySelector('[data-action="confirm-dialog"]');
    modal.querySelectorAll('.iew-personal-add-dialog select').forEach(select=>{const wrapper=document.createElement('div');wrapper.className='dropdown iew-custom-dropdown';const trigger=document.createElement('button');trigger.type='button';trigger.className='dropdown-trigger';trigger.dataset.options='iep-select';trigger.dataset.iepSelect=select.id;trigger.setAttribute('aria-haspopup','listbox');trigger.setAttribute('aria-expanded','false');trigger.setAttribute('aria-label',select.closest('label')?.querySelector('span')?.textContent||'항목 선택');const text=document.createElement('span');text.textContent=select.selectedOptions[0]?.textContent||'선택해 주세요';trigger.append(text);select.before(wrapper);wrapper.append(select,trigger);select.hidden=true;select.style.display='none';});
    const validate=()=>{const type=modal.querySelector('#iew-builder-type')?.value||'text',settings=builderSettings(modal,type),group=modal.querySelector('#iew-personal-group');if(group)modal.querySelector('#iew-new-group-wrap').hidden=group.value!=='__new__';const kind=modal.querySelector('#iew-personal-kind');if(kind)modal.querySelector('#iew-personal-columns-wrap').hidden=kind.value!=='personal-table';confirm.disabled=!name.value.trim()||!settings.valid||(group?.value==='__new__'&&!modal.querySelector('#iew-new-group').value.trim())||(kind?.value==='personal-table'&&!modal.querySelector('#iew-personal-columns').value.trim());};modal.querySelector('#iew-personal-group')?.addEventListener('change',validate);modal.querySelector('#iew-personal-kind')?.addEventListener('change',validate);
    modal.querySelectorAll('input,textarea').forEach(input=>{input.addEventListener('input',validate);input.addEventListener('change',validate);});modal.querySelector('#iew-builder-type-button')?.addEventListener('click',()=>{const current=modal.querySelector('#iew-builder-type').value,label=builderTypes.find(type=>type[0]===current)?.[1]||'텍스트';openTypePicker({selected:label,onSelect:selected=>{const type=builderTypes.find(item=>item[1]===selected);if(!type)return;modal.querySelector('#iew-builder-type').value=type[0];modal.querySelector('#iew-builder-type-button span').textContent=selected==='시간 길이'?'소요 시간':selected;validate();}});});validate();name.focus();
  }
  function moveBuilder(button,direction){
    const kind=button.dataset.builderDrag,id=button.dataset.builderId,data=builder();
    let items,key,orders;
    if(kind==='section'){const host=button.closest('.iew-school-sheet')||button.closest('.iep-card')?.parentElement;items=Array.from(host?.children||[]).filter(el=>el.dataset.builderSection);key=section;orders=data.sectionOrder;}
    else {const grid=button.closest('[data-builder-item]')?.parentElement;items=Array.from(grid?.children||[]).filter(el=>el.dataset.builderItem);key=grid?.closest('[data-builder-section]')?.dataset.builderSection;orders=data.fieldOrder;}
    if(!key)return;const values=items.map(item=>kind==='section'?item.dataset.builderSection:item.dataset.builderItem),index=values.indexOf(id),next=index+direction;if(index<0||next<0||next>=values.length)return;
    [values[index],values[next]]=[values[next],values[index]];orders[key]=values;touch();shell();
    $$('[data-builder-drag]').find(item=>item.dataset.builderId===id)?.focus();
  }
  function beginBuilderDrag(kind,id,x,y){
    const handle=$$('[data-builder-drag]').find(item=>item.dataset.builderDrag===kind&&item.dataset.builderId===id);
    const source=handle?.closest(kind==='section'?'[data-builder-section]':'[data-builder-item]'),parent=source?.parentElement;
    if(!source||!parent)return null;
    const items=Array.from(parent.children).filter(item=>kind==='section'?item.dataset.builderSection:item.dataset.builderItem);
    const key=kind==='section'?section:parent.closest('[data-builder-section]')?.dataset.builderSection;if(!key)return null;
    const rect=source.getBoundingClientRect(),drag={kind,id,key,source,parent,items,order:[...items],initial:[...items],styles:items.map(item=>item.style.order)};
    {
      const ghost=source.cloneNode(true);ghost.classList.add('iew-drag-ghost');ghost.setAttribute('aria-hidden','true');ghost.querySelectorAll('[id]').forEach(el=>el.removeAttribute('id'));
      const originalInputs=source.querySelectorAll('input,textarea,select'),ghostInputs=ghost.querySelectorAll('input,textarea,select');originalInputs.forEach((input,i)=>{if(ghostInputs[i]){ghostInputs[i].value=input.value;if('checked' in input)ghostInputs[i].checked=input.checked;}});
      const padding=kind==='field'?parseFloat(getComputedStyle(source.closest('.iep-card')).paddingTop)||0:0;
      if(padding){ghost.classList.add('iew-drag-ghost-field');ghost.style.padding=`${padding}px`;}
      ghost.removeAttribute('data-builder-item');ghost.removeAttribute('data-builder-section');ghost.querySelectorAll('[data-builder-item],[data-builder-section]').forEach(el=>{el.removeAttribute('data-builder-item');el.removeAttribute('data-builder-section');});
      const left=rect.left-padding,top=rect.top-padding;
      Object.assign(ghost.style,{width:`${rect.width+padding*2}px`,height:`${rect.height+padding*2}px`,left:`${left}px`,top:`${top}px`});$('#iew-content').append(ghost);drag.ghost=ghost;drag.offsetX=x-left;drag.offsetY=y-top;
    }
    parent.classList.toggle('iew-reordering-sections',kind==='section');
    source.classList.add('iew-drag-placeholder');
    return drag;
  }
  function restoreBuilderDrag(drag){
    if(!drag)return;drag.items.forEach((item,i)=>{item.style.order=drag.styles[i];item.getAnimations().filter(animation=>animation.id==='iew-reorder').forEach(animation=>animation.cancel());});
    drag.source.classList.remove('iew-drag-placeholder');drag.parent.classList.remove('iew-reordering-sections');drag.ghost?.remove();
  }
  function previewBuilderDrag(drag,target,x,y){
    if(!target||target===drag.source||target.parentElement!==drag.parent||!drag.items.includes(target))return;
    const rect=target.getBoundingClientRect(),sourceRect=drag.source.getBoundingClientRect(),sameRow=drag.kind==='field'&&Math.abs(sourceRect.top-rect.top)<Math.min(sourceRect.height,rect.height)/2;
    const next=drag.order.filter(item=>item!==drag.source),after=sameRow?x>=rect.left+rect.width/2:y>=rect.top+rect.height/2;
    next.splice(next.indexOf(target)+(after?1:0),0,drag.source);
    if(next.every((item,i)=>item===drag.order[i]))return;
    const before=new Map(drag.items.map(item=>[item,item.getBoundingClientRect()]));drag.order=next;next.forEach((item,i)=>{item.style.order=String(i);});
    if(!matchMedia('(prefers-reduced-motion: reduce)').matches)drag.items.forEach(item=>{if(item===drag.source)return;const old=before.get(item),now=item.getBoundingClientRect(),dx=old.left-now.left,dy=old.top-now.top;if(dx||dy){item.getAnimations().filter(animation=>animation.id==='iew-reorder').forEach(animation=>animation.cancel());const animation=item.animate([{transform:`translate(${dx}px,${dy}px)`},{transform:'translate(0,0)'}],{duration:140,easing:'ease-out'});animation.id='iew-reorder';}});
  }
  function finishBuilderDrag(drag,commit){
    if(!drag)return;const changed=drag.order.some((item,i)=>item!==drag.initial[i]),values=drag.order.map(item=>drag.kind==='section'?item.dataset.builderSection:item.dataset.builderItem);
    restoreBuilderDrag(drag);if(!commit||!changed)return;
    const data=builder();(drag.kind==='section'?data.sectionOrder:data.fieldOrder)[drag.key]=values;touch();shell();
    $$('[data-builder-drag]').find(item=>item.dataset.builderId===drag.id)?.focus();
  }
  let builderTouch=null;
  function builderPointerDown(e){
    const handle=e.target.closest('[data-builder-drag]');if(!formEditing||!handle||!e.isPrimary||e.button!==0)return;
    builderTouch={kind:handle.dataset.builderDrag,id:handle.dataset.builderId,pointer:e.pointerId,x:e.clientX,y:e.clientY,drag:null};handle.setPointerCapture(e.pointerId);
  }
  function builderPointerMove(e){
    if(!builderTouch||builderTouch.pointer!==e.pointerId)return;
    if(!builderTouch.drag&&Math.hypot(e.clientX-builderTouch.x,e.clientY-builderTouch.y)>8)builderTouch.drag=beginBuilderDrag(builderTouch.kind,builderTouch.id,builderTouch.x,builderTouch.y);
    const drag=builderTouch.drag;if(!drag)return;
    drag.ghost.style.left=`${e.clientX-drag.offsetX}px`;drag.ghost.style.top=`${e.clientY-drag.offsetY}px`;
    const target=document.elementFromPoint(e.clientX,e.clientY)?.closest(drag.kind==='section'?'[data-builder-section]':'[data-builder-item]');previewBuilderDrag(drag,target,e.clientX,e.clientY);
  }
  function builderPointerEnd(e){
    if(!builderTouch||builderTouch.pointer!==e.pointerId)return;
    const {drag}=builderTouch;builderTouch=null;if(!drag)return;
    const target=document.elementFromPoint(e.clientX,e.clientY)?.closest(drag.kind==='section'?'[data-builder-section]':'[data-builder-item]');
    finishBuilderDrag(drag,e.type!=='pointercancel'&&!!target&&target.parentElement===drag.parent);
  }
  function builderKeydown(e){
    if(e.key==='Escape'&&builderTouch?.drag){e.preventDefault();e.stopPropagation();const drag=builderTouch.drag;builderTouch=null;finishBuilderDrag(drag,false);return;}
    const handle=e.target.closest('[data-builder-drag]');if(!formEditing||!handle||!['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.key))return;
    e.preventDefault();moveBuilder(handle,['ArrowUp','ArrowLeft'].includes(e.key)?-1:1);
  }
  function enhanceSelects(){
    $$('select').forEach((select,i)=>{
      if(!select.id)select.id=`iew-select-${i}`;
      const label=$(`label[for="${select.id}"]`)||select.closest('label');
      const name=label?.childNodes[0]?.textContent.trim()||'항목 선택';
      const wrapper=document.createElement('div');wrapper.className='dropdown iew-custom-dropdown';
      const trigger=document.createElement('button');trigger.type='button';trigger.className='dropdown-trigger';trigger.dataset.options='iep-select';trigger.dataset.iepSelect=select.id;trigger.setAttribute('aria-haspopup','listbox');trigger.setAttribute('aria-expanded','false');trigger.setAttribute('aria-label',name);
      const text=document.createElement('span');text.textContent=select.selectedOptions[0]?.textContent||'선택해 주세요';trigger.append(text);
      select.before(wrapper);wrapper.append(select,trigger);select.hidden=true;
    });
  }
  function edit(e){
    syncDomain(e.target);
    if(e.target.matches('#iew-content textarea'))sizeLongFields();
    if(document.body.classList.contains('mockup-editing'))return;
    if(e.target.hasAttribute('data-grid-content')){
      const layout=plan.formSettings?.personalGrid,cell=layout?.cells.find(item=>item.id===e.target.dataset.gridContent);if(!cell)return;
      const all=personalLayoutOps.parts(cell);let ids;try{ids=JSON.parse(e.target.dataset.gridParts||'[]');}catch{ids=[];}const pieces=ids.map(id=>all.find(part=>part.id===id)).filter(Boolean);if(!pieces.length)return;
      const values=pieces.map(personalGridRead),before=values.join(' '),after=e.target.value;if(before===after)return;
      let start=0;while(start<before.length&&start<after.length&&before[start]===after[start])start++;let suffix=0;while(suffix<before.length-start&&suffix<after.length-start&&before[before.length-1-suffix]===after[after.length-1-suffix])suffix++;
      const end=before.length-suffix,inserted=after.slice(start,after.length-suffix);let offset=0,target=-1;
      for(let i=0;i<values.length;i++){const finish=offset+values[i].length;if(start>=offset&&end<=finish){target=i;break;}offset=finish+1;}
      if(target<0){e.target.value=before;sizeLongFields();toast('여러 항목의 경계를 함께 수정하려면 셀을 먼저 나눠 주세요.');return;}
      const previous=values[target],updated=previous.slice(0,start-offset)+inserted+previous.slice(end-offset);personalGridWrite(pieces[target],updated);
      if(cell.merged&&all[0]?.kind==='blank')cell.text=all[0].text;touch();return;
    }
    if(e.target.hasAttribute('data-personal-column')){const item=builder().fields.find(field=>field.id===e.target.dataset.builderId),index=Number(e.target.dataset.personalColumn);if(item?.type==='personal-table'){item.columns[index]=e.target.value;e.target.setAttribute('aria-label',`${e.target.value} 칸 제목`);e.target.nextElementSibling?.setAttribute('aria-label',`${e.target.value} 칸 삭제`);touch();}return;}
    if(e.target.dataset.personalGroupTitle){const el=e.target,title=el.textContent.replace(/[\r\n]+/g,' ').trim();if(title&&title.length<=60){const settings=plan.formSettings ||= {};settings.personalGroups ||= {};const key=el.dataset.personalGroupTitle;if(settings.personalGroups[key]!==title){settings.personalGroups[key]=title;touch();}}return;}
    if(e.target.dataset.personalTitleScope){const el=e.target,scope=el.dataset.personalTitleScope,key=el.dataset.personalTitleKey,title=el.textContent.replace(/[\r\n]+/g,' ').trim();if(title&&title.length<=60){const settings=plan.formSettings ||= {};settings.fields ||= {};const id=`${scope}:${key}`;if(settings.fields[id]?.title!==title){settings.fields[id]={...settings.fields[id],title};touch();}}return;}
    if(e.target.dataset.iewFilter){filterRecords();return;}
    if(e.target.hasAttribute('data-iew-select-all')){$$('[data-iew-record-type]:not([hidden]) [data-iew-record]').forEach(box=>box.checked=e.target.checked);syncRecordSelection();return;}
    if(e.target.dataset.iewRecord){syncRecordSelection();return;}
    if(e.target.dataset.planGoalDomain){const el=e.target,d=plan.domains.find(item=>item.id===el.dataset.planGoalDomain),i=Number(el.dataset.planGoalIndex);if(!d)return;while(d.goals.length<=i)d.goals.push(goal());const g=d.goals[i];g.text=el.value;g.instructionSupport='';touch();return;}
    if(e.target.dataset.sheetKey){const el=e.target,d=plan.domains.find(item=>item.id===el.dataset.sheetDomain);if(!d)return;if(el.dataset.sheetKey==='longGoal'){d.assessmentLongGoal=el.value;}else{const g=d.goals.find(item=>item.id===el.dataset.sheetGoal);if(!g)return;if(el.dataset.sheetMonth){g.months ||= {}; (g.months[el.dataset.sheetMonth] ||= {}).evaluation=el.value;}else if(el.dataset.sheetKey==='text'){g.assessmentText=el.value;}else g.instructionContext=el.value;}touch();return;}
    if(e.target.dataset.assessmentMonth){const goal=activeGoal(),n=e.target.dataset.assessmentMonth,key=e.target.dataset.assessmentKey;goal.months ||= {};(goal.months[n] ||= {})[key]=e.target.value;if(String(month)===n){const input=e.target.closest('[data-workspace-domain]')?.querySelector(`[data-iew-scope="month"][data-iew-key="${key}"]`);if(input)input.value=e.target.value;}touch();return;}
    const el=e.target,scope=el.dataset.iewScope,key=el.dataset.iewKey;if(!scope||!key)return;
    if(scope==='builder'){
      const item=builder().fields.find(field=>field.id===key);if(!item)return;const wrapper=el.closest('.iew-builder-item');let value=el.value;
      if(item.type==='personal-table'){const rows=[];wrapper.querySelectorAll('[data-table-row][data-table-col]').forEach(input=>{const r=Number(input.dataset.tableRow),c=Number(input.dataset.tableCol);(rows[r] ||= [])[c]=input.value;});value=JSON.stringify(rows);}
      else if(el.dataset.builderPart){const parts=Object.fromEntries(Array.from(wrapper.querySelectorAll('[data-builder-part]'),input=>[input.dataset.builderPart,input.value]));value=Object.entries(parts).some(([part,text])=>part!=='period'&&text!=='')?JSON.stringify(parts):'';}
      else if(item.type==='choice'&&item.choiceStyle==='chips'){const selected=Array.from(wrapper.querySelectorAll('.iew-builder-choice input:checked'),input=>input.value);value=item.multiple?(selected.length?JSON.stringify(selected):''):(selected[0]||'');}
      const values=((plan.builderValues ||= {})[key] ||= {}),slot=builderSlot(item.step);if((values[slot]||'')===value)return;values[slot]=value;const print=wrapper?.querySelector('.iew-builder-print-value');if(print)print.textContent=builderDisplay(item,value);touch();return;
    }
    const d=activeDomain(),g=activeGoal();let object;
    if(scope==='school')object=plan.schoolValues;else if(scope==='domain')object=d;else if(scope==='goal')object=g;else if(scope.startsWith('custom:'))object=plan.customSteps?.find(item=>item.id===el.dataset.iewStep);else if(scope==='personal'||scope==='support'||scope==='meeting')object=plan[scope];
    else if(scope==='month'){g.months ||= {};object=g.months[month] ||= {};}
    else if(scope==='observation'){
      object=g.observations.find(item=>item.id===el.dataset.iewObservation);
      if(!object&&el.value.trim()){
        const state=observationState(g),draft=state.drafts.find(item=>item.id===el.dataset.iewObservation);
        if(draft){const position=state.order.indexOf(draft.id),savedBefore=state.order.slice(0,position).filter(id=>g.observations.some(item=>item.id===id)).length;object=draft;g.observations.splice(savedBefore,0,draft);state.drafts=state.drafts.filter(item=>item!==draft);const remove=$$('[data-iew-action="remove-observation"]').find(button=>button.dataset.iewId===draft.id);if(remove)remove.hidden=false;}
      }
    }
    if(!object)return;
    if(scope==='personal'&&key==='birth'&&/^\d{8}$/.test(el.value))el.value=el.value.replace(/^(\d{4})(\d{2})(\d{2})$/,'$1-$2-$3');
    object[key]=el.value;
    if(scope==='month'){const summary=el.closest('[data-workspace-domain]')?.querySelector(`[data-assessment-month="${month}"][data-assessment-key="${key}"]`);if(summary)summary.value=el.value;}
    if(scope==='goal'&&key==='text'&&g.instructionSupport)g.instructionSupport='';
    touch();
  }
  async function change(e){
    syncDomain(e.target);
    if(e.target.matches('[data-iew-reference-file]')){
      const file=e.target.files?.[0],target=plan;e.target.value='';if(!file)return;
      if(!/\.(txt|pdf|docx|hwpx|hwp)$/i.test(file.name)||file.size>4000000){toast('4MB 이하의 지원 파일을 선택해 주세요.');return;}
      if(target.references.filter(ref=>ref.kind==='file').length>=5){toast('파일은 최대 5개까지 연결할 수 있어요.');return;}
      let text,truncated=false;try{
        if(/\.txt$/i.test(file.name))text=(await file.text()).trim();
        else{const encoded=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result).split(',')[1]);reader.onerror=reject;reader.readAsDataURL(file);});const response=await fetch('/api/local-ai/extract-reference',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:file.name,data:encoded})});const result=await response.json();if(!response.ok)throw new Error(result.error||'파일을 읽지 못했어요.');text=result.text;truncated=!!result.truncated;}
      }catch(error){toast(error.message||'파일을 읽지 못했어요.');return;}
      if(!text){toast('읽을 수 있는 텍스트가 없어요.');return;}
      if(truncated){toast('문서 일부만 읽을 수 있어 연결하지 않았어요.');return;}
      if(new TextEncoder().encode(text).length>600000){toast('파일의 텍스트가 너무 길어 한 번에 처리할 수 없어요.');return;}
      if(plan!==target||!root?.isConnected)return;
      const ref={id:uid(),kind:'file',title:file.name,text,createdAt:new Date(file.lastModified).toISOString().slice(0,10)};target.references.push(ref);target.revision++;
      let saved=false;try{saved=await persist();}catch{}if(!saved){target.references=target.references.filter(item=>item!==ref);target.revision--;toast('저장 공간을 확인해 주세요. 자료를 연결하지 못했어요.');return;}
      if(plan===target){shell();toast('자료를 연결했어요.');}return;
    }
    if(e.target.dataset.iewScope==='builder'&&['radio','checkbox'].includes(e.target.type)){edit(e);return;}
    if(e.target.dataset.iewAssignMonth){const g=activeGoal(),item=g?.observations.find(row=>row.id===e.target.dataset.iewAssignMonth),selected=Number(e.target.value);if(item&&months().includes(selected)){item.month=selected;observationDrafts.delete(`${g.id}:${selected}`);touch();shell();}return;}
    if(e.target.dataset.iewFilter){filterRecords();return;}
    const kind=e.target.dataset.iewSwitch;if(!kind)return;
    if(kind==='month'){month=Number(e.target.value);domainViews.set(domainId,{goalId,month});shell();return;}
    if(formEditing||saving){shell();return;}
    if(kind==='template'){switchTemplate(e.target.value);return;}
    if(kind!=='period')return;
    const [year,term]=e.target.value.split('-').map(Number);
    if(Number.isInteger(year)&&year>=1900&&year<=2100&&[1,2].includes(term)){choose(year,term);shell();}
  }
  function filterRecords(){
    const kind=$('[data-iew-filter="type"]')?.value||'all',query=($('[data-iew-filter="query"]')?.value||'').trim().toLocaleLowerCase();
    $$('[data-iew-record-type]').forEach(card=>{card.hidden=(kind!=='all'&&card.dataset.iewRecordType!==kind)||!!query&&!card.textContent.toLocaleLowerCase().includes(query);});
    const empty=$('[data-iew-no-results]');if(empty)empty.hidden=$$('[data-iew-record-type]:not([hidden])').length>0;
    syncRecordSelection();
  }
  function syncRecordSelection(){
    const checked=$$('[data-iew-record]:checked').length,visible=$$('[data-iew-record-type]:not([hidden]) [data-iew-record]'),selected=visible.filter(box=>box.checked).length;
    $$('[data-iew-selected-count]').forEach(count=>count.textContent=String(checked));
    const note=$('[data-iew-hidden-selection]');if(note)note.hidden=checked===selected;
    const button=$('[data-iew-action="attach"]');if(button)button.disabled=!checked;
    const all=$('[data-iew-select-all]');if(all){all.checked=visible.length>0&&selected===visible.length;all.indeterminate=selected>0&&selected<visible.length;all.disabled=!visible.length;}
  }
  function moveStep(id,target,after=false){
    const order=orderedSteps(),from=order.indexOf(id),to=order.indexOf(target);
    if(from<0||to<0||from===to)return false;
    order.splice(from,1);const destination=order.indexOf(target)+(after?1:0);order.splice(destination,0,id);
    if(order.every((value,i)=>value===orderedSteps()[i]))return false;
    (plan.formSettings ||= {}).stepOrder=order;touch();shell();return true;
  }
  function startStepDrag(e){
    const button=e.target.closest('.iew-tabs [data-iew-action="section"]');
    if(!formEditing||!button)return;
    draggedStep=button.dataset.iewId;e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain',draggedStep);button.classList.add('iew-step-dragging');
  }
  function stopStepScroll(){if(dragScrollTimer)clearInterval(dragScrollTimer);dragScrollTimer=null;dragScrollDirection=0;}
  function overStep(e){
    const bar=e.target.closest('.iew-tabs');
    if(!formEditing||!draggedStep||!bar){stopStepScroll();return;}
    e.preventDefault();const rect=bar.getBoundingClientRect(),direction=e.clientX<rect.left+40?-1:e.clientX>rect.right-40?1:0;
    if(direction!==dragScrollDirection){stopStepScroll();dragScrollDirection=direction;if(direction)dragScrollTimer=setInterval(()=>{if(bar.isConnected)bar.scrollLeft+=direction*12;else stopStepScroll();},30);}
    const button=e.target.closest('.iew-tabs [data-iew-action="section"]');
    if(!button||button.dataset.iewId===draggedStep)return;
    e.dataTransfer.dropEffect='move';
    $$('.iew-step-drop-before,.iew-step-drop-after').forEach(item=>item.classList.remove('iew-step-drop-before','iew-step-drop-after'));
    button.classList.add(e.clientX<button.getBoundingClientRect().left+button.offsetWidth/2?'iew-step-drop-before':'iew-step-drop-after');
  }
  function dropStep(e){
    stopStepScroll();
    const button=e.target.closest('.iew-tabs [data-iew-action="section"]');
    if(!formEditing||!draggedStep||!button)return;
    e.preventDefault();const id=draggedStep;draggedStep=null;moveStep(id,button.dataset.iewId,e.clientX>=button.getBoundingClientRect().left+button.offsetWidth/2);
    $$('.iew-step-dragging,.iew-step-drop-before,.iew-step-drop-after').forEach(item=>item.classList.remove('iew-step-dragging','iew-step-drop-before','iew-step-drop-after'));
  }
  function stepKeydown(e){
    const button=e.target.closest('.iew-tabs [data-iew-action="section"]');
    if(!formEditing||!button||!e.altKey||!['ArrowLeft','ArrowRight'].includes(e.key))return;
    const order=orderedSteps(),id=button.dataset.iewId,i=order.indexOf(id),next=order[i+(e.key==='ArrowLeft'?-1:1)];
    if(!next)return;e.preventDefault();if(moveStep(id,next,e.key==='ArrowRight')){$$('.iew-tabs [data-iew-action="section"]').find(item=>item.dataset.iewId===id)?.focus();toast('단계 순서를 바꿨어요.');}
  }
  async function click(e){
    syncDomain(e.target);
    const openPicker=root?.querySelector('.iew-plan-preview-dropdown[open]');if(openPicker&&!openPicker.contains(e.target))openPicker.open=false;
    if(document.body.classList.contains('mockup-editing'))return;
    const button=e.target.closest('[data-iew-action]');if(!button)return;
    const action=button.dataset.iewAction,id=button.dataset.iewId,d=activeDomain(),g=activeGoal();
    if(action==='iep-settings'){if(!formEditing&&!saving)openSettings();}
    else if(action==='school-toggle'&&['adjust','timetable'].includes(id)){plan[id]=!plan[id];touch();shell();}
    else if(action==='neis')showNeis(button);
    else if(action==='choose-reference-file')root.querySelector('[data-iew-reference-file]')?.click();
    else if(action==='reset-template'&&library)resetLibraryTemplate();
    else if(action==='rename-template'&&library){
      dialog('템플릿 이름 수정',`<div class="mockup-dialog-fields"><label><span class="sr-only">템플릿 이름</span><input id="iew-template-name" maxlength="40" value="${esc(library.name)}"></label></div>`,'적용',()=>{
        const name=document.getElementById('iew-template-name').value.trim();
        if(!name){toast('템플릿 이름을 입력해 주세요.');return;}
        if(Object.entries(templates).some(([id,title])=>id!==library.id&&title===name)){toast('이미 사용 중인 템플릿 이름이에요.');return;}
        library.name=name;touch();
        root.querySelector('[data-template-name]').textContent=name;
      });
      const input=document.getElementById('iew-template-name');
      input.select();
      input.onkeydown=event=>{if(event.key==='Enter'&&!event.isComposing){event.preventDefault();input.closest('dialog').querySelector('[data-action="confirm-dialog"]').click();}};
    }
    else if(action==='toggle-form-edit'&&library){library.close();}
    else if(action==='toggle-form-edit'){const starting=!formEditing;if(starting){formStart=structuredClone(plan);formHistory=[];formHistoryLast=null;formEditing=true;}else{rememberTemplate();formEditing=false;formStart=null;formHistory=[];formHistoryLast=null;}personalGridSelection=[];personalGridActiveCellId=null;stageGridSelection=[];stageGridActive=null;stageGridKey=null;shell();if(formEditing)formHistoryLast=formSnapshot();if(starting){for(let parent=root.parentElement;parent&&parent!==document.body;parent=parent.parentElement)if(/auto|scroll/.test(getComputedStyle(parent).overflowY))parent.scrollTop=0;window.scrollTo(0,0);}}
    else if(action==='cancel-form-edit'&&formEditing)cancelForm();
    else if(formEditing&&!gridRequest&&/^(?:personal-)?stage-grid-(?:split|row-add|col-add)$/.test(action)){askGridCount(button,action);}
    else if(formEditing&&!gridRequest&&/^personal-grid-(?:split|row-add|col-add)$/.test(action)){askGridCount(button,action);}
    else if(action==='toggle-current-side'){if(usesGoalPreview())goalSideOpen=!goalSideOpen;else currentSideOpen=!currentSideOpen;if(usesGoalPreview()?goalSideOpen:currentSideOpen)currentSideDomain=domainId;const scroll=$('.iew-stage-scroll'),top=scroll?.scrollTop||0,x=window.scrollX,y=window.scrollY;shell();const next=$('.iew-stage-scroll');if(next)next.scrollTop=top;window.scrollTo(x,y);}
    else if(action==='preview-domain'){currentSideDomain=id;updateCurrentSide();const dropdown=button.closest('.iew-plan-preview-dropdown');if(dropdown){dropdown.open=false;dropdown.querySelector('summary')?.focus();}}
    else if(action==='cell-fill'&&formEditing){const color=button.dataset.iewFill;if(!['gray','white'].includes(color))return;const personal=section==='personal',layout=personal?plan.formSettings?.personalGrid:plan.formSettings?.stageGrids?.[stageGridKey],ids=personal?personalGridSelection:stageGridSelection,active=personal?personalGridActiveCellId:stageGridActive,selected=layout?.cells.filter(cell=>ids.includes(cell.id))||[];if(!selected.length){toast('먼저 편집할 셀을 선택해 주세요.');return;}const scroll=$('.iew-stage-scroll')||$('.iew-free-scroll'),top=scroll?.scrollTop||0;for(const cell of selected)cell.fill=color;personalGridSelection=[];personalGridActiveCellId=null;stageGridSelection=[];stageGridActive=null;touch();shell();const next=$('.iew-stage-scroll')||$('.iew-free-scroll');if(next)next.scrollTop=top;}
    else if(action.startsWith('stage-grid-')&&formEditing){stageGridAction(action.slice('stage-grid-'.length));}
    else if(action.startsWith('personal-grid-')&&formEditing){
      const layout=plan.formSettings?.personalGrid,selected=layout?.cells.filter(cell=>personalGridSelection.includes(cell.id))||[];if(!layout||!selected.length){toast('먼저 편집할 셀을 선택해 주세요.');return;}
      const first=selected[0];let next;
      try{
        if(action==='personal-grid-merge'){if(selected.length<2){toast('합칠 셀을 두 개 이상 선택해 주세요.');return;}const top=Math.min(...selected.map(c=>c.row)),left=Math.min(...selected.map(c=>c.col)),bottom=Math.max(...selected.map(c=>c.row+c.rowspan-1)),right=Math.max(...selected.map(c=>c.col+c.colspan-1)),inside=layout.cells.filter(c=>c.row<=bottom&&c.row+c.rowspan>top&&c.col<=right&&c.col+c.colspan>left);if(inside.some(c=>!personalGridSelection.includes(c.id))){toast('이어진 직사각형 셀을 모두 선택해 주세요.');return;}if(inside.some(c=>personalLayoutOps.parts(c).some(p=>p.ref?.startsWith('builder:')&&builder().fields.find(item=>`builder:${item.id}`===p.ref)?.type==='personal-table'))){toast('안에 표가 있는 셀은 합칠 수 없어요.');return;}next=personalLayoutOps.merge(layout,top,left,bottom,right);}
        else if(action==='personal-grid-split'){if(selected.length!==1){toast('나눌 셀 하나를 선택해 주세요.');return;}next=personalLayoutOps.divide(layout,first.id,gridRequest.rows,gridRequest.cols,uid);}
        else if(action==='personal-grid-row-add')next=insertGridCount(layout,'row',first.row+first.rowspan,gridRequest.count);
        else if(action==='personal-grid-col-add')next=insertGridCount(layout,'col',first.col+first.colspan,gridRequest.count);
        else if(action==='personal-grid-row-delete'||action==='personal-grid-col-delete'){
          const axis=action==='personal-grid-row-delete'?'row':'col',position=axis==='row'?first.row:first.col;next=personalLayoutOps.remove(layout,axis,position);
          dialog(axis==='row'?'줄을 삭제할까요?':'칸을 삭제할까요?','<p>선택한 줄이나 칸은 화면과 보고서에서 제외돼요. 기존 입력값은 보관돼요.</p>','삭제',()=>{const refs=new Set(next.cells.flatMap(personalLayoutOps.parts).filter(cell=>cell.kind==='value').map(cell=>cell.ref));for(const cell of next.archived||[])for(const part of personalLayoutOps.parts(cell))if(part.kind==='value'&&!refs.has(part.ref)){const fields=(plan.formSettings.fields ||= {});fields[part.ref]={...fields[part.ref],hidden:true};}if(axis==='row'&&Array.isArray(next.rowHeights))next.rowHeights.splice(position,1);if(axis==='col'&&Array.isArray(next.widths)){const removed=next.widths.splice(position,1)[0]||0;if(next.widths.length)next.widths[Math.min(position,next.widths.length-1)]+=removed;}plan.formSettings.personalGrid=next;personalGridSelection=[];touch();shell();},true);return;
        }else return;
      }catch(error){toast(error.message.includes('Split merged')?'합친 셀을 먼저 나눈 뒤 다시 시도해 주세요.':'선택한 셀은 이 작업을 할 수 없어요.');return;}
      plan.formSettings.personalGrid=next;personalGridSelection=[];touch();shell();
    }
    else if(action==='personal-table-add-column'){const item=builder().fields.find(field=>field.id===button.dataset.builderId);if(item?.type==='personal-table'){item.columns.push('새 칸');touch();shell();}}
    else if(action==='personal-table-delete-column'||action==='personal-table-delete-row'){const item=builder().fields.find(field=>field.id===button.dataset.builderId),index=Number(button.dataset.tableIndex);if(item?.type==='personal-table'){const values=(plan.builderValues[item.id] ||= {}),slot=builderSlot(item.step),parsed=builderParse(values[slot]),rows=Array.isArray(parsed)&&parsed.length?parsed:[item.columns.map(()=> '')],column=action==='personal-table-delete-column';if((column?item.columns.length:rows.length)<=1){toast(column?'칸은 하나 이상 있어야 해요.':'줄은 하나 이상 있어야 해요.');return;}dialog(column?'칸을 삭제할까요?':'줄을 삭제할까요?',column?'<p>이 칸에 입력한 내용도 함께 삭제돼요.</p>':'<p>이 줄에 입력한 내용도 함께 삭제돼요.</p>','삭제',()=>{if(column){item.columns.splice(index,1);rows.forEach(row=>row.splice(index,1));}else rows.splice(index,1);values[slot]=JSON.stringify(rows);touch();shell();},true);}}
    else if(action==='personal-table-add-row'){const item=builder().fields.find(field=>field.id===button.dataset.builderId);if(item?.type==='personal-table'){const values=(plan.builderValues[item.id] ||= {}),slot=builderSlot(item.step),parsed=builderParse(values[slot]),rows=Array.isArray(parsed)&&parsed.length?parsed:[item.columns.map(()=> '')];rows.push(item.columns.map(()=>''));values[slot]=JSON.stringify(rows);touch();shell();}}
    else if(action==='builder-scale'){const item=builder().fields.find(field=>field.id===button.dataset.builderId);if(item){const key=builderSlot(item.step),values=(plan.builderValues[item.id] ||= {}),value=button.dataset.builderValue;values[key]=values[key]===value?'':value;touch();shell();}}
    else if(action==='add-builder-section'&&formEditing)addBuilderSection();
    else if(action==='add-builder-field'&&formEditing)addBuilderField(button.dataset.builderSection,button.dataset.builderTitle);
    else if(action==='edit-builder-section'&&formEditing){const item=builder().sections.find(item=>item.id===button.dataset.builderId);if(item)dialog('이름 수정',`<div class="mockup-dialog-fields"><label><span class="sr-only">이름</span><input id="iew-builder-name" maxlength="60" value="${esc(item.title)}"></label></div>` ,'적용',()=>{const title=document.getElementById('iew-builder-name')?.value.trim();if(!title){toast('이름을 입력해 주세요.');return;}item.title=title;touch();shell();});}
    else if(action==='delete-builder-section'&&formEditing){const item=builder().sections.find(item=>item.id===button.dataset.builderId);if(item)dialog('섹션을 삭제할까요?',`<p>‘${esc(item.title)}’ 섹션과 항목이 화면과 산출물에서 제외돼요. 기존 내용은 보관돼요.</p>`,'삭제',()=>{item.hidden=true;touch();shell();},true);}
    else if(action==='delete-builtin-section'&&formEditing){const id=button.dataset.builderSection,title=button.dataset.builderTitle;dialog('섹션을 삭제할까요?',`<p>‘${esc(title)}’ 섹션과 항목이 화면과 산출물에서 제외돼요. 기존 내용은 보관돼요.</p>`,'삭제',()=>{if(!builder().hiddenSections.includes(id))builder().hiddenSections.push(id);touch();shell();},true);}
    else if(action==='scroll-steps'){$('.iew-tabs')?.scrollBy({left:Number(button.dataset.iewDirection)*260,behavior:'smooth'});}
    else if(action==='add-step'){
      if(!formEditing)return;
      const hidden=(plan.formSettings?.hiddenSteps||[]).filter(id=>id!=='meeting'&&(stepNames.some(([key])=>key===id)||(plan.customSteps||[]).some(item=>item.id===id)));
      const restore=hidden.length?`<div class="iew-restore-steps"><strong>삭제한 단계</strong>${hidden.map(id=>`<button class="button secondary" type="button" data-restore-step="${esc(id)}">${esc(stepTitle(id))} 복원</button>`).join('')}</div>`:'';
      dialog('단계 추가',`<div class="mockup-dialog-fields"><label><span class="sr-only">단계 이름</span><input id="iew-new-step-name" maxlength="60" placeholder="단계 이름"></label>${restore}</div>`,'추가',()=>{
        const name=document.getElementById('iew-new-step-name')?.value.trim();if(!name){toast('단계 이름을 입력해 주세요.');return;}
        const order=orderedSteps(),item={id:`custom-${uid()}`,name,content:''};(plan.customSteps ||= []).push(item);(plan.formSettings ||= {}).stepOrder=[...order,item.id];section=item.id;touch();shell();
      });
      const modal=document.getElementById('mockup-dialog');modal.querySelectorAll('[data-restore-step]').forEach(control=>control.addEventListener('click',()=>{
        const id=control.dataset.restoreStep,settings=plan.formSettings;if(!settings?.hiddenSteps?.includes(id))return;
        settings.hiddenSteps=settings.hiddenSteps.filter(item=>item!==id);
        if(settings.stepOrder&&!settings.stepOrder.includes(id)){
          const defaults=stepNames.map(([key])=>key),position=defaults.indexOf(id),following=position<0?null:defaults.slice(position+1).find(key=>settings.stepOrder.includes(key));
          const at=following?settings.stepOrder.indexOf(following):settings.stepOrder.length;settings.stepOrder.splice(at,0,id);
        }
        modal.close();section=id;touch();shell();toast('단계를 복원했어요.');
      }));
    }
    else if(action==='edit-step'){
      if(button.dataset.iewStep&&button.dataset.iewStep!=='document')editFormName('steps',button.dataset.iewStep,button.dataset.iewLabel);
    }
    else if(action==='edit-heading')editFormName('sections',button.dataset.iewKey,button.dataset.iewLabel);
    else if(action==='edit-field')editFormName('fields',`${button.dataset.iewScope}:${button.dataset.iewKey}`,button.dataset.iewLabel,button.dataset.iewRequired==='true');
    else if(action==='delete-personal-group'&&formEditing){
      const heading=button.closest('.iew-personal-group'),label=heading.querySelector('[data-personal-group-title]').textContent.trim(),keys=[];
      for(let item=heading.nextElementSibling;item&&!item.classList.contains('iew-personal-group');item=item.nextElementSibling){const control=item.querySelector('[data-iew-scope][data-iew-key]');if(control)keys.push(`${control.dataset.iewScope}:${control.dataset.iewKey}`);}
      dialog('구분을 삭제할까요?',`<p>‘${esc(label)}’ 구분과 안의 항목이 이 계획의 화면과 산출물에서 제외돼요. 기존 내용은 보관돼요.</p>`,'삭제',()=>{const settings=plan.formSettings ||= {};settings.fields ||= {};for(const key of keys)settings.fields[key]={...settings.fields[key],hidden:true};touch();shell();toast('구분을 삭제했어요.');},true);
    }
    else if(action==='delete-field'&&formEditing)confirmFormDelete('fields',`${button.dataset.iewScope}:${button.dataset.iewKey}`,button.dataset.iewLabel);
    else if(action==='delete-step'&&formEditing&&!button.disabled&&button.dataset.iewStep!=='document')confirmFormDelete('steps',button.dataset.iewStep,button.dataset.iewLabel);
    else if(action==='section'){if(id==='document'){if(section==='document')section=orderedSteps().includes(reportFrom)?reportFrom:orderedSteps().find(step=>!['document','meeting'].includes(step));else{if(section!=='records')reportFrom=section;else if(recordsFrom!=='document')reportFrom=recordsFrom;schoolOutput='all';section='document';}}else{if(id==='records'&&section!=='records')recordsFrom=section;section=id;}shell();}
    else if(action==='review-missing'){
      const selectedDomain=button.dataset.iewDomain?plan.domains.find(item=>item.id===button.dataset.iewDomain):activeDomain();if(!selectedDomain)return;
      domainId=selectedDomain.id;goalId=selectedDomain.goals.find(item=>item.id===button.dataset.iewGoal)?.id||selectedDomain.goals[0]?.id;section=button.dataset.iewSection;
      const observation=activeGoal()?.observations.find(item=>button.dataset.iewFocus===`iew-observation-behavior-${item.id}`);if(months().includes(Number(observation?.month))){month=Number(observation.month);observationState(activeGoal()).selected=observation.id;}shell();
      document.getElementById(button.dataset.iewFocus)?.focus();
    }
    else if(action==='toggle-report'){
      const card=button.closest('.iew-report-domain'),collapsed=card.classList.toggle('is-collapsed');
      button.setAttribute('aria-expanded',String(!collapsed));button.setAttribute('aria-label',`${card.querySelector('h2').textContent} 내용 ${collapsed?'펼치기':'접기'}`);button.innerHTML=`${collapsed?'펼치기':'접기'} <span aria-hidden="true">${collapsed?'⌄':'⌃'}</span>`;
    }
    else if(action==='domain'){domainId=id;goalId=activeDomain()?.goals[0]?.id;shell();}
    else if(action==='goal'){goalId=id;domainViews.set(domainId,{goalId,month});shell();}
    else if(action==='add-goal'){if(d.goals.length>=goalLimit){toast(`영역별 단기목표는 최대 ${goalLimit}개예요.`);return;}const item=goal();d.goals.push(item);goalId=item.id;domainViews.set(domainId,{goalId,month});touch();shell();document.getElementById(`iew-goal-text-${d.id}`)?.focus();}
    else if(action==='add-domain'){
      if(plan.domains.length>=domainLimit){toast(`영역은 최대 ${domainLimit}개까지 추가할 수 있어요.`);return;}
      dialog('영역 추가',`<div class="mockup-dialog-fields"><label><span class="sr-only">영역 이름</span><input id="iew-domain-name" maxlength="40" placeholder="영역 이름"></label></div>`,'추가',()=>{
        const name=document.getElementById('iew-domain-name')?.value.trim();if(!name)return;
        const item=domain(name);plan.domains.push(item);domainId=item.id;goalId=item.goals[0].id;touch();shell();
      });
      const modal=document.getElementById('mockup-dialog'),name=modal.querySelector('#iew-domain-name'),confirm=modal.querySelector('[data-action="confirm-dialog"]');
      const validate=()=>{confirm.disabled=!name.value.trim();};name.addEventListener('input',validate);validate();name.focus();
    }
    else if(action==='rename-domain'){
      const target=plan.domains.find(item=>item.id===id);if(!target)return;
      dialog('영역 이름 수정',`<div class="mockup-dialog-fields"><label><span class="sr-only">영역 이름</span><input id="iew-domain-name" maxlength="40" value="${esc(target.name)}"></label></div>` ,'적용',()=>{const name=document.getElementById('iew-domain-name')?.value.trim();if(!name){toast('영역 이름을 입력해 주세요.');return;}target.name=name;touch();shell();});
    }
    else if(action==='remove-domain'){
      const target=plan.domains.find(item=>item.id===id);if(!target)return;
      if(plan.domains.length<=1){toast('영역을 하나 이상 남겨 주세요.');return;}
      dialog('영역을 삭제할까요?',`<p>${esc(target.name)}의 목표와 관찰도 함께 삭제돼요. 연결한 기록은 계획 전체에 남아요.</p>`,'삭제',()=>{plan.references.forEach(ref=>{if(ref.domainId===target.id){delete ref.domainId;delete ref.goalId;}});plan.domains=plan.domains.filter(item=>item!==target);if(domainId===target.id){domainId=plan.domains[0].id;goalId=plan.domains[0].goals[0]?.id;}touch();shell();},true);
    }
    else if(action==='remove-goal'){
      if(d.goals.length===1){toast('단기목표를 하나 이상 남겨 주세요.');return;}
      dialog('목표를 삭제할까요?','<p>이 목표의 관찰 기록도 함께 삭제돼요. 연결한 기록은 계획 전체에 남아요.</p>','삭제',()=>{const removedIndex=d.goals.indexOf(g);plan.references.forEach(ref=>{if(ref.goalId===g.id){delete ref.domainId;delete ref.goalId;}});d.goals=d.goals.filter(item=>item!==g);goalId=d.goals[Math.min(removedIndex,d.goals.length-1)].id;touch();shell();},true);
    }
    else if(action==='observation'){const state=observationState(g);if(state.order.includes(id)){state.selected=id;shell();}}
    else if(action==='add-observation'){const state=observationState(g),draft=newObservation();state.drafts.push(draft);state.order.push(draft.id);state.selected=draft.id;shell();}
    else if(action==='remove-observation'){
      const state=observationState(g),draft=state.drafts.find(item=>item.id===id);
      const remove=()=>{const position=state.order.indexOf(id);state.order=state.order.filter(item=>item!==id);state.selected=state.order[Math.min(position,state.order.length-1)];};
      if(draft){state.drafts=state.drafts.filter(item=>item!==draft);remove();shell();}
      else dialog('관찰을 삭제할까요?','<p>이 목표에 작성한 관찰 기록이 삭제돼요.</p>','삭제',()=>{g.observations=g.observations.filter(item=>item.id!==id);remove();touch();shell();},true);
    }
    else if(action==='attach'){
      const keys=$$('[data-iew-record]:checked').map(el=>el.dataset.iewRecord),available=records(),target=$('#iew-reference-target')?.value;
      if(!keys.length){toast('연결할 기록을 선택해 주세요.');return;}
      const selected=keys.map(key=>available.find(item=>item.key===key)).filter(Boolean);
      if(selected.length!==keys.length){toast('기록이 바뀌었어요. 다시 확인해 주세요.');shell();return;}
      let added=0;for(const item of selected)if(!plan.references.some(ref=>ref.kind==='report'&&ref.key===item.key)){plan.references.push({id:uid(),key:item.key,kind:item.kind,title:item.title,fingerprint:item.fingerprint,...(target==='goal'?{domainId:d.id,goalId:g.id}:{})});added++;}
      if(!added){toast('이미 연결된 리포트예요.');return;}
      touch();shell();toast('선택한 기록을 연결했어요.');
    }
    else if(action==='detach'){plan.references=plan.references.filter(ref=>ref.id!==id);touch();shell();toast('기록 연결을 해제했어요.');}
    else if(action==='copy-domain'){const item=plan.domains.find(domain=>domain.id===id),body=button.closest('.iew-report-domain')?.querySelector('.iew-report-body');if(!item||!body)return;const lines=[item.name,...Array.from(body.querySelectorAll('h3,h4,.iew-report-rows>div,.iew-report-data-table tr,.iew-stage-report-table tr'),node=>node.matches('h3,h4')?node.textContent.trim():node.matches('tr')?[...node.children].map(cell=>cell.textContent.trim()).filter(Boolean).join(' · '):`${node.querySelector('dt')?.textContent.trim()}: ${node.querySelector('dd')?.textContent.trim()}`).filter(Boolean)];try{await navigator.clipboard.writeText(lines.join('\n'));toast('영역 내용을 복사했어요.');}catch{toast('복사하지 못했어요. 내용을 직접 선택해 주세요.');}}
    else if(action==='download'){
      const html=reportFile($('#iew-content').cloneNode(true));
      const url=URL.createObjectURL(new Blob(['\ufeff'+html],{type:'text/html;charset=utf-8'})),a=document.createElement('a');a.href=url;a.download=`케어릿-IEP-${plan.year}-${plan.term}학기.html`;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);toast('계획서를 내려받았어요.');
    }
    else if(action==='print')window.print();
  }
  function proposeFormChange(request){
    if(!root?.isConnected||!plan||!/바꿔|바꾸|변경|수정|추가/.test(request))return null;
    const changes=[],escapePattern=text=>Array.from(text,ch=>'.*+?^${}()|[]\\'.includes(ch)?String.fromCharCode(92)+ch:ch).join('');
    if(/추가/.test(request)){
      for(const id of orderedSteps()){
        if(id==='document')continue;
        const name=stepTitle(id),match=request.match(new RegExp(escapePattern(name)+'(?:\\s*단계)?(?:에|에다|에다가)\\s+(.+?)\\s*(?:항목)?(?:을|를)?\\s*추가'));
        if(!match)continue;
        let title=match[1].replace(/(?:항목)?(?:을|를)\s*$/,'').trim();
        const scoped=['current','plan','assessment'].includes(id),one=/현재\s*영역/.test(request),all=/모든\s*영역/.test(request);
        if(scoped&&!one&&!all)return {error:'모든 영역에 추가할지 현재 영역에만 추가할지 알려 주세요.'};
        if(scoped&&one&&id!==section)return {error:'현재 영역에 추가하려면 해당 단계를 먼저 열어 주세요.'};
        title=title.replace(/^(?:모든|현재)\s*영역(?:에|의)?\s*/,'').trim();
        if(!title||title.length>60)return {error:'추가할 항목 이름을 알려 주세요.'};
        if(/선택형|선택지/.test(request))return {error:'선택 항목은 양식 편집에서 선택지를 함께 입력해 주세요.'};
        const type=/날짜|생년월일/.test(title)?'date':/긴\s*글/.test(request)?'long':'short';
        changes.push({kind:'add-field',key:id,before:name,after:title,type,domainId:one?activeDomain()?.id:null});break;
      }
    }
    const step=request.match(/(\d+)\s*(?:번|단계)(?:\s*(?:단계|탭))?\s*(?:이름|제목)?(?:을|를)?\s*["'“]?([^"'”,，\n]{1,60}?)["'”]?\s*(?:으로|로)\s*(?:바꿔|바꾸|변경|수정)/);
    if(step){const id=orderedSteps()[Number(step[1])-1],title=step[2].trim();if(id==='document')return {error:'종합보고서·내보내기 단계의 이름은 변경할 수 없어요.'};if(id&&title&&title.length<=60)changes.push({kind:'steps',key:id,before:stepTitle(id),after:title});}
    const fieldDefs=[
      ...personalFields.map(([key,label])=>['personal',key,label]),...placementFields.map(([key,label])=>['support',key,label]),...supportFields.map(([key,label])=>['support',key,label]),...meetingFields.map(([key,label])=>['meeting',key,label]),
      ['domain','strength','강점'],['domain','needs','지도점'],['domain','longGoal','장기목적'],['domain','cumulative','영역별 누가기록'],['domain','semesterEvaluation','학기말 평가 보고'],
      ['goal','text','단기목표'],['goal','criterion','평가 기준'],['goal','instructionContext','지도 상황'],['goal','evaluation','평가 방법'],
      ['month','goal','월 목표'],['month','plan','월 실행계획'],['month','evaluation','월 평가'],
      ['observation','situation','어떤 상황이었나요?'],['observation','behavior','실제 행동'],['observation','support','제공한 도움'],['observation','evidence','근거 또는 메모']
    ];
    for(const [scope,key,original] of fieldDefs){
      const label=fieldTitle(scope,key,original);if(!label)continue;
      const prefix=escapePattern(label)+"[\\s\"'“”]*(?:을|를|은|는)?\\s*";
      const rename=request.match(new RegExp(prefix+'(?:이름(?:을|를)?\\s*)?[\"\'“]?([^\"\'”,，\\n]{1,60}?)[\"\'”]?\\s*(?:으로|로)\\s*(?:바꿔|바꾸|변경|수정)'));
      const title=rename?.[1]?.trim();
      if(title&&title!=='필수'&&title!=='선택')changes.push({kind:'fields',key:`${scope}:${key}`,before:label,after:title});
    }
    for(const d of plan.domains){
      const match=request.match(new RegExp(escapePattern(d.name)+'\\s*영역(?:의)?\\s*(?:이름)?(?:을|를)?\\s*[\"\'“]?([^\"\'”,，\\n]{1,40}?)[\"\'”]?\\s*(?:으로|로)\\s*(?:바꿔|바꾸|변경|수정)'));
      if(match?.[1]?.trim())changes.push({kind:'domain',key:d.id,before:d.name,after:match[1].trim()});
    }
    $$('[data-iew-heading-key], [data-iew-heading-step]').forEach(heading=>{
      const id=heading.dataset.iewHeadingStep;
      const label=id?stepTitle(id):[...heading.childNodes].filter(node=>node.nodeType===Node.TEXT_NODE).map(node=>node.textContent).join('').trim();
      if(!label)return;
      const match=request.match(new RegExp(escapePattern(label)+'\\s*(?:제목|이름)(?:을|를)?\\s*[\"\'“]?([^\"\'”,，\\n]{1,60}?)[\"\'”]?\\s*(?:으로|로)\\s*(?:바꿔|바꾸|변경|수정)'));
      if(match?.[1]?.trim()&&!changes.some(item=>id&&item.kind==='steps'&&item.key===id))changes.push({kind:id?'steps':'sections',key:id||heading.dataset.iewHeadingKey,before:label,after:match[1].trim()});
    });
    if(!changes.length)return null;
    const unique=new Set(changes.map(item=>`${item.kind}:${item.key}`));
    if(unique.size!==changes.length||changes.some((item,i)=>changes.some((other,j)=>i!==j&&item.kind==='fields'&&other.kind==='fields'&&item.before===other.before&&item.key!==other.key)))return {error:'같은 이름의 항목이 여러 개예요. 변경할 단계를 포함해서 다시 알려 주세요.'};
    return {id:uid(),planId:plan.id,revision:plan.revision,changes};
  }
  function applyFormProposal(proposal){
    if(!root?.isConnected||!proposal||plan.id!==proposal.planId||plan.revision!==proposal.revision)return false;
    if(proposal.changes.some(item=>!item.after||item.after.length>60||(item.kind==='steps'&&item.key==='document')||(item.kind==='domain'&&!plan.domains.some(d=>d.id===item.key))))return false;
    const settings=plan.formSettings ||= {};
    for(const item of proposal.changes){
      if(item.kind==='domain')plan.domains.find(d=>d.id===item.key).name=item.after;
      else if(item.kind==='add-field'){if(!orderedSteps().includes(item.key))return false;builder().fields.push({id:uid(),step:item.key,sectionId:`builtin:${item.key}:main`,sectionTitle:stepTitle(item.key),title:item.after,type:item.type,options:[],domainId:item.domainId||null});}
      else {settings[item.kind] ||= {};settings[item.kind][item.key]=item.kind==='fields'?{...settings[item.kind][item.key],title:item.after}:item.after;}
    }
    touch();shell();return true;
  }
  return {
    templates,prepareTemplate,
    selectedTemplate(i){return templateOf(state.iep.selectedSemester?.[i]);},
    assignTemplate(i,id){
      const selected=state.iep.selectedSemester ||= {};
      const previous=selected[i];
      selected[i]={...previous,level:personalTemplates[id]?.level||id,templateId:levels[id]?undefined:id};
      return ()=>{if(previous)selected[i]=previous;else delete selected[i];};
    },
    mount(element,recipient,editor=null){
      library=editor;if(editor)editor.name=templates[editor.id];formEditing=!!editor;formStart=formHistoryLast=null;formHistory=[];
      personalGridSelection=[];personalGridActiveCellId=null;stageGridSelection=[];stageGridActive=null;stageGridKey=null;
      root=element;index=recipient;if(!undoListenerInstalled){document.addEventListener('keydown',undoForm,true);undoListenerInstalled=true;}const date=currentDate().split('-').map(Number),term=date[1]>=3&&date[1]<=8?1:2,year=date[1]<=2?date[0]-1:date[0],selected=state.iep.selectedSemester?.[index];choose(selected?.year||year,selected?.term||term);if(library)formStart=structuredClone(plan);section=orderedSteps().find(id=>id!=='meeting');recordsFrom=section;reportFrom=section;currentSideOpen=false;goalSideOpen=false;currentSideDomain=null;root.addEventListener('pointerdown',e=>syncDomain(e.target),true);root.addEventListener('focusin',e=>syncDomain(e.target),true);root.addEventListener('input',edit);root.addEventListener('change',change);root.addEventListener('click',click);root.addEventListener('dragstart',startStepDrag);root.addEventListener('dragover',overStep);root.addEventListener('drop',dropStep);root.addEventListener('dragend',()=>{stopStepScroll();draggedStep=null;$$('.iew-step-dragging,.iew-step-drop-before,.iew-step-drop-after').forEach(item=>item.classList.remove('iew-step-dragging','iew-step-drop-before','iew-step-drop-after'));});root.addEventListener('keydown',event=>{const picker=root.querySelector('.iew-plan-preview-dropdown[open]');if(event.key==='Escape'&&picker&&picker.contains(event.target)){event.preventDefault();event.stopPropagation();picker.open=false;picker.querySelector('summary')?.focus();}});root.addEventListener('keydown',stepKeydown);root.addEventListener('keydown',builderKeydown);root.addEventListener('keydown',event=>{if((event.target.dataset.personalTitleScope||event.target.dataset.personalGroupTitle)&&event.key==='Enter'){event.preventDefault();event.target.blur();}});root.addEventListener('pointerdown',builderPointerDown);root.addEventListener('pointermove',builderPointerMove);root.addEventListener('pointerup',builderPointerEnd);root.addEventListener('pointercancel',builderPointerEnd);shell();if(library)formHistoryLast=formSnapshot();},
    isDirty(){return isDirty();},
    save(){return saveSemester();},
    proposeFormChange,
    applyFormProposal,
    suggestionContext(){
      if(!root?.isConnected)return null;
      const all=orderedSteps(),supportRoot=all.includes('placement')?'placement':all.includes('services')?'services':null,steps=all.filter(id=>id!=='meeting'&&(id!=='services'||supportRoot==='services')), available=records();
      const fields=(scope,items,obj,step=section)=>items.filter(([key,label])=>!fieldHidden(scope,key)&&stageFieldAllowed(step,scope,key)&&(scope!=='personal'||!personalCovered(key,label,obj))).map(([key,label])=>({key,title:fieldTitle(scope,key,label),value:String(obj?.[key]||'').slice(0,800),valueTruncated:String(obj?.[key]||'').length>800}));
      const visibleSection=(step,part='main')=>steps.includes(step)&&!builderSectionHidden(`builtin:${step}:${part}`);
      const byStep={personal:visibleSection('personal')?fields('personal',personalFields,{...plan.personal,name:plan.personal.name??state.recipients[index]?.name??''},'personal'):[],placement:[...(all.includes('placement')&&!builderSectionHidden('builtin:placement:main')?fields('support',placementFields,plan.support,'placement'):[]),...(all.includes('services')&&!builderSectionHidden('builtin:services:main')?fields('support',supportFields,plan.support,'services'):[])],services:[...(all.includes('placement')&&!builderSectionHidden('builtin:placement:main')?fields('support',placementFields,plan.support,'placement'):[]),...(all.includes('services')&&!builderSectionHidden('builtin:services:main')?fields('support',supportFields,plan.support,'services'):[])],meeting:visibleSection('meeting')?fields('meeting',meetingFields,plan.meeting,'meeting'):[],current:visibleSection('current')?fields('domain',[['strength','강점'],['needs','지도점'],...(plan.domains.some(item=>String(item.current||'').trim())?[['current','현재 수행 모습']]:[]),['educationalContent','교육내용']],activeDomain(),'current'):[],plan:[...(visibleSection('plan')?fields('domain',[['nuri','누리과정 관련 요소'],['longGoal','장기목적']],activeDomain(),'plan'):[]),...(visibleSection('plan','plan:단기목표')?fields('goal',[['text','단기목표'],['criterion','평가 기준'],['evaluation','평가 방법'],['method','교육방법']],{...activeGoal(),text:goalWithSupport(activeGoal())},'plan'):[])],assessment:visibleSection('assessment','assessment:평가 계획')?fields('goal',[['evaluation','평가 방법'],['criterion','평가 기준']],activeGoal(),'assessment'):[]};
      const custom=builder().fields.filter(item=>(steps.includes(item.step)||(supportRoot&&item.step==='services'&&all.includes('services')))&&stageFieldAllowed(item.step,'builder',item.id)&&!builderSectionHidden(item.sectionId)&&!fieldHidden('builder',item.id)&&builderAllowed(item)&&!builder().sections.find(owner=>`custom:${owner.id}`===item.sectionId)?.hidden).map(item=>{const value=String(builderDisplay(item,builderValue(item))||'');return {step:item.step,section:builderSectionTitle(item),title:fieldTitle('builder',item.id,item.title),value:value.slice(0,800),valueTruncated:value.length>800};});
      for(const item of stageBlankContext())custom.push({step:item.step,section:stepTitle(item.step),title:item.title,value:item.value.slice(0,800),valueTruncated:item.value.length>800});
      if(visibleSection('personal'))for(const cell of plan.formSettings?.personalGrid?.cells||[])for(const part of personalLayoutOps.parts(cell))if(part.kind==='blank'&&String(part.text||'').trim())custom.push({step:'personal',section:stepTitle('personal'),title:'표에 직접 입력한 내용',value:String(part.text).slice(0,800),valueTruncated:String(part.text).length>800});
      const refs=plan.references.filter(ref=>ref.kind==='report');
      const sources=refs.map(ref=>{const item=available.find(row=>row.key===ref.key);return item&&item.fingerprint===ref.fingerprint?{sourceId:ref.key,title:item.title,periodStart:item.from,periodEnd:item.to,createdAt:item.generated,summary:String(item.summary||'').slice(0,500),summaryTruncated:String(item.summary||'').length>500,domainId:ref.domainId||null,goalId:ref.goalId||null}:null;}).filter(Boolean);
      const files=plan.references.filter(ref=>ref.kind==='file').map(ref=>({sourceId:ref.id,kind:'file',title:ref.title,fileModifiedAt:ref.createdAt,summary:String(ref.text||''),summaryTruncated:!!ref.truncated}));
      const entries=school()?schoolContext():[];
      if(school()){custom.push(...entries);for(const id of schoolSteps)byStep[id]=[];}
      return {...(school()?{schoolLevel:levels[plan.level]}:{}),planId:plan.id,revision:plan.revision,year:plan.year,term:plan.term,activeStepId:section,activeDomainId:activeDomain()?.id||null,activeGoalId:activeGoal()?.id||null,steps:steps.map(id=>({id,title:id===supportRoot?'교육지원 계획':stepTitle(id),sections:builder().sections.filter(item=>(item.step===id||(id===supportRoot&&item.step==='services'))&&!item.hidden).map(item=>item.title),renamedSections:Object.entries(plan.formSettings?.sections||{}).filter(([key])=>key.startsWith(id+':')||(id===supportRoot&&key.startsWith('services:'))).map(([,title])=>title),fields:byStep[id]||[],customFields:custom.filter(item=>item.step===id||(id===supportRoot&&item.step==='services'))})),domains:plan.domains.map(d=>school()?schoolDomain(d,entries):({id:d.id,name:d.name,strength:!visibleSection('current')||fieldHidden('domain','strength')||!stageFieldAllowed('current','domain','strength')?'':d.strength,needs:!visibleSection('current')||fieldHidden('domain','needs')||!stageFieldAllowed('current','domain','needs')?'':d.needs,longGoal:!visibleSection('plan')||fieldHidden('domain','longGoal')||!stageFieldAllowed('plan','domain','longGoal')?'':d.longGoal,goals:d.goals.map(g=>({id:g.id,text:!visibleSection('plan','plan:단기목표')||fieldHidden('goal','text')||!stageFieldAllowed('plan','goal','text')?'':goalWithSupport(g),criterion:((!visibleSection('plan','plan:단기목표')||!stageFieldAllowed('plan','goal','criterion'))&&(!visibleSection('assessment','assessment:평가 계획')||!stageFieldAllowed('assessment','goal','criterion')))||fieldHidden('goal','criterion')?'':g.criterion,evaluation:((!visibleSection('plan','plan:단기목표')||!stageFieldAllowed('plan','goal','evaluation'))&&(!visibleSection('assessment','assessment:평가 계획')||!stageFieldAllowed('assessment','goal','evaluation')))||fieldHidden('goal','evaluation')?'':g.evaluation}))})),sources:[...sources.slice(0,26),...files],omittedSources:Math.max(0,sources.length-26),unavailableSources:refs.length-sources.length};
    },
    assistanceContext(){
      if(!root?.isConnected||!['personal','placement','related','services','current','plan','monthly','assessment','meeting'].includes(section))return null;
      const d=activeDomain(),g=activeGoal(),available=section==='assessment'?[]:records();
      const refs=section==='assessment'?[]:plan.references.filter(ref=>ref.kind==='report'&&(!ref.domainId||ref.domainId===d?.id)&&(!ref.goalId||ref.goalId===g?.id));
      const sources=refs.map(ref=>{const item=available.find(row=>row.key===ref.key);return item&&item.fingerprint===ref.fingerprint?{title:item.title,summary:(item.summary||'').slice(0,500),summaryTruncated:(item.summary||'').length>500}:null;}).filter(Boolean);
      const files=plan.references.filter(ref=>ref.kind==='file').map(ref=>({kind:'file',title:ref.title,fileModifiedAt:ref.createdAt,summary:String(ref.text||''),summaryTruncated:!!ref.truncated}));
      const visible=(scope,object)=>Object.fromEntries(Object.entries(object||{}).filter(([key])=>!fieldHidden(scope,key)));
      const support=visible('support',plan.support),steps=orderedSteps();
      for(const [key] of placementFields)if(!steps.includes('placement')||!stageFieldAllowed('placement','support',key))delete support[key];
      for(const [key] of supportFields)if(!steps.includes('services')||!stageFieldAllowed('services','support',key))delete support[key];
      const domain=d?visible('domain',{name:d.name,strength:d.strength,needs:d.needs,current:d.current,educationalContent:d.educationalContent,nuri:d.nuri,longGoal:d.longGoal}):null;
      if(domain)for(const key of ['strength','needs','current','educationalContent'])if(!steps.includes('current')||!stageFieldAllowed('current','domain',key))delete domain[key];
      if(domain)for(const key of ['nuri','longGoal'])if(!steps.includes('plan')||!stageFieldAllowed('plan','domain',key))delete domain[key];
      const goal=g?visible('goal',{text:goalWithSupport(g),supportLevel:g.supportLevel,criterion:g.criterion,instructionContext:g.instructionContext,activity:g.activity,method:g.method,evaluation:g.evaluation}):null;
      if(goal){for(const key of ['text','instructionContext','activity','method'])if(!steps.includes('plan')||!stageFieldAllowed('plan','goal',key))delete goal[key];if(!steps.includes('plan'))delete goal.supportLevel;}
      if(goal&&(!steps.includes('plan')||builderSectionHidden('builtin:plan:plan:단기목표'))){delete goal.text;delete goal.supportLevel;}
      if(goal&&((!steps.includes('assessment')||builderSectionHidden('builtin:assessment:assessment:평가 계획')||!stageFieldAllowed('assessment','goal','evaluation'))&&(!steps.includes('plan')||builderSectionHidden('builtin:plan:plan:단기목표')||!stageFieldAllowed('plan','goal','evaluation')))){delete goal.period;delete goal.evaluation;}
      if(goal&&((!steps.includes('plan')||builderSectionHidden('builtin:plan:plan:단기목표')||!stageFieldAllowed('plan','goal','criterion'))&&(!steps.includes('assessment')||builderSectionHidden('builtin:assessment:assessment:평가 계획')||!stageFieldAllowed('assessment','goal','criterion'))))delete goal.criterion;
      const added=builder().fields.filter(item=>item.step!=='meeting'&&steps.includes(item.step)&&stageFieldAllowed(item.step,'builder',item.id)&&!builderSectionHidden(item.sectionId)&&!fieldHidden('builder',item.id)&&builderAllowed(item)&&!builder().sections.find(owner=>`custom:${owner.id}`===item.sectionId)?.hidden).map(item=>({step:stepTitle(item.step),section:builderSectionTitle(item),name:fieldTitle('builder',item.id,item.title),value:builderDisplay(item,builderValue(item))}));
      if(section!=='assessment')for(const item of stageBlankContext())added.push({step:stepTitle(item.step),section:stepTitle(item.step),name:item.title,value:item.value});
      if(section!=='assessment'&&steps.includes('personal'))for(const cell of plan.formSettings?.personalGrid?.cells||[])for(const part of personalLayoutOps.parts(cell))if(part.kind==='blank'&&String(part.text||'').trim())added.push({step:stepTitle('personal'),section:stepTitle('personal'),name:'표에 직접 입력한 내용',value:part.text});
      if(school()){
        const entries=schoolContext(),subject=schoolDomain(d,entries);
        Object.assign(domain,subject);Object.assign(goal,subject.goals[0]);
        added.push(...entries.filter(item=>section!=='assessment'||item.section===d.name).map(item=>({step:levels[plan.level]+' '+stepTitle(item.step),section:item.section,name:item.title,value:item.value})));
      }
      return {selection:`${plan.id}:${section}:${d?.id||''}:${g?.id||''}`,revision:plan.revision,section,year:plan.year,term:plan.term,
        personal:section==='assessment'||!steps.includes('personal')?{}:visible('personal',{...plan.personal,name:plan.personal.name??state.recipients[index]?.name??''}),support:section==='assessment'?{}:support,domain,goal,addedFields:added,
        sources:[...sources.slice(0,26),...files],omittedSources:Math.max(0,sources.length-26),unavailableSources:refs.length-sources.length};
    },
    aiContext(kind){
      if(!root?.isConnected||section!=='plan')return null;
      const d=activeDomain(),g=activeGoal(),base={goal:'iew-goal-text',activity:'iew-activity',evaluation:'iew-evaluation',education:'iew-activity'}[kind],target=base&&d?`${base}-${d.id}`:base,control=document.getElementById(target);
      if(!control||!d||!g)return null;
      const targets=kind==='education'?['iew-activity','iew-method','iew-evaluation'].map(id=>`${id}-${d.id}`):null;
      if(targets?.some(id=>!document.getElementById(id)))return null;
      const available=records(),seen=new Set(),sources=plan.references.filter(ref=>ref.kind==='report'&&(!ref.goalId||ref.goalId===g.id)).map(ref=>{const record=available.find(item=>item.key===ref.key);if(!record||record.fingerprint!==ref.fingerprint||seen.has(ref.key))return null;seen.add(ref.key);return {kind:record.kind,title:record.title,text:(record.summary||'').slice(0,500)};}).filter(Boolean);
      return {draftId:`${plan.id}:${d.id}:${g.id}`,recipient:index,target,original:control.value,...(targets?{targets,originals:targets.map(id=>document.getElementById(id).value)}:{}),observation:orderedSteps().includes('current')?(d.current||''):'',goal:fieldHidden('goal','text')||builderSectionHidden('builtin:plan:plan:단기목표')?'':g.text,month:`${plan.year}-${plan.term}`,sources};
    }
  };
}
