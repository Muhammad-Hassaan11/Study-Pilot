const {test,expect}=require('./google-fixture.cjs');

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
  await expect(page.getByRole('textbox',{name:'Your instruction'})).toHaveValue('Revise calculus tomorrow');
  await expect(page.getByRole('textbox',{name:'Your instruction'})).not.toBeEditable();
  await expect(page.getByRole('button',{name:'Send instruction'})).toBeDisabled();
  await expect(page.getByRole('button',{name:'Record instruction'})).toBeDisabled();
  await page.screenshot({path:'test-results/offline-ai.png',fullPage:true});
  down=false;
  await page.getByRole('button',{name:'Try again',exact:true}).click();
  await expect(page.getByRole('textbox',{name:'Your instruction'})).toBeEditable();
  await expect(page.getByRole('textbox',{name:'Your instruction'})).toHaveValue('Revise calculus tomorrow');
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
  await expect(page.getByText("Can't refresh rooms",{exact:true})).toBeVisible();
  await expect(page.getByRole('button',{name:'Saved preview of Campus Sustainability'})).toBeDisabled();
  await page.getByRole('button',{name:'Create room',exact:true}).click();
  await page.getByRole('textbox',{name:'Room name',exact:true}).fill('Database Project');
  await page.getByRole('textbox',{name:'Subject',exact:true}).fill('CS 310');
  await page.getByRole('button',{name:'Save draft on this device',exact:true}).click();
  await expect(page.getByText('Draft saved on this device. Reconnect and create the room when ready.')).toBeVisible();
  await page.goto('/rooms');
  await expect(page.getByText('Database Project',{exact:true})).toBeVisible();
  await page.screenshot({path:'test-results/offline-rooms.png',fullPage:true});
  await page.getByRole('button',{name:'Continue saved room draft'}).click();
  await expect(page.getByRole('textbox',{name:'Room name',exact:true})).toHaveValue('Database Project');
  await expect(page.getByRole('textbox',{name:'Subject',exact:true})).toHaveValue('CS 310');
  await page.goto('/rooms');
  await page.route('**/rest/v1/rpc/mobile_rooms_api',route=>route.fulfill({status:403,contentType:'application/json',body:JSON.stringify({code:'42501',message:'Access ended'})}));
  await page.getByRole('button',{name:'Retry',exact:true}).click();
  await expect(page.getByText('Campus Sustainability',{exact:true})).toHaveCount(0);
  await expect(page.getByText('Database Project',{exact:true})).toBeVisible();
});

test('Overview shows offline recovery and keeps navigation usable',async({page,backend})=>{
  expect(backend.owner).toBeTruthy();
  await page.goto('/overview');
  await expect(page.getByText(/Your day,/)).toBeVisible();
  await page.evaluate(()=>{Object.defineProperty(navigator,'onLine',{configurable:true,get:()=>false});window.dispatchEvent(new Event('offline'));});
  await expect(page.getByText("You're offline",{exact:true})).toBeVisible();
  await expect(page.getByRole('button',{name:'Sync status',exact:true})).toBeVisible();
  await page.screenshot({path:'test-results/offline-overview.png',fullPage:true});
  await page.getByRole('button',{name:'Sync status',exact:true}).click();
  await expect(page.getByRole('heading',{name:'Sync status',exact:true})).toBeVisible();
});
