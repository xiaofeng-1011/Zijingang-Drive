const {chromium}=require('playwright'),assert=require('node:assert/strict'),{pathToFileURL}=require('node:url'),path=require('node:path');
(async()=>{
 const browser=await chromium.launch({headless:true,channel:'chrome'});
 try{
 const p=await browser.newPage({viewport:{width:1366,height:768}}),errors=[];
 p.on('pageerror',e=>{errors.push(e.message);console.log(e.message.slice(0,300))});
 await p.context().setOffline(true);
 await p.goto(pathToFileURL(path.resolve(__dirname,'../Zijingang-Drive-23.html')).href+'#test');
 await p.waitForFunction(()=>!!window.inspectDrive);
 await p.click('#race');await p.click('#launch');
 const state=()=>p.evaluate(()=>inspectDrive().hud);
 const wait=fn=>p.waitForFunction(fn,null,{timeout:9000});
 const shot=async name=>{if(process.env.CAPTURE)await p.screenshot({path:name+'.png'})};
 await wait(()=>!!window.inspectDrive);const key=p.keyboard;
 assert.equal((await state()).time,0);await shot('grid');await p.waitForFunction(()=>inspectDrive().sceneState==='drive');
 await p.click('#mapToggle');assert.equal(await p.innerText('#zoomSign'),'+');
 await key.press('m');assert.equal(await p.innerText('#zoomSign'),'−');
 await key.down('w');await wait(()=>inspectDrive().hud.distance>=30);
 const moving=await state();assert(moving.rpm>3000&&Number(moving.gear)>=2&&moving.time>0);
 await key.up('w');await key.press('Escape');
 const paused=await state();assert((await p.innerText('#split')).includes(paused.progress+'%'));await p.waitForTimeout(250);assert.deepEqual(await state(),paused);await shot('paused');
 await p.uncheck('#showMap');await p.uncheck('#showTips');
 await p.click('#resume');
 assert(!await p.isVisible('#mapToggle'));assert(!await p.isVisible('#keyTips'));
 await key.press('h');await p.check('#showMap');await p.check('#showTips');await p.click('#restart');
 await wait(()=>inspectDrive().hud.time===0);
 assert(await p.isVisible('#mapToggle'));assert(await p.isVisible('#keyTips'));
 await p.waitForFunction(()=>inspectDrive().sceneState==='drive');await key.down('s');await wait(()=>inspectDrive().hud.wrong);
 assert.equal(await p.innerText('#gear'),'R');assert.equal(await p.innerText('#instruction'),'注意逆向');
 await key.up('s');await key.press('r');await wait(()=>inspectDrive().hud.phase==='ready');
 for(const [width,height] of [[320,640],[390,844],[568,320],[844,390],[820,650],[930,700],[1280,720],[1920,1080]]){
  await p.setViewportSize({width,height});await p.waitForTimeout(80);
  const bad=await p.evaluate(()=>{
   let boxes=['.brand','#clock','nav','#guidance','#instrument','#mapToggle','#keyTips'].map(id=>[id,document.querySelector(id).getBoundingClientRect()]).filter(([,b])=>b.width);
   let bad=[];
   for(let [id,a] of boxes){
    if(a.left<0||a.top<0||a.right>innerWidth||a.bottom>innerHeight+2)bad.push(id+' clipped');
    for(let [other,b] of boxes)if(other!==id&&a.right>b.left&&a.left<b.right&&a.bottom>b.top&&a.top<b.bottom)bad.push([id,other])
   }return bad
  });assert.deepEqual(bad,[],width+'x'+height+': '+JSON.stringify(bad))
 }
 assert.deepEqual(errors,[]);console.log('PASS: timer, map, controls, reverse, settings, reset, 8 layouts')
 }finally{await browser.close()}
})().catch(e=>{console.error(e.stack.slice(0,600));process.exitCode=1})
