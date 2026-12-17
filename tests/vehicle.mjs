import {Vehicle,H} from '../src/vehicle.mjs';
import {strict as assert} from 'node:assert';
import {readFileSync} from 'node:fs';
import controller from './controller.cjs';
const route=JSON.parse(readFileSync(new URL('../assets/gate-route.json',import.meta.url),'utf8')).gateTest.xyz;
const start=[-324.56,.181,826.6],run=(v,t,input,fps=60)=>{for(let i=0;i<Math.round(t*fps);i++)v.advance(1/fps,input)};
function cadence(fps){
 const sim=new Vehicle(start);
 run(sim,3,{gas:true},fps);run(sim,1,{right:true},fps);run(sim,1,{left:true},fps);
 return [sim.x,sim.z,sim.yaw,sim.v]
}
for(const fps of [20,30,75,120,144])assert.deepEqual(cadence(fps),cadence(60));
const s=new Vehicle(start);
run(s,2,{left:true});assert.equal(s.yaw,0);assert(s.steer>0.6&&s.steer<=35*Math.PI/180);
s.reset();run(s,4,{gas:true});const speed=s.v;run(s,1,{});assert(s.v>0&&s.v<speed);
run(s,.5,{left:true,gas:true});assert(s.steer<.1&&s.yaw>0);const spin=s.spins.slice();
run(s,.5,{left:true,hand:true});assert.deepEqual(s.spins.slice(2),spin.slice(2));assert(s.drifting);
run(s,1,{});assert(Math.abs(s.slip)<.002&&!s.drifting);
while(s.v>0)s.step({brake:true});
assert.equal(s.v,0);run(s,.25,{brake:true});assert.equal(s.v,0);
run(s,3,{brake:true});assert.equal(s.v,-8);const heading=s.yaw;
run(s,.5,{left:true});assert(s.yaw<heading);
s.reset();assert.deepEqual(s,new Vehicle(start));
let drive=controller(route),maxError=0,done=false;
for(let i=0;i<1200;i++){
 const keys=drive(s);if(keys.done){done=true;break}
 maxError=Math.max(maxError,keys.deviation);s.advance(H*6,keys)
}
console.log('Route',s.time,s.x,s.z,'peak distance to reference points (m)',maxError);
assert(done&&maxError<2);
console.log('PASS');
