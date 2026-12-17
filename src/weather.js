// All passes use the game's existing renderer. Weather shaders read smoothed climate state.
function createWeather(T,scene,renderer,mobile){
 const param=value=>({value}),vec=()=>new T.Vector3();
 const u={
  fxTime:param(0),fxNight:param(0),fxRain:param(0),fxSnow:param(0),
  fxWet:param(0),fxSnowCover:param(0),fxMelt:param(0),
  fxSpeed:param(0),fxCar:param(vec()),fxAxis:param(new T.Vector2()),fxVelocity:param(vec()),fxPixels:param(720),
  fxLampCenter:param(new T.Vector2(1e6,1e6)),fxPools:param(null),fxMirror:param(null),
  fxMatrix:param(new T.Matrix4()),fxPass:param(0),fxLit:param(0),fxReflect:param(0),
  fxMirrorY:param(-1.03),fxTrackSpan:param(36),fxHaloRange:param(165),
  fxSunDir:param(new T.Vector3(0,1,0)),fxSunColor:param(new T.Color(0xfff1d6)),
  fxSkyHorizon:param(new T.Color(0xdde7e9)),fxSkyZenith:param(new T.Color(0x246eb9)),
  fxCloud:param(0)
 };
 let qualityCfg={
  tier:mobile?'medium':'high',
  mirrorWidth:mobile?448:768,mirrorHeight:mobile?256:432,mirrorInterval:mobile?105:55,
  particleScale:mobile?.68:1,sprayScale:mobile?.72:1,
  trackSize:mobile?384:512,trackPoints:mobile?160:220,trackSpan:mobile?36:48,
  haloRange:mobile?150:175,pointLight:true
 };
 // Multi-surface 4-wheel tire track canvas: R = snow rut, G = wet water sweep, B = rubber skid / mud.
 const tracks=document.createElement('canvas');tracks.width=tracks.height=qualityCfg.trackSize;
 let ink=tracks.getContext('2d');
 const history=[];
 const trail=new T.CanvasTexture(tracks);trail.flipY=false;trail.generateMipmaps=false;trail.minFilter=T.LinearFilter;
 u.fxTracks=param(trail);u.fxTrackCenter=param(new T.Vector2(1e6,1e6));u.fxTrackSpan.value=qualityCfg.trackSpan;
 let trackType='none';
 function clearTracks(){
  history.length=0;u.fxTrackCenter.value.set(1e6,1e6);trackType='none';
  ink.fillStyle='#000';ink.fillRect(0,0,tracks.width,tracks.height);trail.needsUpdate=true;
 }
 function imprint(x,z,dx,dz,steer,clim,surfaceInfo){
  const snowVal=clim.snowCover>.06?Math.min(1,clim.snowCover):0;
  const onPaved=surfaceInfo?.onRoad||surfaceInfo?.terrain==='deck'||surfaceInfo?.terrain==='pavement'||surfaceInfo?.terrain==='path'||surfaceInfo?.terrain==='walk';
  const wetVal=clim.wetness>.14&&onPaved?Math.min(1,clim.wetness):0;
  const skidVal=(surfaceInfo?.drifting||surfaceInfo?.hand)&&onPaved?1:0;
  const mudVal=(surfaceInfo?.terrain==='lawn'||surfaceInfo?.terrain==='surround')?1:0;
  const prev=history.at(-1),step=prev?Math.hypot(x-prev.x,z-prev.z):100;
  if(step>4.5&&history.length)clearTracks();
  if(!snowVal&&!wetVal&&!skidVal&&!mudVal)return;
  if(step<.18)return;
  trackType=snowVal>.06?'snow':skidVal>0?'skid':mudVal>0?'mud':wetVal>.14?'wet':'none';
  history.push({x,z,dx,dz,steer:steer||0,snow:snowVal,wet:wetVal,skid:skidVal,mud:mudVal});
  while(history.length>qualityCfg.trackPoints)history.shift();
  u.fxTrackCenter.value.set(x,z);
  const size=tracks.width,half=size*.5,pxPerM=size/qualityCfg.trackSpan;
  ink.globalCompositeOperation='source-over';
  ink.fillStyle='#000';ink.fillRect(0,0,size,size);
  ink.globalCompositeOperation='lighter';
  ink.lineCap='round';ink.lineJoin='round';ink.lineWidth=Math.max(2,.26*pxPerM);
  const n=history.length;
  const axles=[1.32,-1.32];
  for(let i=1;i<n;i++){
   const a=history[i-1],b=history[i];
   if(Math.hypot(b.x-a.x,b.z-a.z)>4.5)continue;
   const age=.28+.72*(i/n);
   const r=Math.round(Math.min(255,255*b.snow*age));
   const g=Math.round(Math.min(255,255*b.wet*age));
   const bl=Math.round(Math.min(255,255*Math.max(b.skid,b.mud)*age));
   if(!r&&!g&&!bl)continue;
   ink.strokeStyle='rgb('+r+','+g+','+bl+')';
   for(const ax of axles){
    const sA=ax<0?a.steer*.12:0,sB=ax<0?b.steer*.12:0;
    for(const side of [-.83,.83]){
     const x1=half+pxPerM*(a.x-x+(side+sA)*a.dz+ax*a.dx);
     const z1=half+pxPerM*(a.z-z-(side+sA)*a.dx+ax*a.dz);
     const x2=half+pxPerM*(b.x-x+(side+sB)*b.dz+ax*b.dx);
     const z2=half+pxPerM*(b.z-z-(side+sB)*b.dx+ax*b.dz);
     ink.beginPath();ink.moveTo(x1,z1);ink.lineTo(x2,z2);ink.stroke();
    }
   }
  }
  ink.globalCompositeOperation='source-over';
  trail.needsUpdate=true;
 }
 const lamps=[],lampOrigin=u.fxLampCenter.value;
 const canvas=document.createElement('canvas');canvas.width=canvas.height=512;
 const pen=canvas.getContext('2d');
 const poolTexture=new T.CanvasTexture(canvas);poolTexture.flipY=false;u.fxPools.value=poolTexture;
 const haloGeo=new T.BufferGeometry();
 const halos=new T.Points(haloGeo,new T.ShaderMaterial({
  uniforms:u,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
  vertexShader:`
   uniform float fxPixels,fxNight,fxRain,fxHaloRange;
   varying float bright;
   void main(){
    vec4 p=viewMatrix*vec4(position,1.);
    float dist=length(p.xyz);
    p.xyz-=normalize(p.xyz)*.43;
    gl_Position=projectionMatrix*p;
    gl_PointSize=clamp(fxPixels*(3.1+1.4*fxRain)/max(1.,-p.z),5.,230.);
    bright=fxNight*(1.-smoothstep(fxHaloRange*.36,fxHaloRange,dist));
   }`,
  fragmentShader:`
   varying float bright;
   void main(){
    float r=length(gl_PointCoord*2.-1.);
    float center=1.-smoothstep(.03,.14,r);
    gl_FragColor=vec4(vec3(1.,.68,.29),bright*(center+.58*exp(-5.*r))*(1.-smoothstep(.65,1.,r)));
   }`
 }));
 halos.frustumCulled=false;halos.renderOrder=25;scene.add(halos);
 function addLamp(x,y,z){lamps.push([x,y,z])}
 function readGate(model){
  model.updateMatrixWorld(true);
  const centers=[];
  model.traverse(o=>{
   if(!o.isMesh||o.material.name!=='lamplight')return;
   const pos=o.geometry.attributes.position,p=vec();
   for(let i=0;i<pos.count;i++){
    p.fromBufferAttribute(pos,i).applyMatrix4(o.matrixWorld);
    let group=centers.find(c=>c.p.distanceToSquared(p)<2.25);
    if(!group){group={p:p.clone(),sum:vec(),count:0};centers.push(group)}
    group.sum.add(p);group.count++
   }
  });
  centers.forEach(c=>addLamp(...c.sum.divideScalar(c.count).toArray()))
 }
 let lastFull=null;
 function lampMap(x,z,full){
  if(lastFull===full&&Math.hypot(lampOrigin.x-x,lampOrigin.y-z)<40)return;
  lastFull=full;lampOrigin.set(x,z);
  const pts=[];
  pen.fillStyle='#000';pen.fillRect(0,0,512,512);pen.globalCompositeOperation='lighter';
  for(const [a,h,b] of lamps){
   const dx=a-x,dz=b-z;
   if(Math.abs(dx)>212||Math.abs(dz)>212)continue;
   if(!full&&(a< -470||a> -165||b<530||b>900))continue;
   pts.push(a,h,b);
   const cx=256+dx*1.25,cy=256+dz*1.25,r=h>6?17:12;
   const g=pen.createRadialGradient(cx,cy,0,cx,cy,r);
   g.addColorStop(0,'#fff');g.addColorStop(.43,'#909090');g.addColorStop(1,'#000');
   pen.fillStyle=g;pen.fillRect(cx-r,cy-r,2*r,2*r)
  }
  pen.globalCompositeOperation='source-over';poolTexture.needsUpdate=true;
  if(!haloGeo.attributes.position)haloGeo.setAttribute('position',new T.BufferAttribute(new Float32Array(lamps.length*3),3));
  haloGeo.attributes.position.array.set(pts);haloGeo.attributes.position.needsUpdate=true;
  haloGeo.setDrawRange(0,pts.length/3)
 }
 const kind=name=>/glass|citylight/i.test(name)?1:name==='lamplight'?2:
  name==='road'?3:/^(river|water)$/.test(name)?4:/^(path|walk|pavement|stone|curb)$/.test(name)?5:
  /leaf_|植被|hedge|mown|lawn|boxwood|grass/.test(name)?6:name==='stripe'?7:
  /gateBrick|limestone|inscription|grout/.test(name)?8:0;
 const category=mat=>mat.name==='district'?'district':'surface';
 function shade(shader,mat){
  const tile=category(mat)==='district';
  Object.assign(shader.uniforms,u,{fxKind:param(kind(mat.name))});
  const vary='varying vec3 fxWorld; varying float fxUp; varying float fxTag;\n';
  shader.vertexShader=vary+(tile?'attribute float surfaceKind;':'uniform float fxKind;')+'\n'+
   shader.vertexShader.replace('#include <project_vertex>',`
    #include <project_vertex>
    fxWorld=(modelMatrix*vec4(transformed,1.)).xyz;
    fxUp=normalize(mat3(modelMatrix)*objectNormal).y;
    fxTag=${tile?'surfaceKind':'fxKind'};
   `);
  shader.fragmentShader=vary+`
   uniform float fxNight,fxTime,fxRain,fxSnow,fxWet,fxSnowCover,fxMelt,fxPass,fxLit,fxReflect,fxMirrorY,fxTrackSpan,fxCloud;
   uniform sampler2D fxPools,fxMirror,fxTracks;
   uniform vec2 fxTrackCenter,fxAxis,fxLampCenter;
   uniform vec3 fxCar,fxSunDir,fxSunColor,fxSkyHorizon,fxSkyZenith;
   uniform mat4 fxMatrix;
   float fxRandom(vec2 p){
    vec3 q=fract(vec3(p.xyx)*vec3(.1031,.11369,.13787));
    q+=dot(q,q.yzx+19.19);
    return fract((q.x+q.y)*q.z);
   }
   float fxNoise(vec2 p){
    vec2 i=floor(p),a=fract(p);a=a*a*(3.-2.*a);
    return mix(mix(fxRandom(i),fxRandom(i+vec2(1,0)),a.x),
      mix(fxRandom(i+vec2(0,1)),fxRandom(i+1.),a.x),a.y);
   }
  `+shader.fragmentShader
  .replace('#include <color_fragment>',`
   #include <color_fragment>
   vec3 w=fxWorld;
   int tag=int(fxTag+.5);
   bool water=tag==4;
   bool road=tag==3||tag==5;
   float clipY=(fxWet>.14&&fxMirrorY>-.5)?fxMirrorY-.25:fxMirrorY+.04;
   if(fxPass>.5 && (water || (fxWet>.14&&(road||tag==7)) || w.y<clipY))discard;
   float top=smoothstep(.25,.89,fxUp);
   float shelter=1.-step(abs(w.z-703.),2.6)*step(abs(w.x+290.38),44.)*step(w.y,11.7);
   float wet=fxWet*top*shelter;
   float patchy=0.;
   float puddle=0.;
   vec3 tr=vec3(0.);
   vec2 tracks=(w.xz-fxTrackCenter)/max(1.,fxTrackSpan);
   float trDist=length(tracks);
   if(trDist<.49){
    tr=texture2D(fxTracks,tracks+.5).rgb*(1.-smoothstep(.30,.49,trDist));
   }
   if((fxWet+fxSnowCover)>.01&&fxUp>.05&&!water){
    patchy=.67*fxNoise(w.xz*.51)+.33*fxNoise(w.xz*2.5);
    puddle=smoothstep(.46-.22*fxWet,.80-.18*fxWet,patchy)*wet;
    if(fxSnowCover>.01&&tag!=1&&tag!=2&&tag!=7){
     float baseCov=tag==3?.36+.29*(patchy-.5)+.12*fxNoise(w.xz*8.):tag==5?.80:.99;
     float meltMask=smoothstep(1.-fxSnowCover-.24,1.-fxSnowCover+.10,patchy*.68+(tag==3?.08:.32));
     float cover=baseCov*mix(fxSnowCover,meltMask,fxMelt);
     cover*=1.-.82*tr.r;
     float layer=tag==6?smoothstep(.04,.75,fxUp+patchy*.25):top;
     vec3 snowTint=mix(vec3(.82,.91,1.)*(.87+.13*patchy),vec3(.68,.78,.89),fxMelt*.45);
     diffuseColor.rgb=mix(diffuseColor.rgb,snowTint,layer*cover*shelter);
     diffuseColor.rgb*=1.-.18*tr.r*layer*fxSnowCover*shelter;
    }
    if(road){
     float swept=tr.g*(1.-fxSnowCover*.7);
     float wetShade=wet*(.30+.22*patchy+.16*puddle)*(1.-.38*swept);
     diffuseColor.rgb*=1.-wetShade;
     diffuseColor.rgb*=1.-.42*tr.b*(1.-fxSnowCover*.5);
    }else if(tag==6){
     diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.18,.14,.10),tr.b*.52*(1.-fxSnowCover*.6));
    }
   }else if(road){
    diffuseColor.rgb*=1.-.42*tr.b;
   }else if(tag==6){
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.18,.14,.10),tr.b*.52);
   }
  `).replace('#include <roughnessmap_fragment>',`
   #include <roughnessmap_fragment>
   if(road){
    float wetRough=mix(.24,.06,puddle);
    roughnessFactor=mix(roughnessFactor,wetRough,wet*(1.-.48*tr.g));
   }
  `).replace('#include <opaque_fragment>',`
   if(fxNight>.001){
    if(tag==1){
     vec2 cell=vec2((w.x+w.z)/3.1,(w.y-.45)/3.5);
     float state=fxRandom(floor(cell));
     vec2 f=abs(fract(cell)-.5);
     float border=1.-smoothstep(.43,.49,max(f.x,f.y));
     vec3 glow=mix(vec3(1.,.58,.22),vec3(.60,.82,1.),step(.68,state));
     outgoingLight+=glow*fxNight*border*smoothstep(.04,.12,fxLit-state)*(.48+.52*state);
    }
    if(tag==2)outgoingLight+=vec3(6.,3.1,.86)*fxNight;
    if(tag==8&&abs(w.z-703.)<3.4&&w.y>.1){
     float spot=.27+.55*pow(abs(cos((w.x+290.38)*.19)),6.);
     outgoingLight+=vec3(1.,.54,.21)*diffuseColor.rgb*fxNight*spot;
    }
    if(!water&&w.y<7.){
     vec2 uv=(w.xz-fxLampCenter)/409.6+.5;
     float pool=texture2D(fxPools,uv).r*(1.-smoothstep(.41,.49,max(abs(uv.x-.5),abs(uv.y-.5))));
     outgoingLight+=vec3(1.,.59,.24)*pool*fxNight*(.04+diffuseColor.rgb*.92)*(1.-smoothstep(.35,7.,w.y));
    }
   }
   if(water){
    vec2 q=w.xz;
    float w1=sin(q.x*5.2+q.y*9.4+fxTime*1.8)+cos(q.y*17.3-fxTime*2.3);
    float w2=sin(q.x*11.7-q.y*13.1-fxTime*2.9);
    float ring=0.;
    if(fxRain>.01){
     vec2 pt=q*3.5;
     vec2 id=floor(pt);
     float t=fract(fxRandom(id)+fxTime*1.7);
     vec2 offset=.51*(vec2(fxRandom(id+5.),fxRandom(id+15.))-.5);
     ring=(1.-smoothstep(.01,.057,abs(length(fract(pt)-.5-offset)-t*.23)))*(1.-t)*fxRain;
    }
    vec3 wn=normalize(vec3((w1+w2*.5)*.032+ring*.18,1.,(w2-w1*.5)*.032+ring*.18));
    vec3 viewDir=normalize(cameraPosition-w);
    float fres=.05+.95*pow(1.-clamp(dot(wn,viewDir),0.,1.),3.6);
    vec3 reflDir=reflect(-viewDir,wn);
    vec3 skyRef=mix(fxSkyHorizon,fxSkyZenith,clamp(reflDir.y*2.2,0.,1.));
    vec3 sunV=normalize(vec3(fxSunDir.x,max(.08,abs(fxSunDir.y)),fxSunDir.z));
    float spec=pow(max(0.,dot(reflDir,sunV)),96.)*(1.-.75*fxCloud);
    vec3 glitter=fxSunColor*spec*(.95-.55*fxNight);
    vec3 refColor=skyRef;
    if(fxReflect>.5){
     vec4 p=fxMatrix*vec4(w,1.);
     vec2 uv=p.xy/max(.01,p.w)*.5+.5;
     float rim=1.-smoothstep(.41,.5,max(abs(uv.x-.5),abs(uv.y-.5)));
     uv.y+=w1*.0028+w2*.0012+ring*.008;
     vec3 bounce=texture2D(fxMirror,clamp(uv,vec2(.002),vec2(.998))).rgb;
     refColor=mix(skyRef,bounce,rim);
    }
    vec3 deep=outgoingLight*mix(.52,.78,1.-fres);
    outgoingLight=mix(deep,refColor,.38+.52*fres)+glitter+vec3(.038)*ring;
   }else if(fxReflect>.5&&wet>.04&&road){
    vec4 p=fxMatrix*vec4(w,1.);
    vec2 uv=p.xy/max(.01,p.w)*.5+.5;
    float rim=1.-smoothstep(.43,.5,max(abs(uv.x-.5),abs(uv.y-.5)));
    vec2 q=w.xz;
    float wave=sin(q.x*7.+q.y*12.+fxTime*2.)+sin(q.y*24.-fxTime*2.7);
    float ring=0.;
    if(fxRain>.01){
     vec2 pt=q*3.5;
     vec2 id=floor(pt);
     float t=fract(fxRandom(id)+fxTime*1.7);
     vec2 offset=.51*(vec2(fxRandom(id+5.),fxRandom(id+15.))-.5);
     ring=(1.-smoothstep(.01,.057,abs(length(fract(pt)-.5-offset)-t*.23)))*(1.-t)*fxRain;
    }
    uv.y+=wave*.0017+ring*.008;
    vec3 bounce=texture2D(fxMirror,clamp(uv,vec2(.002),vec2(.998))).rgb;
    float fres=pow(1.-clamp(normalize(cameraPosition-w).y,0.,1.),3.);
    float blend=wet*(.10+.36*fres)*(.35+.65*puddle+.35*patchy)*(1.-.55*tr.g);
    outgoingLight=mix(outgoingLight,bounce,blend*rim)+vec3(.034)*ring;
   }
   if(road && (fxNight+fxWet)>.01){
    vec2 d=w.xz-fxCar.xz;
    float aft=dot(d,fxAxis)-2.2;
    float side=abs(dot(d,vec2(fxAxis.y,-fxAxis.x)))-.69;
    float glow=exp(-side*side*7.-aft*aft*(2.-1.56*wet));
    outgoingLight+=vec3(.24,.007,.001)*glow*(.38*fxNight+wet*.65);
   }
   #include <opaque_fragment>
  `)
 }

 const drops=precipitation(T,scene,mobile,u);
 const poolLight=new T.PointLight(0xffd59f,0,14,1.65);scene.add(poolLight);
 let near=null;
 function relight(pos,night){
  if(night===0||!qualityCfg.pointLight){poolLight.intensity=0;return}
  let best=144;
  near=null;
  for(const lamp of lamps){
   const d=(lamp[0]-pos.x)**2+(lamp[2]-pos.z)**2;
   if(d<best){best=d;near=lamp}
  }
  if(near)poolLight.position.fromArray(near);
  poolLight.intensity=near?night*10*(1-T.MathUtils.smoothstep(best,12,144)):0
 }
 const lights=[-1,1].map(side=>{
  const s=new T.SpotLight(0xfff1d9,0,42,.43,.72,1.6);
  scene.add(s,s.target);return s
 });
 let beamMode='auto',head=0;
 let mirror=new T.WebGLRenderTarget(qualityCfg.mirrorWidth||320,qualityCfg.mirrorHeight||192);
 const mirrorCam=new T.PerspectiveCamera();
 const refPos=vec().setScalar(1e6),refAngle=new T.Quaternion();
 let refStamp=-Infinity,refState='',passes=0;

 function applyQuality(cfg){
  if(!cfg)return;
  qualityCfg=cfg;
  u.fxTrackSpan.value=cfg.trackSpan;
  u.fxHaloRange.value=cfg.haloRange;
  if(cfg.trackSize&&tracks.width!==cfg.trackSize){
   tracks.width=tracks.height=cfg.trackSize;
   ink=tracks.getContext('2d');
   clearTracks();
  }
  if(cfg.mirrorWidth>0&&(mirror.width!==cfg.mirrorWidth||mirror.height!==cfg.mirrorHeight)){
   mirror.setSize(cfg.mirrorWidth,cfg.mirrorHeight);
  }
  if(!cfg.pointLight)poolLight.intensity=0;
  refState='';
 }

 function reflection(cam,settings,full,carY,onRoad){
  if(!qualityCfg.mirrorWidth){u.fxReflect.value=0;return}
  const wetRoad=u.fxWet.value>.14&&onRoad;
  const height=wetRoad?carY:(cam.position.z>670&&cam.position.x>-520&&cam.position.x<-120)?-4.48:-1.03;
  u.fxMirrorY.value=height;
  const now=performance.now(),key=settings.weather+' '+Math.floor(settings.minute/3)+' '+full+' '+cam.aspect+' '+height.toFixed(2)+' '+qualityCfg.tier;
  if(key===refState&&now-refStamp<qualityCfg.mirrorInterval&&
     refPos.distanceToSquared(cam.position)<10&&refAngle.angleTo(cam.quaternion)<.12)return;
  refStamp=now;refState=key;refPos.copy(cam.position);refAngle.copy(cam.quaternion);
  mirrorCam.copy(cam);
  mirrorCam.position.y=height*2-cam.position.y;
  mirrorCam.quaternion.x*=-1;mirrorCam.quaternion.z*=-1;
  mirrorCam.updateMatrixWorld(true);
  u.fxMatrix.value.multiplyMatrices(mirrorCam.projectionMatrix,mirrorCam.matrixWorldInverse);
  // Never sample a render target while it is attached. Preserve the main shadow refresh.
  const pending=renderer.shadowMap.needsUpdate;
  renderer.shadowMap.needsUpdate=false;
  const visible=[drops.field.visible,drops.spray.visible];
  drops.field.visible=drops.spray.visible=false;
  u.fxPass.value=1;u.fxReflect.value=0;u.fxMirror.value=null;
  const size=u.fxPixels.value;
  try{
   renderer.setRenderTarget(mirror);u.fxPixels.value=mirror.height;
   renderer.render(scene,mirrorCam);passes++
  }finally{
   renderer.setRenderTarget(null);renderer.shadowMap.needsUpdate=pending;
   u.fxPass.value=0;u.fxReflect.value=1;u.fxMirror.value=mirror.texture;u.fxPixels.value=size;
   [drops.field.visible,drops.spray.visible]=visible
  }
 }

 function update(settings,cam,car,speed,seconds,full,qualityArg,climateState=null,surfaceInfo=null,atmosphere=null){
  const {weather,minute}=settings;
  if(typeof qualityArg==='object'&&qualityArg!==null&&qualityArg.tier!==qualityCfg.tier){
   applyQuality(qualityArg);
  }
  const clim=climateState||{
   cloud:Number(settings.cloudy),
   rain:+(weather==='rain'),
   snow:+(weather==='snow'),
   wetness:+(weather==='rain'),
   snowCover:+(weather==='snow'),
   meltRate:0
  };
  const solar=solarVector(minute)[1];
  const night=1-T.MathUtils.smoothstep(solar,-.095,.085);
  u.fxNight.value=night;
  u.fxRain.value=clim.rain;
  u.fxSnow.value=clim.snow;
  u.fxWet.value=clim.wetness;
  u.fxSnowCover.value=clim.snowCover;
  u.fxMelt.value=clim.meltRate;
  u.fxCloud.value=clim.cloud;
  if(atmosphere){
   u.fxSunDir.value.copy(atmosphere.solar);
   u.fxSunColor.value.copy(atmosphere.sunColor);
   u.fxSkyHorizon.value.copy(atmosphere.horizon);
   u.fxSkyZenith.value.copy(atmosphere.zenith);
  }
  u.fxLit.value=.31+.43*T.MathUtils.smoothstep(Math.min(minute,1440-minute),70,260);
  u.fxTime.value+=Math.min(.2,seconds);
  u.fxPixels.value=renderer.getPixelRatio()*innerHeight;
  const pos=car.position,yaw=car.rotation.y,dx=Math.sin(yaw),dz=Math.cos(yaw);
  u.fxSpeed.value=speed;u.fxCar.value.copy(pos);
  u.fxVelocity.value.set(-speed*dx,0,-speed*dz);u.fxAxis.value.set(dx,dz);
  drops.set(clim,speed,typeof qualityArg==='object'?qualityArg:qualityCfg);
  if(Math.abs(speed)>.15)imprint(pos.x,pos.z,dx,dz,surfaceInfo?.steer,clim,surfaceInfo);
  relight(pos,night);
  halos.visible=night>.01;
  if(halos.visible)lampMap(pos.x,pos.z,full);
  const precipLit=Math.min(1,clim.rain+clim.snow*1.1+.5*(clim.wetness>.3?.7:0));
  head=beamMode==='auto'?Math.max(night,precipLit>.15?.85:0):beamMode==='off'?0:1;
  const far=beamMode==='high';
  lights.forEach((s,i)=>{
   const side=i?1:-1;
   s.position.set(pos.x-2.18*dx+side*.68*dz,pos.y+.66,pos.z-2.18*dz-side*.68*dx);
   s.target.position.set(pos.x-14*dx+side*1.7*dz,pos.y-(far?.02:.5),pos.z-14*dz-side*1.7*dx);
   s.intensity=head*(far?355:135);s.angle=far?.32:.47;s.distance=far?77:43
  });
  reflection(cam,settings,full,pos.y,surfaceInfo?.onRoad??true)
 }
 return {update,clearTracks,addLamp,readGate,category,kind,shade,applyQuality,
  setBeam(mode){beamMode=mode;refState=''},
  inspect:()=>({
   tracks:history.length,trackType,trackSpan:u.fxTrackSpan.value,
   lamps:lamps.length,nearLamps:halos.visible?haloGeo.drawRange.count:0,
   night:u.fxNight.value,rain:u.fxRain.value,snow:u.fxSnow.value,
   wetness:u.fxWet.value,snowCover:u.fxSnowCover.value,meltRate:u.fxMelt.value,
   mode:beamMode,head,reflection:!!u.fxReflect.value,waterReflection:true,
   mirrorY:u.fxMirrorY.value,mirrorSize:qualityCfg.mirrorWidth?[mirror.width,mirror.height]:[0,0],
   passes,time:u.fxTime.value,
   particles:drops.field.visible?drops.field.geometry.instanceCount:0,spray:drops.spray.visible
  })
 }
}
