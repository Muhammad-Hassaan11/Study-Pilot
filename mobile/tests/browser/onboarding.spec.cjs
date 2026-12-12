// First-run steps, sign-in screen and the role's LMS side (spec 032). The account and its profile live in the real migrations.
const {test,expect}=require('./google-fixture.cjs');
const ROLE_COLUMNS=['role','role_context','interests','onboarded_at'];
const button=(page,name)=>page.getByRole('button',{name,exact:true});
const heading=(page,name)=>page.getByRole('heading',{name});
const radio=(page,name)=>page.getByRole('radio',{name});
const box=(page,name)=>page.getByRole('checkbox',{name});
const row=async backend=>(await backend.db.query('select display_name,role,role_context,interests,onboarded_at,revision::int from public.student_profiles where id=$1',[backend.owner])).rows[0];
const draft=(page,owner)=>page.evaluate(key=>JSON.parse(localStorage.getItem(key)),`studypilot.onboarding.v1.${owner}`);
const overview=page=>expect(button(page,'Open profile')).toBeVisible({timeout:30000});
const shot=async(page,name)=>{await page.waitForTimeout(450);await page.screenshot({path:`test-results/steps-${name}.png`});};
// The fixture's account has a name already. A new account has none.
const makeNew=backend=>backend.db.query("update public.student_profiles set display_name='' where id=$1",[backend.owner]);
const start=async(page,backend)=>{await makeNew(backend);await page.goto('/');await expect(heading(page,'First, what should we call you?')).toBeVisible({timeout:60000});};
const doubled=page=>page.evaluate(()=>{for(const e of document.querySelectorAll('[dir=auto],input')){const s=getComputedStyle(e);const f=parseFloat(s.fontSize),l=parseFloat(s.lineHeight);e.style.fontSize=f*2+'px';if(l)e.style.lineHeight=l*2+'px';}});
const fits=async page=>expect(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth)).toBe(true);

test('a new person answers every step once and reaches the Overview',async({page,backend})=>{
  test.setTimeout(150000);
  backend.user.user_metadata={full_name:'Student A'};
  const saves=[];page.on('request',r=>{if(r.url().includes('/rpc/save_student_profile')&&r.method()==='POST')saves.push(r.postDataJSON());});
  await start(page,backend);
  const name=page.getByRole('textbox',{name:'Full name'});
  await expect(name).toHaveValue('Student A');
  await name.fill('   ');await expect(button(page,'Continue')).toBeDisabled();
  await name.fill('Student Beta');
  await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow','1');
  await shot(page,'1-name');
  await button(page,'Continue').click();
  await expect(heading(page,'Who are you here as?')).toBeVisible();
  await shot(page,'2-role');
  await radio(page,/^Teacher/).click();
  await expect(heading(page,'Where do you teach?')).toBeVisible();
  await shot(page,'3-context');
  // Another role asks another question. Back keeps the choice on screen.
  await button(page,'Back').click();
  await expect(radio(page,/^Teacher/)).toHaveAttribute('aria-checked','true');
  await shot(page,'2-role-chosen');
  await radio(page,/^Working professional/).click();
  await expect(heading(page,'What kind of work do you do?')).toBeVisible();
  await expect(page.getByRole('radio')).toHaveCount(6);
  await button(page,'Back').click();await radio(page,/^Teacher/).click();
  await radio(page,/^University/).click();
  await expect(heading(page,'What are you into?')).toBeVisible();
  await expect(button(page,'Finish')).toBeDisabled();
  await expect(page.getByText('Pick at least 1')).toBeVisible();
  await box(page,/^Meetings/).click();await box(page,/^Money/).click();await box(page,/^AI$/).click();await box(page,/^Money/).click();
  await expect(page.getByText('2 selected')).toBeVisible();
  await shot(page,'4-interests');
  expect(saves).toHaveLength(0);
  await button(page,'Finish').click();
  await expect(heading(page,"You're all set, Student!")).toBeVisible();
  await expect(page.getByText('Your answers are saved.')).toBeVisible();
  await expect(page.getByText('Meetings',{exact:true})).toBeVisible();
  await shot(page,'5-done');
  const saved=await row(backend);
  expect([saved.display_name,saved.role,saved.role_context,saved.interests]).toEqual(['Student Beta','teacher','university',['meetings','topic-ai']]);
  expect(saved.onboarded_at).toBeTruthy();expect(saves).toHaveLength(1);
  expect(await draft(page,backend.owner)).toBeNull();
  await button(page,'Go to Kaivo →').click();await overview(page);
  await page.goto('/');await overview(page);
  await page.goto('/onboarding/role');await overview(page);
});

