import bpy,glob,json,numpy as np,os
from mathutils import Matrix,Quaternion
F=['L Finger0','L Finger2','L Finger21','R Finger0','R Finger2','R Finger21']
K=['Pelvis','Spine','Spine1','Spine2','Neck','Head','L Clavicle','L UpperArm','L Forearm','L Hand','L Finger0','L Finger2','L Finger21','R Clavicle','R UpperArm','R Forearm','R Hand','R Finger0','R Finger2','R Finger21','L Thigh','L Calf','L Foot','L Toe0','R Thigh','R Calf','R Foot','R Toe0']
C=Matrix(((-1,0,0),(0,0,1),(0,1,0)))
out={}
for f in sorted(glob.glob('an/[mf]_*.fbx')):
    n=os.path.basename(f)[:-4]; bpy.ops.wm.read_factory_settings(use_empty=True)
    try: bpy.ops.wm.fbx_import(filepath=f)
    except Exception as e: print('ERR',n,e); continue
    a=[o for o in bpy.data.objects if o.type=='ARMATURE'][0]; s=bpy.context.scene; r=max((x.frame_range[1] for x in bpy.data.actions),default=1); Q=[];P=[]
    for k in range(1,int(r)+1):
        s.frame_set(k); W=a.matrix_world; q=[]; pv=None
        for b in K:
            m=(W@a.pose.bones['Bip01 '+b].matrix); 
            if b=='Pelvis': P.append((C@m.translation)[:])
            q.append((C@m.to_3x3().normalized()).to_quaternion()[:])
        Q.append(q)
    out[n+'_q']=np.array(Q,np.float32); out[n+'_p']=np.array(P,np.float32); print(n,int(r),'dz',round(P[-1][2]-P[0][2],3),'y',round(min(p[1] for p in P),2),round(max(p[1] for p in P),2),flush=True)
np.savez('an.npz',**out)
