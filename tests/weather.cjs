const {chromium}=require('playwright'),assert=require('node:assert/strict'),{pathToFileURL}=require('node:url'),path=require('node:path');
const url=process.env.DRIVE_WEB_URL||pathToFileURL(path.resolve(__dirname,'../Zijingang-Drive-23.html')).href;
(async()=>{
 const b=await chromium.launch({channel:'chrome',headless:true});
 try{
  const errors=[];
  for(const touch of [false,true]){
   const p=await b.newPage(touch?{viewport:{width:390,height:844},hasTouch:true,isMobile:true}:{viewport:{width:1200,height:720}});
   p.setDefaultTimeout(18000);
   p.on('pageerror',e=>errors.push(e.message));
   p.on('console',m=>{if(m.type()==='error'||m.text().includes('INVALID_OPERATION'))errors.push(m.text().slice(0,320))});
   const click=s=>touch?p.tap(s):p.click(s),key=k=>p.keyboard.press(k);
   const effects=()=>p.evaluate(()=>inspectDrive().effects),state=()=>p.evaluate(()=>inspectDrive());
   const wait=f=>p.waitForFunction(f);
   if(!process.env.DRIVE_WEB_URL)await p.context().setOffline(true);
   await p.goto(url+'#test');await wait(()=>!!window.inspectDrive);
   assert.equal((await effects()).lamps,1648);
   assert.equal((await effects()).head,0);
   await click('#envOpen');await click('#rain');await click('[data-minute="1260"]');await click('[data-period="0"]');
   await wait(()=>inspectDrive().effects.rain&&inspectDrive().effects.night===1);
   assert.equal(await p.locator('.envWeather button[aria-pressed=true]').count(),1);
   assert.equal(await p.getAttribute('#rain','aria-pressed'),'true');
   const wet=await effects();
   assert(wet.nearLamps>0&&wet.reflection&&wet.head>0&&wet.particles>1000);
   await click('#envApply');await p.reload();await wait(()=>!!window.inspectDrive);
   assert.equal((await state()).environment.weather,'rain');
   await click('#free');await wait(()=>inspectDrive().seconds>.2);
   await wait(()=>inspectAudio().rain>.05);
   if(!touch){
    await key('Shift+L');await wait(()=>inspectDrive().effects.mode==='high');
    await key('l');await wait(()=>inspectDrive().effects.head===0);
    await key('l');await wait(()=>inspectDrive().effects.mode==='auto'&&inspectDrive().effects.head===1);
    await p.keyboard.down('w');await wait(()=>inspectDrive().effects.spray);await p.keyboard.up('w');
   }
   await click('#pause');
   const paused=await effects();await p.waitForTimeout(220);assert.equal((await effects()).time,paused.time);
   await p.selectOption('#beams','high');await wait(()=>inspectDrive().effects.mode==='high');
   await p.selectOption('#beams','auto');await click('#pauseEnv');
   await click('#snow');await click('[data-minute="720"]');await click('#envApply');
   await click('#resume');await wait(()=>inspectDrive().effects.snow===1&&inspectDrive().effects.rain===0);
   assert.equal((await effects()).rain,0);assert.equal((await effects()).waterReflection,true);
   await click('#pause');await p.selectOption('#qualitySelect','low');
   await click('#resume');await wait(()=>inspectDrive().effects.reflection===false);
   await click('#pause');await p.selectOption('#qualitySelect','auto');await click('#resume');
   await p.keyboard.down('w');await wait(()=>inspectDrive().effects.tracks>5);await p.keyboard.up('w');
   assert((await effects()).spray);
   await key('m');await p.locator('#places button').nth(5).click();
   await wait(()=>inspectDrive().spot==='主图书馆'&&inspectDrive().seconds>0);
   assert.equal((await effects()).tracks,0);assert((await effects()).snow);
   await click('#pause');await click('#leave');
   if(touch)await p.setViewportSize({width:844,height:390});
   await click('#race');await click('#launch');await wait(()=>inspectDrive().sceneState==='drive');
   assert.equal((await state()).environment.weather,'snow');assert((await effects()).particles);
   await key('e');assert(!await p.isVisible('#envPanel'));
   await click('#pause');await click('#leave');
   await click('#envOpen');await click('#envReset');await click('#envApply');
   await wait(()=>!inspectDrive().effects.snow&&inspectDrive().effects.particles===0);
   assert.equal((await effects()).head,0);
   console.log(touch?'touch':'desktop','PASS: lamp map, rain, audio, beams, pause, snow tracks, teleport, locked race, reset');
   await p.close()
  }
  assert.deepEqual(errors,[])
 }finally{await b.close()}
})().catch(e=>{console.error(e.stack);process.exitCode=1})
