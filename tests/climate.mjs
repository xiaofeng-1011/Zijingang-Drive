import assert from 'node:assert/strict';
import {ClimateModel,WEATHER_CYCLE,computeSurfacePhysics} from '../src/climate.mjs';
import {Vehicle,H} from '../src/vehicle.mjs';

// 1. Smooth weather transitions (no instant pop).
const c=new ClimateModel();
c.snap('sunny',.7);
assert.equal(c.state.rain,0);assert.equal(c.state.wetness,0);
const settings={weather:'rain',cloudy:true,dynamic:false};
c.step(1.5,settings,.5,false);
assert(c.state.rain>0&&c.state.rain<1,'rain should transition smoothly: '+c.state.rain);
assert(c.state.cloud>0.5,'clouds build before peak rain');
assert(c.state.wetness>0&&c.state.wetness<1,'wetness accumulates gradually');

// Finish rain buildup.
c.step(10,settings,.5,false);
assert.equal(c.state.rain,1);
assert.equal(c.state.wetness,1);
assert(c.state.puddle>.8);

// 2. Evaporation speed: sunny noon dries faster than midnight.
const dayDry=new ClimateModel(),nightDry=new ClimateModel();
dayDry.snap('rain',.85);nightDry.snap('rain',-.85);
dayDry.step(8,{weather:'sunny',cloudy:false,dynamic:false},.85,false);
nightDry.step(8,{weather:'sunny',cloudy:false,dynamic:false},-.85,false);
assert(dayDry.state.wetness<nightDry.state.wetness,'daytime sun dries road faster than night');

// 3. Snow accumulation and snow melting generating meltwater, then drying.
const melt=new ClimateModel();
melt.snap('snow',.6);
assert.equal(melt.state.snowCover,1);
assert.equal(melt.state.wetness,0);
melt.step(5,{weather:'sunny',cloudy:false,dynamic:false},.75,false);
assert(melt.state.snowCover<1&&melt.state.snowCover>0,'snow melts progressively');
assert(melt.state.meltRate>0,'active meltRate while snow is melting');
assert(melt.state.wetness>0,'melting snow generates wet road meltwater');
melt.step(40,{weather:'sunny',cloudy:false,dynamic:false},.75,false);
assert.equal(melt.state.snowCover,0);
assert.equal(melt.state.meltRate,0);
assert.equal(melt.state.wetness,0);

// 4. Dynamic weather cycling vs fixed weather.
const dyn=new ClimateModel();
dyn.snap('sunny',.5);
const dynSet={weather:'sunny',cloudy:false,dynamic:true};
const seen=new Set([dynSet.weather]);
for(let i=0;i<6;i++){
 dyn.step(49,dynSet,.5,false);
 seen.add(dynSet.weather);
}
assert(seen.size>=3,'dynamic weather cycles through multiple states: '+[...seen]);
const fixedSet={weather:'sunny',cloudy:false,dynamic:false};
dyn.snap('sunny',.5);
dyn.step(120,fixedSet,.5,false);
assert.equal(fixedSet.weather,'sunny');

// 5. Surface grip physics & vehicle braking/drift coupling.
const dryPhys=computeSurfacePhysics({wetness:0,snowCover:0,meltRate:0},'road',false);
const wetPhys=computeSurfacePhysics({wetness:1,snowCover:0,meltRate:0},'road',false);
const snowPhys=computeSurfacePhysics({wetness:0,snowCover:1,meltRate:0},'road',false);
const slushPhys=computeSurfacePhysics({wetness:.7,snowCover:.7,meltRate:.6},'road',false);
const shelterPhys=computeSurfacePhysics({wetness:1,snowCover:0,meltRate:0},'road',true);
const grassPhys=computeSurfacePhysics({wetness:0,snowCover:0,meltRate:0},'lawn',false);
assert.equal(dryPhys.grip,1);
assert(wetPhys.grip<dryPhys.grip&&snowPhys.grip<wetPhys.grip&&slushPhys.grip<wetPhys.grip);
assert(shelterPhys.grip>wetPhys.grip,'South Gate shelter retains higher grip');
assert(grassPhys.grip<dryPhys.grip&&grassPhys.drag>0,'off-road grass lowers grip and adds drag');

function brakeDistance(surface){
 const v=new Vehicle([0,0,0]);
 for(let i=0;i<360;i++)v.advance(H,{gas:true},null,dryPhys);
 const x0=v.z;
 for(let i=0;i<600&&v.v>0;i++)v.advance(H,{brake:true},null,surface);
 return Math.abs(v.z-x0);
}
const dDry=brakeDistance(dryPhys),dWet=brakeDistance(wetPhys),dSnow=brakeDistance(snowPhys);
assert(dDry<dWet&&dWet<dSnow,`braking distance should grow as grip falls: ${dDry} < ${dWet} < ${dSnow}`);

// Exact v20 parity when dry (surface=null vs dryPhys).
const a=new Vehicle([0,0,0]),b=new Vehicle([0,0,0]);
for(let i=0;i<240;i++){
 const inp={gas:i<160,left:i>80&&i<140,hand:i>=140&&i<170};
 a.advance(H,inp);
 b.advance(H,inp,null,dryPhys);
}
assert.equal(a.x,b.x);assert.equal(a.z,b.z);assert.equal(a.yaw,b.yaw);

// Higher lateral slip on wet/snow turn.
function cornerSlip(surface){
 const v=new Vehicle([0,0,0]);
 for(let i=0;i<240;i++)v.advance(H,{gas:true},null,dryPhys);
 let peakSlip=0;
 for(let i=0;i<120;i++){v.advance(H,{gas:true,left:true},null,surface);peakSlip=Math.max(peakSlip,Math.abs(v.slip))}
 return peakSlip;
}
assert(cornerSlip(snowPhys)>cornerSlip(dryPhys),'low grip cornering increases slip');
assert(WEATHER_CYCLE.includes('rain')&&WEATHER_CYCLE.includes('snow'));
console.log('PASS: smooth transitions, evaporation, snow meltwater, dynamic cycle, grip braking & cornering');