test('closing the app in the middle opens the same step with the same answers',async({page,backend})=>{
  test.setTimeout(120000);await start(page,backend);
  await page.getByRole('textbox',{name:'Full name'}).fill('Student A');await button(page,'Continue').click();
  await radio(page,/^Student/).click();await radio(page,/^College/).click();
  await expect(heading(page,'What are you into?')).toBeVisible();
  await box(page,/^Manage money/).click();
  await page.reload();
  await expect(box(page,/^Manage money/)).toHaveAttribute('aria-checked','true',{timeout:30000});
  await page.goto('/');
  await expect(box(page,/^Manage money/)).toHaveAttribute('aria-checked','true',{timeout:30000});
  await button(page,'Back').click();await expect(radio(page,/^College/)).toHaveAttribute('aria-checked','true');
  await button(page,'Back').click();await button(page,'Back').click();
  await expect(page.getByRole('textbox',{name:'Full name'})).toHaveValue('Student A');
});

test('skipping every step saves the defaults, and a waiting room invite opens at the end',async({page,backend})=>{
  test.setTimeout(120000);const token='a'.repeat(64);
  await page.addInitScript(t=>{if(!sessionStorage.getItem('once')){sessionStorage.setItem('once','1');localStorage.setItem('studypilot.pending-room-invite',JSON.stringify({token:t,at:Date.now()}));}},token);
  backend.user.user_metadata={name:'Student A'};await start(page,backend);
  for(const title of ['Who are you here as?','Where do you study?','What are you into?']){await button(page,'Skip').click();await expect(heading(page,title)).toBeVisible();}
  await button(page,'Skip').click();
  await expect(heading(page,"You're all set, Student!")).toBeVisible();await expect(page.getByText('Your answers are saved.')).toBeVisible();
  const saved=await row(backend);expect([saved.display_name,saved.role,saved.role_context,saved.interests]).toEqual(['Student A','student',null,[]]);expect(saved.onboarded_at).toBeTruthy();
  await button(page,'Go to Kaivo →').click();
  await expect(page.getByRole('textbox',{name:'Invite link or code'})).toHaveValue(token,{timeout:30000});
  expect(await page.evaluate(()=>localStorage.getItem('studypilot.pending-room-invite'))).toBeNull();
});

test('existing accounts open the Overview',async({page,backend})=>{
  test.setTimeout(120000);
  // As the migration leaves them: finished, without a role.
  await backend.db.query('update public.student_profiles set onboarded_at=now(),revision=3 where id=$1',[backend.owner]);
  await page.goto('/');await overview(page);
  // Made by an older app after the push: never marked, but in use.
  await backend.db.query('update public.student_profiles set onboarded_at=null where id=$1',[backend.owner]);
  await page.goto('/');await overview(page);
  expect((await row(backend)).onboarded_at).toBeNull();
});

test('without the new columns even a new account opens the Overview',async({page,backend})=>{
  await makeNew(backend);
  await backend.db.exec(`alter table public.student_profiles ${ROLE_COLUMNS.map(c=>`drop column ${c} cascade`).join(',')}`);
  await page.goto('/');await overview(page);
  await page.goto('/onboarding/name');await overview(page);
});

test('a server that does not answer opens the Overview, not the steps',async({page,backend})=>{
  test.setTimeout(120000);await start(page,backend);
  await page.waitForTimeout(500);
  await page.route('https://*.supabase.co/**',()=>{}); // never answers
  await page.goto('/');await overview(page);
});

test('answers that could not be saved do not hold anyone, and are sent at the next start',async({page,backend})=>{
  test.setTimeout(120000);await start(page,backend);let down=true;
  await page.route('**/rest/v1/rpc/save_student_profile',route=>down?route.abort('failed'):route.fallback());
  await page.getByRole('textbox',{name:'Full name'}).fill('Student A');await button(page,'Continue').click();
  await radio(page,/^Teacher/).click();await expect(heading(page,'Where do you teach?')).toBeVisible();
  await button(page,'Skip').click();await expect(heading(page,'What are you into?')).toBeVisible();await button(page,'Skip').click();
  await expect(page.getByText('Your answers are kept on this phone and will be sent later.')).toBeVisible();
  await expect(page.getByRole('alert')).toHaveCount(0);
  await shot(page,'5-done-later');
  await button(page,'Go to Kaivo →').click();await overview(page);
  expect((await row(backend)).role).toBeNull();
  down=false;await page.goto('/');await overview(page);
  await expect.poll(async()=>(await row(backend)).role).toBe('teacher');
  await expect.poll(()=>draft(page,backend.owner)).toBeNull();
});

test('a profile changed elsewhere meanwhile is read again and saved once more',async({page,backend})=>{
  test.setTimeout(120000);await start(page,backend);
  await page.getByRole('textbox',{name:'Full name'}).fill('Student A');await button(page,'Continue').click();
  await backend.db.query("update public.student_profiles set revision=5,bio='From the tablet' where id=$1",[backend.owner]);
  for(let i=0;i<3;i++){await button(page,'Skip').click();await page.waitForTimeout(400);}
  await expect(page.getByText('Your answers are saved.')).toBeVisible();
  expect((await row(backend)).revision).toBe(6);
  expect((await backend.db.query('select bio from public.student_profiles where id=$1',[backend.owner])).rows[0].bio).toBe('From the tablet');
});

