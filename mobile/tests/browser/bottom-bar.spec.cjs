// The round bottom bar (owner, 2026-12-12): hides on the way down, More grows up, holding an icon shows shortcuts.
const {test,expect}=require('./google-fixture.cjs');
test.beforeEach(async({page})=>{await page.setViewportSize({width:390,height:844});});
const button=(page,name)=>page.getByRole('button',{name,exact:true}).last(); // The Overview has its own "More" link above the bar.
const hold=async(page,name)=>{const b=await page.getByRole('dialog').getByRole('button',{name,exact:true}).first().boundingBox();await page.mouse.move(b.x+b.width/2,b.y+25);await page.mouse.down();await page.waitForTimeout(700);await page.mouse.up();};
const topOf=async l=>(await l.boundingBox()).y;

test('the bar hides while scrolling down and returns on the way up',async({page,backend})=>{expect(backend.owner).toBeTruthy();
  await page.goto('/settings');const more=button(page,'More');await expect(more).toBeVisible();
  await page.screenshot({path:'test-results/bar-closed.png'});
  expect(await topOf(more)).toBeLessThan(844-50);
  await page.mouse.move(195,400);for(let i=0;i<5;i++){await page.mouse.wheel(0,90);await page.waitForTimeout(60);}
  await expect.poll(()=>topOf(more)).toBeGreaterThanOrEqual(844);
  await page.screenshot({path:'test-results/bar-hidden.png'});
  await page.mouse.wheel(0,-80);await expect.poll(()=>topOf(more)).toBeLessThan(844-50);
  await page.mouse.wheel(0,9000);await page.waitForTimeout(400);await page.mouse.wheel(0,-40);await page.waitForTimeout(400);
  await page.screenshot({path:'test-results/bar-end.png'});
});
test('More grows up with every page, and Close folds it',async({page,backend})=>{expect(backend.owner).toBeTruthy();
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto('/overview');await button(page,'More').click();
  for(const name of ['Classroom','Project Rooms','Clubs','Hisaab','Wellness','Journal','Careers','Profile','Settings','Close'])await expect(button(page,name)).toBeVisible();
  for(const name of ['Wardrobe','Activities'])await expect(page.getByRole('dialog').getByRole('button',{name,exact:true})).toHaveCount(0);
  await page.waitForTimeout(400);await page.screenshot({path:'test-results/bar-open.png'});
  await button(page,'Close').click();await expect(button(page,'Hisaab')).toHaveCount(0);await expect(button(page,'More')).toBeVisible();
  await button(page,'More').click();await page.waitForTimeout(400);await page.mouse.click(195,60);await expect(button(page,'Hisaab')).toHaveCount(0);
  await button(page,'More').click();await button(page,'Clubs').click();await expect(page).toHaveURL(/\/clubs/);await expect(button(page,'Close')).toHaveCount(0);
  expect(errors).toEqual([]);
});
test('holding an icon shows its shortcuts and can put the page on the bar',async({page,backend})=>{expect(backend.owner).toBeTruthy();
  await page.goto('/overview');await button(page,'More').click();await page.waitForTimeout(400);await hold(page,'Hisaab');
  await expect(button(page,'Add today’s spending')).toBeVisible();await expect(page).toHaveURL(/overview/);
  await page.waitForTimeout(200);await page.screenshot({path:'test-results/bar-hold.png'});
  await button(page,'Put on bottom bar').click();await button(page,'In place of Focus').click();
  await expect(button(page,'In place of Focus')).toHaveCount(0);await expect(button(page,'Focus')).toHaveCount(0);
  await hold(page,'Hisaab');await expect(button(page,'Open Hisaab')).toBeVisible();await expect(button(page,'Put on bottom bar')).toHaveCount(0);
  await page.mouse.click(195,60);await hold(page,'Careers');await button(page,'My CVs').click();await expect(page).toHaveURL(/cv-list/);
});
for(const path of ['/classroom','/deadline-editor','/timetable','/rooms','/room-editor','/join-room','/clubs','/join-club','/club-editor','/hisaab','/hisaab-report','/hisaab-ledger','/wellness','/wellness-log','/journal','/journal-entry','/career','/career-editor','/cv-list'])
test(`the shortcut page ${path} opens`,async({page,backend})=>{expect(backend.owner).toBeTruthy();
  const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto(path);await page.waitForTimeout(1500);
  await expect(page.getByText('A little off course.')).toHaveCount(0);await expect(page).toHaveURL(new RegExp(path.startsWith('/hisaab-')?'/hisaab-setup':path)) /* a new student sets Hisaab up first */;expect(errors).toEqual([]);
});
test('small phone and dark theme: the open bar fits',async({page,backend})=>{expect(backend.owner).toBeTruthy();
  await page.emulateMedia({colorScheme:'dark'});await page.goto('/overview');await button(page,'More').click();await page.waitForTimeout(500);
  await page.screenshot({path:'test-results/bar-dark.png'});
  await page.setViewportSize({width:320,height:568});await page.waitForTimeout(400);await page.screenshot({path:'test-results/bar-small.png'});
  await hold(page,'Hisaab');await page.waitForTimeout(300);await page.screenshot({path:'test-results/bar-small-hold.png'});
  for(const name of ['Add today’s spending','Put on bottom bar']){const b=await button(page,name).boundingBox();expect(b.y).toBeGreaterThanOrEqual(0);expect(b.y+b.height).toBeLessThanOrEqual(568);expect(b.x).toBeGreaterThanOrEqual(0);}
  const w=await page.evaluate(()=>[document.documentElement.scrollWidth,document.documentElement.clientWidth]);expect(w[0]).toBeLessThanOrEqual(w[1]);
});
