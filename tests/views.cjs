const {chromium}=require('playwright'),assert=require('node:assert/strict'),{pathToFileURL}=require('node:url'),path=require('node:path');
(async()=>{
 const browser=await chromium.launch({headless:true,channel:'chrome'});
 try{
 const p=await browser.newPage({viewport:{width:1100,height:680}}),errors=[];
 p.on('pageerror',e=>{errors.push(e.message);console.log(e.message.slice(0,260))});
 await p.context().setOffline(true);
 await p.goto(pathToFileURL(path.resolve(__dirname,'../Zijingang-Drive-22.html')).href+'#test');
 await p.waitForFunction(()=>!!window.inspectDrive);
 await p.click('#free');
 await p.waitForFunction(()=>window.inspectDrive!==undefined,null,{timeout:12000});
 const shot=async name=>{if(process.env.CAPTURE)await p.screenshot({path:name+'.png'})};
 const key=p.keyboard,view=()=>p.evaluate(()=>inspectDrive().camera);
 const check=async n=>p.waitForFunction(n=>{let c=inspectDrive().camera;return c.blend===1&&c.view===n},n,{timeout:3500});
 await check(0);const initial=await view();await shot('near');
 await key.press('c');await check(1);const raised=await view();await shot('high');
 await p.click('#camera');await check(2);const bonnet=await view();await shot('bonnet');
 assert(raised.y>initial.y&&bonnet.y<initial.y&&raised.distance>initial.distance);
 await key.press('c');await check(0);
 await key.press('2');await key.press('3');await key.press('1');await check(0);
 await key.down('w');await p.waitForFunction(()=>inspectDrive().v>22);
 const fast=await view();await shot('fast');await key.up('w');
 await key.down('s');await p.waitForFunction(()=>inspectDrive().camera.load<-.8);
 const stopping=await view();await key.up('s');
 assert(fast.fov>initial.fov+4&&fast.load>0&&stopping.distance<fast.distance);
 await key.down('d');await key.down('Space');
 await p.waitForFunction(()=>inspectDrive().camera.pan>.135);const drift=await view();await shot('slide');
 await key.up('d');await key.up('Space');
 await key.press('Escape');let still=await view();await p.waitForTimeout(300);assert.deepEqual(await view(),still);
 await p.check('#stable');await p.click('#resume');await p.waitForTimeout(900);
 let calm=await view();assert(calm.stable&&Math.abs(calm.fov-initial.fov)<.01);
 await key.press('2');await key.press('r');await check(1);assert.equal((await view()).distance,raised.distance);
 await key.press('1');await check(0);await key.press('r');
 await p.waitForFunction(()=>inspectDrive().camera.distance===6.65);
 console.log('FOV',initial.fov,fast.fov,'load',fast.load,stopping.load,'drift',drift.offset,drift.pan);
 assert.deepEqual(errors,[]);console.log('PASS')
 }finally{await browser.close()}
})().catch(e=>{console.error(e.stack.slice(0,500));process.exitCode=1})
