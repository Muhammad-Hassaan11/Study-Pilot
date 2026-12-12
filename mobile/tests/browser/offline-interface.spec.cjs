const {test,expect}=require('./google-fixture.cjs');
const {randomUUID}=require('node:crypto');

test('AI outage preserves a draft, disables input and recovers without sending',async({page,backend})=>{
  let down=true,turns=0;
  await page.addInitScript(owner=>localStorage.setItem('studypilot.ai.'+owner+'.draft','Revise calculus tomorrow'),backend.owner);
  await page.route('**/functions/v1/mobile-ai-planner',async route=>{
    const input=route.request().postDataJSON();
    if(input.action==='turn')turns++;
    await route.fulfill({status:down?503:200,contentType:'application/json',body:JSON.stringify(down?{error:'Unavailable'}:{enabled:true,voice:true,writes:true})});
  });
  await page.goto('/ai-planner');
  await expect(page.getByRole('heading',{name:'AI is taking a short break'})).toBeVisible();
  await page.getByRole('button',{name:'Continue writing'}).click();
  await expect(page.getByRole('textbox',{name:'Your instruction'})).toHaveValue('Revise calculus tomorrow');
  await expect(page.getByRole('button',{name:'Save',exact:true})).toBeDisabled();
  await expect(page.getByRole('button',{name:'Speak instead'})).toBeDisabled();
  await page.getByRole('button',{name:'Close',exact:true}).click();
  await page.screenshot({path:'test-results/offline-ai.png',fullPage:true});
  down=false;
  await page.getByRole('button',{name:'Try again',exact:true}).click();
  await page.getByRole('button',{name:'Continue writing'}).click();
  await expect(page.getByRole('textbox',{name:'Your instruction'})).toHaveValue('Revise calculus tomorrow');
  await expect(page.getByRole('button',{name:'Save',exact:true})).toBeEnabled();
  expect(turns).toBe(0);
});

test('rooms preserve cached previews and a local draft through failed refresh and reload',async({page,backend})=>{
  const room={id:'preview-room',name:'Campus Sustainability',subject:'Campus project',due:Date.now()+86400000,timezone:'UTC',members:[{id:backend.owner,name:'Sara Ahmed'}],tasks:[]};
  let down=false;
  await page.route('**/rest/v1/rpc/mobile_rooms_api',async route=>{
    const input=route.request().postDataJSON();
    if(input.action!=='list')return route.fallback();
    await route.fulfill({status:down?503:200,contentType:'application/json',body:JSON.stringify(down?{message:'Unavailable',code:'NETWORK'}:[room])});
  });
  await page.goto('/rooms');
  await expect(page.getByText('Campus Sustainability',{exact:true})).toBeVisible();
  down=true;
  await page.reload();
  // The saved list stays; a refresh that could not reach the server says nothing.
  await expect(page.getByText('Campus Sustainability',{exact:true})).toBeVisible();
  await expect(page.getByText(/refresh rooms|Retry|reach the server/)).toHaveCount(0);
  await page.getByRole('button',{name:'Create room',exact:true}).click();
  await page.getByRole('textbox',{name:'Room name',exact:true}).fill('Database Project');
  await page.getByRole('textbox',{name:'Subject',exact:true}).fill('CS 310');
  await page.getByRole('button',{name:'Save draft on this device',exact:true}).click();
  await expect(page.getByText('Draft saved on this device. Create the room when you are ready.')).toBeVisible();
  await page.goto('/rooms');
  await expect(page.getByText('Database Project',{exact:true})).toBeVisible();
  await page.screenshot({path:'test-results/offline-rooms.png',fullPage:true});
  await page.getByRole('button',{name:'Continue saved room draft'}).click();
  await expect(page.getByRole('textbox',{name:'Room name',exact:true})).toHaveValue('Database Project');
  await expect(page.getByRole('textbox',{name:'Subject',exact:true})).toHaveValue('CS 310');
  await page.goto('/rooms');
  await page.route('**/rest/v1/rpc/mobile_rooms_api',route=>route.fulfill({status:403,contentType:'application/json',body:JSON.stringify({code:'42501',message:'Access ended'})}));
  await page.reload();
  // A refusal from the server is a real problem and still shows in red.
  await expect(page.getByRole('alert').filter({hasText:'Access ended'})).toBeVisible();
  await expect(page.getByText('Campus Sustainability',{exact:true})).toHaveCount(0);
  await expect(page.getByText('Database Project',{exact:true})).toBeVisible();
});

