const {test,expect}=require('./google-fixture.cjs');
const {randomUUID}=require('node:crypto');
const {pathToFileURL}=require('node:url');
const {resolve}=require('node:path');
test('central AI tab saves a real atomic class batch and Undo reverses it',async({page,backend})=>{
 const errors=[];page.on('pageerror',error=>errors.push(error.message));page.on('console',message=>{if(message.type()==='error'&&/same key|unique.*key|Unexpected text node/i.test(message.text()))errors.push(message.text());});
 const {compile}=await import(pathToFileURL(resolve(__dirname,'../../../backend/supabase/functions/_shared/ai-engine.ts')).href);
 const service=async(action,args)=>(await backend.db.query('select public.mobile_ai_service($1,$2,$3) result',[backend.owner,action,JSON.stringify(args)])).rows[0].result;
 const tomorrow=new Date(Date.now()+86400000).toISOString().slice(0,10),weekday=new Date(tomorrow+'T12:00Z').getUTCDay();
 let turns=0;
 await page.route('**/functions/v1/mobile-ai-planner',async route=>{
  const input=route.request().postDataJSON();let result;
  if(input.action==='capabilities')result={enabled:true,voice:true,writes:true};
  else if(input.action==='turn'){
   turns++;const begin=await service('begin',{...input,fingerprint:input.text});
   const action=(kind,ref,fields)=>({kind,ref,target:'',from:tomorrow,fields:JSON.stringify(fields),basis:'Test instruction'});
   const plan={kind:'plan',text:'',actions:[action('create_period','p',{name:'My studies',start:'',end:''}),action('create_course','c',{name:'Physics',periodId:'p'}),action('create_class','s',{courseId:'c',periodId:'p',days:[weekday],start:'10:00',end:'11:00',timezone:'UTC',room:'204',recurrence:'once'})]};
   const compiled=compile(plan,{academics:begin.academics,planner:begin.planner,now:Number(begin.now),timezone:'UTC'},randomUUID);
   result=await service('finish',{id:input.id,academicRevision:0,plannerRevision:0,result:{kind:'saved',text:'Timetable updated',items:compiled.items},changes:compiled.changes,pending:null});
  }else throw new Error('Unexpected AI call');
  await route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(result)});
 });
 await page.goto('/overview');await page.getByRole('button',{name:'Kaivo AI',exact:true}).click();
 await expect(page.getByRole('heading',{name:'Kaivo AI',exact:true})).toBeVisible();
 await expect(page.getByRole('heading',{name:/^Just say it/}).or(page.getByText(/^Just say it/))).toBeVisible();await expect(page.getByRole('button',{name:'Record instruction'})).toBeEnabled();
 await page.screenshot({path:'test-results/ai-start.png'});
 await page.getByRole('button',{name:'Type instead'}).click();await expect(page.getByRole('button',{name:'Save',exact:true})).toBeDisabled();
 await page.getByRole('button',{name:'Task example'}).click();await expect(page.getByRole('textbox',{name:'Your instruction'})).toHaveValue(/revise chapter 3/);
 await page.getByRole('textbox',{name:'Your instruction'}).fill('Add Physics tomorrow from 10 to 11 AM in room 204.');
 await page.screenshot({path:'test-results/ai-sheet.png'});await expect(page.getByRole('button',{name:'Task example'})).toBeDisabled();
 await page.getByRole('button',{name:'Save',exact:true}).click();await expect(page.getByRole('textbox',{name:'Your instruction'})).toHaveCount(0);
 await expect(page.getByText('Timetable updated',{exact:true})).toBeVisible({timeout:30000});
 expect(turns).toBe(1);
 const data=(await backend.db.query('select document from public.mobile_planner where owner=$1',[backend.owner])).rows[0].document;
 expect(data.series).toHaveLength(1);expect(data.series[0].versions[0].recurrence).toBe('once');
 await page.screenshot({path:'test-results/ai-planner-saved.png',fullPage:true});
 await page.getByRole('button',{name:'Undo',exact:true}).click();
 await expect(page.getByText('Changes undone.',{exact:true})).toBeVisible();
 await expect(page.getByRole('button',{name:'Undo',exact:true})).toBeDisabled();expect(errors).toEqual([]);
 expect((await backend.db.query('select document from public.mobile_planner where owner=$1',[backend.owner])).rows[0].document.series).toHaveLength(0);
});
test('unconfigured AI remains reachable and More keeps Deadlines',async({page,backend})=>{
 expect(backend.owner).toBeTruthy();await page.route('**/functions/v1/mobile-ai-planner',route=>route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({enabled:false,voice:false,writes:false})}));
 await page.goto('/ai-planner');await expect(page.getByRole('heading',{name:'AI is taking a short break'})).toBeVisible();
 await page.getByRole('button',{name:'Type instead'}).click();await page.getByRole('textbox',{name:'Your instruction'}).fill('Keep this');await expect(page.getByRole('button',{name:'Save',exact:true})).toBeDisabled();await page.getByRole('button',{name:'Close',exact:true}).click();
 await page.getByRole('button',{name:'More',exact:true}).click();await page.getByRole('button',{name:'Classroom',exact:true}).click();await page.getByRole('button',{name:/^Deadlines/}).first().click();await expect(page.getByRole('heading',{name:'Deadlines',exact:true})).toBeVisible();
});
