import { test, expect, type Page } from '@playwright/test';

async function guest(page:Page,name:string){
  await page.goto('/settings');await page.getByRole('button',{name:'Continue as guest'}).click();
  await page.getByLabel('Display name').fill(name);await page.getByLabel('Study timezone').fill('UTC');
  await page.getByRole('button',{name:'Save preferences',exact:true}).click();
  await expect(page.getByText('All changes saved',{exact:true})).toBeVisible();
}

test('two guests create and join a room, collaborate, chat, pin, upload and schedule practice',async({page,browser})=>{
  await guest(page,'Alice');await page.getByRole('link',{name:'Project rooms',exact:true}).click();
  await page.getByRole('button',{name:'Create room',exact:true}).click();
  await page.getByLabel('Room name',{exact:true}).fill('Biology group');await page.getByLabel('Subject',{exact:true}).fill('Biology');
  await page.getByLabel('Date and time',{exact:true}).fill('2099-10-10T17:00');await page.getByRole('dialog').getByRole('button',{name:'Save',exact:true}).click();
  await expect(page.getByRole('heading',{name:'Biology group',exact:true})).toBeVisible();
  await expect(page).toHaveURL(/\/rooms\/[a-z0-9-]+$/);
  const roomId=page.url().split('/rooms/')[1], room=await (await page.request.get(`/api/social?room=${roomId}`)).json();
  const context=await browser.newContext(),peer=await context.newPage();await guest(peer,'Bob');await peer.goto(`/join/${room.invite}`);await peer.getByRole('button',{name:'Join room',exact:true}).click();
  await expect(peer.getByRole('heading',{name:'Biology group',exact:true})).toBeVisible();await expect(page.getByText(/Bob ·/).first()).toBeVisible();
  await page.getByRole('button',{name:'Add task',exact:true}).click();await page.getByLabel('Task title',{exact:true}).fill('Write introduction');await page.getByRole('combobox',{name:'Owner',exact:true}).selectOption((await (await peer.request.get('/api/social')).json()).me);await page.getByLabel('Date and time',{exact:true}).fill('2099-10-08T17:00');await page.getByRole('dialog').getByRole('button',{name:'Save',exact:true}).click();
  await expect(peer.getByRole('button',{name:'Write introduction',exact:true})).toBeVisible();await peer.getByLabel('Status for Write introduction').selectOption('Done');await expect(page.getByText('1 of 1 tasks done · 100%',{exact:true})).toBeVisible();
  await page.getByRole('link',{name:'Chat',exact:true}).click();await page.getByLabel('Message',{exact:true}).fill('The outline is ready.');await page.getByRole('button',{name:'Send message',exact:true}).click();await expect(page.getByText('The outline is ready.',{exact:true})).toBeVisible();await page.getByRole('button',{name:'Pin to Library',exact:true}).click();await expect(page.getByRole('button',{name:'Pinned to Library',exact:true})).toBeVisible();
  await page.getByRole('link',{name:'Library',exact:true}).click();await page.getByRole('button',{name:'Add note or link',exact:true}).click();await page.getByLabel('Resource title',{exact:true}).fill('Presentation notes');await page.getByLabel('Note body',{exact:true}).fill('Explain the cell membrane.');await page.getByRole('dialog').getByRole('button',{name:'Save',exact:true}).click();await expect(page.getByText('Explain the cell membrane.',{exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Upload file',exact:true}).click();await page.getByLabel('File title',{exact:true}).fill('Research handout');await page.getByLabel('File',{exact:true}).setInputFiles({name:'research.pdf',mimeType:'application/pdf',buffer:Buffer.from('%PDF-1.7\n1 0 obj <<>> endobj\n%%EOF')});await page.getByRole('dialog').getByRole('button',{name:'Upload file',exact:true}).click();await expect(page.getByRole('link',{name:/Download research.pdf/})).toBeVisible();
  await page.getByRole('link',{name:'Reminders',exact:true}).click();await page.getByRole('button',{name:'Add reminder',exact:true}).click();await page.getByLabel('Reminder title',{exact:true}).fill('Presentation practice');await page.getByLabel('Date and time',{exact:true}).fill('2099-10-09T18:00');await page.getByRole('dialog').getByRole('button',{name:'Save',exact:true}).click();await expect(page.getByRole('heading',{name:'Presentation practice',exact:true})).toBeVisible();
  await page.getByRole('link',{name:'Board',exact:true}).click();await expect(page.getByText('Presentation practice',{exact:true})).toBeVisible();await page.screenshot({path:'test-results/rooms-desktop.png',fullPage:true});
  await page.setViewportSize({width:320,height:780});expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();await page.getByRole('button',{name:'Done (1)',exact:true}).click();await expect(page.getByRole('button',{name:'Write introduction',exact:true})).toBeVisible();await page.screenshot({path:'test-results/rooms-mobile.png',fullPage:true});
  await context.close();
});

test('Q&A drafts survive failure, peers answer, only asker solves, and denied browser permission keeps alerts usable',async({page,browser})=>{
  await guest(page,'Asker');await page.getByRole('link',{name:'Subject Q&A',exact:true}).click();await page.getByRole('button',{name:'Ask a question',exact:true}).click();
  await page.getByLabel('Subject',{exact:true}).fill('Test chemistry');await page.getByLabel('Question title',{exact:true}).fill('How does ionic bonding work?');await page.getByLabel('Question details',{exact:true}).fill('Explain with an example.');
  let fail=true;await page.route('**/api/social',async route=>{if(route.request().method()==='POST' && fail){fail=false;await route.abort();}else await route.continue();});await page.getByRole('dialog').getByRole('button',{name:'Save',exact:true}).click();await expect(page.getByLabel('Question details',{exact:true})).toHaveValue('Explain with an example.');await page.getByRole('dialog').getByRole('button',{name:'Save',exact:true}).click();
  await expect(page.getByRole('heading',{name:'How does ionic bonding work?',exact:true})).toBeVisible();await expect(page).toHaveURL(/\/questions\/[a-z0-9-]+$/);const url=page.url();const context=await browser.newContext(),peer=await context.newPage();await guest(peer,'Helper');await peer.goto(url);await peer.getByLabel('Your answer',{exact:true}).fill('One atom transfers an electron.');await peer.getByRole('button',{name:'Post answer',exact:true}).click();await expect(peer.getByText('One atom transfers an electron.',{exact:true})).toBeVisible();await expect(peer.getByRole('button',{name:'Mark solved',exact:true})).toHaveCount(0);
  await page.getByRole('button',{name:'Mark solved',exact:true}).click();await expect(page.getByRole('button',{name:'Reopen question',exact:true})).toBeVisible();await page.reload();await expect(page.getByText('One atom transfers an electron.',{exact:true})).toBeVisible();
  await page.addInitScript(()=>{Object.defineProperty(window,'Notification',{value:class{static permission='denied';static requestPermission(){throw new Error('No automatic prompt allowed');}}});});await page.goto('/settings');await expect(page.getByText('Permission is denied.',{exact:false})).toBeVisible();await expect(page.getByRole('button',{name:'Enable browser notifications',exact:true})).toBeDisabled();await page.getByRole('link',{name:'Open in-app notifications',exact:false}).click();await expect(page.getByText('No reminders due yet.',{exact:true})).toBeVisible();await context.close();
});

test('social endpoints deny nonmembers, forged writes, and operator access',async({request})=>{
  expect((await request.get('/api/social')).status()).toBe(401);
  expect((await request.post('/api/social',{headers:{Origin:'https://untrusted.example'},data:{}})).status()).toBe(403);
  expect((await request.get('/api/moderation')).status()).toBe(403);
  expect((await request.get('/api/social/files?room=unknown&id=unknown')).status()).toBe(401);
  const rules=await request.get('/rules');expect(rules.status()).toBe(200);
});
