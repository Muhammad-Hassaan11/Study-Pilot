const {test,expect}=require('./google-fixture.cjs');
test('Focus start, pause, navigation, relaunch, goal validation and early end',async({page,backend})=>{
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto('/overview');
  await expect(page.getByText('Start your study streak.',{exact:true})).toBeVisible();
  await page.screenshot({path:'test-results/overview-empty-390.png',fullPage:true});
  await page.getByRole('button',{name:'Start focus',exact:true}).click();
  await expect(page.getByRole('button',{name:'Start session',exact:true})).toBeVisible();
  await expect(page.getByRole('button',{name:'Timetable',exact:true})).toHaveCount(0);
  await page.getByRole('button',{name:'Start session',exact:true}).click();
  await page.getByRole('button',{name:'Pause session',exact:true}).click();
  await expect(page.getByText('Paused',{exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Back',exact:true}).click();
  await page.getByRole('button',{name:'Resume focus',exact:true}).click();await page.reload();
  await expect(page.getByRole('button',{name:'Resume session',exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Focus options',exact:true}).click();await page.getByRole('button',{name:'Daily goal',exact:true}).click();
  await page.getByRole('textbox',{name:'Goal in minutes',exact:true}).fill('26');await page.getByRole('button',{name:'Save goal',exact:true}).click();
  await expect(page.getByText('Use 25–480 minutes in steps of 5.',{exact:true})).toBeVisible();
  await page.getByRole('textbox',{name:'Goal in minutes',exact:true}).fill('50');await page.getByRole('button',{name:'Save goal',exact:true}).click();
  await expect(page.getByText('0 / 50 min',{exact:true})).toBeVisible();
  await page.getByRole('button',{name:'End session',exact:true}).click();await page.getByRole('button',{name:'Keep studying',exact:true}).click();
  await expect(page.getByRole('button',{name:'Resume session',exact:true})).toBeVisible();
  await page.getByRole('button',{name:'End session',exact:true}).click();await page.getByRole('button',{name:'End without credit',exact:true}).click();
  await expect(page.getByRole('button',{name:'Start session',exact:true})).toBeVisible();
  for(const width of [320,390,430]){await page.setViewportSize({width,height:844});await page.screenshot({path:`test-results/focus-idle-${width}.png`,fullPage:true});expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);}
  expect(errors).toEqual([]);
});
test('isolated R2 fixture restores 18:42, session 3, 50 minutes and completes only once',async({page,backend})=>{
  await page.goto('/overview');
  const fixture=await page.evaluate((owner)=>{
    const at=Date.now();
    const base={owner,courseId:null,courseName:'Applied Physics',setId:crypto.randomUUID(),duration:1500,timezone:'UTC',revision:0};
    const sessions=[1,2].map(ordinal=>({...base,id:crypto.randomUUID(),ordinal,status:'completed',active:1500,resumed:null,expiry:at-(3-ordinal)*1600000,finished:at-(3-ordinal)*1600000,created:at-(4-ordinal)*1600000,updated:at-(3-ordinal)*1600000}));
    const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'UTC',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(at),date=Object.fromEntries(parts.map(p=>[p.type,p.value]));
    const credits=sessions.map(s=>({sessionId:s.id,seconds:1500,at:s.finished,timezone:'UTC',date:`${date.year}-${date.month}-${date.day}`}));
    sessions.push({...base,id:crypto.randomUUID(),ordinal:3,status:'paused',active:378,resumed:null,expiry:null,finished:null,created:at-378000,updated:at});
    return {owner,sessions,credits,goal:100,reminder:false,preferenceRevision:0};
  },backend.owner);
  await backend.db.query('insert into public.mobile_study values($1,$2,now()) on conflict(owner) do update set document=$2',[backend.owner,JSON.stringify(fixture)]);
  await page.goto('/focus');await expect(page.getByText('18:42',{exact:true})).toBeVisible();await expect(page.getByText('50 / 100 min',{exact:true})).toBeVisible();await expect(page.getByText('SESSION 3 OF 4',{exact:true})).toBeVisible();
  await page.screenshot({path:'test-results/focus-r2-paused-390.png',fullPage:true});
  const now=Date.now();Object.assign(fixture.sessions[2],{status:'running',active:1499,resumed:now-2000,expiry:now-1000,updated:now-2000});
  await backend.db.query('update public.mobile_study set document=$2 where owner=$1',[backend.owner,JSON.stringify(fixture)]);
  await page.evaluate(owner=>localStorage.removeItem(`studypilot.study.v1.${owner}`),backend.owner);
  await page.reload();await expect(page.getByText('75 / 100 min',{exact:true})).toBeVisible();await expect(page.getByRole('heading',{name:/25 minutes added/})).toBeVisible();await page.reload();await expect(page.getByText('75 / 100 min',{exact:true})).toBeVisible();
});
