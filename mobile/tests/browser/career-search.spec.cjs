const {test,expect}=require('./google-fixture.cjs');
const button=(page,name)=>page.getByRole('button',{name,exact:true});

test('Find jobs: Jooble results show their source, and Save to tracker opens the usual form',async({page,backend})=>{
  void backend;test.setTimeout(600000);
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  const asked=[];
  // The server function is mocked; its cleaning, cache and limits are covered by backend tests.
  await page.route('**/functions/v1/mobile-job-search',route=>{const body=route.request().postDataJSON();asked.push(body);
    return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({total:41,source:'Jooble',cached:false,jobs:[
      {id:'1',title:'React Native Intern',company:'Brightpath Labs',location:'Lahore',snippet:'Help build our student app.',salary:'40000 - 50000 PKR',type:'Internship',updated:new Date().toISOString(),url:'https://jooble.org/desc/1',source:'Jooble'},
      {id:'2',title:'Junior Frontend Developer',company:'Acme',location:'Remote',snippet:'React and TypeScript.',salary:'',type:'Full-time',updated:'',url:'https://jooble.org/desc/2',source:'Jooble'}]})});});
  await page.goto('/career');
  await button(page,'Find jobs').click();
  await page.getByRole('textbox',{name:'Role or skill'}).fill('React intern');
  await button(page,'Search').click();
  await expect(page.getByText('41 jobs found · via Jooble',{exact:true})).toBeVisible({timeout:30000});
  expect(asked[0]).toEqual({keywords:'React intern',location:'Pakistan',page:1});
  await expect(page.getByText('React Native Intern',{exact:true})).toBeVisible();
  await expect(page.getByText('40000 - 50000 PKR · Internship · Today',{exact:true})).toBeVisible();
  await page.screenshot({path:'test-results/career-search.png',fullPage:true});
  await page.getByRole('button',{name:'Save to tracker',exact:true}).first().click();
  await expect(page.getByText('Check this job',{exact:true})).toBeVisible({timeout:30000});
  await expect(page.getByText(/From a Jooble search/)).toBeVisible();
  await expect(page.getByRole('textbox',{name:'Company'})).toHaveValue('Brightpath Labs');
  await button(page,'Save application').click();
  await expect(page.getByText('Application saved.',{exact:true})).toBeVisible({timeout:30000});
  expect(errors).toEqual([]);
});
