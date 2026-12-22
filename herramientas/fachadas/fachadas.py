# Fachadas de Madrid por capas: color, relieve (normales), brillo y luz nocturna. 8 ventanas x 8 plantas por imagen.
import numpy as np, cv2, random
N=2048; C=256; PM=C/3.7; PV=C/3.05   # px por metro
rng=np.random.default_rng(4); random.seed(4); r=random.uniform
def noise(s,a=1.,n=N):
    k=max(2,n//s); q=rng.random((k,k)).astype(np.float32); q=np.concatenate([q,q[:1]],0); q=np.concatenate([q,q[:,:1]],1)
    return (cv2.resize(q,(n+n//k,n+n//k),interpolation=cv2.INTER_CUBIC)[:n,:n]-.5)*2*a
def fbm(b=256,o=5): return sum(noise(max(2,b>>i),.5**i) for i in range(o))/1.9
hexc=lambda h:np.array([int(h[i:i+2],16) for i in(1,3,5)],np.float32)/255
def brick(base,mort,var=.16):
    bw,bh=16,6; col=np.zeros((N,N,3),np.float32); H=np.zeros((N,N),np.float32); yy,xx=np.mgrid[0:N,0:N]; row=yy//bh; xs=(xx+(row%2)*bw//2)%N; cx=xs//bw
    m=((yy%bh)<1)|((xs%bw)<1); t=rng.random((N//bh+2,N//bw+2)).astype(np.float32)[row,cx]; t2=rng.random((N//bh+2,N//bw+2)).astype(np.float32)[row,cx]
    col[:]=hexc(base); col*=(1+(t-.5)*2*var)[...,None]; col[...,2]*=1-(t2>.86)*.18; col*= (1-(t2>.95)*.28)[...,None]
    col[m]=hexc(mort); H[~m]=.006; return col,H
def liso(base,g=.05): 
    f=fbm(180,6); col=np.zeros((N,N,3),np.float32)+hexc(base); col*=(1+f*g+noise(3,.035))[...,None]; return col,noise(4,.0012)+f*.001
def losa(base,w=128,h=64):
    col,H=liso(base,.06); yy,xx=np.mgrid[0:N,0:N]; row=yy//h; xs=(xx+(row%2)*w//2)%N; m=((yy%h)<2)|((xs%w)<2); t=rng.random((N//h+1,N//w+1)).astype(np.float32)[row,xs//w]; col*=(1+(t-.5)*.07)[...,None]; H=H+.006; H[m]=0; col[m]*=.62; return col,H
def fachada(k,muro,trim,marco,est):
    col,H=muro; rough=np.full((N,N),.9,np.float32); night=np.zeros((N,N,3),np.float32); T=hexc(trim); F=hexc(marco)
    def rect(x0,y0,x1,y1,c=None,h=None,ro=None,add=False):
        x0,y0,x1,y1=[int(round(v)) for v in(x0,y0,x1,y1)]; 
        x0,y0=max(x0,0),max(y0,0); x1,y1=min(x1,N),min(y1,N)
        if x1<=x0 or y1<=y0: return
        if c is not None: 
            tex=1+rng.random((y1-y0,x1-x0,1)).astype(np.float32)*.05-.025; col[y0:y1,x0:x1]=np.asarray(c,np.float32)*tex
        if h is not None: H[y0:y1,x0:x1]=(H[y0:y1,x0:x1]+h) if add else h
        if ro is not None: rough[y0:y1,x0:x1]=ro
    for j in range(8):
        y=j*C
        if est.get('banda'): rect(0,y+C-.30*PV,N,y+C,T,.05,.85)
        if est.get('corn'): rect(0,y+C-.16*PV,N,y+C-.06*PV,T,.07,.85)
        for i in range(8):
            x=i*C; tall=est['alta']>r(0,1) if est['alta'] in(0,1) else (i%2==0)
            w=est['w']*PM*(1.0 if tall else 1.05); hh=(2.25 if tall else 1.42)*PV if not est.get('cinta') else 1.75*PV; 
            if est.get('cinta'): w=C
            cx=x+C/2; top=y+.34*PV; x0,x1=cx-w/2,cx+w/2; y1=top+hh; tr=.10*PM
            if not est.get('cinta'):
                rect(x0-tr,top-.14*PV,x1+tr,y1+tr*.4,T,.035,.85); 
                if not tall: rect(x0-tr*1.5,y1,x1+tr*1.5,y1+.09*PV,T*.96,.10,.85)
            rect(x0,top,x1,y1,F*.45,-.17,.6)
            # cajon y persiana
            f=0. if est.get('cinta') else random.choice([0,0,.1,.18,.3,.45,.7,1.0]); pc=hexc(random.choice(est['pers']))
            gx0,gx1=x0+.05*PM,x1-.05*PM; gy0,gy1=top+.03*PV,y1-.05*PV
            nh=2 if w<2.2*PM else 3; nh=4 if est.get('cinta') else nh
            # vidrio: reflejo del cielo y cortina
            gh=int(gy1-gy0); gw=int(gx1-gx0); X0,Y0=int(gx0),int(gy0); yy,xx=np.mgrid[0:gh,0:gw].astype(np.float32); a=yy/gh; g=np.zeros((gh,gw,3),np.float32); tint=r(.75,1.2)
            for c_,(p,q) in enumerate(((.23,.055),(.29,.07),(.35,.09))): g[...,c_]=(p*(1-a)+q*a)*tint
            g*=(1+.35*((xx*.6+yy*.8+r(0,90))%140<46))[...,None]
            cu=random.random(); lit=random.random()<est.get('luz',.38); nc=hexc(random.choice(['#ffd9a0','#ffcb85','#ffe7c4','#fff2de','#ffc070','#dfe9ff']))*r(.35,1.0); ng=np.zeros((gh,gw,3),np.float32)
            ng[:]=nc*(.55+.45*np.exp(-((xx/gw-.5)**2*5+(a-.25)**2*6)))[...,None]
            if cu<.62:
                op=r(.18,.5) if not est.get('cinta') else r(.0,.5); cc=hexc(random.choice(['#d9d2c3','#cfc8ba','#e6e2d8','#b9b3a6'])); fold=.82+.18*np.sin(xx*.55+np.sin(yy*.02)*2); mk=((xx<gw*op)|(xx>gw*(1-op*r(.6,1)))) if not est.get('cinta') else (yy<gh*op); g[mk]=(cc*.52*fold[...,None])[mk]; ng[mk]=ng[mk]*1.15*fold[...,None][mk]
            else: ng[int(gh*.72):]*=.5
            col[Y0:Y0+gh,X0:X0+gw]=g; rough[Y0:Y0+gh,X0:X0+gw]=.08; H[Y0:Y0+gh,X0:X0+gw]=-.20
            if lit: night[Y0:Y0+gh,X0:X0+gw]=ng
            for q in range(1,nh): m=gx0+(gx1-gx0)*q/nh; rect(m-.035*PM,gy0,m+.035*PM,gy1,F,-.165,.55); night[int(gy0):int(gy1),int(m-.035*PM):int(m+.035*PM)]=0
            if tall and not est.get('cinta'): m=gy0+.72*(gy1-gy0); rect(gx0,m-.03*PV,gx1,m+.03*PV,F,-.165,.55); night[int(m-.03*PV):int(m+.03*PV),int(gx0):int(gx1)]=0
            if f>0:
                py=int(gy0+(gy1-gy0)*f); 
                for v in range(int(gy0),py): s=(v-int(gy0))%5; col[v,int(gx0):int(gx1)]=pc*(.62 if s==0 else .86+.05*s); H[v,int(gx0):int(gx1)]=-.10-(s==0)*.012
                rough[int(gy0):py,int(gx0):int(gx1)]=.7; night[int(gy0):py,int(gx0):int(gx1)]=0
            if tall and est.get('reja'):   # antepecho de forja
                ry=y1-1.0*PV; rect(x0-.05*PM,ry,x1+.05*PM,ry+3,(.05,.05,.055),.05,.5)
                for q in np.arange(x0,x1,.115*PM): rect(q,ry,q+2,y1,(.05,.05,.055),.04,.5)
            if random.random()<est.get('ac',.1) and not tall: ax=x1+.14*PM; rect(ax,y1-.62*PV,min(ax+.62*PM,x+C-2),y1,(.78,.78,.75),.28,.6); rect(ax+4,y1-.55*PV,min(ax+.40*PM,x+C-4),y1-.08*PV,(.34,.35,.35),.27,.7)
        if est.get('cinta'):
            for i in range(17): rect(i*128-3,y,i*128+3,y+C,T*.75,.05,.4)
    # suciedad y oclusion a partir del relieve
    big=cv2.GaussianBlur(np.tile(H,(3,3))[N-64:2*N+64,N-64:2*N+64],(0,0),14)[64:-64,64:-64]; near=cv2.GaussianBlur(np.tile(H,(3,3))[N-64:2*N+64,N-64:2*N+64],(0,0),4)[64:-64,64:-64]
    ao=np.clip(1-np.clip(big-H,0,.3)*2.6-np.clip(near-H,0,.3)*2.2,.30,1)
    sh=np.zeros_like(H)
    for d in range(1,26): sh=np.maximum(sh,np.roll(H,d,0)-H-d*.0062)      # sombra arrojada desde arriba
    ao*=1-.45*np.clip(sh/.05,0,1)
    st=cv2.GaussianBlur(np.maximum(0,noise(20,1.))*1.,(0,0),2); drip=cv2.blur(np.roll((H>.045).astype(np.float32),18,0)*np.repeat(rng.random((1,N)).astype(np.float32)**3,N,0),(3,61)); g=fbm(400,4)
    col*=(1-.16*np.clip(drip*3,0,1))[...,None]*(1+.07*g)[...,None]*ao[...,None]; col=np.clip(col,0,1)
    L=np.roll(H,1,1)-np.roll(H,-1,1); U=np.roll(H,1,0)-np.roll(H,-1,0); nx=L*PM/2; ny=-U*PV/2; n=np.dstack([nx,ny,np.ones_like(nx)*1.0]); n/=np.linalg.norm(n,axis=2,keepdims=True); nm=((n*.5+.5)*255).astype(np.uint8)
    half=lambda q:cv2.resize(q,(1024,1024),interpolation=cv2.INTER_AREA)
    wr=lambda f,a,q: cv2.imwrite(f'../site/barrio/{f}.webp',a,[cv2.IMWRITE_WEBP_QUALITY,q])
    wr(f'f{k}',(col[...,::-1]*255).astype(np.uint8),80); wr(f'f{k}_n',half(nm)[...,::-1],84)
    wr(f'f{k}_r',half((rough*255).astype(np.uint8)),70); nn=np.clip(cv2.GaussianBlur(night,(0,0),1.1),0,1); wr(f'f{k}_e',half((nn[...,::-1]*255).astype(np.uint8)),70)
P1=['#d8d2c4','#cfc6b4','#e9e5da','#8d6b4c','#c9c2b2']; P2=['#e9e5da','#dcd6c8','#7c8a80','#c4bba8']
fachada(0,brick('#935a49','#b3a08c'),'#d8cfbe','#e9e6dd',dict(alta=2,w=1.65,banda=1,pers=P1,ac=.2))
fachada(1,brick('#ab765b','#bfae98',.12),'#e2dbcd','#7d5a3c',dict(alta=2,w=1.8,corn=1,pers=P1,ac=.14))
fachada(2,liso('#dccfb6'),'#f0eadd','#efece4',dict(alta=1,w=1.2,corn=1,reja=1,pers=P2,ac=0))
fachada(3,losa('#c9ae86'),'#e6d9bf','#4a4038',dict(alta=2,w=1.55,corn=1,pers=P2,ac=.06))
fachada(4,losa('#d9d5cb',128,128),'#c3c0b8','#33373b',dict(alta=0,w=2,cinta=1,banda=1,pers=P2,luz=.6))
# Planta baja sin rotulos: portales, garajes, escaparates cerrados. 8 modulos de 7,5 m x 4,2 m
W,Hh=4096,288; pm=W/60; pv=Hh/4.2; A=np.zeros((Hh,W,3),np.float32); E=np.zeros_like(A)
def R(a,x0,y0,x1,y1,c): cv2.rectangle(a,(int(x0),int(y0)),(int(x1)-1,int(y1)-1),[float(q) for q in c],-1)
g=cv2.resize(rng.random((Hh//2,W//2)).astype(np.float32),(W,Hh))
A[:]=hexc('#a89d8d'); A*=(.92+.16*g)[...,None]
for i in range(0,W,68): A[:,i:i+2]*=.6
for v in range(0,Hh,48): A[v:v+2]*=.6
R(A,0,Hh-34,W,Hh,hexc('#5d5750'))
for m in range(8):
    x=m*512; t=['portal','reja','escap','garaje','escap','reja','portal','escap'][m]
    if t=='portal':
        R(A,x+150,40,x+362,Hh,hexc('#3b2f28')); R(A,x+164,54,x+348,Hh-6,hexc('#1f2326')); R(E,x+164,54,x+348,Hh-6,(.75,.56,.34))
        for q in(164,254,344): R(A,x+q-4,54,x+q+4,Hh-6,hexc('#8a7350')); R(E,x+q-4,54,x+q+4,Hh-6,(0,0,0))
        R(A,x+250,150,x+258,196,hexc('#c9b27a')); R(A,x+376,130,x+396,166,hexc('#b7b2a6'))
        for q in(20,420): R(A,x+q,70,x+q+74,200,hexc('#e2dccf')); R(A,x+q+7,77,x+q+67,193,hexc('#27313a')); [R(A,x+q+7+z,77,x+q+9+z,193,hexc('#17191b')) for z in range(0,60,9)]
    if t=='reja':
        for q in(40,200,360): R(A,x+q-7,58,x+q+117,212,hexc('#ded7ca')); R(A,x+q,65,x+q+110,205,hexc('#2b353d')); R(A,x+q,65,x+q+110,65+int(r(20,110)),hexc('#cfc8b9')*.8); R(E,x+q,120,x+q+110,205,np.array((.34,.25,.15))*(q==200)); [(R(A,x+q+z,65,x+q+z+3,205,hexc('#1b1c1e')),R(E,x+q+z,65,x+q+z+3,205,(0,0,0))) for z in range(0,110,11)]
    if t=='garaje':
        R(A,x+70,50,x+440,Hh,hexc('#6d7276')); 
        for v in range(50,Hh,9): R(A,x+70,v,x+440,v+2,hexc('#4c5154'))
        R(A,x+66,46,x+444,54,hexc('#3d4043')); R(A,x+455,120,x+490,158,hexc('#d8d8d6')); cv2.circle(A,(x+472,139),13,[.72,.12,.12],-1); cv2.circle(A,(x+472,139),9,[.15,.25,.6],-1)
    if t=='escap':
        R(A,x+24,20,x+488,Hh,hexc('#2b2d30')); R(A,x+30,26,x+482,72,hexc(['#3d4a45','#4b3a35','#39414f'][m//3])); a=np.linspace(.42,.12,Hh-86-24)[:,None,None]; A[86:Hh-24,x+38:x+474]=a*np.array([.9,1.,1.08],np.float32); E[86:Hh-24,x+38:x+474]=np.array((.55,.45,.32),np.float32)*(.10+.55*np.linspace(1,0,Hh-110)[:,None,None]**1.6)*(.4 if m%4==2 else 1)
        for z in range(6): h=r(30,90); R(A,x+60+z*66,Hh-24-h,x+60+z*66+r(26,50),Hh-24,hexc(random.choice(['#8d7a66','#66727a','#a69a86','#70564a']))*.6)
        for q in(38,180,330,470): R(A,x+q-3,80,x+q+3,Hh,hexc('#17181a')); R(E,x+q-3,80,x+q+3,Hh,(0,0,0))
cv2.imwrite('../site/barrio/baja.webp',(np.clip(A,0,1)[...,::-1]*255).astype(np.uint8),[cv2.IMWRITE_WEBP_QUALITY,82]); cv2.imwrite('../site/barrio/baja_e.webp',cv2.resize((np.clip(E,0,1)[...,::-1]*255).astype(np.uint8),(2048,144)),[cv2.IMWRITE_WEBP_QUALITY,92])
