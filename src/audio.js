// Synthesis runs entirely in the audio graph, after a user gesture.
class MotorSound {
 constructor(){
  this.ctx=null;this.enabled=true;this.volume=.48;this.active=false;
  this.metrics={beeps:0,impacts:0,finishes:0}
 }
 open(){
  if(!this.enabled)return;
  try{
   if(!this.ctx)this.build();
   if(this.ctx.state==='suspended')this.ctx.resume().catch(()=>{});
   this.level()
  }catch{this.enabled=false;this.ctx=null}
 }
 build(){
  const c=this.ctx=new AudioContext();
  this.master=c.createGain();this.master.gain.value=0;
  this.meter=c.createAnalyser();this.meter.fftSize=512;
  this.master.connect(this.meter).connect(c.destination);
  this.vehicle=c.createGain();this.vehicle.gain.value=0;this.vehicle.connect(this.master);
  const osc=(wave,gain)=>{
   const o=c.createOscillator(),g=c.createGain();o.type=wave;o.frequency.value=60;g.gain.value=gain;
   o.connect(g).connect(this.vehicle);o.start();return o
  };
  this.low=osc('sine',.26);this.body=osc('triangle',.2);this.high=osc('sine',.055);
  const buffer=c.createBuffer(1,c.sampleRate*2,c.sampleRate),x=buffer.getChannelData(0);
  for(let i=0;i<x.length;i++)x[i]=Math.random()*2-1;
  this.noise=buffer;
  const band=(freq,q)=>{
   const n=c.createBufferSource(),f=c.createBiquadFilter(),g=c.createGain();
   n.buffer=buffer;n.loop=true;f.type='bandpass';f.frequency.value=freq;f.Q.value=q;
   g.gain.value=0;n.connect(f).connect(g).connect(this.vehicle);n.start();
   return {g:g.gain,f:f.frequency}
  };
  this.rain=band(3000,.66);this.gust=band(235,.78);this.road=band(490,.66);this.tires=band(1430,8)
 }
 level(){
  if(this.ctx)this.master.gain.setTargetAtTime(this.enabled?this.volume:0,this.ctx.currentTime,.015)
 }
 quiet(){
  this.active=false;
  if(this.ctx)this.vehicle.gain.setTargetAtTime(0,this.ctx.currentTime,.025)
 }
 update(sim,run,keys,climateOrWeather){
  const c=this.ctx;if(!c||!this.enabled)return;
  this.active=true;
  const t=c.currentTime,vel=Math.min(1,Math.abs(sim.v)/33);
  const rpm=run.rpm*(1+.006*Math.sin(18*t))+(keys.gas?120:0);
  const st=typeof climateOrWeather==='string'?{
   rain:climateOrWeather==='rain'?1:0,
   snow:climateOrWeather==='snow'?1:0,
   wetness:climateOrWeather==='rain'?1:0,
   snowCover:climateOrWeather==='snow'?1:0,
   grip:1
  }:(climateOrWeather||{rain:0,snow:0,wetness:0,snowCover:0,grip:1});
  const grip=st.grip??1;
  const skid=Math.min(1,Math.max(0,Math.abs(sim.slip)-.093)*3+(keys.hand?.45:0))*Math.min(1,vel*4)*(.45+.55*grip);
  this.vehicle.gain.setTargetAtTime(.24+.38*vel+(keys.gas?.32:0),t,.06);
  this.low.frequency.setTargetAtTime(rpm/30,t,.036);
  this.body.frequency.setTargetAtTime(rpm/15*1.005,t,.035);
  this.high.frequency.setTargetAtTime(rpm/10,t,.06);
  const rain=st.rain||0,snow=st.snow||0,wet=st.wetness||0,snowCover=st.snowCover||0;
  this.rain.g.setTargetAtTime(rain*(.21+.26*vel),t,.22);
  this.gust.g.setTargetAtTime(Math.max(rain*.38,snow*(.42+.12*Math.sin(t*.9))),t,.3);
  this.road.f.setTargetAtTime(490+wet*760-snowCover*160,t,.07);
  this.road.g.setTargetAtTime(vel*(.54+.24*wet-.20*snowCover),t,.08);
  this.tires.g.setTargetAtTime(skid*1.3,t,.04);this.tires.f.setTargetAtTime(930+vel*750-(1-grip)*220,t,.055)
 }
 tone(freq,delay,duration,loud=.20){
  const c=this.ctx;if(!c||!this.enabled)return;
  const t=c.currentTime+delay,o=c.createOscillator(),g=c.createGain();o.frequency.value=freq;
  g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(loud,t+.009);g.gain.exponentialRampToValueAtTime(.0001,t+duration);
  o.connect(g).connect(this.master);o.start(t);o.stop(t+duration+.01)
 }
 signal(n){this.metrics.beeps++;this.tone(n?540:1080,0,n?.23:.56,.24)}
 win(){
  this.quiet();this.metrics.finishes++;
  [523,659,784,1047].forEach((f,i)=>this.tone(f,i*.095,.55))
 }
 hit(speed){
  this.metrics.impacts++;
  const c=this.ctx;if(!c||!this.enabled)return;
  const t=c.currentTime,n=c.createBufferSource(),f=c.createBiquadFilter(),g=c.createGain();
  n.buffer=this.noise;f.type='lowpass';f.frequency.setValueAtTime(1050,t);f.frequency.exponentialRampToValueAtTime(95,t+.18);
  g.gain.setValueAtTime(Math.min(1.8,.2+speed*.09),t);g.gain.exponentialRampToValueAtTime(.0001,t+.32);
  n.connect(f).connect(g).connect(this.master);n.start(t);n.stop(t+.33);this.tone(74,0,.32,.26)
 }
 probe(){
  const samples=new Float32Array(512);this.meter?.getFloatTimeDomainData(samples);
  return {...this.metrics,rain:this.rain?.g.value||0,gust:this.gust?.g.value||0,volume:this.volume,enabled:this.enabled,state:this.ctx?.state,peak:Math.max(...samples)}
 }
}
