import bpy,sys,glob,numpy as np,cv2,os,json
from mathutils import Matrix
C=Matrix(((-1,0,0),(0,0,1),(0,1,0)))
K=['Pelvis','Spine','Spine1','Spine2','Neck','Head','L Clavicle','L UpperArm','L Forearm','L Hand','L Finger0','L Finger2','L Finger21','R Clavicle','R UpperArm','R Forearm','R Hand','R Finger0','R Finger2','R Finger21','L Thigh','L Calf','L Foot','L Toe0','R Thigh','R Calf','R Foot','R Toe0']
PAR=[-1,0,1,2,3,4,4,6,7,8,9,9,11,4,13,14,15,16,16,18,1,20,21,22,1,24,25,26]
def keep(n):
    n=n.replace('Bip01 ','')
    if n in K: return K.index(n)
    if 'Finger' in n:
        s=n[0]; d=n.split('Finger')[1]; 
        return K.index(s+(' Finger0' if d[0]=='0' else ' Finger2' if len(d)==1 else ' Finger21'))
    if 'Toe' in n: return K.index(n[0]+' Toe0')
    return K.index('Head')
TINT={'Male_Adult_06','Male_Adult_08','Male_Adult_16','Male_Adult_20','Female_Adult_01','Female_Adult_17'}
def tex(n,d):
    g=lambda k:(glob.glob(f'{d}/*_{k}.tga') or [None])[0]
    def rd(k,f=cv2.IMREAD_COLOR):
        from PIL import Image
        x=np.array(Image.open(g(k)).convert('RGBA' if f==cv2.IMREAD_UNCHANGED else 'RGB')); y=x.copy(); y[...,0]=x[...,2]; y[...,2]=x[...,0]; return cv2.resize(y,(2048,2048),interpolation=cv2.INTER_AREA) if y.shape[0]!=2048 or y.shape[1]!=2048 else y
    b=rd('body_color'); bn=rd('body_normal'); h=rd('head_color'); hn=rd('head_normal'); op=rd('opacity_color',cv2.IMREAD_UNCHANGED) if g('opacity_color') else np.zeros((2048,2048,4),np.uint8); on=rd('opacity_normal') if g('opacity_normal') else np.full((64,64,3),(255,128,128),np.uint8)
    H=2048; m=np.full((H,H),255,np.uint8); s=H/700
    if n.startswith('Sports'):
        yy,xx=np.mgrid[0:H,0:H]/s; R=lambda x0,y0,x1,y1:(xx>=x0)&(xx<x1)&(yy>=y0)&(yy<y1)
        z=R(205,0,505,600)|R(183,205,530,445)|R(0,0,206,150)|R(500,0,700,150)|R(0,221,190,408)|R(518,221,700,408); z&=~(R(165,440,232,700)|R(476,440,540,700)|R(232,592,476,700))
        coll=((xx-353)/30)**2+((yy-336)/20)**2<1; bl=cv2.GaussianBlur(bn.astype(np.float32),(0,0),26); df=bn.astype(np.float32)-bl; sh=1+ .0040*df[...,1]-.0032*df[...,2]; ao=cv2.GaussianBlur(np.abs(df).sum(2),(0,0),10); sh=np.clip(sh-.0035*np.clip(ao-8,0,40),.55,1.15)
        v=np.clip(214*sh,0,255); w=np.stack([v*.985,v*.995,v],2); w[coll]=(12,12,12); b=np.where(z[...,None],w,b).astype(np.uint8); m[z&~coll]=205
    elif n in TINT:
        yy,xx=np.mgrid[0:H,0:H]/s; reg=(yy>0) if n in ('Male_Adult_06','Female_Adult_01','Female_Adult_17','Male_Adult_08') else ((xx>228)&(xx<476)&(yy>20)&(yy<612))|((yy>325)&(yy<592)&((xx<230)|(xx>474))); lab=cv2.cvtColor(b,cv2.COLOR_BGR2LAB).astype(np.float32); cen=lab[int(120*s):int(260*s),int(300*s):int(400*s)].reshape(-1,3); c=np.median(cen,0); d=np.hypot(lab[...,1]-c[1],lab[...,2]-c[2]); dl=np.abs(lab[...,0]-c[0])
        skin=(lab[int(230*s):int(260*s),int(50*s):int(90*s)] if n.startswith('Fe') else lab[int(560*s):int(600*s),int(60*s):int(120*s)]).reshape(-1,3).mean(0); ds=np.hypot(lab[...,1]-skin[1],lab[...,2]-skin[2]); z=(reg&(d<26)&(d<ds*.62)&(dl<(75 if n=='Male_Adult_08' else 130))).astype(np.uint8); z=cv2.morphologyEx(cv2.morphologyEx(z,cv2.MORPH_OPEN,np.ones((9,9))),cv2.MORPH_CLOSE,np.ones((25,25)))>0; z&=reg; z&=~((lab[...,0]<22)&(cv2.blur(lab[...,0],(41,41))<14))
        g_=lab[...,0]; med=np.median(g_[z]); v=np.clip(212*(np.maximum(g_,8)/med)**.8,0,255)
        b[z]=np.repeat(v[z][:,None],3,1).astype(np.uint8); m[z]=205
    A=np.zeros((1024,2048,4),np.uint8); a=cv2.INTER_AREA
    A[:,:1024,:3]=cv2.resize(b,(1024,1024),interpolation=a); A[:,:1024,3]=cv2.resize(m,(1024,1024),interpolation=cv2.INTER_NEAREST)
    A[:640,1024:,:3]=cv2.resize(h,(1024,640),interpolation=a); A[:640,1024:,3]=255
    if op.shape[2]==4:
        al=op[...,3:].astype(np.float32)/255; w=cv2.GaussianBlur(al,(0,0),12)[...,None]; bl=cv2.GaussianBlur(op[...,:3]*al,(0,0),12)/np.maximum(w,.004); rgb=np.where(al>.3,op[...,:3],np.clip(bl,0,255)); A[640:,1024:,:3]=cv2.resize(rgb.astype(np.uint8),(1024,384),interpolation=a); A[640:,1024:,3]=cv2.resize(op[...,3],(1024,384),interpolation=a)
    N=np.full((512,1024,3),(255,128,128),np.uint8); N[:,:512]=cv2.resize(bn,(512,512),interpolation=a); N[:320,512:]=cv2.resize(hn,(512,320),interpolation=a)
    cv2.imwrite(f'out/{n}.png',A); cv2.imwrite(f'out/{n}_n.png',N)
    os.system(f'convert out/{n}.png -quality 86 -define webp:alpha-quality=100 -define webp:method=5 out/{n}.webp; convert out/{n}_n.png -quality 82 -define webp:method=5 out/{n}_n.webp')
