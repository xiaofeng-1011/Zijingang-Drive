// Persisted and adaptive graphics quality tiers for desktop and mobile devices.
const qClamp=(n,a,b)=>Math.max(a,Math.min(b,n));
export const QUALITY_TIERS=Object.freeze({
 low:{tier:'low',label:'流畅',pixelRatioCap:1.0,maxPixels:1250000,shadowSize:1024,mirrorWidth:0,mirrorHeight:0,mirrorInterval:9999,particleScale:.35,sprayScale:.4,trackSize:256,trackPoints:100,trackSpan:28,tileRange:310,instanceRange:185,anisotropy:2,haloRange:110,pointLight:false,hudInterval:64,rpmStep:32},
 medium:{tier:'medium',label:'均衡',pixelRatioCap:1.35,maxPixels:2200000,shadowSize:2048,mirrorWidth:448,mirrorHeight:256,mirrorInterval:105,particleScale:.68,sprayScale:.72,trackSize:384,trackPoints:160,trackSpan:36,tileRange:390,instanceRange:240,anisotropy:4,haloRange:150,pointLight:true,hudInterval:45,rpmStep:20},
 high:{tier:'high',label:'精致',pixelRatioCap:1.75,maxPixels:3600000,shadowSize:4096,mirrorWidth:768,mirrorHeight:432,mirrorInterval:55,particleScale:1.0,sprayScale:1.0,trackSize:512,trackPoints:220,trackSpan:48,tileRange:455,instanceRange:290,anisotropy:8,haloRange:175,pointLight:true,hudInterval:32,rpmStep:14}
});
const TIER_ORDER=['low','medium','high'];

export function detectTier(env={}){
 const mem=Number(env.memory)||0,cores=Number(env.cores)||0;
 if(env.mobile)return (mem&&mem<=2)||(cores&&cores<=2)?'low':'medium';
 return cores&&cores<=2?'medium':'high'
}

export class QualityManager{
 constructor(getStore,env={}){
  this.key='zijingang.quality.v1';
  this.env={mobile:!!env.mobile,memory:env.memory,cores:env.cores};
  this.local=true;
  this.preset='auto';
  try{
   this.store=getStore?.();
   const raw=this.store?.getItem(this.key);
   if(raw){
    const parsed=JSON.parse(raw);
    if(['auto','low','medium','high'].includes(parsed?.preset))this.preset=parsed.preset;
   }
  }catch{this.local=false}
  this.tier=this.preset==='auto'?detectTier(this.env):this.preset;
  this.scale=1;
  this.frameSum=0;
  this.frameCount=0;
 }
 setPreset(preset){
  this.preset=['auto','low','medium','high'].includes(preset)?preset:'auto';
  this.tier=this.preset==='auto'?detectTier(this.env):this.preset;
  this.scale=1;
  this.frameSum=0;
  this.frameCount=0;
  try{
   if(!this.store)throw Error('no store');
   this.store.setItem(this.key,JSON.stringify({preset:this.preset}));
   this.local=true;
  }catch{this.local=false}
  return this.config()
 }
 resetSample(){
  this.frameSum=0;
  this.frameCount=0;
 }
 adapt(dt){
  if(this.preset!=='auto'||!Number.isFinite(dt)||dt<=0||dt>.2)return false;
  this.frameSum+=dt;
  this.frameCount++;
  if(this.frameSum<2.5)return false;
  const fps=this.frameCount/this.frameSum;
  this.frameSum=0;
  this.frameCount=0;
  let changed=false;
  if(fps<38){
   if(this.scale>.72){
    this.scale=qClamp(this.scale-.14,.68,1);
    changed=true;
   }else{
    const idx=TIER_ORDER.indexOf(this.tier);
    if(idx>0){
     this.tier=TIER_ORDER[idx-1];
     this.scale=1;
     changed=true;
    }else if(this.scale>.68){
     this.scale=.68;
     changed=true;
    }
   }
  }else if(fps>56&&this.scale<1){
   this.scale=qClamp(this.scale+.06,.68,1);
   changed=true;
  }
  return changed
 }
 config(){
  const base=QUALITY_TIERS[this.tier]||QUALITY_TIERS.medium;
  if(!this.env.mobile)return {...base,scale:this.scale};
  return {
   ...base,
   pixelRatioCap:Math.min(base.pixelRatioCap,1.45),
   shadowSize:Math.min(base.shadowSize,2048),
   mirrorWidth:base.mirrorWidth?Math.min(base.mirrorWidth,480):0,
   mirrorHeight:base.mirrorHeight?Math.min(base.mirrorHeight,270):0,
   scale:this.scale
  }
 }
}
