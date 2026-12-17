const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path'),{pathToFileURL}=require('node:url');
(async()=>{
 const b=await chromium.launch({headless:true,channel:'chrome'});
 try{
  const p=await b.newPage({viewport:{width:1440,height:900}}),errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  const state=()=>p.evaluate(()=>inspectDrive()),sound=()=>p.evaluate(()=>inspectAudio());
  const wait=fn=>p.waitForFunction(fn,null,{timeout:12000});
  await p.context().setOffline(true);
  const start=Date.now();
  await p.goto(pathToFileURL(path.resolve(__dirname,'../Zijingang-Drive-22.html')).href+'#test');
  await wait(()=>!!window.inspectDrive);
  console.log('ready in ms',Date.now()-start);
  assert.equal((await state()).sceneState,'menu');
  await p.click('#credits');await p.click('#resume');
  await p.click('#audioToggle');assert(!(await sound()).enabled);
  await p.click('#free');await p.keyboard.down('w');await wait(()=>inspectDrive().v>6);
  await p.keyboard.up('w');assert.equal((await state()).hud.time,0);
  assert(!await p.isVisible('#clock'));assert(!await p.isVisible('#guidance'));
  await p.click('#pause');await p.locator('#volume').fill('38');
  await p.click('#resume');await wait(()=>inspectAudio().peak>.002);
  console.log('engine active',await sound());
  await p.click('#pause');await p.click('#leave');assert.equal((await state()).sceneState,'menu');
  await p.click('#race');await p.click('#launch');await p.keyboard.down('w');await p.waitForTimeout(450);
  assert.equal((await state()).v,0);await p.keyboard.up('w');
  await p.keyboard.press('Escape');const t=(await state()).countLeft;
  await p.waitForTimeout(180);assert.equal((await state()).countLeft,t);
  await p.click('#resume');await wait(()=>inspectDrive().sceneState==='drive');
  await p.waitForTimeout(400);let s=await state();assert(s.hud.time>.3&&s.v===0);
  assert.equal((await sound()).beeps,4);
  await p.keyboard.press('r');assert.equal((await state()).sceneState,'grid');
  await p.keyboard.down('w');await wait(()=>inspectDrive().v>3);await p.keyboard.up('w');
  await p.keyboard.press('Escape');await p.click('#leave');assert.equal((await state()).best,null);
  assert.deepEqual(errors,[]);console.log('PASS: menu, help, audio, free drive, countdown lock, pause, false start, idle race timer, retry, quit');
 }finally{await b.close()}
})().catch(e=>{console.log(e.stack.slice(0,600));process.exitCode=1})
