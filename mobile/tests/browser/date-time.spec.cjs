// Dates and times come from dropdowns, never typing (spec mobile/031 rule 11).
const {test,expect}=require('./google-fixture.cjs');
const shot=(page,name)=>page.screenshot({path:`test-results/date-time-${name}.png`});

test('Deadline date and time come from dropdowns',async({page,backend})=>{
  test.setTimeout(180000);
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  const button=name=>page.getByRole('button',{name,exact:true});
  const field=name=>page.getByRole('button',{name:new RegExp(`^Choose ${name}, `)});
  const pick=async(box,option)=>{await page.getByRole('button',{name:new RegExp(`^${box}: `)}).click();await button(option).click();};
  await page.goto('/deadline-editor');
  await expect(field('Date')).toBeVisible({timeout:60000});
  await field('Date').click();
  const year=new Date().getUTCFullYear()+1,leap=year%4===0;
  await pick('Month','January');await pick('Year',String(year));
  await page.getByRole('button',{name:/^Day: /}).click();await button('31').click();
  // A short month moves the day to its last day, and the list ends there.
  await pick('Month','February');
  await expect(button(`Day: ${leap?29:28}`)).toBeVisible();
  await expect(page.getByText(/days from now$/)).toBeVisible();
  await shot(page,'date');
  await page.getByRole('button',{name:/^Day: /}).click();
  await expect(button('30')).toHaveCount(0);
  await expect(button(String(leap?29:28))).toBeInViewport();
  await shot(page,'day-list');
  // Escape closes only the list.
  await page.keyboard.press('Escape');
  await expect(button('Close list')).toHaveCount(0);
  await button('Done').click();
  await expect(field('Date')).toHaveAttribute('aria-label',/Feb/);
  const before=await field('Date').getAttribute('aria-label');
  // Cancel keeps the saved date.
  await field('Date').click();await pick('Month','June');await button('Cancel').last().click();
  await expect(field('Date')).toHaveAttribute('aria-label',before);

  await field('Time').click();
  await pick('Hour','11');await pick('Minute','59');await pick('AM or PM','PM');
  await expect(page.getByText('11:59 at night',{exact:true})).toBeVisible();
  await shot(page,'time');
  await button('Done').click();
  await expect(button('Choose Time, 11:59 PM')).toBeVisible();

  // An optional time can be cleared.
  await field('End time \\(optional\\)').click();await button('Done').click();
  await expect(button('Choose End time (optional), 9:00 AM')).toBeVisible();
  await field('End time \\(optional\\)').click();await button('Clear time').click();
  await expect(button('Choose End time (optional), not set')).toBeVisible();
  expect(errors).toEqual([]);
});

test('Career, note and workout screens use the same dropdowns on a small dark screen',async({page,backend})=>{
  test.setTimeout(180000);
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.setViewportSize({width:320,height:700});await page.emulateMedia({colorScheme:'dark'});
  const button=name=>page.getByRole('button',{name,exact:true});
  const field=name=>page.getByRole('button',{name:new RegExp(`^Choose ${name}, `)});
  await page.goto('/career-editor');
  await expect(field('Application date')).toBeVisible({timeout:60000});
  await field('Interview date').click();await button('Done').click();
  await field('Time').click();
  await page.getByRole('button',{name:/^AM or PM: /}).click();await button('PM').click();
  await button('Done').click();
  await expect(field('Time')).toHaveAttribute('aria-label',/ PM$/);
  await shot(page,'career');
  await field('Interview date').click();
  await page.getByRole('button',{name:/^Month: /}).click();await button('September').click();
  await shot(page,'small-dark');
  await button('Cancel').last().click();

  await page.goto('/course-note');
  await page.getByRole('button',{name:/\d{4}$/}).first().click();
  await expect(page.getByText(/, today$/)).toBeVisible();
  await page.getByRole('button',{name:/^Day: /}).click();await button('1').click();
  await button('Done').click();
  await expect(page.getByRole('button',{name:/\b1\b.*\d{4}$/}).first()).toBeVisible();

  await page.goto('/wellness');
  await page.getByRole('switch',{name:'Workout reminder',exact:true}).click({timeout:60000});
  await field('Reminder time').click();
  await page.getByRole('button',{name:/^Minute: /}).click();await button('45').click();
  await button('Done').click();
  await expect(page.getByText(/ at 18:45$/)).toBeVisible();
  await shot(page,'workout');
  await page.reload();
  await expect(button('Choose Reminder time, 6:45 PM')).toBeVisible({timeout:60000});
  expect(errors).toEqual([]);
});

test('A stored odd minute and an old year stay chosen, and an activity cannot be in the future',async({page,backend})=>{
  test.setTimeout(180000);
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.clock.setFixedTime(new Date('2026-06-10T10:00:00Z'));
  const button=name=>page.getByRole('button',{name,exact:true});
  const field=name=>page.getByRole('button',{name:new RegExp(`^Choose ${name}, `)});
  // A reminder stored at 18:17 opens on 17 and keeps it after another part changes.
  await page.addInitScript(owner=>{const key='studypilot.wellness.workout-reminder.v1.'+owner;if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify({on:true,time:'18:17',days:[1]}));},backend.owner);
  await page.goto('/wellness');
  await button('Choose Reminder time, 6:17 PM').click({timeout:60000});
  await button('Minute: 17').click();await expect(button('17')).toHaveAttribute('aria-selected','true');await button('17').click();
  await page.getByRole('button',{name:/^Hour: /}).click();await button('7').click();
  await button('Done').click();
  await expect(page.getByText(/ at 19:17$/)).toBeVisible();

  // A saved journal entry from 2009, outside the ten years offered, opens on 2009 and keeps it.
  await page.goto('/journal-entry?date=2009-03-15');
  await page.getByRole('textbox',{name:'Title (optional)',exact:true}).fill('First day of school',{timeout:60000});
  await button('Save draft').click();
  await expect(page).toHaveURL(/\/journal$/);
  await button('Open entry First day of school').click();
  await expect(field('Entry date')).toHaveAttribute('aria-label',/2009/);
  await field('Entry date').click();
  await button('Year: 2009').click();await expect(button('2009')).toHaveAttribute('aria-selected','true');await expect(button('2016')).toBeVisible();await expect(button('2010')).toHaveCount(0);
  await button('2009').click();
  await page.getByRole('button',{name:/^Month: /}).click();await button('April').click();await button('Done').click();
  await expect(field('Entry date')).toHaveAttribute('aria-label',/Apr.*2009/);

  // Today is 10 June 2026: no later month or day is offered, also after changing the year.
  await page.goto('/activities/manual');
  await field('Date').click({timeout:60000});
  await page.getByRole('button',{name:/^Month: /}).click();await expect(button('July')).toHaveCount(0);await button('May').click();
  await page.getByRole('button',{name:/^Year: /}).click();await expect(button('2027')).toHaveCount(0);await button('2025').click();
  await page.getByRole('button',{name:/^Month: /}).click();await button('December').click();
  await page.getByRole('button',{name:/^Year: /}).click();await button('2026').click();
  await expect(button('Month: June')).toBeVisible();await expect(button('Day: 10')).toBeVisible();
  await page.getByRole('button',{name:/^Day: /}).click();await expect(button('11')).toHaveCount(0);
  await page.keyboard.press('Escape');await button('Done').click();
  await expect(field('Date')).toHaveAttribute('aria-label',/Jun.*2026/);
  expect(errors).toEqual([]);
});
