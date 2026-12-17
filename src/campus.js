// Atlas scene. Lengths in metres, +X east, +Z south. Only build nearby tile buffers.
async function createCampus(T,data,model,scene,sun,renderer,lighting,weatherFX){
 const spec=data.campus;
 const stream=new Blob([decode(data.campusZip)]).stream().pipeThrough(new DecompressionStream('gzip'));
 data.campusZip=null;
 const buffer=await new Response(stream).arrayBuffer();
 if(buffer.byteLength!==spec.bytes)throw Error('校园模型数据不完整');
 const layer=new T.Group(),roads=new T.Group(),materials=new Map(),wet=[];
 model.traverse(o=>{if(o.isMesh)materials.set(o.material.name,o.material)});
 const old=model.children.filter(o=>/^(区块|西侧建筑群)/.test(o.name));
 if(old.length!==5)throw Error('南门图层不匹配');
 scene.add(layer);layer.add(roads);layer.visible=false;
 const paint=new T.MeshStandardMaterial({vertexColors:true,roughness:.84,side:T.DoubleSide});
 paint.name='district';lighting.bind(paint);
 function unpack([n,t,po,io,co]){
  const d=new Int32Array(buffer,po,3*n),idx=new Uint32Array(buffer,io,3*t);
  const pos=new Float32Array(n*3),face=new Uint32Array(t*3);
  for(let j=0;j<3;j++){
   let a=0;
   for(let i=0;i<n;i++)pos[3*i+j]=(a+=d[j*n+i])*.001;
   for(let i=0;i<t;i++)face[3*i+j]=idx[j*t+i]
  }
  return {pos,face,color:new Uint8Array(buffer,co,t)}
 }
 function mesh(pos,face,attr,mat,cast){
  lighting.bind(mat);
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.BufferAttribute(pos,3));
  if(face)geo.setIndex(new T.BufferAttribute(face,1));
  if(mat===paint)geo.setAttribute('color',new T.BufferAttribute(attr,3,true));
  else geo.setAttribute('uv',new T.BufferAttribute(attr,2));
  geo.computeVertexNormals();geo.computeBoundingSphere();
  const o=new T.Mesh(geo,mat);o.castShadow=cast;o.receiveShadow=true;
  return o
 }
 for(const [name,pack] of spec.terrain){
  const {pos,face}=unpack(pack),uv=new Float32Array(pos.length/3*2);
  const [w,h]=({road:[6,6],river:[18,7],water:[18,7],lawn:[16,16]})[name]||[5,5];
  for(let i=0,j=0;i<pos.length;i+=3){uv[j++]=(pos[i]+1024)/w;uv[j++]=(pos[i+2]-1100)/h}
  const mat=materials.get(name)||new T.MeshStandardMaterial({name,color:new T.Color(...spec.colors[spec.names.indexOf(name)]),side:T.DoubleSide});
  const o=mesh(pos,face,uv,mat,false);
  (['road','walk','pavement','path','stone','curb'].includes(name)?roads:layer).add(o);
  if(name==='water'||name==='river')for(let i=0;i<face.length;i+=3){
   const a=face[i]*3,b=face[i+1]*3,c=face[i+2]*3;
   wet.push([pos[a],pos[a+2],pos[b],pos[b+2],pos[c],pos[c+2]])
  }
 }
 // Bridge the short paving seam between the two 11 m carriageways on Yishan Road.
 // Use the same mesh for visible asphalt and wheel contact in both campus modes.
 {
  const [a,b]=[data.atlas.roads[489][2][0],data.atlas.roads[328][2].at(-1)];
  const len=Math.hypot(b[0]-a[0],b[1]-a[1]),dx=(b[0]-a[0])/len,dz=(b[1]-a[1])/len;
  const xyz=[],uv=[],edge=[];
  for(const t of [0,.32,.68,1]){
   for(const side of [-4.9,4.9]){
    const x=a[0]+dx*len*t-side*dz,z=a[1]+dz*len*t+side*dx;
    xyz.push(x,(t===0||t===1) ? .114 : .125,z);uv.push((x+1024)/6,(z-1100)/6)
   }
   const j=xyz.length/3-2;
   if(j)edge.push(j-2,j-1,j,j,j-1,j+1)
  }
  roads.add(mesh(new Float32Array(xyz),new Uint32Array(edge),new Float32Array(uv),materials.get('road'),false))
 }
 const paved=makeGround(T,roads,['road','walk','pavement','path','stone','curb']),isWet=region(wet);
 const land=makeGround(T,layer,['lawn']);
 function surface(x,z){
  const deck=paved(x,z);
  if(deck.type!=='void')return deck;
  if(isWet(x,z))return {type:'water',height:0};
  const grass=land(x,z);
  return grass.type==='void'?{type:'surround',height:.021}:grass
 }
 const palette=spec.colors.map(c=>c.map(x=>Math.min(255,Math.round(x*255))));
 const prototypes=spec.prototypes.map(([,p])=>unpack(p));
 const types=spec.names.map(name=>weatherFX.kind(name));
 // Light centres from the same transformed vertices as the lamp heads.
 const bulbs=prototypes.map(({pos,face,color},id)=>{
  if(!spec.prototypes[id][2])return null;
  const sum=[0,0,0];let n=0;
  face.forEach((p,k)=>{if(types[color[Math.floor(k/3)]]===2){n++;for(let j=0;j<3;j++)sum[j]+=pos[p*3+j]}});
  return sum.map(v=>v/n)
 });
 for(const [,,,,inst] of spec.tiles)if(inst){
  const [n,off]=inst,a=new Int32Array(buffer,off,n*13);
  for(let i=0;i<n;i++){
   const bulb=bulbs[a[i]/1000];if(!bulb)continue;
   const f=j=>a[n*j+i]*.001;
   weatherFX.addLamp(...[0,1,2].map(j=>f(j+1)+bulb.reduce((v,q,k)=>v+q*f(4+3*j+k),0)))
  }
 }
 function expand(pack,inst){
  const parts=inst?new Int32Array(buffer,inst[1],inst[0]*13):null;
  const n=inst?inst[0]:1;
  let length=pack?pack[1]*9:0;
  if(parts)for(let i=0;i<n;i++)length+=prototypes[parts[i]/1000].face.length*3;
  const positions=new Float32Array(length),colors=new Uint8Array(length),flags=new Uint8Array(length/3);
  for(let i=0,k=0;i<n;i++){
   const {pos,face,color}=parts?prototypes[parts[i]/1000]:unpack(pack);
   const a=j=>parts[j*n+i]*.001;
   const m=parts?[a(1),a(2),a(3),a(4),a(5),a(6),a(7),a(8),a(9),a(10),a(11),a(12)]:null;
   for(let j=0;j<face.length;j++){
    const p=face[j]*3,x=pos[p],y=pos[p+1],z=pos[p+2],rgb=palette[color[Math.floor(j/3)]];
    positions[k]=m?m[0]+m[3]*x+m[4]*y+m[5]*z:x;
    positions[k+1]=m?m[1]+m[6]*x+m[7]*y+m[8]*z:y;
    positions[k+2]=m?m[2]+m[9]*x+m[10]*y+m[11]*z:z;
    flags[k/3]=types[color[Math.floor(j/3)]];
    colors[k]=rgb[0];colors[k+1]=rgb[1];colors[k+2]=rgb[2];k+=3
   }
  }
  const tile=mesh(positions,null,colors,paint,true);
  tile.geometry.setAttribute("surfaceKind",new T.BufferAttribute(flags,1));return tile
 }
 const chunks=[];
 for(const [i,j,p,b,instances] of spec.tiles){
  if(p)chunks.push({p,b,r:435});
  if(instances)chunks.push({instances,b:[i*140,0,j*140,140*(i+1),0,140*(j+1)],r:275})
 }
 let lastX=Infinity,lastZ=Infinity,tileRange=435,instanceRange=275;
 function light(x,z){
  sun.target.position.set(x,1,z);
  renderer.shadowMap.needsUpdate=true
 }
 function setQuality(cfg){
  if(!cfg)return;
  tileRange=cfg.tileRange||435;
  instanceRange=cfg.instanceRange||275;
  const aniso=Math.min(cfg.anisotropy||8,renderer.capabilities.getMaxAnisotropy());
  materials.forEach(m=>{if(m?.map){m.map.anisotropy=aniso;m.map.needsUpdate=true}});
  lastX=Infinity;
 }
 function update(x,z,world,guard){
  if(!layer.visible||Math.hypot(x-lastX,z-lastZ)<12)return;
  lastX=x;lastZ=z;
  for(const tile of chunks){
   const {p,b,instances}=tile;
   const r=instances?instanceRange:tileRange;
   const d=Math.hypot(Math.max(b[0]-x,0,x-b[3]),Math.max(b[2]-z,0,z-b[5]));
   if(d<r&&!tile.mesh){tile.mesh=expand(p,instances);layer.add(tile.mesh)}
   if(!tile.mesh)continue;
   tile.mesh.visible=d<r;
   if(d>r+145){layer.remove(tile.mesh);tile.mesh.geometry.dispose();tile.mesh=null}
  }
  const near=localGeometry(T,chunks,spec,buffer,x,z);
  world.local=shapeGrid(near.shapes);
  guard.local=near.sight;
  if(Math.hypot(sun.target.position.x-x,sun.target.position.z-z)>65||renderer.shadowMap.needsUpdate)light(x,z)
 }
 function enable(on){
  old.forEach(o=>o.visible=!on);layer.visible=on;
  // The sky controller combines this visibility mode with time and cloud cover.
  lastX=Infinity;
  if(!on)light(-290,721);else renderer.shadowMap.needsUpdate=true
 }
 const atlas=drawAtlas(data.atlas,wet);
 return {atlas,enable,update,setQuality,surface,old,isWet,waterAt:(x,z)=>isWet(x,z)&&paved(x,z).type==='void',active:()=>layer.visible}
}

