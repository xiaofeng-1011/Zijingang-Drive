// The renderer already expands each campus chunk in world coordinates.
// Inspect only chunks intersecting the car's immediate neighbourhood.
// All collision and camera data are replaced together, including after a teleport.
function localGeometry(T,chunks,spec,buffer,x,z){
 const radius=32, shapes=[], sight=new SpatialGrid();
 const x0=x-radius,x1=x+radius,z0=z-radius,z1=z+radius;
 const within=(a,b,c,d)=>!(a>x1||b>z1||c<x0||d<z0);
 for(const tile of chunks){
  const {mesh,b,instances,p}=tile;
  if(!mesh?.visible||!within(b[0]-7,b[2]-7,b[3]+7,b[5]+7))continue;
  if(instances){
   const [n,offset]=instances,parts=new Int32Array(buffer,offset,13*n);
   for(let i=0;i<n;i++){
    const cx=parts[n+i]/1000,cz=parts[n*3+i]/1000;
    if(cx<x0||cx>x1||cz<z0||cz>z1)continue;
    const [name,,lamp]=spec.prototypes[parts[i]/1000];
    // Bush prototypes have a crown only, without a solid trunk.
    if(!lamp&&/茶梅|杜鹃/.test(name))continue;
    const scale=Math.hypot(parts[n*4+i],parts[n*10+i])/1000;
    const r=(name==='庭院灯' ? .13 : .18)*scale;
    shapes.push([lamp?'lamp':'tree',cx,cz,cx,cz,Math.max(.105,r)])
   }
  }
  const xyz=mesh.geometry.attributes.position.array;
  const materials=p?new Uint8Array(buffer,p[4],p[1]):null;
  for(let k=0;k<xyz.length;k+=9){
   const ay=xyz[k+1],by=xyz[k+4],cy=xyz[k+7];
   const bottom=Math.min(ay,by,cy),top=Math.max(ay,by,cy);
   if(top<.36||bottom>5.8)continue;
   const ax=xyz[k],bx=xyz[k+3],cx=xyz[k+6],az=xyz[k+2],bz=xyz[k+5],cz=xyz[k+8];
   const left=Math.min(ax,bx,cx),right=Math.max(ax,bx,cx),low=Math.min(az,bz,cz),high=Math.max(az,bz,cz);
   if(!within(left,low,right,high))continue;
   if(top>=.77){
    sight.add({a:new T.Vector3(ax,ay,az),b:new T.Vector3(bx,by,bz),c:new T.Vector3(cx,cy,cz),
     left,right,low,high,top,bottom,visit:0},left,low,right,high)
   }
   if(!materials||bottom>1.36||top-bottom<.015)continue;
   const material=spec.names[materials[k/9]];
   // Atlas top rail, upright and metal crossbar share one contact type.
   const rail=(material==='chalk'&&top<1.21)||
     (material==='frame'&&Math.abs(bottom-.62)<.001&&Math.abs(top-.68)<.001);
   // Intersect vertical faces, including the uninterrupted handrail above the posts.
   // An elevated passage is left open when its underside clears the car.
   const h=Math.max(bottom+.005,Math.min(top-.005,rail?1.13:.64));
   let first=null;
   function cut(u,v,w,i,j,l){
    if((v<h)===(j<h))return;
    const f=(h-v)/(j-v),sx=u+(i-u)*f,sz=w+(l-w)*f;
    if(!first){first=[sx,sz];return}
    if(Math.abs(sx-first[0])+Math.abs(sz-first[1])<.0001)return;
    shapes.push([rail?'rail':material==='hedge'?'hedge':'building',first[0],first[1],sx,sz,rail ? .065 : .035])
   }
   cut(ax,ay,az,bx,by,bz);cut(bx,by,bz,cx,cy,cz);cut(cx,cy,cz,ax,ay,az)
  }
 }
 return {sight,shapes}
}
