"""Zijingang DRIVE - shared platform. Blender --background --factory-startup --python cars.py -- rs (or st)."""
import bpy, math, bmesh, json, collections, sys
from pathlib import Path
from math import sin,cos,atan2,sqrt,pi,exp,radians
from mathutils import Vector,Matrix
variant=sys.argv[sys.argv.index('--')+1] if '--' in sys.argv else 'rs'
assert variant in ('st','rs')
rs=variant=='rs'
label='Yunchi-RS' if rs else 'Wangshu-ST'
D=bpy.data
bpy.ops.wm.read_factory_settings(use_empty=True)
sc=bpy.context.scene;out=Path(__file__).parent.resolve()/'assets'
sc.unit_settings.system='METRIC'
def lin(c):return tuple(((int(c[i:i+2],16)/255+.055)/1.055)**2.4 if int(c[i:i+2],16)>10 else int(c[i:i+2],16)/3294.6 for i in (0,2,4))
mats={}
def mat(n,h,metal=0,rough=.33,emit=0,coat=0):
 m=D.materials.new(n);m.use_nodes=True;m.diffuse_color=(*lin(h),1)
 p=m.node_tree.nodes.get('Principled BSDF')
 for k,v in [('Base Color',m.diffuse_color[:]),('Metallic',metal),('Roughness',rough),('Coat Weight',coat),('Coat Roughness',.14),('Emission Color',(*lin(h),1)),('Emission Strength',emit)]:p.inputs[k].default_value=v
 mats[n]=m;return n
P=mat('Body_Paint','1a5adb' if rs else '1e8067',.59,.224,0,.43)
ACC=mat('Inlay','e6f1f3' if rs else 'bf9c64',.5,.23)
K=mat('Carbon','191e24',.28,.34)
B=mat('Gloss_Black','0c1016',.38,.16,0,.45)
G=mat('Smoked_Glass','142432',.37,.105,0,.45)
DARK=mat('Recess','06080c',0,.65)
MET=mat('Machined','c5cbd0',.84,.225)
R=mat('Graphite','4e5661',.74,.27)
RUB=mat('Rubber','1e2023',.03,.62)
T=mat('Tread','14161a',.03,.67)
BRAKE=mat('Caliper','e32115',.36,.3)
STEEL=mat('Rotor','737476',.8,.38)
LED=mat('DRL','d5f4ff',.14,.14,3)
RED=mat('Taillight','ff1321',.12,.2,2.8)
AM=mat('Signal','ff9420',.18,.22,1.5)
LENS=mat('Garnet','68060d',.4,.19)
MIR=mat('Mirror','9ab0bf',.96,.09)
def convert(p):return (-p[1],p[0],p[2])
def empty(name,pos=(0,0,0),parent=None):
 o=D.objects.new(name,None);sc.collection.objects.link(o);o.location=convert(pos);o.parent=parent;o.empty_display_size=.11;return o
root=empty(label.replace('-','_'));body=empty('Body',parent=root);bucket={}
def batch(n,parent,origin=(0,0,0)):
 global vs,fs,ids,smooth,names,org
 vs=[];fs=[];ids=[];smooth=[];names=[];org=Vector(origin)
 bucket[n]=(vs,fs,ids,smooth,names,parent,origin)
def vert(p):
 vs.append(convert(Vector(p)-org));return len(vs)-1
def face(m,f,sm=True,flip=False):
 if m not in names:names.append(m)
 fs.append(tuple(reversed(f)) if flip else tuple(f));ids.append(names.index(m));smooth.append(sm)
def steps(a,b,n):return [a+(b-a)*i/n for i in range(n+1)]
def grid(m,a,b,fn,flip=False,sm=True):
 ix=[[vert(fn(u,v)) for v in b] for u in a]
 for i in range(len(a)-1):
  for j in range(len(b)-1):face(m,[ix[i][j],ix[i+1][j],ix[i+1][j+1],ix[i][j+1]],sm,flip)
def strip(m,aa,bb,rev=False,sm=True):
 grid(m,range(len(aa)),[0,1],lambda i,j: (bb if j else aa)[i],rev,sm)
