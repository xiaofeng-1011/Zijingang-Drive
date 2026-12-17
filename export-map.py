import math as M,json
from pathlib import Path
def xy(ll):
 lon,lat=ll
 f=1/298.257223563;b=6378137*(1-f)
 u,v=[M.atan((1-f)*M.tan(M.radians(t))) for t in (30.304,lat)]
 su,cu,sv,cv=M.sin(u),M.cos(u),M.sin(v),M.cos(v)
 L=x=M.radians(lon-120.08)
 for i in range(12):
  e,n=cv*M.sin(x),cu*sv-su*cv*M.cos(x)
  ss,cs=M.hypot(e,n),su*sv+cu*cv*M.cos(x)
  if not ss:return (0.,0.)
  sigma=M.atan2(ss,cs);sa=cu*e/ss;q=1-sa*sa
  c2=cs-2*su*sv/q if q else 0
  k=f/16*q*(4+f*(4-3*q))
  y=L+(1-k)*f*sa*(sigma+k*ss*(c2+k*cs*(2*c2*c2-1)))
  if abs(y-x)<1e-15: break
  x=y
 h=q*(6378137**2/b**2-1);A=1+h/16384*(4096+h*(-768+h*(320-175*h)));B=h/1024*(256+h*(-128+h*(74-47*h)))
 D=B*ss*(c2+B/4*(cs*(2*c2*c2-1)-B/6*c2*(4*ss*ss-3)*(4*c2*c2-3)))
 s=b*A*(sigma-D)/ss
 return round(e*s,3),round(n*s,3)
def polygons(f):
 g=f['geometry'];p=g['coordinates']
 return [[[xy(q) for q in r] for r in a] for a in ([p] if g['type']=='Polygon' else p)]

roads=json.loads(Path('../ZJG-Roads-06/roads.json').read_text(encoding='utf8'))['roads']
buildings=json.loads(Path('../zijingang-atlas/data/Footprints.geojson').read_text(encoding='utf8'))['features']
def convert(p):return [[round(x,1),round(-y,1)] for x,y in p]
data=dict(roads=[[r['kind'],r['widthM'],convert(r['points'])] for r in roads],
          buildings=[[convert(r) for r in poly] for f in buildings for poly in polygons(f)])
print(len(roads),len(data['buildings']))
Path('assets/atlas.json').write_text(json.dumps(data,separators=(',',':')),encoding='utf8')
