const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path'),{pathToFileURL}=require('node:url');
(async()=>{
 const browser=await chromium.launch({headless:true,channel:'chrome'});
 try{
  const page=await browser.newPage({viewport:{width:1024,height:768},isMobile:true,hasTouch:true}),errors=[];
  page.on('pageerror',e=>errors.push(e.message));await page.context().setOffline(true);
  await page.goto(pathToFileURL(path.resolve(__dirname,'../Zijingang-Drive-23.html')).href+'#test');
  await page.waitForFunction(()=>!!window.inspectDrive);
  const tracks=require('../assets/courses.json').map(c=>c.id),cars=['qixia','yunchi','wangshu'];
  const colors=['#cc142c','#16816e','#f5f3ec'];
  for(const [j,car] of cars.entries()){
   const weather=['rain','snow','sunny'][j];
   await page.tap('#envOpen');await page.tap('#'+weather);await page.tap('[data-minute="1260"]');await page.tap('#envApply');
   await page.tap('#garageOpen');await page.locator('#carList button').nth(j).tap();
   await page.locator('#paints button').nth([1,3,7][j]).tap();await page.tap('#useCar');
   for(const [i,track] of tracks.entries()){
    await page.tap('#race');await page.locator('#courseList button').nth(i).tap();await page.tap('#launch');
    await page.waitForFunction(()=>inspectDrive().sceneState==='grid');
    const s=await page.evaluate(()=>inspectDrive());
    assert.equal(s.environment.weather,weather);assert.equal(s.environment.minute,1260);assert.equal(s.carId,car);assert.equal(s.paintHex,colors[j]);assert.equal(s.course,track);assert.equal(s.collisions,0);
    assert.equal(s.v,0);assert.equal(s.hud.time,0);assert.equal(s.hud.next,0);assert.equal(s.campus,true);
    await page.tap('#pause');await page.tap('#leave');
   }
   await page.tap('#free');await page.waitForFunction(()=>inspectDrive().seconds>0);
   await page.tap('#mapToggle');await page.locator('#places button').nth(5).tap();
   await page.waitForFunction(()=>inspectDrive().spot==='主图书馆');
   const s=await page.evaluate(()=>inspectDrive());assert.equal(s.carId,car);assert.equal(s.paintHex,colors[j]);
   await page.tap('#pause');await page.tap('#leave');
   console.log(car,weather,'PASS: five starting grids and free-drive teleport')
  }
  assert.deepEqual(errors,[])
 }finally{await browser.close()}
})().catch(e=>{console.error(e.stack.slice(0,650));process.exitCode=1})