def mix(a,b,t):return a+(b-a)*t
def lerp(p,q,t):return tuple(mix(x,y,t) for x,y in zip(p,q))
def tube(m,points,r,n=6,closed=False):
 points=list(map(Vector,points));rings=[];up=None
 for j,p in enumerate(points):
  d=(points[(j+1)%len(points) if closed else min(j+1,len(points)-1)]-points[j-1 if closed or j else 0]).normalized()
  if up==None or abs(d.dot(up))>.98:up=d.orthogonal().normalized()
  u=(up-d*up.dot(d)).normalized();v=d.cross(u);up=u
  rings.append([vert(p+(r(j) if callable(r) else r)*(cos(i*2*pi/n)*u+sin(i*2*pi/n)*v)) for i in range(n)])
 for i in range(len(rings) if closed else len(rings)-1):
  a,b=rings[i],rings[(i+1)%len(rings)]
  for j in range(n):face(m,[a[j-1],a[j],b[j],b[j-1]])
 if not closed:face(m,rings[0],False,True);face(m,rings[-1],False)
def ring(m,center,axis,r,d,seg=56,cap=False,r2=None):
 c=Vector(center);a=Vector(axis).normalized();u=a.orthogonal().normalized();v=a.cross(u)
 rr=[]
 for l,rad in [(-d/2,r),(d/2,r if r2 is None else r2)]:
  rr.append([vert(c+a*l+rad*(cos(i*2*pi/seg)*u+sin(i*2*pi/seg)*v)) for i in range(seg)])
 for i in range(seg):face(m,[rr[0][i-1],rr[0][i],rr[1][i],rr[1][i-1]])
 if cap:face(m,rr[0],False,True);face(m,rr[1],False)
def poly(m,pts,rev=False):face(m,[vert(p) for p in pts],False,rev)
def prism(m,pts,offset):
 a=[vert(p) for p in pts];b=[vert(Vector(p)+Vector(offset)) for p in pts]
 rev=(Vector(pts[1])-Vector(pts[0])).cross(Vector(pts[2])-Vector(pts[0])).dot(Vector(offset))<0
 face(m,a,False,not rev);face(m,b,False,rev)
 for i in range(len(a)):face(m,[a[i-1],a[i],b[i],b[i-1]],False,rev)
def oval(m,c,r,n=16,l=8):
 grid(m,steps(0,2*pi,n),steps(-pi*.499,pi*.499,l),lambda a,b:(c[0]+r[0]*cos(a)*cos(b),c[1]+r[1]*sin(a)*cos(b),c[2]+r[2]*sin(b)))
def clamp(x):return min(1,max(0,x))
def fade(x):
 x=clamp(x);return x*x*(3-2*x)
def spline(P,x):
 if x<=P[0][0]:return P[0][1]
 for i in range(len(P)-1):
  a,b=P[i];c,d=P[i+1]
  if x>c:continue
  l,w=P[max(i-1,0)];r,y=P[min(i+2,len(P)-1)]
  t=(x-a)/(c-a)
  return mix(b,d,fade(t))+(c-a)*t*(1-t)*((1-t)*(d-w)/(c-l)-t*(y-b)/(r-a))
 return P[-1][1]
rear,front=-1.325,1.325
def width(x):return spline([(-2.24,.857),(-2.09,.935),(-1.53,.991),(-1.27,.994),(-.65,.948),(.33,.928),(1.28,.972),(1.59,.966),(2.03,.926),(2.24,.819)],x)
def hood(x):return spline([(-2.24,.887),(-2.07,.876),(-1.7,.873),(-1.12,.856),(-.48,.837),(.53,.809),(.95,.794),(1.69,.732),(2.08,.66),(2.24,.584)],x)
def edge(x):return spline([(-2.24,.798),(-2.06,.852),(-1.45,.892),(-1.24,.889),(-.61,.817),(.21,.783),(.85,.786),(1.36,.834),(1.66,.807),(2.07,.655),(2.24,.524)],x)
def endX(x,u):
 return x-.208*fade((x-1.735)/.505)*abs(u)**3+.112*fade((-x-1.88)/.36)*abs(u)**3
