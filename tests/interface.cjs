// Exercise the shipped DOM, using a fresh browser profile for each verification.
const {chromium}=require('playwright'),assert=require('node:assert/strict')
const fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url')
const local=path.resolve(__dirname,'../Zijingang-Drive-23.html')
const url=process.env.DRIVE_WEB_URL||pathToFileURL(local).href
const review=path.resolve(__dirname,'../review')
;(async()=>{
 const b=await chromium.launch({channel:'chrome',headless:true})
 try{
  const errors=[]
  const p=await b.newPage({viewport:{width:1600,height:900}})
  if(!process.env.DRIVE_WEB_URL)await p.context().setOffline(true)
  p.setDefaultTimeout(18000)
  p.on('pageerror',e=>errors.push(e.message))
  await p.goto(url+'#test')
  await p.waitForFunction(()=>!!window.inspectDrive)
  const click=id=>p.click('#'+id)
  const shot=async name=>{
   if(!process.env.CAPTURE_UI)return
   fs.mkdirSync(review,{recursive:true})
   await p.mouse.move(2,190);await p.waitForTimeout(300)
   await p.screenshot({path:path.join(review,name+'.jpg'),quality:96})
  }
  const check=async(width,height)=>{
   await p.setViewportSize({width,height})
   const issues=await p.evaluate(()=>{
    const bad=[],visible=[...document.querySelectorAll('#home button, #home .showcar,#home .mast,#home h1,#home .place')].filter(e=>e.offsetWidth)
    visible.forEach((el,i)=>{
     const r=el.getBoundingClientRect(),id=el.id||el.className
     if(r.x<0||r.y<0||r.right>innerWidth+1||r.bottom>innerHeight+1||el.tagName==='BUTTON'&&el.scrollWidth>el.clientWidth+2)bad.push(id)
     for(const other of visible.slice(i+1)){
      const t=other.getBoundingClientRect()
      if(t.x<r.right-1&&t.y<r.bottom-1&&t.right>r.x+1&&t.bottom>r.y+1)bad.push([id,other.id||other.className])
     }
    })
    return bad
   })
   assert.deepEqual(issues,[],'home '+width+'x'+height+' '+JSON.stringify(issues))
  }
  const glass=async selector=>{
   const styles=await p.locator(selector).evaluateAll(els=>els.map(el=>getComputedStyle(el).backgroundImage))
   assert(styles.length&&styles.every(v=>v.includes('gradient')),selector+' '+JSON.stringify(styles))
  }
  assert.deepEqual(await p.locator('.homeActions button').evaluateAll(a=>a.map(e=>e.id)),['free','race','garageOpen','credits'])
  await glass('#free,#envOpen')
  await shot('menu')
  await p.hover('#race');assert(await p.isVisible('.trialLink .record'))
  await click('audioToggle');assert.equal(await p.getAttribute('#audioToggle','aria-pressed'),'false');await click('audioToggle')
  await click('credits');await click('resume')
  await click('envOpen')
  await glass('#envApply,#envDynamic,.envChoices button')
  await p.locator('#envTime').fill('1110');await p.click('[data-period="0"]')
  await shot('environment');await click('envApply')
  await click('garageOpen')
  await glass('#carList button,#useCar,#garageBack')
  await p.locator('#paints button').nth(7).click();await shot('garage');await click('useCar')
  assert.equal(await p.textContent('#paintLabel'),'珍珠白')
  await shot('dusk')
  for(const [w,h] of [[1366,768],[1024,768],[1180,820],[920,900],[812,375],[667,375],[568,320],[844,390],[768,1024],[320,568],[390,844],[1600,900]]){
   await check(w,h)
   if(w===844||w===390)await shot('home-'+w)
  }
  await click('garageOpen');await p.locator('#carList button').nth(1).click()
  await p.locator('#customPaint').fill('#00aec8');await click('useCar')
  assert.equal(await p.textContent('#homeModel'),'云驰 RS')
  assert.match(await p.textContent('#fleetPosition'),/^02\s+\/\s+03$/)
  assert.equal(await p.textContent('#paintLabel'),'#00AEC8')
  await click('garageOpen');await p.locator('#carList button').nth(2).click();await click('garageBack')
  assert.equal(await p.textContent('#homeModel'),'云驰 RS')
  await click('race');await glass('#courseList button,#launch');await shot('courses');await click('courseExit')
  await click('free');await p.waitForSelector('#pause')
  await glass('#camera,#pause,#envLive,#reset,#full,#info');await shot('drive')
  await click('mapToggle');await glass('#places button,#atlasField button,#atlasExit');await shot('atlas');await click('atlasExit')
  await click('pause');await glass('#pauseEnv,#beams,#qualitySelect,#resume,#restart,#leave')
  await p.locator('#panel').evaluate(el=>el.scrollTop=98)
  await shot('pause');await click('leave')
  await p.waitForSelector('#home')
  assert.deepEqual(errors,[])
  console.log('PASS: home at 12 sizes, paint and vehicle sync, record, gallery, environment, courses, HUD, map, pause and return')
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
