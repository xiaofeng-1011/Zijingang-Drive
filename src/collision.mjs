// Rounded vehicle footprint, in metres. X is local right, Z points toward the rear.
const disks=[-1.29,-.645,0,.645,1.29].map(z=>[0,z,1.025]);
for(const side of [-1,1]){
 for(const end of [-1,1])disks.push([side*.565,end*1.895,.405]);
 disks.push([side*1.025,-.61,.125])
}
const unit=t=>Math.max(0,Math.min(1,t));
export const cellId=(i,j)=>i*10000+j;
export const cellCoord=x=>Math.floor(x/6);
const empty=[];
export class SpatialGrid {
 constructor(){this.cells=new Map()}
 add(o,x0,z0,x1,z1){
  for(let i=cellCoord(x0);i<=cellCoord(x1);i++)
   for(let j=cellCoord(z0);j<=cellCoord(z1);j++){
    const key=cellId(i,j);
    if(!this.cells.has(key))this.cells.set(key,[]);
    this.cells.get(key).push(o)
   }
 }
 at(x,z){return this.cells.get(cellId(cellCoord(x),cellCoord(z)))||empty}
}
function region(triangles){
 const grid=new SpatialGrid();
 for(const [x,z,b,d,c,e] of triangles){
  const u=b-x,v=d-z,m=c-x,n=e-z,det=u*n-v*m;
  if(Math.abs(det)<1e-7)continue;
  grid.add({x,z,u,v,m,n,det},Math.min(x,b,c),Math.min(z,d,e),Math.max(x,b,c),Math.max(z,d,e))
 }
 return (x,z)=>{
  for(const t of grid.at(x,z)){
   const dx=x-t.x,dz=z-t.z,a=(dx*t.n-dz*t.m)/t.det,b=(dz*t.u-dx*t.v)/t.det;
   if(a>=-1e-6&&b>=-1e-6&&a+b<=1.000001)return true
  }
  return false
 }
}
function shapeGrid(shapes){
  const grid=new SpatialGrid();
  for(const [kind,x,z,endX,endZ,r] of shapes){
   const dx=endX-x,dz=endZ-z,k=1/(dx*dx+dz*dz||1),pad=r+2.6;
   grid.add({kind,x,z,dx,dz,r,k},Math.min(x,endX)-pad,Math.min(z,endZ)-pad,Math.max(x,endX)+pad,Math.max(z,endZ)+pad);
  }
  return grid
}
export class ContactWorld {
 constructor({shapes,water,decks}){
  this.wet=region(water);this.dry=region(decks);
  this.grid=shapeGrid(shapes)
 }
 waterAt(x,z){return this.wet(x,z)&&!this.dry(x,z)}
 // Return the largest penetration. Disks keep narrow pillars and wall endpoints rounded.
 overlap({x,z,yaw}){
  let items=this.grid.at(x,z);
  if(this.local){
   const near=this.local.at(x,z);
   if(near.length)items=items.length?items.concat(near):near
  }
  if(!items.length)return null;
  const sn=Math.sin(yaw),cs=Math.cos(yaw);
  let best=0,result=null;
  for(const [side,back,r] of disks){
   const cx=x+side*cs+back*sn,cz=z-side*sn+back*cs;
   for(const o of items){
    const vx=cx-o.x,vz=cz-o.z,t=unit((vx*o.dx+vz*o.dz)*o.k);
    const dx=vx-o.dx*t,dz=vz-o.dz*t,len2=dx*dx+dz*dz,sum=r+o.r;
    if(len2>=sum*sum)continue;
    const len=Math.sqrt(len2),depth=sum-len;
    if(depth<=best)continue;
    best=depth;result={kind:o.kind,depth,nx:len>1e-8?dx/len:1,nz:len>1e-8?dz/len:0}
   }
  }
  return result
 }
 reset(s){this.last={x:s.x,z:s.z,yaw:s.yaw};this.count=0;this.lastHit=null;this.until=-1}
 resolve(s,h){
  const last=this.last;
  const vx=(s.x-last.x)/h,vz=(s.z-last.z)/h,speed=Math.hypot(vx,vz);
  let strongest=null,inward=0;
  for(let j=0;j<8;j++){
   const hit=this.overlap(s);if(!hit)break;
   const {depth,nx,nz}=hit;
   s.x+=nx*(depth+.002);s.z+=nz*(depth+.002);
   const toward=-(vx*nx+vz*nz);
   if(toward>inward){inward=toward;strongest=hit}
   // Revert an unsolved corner to the previous non-intersecting pose.
   if(j===7&&this.overlap(s)){Object.assign(s,last);s.v=s.omega=s.slip=0}
  }
  if(strongest&&speed>.0001){
   const {nx,nz,kind}=strongest;
   const head=unit(inward/speed);
   if(head>.76){
    s.v=inward>2.4?-s.v*.19:0;
    s.slip=0;s.omega*=.12;
   }else{
    const direction=(vz*nx-vx*nz)>0?1:-1;
    const turn=direction*Math.asin(head);
    s.v*=Math.sqrt(Math.max(0,1-head*head))*(1-.13*head);
    s.slip=Math.max(-.86,Math.min(.86,s.slip-turn*1.06));
    s.omega*=.58;
   }
   if(inward>1.15&&s.time>this.until){
    this.count++;this.until=s.time+.32;
    this.lastHit={kind,speed:inward,time:s.time};
   }
  }
  last.x=s.x;last.z=s.z;last.yaw=s.yaw;
  if(this.campusWater?this.campusWater(s.x,s.z):this.waterAt(s.x,s.z))return 'water';
  if(this.expanded ? (s.x< -2080||s.x>1160||s.z< -1350||s.z>1220) : (s.x< -467||s.x> -168||s.z<533||s.z>897))return 'edge';
  return null
 }
}