def roofbase(x,u):
 a=abs(u)
 z=mix(hood(x),edge(x),a**2.8)
 z+=.024*(1-a*a)+(.044+.044*fade((x-.8)/.4))*exp(-((a-.768)/.175)**2)*fade((2.26-x)/.45)*fade((x+2.25)/.47)
 z-=.017*exp(-((a-.54)/.055)**2)*fade((x-.69)/.37)*fade((2.18-x)/.27)
 return z
def deck(x,t,off=0):return endX(x,t),width(x)*t,roofbase(x,t)+off
def shoulder(x):return roofbase(x,1)
def arch(x):
 dx=min(abs(x-front),abs(x-rear))
 if dx<=.397:return .35+sqrt(max(0,.397**2-dx*dx))
 return mix(.35,.145,clamp((dx-.397)/.024))
def bulge(x,z):
 h=shoulder(x);a=h-z
 waist=fade((x+1.03)/.44)*fade((1.03-x)/.42)
 return width(x)+.015*(1-exp(-max(a,0)*33))-.028*fade((a-.08)/.21)-(.062+.041*waist)*fade((a-.20)/.30)+.034*fade((.245-z)/.087)-waist*.025*exp(-((z-.32-.038*x)/.083)**2)
def side(x,z,s,off=0):return endX(x,1),s*(bulge(x,z)+off),z
batch('Monocoque',body)
xs=set(steps(-2.24,2.24,118))
for x0 in [rear,front]:
 xs.update(x0+.397*cos(i*pi/44) for i in range(45))
 for s in [-1,1]:xs.update([x0+s*.397,x0+s*.421])
xs=sorted(set(round(x,7) for x in xs))
grid(P,xs,steps(-1,1,56),deck)
for s in [-1,1]:
 grid(P,xs,[0,.018,.042,.075,.128,.19,.27,.37,.48,.58,.68,.77,.85,.91,.96,1],lambda x,t:side(x,mix(shoulder(x),arch(x),t),s),s<0)
 for x0 in (rear,front):
  # fender rolled edge and recessed wheelhouse
  path=[(x0-.421,.145),(x0-.397,.35)]+[(x0-.397*cos(a),.35+.397*sin(a)) for a in steps(.001,pi-.001,48)]+[(x0+.397,.35),(x0+.421,.145)]
  a=[side(x,z,s,.001) for x,z in path]
  b=[(x,s*.48,z) for x,y,z in a]
  strip(DARK,a,b,s>0);poly(DARK,b,s<0)
  tube(P,a,.0085,6)
  tube(K,[(x,y-s*.008,z-.004) for x,y,z in a],.006,5)
 tube(K,[side(x,.154,s,.012) for x in steps(-.9,.9,32)],.031,8)
 tube(P,[side(x,.205+.077*fade((.12-x)/.97),s,.01) for x in steps(-.89,.898,39)],.012,6)
poly(DARK,[(-2.15,-.47,.147),(-2.15,.47,.147),(2.13,.47,.147),(2.13,-.47,.147)])
# Fascias use a rounded transverse surface continuous with the haunches.
def end(sign,u,z,offset=0):
 x=sign*2.24
 return endX(x,u)+sign*(offset+.012*sin((z-.15)*6)*(1-u*u)),u*bulge(x,z),z
for sig in [-1,1]:
 grid(P,steps(-1,1,60),[0,.1,.2,.4,.6,.8,.94,1],lambda u,v:end(sig,u,mix(.145,roofbase(2.24*sig,u),v)),sig<0)
 strip(P,[end(sig,u,roofbase(2.24*sig,u)) for u in steps(-1,1,60)],[deck(sig*2.24,u) for u in steps(-1,1,60)],sig<0)
 grid(K,steps(-1,1,48),[0,1],lambda u,v:end(sig,u,.114+.043*v,.042),sig<0)
 strip(K,[end(sig,u,.157,.042) for u in steps(-1,1,48)],[end(sig,u,.157,-.072) for u in steps(-1,1,48)],sig<0)
