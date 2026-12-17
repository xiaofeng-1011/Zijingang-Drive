const {chromium}=require('playwright'),assert=require('node:assert/strict'),{pathToFileURL}=require('node:url'),path=require('node:path');
(async()=>{
 const browser=await chromium.launch({headless:true,channel:'chrome'});
 try{
 const errors=[];
 const p=await browser.newPage({viewport:{width:1440,height:900}});
 p.on('pageerror',e=>{console.error(e.message.slice(0,250));errors.push(e.message)});
 p.on('console',m=>{if(m.type()==='error'||m.type()==='warning')console.log(m.type(),m.text().slice(0,160))});
 const url=pathToFileURL(path.resolve(__dirname,'../Zijingang-Drive-22.html')).href+'#test';
 const state=()=>p.evaluate(()=>window.inspectDrive());
 const wait=async condition=>p.waitForFunction(condition,null,{timeout:12000});
 const shot=async name=>{if(process.env.CAPTURE)await p.screenshot({path:name+'.png'})};
 await p.context().setOffline(true);
 await p.goto(url);
 await p.waitForFunction(()=>!!window.inspectDrive);
 await p.click('#free');
 await wait(()=>typeof window.inspectDrive==='function').catch(async()=>{throw Error(await p.innerText('#status'))});
 const start=await state();console.log('start',start.x,start.z,start.y);assert(start.roadSamples.every(p=>p.type==='road'));
 await shot('start');
 assert.equal(start.terrain,'road');assert(Math.abs(start.y-.183)<.001);
 const key=p.keyboard;
 await key.down('w');await wait(()=>window.inspectDrive().v>1);await p.evaluate(()=>window.dispatchEvent(new Event('blur')));assert((await state()).paused);await key.up('w');await p.click('#resume');await key.press('r');await key.down('w');
 await wait(()=>window.inspectDrive().v>13);
 const launch=await state();assert(launch.z<start.z-9&&launch.wheels.every(w=>w[1]!==0));
 await key.press('Escape');await p.waitForTimeout(200);const paused=await state();
 assert(paused.paused);assert.equal(paused.z,(await state()).z);
 await key.press('Escape');await wait(()=>!window.inspectDrive().paused);
 await key.down('a');await key.down('Space');
 await wait(()=>window.inspectDrive().drift);
 const slide=await state();
 assert(slide.wheels[0][0]>0&&slide.wheels[1][0]>0&&slide.wheels[2][0]===0&&slide.wheels[3][0]===0);
 await key.up('Space');await key.up('a');await key.up('w');
 console.log('drift',slide.slip,slide.v,slide.yaw);
 await wait(()=>Math.abs(window.inspectDrive().slip)<.02);
 await key.down('s');await wait(()=>window.inspectDrive().v<-.8);
 await key.up('s');console.log('reverse',(await state()).v);
 await key.press('r');await wait(()=>window.inspectDrive().v===0);
 const reset=await state();assert.equal(reset.x,start.x);assert.deepEqual(reset.wheels,start.wheels);
 await key.down('ArrowUp');await wait(()=>window.inspectDrive().z<745);
 await key.up('ArrowUp');const bridge=await state();console.log('approach',bridge.z,bridge.terrain,bridge.y);await shot('approach');
 await wait(()=>window.inspectDrive().z<680);const inside=await state();
 assert(inside.terrain==='road'&&inside.y<.13);console.log('inside',inside.z,inside.terrain,inside.y);
 await key.down('ArrowRight');await wait(()=>window.inspectDrive().yaw<-.04);await key.up('ArrowRight');
 await p.click('#reset');await wait(()=>window.inspectDrive().z===826.6);
 await p.click('#info');await p.click('#resume');
 assert.deepEqual(errors,[]);console.log('PASS');
 }finally{await browser.close()}
})().catch(e=>{console.error(e.message.slice(0,500));process.exitCode=1})
