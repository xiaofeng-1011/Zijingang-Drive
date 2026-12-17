// The timing lines are on the bridge decks, 8 m and 2 m in from the mesh seams.
export function formatTime(t){
 const n=Math.max(0,Math.floor(100*t+1e-6)),pad=v=>String(v).padStart(2,'0');
 return pad(Math.floor(n/6000))+':'+pad(Math.floor(n/100)%60)+'.'+pad(n%100)
}
const metric=(p,q)=>Math.hypot(p.x-q.x,p.z-q.z);
export class SouthRun{
 constructor(route){
  this.points=route.xyz.map(([x,,z])=>({x,z}));
  this.course=route.id?route:null;
  if(!this.course){this.points[0].z-=8;this.points.at(-1).z-=2}
  let d=0;
  this.segments=this.points.slice(0,-1).map((a,i)=>{
   const b=this.points[i+1],len=metric(a,b);
   const seg={a,b,len,at:d,dx:(b.x-a.x)/len,dz:(b.z-a.z)/len};
   d+=len;return seg
  });
  this.total=d;
  // Soften the visual racing line into hairpins without moving timing gates.
  this.guideLine=[{...this.points[0],at:0}];
  for(let i=1;i<this.segments.length;i++){
   const u=this.segments[i-1],v=this.segments[i],p=v.a;
   if(u.dx*v.dx+u.dz*v.dz>-.56){this.guideLine.push({...p,at:v.at});continue}
   const trim=Math.min(9,u.len*.85,v.len*.85);
   for(let j=0;j<=10;j++){
    const t=j/10,a=trim*(1-t)**2,b=trim*t*t;
    this.guideLine.push({at:v.at+(2*t-1)*trim,x:p.x-a*u.dx+b*v.dx,z:p.z-a*u.dz+b*v.dz})
   }
  }
  this.guideLine.push({...this.points.at(-1),at:d});
  this.guideSegments=this.guideLine.slice(0,-1).map((a,i)=>{
   const b=this.guideLine[i+1],len=metric(a,b);
   return {a,b,len,at:a.at,span:b.at-a.at,dx:(b.x-a.x)/len,dz:(b.z-a.z)/len}
  });
  this.end=this.segments.at(-1);
  const xs=this.points.map(p=>p.x),zs=this.points.map(p=>p.z);
  const cx=(Math.min(...xs)+Math.max(...xs))/2,cz=(Math.min(...zs)+Math.max(...zs))/2;
  this.bounds={cx,cz,r:Math.max(...this.points.map(q=>Math.hypot(q.x-cx,q.z-cz)))};
  this.checks=[];
  for(let i=10;i<d-6;i+=10)this.checks.push(this.guideAt(i));
  this.reset()
 }
 at(distance){
  const d=Math.min(this.total,Math.max(0,distance));
  const s=this.segments.find(s=>d<=s.at+s.len)||this.segments.at(-1);
  return {x:s.a.x+s.dx*(d-s.at),z:s.a.z+s.dz*(d-s.at),d,dx:s.dx,dz:s.dz}
 }
 guideAt(d){
  const s=this.guideSegments.find(s=>d<=s.b.at)||this.guideSegments.at(-1);
  const t=Math.max(0,Math.min(1,(d-s.at)/s.span))*s.len;
  return {x:s.a.x+s.dx*t,z:s.a.z+s.dz*t,dx:s.dx,dz:s.dz,d}
 }
 nearest(p){
  let best=Infinity,along=0;
  // Project onto the section around the next mandatory gate. Branches can
  // cross several times, even before returning to a shared start/finish.
  const target=this.checks[this.next]?.d??this.total;
  const lo=this.course?Math.max(0,target-32):0,hi=this.course?target+12:this.total;
  for(const s of this.guideSegments){
   if(s.at>hi)break;
   if(s.b.at<lo)continue;
   const x=p.x-s.a.x,z=p.z-s.a.z;
   const f=s.len/s.span;
   const t=Math.max(0,(lo-s.at)*f,Math.min((hi-s.at)*f,s.len,x*s.dx+z*s.dz));
   const err=(x-s.dx*t)**2+(z-s.dz*t)**2;
   if(err<best){best=err;along=s.at+t/f}
  }
  return {distance:Math.sqrt(best),along}
 }
 reset(){
  this.phase='ready';this.time=0;this.distance=0;this.next=0;
  this.stray=false;this.wrong=false;this.side=this.signed(this.points[0]);
  this.gear='N';this.rpm=900;this.ratio=0;
 }
 signed(p){const b=this.end;return (p.x-b.b.x)*b.dx+(p.z-b.b.z)*b.dz}
 tach(s,h){
  // Display-only automatic transmission. Never feed simulated shifts back to the car.
  const wheel=Math.abs(s.v)*60/(Math.PI*.70),ratios=[24.5,16,11.8,9.35,7.65];
  if(s.v<=.05)this.ratio=0;
  else if(this.ratio<4&&wheel*ratios[this.ratio]>6760)this.ratio++;
  else if(this.ratio>0&&wheel*ratios[this.ratio]<3860)this.ratio--;
  this.gear=Math.abs(s.v)<=.05?'N':s.v<0?'R':String(1+this.ratio);
  const target=Math.max(900,Math.min(8000,wheel*(s.v<0?22.8:ratios[this.ratio])));
  this.rpm+=(target-this.rpm)*(1-Math.exp(-15*h))
 }
 step(s,h){
  this.tach(s,h);
  if(this.phase==='done')return;
  if(this.phase==='ready'&&Math.abs(s.v)>.03)this.phase='running';
  if(this.phase==='running')this.time+=h;
  const {distance,along}=this.nearest(s);
  let mark=this.checks[this.next];
  if(mark&&metric(s,mark)<6.5&&along>=mark.d-.3&&along<mark.d+6){
   this.next++;mark=this.checks[this.next]
  }
  const end=this.points.at(-1),ahead=mark&&along>mark.d+5.9;
  const side=this.signed(s),lateral=Math.abs((s.x-end.x)*this.end.dz-(s.z-end.z)*this.end.dx);
  this.stray=distance>6.45||!!ahead||(!mark&&side>=0);
  if(!this.stray)this.distance=Math.min(along,mark?.d??this.total-.01);
  const dir=s.v<0?-1:1;
  const reverse=line=>dir*(-Math.sin(s.yaw)*line.dx-Math.cos(s.yaw)*line.dz)<-.25;
  this.wrong=!this.stray&&Math.abs(s.v)>.6&&reverse(this.guideAt(along))&&reverse(this.guideAt(along+5))&&reverse(this.guideAt(along-5));
  if(!mark&&this.phase==='running'&&this.side<0&&side>=0&&lateral<=(this.course?this.course.width/2:4.45)&&s.v>0){
   this.time-=h*side/(side-this.side);
   this.distance=this.total;this.phase='done';this.stray=false;this.wrong=false
  }
  this.side=side
 }
 guidance(p){
  const d=this.distance,rem=this.total-d;
  if(this.phase==='done')return {icon:'flag',label:'完成赛段',detail:formatTime(this.time)};
  if(this.stray||this.wrong){
   const target=this.stray?(this.checks[this.next]||this.at(this.total-5)):this.guideAt(d+15);
   const angle=Math.atan2(p.x-target.x,p.z-target.z)-p.yaw;
   return {icon:'return',angle:-angle,label:this.stray?'返回路线':'注意逆向',detail:'引导点 · '+Math.round(metric(p,target))+' m',target}
  }
  if(this.course){
   const cue=this.course.cues.find(c=>c[0]>d-2);
   if(!cue)return {icon:'flag',label:'冲向终点',detail:Math.ceil(rem)+' m'};
   const [at,icon,label]=cue;
   if(at-d>110&&icon!=='up')return {icon:'up',label:'沿赛道行驶',detail:Math.ceil(at-d)+' m 后'+(icon==='left'?'左转':'右转')};
   return {icon,label,detail:at-d>10?Math.ceil(at-d)+' m':label.includes('急')?'减速入弯':'现在'}
  }
  if(d<124.4)return {icon:'up',label:'穿过西拱门',detail:Math.ceil(124.4-d)+' m'};
  if(d<188)return {icon:'right',label:'前方右转',detail:Math.ceil(197-d)+' m'};
  if(d<226)return {icon:'right',label:'向右绕行',detail:'旗台回转道'};
  if(d<276)return {icon:'right',label:'继续右转',detail:'驶向东拱门'};
  if(d<360)return {icon:'up',label:'穿过东拱门',detail:Math.ceil(360-d)+' m'};
  return {icon:'flag',label:'东幅桥终点',detail:Math.ceil(rem)+' m'}
 }
 percent(){return this.phase==='done'?100:Math.min(99,Math.floor(100*this.distance/this.total))}
}
