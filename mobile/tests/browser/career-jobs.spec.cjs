const {test,expect}=require('./google-fixture.cjs');
const button=(page,name)=>page.getByRole('button',{name,exact:true});
const shot=(page,name)=>page.screenshot({path:`test-results/career-${name}.png`,fullPage:true});

test('Paste a job: AI fills the usual form for review, saves as Saved, and spots duplicates',async({page,backend})=>{
  void backend;test.setTimeout(600000);
  // The fixture's init script also runs inside the sandboxed CV preview iframe, where localStorage is blocked on purpose.
  const errors=[];page.on('pageerror',e=>{if(!/document is sandboxed/.test(e.message))errors.push(e.message);});
  const sent=[];
  // The AI is mocked; the real function re-checks the same fields on the server.
  await page.route('**/functions/v1/mobile-ai-planner',async route=>{
    const body=route.request().postDataJSON();sent.push(body);
    if(body.action==='cv-match')return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({have:['React'],missing:['SQL'],suggestions:['Have you used SQL? If yes, add it to Skills.']})});
    if(body.action==='interview-prep')return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({questions:Array.from({length:8},(_,i)=>({question:`Question ${i+1}?`,tip:'Use a real example.'}))})});
    if(body.action!=='job-extract')return route.fallback();
    await route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({company:'Acme Labs',title:'Junior React Developer',location:'Lahore',arrangement:'Hybrid',jobType:'Internship',compensation:'PKR 60,000 a month',deadline:'2026-12-01',description:'Build React apps with our product team.',skills:['React','SQL']})});
  });
  await page.goto('/career');
  await button(page,'Paste a job').click();
  await expect(page.getByRole('textbox',{name:'Job link or text'})).toBeVisible({timeout:60000});
  await page.getByRole('textbox',{name:'Job link or text'}).fill('Junior React Developer at Acme Labs, Lahore (hybrid internship). PKR 60,000 a month. Apply by 1 December: https://acme.example/careers/42?utm_source=wa');
  await shot(page,'paste');
  await button(page,'Read this job').click();

  // The approved application form opens with the fields filled and a notice.
  await expect(page.getByText('Check this job',{exact:true})).toBeVisible({timeout:30000});
  await expect(page.getByText(/Filled by AI from the job you pasted/)).toBeVisible();
  await expect(page.getByText(/Deadline: 2026-12-01/)).toBeVisible();
  await expect(page.getByRole('textbox',{name:'Company'})).toHaveValue('Acme Labs');
  await expect(page.getByRole('textbox',{name:'Job title'})).toHaveValue('Junior React Developer');
  expect(sent.find(b=>b.action==='job-extract').text).not.toContain('https://');
  await shot(page,'review');
  await button(page,'Save application').click();
  await expect(page.getByText('Application saved.',{exact:true})).toBeVisible({timeout:30000});

  // Board: the saved job sits under Saved; moving it to Applied counts toward the weekly goal.
  await page.goto('/career');
  await expect(page.getByText('This week',{exact:true})).toBeVisible({timeout:60000});
  await expect(page.getByText('0 of 5 applications',{exact:true})).toBeVisible();
  await button(page,'Board view').click();
  await button(page,'Move Junior React Developer').click();
  await button(page,'Applied').click();
  await expect(page.getByText('1 of 5 applications',{exact:true})).toBeVisible({timeout:15000});
  await button(page,'Lower weekly goal').click();
  await expect(page.getByText('Goal 4',{exact:true})).toBeVisible();
  await shot(page,'board');

  // Pasting the same link again is caught.
  await page.goto('/career-import');
  await page.getByRole('textbox',{name:'Job link or text'}).fill('Same job again, see https://acme.example/careers/42 for the full details of the role');
  await button(page,'Read this job').click();
  await expect(page.getByText('You already saved this job',{exact:true})).toBeVisible({timeout:30000});
  await shot(page,'duplicate');
  await button(page,'Cancel').click();

  // A LinkedIn link on its own is never fetched; the student is asked for the text.
  await page.getByRole('textbox',{name:'Job link or text'}).fill('https://www.linkedin.com/jobs/view/123');
  await button(page,'Read this job').click();
  await expect(page.getByText(/can’t be read automatically/)).toBeVisible();

  // Phase 4: make a small CV, check it against the saved job, then prepare for the interview.
  await page.goto('/cv-list');
  await button(page,'New resume or CV').click();
  await button(page,'Use this template').click();
  await page.getByRole('textbox',{name:'Full name'}).fill('Sara Ahmed');
  await page.getByRole('textbox',{name:'Email'}).fill('sara@example.com');
  await button(page,'Skills').click();
  await page.getByRole('textbox',{name:'Add a skill'}).fill('React');
  await button(page,'Add Add a skill').click();
  await expect(page.getByText('Saved',{exact:true})).toBeVisible({timeout:15000});
  await page.goto('/career');
  await page.getByRole('button',{name:/^Open Junior React Developer at Acme Labs$/}).first().click();
  await button(page,'Check my CV').click();
  await button(page,'Check my CV').last().click();
  await expect(page.getByText('Your CV shows 1 of 2 key skills',{exact:true})).toBeVisible({timeout:30000});
  await expect(page.getByText('Have you used SQL? If yes, add it to Skills.',{exact:false})).toBeVisible();
  const match=sent.find(b=>b.action==='cv-match');
  expect(match.cv).toContain('React');expect(match.cv).not.toContain('sara@example.com');expect(match.cv).not.toContain('Sara Ahmed');
  await shot(page,'match');
  await page.goBack();
  await button(page,'Interview prep').click();
  await button(page,'Get 8 likely questions').click();
  await expect(page.getByText('8. Question 8?',{exact:true})).toBeVisible({timeout:30000});
  await button(page,'Save to notes').click();
  await expect(page.getByText('Saved to notes ✓',{exact:true})).toBeVisible();
  await shot(page,'prep');
  expect(errors).toEqual([]);
});
