const {chromium}=require("playwright"),fs=require("node:fs"),path=require("node:path"),os=require("node:os")
const {pathToFileURL}=require("node:url"),assert=require("node:assert/strict")
const changes=require('../audit/changes.json')
;(async()=>{
const browser=await chromium.launch({channel:'chrome',headless:true})
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'zjg-road-')),file=path.join(tmp,'test.html')
try{
 const html=fs.readFileSync(path.resolve(__dirname,'../Zijingang-Drive-23.html'),'utf8')
 fs.writeFileSync(file,html.replace("if(location.hash==='#test')window.inspectDrive","window.checkZone={campus,world:freeWorld,guard:freeGuard,Vehicle,H,ground};window.inspectDrive"))
 const p=await browser.newPage({viewport:{width:960,height:600}})
 await p.context().setOffline(true); await p.goto(pathToFileURL(file).href+'#test')
 await p.waitForFunction(()=>!!window.checkZone);await p.click('#free');await p.waitForFunction(()=>inspectDrive().seconds>0)
 const result=await p.evaluate(changes=>{
  const {campus,world,guard,Vehicle,H,ground}=checkZone
  const probes=[
   [-1396,66.4,0,1,8],[-1396,66.4,1,0,10],[-575.969,-220.191,.905,-.426,6],
   [-575.247,-214.971,1,.019,6],[-738.7,495,-.939,-.343,6],
   [196.519,-321.501,1,-.195,7],[57,520,1,-.002,18],[-1305,486.6,1,.01,11],
   [-510.4,-152,0,1,18],[-489.3,-152,0,1,18],[198,-337,.16,1,10],[141.7,-328,.15,1,10],
   [15.5,-50.54,1,-.01,10],[-202.2,-135.48,.078,1,11],[-236.2,-444.2,.175,1,11]]
  let hits=[],count=0
  for(const [x,z,dx,dz,len] of probes){
   for(const sign of [1,-1]){
    const ax=sign*dx/Math.hypot(dx,dz),az=sign*dz/Math.hypot(dx,dz)
    const car=new Vehicle([x-len*ax,0,z-len*az])
    car.yaw=Math.atan2(-ax,-az);car.v=13
    campus.update(car.x,car.z,world,guard);world.reset(car)
    for(let j=0;j<650;j++){
     campus.update(car.x,car.z,world,guard)
     car.step({});const event=world.resolve(car,H)
     if(event||world.count||world.overlap(car)){hits.push([x,z,sign,event,world.lastHit?.kind,car.x,car.z]);break}
     if((car.x-x)*ax+(car.z-z)*az>=len){count++;break}
    }
   }
  }
  return {count,hits,expected:probes.length*2}
 },changes)
 console.log(result)
 assert.equal(result.count,result.expected)
}finally{await browser.close();fs.unlinkSync(file);fs.rmdirSync(tmp)}
})().catch(e=>{console.error(e.message);process.exitCode=1})
