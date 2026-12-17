// Dynamic weather transitions, road wetness, snow melting, and surface grip physics.
export const WEATHER_CYCLE=Object.freeze(['sunny','cloudy','rain','cloudy','snow','cloudy']);
const clClamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const clApproach=(v,to,d)=>v+clClamp(to-v,-d,d);

export class ClimateModel{
 constructor(){
  this.state={
   target:'sunny',cloud:0,rain:0,snow:0,
   wetness:0,snowCover:0,meltRate:0,puddle:0,
   temperature:16,cycleTimer:0,cycleIndex:0
  };
  this.shifted=false;
 }
 snap(weather='sunny',solarY=.5){
  const w=['sunny','cloudy','rain','snow'].includes(weather)?weather:'sunny';
  const s=this.state;
  s.target=w;
  s.cloud=w==='sunny'?0:1;
  s.rain=w==='rain'?1:0;
  s.snow=w==='snow'?1:0;
  s.wetness=w==='rain'?1:0;
  s.snowCover=w==='snow'?1:0;
  s.meltRate=0;
  s.puddle=w==='rain'?1:0;
  const sunWarmth=clClamp((solarY+.1)/.9,0,1)*(1-.55*s.cloud);
  s.temperature=(1-s.snow)*(6+16*sunWarmth-4*s.rain)-3*s.snow;
  s.cycleTimer=0;
  s.cycleIndex=Math.max(0,WEATHER_CYCLE.indexOf(w));
  this.shifted=false;
  return s
 }
 step(dt,settings,solarY=.5,preview=false){
  this.shifted=false;
  if(!Number.isFinite(dt)||dt<=0)return this.state;
  const s=this.state;
  let left=dt;
  while(left>1e-6){
   const h=Math.min(left,.25);
   left-=h;
   if(settings.dynamic&&!preview){
    s.cycleTimer+=h;
    if(s.cycleTimer>=48){
     s.cycleIndex=(s.cycleIndex+1)%WEATHER_CYCLE.length;
     const next=WEATHER_CYCLE[s.cycleIndex];
     settings.weather=next;
     settings.cloudy=next!=='sunny';
     s.cycleTimer=0;
     this.shifted=true;
    }
   }
   const w=['sunny','cloudy','rain','snow'].includes(settings.weather)?settings.weather:'sunny';
   s.target=w;
   const speed=preview?3.5:1;
   const targetCloud=w==='sunny'?0:1;
   const targetRain=w==='rain'?1:0;
   const targetSnow=w==='snow'?1:0;
   const cloudRate=preview?2.5:.72;
   s.cloud=clApproach(s.cloud,targetCloud,cloudRate*h);
   s.rain=clApproach(s.rain,targetRain,.24*speed*h);
   s.snow=clApproach(s.snow,targetSnow,.24*speed*h);
   const sunWarmth=clClamp((solarY+.1)/.9,0,1)*(1-.55*s.cloud);
   s.temperature=(1-s.snow)*(6+16*sunWarmth-4*s.rain)-3*s.snow;
   if(s.snow>.05){
    s.snowCover=Math.min(1,s.snowCover+s.snow*.16*speed*h);
    s.meltRate=0;
   }else if(s.snowCover>0){
    const meltSpeed=(.045+.095*sunWarmth+.16*s.rain)*speed;
    const melted=Math.min(s.snowCover,meltSpeed*h);
    s.snowCover=Math.max(0,s.snowCover-melted);
    s.meltRate=clClamp(meltSpeed/.2,0,1)*(s.snowCover>.001?1:0);
    s.wetness=Math.min(1,s.wetness+melted*1.55);
   }else{
    s.meltRate=0;
   }
   if(s.rain>.05){
    s.wetness=Math.min(1,s.wetness+s.rain*.22*speed*h);
   }else if(s.meltRate<.02&&s.wetness>0){
    const drySpeed=(.032+.075*sunWarmth)*speed;
    s.wetness=Math.max(0,s.wetness-drySpeed*h);
   }
   s.puddle=clClamp((s.wetness-.18)/.82,0,1)*(1-.6*s.snowCover);
  }
  return s
 }
}

export function computeSurfacePhysics(state,terrain='road',sheltered=false){
 const s=sheltered?.35:1;
 const effWet=(state?.wetness||0)*s;
 const effSnow=(state?.snowCover||0)*s;
 const slush=Math.min(1,effWet*effSnow*2.4+(state?.meltRate||0)*effSnow*.6);
 const offRoad=terrain==='lawn'||terrain==='surround';
 let grip=1-.22*effWet-.38*effSnow-.08*slush;
 let drag=.34*effSnow+.16*slush;
 if(offRoad){grip*=.84;drag+=.48}
 grip=clClamp(grip,.46,1);
 let code='dry',label='干燥';
 if(offRoad&&effSnow<.2&&effWet<.25){code='grass';label='草地'}
 else if(slush>.18||(effSnow>.15&&effWet>.18)){code='slush';label='融雪湿滑'}
 else if(effSnow>=.22){code='snow';label='积雪'}
 else if(effWet>=.15){code='wet';label='湿滑'}
 else if(offRoad){code='grass';label='草地'}
 return {grip,drag,code,label,effWet,effSnow,slush}
}
