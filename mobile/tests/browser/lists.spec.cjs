const {test,expect}=require('./google-fixture.cjs');
test('Google-only course and deadline lists render with empty states',async({page,backend})=>{
 expect(backend.owner).toBeTruthy();
 const errors=[];page.on('pageerror',error=>errors.push(error.message));
 await page.goto('/overview');
 await expect(page.getByRole('heading',{name:'Your day, in focus.'})).toBeVisible();
 await page.getByRole('button',{name:'More',exact:true}).click();
 await page.getByRole('button',{name:'My courses',exact:true}).click();
 await expect(page.getByRole('heading',{name:'My courses'})).toBeVisible();
 await expect(page.getByText('A place for every course.')).toBeVisible();
 await page.getByRole('button',{name:'Deadlines',exact:true}).click();
 await expect(page.getByRole('heading',{name:'Deadlines'})).toBeVisible();
 await expect(page.getByText('A little room to plan.')).toBeVisible();
 expect(errors).toEqual([]);
});