const west=-2080,north=-1350,spanX=3240,spanZ=2570;
function drawAtlas(plan,wet){
 const map=document.createElement('canvas');map.width=spanX;map.height=spanZ;
 const c=map.getContext('2d');c.fillStyle='#192f36';c.fillRect(0,0,spanX,spanZ);c.translate(-west,-north);
 function trace(ps){ps.forEach(([x,z],i)=>i?c.lineTo(x,z):c.moveTo(x,z))}
 c.fillStyle=c.strokeStyle='#226184';c.lineWidth=1;
 for(const [x,z,b,d,m,n] of wet){c.beginPath();trace([[x,z],[b,d],[m,n]]);c.closePath();c.fill();c.stroke()}
 c.fillStyle='#47606a';
 for(const rings of plan.buildings){c.beginPath();rings.forEach(trace);c.fill('evenodd')}
 c.lineJoin=c.lineCap='round';
 for(const [type,w,points] of plan.roads){
  if(!points.length)continue;
  c.beginPath();trace(points);c.strokeStyle=type==='path'?'#557278':'#a6c0c6';c.lineWidth=type==='path'?2:Math.max(4,w);c.stroke()
 }
 return map
}
function mountAtlas(map,sim,travel){
 const spots=[['南大门',sim.start[0],sim.start[2],0],['启真湖北岸',194,-318,-1.38],['藕舫路',548.04,178.03,-.026],['体育馆南侧',427.71,-357.52,1.729],['遵义路',292.89,516.12,1.571],['主图书馆',-507,-214,-1.57],['西区北段',-929.55,-542.28,-2.686],['五常港路',-1330.1,66.67,1.567],['西区南段',-930.66,469.62,1.548]];
 const field=$('atlasField');
 field.style.backgroundImage='url("'+map.toDataURL()+'")';
 function place(el,x,z){
  el.style.left=((x-west)/spanX*100)+'%';el.style.top=((z-north)/spanZ*100)+'%'
 }
 spots.forEach(([name,x,z,yaw],i)=>{
  const pin=document.createElement('button'),item=document.createElement('button');
  pin.title=name;pin.ariaLabel='前往'+name;pin.textContent=i+1;
  item.innerHTML='<b>0'+(i+1)+'</b>'+name;
  place(pin,x,z);field.append(pin);$('places').append(item);
  item.onfocus=item.onmouseenter=()=>pin.classList.add('focus');
  item.onblur=item.onmouseleave=()=>pin.classList.remove('focus');
  pin.onclick=item.onclick=()=>travel(name,x,z,yaw)
 });
 return ()=>{
  place($('here'),sim.x,sim.z);
  $('here').style.rotate=-sim.yaw+'rad';
  $('atlasPanel').showModal();$('atlasPanel').scrollTop=0
 }
}