const strip=page=>page.getByTestId('offline-strip');
async function connection(page,online){
  await page.evaluate(value=>{Object.defineProperty(navigator,'onLine',{configurable:true,get:()=>value});window.dispatchEvent(new Event(value?'online':'offline'));},online);
}
// Every red box uses the danger surface; role=alert marks its text.
const alerts=page=>page.locator('[role=alert]:visible').filter({hasText:/\S/});

test('the strip shows on every screen while offline, moves content down, and goes away',async({page,backend})=>{
  expect(backend.owner).toBeTruthy();
  await page.goto('/overview');
  const name=page.getByText('Kaivo',{exact:true}).first();
  await expect(name).toBeVisible();
  await expect(strip(page)).toHaveCount(0);
  const before=(await name.boundingBox()).y;
  await connection(page,false);
  await expect(strip(page)).toBeVisible();
  await expect.poll(async()=>(await strip(page).boundingBox()).height).toBe(24);
  const box=await strip(page).boundingBox();expect(box.x).toBe(0);expect(box.width).toBe(390);
  expect((await name.boundingBox()).y-before).toBe(24);
  const x=()=>strip(page).locator('div').first().evaluate(el=>new DOMMatrix(getComputedStyle(el).transform).m41);
  const from=await x();await page.waitForTimeout(1000);const moved=from-await x();
  expect(moved).toBeGreaterThan(20);expect(moved).toBeLessThan(45);
  await expect(page.getByText(/waiting to sync|Pending sync|Sync status|sync automatically/)).toHaveCount(0);
  await page.screenshot({path:'test-results/offline-overview.png'});
  // In-app links, so the simulated connection state survives.
  const visit=async(path,shot)=>{
    await page.evaluate(to=>{history.pushState({},'',to);window.dispatchEvent(new PopStateEvent('popstate',{state:{}}));},path);
    await page.waitForTimeout(1200);
    await expect(strip(page)).toHaveCount(1);await expect(strip(page)).toBeVisible();
    await expect(alerts(page),path).toHaveCount(0);
    await expect(page.getByText(/waiting to sync|Pending sync|You are offline|Check your connection/i),path).toHaveCount(0);
    if(shot)await page.screenshot({path:`test-results/offline-${shot}.png`});
  };
  for(const [path,shot] of [['/hisaab','hisaab'],['/clubs','clubs'],['/rooms','rooms-strip'],['/ai-planner','ai-strip'],['/timetable','timetable'],['/deadlines',''],['/exams',''],['/courses',''],['/notes','notes'],
    ['/journal',''],['/career','career'],['/focus',''],['/activities','activities'],['/wellness',''],['/settings','settings'],['/profile','profile'],['/notifications',''],['/join-club','join-club'],['/career-search',''],['/lms','lms']])
    await visit(path,shot);
  await connection(page,true);
  await expect(strip(page)).toHaveCount(0);
  await expect(page.getByText(/back online/i)).toHaveCount(0);
  await page.screenshot({path:'test-results/offline-strip-gone.png'});
});

