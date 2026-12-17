export class BestTime{
 constructor(getStore,id='south'){
  this.key=id==='south'?'zijingang.south489.best.v1':'zijingang.'+id+'.best.v1';this.value=null;this.local=false;
  try{
   this.store=getStore();
   this.read();this.local=true
  }catch{this.store=null}
 }
 read(){
  const n=Number(this.store.getItem(this.key));
  if(Number.isSafeInteger(n)&&n>0&&(!this.value||n<this.value))this.value=n
 }
 finish(seconds){
  const score=Math.max(1,Math.floor(seconds*100+1e-6));
  if(this.store){try{this.read()}catch{this.local=false}}
  const previous=this.value,improved=!previous||score<previous;
  if(improved){
   this.value=score;
   try{this.store.setItem(this.key,String(score));this.local=true}catch{this.local=false}
  }
  return {score,previous,improved,best:this.value,local:this.local}
 }
}