# Continuous canopy with inset side glass
batch('Greenhouse',body)
def htop(x):
 if rs:return spline([(-1.89,.89),(-1.6,.94),(-1.1,1.049),(-.54,1.207),(-.20,1.238),(.22,1.2),(.75,.986),(1.09,.807)],x)
 return spline([(-1.89,.897),(-1.825,1.08),(-1.695,1.34),(-1.5,1.467),(-1.2,1.494),(-.38,1.51),(.09,1.49),(.38,1.408),(.75,1.105),(1.09,.807)],x)
def baseW(x):return (.834 if rs else .868)-(.092 if rs else .048)*fade((-x-.78)/1.06)-.068*fade((x-.55)/.59)
def topW(x):return (.631 if rs else .708)-.043*fade((-x-.76)/.96)+(.11 if rs else .036)*fade((x-.19)/.92)
def can(x,u,h=0):
 y=topW(x)*u
 z=htop(x)-(.045*abs(u)**2+.022*abs(u)**6)*fade((x+1.89)/.77)*fade((1.1-x)/.65)
 base=roofbase(x,y/width(x));return x,y,mix(base-.004,max(z,base+.002)+h,fade((x+1.89)/(.26 if rs else .09))*fade((1.09-x)/.085))
def flank(x,t,s,shift=0):
 y=baseW(x)
 upper=can(x,1);low=roofbase(x,y/width(x))-.003
 return x,s*(mix(y,upper[1],t)+.012*sin(t*pi)+shift),mix(low,upper[2],t)+shift*.3
CX=steps(-1.89,1.09,74)
grid(P,CX,steps(-1,1,26),can)
for s in [-1,1]:grid(P,CX,steps(0,1,10),lambda x,t:flank(x,t,s),s<0)
# black panoramic panel, windscreen and rear glazing
if rs:
 panes=[(-1.61,-.751,G),(-.751,.263,B),(.263,1.001,G)]
 for x0 in [-1.52,-1.39,-1.26,-1.13,-1.0,-.87]:
  grid(K,steps(x0,x0+.06,3),steps(-.93,.93,30),lambda x,u:can(x,u,.032-.014*(x-x0)/.06))
else:
 panes=[(-1.85,-1.54,G),(-1.54,.236,P),(.236,1.001,G)]
 for sideSign in (-1,1):
  tube(R,[can(x,sideSign*.88,.024+.036*sin(pi*t)) for t in steps(0,1,32) for x in [-1.47+t*1.57]],.021,9)
  tube(MET,[can(-1.47+t*1.57,sideSign*.88,.036+.036*sin(pi*t)) for t in steps(0,1,32)],.013,8)
  for x in [-1.45,-.68,.08]: tube(B,[can(x,sideSign*.88,h) for h in (0,.05)],.024,8)
for a,b,ma in panes:
 def pane(t,u):
  x=mix(a,b,t)+.042*u*u*(-1 if b<0 else 1)*sin(pi*t)
  return can(x,u*.955,.008)
 grid(ma,steps(0,1,30),steps(-1,1,34),pane)
 for s in [-1,1]:tube(B,[pane(t,s) for t in steps(0,1,28)],.009)
 for t in [0,1]:tube(K,[pane(t,u) for u in steps(-1,1,28)],.007)
