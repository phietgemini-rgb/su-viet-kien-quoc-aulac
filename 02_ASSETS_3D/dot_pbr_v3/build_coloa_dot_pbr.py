"""Blender 4.3+ asset builder. blender -b -t 4 --python build_coloa_dot_pbr.py -- output_dir"""
import bpy, math, sys, json, pathlib, random
from mathutils import Vector
import numpy as np

OP = pathlib.Path(sys.argv[sys.argv.index('--')+1]).resolve()
OP.mkdir(parents=True,exist_ok=True)
T = pathlib.Path(__file__).resolve().parent / '.dot_material_cache'
T.mkdir(exist_ok=True)
COLORS={
'clay':(0xB99164,.0,.91,'strata'), 'mud':(0x8F6A43,0,.95,'noise'),
'bamboo':(0x8E944D,0,.76,'grain'), 'wood':(0x7D522D,0,.73,'grain'),
'lim':(0x54361E,0,.72,'grain'), 'reed':(0xC89B54,0,.89,'reed'),
'straw':(0xD0AD68,0,.9,'reed'), 'tile':(0x8D4936,0,.79,'tile'),
'jade':(0x4A7C6F,.22,.59,'noise'), 'lawn':(0x5E8C3E,0,.96,'reed'),
'rice':(0x85AD4E,0,.85,'reed'), 'ripe':(0xDFB94C,0,.85,'reed'),
'bronze':(0xC79A3B,.49,.4,'noise'), 'aged':(0x8C6824,.48,.55,'noise'),
'red':(0xB33228,0,.48,'linen'), 'gold':(0xD9A738,.48,.43,'noise'),
'cloth':(0xF0E2C8,0,.81,'linen'), 'plum':(0x5C2A35,0,.81,'linen'),
'steel':(0x414650,.55,.5,'noise'), 'iron':(0x848D9B,.54,.42,'noise'),
'stone':(0x9A8E78,0,.85,'strata'), 'pale':(0xBAAA8E,0,.87,'noise'),
'black':(0x2C303A,.12,.88,'linen'), 'skin':(0xB77F5A,0,.72,'noise'),
'glow':(0xBF6133,.14,.38,'noise'), 'water':(0x507D81,.13,.3,'water'),
}
ROOT=None
PART=None
MATS={}

def point(x,y,z): return (x,-z,y)
def gamma(s):
    return s/12.92 if s<.04045 else ((s+.055)/1.055)**2.4
def jpeg(name,a,colorspace):
    h,w=a.shape[:2]
    img=bpy.data.images.new(name,w,h,alpha=False)
    img.colorspace_settings.name=colorspace
    if a.ndim==2: a=np.repeat(a[:,:,None],3,axis=2)
    img.pixels.foreach_set(np.concatenate((a,np.ones((h,w,1))),axis=2).astype(np.float32).ravel())
    img.filepath_raw=str(T/(name+'.jpg'))
    img.file_format='JPEG'
    img.save()
    # Reopen exact file to make Blender glTF exporter package JPG.
    return bpy.data.images.load(img.filepath_raw,check_existing=False)

