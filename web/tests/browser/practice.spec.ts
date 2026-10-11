import {test,expect,type BrowserContext} from '@playwright/test';
import {randomUUID} from 'node:crypto';
import {createStore} from '../../backend/lib/store';
import {teachingPdf} from '../helpers/study-pdf';
import {practiceFacts,practiceOutput} from '../helpers/practice-fixture';

async function seed(context:BrowserContext,baseURL:string){
  // Controlled fixtures are inserted only by tests into the isolated test database.
  // There is no public fixture-generation endpoint or production fallback.
  const store=createStore('.data/study-browser-tests.sqlite');
  try{const token=store.createGoogle(crypto.randomUUID(), 'UTC').token;const source=store.study.begin(token,{requestId:randomUUID(),title:'Practice fixture',filename:'practice.pdf',bytes:teachingPdf(practiceFacts)}).revision;
    store.study.finish(token,source.id,practiceFacts.map((text,i)=>({number:i+1,text,quality:'text'})));
    const job=store.practice.begin(token,{source:source.id,count:5,focus:null,requestId:randomUUID(),model:'authored-test-fixture'}).job;store.practice.complete(token,job.id,practiceOutput);
    await context.addCookies([{name:'studypilot_session',value:token,url:baseURL,httpOnly:true,sameSite:'Lax'}]);
    return {token,source};
  }finally{store.close();}
}
test('saved quiz check/skip/score, supporting source, retry, history and source deletion',async({page,context,baseURL})=>{
  const {source}=await seed(context,baseURL!);await page.goto('/study-help');await page.getByRole('button',{name:'Practice',exact:true}).click();
  await page.getByRole('button',{name:/Start quiz v1/}).click();
  await expect(page.getByText('Correct answer:',{exact:false})).toHaveCount(0);
  const answers=['0 C','Blood','Sunlight','Four'];
  for(let i=0;i<answers.length;i++){
    await page.getByRole('radio',{name:answers[i],exact:true}).check();await page.getByRole('button',{name:'Check answer',exact:true}).click();
    await expect(page.getByRole('heading',{name:i<3?'Correct':'Incorrect',exact:true})).toBeVisible();
    await page.getByRole('button',{name:'Next question',exact:true}).click();
  }
  page.once('dialog',d=>d.accept());await page.getByRole('button',{name:'Finish quiz',exact:true}).click();
  await expect(page.getByRole('heading',{name:'3/5 · 60%',exact:true})).toBeVisible();
  await expect(page.getByText('3 correct · 1 incorrect · 1 unanswered',{exact:true})).toBeVisible();
  await page.getByText('Report a question issue',{exact:true}).click();await page.getByLabel('Question issue',{exact:true}).fill('Please review the wording of this fixture question.');await page.getByRole('button',{name:'Submit issue',exact:true}).click();
  await expect(page.getByText(/Issue received:/)).toBeVisible();
  const queue=await (await page.request.get('/api/study/issues',{headers:{Authorization:'Bearer study-browser-fixture-key-not-for-production'}})).json();
  const issue=queue.find((r:any)=>r.content.source===source.id);
  expect((await page.request.post('/api/study/issues',{headers:{Authorization:'Bearer study-browser-fixture-key-not-for-production',Origin:baseURL!},data:{id:issue.id,state:'annotated',note:'Reviewed fixture wording; historical score is unchanged.'}})).ok()).toBeTruthy();
  await page.getByRole('button',{name:'Reload saved attempt',exact:true}).click();await expect(page.getByText(/Reviewed fixture wording/)).toBeVisible();
  await expect(page.getByRole('heading',{name:'3/5 · 60%',exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Ask AI about this question',exact:true}).click();await expect(page.getByLabel('Your AI question',{exact:true})).toHaveValue(/quiz version 1/);await expect(page.getByLabel('Include excerpt in copied question',{exact:true})).not.toBeChecked();await page.getByRole('button',{name:'Practice',exact:true}).click();
  await page.getByRole('button',{name:'View supporting page 5',exact:true}).click();
  await expect(page.getByRole('combobox',{name:'Source page',exact:true})).toHaveValue('5');
  await page.getByRole('button',{name:'Practice',exact:true}).click();await expect(page.getByRole('heading',{name:'3/5 · 60%',exact:true})).toBeVisible();
  await page.screenshot({path:'test-results/practice-desktop.png',fullPage:true});
  await page.getByRole('button',{name:'Retry same quiz',exact:true}).click();
  await expect(page.getByRole('button',{name:'Check answer',exact:true})).toBeVisible();await expect(page.getByText('Correct answer:',{exact:false})).toHaveCount(0);
  await page.reload();await page.getByRole('button',{name:'Practice',exact:true}).click();await page.getByText('Attempt history (2)',{exact:true}).click();await page.getByRole('button',{name:/Review attempt/}).click();await expect(page.getByRole('heading',{name:'3/5 · 60%',exact:true})).toBeVisible();
  await page.setViewportSize({width:375,height:812});expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();await page.screenshot({path:'test-results/practice-mobile.png',fullPage:true});
  page.once('dialog',d=>d.accept());await page.getByRole('button',{name:'Delete document',exact:true}).click();await expect(page.getByRole('heading',{name:'A home for your reading'})).toBeVisible();
  expect((await page.request.get(`/api/study/practice?source=${source.id}`)).status()).toBe(404);
});

test('Ask AI exact copying, stale edits, suggestions, persistence, clipboard denial, blocked tabs and account isolation',async({page,context,baseURL,browser})=>{
  const {source}=await seed(context,baseURL!);await page.goto('/study-help');await page.getByRole('button',{name:'Ask AI',exact:true}).click();
  await page.getByLabel('Your AI question',{exact:true}).fill('Explain why pressure matters.');
  await page.getByRole('button',{name:'Use source page 1 as excerpt',exact:true}).click();
  await expect(page.getByLabel('Complete outgoing preview',{exact:true})).not.toHaveValue(/Water freezes/);
  await page.evaluate(()=>Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async(value:string)=>{(window as any).fixtureClipboard=value;}}}));
  await page.getByRole('button',{name:'Copy question',exact:true}).click();
  await expect(page.getByText('Copied. Nothing was sent to an external provider.',{exact:true})).toBeVisible();
  expect(await page.evaluate(()=>(window as any).fixtureClipboard)).toBe(await page.getByLabel('Complete outgoing preview',{exact:true}).inputValue());
  await context.route('https://chatgpt.com/**',route=>route.fulfill({contentType:'text/html',body:'<title>External handoff test destination</title>'}));
  const popupPromise=page.waitForEvent('popup');await page.getByRole('button',{name:'Open ChatGPT',exact:true}).click();const popup=await popupPromise;await expect(popup).toHaveURL('https://chatgpt.com/');await popup.close();
  await expect(page.getByLabel('Your AI question',{exact:true})).toHaveValue('Explain why pressure matters.');
  await page.getByLabel('Include excerpt in copied question',{exact:true}).check();
  await expect(page.getByText('Your copied question is out of date.',{exact:true})).toBeVisible();
  await expect(page.getByRole('button',{name:'Copy updated question',exact:true})).toBeVisible();
  await expect(page.getByLabel('Complete outgoing preview',{exact:true})).toHaveValue(/Water freezes/);
  page.once('dialog',d=>d.dismiss());await page.getByRole('button',{name:'Worked example',exact:true}).click();await expect(page.getByLabel('Your AI question',{exact:true})).toHaveValue('Explain why pressure matters.');
  page.once('dialog',d=>d.accept());await page.getByRole('button',{name:'Worked example',exact:true}).click();await page.getByRole('button',{name:'Undo suggestion',exact:true}).click();
  await page.evaluate(()=>{Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:()=>Promise.reject(new Error('denied'))}});window.open=()=>null;});
  await page.getByRole('button',{name:'Copy updated question',exact:true}).click();await expect(page.getByText('Clipboard access failed. Select and copy the complete preview below.',{exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Open ChatGPT',exact:true}).click();await expect(page.getByText('New tab was blocked. Your draft is saved. Use the destination link below.',{exact:true})).toBeVisible();
  await expect(page.getByRole('link',{name:'Go directly to ChatGPT',exact:true})).toHaveAttribute('href','https://chatgpt.com/');
  await page.getByLabel('External provider',{exact:true}).selectOption('Claude');await expect(page.getByRole('link',{name:'Go directly to Claude',exact:true})).toHaveAttribute('href','https://claude.ai/');
  await page.reload();await page.getByRole('button',{name:'Ask AI',exact:true}).click();await expect(page.getByLabel('Your AI question',{exact:true})).toHaveValue('Explain why pressure matters.');await expect(page.getByLabel('Include excerpt in copied question',{exact:true})).toBeChecked();
  await page.setViewportSize({width:375,height:812});expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();await page.screenshot({path:'test-results/ask-ai-mobile.png',fullPage:true});
  const peer=await browser.newContext({baseURL});await peer.request.post('/api/workspace',{headers:{Origin:baseURL!},data:{kind:'guest',timezone:'UTC'}});expect((await peer.request.get(`/api/study/practice?source=${source.id}&draft=1`)).status()).toBe(404);await peer.close();
  await page.getByLabel('Your AI question',{exact:true}).fill('a'.repeat(4001));await expect(page.getByRole('button',{name:'Copy question',exact:true})).toBeDisabled();
});

test('practice requests reject foreign origins, missing identity, unavailable generation and unauthenticated issue review',async({request,baseURL})=>{
  expect((await request.get('/api/study/practice?source=unknown')).status()).toBe(401);
  expect((await request.post('/api/study/practice',{headers:{Origin:'https://untrusted.example'},data:{kind:'start'}})).status()).toBe(403);
  expect((await request.get('/api/study/issues')).status()).toBe(403);
  await request.post('/api/workspace',{headers:{Origin:baseURL!},data:{kind:'guest',timezone:'UTC'}});
  expect((await request.post('/api/study/practice',{headers:{Origin:baseURL!},data:{kind:'generate',id:'unknown',consent:true}})).status()).toBe(503);
});
