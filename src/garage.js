const fleetInfo=[
 {id:'qixia',name:'栖霞',code:'GT',en:'QIXIA',type:'双门轿跑',detail:'流线溜背 · 全景车顶',color:'#ed5308',
  line:'M4 34L9 23 26 19 53 8Q69 4 82 9L108 20 138 25 146 33 145 38H4Z',windows:'M39 19L56 10 67 9 70 19ZM73 9L82 11 101 20 74 19Z'},
 {id:'yunchi',name:'云驰',code:'RS',en:'YUNCHI',type:'赛道跑车',detail:'双条纹 · 固定式尾翼',color:'#2155d4',
  line:'M3 37L7 25 27 21 55 13Q70 8 87 13L111 22 139 26 148 36 147 38H4Z M13 24L10 15H3V11H25V15H15L18 23Z',windows:'M42 21L60 14 71 13 71 21ZM74 13L86 15 102 22 74 21Z'},
 {id:'wangshu',name:'望舒',code:'ST',en:'WANGSHU',type:'运动旅行车',detail:'加长顶棚 · 金属行李架',color:'#16816e',
  line:'M4 38L6 19 16 6Q44 3 77 6L106 19 136 23 146 31 146 38Z M24 5L28 1H70L75 5Z',windows:'M13 19L20 9 43 8 44 19ZM47 8H68L70 19H48ZM71 8L78 9 99 19H74Z'}
];
const paints=[['日落橙','#ed5308'],['枫叶红','#cc142c'],['银杏黄','#ffbf15'],['松石绿','#16816e'],['湖水蓝','#24c6e4'],['深海蓝','#2155d4'],['鸢尾紫','#864acb'],['珍珠白','#f5f3ec'],['墨黑','#262932']];
const garageKey='zijingang.garage.v1';
function restoreGarage(){
 const defaults={id:fleetInfo[0].id,colors:fleetInfo.map(v=>v.color)};
 try{
  const saved=JSON.parse(localStorage.getItem(garageKey));
  if(fleetInfo.some(v=>v.id===saved?.id))defaults.id=saved.id;
  defaults.colors=defaults.colors.map((c,i)=>/^#[\da-f]{6}$/i.test(saved?.colors?.[i])?saved.colors[i].toLowerCase():c)
 }catch{}
 return defaults
}
function bindCar(model,info){
 const shell=model.getObjectByName('Body'),wheels=['FL','FR','RL','RR'].map(tag=>({
  hub:model.getObjectByName('Hub_'+tag),rotor:model.getObjectByName('Roll_'+tag)
 }));
 const lamps=new Set(),paint=new Set();
 model.traverse(o=>{
  if(!o.isMesh)return;
  o.receiveShadow=true;
  if(o.material.name==='Taillight')lamps.add(o.material);
  if(['Solar_Orange','Body_Paint'].includes(o.material.name))paint.add(o.material)
 });
 if(!shell||wheels.some(w=>!w.hub||!w.rotor)||!paint.size||!lamps.size)throw Error('车辆模型缺少部件 '+info.id);
 return {info,model,shell,wheels,lamps,paint,apply(hex){paint.forEach(m=>m.color.set(hex))}}
}
function garageUI(T,renderer,scene,fleet,shadow,commit){
 const panel=$('garage'),stage=$('turntable'),camera=new T.PerspectiveCamera(30,1,.08,120);
 const studio=new T.Scene(),floor=new T.Group();
 studio.environment=scene.environment;studio.environmentIntensity=.78;
 studio.background=new T.Color(0x0b1522);
 studio.add(floor,new T.HemisphereLight(0xe4f3ff,0x435776,1.32));
 function light(col,x,y,z,power){
  const l=new T.DirectionalLight(col,power);l.position.set(x,y,z);studio.add(l)
 }
 light(0xfff4e3,3,6,4,2.45);light(0x91ccff,-4,3,-3,3.1);light(0xffdfcb,1,2,-5,1.25);
 // A radial floor fades into the studio backdrop. Draw only when the view changes.
 const gradient=new T.ShaderMaterial({
  vertexShader:'varying vec2 st; void main(){st=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`varying vec2 st;void main(){
   float r=length(st);
   vec3 col=mix(vec3(.004,.008,.016),vec3(.112,.185,.244),exp(-r*r*.029));
   col+=.052*exp(-pow(abs(r-3.27)*4.,2.));
   vec2 d=abs(st);
   vec2 pt=max(d-vec2(.75,1.94),0.);
   float shadow=.81*exp(-dot(pt,pt)*7.);
   vec2 tire=(d-vec2(.834,1.325))*vec2(4.5,6.);
   shadow=max(shadow,.994*exp(-dot(tire,tire)*.55));
   gl_FragColor=vec4(col*(1.-shadow),1.);
   #include <colorspace_fragment>
  }`
 });
 const slab=new T.Mesh(new T.PlaneGeometry(100,100),gradient);
 slab.rotation.x=-Math.PI/2;floor.add(slab);
 for(const r of [3.18,3.25]){
  const arc=new T.Mesh(new T.RingGeometry(r,r+(r===3.18 ? .018 : .007),180),new T.MeshBasicMaterial({color:0x9cc7d9,transparent:true,opacity:r===3.18 ? .56 : .29}));
  arc.rotation.x=-Math.PI/2;arc.position.y=.003;floor.add(arc)
 }
 let saved=restoreGarage(),index=0,colors,angle=2.36,dirty=true,drag=null,visible=null;
 const names=fleetInfo.map((v,i)=>{
  const b=document.createElement('button');
  b.innerHTML='<svg viewBox="0 0 152 52" aria-hidden="true"><path fill="currentColor" d="'+v.line+'"/><path fill="#132434" d="'+v.windows+'"/>'+[31,117].map(cx=>'<circle cx="'+cx+'" cy="37" r="13" fill="#132434"/><circle cx="'+cx+'" cy="37" r="9" stroke="currentColor" stroke-width="4"/>').join('')+'</svg><div>'+v.name+' <i>'+v.code+'</i><small>'+v.type+'</small></div><em>0'+(i+1)+'</em>';
  b.onclick=()=>select(i);$('carList').append(b);return b
 });
 const swatches=paints.map(([name,hex])=>{
  const b=document.createElement('button');b.title=name;b.ariaLabel=name;
  const chip=document.createElement('i');chip.style.backgroundColor=hex;b.append(chip);b.onclick=()=>paint(hex);
  $('paints').insertBefore(b,$('bespoke'));return b
 });
 function paint(hex){
  colors[index]=hex;fleet[index].apply(hex);dirty=true;
  swatches.forEach((b,i)=>b.setAttribute('aria-pressed',String(paints[i][1]===hex)));
  const preset=paints.find(p=>p[1]===hex);
  $('paintName').textContent=preset?preset[0]:hex.toUpperCase();
  $('customPaint').value=hex;$('bespoke').classList.toggle('custom',!preset);
  $('bespoke').style.setProperty('--current',hex);
 }
 function mount(i,where){
  visible?.removeFromParent();
  const vehicle=fleet[i];visible=vehicle.model;where.add(visible);visible.add(shadow);
  vehicle.shell.rotation.set(0,0,0);
  vehicle.wheels.forEach(({hub,rotor})=>{hub.position.y=.35;hub.rotation.y=0;rotor.rotation.x=0});
  vehicle.lamps.forEach(m=>m.emissiveIntensity=1.15);shadow.position.y=.012;
  return vehicle
 }
 function select(i){
  index=i;const {info}=mount(i,studio);visible.position.set(0,0,0);
  names.forEach((b,j)=>b.setAttribute('aria-pressed',String(j===i)));
  $('carHero').textContent=info.name+' '+info.code;
  $('carFeature').textContent=info.detail;
  $('carSerial').textContent='0'+(i+1)+'　/　03';
  paint(colors[i])
 }
 function equip(){
  const i=fleetInfo.findIndex(v=>v.id===saved.id),vehicle=mount(i,scene),v=vehicle.info;
  fleet.forEach((car,j)=>car.apply(saved.colors[j]));
  $('homeModel').textContent=v.name+' '+v.code;
  $('carDot').style.background=saved.colors[i];
  $('fleetPosition').textContent=String(i+1).padStart(2,'0')+'　/　'+String(fleetInfo.length).padStart(2,'0');
  const color=saved.colors[i].toLowerCase();
  $('paintLabel').textContent=paints.find(([,hex])=>hex===color)?.[0]||color.toUpperCase();
  $('modelTag').textContent='ZIJINGANG　·　'+v.en+' '+v.code;
  commit(vehicle,saved.colors[i]);renderer.shadowMap.needsUpdate=true
 }
 function open(){
  if(panel.open)return;
  colors=saved.colors.slice();angle=2.36;drag=null;
  select(fleetInfo.findIndex(v=>v.id===saved.id));
  panel.showModal();$('garageSide').scrollTop=0;dirty=true
 }
 function finish(apply){
  if(apply){
   saved={id:fleetInfo[index].id,colors:colors.slice()};
   try{localStorage.setItem(garageKey,JSON.stringify(saved));$('garageNotice').hidden=true}
   catch{$('garageNotice').hidden=false}
  }
  drag=null;panel.close();equip()
 }
 $('customPaint').oninput=e=>paint(e.target.value.toLowerCase());
 $('factoryPaint').onclick=()=>paint(fleetInfo[index].color);
 $('garageOpen').onclick=open;$('useCar').onclick=()=>finish(true);$('garageBack').onclick=()=>finish(false);
 // A fast orbit gesture can suppress the next synthetic click on touchscreens.
 // Commit the touch directly when released inside the button. Avoid a second click underneath.
 const apply=$('useCar');
 apply.addEventListener('touchend',e=>{
  if(e.touches.length||e.changedTouches.length!==1)return;
  const t=e.changedTouches[0],rect=apply.getBoundingClientRect();
  e.preventDefault();
  if(panel.open&&t.clientX>=rect.left&&t.clientX<=rect.right&&t.clientY>=rect.top&&t.clientY<=rect.bottom)finish(true)
 },{passive:false});
 panel.oncancel=e=>{e.preventDefault();finish(false)};
 const rotate=d=>{angle+=d;dirty=true};
 $('orbitLeft').onclick=()=>rotate(-Math.PI/4);$('orbitRight').onclick=()=>rotate(Math.PI/4);
 panel.addEventListener('keydown',e=>{
  if(e.code==='ArrowLeft'||e.code==='ArrowRight'){e.preventDefault();rotate(e.code==='ArrowLeft'?-.18:.18)}
  if(e.code==='ArrowUp'||e.code==='ArrowDown'){e.preventDefault();select((index+(e.code==='ArrowUp'?2:1))%3);names[index].focus()}
 });
 stage.onpointerdown=e=>{if(e.target.closest('button')||drag)return;stage.setPointerCapture(e.pointerId);drag={id:e.pointerId,x:e.clientX}};
 stage.onpointermove=e=>{if(drag?.id===e.pointerId){rotate((e.clientX-drag.x)*5.5/stage.clientWidth);drag.x=e.clientX}};
 stage.onlostpointercapture=stage.onpointerup=stage.onpointercancel=e=>{if(drag?.id===e.pointerId)drag=null};
 function render(){
  if(!dirty)return;dirty=false;
  const rect=stage.getBoundingClientRect(),w=rect.width,h=rect.height;
  if(!w||!h)return;
  camera.aspect=w/h;
  const fit=Math.max(3.95,5.8/camera.aspect);
  const dist=fit/(2*Math.tan(15*Math.PI/180));
  camera.position.set(0,.74+dist*.247,dist);camera.lookAt(0,.74,0);camera.updateProjectionMatrix();
  visible.rotation.set(0,angle,0);floor.rotation.y=angle;
  renderer.setViewport(0,innerHeight-rect.bottom,w,h);
  renderer.render(studio,camera);
  renderer.setViewport(0,0,innerWidth,innerHeight)
 }
 equip();
 return {open,render,resize(){dirty=true},active:()=>panel.open}
}