for s in [-1,1]:
 def window(u,v,ofs=.006):
  x=mix(-1.32 if rs else -1.65,.902,u)
  low=.048+.055*(1-u)**2
  high=1-.075-(.79 if rs else .32)*(1-u)**6-.54*u**10
  return flank(x,mix(low,high,v),s,ofs)
 grid(G,steps(0,1,64),steps(0,1,8),window,s<0)
 for v in [0,1]:tube(B,[window(u,v,.008) for u in steps(0,1,64)],.012)
 for u in ([0,1,.39] if rs else [0,.252,.475,1]):tube(B,[window(u,v,.011) for v in steps(0,1,12)],.016 if u==.385 else .009)
 tube(MET,[window(u,.003,.014) for u in steps(.02,.98,52)],.0032,5)
 # skin details
 def line(p,q,n=10):return [lerp(p,q,t) for t in steps(0,1,n)[:-1]]
 pts=[(-.77,shoulder(-.77)),(-.733,.70),(-.705,.44),(-.64,.296),(-.596,.264),(-.489,.247),(.532,.232),(.626,.257),(.675,.32),(.699,.68),(.652,shoulder(.652))]
 seam=[side(x,z,s,.002) for p,q in zip(pts,pts[1:]) for x,z in line(p,q,7)]+[side(.652,shoulder(.652),s,.002)]
 tube(DARK,seam,.0032,5)
 for x in [-.77,.652]:tube(DARK,[deck(x,s*u,.002) for u in steps(baseW(x)/width(x),1,8)],.0028)
 tube(DARK,[side(x,.729,s,.003) for x in steps(-.572,-.382,8)],.015)
 tube(R,[side(x,.731,s,.014) for x in steps(-.553,-.397,8)],.009)
 if not rs:
  tube(DARK,[side(-.186,z,s,.004) for z in steps(.236,.786,14)],.003,5)
  tube(DARK,[side(x,.73,s,.008) for x in steps(.012,.194,9)],.013)
  tube(MET,[side(x,.731,s,.018) for x in steps(.022,.183,9)],.007)
  tube(K,[side(x,.174,s,.034) for x in steps(-.91,.91,28)],.044)
  tube(MET,[side(x,.191,s,.074) for x in steps(-.91,.91,28)],.005)
  for x0 in (rear,front):
   tube(K,[side(x0-.411*cos(a),.35+.411*sin(a),s,.006) for a in steps(.01,pi-.01,46)],.023,7)
 else:
  for lo,hi,ma in [(.054,.166,ACC),(.179,.198,B)]:
   grid(ma,steps(1.065,2.235,36),steps(lo,hi,5),lambda x,t:deck(x,s*t,.004),s<0)
   grid(ma,steps(-2.221,-1.869,14),steps(lo,hi,5),lambda x,t:deck(x,s*t,.004),s<0)
  prism(K,[(-.97,s*.94,.115),(.94,s*.94,.115),(.88,s*1.017,.115),(-.89,s*1.017,.115)],(0,0,.045))
  tube(ACC,[(x,s*1.018,.14) for x in [-.89,.88]],.006,5)
 # fender slashes
 for i in range(3 if rs else 0):
  tube(B,[side(.753+i*.050+.048*t,.49+.162*t,s,.003) for t in steps(0,1,6)],.015-i*.002)
 # rear air blades
 for j in range(3 if rs else 0):
  tube(K,[side(-.902+.18*t,.352+.045*j+.13*t,s,.002) for t in steps(0,1,8)],.008)
 # mirror assemblies
 tube(K,[(.624,s*.79,.91),(.611,s*.926,.898),(.594,s*1.004,.944)],lambda j:[.031,.023,.025][j],9)
 oval(B,(.586,s*1.018,.969),(.088,.123,.058),22,10)
 oval(K if rs else P,(.596,s*1.018,.984),(.083,.122,.047),22,10)
 oval(MIR,(.518,s*1.018,.97),(.018,.095,.04),18,8)
 tube(LED,[(.66,s*.982,.977),(.666,s*1.03,.977),(.639,s*1.105,.976)],.004,5)
# Front and rear graphic signatures
batch('Aero',body)
def panel(ma,sg,a,b,lo,hi,ext=.012,n=36):
 grid(ma,steps(a,b,n),[0,.25,.5,.75,1],lambda u,t:end(sg,u,mix(lo(u),hi(u),t),ext),sg<0)
def bar(ma,sg,a,b,z,r,ext=.024,n=32):
 tube(ma,[end(sg,u,z(u),ext) for u in steps(a,b,n)],r,6)
