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
  const [tx,tz]=path[Math.min(path.length-1,k+Math.round(13+v*.84))];
  const angle=Math.atan2(x-tx,z-tz)-yaw,delta=Math.atan2(Math.sin(angle),Math.cos(angle))-.46*steer;
  const bend=j=>{
   const u=path[Math.min(path.length-1,k+j)],w=path[Math.min(path.length-1,k+j+18)];
   return Math.abs(Math.atan2(Math.sin(Math.atan2(u[0]-w[0],u[1]-w[1])-yaw),Math.cos(Math.atan2(u[0]-w[0],u[1]-w[1])-yaw)))
  };
  const target=Math.min(...[6,24,46,72,110,160].map(j=>Math.sqrt(2*6.4*j*.25+(bend(j)>.39?5.5:bend(j)>.17?9:20)**2)));
  return {gas:v<target,brake:v>target+1,left:delta>.003,right:delta<-.003,done:k>=path.length-5,deviation:dist(k)}
 }
}
