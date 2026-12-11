const {test,expect}=require('./google-fixture.cjs');
const button=(page,name)=>page.getByRole('button',{name,exact:true});
const shot=(page,name)=>page.screenshot({path:`test-results/cv-${name}.png`,fullPage:true});

test('Resume: choose a look, fill details, preview and print the same document',async({page,backend})=>{
  void backend;test.setTimeout(360000);
  // The test fixture's init script also runs inside the sandboxed preview iframe, where localStorage is blocked on purpose.
  const errors=[];page.on('pageerror',e=>{if(!/document is sandboxed/.test(e.message))errors.push(e.message);});
  // Record what the browser is asked to print instead of opening the dialog.
  await page.addInitScript(()=>{window.print=()=>{try{window.top.__printed=document.documentElement.outerHTML;}catch{}};});
  await page.goto('/cv-list');
  await button(page,'New resume or CV').click();

  // Choose your look.
  await expect(page.getByText('Choose your look',{exact:true})).toBeVisible({timeout:30000});
  await expect(page.getByText('Scholar · ATS-friendly',{exact:true})).toBeVisible();
  await button(page,'Next template').click();
  await expect(page.getByText('Banner',{exact:true})).toBeVisible();
  await button(page,'Rust accent').click();
  await button(page,'ATS-friendly').click();
  await expect(page.getByText(/^(Scholar|Spotlight) · ATS-friendly$/)).toBeVisible();
  // The selected template was filtered out, so the first match was picked; choose Banner again.
  await button(page,'All').click();
  await button(page,'Next template').click();
  await expect(page.getByText('Banner',{exact:true})).toBeVisible();
  await page.waitForTimeout(800);
  await shot(page,'look');
  await button(page,'Use this template').click();

  // Your details.
  await expect(page.getByText('Your details',{exact:true})).toBeVisible();
  await page.getByRole('textbox',{name:'Full name'}).fill('Ayesha Fernández');
  await page.getByRole('textbox',{name:'Email'}).fill('ayesha@example.com');
  await page.getByRole('textbox',{name:/^Headline/}).fill('BS Computer Science student');
  await page.getByRole('textbox',{name:'GitHub profile (optional)'}).fill('https://github.com/ayeshaf');
  await page.getByRole('switch',{name:'Portfolio website'}).click();
  await page.getByRole('textbox',{name:'Portfolio website (https://…)'}).fill('https://ayesha.dev');
  await expect(page.getByText('Saved',{exact:true})).toBeVisible({timeout:10000});
  await button(page,'Next').click();
  await button(page,'Add education').click();
  await page.getByRole('textbox',{name:'Qualification'}).fill('BS Computer Science');
  await page.getByRole('textbox',{name:'Institution'}).fill('FAST NUCES');
  // Month and year dropdowns; still studying, with an expected graduation.
  await page.getByRole('button',{name:/^Start month/}).click();
  await button(page,'Sep').click();
  await page.getByRole('button',{name:/^Start year/}).click();
  await button(page,'2022').click();
  await page.getByRole('switch',{name:'Still studying'}).click();
  await page.getByRole('button',{name:/^Expected graduation \(optional\) year/}).click();
  await button(page,'2026').click();
  await page.getByRole('textbox',{name:/^CGPA or grade/}).fill('3.6 / 4.0');
  await expect(page.getByText('Location',{exact:true})).toHaveCount(0);
  await button(page,'Next').click();
  await button(page,'Next').click();
  await page.getByRole('textbox',{name:'Add a skill'}).fill('TypeScript, React Native');
  await button(page,'Add Add a skill').click();
  await expect(button(page,'Remove TypeScript')).toBeVisible();
  await shot(page,'details');
  await button(page,'Next').click();
  // Resume hides certificates until asked.
  await expect(page.getByText('+ Certificates',{exact:true})).toBeVisible();
  await button(page,'Add project').click();
  await page.getByRole('textbox',{name:'Project title'}).fill('Bus Tracker');
  await page.getByRole('switch',{name:'Project is live'}).click();
  await page.getByRole('textbox',{name:'Project is live link (https://…)'}).fill('https://bus.example.com');
  await page.getByRole('switch',{name:'Show the skills used'}).click();
  await page.getByRole('textbox',{name:'Add a skill used'}).fill('Flutter');
  await button(page,'Add Add a skill used').click();
  await shot(page,'more');
  await button(page,'Preview').click();

  // Ready to download: the badge, and the preview shows the student's text.
  await expect(page.getByText('Ready to download',{exact:true})).toBeVisible();
  await expect(page.getByText('Ready — add a summary to make it stronger',{exact:true})).toBeVisible();
  const doc=page.frameLocator('iframe[title^="Your resume in the Banner template"]');
  await expect(doc.getByText('Ayesha Fernández',{exact:true})).toBeVisible({timeout:15000});
  await expect(doc.getByText('FAST NUCES',{exact:false})).toBeVisible();
  await expect(doc.getByText('Sep 2022 – Expected 2026',{exact:true})).toBeVisible();
  await expect(doc.getByText('CGPA / Grade: 3.6 / 4.0',{exact:true})).toBeVisible();
  await expect(doc.getByText('github.com/ayeshaf',{exact:true})).toBeVisible();
  await expect(doc.getByText('Tech: Flutter',{exact:true})).toBeVisible();
  await expect(button(page,'Download PDF')).toBeEnabled({timeout:15000});
  await shot(page,'ready');
  await button(page,'Download PDF').click();
  await expect.poll(()=>page.evaluate(()=>typeof window.__printed==='string'),{timeout:10000}).toBe(true);
  const printed=await page.evaluate(()=>window.__printed);
  expect(printed).toContain('Ayesha Fernández');
  expect(printed).toContain('--fill:#A4471F');
  expect(printed).not.toContain('id="paginate"');
  expect(printed).not.toContain('id="preview"');

  // Change look keeps the details.
  await button(page,'More').click();
  await button(page,'Change look').click();
  await expect(page.getByText('Choose your look',{exact:true})).toBeVisible();
  await button(page,'Next template').click();
  await expect(page.getByText('Midnight',{exact:true})).toBeVisible();
  await button(page,'Use this template').click();
  await expect(page.getByText('Ready to download',{exact:true})).toBeVisible();
  // Coming back shows the newly chosen template, not the one loaded before.
  await expect(page.locator('iframe[title^="Your resume in the Midnight template"]')).toBeVisible({timeout:15000});

  // Save and finish returns to the list, where a new one can be started.
  await button(page,'Save and finish').click();
  await expect(page.getByText('Saved: Ayesha Fernández. It is on this device; open it any time to download again.',{exact:true})).toBeVisible();
  await expect(button(page,'New resume or CV')).toBeVisible();
  // Data survives a reload, and the list shows the kind and template.
  await page.goto('/cv-list');
  await expect(page.getByText(/^Resume · Midnight · \d+% complete$/)).toBeVisible({timeout:30000});
  expect(errors).toEqual([]);
});
