// Screen instruments use a cached map and a separately drawn course overlay.
function mountHud(run,plan,contact,atlas){
 const get=id=>document.getElementById(id);
 const label=(id,value)=>{const e=get(id);if(e.textContent!==value)e.textContent=value};
 const map=get('mini'),ctx=map.getContext('2d'),mapSize=512;
 const base=document.createElement('canvas');base.width=base.height=1440;
 const g=base.getContext('2d');
 g.scale(2,2);g.translate(660,-355);
 g.fillStyle='#122433';g.fillRect(-660,355,720,720);
 function poly(c,ps){c.beginPath();ps.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y))}
 g.strokeStyle='#5a758633';g.lineWidth=.6;
 for(let i=-660;i<=1080;i+=22){g.beginPath();g.moveTo(i,355);g.lineTo(i,1075);g.moveTo(-660,i);g.lineTo(60,i);g.stroke()}
 g.fillStyle='#184964';g.strokeStyle=g.fillStyle;
 for(const [a,b,c,d,e,f] of contact.water){poly(g,[[a,b],[c,d],[e,f]]);g.closePath();g.fill();g.stroke()}
 g.lineCap=g.lineJoin='round';
 for(const [type,w,ps] of plan){
  poly(g,ps);g.strokeStyle=type==='path'?'#536976':'#657581';g.lineWidth=type==='path'?1.7:w;g.stroke()
 }
 for(const [kind,x,z,ex,ez,r] of contact.shapes){
  if(kind==='tree'){
   g.fillStyle='#33574f';g.beginPath();g.arc(x,z,r*11,0,Math.PI*2);g.fill();continue
  }
  if(kind==='lamp')continue;
  g.lineWidth=kind==='building'?2:kind==='gate'?2.8:1;
  g.strokeStyle=kind==='gate'?'#b2c2c3':kind==='building'?'#536371':'#7f96998a';
  poly(g,[[x,z],[ex,ez]]);g.stroke()
 }
 const ids=['up','right','return','flag','left'];
 const paths=['M12 28V5M3 14L12 5L21 14','M4 28V16Q4 10 11 10H24M17 3L24 10L17 17','M12 3L22 27L12 21L2 27Z','M4 29V4M4 5Q10 1 16 5T26 5V19Q20 23 15 19T4 19','M24 28V16Q24 10 17 10H4M11 3L4 10L11 17'];
 let local=false,lastPaint=-1;
 function toggle(){
  local=!local;lastPaint=-1;
  get('mapToggle').ariaLabel=get('mapToggle').title=(local?'查看全程':'放大附近道路')+' (M)';
  get('zoomSign').textContent=local?'−':'+'
 }
 get('mapToggle').onclick=toggle;
 function mapFrame(p,guide){
  const c=ctx;
  const free=document.body.dataset.mode==='free';
  const cx=local||free?p.x:run.bounds.cx,cz=local||free?p.z:run.bounds.cz;
  const k=free?1.95:local?2.65:Math.min(2.9,203/Math.max(run.bounds.r,Math.hypot(p.x-cx,p.z-cz)));
  const point=q=>[256+(q.x-cx)*k,256+(q.z-cz)*k];
  c.fillStyle='#122433';c.fillRect(0,0,512,512);
  if(free||run.course)c.drawImage(atlas,256+(west-cx)*k,256+(north-cz)*k,spanX*k,spanZ*k);else c.drawImage(base,256+(-660-cx)*k,256+(355-cz)*k,720*k,720*k);
  c.lineCap=c.lineJoin='round';
  if(document.body.dataset.mode!=='free'){
  const route=run.points.map(point);
  const here=run.distance,limit=local?Math.min(run.total,here+155):run.total;
  const trace=(a,b)=>[point(run.guideAt(a)),...run.guideSegments.filter(s=>s.at>a&&s.at<b).map(s=>point(s.a)),point(run.guideAt(b))];
  const ahead=trace(here,limit);
  poly(c,local?trace(Math.max(0,here-155),limit):route);c.strokeStyle='#152123';c.lineWidth=local?21:13;c.stroke();
  c.strokeStyle='#a9c3cc';c.lineWidth=local?10:6;c.stroke();
  poly(c,ahead);c.strokeStyle='#ffc04f';c.lineWidth=local?12:7;c.stroke();
  const spacing=local?24:run.total/9;
  for(let d=(Math.floor(here/spacing)+1)*spacing;d<limit-4;d+=spacing){
   const m=run.guideAt(d);c.save();c.translate(...point(m));c.rotate(Math.atan2(m.dx,-m.dz));
   poly(c,[[-8,5],[0,-3],[8,5]]);c.strokeStyle='#142534';c.lineWidth=5;c.stroke();c.restore()
  }
  const [fx,fz]=route.at(-1);
  c.fillStyle='#fff';c.fillRect(fx-4,fz-37,4,38);
  for(let i=0;i<4;i++)for(let j=0;j<3;j++){
   c.fillStyle=(i+j)%2?'#fff':'#0a141f';c.fillRect(fx+i*8-2,fz-37+j*8,8,8)
  }
  if(guide.target){
   poly(c,[point(p),point(guide.target)]);c.strokeStyle='#ff8562';c.lineWidth=5;c.setLineDash([9,9]);c.stroke();c.setLineDash([]);
   c.beginPath();c.arc(...point(guide.target),13,0,Math.PI*2);c.stroke()
  }
  }
  c.save();c.translate(...point(p));c.rotate(-p.yaw);
  const cone=c.createRadialGradient(0,0,4,0,0,92);cone.addColorStop(0,'#c2faffb0');cone.addColorStop(1,'#bafaff00');
  c.fillStyle=cone;c.beginPath();c.moveTo(0,0);c.arc(0,0,92,-2.16,-.98);c.closePath();c.fill();
  poly(c,[[0,-25],[19,18],[0,10],[-19,18]]);c.closePath();c.fillStyle='#fff';c.strokeStyle='#051f30';c.lineWidth=7;c.stroke();c.fill();c.restore()
 }
 const dial=get('dial'),dc=dial.getContext('2d');
 const a=n=>(145+31.25*n)*Math.PI/180;
 function tachometer(rpm){
  const c=dc;c.clearRect(0,0,520,520);c.save();c.translate(260,260);
  const arc=(r,i,j,color,w)=>{c.beginPath();c.arc(0,0,r,a(i),a(j));c.strokeStyle=color;c.lineWidth=w;c.stroke()};
  arc(232,0,8,'#f1f7ff45',2);
  for(let n=0;n<64;n++)arc(218,n/8,(n+.83)/8,n>=54?'#ff6047':rpm>=125*n?'#ffbd50':'#b5cad35c',18);
  for(let n=0;n<=32;n++){
   const angle=a(n/4),x=Math.cos(angle),y=Math.sin(angle);
   c.strokeStyle=n>26?'#ff8d69':'#ffffffdf';c.lineWidth=n%4?2:4;
   const r=n%4?193:185;
   poly(c,[[x*r,y*r],[x*201,y*201]]);c.stroke();
   if(n%4===0){c.fillStyle=c.strokeStyle;c.textAlign='center';c.textBaseline='middle';c.font='italic 700 25px Arial';c.fillText(String(n/4),x*164,y*164)}
  }
  c.rotate(a(rpm/1000));poly(c,[[244,0],[197,-9],[188,0],[197,9]]);c.closePath();c.fillStyle='#fff';c.shadowBlur=11;c.shadowColor='#000';c.fill();c.restore()
 }
 let previousRpm=-1,mapInterval=32,rpmThreshold=14;
 function setQuality(cfg){
  if(!cfg)return;
  mapInterval=cfg.hudInterval||32;
  rpmThreshold=cfg.rpmStep||14;
  lastPaint=-1;
 }
 function render(p,sim,t,force=false,surface=null){
  const guide=run.guidance(p),pct=run.percent(),time=formatTime(run.time);
  label('speed',String(Math.round(Math.abs(sim.v)*3.6)));label('gear',run.gear);
  label('time',time.slice(0,-3));label('hundredths',time.slice(-3));
  label('percent',pct+'%');const left=run.total-run.distance;label('distance',left>=1000?(left/1000).toFixed(2)+' km':Math.round(left)+' m');
  get('fill').style.width=pct+'%';
  label('instruction',guide.label);label('details',guide.detail);
  const icon=get('navShape'),path=paths[ids.indexOf(guide.icon)];
  if(icon.getAttribute('d')!==path)icon.setAttribute('d',path);
  get('routeIcon').style.transform='rotate('+(guide.angle||0)+'rad)';
  const status=run.phase==='done'?'done':guide.target?'wrong':run.phase;
  if(document.body.dataset.run!==status)document.body.dataset.run=status;
  label('phase',run.phase==='done'?'完赛用时':run.phase==='ready'?'准备发车':'赛段用时');
  const tag=get('gripTag');
  if(tag){
   if(surface&&surface.grip<.98){
    tag.hidden=false;
    if(tag.dataset.surface!==surface.code)tag.dataset.surface=surface.code;
    label('gripTag',surface.label+' '+Math.round(surface.grip*100)+'%');
   }else{
    tag.hidden=true;
   }
  }
  if(Math.abs(previousRpm-run.rpm)>rpmThreshold||force){tachometer(run.rpm);previousRpm=run.rpm}
  if(!get('mapToggle').hidden&&(force||lastPaint<0||t-lastPaint>mapInterval)){mapFrame(p,guide);lastPaint=t}
 }
 function setMode(free){
  local=!free;lastPaint=-1;
  get('mapToggle').ariaLabel=get('mapToggle').title=free?'全校地图与传送 (M)':'查看全程 (M)';
  get('zoomSign').textContent=free?'M':'−'
 }
 return {render,toggle,setMode,setQuality,select(course){run=course;lastPaint=-1}}
}