test('Back on the first step signs out and removes the answers',async({page,backend})=>{
  test.setTimeout(120000);await start(page,backend);
  await page.getByRole('textbox',{name:'Full name'}).fill('Student A');
  expect((await draft(page,backend.owner)).name).toBe('Student A');
  await button(page,'Back to sign in').click();
  await expect(page.getByText('Sign out of Kaivo?')).toBeVisible();
  await shot(page,'sign-out');
  await button(page,'Cancel').click();await expect(heading(page,'First, what should we call you?')).toBeVisible();
  await button(page,'Back to sign in').click();await button(page,'Sign out').click();
  await expect(button(page,'Continue with Google')).toBeVisible({timeout:30000});
  expect(await page.evaluate(id=>Object.keys(localStorage).filter(k=>k.endsWith(id)||/^sb-.+-auth-token$/.test(k)),backend.owner)).toEqual([]);
});

test('sign-in shows one button, its waiting state, and comes back quietly',async({page})=>{
  await page.goto('/');
  await expect(heading(page,'Kaivo')).toBeVisible({timeout:60000});
  await expect(page.getByText('Calm for busy days.')).toBeVisible();
  await expect(page.getByRole('button')).toHaveCount(1);
  await shot(page,'0-sign-in');
  await page.emulateMedia({colorScheme:'dark'});await shot(page,'dark-0-sign-in');await page.emulateMedia({colorScheme:'light'});
  await page.setViewportSize({width:320,height:568});await doubled(page);await fits(page);
  await button(page,'Continue with Google').scrollIntoViewIfNeeded();await expect(button(page,'Continue with Google')).toBeInViewport();await shot(page,'large-0-sign-in');
  await page.setViewportSize({width:390,height:844});
  // Google's page answers with nothing, as when it is closed: the sign-in screen is back, without an error.
  await page.route('**/auth/v1/authorize**',route=>route.fulfill({status:204}));
  await page.evaluate(()=>{const real=crypto.subtle.digest.bind(crypto.subtle);crypto.subtle.digest=(...a)=>new Promise(done=>{window.letGo=()=>done(real(...a));});});
  await button(page,'Continue with Google').click();
  await expect(page.getByText('Signing in with Google…')).toBeVisible();await shot(page,'0-signing-in');
  await page.evaluate(()=>window.letGo());
  await expect(page.getByText('Signing in with Google…')).toHaveCount(0);await expect(button(page,'Continue with Google')).toBeEnabled();
  await expect(page.getByRole('alert')).toHaveCount(0);
});

test('the steps in dark, at double text size, and without sideways movement',async({page,backend})=>{
  test.setTimeout(150000);await page.emulateMedia({colorScheme:'dark',reducedMotion:'reduce'});
  await start(page,backend);await page.getByRole('textbox',{name:'Full name'}).fill('Student A');
  for(const step of ['1-name','2-role','3-context','4-interests']){
    await page.setViewportSize({width:390,height:844});
    if(step==='4-interests'){await box(page,/^Journaling/).click();await box(page,/^Music$/).click();}
    await shot(page,`dark-${step}`);
    await page.setViewportSize({width:360,height:740});await doubled(page);await fits(page);await shot(page,`large-${step}`);
    await page.goto('/');await expect(button(page,'Skip')).toBeVisible({timeout:30000});
    await button(page,'Skip').click();await page.waitForTimeout(300);
  }
  await page.setViewportSize({width:390,height:844});
  await expect(heading(page,"You're all set, Student!")).toBeVisible();await shot(page,'dark-5-done');
});

test('the LMS demo follows the role, also when a demo of the other side is on the phone',async({page,backend})=>{
  test.setTimeout(150000);
  await page.goto('/lms');
  await expect(page.getByRole('button',{name:/^Teacher demo/})).toBeVisible({timeout:60000});
  await page.getByRole('button',{name:/^Teacher demo/}).click();
  await expect(page).toHaveURL(/\/lms\/teach$/);
  await backend.db.query("update public.student_profiles set role='student' where id=$1",[backend.owner]);
  await page.goto('/lms');
  await expect(page).toHaveURL(/\/lms\/courses$/,{timeout:30000});
  await button(page,'Demo options').click();await button(page,'Remove demo').click();await button(page,'Remove demo').click();
  await expect(page.getByRole('button',{name:/^Student demo/})).toBeVisible({timeout:30000});
  await expect(page.getByRole('button',{name:/^Teacher demo/})).toHaveCount(0);
});
