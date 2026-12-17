import {Vehicle} from '../src/vehicle.mjs';
import {SouthRun} from '../src/timing.mjs';
import {readFileSync} from 'node:fs';
import pilot from './pilot.cjs';
for(const c of JSON.parse(readFileSync('assets/courses.json'))){
 const s=new Vehicle(c.xyz[0]),r=new SouthRun(c),a=r.at(0),drive=pilot(r.guideLine.map(p=>[p.x,0,p.z]));
 s.yaw=Math.atan2(-a.dx,-a.dz);
 let errors=[],mx=0;
 while(r.phase!=='done' && s.time<1900){
  const keys=drive(s);
  if(keys.deviation>1.8){
   let p=errors.at(-1);
   if(!p||r.distance-p[0]>18)errors.push(p=[Math.round(r.distance),0]);
   p[1]=Math.max(p[1],+keys.deviation.toFixed(2))
  }
  mx=Math.max(mx,keys.deviation);
  s.advance(.05,keys,(p,h)=>r.step(p,h));
  if(r.stray||r.wrong||keys.deviation>5){console.log('error',r.distance,r.next,r.stray,r.wrong,s.x,s.z,s.v);break}
 }
 if(r.phase!=='done'||r.next!==r.checks.length||mx>=2)throw Error(c.id+' did not finish cleanly');
 console.log(c.name,r.phase,r.next,Math.round(s.time),mx,JSON.stringify(errors).slice(0,500))
}
