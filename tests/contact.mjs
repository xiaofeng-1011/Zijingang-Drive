import {strict as assert} from 'node:assert';
import {readFileSync} from 'node:fs';
import {Vehicle,H} from '../src/vehicle.mjs';
import {ContactWorld} from '../src/collision.mjs';
const geo=JSON.parse(readFileSync(new URL('../assets/colliders.json',import.meta.url)));
const world=new ContactWorld(geo);
assert.equal(geo.shapes.filter(r=>r[0]==='tree').length,392);
assert.equal(geo.shapes.filter(r=>r[0]==='lamp').length,58);
function make(x,z,yaw,v){
 const s=new Vehicle([x,0,z]);s.yaw=yaw;s.v=v;world.reset(s);
 assert.equal(world.overlap(s),null);return s
}
function tick(s,keys={}){
 s.step(keys);const action=world.resolve(s,H);
 assert(!world.overlap(s));assert(Number.isFinite(s.v));return action
}
for(const x of [-323.06,-256.94]){
 for(let i=0;i<730;i++){
  const z=761.45+i*.1;
  assert(!world.waterAt(x,z));
  assert(!world.overlap({x,z,yaw:0}))
 }
}
assert(world.waterAt(-290,803));assert(world.waterAt(-213,568));
assert(!world.waterAt(-324.56,826.6));
const tests=[
 ['rail',-323,788,Math.PI/2],['rail',-257,810,-Math.PI/2],['lamp',-323,817,-Math.PI/2],
 ['tree',-358.6723,695.4172,0],['gate',-319,717,0],['building',-412,627,0],
 ['base',-290,671,0],['hedge',-317.88,722,Math.PI]
];
for(const [kind,x,z,angle] of tests){
 for(const speed of [33,14,-8]){
  const s=make(x,z,angle+(speed<0?Math.PI:0),speed);
  for(let i=0;i<220&&!world.count;i++)assert(!tick(s));
  assert.equal(world.lastHit?.kind,kind);
  assert(Math.abs(s.v)<Math.abs(speed)*.22&&s.v*speed<0);
 }
}
for(const angle of [.06,.12,.25,.35,.58,.7]){
 const s=make(-326,820,angle,27);
 for(let i=0;i<180;i++){
  assert(!tick(s));assert(s.x> -328&&s.v>0)
 }
 assert.equal(world.lastHit.kind,'rail');assert(s.z<815&&s.v<27)
}
const against=make(-323,790,Math.PI/2,33);
for(let i=0;i<600;i++){tick(against,{gas:true});assert(against.x> -326.37)}
const before=against.x;
for(let i=0;i<120;i++)tick(against,{brake:true});
assert(against.x>before+1);
const river=make(-351,771,Math.PI,16);
let recovered=false;
for(let i=0;i<90;i++)if(tick(river)==='water'){recovered=true;break}
assert(recovered);
const edge=make(-303,895,Math.PI,18);
let bound=false;
for(let i=0;i<40;i++)if(tick(edge)==='edge'){bound=true;break}
assert(bound);
console.log('PASS: 1460 dry bridge samples, 24 impact runs incl reverse, 6 scrapes, sustained throttle, escape, water and bounds')
