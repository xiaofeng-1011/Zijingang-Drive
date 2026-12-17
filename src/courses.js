function courseMenu(entries,atlas,launch){
 const dialog=$('coursePanel'),list=$('courseList'),map=$('courseMap'),pen=map.getContext('2d');
 let selected=0;
 const buttons=entries.map(({info,run},index)=>{
  const button=document.createElement('button');
  button.innerHTML='<i>0'+(index+1)+'</i><div><b>'+info.name+'</b><small>'+info.level+'　/　'+info.kind+'</small></div><strong>'+(run.total/1000).toFixed(2)+' km</strong>';
  button.onclick=()=>choose(index);
  list.append(button);return button
 });
 function preview(run){
  const points=run.points,xx=points.map(q=>q.x),zz=points.map(q=>q.z);
  const {cx,cz}=run.bounds;
  const w=map.width,h=map.height;
  const scale=Math.min((w-190)/(Math.max(...xx)-Math.min(...xx)),(h-140)/(Math.max(...zz)-Math.min(...zz)));
  const xy=p=>[w/2+(p.x-cx)*scale,h/2+(p.z-cz)*scale];
  const c=pen;
  c.fillStyle='#132736';c.fillRect(0,0,w,h);
  c.drawImage(atlas,w/2+(west-cx)*scale,h/2+(north-cz)*scale,spanX*scale,spanZ*scale);
  c.fillStyle='#04101e73';c.fillRect(0,0,w,h);
  c.strokeStyle='#b3ebff12';c.lineWidth=1;c.beginPath();
  for(let i=0;i<w;i+=52){c.moveTo(i,0);c.lineTo(i,h);c.moveTo(0,i);c.lineTo(w,i)}
  c.stroke();c.lineCap=c.lineJoin='round';
  c.beginPath();points.forEach((q,i)=>i?c.lineTo(...xy(q)):c.moveTo(...xy(q)));
  for(const [color,l] of [['#0b1621',14],[run.course.c,8]]){c.lineWidth=l;c.strokeStyle=color;c.stroke()}
  for(let d=230;d<run.total-120;d+=440){
   const q=run.at(d);c.save();c.translate(...xy(q));c.rotate(Math.atan2(q.dx,-q.dz));
   c.beginPath();c.moveTo(-7,4);c.lineTo(0,-4);c.lineTo(7,4);c.strokeStyle='#0a202e';c.lineWidth=4;c.stroke();c.restore()
  }
  const [x,z]=xy(points[0]);c.beginPath();c.arc(x,z,10,0,Math.PI*2);
  c.fillStyle='#4af6d1';c.fill();c.lineWidth=6;c.strokeStyle='#0a1c29';c.stroke();
  const [fx,fz]=xy(points.at(-1));c.fillStyle='#fff';c.fillRect(fx-2,fz-52,5,45);
  for(let i=0;i<5;i++)for(let j=0;j<3;j++){
   c.fillStyle=(i+j)%2?'#07111e':'white';c.fillRect(fx+3+8*i,fz-52+8*j,8,8)
  }
 }
 function choose(index){
  selected=index;
  const {info,run,record}=entries[index];
  buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String(index===i)));
  $('courseTitle').textContent=info.name;
  $('courseSummary').textContent=info.desc;
  $('courseStats').textContent=(info.loop?'闭环 · 1 圈':'点对点')+'　'+run.checks.length+' 个检查点';
  $('courseBest').textContent=(record.local?'个人最佳':'本次最佳')+'　'+(record.value?formatTime(record.value/100):'--:--.--');
  map.ariaLabel=info.name+'，'+Math.round(run.total)+' 米，'+info.kind+'路线图';
  preview(run)
 }
 $('launch').onclick=()=>{dialog.close();launch(selected)};
 $('courseExit').onclick=()=>dialog.close();
 dialog.addEventListener('keydown',e=>{
  if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code)){
   e.preventDefault();choose((selected+entries.length+(['ArrowUp','ArrowLeft'].includes(e.code)?-1:1))%entries.length);
   buttons[selected].focus()
  }
 });
 return index=>{choose(index);dialog.showModal();dialog.scrollTop=0;$('launch').focus({preventScroll:true})}
}

// Shared instanced, nonblocking road markings. Local -Z points ahead.
function routeMarkers(T,scene,ground){
 const shape=new T.BufferGeometry(),pos=[];
 for(const s of [-1,1])pos.push(0,0,-.86,s*1.08,0,.03,s*1.08,0,.77,0,0,-.86,s*1.08,0,.77,0,0,-.09);
 shape.setAttribute('position',new T.Float32BufferAttribute(pos,3));
 const ink=new T.MeshBasicMaterial({color:0xffbf41,transparent:true,opacity:.85,depthWrite:false,toneMapped:false,side:T.DoubleSide});
 const markers=new T.InstancedMesh(shape,ink,160),matrix=new T.Matrix4();
 markers.visible=false;scene.add(markers);
 let last=-1,course=null;
 return (run)=>{
  markers.visible=!!run?.course;
  if(!markers.visible){course=null;return}
  // Only draw the upcoming branch. Otherwise a later pass through a
  // crossing could show the driver two conflicting sets of arrows.
  const start=Math.floor(run.distance/9)*9;
  if(course===run&&last===start)return;
  last=start;course=run;
  let n=0;
  for(let d=Math.max(9,start-9);d<Math.min(run.total-4,start+144);d+=9){
   for(const step of [0,2.1]){
    const q=run.guideAt(d+step);
    matrix.makeRotationY(Math.atan2(-q.dx,-q.dz));matrix.setPosition(q.x,ground(q.x,q.z).height+.048,q.z);
    markers.setMatrixAt(n++,matrix)
   }
  }
  markers.count=n;markers.instanceMatrix.needsUpdate=true;markers.computeBoundingSphere()
 }
}
