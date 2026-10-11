const {test,expect}=require('../../../web/node_modules/@playwright/test');
const button=(page,name)=>page.getByRole('button',{name,exact:true});
async function seed(page) {
  await page.clock.setFixedTime(new Date('2026-10-06T09:35:00Z'));
  await page.goto('/'); await button(page,'Try on this device').click();
  await expect(button(page,'My courses')).toBeVisible();
  await page.evaluate(()=>{
    const owner=JSON.parse(localStorage.getItem('studypilot.foundation.device.v1')).id;
    localStorage.setItem('studypilot.academics.v1.'+owner,JSON.stringify({owner,revision:0,periods:[{id:'fall',name:'Fall 2026',start:'2026-10-01',end:'2026-12-31'}],courses:[{id:'math',periodId:'fall',name:'Calculus II',code:'MATH201',credits:'3',color:'',archived:false}],receipts:{}}));
    localStorage.setItem('studypilot.planner.v1.'+owner,JSON.stringify({owner,revision:0,series:[{id:'class',exceptions:[],versions:[{courseId:'math',periodId:'fall',days:[2,4],start:'10:00',end:'11:30',timezone:'UTC',room:'B-204',fold:'',cancelled:false,from:'2026-10-01',periodStart:'2026-10-01',periodEnd:'2026-12-31'}]}],deadlines:[{id:'deadline',title:'Calculus quiz',courseId:'math',type:'Quiz',subtype:'',date:'2026-10-06',time:'09:45',timezone:'UTC',fold:'',notes:'',reminders:[15],due:Date.parse('2026-10-06T09:45:00Z'),done:false,revision:1,reminderRevision:1}],receipts:{}}));
    localStorage.setItem('studypilot.grading.v1.'+owner,JSON.stringify({owner,revision:0,rules:[],defaultRule:'',courses:{math:{ruleId:'',unsupported:false,target:{kind:'raw',value:'80'},assessments:[{id:'quiz',title:'Quiz',type:'Quiz',maximum:'20',weight:'20',score:'18',increment:'1'},{id:'mid',title:'Midterm',type:'Midterm',maximum:'50',weight:'20',score:'45',increment:'1'},{id:'final',title:'Final exam',type:'Final exam',maximum:'100',weight:'60',score:'',increment:'1'}]}},goals:{},receipts:{}}));
  });
}

test('saved class and grading data agree across courses, detail, Overview and edits',async({page})=>{
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await seed(page); await page.goto('/courses');
  await expect(page.getByText('Tue, Thu · 10:00–11:30 · UTC · B-204',{exact:true})).toBeVisible();
  await button(page,'Open Calculus II, MATH201').click();
  await expect(page.getByText('B-204',{exact:true})).toBeVisible();
  await expect(page.getByText('Total weight: 100.00%',{exact:true})).toBeVisible();
  await expect(page.getByText('Final exam: 60%',{exact:true})).toBeVisible();
  await button(page,'Plan my grade').click();
  await expect(page.getByText('Final exam: at least 74.00 / 100',{exact:true})).toBeVisible();
  await expect(page.getByText(/Need at least 73.34%/)).toBeVisible();
  await button(page,'Edit assessment marks').click();
  await page.getByRole('textbox',{name:'Score · assessment 3',exact:true}).fill('74');
  await button(page,'Save assessment marks').click();
  await expect(page.getByText('Changes saved.',{exact:true})).toBeVisible();
  await button(page,'Done').click(); await page.reload();
  await expect(page.getByText(/Final raw score 80.4000%/)).toBeVisible();
  await button(page,'More').click(); await button(page,'Academic progress').click();
  await expect(button(page,'GPA planner')).toHaveAttribute('aria-selected','true');
  await page.goto('/overview');
  await expect(page.getByText('In 25 min',{exact:true})).toBeVisible();
  const positions=await Promise.all(['NEXT CLASS','Upcoming deadlines','Attendance'].map(t=>page.getByText(t,{exact:true}).boundingBox()));
  expect(positions[0].y).toBeLessThan(positions[1].y);expect(positions[1].y).toBeLessThan(positions[2].y);
  await page.goto('/course/math');await button(page,'Archive course').click();await button(page,'Confirm archive').click();
  await expect(page.getByText('This course is archived.',{exact:false})).toBeVisible();
  await page.goto('/overview');await expect(page.getByText('No upcoming class in the next seven days.',{exact:true})).toBeVisible();
  await page.goto('/deadlines');await expect(page.getByText('Calculus quiz',{exact:true})).toHaveCount(0);
  await button(page,'Include archived courses').click();await expect(page.getByText('Calculus quiz',{exact:true})).toBeVisible();
  expect(errors).toEqual([]);
});

test('denied device permission stays separate from in-app preferences without repeat prompts',async({page})=>{
  await seed(page);
  await page.addInitScript(()=>{
    class DeniedNotification {static permission='denied';static requestPermission(){throw new Error('Must not reprompt');}}
    Object.defineProperty(window,'Notification',{configurable:true,value:DeniedNotification});
  });
  await page.goto('/notification-settings');await expect(page.getByText('Permission: denied',{exact:true})).toBeVisible();
  await button(page,'Enable in-app reminders').click();await button(page,'Enable device alerts').click();
  await expect(page.getByText('Delivery: Not enabled',{exact:true})).toBeVisible();
  await page.reload();await expect(button(page,'Turn off in-app reminders')).toBeVisible();
  await expect(page.getByText('Delivery: Not enabled',{exact:true})).toBeVisible();
});

test('device-only notifications dispatch once and workspace deletion clears every local feature',async({page})=>{
  await seed(page);
  await page.addInitScript(()=>{
    window.alertAttempts=[];
    class TestNotification {static permission='granted';constructor(title,options){window.alertAttempts.push(options.tag);}}
    Object.defineProperty(window,'Notification',{configurable:true,value:TestNotification});
  });
  await page.evaluate(()=>{
    const owner=JSON.parse(localStorage.getItem('studypilot.foundation.device.v1')).id;
    localStorage.setItem('studypilot.notifications.v1.'+owner,JSON.stringify({inApp:false,device:true,enabledAt:0,deviceEnabledAt:0,read:[],presented:[],offsets:[15]}));
  });
  await page.goto('/notification-settings');
  await expect(button(page,'Enable in-app reminders')).toBeVisible();
  await expect.poll(()=>page.evaluate(()=>window.alertAttempts.length)).toBe(1);
  await page.reload();await expect(button(page,'Enable in-app reminders')).toBeVisible();
  expect(await page.evaluate(()=>window.alertAttempts)).toEqual([]);
  await page.goto('/account'); await button(page,'Delete device workspace').click();
  await page.getByRole('textbox',{name:'Type DELETE to confirm',exact:true}).fill('DELETE');
  await button(page,'Permanently delete').click();await expect(button(page,'Try on this device')).toBeVisible();
  expect(await page.evaluate(()=>Object.keys(localStorage).filter(key=>/^studypilot\.(academics|planner|grading|notifications)\.v1\./.test(key)))).toEqual([]);
});

test('grading and notification supporting screens fit 320, 390 and 430 widths',async({page})=>{
  await seed(page);
  for(const width of [320,390,430]) {
    await page.setViewportSize({width,height:568});
    for(const route of ['/gpa?course=math','/assessment-editor?course=math','/notification-settings']) {
      await page.goto(route); await expect(button(page,route.startsWith('/gpa')?'Edit assessment marks':route.startsWith('/assessment')?'Save assessment marks':'Enable in-app reminders')).toBeVisible();
      expect(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth)).toBe(true);
    }
  }
});
