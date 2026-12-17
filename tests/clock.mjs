import assert from 'node:assert/strict';
import {CampusClock,ENV_DEFAULTS,envTimeText,solarVector} from '../src/clock.mjs';
let value='{oops';
const storage={getItem(){return value},setItem(key,v){assert.equal(key,'zijingang.environment.v1');value=v}};
const instance=()=>new CampusClock(()=>storage);
const clock=instance();
assert.deepEqual(clock.live,ENV_DEFAULTS);
assert.equal(envTimeText(0),'00:00');
assert.equal(envTimeText(1439.97),'23:59');
for(const period of [12,24,60]){
 clock.apply({period,minute:1439,cloudy:true});
 clock.advance(period/24);
 assert.equal(clock.live.minute,0);
 clock.advance(60*period*3+period*15);
 assert.equal(clock.live.minute,360);
 assert.equal(instance().live.minute,1439);
 clock.begin();assert.equal(clock.live.minute,1439)
}
clock.apply({period:0,minute:345,cloudy:false});
clock.advance(1e7);
assert.equal(clock.live.minute,345);
value='{"period":13,"minute":-1,"cloudy":"yes"}';
assert.deepEqual(instance().live,ENV_DEFAULTS);
const temp=new CampusClock(()=>{throw Error('no storage')});
temp.apply({period:24,minute:100,cloudy:true});temp.advance(10);
assert(!temp.local&&temp.live.minute===110&&temp.live.cloudy);
assert(solarVector(360)[0]>.99&&solarVector(1080)[0]<-.99);
assert(solarVector(720)[1]>.86&&solarVector(0)[1]<-.86);
for(let t=0;t<1440;t++){
 const a=solarVector(t),b=solarVector((t+1)%1440);
 assert(Math.abs(Math.hypot(...a)-1)<1e-9);
 assert(Math.hypot(...a.map((v,i)=>v-b[i]))<.005)
}
console.log('PASS: all rates, fixed and midnight rollover, malformed and disabled storage, solar continuity')
