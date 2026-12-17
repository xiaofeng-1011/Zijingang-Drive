const weatherNames={sunny:'晴天',cloudy:'阴天',rain:'雨天',snow:'雪天'};
function weatherIcon({weather,minute}){
 return ({cloudy:'Cloud',rain:'Rain',snow:'Snow'})[weather]||(minute<360||minute>=1080?'Moon':'Sun')
}
// A preview edits a local copy. Only the Apply button commits it to the game clock.
function environmentUI({onOpen,onClose}){
 const panel=$('envPanel'),preview=$('envPreview'),slider=$('envTime');
 const presets=panel.querySelectorAll('[data-minute]'),speeds=panel.querySelectorAll('[data-period]');
 const pressed=(button,state)=>button.setAttribute('aria-pressed',String(state));
 let edit=null,orbit=0,drag=null;
 function draw(){
  const minute=Math.floor(edit.minute),label=envTimeText(minute);
  for(const w of Object.keys(weatherNames))pressed($(w),edit.weather===w);
  slider.value=minute;
  slider.setAttribute('aria-valuetext',label);
  $('envTimeValue').value=label;
  presets.forEach(button=>pressed(button,+button.dataset.minute===minute));
  speeds.forEach(button=>pressed(button,+button.dataset.period===edit.period));
  pressed($('envDynamic'),!!edit.dynamic);
  $('envDuration').textContent=edit.period?edit.period+' 分钟一昼夜':'时间静止';
 }
 function open(settings,inDrive=false){
  if(panel.open)return;
  edit={...settings};orbit=0;drag=null;
  panel.classList.toggle('inDrive',inDrive);
  draw();
  panel.showModal();
  $('envSide').scrollTop=0;
  onOpen();
 }
 function close(apply){
  if(!panel.open)return;
  const result=apply?{...edit}:null;
  edit=null;drag=null;
  panel.close();
  onClose(result);
 }
 function refresh(settings,local=true){
  const label=envTimeText(settings.minute);
  const icon=weatherIcon(settings);
  $('envHomeTime').textContent=label;
  $('envOpen').querySelector('use').setAttribute('href','#env'+icon+'Icon');
  $('envOpen').title='环境设置 (E) · '+weatherNames[settings.weather]+' '+label+(settings.dynamic?' · 动态天气':'')+(local?'':' · 仅本次打开有效');
  $('envStorage').hidden=local;
 }
 for(const w of Object.keys(weatherNames))$(w).onclick=()=>{
  edit.weather=w;edit.cloudy=w!=='sunny';draw()
 };
 slider.oninput=()=>{edit.minute=slider.valueAsNumber;draw()};
 presets.forEach(button=>button.onclick=()=>{edit.minute=+button.dataset.minute;draw()});
 speeds.forEach(button=>button.onclick=()=>{edit.period=+button.dataset.period;draw()});
 $('envDynamic').onclick=()=>{edit.dynamic=!edit.dynamic;draw()};
 $('envReset').onclick=()=>{edit={...ENV_DEFAULTS};draw()};
 $('envBack').onclick=()=>close(false);
 $('envApply').onclick=()=>close(true);
 panel.oncancel=e=>{e.preventDefault();close(false)};

 preview.onpointerdown=e=>{
  if(!e.isPrimary||e.button!==0||e.target.closest('button')||panel.classList.contains('inDrive'))return;
  preview.setPointerCapture(e.pointerId);
  drag={id:e.pointerId,x:e.clientX,base:orbit};
 };
 preview.onpointermove=e=>{
  if(drag?.id===e.pointerId)orbit=drag.base+(e.clientX-drag.x)*Math.PI*2/preview.clientWidth;
 };
 preview.onlostpointercapture=preview.onpointercancel=preview.onpointerup=e=>{
  if(drag?.id===e.pointerId)drag=null;
 };
 return {open,active:()=>panel.open,draft:()=>edit,angle:()=>orbit,refresh};
}
