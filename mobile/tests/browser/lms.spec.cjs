// Student side of the LMS demo: home, course page, task page, slides, submitting work and quizzes (spec mobile/031 Tasks 3 to 5).
const {test,expect}=require('./google-fixture.cjs');
const shot=(page,name)=>page.screenshot({path:`test-results/lms-${name}.png`});
// Pages stay mounted in the stack below, so look only at what is on screen.
const button=(page,name)=>page.getByRole('button',{name,exact:typeof name==='string'}).filter({visible:true});
const text=(page,value)=>page.getByText(value,{exact:typeof value==='string'}).filter({visible:true});
async function start(page){
  await page.goto('/lms');
  await button(page,/^Student demo/).click({timeout:90000});
  await expect(text(page,'Your courses')).toBeVisible({timeout:30000});
}
// Edits the account's stored demo, to reach states that the later screens will create.
async function change(page,kind,edit){
  await page.evaluate(([kind,source])=>{
    const key=Object.keys(localStorage).find(k=>{try{const v=JSON.parse(localStorage[k]);return v&&(kind==='own'?v.submissions&&v.owner:v.sides);}catch{return false;}});
    const doc=JSON.parse(localStorage[key]);new Function('doc',source)(doc);localStorage[key]=JSON.stringify(doc);
  },[kind,edit]);
}

test('Student home, course and task pages',async({page,backend})=>{
  test.setTimeout(240000);
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await start(page);
  await expect(button(page,/^Open Lab task 10/)).toBeVisible();
  await expect(button(page,'All 6')).toHaveAttribute('aria-selected','true');
  await expect(page.getByText(/Demo data/)).toHaveCount(0);
  await expect(button(page,'Demo options')).toBeVisible();
  // No strip and no gap where the bar was.
  expect((await page.getByRole('heading',{name:'Your courses'}).boundingBox()).y).toBeLessThan(40);
  await shot(page,'home');
  await button(page,'Labs').click();
  await expect(button(page,/nothing due\.$/)).toHaveCount(0);
  await button(page,'All 6').click();

  await button(page,/^Programming Fundamentals, Teacher A/).click();
  await expect(text(page,/^Week 14 · Teacher A$/)).toBeVisible();
  await shot(page,'course');
  await button(page,/^Earlier weeks, /).click();
  await button(page,/^Week 13, /).click();
  const general=button(page,/^Course outline and notices, /);
  await expect(general).toHaveAttribute('aria-expanded','false');await general.click();
  await expect(general).toHaveAttribute('aria-expanded','true');
  await expect(button(page,/^Week 13 slides/)).toBeVisible();
  await shot(page,'course-open');

  await button(page,/^Short quiz/).click();
  await expect(text(page,'One try')).toBeVisible();
  await shot(page,'quiz-facts');
  await button(page,'Back').click();
  await button(page,/^Week 14 slides/).click();
  await expect(text(page,'1 of 8')).toBeVisible();
  await button(page,'Back').click();
  await button(page,'Back').click();

  await button(page,/^Open Lab task 10/).click();
  await expect(text(page,/^Due .* night · .* left$/)).toBeVisible();
  await shot(page,'task');

  await page.goto('/lms/item/ph120-a1');
  await expect(text(page,/^Closed · was due /)).toBeVisible({timeout:60000});
  await expect(button(page,'Submit work')).toBeDisabled();
  await shot(page,'closed');
  await page.goto('/lms/item/se130-a1');
  await expect(text(page,'You can submit when it opens.')).toBeVisible({timeout:60000});
  await shot(page,'not-open');

  for(const path of ['/lms/item/nothing','/lms/course/nothing']){
    await page.goto(path);
    await expect(text(page,'Not available')).toBeVisible({timeout:60000});
    await shot(page,'missing');
    await button(page,'Back to your courses').click();
    await expect(text(page,'Your courses')).toBeVisible();
  }

  // A quiz that is running, and a task with a file from the teacher.
  await change(page,'own',`doc.attempts['cs110-t-q1']={id:'t',itemId:'cs110-t-q1',startedAt:Date.now(),endsAt:Date.now()+480000,answers:{},finishedAt:null,questions:[]};`);
  await change(page,'shared',`doc.entries.push({owner:'teacher',questions:[],item:{id:'brief',courseId:'ph120',week:14,type:'assignment',title:'Assignment 5',note:'Solve questions 1 to 6. Show your working and upload one PDF.',
    opens:Date.now()-86400000,due:Date.now()+36000000,status:'todo',published:'live',file:null,attachment:{uri:'blob:gone',name:'Questions.pdf',size:1000},marks:10,fileTypes:['pdf','docx'],
    maxBytes:1000000,allowLate:false,group:null,quiz:null,submission:null}});`);
  await page.goto('/lms/item/cs110-t-q1');
  await expect(text(page,/^Started · [78] minutes left$/)).toBeVisible({timeout:60000});
  await expect(button(page,'Continue quiz')).toBeVisible();
  await page.goto('/lms/item/brief');
  await expect(text(page,/ · (9|10) hours left$/)).toBeVisible({timeout:60000});
  await shot(page,'attachment');
  await button(page,'Open Questions.pdf, from your teacher.').click();
  await expect(text(page,'This file could not be opened on this device.')).toBeVisible();

  await change(page,'shared','doc.entries=[];');
  await change(page,'own',`doc.submissions['cs110-l-a1']={at:Date.now()-60000,files:[{name:'Temperatures.pdf',size:184320}]};
    doc.submissions['it101-p1']={at:Date.now()-60000,files:[{name:'Guide.pdf',size:184320}]};
    doc.attempts['cs110-t-q1']={id:'t',itemId:'cs110-t-q1',startedAt:Date.now()-1200000,endsAt:Date.now()-600000,answers:{},finishedAt:null,questions:[]};`);
  await page.goto('/lms/item/cs110-l-a1');
  await expect(text(page,'Temperatures.pdf')).toBeVisible({timeout:60000});
  await expect(button(page,'Submit again')).toBeVisible();
  await shot(page,'submitted');
  await page.goto('/lms/courses');
  await expect(text(page,'Nothing is due')).toBeVisible({timeout:60000});
  await shot(page,'home-done');
  expect(errors).toEqual([]);
});

test('The same pages on a small dark screen, at the size of 200% text',async({page,backend})=>{
  test.setTimeout(240000);
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.emulateMedia({colorScheme:'dark'});
  await start(page);
  await shot(page,'dark-home');
  // Half the width gives the space that 200% text leaves on a 390 pt phone.
  await page.setViewportSize({width:195,height:422});
  const fits=async name=>{
    await shot(page,name);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
    const small=await page.getByRole('button').filter({visible:true}).evaluateAll(list=>list.map(b=>b.getBoundingClientRect()).filter(r=>r.width<43.9||r.height<43.9).length);
    expect(small).toBe(0);
  };
  await fits('narrow-home');
  await button(page,/^Programming Fundamentals, Teacher A/).click();
  await expect(text(page,/^Week 14 · /)).toBeVisible();
  await fits('narrow-course');
  await button(page,/^Short quiz/).click();
  await expect(text(page,'One try')).toBeVisible();
  await fits('narrow-quiz');
  await button(page,'Back').click();
  await button(page,/^Week 14 slides/).click();
  await expect(text(page,'1 of 8')).toBeVisible();
  await fits('narrow-slides');
  const cue=page.getByTestId('slide-more').filter({visible:true}).first();
  await expect(cue).toBeVisible();
  // The slide is taller than its card, so it scrolls inside it, down to the last line.
  await text(page,'4. Avoid reading past the end.').scrollIntoViewIfNeeded();
  await expect(text(page,'4. Avoid reading past the end.')).toBeInViewport();
  expect(errors).toEqual([]);
});

