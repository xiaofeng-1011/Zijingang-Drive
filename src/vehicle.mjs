// Positions in metres. Left steering and positive yaw both turn towards -X.
export const H=1/120;
const limit=(n,a,b)=>Math.max(a,Math.min(b,n));
const damp=(v,to,rate,dt)=>v+(to-v)*(-Math.expm1(-rate*dt));
const approach=(v,to,d)=>v+limit(to-v,-d,d);
export class Vehicle {
 constructor(start){this.start=start;this.reset()}
 reset(){
  this.x=this.start[0];this.z=this.start[2];this.yaw=0;
  this.v=this.turn=this.omega=this.slip=this.steer=this.shift=this.roll=this.pitch=this.acc=0;
  this.grip=1;
  this.spins=[0,0,0,0];this.braking=false;this.drifting=false;this.time=0;
 }
 advance(dt,input,onStep,surface){
  this.acc+=limit(dt,0,.2);
  while(this.acc+1e-10>=H){this.step(input,surface);this.acc-=H;onStep?.(this,H)}
 }
 step({gas=false,brake=false,left=false,right=false,hand=false},surface=null){
  const dt=H,v0=this.v,s=Math.abs(v0),dir=Math.sign(v0),pedal=Number(gas)-Number(brake);
  const g=surface&&Number.isFinite(surface.grip)?limit(surface.grip,.4,1):1;
  const extraDrag=surface&&Number.isFinite(surface.drag)?Math.max(0,surface.drag):0;
  this.grip=g;
  const dry=g>=.999&&extraDrag===0;
  const oppose=pedal*dir<0,hold=gas&&brake;
  this.braking=hand||oppose||hold||this.shift>0;
  this.shift=Math.max(0,this.shift-dt);
  if(!pedal)this.shift=0;
  if(oppose||hold){
   this.v=approach(v0,0,dt*(dry?11.6:11.6*(.48+.52*g)));
   if(oppose&&this.v===0)this.shift=.32;
  }else if(pedal&&!this.shift&&(!hand||s>2)){
   const baseForce=pedal>0?7.4/(1+.002*s*s):4.2;
   const force=dry?baseForce:baseForce*(pedal>0?.64+.36*g:.72+.28*g);
   this.v+=pedal*force*dt;
  }
  const drag=.28+.00225*s*s+(hand?(dry?6.9:6.9*(.55+.45*g)):0)+Math.abs(this.slip)*(dry?4.5:4.5*(.5+.5*g))+extraDrag;
  this.v=limit(approach(this.v,0,dt*drag),-8,33);
  const a=(this.v-v0)/dt;
  // Rate-limited rack, speed-sensitive curvature and a separate yaw response.
  const u=Number(left)-Number(right);
  this.turn=approach(this.turn,u,dt*(u===0?6.5:u*this.turn<0?6:3.65));
  const slide=dry?0:(1-g)*limit((s-4.5)/14,0,1);
  const loose=limit((hand?limit((s-3)/6,0,1):0)+slide*.42,0,1);
  const lock=Math.atan(.7002/Math.sqrt(1+(s*s/46)**2));
  const steerScale=dry?1:.84+.16*g;
  this.steer=limit(this.turn*lock*steerScale*(1+.85*loose),-.61086,.61086);
  const demand=limit(this.v*Math.tan(this.steer)/2.65,-1.55,1.55);
  const yawRate=(loose?6.4:11)*(dry?1:.58+.42*g);
  this.omega=damp(this.omega,demand,yawRate,dt);
  if(!this.v)this.omega=0;
  // Velocity heading lags chassis heading as rear grip falls. Low speed uses rear-axle geometry.
  const grip=dry?(10.5-8.95*loose):Math.max(1.3,10.5*(.44+.56*g)-8.95*(.48+.52*g)*loose);
  this.slip=limit((this.slip+this.omega*dt)*Math.exp(-grip*dt),-.85,.85);
  if(Math.abs(this.v)<.5)this.slip=0;
  this.drifting=Math.abs(this.slip)>.19&&s>3;
  const arc=this.omega*dt,mid=this.yaw+arc*.5;
  const trackHeading=mid-this.slip+Math.atan(.5*Math.tan(this.steer))/(1+s*s/50);
  this.x-=Math.sin(trackHeading)*this.v*dt;this.z-=Math.cos(trackHeading)*this.v*dt;
  this.yaw+=arc;
  this.pitch=damp(this.pitch,limit(a*.0024,-.029,.02),8,dt);
  this.roll=damp(this.roll,limit(-this.omega*this.v*.0026,-.036,.036),8,dt);
  const spinBoost=dry||!gas?1:1+(1-g)*.35;
  for(let i=0;i<4;i++){
   const surfaceV=(this.v+this.omega*(i%2?.834:-.834))*(i<2?1/Math.cos(this.steer):1);
   if(i<2||!hand)this.spins[i]=(this.spins[i]-surfaceV*spinBoost*dt/.35)%(2*Math.PI);
  }
  this.time+=dt;
 }
}
