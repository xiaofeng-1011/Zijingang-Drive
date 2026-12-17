// Project only ground faces into a sparse grid. The contact system handles obstacles separately.
function makeGround(T,model,allowed=['road','walk','pavement','lawn','path','surround','mown']){
 const types=new Set(allowed);
 const cells=new Map(),cell=x=>Math.floor(x/8),key=(x,z)=>x*1000+z;
 model.updateMatrixWorld(true);
 model.traverse(o=>{
  if(!o.isMesh||!types.has(o.material.name))return;
  const {index,attributes:{position:p}}=o.geometry;
  const vertex=i=>new T.Vector3().fromBufferAttribute(p,index?index.getX(i):i).applyMatrix4(o.matrixWorld);
  for(let i=0;i<(index?index.count:p.count);i+=3){
   const a=vertex(i),b=vertex(i+1),c=vertex(i+2);
   if(Math.max(a.y,b.y,c.y)>.26||Math.min(a.y,b.y,c.y)<-.01)continue;
   const ux=b.x-a.x,uz=b.z-a.z,vx=c.x-a.x,vz=c.z-a.z,det=ux*vz-uz*vx;
   if(Math.abs(det)<1e-7)continue;
   const t={a,b,c,ux,uz,vx,vz,det,type:o.material.name};
   for(let x=cell(Math.min(a.x,b.x,c.x));x<=cell(Math.max(a.x,b.x,c.x));x++)
    for(let z=cell(Math.min(a.z,b.z,c.z));z<=cell(Math.max(a.z,b.z,c.z));z++){
     const k=key(x,z);if(!cells.has(k))cells.set(k,[]);cells.get(k).push(t)
    }
  }
 });
 return (x,z)=>{
  let height=-1,type='void';
  for(const t of cells.get(key(cell(x),cell(z)))||[]){
   const {a,b,c,ux,uz,vx,vz,det}=t,dx=x-a.x,dz=z-a.z;
   const u=(dx*vz-dz*vx)/det,v=(dz*ux-dx*uz)/det;
   if(u<-.00002||v<-.00002||u+v>1.00002)continue;
   const h=a.y+(b.y-a.y)*u+(c.y-a.y)*v;
   if(h>height){height=h;type=t.type==='stone'?'deck':t.type}
  }
  return {height:Math.max(0,height),type}
 }
}
