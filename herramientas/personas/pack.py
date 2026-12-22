import numpy as np,json,base64,glob,os,shutil
PAR=[-1,0,1,2,3,4,4,6,7,8,9,9,11,4,13,14,15,16,16,18,1,20,21,22,1,24,25,26]
def qm(a,b): w1,x1,y1,z1=np.moveaxis(a,-1,0); w2,x2,y2,z2=np.moveaxis(b,-1,0); return np.stack([w1*w2-x1*x2-y1*y2-z1*z2,w1*x2+x1*w2+y1*z2-z1*y2,w1*y2-x1*z2+y1*w2+z1*x2,w1*z2+x1*y2-y1*x2+z1*w2],-1)
cj=lambda q:q*np.array([1,-1,-1,-1],np.float32)
Z=np.load('an.npz')
# nombre: (clip, inicio s, dura s, fps, bucle)
CL=dict(parado=('idle_neutral_01',1,6,15,1),parado2=('idle_neutral_03',2,6,15,1),mira=('idle_look_around_01',0,4.4,15,1),habla=('gestic_talk_neutral_01',2,7,15,1),habla2=('gestic_talk_excited_01',2,7,15,1),escucha=('gestic_listen_neutral_01',2,6,15,1),rie=('gestic_laugh_loud',1,5,15,1),movil=('cell_phone_textmessage',6,6,15,1),bebe=('drink_drinking',1,8,15,1),
 anda=('walk_neutral',0,9,30,2),anda2=('walk_neutral_02',0,9,30,2),pasea=('walk_stroll_01',0,9,30,2),corre=('run_neutral',0,9,30,2),esprinta=('run_fast_01',0,9,30,2),
 sent=('sit_chair_idle_neutral_01',3,6,15,1),sent2=('sit_chair_idle_look_around',.5,6,15,1),sent3=('sit_chair_idle_relaxed_01',5,6,15,1),aplaude=('claphands_01',1,5,15,1),aplaude2=('claphands_02',2,5,15,1),anima=('cheer_01',1,6,15,1),anima2=('cheer_02',2,7,15,1),anima3=('cheer_03',0,9,15,1),anima4=('cheer_04',.5,5.5,15,1),anima5=('cheer_05',.3,5.5,15,1),foto=('take_picture',0,8.4,15,0),saluda=('wave_02',0,6,15,0),baila=('dancing_neutral',2,10,15,1),sienta=('sit_down_chair_01',0,5,15,0),levanta=('sit_stand_up_chair_01',0,5,15,0),encoge=('gestic_shrug_01',0,3,15,0))
head={'clips':{},'av':[]}; blob=[]; off=0
def put(a):
    global off
    b=a.tobytes(); b+=b'\0'*(-len(b)%4); o=off; blob.append(b); off+=len(b); return o
for g in 'mf':
    for n,(c,t0,du,fps,loop) in CL.items():
        k=f'{g}_{c}'
        if k+'_q' not in Z: print('falta',k); continue
        Q=Z[k+'_q'].astype(np.float64); P=Z[k+'_p'].astype(np.float64); st=30//fps; a=int(t0*30); b=min(len(Q),int((t0+du)*30)); 
        if loop==2: b=len(Q)-1; a=0
        Q=Q[a:b]; P=P[a:b]; v=0
        if loop==2: v=abs(Z[k+'_p'][-1][2]-Z[k+'_p'][0][2])/((len(Z[k+'_q'])-1)/30); P=P.copy(); P[:,2]-=np.linspace(0,1,len(P)+1)[:-1]*(Z[k+'_p'][-1][2]-Z[k+'_p'][0][2]); P[:,2]-=P[:,2].mean()
        L=np.empty_like(Q)
        for j,p in enumerate(PAR): L[:,j]=Q[:,j] if p<0 else qm(cj(Q[:,p]),Q[:,j])
        for i in range(1,len(L)): L[i]*=np.where((L[i]*L[i-1]).sum(-1,keepdims=True)<0,-1,1)
        if loop==1:
            m=min(18,len(L)//4); w=(np.arange(m)+1)/(m+1); w=w*w*(3-2*w)
            for i in range(m):
                q=L[-m+i]; r=L[i]; r=r*np.where((q*r).sum(-1,keepdims=True)<0,-1,1); L[-m+i]=q*(1-w[i])+r*w[i]; P[-m+i]=P[-m+i]*(1-w[i])+P[i]*w[i]
            L=L[m:]; P=P[m:]
        L/=np.linalg.norm(L,axis=-1,keepdims=True); L=L[::st]; P=P[::st]
        if n not in('sienta','levanta'): P=P-np.array([P[:,0].mean(),0,P[:,2].mean()])*(loop!=0)
        head['clips'].setdefault(n,{})[g]=dict(n=len(L),fps=fps,loop=int(loop>0),v=round(float(v),3),q=put(np.round(L*32767).astype('<i2')),p=put(np.round(P*8000).astype('<i2')))
        if g=='m': print(n,len(L),round(float(v),2),end=' | ')
print(); os.makedirs('../site/gente',exist_ok=True); [os.remove(f) for f in glob.glob('../site/gente/*')]
order=['Male_Adult_18','Male_Adult_06','Male_Adult_12','Male_Adult_08','Male_Adult_16','Male_Adult_04','Male_Adult_20','Male_Adult_02','Male_Adult_13','Male_Adult_11','Male_Adult_14','Male_Adult_07','Male_Adult_03','Female_Adult_01','Female_Adult_08','Female_Adult_05','Female_Adult_17','Female_Adult_04','Female_Adult_14','Female_Adult_07','Female_Adult_09','Female_Adult_13','Security_Male_01','Delivery_Male_01','Sports_Male_02','Sports_Male_03']
T={'Male_Adult_06','Male_Adult_08','Male_Adult_16','Male_Adult_20','Female_Adult_01','Female_Adult_17'}
short=lambda n:n.replace('Male_Adult_','h').replace('Feh','m').replace('Security_h','').lower().replace('fe','')
for n in order:
    r=np.load(f'out/{n}.npz'); s=('m' if n.startswith('Female') else 'h')+n[-2:] if 'Adult' in n else {'Security_Male_01':'seg','Delivery_Male_01':'vende','Sports_Male_02':'fut1','Sports_Male_03':'fut2'}[n]
    a=dict(id=s,g='f' if n.startswith('Female') else 'm',tinte=int(n in T or s[:3]=='fut'),B=put(r['B'].astype('<f4')))
    for l in 'hml':
        V=r[l+'V']; a[l]=[len(V),len(r[l+'I']),put(np.round(V[:,:3]*16000).astype('<i2')),put(np.round(V[:,3:6]*127).astype('i1')),put(np.round(V[:,6:8]*65535).astype('<u2')),put(V[:,8:12].astype('u1')),put(V[:,12:16].astype('u1')),put(r[l+'I'].astype('<u2'))]
    head['av'].append(a); shutil.copy(f'out/{n}.webp',f'../site/gente/{s}.webp'); shutil.copy(f'out/{n}_n.webp',f'../site/gente/{s}_n.webp')
json.dump({'h':head,'b':base64.b64encode(b''.join(blob)).decode()},open('../site/gente/datos.json','w'),separators=(',',':')); print(off,os.path.getsize('../site/gente/datos.json'))
