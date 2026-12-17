"""Read-only Blender export. Run with Blender 5.2 and the original Zijingang.blend."""
from pathlib import Path
import bpy, numpy as np, collections, gzip, json, hashlib
from mathutils import Euler
root=Path(__file__).resolve().parent/'assets'
buf=bytearray();palette=[];names=[]
def color(mat):
 if mat.name not in names:
  names.append(mat.name)
  palette.append([round(float(x),5) for x in mat.diffuse_color[:3]])
 return names.index(mat.name)
def write(array,kind):
 while len(buf)%4:buf.append(0)
 start=len(buf)
 buf.extend(np.asarray(array,dtype=kind).tobytes())
 return start
def geo(o,world=True):
 m=o.data
 xyz=np.empty((len(m.vertices),3),'f');m.vertices.foreach_get('co',xyz.ravel())
 idx=np.empty((len(m.loop_triangles),3),'i');m.loop_triangles.foreach_get('vertices',idx.ravel())
 mi=np.empty(len(idx),'i');m.loop_triangles.foreach_get('material_index',mi)
 if world:
  r=np.array(o.matrix_world);xyz=xyz@r[:3,:3].T+r[:3,3]
  if np.linalg.det(r[:3,:3])<0:idx=idx[:,[0,2,1]]
 xyz=xyz[:,[0,2,1]];xyz[:,2]*=-1
 return xyz,idx,np.array([color(ma) for ma in m.materials])[mi]
def pack(x,f,c):
 # Delta-code positions to 1 mm, preserving vertical orders of roads, paint and curbs.
 q=np.rint(x*1000).astype('i')
 return [len(q),len(f),write(np.diff(q.T,axis=1,prepend=0),'<i4'),write(f.T,'<u4'),write(c,'u1')]
def flat(x):return [round(float(t),2) for t in x]
tiles=collections.defaultdict(list)
surfaces=[];samples=[];archetypes=[];instances=collections.defaultdict(list);objects=[]
for o in bpy.context.scene.objects:
 if o.type!='MESH':continue
 g=o.users_collection[0].name[:2]
 if o.modifiers:
  if g not in ('09','10') and not o.name.startswith(('道路灯杆','庭院灯')):continue
  sources=[n.inputs['Object'].default_value for n in o.modifiers[0].node_group.nodes if n.type=='OBJECT_INFO' and n.inputs['Object'].default_value]
  src=min(sources,key=lambda q:len(q.data.loop_triangles))
  x,f,c=geo(src,False)
  lamp=g=='11'
  which=len(archetypes)
  archetypes.append([src.name,pack(x,f,c),lamp])
  for v in o.data.vertices:
   a,b,h=v.co
   if -470<=a<=-165 and -900<=b<=-530:continue
   s=o.data.attributes['stretch'].data[v.index].vector
   m=np.array(Euler(o.data.attributes['angle'].data[v.index].vector).to_matrix())*np.array(s)
   m=m[[0,2,1],:][:,[0,2,1]];m[2,:]*=-1;m[:,2]*=-1
   instances[int(a//140),int(-b//140)].append([which,a,h,-b,*m.ravel()])
  continue
 if g=='06' or (g=='10' and not o.name.startswith('城市背景')):continue
 x,f,c=geo(o)
 objects.append([g,o.name,len(f),flat(x.min(0)),flat(x.max(0))])
 if g=='01' or (g=='02' and not o.name.startswith('桥栏')):
  for i in np.unique(c):
   part=f[c==i]
   used,ids=np.unique(part.ravel(),return_inverse=True)
   surfaces.append([names[i],pack(x[used],ids.reshape(-1,3),np.full(len(part),i))])
  continue
 # Partition whole triangles (no cracks from resampling shared edges).
 mid=x[f].mean(1)[:,[0,2]]
 ids=np.floor(mid/140).astype('i')
 for a,b in np.unique(ids,axis=0):
  sel=(ids[:,0]==a)&(ids[:,1]==b)
  used,tri=np.unique(f[sel].ravel(),return_inverse=True)
  tiles[int(a),int(b)].append((x[used],tri.reshape(-1,3),c[sel]))
print('grouped',len(tiles),'prototypes',[(q[0],q[1][1]) for q in archetypes],flush=True)
chunks=[]
for key in sorted(set(tiles)|set(instances)):
 items=tiles[key]
 block=None;bounds=None
 if items:
  vtx=np.vstack([x for x,_,_ in items])
  offsets=np.cumsum([0]+[len(x) for x,_,_ in items])
  faces=np.vstack([f+k for (_,f,_),k in zip(items,offsets)])
  block=pack(vtx,faces,np.hstack([c for _,_,c in items]))
  bounds=flat(vtx.min(0))+flat(vtx.max(0))
 l=instances[key];pose=None
 if l:pose=[len(l),write(np.rint(np.array(l).T*1000),'<i4')]
 chunks.append([*key,block,bounds,pose])
assert len(names)<256
manifest=dict(colors=palette,names=names,terrain=surfaces,prototypes=archetypes,tiles=chunks,bytes=len(buf))
b=gzip.compress(buf,compresslevel=5,mtime=0)
(root/'campus.bin.gz').write_bytes(b)
(root/'campus.json').write_text(json.dumps(manifest,ensure_ascii=False,separators=(',',':')),encoding='utf8')
report=dict(objects=objects,counts=dict(collections=collections.Counter(x[0] for x in objects),triangles=sum(x[2] for x in objects),tiles=len(chunks),instances=sum(len(l) for l in instances.values()),compressed=len(b)),sha256=hashlib.sha256(b).hexdigest())
(root/'campus-audit.json').write_text(json.dumps(report,ensure_ascii=False,indent=1),encoding='utf8')
print(report['counts'])