test('with Reduce Motion the strip text stands still',async({page,backend})=>{
  expect(backend.owner).toBeTruthy();
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.goto('/overview');
  await expect(page.getByText('Kaivo',{exact:true}).first()).toBeVisible();
  await connection(page,false);
  await expect(strip(page)).toBeVisible();
  await expect(strip(page).getByText(/You're offline/)).toHaveCount(1);
  const left=async()=>(await strip(page).getByText(/You're offline/).boundingBox()).x;
  const from=await left();await page.waitForTimeout(800);expect(await left()).toBe(from);
  await page.screenshot({path:'test-results/offline-reduce-motion.png'});
});

test('club chat keeps the typed text and turns Send off until the phone is online',async({page,backend})=>{
  const club={id:'11111111-1111-4111-8111-111111111111',name:'Robotics Club',category:'tech',description:'',rules:'',members:4,shared:0,events:0,role:'member',muted:false,unread:0,nextEvent:null,avatarPath:null,coverPath:null,pinned:null,challenge:null,memberList:[],revision:1};
  const message={id:'m1',author:'other',authorName:'Club admin',kind:'text',body:'Meeting moved to Thursday at 4.',at:Date.now()-60000,cursor:'c1',hidden:false,reactions:[],poll:null,event:null};
  let sent=0,refuse=false;
  await page.route('**/rest/v1/rpc/mobile_clubs_api',async route=>{
    const {action,args}=route.request().postDataJSON();
    if(action==='send'){sent++;if(refuse)return route.fulfill({status:403,contentType:'application/json',body:JSON.stringify({code:'42501',message:'Only members can write here.'})});
      return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({...message,id:args.id,author:backend.owner,authorName:'Sara Ahmed',body:args.body,at:Date.now(),cursor:'c2'})});}
    await route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(action==='list'?[club]:action==='messages'?[message]:action==='read'?club:{})});
  });
  await page.goto('/club-chat?id='+club.id);
  await expect(page.getByText(message.body)).toBeVisible();
  await page.getByRole('textbox',{name:'Message the club'}).fill('Thanks, I will be there.');
  await connection(page,false);
  await expect(strip(page)).toBeVisible();
  await expect(page.getByRole('button',{name:'Send',exact:true})).toBeDisabled();
  await expect(page.getByText('Needs internet. Your text is kept.')).toBeVisible();
  await expect(page.getByText(/will send|send later/i)).toHaveCount(0);
  await expect(page.getByText(message.body)).toBeVisible();
  await page.screenshot({path:'test-results/offline-club-chat.png'});
  await connection(page,true);
  await expect(strip(page)).toHaveCount(0);
  await expect(page.getByRole('textbox',{name:'Message the club'})).toHaveValue('Thanks, I will be there.');
  expect(sent).toBe(0);
  // A refusal with a reason is a real problem: red, and the text is still there.
  refuse=true;await page.getByRole('button',{name:'Send',exact:true}).click();
  await expect(page.getByRole('alert').filter({hasText:'Only members can write here.'})).toBeVisible();
  // The chat reloads every 15 seconds; the reason must survive that, and the reloads must not chase each other.
  let reloads=0;page.on('request',r=>{if(r.url().includes('mobile_clubs_api')&&r.postDataJSON()?.action==='messages')reloads++;});
  await page.waitForTimeout(17000);
  expect(reloads).toBeGreaterThan(0);expect(reloads).toBeLessThan(4);
  await expect(page.getByRole('alert').filter({hasText:'Only members can write here.'})).toBeVisible();
  await expect(page.getByRole('textbox',{name:'Message the club'})).toHaveValue('Thanks, I will be there.');
});

test('a server that does not answer leaves one grey line by a failed action, never a red box',async({page,backend})=>{
  expect(backend.owner).toBeTruthy();
  await page.route('**/rest/v1/rpc/mobile_clubs_api',async route=>route.request().postDataJSON().action==='list'?route.fulfill({status:200,contentType:'application/json',body:'[]'}):route.abort('failed'));
  await page.goto('/join-club');
  await page.getByRole('textbox',{name:'Invite link or code'}).fill('a'.repeat(64));
  await page.getByRole('button',{name:'Preview club'}).click();
  await expect(page.getByText("Couldn't reach the server. Try again.")).toBeVisible();
  await expect(alerts(page)).toHaveCount(0);
  await page.screenshot({path:'test-results/offline-action-line.png'});
});

test('sign-in keeps its button off while offline and still shows real problems in red',async({page})=>{
  await page.goto('/');
  const button=page.getByRole('button',{name:'Continue with Google'});
  await expect(button).toBeEnabled();
  await connection(page,false);
  await expect(strip(page)).toBeVisible();await expect(button).toBeDisabled();
  await expect(page.getByText("You're offline. Connect to sign in.",{exact:true})).toBeVisible();
  await page.screenshot({path:'test-results/offline-sign-in.png'});
  await connection(page,true);await expect(button).toBeEnabled();
  await page.goto('/auth/callback?error=access_denied');
  await expect(page.getByRole('alert').filter({hasText:'Google sign-in did not finish'})).toBeVisible();
});