test('Slides: buttons, swipe, turning the phone, and no download where PDF files cannot be made',async({page,backend})=>{
  test.setTimeout(240000);
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await start(page);
  await button(page,/^Programming Fundamentals, Teacher A/).click();
  await button(page,/^Week 14 slides/).click();
  await expect(text(page,'1 of 8')).toBeVisible();
  await expect(button(page,'Previous')).toBeDisabled();
  await expect(text(page,'Arrays')).toHaveCount(8); // the first heading and the topic on the 7 pages after it, not on the first
  await shot(page,'slides-first');
  await expect(button(page,'Download slides')).toHaveCount(0);
  await button(page,'Next').click();
  await expect(text(page,'2 of 8')).toHaveAttribute('aria-live','polite');
  await expect(page.getByRole('heading',{name:'Creating an array'})).toBeInViewport();
  await expect(text(page,'int marks[5] = {7,9,6,8,10};')).toHaveCSS('font-family',/monospace/);
  await shot(page,'slides');
  // Swipe with a finger: the list settles on the next page.
  const cdp=await page.context().newCDPSession(page);
  await cdp.send('Emulation.setTouchEmulationEnabled',{enabled:true});
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:330,y:300}]});
  for(let x=310;x>40;x-=20){await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y:300}]});await page.waitForTimeout(16);}
  await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  await cdp.send('Emulation.setTouchEmulationEnabled',{enabled:false});
  await expect(text(page,'3 of 8')).toBeVisible();
  await expect(page.getByRole('heading',{name:'Reaching one value'})).toBeInViewport();
  await page.setViewportSize({width:500,height:700});
  await expect(page.getByRole('heading',{name:'Reaching one value'})).toBeInViewport();
  await expect(text(page,'3 of 8')).toBeVisible();
  await page.setViewportSize({width:390,height:844});
  await button(page,'Next').click();await expect(text(page,'4 of 8')).toBeVisible();
  await shot(page,'slides-example');
  for(const n of [5,6,7,8]){await button(page,'Next').click();await expect(text(page,`${n} of 8`)).toBeVisible();}
  await expect(button(page,'Next')).toBeDisabled();
  await button(page,'Previous').click();
  await expect(text(page,'7 of 8')).toBeVisible();
  await page.goto('/lms/slides/nothing');
  await expect(text(page,'Not available')).toBeVisible({timeout:60000});
  expect(errors).toEqual([]);
});