panel(DARK,1,-.58,.58,lambda u:.178,lambda u:.418-.062*(u/.58)**4)
bar(K,1,-.58,.58,lambda u:.421-.061*(u/.58)**4,.017)
for i in range(5):bar(R,1,-.55,.55,lambda u:.198+.039*i-.007*u*u,.004,.018)
for i in range(-11,12):tube(K,[end(1,i*.047,z,.018) for z in (.18,.353)],.005,4)
for s in [-1,1]:
 def frontside(u,v):
  y=mix(.643+.081*v,.942-.004*v,u)
  return end(1,s*y,.185+v*(.207+.02*u),.014)
 grid(B,steps(0,1,14),steps(0,1,8),frontside,s<0)
 for i in range(3):
  bar(K,1,.707*s,.928*s,lambda u:.231+i*.053-.036*(abs(u)-.72),.011,.024,10)
 tube(P,[end(1,s*(.592+.118*v),.155+.273*v,.025) for v in steps(0,1,10)],.022,7)
 if rs:
  for i in range(3):
   x0=2.16-i*.106
   grid(B,steps(0,1,6),steps(0,1,12),lambda t,q:deck(x0+.066*t-.05*q,s*(.55+.05*i+q*(.39-.06*i)),.008),s<0)
   tube(LED,[deck(x0+.038-.05*q,s*(.55+.05*i+q*(.39-.06*i)),.015) for q in steps(.05,.95,20)],.011,7)
  bar(LED,1,.656*s,.952*s,lambda u:.427,.007,.028)
  prism(K,[(2.045,s*.91,.126),(2.25,s*.40,.126),(2.31,s*.50,.126),(2.155,s*.95,.126)],(0,0,.036))
 else:
  for u in [.616,.814]:
   cx=end(1,s*u,.493,.015)
   ring(B,cx,(1,0,0),.084,.075,40,True)
   ring(MIR,(cx[0]+.041,cx[1],cx[2]),(1,0,0),.066,.009,40,True)
   tube(LED,[(cx[0]+.048,cx[1]+.065*sin(a),cx[2]+.065*cos(a)) for a in steps(0,2*pi,32)[:-1]],.009,7,True)
  bar(LED,1,0,.498*s,lambda u:.511,.008,.026)
 # hood shut lines and louvers
 tube(K,[deck(x,s*(.537+.013*(x-1.3)),.003) for x in steps(1.05,2.2,44)],.003,5)
 for i in range(4 if rs else 0):
  tube(K,[deck(1.204+i*.063+.028*t,s*(.583+t*.112),.005) for t in steps(0,1,9)],.011-i*.0009,6)
 tube(K,[deck(-1.92+.18*t,s*(.68+.185*t),.002) for t in steps(0,1,8)],.003,5)
 # trapezoidal exhaust tips
 for y in [.555,.676]:
  ring(B,(-2.201,s*y,.251),(1,0,0),.059,.1,28,True)
  ring(MET,(-2.253,s*y,.251),(1,0,0),.062,.029,28)
  ring(DARK,(-2.267,s*y,.251),(1,0,0),.052,.005,28,True)
panel(B,-1,-.965,.965,lambda u:.638+.027*u*u,lambda u:.775+.031*u*u,.014,60)
if rs:
 for s in [-1,1]:
  for y in [.465,.726]:
   cx=end(-1,y*s,.692,.03)
   ring(B,cx,(-1,0,0),.101,.066,48,True)
   ring(LENS,(cx[0]-.035,cx[1],cx[2]),(-1,0,0),.085,.01,40,True)
   tube(RED,[(cx[0]-.044,cx[1]+.078*sin(a),cx[2]+.078*cos(a)) for a in steps(0,2*pi,40)[:-1]],.012,7,True)
   ring(RED,(cx[0]-.043,cx[1],cx[2]),(-1,0,0),.026,.005,32,True)
  prism(B,[(-2.09,s*.466,.872),(-1.941,s*.466,.872),(-2.036,s*.466,1.19),(-2.156,s*.466,1.19)],(0,s*.035,0))
  prism(P,[(-2.258,s*.934,1.09),(-2.268,s*.934,1.252),(-1.963,s*.934,1.221),(-1.916,s*.934,1.114)],(0,s*.025,0))
  bar(RED,-1,.68*s,.921*s,lambda u:.414,.008,.028)
 prism(K,[(-2.243,-.94,1.202),(-1.962,-.94,1.15),(-1.954,-.94,1.182),(-2.234,-.94,1.235)],(0,1.88,0))
 tube(ACC,[(-2.245,y,1.225) for y in (-.935,.935)],.007,6)
