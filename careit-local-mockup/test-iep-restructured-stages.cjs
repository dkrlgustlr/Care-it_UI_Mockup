const {chromium}=require('playwright'),{pathToFileURL}=require('url'),path=require('path'),assert=require('assert/strict');
(async()=>{const b=await chromium.launch({channel:'chrome',headless:true});const p=await b.newPage({viewport:{width:1440,height:900}});try{
 await p.goto(pathToFileURL(path.resolve('careit-mockup.html')).href+'#/iep');await p.locator('.iep-page').waitFor();
 const names=await p.locator('.iew-tabs button').allTextContents();assert.deepEqual(names.map(s=>s.trim()),['1. 인적사항·배경정보','2. 교육지원 계획','3. 현행수준','4. 교육목표·지도계획','5. 교육 평가']);
 await p.locator('.iew-tabs [data-iew-id="placement"]').click(); assert.equal(await p.locator('.iew-support-tabs button').count(),3);
 await p.locator('.iew-support-tabs [data-iew-id="services"]').click(); let control=p.locator('[data-iew-scope="support"]').first();await control.fill('가상 관련서비스 기록');
 await p.locator('.iew-support-tabs [data-iew-id="meeting"]').click(); control=p.locator('[data-iew-scope="meeting"][data-iew-key="notes"]');await control.fill('가상 회의 기록');
 await p.locator('.iew-tabs [data-iew-id="plan"]').click();assert(await p.locator('[data-iew-key="evaluation"]').isVisible());
 await p.locator('.iew-report-button').click();assert((await p.locator('#iew-content').innerText()).includes('가상 관련서비스 기록'));assert((await p.locator('#iew-content').innerText()).includes('가상 회의 기록'));
 await p.locator('.iew-tabs [data-iew-id="placement"]').click(); await p.getByRole('button',{name:'양식 편집',exact:true}).click();await p.locator('.iew-support-tabs [data-iew-id="meeting"]').click();assert(await p.getByRole('button',{name:'완료',exact:true}).isVisible());await p.getByRole('button',{name:'완료',exact:true}).click();assert.equal(await p.locator('[data-iew-scope="meeting"][data-iew-key="notes"]').inputValue(),'가상 회의 기록');
 await p.screenshot({path:'../tmp/iep-restructured.png',animations:'disabled'}); console.log('Stages, support subsections, saved data, report and edit mode passed');
 }finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});
