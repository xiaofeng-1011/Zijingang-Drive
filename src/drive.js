const $=s=>document.getElementById(s), canvas=$('world'), body=document.body;
const clamp=(a,l,h)=>Math.max(l,Math.min(h,a)),rad=Math.PI/180;
function fail(e){
 console.error(e);$('loading').hidden=false;$('status').textContent='场景加载失败，请在支持 WebGL 2 的 Chrome 或 Edge 中打开，确认已启用图形加速。'+(e.message||e);
}
function loadStep(n,label){document.querySelector('progress').value=n;$('status').textContent=label}
const nextFrame=()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));

const blob=s=>URL.createObjectURL(new Blob([s],{type:'text/javascript'}));
function decode(s){
 const bytes=new Uint8Array(Math.floor(s.length*3/4)-(s.endsWith('==')?2:s.endsWith('=')?1:0));
 for(let start=0,n=0;start<s.length;start+=65536){
  const raw=atob(s.slice(start,start+65536));for(let j=0;j<raw.length;j++)bytes[n++]=raw.charCodeAt(j);
 }
 return bytes;
}
async function boot(){
 const data=JSON.parse($('sources').textContent);$('sources').remove();
 const moduleSource=name=>new TextDecoder().decode(decode(data[name]));
 const three=blob(moduleSource('three.module.min.js'));
 const utils=blob(moduleSource('BufferGeometryUtils.js').replaceAll("'three'","'"+three+"'"));
 const loader=blob(moduleSource('GLTFLoader.js').replaceAll("'three'","'"+three+"'").replace('../utils/BufferGeometryUtils.js',utils));
 loadStep(18,'正在初始化三维场景');
 const [T,{GLTFLoader}]=await Promise.all([import(three),import(loader)]);
 [loader,utils,three].forEach(u=>URL.revokeObjectURL(u));
 const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'});
 renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.07;
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
 canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();loadStep(0,'图形上下文暂时丢失，正在等待恢复…');$('loading').hidden=false});
 canvas.addEventListener('webglcontextrestored',()=>location.reload());
 const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),scene=new T.Scene(),cam=new T.PerspectiveCamera(47,1,.18,770);
 cam.rotation.order='YXZ';
 const sun=new T.DirectionalLight(0xffe1b6,3.05);
 sun.target.position.set(-290,1,721);sun.position.copy(sun.target.position).add(V(-126,164,147));
 sun.castShadow=true;const mobile=matchMedia('(pointer:coarse)').matches;
 sun.shadow.mapSize.setScalar(mobile?2048:4096);
 Object.assign(sun.shadow.camera,{left:-167,right:167,top:163,bottom:-163,near:3,far:530});sun.shadow.camera.updateProjectionMatrix();
 sun.shadow.bias=-.000075;sun.shadow.normalBias=.027;
 const hemi=new T.HemisphereLight(0xe4f3ff,0xffdebc,.69);
 scene.add(sun.target,sun,hemi);
 scene.fog=new T.FogExp2(0xdde7e9,.00175);
 loadStep(36,'载入南大门与余杭塘河');await nextFrame();
 const skyJob=new T.TextureLoader().loadAsync('data:image/jpeg;base64,'+data.sky);
 const binary=decode(data.model).buffer;data.model=null;data.sky=null;
 const [gltf,sky,...vehicles]=await Promise.all([new GLTFLoader().parseAsync(binary,''),skyJob,...[data.car,...data.variants].map(s=>new GLTFLoader().parseAsync(decode(s).buffer,''))]);
 data.car=data.variants=null;
 const fleet=vehicles.map((v,i)=>bindCar(v.scene,fleetInfo[i]));
 sky.colorSpace=T.SRGBColorSpace;sky.mapping=T.EquirectangularReflectionMapping;
 const clock=new CampusClock(()=>window.localStorage);
 const qualityMgr=new QualityManager(()=>window.localStorage,{mobile,memory:navigator.deviceMemory,cores:navigator.hardwareConcurrency});
 const climate=new ClimateModel(),previewClimate=new ClimateModel();
 climate.snap(clock.live.weather,solarVector(clock.live.minute)[1]);
 let currentSurface=computeSurfacePhysics(climate.state,'road',false),currentShadowSize=mobile?2048:4096;
 const weatherFX=createWeather(T,scene,renderer,mobile);
 const lighting=createSky(T,scene,renderer,sky,sun,hemi,weatherFX);
 fleet.forEach(v=>v.model.traverse(o=>lighting.bind(o.material,true)));
 const model=gltf.scene;scene.add(model);let water;
 model.traverse(o=>{
  if(!o.isMesh)return;
  const m=o.material;lighting.bind(m);
  o.castShadow=!['water','river','road','stripe','lawn','surround','pavement','path','walk','shore'].includes(m.name);
  o.receiveShadow=true;
  if(m.name==='gateBrick'){m.polygonOffset=true;m.polygonOffsetFactor=1;m.polygonOffsetUnits=3;}
  if(m.map)m.map.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
  if(m.name==='river'||m.name==='water'){m.roughness=.20;m.metalness=.32;m.envMapIntensity=1.14;if(m.name==='river')water=m;}
  if(m.name==='植被 · 顶点色')m.roughness=.92;
 });
 loadStep(76,'准备碰撞与镜头避障');await nextFrame();

 loadStep(78,'展开紫金港校园与路网');await nextFrame();
 weatherFX.readGate(model);
 const campus=await createCampus(T,data,model,scene,sun,renderer,lighting,weatherFX);
 const inGate=(x,z)=>x>=-467&&x<=-168&&z>=533&&z<=897;
 const ground=(x,z)=>!campus.active()||inGate(x,z)?gateGround(x,z):campus.surface(x,z);
 const gateGround=makeGround(T,model),sim=new Vehicle([data.route.xyz[0][0]-1.5,.181,data.route.xyz[0][2]-8]);
 let car,shell,wheels,lamps,carId,carColor;
 const south={id:'south',name:'南门计时',kind:'折返',level:'经典',desc:'穿过西拱门，在旗台右转，绕过回转道后沿东幅桥冲线。',width:8.44};
 const entries=[south,...data.courses].map((info,i)=>({info,run:new SouthRun(i?info:data.route),record:new BestTime(()=>window.localStorage,info.id)}));
 let selectedIndex=0,{run,record}=entries[0];
 const hud=mountHud(run,data.plan,data.contact,campus.atlas),markRoute=routeMarkers(T,scene);
 const rig=new ChaseCamera(sim),raceWorld=new ContactWorld(data.contact);
 const freeWorld=new ContactWorld({...data.contact,shapes:data.contact.shapes.filter(row=>row[0]!=='building')});
 freeWorld.expanded=true;
 freeWorld.campusWater=(x,z)=>inGate(x,z)?freeWorld.waterAt(x,z):campus.waterAt(x,z);
 let world=raceWorld;
 world.reset(sim);
 raceWorld.expanded=false;
 const raceGuard=new CameraGuard(T,visibilityGrid(T,model));
 const freeGuard=new CameraGuard(T,visibilityGrid(T,model,campus.old));
 let guard=raceGuard;
 let recovery=null;
 const names={rail:'护栏',gate:'校门石柱',building:'建筑',lamp:'灯杆',tree:'树干',base:'旗台',hedge:'绿篱'};
 function physicsStep(state,h){
  const count=world.count,reason=world.resolve(state,h);
  if(reason){
   reset(reason==='water'?'落水 · 已回到'+spot:'已离开地图 · 返回'+spot,reason);
   return
  }
  if(count!==world.count){
   sound.hit(world.lastHit.speed);notification='碰撞 · '+names[world.lastHit.kind];until=performance.now()+950;
  }
  if(mode==='free')run.tach(state,h);else run.step(state,h);
  peak=Math.max(peak,Math.abs(state.v));rig.step(state,h);
  if(run.phase==='done')state.acc=0
 }
 let cameraFrame;
 const switchView=i=>{
  rig.select(i);
  const name=views[rig.index].name;
  $('cameraName').textContent=name;
  $('camera').ariaLabel=$('camera').title='切换视角 (C) · 当前为'+name;
  notification='视角 · '+name;until=performance.now()+1150;
 };
 $('camera').onclick=()=>switchView((rig.index+1)%views.length);
 $('stable').onchange=()=>rig.stable=$('stable').checked;
 const soft=document.createElement('canvas');soft.width=256;soft.height=512;
 const g=soft.getContext('2d');
 function blot(x,y,w,h,r,blur,opacity){
  g.filter='blur('+blur+'px)';g.fillStyle='rgba(12,15,22,'+opacity+')';g.beginPath();g.roundRect(x-w/2,y-h/2,w,h,r);g.fill()
 }
 blot(137,237,164,333,36,9,.34);blot(128,256,143,315,28,15,.52);blot(128,256,125,298,22,6,.66);
 for(const x of [67,189])for(const y of [159,353])blot(x,y,22,34,9,4,.85);
 const shadow=new T.Mesh(new T.PlaneGeometry(3.5,7),new T.MeshBasicMaterial({
  map:new T.CanvasTexture(soft),transparent:true,depthWrite:false,toneMapped:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2
 }));
 shadow.rotation.x=-Math.PI/2;
 const controls={gas:false,brake:false,left:false,right:false,hand:false};
 const codes={KeyW:'gas',ArrowUp:'gas',KeyS:'brake',ArrowDown:'brake',KeyA:'left',ArrowLeft:'left',KeyD:'right',ArrowRight:'right',Space:'hand'};
 const active=new Map(),symbols=[...document.querySelectorAll('[data-key]')];
 function sync(){
  for(const k of Object.keys(controls))controls[k]=false;
  for(const k of active.values())controls[k]=true;
  for(const el of symbols)el.classList.toggle('pressed',controls[el.dataset.key]);
 }
 function clear(){active.clear();sync()}
 const panel=$('panel'),atlasPanel=$('atlasPanel'),gateStart=sim.start;
 let heading=0,spot='西幅桥';
 const openMap=mountAtlas(campus.atlas,sim,(name,x,z,yaw)=>{
  closeMap();sim.start=[x,0,z];heading=yaw;spot=name;reset('到达 · '+name,'start')
 });
 function closeMap(){atlasPanel.close();last=performance.now();clear();canvas.focus({preventScroll:true})}
 function toggleMap(){
  if(mode!=='free')return hud.toggle();
  if(atlasPanel.open)return closeMap();
  if(sceneState!=='drive'||panel.open)return;
  clear();sound.quiet();openMap()
 }
 $('atlasExit').onclick=closeMap;
 atlasPanel.oncancel=e=>{e.preventDefault();closeMap()};
 $('mapToggle').onclick=toggleMap;
 let last=performance.now(),notification='',until=0,terrain='road',onRoad=true;
 const sound=new MotorSound();
 let mode='free',sceneState='menu',countLeft=0,elapsed=0,peak=0,goLeft=0;
 let menuDirty=true;
 function applyQuality(){
  const cfg=qualityMgr.config();
  if(cfg.shadowSize!==currentShadowSize){
   currentShadowSize=cfg.shadowSize;
   sun.shadow.mapSize.setScalar(cfg.shadowSize);
   if(sun.shadow.map){sun.shadow.map.dispose();sun.shadow.map=null}
   renderer.shadowMap.needsUpdate=true;
  }
  const aniso=Math.min(cfg.anisotropy,renderer.capabilities.getMaxAnisotropy());
  model.traverse(o=>{if(o.isMesh&&o.material?.map){o.material.map.anisotropy=aniso;o.material.map.needsUpdate=true}});
  weatherFX.applyQuality(cfg);campus.setQuality(cfg);hud.setQuality(cfg);
  $('qualitySelect').value=qualityMgr.preset;
  resize();
 }
 const garage=garageUI(T,renderer,scene,fleet,shadow,(v,hex)=>{
  ({model:car,shell,wheels,lamps}=v);
  carId=v.info.id;carColor=hex;menuDirty=true
 });
 // Preview has its own camera. It never moves the vehicle or advances simulation.
 const previewCam=cam.clone();
 let previewStamp=-Infinity,previewKey='',directEnv=false;
 const env=environmentUI({
  onOpen(){
   clear();sound.quiet();previewStamp=-Infinity;
   previewClimate.state={...climate.state};
   if(sceneState==='menu'){
    // Centre between lamp posts so the orbit never clips a post.
    car.position.set(-321.25,.184,805.5);
    campus.enable(true);
    campus.update(car.position.x,car.position.z,freeWorld,freeGuard);
    car.rotation.y=0;shell.rotation.set(0,0,0);
    wheels.forEach(({hub,rotor})=>{hub.rotation.y=0;rotor.rotation.x=0});
   }
  },
  onClose(settings){
   if(sceneState==='menu')campus.enable(false);
   if(settings){
    clock.apply(settings);
    if(sceneState==='menu'){
     weatherFX.clearTracks();
     climate.snap(clock.live.weather,solarVector(clock.live.minute)[1]);
    }
   }
   env.refresh(clock.settings,clock.local);
   lighting.update(clock.live,campus.active(),0,true,false,climate.state);
   menuDirty=true;last=performance.now();clear();
   if(directEnv){
    canvas.focus({preventScroll:true});prepareAudio();
    if(document.hidden)pause()
   }
   directEnv=false;
  }
 });
 env.refresh(clock.settings,clock.local);
 function editEnvironment(){
  const driving=sceneState==='drive'&&mode==='free';
  if((!driving&&sceneState!=='menu')||env.active()||atlasPanel.open||garage.active()||$('coursePanel').open)return;
  directEnv=driving&&!panel.open;
  env.open(clock.live,driving)
 }
 $('envOpen').onclick=$('pauseEnv').onclick=$('envLive').onclick=editEnvironment;
 function renderPreview(t){
  const draft=env.draft(),angle=env.angle(),key=[draft.minute,draft.weather,draft.dynamic,angle,innerWidth,innerHeight].join('/');
  const dt=Number.isFinite(previewStamp)?Math.min((t-previewStamp)/1000,.25):0;
  previewClimate.step(dt,draft,solarVector(draft.minute)[1],true);
  const settling=Math.abs(previewClimate.state.cloud-Number(draft.cloudy))>.002||Math.abs(previewClimate.state.rain-+(draft.weather==='rain'))>.002||Math.abs(previewClimate.state.snow-+(draft.weather==='snow'))>.002;
  const changed=key!==previewKey||settling;
  if(!changed&&t-previewStamp<65)return;
  previewStamp=t;previewKey=key;
  const r=$('envPreview').getBoundingClientRect(),aspect=r.width/r.height;
  if(!(r.width&&r.height))return;
  if(sceneState==='menu'){
   const distance=Math.min(9.6,Math.max(8,7.7/aspect)),orbit=angle-.09;
   previewCam.position.set(car.position.x+distance*Math.sin(orbit),2.18,car.position.z+distance*Math.cos(orbit));
   previewCam.lookAt(car.position.x,2.22,car.position.z);
   previewCam.fov=2*Math.atan(Math.tan(24*rad)*Math.max(1,.8/aspect))/rad;
  }else{
   previewCam.copy(cam);
   // Preserve the current framing when the settings panel narrows the viewport.
   previewCam.fov=Math.min(98,cam.fov+Math.max(0,1.1-aspect)*48)
  }
  previewCam.aspect=aspect;previewCam.updateProjectionMatrix();
  lighting.update(draft,campus.active(),dt,false,true,previewClimate.state);
  weatherFX.update(draft,previewCam,car,0,dt,campus.active(),qualityMgr.config(),previewClimate.state,null,lighting.getAtmosphere());
  renderer.setViewport(r.left,innerHeight-r.bottom,r.width,r.height);
  renderer.render(scene,previewCam);renderer.setViewport(0,0,innerWidth,innerHeight)
 }
 let liveLabel='';
 function updateSky(dt){
  const free=sceneState==='drive'&&mode==='free';
  if(free){
   clock.advance(dt);
   climate.step(dt,clock.live,solarVector(clock.live.minute)[1],false);
   if(climate.shifted){
    notification='天气变化 · '+weatherNames[clock.live.weather];
    until=performance.now()+2400;
   }
  }
  lighting.update(clock.live,campus.active(),sceneState==='drive'?dt:0,false,false,climate.state);
  weatherFX.update(clock.live,cam,car,sim.v,dt,campus.active(),qualityMgr.config(),climate.state,{onRoad,terrain,drifting:sim.drifting,hand:controls.hand,steer:sim.steer},lighting.getAtmosphere());
  if(free){
   const {minute}=clock.live;
   const label=envTimeText(minute),icon=weatherIcon(clock.live);
   if(liveLabel!==label+icon){
    liveLabel=label+icon;
    $('envLive').querySelector('b').textContent=label;
    $('envLive').querySelector('use').setAttribute('href','#env'+icon+'Icon');
    $('envLive').title='环境设置 (E) · '+weatherNames[clock.live.weather]+' '+label+(clock.live.dynamic?' · 动态天气':'')
   }
  }
 }
 function sceneTo(next){sceneState=body.dataset.scene=next;menuDirty=true}
 function prepareAudio(){
  sound.open();$('audioToggle').setAttribute('aria-pressed',String(sound.enabled));
  $('waves').style.visibility=sound.enabled?'inherit':'hidden';
  $('audioLabel').textContent=sound.enabled?'音效开启':'已静音'
 }
 $('audioToggle').onclick=()=>{
  sound.enabled=!sound.enabled;
  if(sound.enabled&&!sound.volume)sound.volume=.48;
  $('volume').value=Math.round(sound.volume*100);prepareAudio();sound.level();
  if(sound.enabled)sound.tone(740,0,.16)
 };
 $('volume').oninput=()=>{
  const v=+$('volume').value;sound.volume=v/100;sound.enabled=v>0;prepareAudio();sound.level();
  $('volumeText').value=v+'%'
 };
 $('volume').onchange=()=>sound.tone(545,0,.14);
 function home(){
  panel.close();clear();sound.quiet();weatherFX.clearTracks();campus.enable(false);clock.begin();
  climate.snap(clock.live.weather,solarVector(clock.live.minute)[1]);
  sceneTo('menu');$('results').hidden=true;$('countdown').hidden=true;
  $('best').textContent=record.value?formatTime(record.value/100):'--:--.--';
  $('bestLabel').textContent=entries[selectedIndex].info.name+(record.local?' · 最佳':' · 本次');markRoute(null);
  line.visible=false;
  last=performance.now()
 }
 function start(selected){
  panel.close();prepareAudio();$('results').hidden=true;
  mode=body.dataset.mode=selected;clock.begin();
  climate.snap(clock.live.weather,solarVector(clock.live.minute)[1]);
  qualityMgr.resetSample();
  const {info}=entries[selectedIndex];
  ({run,record}=entries[selectedIndex]);hud.select(run);
  const extra=mode==='race'&&!!run.course;
  const full=mode==='free'||extra,begin=run.at(0),end=run.at(run.total);
  sim.start=extra?info.xyz[0]:gateStart;
  heading=extra?Math.atan2(-begin.dx,-begin.dz):0;spot=extra?info.name+'起点':'西幅桥';
  markRoute(extra?run:null);
  line.rotation.set(-Math.PI/2,Math.atan2(-end.dx,-end.dz),0,'YXZ');
  line.position.set(end.x,extra ? .159 : .201,end.z);
  line.scale.x=info.width/8.44;
  $('raceHelp').textContent='倒计时结束即开始计时。'+info.desc+' 偏离路线时，跟随橙色指针返回。';
  $('resultCourse').textContent=info.name;
  world=full?freeWorld:raceWorld;guard=full?freeGuard:raceGuard;
  campus.enable(full);hud.setMode(mode==='free');

  $('location').textContent=mode==='race'?info.name:'自由驾驶';
  reset(mode==='free'?(mobile?'点小地图选择出发点':'按 M 打开全校地图'):'','start');
  $('world').focus({preventScroll:true})
 }
 function restartMode(reason){
  elapsed=peak=goLeft=0;countLeft=mode==='race'?3:0;
  line.visible=mode==='race';
  sceneTo(countLeft?'grid':'drive');
  $('countdown').hidden=!countLeft;$('countdown').classList.remove('go');
  if(countLeft){
   $('counter').textContent='3';$('countHint').textContent=mobile?'按住加速，准备出发':'按住 W，准备出发';
   sound.signal(3)
  }
  if(reason==='start')recovery=null;
  qualityMgr.resetSample();
 }
 function results(){
  const result=record.finish(run.time);
  sceneTo('finish');sound.win();clear();
  $('resultLabel').textContent=result.improved?(result.previous?'刷新个人最佳':'首次完赛'):'赛段完成';
  $('score').textContent=formatTime(result.score/100);
  $('recordTime').textContent=formatTime(result.best/100);
  $('peakSpeed').textContent=Math.round(peak*3.6)+' km/h';
  $('impactTotal').textContent=String(world.count);
  let comparison=!result.previous?'完成 '+Math.round(run.total)+' 米赛段 · '+run.checks.length+' 个检查点全部通过':
   result.score===result.previous?'与个人最佳持平':
   (result.improved?'比原纪录快 ':'距个人最佳 ')+(Math.abs(result.previous-result.score)/100).toFixed(2)+' 秒';
  if(!record.local)comparison+=' · 仅本次打开有效';
  $('compared').textContent=comparison;$('results').hidden=false;$('results').scrollTop=0;
  $('again').focus({preventScroll:true})
 }
 const chooseCourse=courseMenu(entries,campus.atlas,index=>{selectedIndex=index;start('race')});
 $('race').onclick=()=>chooseCourse(selectedIndex);$('free').onclick=()=>start('free');
 $('again').onclick=()=>start('race');$('resultHome').onclick=home;
 $('leave').onclick=home;$('credits').onclick=()=>pause(true);$('homeFull').onclick=()=>$('full').click();
 // The checker stripe is a separate, non-blocking decal at the end timing plane.
 const stripe=document.createElement('canvas');stripe.width=512;stripe.height=64;
 const brush=stripe.getContext('2d');
 for(let i=0;i<32;i++)for(let j=0;j<4;j++){brush.fillStyle=(i+j)%2?'#151c24':'#fbf7ef';brush.fillRect(i*16,j*16,16,16)}
 const line=new T.Mesh(new T.PlaneGeometry(8.44,1.055),new T.MeshBasicMaterial({map:new T.CanvasTexture(stripe),toneMapped:false}));
 line.rotation.x=-Math.PI/2;line.position.set(run.points.at(-1).x,.201,run.points.at(-1).z);scene.add(line);
 line.visible=false;
 function showroom(){
  lighting.update(clock.live,false,0,false,false,climate.state);
  const portrait=cam.aspect<=1;
  const chassisX=-322.4,back=805;
  car.position.set(chassisX,.184,back);car.rotation.y=2.41;
  shell.rotation.set(0,0,0);
  wheels.forEach(({hub,rotor},i)=>{hub.position.y=.35;hub.rotation.y=i<2?-.18:0;rotor.rotation.x=0});
  lamps.forEach(m=>m.emissiveIntensity=1.15);shadow.position.y=.021;
  const distance=portrait?Math.max(5.9,3.72/cam.aspect):Math.max(5.55,9.95/cam.aspect);
  cam.fov=portrait?68:38;cam.updateProjectionMatrix();
  cam.position.set(chassisX-(portrait?.15:2.05),portrait?1.48:1.36,back+distance);
  cam.rotation.set(portrait?-.072:-.065,portrait?-.019:-.081,0,'YXZ');
  weatherFX.update(clock.live,cam,car,0,0,false,qualityMgr.config(),climate.state,null,lighting.getAtmosphere());
  renderer.render(scene,cam);menuDirty=false
 }
 function updateRace(dt){
  if(sceneState==='grid'){
   const old=Math.ceil(countLeft);countLeft=Math.max(0,countLeft-dt);
   if(countLeft>0){
    if(old!==Math.ceil(countLeft)){sound.signal(Math.ceil(countLeft));$('counter').textContent=String(Math.ceil(countLeft))}
    return
   }
   sceneTo('drive');goLeft=.78;run.phase='running';
   $('countdown').classList.add('go');$('counter').textContent='GO!';sound.signal(0);
   dt=0
  }
  if(goLeft>0){goLeft=Math.max(0,goLeft-dt);if(!goLeft)$('countdown').hidden=true}
  if(mode==='race')elapsed+=dt;
  const sheltered=Math.abs(sim.z-703)<2.6&&Math.abs(sim.x+290.38)<44;
  currentSurface=computeSurfacePhysics(climate.state,terrain,sheltered);
  const timeBefore=run.time,simBefore=sim.time;
  sim.advance(dt,controls,physicsStep,currentSurface);
  if(sceneState!=='drive')return;
  if(mode==='race'){
   // Active wall time includes waiting on the line. Retain substep finish interpolation.
   run.time=run.phase==='done'?elapsed-Math.max(0,sim.time-simBefore-(run.time-timeBefore)):elapsed;
  }
  sound.update(sim,run,controls,{...climate.state,grip:currentSurface.grip});
  if(qualityMgr.adapt(dt))applyQuality()
 }


 function reset(message='已回到'+spot,reason='manual'){
  weatherFX.clearTracks();
  if(mode==='race')climate.snap(clock.live.weather,solarVector(clock.live.minute)[1]);
  sim.reset();sim.yaw=heading;run.reset();rig.reset(sim);guard.reset();world.reset(sim);campus.update(sim.x,sim.z,world,guard);recovery=reason;clear();restartMode(reason);notification=message;until=performance.now()+1500;last=performance.now();
 }
 function pause(info=false){
  if(env.active()||atlasPanel.open||panel.open||sceneState==='finish')return;
  sound.quiet();$('countdown').hidden=true;
  $('volume').value=sound.enabled?Math.round(sound.volume*100):0;
  $('volumeText').value=$('volume').value+'%';
  $('resume').textContent=sceneState==='menu'?'返回主菜单':sceneState==='grid'?'继续倒计时':'继续驾驶　→';
  clear();$('heading').textContent=info?'驾驶指南':'已暂停';
  $('split').textContent=mode==='free'?'自由驾驶　·　全校地图':formatTime(run.time)+'　·　'+run.percent()+'%　·　剩余 '+Math.round(run.total-run.distance)+' m';
  panel.showModal();panel.scrollTop=0
 }
 function resume(){
  panel.close();last=performance.now();
  $('countdown').hidden=sceneState!=='grid'&&!(goLeft>0&&sceneState==='drive');
  if(sceneState!=='menu'){prepareAudio();canvas.focus({preventScroll:true})}
 }
 panel.oncancel=e=>{e.preventDefault();resume()};
 $('resume').onclick=resume;
 const beamNames={auto:'自动',low:'近光',high:'远光',off:'关闭'};
 function switchBeam(mode){
  $('beams').value=mode;
  weatherFX.setBeam(mode);menuDirty=true;notification='前照灯 · '+beamNames[mode];until=performance.now()+1500
 }
 $('beams').onchange=()=>switchBeam($('beams').value);
 $('qualitySelect').onchange=()=>{
  const cfg=qualityMgr.setPreset($('qualitySelect').value);
  applyQuality();menuDirty=true;
  notification='画质 · '+(qualityMgr.preset==='auto'?'自动 ('+cfg.label+')':cfg.label);
  until=performance.now()+1500;
 };
 $('restart').onclick=()=>start(mode);
 $('showMap').onchange=()=>getVisibility('mapToggle','showMap');
 $('showTips').onchange=()=>getVisibility('keyTips','showTips');
 function getVisibility(id,key){$(id).hidden=!$(key).checked}
 $('info').onclick=()=>pause(true);$('pause').onclick=()=>pause();
 $('reset').onclick=()=>reset();
 $('full').onclick=async()=>{
  try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}
  catch{notification='当前浏览器不支持全屏';until=performance.now()+2000}
 };
 if(!document.fullscreenEnabled)$('homeFull').hidden=$('full').hidden=true;
 document.onfullscreenchange=()=>{$('full').title=$('full').ariaLabel=document.fullscreenElement?'退出全屏':'全屏'};
 addEventListener('keydown',e=>{
  const k=e.code;
  if(e.ctrlKey||e.altKey||e.metaKey||$('coursePanel').open||garage.active()||env.active())return;
  if(atlasPanel.open){if(k==='KeyM'&&!e.repeat)closeMap();return}
  if(k==='KeyE'&&!e.repeat&&(!panel.open||sceneState==='drive')){editEnvironment();return}
  if(panel.open){if(k==='KeyH'&&!e.repeat)resume();return}
  if(sceneState==='menu'){
   if(!e.repeat&&k==='KeyG')garage.open();
   if(!e.repeat&&k==='KeyH')pause(true);
   if(!e.repeat&&k==='KeyF')$('full').click();
   return
  }
  if(sceneState==='finish'){
   if(!e.repeat&&k==='Escape'){e.preventDefault();home()}
   if(!e.repeat&&k==='KeyR')start('race');
   return
  }
  if(codes[k]){e.preventDefault();if(!e.repeat){active.set(k,codes[k]);sync()}return}
  if(e.repeat)return;
  if(k==='KeyL'){
   const m=$('beams').value;
   switchBeam(e.shiftKey?(m==='high'?'low':'high'):m==='auto'?'low':m==='off'?'auto':'off')
  }
  if(k==='KeyC')$('camera').click();
  if(/^Digit[123]$/.test(k))switchView(+k.slice(-1)-1);
  if(k==='KeyM')toggleMap();
  if(k==='KeyR')reset();
  if(k==='KeyH')pause(true);
  if(k==='KeyF')$('full').click();
  if(k==='Escape'){e.preventDefault();pause()}
 });
 addEventListener('keyup',e=>{if(active.delete(e.code))sync()});
 const steerBtns=[...document.querySelectorAll('#touch > div:first-child button')];
 const steerPointer=e=>{
  const r=steerBtns[0].getBoundingClientRect(),r2=steerBtns[1].getBoundingClientRect();
  const mid=(r.right+r2.left)/2;
  const next=e.clientX<mid?'left':'right';
  if(active.get(e.pointerId)!==next){active.set(e.pointerId,next);sync();navigator.vibrate?.(6)}
 };
 for(const el of document.querySelectorAll('#touch button')){
  const isSteer=steerBtns.includes(el);
  el.onpointerdown=e=>{
   e.preventDefault();el.setPointerCapture(e.pointerId);
   active.set(e.pointerId,el.dataset.key);sync();navigator.vibrate?.(6)
  };
  if(isSteer)el.onpointermove=e=>{if(active.has(e.pointerId))steerPointer(e)};
  el.onlostpointercapture=el.onpointercancel=el.onpointerup=e=>{if(active.delete(e.pointerId))sync()};
  el.oncontextmenu=e=>e.preventDefault()
 }
 addEventListener('blur',()=>{clear();if(sceneState==='grid'||sceneState==='drive')pause()});
 document.addEventListener('visibilitychange',()=>{last=performance.now();if(document.hidden&&sceneState!=='menu')pause()});
 function resize(){
  const w=innerWidth,h=innerHeight;garage.resize();cam.aspect=w/h;
  cam.updateProjectionMatrix();
  const cfg=qualityMgr.config();
  menuDirty=true;renderer.setPixelRatio(Math.min(devicePixelRatio,cfg.pixelRatioCap,Math.sqrt(cfg.maxPixels/(w*h)))*cfg.scale);
  renderer.setSize(w,h,false)
 }
 addEventListener('resize',resize);
 addEventListener('orientationchange',()=>setTimeout(resize,120));
 visualViewport?.addEventListener('resize',resize);
 resize();
 const textIf=(id,value)=>{const el=$(id);if(el.textContent!==value)el.textContent=value};
 function pose(now,dt=0){
  const p=rig.sample(sim.acc/H),{x,z,yaw}=p,v=sim.v,s=Math.sin(yaw),c=Math.cos(yaw);
  campus.update(x,z,world,guard);
  const contacts=wheels.map(({hub:{position:p}})=>ground(x+p.x*c+p.z*s,z+p.z*c-p.x*s));
  const floors=contacts.map(p=>p.height);onRoad=contacts.every(p=>p.type==='road');
  const y=floors.reduce((a,b)=>a+b,0)/4;
  terrain=ground(x,z).type;
  car.position.set(x,y+.002,z);car.rotation.y=yaw;
  shell.rotation.x=sim.pitch+Math.atan((floors[0]+floors[1]-floors[2]-floors[3])/5.3);
  shell.rotation.z=sim.roll;
  wheels.forEach(({hub,rotor},i)=>{
   hub.position.y=.35+floors[i]-y;hub.rotation.y=i<2?sim.steer:0;
   rotor.rotation.x=sim.spins[i]
  });
  lamps.forEach(m=>m.emissiveIntensity=sim.braking?4.9:1.15);
  shadow.position.y=Math.max(...floors)-y+.022;
  cameraFrame=guard.adjust(p,y,rig.frame(p,y,dt,cam.aspect),dt,cam.aspect);
  const f=cameraFrame;
  cam.position.set(f.x,f.y,f.z);cam.rotation.set(f.pitch,f.yaw,f.roll,'YXZ');
  if(Math.abs(cam.fov-f.fov)>.0001){cam.fov=f.fov;cam.updateProjectionMatrix()}
  hud.render(p,sim,now,sim.time===0&&menuDirty,currentSurface);menuDirty=false;
  textIf('note',now<until?notification:terrain==='deck'?'桥面':terrain==='lawn'?'草地 · 注意树木':terrain!=='road'?'已离开车道 · 可复位':sim.drifting?'侧滑':controls.hand?'手刹':'');
 }
 loadStep(94,'编译场景材质');await nextFrame();applyQuality();home();showroom();
 renderer.shadowMap.autoUpdate=false;
 function tick(t){
  const dt=Math.max(0,(t-last)/1000);last=t;
  if(env.active()){
   if(!document.hidden)renderPreview(t);
   requestAnimationFrame(tick);return
  }
  if(garage.active()){
   lighting.studio();
   if(!document.hidden)garage.render();
   requestAnimationFrame(tick);return
  }
  if(menuDirty&&(panel.open||sceneState==='finish')){
   if(sceneState==='menu')showroom();
   else{pose(t,0);updateSky(0);renderer.render(scene,cam);menuDirty=false}
  }
  if(!document.hidden&&!panel.open&&!atlasPanel.open){
   if(sceneState==='menu'){if(menuDirty)showroom()}
   else if(sceneState!=='finish'){
    updateRace(dt);
    if(water?.map)water.map.offset.x=(t*.000005)%1;
    pose(t,dt);updateSky(dt);renderer.render(scene,cam);
    if(run.phase==='done')results()
   }
  }
  requestAnimationFrame(tick)
 }
 // Optional read-only telemetry for local regression tests.
 if(location.hash==='#test')window.inspectDrive=()=>({
  effects:weatherFX.inspect(),environment:{...clock.live,local:clock.local,preview:env.draft()?{...env.draft()}:null,...lighting.inspect()},
  climate:{...climate.state},surface:currentSurface,grip:sim.grip,
  qualityPreset:qualityMgr.preset,qualityTier:qualityMgr.tier,qualityLocal:qualityMgr.local,
  shadowSize:sun.shadow.mapSize.x,pixelRatio:renderer.getPixelRatio(),
  carId,carColor,paintHex:'#'+[...fleet.find(v=>v.info.id===carId).paint][0].color.getHexString(),tail:[...lamps][0].emissiveIntensity,mode,course:mode==='race'?entries[selectedIndex].info.id:null,sceneState,countLeft,best:record.value,quality:qualityMgr.scale,peak,
  hud:{phase:run.phase,time:run.time,progress:run.percent(),distance:run.distance,total:run.total,next:run.next,stray:run.stray,wrong:run.wrong,gear:run.gear,rpm:run.rpm},collisions:world.count,lastHit:world.lastHit,recovery,camera:{...cameraFrame,stable:rig.stable,blend:rig.transition},x:sim.x,z:sim.z,y:car.position.y,yaw:sim.yaw,v:sim.v,steer:sim.steer,slip:sim.slip,
  drift:sim.drifting,onRoad,terrain,paused:panel.open||atlasPanel.open||env.active(),campus:campus.active(),spot,brake:sim.braking,seconds:sim.time,
  wheels:wheels.map(w=>[w.hub.rotation.y,w.rotor.rotation.x,w.hub.position.y]),
  roadSamples:data.route.xyz.map(p=>ground(p[0],p[2])),calls:renderer.info.render.calls
 });
 if(location.hash==='#test')window.inspectAudio=()=>sound.probe();
 $('loading').hidden=true;last=performance.now();requestAnimationFrame(tick)
}
boot().catch(fail);