test('a refused sync is silent on its own screen and named only on Sync status',async({page,backend})=>{
  test.setTimeout(120000);
  let answer='network';
  await page.route('**/rest/v1/mobile_journal_entries?**',route=>route.fulfill({status:200,contentType:'application/json',body:'[]'}));
  await page.route('**/rest/v1/rpc/mutate_mobile_journal',route=>answer==='network'?route.abort('failed'):route.fulfill({status:403,contentType:'application/json',body:JSON.stringify({code:'42501',message:'Not allowed'})}));
  expect(backend.owner).toBeTruthy();
  await page.goto('/journal');
  await page.getByRole('button',{name:'Write a new entry',exact:true}).click();
  await page.getByRole('textbox',{name:'Title (optional)',exact:true}).fill('Quiet day');
  const words=page.frameLocator('iframe').locator('[contenteditable=true]');
  await words.click();await page.keyboard.type('A quiet day.');await page.waitForTimeout(800);
  // By keyboard: the dev server's warning toast can cover the button.
  await page.getByRole('button',{name:'Save entry',exact:true}).press('Enter');
  await expect(page.getByRole('button',{name:/^Open entry Quiet day/})).toBeVisible();
  const silent=async()=>{await expect(alerts(page)).toHaveCount(0);await expect(page.getByText(/sync|server/i).filter({visible:true})).toHaveCount(0);};
  await silent();
  // Only a connection problem: Sync status counts the change and stays calm.
  await page.goto('/sync-status');
  await expect(page.getByText('1 change is saved on this phone and waiting to sync.')).toBeVisible();
  await expect(alerts(page)).toHaveCount(0);
  // The server refuses: the journal stays silent, Sync status says so in red.
  answer='refused';
  await page.goto('/journal');
  await expect(page.getByRole('button',{name:/^Open entry Quiet day/})).toBeVisible();
  await page.waitForTimeout(1500);await silent();
  await page.goto('/sync-status');
  await expect(page.getByRole('alert').filter({hasText:'Cloud sync needs your account connection restored'})).toBeVisible();
  await page.screenshot({path:'test-results/offline-sync-status.png'});
});

// ---- Fix round 1 (review verdict, items 1, 3, 4, 5, 7, 8, 9) ----
const visit=(page,path)=>page.evaluate(to=>{history.pushState({},'',to);window.dispatchEvent(new PopStateEvent('popstate',{state:{}}));},path);
const down=page=>page.route('https://*.supabase.co/**',route=>route.abort('failed'));
const expired=page=>page.addInitScript(()=>{for(const k of Object.keys(localStorage))if(/^sb-.+-auth-token$/.test(k)){const s=JSON.parse(localStorage.getItem(k));s.expires_at=Math.floor(Date.now()/1000)-60;localStorage.setItem(k,JSON.stringify(s));}});
const greeting=page=>page.getByRole('heading',{name:/, Sara\.$/});
const closed=page=>page.getByText(/try that again/i);
const entry=(owner,title)=>({id:randomUUID(),owner,date:'2026-12-01',title,body:'Words',tags:[],mood:'',courseId:'',attachments:[],draft:false,aiAssisted:false,createdAt:1,updatedAt:1,revision:1});
const keep=(page,key,value)=>page.evaluate(([k,v])=>localStorage.setItem(k,v),[key,typeof value==='string'?value:JSON.stringify(value)]);

test('sign-out names unsynced work from every store and deletes it only after an explicit discard',async({page,backend})=>{
  test.setTimeout(150000);
  const {owner}=backend,careerKey=`studypilot.career.v1.${owner}`,journal=entry(owner,'Stuck entry');
  let careerAnswers=false;
  await page.route('**/rest/v1/rpc/mutate_mobile_journal',route=>route.abort('failed'));
  await page.route('**/rest/v1/rpc/mutate_mobile_career',route=>careerAnswers?route.fulfill({status:200,contentType:'application/json',body:'{}'}):route.abort('failed'));
  await page.route('**/auth/v1/logout**',route=>route.abort('failed'));
  await page.goto('/settings');await expect(page.getByRole('button',{name:'Sign out',exact:true})).toBeVisible();
  await keep(page,careerKey,{owner,applications:[],pending:[{operation:randomUUID(),application:{id:randomUUID(),owner,company:'Acme',title:'Intern',deleted:true,revision:1}}]});
  await keep(page,`studypilot.journal.v1.${owner}`,{owner,entries:[journal],pending:[{operation:randomUUID(),entry:journal,baseRevision:0}],conflicts:[]});
  await page.reload();
  const open=()=>page.getByRole('button',{name:'Sign out',exact:true}).first().click();
  await open();
  await expect(page.getByText('Not in your account yet: Journal (1), Career applications (1).')).toBeVisible();
  await expect(page.getByRole('button',{name:'Discard local changes and sign out'})).toHaveCount(0);
  await page.screenshot({path:'test-results/offline-sign-out.png'});
  careerAnswers=true;
  await page.getByRole('button',{name:'Sync now',exact:true}).click();
  await expect(page.getByText('Not in your account yet: Journal (1).')).toBeVisible();
  expect(await page.evaluate(k=>localStorage.getItem(k),`studypilot.journal.v1.${owner}`)).toBeTruthy();
  // Sync can never succeed here and the server does not answer, but an explicit discard still signs out.
  await page.getByRole('button',{name:'Discard and sign out…'}).click();
  await page.getByRole('button',{name:'Discard local changes and sign out'}).click();
  await expect(page.getByRole('button',{name:'Continue with Google'})).toBeVisible({timeout:20000});
  await expect(closed(page)).toHaveCount(0);
  expect(await page.evaluate(id=>Object.keys(localStorage).filter(k=>k.endsWith(id)||/^sb-.+-auth-token$/.test(k)||k==='studypilot.foundation.cleanup'),owner)).toEqual([]);
});