def material(key):
    if key in MATS: return MATS[key]
    rgb,metal,rough,pat=COLORS[key]
    y,x=np.mgrid[0:128,0:128]; f=np.random.default_rng(9182+sum(map(ord,key))).normal(0,.018,size=x.shape)
    tau=2*np.pi; a=x*tau/128; b=y*tau/128
    h=.08*np.sin(a*3+b*5)+.06*np.cos(a*9-b*4)+f
    if pat=='grain': h+=.19*np.sin(a*11+.52*np.sin(b*2)+.2*np.cos(a*4))+.08*np.cos(25*a+.6*np.sin(b))
    if pat=='reed': h+=.13*np.cos(a*14+.20*np.cos(b*6))+.07*np.sin(a*31+b*7)
    if pat=='linen': h+=.095*(np.cos(a*29)+np.sin(b*28))
    if pat=='strata': h+=.17*np.cos(b*7+.65*np.cos(a*2))+.04*np.sin(b*25+a*5)
    if pat=='tile': h+=.12*np.cos(np.pi*2*np.mod(x + (y//32%2)*16,32)/32)+.16*np.cos(b*8)
    if pat=='water': h+=.22*np.sin(a*2+b*8)+.17*np.sin(a*4-b*7)
    c=np.array([gamma(((rgb>>sh)&255)/255) for sh in (16,8,0)])
    c=np.clip(c[None,None,:]*(1+.65*h[:,:,None]),0,1)
    dy=(np.roll(h,-1,0)-np.roll(h,1,0))*.26; dx=(np.roll(h,-1,1)-np.roll(h,1,1))*.26
    nor=np.stack((.5-dx,.5-dy,np.sqrt(np.clip(1-4*dx**2-4*dy**2,0,1))*.5+.5),axis=2)
    m=bpy.data.materials.new('DS_'+key); m.use_nodes=True
    n=m.node_tree.nodes; l=m.node_tree.links; p=n.get('Principled BSDF')
    p.inputs['Base Color'].default_value=tuple(np.median(c,axis=(0,1)))+(1,)
    p.inputs['Metallic'].default_value=metal; p.inputs['Roughness'].default_value=rough
    def tex(img,curve):
        e=n.new('ShaderNodeTexImage'); e.image=img; e.image.colorspace_settings.name=curve; return e
    l.new(tex(jpeg(key+'_Albedo',c,'sRGB'),'sRGB').outputs['Color'],p.inputs['Base Color'])
    nm=n.new('ShaderNodeNormalMap'); nm.inputs['Strength'].default_value=.45
    l.new(tex(jpeg(key+'_Normal',nor,'Non-Color'),'Non-Color').outputs['Color'],nm.inputs['Color'])
    l.new(nm.outputs['Normal'],p.inputs['Normal'])
    orm=np.stack((np.ones_like(h),np.clip(rough+h*.25,0,1),np.full_like(h,metal)),axis=2)
    sec=n.new('ShaderNodeSeparateColor'); sec.mode='RGB'
    l.new(tex(jpeg(key+'_ORM',orm,'Non-Color'),'Non-Color').outputs['Color'],sec.inputs['Color'])
    l.new(sec.outputs[1],p.inputs['Roughness']); l.new(sec.outputs[2],p.inputs['Metallic'])
    if key=='glow':
        p.inputs['Emission Color'].default_value=(.7,.105,.015,1)
        p.inputs['Emission Strength'].default_value=.55
    MATS[key]=m; return m

def empty(name,parent=None):
    e=bpy.data.objects.new(name,None); bpy.context.collection.objects.link(e); e.parent=parent; return e
def finish(o,k,bevel=0,smooth=True):
    o.name=k; o.data.materials.append(material(k)); o.parent=PART
    if smooth:
        for p in o.data.polygons: p.use_smooth=True
    if bevel:
        be=o.modifiers.new('Soft hand-finished edge','BEVEL'); be.width=bevel; be.segments=2
        be.harden_normals=True
        o.modifiers.new('Weighted smooth normals','WEIGHTED_NORMAL').keep_sharp=True
    return o

def box(x,y,z,w,h,d,k,ry=0,bev=None):
    bpy.ops.mesh.primitive_cube_add(size=1,location=point(x,y+h/2,z))
    o=bpy.context.object; o.scale=(w,d,h)
    bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    o.rotation_euler.z=-ry
    return finish(o,k,bev if bev!=None else min(w,h,d)*.12)
def ellipse(x,y,z,w,h,d,k,tilt=0):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=12,ring_count=8,radius=1,location=point(x,y,z))
    o=bpy.context.object; o.scale=(w/2,d/2,h/2); o.rotation_euler.y=tilt; return finish(o,k)
def cone(x,y,z,r0,r1,h,k,segments=12):
    # Explicit rim bevel rings and arc-length UVs, in one mesh, no hot bpy operators.
    w=min(h*.15,max(r0,r1)*.13)
    rr=(max(.001,r0-w*.45),r0,r1,max(.001,r1-w*.45))
    hh=(0,w,h-w,h)
    verts=[(math.cos(i*math.tau/segments)*r,math.sin(i*math.tau/segments)*r,z0-h*.5)
           for r,z0 in zip(rr,hh) for i in range(segments)]
    f=[]; uv=[]
    for j in range(3):
        for i in range(segments):
            q=(i+1)%segments
            f.append((j*segments+i,j*segments+q,(j+1)*segments+q,(j+1)*segments+i))
            uv.append([(i/segments,hh[j]/h),((i+1)/segments,hh[j]/h),((i+1)/segments,hh[j+1]/h),(i/segments,hh[j+1]/h)])
    f.extend([tuple(reversed(range(segments))),tuple(range(3*segments,4*segments))])
    for side in f[-2:]: uv.append([(math.cos((i%segments)*math.tau/segments)*.48+.5,math.sin((i%segments)*math.tau/segments)*.48+.5) for i in side])
    me=bpy.data.meshes.new(k+'_turned'); me.from_pydata(verts,[],f); me.update()
    ar=me.uv_layers.new(name='UVMap')
    for poly,coords in zip(me.polygons,uv):
        for idx,vec in zip(poly.loop_indices,coords): ar.data[idx].uv=vec
    o=bpy.data.objects.new(k,me); bpy.context.collection.objects.link(o); o.location=point(x,y+h*.5,z)
    return finish(o,k)
def tube(a,b,r,k,top=None,segments=10):
    va=Vector(point(*a)); vb=Vector(point(*b)); d=vb-va
    o=cone(0,0,0,r, r if top is None else top, d.length,k,segments)
    o.location=(va+vb)/2; o.rotation_euler=d.to_track_quat('Z','Y').to_euler(); return o

def prism(name,verts,faces,k,bev=.06):
    me=bpy.data.meshes.new(name); me.from_pydata([point(*v) for v in verts],[],faces); me.update()
    ob=bpy.data.objects.new(name,me); bpy.context.collection.objects.link(ob)
    bpy.context.view_layer.objects.active=ob; bpy.ops.object.select_all(action='DESELECT'); ob.select_set(True)
    # Closed meshes get outward normals and deterministic UVs.
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.normals_make_consistent(inside=False); bpy.ops.uv.smart_project(island_margin=.025); bpy.ops.object.mode_set(mode='OBJECT')
    return finish(ob,k,bev)

def roof(x,y,z,w,d,h,k,rim='lim'):
    # Segmented, curved Southeast Asian roof with rounded ridge, upturned gable ends.
    cross=[(-.5,.0),(-.38,.19),(-.21,.52),(0,.83),(.21,.52),(.38,.19),(.5,0)]
    steps=[(-.5,.25),(-.36,0),(0,0),(.36,0),(.5,.25)]
    verts=[(x+xx*w,y+(yy+rise)*h,z+zz*d) for xx,rise in steps for zz,yy in cross]
    verts += [(a,b-.13,c) for a,b,c in verts]
    n=len(verts)//2; faces=[]
    for i in range(4):
        for j in range(6):
            a=i*7+j; quad=[a,a+7,a+8,a+1]
            faces += [quad,[b+n for b in quad[::-1]]]
    edges= list(range(7))+[13,20,27,34]+list(range(33,27,-1))+[21,14,7]
    faces += [(a,b,b+n,a+n) for a,b in zip(edges,edges[1:]+edges[:1])]
    prism('Curved roof',verts,faces,k,.036)
    for j in [0,6,3]:
        for i in range(4):
            a=verts[i*7+j]; b=verts[(i+1)*7+j]
            tube((a[0],a[1]+.04,a[2]),(b[0],b[1]+.04,b[2]),.065 if j!=3 else .08,rim)
    if rim=='bronze':
        for sign in (-1,1): ellipse(x+sign*w*.5,y+h*1.11,z,.24,.27,.25,'gold')

def pavilion(x,y,z,w,d,wall,roofkey,closed=True,rim='lim'):
    if closed: box(x,y,z,w-.28,wall*.94,d-.26, 'wood')
    for dx in (-w/2,w/2):
        for dz in (-d/2,d/2):
            box(x+dx,y,z+dz,.18,wall,.18,'lim')
    box(x,y+wall-.14,z,w+.24,.18,d+.25,'lim')
    if closed:
        box(x,y+.13,z+d/2-.005,w*.42,wall*.81,.08,'lim')
        for s in [-1,1]:
            box(x+s*w*.315,y+wall*.43,z+d/2-.04,w*.2,wall*.3,.1,'clay')
            for j in [-1,0,1]: box(x+s*w*.315+j*.10,y+wall*.43,z+d/2+.02,.025,wall*.3,.022,'lim')
        for dz in [-1,1]: box(x,y+wall*.88,z+dz*d*.496,w+.18,.12,.13,rim)
    roof(x,y+wall,z,w+1.02,d+.85,wall*.72,roofkey,rim)
def platform(w,d,k='clay',depth=.3):
    return box(0,0,0,w,depth,d,k)

def ring_face(x,y,z,r,k):
    a=(x,y,z-.05); b=(x,y,z+.055)
    tube(a,b,r,k,segments=20)
    for i in range(12):
        q=i*math.pi/6; dx=math.cos(q); dy=math.sin(q)
        tube((x+dx*r*.47,y+dy*r*.47,z+.07),(x+dx*r*.87,y+dy*r*.87,z+.07),r*.038,'gold',segments=6)
    tube((x,y,z+.06),(x,y,z+.11),r*.25,'bronze',segments=12)

def pennant(x,y,z,h,cloth='red',w=.62):
    tube((x,y,z),(x,y+h,z),.043,'lim')
    ellipse(x,y+h,z,.14,.18,.14,'gold')
    verts=[(x+.03,y+h-.15,z),(x+w,y+h-.19,z+.08),(x+w*.84,y+h-.63,z+.02),(x+.04,y+h-.62,z)]
    prism('Brocade',verts+[(a,b,c+.019) for a,b,c in verts],[(0,1,2,3),(7,6,5,4),(0,4,5,1),(1,5,6,2),(2,6,7,3),(3,7,4,0)],cloth,.008)
    tube((x+.08,y+h-.23,z+.03),(x+w*.89,y+h-.26,z+.08),.019,'gold')

def farm(l):
    platform(7.8,6.6,'mud',.26)
    box(0,.23,0,7.40,.073,.45,'water')
    for cx,cz in [(-1.85,-1.6),(1.85,-1.6),(-1.85,1.45)]+([(1.85,1.45)] if l==3 else []):
        box(cx,.28,cz,3.43,.14,2.5,'clay')
        verts=[]; faces=[]
        for ix in range(6):
            box(cx+.51*(ix-2.5),.41,cz,.34,.10,2.23,'jade' if l==1 else 'mud')
            for iz in range(6):
                x=cx+.51*(ix-2.5); z=cz+.351*(iz-2.5)
                for phi in (0,2.1,4.2):
                    c,s=math.cos(phi),math.sin(phi); h=.77+.08*math.cos(2*ix+iz)
                    i=len(verts); verts += [(x,.51,z),(x+.06*c-.033*s,(h+.51)/2,z+.06*s+.033*c),
                    (x+.14*c,h,z+.14*s),(x+.06*c+.033*s,(h+.51)/2,z+.06*s-.033*c),
                    (x+.06*c,(h+.51)/2+.016,z+.06*s)]
                    faces += [tuple(i+j for j in q) for q in ((0,4,1),(1,4,2),(2,4,3),(3,4,0),(0,1,3),(1,2,3))]
        me=bpy.data.meshes.new('Rice blades'); me.from_pydata([point(*v) for v in verts],[],faces); me.update()
        uv=me.uv_layers.new(name='UVMap')
        for poly in me.polygons:
            for j in poly.loop_indices:
                v=verts[me.loops[j].vertex_index]
                uv.data[j].uv=((v[0]-cx+1.8)/3.6,(v[2]-cz+1.28)/2.56)
        o=bpy.data.objects.new('Terraced rice blades',me); bpy.context.collection.objects.link(o)
        finish(o,'ripe' if l==3 else 'rice')
    if l<3:
        pavilion(2.19,.29,1.63,1.75,1.55,1.35,'reed',l>1)
    if l>=2:
        x=-.3; y=1.01; z=-.16
        for dx in [-.35,.35]: tube((x+dx,.28,z-.04),(x+dx,y,z),.06,'bamboo')
        tube((x-.43,y,z),(x+.43,y,z),.05,'wood')
        for i in range(10):
            a=i*math.pi/5; b=a+math.pi/5
            pa=(x,y+.65*math.cos(a),z+.65*math.sin(a))
            pb=(x,y+.65*math.cos(b),z+.65*math.sin(b))
            tube((x,y,z),pa,.032,'bamboo'); tube(pa,pb,.043,'wood')
    if l==3:
        pavilion(2.15,.31,1.92,2.15,1.34,1.22,'reed',True,'bronze')
        for ix in [-1,0,1]:
            cone(1.4+ix*.34,.31,2.84,.14,.12,.31,'ripe')

def foundry(l):
    platform(6.8,5.8,'stone',.31)
    h=[2.12,2.65,3.2][l-1]
    cone(-1.12,.31,-.68,1.28,.77,h,'clay',20)
    for yy in (.42,.95,h-.13): cone(-1.12,.31+yy,-.68,1.23-.48*yy/h,1.22-.47*yy/h,.11,'mud',18)
    box(-1.12,.42,.335,1.00,.83,.22,'lim')
    box(-1.12,.52,.466,.72,.60,.085,'glow')
    for dx in [-1,1]: box(-1.12+dx*.51,.35,.455,.21,.96,.25,'stone')
    box(-1.12,1.27,.46,1.34,.18,.29,'stone')
    for i in range(7): ellipse(-1.48+i*.12,.57,.53,.19,.13,.18,'glow' if i%3 else 'lim')
    box(1.54,.32,.95,1.72,.82,.82,'lim')
    box(1.54,1.14,.95,1.86,.12,.93,'wood')
    ellipse(1.54,1.35,.95,1.05,.42,.59,'aged')
    if l>=2:
        pavilion(1.67,.31,-.84,2.56,2.4,2.48,'tile' if l>=3 else 'reed',False,'bronze' if l==3 else 'lim')
        for ix in range(4): box(1.12+ix*.34,.31,1.88,.23,.52,.42,'stone',ix*.07)
        cone(1.74,.43,-1.28,.52,.64,.59,'aged',20)
        cone(1.74,1.01,-1.28,.52,.55,.058,'glow',20)
    if l==3:
        cone(-2.23,.31,-1.72,.63,.38,4.42,'stone',16)
        cone(-2.23,4.65,-1.72,.46,.49,.28,'aged',14)
        for i in range(4): box(-2.03+i*.49,.31,2.23,.34,.37,.34,'aged')

def barracks(l):
    platform(7.4,6.4,'stone',.31)
    pavilion(0,.31,-.85,4.6,2.78,[1.65,2.19,2.5][l-1], 'reed' if l==1 else 'tile',l>=2,'bronze' if l>=2 else 'lim')
    for x in [-2.65,2.65]:
        for i in range(4): box(x,.3,-1.7+i*.58,.23,.83,.24,'wood')
        box(x,.59,-.88,.27,.17,2.02,'lim')
    for x in (1.68,2.37): ring_face(x,1.23,1.83,.34,'reed'); tube((x,.3,1.78),(x,1.57,1.78),.073,'lim')
    if l>=2:
        pennant(-2.10,.31,2.22,2.7); box(-2.10,.31,2.22,.76,.22,.73,'clay')
        for i in range(5): box(-1.24+i*.36,.32,2.31,.27,.58,.28,'wood')
    if l==3:
        cone(-2.1,.53,2.22,.2,.20,.18,'gold')
        for x in [-2.69,-1.86,-1.03,-.2]: ring_face(x,1.24,1.66,.32,'jade')
        for x in [-1.4,1.4]: box(x,.3,1.0,1.06,.16,.4,'red')

def gate(l):
    w=10.6; h=[2.25,3.75,4.95][l-1]; platform(w,3.7,'clay',.24)
    for s in [-1,1]:
        x=s*3.56
        if l>=2:
            box(x,.24,0,3.45,h-.24,3.38,'clay')
            for yy in [.27,h-.30]: box(x,yy,0,3.54,.28,3.49,'stone')
        else:
            for i in range(7):
                cone(x+(i-3)*.43,.23,0,.194,.184,2.07,'wood',10)
                cone(x+(i-3)*.43,2.30,0,.184,.055,.23,'wood',10)
            for j in [.58,1.6]: box(x,j,.14,3.33,.2,.19,'lim')
        if l==2: pavilion(x,h,0,1.87,1.7,1.08,'tile',False)
    for s in [-1,1]:
        x=s*.94
        for i in range(5): box(x+(i-2)*.35,.25,.17,.33,min(2.8,h*.81)+.03*math.cos(i),.29,'wood')
        for y in [.84,1.63]:
            box(x,y,.373,1.76,.13,.095,'aged')
            for i in range(5): ellipse(x+(i-2)*.34,y+.065,.424,.088,.089,.064,'bronze')
    if l==3:
        for i in range(13):
            a=(i+.5)*math.pi/13
            o=box(2.10*math.cos(a),2.16+1.40*math.sin(a),0,.63,.52,3.41,'stone')
            o.rotation_euler.y=math.pi/2-a
        box(0,4.70,0,10.55,.42,3.56,'stone')
        pavilion(0,5.12,0,5.72,3.25,1.4,'tile',True,'bronze')
        for s in [-1,1]: pennant(s*4.12,5.1,1.11,1.87)
        for i in range(8): box(0,.15,1.68+i*.29,3.52,.14,.27,'lim')

def trap(l):
    platform(7.2,5.4,'mud',.16)
    for s in [-1,1]:
        box(0,.16,s*2.31,7.02,.18,.62,'clay')
        box(s*3.26,.16,0,.62,.18,4.16,'clay')
    for ix in range(3+l):
        for iz in range(3):
            x=-2.65+ix*5.3/(2+l); z=-1.61+iz*1.61
            o=cone(x,.16,z,.14 if l==1 else .195,.083,.48+.14*l,'bamboo' if l==1 else 'lim',10)
            s=-1 if iz%2 else 1
            o.rotation_euler.y=.12*s
            cone(x+.04*s,.64+.14*l,z,.083,.03,.18 if l>=2 else .09,'bronze' if l>=2 else 'bamboo',9)
    if l>=2:
        for s in (-1,1):
            for q in (-1,1): cone(s*3.13,.29,q*2.18,.12,.10,.40,'wood')
            tube((-3.13,.63,s*2.18),(3.13,.63,s*2.18),.033,'reed')
    if l==3:
        for s in (-1,1):
            for i in range(10): box(-2.92+i*.65,.33,s*2.33,.58,.1,.36,'wood')

def unit(role,enemy):
    k=('plum' if role in ('boss','archer') else 'steel') if enemy else ('jade' if role=='crossbowman' else 'red' if role=='axeman' else 'aged')
    armor='steel' if enemy else 'bronze'; hw='black' if enemy else 'lim'
    if role=='ram':
        for x in (-1.04,1.04):
            for z in [-1.13,1.17]:
                tube((x-.19,.39,z),(x+.19,.39,z),.39,'lim',segments=16)
                tube((x-.205,.39,z),(x+.205,.39,z),.26,'aged',segments=12)
                tube((x-.22,.39,z),(x+.22,.39,z),.11,'iron',segments=10)
        box(0,.42,0,2.14,.44,3.16,'wood')
        pavilion(0,.86,-.08,1.86,2.55,1.26,'plum',False,'iron')
        # Inert animal-head emblem, not a functional assembly.
        ellipse(0,1.04,1.72,.68,.62,.67,'aged')
        ellipse(-.22,1.24,1.92,.19,.17,.18,'bronze'); ellipse(.22,1.24,1.92,.19,.17,.18,'bronze')
        ellipse(0,.98,2.0,.37,.24,.23,'bronze')
        return
    if role=='boss': scale=1.4
    else: scale=1
    PART.scale=(scale,scale,scale)
    for s in (-1,1):
        x=s*.175
        ellipse(x,.11,.068,.25,.22,.39,'lim')
        tube((x,.14,0),(x,.77,.016*s),.11,'lim',.13)
        cone(x,.255,0,.118,.118,.24,armor)
        ellipse(x,.535,.063,.239,.22,.217,k)
    cone(0,.65,0,.378,.295,.32,k)
    cone(0,.91,0,.30,.365,.52,k)
    cone(0,.884,0,.316,.316,.095,'lim')
    ellipse(0,1.15,.131,.67,.605,.356,armor)
    for yy in [1.06,1.18,1.30]:
        for j in range(4):
            x=(j-1.5)*.124
            ellipse(x,yy,.32-.17*abs(x),.13,.17,.037,armor if j%2 else ('iron' if enemy else 'aged'))
    ellipse(0,1.46,.017,.19,.22,.19,'skin'); ellipse(0,1.65,.018,.421,.496,.42,'skin')
    for s in (-1,1):
        ellipse(s*.187,1.655,.025,.088,.128,.094,'skin')
        ellipse(s*.078,1.682,.207,.029,.021,.017,'lim')
        ellipse(s*.348,1.34,.0,.28,.251,.31,armor)
        tube((s*.38,1.31,.015),(s*.41,1.08,.078),.098,k,.088)
        tube((s*.41,1.08,.078),(s*.417,1.05,.314),.084,'skin',.077)
        ellipse(s*.417,1.05,.332,.164,.145,.18,'skin')
    ellipse(0,1.80,-.008,.47,.25,.46,hw)
    cone(0,1.77,.006,.249,.132,.279,armor,16)
    cone(0,1.775,.006,.267,.267,.048,'aged' if not enemy else 'iron',16)
    if not enemy or role=='boss':
        for i in range(3):
            s=i-1
            ellipse(s*.105,2.09-.03*abs(s),-.04,.096,.34-.067*abs(s),.105,'red' if role=='axeman' or role=='boss' else 'reed',-.44*s)
    if role in ('shield','spearman','boss','axeman'):
        if role=='shield':
            box(-.395,.435,.422,.64,1.18,.16,'steel'); box(-.395,.47,.505,.49,1.1,.05,'iron')
            for i in range(4): ellipse(-.395,.58+i*.245,.561,.099,.095,.068,'steel')
        else: ring_face(-.35,1.0,.442,.285,'reed' if not enemy else 'steel')
    # Abstract handheld tokens distinguish classes; no working weapon components.
    if role in ('crossbowman','archer'):
        box(.30,1.03,.435,.66,.14,.14,armor)
        for s in [-1,1]: ellipse(.30+s*.22,1.15,.45,.11,.26,.10,'aged',s*.47)
    elif role in ('spearman','infantry','axeman','boss'):
        tube((.48,.35,.21),(.46,1.79,.31),.038,hw)
        ellipse(.46,1.75,.31,.25 if role in ('axeman','boss') else .133,.34,.086,armor)
    if role=='boss':
        prism('Crimson cape',[(-.34,.31,-.23),(.34,.31,-.23),(.27,1.42,-.17),(-.27,1.42,-.17),(-.34,.31,-.25),(.34,.31,-.25),(.27,1.42,-.19),(-.27,1.42,-.19)],[(0,1,2,3),(7,6,5,4),(0,4,5,1),(1,5,6,2),(2,6,7,3),(3,7,4,0)],'red',.015)
        pennant(.48,.49,-.227,1.70,'plum',.52)

def boat():
    # Display hull with +Z at the raised bow.
    stations=[(-4.5,.08,.51,.81),(-3.46,.48,.02,.65),(-2.05,.87,0,.57),(0,1.11,0,.59),(1.97,.86,0,.68),(3.48,.46,.12,.93),(4.59,.07,.62,1.41)]
    v=[]
    for z,w,b,t in stations:
        v.extend([(-w*.62,b,z),(w*.62,b,z),(w,t,z),(-w,t,z)])
    vs=v+[(x*.80,y+.065,z*.987) for x,y,z in v]
    f=[]
    for i in range(len(stations)-1):
        a=i*4; b=a+4
        for j,k in ((0,1),(1,2),(2,3),(3,0)):
            quad=[a+j,b+j,b+k,a+k]
            f.append(quad)
    f += [(3,2,1,0),(24,25,26,27)]
    prism('Carvel timber hull',v,f,'wood')
    for s in (-1,1):
        for i,((z,w,b,t),(z2,w2,b2,t2)) in enumerate(zip(stations,stations[1:])):
            tube((s*w,t-.04,z),(s*w2,t2-.04,z2),.055,'aged')
    for i in range(-4,5): box(0,.59,i*.52,1.5-abs(i)*.12,.09,.36,'lim')
    pavilion(0,.64,-.55,1.18,1.85,1.13,'reed',False,'bronze')
    pennant(0,.64,2.34,2.38,'red',.93)
    for s in (-1,1):
        for j in [-1.94,-.82,.32,1.36]:
            tube((s*.85,.65,j),(s*1.41,.47,j-.48),.032,'wood')
            ellipse(s*1.48,.45,j-.53,.29,.09,.45,'wood',-.27*s)
    ellipse(0,1.54,4.41,.42,.35,.41,'aged')
    ellipse(0,1.56,4.64,.37,.14,.24,'bronze')

def clear():
    bpy.ops.object.select_all(action='SELECT'); bpy.ops.object.delete(use_global=False)
def collapse(group):
    # Merge by material after applying bevel/normals, reduce runtime draw calls.
    groups={}
    for o in list(group.children):
        if o.type=='MESH': groups.setdefault(o.data.materials[0].name,[]).append(o)
    for mat,obs in groups.items():
        bpy.ops.object.select_all(action='DESELECT')
        for o in (o for o in obs if len(o.modifiers)):
            bpy.context.view_layer.objects.active=o; o.select_set(True)
            for m in list(o.modifiers):
                bpy.ops.object.modifier_apply(modifier=m.name)
            o.select_set(False)
        for o in obs: o.select_set(True)
        bpy.context.view_layer.objects.active=obs[0]
        bpy.ops.object.join()
        obs[0].name=group.name+'_'+mat
def export(name,cb,is_building=False):
    global ROOT,PART
    clear()
    ROOT=empty(name)
    if is_building:
        for n in (1,2,3):
            PART=empty('Level_'+str(n),ROOT); cb(n); collapse(PART)
    else:
        PART=empty('Artwork',ROOT); cb(); collapse(PART)
    bpy.ops.export_scene.gltf(filepath=str(OP/(name+'.glb')),export_format='GLB',export_tangents=False,export_image_format='AUTO',export_image_quality=90,export_yup=True,export_materials='EXPORT',export_animations=False,export_cameras=False,export_lights=False)
    print('DONE',name,flush=True)

for k,func in [('farm',farm),('foundry',foundry),('barracks',barracks),('gate',gate),('trap',trap)]:
    export('bld_'+k,func,True)
for k in ['spearman','crossbowman','axeman']:
    export('unit_aulac_'+k,lambda:unit(k,False))
for k in ['infantry','shield','archer','ram','boss']:
    export('enemy_'+k,lambda:unit(k,True))
export('env_warboat_coloa',boat)
