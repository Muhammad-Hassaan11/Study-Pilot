const {test,expect}=require('../../../web/node_modules/@playwright/test');
const {randomUUID}=require('node:crypto');
const {readFile}=require('node:fs/promises');
const path=require('node:path');
const button=(page,name)=>page.getByRole('button',{name,exact:true});
const field=(page,name)=>page.getByRole('textbox',{name,exact:true});
let db,user,other,room,token,failWrite,dropResponse;
const api=async(action,args={},actor=user)=>db.transaction(async tx=>{
  await tx.query("select set_config('request.jwt.claim.sub',$1,true)",[actor]);
  await tx.exec('set local role authenticated');
  return(await tx.query('select public.mobile_rooms_api($1,$2::jsonb) value',[action,JSON.stringify(args)])).rows[0].value;
});
const collab=async(action,args={},actor=user)=>db.transaction(async tx=>{
 await tx.query("select set_config('request.jwt.claim.sub',$1,true)",[actor]);await tx.exec('set local role authenticated');
 return(await tx.query('select public.mobile_collaboration_api($1,$2::jsonb) value',[action,JSON.stringify(args)])).rows[0].value;
});
test('chat lost-response retry, Library pin, reminder save and revocation',async({page})=>{
 await page.goto(`/room?id=${room.id}`);await button(page,'Chat').click();
 await field(page,'Message your group').fill('Let us practise Thursday at 6');dropResponse=true;await button(page,'Send').click();
 await expect(button(page,'Retry send')).toBeVisible();await button(page,'Retry send').click();
 await expect(field(page,'Message your group')).toHaveValue('');
 expect((await collab('messages',{room:room.id})).length).toBe(1);
 expect((await collab('reminders',{room:room.id})).length).toBe(0);
 await button(page,'Pin to Library').click();await expect(page.getByText('Saved in Library.')).toBeVisible();await button(page,'Pin to Library').click();
 await button(page,'Open Library').click();await expect(button(page,'Edit Let us practise Thursday at 6')).toBeVisible();expect((await collab('resources',{room:room.id})).length).toBe(1);
 await button(page,'Reminders').click();await button(page,'Create reminder').click();await field(page,'Title').fill('Presentation practice');
 await field(page,'Due date').fill('2099-10-08');await field(page,'Due time').fill('18:00');await button(page,'Save reminder').click();await expect(page.getByText('Reminder saved. Any older revision is no longer eligible for in-app delivery.')).toBeVisible();await button(page,'Done').click();
 await expect(page.getByText('Presentation practice',{exact:true})).toBeVisible();
 await page.screenshot({path:'test-results/collaboration-reminders-390.png',fullPage:true});
 await db.query('delete from public.mobile_room_members where room_id=$1 and user_id=$2',[room.id,user]);
 await expect(page.getByText('Presentation practice',{exact:true})).toHaveCount(0);
});
test('notification preferences persist and denied permission never claims enabled delivery',async({page})=>{
 await page.addInitScript(()=>{class DeniedNotification {static permission='denied';static requestPermission(){throw new Error('Must not reprompt denied permission');}}Object.defineProperty(window,'Notification',{configurable:true,value:DeniedNotification});});
 await page.goto('/notification-settings');await expect(page.getByText('Permission: denied')).toBeVisible();
 await button(page,'Enable in-app reminders').click();await button(page,'Enable device alerts').click();await expect(page.getByText('Delivery: Not enabled')).toBeVisible();
 await page.reload();await expect(button(page,'Turn off in-app reminders')).toBeVisible();await expect(page.getByText('Delivery: Not enabled')).toBeVisible();
 await page.setViewportSize({width:320,height:568});await page.screenshot({path:'test-results/notification-settings-320.png',fullPage:true});
});
test.beforeEach(async({page})=>{
  test.setTimeout(120000);
  const {PGlite}=await import('../../../backend/tests/node_modules/@electric-sql/pglite/dist/index.js');
  db=new PGlite();user=randomUUID();other=randomUUID();failWrite=false;dropResponse=false;
  await db.exec(`create role anon;create role authenticated;create schema auth;create table auth.users(id uuid primary key);
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
    grant usage on schema auth,public to authenticated,anon;grant execute on function auth.uid() to authenticated,anon;`);
  for(const file of ['202610070001_foundation.sql','202610080005_mobile_rooms.sql','202610090001_mobile_collaboration.sql','202610090002_mobile_reports.sql','202610090003_mobile_files.sql'])await db.exec(await readFile(path.resolve(__dirname,'../../../backend/supabase/migrations',file),'utf8'));
  for(const [id,name] of [[user,'Sara Ahmed'],[other,'Ali Khan']]){
    await db.query('insert into auth.users values($1)',[id]);
    await db.query('insert into public.student_profiles(id,display_name,study_timezone) values($1,$2,$3)',[id,name,'Asia/Karachi']);
  }
  room=await api('create',{id:randomUUID(),operation:randomUUID(),name:'Campus Sustainability',subject:'Environmental Studies',due:'2099-10-09T12:00:00Z',timezone:'Asia/Karachi'});
  token=(await api('invite',{room:room.id})).token;
  await api('join',{token,operation:randomUUID()},other);
  for(const [i,status] of ['To do','To do','Doing','Done','Done','Done'].entries())await api('task',{room:room.id,id:randomUUID(),operation:randomUUID(),revision:0,title:['Write introduction','Prepare speaker notes','Collect data','Design poster','Review sources','Outline'][i],status,owner:other,due:`2099-10-0${i+1}T12:00:00Z`,timezone:'Asia/Karachi'});
  const authUser={id:user,aud:'authenticated',role:'authenticated',is_anonymous:true,app_metadata:{provider:'anonymous'},user_metadata:{},created_at:new Date().toISOString()};
  const encode=x=>Buffer.from(JSON.stringify(x)).toString('base64url');
  const jwt=`${encode({alg:'HS256',typ:'JWT'})}.${encode({sub:user,exp:Math.floor(Date.now()/1000)+3600,role:'authenticated',aud:'authenticated',is_anonymous:true})}.test-signature`;
  await page.addInitScript(({authUser,jwt})=>localStorage.setItem('sb-room-tests-auth-token',JSON.stringify({access_token:jwt,refresh_token:'fixture-refresh',expires_at:Math.floor(Date.now()/1000)+3600,expires_in:3600,token_type:'bearer',user:authUser})),{authUser,jwt});
  await page.route('https://room-tests.example/**',async route=>{
    const url=new URL(route.request().url());
    if(route.request().method()==='OPTIONS')return route.fulfill({status:200,headers:{'access-control-allow-origin':'*','access-control-allow-headers':'*'}});
    let value;
    try{
      if(url.pathname==='/auth/v1/user')value=authUser;
      else if(url.pathname==='/auth/v1/signup')value={access_token:jwt,refresh_token:'fixture-refresh',expires_at:Math.floor(Date.now()/1000)+3600,expires_in:3600,token_type:'bearer',user:authUser};
      else if(url.pathname.endsWith('/student_profiles'))value=(await db.query('select * from public.student_profiles where id=$1',[user])).rows;
      else if(url.pathname.endsWith('/rpc/mobile_rooms_api')){
        const body=route.request().postDataJSON();
        if(failWrite&&body.action==='task')return route.fulfill({status:503,json:{message:'offline',code:'NETWORK'}});
        value=await api(body.action,body.args);
        if(dropResponse&&body.action==='task'){dropResponse=false;return route.fulfill({status:503,json:{message:'lost response',code:'NETWORK'}});}
      }else if(url.pathname.endsWith('/rpc/mobile_collaboration_api')){const body=route.request().postDataJSON();value=await collab(body.action,body.args);if(dropResponse&&body.action==='send'){dropResponse=false;return route.fulfill({status:503,json:{code:'NETWORK',message:'lost response'}});}}else value=[];
      await route.fulfill({status:200,json:value});
    }catch(e){await route.fulfill({status:400,json:{code:e.code||'22023',message:e.message}});}
  });
});
test.afterEach(async()=>{await db?.close();});
test('board counts, equal completion, reopening, clipboard failure, and membership loss',async({page})=>{
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(`/room?id=${room.id}`);
  await expect(page.getByText('3 of 6 tasks done',{exact:true})).toBeVisible();
  await expect(button(page,'To do (2)')).toBeVisible();
  await button(page,'Done (3)').click();await expect(page.getByText('3 of 6 tasks done',{exact:true})).toBeVisible();
  await button(page,'To do (2)').click();await button(page,'Complete Write introduction').click();
  await expect(page.getByText('4 of 6 tasks done',{exact:true})).toBeVisible();
  const complete=(await api('read',{room:room.id})).tasks.find(t=>t.title==='Write introduction');
  expect(complete.completedBy).toBe(user);expect(complete.creditedOwner).toBe(other);
  await button(page,'Done (4)').click();await button(page,'Open task Write introduction').click();
  await button(page,'Choose status').click();await button(page,'Doing').click();await button(page,'Save task').click();
  await expect(page.getByText('Task saved.',{exact:true})).toBeVisible();await button(page,'Done').click();
  await expect(page.getByText('3 of 6 tasks done',{exact:true})).toBeVisible();
  await page.evaluate(()=>{Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:()=>Promise.reject(new Error('denied'))}});document.execCommand=()=>false;});
  await button(page,'Copy invite link').click();await expect(page.getByText('Could not copy. Select and copy the invitation below.')).toBeVisible();
  await expect(page.getByText('Invite link copied.',{exact:true})).toHaveCount(0);
  await page.screenshot({path:'test-results/rooms-board-390.png',fullPage:true});
  await db.query('delete from public.mobile_room_members where room_id=$1 and user_id=$2',[room.id,user]);
  await expect(page.getByText('Campus Sustainability',{exact:true})).toHaveCount(0);
  await expect(page.getByText('This room is unavailable.',{exact:false})).toBeVisible();
  expect(errors).toEqual([]);
});
test('task draft survives stale edit and failed save; lost-response retry is idempotent',async({page})=>{
  const task=(await api('read',{room:room.id})).tasks.find(t=>t.title==='Write introduction');
  await page.goto(`/room-task-editor?room=${room.id}&id=${task.id}`);
  await field(page,'Task title').fill('My retained draft');
  await api('task',{room:room.id,id:task.id,revision:task.revision,operation:randomUUID(),title:'Changed elsewhere',owner:other,status:'Doing',due:new Date(task.due).toISOString(),timezone:task.timezone});
  await expect(page.getByText('Current saved values',{exact:true})).toBeVisible();
  await expect(field(page,'Task title')).toHaveValue('My retained draft');
  await button(page,'Use my draft with this revision').click();
  failWrite=true;await button(page,'Save task').click();
  await expect(page.getByText("Couldn't reach the server.",{exact:false})).toBeVisible();
  await expect(field(page,'Task title')).toHaveValue('My retained draft');
  failWrite=false;dropResponse=true;await button(page,'Save task').click();
  await expect(page.getByText('Current saved values',{exact:true})).toBeVisible();
  // Retry the original operation without accepting a new revision or duplicating its activity.
  await button(page,'Retry last save').click();
  await expect(page.getByText('Task saved.',{exact:true})).toBeVisible();
  const activity=await api('activity',{room:room.id});
  expect(activity.filter(e=>e.title==='My retained draft')).toHaveLength(1);
});
test('create, add task, dirty navigation and narrow layout',async({page})=>{
  await page.setViewportSize({width:320,height:568});
  await page.goto('/rooms');await button(page,'Create room').click();
  await field(page,'Room name').fill('Study circle');await field(page,'Subject').fill('Computing');
  await field(page,'Due date').fill('2099-10-09');await field(page,'Due time').fill('17:00');
  await button(page,'Create room').click();await expect(page.getByText('Room saved.',{exact:true})).toBeVisible();await button(page,'Open room').click();
  await expect(page.getByText('No tasks yet',{exact:true}).last()).toBeVisible();await button(page,'+ Add task').click();
  await field(page,'Task title').fill('First task');await button(page,'Cancel').click();
  await expect(page.getByText('Discard unsaved changes?',{exact:true})).toBeVisible();await button(page,'Keep editing').click();
  await field(page,'Due date').fill('2099-10-08');await field(page,'Due time').fill('17:00');await button(page,'Save task').click();
  await expect(page.getByText('Task saved.',{exact:true})).toBeVisible();await button(page,'Done').click();
  await expect(page.getByText('0 of 1 tasks done',{exact:true}).last()).toBeVisible();
  await page.screenshot({path:'test-results/rooms-board-320.png',fullPage:true});
  await page.reload();await expect(page.getByText('0 of 1 tasks done',{exact:true})).toBeVisible();
});
test('invitation survives guest authentication and joins only on an explicit tap',async({page})=>{
  await db.query('delete from public.mobile_room_members where room_id=$1 and user_id=$2',[room.id,user]);
  await page.addInitScript(()=>localStorage.removeItem('sb-room-tests-auth-token'));
  await page.goto(`/join-room?token=${token}`);
  await button(page,'Continue as guest').click();
  await expect(field(page,'Invite link or code')).toHaveValue(token);
  await button(page,'Preview invitation').click();
  await expect(page.getByText('Campus Sustainability',{exact:true})).toBeVisible();
  await expect(page.getByText('Ali Khan',{exact:true})).toHaveCount(0);
  await expect(page.getByText('Write introduction',{exact:true})).toHaveCount(0);
  expect((await db.query('select count(*)::int count from public.mobile_room_members where room_id=$1',[room.id])).rows[0].count).toBe(1);
  await button(page,'Join room').click();
  await expect(page.getByText('3 of 6 tasks done',{exact:true})).toBeVisible();
  expect((await db.query('select count(*)::int count from public.mobile_room_members where room_id=$1',[room.id])).rows[0].count).toBe(2);
});
