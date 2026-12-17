// Create an isolated test copy with chosen initial poses. The playable page has no pose setters.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),{pathToFileURL}=require('node:url'),path=require('node:path'),os=require('node:os');
(async()=>{
 const browser=await chromium.launch({headless:true,channel:'chrome'});
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'zjg-contact-'));
 const tmp=path.join(dir,'contact.html');
 try{
  const p=await browser.newPage({viewport:{width:1100,height:680}});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));await p.context().setOffline(true);
  const base=path.resolve(__dirname,'../Zijingang-Drive-23.html');
  const state=()=>p.evaluate(()=>inspectDrive());
  const wait=fn=>p.waitForFunction(fn,null,{timeout:8000});
  const shot=async name=>{if(process.env.CAPTURE)await p.screenshot({path:name+'.png'})};
  await p.goto(pathToFileURL(base).href+'#test');await wait(()=>!!window.inspectDrive);await p.click('#free');
  await p.keyboard.down('w');await wait(()=>inspectDrive().v>8);
  await p.keyboard.down('a');await wait(()=>inspectDrive().collisions>0);
  await p.keyboard.up('w');await p.keyboard.up('a');
  let actual=await state();console.log('keyboard:',actual.lastHit,actual.x,actual.z);
  assert.equal(actual.lastHit.kind,'rail');assert(actual.x> -328);await shot('rail');
  await p.keyboard.press('r');await wait(()=>inspectDrive().collisions===0);
  assert.equal((await state()).v,0);
  const html=fs.readFileSync(base,'utf8').replace("if(location.hash==='#test')window.inspectDrive",`
   window.spawnCase=(x,z,yaw,v)=>{
    reset();sim.x=x;sim.z=z;sim.yaw=yaw;sim.v=v;world.reset(sim);rig.reset(sim);until=0;recovery=null;
    pose(0);renderer.render(scene,cam)
   };
   if(location.hash==='#test')window.inspectDrive`);
  fs.writeFileSync(tmp,html);
  await p.goto(pathToFileURL(tmp).href+'#test');await wait(()=>!!window.spawnCase);await p.click('#free');
  const spawn=(...a)=>p.evaluate(args=>spawnCase(...args),a);
  await spawn(-319,711,Math.PI,0);await wait(()=>inspectDrive().camera.blocked);
  const blocked=(await state()).camera;console.log('camera',blocked.clearance,blocked.z);
  assert(blocked.clearance<.72&&blocked.z>706.6);await shot('occluded');
  await p.keyboard.down('w');await wait(()=>inspectDrive().camera.clearance>.99);await p.keyboard.up('w');
  await spawn(-351,771,Math.PI,15);await wait(()=>inspectDrive().recovery==='water');
  const recovered=await state();assert.equal(recovered.z,826.6);assert.equal(recovered.v,0);assert.equal(recovered.hud.time,0);assert.equal(recovered.hud.progress,0);
  assert((await p.textContent('#note')).includes('落水'));await shot('water');
  for(const [kind,x,z,yaw] of [['tree',-358.6723,695.4172,0],['lamp',-323,817,-Math.PI/2],['gate',-319,717,0],['building',-412,627,0],['rail',-257,810,-Math.PI/2],['base',-290,671,0]]){
   await spawn(x,z,yaw,33);await wait(()=>inspectDrive().collisions>0);
   const impact=await state();console.log(kind,impact.lastHit,impact.v);
   assert.equal(impact.lastHit.kind,kind);assert(impact.v<0&&impact.v> -7)
  }
  assert.deepEqual(errors,[]);console.log('PASS')
 }finally{
  await browser.close();if(fs.existsSync(tmp))fs.unlinkSync(tmp);fs.rmdirSync(dir)
 }
})().catch(e=>{console.error(e.stack.slice(0,550));process.exitCode=1})