test('sign-out warns about work that exists only on this phone and keeps it on Cancel',async({page,backend})=>{
  const {owner}=backend,key=`studypilot.activities.v1.${owner}`;
  await page.goto('/settings');const out=page.getByRole('button',{name:'Sign out',exact:true});await expect(out).toBeVisible();
  await keep(page,key,{owner,book:{draft:null,saved:[{}],enabled:true}});
  await out.first().click();
  await expect(page.getByText('Only on this phone: Activities. Signing out deletes this for good.')).toBeVisible();
  await expect(page.getByRole('button',{name:'Sync now',exact:true})).toHaveCount(0);
  await expect(out).toHaveCount(1); // only the one on the page: the dialog offers no plain sign-out
  await page.screenshot({path:'test-results/offline-sign-out-phone-only.png'});
  await page.getByRole('button',{name:'Cancel',exact:true}).click();
  expect(await page.evaluate(k=>localStorage.getItem(k),key)).toBeTruthy();
  await out.first().click();await page.getByRole('button',{name:'Discard and sign out…'}).click();
  await page.getByRole('button',{name:'Discard local changes and sign out'}).click();
  await expect(page.getByRole('button',{name:'Continue with Google'})).toBeVisible({timeout:20000});
  expect(await page.evaluate(k=>localStorage.getItem(k),key)).toBeNull();
});

test('an expired login and a silent server keep the saved workspace open',async({page,backend})=>{
  test.setTimeout(150000);expect(backend.owner).toBeTruthy();
  await page.goto('/overview');await expect(greeting(page)).toBeVisible();
  await expired(page);await down(page);
  await page.reload();await expect(greeting(page)).toBeVisible();
  // The auth library gives up renewing the login after about 30 seconds.
  await page.waitForTimeout(45000);
  await expect(closed(page)).toHaveCount(0);await expect(greeting(page)).toBeVisible();
  // The same expired login still signs out without an answer.
  await visit(page,'/settings');await page.getByRole('button',{name:'Sign out',exact:true}).first().click();
  await page.getByRole('button',{name:'Sign out',exact:true}).last().click();
  await expect(page.getByRole('button',{name:'Continue with Google'})).toBeVisible({timeout:60000});
  expect(await page.evaluate(()=>Object.keys(localStorage).filter(k=>/^sb-.+-auth-token$/.test(k)))).toEqual([]);
});

test('a refused account stays closed through Try again, airplane mode and restart until a check succeeds',async({page,backend})=>{
  test.setTimeout(150000);expect(backend.owner).toBeTruthy();
  await page.goto('/overview');await expect(greeting(page)).toBeVisible();
  let mode='refuse';
  await page.route('https://*.supabase.co/**',route=>mode==='down'?route.abort('failed'):mode==='refuse'&&route.request().url().includes('/rpc/mobile_google_access')?route.fulfill({status:200,contentType:'application/json',body:'false'}):route.fallback());
  await page.reload();await expect(closed(page)).toBeVisible({timeout:20000});
  mode='down';
  await page.getByRole('button',{name:/try again/i}).click();await page.waitForTimeout(5000);
  await expect(closed(page)).toBeVisible();await expect(greeting(page)).toHaveCount(0);
  await connection(page,false);
  await page.getByRole('button',{name:/try again/i}).click();await page.waitForTimeout(5000);
  await expect(closed(page)).toBeVisible();await expect(greeting(page)).toHaveCount(0);
  await page.reload();await page.waitForTimeout(6000);
  await expect(closed(page)).toBeVisible();await expect(greeting(page)).toHaveCount(0);
  mode='up';await page.reload();await expect(greeting(page)).toBeVisible({timeout:20000});
  mode='down';await page.reload();await page.waitForTimeout(5000);await expect(greeting(page)).toBeVisible();
});

