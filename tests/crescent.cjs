const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path'),{pathToFileURL}=require('node:url');
const pilot=require('./pilot.cjs'),course=require('../assets/courses.json').find(r=>r.id==='v23-crescent');
(async()=>{
 const b=await chromium.launch({channel:'chrome',headless:true});
 try{
  const p=await b.newPage({viewport:{width:960,height:600}}),errors=[];
  p.on('pageerror',e=>errors.push(e.message));await p.context().setOffline(true);
  await p.goto(pathToFileURL(path.resolve(__dirname,'../Zijingang-Drive-23.html')).href+'#test');
  await p.waitForFunction(()=>!!window.inspectDrive);await p.click('#envOpen');await p.click('#rain');await p.click('[data-minute="1260"]');await p.click('#envApply');await p.click('#race');
  await p.getByRole('button',{name:/月牙双环/}).click();await p.click('#launch');
  await p.waitForFunction(()=>inspectDrive().sceneState==='drive');
  assert(await p.evaluate(()=>inspectDrive().effects.rain===1&&inspectDrive().effects.head===1));
  const result=await p.evaluate(({src,path})=>{
   const ctrl=eval('('+src+')')(path),keys={},start=performance.now();let next=0;
   return new Promise((resolve,reject)=>{
    function frame(){
     const s=inspectDrive();
     if(s.sceneState==='finish'){resolve({time:s.hud.time,next:s.hud.next,progress:s.hud.progress,collisions:s.collisions,course:s.course});return}
     if(s.recovery||s.collisions||performance.now()-start>1200000){reject(Error(JSON.stringify([s.lastHit,s.recovery,s.hud])));return}
     if(s.seconds>=next){
      const d=ctrl(s);next=s.seconds+.046;
      for(const [k,code] of Object.entries({gas:'KeyW',brake:'KeyS',left:'KeyA',right:'KeyD'})){
       if(!!d[k]!==!!keys[k]){keys[k]=d[k];window.dispatchEvent(new KeyboardEvent(d[k]?'keydown':'keyup',{code}))}
      }
     }
     requestAnimationFrame(frame)
    }
    requestAnimationFrame(frame)
   })
  },{src:pilot.toString(),path:course.xyz});
  assert.equal(result.course,'v23-crescent');assert.equal(result.progress,100);assert.equal(result.next,622);assert.equal(result.collisions,0);assert.deepEqual(errors,[]);
  console.log('PASS',result)
 }finally{await b.close()}
})().catch(e=>{console.error(e.stack.slice(0,700));process.exitCode=1})
