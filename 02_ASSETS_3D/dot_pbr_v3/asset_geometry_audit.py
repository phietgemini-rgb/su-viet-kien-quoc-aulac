"""Audit exported static glTF position/normals and index validity from GLB binary."""
import json,struct,hashlib
from pathlib import Path
import numpy as np

root=Path(__file__).resolve().parent.parent
files=sorted((root/'v3/assets/models').glob('*.glb'))
assert len(files)==18,len(files)
FMT={5126:'<f4',5120:'<i1',5121:'<u1',5122:'<i2',5123:'<u2',5125:'<u4'}
LAY={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4}
report={}
for f in files:
 b=f.read_bytes()
 n=struct.unpack_from('<I',b,12)[0]; g=json.loads(b[20:20+n]); bin_data=memoryview(b)[28+n:]
 def get(index):
  a=g['accessors'][index]; bv=g['bufferViews'][a['bufferView']]
  dt=np.dtype(FMT[a['componentType']]); l=LAY[a['type']]
  return np.ndarray((a['count'],l),dtype=dt,buffer=bin_data,offset=bv.get('byteOffset',0)+a.get('byteOffset',0),strides=(bv.get('byteStride',dt.itemsize*l),dt.itemsize))
 total=bad=tris=mesh=0
 ext=g.get('extensionsUsed',[]); compressed='KHR_draco_mesh_compression' in ext
 assert not compressed, (f.name,ext)
 for m in g['meshes']:
  for p in m['primitives']:
   mode=p.get('mode',4); assert mode==4,(f.name,mode)
   at=p['attributes']; pos=get(at['POSITION']); normals=get(at['NORMAL'])
   assert len(pos)==len(normals) and len(pos),f.name
   assert np.isfinite(pos).all() and np.isfinite(normals).all(),f.name
   normal_lengths=np.linalg.norm(normals,axis=1); assert np.max(np.abs(normal_lengths-1))<.025,(f.name,normal_lengths.min(),normal_lengths.max())
   ix=get(p['indices']).flatten() if 'indices' in p else np.arange(len(pos))
   assert len(ix) and ix.min()>=0 and ix.max()<len(pos) and len(ix)%3==0,f.name
   t=pos[ix].reshape((-1,3,3))
   deg=np.count_nonzero(np.linalg.norm(np.cross(t[:,1]-t[:,0],t[:,2]-t[:,0]),axis=1)<1e-9)
   bad+=int(deg); tris+=len(t); total+=len(pos);mesh+=1
   for field in ['translation','rotation','scale','matrix']:
    assert all(np.isfinite(nd[field]).all() for nd in g['nodes'] if field in nd), (field,f.name)
 assert bad < max(16,tris*.026),(f.name,bad,tris)
 if f.name=='bld_tower.glb': assert {n.get('name') for n in g['nodes']}>={'turret','turret.001','turret.002'}
 report[f.stem]={'triangles':tris,'vertexCount':total,'zeroAreaTriangles':bad,'primitives':mesh,'bytes':len(b),'sha256':hashlib.sha256(b).hexdigest()}
path=root/'qa/assets_stage/DOT_V3_ASSET_GEOMETRY.json'
path.parent.mkdir(exist_ok=True);path.write_text(json.dumps(report,indent=2),encoding='utf-8')
print(f'{len(report)} models, {sum(n["triangles"] for n in report.values()):,} triangles, {sum(n["zeroAreaTriangles"] for n in report.values())} zero-area, {sum(n["bytes"] for n in report.values()):,} bytes')