test('a saved workspace never opens while another account is signed in on the phone',async({page,backend})=>{
  test.setTimeout(150000);
  expect(backend.owner).toBeTruthy();
  await page.goto('/overview');await expect(greeting(page)).toBeVisible();
  await page.addInitScript(id=>{
    for(const k of Object.keys(localStorage))if(/^sb-.+-auth-token$/.test(k)){const s=JSON.parse(localStorage.getItem(k));s.user.id=id;localStorage.setItem(k,JSON.stringify(s));}
    window.__seen=false;new MutationObserver(()=>{if(document.body?.innerText.includes('Sara'))window.__seen=true;}).observe(document,{childList:true,subtree:true,characterData:true});
  },randomUUID());
  await down(page);await page.reload();await expect(closed(page)).toBeVisible({timeout:20000});
  expect(await page.evaluate(()=>window.__seen)).toBe(false);
  // Also when that other login has expired and cannot be renewed.
  await expired(page);await page.reload();await expect(closed(page)).toBeVisible({timeout:60000});
  expect(await page.evaluate(()=>window.__seen)).toBe(false);
});

test('a change stuck for more than a day is still reported after a restart',async({page,backend})=>{
  const {owner}=backend,journal=entry(owner,'Stuck entry'),key=`studypilot.sync-failing.v1.journal.${owner}`,old=String(Date.now()-3*86400000);
  await page.route('**/rest/v1/rpc/mutate_mobile_journal',route=>route.abort('failed'));
  await page.goto('/overview');await expect(greeting(page)).toBeVisible();
  await keep(page,`studypilot.journal.v1.${owner}`,{owner,entries:[journal],pending:[{operation:randomUUID(),entry:journal,baseRevision:0}],conflicts:[]});
  await keep(page,key,old);
  await page.goto('/sync-status');
  await expect(page.getByRole('alert').filter({hasText:'more than a day'})).toBeVisible();
  expect(await page.evaluate(k=>localStorage.getItem(k),key)).toBe(old);
});

const robotics={id:'11111111-1111-4111-8111-111111111111',name:'Robotics Club',category:'tech',description:'We build robots',rules:'',members:4,shared:0,events:0,role:'owner',muted:false,unread:0,nextEvent:null,avatarPath:null,coverPath:null,pinned:null,challenge:null,memberList:[],revision:3};
test('pages that could not load recover when the connection returns, or with Try again',async({page,backend})=>{
  test.setTimeout(150000);
  const event={id:'22222222-2222-4222-8222-222222222222',title:'Build night',startsAt:Date.now()+86400000,endsAt:Date.now()+90000000,place:'Lab 2',notes:'',revision:2};
  // Two rooms, because a room that loaded once shows its saved copy afterwards.
  const newRoom=()=>backend.db.transaction(async tx=>{await tx.query("select set_config('request.jwt.claim.sub',$1,true)",[backend.owner]);await tx.exec('set local role authenticated');return(await tx.query('select public.mobile_rooms_api($1,$2) value',['create',JSON.stringify({id:randomUUID(),operation:randomUUID(),name:'Physics Project',subject:'PHY',due:'2099-11-20T18:59:00Z',timezone:'UTC'})])).rows[0].value;});
  const rooms=[await newRoom(),await newRoom()];
  let fail=true;
  await page.route('**/rest/v1/rpc/mobile_clubs_api',route=>{const {action}=route.request().postDataJSON();
    if(fail&&action!=='list')return route.abort('failed');
    return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(action==='list'?[robotics]:action==='read'?robotics:action==='events'?[event]:{})});});
  await page.route('**/rest/v1/rpc/mobile_rooms_api',route=>fail&&route.request().postDataJSON().action==='activity'?route.abort('failed'):route.fallback());
  const sentence=page.getByText('Connect to the internet to load this.').filter({visible:true});
  const cases=[
    [()=>`/club-editor?id=${robotics.id}`,()=>expect(page.getByRole('textbox',{name:'Club name'})).toHaveValue('Robotics Club'),/^Try again$/],
    [()=>`/club-event-editor?id=${robotics.id}&event=${event.id}`,()=>expect(page.getByRole('textbox',{name:'Title',exact:true})).toHaveValue('Build night'),/^Try again$/],
    [i=>`/room-activity?id=${rooms[i].id}`,()=>expect(page.getByText(/^Latest \d+ events$/)).toBeVisible(),/^Retry activity$/],
  ];
  for(const [path,ready,again] of cases){
    // The phone was marked offline and comes back.
    fail=true;await page.goto(path(0));await expect(sentence).toBeVisible({timeout:15000});
    await connection(page,false);await expect(strip(page)).toBeVisible();fail=false;await connection(page,true);await ready();
    // The phone was never marked offline.
    fail=true;await page.goto(path(1));await expect(sentence).toBeVisible({timeout:15000});
    fail=false;await page.getByRole('button',{name:again}).click();await ready();
  }
  // Once loaded, a new connection must not reload the form over typed text.
  await page.goto(`/club-editor?id=${robotics.id}`);await cases[0][1]();
  await page.getByRole('textbox',{name:'Club name'}).fill('My new name');
  await connection(page,false);await expect(strip(page)).toBeVisible();await connection(page,true);await page.waitForTimeout(1500);
  await expect(page.getByRole('textbox',{name:'Club name'})).toHaveValue('My new name');
});

