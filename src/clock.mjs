// Minutes since midnight. A period of zero keeps the selected light throughout a run.
export const ENV_DEFAULTS=Object.freeze({minute:900,weather:"sunny",cloudy:false,period:24,dynamic:false});
export function envTimeText(minute){
 const n=Math.floor(minute);
 return String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0')
}
export function cleanEnvironment(input){
 const weather=['sunny','cloudy','rain','snow'].includes(input?.weather)?input.weather:input?.cloudy===true?'cloudy':'sunny';
 return {
  minute:Number.isFinite(input?.minute)&&input.minute>=0&&input.minute<1440?input.minute:ENV_DEFAULTS.minute,
  weather,cloudy:weather!=='sunny',
  period:[0,12,24,60].includes(input?.period)?input.period:ENV_DEFAULTS.period,
  dynamic:input?.dynamic===true
 }
}
export class CampusClock{
 constructor(getStore){
  this.key='zijingang.environment.v1';
  this.local=true;this.settings={...ENV_DEFAULTS};
  try{
   this.store=getStore();
   const raw=this.store.getItem(this.key);
   if(raw)try{this.settings=cleanEnvironment(JSON.parse(raw))}catch{}
  }catch{this.local=false}
  this.begin()
 }
 begin(){
  this.live={...this.settings}
 }
 apply(value){
  this.settings=cleanEnvironment(value);this.begin();
  try{this.store.setItem(this.key,JSON.stringify(this.settings));this.local=true}
  catch{this.local=false}
 }
 advance(seconds){
  const s=this.live;
  if(s.period&&Number.isFinite(seconds)&&seconds>0)s.minute=(s.minute+seconds*24/s.period)%1440
 }
}
// A stylised equinox: +X east, +Z south. Noon and midnight have opposite bearings.
export function solarVector(minute){
 const angle=(minute-360)*Math.PI/720,s=Math.sin(angle);
 return [Math.cos(angle),s*Math.cos(Math.PI/6),s*.5]
}
