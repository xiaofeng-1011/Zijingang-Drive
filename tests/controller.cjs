// Test harness only. Drive at moderate speed using binary pedal and steering inputs.
module.exports=function controller(points){
 const path=[];
 for(let i=1;i<points.length;i++){
  const [x,,z]=points[i-1],dx=points[i][0]-x,dz=points[i][2]-z;
  const n=Math.ceil(Math.hypot(dx,dz)*4);
  for(let j=0;j<n;j++)path.push([x+dx*j/n,z+dz*j/n])
 }
 let k=0;
 return state=>{
  const {x,z,yaw,v,steer}=state;
  const dist=j=>Math.hypot(path[j][0]-x,path[j][1]-z);
  for(let j=k;j<Math.min(path.length,k+100);j++)if(dist(j)<dist(k))k=j;
  const [tx,tz]=path[Math.min(path.length-1,k+Math.round(23+v*.65))];
  const angle=Math.atan2(x-tx,z-tz)-yaw,delta=Math.atan2(Math.sin(angle),Math.cos(angle))-.46*steer;
  const target=z<667?8.8:16;
  return {gas:v<target,brake:v>target+1,left:delta>.003,right:delta<-.003,done:k>=path.length-5,deviation:dist(k)}
 }
}
