const {chromium}=require('playwright'),assert=require('node:assert/strict'),{pathToFileURL}=require('node:url'),path=require('node:path');
(async()=>{
const b=await chromium.launch({channel:'chrome'});try{
const p=await b.newPage({viewport:{width:1280,height:850}}),errors=[];
p.on('pageerror',e=>errors.push(e.message));await p.goto(pathToFileURL(path.resolve('review/index.html')).href);
for(let j=0;j<5;j++){await p.locator('nav button').nth(j).click();await p.evaluate(() => document.querySelector('img').decode());console.log(await p.innerText('h2'),await p.innerText('#stamp'))}
await p.screenshot({path:'review/preview.png'});await p.click('#play');await p.waitForTimeout(500);await p.click('#play');assert(await p.evaluate(()=>+document.querySelector('#seek').value>0&&+document.querySelector('#seek').value<500));assert.deepEqual(errors,[]);
await p.setViewportSize({width:375,height:800});assert(await p.evaluate(()=>document.body.scrollWidth<=innerWidth));
}finally{await b.close()}
})()
