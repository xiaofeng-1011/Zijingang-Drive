import {strict as assert} from 'node:assert';
import {Vehicle,H} from '../src/vehicle.mjs';
import {ChaseCamera} from '../src/camera.mjs';
const origin=[-324.56,.181,826.60];
function check(fps){
 const s=new Vehicle(origin),rig=new ChaseCamera(s),seq=[];
 const step=(s,h)=>rig.step(s,h);
 const frame=()=>rig.frame(rig.sample(s.acc/H),.181,1/fps,16/9);
 const input=[{gas:true},{gas:true},{gas:true,left:true},{hand:true,left:true},{brake:true},{brake:true},{brake:true},{gas:true,right:true}];
 let last=frame(),maxYaw=0;
 for(const [j,inputState] of input.entries()){
  if(j===4)rig.select(1);
  if(j===5)rig.select(2);
  if(j===6)rig.select(0);
  for(let i=0;i<fps;i++){
   s.advance(1/fps,inputState,step);
   let f=frame();
   assert(Object.values(f).every(Number.isFinite));
   assert(f.fov>=52&&f.fov<73&&Math.abs(f.offset)<=.455);
   if(f.distance>-0.4&&f.distance<2.3)assert(f.y-.181>1.43);
   maxYaw=Math.max(maxYaw,Math.abs(f.yaw-last.yaw));last=f
  }
  seq.push(last)
 }
 assert(maxYaw<.25);
 s.reset();rig.reset(s);assert.equal(frame().offset,0);assert.equal(frame().fov,52);
 return seq
}
const ref=check(60);
for(const fps of [20,30,75,120,144]){
 const seq=check(fps);
 seq.forEach((s,j)=>Object.keys(s).forEach(k=>assert(Math.abs(s[k]-ref[j][k])<1e-8,k)))
}
const s=new Vehicle(origin);s.yaw=Math.PI-.001;const rig=new ChaseCamera(s);
s.yaw=-Math.PI+.001;rig.step(s,H);
assert(Math.abs(rig.curr.yaw-Math.PI)<.002);
const first=rig.frame(rig.curr,.115,H,1.6),second=rig.frame(rig.curr,.181,H,1.6);
assert(second.y>first.y&&second.y-first.y<.013);
console.log('PASS: camera continuity, frame cadence, mode transitions, reset, heading wrap, ground filter');
