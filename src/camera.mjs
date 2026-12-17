// Chassis and camera use the same 120 Hz clock. Rendering interpolates the last two samples.
export const views=[
 {name:'追车', distance:6.65, height:2.18, pitch:.137, fov:52, chase:1, gain:1},
 {name:'高位', distance:8.65, height:4.30, pitch:.307, fov:54, chase:1, gain:.75},
 {name:'引擎盖', distance:-.94, height:1.225, pitch:.082, fov:62, chase:0, gain:.55}
];
const sat=(v,n=1)=>Math.min(n,Math.max(-n,v));
const lerp=(a,b,k)=>a+(b-a)*k;
function ease(k){k=Math.max(0,Math.min(1,k));return k*k*(3-2*k)}
const follow=(x,y,k,dt)=>lerp(x,y,-Math.expm1(-dt*k));
const wrap=x=>Math.atan2(Math.sin(x),Math.cos(x));
const endpoint=v=>Object.fromEntries(Object.entries(v).filter(([k])=>k!=='name'));
const mixView=(a,b,k)=>Object.fromEntries(Object.keys(a).map(key=>[key,lerp(a[key],b[key],k)]));
const snapshot=s=>({x:s.x,z:s.z,yaw:s.yaw,rush:0,load:0,lag:0,slide:0,bend:0});
export class ChaseCamera {
 constructor(s){
  this.index=0;this.stable=false;this.reset(s)
 }
 reset(s){
  this.prev=this.curr=snapshot(s);
  this.previousSpeed=s.v;this.ground=null;
  this.base=endpoint(views[this.index]);this.transition=1;
  this.motion=this.stable?0:1;
 }
 preset(){
  if(this.transition===1)return this.base;
  return mixView(this.base,views[this.index],ease(this.transition))
 }
 select(i){
  if(i===this.index||!views[i])return;
  this.base=this.preset();this.index=i;this.transition=0
 }
 step(s,dt){
  this.prev=this.curr;
  const a=this.prev,delta=wrap(s.yaw-a.yaw);
  const accel=sat((s.v-this.previousSpeed)/(dt*9.5));
  this.previousSpeed=s.v;
  // Track unwrapped heading error, even when heading crosses +/- pi.
  const lag=sat((a.lag+delta)*Math.exp(-8.6*dt),.18);
  const side=sat(s.slip*.53,.315)*ease(Math.abs(s.v)/6);
  this.curr={
   x:s.x,z:s.z,yaw:a.yaw+delta,lag,
   rush:follow(a.rush,ease((Math.max(0,s.v)-4)/28),4.1,dt),
   load:follow(a.load,accel,8,dt),
   slide:follow(a.slide,side,10.8,dt),
   bend:follow(a.bend,sat(s.omega/1.25),9,dt)
  };
  this.motion=follow(this.motion,this.stable?0:1,10,dt);
  if(this.transition<1){
   this.transition=Math.min(1,this.transition+dt/.48);
   if(this.transition===1)this.base=endpoint(views[this.index])
  }
 }
 sample(alpha){
  const p={},k=Math.max(0,Math.min(1,alpha));
  for(const key in this.curr)p[key]=lerp(this.prev[key],this.curr[key],k);
  return p
 }
 frame(p,roadY,dt,aspect){
  const m=this.preset(),chase=m.chase,fx=m.gain*this.motion;
  const narrow=Math.max(0,Math.min(1,(1.1-aspect)/.7));
  const rush=p.rush*fx,load=p.load*fx;
  // Swing outside the turn; retain the car near the optical centre and leave space toward the apex.
  const offset=sat((p.lag+p.slide)*fx*chase,.455);
  const orbit=p.yaw-offset;
  const lead=(.043*p.bend+.11*p.slide)*fx*chase;
  const pan=-p.slide*.88*fx*chase;
  const distance=m.distance+chase*(narrow*1.05+.54*rush+.31*load);
  // This arch keeps the lens above the roof while moving between chase and bonnet.
  const lift=4*chase*(1-chase)*.82;
  const height=m.height+lift+chase*(.24*rush-.082*load);
  this.ground=this.ground==null?roadY:follow(this.ground,roadY,17,Math.max(0,dt));
  const pitch=m.pitch+chase*(.012*rush-.012*load)-.007*load*(1-chase);
  const fov=m.fov+(84-m.fov)*narrow+9.5*rush*(1-.5*narrow);
  return {
   x:p.x+Math.sin(orbit)*distance+Math.cos(orbit)*pan,
   y:this.ground+height,z:p.z+Math.cos(orbit)*distance-Math.sin(orbit)*pan,
   yaw:orbit+lead+Math.atan2(pan,Math.max(3,distance)),pitch:-pitch,roll:0,
   fov,offset,pan,distance,load,rush,view:this.index,chase
  }
 }
}
