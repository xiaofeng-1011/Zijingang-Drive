const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path'),{pathToFileURL}=require('node:url');
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true});
 try{
  const p=await browser.newPage({viewport:{width:960,height:600}}),errors=[];
  p.on('pageerror',e=>{errors.push(e.message);console.log(e.message.slice(0,200))});
  p.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,200))});
  const state=()=>p.evaluate(()=>inspectDrive()),shot=async name=>{if(process.env.CAPTURE)await p.screenshot({path:name+'.png'})};
  await p.context().setOffline(true);
  await p.goto(pathToFileURL(path.resolve(__dirname,'../Zijingang-Drive-23.html')).href+'#test');
  await p.waitForFunction(()=>window.inspectDrive||document.querySelector('#status').textContent.includes('失败'));
  if(!await p.evaluate(()=>!!window.inspectDrive))throw Error(await p.innerText('#status'));
  await p.click('#free');await p.waitForFunction(()=>inspectDrive().seconds>0);
  await p.click('#mapToggle');await shot('overview');
  const t=(await state()).seconds;await p.waitForTimeout(150);assert.equal(t,(await state()).seconds);
  await p.keyboard.press('Escape');
  const results=[];
  for(let i=0;i<9;i++){
   await p.keyboard.press('m');await p.locator('#places button').nth(i).click();
   await p.waitForFunction(()=>inspectDrive().seconds>.05);
   const a=await state();console.log(i,a.spot,a.x,a.z,a.terrain,a.onRoad,a.y,a.calls,a.recovery);await shot('dest'+i);
   await p.keyboard.down('w');await p.waitForFunction(()=>inspectDrive().v>5);if(i===1)await p.waitForFunction(()=>inspectDrive().x>290);await p.keyboard.up('w');
   const b=await state();results.push(a.campus&&a.onRoad&&a.v===0&&b.hud.time===0&&Math.hypot(b.x-a.x,b.z-a.z)>1);
   await p.keyboard.press('r');const c=await state();assert.equal(c.x,a.x);assert.equal(c.z,a.z);assert.equal(c.yaw,a.yaw)
  }
  await p.setViewportSize({width:390,height:844});await p.click('#mapToggle');await shot('narrow');
  await p.locator('#atlasField button').nth(1).click();await p.waitForFunction(()=>inspectDrive().spot==='启真湖北岸');
  await p.setViewportSize({width:844,height:390});await p.click('#mapToggle');await shot('wide');
  await p.click('#atlasExit');await p.keyboard.press('Escape');await p.click('#leave');
  await p.click('#race');await p.click('#launch');const race=await state();assert(race.campus&&race.course==='v23-parade'&&race.z===828.846&&race.yaw===0);
  assert.deepEqual(errors,[]);assert(results.every(Boolean),JSON.stringify(results));console.log('9 spawns, driving, resets, map, mode change passed')
 }finally{await browser.close()}
})().catch(e=>{console.error(e.message.slice(0,500),e.stack.split('\n').at(-1).slice(0,200));process.exitCode=1})
