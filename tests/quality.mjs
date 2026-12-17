import assert from 'node:assert/strict';
import {QualityManager,QUALITY_TIERS,detectTier} from '../src/quality.mjs';

// 1. Hardware auto-detection.
assert.equal(detectTier({mobile:false,cores:8}),'high');
assert.equal(detectTier({mobile:false,cores:2}),'medium');
assert.equal(detectTier({mobile:true,memory:8,cores:8}),'medium');
assert.equal(detectTier({mobile:true,memory:2,cores:4}),'low');

// 2. Storage persistence & fallback.
let raw='{bad json';
const store={getItem(){return raw},setItem(k,v){assert.equal(k,'zijingang.quality.v1');raw=v}};
const q=new QualityManager(()=>store,{mobile:false,cores:8});
assert.equal(q.preset,'auto');assert.equal(q.tier,'high');
q.setPreset('low');
assert.equal(q.preset,'low');assert.equal(q.tier,'low');
assert.equal(q.config().mirrorWidth,0);
assert.equal(q.config().shadowSize,1024);
const reloaded=new QualityManager(()=>store,{mobile:false,cores:8});
assert.equal(reloaded.preset,'low');assert.equal(reloaded.tier,'low');

// Disabled storage fallback.
const noStore=new QualityManager(()=>{throw Error('blocked')},{mobile:true,memory:4,cores:4});
assert.equal(noStore.local,false);
noStore.setPreset('high');
assert.equal(noStore.local,false);
assert.equal(noStore.tier,'high');
assert(noStore.config().shadowSize<=2048,'mobile caps high shadow map');
assert(noStore.config().mirrorWidth<=480,'mobile caps high reflection RT');

// 3. Adaptive FPS scaling only in auto mode.
const autoQ=new QualityManager(()=>store,{mobile:false,cores:8});
autoQ.setPreset('auto');
assert.equal(autoQ.tier,'high');
// Simulate 25 FPS (0.04s per frame) over > 2.5s windows.
for(let w=0;w<4;w++){
 for(let f=0;f<70;f++)autoQ.adapt(.04);
}
assert(autoQ.scale<1||autoQ.tier!=='high','low FPS should reduce scale or step tier down');

// Manual tier ignores adapt().
const manualQ=new QualityManager(()=>store,{mobile:false,cores:8});
manualQ.setPreset('medium');
for(let f=0;f<200;f++)assert.equal(manualQ.adapt(.04),false);
assert.equal(manualQ.tier,'medium');assert.equal(manualQ.scale,1);
assert.equal(Object.keys(QUALITY_TIERS).length,3);
console.log('PASS: hardware detection, persistence, mobile caps, storage fallback, adaptive scaling');
