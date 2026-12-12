const {test,expect}=require('./google-fixture.cjs');
const shot=(page,name)=>page.screenshot({path:`test-results/hisaab-${name}.png`,fullPage:true});

test('Hisaab setup, evening report, budgets, goals and Debit / Credit',async({page,backend})=>{
  test.setTimeout(180000);
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto('/hisaab');
  // First visit goes to setup.
  await expect(page.getByText('How much pocket money do you get?',{exact:true})).toBeVisible({timeout:30000});
  await page.getByRole('textbox',{name:'Allowance (Rs)',exact:true}).fill('15000');
  await shot(page,'setup-1');
  await page.getByRole('button',{name:'Continue',exact:true}).click();
  await expect(page.getByText('When does it come?',{exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Day 1',exact:true}).click();
  await page.getByRole('button',{name:'Continue',exact:true}).click();
  await expect(page.getByText('Plan your categories.',{exact:true})).toBeVisible();
  await shot(page,'setup-3');
  await page.getByRole('button',{name:'Next',exact:true}).click();
  await page.getByRole('textbox',{name:'Goal',exact:true}).fill('New laptop');
  await page.getByRole('textbox',{name:'Target (Rs)',exact:true}).fill('60000');
  await page.getByRole('textbox',{name:'Save each month (Rs, optional)',exact:true}).fill('4200');
  await page.getByRole('button',{name:'Start Hisaab',exact:true}).click();

  await expect(page.getByText('free to spend until',{exact:false})).toBeVisible();
  await expect(page.getByText('Last 3 days',{exact:true})).toBeVisible();
  await shot(page,'home-empty');

  // Evening report: one line becomes three sorted items.
  await page.goto('/hisaab-report');
  await expect(page.getByText('How did today go?',{exact:true})).toBeVisible();
  await page.getByRole('textbox',{name:"Today's spending in one line",exact:true}).fill('samosa and chai 120, rickshaw 150, photocopies 140, zinger 400');
  await expect(page.getByText('I found 4 things · Rs 810',{exact:true})).toBeVisible();
  await expect(page.getByText('Other ?',{exact:true})).toBeVisible();
  await shot(page,'report');
  // Teach Hisaab that a zinger is canteen food.
  await page.getByRole('button',{name:/^Zinger, Other/}).click();
  await page.getByRole('button',{name:'Canteen',exact:true}).click();
  await page.getByRole('button',{name:'Save',exact:true}).click();
  await expect(page.getByText('Other ?',{exact:true})).toHaveCount(0);
  await page.getByRole('button',{name:"Save tonight's report",exact:true}).click();
  await expect(page.getByText("Tonight's report",{exact:true})).toBeVisible();
  await expect(page.getByText('Spent Rs 810',{exact:false})).toBeVisible();
  await expect(page.getByText('Boosts',{exact:true})).toBeVisible();
  await shot(page,'receipt');
  await page.getByRole('button',{name:'Done',exact:true}).click();
  await expect(page.getByText('Report done ✓',{exact:true})).toBeVisible();
  await expect(page.getByText('Rs 810 spent',{exact:true})).toBeVisible();
  await expect(page.getByText('4 entries',{exact:true})).toBeVisible();
  await page.waitForTimeout(1800); // let the gullak fill animation finish
  await shot(page,'home');
  await page.getByText('Last 3 days',{exact:true}).scrollIntoViewIfNeeded();
  await page.getByRole('button',{name:'Today, Rs 810 spent, 4 entries',exact:true}).click();
  await page.getByText('Zinger',{exact:true}).scrollIntoViewIfNeeded();
  await expect(page.getByText('Zinger',{exact:true})).toBeVisible();
  await shot(page,'home-days');

  await page.goto('/hisaab-budgets');
  await expect(page.getByText('of month spent',{exact:false})).toBeVisible();
  await shot(page,'budgets');

  await page.goto('/hisaab-goals');
  await expect(page.getByText('New laptop',{exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Add money to New laptop',exact:true}).click();
  await page.getByRole('textbox',{name:'Amount (Rs)',exact:true}).fill('1500');
  await page.getByRole('button',{name:'Add money',exact:true}).click();
  await expect(page.getByText('Rs 1,500 of Rs 60,000',{exact:true})).toBeVisible();
  await shot(page,'goals');

  // Debit / Credit: Credit is green money you'll get, Debit is red money you owe.
  await page.goto('/hisaab-ledger');
  await expect(page.getByText('Money between you and friends',{exact:true})).toBeVisible();
  await page.getByRole('button',{name:'+ Add entry',exact:true}).click();
  await page.getByRole('textbox',{name:'Name',exact:true}).fill('Ali');
  await page.getByRole('textbox',{name:'Amount (Rs)',exact:true}).fill('1500');
  await page.getByRole('textbox',{name:'For (optional)',exact:true}).fill('canteen');
  await page.getByRole('button',{name:/^Due In 3 days/}).click();
  await page.getByRole('button',{name:'Save',exact:true}).click();
  await page.getByRole('button',{name:'+ Add entry',exact:true}).click();
  await page.getByRole('button',{name:'Debit — I borrowed',exact:true}).click();
  await page.getByRole('textbox',{name:'Or a new name',exact:true}).fill('Sara');
  await page.getByRole('textbox',{name:'Amount (Rs)',exact:true}).fill('800');
  await page.getByRole('textbox',{name:'For (optional)',exact:true}).fill('my rickshaw');
  await page.getByRole('button',{name:'Save',exact:true}).click();
  await expect(page.getByText('+Rs 1,500',{exact:true})).toBeVisible();
  await expect(page.getByText('−Rs 800',{exact:true})).toBeVisible();
  await shot(page,'ledger');
  await page.getByRole('button',{name:'Ali, Credit Rs 1,500',exact:true}).click();
  await page.getByRole('button',{name:'Mark returned',exact:true}).click();
  await page.getByRole('textbox',{name:'Amount (Rs)',exact:true}).fill('500');
  await page.getByRole('button',{name:'Save',exact:true}).click();
  await expect(page.getByText('Returned Rs 500',{exact:false})).toBeVisible();
  await shot(page,'person');

  await page.goto('/hisaab-week');
  await expect(page.getByText('Top categories',{exact:true})).toBeVisible();
  await shot(page,'week');
  // Reports: the month so far, a list view, custom dates and the PDF.
  await page.goto('/hisaab-reports');
  await expect(page.getByText('Day to day spending',{exact:true})).toBeVisible({timeout:30000});
  await expect(page.getByLabel(/^Spent, Rs 810\. Nothing to compare yet$/)).toBeVisible();
  await expect(page.getByLabel(/^Saved, Rs 1,500\./)).toBeVisible();
  await expect(page.getByText('You saved 10% of what came in.',{exact:true})).toBeVisible();
  await expect(page.getByLabel(/^Canteen, Rs 520, 64% of spending$/)).toBeVisible();
  await shot(page,'reports');
  await page.getByRole('button',{name:'Show as list',exact:true}).click();
  await expect(page.getByText(/ \(today\)$/)).toBeVisible();
  await page.getByRole('button',{name:'Custom',exact:true}).click();
  await expect(page.getByText('Choose dates',{exact:true})).toBeVisible();
  await shot(page,'reports-range');
  // The date dropdowns also open from inside this sheet.
  await page.getByRole('button',{name:/^Choose From, /}).click();
  await page.getByRole('button',{name:/^Month: /}).click();await page.getByRole('button',{name:'January',exact:true}).click();
  await page.getByRole('button',{name:'Done',exact:true}).click();
  await expect(page.getByRole('button',{name:/^Choose From, .*Jan/})).toBeVisible();
  await page.getByRole('button',{name:'Use these dates',exact:true}).click();
  await expect(page.getByText('Custom report',{exact:true})).toBeVisible();
  const [download]=await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name:'Download PDF report',exact:true}).click()]);
  expect(download.suggestedFilename()).toMatch(/^Hisaab_Custom_report_\d{4}-\d{2}-\d{2}_to_\d{4}-\d{2}-\d{2}\.pdf$/);
  await expect(page.getByText('Your PDF report is ready.',{exact:true})).toBeVisible();

  await page.goto('/hisaab-settings');
  await expect(page.getByText('zinger → Canteen',{exact:true})).toBeVisible();
  await shot(page,'settings');

  // Data survives a reload.
  await page.goto('/hisaab');
  await expect(page.getByText('Report done ✓',{exact:true})).toBeVisible({timeout:30000});
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  expect(errors).toEqual([]);
});
