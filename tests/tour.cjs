const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs'),os=require('node:os'),{pathToFileURL}=require('node:url');
const courses=require('../assets/courses.json'),pilot=require('./pilot.cjs');
(async()=>{
 const b=await chromium.launch({channel:'chrome',headless:true}),dir=fs.mkdtempSync(path.join(os.tmpdir(),'zjg-courses-')),tmp=path.join(dir,'tour.html');
 try{
 const page=await b.newPage({viewport:{width:1140,height:720}}),errors=[];
 page.on('pageerror',e=>{errors.push(e.message);console.error(e.message.slice(0,180))});await page.context().setOffline(true);
 const base=fs.readFileSync(path.resolve(__dirname,'../Zijingang-Drive-22.html'),'utf8');
 // Accelerate the wall clock of a disposable test copy. No pose changes or checkpoint shortcuts.
 fs.writeFileSync(tmp,base.replace("if(location.hash==='#test')window.inspectDrive",`
 window.simulateCourse=(drive)=>{
  let peakError=0,off=0;
  for(let i=0;i<3000;i++){
   if(sceneState==='grid'){updateRace(.1);continue}
   const keys=drive(sim);
   peakError=Math.max(peakError,keys.deviation);Object.assign(controls,keys);
   updateRace(.05);pose(i*50,.05);
   if(terrain!=='road')off++;
   if(run.phase==='done'){results();break}
   if(world.count||recovery!=='manual'||run.stray||keys.deviation>4)break;
  }
  renderer.render(scene,cam);
  return {...inspectDrive(),peakError,off,checks:run.checks.length}
 };
 window.inspectDrive`));
 const url=pathToFileURL(tmp).href+'#test';
 await page.goto(url);await page.waitForFunction(()=>!!window.inspectDrive);
 const shot=async name=>{if(process.env.CAPTURE)await page.screenshot({path:name+'.png'})};
 await page.click('#race');await shot('picker');
 assert.equal(await page.locator('#courseList button').count(),5);
 for(const [width,height] of [[390,844],[844,390],[320,640],[568,320]]){
  await page.setViewportSize({width,height});await page.locator('#courseList button').nth(4).click();
  await shot('picker'+width);
  assert(await page.evaluate(()=>{let e=document.querySelector('#coursePanel');return e.scrollWidth<=e.clientWidth+1}))
 }
 await page.setViewportSize({width:1140,height:720});await page.keyboard.press('Escape');
 const records=[];
 for(const [j,course] of courses.entries()){
  const car=j%2?'wangshu':'yunchi';
  await page.click('#garageOpen');await page.locator('#carList button').nth(j%2+1).click();
  await page.locator('#paints button').nth(j+3).click();await page.click('#useCar');
  assert.equal(await page.evaluate(()=>inspectDrive().carId),car);
  await page.click('#race');await page.locator('#courseList button').nth(j+1).click();
  assert((await page.innerText('#courseBest')).includes('--:--.--'));await shot('map'+j);
  await page.click('#launch');await page.waitForFunction(()=>inspectDrive().sceneState==='grid');
  assert.equal(await page.evaluate(()=>inspectDrive().course),course.id);
  await page.keyboard.press('m');assert.equal(await page.innerText('#zoomSign'),'−');
  await page.keyboard.press('r');await shot('start'+j);
  const s=await page.evaluate(({pts,src})=>simulateCourse(eval('('+src+')')(pts)),{pts:course.xyz,src:pilot.toString()});
  assert.equal(s.carId,car);console.log(car,course.name,s.hud.phase,s.hud.next,s.checks,s.hud.total,s.peakError,s.off,s.lastHit,s.recovery,s.x,s.z);
  assert.equal(s.hud.phase,'done');assert.equal(s.hud.progress,100);assert.equal(s.hud.next,s.checks);assert.equal(s.collisions,0);assert.equal(s.recovery,'manual');assert(s.peakError<2);assert.equal(s.off,0);
  assert.equal(await page.innerText('#resultCourse'),course.name);
  records.push(await page.innerText('#score'));await shot('complete'+j);
  await page.click('#again');assert.equal(await page.evaluate(()=>inspectDrive().course),course.id);
  await page.click('#pause');await page.click('#leave');
 }
 await page.reload();await page.waitForFunction(()=>!!window.inspectDrive);await page.click('#race');
 assert((await page.innerText('#courseBest')).includes('--:--.--'));
 for(let j=0;j<4;j++){
  await page.locator('#courseList button').nth(j+1).click();
  assert((await page.innerText('#courseBest')).includes(records[j]))
 }
 assert.deepEqual(errors,[]);console.log('PASS: four complete runs, selection, map, retry, reload, independent bests')
 }finally{await b.close();if(fs.existsSync(tmp))fs.unlinkSync(tmp);fs.rmdirSync(dir)}
})().catch(e=>{console.error(e.stack.slice(0,900));process.exitCode=1})
