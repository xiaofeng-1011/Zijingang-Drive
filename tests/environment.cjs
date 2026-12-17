const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path'),{pathToFileURL}=require('node:url');
const url=process.env.DRIVE_WEB_URL||pathToFileURL(path.resolve(__dirname,'../Zijingang-Drive-23.html')).href;
(async()=>{
 const b=await chromium.launch({channel:'chrome',headless:true});
 try{
  const errors=[];
  async function page(options){
   const p=await b.newPage(options);
   p.setDefaultTimeout(12000);
   p.on('pageerror',e=>errors.push(e.message));
   p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,350))});
   if(!process.env.DRIVE_WEB_URL)await p.context().setOffline(true);
   await p.goto(url+'#test');await p.waitForFunction(()=>!!window.inspectDrive);
   return p
  }
  const p=await page({viewport:{width:1280,height:720}});
  const state=()=>p.evaluate(()=>inspectDrive()),env=()=>p.evaluate(()=>inspectDrive().environment);
  const press=k=>p.keyboard.press(k),click=s=>p.click(s);
  const wait=fn=>p.waitForFunction(fn);
  const slider=minute=>p.locator('#envTime').fill(String(minute));
  const initial=await env();
  assert.equal(initial.minute,900);assert(!initial.cloudy&&initial.period===24);
  await press('e');await click('[data-minute="1260"]');await click('#cloudy');
  await wait(()=>inspectDrive().environment.cover===1);
  const dark=await env();
  assert(dark.light<initial.light*.1&&dark.environment<initial.environment&&dark.fog>initial.fog);
  assert.equal(dark.preview.minute,1260);assert.equal(dark.minute,900);
  await press('Escape');await wait(()=>inspectDrive().environment.preview===null);
  assert.equal((await env()).horizon,initial.horizon);assert.equal((await env()).cover,0);
  await click('#envOpen');await slider(1439);await click('#cloudy');await click('[data-period="12"]');await click('#envApply');
  await p.reload();await wait(()=>!!window.inspectDrive);
  assert.equal((await env()).minute,1439);assert((await env()).cloudy);
  await click('#garageOpen');await click('#garageBack');await click('#free');
  await wait(()=>inspectDrive().environment.minute<60);
  await click('#mapToggle');const mapTime=(await env()).minute;await p.waitForTimeout(260);
  assert.equal((await env()).minute,mapTime);
  await p.locator('#places button').nth(1).click();await wait(()=>inspectDrive().spot==='启真湖北岸');
  await wait(()=>inspectDrive().environment.minute>0&&inspectDrive().environment.minute<60);
  assert(Math.abs((await env()).fog-.0047*1.3)<1e-8);
  await press('r');await wait(()=>inspectDrive().seconds>0);
  assert((await env()).minute<60);
  await press('Escape');const held=await env();await p.waitForTimeout(250);
  assert.equal((await env()).minute,held.minute);
  await click('#pauseEnv');await click('#envReset');await click('[data-minute="390"]');await click('[data-period="0"]');
  await click('#envApply');assert(await p.isVisible('#panel'));await click('#resume');
  await wait(()=>inspectDrive().environment.minute===390);await p.waitForTimeout(250);
  assert.equal((await env()).minute,390);assert(!(await env()).cloudy);
  await click('#envLive');const frozen=await state();await slider(1050);await p.waitForTimeout(230);
  assert.equal((await state()).seconds,frozen.seconds);await press('Escape');
  await wait(()=>!inspectDrive().paused);assert.equal((await env()).minute,390);
  await press('e');await click('[data-minute="1050"]');await click('[data-period="24"]');await click('#envApply');
  await wait(()=>inspectDrive().environment.minute>1050);
  await click('#pause');await click('#leave');await click('#race');await click('#launch');
  await wait(()=>inspectDrive().sceneState==='drive');
  await press('e');await p.waitForTimeout(400);
  assert(!await p.isVisible('#envPanel'));assert.equal((await env()).minute,1050);
  // All five long courses load the full campus, including the South Gate start.
  assert(await p.evaluate(()=>inspectDrive().campus));
  assert.equal((await env()).fog,.0047);
  await press('Escape');assert(!await p.isVisible('#pauseEnv'));
  await p.close();
  console.log('PASS: preview/rollback, reload, midnight, map, teleport, reset, pause, free editor and race lock');
  const m=await page({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  await m.tap('#envOpen');await m.tap('[data-minute="720"]');await m.tap('#cloudy');
  for(const [width,height] of [[390,844],[320,568],[568,320],[844,390],[1024,768]]){
   await m.setViewportSize({width,height});await m.waitForTimeout(160);
   const layout=await m.evaluate(()=>{
    const side=document.querySelector('#envSide'),pane=side.getBoundingClientRect(),view=document.querySelector('#envPreview').getBoundingClientRect();
    return {horizontal:side.scrollWidth-side.clientWidth,vertical:side.scrollHeight-side.clientHeight,width:view.width,height:view.height,
     noOverlap:view.right<=pane.left+.5||view.bottom<=pane.top+.5}
   });
   assert(layout.horizontal<=1&&layout.noOverlap&&layout.width>200&&layout.height>180,JSON.stringify(layout));
   console.log(width,height,'vertical scroll',layout.vertical)
  }
  await m.tap('#envApply');assert.equal(await m.evaluate(()=>inspectDrive().environment.minute),720);
  assert(await m.evaluate(()=>inspectDrive().environment.cloudy));
  await m.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw Error('disabled for test')}}));
  await m.reload();await m.waitForFunction(()=>!!window.inspectDrive);
  await m.tap('#envOpen');await m.tap('[data-minute="1260"]');await m.tap('#envApply');
  const temp=await m.evaluate(()=>inspectDrive().environment);
  assert(!temp.local&&temp.minute===1260);
  assert.deepEqual(errors,[]);
  console.log('PASS: touch, sizes and storage fallback, no page or shader errors')
 }finally{await b.close()}
})().catch(e=>{console.error(e.stack);process.exitCode=1})
