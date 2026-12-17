const {chromium}=require('playwright'),assert=require('node:assert/strict'),{pathToFileURL}=require('node:url'),path=require('node:path');
const url=process.env.DRIVE_WEB_URL||pathToFileURL(path.resolve(__dirname,'../Zijingang-Drive-22.html')).href;
(async()=>{
 const b=await chromium.launch({channel:'chrome',headless:true});
 try{
  const errors=[];
  const p=await b.newPage({viewport:{width:1280,height:720}});
  p.setDefaultTimeout(20000);
  p.on('pageerror',e=>errors.push(e.message));
  p.on('console',m=>{if(m.type()==='error'||m.text().includes('INVALID_OPERATION'))errors.push(m.text().slice(0,320))});
  if(!process.env.DRIVE_WEB_URL)await p.context().setOffline(true);
  await p.goto(url+'#test');await p.waitForFunction(()=>!!window.inspectDrive);

  // 1. Daytime water reflection at South Gate river & Qizhen Lake.
  await p.click('#free');
  await p.waitForFunction(()=>inspectDrive().sceneState==='drive'&&inspectDrive().effects.reflection===true);
  const gateState=await p.evaluate(()=>inspectDrive());
  assert.equal(gateState.effects.mirrorY,-4.48);
  assert.equal(gateState.grip,1);
  assert.equal(await p.isVisible('#gripTag'),false);

  // Teleport to Qizhen Lake North Bank -> verify lake mirrorY (-1.03) and sunny dry grip.
  await p.keyboard.press('m');
  await p.locator('#places button').nth(1).click();
  await p.waitForFunction(()=>inspectDrive().spot==='启真湖北岸'&&inspectDrive().effects.mirrorY===-1.03);

  // 2. Smooth weather transition to rain -> wetness buildup -> grip drop -> #gripTag visible -> wet tracks.
  await p.click('#envLive');
  await p.click('#rain');
  await p.click('[data-minute="720"]');
  await p.click('#envApply');
  await p.waitForFunction(()=>inspectDrive().climate.rain>0.05&&inspectDrive().climate.rain<0.95);
  await p.waitForFunction(()=>inspectDrive().climate.wetness>0.45&&inspectDrive().grip<0.92);
  assert.equal(await p.isVisible('#gripTag'),true);
  await p.keyboard.down('w');
  await p.waitForFunction(()=>inspectDrive().effects.tracks>2&&inspectDrive().effects.trackType==='wet');
  await p.keyboard.up('w');

  // 3. Switch to snow -> snow cover builds -> switch to sunny -> snow melts into meltwater -> dries!
  await p.click('#envLive');
  await p.click('#snow');
  await p.click('#envApply');
  await p.waitForFunction(()=>inspectDrive().climate.snowCover>0.4&&inspectDrive().grip<0.85);
  await p.keyboard.down('w');
  await p.waitForFunction(()=>inspectDrive().effects.tracks>2&&inspectDrive().effects.trackType==='snow');
  await p.keyboard.up('w');
  await p.click('#envLive');
  await p.click('#sunny');
  await p.click('#envApply');
  await p.waitForFunction(()=>inspectDrive().climate.meltRate>0.1&&inspectDrive().climate.wetness>0.2);

  // 4. Quality tier UI + reload persistence + low tier disabling planar mirror RT.
  await p.click('#pause');
  await p.selectOption('#qualitySelect','low');
  await p.click('#resume');
  await p.waitForFunction(()=>inspectDrive().qualityTier==='low'&&inspectDrive().shadowSize===1024&&inspectDrive().effects.reflection===false);
  await p.reload();
  await p.waitForFunction(()=>!!window.inspectDrive);
  assert.equal(await p.evaluate(()=>inspectDrive().qualityPreset),'low');
  await p.click('#credits');
  await p.selectOption('#qualitySelect','high');
  await p.click('#resume');
  await p.waitForFunction(()=>inspectDrive().qualityTier==='high'&&inspectDrive().shadowSize===4096);

  // 5. Dynamic weather toggle & accelerated clock transition.
  await p.click('#envOpen');
  await p.click('#envDynamic');
  assert.equal(await p.getAttribute('#envDynamic','aria-pressed'),'true');
  await p.click('#envApply');
  await p.reload();
  await p.waitForFunction(()=>!!window.inspectDrive);
  assert.equal(await p.evaluate(()=>inspectDrive().environment.dynamic),true);
  await p.click('#envOpen');
  await p.click('#envReset');
  await p.click('#envApply');
  await p.click('#credits');
  await p.selectOption('#qualitySelect','auto');
  await p.click('#resume');
  await p.close();
  console.log('PASS: desktop reflections, smooth weather, meltwater, grip physics, wet/snow tracks, quality tiers, dynamic toggle');

  // 6. Mobile optimization: portrait + landscape + touch steering thumb-slide + zero overflow.
  const m=await b.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
  m.setDefaultTimeout(20000);
  m.on('pageerror',e=>errors.push(e.message));
  m.on('console',m2=>{if(m2.type()==='error'||m2.text().includes('INVALID_OPERATION'))errors.push(m2.text().slice(0,320))});
  if(!process.env.DRIVE_WEB_URL)await m.context().setOffline(true);
  await m.goto(url+'#test');await m.waitForFunction(()=>!!window.inspectDrive);
  assert.equal(await m.evaluate(()=>inspectDrive().qualityTier),'medium');

  await m.tap('#envOpen');
  for(const [w,h] of [[390,844],[320,568],[568,320],[844,390]]){
   await m.setViewportSize({width:w,height:h});await m.waitForTimeout(140);
   const ov=await m.evaluate(()=>{
    const s=document.querySelector('#envSide');
    return {h:s.scrollWidth-s.clientWidth,v:s.scrollHeight-s.clientHeight};
   });
   assert(ov.h<=1&&ov.v<=1,`envSide overflow at ${w}x${h}: ${JSON.stringify(ov)}`);
  }
  await m.setViewportSize({width:390,height:844});
  await m.tap('#envApply');
  await m.tap('#free');
  await m.waitForFunction(()=>inspectDrive().sceneState==='drive');
  const cdp=await m.context().newCDPSession(m);
  const touch=async(type,points)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:points});
  const box=async sel=>{const r=await m.locator(sel).boundingBox();return {x:r.x+r.width/2,y:r.y+r.height/2}};
  const left=await box('#touch button[data-key="left"]'),right=await box('#touch button[data-key="right"]'),gas=await box('#touch button[data-key="gas"]');
  await touch('touchStart',[{id:0,...left},{id:1,...gas}]);
  await m.waitForFunction(()=>inspectDrive().steer>0.1);
  // Slide same thumb across from left button to right button without lifting.
  await touch('touchMove',[{id:0,...right},{id:1,...gas}]);
  await m.waitForFunction(()=>inspectDrive().steer<-0.1);
  await touch('touchEnd',[]);
  await m.close();
  assert.deepEqual(errors,[]);
  console.log('PASS: mobile auto tier, envSide 4 viewports, touch steering slide, zero errors');
 }finally{await b.close()}
})().catch(e=>{console.error(e.stack);process.exitCode=1})