else:
 bar(RED,-1,-.954,.954,lambda u:.744+.025*u**2,.016,.037,70)
 bar(RED,-1,-.94,.94,lambda u:.672+.021*u**2,.006,.035,70)
 for s in (-1,1):
  for j in range(5):
   u=.60+j*.069
   tube(RED,[end(-1,s*(u+.028*t),.675+t*.082,.044) for t in (0,1)],.011,6)
  tube(MET,[end(-1,u*s,.39,.019) for u in steps(0,.917,29)],.009,6)
  tube(B,[can(-1.57,s*.83,0),(-1.715,s*.643,1.459)],.047,9)
 prism(P,[(-1.84,-.704,1.43),(-1.84,-.704,1.465),(-1.47,-.704,1.495),(-1.47,-.704,1.44)],(0,1.408,0))
 tube(RED,[(-1.845,y,1.451) for y in (-.31,.31)],.009)
panel(K,-1,-.918,.918,lambda u:.143,lambda u:.392-.051*u*u,.018,42)
for y in [-.38,-.195,0,.195,.38]:
 prism(DARK,[(-2.282,y,.104),(-2.279,y,.275),(-2.14,y,.158),(-2.05,y,.114)],(0,.018,0))
for sig in [-1,1]:
 prism(K,[(sig*2.245,y,z+(.23 if sig<0 else 0)) for y,z in [(-.202,.20),(.202,.20),(.202,.315),(-.202,.315)]],(sig*.04,0,0))
 panel(K,sig,-.285,.285,lambda u:.427 if sig<0 else .195,lambda u:.553 if sig<0 else .322,.04,12)
# ducktail and a fine logo
strip(B,[deck(-2.204,u,.004) for u in steps(-.92,.92,42)],[(endX(-2.24,u)-.018,u*width(-2.24),roofbase(-2.24,u)+.052) for u in steps(-.92,.92,42)],True)
tube(B,[(endX(-2.24,u)-.018,u*width(-2.24),roofbase(-2.24,u)+.052) for u in steps(-.92,.92,42)],.012)
strip(P,[(endX(-2.24,u)-.018,u*width(-2.24),roofbase(-2.24,u)+.049) for u in steps(-.92,.92,42)],[(endX(-2.24,u),u*width(-2.24),roofbase(-2.24,u)-.012) for u in steps(-.92,.92,42)])
for sig in [1,-1]:
 z=.514 if sig==1 else .672
 for s in [-1,1]:
  tube(MET,[end(sig,0,z-.023,.038),end(sig,.057*s,z+.018,.038),end(sig,.024*s,z+.016,.038)],.005,6)
