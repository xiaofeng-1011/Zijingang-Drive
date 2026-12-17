import {strict as assert} from 'node:assert';
import {readFileSync} from 'node:fs';
import {SouthRun} from '../src/timing.mjs';
import {BestTime} from '../src/records.mjs';
const courses=JSON.parse(readFileSync(new URL('../assets/courses.json',import.meta.url)));
const scores=new Map(),storage=()=>({getItem:key=>scores.get(key),setItem:(key,v)=>scores.set(key,v)});
assert.equal(courses.length,5);
for(const course of courses){
 const run=new SouthRun(course);
 assert(run.total>6000&&run.checks.length>590);
 assert(run.segments.every(s=>s.len>.01));
 const frame=(d,v=12,w=0)=>{
  const q=run.at(d),beyond=Math.max(0,d-run.total);
  run.step({x:q.x+beyond*q.dx-w*q.dz,z:q.z+beyond*q.dz+w*q.dx,v,yaw:Math.atan2(-q.dx,-q.dz)},1/120)
 };
 frame(0);assert.equal(run.next,0);assert.equal(run.percent(),0);
 frame(0,-5);assert(run.wrong);
 frame(55);assert(run.stray);assert.equal(run.next,0);
 frame(run.total+.1);assert.notEqual(run.phase,'done');
 run.reset();
 for(let d=0;d<run.total-.1;d+=.2)frame(d);
 assert.equal(run.next,run.checks.length);assert.notEqual(run.phase,'done');
 frame(run.total+.35,10,course.width/2+1);assert.notEqual(run.phase,'done');
 frame(run.total-.35,-4);frame(run.total+.35,-4);assert.notEqual(run.phase,'done');
 frame(run.total-.35);frame(run.total+.35);assert.equal(run.phase,'done');assert.equal(run.percent(),100);
 const record=new BestTime(storage,course.id);assert.equal(record.value,null);record.finish(run.time);
 assert.equal(new BestTime(storage,course.id).value,record.value);
 run.reset();assert.equal(run.time,0);assert.equal(run.next,0);
 console.log(course.id,Math.round(run.total),run.checks.length)
}
assert.equal(scores.size,5);assert.equal(new BestTime(storage).value,null);
console.log('PASS: forward finishes, loops, skipped gates, wrong way, lateral misses, reset, isolated records')
