const {defineConfig}=require('../web/node_modules/@playwright/test');
module.exports=defineConfig({
  testDir:'./tests/browser',
  timeout:60000,
  workers:1,
  use:{baseURL:process.env.MOBILE_TEST_URL || 'http://localhost:8087',channel:'chrome',viewport:{width:390,height:844},trace:'retain-on-failure'},
  outputDir:'./test-results',
});
