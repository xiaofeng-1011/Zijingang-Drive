import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {SouthRun} from '../src/timing.mjs';
const reviewed=JSON.parse(readFileSync('tracks.json','utf8'));
const courses=JSON.parse(readFileSync('assets/courses.json','utf8'));
let rounded=0,crossings=0;
for(const [i,c] of courses.entries()){
 const run=new SouthRun(c);
 assert.deepEqual(c.xyz.map(([x,,z])=>[x,z]),reviewed[i].pts);
 const seen=new Set();
 for(const s of run.segments){
  const key=JSON.stringify(s.a);
  if(seen.has(key)){
   crossings++;
   run.reset();
   run.next=Math.floor(s.at/10);
   assert(Math.abs(run.nearest(s.a).along-s.at)<.01)
  }
  seen.add(key)
 }
 for(const [i,s] of run.segments.entries()){
  if(!i)continue;
  const u=run.segments[i-1];
  if(s.dx*u.dx+s.dz*u.dz>-.56)continue;
  rounded++;
  for(let d=s.at-12;d<=s.at+12;d+=.1){
   const p=run.guideAt(d);
   run.next=Math.floor(d/10);
   const hit=run.nearest(p);
   assert(Math.abs(hit.along-d)<.001);
   assert(hit.distance<.001)
  }
 }
}
assert(rounded>=2&&crossings>=2);
console.log('PASS: reviewed coordinates, hairpins',rounded,'repeated vertices',crossings)
