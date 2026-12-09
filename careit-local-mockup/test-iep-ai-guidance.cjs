const assert=require('node:assert/strict');
const fs=require('node:fs');
const {chromium}=require('playwright');
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true});
 const page=await browser.newPage({viewport:{width:1600,height:900}});
 const requests=[];let invalidKind='range',blockNext=false,releaseBlocked=null,transient=false,empty=false;
 try{
  await page.route('**/careit-mockup.html',r=>r.fulfill({status:200,contentType:'text/html',body:fs.readFileSync('careit-mockup.html')}));
  await page.route('**/api/local-ai/**',async r=>{
   const url=r.request().url();let result={};
   if(url.endsWith('/status'))result={connected:true};
   else if(url.endsWith('/models'))result={models:[{slug:'gpt-6-luna'}]};
   else if(url.endsWith('/respond')){
    requests.push(r.request().postDataJSON());
    const turn=JSON.stringify(requests.at(-1).turn);
    if(blockNext&&turn.includes('입력 자료 정리 단계입니다')){blockNext=false;await new Promise(resolve=>{releaseBlocked=resolve;});}
    if(turn.includes('입력 자료 정리 단계입니다')&&transient){transient=false;return r.fulfill({status:502,contentType:'application/json',body:JSON.stringify({error:'응답을 완료하지 못했어요.',code:'response.failed'})});}
    if(turn.includes('입력 자료 정리 단계입니다')&&empty){empty=false;return r.fulfill({status:200,contentType:'application/json',body:JSON.stringify({text:'\n',output:[]})});}
    result=turn.includes('최종 검토 단계입니다')?{text:JSON.stringify({goals:[{short_term_goal:!turn.includes('이전 결과 오류')&&invalidKind==='goal'?'가상: 교사에게 말로 휴식을 요청한다':'음식을 뜬다.',evaluation_percent:invalidKind==='always'||(!turn.includes('이전 결과 오류')&&invalidKind==='range')?110:60,instruction_context:'점심 식사',support_method:invalidKind==='missing'?'지원 방법 미정':(!turn.includes('이전 결과 오류')&&invalidKind==='mismatch'?'몸짓 촉진: 손으로 가리킨다.':'시범·모델링: 교사가 동작을 보여준다.'),support_score:invalidKind==='missing'?null:6}],rationale:'행동 순서',assumptions:['지원은 제안'],review_items:['평가 기간 확인']}),output:[]}:
     turn.includes('입력 자료 정리 단계입니다')?{text:'비공개 분석',output:[]}:
     turn.includes('다음 내부 분석은 검토용')?{text:'검사 전 초안',output:[]}:
     requests.length===2?{output:[{type:'function_call',name:'interact',call_id:'test-call',arguments:JSON.stringify({action:'fill',target:'단기목표',value:'자동 변경 시도'})}]}:{text:'어떤 도움을 받나요?',output:[]};
   }
   return r.fulfill({status:200,contentType:'application/json',body:JSON.stringify(result)});
  });
  await page.goto('http://127.0.0.1:8767/careit-mockup.html#/iep');
  await page.waitForFunction(()=>document.querySelector('[data-ai-local-controls]')?.hidden);
  await page.locator('[data-iew-id="current"]').click();
  await page.getByLabel('강점 및 현행수준',{exact:true}).fill('가상: 그림을 선택한다');
  await page.locator('[data-iew-id="plan"]').click();
  await page.locator('#iew-longGoal').fill('가상: 원하는 활동을 표현한다');
  await page.locator('#iew-goal-text').fill('가상: 그림을 가리킨다');
  async function menu(){const before=await page.locator('.ai-chat-message.assistant').count();await page.getByRole('button',{name:'AI 작성 도움'}).click();await page.waitForFunction(n=>document.querySelectorAll('.ai-chat-message.assistant').length>n,before);const menu=page.locator('.ai-chat-message.assistant').last();await menu.getByRole('button',{name:'4. 교육목표·지도계획',exact:true}).click();await page.waitForFunction(n=>document.querySelectorAll('.ai-chat-message.assistant').length>n+1,before);return page.locator('.ai-chat-message.assistant').last();}
  let m=await menu();
  for(const label of ['장기목적 찾기','목표 구체화하기','단기목표 나누기'])assert.equal(await m.getByRole('button',{name:label,exact:true}).count(),1);
  assert.equal(requests.length,0);
  await m.getByRole('button',{name:'목표 구체화하기'}).click();
  assert.equal(requests.length,0);
  await page.locator('.ai-chat-message.assistant').last().getByRole('button',{name:'인지',exact:true}).click();
  await page.waitForFunction(()=>!document.querySelector('.ai-chat-loading'));
  assert(JSON.stringify(requests[0]).includes('선택한 단기목표가'));
  assert.equal(await page.locator('.ai-chat-message.user').filter({hasText:'IEP 작성 도움:'}).count(),0);
  assert(JSON.stringify(requests[0]).includes('한 기회의 시작과 끝'));
  assert(JSON.stringify(requests[0]).includes('가상: 그림을 가리킨다'));
  await page.locator('#ai-chat-input').fill('언어적 도움을 받습니다');
  await page.locator('#ai-chat-input').press('Enter');
  await page.waitForFunction(()=>!document.querySelector('.ai-chat-loading'));
  assert.equal(await page.locator('.ai-chat-message.user').filter({hasText:'언어적 도움을 받습니다'}).count(),1);
  assert(JSON.stringify(requests[1]).includes('목표 구체화'));
  assert(JSON.stringify(requests[2]).includes('입력란은 변경하지 않았어요'));
  assert.equal(await page.locator('#iew-goal-text').inputValue(),'가상: 그림을 가리킨다');
  m=await menu();await m.getByRole('button',{name:'장기목적 찾기'}).click();await page.locator('.ai-chat-message.assistant').last().getByRole('button',{name:'인지',exact:true}).click();await page.waitForFunction(()=>!document.querySelector('.ai-chat-loading'));
  assert(JSON.stringify(requests[3]).includes('가족의 바람'));
  await page.locator('#iew-longGoal').fill('가상: 교사에게 말로 휴식을 요청한다');
  m=await menu();await m.getByRole('button',{name:'단기목표 나누기'}).click();await page.locator('.ai-chat-message.assistant').last().getByRole('button',{name:'인지',exact:true}).click();await page.waitForFunction(()=>!document.querySelector('.ai-chat-loading'));
  assert.equal(requests.length,8);
  assert(JSON.stringify(requests[4]).includes('입력 자료 정리 단계입니다'));
  assert(JSON.stringify(requests[5]).includes('비공개 분석'));
  assert(JSON.stringify(requests[6]).includes('검사 전 초안'));
  assert(JSON.stringify(requests[7]).includes('이전 결과 오류'));
  const response=await page.locator('.ai-chat-message.assistant').last().innerText();
  for(const item of ['단기목표','평가 기준','지도 상황','지원 방법','제안 근거','확인 사항'])assert(response.includes(item));
  assert(!response.includes('비공개 분석'));
  const prompt=JSON.stringify(requests[4]);
  assert(prompt.includes('그 단계의 새 행동만'));
  assert(prompt.includes('지원이나 평가 비율만 바꾸어 다른 목표로 만들지 않는다'));
  assert(prompt.includes('마지막 단기목표와 장기목적의 완성 행동은 달라야'));
  assert(prompt.includes('행동 난이도 점수나 지원과 행동의 합산 점수는 사용하지 않는다'));
  assert(prompt.includes('전체 기회 중 성공률'));
  assert(!prompt.includes('도착점으로 항상 20점'));
  assert(!prompt.includes('앞 행동에 누적'));
  assert(prompt.includes('가상: 교사에게 말로 휴식을 요청한다'));
  assert(!prompt.includes('가상: 원하는 활동을 표현한다'));
  assert(!prompt.includes('가상: 그림을 가리킨다'));
  assert(response.includes('60% 이상'));
  assert(prompt.includes('교사가 해당 목표에 지정한'));
  assert(prompt.includes('말 시범을 따라 말하기'));
  assert(JSON.stringify(requests[6]).includes('일괄 임시값 60'));
  assert(!prompt.includes('서론이나 표 없이 단기목표 문장만'));
  invalidKind='goal';
  m=await menu();await m.getByRole('button',{name:'단기목표 나누기'}).click();await page.locator('.ai-chat-message.assistant').last().getByRole('button',{name:'인지',exact:true}).click();await page.waitForFunction(()=>!document.querySelector('.ai-chat-loading'));
  assert.equal(requests.length,12);
  assert(JSON.stringify(requests[11]).includes('장기목적과 같습니다'));
  assert((await page.locator('.ai-chat-message.assistant').last().innerText()).includes('음식을 뜬다'));
  invalidKind='always';
  m=await menu();await m.getByRole('button',{name:'단기목표 나누기'}).click();await page.locator('.ai-chat-message.assistant').last().getByRole('button',{name:'인지',exact:true}).click();await page.waitForFunction(()=>!document.querySelector('.ai-chat-loading'));
  assert.equal(requests.length,16);
  const failed=await page.locator('.ai-chat-message.assistant').last().innerText();
  assert(failed.includes('형식을 확인하지 못했어요'));
  assert(!failed.includes('음식을 뜬다'));

  invalidKind='none';blockNext=true;
  m=await menu();await m.getByRole('button',{name:'단기목표 나누기'}).click();await page.locator('.ai-chat-message.assistant').last().getByRole('button',{name:'인지',exact:true}).click();
  for(let i=0;i<100&&!releaseBlocked;i++)await new Promise(resolve=>setTimeout(resolve,20));
  assert(releaseBlocked);
  await page.locator('#iew-longGoal').fill('가상: 수정된 최신 장기목적');
  releaseBlocked();
  await page.waitForFunction(()=>!document.querySelector('.ai-chat-loading'));
  assert((await page.locator('.ai-chat-message.assistant').last().innerText()).includes('계획 내용이 바뀌어'));
  assert.equal(await page.locator('#iew-longGoal').inputValue(),'가상: 수정된 최신 장기목적');
  transient=true;empty=true;const before=requests.length;
  m=await menu();await m.getByRole('button',{name:'단기목표 나누기'}).click();await page.locator('.ai-chat-message.assistant').last().getByRole('button',{name:'인지',exact:true}).click();await page.waitForFunction(()=>!document.querySelector('.ai-chat-loading'));
  assert.equal(requests.length,before+5);
  assert((await page.locator('.ai-chat-message.assistant').last().innerText()).includes('음식을 뜬다'));
  invalidKind='mismatch';const beforeMismatch=requests.length;
  m=await menu();await m.getByRole('button',{name:'단기목표 나누기'}).click();await page.locator('.ai-chat-message.assistant').last().getByRole('button',{name:'인지',exact:true}).click();await page.waitForFunction(()=>!document.querySelector('.ai-chat-loading'));
  assert.equal(requests.length,beforeMismatch+4);
  assert(JSON.stringify(requests.at(-1)).includes('지원 방식과 점수가 일치하지'));
  invalidKind='missing';
  m=await menu();await m.getByRole('button',{name:'단기목표 나누기'}).click();await page.locator('.ai-chat-message.assistant').last().getByRole('button',{name:'인지',exact:true}).click();await page.waitForFunction(()=>!document.querySelector('.ai-chat-loading'));
  const missing=await page.locator('.ai-chat-message.assistant').last().innerText();
  assert(missing.includes('지원 점수 미정'));
  assert(!missing.includes('(0점)'));
  console.log('IEP guidance: three tasks, follow-up, no-token menu and no overwrite passed');
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1});
