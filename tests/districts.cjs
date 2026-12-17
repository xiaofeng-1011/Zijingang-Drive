// Use a disposable offline page for physics probes. Never ship a pose setter.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os'),{pathToFileURL}=require('node:url');
async function run(){
 const browser=await chromium.launch({channel:'chrome',headless:true});
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'zjg-zone-')),tmp=path.join(dir,'local.html');
 try{
  const p=await browser.newPage({viewport:{width:960,height:600}}),errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  const base=fs.readFileSync(path.resolve(__dirname,'../Zijingang-Drive-23.html'),'utf8');
  fs.writeFileSync(tmp,base.replace('if(location.hash===\'#test\')window.inspectDrive',
   'window.testZone={campus,world:freeWorld,guard:freeGuard,Vehicle,H,sim,rig,pose,physicsStep,renderer,cam,scene,roads:data.atlas.roads};window.inspectDrive'));
  await p.context().setOffline(true);await p.goto(pathToFileURL(tmp).href+'#test');
  await p.waitForFunction(()=>!!window.testZone);await p.click('#free');
  await p.click('#mapToggle');await p.locator('#places button').nth(1).click();
  await p.waitForFunction(()=>inspectDrive().spot==='启真湖北岸');
  const report=await p.evaluate(()=>{
   const {campus,world,guard,Vehicle,H,roads}=testZone;
   const counts={},bad=[],bridges=new Set();
   for(const [index,[kind,width,points]] of roads.entries()){
    if(kind!=='road')continue;
    for(let j=1;j<points.length;j++){
     const [x,z]=points[j-1],[a,b]=points[j],n=Math.ceil(Math.hypot(a-x,b-z)*2);
     for(let t=0;t<n;t++){
      const u=x+(a-x)*t/n,v=z+(b-z)*t/n;
      if(!campus.isWet(u,v))continue;
      const type=campus.surface(u,v).type;
      counts[type]=(counts[type]||0)+1;bridges.add(index);
      if(world.campusWater(u,v)&&bad.length<8)bad.push([index,u,v])
     }
    }
   }
   const fixtures=[
    // Probe the new end post 5 m ahead. The original post stood in the carriageway.
    ['rail',195.86451,-320.37608,0],
    // Aim into the span, clear of the relocated lamp by the bridge entrance.
    ['rail',275.62,-332.15,Math.PI],
    ['building',527.71097,153.64767,Math.PI/2],
    ['tree',414.555,-343.095,0],
    ['lamp',274.668,516.464,0],
    ['hedge',156.49702,-341.08742,0],
    ['tree',-516.504,-192.74,Math.PI],
    ['building',-918.13033,-565.59925,0],
    ['lamp',-1326.895,90.296,0],
    ['tree',-908.902,447.334,0],
    ['hedge',-499.825,-158.61501,Math.PI],
    ['building',-852.03289,-425.13336,Math.PI]
   ];
   const check=(v,msg)=>{if(!v)throw Error(msg)};
   // Both directions through the former end post must now be clear.
   campus.update(196.519,-321.501,world,guard);
   for(const yaw of [1.766,1.766+Math.PI]){
    check(!world.overlap({x:196.519,z:-321.501,yaw}),'old post still blocks Yishan Road')
   }
   let collisions=0,blocked=0;
   for(const [kind,x,z,yaw] of fixtures){
    campus.update(x,z,world,guard);
    for(const speed of [33,-8]){
     const car=new Vehicle([x,0,z]);
     car.yaw=yaw+(speed<0?Math.PI:0);car.v=speed;
     world.reset(car);
     check(!world.overlap(car),'overlap at start '+x);
     for(let step=0;step<80&&!world.count;step++){
      car.step({});check(!world.resolve(car,H),'unexpected reset '+x);
      check(!world.overlap(car),'embedded after hit '+x)
     }
     check(world.lastHit?.kind===kind&&car.v*speed<0,'failed '+[x,z,speed,kind,world.lastHit?.kind,car.v]);
     collisions++
    }
    if(kind==='hedge'||kind==='rail')continue;
    const point={x,z},camera=(offset=0)=>({distance:7,x:x-Math.sin(yaw)*7+offset,y:2.4,z:z-Math.cos(yaw)*7+offset,yaw:yaw+Math.PI,fov:52,pitch:.14});
    guard.reset();
    const view=guard.adjust(point,.115,camera(),.016,1.6);
    check(view.blocked&&view.clearance<.95,'unblocked '+x);
    blocked++;
    const clear={x:0,z:0};
    for(let j=0;j<120;j++)guard.adjust(clear,0,{...camera(),x:0,z:7},1/60,1.6);
    check(guard.scale>.999,'camera did not recover '+x)
   }
   const {sim,physicsStep,rig,pose}=testZone;
   sim.x=232.6;sim.z=-105;sim.v=5;
   check(world.campusWater(sim.x,sim.z),'expected lake');
   campus.update(sim.x,sim.z,world,guard);world.reset(sim);rig.reset(sim);
   physicsStep(sim,H);pose(0);
   const recovered=inspectDrive();
   check(recovered.recovery==='water'&&recovered.x===194&&recovered.z===-318&&recovered.v===0,'lake reset');
   return {counts,bad,bridges:bridges.size,collisions,blocked,recovered:recovered.spot}
  });
  console.log(JSON.stringify(report));assert.deepEqual(errors,[]);
  assert.deepEqual(report.bad,[]);assert(report.bridges>=47&&report.counts.road>=2158);
  assert.equal(report.collisions,24);assert.equal(report.blocked,8);
  console.log('PASS: campus bridges, impacts in both directions, camera contraction and recovery, lake reset')
 }finally{await browser.close();if(fs.existsSync(tmp))fs.unlinkSync(tmp);fs.rmdirSync(dir)}
}
run().catch(e=>{console.error(e.stack.slice(0,700));process.exitCode=1})
