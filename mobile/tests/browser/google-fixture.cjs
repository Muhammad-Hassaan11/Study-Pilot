// Test-only Supabase transport backed by the real migration chain. Never imported by app code.
const {test:base,expect}=require('../../../web/node_modules/@playwright/test');
const {PGlite}=require('../../../backend/tests/node_modules/@electric-sql/pglite');
const {readFile,readdir}=require('node:fs/promises');
const {join}=require('node:path');
const {randomUUID}=require('node:crypto');
const test=base.extend({
 backend:async({page},use)=>{
  const env=await readFile(join(__dirname,'../../.env.local'),'utf8');
  const endpoint=new URL(env.match(/^EXPO_PUBLIC_SUPABASE_URL\s*=\s*[\"']?([^\s\"']+)/m)[1]);
  const storageKey=`sb-${endpoint.hostname.split('.')[0]}-auth-token`;
  const db=new PGlite(),owner=randomUUID();
  await db.exec(`create role anon;create role authenticated;create schema auth;create table auth.users(id uuid primary key);create table auth.identities(user_id uuid references auth.users(id),provider text);create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema auth,public to authenticated,anon;grant execute on function auth.uid() to authenticated,anon;`);
  const directory=join(__dirname,'../../../backend/supabase/migrations');for(const name of (await readdir(directory)).filter(n=>n.endsWith('.sql')).sort())await db.exec(await readFile(join(directory,name),'utf8'));
  // One signed-in account in one page. Used again for a second phone, in its own browser context.
  const connect=async(page,owner,name)=>{
  await db.query('insert into auth.users values($1)',[owner]);await db.query("insert into auth.identities values($1,'google')",[owner]);await db.query("insert into public.student_profiles(id,display_name,study_timezone) values($1,$2,'UTC')",[owner,name]);
  const user={id:owner,aud:'authenticated',role:'authenticated',email:'sara@example.test',is_anonymous:false,app_metadata:{provider:'google',providers:['google']},user_metadata:{},identities:[{id:randomUUID(),user_id:owner,provider:'google'}],created_at:new Date().toISOString()};
  await page.addInitScript(({user,storageKey})=>{localStorage.setItem(storageKey,JSON.stringify({access_token:'test-access-token',refresh_token:'test-refresh-token',expires_in:3600,expires_at:Math.floor(Date.now()/1000)+3600,token_type:'bearer',user}));},{user,storageKey});
  await page.route('https://*.supabase.co/**',async route=>{
   const request=route.request(),url=new URL(request.url());
   if(request.method()==='OPTIONS')return route.fulfill({status:200,headers:{'access-control-allow-origin':'*','access-control-allow-headers':'*'}});
   try{
    let data;
    if(url.pathname==='/auth/v1/user')data=user;
    else if(url.pathname.startsWith('/auth/v1/'))data={};
    else data=await db.transaction(async tx=>{
     await tx.query("select set_config('request.jwt.claim.sub',$1,true)",[owner]);await tx.exec('set local role authenticated');
     if(url.pathname.includes('/rpc/')){const name=url.pathname.split('/').at(-1),args=request.postDataJSON()||{},names=Object.keys(args);if(!/^\w+$/.test(name)||names.some(n=>!/^\w+$/.test(n)))throw new Error('Invalid test RPC');return (await tx.query(`select public.${name}(${names.map((n,i)=>`${n} => $${i+1}`).join(',')}) value`,Object.values(args).map(v=>typeof v==='object'&&name!=='lms_demo_remove'?JSON.stringify(v):v))).rows[0].value;}
     const table=url.pathname.split('/').at(-1);if(!['student_profiles','mobile_academics','mobile_planner','mobile_grading','mobile_study'].includes(table))throw new Error('Unmocked table');
     const rows=(await tx.query(`select * from public.${table}`)).rows;return rows[0]||null;
    });
    await route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(data),headers:{'access-control-allow-origin':'*'}});
   }catch(e){await route.fulfill({status:400,contentType:'application/json',body:JSON.stringify({message:e.message,code:e.code||'22023',hint:e.hint}),headers:{'access-control-allow-origin':'*'}});}
  });
  return user;};
  const user=await connect(page,owner,'Sara Ahmed');
  await use({db,owner,user,connect});await db.close();
 }
});
module.exports={test,expect};
