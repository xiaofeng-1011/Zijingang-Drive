// Sky colours are sRGB art-direction keys. All interpolation and shading is in linear RGB.
// The sky deliberately bypasses ACES, like the original panorama. The horizon matches FogExp2.
function createSky(T,scene,renderer,sky,sun,hemi,weatherFX){
 const keys=[
 // minute, zenith, horizon, sunlit cloud, shadowed cloud, direct, sky light, bounce, power, fill, IBL
 [   0,0x071128,0x354971,0x304266,0x111e38,0xaabbff,0x96baff,0x647cb5,.25,.43,.103],
 [ 265,0x09132d,0x344972,0x364569,0x131f3b,0xaabbff,0x98bdff,0x6379b1,.25,.43,.105],
 [ 315,0x192e64,0xba8394,0x996487,0x453e6a,0xff9972,0x98aeed,0xaf8ca8,.01,.58,.19],
 [ 355,0x4b73ae,0xffbb80,0xffb088,0x876e90,0xff904e,0xbcd3ff,0xf7ae94,.16,.79,.36],
 [ 395,0x4887cf,0xffd398,0xffd4ac,0xc5a89e,0xffb66f,0xd7e1ff,0xf4bb89,1.88,.86,.53],
 [ 500,0x2473bd,0xd8e8ef,0xfffcf1,0xa5bcca,0xffe6bf,0xe4f3ff,0xffdebc,3.04,.72,.71],
 [ 720,0x1d6fbb,0xe2f1fa,0xffffff,0xa4bed8,0xfff4dd,0xe4f3ff,0xffebcd,3.25,.72,.73],
 [ 900,0x246eb9,0xdde7e9,0xfffbf2,0x9db2cd,0xffe1b6,0xe4f3ff,0xffdebc,3.05,.69,.71],
 [1005,0x316ab1,0xffdeae,0xffdfb7,0xc39d92,0xffc17c,0xd5e5ff,0xffc08e,2.46,.81,.58],
 [1050,0x39569b,0xffac62,0xffbc77,0xb26a70,0xff974c,0xc6d8ff,0xffae79,1.47,.76,.44],
 [1080,0x343f82,0xff8162,0xff9569,0x864575,0xff7547,0xc2bfee,0xf78c7a,.19,.78,.32],
 [1115,0x0d2256,0xa36b94,0xb46088,0x3a315c,0xff906c,0x96b3ff,0xaa8eb6,.015,.54,.16],
 [1160,0x07132d,0x384f7b,0x374a71,0x16213f,0xaabbff,0x99bdff,0x667fb5,.24,.45,.11],
 [1440,0x071128,0x354971,0x304266,0x111e38,0xaabbff,0x96baff,0x647cb5,.25,.43,.103]
 ];
 for(const row of keys)for(let i=1;i<=7;i++)row[i]=new T.Color(row[i]);
 const col=()=>({value:new T.Color()});
 const u={
  pano:{value:sky},zenith:col(),horizon:col(),bright:col(),shade:col(),
  solar:{value:new T.Vector3()},cover:{value:0},drift:{value:0}
 };
 const dome=new T.Mesh(new T.SphereGeometry(1,48,24),new T.ShaderMaterial({
  side:T.BackSide,depthWrite:false,uniforms:u,toneMapped:false,
  vertexShader:`
   varying vec3 dir;
   void main(){
    dir=position;
    vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
    gl_Position=p.xyww;
   }`,
  fragmentShader:`
   uniform sampler2D pano;
   uniform vec3 zenith,horizon,bright,shade,solar;
   uniform float cover,drift;
   varying vec3 dir;
   float hash(vec2 p){
    vec3 p3=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
    p3+=dot(p3,p3.yzx+33.33);
    return fract((p3.x+p3.y)*p3.z);
   }
   void main(){
    vec3 v=normalize(dir);
    float h=max(0.,v.y);
    float up=1.-exp(-3.6*h);
    float facing=dot(v,solar);
    float night=1.-smoothstep(-.25,-.018,solar.y);
    float sunset=1.-smoothstep(.04,.4,abs(solar.y));
    float sunny=1.-cover;
    vec3 grad=mix(horizon,zenith,up);
    grad+=sunny*sunset*exp(-9.*h)*vec3(.68,.149,.02)*pow(max(0.,facing),3.);
    // Two wind speeds and an offset upper layer, with mip-safe panorama seam.
    float az=atan(v.z,v.x)*.15915494;
    float lat=asin(clamp(h+.105*(1.-h),0.,.9999))*.31830989+.5;
    vec2 uv=vec2(az+.75+drift,lat);
    vec3 tex=texture2D(pano,vec2(fract(uv.x),uv.y)).rgb;
    float mass=smoothstep(.20,.98,tex.r/(tex.b+.04));
    float upper=texture2D(pano,vec2(fract(.31-az+drift*1.65),.51+.92*(lat-.5))).r;
    float density=mix(mass*.89,clamp(.68+.24*mass+.2*upper,0.,1.),cover);
    vec3 cloud=mix(shade,bright,clamp(.80*tex.r+.35*upper+.06,0.,1.));
    cloud*=mix(.72,1.07,smoothstep(-.72,.74,facing)*sunny+cover*.45);
    float haze=smoothstep(-.02,.18,v.y);
    vec3 color=mix(grad,cloud,haze*density);
    // Star positions stay attached to world directions, never to screen pixels.
    if(night>.001 && v.y>0.){
     vec2 cell=v.xz/(1.+h)*360.;
     float seed=hash(floor(cell));
     float star=step(.984,seed)*(1.-smoothstep(.01,.19,length(fract(cell)-.5)));
     color+=vec3(.65,.8,1.)*star*night*sunny*haze*(1.-density);
    }
    float d=length(v-solar);
    float moon=length(v+solar);
    vec3 sunTint=mix(vec3(1.,.59,.24),vec3(1.,.97,.88),smoothstep(.0,.36,solar.y));
    color+=sunTint*(1.-smoothstep(.014,.017,d)+.65*exp(-25.*d)+.24*exp(-4.*d))
        *sunny*(1.-.92*density)*smoothstep(-.04,.04,solar.y);
    color+=vec3(.8,.87,1.)*night*sunny*(1.-.95*density)
        *(.88*(1.-smoothstep(.014,.017,moon))+.14*exp(-19.*moon));
    gl_FragColor=vec4(mix(horizon,color,smoothstep(-.055,.045,v.y)),1.);
    #include <colorspace_fragment>
   }`
 }));
 dome.frustumCulled=false;dome.renderOrder=999;scene.add(dome);
 scene.environment=sky;scene.environmentRotation.y=Math.PI*.5;
 // Tint the prefiltered reflections, avoiding a new PMREM convolution every frame.
 const tint={value:new T.Color(0xffffff)};
 const envBlock='uniform vec3 skyTint;\n'+T.ShaderChunk.envmap_physical_pars_fragment
  .replaceAll('envMapColor.rgb * envMapIntensity','envMapColor.rgb * envMapIntensity * skyTint');
 const prepared=new WeakSet();
 function bind(mat,vehicle=false){
  if(!mat?.isMeshStandardMaterial||prepared.has(mat))return;
  prepared.add(mat);
  mat.customProgramCacheKey=()=>vehicle?'car':weatherFX.category(mat);
  mat.onBeforeCompile=shader=>{
   if(!vehicle)weatherFX.shade(shader,mat);
   shader.uniforms.skyTint=tint;
   shader.fragmentShader=shader.fragmentShader.replace('#include <envmap_physical_pars_fragment>',envBlock)
  }
 }
 const grey=new T.Color(),white=new T.Color(0xffffff),cool=new T.Color(0xc4d4e4);
 const rainTone=new T.Color(0x54738c),snowTone=new T.Color(0xc5d3e0),overcast=new T.Color();
 const dir=new T.Vector3(),anchor=new T.Vector3(),lastDir=new T.Vector3();
 let lastWeather='',lastMinute=-1,lastCover=-1,lastRain=-1,lastSnow=-1,lastFull=null,wind=0;
 function update(settings,full,seconds=0,force=false,preview=false,climate=null){
  const {minute,cloudy}=settings;
  wind=(wind+seconds/750)%20;
  u.drift.value=wind;
  // Fade cloud cover and precipitation smoothly via climate state when provided.
  const target=climate?climate.cloud:Number(cloudy);
  const cover=climate?target:preview?u.cover.value+Math.max(-seconds*2.5,Math.min(seconds*2.5,target-u.cover.value)):target;
  const rainAmt=climate?climate.rain:+(settings.weather==='rain');
  const snowAmt=climate?climate.snow:+(settings.weather==='snow');
  if(!force&&lastWeather===settings.weather&&minute===lastMinute&&Math.abs(cover-lastCover)<1e-4&&Math.abs(rainAmt-lastRain)<1e-4&&Math.abs(snowAmt-lastSnow)<1e-4&&full===lastFull&&!renderer.shadowMap.needsUpdate)return;
  lastWeather=settings.weather;lastMinute=minute;lastCover=cover;lastRain=rainAmt;lastSnow=snowAmt;lastFull=full;
  let i=1;while(keys[i][0]<minute)i++;
  const a=keys[i-1],b=keys[i],k=(minute-a[0])/(b[0]-a[0]);
  const num=n=>a[n]+(b[n]-a[n])*k;
  function tone(target,n,greyMix=0,scale=1){
   target.lerpColors(a[n],b[n],k);
   const luma=.25*target.r+.65*target.g+.10*target.b;
   grey.setRGB(luma*.86,luma*.94,luma*1.03);
   target.lerp(grey,greyMix*cover).multiplyScalar(1+(scale-1)*cover)
  }
  tone(u.zenith.value,1,.89,1.28);tone(u.horizon.value,2,.93,.78);
  tone(u.bright.value,3,.95,.87);tone(u.shade.value,4,.94,.75);
  tone(sun.color,5,.9);tone(hemi.color,6,.94);tone(hemi.groundColor,7,.95);
  const dark=1-T.MathUtils.smoothstep(num(10),.12,.46);
  u.solar.value.fromArray(solarVector(minute));
  const horizonFade=T.MathUtils.smoothstep(Math.abs(u.solar.value.y),0,.07);
  sun.intensity=num(8)*(1-cover*.934)*horizonFade;
  hemi.intensity=num(9)+cover*num(8)*.315+.105*dark;
  scene.environmentIntensity=(num(10)+dark*.074)*(1-cover*.2);
  tint.value.copy(u.bright.value).lerp(white,.29+dark*.14).lerp(cool,.35*cover);
  scene.fog.color.copy(u.horizon.value);
  const baseFog=(full?.0047:.00175)*(1+.30*cover);
  scene.fog.density=baseFog;
  const precip=Math.min(1,rainAmt+snowAmt);
  if(precip>.001){
   const total=Math.max(.001,rainAmt+snowAmt);
   overcast.lerpColors(rainTone,snowTone,snowAmt/total);
   overcast.multiplyScalar(.085+.915*(1-dark));
   u.zenith.value.lerp(overcast,.63*precip);u.horizon.value.lerp(overcast,.66*precip);
   u.bright.value.lerp(overcast,.51*precip);u.shade.value.lerp(overcast,.55*precip);
   scene.fog.color.copy(u.horizon.value);
   const targetFog=Math.max(full?.0064:.004,(rainAmt*.0076+snowAmt*.0094)/total);
   scene.fog.density=T.MathUtils.lerp(baseFog,targetFog,precip);
   hemi.intensity*=1-rainAmt*.26+snowAmt*.1;
   scene.environmentIntensity*=1-rainAmt*(.24-.29*dark);
   sun.intensity*=1-rainAmt*.35;
  }
  u.cover.value=cover;
  dir.copy(u.solar.value);
  if(dir.y<0)dir.negate();
  dir.y=Math.max(.115,dir.y);dir.normalize();
  // Re-centre independently of time. Cache shadows between small solar movements.
  if(force||renderer.shadowMap.needsUpdate||anchor.distanceToSquared(sun.target.position)>.01||
     lastDir.distanceToSquared(dir)>.000055){
   anchor.copy(sun.target.position);lastDir.copy(dir);
   sun.position.copy(anchor).addScaledVector(dir,251);
   renderer.shadowMap.needsUpdate=true
  }
 }
 function studio(){
  lastMinute=-1;tint.value.copy(white)
 }
 return {update,bind,studio,
  getAtmosphere:()=>({horizon:u.horizon.value,zenith:u.zenith.value,solar:u.solar.value,sunColor:sun.color,sunIntensity:sun.intensity,cover:u.cover.value}),
  inspect:()=>({
   sun:u.solar.value.toArray(),light:sun.intensity,fill:hemi.intensity,fog:scene.fog.density,
   horizon:scene.fog.color.getHex(),wind,cover:u.cover.value,environment:scene.environmentIntensity
  })}
}
