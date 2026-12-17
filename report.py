"""Make a self-contained track replay from the accelerated Chrome test session."""
from pathlib import Path
import json,base64,hashlib
from build import ROOT,HTML
read=lambda p:json.loads((ROOT/p).read_text('utf8'))
result=read('verification.json')
assert result['sha256']==hashlib.sha256(HTML.read_bytes()).hexdigest()
assert result['tests']['tour.cjs']['exit']==0
tracks=[]
for i,c in enumerate(read('assets/courses.json')):
    r=read('review/'+c['id']+'.json')
    assert r['hud']['phase']=='done' and r['hud']['next']==r['checks']
    assert not (r['collisions'] or r['off'] or r['wheelsOff'] or r['wrong'])
    img=base64.b64encode((ROOT/f'review/complete{i}.png').read_bytes()).decode()
    tracks.append({**r,'img':'data:image/png;base64,'+img,'color':c['c'],'desc':c['desc']})
page="""<!doctype html><html lang="zh-CN"><meta charset=utf-8><meta name="viewport" content="width=device-width,initial-scale=1"><title>紫金港 DRIVE · 五条赛道实跑记录</title>
<style>
*{box-sizing:border-box}body{margin:0;background:#0b151f;color:#edfafb;font:15px/1.6 'Microsoft YaHei',sans-serif;font-variant-numeric:tabular-nums}main{max-width:1260px;margin:0 auto;padding:3vw}header,nav,.bar,.meta{display:flex;align-items:center;gap:14px;justify-content:space-between}h1,h2{margin:5px 0;line-height:1.35}small{letter-spacing:2px;color:#9cdacc;font-weight:bold}button{font:inherit;cursor:pointer;color:inherit;background:#152736;border:1px solid #314555;border-radius:10px;padding:10px 14px}nav{margin:24px 0 15px;gap:9px}nav button{text-align:left;flex:1;font-weight:700}nav b{color:var(--tone);margin-right:9px}nav span{display:block;color:#becfda;font-size:13px;font-weight:400;margin-top:4px}
button:hover,button[aria-pressed=true]{border-color:var(--tone);background:#203847}section{display:grid;grid-template-columns:1.15fr 1fr;gap:24px}figure{margin:0}canvas,img{display:block;width:100%;border-radius:13px}canvas{background:#132734}img{margin-top:18px}p,footer{color:#a7bfcd}footer{margin-top:20px;font-size:13px;overflow-wrap:anywhere}input{min-width:0;flex:1;accent-color:var(--tone)}.bar{padding:12px 0;gap:10px}.bar button{padding:6px 12px}.meta{border-block:1px solid #304754;padding:12px 0;gap:5px}.meta span{font-size:13px;color:#aac5d4}.meta strong{display:block;color:#f3fafb;font-size:19px}#tag{color:#8eefc5}#info{color:var(--tone)}h2{font-size:27px}#caption{font-size:13px}
@media(max-width:850px){section{grid-template-columns:1fr}nav{display:grid;grid-template-columns:repeat(2,1fr)}nav button{padding:8px}header{align-items:start;flex-direction:column;gap:3px}h1{font-size:25px}.meta strong{font-size:16px}.meta{flex-wrap:wrap}main{padding:18px}.bar{font-size:13px}}
</style>
<main><header><div><small>ZIJINGANG　/　DRIVE　23</small><h1>五条长赛道 · 实跑记录</h1></div><b id=tag>5 / 5 完赛　·　40.85 km　·　零碰撞</b></header>
<nav></nav><section><figure><canvas width=1200 height=1020 aria-label="校园路网与车辆位置"></canvas>
<div class=bar><button id=play>回放 ×30</button><input type=range id=seek min=0 step=1 aria-label="回放进度"><output id=stamp></output></div>
<div id=info></div></figure>
<article><small id=caption></small><h2></h2><p id=desc></p><div class=meta></div><img alt="游戏完赛截图"></article></section>
<footer>切换赛道后，拖动进度条可查看沿途车速和检查点。彩线是本次车辆轨迹，浅色线是尚未回放的部分。地图数据 © OpenStreetMap contributors。<br>
测试在桌面 Chrome 离线版的临时副本中进行，使用默认晴天。脚本每 0.05 秒更新一次油门、刹车和转向，物理模拟每秒 120 步。加速推进游戏时间，间隔渲染，未传送或跳过检查点。每次控制更新后检查车身中心及四轮路面，每约 4 米记录一个轨迹点。结算时间取自游戏。<br>离线文件 SHA-256　HASH</footer></main>
<script>
const data=DATA,atlas=ATLAS,$=s=>document.querySelector(s),pen=$('canvas').getContext('2d'),slider=$('#seek'),play=$('#play');
const bg=document.createElement('canvas');bg.width=1200;bg.height=1020;
const g=bg.getContext('2d');g.setTransform(.5,0,0,.5,765,540);
function path(c,ps){ps.forEach(([x,z],i)=>i?c.lineTo(x,z):c.moveTo(x,z))}
g.fillStyle='#263e4a';for(const rings of atlas.buildings){g.beginPath();rings.forEach(r=>path(g,r));g.fill('evenodd')}
for(const [k,w,p] of atlas.roads){g.beginPath();path(g,p);g.lineWidth=Math.max(3,w);g.strokeStyle=k==='path'?'#29434e':'#406071';g.stroke()}
function clock(t){const n=Math.floor(t*100+.00001),pad=x=>String(x).padStart(2,'0');return pad(Math.floor(n/6000))+':'+pad(Math.floor(n/100)%60)+'.'+pad(n%100)}
let idx,raf=0;
function draw(){
 const r=data[idx],i=+slider.value,[time,d,x,z,v,n]=r.trace[i],c=pen;
 c.resetTransform();c.clearRect(0,0,1200,1020);c.drawImage(bg,0,0);
 c.setTransform(.5,0,0,.5,765,540);c.lineCap=c.lineJoin='round';
 for(const [last,color,width] of [[r.trace.length-1,'#05121c',27],[r.trace.length-1,'#92aab5',16],[i,r.color,16]]){
  c.beginPath();for(let j=0;j<=last;j++)c.lineTo(r.trace[j][2],r.trace[j][3]);
  c.strokeStyle=color;c.lineWidth=width;c.stroke()
 }
 c.fillStyle='white';c.strokeStyle='#0b1720';c.lineWidth=7;c.beginPath();c.arc(x,z,24,0,Math.PI*2);c.fill();c.stroke();
 c.fillStyle='#ccdae2';c.font='bold 40px Arial';c.fillText('↑ N',635,-940);
 $('#stamp').textContent=clock(i===r.trace.length-1?r.hud.time:time);
 $('#info').textContent=(d/1000).toFixed(2)+' km　·　'+Math.round(v*3.6)+' km/h　·　检查点 '+n+' / '+r.checks
}
function stop(){cancelAnimationFrame(raf);raf=0;play.textContent='回放 ×30'}
function select(i){
 stop();idx=i;const r=data[i];document.body.style.setProperty('--tone',r.color);
 document.querySelectorAll('nav button').forEach((b,j)=>b.setAttribute('aria-pressed',i===j));
 $('h2').textContent=r.name;$('#desc').textContent=r.desc;$('#caption').textContent='0'+(i+1)+'　/　'+(r.car==='yunchi'?'云驰 RS':'望舒 ST')+'　/　晴天';
 $('.meta').innerHTML=[['用时',clock(r.hud.time)],['检查点',r.hud.next+' / '+r.checks],['碰撞',r.collisions],['车轮驶离路面',r.wheelsOff]].map(([a,b])=>'<span>'+a+'<strong>'+b+'</strong></span>').join('');
 $('img').src=r.img;slider.value=slider.max=r.trace.length-1;draw()
}
data.forEach((r,i)=>{const el=document.createElement('button');el.style.setProperty('--tone',r.color);el.innerHTML='<b>0'+(i+1)+'</b>'+r.name+'<span>'+(r.hud.total/1000).toFixed(2)+' km　'+clock(r.hud.time)+'</span>';el.onclick=()=>select(i);$('nav').append(el)});
slider.oninput=()=>{stop();draw()};play.onclick=()=>{
 if(raf)return stop();const a=data[idx].trace;let j=+slider.value;if(j===a.length-1)j=0;
 const start=performance.now(),t=a[j][0];play.textContent='暂停';
 function frame(now){while(j<a.length-1&&a[j+1][0]<=t+(now-start)*.03)j++;slider.value=j;draw();if(j===a.length-1)stop();else raf=requestAnimationFrame(frame)}
 raf=requestAnimationFrame(frame)
};select(0)
</script></html>"""
pack=lambda o:json.dumps(o,ensure_ascii=False,separators=(',',':'))
(ROOT/'review/index.html').write_text(page.replace('HASH',result['sha256']).replace('ATLAS',pack(read('assets/atlas.json'))).replace('DATA',pack(tracks)),'utf8')
