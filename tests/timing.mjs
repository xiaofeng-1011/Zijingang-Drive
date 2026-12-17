import {strict as assert} from 'node:assert';
import {readFileSync} from 'node:fs';
import {SouthRun,formatTime} from '../src/timing.mjs';
const route=JSON.parse(readFileSync(new URL('../assets/gate-route.json',import.meta.url))).gateTest;
const run=new SouthRun(route),h=1/120;
const step=(d,v=10)=>{let q=run.at(d);run.step({...q,yaw:Math.atan2(-q.dx,-q.dz),v},h)};
assert.equal(run.checks.length,48);
assert(Math.abs(run.total-489.458)<.002);
assert.equal(formatTime(60.023),'01:00.02');
for(let i=0;i<240;i++)step(0,0);
assert.equal(run.time,0);assert.equal(run.gear,'N');
for(let i=0;i<240;i++)step(i*.1);
const prior=run.percent();step(22,-4);assert(run.wrong);assert.equal(run.gear,'R');
const last=run.distance;
step(430);assert(run.stray);assert.equal(run.distance,last);
assert(run.guidance({x:-256,z:775,yaw:0}).target);
step(run.total);assert.notEqual(run.phase,'done');assert(run.percent()<=prior);
run.reset();const gears=new Set();
for(let i=0;i<1500;i++){
 const v=Math.min(33,i/40);step(i*.1,v);gears.add(run.gear);
 assert(run.rpm>=900&&run.rpm<=8000)
}
assert.deepEqual([...gears],['N','1','2','3','4','5']);
for(let d=150;d<run.total;d+=.2)step(d);
assert.equal(run.next,48);assert(run.percent()<100);
step(run.total);assert.equal(run.phase,'done');assert.equal(run.percent(),100);
const finish=run.time;
for(let i=0;i<60;i++)step(0);
assert.equal(run.time,finish);run.reset();
assert(run.phase==='ready'&&run.percent()===0&&run.time===0&&run.rpm===900);
console.log('PASS: start, 48 ordered checks, missed gate, reverse, 5 simulated gears, finish and restart');
