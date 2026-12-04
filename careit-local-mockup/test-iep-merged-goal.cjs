const assert=require('node:assert/strict');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true});
 const page=await browser.newPage({viewport:{width:1440,height:900}});
 try{
  await page.goto(pathToFileURL(path.join(__dirname,'careit-mockup.html')).href+'#/iep');
  await page.evaluate(async()=>{const b=window.__careitAiBridge,p=b.state.iep.semesterPlans.find(p=>p.recipient===0),g=p.domains[0].goals[0];g.text='가상: 교사에게 다가간다.';g.instructionSupport='가상: 교사가 위치를 가리킨다.';await b.store.save(JSON.stringify(b.state));});
  await page.reload();await page.locator('[data-iew-id="plan"]').click();
  assert.equal(await page.getByLabel('단기목표 · 지원 방법',{exact:true}).count(),1);
  assert.equal(await page.locator('#iew-instruction-support').count(),0);
  const field=page.locator('#iew-goal-text'),initial=await field.inputValue();
  assert(initial.includes('가상: 교사에게 다가간다.'));
  assert(initial.includes('가상: 교사가 위치를 가리킨다.'));
  await page.getByRole('button',{name:'양식 편집',exact:true}).click();
  assert.equal(await page.getByLabel('단기목표 · 지원 방법',{exact:true}).count(),1);
  assert.equal(await page.locator('#iew-instruction-support').count(),0);
  await page.getByRole('button',{name:'완료',exact:true}).click();
  await field.fill(initial+' 추가');
  await page.reload();await page.locator('[data-iew-id="plan"]').click();
  const saved=await page.locator('#iew-goal-text').inputValue();assert.equal(saved,initial+' 추가');
  await page.locator('[data-iew-id="assessment"]').click();
  assert((await page.locator('.iew-assessment-goal').innerText()).includes('가상: 교사가 위치를 가리킨다.'));
  console.log('Merged goal preserves old support, edits, form mode and assessment');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
