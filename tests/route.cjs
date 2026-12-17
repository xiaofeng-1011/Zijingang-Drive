const {chromium}=require('playwright'),assert=require('node:assert/strict'),{pathToFileURL}=require('node:url'),path=require('node:path');
const controller=require('./controller.cjs'),route=require('../assets/gate-route.json').gateTest.xyz;
(async()=>{
 const browser=await chromium.launch({headless:true,channel:'chrome'});
 try{
 const p=await browser.newPage({viewport:{width:1280,height:720}});
 await p.context().setOffline(true);
 await p.goto(pathToFileURL(path.resolve(__dirname,'../Zijingang-Drive-22.html')).href+'#test');
 await p.waitForFunction(()=>!!window.inspectDrive);
 await p.click('#race');await p.click('#launch');await p.waitForFunction(()=>inspectDrive().sceneState==='drive');
 await p.waitForFunction(()=>window.inspectDrive!==undefined);
 const result=await p.evaluate(async ({source,route})=>{
  const drive=(0,eval)('('+source+')')(route),pressed={},counts={},start=performance.now();
  const shots=[0,0,0];let blocked=0,switched=0,maxDelta=0;let error=0,frames=0,off=0,offWheel=0,next=0,meters=0,prev=inspectDrive();
  return new Promise((resolve,reject)=>{
   function tick(){
    const s=inspectDrive(),c=s.camera;
    if(![c.x,c.y,c.z,c.fov,c.yaw,c.pitch].every(Number.isFinite)){reject(Error('invalid camera'));return}
    if(s.collisions||s.recovery){reject(Error(JSON.stringify(s.lastHit||s.recovery)));return}
    if(c.blocked)blocked++;
    if(c.blend===1)shots[c.view]++;
    maxDelta=Math.max(maxDelta,Math.abs(c.yaw-prev.camera.yaw));
    if(switched<3&&meters>[120,295,395][switched]){
     window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyC'}));switched++;
    }
    if(performance.now()-start>65000){reject(Error('test timeout'));return}
    counts[s.terrain]=(counts[s.terrain]||0)+1;
    frames++;if(s.terrain!=='road')off++;if(!s.onRoad)offWheel++;
    meters+=Math.hypot(s.x-prev.x,s.z-prev.z);prev=s;
    if(s.seconds>=next||s.hud.phase==='done'){
     next=s.seconds+.047;
     const keys=drive(s);error=Math.max(error,keys.deviation);
     for(const [action,code] of Object.entries({gas:'KeyW',brake:'KeyS',left:'KeyA',right:'KeyD'})){
      if(!!pressed[action]!==keys[action]){
       pressed[action]=keys[action];window.dispatchEvent(new KeyboardEvent(keys[action]?'keydown':'keyup',{code}))
      }
     }
     if(s.hud.phase==='done'){resolve({hud:s.hud,blocked,shots,maxDelta,frames,off,offWheel,counts,meters,error,seconds:s.seconds,end:[s.x,s.z]});return}
    }
    requestAnimationFrame(tick)
   }
   requestAnimationFrame(tick)
  })
 },{source:controller.toString(),route});
 console.log(result);
 assert.equal(result.hud.phase,'done');assert.equal(result.hud.next,48);assert.equal(result.hud.progress,100);
 await p.waitForTimeout(320);assert.equal(await p.evaluate(()=>inspectDrive().hud.time),result.hud.time);
 assert.equal(await p.innerText('#score'),await p.innerText('#recordTime'));
 if(process.env.CAPTURE)await p.screenshot({path:'finished.png'});
 assert(result.shots.every(n=>n>0));assert(result.maxDelta<.3);assert.equal(result.off,0);assert.equal(result.offWheel,0);assert(result.error<2);
 const score=await p.innerText('#score');
 assert.equal((await p.evaluate(()=>inspectAudio())).finishes,1);
 assert.equal((await p.evaluate(()=>inspectAudio())).beeps,4);
 await p.click('#again');assert.equal(await p.evaluate(()=>inspectDrive().sceneState),'grid');
 await p.click('#pause');await p.click('#leave');
 // The record is now attached to the time-trial entry. Test mouse and keyboard access.
 await p.hover('#race');assert(await p.isVisible('#best'));assert.equal(await p.innerText('#best'),score);
 await p.mouse.move(0,0);
 await p.reload();await p.waitForFunction(()=>!!window.inspectDrive);
 await p.focus('#race');assert(await p.isVisible('#best'));assert.equal(await p.innerText('#best'),score);
 console.log('Best after reload',score,'PASS')
 }finally{await browser.close()}
})().catch(e=>{console.error(e.message.slice(0,500));process.exitCode=1})
