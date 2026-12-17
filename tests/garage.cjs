const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path'),{pathToFileURL}=require('node:url');
(async()=>{
 const b=await chromium.launch({channel:'chrome',headless:true});
 try{
  const p=await b.newPage({viewport:{width:1220,height:750}}),errors=[];
  p.on('pageerror',e=>{errors.push(e.message);console.log(e.message.slice(0,300))});
  p.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,300))});
  const state=()=>p.evaluate(()=>inspectDrive());
  const shot=async name=>{if(process.env.CAPTURE){await p.waitForTimeout(180);await p.screenshot({path:name+'.png'})}};
  await p.context().setOffline(true);
  const url=pathToFileURL(path.resolve(__dirname,'../Zijingang-Drive-23.html')).href+'#test';
  const ready=async()=>{
   await p.waitForFunction(()=>window.inspectDrive||document.querySelector('#status').textContent.includes('失败'));
   if(!await p.evaluate(()=>!!window.inspectDrive))throw Error(await p.innerText('#status'))
  };
  await p.goto(url);await ready();await shot('homepage');
  const model=i=>p.locator('#carList button').nth(i).click(),color=i=>p.locator('#paints button').nth(i).click();
  const active=async(id,hex)=>{
   const s=await state();assert.equal(s.carId,id);assert.equal(s.carColor,hex);assert.equal(s.paintHex,hex);assert.equal(s.wheels.length,4)
  };
  await active('qixia','#ed5308');await p.keyboard.press('g');await shot('GT');
  assert.equal(await p.locator('#paints button').count(),9);
  const chips=await p.locator('#paints button i').evaluateAll(nodes=>nodes.map(n=>[n.clientWidth,getComputedStyle(n).backgroundColor]));
  assert.equal(new Set(chips.map(([w,c])=>c)).size,9);assert(chips.every(([w])=>w>20));
  await model(1);await shot('RS');
  await p.click('#orbitLeft');await p.click('#orbitLeft');await p.click('#orbitLeft');await shot('RSrear');
  await model(2);await shot('STrear');await p.click('#orbitRight');await p.click('#orbitRight');await p.click('#orbitRight');await shot('ST');
  await color(7);await p.keyboard.press('Escape');await active('qixia','#ed5308');
  await p.click('#garageOpen');await model(2);assert.equal(await p.inputValue('#customPaint'),'#16816e');
  for(const [width,height] of [[390,844],[844,390],[320,640],[568,320],[820,1024],[1024,768],[1280,720]]){
   await p.setViewportSize({width,height});await p.waitForTimeout(160);await shot('garage'+width);
   const layout=await p.evaluate(()=>{
    const r=id=>document.querySelector(id).getBoundingClientRect();
    const side=document.querySelector('#garageSide');
    return [innerWidth,side.scrollWidth-side.clientWidth,side.scrollHeight-side.clientHeight,r('#useCar').bottom,innerHeight]
   });console.log(layout);assert(layout[1]<=1);assert(layout[3]<=height+1)
  }
  await color(6);await p.click('#factoryPaint');assert.equal(await p.inputValue('#customPaint'),'#16816e');
  await p.locator('#customPaint').fill('#35abc9');await model(1);await color(2);await p.click('#useCar');await active('yunchi','#ffbf15');
  await p.reload();await ready();await active('yunchi','#ffbf15');await shot('homeRS');
  await p.click('#free');await p.keyboard.down('w');await p.waitForFunction(()=>inspectDrive().v>6);await p.keyboard.up('w');
  await active('yunchi','#ffbf15');await shot('driveRS');
  await p.keyboard.down('s');await p.waitForFunction(()=>inspectDrive().tail>4);await p.keyboard.up('s');
  await p.keyboard.press('r');await active('yunchi','#ffbf15');await p.click('#pause');await p.click('#leave');
  await p.click('#garageOpen');await model(2);assert.equal(await p.inputValue('#customPaint'),'#35abc9');await p.click('#useCar');
  await active('wangshu','#35abc9');await p.click('#race');await p.locator('#courseList button').nth(4).click();await p.click('#launch');
  await p.keyboard.down('w');await p.waitForFunction(()=>inspectDrive().v>4);await p.keyboard.up('w');await shot('driveST');
  await active('wangshu','#35abc9');assert.equal((await state()).course,'v23-endurance');
  await p.click('#pause');await p.click('#restart');await active('wangshu','#35abc9');
  await p.click('#pause');await p.click('#leave');await p.click('#garageOpen');await model(0);await color(4);await p.click('#useCar');
  await active('qixia','#24c6e4');await p.click('#garageOpen');await model(2);await p.click('#garageBack');await active('qixia','#24c6e4');
  await p.evaluate(()=>{Storage.prototype.setItem=()=>{throw new Error('storage not available')}});
  await p.click('#garageOpen');await model(1);await p.click('#useCar');await active('yunchi','#ffbf15');
  assert(await p.isVisible('#garageNotice'));assert.deepEqual(errors,[]);
  console.log('PASS: 3 cars, preview, cancel, factory color, custom paint, persistence, brakes, free and timed driving, restart, 7 viewports')
 }finally{await b.close()}
})().catch(e=>{console.error(e.stack.slice(0,700));process.exitCode=1})
