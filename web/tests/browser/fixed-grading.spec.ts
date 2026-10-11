import {test,expect} from '@playwright/test';
test('fixed grading table is read-only on desktop and mobile',async({page})=>{
 await page.goto('/academics');await page.getByRole('button',{name:'Continue as guest'}).click();
 await page.getByRole('button',{name:'Grading rules',exact:true}).click();
 await expect(page.getByRole('heading',{name:'Grades & GPA scale'})).toBeVisible();
 const scale=page.locator('#grading-rules');
 await expect(scale.locator('tbody tr')).toHaveCount(11);
 await expect(scale.getByRole('row').filter({has:page.getByRole('rowheader',{name:'A-',exact:true})})).toContainText('3.66');
 await expect(scale.locator('input,select,button')).toHaveCount(0);
 await page.screenshot({path:'test-results/fixed-grading-desktop.png',fullPage:true});
 await page.setViewportSize({width:390,height:844});
 await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 await page.screenshot({path:'test-results/fixed-grading-mobile.png',fullPage:true});
});
