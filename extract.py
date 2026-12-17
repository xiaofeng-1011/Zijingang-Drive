"""Derive driving proxies from the exported gate mesh in Three.js coordinates."""
import struct,json,math,collections
from pathlib import Path
root=Path(__file__).resolve().parent
data=(root/'assets/Zijingang-South-Gate.glb').read_bytes()
n=struct.unpack_from('<I',data,12)[0]
doc=json.loads(data[20:20+n])
def read(i):
 a=doc['accessors'][i];v=doc['bufferViews'][a['bufferView']]
 assert 'byteStride' not in v and not a.get('sparse')
 f='<'+{'SCALAR':'','VEC3':'3'}[a['type']]+{5123:'H',5125:'I',5126:'f',5121:'B'}[a['componentType']]
 pos=28+n+v['byteOffset']+a.get('byteOffset',0)
 return list(struct.iter_unpack(f,data[pos:pos+struct.calcsize(f)*a['count']]))
def meshes():
 for j,o in enumerate(doc['nodes']):
  assert not any(k in o for k in ['matrix','rotation','scale'])
  x,y,z=o.get('translation',[0,0,0])
  for p in doc['meshes'][o['mesh']]['primitives']:
   name=doc['materials'][p['material']]['name']
   vs=[(a+x,b+y,c+z) for a,b,c in read(p['attributes']['POSITION'])]
   ids=iter(k for k, in read(p['indices']))
   yield j,name,vs,list(zip(ids,ids,ids))
def sections(vs,faces,h):
 for f in faces:
  a,b,c=(vs[k] for k in f)
  pts=[]
  for p,q in ((a,b),(b,c),(c,a)):
   if (p[1]<h)==(q[1]<h):continue
   t=(h-p[1])/(q[1]-p[1])
   pts.append(tuple(round(p[i]+t*(q[i]-p[i]),4) for i in (0,2)))
  if len(pts)==2 and pts[0]!=pts[1]:yield pts
def components(vs,faces):
 parent=list(range(len(vs)))
 def find(i):
  while parent[i]!=i:
   parent[i]=parent[parent[i]]
   i=parent[i]
  return i
 for a,b,c in faces:
  a=find(a);parent[find(b)]=a;parent[find(c)]=a
 groups=collections.defaultdict(list)
 for i,v in enumerate(vs):groups[find(i)].append(v)
 return groups.values()

def pole(points):
 x=sum(p[0] for p in points)/len(points)
 z=sum(p[-1] for p in points)/len(points)
 return x,z,max(math.hypot(a-x,b-z) for a,*_,b in points)

def bake():
 walls=set();wet=[];decks=[]
 def edge(tag,a,b,r):
  a,b=sorted((tuple(a),tuple(b)))
  walls.add((tag,*(round(c,4) for c in (*a,*b,r))))
 for j,name,v,f in meshes():
  if j==8 or (j in (3,6,7,9,10,11) and name in {'pavement','road','walk','path','lawn','surround','stone','mown'}):
   for tri in f:
    a,b,c=(v[k] for k in tri)
    if j!=8 and (min(a[1],b[1],c[1])<-.01 or max(a[1],b[1],c[1])>.26):continue
    if abs((b[0]-a[0])*(c[2]-a[2])-(b[2]-a[2])*(c[0]-a[0]))<1e-6:continue
    (wet if j==8 else decks).append([round(t[i],4) for t in (a,b,c) for i in (0,2)])
  if 12<=j<=15:
   for group in components(v,f):
    if len(group)!=10 or min(p[1] for p in group)>.6 or max(p[1] for p in group)<2.5:continue
    x,z,r=pole(sorted(group,key=lambda p:p[1])[:5])
    edge('tree',(x,z),(x,z),max(.11,r))
  if j in (16,17):
   pts=[p for pair in sections(v,f,.55) for p in pair]
   while pts:
    a=pts.pop()
    group=[p for p in pts if math.dist(p,a)<.45]
    pts=[p for p in pts if math.dist(p,a)>=.45]
    xs,zs=zip(a,*group)
    x,z=(min(xs)+max(xs))/2,(min(zs)+max(zs))/2
    edge('lamp',(x,z),(x,z),max(.115,(max(xs)-min(xs))*.55))
  if j in (6,7) and name=='chalk':
   pts=[p for pair in sections(v,f,.55) for p in pair]
   mid=(min(pts)[0]+max(pts)[0])/2
   for side in (-1,1):
    xs,zs=zip(*(p for p in pts if side*(p[0]-mid)>0))
    x=(min(xs)+max(xs))/2
    edge('rail',(x,min(zs)+.12),(x,max(zs)-.12),(max(xs)-min(xs))/2+.015)
  if j in (0,1,3,5,18):
   tag='gate' if j<=1 else 'building' if j==18 else 'hedge' if name=='hedge' else 'rail' if name=='chalk' else 'base'
   for a,b in sections(v,f,1.15 if j==3 and name=='chalk' else .55):
    edge(tag,a,b,.035)
 counts=collections.Counter(row[0] for row in walls)
 assert counts['tree']==392 and counts['lamp']==58,counts
 result=dict(shapes=sorted(walls),water=wet,decks=decks)
 (root/'assets/colliders.json').write_text(json.dumps(result,separators=(',',':')),encoding='utf8')
 print(counts,'water faces',len(wet),'dry faces',len(decks))
if __name__=='__main__':bake()
