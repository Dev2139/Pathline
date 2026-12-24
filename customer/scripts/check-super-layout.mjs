// Only run through the isolated superPublishing suite.
import {chromium} from 'playwright-core';
import {createServer} from 'vite';
import {text} from 'node:stream/consumers';
import assert from 'node:assert/strict';
const token=await text(process.stdin);
const port=Number(process.argv[2]);
assert(Number.isInteger(port)&&port>0&&port<=65535);
process.env.VITE_API_BASE_URL='/api/v1';
const server=await createServer({logLevel:'error',server:{host:'127.0.0.1',port:38911,strictPort:false,
 proxy:{'/api':{target:'http://127.0.0.1:'+port,changeOrigin:true}}}});
let browser;
try{
 await server.listen();
 const origin=server.resolvedUrls.local[0];
 browser=await chromium.launch({channel:'chrome',headless:true});
 const page=await browser.newPage();
 await page.route('**/*',r=>r.request().url().startsWith(origin)?r.continue():r.abort());
 page.on('pageerror',e=>console.error(e.message));
 const failures=[];
 async function check(path,selector){
   await page.goto(origin+path,{waitUntil:'domcontentloaded'});
   await page.locator(selector).first().waitFor({timeout:15000});
   for(const width of [360,390,768,1024,1280,1440,1920]){
     await page.setViewportSize({width,height:850});
     await page.waitForTimeout(320);
     const overflow=await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
     if(overflow>1)failures.push({path,width,overflow});
   }
   console.log('Checked',path||'home');
 }
 await check('login?redirect=/super-admin/dashboard','input');
 await check('','h2:has-text("Fixture hero")');
 await check('privacy-policy','article:has-text("Privacy fixture")');
 await page.evaluate(value=>{
   const user=JSON.parse(atob(value.split('.')[1].replace(/-/g,'+').replace(/_/g,'/')));
   localStorage.setItem('pathline_customer_user',JSON.stringify({...user,id:user.userId,name:user.fullName}));
   localStorage.setItem('pathline_customer_access_token',value);
 },token);
 await check('super-admin/monitor','.studio:has-text("No matching records")');
 await check('super-admin/ledger','.studio:has-text("fixture")');
 await check('super-admin/compliance','.studio:has-text("Current versions")');
 await check('super-admin/media','.studio:has-text("fixture.png")');
 await check('super-admin/website-sliders','.studio:has-text("Fixture hero")');
 await page.locator('.studio aside button:has-text("Fixture hero")').click();
 await page.getByText('Version history',{exact:true}).waitFor();
 await page.getByLabel('Title',{exact:true}).fill('Revised homepage fixture');
 await page.getByLabel('Change summary').fill('Check the second version');
 await page.getByRole('button',{name:'Save as draft',exact:true}).click();
 await page.getByText('Compare saved versions').click();
 await page.locator('.studio details[open] select').first().waitFor();
 page.once('dialog',dialog=>dialog.accept());
 const published=page.waitForResponse(r=>r.url().endsWith('/publish')&&r.request().method()==='POST');
 await page.getByRole('button',{name:'Publish',exact:true}).click();
 assert.equal((await published).status(),200);
 const customer=await browser.newPage();
 await customer.route('**/*',r=>r.request().url().startsWith(origin)?r.continue():r.abort());
 await customer.goto(origin,{waitUntil:'domcontentloaded'});
 await customer.locator('h2:has-text("Revised homepage fixture")').first().waitFor();
 assert.deepEqual(failures,[]);
}finally{
 await browser?.close();
 await server.close();
}