test('a club message whose answer was lost is sent again with the same id after leaving the chat',async({page,backend})=>{
  expect(backend.owner).toBeTruthy();
  const sends=[];
  await page.route('**/rest/v1/rpc/mobile_clubs_api',route=>{const {action,args}=route.request().postDataJSON();
    if(action==='send'){sends.push(args);if(sends.length===1)return route.abort('failed');}
    return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(action==='list'?[robotics]:action==='read'?robotics:action==='send'?{id:args.id,author:backend.owner,authorName:'Sara Ahmed',kind:'text',body:args.body,at:Date.now(),cursor:'c'+sends.length,hidden:false,reactions:[],poll:null,event:null}:[])});});
  await page.goto('/overview');await expect(greeting(page)).toBeVisible();
  const box=page.getByRole('textbox',{name:'Message the club'}),send=page.getByRole('button',{name:'Send',exact:true}),chat=`/club-chat?id=${robotics.id}`;
  await visit(page,chat);await box.fill('See you at 4');await send.click();
  await expect(page.getByText("Couldn't reach the server. Try again.")).toBeVisible();
  await visit(page,'/overview');await expect(box).toHaveCount(0);
  await visit(page,chat);await expect(box).toHaveValue('See you at 4');
  await send.click();await expect(box).toHaveValue('');
  await box.fill('See you at 4');await send.click();await expect(box).toHaveValue('');
  expect(sends).toHaveLength(3);
  expect([sends[1].id,sends[1].operation]).toEqual([sends[0].id,sends[0].operation]);
  expect(sends[2].id).not.toBe(sends[0].id);
});

test('room chat keeps its messages while the server does not answer and hides them on a refusal',async({page,backend})=>{
  test.setTimeout(90000);
  const rpc=(fn,action,args)=>backend.db.transaction(async tx=>{await tx.query("select set_config('request.jwt.claim.sub',$1,true)",[backend.owner]);await tx.exec('set local role authenticated');return(await tx.query(`select public.${fn}($1,$2) value`,[action,JSON.stringify(args)])).rows[0].value;});
  const room=await rpc('mobile_rooms_api','create',{id:randomUUID(),operation:randomUUID(),name:'Physics Project',subject:'PHY',due:'2099-11-20T18:59:00Z',timezone:'UTC'});
  await rpc('mobile_collaboration_api','send',{room:room.id,id:randomUUID(),operation:randomUUID(),body:'Meet at the library'});
  let mode='up';
  await page.route('**/rest/v1/rpc/mobile_collaboration_api',route=>mode==='up'?route.fallback():mode==='down'?route.abort('failed'):route.fulfill({status:403,contentType:'application/json',body:JSON.stringify({code:'42501',message:'You are no longer in this room.'})}));
  await page.goto(`/room-chat?id=${room.id}`);
  const message=page.getByText('Meet at the library',{exact:true});await expect(message).toBeVisible();
  mode='down';let missing=0;
  for(let i=0;i<60;i++){await page.waitForTimeout(100);if(!(await message.count()))missing++;}
  expect(missing).toBe(0);await expect(alerts(page)).toHaveCount(0);
  mode='refused';await expect(message).toHaveCount(0,{timeout:10000});
});
