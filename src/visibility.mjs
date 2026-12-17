import {SpatialGrid,cellId,cellCoord} from './collision.mjs';
// Pre-index static triangles within camera reach. Include raised branches, not individual tiny leaves.
export function visibilityGrid(T,model,skip=[]){
 const grid=new SpatialGrid();
 model.updateMatrixWorld(true);
 model.traverse(o=>{
  if(!o.isMesh||skip.includes(o)||skip.includes(o.parent))return;
  const {index,attributes:{position:p}}=o.geometry;
  const trees=o.material.name==='植被 · 顶点色';
  const read=(v,i)=>v.fromBufferAttribute(p,index?index.getX(i):i).applyMatrix4(o.matrixWorld);
  const a=new T.Vector3(),b=a.clone(),c=a.clone(),u=a.clone(),v=a.clone();
  for(let i=0;i<(index?index.count:p.count);i+=3){
   read(a,i);read(b,i+1);read(c,i+2);
   const top=Math.max(a.y,b.y,c.y),bottom=Math.min(a.y,b.y,c.y);
   if(top<.77||bottom>5.6)continue;
   if(trees&&u.subVectors(b,a).cross(v.subVectors(c,a)).lengthSq()<.0036)continue;
   const left=Math.min(a.x,b.x,c.x),right=Math.max(a.x,b.x,c.x);
   const low=Math.min(a.z,b.z,c.z),high=Math.max(a.z,b.z,c.z);
   grid.add({a:a.clone(),b:b.clone(),c:c.clone(),top,bottom,left,right,low,high,visit:0},left,low,right,high)
  }
 });
 return grid
}
export class CameraGuard {
 constructor(T,grid){
  this.grid=grid;this.hit=new T.Vector3();this.ray=new T.Ray();this.serial=0;this.reset()
 }
 reset(){this.scale=1}
 // The centre ray and four corner rays bound the near plane. Test faces from both sides.
 trace(ax,ay,az,bx,by,bz){
  const r=this.ray; r.origin.set(ax,ay,az);r.direction.set(bx-ax,by-ay,bz-az);
  const len=r.direction.length();if(len<.001)return 1;
  r.direction.multiplyScalar(1/len);
  const lo=Math.min(ax,bx),hi=Math.max(ax,bx),bot=Math.min(ay,by),top=Math.max(ay,by);
  const near=Math.min(az,bz),far=Math.max(az,bz);
  let fraction=1;const id=++this.serial;
  for(let i=cellCoord(lo);i<=cellCoord(hi);i++)
   for(let j=cellCoord(near);j<=cellCoord(far);j++){
    const idCell=cellId(i,j);
    const base=this.grid.cells.get(idCell),local=this.local?.cells.get(idCell);
    const items=local&&base?base.concat(local):local||base;
    if(!items)continue;
    for(const tri of items){
     if(tri.visit===id)continue;
     tri.visit=id;
     if(tri.left>hi||tri.right<lo||tri.bottom>top||tri.top<bot||tri.low>far||tri.high<near)continue;
     if(!r.intersectTriangle(tri.a,tri.b,tri.c,false,this.hit))continue;
     const d=this.hit.distanceTo(r.origin);
     if(d<=len)fraction=Math.min(fraction,Math.max(.015,(d-.32)/len))
    }
   }
  return fraction
 }
 adjust(p,ground,f,dt,aspect){
  f.blocked=false;f.clearance=1;
  if(f.distance<.25){this.reset();return f}
  const pivot=ground+1.57;
  let fraction=this.trace(p.x,pivot,p.z,f.x,f.y,f.z);
  const span=Math.min(.52,Math.max(.24,.18*Math.tan(f.fov*Math.PI/360)*aspect+.08));
  const sx=span*Math.cos(f.yaw),sz=-span*Math.sin(f.yaw);
  for(const side of [-1,1]){
   for(const h of [-1,1]){
    fraction=Math.min(fraction,this.trace(p.x,pivot+(h<0?-.58:.08),p.z,
     f.x+sx*side,f.y+h*.2,f.z+sz*side))
   }
  }
  // Contract immediately and damp the return. The pivot stays above the roof.
  this.scale=Math.min(fraction,1-(1-this.scale)*Math.exp(-6*Math.max(0,dt)));
  if(this.scale>.9999&&fraction===1)this.scale=1;
  f.clearance=this.scale;f.blocked=fraction<1;
  if(this.scale<1){
   f.x=p.x+(f.x-p.x)*this.scale;
   f.z=p.z+(f.z-p.z)*this.scale;
   f.y=pivot+(f.y-pivot)*this.scale;
   f.pitch-=.062*(1-this.scale);
   f.distance*=this.scale
  }
  return f
 }
}
