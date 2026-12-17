// One instanced field, tiled in world coordinates so flakes don't turn with the camera.
function precipitation(T,scene,mobile,uniforms){
 const count=mobile?5100:9600;
 const g=new T.InstancedBufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,1,-1,0,-1,1,0,1,1,0],3));
 g.setIndex([0,1,2,2,1,3]);
 let seed=14713;
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 const seeds=Float32Array.from({length:count*4},rand);
 g.setAttribute('seed',new T.InstancedBufferAttribute(seeds,4));
 const mat=new T.ShaderMaterial({
  uniforms,transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
  vertexShader:`
   attribute vec4 seed;
   uniform float fxTime,fxRain,fxSnow,fxNight;
   uniform vec3 fxVelocity;
   varying vec2 coord;
   varying float alpha;
   void main(){
    float t=fxTime;
    float total=fxRain+fxSnow;
    float wetRatio=fxRain/max(.001,total);
    float intensity=clamp(total,0.,1.);
    vec3 wind=vec3(1.2,-1.55-seed.w,.34);
    wind=mix(wind,vec3(2.4,-18.-seed.w*6.,.4),wetRatio);
    vec3 span=vec3(54.,19.,54.);
    vec3 drift=wind*t;
    drift.xz+=(1.-wetRatio)*vec2(sin(t*1.76+seed.z*65.),cos(t*1.27+seed.x*35.))*.68;
    vec3 base=cameraPosition-vec3(27.,9.,27.);
    vec3 w=base+mod(seed.xyz*span+drift-base,span);
    vec3 eye=(viewMatrix*vec4(w,1.)).xyz;
    float z=-eye.z;
    float mask=smoothstep(.72,3.6,z)*(1.-smoothstep(17.,28.,length(w-cameraPosition)));
    // Open-sided gateway and the space inside the car are sheltered.
    if(abs(w.z-703.)<2.55 && abs(w.x+290.)<44. && w.y<11.8)mask=0.;
    if(w.y<.13)mask=0.;
    vec3 path=mat3(viewMatrix)*(wind-fxVelocity);
    vec2 axis=normalize(path.xy+vec2(.001,.001));
    float size=mix(.014,.052,seed.w);
    vec2 quad=position.xy;
    vec2 rain=axis*quad.y*clamp(length(path)*.006,.065,.31)
      +vec2(-axis.y,axis.x)*quad.x*max(.008,z*.0011);
    eye.xy+=mix(quad*size,rain,wetRatio);
    gl_Position=projectionMatrix*vec4(eye,1.);
    coord=quad;
    alpha=intensity*mask*mix(.58+.36*seed.w,.23+.27*seed.w,wetRatio)*(1.-.3*fxNight);
   }`,
  fragmentShader:`
   uniform float fxRain,fxSnow;
   varying vec2 coord;
   varying float alpha;
   void main(){
    float wetRatio=fxRain/max(.001,fxRain+fxSnow);
    float flake=1.-smoothstep(.23,1.,length(coord));
    float streak=(1.-abs(coord.x))*(1.-coord.y*coord.y);
    gl_FragColor=vec4(mix(vec3(.97,.98,1.),vec3(.77,.87,.98),wetRatio),alpha*mix(flake,streak,wetRatio));
   }`
 });
 const field=new T.Mesh(g,mat);field.frustumCulled=false;field.renderOrder=33;scene.add(field);
 // Short arcs of spray from the four contact patches. Snow powder falls more slowly.
 const sprayMax=mobile?240:480;
 const sprayGeo=new T.BufferGeometry();
 sprayGeo.setAttribute('position',new T.BufferAttribute(seeds.slice(0,3*sprayMax),3));
 const spray=new T.Points(sprayGeo,new T.ShaderMaterial({
  uniforms,transparent:true,depthWrite:false,
  vertexShader:`
   uniform float fxTime,fxSpeed,fxSnow,fxSnowCover,fxWet,fxPixels;
   uniform vec3 fxCar;
   uniform vec2 fxAxis;
   varying float fade;
   void main(){
    float snowFactor=max(fxSnow,fxSnowCover*.75);
    float wetFactor=max(fxWet,snowFactor*.7);
    float age=fract(position.z+fxTime*(2.2-.55*snowFactor));
    float signX=position.x<.5?-1.:1.;
    float lift=clamp(abs(fxSpeed)*.06,0.,1.);
    vec2 side=vec2(fxAxis.y,-fxAxis.x);
    vec3 p=fxCar;
    p.xz+=side*signX*(.84+age*fract(2.*position.x)*lift*.92);
    p.xz+=fxAxis*((position.y<.5?-1.32:1.32)+fxSpeed*age*.29);
    p.y+=.06+age*(1.-age)*lift*(.42+fract(position.y*2.)*2.1);
    vec4 eye=viewMatrix*vec4(p,1.);
    gl_Position=projectionMatrix*eye;
    gl_PointSize=clamp(fxPixels*(.017+.26*age)/max(.4,-eye.z),1.,48.);
    fade=(1.-age)*lift*wetFactor*(.28+.20*snowFactor);
   }`,
  fragmentShader:`
   varying float fade;
   uniform float fxNight;
   void main(){
    vec2 d=gl_PointCoord*2.-1.;
    gl_FragColor=vec4(vec3(.85,.9,1.)*(1.-fxNight*.45),fade*max(0.,1.-dot(d,d)));
   }`
 }));
 spray.frustumCulled=false;spray.renderOrder=32;scene.add(spray);
 return {field,spray,set(climate,speed,qualityCfg){
  const rain=climate?.rain??0,snow=climate?.snow??0,wetness=climate?.wetness??0,snowCover=climate?.snowCover??0;
  const pScale=typeof qualityCfg==='number'?qualityCfg:(qualityCfg?.particleScale??1);
  const sScale=typeof qualityCfg==='number'?qualityCfg:(qualityCfg?.sprayScale??1);
  field.visible=rain>.01||snow>.01;
  spray.visible=(wetness>.12||snowCover>.12)&&Math.abs(speed)>2;
  g.instanceCount=Math.floor(count*pScale*(snow>rain?.68:1));
  sprayGeo.setDrawRange(0,Math.floor(sprayMax*sScale));
 }}
}