// A browser cannot make PDF files. The app code stays as it is; only this test gives the served script a printer.
async function withPrinter(page){
  const changed=[];
  await page.route(/\.bundle(\?|$)/,async route=>{
    const reply=await route.fetch();let code=await reply.text();
    for(const [from,to] of [[/canPrint:\s*\(\)\s*=>\s*!web\s*&&/,'canPrint: () => true || '],
      [/throw new Error\(['"]Update the app to make PDF files\.['"]\)/,"{ await new Promise(r => setTimeout(r, 800)); if (window.noPrinter) throw new Error('printer'); return 'blob:slides'; }"]]){
      if(from.test(code)){changed.push(String(from));code=code.replace(from,to);}
    }
    await route.fulfill({response:reply,body:code});
  });
  return changed;
}
test('Downloading slides says so only after they are saved, and downloads can be removed',async({page,backend})=>{
  test.setTimeout(240000);
  const changed=await withPrinter(page);
  await start(page);
  expect(changed.length).toBe(2);
  await button(page,/^Programming Fundamentals, Teacher A/).click();
  await button(page,/^Week 14 slides/).click();
  await page.evaluate(()=>{window.noPrinter=true;});
  await button(page,'Download slides').click();
  await expect(text(page,'The slides could not be downloaded. Try again.')).toBeVisible();
  await expect(text(page,'Downloaded on this phone')).toHaveCount(0);
  await page.evaluate(()=>{window.noPrinter=false;});
  await button(page,'Download slides').click();
  await expect(button(page,'Downloading')).toBeDisabled();
  await expect(text(page,'Downloaded on this phone')).toHaveCount(0);
  await expect(text(page,'Downloaded on this phone')).toBeVisible();
  await shot(page,'slides-downloaded');
  await button(page,'Download options').click();
  await expect(button(page,'Share PDF')).toBeVisible();
  await shot(page,'slides-menu');
  await button(page,'Cancel').click();
  await page.reload();
  await expect(button(page,'Download options')).toBeVisible({timeout:60000});
  await page.goto('/lms/course/cs110-t');
  await expect(button(page,/^Week 14 slides: Arrays, 8 pages, Downloaded/)).toBeVisible({timeout:60000});
  await button(page,'Remove all downloads, 1 file.').click();
  await shot(page,'downloads');
  // A removal that cannot be saved says so, and can be tried again.
  await page.evaluate(()=>{window.setItem=Storage.prototype.setItem;Storage.prototype.setItem=()=>{throw new Error('full');};});
  await button(page,'Remove all').click();
  await expect(text(page,'Some files could not be removed. Try again.')).toBeVisible();
  await page.evaluate(()=>{Storage.prototype.setItem=window.setItem;});
  await button(page,'Remove all').click();
  await expect(button(page,/^Remove all downloads/)).toHaveCount(0);
  await button(page,/^Week 14 slides/).click();
  await button(page,'Download slides').click();
  await button(page,'Download options').click();
  await button(page,'Remove download').click();
  await expect(button(page,'Download slides')).toBeVisible();
});

test('A read that fails can be tried again, and has a way out',async({page,backend})=>{
  test.setTimeout(240000);
  // Reading needs the calendar. Breaking it makes the next read fail.
  await page.addInitScript(()=>{const real=Intl.DateTimeFormat.prototype.formatToParts;
    Intl.DateTimeFormat.prototype.formatToParts=function(...a){if(window.broken)throw new Error('broken');return real.apply(this,a);};});
  await start(page);
  const breakIt=()=>page.evaluate(()=>{window.broken=true;window.dispatchEvent(new Event('focus'));});
  await breakIt();
  await expect(text(page,'Your courses could not be opened')).toBeVisible();
  await shot(page,'home-failed');
  await button(page,'Try again').click();
  await expect(text(page,'Your courses could not be opened')).toBeVisible();
  await page.evaluate(()=>{window.broken=false;});
  await button(page,'Try again').click();
  await expect(text(page,'Your courses')).toBeVisible();
  await button(page,/^Applied Physics/).click();
  await expect(text(page,/^Week 14 · /)).toBeVisible();
  await breakIt();
  await expect(text(page,'Not available')).toBeVisible();
  await page.evaluate(()=>{window.broken=false;});
  await button(page,'Try again').click();
  await expect(text(page,'Applied Physics')).toBeVisible();
  await button(page,/^Week 14 slides/).click();
  await expect(text(page,'1 of 8')).toBeVisible();
  await breakIt();
  await expect(text(page,'Not available')).toBeVisible();
  await page.evaluate(()=>{window.broken=false;});
  await button(page,'Try again').click();
  await expect(text(page,'1 of 8')).toBeVisible();
  await button(page,'Back').click();
  await button(page,'Back').click();
  await breakIt();
  await expect(button(page,'Leave University LMS')).toBeVisible();
  await page.evaluate(()=>{window.broken=false;}); // Classroom needs the calendar too
  await button(page,'Leave University LMS').click();
  await expect(page).toHaveURL(/\/classroom$/);
});

test('Leave University LMS goes back to where it was opened',async({page,backend})=>{
  test.setTimeout(240000);
  await start(page);
  const leave=async()=>{
    await button(page,/^Programming Fundamentals, Teacher A/).click();
    await button(page,/^Week 14 slides/).click();
    await expect(text(page,'1 of 8')).toBeVisible();
    await expect(button(page,'Demo options')).toHaveCount(0); // only on the home page
    await button(page,'Back').click();await button(page,'Back').click();
    await button(page,'Demo options').click();
    await expect(page.getByRole('heading',{name:'Demo',exact:true})).toBeVisible();
    await shot(page,'menu');
    await button(page,'Leave University LMS').click();
    await expect(button(page,'Demo options')).toHaveCount(0);
  };
  for(const from of ['settings','classroom']){
    await page.goto(`/${from}`);
    await button(page,'University LMS').click({timeout:60000});
    await expect(text(page,'Your courses')).toBeVisible();
    await leave();
    await expect(page).toHaveURL(new RegExp(`/${from}$`));
    await expect(button(page,'University LMS')).toBeVisible();
    await shot(page,`left-to-${from}`);
  }
  // A direct link has nothing behind it: Classroom opens.
  await page.goto('/lms/courses');
  await expect(text(page,'Your courses')).toBeVisible({timeout:60000});
  await leave();
  await expect(page).toHaveURL(/\/classroom$/);
  // The demo is still there.
  await page.goto('/lms');
  await expect(text(page,'Your courses')).toBeVisible({timeout:60000});
});

test('Reset keeps the home page, Remove opens the start page, and the teacher home has the same menu',async({page,backend})=>{
  test.setTimeout(240000);
  await start(page);
  const choose=async name=>{await button(page,'Demo options').click();await button(page,name).click();await button(page,name).last().click();};
  await choose('Reset demo');
  await expect(text(page,'Reset demo?')).toHaveCount(0);
  await expect(text(page,'Your courses')).toBeVisible();
  await choose('Remove demo');
  await expect(text(page,'Choose your demo')).toBeVisible();
  await button(page,/^Teacher demo/).click();
  await expect(button(page,'Demo options')).toBeVisible();
  await shot(page,'teacher-home');
  await choose('Remove demo');
  await expect(text(page,'Choose your demo')).toBeVisible();
});

const dialog=(page,name)=>page.getByRole('dialog').getByRole('button',{name,exact:true});
async function choose(page,name,files){
  const chooser=page.waitForEvent('filechooser');
  await button(page,name).click();
  await (await chooser).setFiles(files);
}
const file=(name,body='int main() { return 0; }',mimeType='text/plain')=>({name,mimeType,buffer:Buffer.from(body)});
const PIXEL=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==','base64');
const breakStorage=page=>page.evaluate(()=>{window.setItem=Storage.prototype.setItem;Storage.prototype.setItem=()=>{throw new Error('full');};});
const repairStorage=page=>page.evaluate(()=>{Storage.prototype.setItem=window.setItem;});

test('Submit work: files, a wrong file, a full phone, and every page up to date after it',async({page,backend})=>{
  test.setTimeout(240000);
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await start(page);
  await button(page,/^Open Lab task 10/).click();
  await button(page,'Submit work').click();
  await expect(text(page,'Submit your work')).toBeVisible();
  await expect(text(page,'CPP, ZIP or PDF, up to 10 MB')).toBeVisible();
  await expect(button(page,'Submit')).toBeDisabled();
  await expect(button(page,'Take a photo')).toHaveCount(0); // no PDF printing in a browser, and JPG is not accepted
  await shot(page,'submit-empty');
  await choose(page,'Choose a file',[file('notes.txt'),file('empty.cpp','')]);
  await expect(text(page,'notes.txt was not added. Only CPP, ZIP and PDF files are accepted.')).toBeVisible();
  await expect(button(page,'Submit')).toBeDisabled();
  await choose(page,'Choose a file',[file('temperatures.cpp'),file('extra.cpp')]);
  await expect(text(page,'temperatures.cpp')).toBeVisible();
  await expect(text(page,/was not added/)).toHaveCount(0);
  await button(page,'Remove extra.cpp').click();
  await expect(text(page,'extra.cpp')).toHaveCount(0);
  await shot(page,'submit');
  // Closing with a file added asks first.
  await button(page,'Close').click();
  await expect(text(page,'Leave without submitting?')).toBeVisible();
  await shot(page,'submit-leave');
  await dialog(page,'Stay here').click();
  await button(page,'Submit').click();
  await expect(text(page,'Submit 1 file for Lab task 10: Temperatures?')).toBeVisible();
  await shot(page,'submit-confirm');
  await breakStorage(page);
  await dialog(page,'Submit').click();
  await expect(text(page,'This could not be saved on your phone. Free some space and try again.')).toBeVisible();
  await expect(text(page,'Submitted')).toHaveCount(0);
  await repairStorage(page);
  await dialog(page,'Try again').click();
  await expect(text(page,'Submitted')).toBeVisible();
  await expect(text(page,'temperatures.cpp')).toBeVisible();
  await expect(text(page,/^Today, /)).toBeVisible();
  await expect(text(page,/Nothing was sent to a real LMS\./)).toBeVisible();
  await shot(page,'submit-done');
  await button(page,'Back to course').click();
  await expect(button(page,/^Lab task 10: Temperatures, .*submitted/)).toBeVisible();
  await shot(page,'submit-course');
  // Back leads to the task, never to the form.
  await button(page,'Back').click();
  await expect(text(page,/^Submitted · /)).toBeVisible();
  await expect(button(page,'Submit again')).toBeVisible();
  await button(page,'Back').click();
  await expect(text(page,'Your courses')).toBeVisible();
  await expect(button(page,/^Programming Fundamentals, Lab, Teacher A, nothing due\.$/)).toBeVisible();
  await expect(button(page,/^Open Group project|^Open Short quiz/)).toBeVisible();

  // A project names the group, and sending again says what happens to the first files.
  await page.goto('/lms/submit/it101-p1');
  for(const again of [false,true]){
    await expect(text(page,'Submit your work')).toBeVisible({timeout:60000});
    await choose(page,'Choose a file',file('guide.pdf'));
    await button(page,'Submit').click();
    await expect(text(page,/You are submitting for Group A\./)).toBeVisible();
    await expect(text(page,/This replaces what you submitted before\./)).toHaveCount(again?1:0);
    await shot(page,'submit-project');
    await dialog(page,'Submit').click();
    await expect(text(page,'Submitted')).toBeVisible();
    if(!again)await page.goto('/lms/submit/it101-p1');
  }
  expect(errors).toEqual([]);
});

test('Submit work: photos, late work, and work that is closed',async({page,backend})=>{
  test.setTimeout(240000);
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await start(page);
  await change(page,'shared',`doc.entries.push({owner:'teacher',questions:[],item:{id:'late',courseId:'ph120',week:14,type:'assignment',title:'Assignment 5',note:'',
    opens:Date.now()-86400000,due:Date.now()-3600000,status:'todo',published:'live',file:null,attachment:null,marks:10,fileTypes:['jpg','png'],
    maxBytes:10485760,allowLate:true,group:null,quiz:null,submission:null}});`);
  await page.goto('/lms/item/late');
  await button(page,'Submit work').click({timeout:60000});
  const image=name=>({name,mimeType:'image/png',buffer:PIXEL});
  await choose(page,'Choose a photo',[image('x.png'),image('y.png')]);
  await expect(button(page,'Remove Photo 2.png')).toBeVisible();
  await choose(page,'Take a photo',image('z.png'));
  await button(page,'Remove Photo 1.png').click();
  await expect(text(page,'Photo 3.png')).toBeVisible();
  await shot(page,'submit-photos');
  await page.setViewportSize({width:195,height:700});
  await shot(page,'narrow-submit');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  await page.setViewportSize({width:390,height:844});
  await button(page,'Submit').click();
  await expect(text(page,/will be marked as late\./)).toBeVisible();
  await shot(page,'submit-late');
  await dialog(page,'Submit').click();
  await expect(text(page,'Submitted late')).toBeVisible();
  await page.goto('/lms/submit/ph120-a1');
  await expect(text(page,'Work can no longer be submitted.')).toBeVisible({timeout:60000});
  await expect(button(page,'Choose a file')).toHaveCount(0);
  for(const path of ['/lms/submit/cs110-t-q1','/lms/submit/nothing','/lms/quiz/it101-p1']){
    await page.goto(path);
    await expect(text(page,'Not available')).toBeVisible({timeout:60000});
  }
  expect(errors).toEqual([]);
});

const radio=(page,name)=>page.getByRole('radio',{name,exact:true}).filter({visible:true});
const stored=(page)=>page.evaluate(()=>{for(const k of Object.keys(localStorage)){try{const v=JSON.parse(localStorage[k]);if(v&&v.submissions&&v.owner)return v.attempts['cs110-t-q1']??null;}catch{}}return null;});
const answersOf=async page=>{const a=(await stored(page)).answers;return [1,2,3,4,5].map(n=>a[`cs110-t-q1-${n}`]??null);};

test('A quiz from start to finish: saving, leaving, coming back, a failed save, checking and finishing',async({page,backend})=>{
  test.setTimeout(300000);
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.clock.install();
  await start(page);
  // Opening the link of a quiz never starts it.
  await page.goto('/lms/quiz/cs110-t-q1');
  await expect(button(page,'Start quiz')).toBeVisible({timeout:60000});
  expect(await stored(page)).toBe(null);
  await page.goto('/lms/courses');
  await button(page,/^Programming Fundamentals, Teacher A/).click({timeout:60000});
  await button(page,/^Short quiz/).click();
  await button(page,'Start quiz').click();
  await expect(text(page,'1 of 5')).toBeVisible();
  await expect(page.getByRole('timer')).toHaveText(/^(10:00|09:5\d)$/);
  await expect(button(page,'Previous')).toBeDisabled();
  await expect(text(page,'Saved')).toHaveCount(0);
  await radio(page,'1').click();
  await expect(radio(page,'1')).toBeChecked();
  await expect(text(page,'Saved')).toBeVisible();
  await radio(page,'0').click();
  await expect(radio(page,'1')).not.toBeChecked();
  await expect.poll(()=>answersOf(page)).toEqual(['0',null,null,null,null]);
  await shot(page,'quiz-question');
  await button(page,'Next').click();

  // A save that fails keeps the answer on screen and is tried again.
  await breakStorage(page);
  await radio(page,'False').click();
  await expect(text(page,'Not saved yet. Trying again.')).toBeVisible();
  await expect(text(page,'Saved')).toHaveCount(0);
  await expect(radio(page,'False')).toBeChecked();
  await shot(page,'quiz-not-saved');
  await button(page,'Close').click();
  await dialog(page,'Leave').click();
  await expect(text(page,/is not saved yet/)).toBeVisible();
  await dialog(page,'Stay in the quiz').click();
  await repairStorage(page);
  await page.clock.runFor(11000);
  await expect(text(page,'Saved')).toBeVisible();
  expect(await answersOf(page)).toEqual(['0','False',null,null,null]);

  // Leaving warns, and coming back continues with less time.
  await button(page,'Next').click();
  await button(page,'Close').click();
  await expect(text(page,/^The time keeps running while you are away\./)).toBeVisible();
  await shot(page,'quiz-leave');
  await dialog(page,'Leave').click();
  await expect(text(page,/^Started · /)).toBeVisible();
  await page.clock.fastForward(60000);
  await button(page,'Continue quiz').click();
  await expect(text(page,'3 of 5')).toBeVisible();
  await expect(page.getByRole('timer')).toHaveText(/^08:[0-5]\d$/);
  // The page is closed and opened again.
  await page.reload();
  await expect(text(page,'3 of 5')).toBeVisible({timeout:60000});
  await button(page,'Previous').click();
  await expect(radio(page,'False')).toBeChecked();
  await button(page,'Next').click();await button(page,'Next').click();await button(page,'Next').click();
  await expect(text(page,'5 of 5')).toBeVisible();

  // Typing is saved after a rest.
  await page.getByRole('textbox',{name:'Your answer'}).filter({visible:true}).fill('loop');
  await expect.poll(()=>answersOf(page)).toEqual(['0','False',null,null,'loop']);
  await shot(page,'quiz-short');
  await button(page,'Check your answers').click();
  await expect(text(page,'3 of 5 answered')).toBeVisible();
  await expect(button(page,/Not answered\. Answer it\.$/)).toHaveCount(2);
  await shot(page,'quiz-check');
  await button(page,/^Question 3\./).click();
  await radio(page,'7').click();
  await button(page,'Check your answers').click();
  await expect(text(page,'4 of 5 answered')).toBeVisible();
  await button(page,'Finish quiz').click();
  await expect(text(page,/^1 question is not answered\./)).toBeVisible();
  await shot(page,'quiz-finish');
  await breakStorage(page);
  await dialog(page,'Finish quiz').click();
  await expect(text(page,/^The quiz could not be submitted\./)).toBeVisible();
  await repairStorage(page);
  await dialog(page,'Try again').click();
  await expect(text(page,'Submitted')).toBeVisible();
  await expect(text(page,'4 of 5 answered')).toBeVisible();
  await expect(page.getByText(/score|correct/i).filter({visible:true})).toHaveCount(0);
  await shot(page,'quiz-done');
  await button(page,'Back to course').click();
  await expect(button(page,/^Short quiz: Arrays, .*submitted/)).toBeVisible();
  await button(page,/^Short quiz/).click();
  await expect(text(page,/^Finished · /)).toBeVisible();
  await expect(button(page,/quiz$/)).toHaveCount(0);
  // The old link shows the result, not the questions.
  await page.goto('/lms/quiz/cs110-t-q1');
  await expect(text(page,'4 of 5 answered')).toBeVisible({timeout:60000});
  expect(errors).toEqual([]);
});

test('When the time of a quiz ends, the saved answers are submitted, with the page open or closed',async({page,backend})=>{
  test.setTimeout(300000);
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.clock.install();
  await page.emulateMedia({colorScheme:'dark'});
  await start(page);
  const begin=async()=>{
    await button(page,/^Programming Fundamentals, Teacher A/).click();
    await button(page,/^Short quiz/).click();
    await button(page,'Start quiz').click();
    await expect(text(page,'1 of 5')).toBeVisible();
    await radio(page,'0').click();
    await expect(text(page,'Saved')).toBeVisible();
  };
  await begin();
  await shot(page,'dark-quiz');
  const left=async()=>{const a=await stored(page);return a.endsAt-await page.evaluate(()=>Date.now());};
  await page.clock.runFor(await left()-5*60000+500);
  await expect(page.getByText('5 minutes left',{exact:true})).toHaveCount(1);
  await page.clock.runFor(await left()-60000+500);
  await expect(page.getByText('1 minute left',{exact:true})).toHaveCount(1);
  await expect(page.getByRole('timer')).toHaveAccessibleName('Less than 1 minute left');
  await page.setViewportSize({width:195,height:600});
  await shot(page,'narrow-quiz-running');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  await page.setViewportSize({width:390,height:844});
  // The time ends while a question is open.
  await button(page,'Close').click();
  await page.clock.runFor(await left()+2000);
  await expect(text(page,'Submitted')).toBeVisible();
  await expect(text(page,'Leave the quiz?')).toHaveCount(0);
  await expect(text(page,'1 of 5 answered')).toBeVisible();
  await expect(text(page,'The time ended, so your saved answers were submitted.')).toBeVisible();
  await shot(page,'quiz-time-over');
  const first=await stored(page);
  expect(first.finishedAt).toBe(first.endsAt);

  // The same with the page closed in the middle.
  await change(page,'own','doc.attempts={};');
  await page.goto('/lms/courses');
  await expect(text(page,'Your courses')).toBeVisible({timeout:60000});
  await begin();
  await page.route('**/closed',route=>route.fulfill({contentType:'text/html',body:'closed'}));
  await page.goto('/closed'); // the app is not running
  await page.clock.fastForward(11*60000);
  await page.goto('/lms/course/cs110-t');
  await expect(button(page,/^Short quiz: Arrays, .*submitted/)).toBeVisible({timeout:60000});
  await page.goto('/lms/quiz/cs110-t-q1');
  await expect(text(page,'1 of 5 answered')).toBeVisible({timeout:60000});
  await expect(text(page,'The time ended, so your saved answers were submitted.')).toBeVisible();
  expect(errors).toEqual([]);
});

// ---- Teacher side: create an assignment, a project and a quiz (spec mobile/031 Tasks 6 and 7) ----

const field=(page,name)=>page.getByRole('textbox',{name,exact:true}).filter({visible:true});
async function startTeacher(page){
  await page.goto('/lms');
  await button(page,/^Teacher demo/).click({timeout:90000});
  await expect(text(page,'What do you want to create?')).toBeVisible({timeout:30000});
}
async function pickClass(page,name){await button(page,/^Class, /).click();await page.getByRole('dialog').getByRole('button',{name}).click();}
async function pickFrom(page,list,option){await button(page,new RegExp(`^${list}: `)).click();await button(page,option).click();}
const draftsOf=page=>page.evaluate(()=>{for(const k of Object.keys(localStorage)){try{const v=JSON.parse(localStorage[k]);if(v&&v.submissions&&v.owner&&v.view==='teach')return v.drafts;}catch{}}return [];});
const fitsNarrow=async(page,name)=>{
  await shot(page,name);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  const small=await page.getByRole('button').filter({visible:true}).evaluateAll(list=>list.map(b=>b.getBoundingClientRect()).filter(r=>r.width<43.9||r.height<43.9).length);
  expect(small).toBe(0);
};
/** A second account on the same phone. The real database answers for whoever is signed in. */
async function secondAccount(page,backend){
  const {randomUUID}=require('node:crypto'),{db,owner,user}=backend,other=randomUUID();
  await db.query('insert into auth.users values($1)',[other]);await db.query("insert into auth.identities values($1,'google')",[other]);
  await db.query("insert into public.student_profiles(id,display_name,study_timezone) values($1,'Student Two','UTC')",[other]);
  let current=owner;const real=db.transaction.bind(db);
  db.transaction=job=>real(tx=>job({query:(q,a)=>tx.query(q,q.includes('request.jwt.claim.sub')?[current]:a),exec:q=>tx.exec(q)}));
  return async which=>{
    current=which==='other'?other:owner;user.id=current;
    await page.addInitScript(id=>{for(const k of Object.keys(localStorage))if(/^sb-.*-auth-token$/.test(k)){const v=JSON.parse(localStorage[k]);v.user.id=id;v.user.identities.forEach(i=>{i.user_id=id;});localStorage[k]=JSON.stringify(v);}},current);
  };
}

test('Teacher: an assignment from the form to the list, with a draft that saves itself',async({page,backend})=>{
  test.setTimeout(300000);
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await startTeacher(page);
  await expect(page.getByText(/Demo data/)).toHaveCount(0);
  await expect(button(page,'Demo options')).toBeVisible();
  await expect(text(page,'Checking submissions and grading stay on the LMS website.')).toBeVisible();
  await expect(button(page,/^Lab task 10: Temperatures, assignment, .*, Live\.$/)).toBeVisible();
  await shot(page,'teach-home');

  // Opening and closing the form leaves nothing behind.
  await button(page,/^New assignment\./).click();
  await expect(page.getByRole('heading',{name:'New assignment'})).toBeVisible();
  await button(page,'Close').click();
  await expect(text(page,'Drafts')).toHaveCount(0);

  await button(page,/^New assignment\./).click();
  await button(page,'Publish').click();
  await expect(text(page,'Add a title.')).toBeVisible();
  await expect(text(page,'Choose a class.')).toBeVisible();
  await expect(field(page,'Title')).toBeFocused();
  await shot(page,'teach-errors');
  await field(page,'Title').fill('Lab task 11: Arrays');
  await expect(text(page,'Add a title.')).toHaveCount(0);
  await pickClass(page,/^Programming Fundamentals, Lab, Section A, CS-110, 42 students/);
  await field(page,'Instructions').fill('Complete tasks 1 to 5 and upload your report as a PDF.');
  await expect(text(page,'Draft saved')).toBeVisible();

  // The due date: dropdowns only, starting 7 days ahead at 11:59 PM.
  const due=button(page,/^Choose Due, /);
  await expect(due).toHaveAccessibleName(/11:59 PM$/);
  await due.click();
  await expect(text(page,'When is it due?')).toBeVisible();
  await expect(page.getByRole('dialog').getByRole('textbox')).toHaveCount(0);
  const year=new Date().getUTCFullYear()+1;
  await pickFrom(page,'Year',String(year));await pickFrom(page,'Month','February');await pickFrom(page,'Day','12');
  await pickFrom(page,'Hour','5');await pickFrom(page,'Minute','30');await pickFrom(page,'AM or PM','PM');
  await shot(page,'teach-due');
  await button(page,'Done').click();
  await expect(due).toHaveAccessibleName(/12.*Feb|Feb.*12/);
  await expect.poll(async()=>(await draftsOf(page))[0]?.due).toBe(Date.UTC(year,1,12,17,30)); // the study timezone of this account is UTC

  await button(page,'Attach a file').click();
  await choose(page,'Choose a file',file('empty.pdf',''));
  await expect(text(page,'empty.pdf is empty.')).toBeVisible();
  await choose(page,'Choose a file',file('Questions.pdf'));
  await expect(text(page,'Questions.pdf')).toBeVisible();
  await expect(text(page,'Draft saved')).toBeVisible();
  await shot(page,'teach-form');

  // A problem inside "More options" unfolds it.
  await button(page,'More options').click();
  for(const name of ['PDF','DOCX'])await button(page,name).click();
  await field(page,'Marks').fill('2000');
  await page.getByRole('switch',{name:'Notify students now'}).click();
  await shot(page,'teach-more');
  await button(page,'More options').click();
  await button(page,'Publish').click();
  await expect(text(page,'Marks must be a whole number from 1 to 1000.')).toBeVisible();
  await expect(text(page,'Choose at least one file type.')).toBeVisible();
  await expect(field(page,'Marks')).toBeFocused();
  await field(page,'Marks').fill('20');
  await button(page,'PDF').click();

  // The last change is saved on the way out, and the draft opens again as it was.
  await field(page,'Title').fill('Lab task 11: Arrays and loops');
  await button(page,'Close').click();
  await expect(text(page,'Drafts')).toBeVisible();
  await page.reload();
  await button(page,/^Lab task 11: Arrays and loops, assignment, .*, Draft\.$/).click({timeout:60000});
  await expect(field(page,'Title')).toHaveValue('Lab task 11: Arrays and loops');
  await expect(text(page,'Draft saved')).toBeVisible();
  await button(page,'Preview').click();
  await expect(text(page,'What students see')).toBeVisible();
  await expect(text(page,/^20 marks · Opened .* · PDF$/)).toBeVisible();
  await expect(button(page,'Submit work')).toBeDisabled();
  await shot(page,'teach-preview');
  await page.goto('/lms/teach');
  await button(page,/^Lab task 11: Arrays and loops, .*, Draft\.$/).click({timeout:60000});

  // A save that fails says so, and leaving asks.
  await breakStorage(page);
  await field(page,'Title').fill('Lab task 11');
  await expect(text(page,'Not saved yet. Trying again.')).toBeVisible();
  await button(page,'Close').click();
  await expect(text(page,'Leave without saving?')).toBeVisible();
  await dialog(page,'Stay here').click();
  await button(page,'Publish').click();
  await expect(text(page,'This could not be saved on your phone. Free some space and try again.')).toBeVisible();
  await repairStorage(page);
  await button(page,'Publish').dblclick();
  await expect(text(page,'Published')).toBeVisible();
  await expect(text(page,/^Published in the demo\.\s+Students with your class code can see it\.$/)).toBeVisible();
  await shot(page,'teach-done');
  await page.waitForTimeout(700);
  await button(page,'Preview as a student').click();
  await expect(text(page,'What students see')).toBeVisible();
  await button(page,'Close').click();
  await page.waitForTimeout(700);await button(page,'Done').click();
  await expect(text(page,'Drafts')).toHaveCount(0);
  await expect(button(page,/^Lab task 11, assignment, .*, Live\.$/)).toHaveCount(1);
  await button(page,/^Lab task 11, assignment/).click();
  await expect(text(page,'Complete tasks 1 to 5 and upload your report as a PDF.')).toBeVisible();
  await expect(page.getByRole('textbox').filter({visible:true})).toHaveCount(0);
  await expect(button(page,'Submit work')).toBeDisabled();
  await button(page,'Back').click();

  // Reset clears what was made and keeps the home page.
  await button(page,'Demo options').click();await button(page,'Reset demo').click();
  await expect(text(page,/The dates start again from today/)).toBeVisible();
  await button(page,'Reset demo').last().click();
  await expect(button(page,/^Lab task 11/)).toHaveCount(0);
  await expect(text(page,'What do you want to create?')).toBeVisible();
  for(const path of ['/lms/published/nothing','/lms/create?draft=nothing','/lms/create-quiz?draft=nothing']){
    await page.goto(path);
    await expect(text(page,'Not available')).toBeVisible({timeout:60000});
  }
  expect(errors).toEqual([]);
});

test('The whole loop: a teacher publishes a quiz and a project, a student does both, and the teacher sees them live',async({page,backend})=>{
  test.setTimeout(400000);
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  const use=await secondAccount(page,backend);
  await startTeacher(page);

  // A quiz with all three kinds of question.
  await button(page,/^New quiz\./).click();
  await button(page,'Next: questions').click();
  await expect(text(page,'Add a title.')).toBeVisible();
  await field(page,'Title').fill('Quiz: Arrays');
  await pickClass(page,/^Programming Fundamentals, Section A/);
  await shot(page,'teach-quiz-details');
  await button(page,'Next: questions').click();
  await expect(text(page,'Add a question to publish')).toBeVisible();
  await expect(button(page,'Publish quiz')).toBeDisabled();
  // A question that stays empty goes away.
  await button(page,'Add a question').click();
  await button(page,'Close').click();
  await expect(button(page,/^Question 1\./)).toHaveCount(0);
  await button(page,'Add a question').click();
  await button(page,'Done').click();
  await expect(text(page,'Write the question.')).toBeVisible();
  await field(page,'Question').fill('What is the index of the first element?');
  await field(page,'Answer 1').fill('0');await field(page,'Answer 2').fill('x'.repeat(501));
  await button(page,'Add an answer').click();await field(page,'Answer 3').fill('-1');
  await button(page,'Done').click();
  await expect(text(page,'An answer can be up to 500 characters.')).toBeVisible();
  await field(page,'Answer 2').fill('1');
  await button(page,'Done').click();
  await expect(text(page,'Tap the correct answer.')).toBeVisible();
  await radio(page,'Answer 1 is correct').click();
  await expect(radio(page,'Answer 1 is correct')).toBeChecked();
  await shot(page,'teach-question');
  await button(page,'Done').click();
  await button(page,'Add a question').click();
  await button(page,'True or false').click();
  await field(page,'Question').fill('An array can change its size.');
  await radio(page,'False').click();
  await button(page,'Done').click();
  await button(page,'Add a question').click();
  await button(page,'Short answer').click();
  await field(page,'Question').fill('Name one sorting method.');
  await field(page,'Expected answer').fill('bubble sort');
  await field(page,'Marks').fill('2');
  // Closed without Done: nothing is lost, and it waits for a review.
  await button(page,'Close').click();
  await expect(text(page,'Review question 3 to publish')).toBeVisible();
  await expect(text(page,'Draft saved')).toBeVisible();
  await expect(button(page,'Publish quiz')).toBeDisabled();
  await shot(page,'teach-quiz');
  await button(page,/^Question 3\./).click();
  await button(page,'Move up').click();
  await expect(text(page,'Question 2')).toBeVisible();
  await button(page,'Done').click();
  await expect(button(page,/^Question 2\. Name one sorting method\./)).toBeVisible();
  await expect(button(page,'Publish quiz')).toBeEnabled();
  // A double tap on Done does not reach the Publish button that appears in its place.
  await button(page,/^Question 1\./).click();
  await button(page,'Done').dblclick();
  await expect(button(page,'Publish quiz')).toBeVisible();
  await expect(text(page,'Published')).toHaveCount(0);

  // Sample questions: for this week, once, and each one needs a review.
  await button(page,'Use sample questions').click();
  await expect(text(page,/^These are ready-made sample questions\./)).toBeVisible();
  await expect(text(page,'Review question 4 to publish')).toBeVisible();
  await button(page,'Use sample questions').click();
  await expect(text(page,'The sample questions are already in this quiz.')).toBeVisible();
  for(let n=0;n<4;n++){
    await button(page,/^Question 4\./).click();
    if(n<3){await button(page,'Delete question').click();await dialog(page,'Delete').click();}
    else await button(page,'Done').click();
  }
  await expect.poll(async()=>(await draftsOf(page))[0].questions.map(q=>q.kind)).toEqual(['choice','short','truefalse','short']);

  // The preview shows the questions and starts nothing.
  await button(page,'Preview').click();
  await expect(text(page,'4 questions')).toBeVisible();
  await button(page,'See the questions').click();
  await expect(text(page,'1 of 4')).toBeVisible();
  await expect(radio(page,'0')).toBeDisabled();
  await expect(radio(page,'0')).not.toBeChecked();
  await shot(page,'teach-quiz-preview');
  for(let n=0;n<3;n++)await button(page,'Next').click();
  await button(page,'Close preview').click();
  await page.waitForTimeout(700);
  await button(page,'Publish quiz').click();
  await expect(text(page,'Published')).toBeVisible();
  await expect(text(page,/· 4 questions · 15 min$/)).toBeVisible();
  await shot(page,'teach-quiz-done');
  await page.waitForTimeout(700);
  await button(page,'Done').click();

  // Two projects. Only the one for the student's group may arrive.
  for(const group of ['Group A','Group B']){
    await button(page,/^New project\./).click();
    await field(page,'Title').fill(`Poster for ${group}`);
    await pickClass(page,/^Computing Essentials/);
    await button(page,/^Group, Everyone/).click();
    await page.getByRole('dialog').getByRole('button',{name:group,exact:true}).click();
    if(group==='Group A'){await button(page,'Attach a file').click();await choose(page,'Choose a file',file('Brief.pdf'));await shot(page,'teach-project');}
    await button(page,'Publish').click();
    await expect(text(page,'Published')).toBeVisible();
    await expect(text(page,`Computing Essentials · Only for ${group}`)).toBeVisible();
    await page.waitForTimeout(700);
    await button(page,'Done').click();
  }

  // The student account on the same phone.
  await use('other');
  await start(page);
  await button(page,/^Computing Essentials/).click();
  await expect(button(page,/^Poster for Group A/)).toBeVisible();
  await expect(button(page,/^Poster for Group B/)).toHaveCount(0);
  await button(page,/^Poster for Group A/).click();
  await expect(text(page,'Brief.pdf')).toBeVisible();
  await button(page,'Submit work').click();
  await choose(page,'Choose a file',file('poster.pdf'));
  await button(page,'Submit').click();
  await dialog(page,'Submit').click();
  await expect(text(page,'Submitted')).toBeVisible();
  await page.goto('/lms/course/cs110-t');
  await button(page,/^Quiz: Arrays/).click({timeout:60000});
  await button(page,'Start quiz').click();
  await radio(page,'0').click();
  await expect(text(page,'Saved')).toBeVisible();
  await page.goto('/lms/course/cs110-t'); // the app is closed in the middle
  await button(page,/^Quiz: Arrays/).click({timeout:60000});
  await button(page,'Continue quiz').click();
  await expect(text(page,'2 of 4')).toBeVisible();
  await field(page,'Your answer').fill('bubble sort');
  await button(page,'Next').click();
  await radio(page,'False').click();
  await button(page,'Next').click();
  await field(page,'Your answer').fill('index');
  await button(page,'Check your answers').click();
  await button(page,'Finish quiz').click();
  await dialog(page,'Finish quiz').click();
  await expect(text(page,'Submitted')).toBeVisible();
  await expect(text(page,'4 of 4 answered')).toBeVisible();
  await page.goto('/lms/teach'); // the teacher's pages do not open for a student
  await expect(text(page,'Your courses')).toBeVisible({timeout:60000});

  // Back in the teacher account: both are still there, live and read-only. Student work is not shown here.
  await use('owner');
  await page.goto('/lms');
  await expect(text(page,'What do you want to create?')).toBeVisible({timeout:60000});
  await expect(button(page,/^Quiz: Arrays, .*, Live\.$/)).toBeVisible();
  await expect(button(page,/^Poster for Group A, project, .*, Live\.$/)).toBeVisible();
  await expect(button(page,/^Poster for Group B, project, .*, Live\.$/)).toBeVisible();
  await expect(page.getByText('poster.pdf')).toHaveCount(0);
  await shot(page,'teach-home-after');
  expect(errors).toEqual([]);
});

test('Teacher pages on a small dark screen, at the size of 200% text, and a quiz that opens later',async({page,backend})=>{
  test.setTimeout(300000);
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.emulateMedia({colorScheme:'dark'});
  await startTeacher(page);
  await shot(page,'dark-teach');
  await page.setViewportSize({width:195,height:600});
  await fitsNarrow(page,'narrow-teach');
  await button(page,/^New project\./).click();
  await button(page,'More options').click();
  await fitsNarrow(page,'narrow-project');
  await button(page,'Close').click();
  await button(page,/^New quiz\./).click();
  await field(page,'Title').fill('Later');
  await pickClass(page,/^Computing Essentials/);
  await button(page,/^Time limit, 15 minutes/).click();await page.getByRole('dialog').getByRole('button',{name:'30 minutes',exact:true}).click();
  await button(page,'More options').click();
  await fitsNarrow(page,'narrow-quiz-details');
  // It opens after it is due: the problem is shown at the due date.
  await button(page,/^Choose Opens, /).click();
  const year=new Date().getUTCFullYear()+1;
  await pickFrom(page,'Year',String(year));await button(page,'Done').click();
  await button(page,'Next: questions').click();
  await expect(text(page,'The due date must be after it opens.')).toBeVisible();
  await button(page,/^Choose Due, /).click();
  await pickFrom(page,'Year',String(year+1));await button(page,'Done').click();
  // A week without slides has no samples.
  await button(page,/^Week, Week 14/).click();await page.getByRole('dialog').getByRole('button',{name:'Week 3',exact:true}).click();
  await page.waitForTimeout(700);
  await button(page,'Next: questions').click();
  await button(page,'Use sample questions').click();
  await expect(text(page,'There are no sample questions for week 3. Choose week 13 or 14.')).toBeVisible();
  await button(page,'Add a question').click();
  await button(page,'True or false').click();
  await field(page,'Question').fill('A router joins networks.');await radio(page,'True').click();
  await fitsNarrow(page,'narrow-question');
  await button(page,'Done').click();
  await fitsNarrow(page,'narrow-questions');
  await page.setViewportSize({width:390,height:844});
  await shot(page,'dark-teach-quiz');
  await page.waitForTimeout(700);
  await button(page,'Publish quiz').click();
  await expect(text(page,/^Opens /)).toBeVisible();
  await page.waitForTimeout(700);
  await button(page,'Done').click();
  await expect(button(page,/^Later, quiz, .*, Scheduled\.$/)).toBeVisible();
  expect(errors).toEqual([]);
});

// ---- Class code: teacher and student on different phones (spec mobile/031 Task 9) ----

const codeField=page=>field(page,'Class code, 6 digits');
async function publishAssignment(page,title){
  await button(page,/^New assignment\./).click();
  await field(page,'Title').fill(title);
  await pickClass(page,/^Programming Fundamentals, Section A/);
  await page.waitForTimeout(700);
  await button(page,'Publish').click();
  await expect(text(page,'Published')).toBeVisible();
}
const backHome=async page=>{await page.waitForTimeout(700);await button(page,'Done').click();await expect(text(page,'What do you want to create?')).toBeVisible();};

test('Class code: a teacher publishes on one phone and a student on another phone gets it',async({page,backend,browser},info)=>{
  test.setTimeout(400000);
  const {randomUUID}=require('node:crypto'),errors=[],asks=[];
  const phone=await browser.newContext({viewport:{width:390,height:844},baseURL:info.project.use.baseURL}),other=await phone.newPage();
  try{
  for(const p of [page,other])p.on('pageerror',e=>errors.push(e.message));
  other.on('request',r=>{if(r.url().includes('/rpc/lms_demo_')&&r.method()==='POST')asks.push({at:Date.now(),name:r.url().split('/').at(-1)});});
  const pupil=randomUUID();await backend.connect(other,pupil,'Student Two');

  // The teacher gets a code and publishes a quiz of sample questions.
  await startTeacher(page);
  const card=page.getByLabel(/^Class code \d \d \d \d \d \d\. Students enter this to see your work\.$/);
  await expect(card).toBeVisible({timeout:30000});
  const code=(await backend.db.query('select code from public.lms_demo_classes where owner=$1',[backend.owner])).rows[0].code,spaced=`${code.slice(0,3)} ${code.slice(3)}`;
  await expect(text(page,spaced)).toBeVisible();
  await button(page,/^New quiz\./).click();
  await field(page,'Title').fill('Quiz: Arrays');
  await pickClass(page,/^Programming Fundamentals, Section A/);
  await button(page,'Next: questions').click();
  await page.waitForTimeout(700);
  await button(page,'Use sample questions').click();
  for(let i=0;i<20&&await button(page,/Review it\.$/).count();i++){await button(page,/Review it\.$/).first().click();await button(page,'Done').click();await page.waitForTimeout(700);}
  await button(page,'Publish quiz').click();
  await expect(text(page,/^Published in the demo\.\s+Students with your class code can see it\.$/)).toBeVisible();
  await expect(page.getByText(/Will reach students/)).toHaveCount(0);
  await backHome(page);
  await shot(page,'class-teacher');
  const items=async()=>(await backend.db.query('select body from public.lms_demo_items order by published_at')).rows.map(r=>r.body);
  await expect.poll(async()=>(await items()).length).toBe(1);
  expect(JSON.stringify(await items())).not.toMatch(/correct|reviewed|uri/);

  // The student joins: a wrong code, then the right one, pasted with its space.
  await start(other);
  await button(other,/^Join a class\./).click();
  await expect(button(other,'Join')).toBeDisabled();
  await expect(codeField(other)).toBeFocused();
  await other.keyboard.type(code.slice(0,4));
  await expect(codeField(other)).toHaveValue(code.slice(0,4));
  await expect(button(other,'Join')).toBeDisabled();
  await shot(other,'class-join');
  await codeField(other).fill(code==='111111'?'222222':'111111');
  await button(other,'Join').click();
  await expect(text(other,'No class has this code. Check it with your teacher.')).toBeVisible();
  await shot(other,'class-wrong');
  await codeField(other).fill('');
  await other.evaluate(t=>{const e=document.activeElement;document.execCommand('insertText',false,t);return e.tagName;},spaced);
  await expect(codeField(other)).toHaveValue(code);
  await button(other,'Join').click();
  await expect(text(other,`Class ${spaced}`)).toBeVisible();
  await expect(text(other,'1 new from your teacher')).toBeVisible();
  await shot(other,'class-student');

  // The quiz is there and can be taken.
  await button(other,/^Programming Fundamentals, Teacher A/).click();
  await button(other,/^Quiz: Arrays, /).click();
  await button(other,'Start quiz').click();
  await expect(text(other,/^1 of \d$/)).toBeVisible();
  await other.goto('/lms/courses');
  await expect(text(other,'Nothing new')).toBeVisible({timeout:60000});

  // A second item arrives by itself, with the page just open.
  await publishAssignment(page,'Second task');await backHome(page);
  await expect(text(other,'1 new from your teacher')).toBeVisible({timeout:25000});

  // Offline: it waits and says so. Back online it goes, and the student gets it.
  await page.context().setOffline(true);
  await publishAssignment(page,'Third task');
  await expect(text(page,/Will reach students when University LMS is open and you're online\.$/)).toBeVisible();
  await shot(page,'class-published-offline');
  await backHome(page);
  await expect(page.getByLabel(/^Class code .* Will reach students when University LMS is open and you're online\.$/)).toBeVisible();
  await shot(page,'class-teacher-offline');
  expect((await items()).length).toBe(2);
  await page.context().setOffline(false);
  await expect(card).toBeVisible({timeout:40000});
  await expect.poll(async()=>(await items()).length).toBe(3);
  await expect(text(other,'2 new from your teacher')).toBeVisible({timeout:25000});

  // The student offline: nothing goes away, and after it the work of the day arrives.
  await phone.setOffline(true);
  await publishAssignment(page,'Fourth task');await backHome(page);
  await expect.poll(async()=>(await items()).length).toBe(4);
  await expect(text(other,'Could not check for new work.')).toBeVisible({timeout:25000});
  await shot(other,'class-unchecked');
  await phone.setOffline(false);
  await expect(text(other,'3 new from your teacher')).toBeVisible({timeout:40000});

  // Every 15 seconds, and never two at once.
  const reads=asks.filter(a=>a.name==='lms_demo_read');
  expect(asks.length).toBe(reads.length);
  asks.length=0;await other.waitForTimeout(31000);
  expect(asks.length).toBeGreaterThanOrEqual(1);expect(asks.length).toBeLessThanOrEqual(3);

  // The teacher's Reset empties the class. Leaving works too.
  await button(page,'Demo options').click();await dialog(page,'Reset demo').click();await dialog(page,'Reset demo').click();
  await expect.poll(async()=>(await items()).length).toBe(0);
  await expect(text(other,'Nothing new')).toBeVisible({timeout:25000});
  await button(other,/^Class \d/).click();
  await shot(other,'class-leave');
  await dialog(other,'Leave class').click();
  await expect(text(other,'Join a class')).toBeVisible();
  expect(errors).toEqual([]);
  }finally{await phone.close();}
});

test('Class code on a small dark screen, at the size of 200% text',async({page,backend})=>{
  test.setTimeout(240000);
  await page.emulateMedia({colorScheme:'dark'});
  await start(page);
  await page.setViewportSize({width:195,height:700});
  await fitsNarrow(page,'narrow-class-home');
  await button(page,/^Join a class\./).click();
  await page.keyboard.type('4829');
  await fitsNarrow(page,'narrow-class-join');
  await expect(button(page,'Close')).toBeVisible();
  await page.setViewportSize({width:390,height:844});
  await shot(page,'dark-class-join');
  await button(page,'Close').click();
  await expect(text(page,'Your courses')).toBeVisible();
});

// Both taps reach the same row, before the next page is drawn.
const twice=row=>{row.click();row.click();};
test('A fast double tap on the teacher home opens one form, so an older copy never overwrites a draft',async({page,backend})=>{
  test.setTimeout(240000);
  await startTeacher(page);
  await button(page,/^New assignment\./).evaluate(twice);
  await field(page,'Title').fill('Old title');
  await expect(text(page,'Draft saved')).toBeVisible();
  await button(page,'Close').click();
  await expect(text(page,'What do you want to create?')).toBeVisible();
  await button(page,/^Old title, .*Draft\.$/).evaluate(twice);
  await field(page,'Title').fill('New title');
  await expect(text(page,'Draft saved')).toBeVisible();
  await button(page,'Close').click();
  await expect(text(page,'What do you want to create?')).toBeVisible();
  await expect(button(page,/^New title, .*Draft\.$/)).toBeVisible();
  expect((await draftsOf(page)).map(d=>d.title)).toEqual(['New title']);
  await button(page,/^Lab task 10/).evaluate(twice);
  await button(page,'Back').click();
  await expect(text(page,'What do you want to create?')).toBeVisible();
});

test('Closing the join page while it is joining goes back once',async({page,backend})=>{
  test.setTimeout(240000);
  await backend.db.query("insert into public.lms_demo_classes(owner,code) values($1,'482913')",[backend.owner]);
  await start(page);
  // Opened from the app, so one step too many would leave the LMS.
  await page.goto('/classroom');
  await button(page,'University LMS').click({timeout:60000});
  await expect(text(page,'Your courses')).toBeVisible();
  await button(page,/^Join a class\./).click();
  await codeField(page).fill('482913');
  let free;const gate=new Promise(r=>{free=r;});
  await page.route('**/rpc/lms_demo_read',async route=>{await gate;await route.fallback();});
  await button(page,'Join').click();
  await button(page,'Close').click();
  await expect(text(page,'Your courses')).toBeVisible();
  free();
  await page.waitForTimeout(2500);
  await expect(text(page,'Class 482 913')).toBeVisible();
  await expect(text(page,'Your courses')).toBeVisible();
  expect(page.url()).toMatch(/\/lms\/courses$/);
});

test('After publishing, the page says whether the work reached the students',async({page,backend})=>{
  test.setTimeout(240000);
  await startTeacher(page);
  await expect(page.getByLabel(/^Class code /)).toBeVisible({timeout:30000});
  let mode='hold',free;const gate=new Promise(r=>{free=r;});
  await page.route('**/rpc/lms_demo_save',async route=>{
    if(mode==='hold')await gate;
    if(mode==='fail')return route.fulfill({status:400,contentType:'application/json',body:JSON.stringify({message:'x',code:'XX000'}),headers:{'access-control-allow-origin':'*'}});
    return route.fallback();
  });
  await publishAssignment(page,'Held task');
  await expect(text(page,/^Saved on this phone\.\s+Sending to students\.$/)).toBeVisible();
  mode='fail';free();
  await expect(text(page,/^Saved on this phone\.\s+It has not reached students\.\s+Something went wrong\.\s+Try again\.$/)).toBeVisible();
  await shot(page,'class-not-sent');
  mode='ok';
  await expect(text(page,/^Published in the demo\.\s+Students with your class code can see it\.$/)).toBeVisible({timeout:25000});
});