def geo(o,rat):
    d=o.modifiers.new('d','DECIMATE'); d.ratio=rat; dg=bpy.context.evaluated_depsgraph_get(); e=o.evaluated_get(dg); me=e.to_mesh(); me.calc_loop_triangles(); uv=me.uv_layers[0].data; cn=me.corner_normals; gm=[keep(g.name) for g in o.vertex_groups]; V={};L=[];I=[]; MW=o.matrix_world; R=MW.to_3x3().inverted().transposed()
    for t in me.loop_triangles:
        mi=me.materials[t.material_index].name if me.materials else 'body'; mi=0 if 'body' in mi else 1 if 'head' in mi else 2
        for li,vi in zip(t.loops,t.vertices):
            u,v=uv[li].uv; v=1-v; u=min(max(u,0),1); v=min(max(v,0),1); u,v=((u*.5,v),(.5+u*.5,v*.625),(.5+u*.5,.625+v*.375))[mi]; n=cn[li].vector; k=(vi,round(u,4),round(v,4),round(n.x,1),round(n.y,1),round(n.z,1))
            if k not in V:
                V[k]=len(L); p=C@(MW@me.vertices[vi].co); nn=(C@(R@n)).normalized(); w={}
                for g in me.vertices[vi].groups: w[gm[g.group]]=w.get(gm[g.group],0)+g.weight
                w=sorted(w.items(),key=lambda x:-x[1])[:4] or [(0,1)]; s=sum(x[1] for x in w) or 1; q=[int(round(x[1]/s*255)) for x in w]; q[0]+=255-sum(q); j=[x[0] for x in w]+[0]*(4-len(w)); q+= [0]*(4-len(q)); L.append((*p,*nn,u,v,*j,*q))
            I.append(V[k])
    o.modifiers.remove(d); return np.array(L,np.float32),np.array(I,np.uint16)
def one(n):
    d='av/'+n; tex(n,d); bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.wm.fbx_import(filepath=f'{d}/{n}.fbx'); a=[o for o in bpy.data.objects if o.type=='ARMATURE'][0]; o=max((o for o in bpy.data.objects if o.type=='MESH'),key=lambda o:len(o.data.polygons)); a.data.pose_position='REST'; bpy.context.view_layer.update()
    for m in list(o.modifiers): o.modifiers.remove(m)
    B=[]
    for b in K:
        M=a.matrix_world@a.data.bones['Bip01 '+b].matrix_local; q=(C@M.to_3x3().normalized()).to_quaternion(); p=C@M.translation; B.append([*q,*p])
    r={'B':np.array(B,np.float32)}; t=len(o.data.polygons)
    for l,k in (('h',1),('m',1700/t),('l',420/t)): V,I=geo(o,min(k,1)); r[l+'V']=V; r[l+'I']=I
    np.savez(f'out/{n}.npz',**r); print(n,t,[len(r[l+'V']) for l in 'hml'],[len(r[l+'I'])//3 for l in 'hml'],'ymin',round(float(r['hV'][:,1].min()),3),'ymax',round(float(r['hV'][:,1].max()),3),os.path.getsize(f'out/{n}.webp')//1024,os.path.getsize(f'out/{n}_n.webp')//1024,flush=True)
if __name__=='__main__':
    for n in (sys.argv[1:] or sorted(os.listdir('av'))): one(n)
