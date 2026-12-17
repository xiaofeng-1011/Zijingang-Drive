"""Compiled courses are shipped in assets/courses.json. Regeneration uses only the campus road atlas."""
import math,json
from pathlib import Path
assets=Path(__file__).resolve().parent/'assets'
roads=json.loads((assets/'atlas.json').read_text(encoding='utf8'))['roads']
def route(i): return roads[i][2]
def loop(points,i):
 a,b=points[i:i+2]
 mid=[round((x+y)/2,3) for x,y in zip(a,b)]
 return [mid]+points[i+1:]+points[1:i+1]+[mid]
def join(*parts):
 pts=[]
 for part in parts:
  for p in part:
   if not pts or math.dist(pts[-1],p)>.05:pts.append(p)
 return pts
lake=join(*[route(i)[::-1] for i in [282,490,489,328,283,281]],route(6)[-2::-1][:1])
west=route(551)
west=west[:1]+[[-990.4,503],[-989.5,500],[-987,497.6],[-983,496.9]]+west[2:]
lake=[p if i<15 or i>22 else [p[0],round(p[1]+1.9,2)] for i,p in enumerate(lake)]
lake[-1]=[589.0,-383.2]
courses=[]
def add(id,name,level,kind,desc,pts,finish,width,turns):
 dist=sum(math.dist(a,b) for a,b in zip(pts,pts[1:]))
 cues=[]
 for idx,direction,text in turns:
  d=sum(math.dist(a,b) for a,b in zip(pts[:idx],pts[1:idx+1]))
  cues.append([round(d,2),direction,text])
 courses.append(dict(id=id,name=name,level=level,kind=kind,desc=desc,xyz=[[x,.115,z] for x,z in pts],finish=finish,width=width,cues=cues,loop=pts[0]==pts[-1]))
 print(name,round(dist,1),len(pts))
add('lake','启真湖飞驰','入门','冲刺','从主图书馆向东出发，沿宜山路跨过启真湖。过桥后保持直行，从体育馆南侧冲线。',lake,'体育馆南侧',7.4,[(8,'up','沿主路向东'),(19,'up','驶向启真湖'),(24,'up','直行过桥')])
add('crescent','月牙楼弧线','入门','短途','沿月牙楼外侧连续左转，保持平稳车速。驶出最后的左弯后，从西侧直道冲线。',route(127),'月牙楼西侧',5.3,[(4,'left','进入左弯'),(9,'left','沿弧线左转'),(13,'left','向左出弯')])
add('oufang','藕舫路竞速','进阶','冲刺','从校区东南侧一路向北。经过缓弯后沿主路向左，越过体育馆西侧的终点线。',route(237)[2:-6],'藕舫路北段',6.6,[(6,'up','沿藕舫路向北'),(15,'left','向左跟随主路'),(20,'up','穿过路口'),(25,'right','沿主路向右')])
add('west','西区技巧环','挑战','单圈','顺时针绕行西区南段。直道尽头提前减速，穿过南侧连续弯后右转回到起点。',loop(west,4),'西区南段',6.4,[(1,'right','直道末端右转'),(4,'right','右转进入南段'),(8,'right','向右切入短弯'),(10,'left','接左弯'),(12,'right','沿路右转'),(17,'right','右转回直道')])
(assets/'courses.json').write_text(json.dumps(courses,ensure_ascii=False,indent=1),encoding='utf8')