# Wheels, local rotation axes +X after export
for x,ax in [(front,'F'),(rear,'R')]:
 for s,sd in [(1,'L'),(-1,'R')]:
  tag=ax+sd;cx=(x,s*.834,.35)
  hub=empty('Hub_'+tag,cx,root)
  rot=empty('Roll_'+tag,(0,0,0),hub)
  batch('Wheel_'+tag,rot,cx)
  def at(u,v,d):return (x+u,s*(.834+d),.35+v)
  def pt(a,r,d):return at(r*cos(a),r*sin(a),d)
  def lathe(m,seq,ns=64):
   grid(m,steps(0,2*pi,ns),seq,lambda a,q:pt(a,q[0],q[1]),s>0)
  w=.126 if ax=='F' else .138
  lathe(RUB,[(.252,-w+.01),(.283,-w),(.319,-w),(.34,-w+.012),(.349,-w+.029),(.35,-.078),(.35,.078),(.349,w-.029),(.34,w-.012),(.325,w),(.302,w+.004),(.274,w+.002),(.251,w-.009)])
  for d in [-.061,0,.061]:lathe(T,[(.3503,d-.005),(.3503,d+.005)])
  for i in range(68):
   a=2*pi*i/68
   for sign in [-1,1]:
    poly(T,[pt(a+.046*abs(z)/.1+u,.35065,z*sign) for u,z in [(0,.009),(.012,.009),(.012,.098),(0,.098)]],s*sign>0)
  for r in [.275,.307,.315]:lathe(T,[(r,w+.004),(r+.002,w+.004)])
  lathe(R,[(.254,-.1),(.265,.094),(.264,w+.001),(.24,w-.003),(.238,.09),(.235,-.10),(.254,-.1)])
  lathe(MET,[(.265,w),(.263,w+.003),(.254,w+.003),(.25,w)])
  ring(STEEL,at(0,0,.051),(0,1,0),.215,.022,56,True)
  ring(K,at(0,0,-.017),(0,1,0),.237,.009,56,True)
  for r in [.125,.173,.205]:lathe(R,[(r,.063),(r+.002,.063)])
  for i in range(28):
   for j in [0,1]:
    a=(i+j*.3)*pi/14
    ring(DARK,pt(a,.165+j*.025,.0635),(0,s,0),.005,.001,6,True)
  def spoke(seq,ma,d,d2):
   prism(ma,[pt(a+t,r,d) for r,t in seq],(0,s*(d2-d),0))
  for i in range(7 if rs else 5):
   a=pi*2*i/(7 if rs else 5)+pi*.5
   spoke([(.038,-.385),(.134,-.123),(.152,.065),(.052,.32)],R,.077,.107)
   for sign in [1,-1]:
    profile=[(.082,-.16),(.14,-.122),(.248,-.344),(.26,-.22),(.15,.045),(.091,.08)]
    spoke([(r,t*sign) for r,t in profile],R,.09,w-.009)
    spoke([(.12,-.104*sign),(.238,-.304*sign),(.255,-.26*sign),(.145,-.043*sign)],ACC,w-.008,w-.005)
   ring(MET,pt(a,.042,.122),(0,s,0),.007,.008,8,True)
  ring(R,at(0,0,.09),(0,s,0),.065,.061,32,True)
  ring(MET,at(0,0,.12),(0,s,0),.028,.007,28,True)
  ring(B,at(0,0,.126),(0,s,0),.023,.006,28,True)
  tube(P,[at(-.012,.007,.131),at(0,-.006,.131),at(.012,.007,.131)],.003,5)
  batch('Brake_'+tag,hub,cx)
  ring(BRAKE,at(-.161,0,.071),(0,0,1),.031,.164,12,True)
  oval(BRAKE,at(-.158,0,.067),(.039,.025,.104),12,7)
for n,(v,f,ix,sm,mt,par,orig) in bucket.items():
 m=D.meshes.new(n);m.from_pydata(v,[],f)
 for key in mt:m.materials.append(mats[key])
 for p,j,h in zip(m.polygons,ix,sm):p.material_index=j;p.use_smooth=h
 m.validate();m.update()
 o=D.objects.new(n,m);sc.collection.objects.link(o);o.parent=par
# physical plate lettering
for sig in [1,-1]:
 curve=D.curves.new('Type','FONT');curve.body='Y U N C H I    RS' if rs else 'W A N G S H U   ST';curve.align_x='CENTER';curve.align_y='CENTER';curve.size=.059;curve.extrude=.0009;curve.bevel_depth=.00025;curve.bevel_resolution=1;curve.resolution_u=5;curve.materials.append(mats[MET])
 o=D.objects.new('Signature_'+str(sig),curve);sc.collection.objects.link(o);o.parent=body
 o.location=convert((2.294*sig,0,.26 if sig>0 else .49));o.rotation_euler=(pi/2,0,pi if sig>0 else 0)
 bpy.context.view_layer.objects.active=o;o.select_set(True);bpy.ops.object.convert(target='MESH');o.select_set(False)
sc['units']='metres';root['wheelRadius']=.35;root['wheelbase']=2.65;root['track']=1.668
bpy.context.view_layer.update()
bpy.context.preferences.filepaths.save_version=0
assert bpy.ops.export_scene.gltf(filepath=str(out/(label+'.glb')),export_format='GLB',export_yup=True,export_animations=False,export_extras=True,export_cameras=False,export_lights=False)=={'FINISHED'}
print('TRI',sum(len(o.data.loop_triangles) for o in sc.objects if o.type=='MESH'))

