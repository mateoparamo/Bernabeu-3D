# Cuerpos humanos por campos de distancia: ropa, piel, pelo, pantalon, calzado, bufanda. Mira hacia -Z.
import numpy as np, json, struct, sys
from skimage.measure import marching_cubes
from scipy.ndimage import gaussian_filter, map_coordinates
import fast_simplification as fs
rng=np.random.default_rng(4)
N=[gaussian_filter(rng.standard_normal((96,96,96)),s,mode='wrap') for s in ((2.2,1.1,2.2),(1.3,2.4,1.3),(1,1,1))]; N=[n/n.std() for n in N]
def nz(p,k,f,o=0): return map_coordinates(N[k],[(p[i]*f+o*7.3+i*11)%96 for i in range(3)],order=1,mode='grid-wrap')
A=lambda *v:np.array(v,float)
def cone(p,a,b,r1,r2,sx=1,sz=1):
    a=A(*a);b=A(*b);d=b-a;L=(d@d); q=[p[i]-a[i] for i in range(3)]; t=np.clip(sum(q[i]*d[i] for i in range(3))/L,0,1)
    e=[q[i]-t*d[i] for i in range(3)]; return np.sqrt((e[0]/sx)**2+e[1]**2+(e[2]/sz)**2)-(r1+(r2-r1)*t)
def ell(p,c,r):
    q=[(p[i]-c[i])/r[i] for i in range(3)]; k=np.sqrt(sum(x*x for x in q)); k2=np.sqrt(sum((q[i]/r[i])**2 for i in range(3)))+1e-9; return k*(k-1)/k2
def smin(a,b,k): h=np.clip(.5+.5*(b-a)/k,0,1); return b*(1-h)+a*h-k*h*(1-h)
def ssub(a,b,k): return -smin(-a,b,k)
def loft(p,rows,pw=2.5,rnd=.02):
    # filas (y, a, b, cx, cz)
    R=np.array(rows,float); y=p[1]; f=lambda j:np.interp(y,R[:,0],R[:,j]); a,b=f(1),f(2); x=np.abs(p[0]-f(3))/a; z=np.abs(p[2]-f(4))/b
    d=((x**pw+z**pw)**(1/pw)-1)*np.minimum(a,b); dy=np.maximum(R[0,0]-y,y-R[-1,0]); return smin(np.maximum(d,dy),np.maximum(d,dy)+0,.001) if rnd==0 else np.minimum(np.maximum(d+rnd,dy+rnd),0)+np.hypot(np.maximum(d+rnd,0),np.maximum(dy+rnd,0))-rnd
def box(p,c,h,r):
    q=[np.abs(p[i]-c[i])-h[i]+r for i in range(3)]; return np.sqrt(sum(np.maximum(x,0)**2 for x in q))+np.minimum(np.maximum.reduce(q),0)-r
def rot(p,c,ax,an):
    q=[p[i]-c[i] for i in range(3)]; s,co=np.sin(an),np.cos(an); i,j=[(1,2),(2,0),(0,1)][ax]; r=list(q); r[i]=co*q[i]+s*q[j]; r[j]=-s*q[i]+co*q[j]; return [r[k]+c[k] for k in range(3)]

def body(P):
    f=P.get('f',0); dy=P.get('dy',0); lean=P.get('lean',0); w=.92 if f else 1; hip=A(0,.93+dy,0); parts={}
    up=lambda p: rot(p,hip,0,-lean)              # torso y cabeza se inclinan juntos
    hd=lambda p: rot(rot(up(p),(0,1.55+dy,.01),0,-P.get('nod',0)),(0,1.55+dy,.01),1,P.get('turn',0))
    Y=lambda v:v+dy
    long=P.get('coat',0); hem=.80 if long else (.9 if not P.get('tee') else .93)
    if dy: hem=.92
    def top(p):
        q=up(p); t=loft(q,[(Y(hem),(.212 if long else .174)*w,.146 if long else .130,0,.0),(Y(1.0),.166*w,.118,0,0),(Y(1.1),.158*w,.112,0,.0),(Y(1.24),.176*w,.122+.012*f,0,-.003-.006*f),(Y(1.33),.188*w,.118,0,.004),(Y(1.39),.178*w,.100,0,.010),(Y(1.435),.142*w,.084,0,.014),(Y(1.475),.088,.070,0,.016),(Y(1.505),.066,.064,0,.012)],2.35,.012)
        if P.get('tee'): t=t+.012
        for s,(sh,el,wr) in enumerate(P['arm']):
            r=(.058,.054,.045) if not P.get('tee') else (.056,.056,.05); sh=A(*sh)*A(w,1,1)
            a=cone(p,sh,el,*r[:2])
            if P.get('tee'): m=(A(*sh)+A(*el)*1.6)/2.6; a=cone(p,sh,m,.056,.058)
            else: wr2=A(*el)+(A(*wr)-A(*el))*.93; a=smin(a,cone(p,el,wr2,r[1],r[2]),.02)
            t=smin(t,a,.06)
            amp=.0045 if not P.get('tee') else .003
            t=t-amp*nz(p,0,46,s)*np.exp(-np.maximum(a,0)*30)
        if not P.get('tee'): t=smin(t,cone(q,(0,Y(1.475),.014),(0,Y(1.52),.004),.072,.07),.015); t=np.maximum(t,-cone(q,(0,Y(1.5),.004),(0,Y(1.6),-.006),.058,.066))
        return t-.0035*nz(p,1,30)-.0016*nz(p,2,60)
    def pants(p):
        rows=[(.84+dy,.160*w,.106,0,.008),(.92+dy,.154*w,.102,0,.006),(1.02+dy,.138*w,.092,0,.0)]; t=loft(p,rows,2.3,.03)
        for s,(h,k,a) in enumerate(P['leg']):
            sl=.9 if f else 1; r=(.092*sl+.004*f,.066*sl,.058*sl)
            if P.get('short'): m=A(*h)+(A(*k)-A(*h))*.72; l=cone(p,h,m,.095,.098)
            else: l=smin(cone(p,h,k,r[0],r[1]),cone(p,k,a,r[1],r[2]),.025)
            kd=np.sqrt(sum((p[i]-k[i])**2 for i in range(3))); ad=np.sqrt(sum((p[i]-a[i])**2 for i in range(3)))
            l=l-(.0022+.004*np.exp(-(kd/.13)**2)+.006*np.exp(-(ad/.12)**2))*nz(p,0,50,3+s); t=smin(t,l,.028) if s==0 else smin(t,l,.016)
        return t
    def skin(p):
        q=hd(p); y=dy; t=ell(q,(0,1.668+y,.012),(.0745,.098,.094)); t=smin(t,ell(q,(0,1.592+y,-.026),(.053 if not f else .048,.058,.064)),.034); t=smin(t,ell(q,(0,1.553+y,-.066),(.024,.018,.022)),.022)
        t=smin(t,cone(q,(0,1.662+y,-.088),(0,1.628+y,-.109),.0075,.0125),.013); ax=[np.abs(q[0]),q[1],q[2]]; t=smin(t,ell(ax,(.011,1.622+y,-.1),(.008,.007,.009)),.006)
        t=smin(t,ell(ax,(.03,1.683+y,-.08),(.026,.008,.012)),.014); t=ssub(t,ell(ax,(.031,1.662+y,-.101),(.017,.011,.014)),.012); t=smin(t,ell(ax,(.031,1.661+y,-.079),(.0125,.0125,.0125)),.004)
        t=smin(t,ell(ax,(.045,1.63+y,-.062),(.02,.02,.02)),.022); t=smin(t,ell(q,(0,1.594+y,-.0885),(.024,.0055,.008)),.006); t=smin(t,ell(q,(0,1.583+y,-.0865),(.02,.006,.008)),.006)
        ear=ell(rot(ax,(.076,1.646+y,.014),1,.35),(.078,1.646+y,.016),(.007,.031,.019)); t=smin(t,ear,.008)
        ha=hair(p); t=t+.013*np.clip(-ha/.012,0,1)
        t=smin(t,cone(q,(0,1.44+y,.014),(0,1.57+y,.004),.052 if not f else .046,.051 if not f else .043),.022); t=np.maximum(t,(1.478+y-.25*(q[2]))-q[1]) if not P.get('tee') else t
        for (sh,el,wr),h in zip(P['arm'],P.get('hand',(1,1))):
            if P.get('tee'): t=np.minimum(t,smin(cone(p,A(*sh)*.5+A(*el)*.5,el,.047,.041),cone(p,el,wr,.042,.028),.02))
            if not h: continue
            el,wr=A(*el),A(*wr); d=(wr-el)/np.linalg.norm(wr-el); d2=d+A(*P.get('grip',(0,0,0))); d2/=np.linalg.norm(d2); c=wr+d*.03; t2=smin(cone(p,wr-d*.03,c,.027,.03,.8,1.1),cone(p,c,c+d2*.045,.031,.028,.62,1.25),.014)
            tip=c+d2*.05
            for o in (-.024,-.008,.008,.024): t2=smin(t2,cone(p,tip+A(0,0,o),tip+d2*.04+d*.0+A(-np.sign(wr[0])*.012,0,o*.9),.0095,.0078),.006)
            t2=smin(t2,cone(p,c+A(0,0,-.022),c+d2*.04+A(-np.sign(wr[0])*.012,0,-.044),.011,.0085),.01); t=np.minimum(t,t2)
        if P.get('short'):
            for h,k,a in P['leg']: t=np.minimum(t,smin(cone(p,A(*h)*.5+A(*k)*.5,k,.068,.054),cone(p,k,a,.052,.04),.02))
        return t
    def hair(p):
        q=hd(p); y=dy; sk=ell(q,(0,1.668+y,.012),(.0745,.098,.094)); L=1.66+y-.78*q[2]-.10*np.maximum(np.abs(q[0])-.05,0)/.03*0; cut=(L-q[1])/1.25
        side=np.maximum(np.abs(q[0])-.055,0)*np.clip((-q[2]+.0)*40,0,1.6); t=sk-(.013 if not f else .017)-.0032*nz(q,1,70)-.002*nz(q,2,95); t=np.maximum(t,cut-side*.6)
        if f:
            t2=loft(q,[(1.36+y,.085,.024,0,.082),(1.45+y,.092,.036,0,.07),(1.56+y,.094,.06,0,.045),(1.66+y,.09,.082,0,.026),(1.72+y,.07,.08,0,.016)],2.2,.02)-.005*nz([q[0],q[1]*.25,q[2]],2,85); t2=np.maximum(t2,-ell(q,(0,1.60+y,-.09),(.062,.125,.115))); t2=np.maximum(t2,-(q[2]+.035)); t=smin(t,t2,.02)
        return t
    def shoes(p):
        t=np.full(p[0].shape,9.)
        for (h,k,a),fo in zip(P['leg'],P.get('foot',((.16,0),(-.16,0)))):
            a=A(*a); q=rot(rot(p,a,0,fo[1]),a,1,fo[0]); q=[q[i]-a[i] for i in range(3)]; b=smin(ell(q,(0,-.03,.005),(.041,.05,.055)),ell(q,(0,-.05,-.12),(.046,.036,.085)),.05); b=smin(b,ell(q,(0,-.028,-.055),(.037,.045,.07)),.03); b=np.maximum(b,-(q[1]+.084)); sole=np.maximum(np.maximum(smin(ell([q[0],q[1]*0,q[2]],(0,0,.0),(.046,1,.062)),ell([q[0],q[1]*0,q[2]],(0,0,-.125),(.051,1,.09)),.06),q[1]+.062),-(q[1]+.088)); t=np.minimum(t,np.minimum(b,sole))
        return t
    parts={0:top,1:skin,2:hair,3:pants,4:shoes}
    if P.get('scarf'):
        def scarf(p):
            q=up(p); r=np.hypot(q[0]/1.0,(q[2]-.008)/1.02); tw=.012*np.sin(np.arctan2(q[2],q[0])*3); t=np.hypot((r-.083)/1.0,(q[1]-Y(1.487)-tw+.25*q[2]*0-.12*(q[2]))/1.35)-.027
            for s,l in((1,1.02),(-1,1.1)): b=box(q,(s*.062,Y((1.46+l)/2),-.124+.0),(.042,(1.46-l)/2,.009),.007); b2=cone(q,(s*.06,Y(1.47),-.075),(s*.062,Y(1.40),-.122),.03,.026,1.3,.6); t=smin(t,smin(b,b2,.02),.015)
            return t-.002*nz(p,0,55,5)
        parts[5]=scarf
    if P.get('bag'):
        parts[6]=(lambda p:smin(box(up(p),(0,1.2+dy,.18),(.145,.21,.075),.06),box(up(p),(0,1.12+dy,.26),(.11,.1,.03),.028),.02)-.002*nz(p,1,40)) if P['bag']==1 else (lambda p:np.minimum(box(p,(.235,.88,.02),(.035,.1,.13),.03),np.maximum(np.abs(cone(p,(.235,.96,.02),(.12,1.44,.0),.07,.03,.12,1.6))-.004,-(p[1]-.96)))) 
    if P.get('phone'):
        c=A(*P['phone']); parts[7]=lambda p: box(rot(p,c,0,P.get('phr',-.6)),c,(.037,.077,.005),.004)
    fe=1.2 if f else 1.; loc=lambda p,k:np.stack((hd if k in(1,2) and True else up)(p),1)-A(0,dy,0)
    return parts,loc,fe
def mesh(P,tris,name):
    parts,loc,fe=body(P); lowq=tris<1000; V=[];I=[];K=[];tot=0; bb=P.get('bb',((-.42,-.01,-.42),(.42,1.86,.42))); w={0:.27,1:.27,2:.1,3:.19,4:.08,5:.07,6:.05,7:.02}; ws=sum(w[k] for k in parts); raw=[]
    for k,fn in parts.items():
        g0=[np.linspace(bb[0][i],bb[1][i],int((bb[1][i]-bb[0][i])/.035)+2) for i in range(3)]; G=np.meshgrid(*g0,indexing='ij'); d=fn(G); m=np.abs(d)<.075 if k not in(7,) else np.abs(d)<.06; ix=[np.where(m.any(axis=tuple(j for j in range(3) if j!=i)))[0] for i in range(3)]
        lo=[g0[i][ix[i][0]]-.02 for i in range(3)]; hi=[g0[i][ix[i][-1]]+.02 for i in range(3)]; h={0:.0095,1:.0062,2:.006,3:.0095,4:.007,5:.006,6:.009,7:.004}[k]*(1.9 if lowq and k!=7 else 1)
        ax=[np.arange(lo[i],hi[i],h) for i in range(3)]; sh=[len(a) for a in ax]; d=np.empty(sh,np.float32)
        for a in range(0,sh[0],24): d[a:a+24]=fn(np.meshgrid(ax[0][a:a+24],ax[1],ax[2],indexing='ij'))
        v,t,_,_=marching_cubes(d,0,spacing=(h,)*3); v=v+A(*[a[0] for a in ax]); raw.append((k,fn,v,t[:,::-1]))
    for k,fn,v,t in raw:
        # fuera lo que queda tapado por otra parte
        o=np.min([f2(v.T) for k2,f2 in parts.items() if k2!=k] or [np.ones(len(v))],axis=0); keep=(o>(-.05 if k in(0,1) else -.03 if lowq else -.012))[t].any(1); t=t[keep]; n=int(tris*w[k]/ws); u,t=np.unique(t,return_inverse=True); v=v[u]; t=t.reshape(-1,3)
        if len(t)>n: v,t=fs.simplify(v.astype(np.float32),t.astype(np.int32),target_count=max(n,16),agg=7 if lowq else 4)
        e=.004; nn=np.stack([fn((v+A(*(e if i==j else 0 for j in range(3)))).T)-fn((v-A(*(e if i==j else 0 for j in range(3)))).T) for i in range(3)],1); nn/=np.linalg.norm(nn,axis=1)[:,None]+1e-9
        fnm=np.cross(v[t[:,1]]-v[t[:,0]],v[t[:,2]]-v[t[:,0]]); 
        if (np.einsum('ij,ij->i',fnm,nn[t].mean(1))>0).mean()<.5: t=t[:,::-1]
        al=lambda q:np.min([f2(q.T) for f2 in parts.values()],axis=0); ao=np.ones(len(v))
        for r,wt in((.02,.42),(.05,.32),(.11,.22)): ao-=wt*np.clip(1-al(v+nn*r)/r,0,1)
        ao=np.clip(ao,.12,1); V.append(np.c_[v,nn,np.full(len(v),fe if k==1 else k),ao,np.where((v[:,1]>1.36+P.get('dy',0))[:,None]|(k==2),loc(v.T,k),loc(v.T,0)) if k==1 else loc(v.T,k)]); I.append(t+tot); tot+=len(v)
    V=np.concatenate(V); I=np.concatenate(I); return V,I
S=lambda x,y,z:(x,y,z)
L0=((.088,.90,.004),(.098,.49,-.012),(.102,.088,.03)); L1=((-.088,.90,.004),(-.118,.49,-.03),(-.15,.088,-.01))
rel=[(( .182,1.39,.012),( .232,1.15,.035),( .222,.90,-.03)),((-.182,1.39,.012),(-.236,1.15,.03),(-.226,.905,-.04))]
pock=[(( .182,1.39,.012),( .262,1.17,.06),( .165,.985,-.085)),((-.182,1.39,.012),(-.262,1.17,.06),(-.165,.985,-.085))]
tel=[(( .182,1.39,.012),( .225,1.16,-.015),( .065,1.215,-.25)),((-.182,1.39,.012),(-.262,1.17,.06),(-.165,.985,-.085))]
wk=[(( .182,1.39,.012),( .225,1.15,.03),( .212,.915,-.06)),((-.182,1.39,.012),(-.225,1.15,.03),(-.212,.915,-.06))]
W0=((.086,.90,.004),(.092,.49,-.006),(.095,.088,.03)); W1=((-.086,.90,.004),(-.092,.49,-.006),(-.095,.088,.03))
sd=-.44; SL=lambda s:((s*.09,.50,-.01),(s*.13,.50,-.44),(s*.135,.088,-.42)); sb=((-.42,-.01,-.72),(.42,1.5,.4))
sa=[(( .18,.952,.012),( .245,.74,-.05),( .13,.605,-.27)),((-.18,.952,.012),(-.245,.74,-.05),(-.13,.605,-.27))]
sc=[(( .18,.952,.0),( .25,.79,-.13),( .04,.93,-.31)),((-.18,.952,.0),(-.25,.79,-.13),(-.04,.92,-.31))]
su=[(( .172,.975,.0),( .3,1.24,-.07),( .2,1.47,-.05)),((-.172,.975,.0),(-.3,1.23,-.07),(-.22,1.47,-.03))]
run=[(( .182,1.39,.0),( .25,1.18,.11),( .20,1.10,-.12)),((-.182,1.39,.0),(-.235,1.17,-.08),(-.16,1.2,-.29))]
M={ 'pie1':dict(arm=rel,leg=(L0,L1),turn=.25),'pie2':dict(arm=pock,leg=(L1,L0),hand=(0,0),scarf=1,turn=-.3),'pie3':dict(arm=tel,leg=(L0,L1),hand=(1,0),phone=(.045,1.26,-.31),nod=.42,grip=(-.3,.5,-.2)),
 'pie4':dict(f=1,arm=rel,leg=(L1,L0),coat=1,bag=2,turn=-.2),'pie5':dict(f=1,arm=tel,leg=(L0,L1),hand=(1,0),phone=(.045,1.26,-.31),nod=.4,grip=(-.3,.5,-.2),scarf=1),'pie6':dict(arm=[rel[0],pock[1]],leg=(L0,L1),hand=(1,0),tee=0,bag=1,nod=-.12,turn=.5),
 'anda1':dict(arm=wk,leg=(W0,W1),foot=((.06,0),(-.06,0)),scarf=1),'anda2':dict(f=1,arm=wk,leg=(W0,W1),foot=((.06,0),(-.06,0))),'anda3':dict(arm=wk,leg=(W0,W1),foot=((.06,0),(-.06,0)),bag=1),
 'sent1':dict(dy=sd,arm=sa,leg=(SL(1),SL(-1)),bb=sb,scarf=1,lean=.06),'sent2':dict(dy=sd,arm=sc,leg=(SL(1),SL(-1)),bb=sb,lean=.1),'sent3':dict(f=1,dy=sd,arm=sa,leg=(SL(1),SL(-1)),bb=sb,turn=.3),'sent4':dict(dy=sd,arm=su,leg=(SL(1),SL(-1)),bb=((-.45,-.01,-.72),(.45,1.72,.4)),nod=-.1),
 'juega':dict(tee=1,short=1,arm=run,leg=(((.088,.9,.004),(.11,.53,-.17),(.105,.13,-.06)),((-.088,.9,.004),(-.1,.5,.03),(-.105,.2,.27))),foot=((0,-.1),(0,.9)),lean=.1) }
def coche(nt=3000,agg=3):
    pr=np.array([(-2.12,.24),(2.06,.24),(2.17,.42),(2.16,.66),(2.02,.80),(1.55,.93),(1.02,1.0),(.62,1.21),(.18,1.405),(-.3,1.465),(-.9,1.46),(-1.42,1.385),(-1.86,1.10),(-2.06,.98),(-2.16,.80),(-2.17,.42)])
    def f(p):
        x,y,z=p; d=np.full(x.shape,1e9); s=np.ones(x.shape); n=len(pr); j=n-1
        for i in range(n):
            e=pr[j]-pr[i]; wx=x-pr[i,0]; wy=y-pr[i,1]; t=np.clip((wx*e[0]+wy*e[1])/(e@e),0,1); d=np.minimum(d,(wx-e[0]*t)**2+(wy-e[1]*t)**2); c1=y>=pr[i,1]; c2=y<pr[j,1]; c3=e[0]*wy>e[1]*wx; s=np.where((c1&c2&c3)|(~c1&~c2&~c3),-s,s); j=i
        d=s*np.sqrt(d); az=np.abs(z); w=.905-.105*np.clip(np.abs(x)/2.17,0,1)**5-.30*np.clip((y-.95)/.5,0,1)**1.25-.05*np.clip((.45-y)/.25,0,1)-.018*np.exp(-((y-.74)/.05)**2); dz=(az-w)*.93
        r=-smin(-d,-dz,.10); ar=np.hypot(np.abs(x)-1.32,y-.33); r=np.minimum(r,np.maximum(np.maximum(ar-.425,az-w-.012),y*-1+.2)); cut=np.maximum(ar-.375,.60-az); return np.maximum(r,-cut)
    ax=[np.arange(-2.3,2.3,.026),np.arange(.1,1.6,.022),np.arange(-1.02,1.02,.026)]; D=f(np.meshgrid(*ax,indexing='ij')); v,t,_,_=marching_cubes(D,0,spacing=(.026,.022,.026)); v+=A(-2.3,.1,-1.02); t=t[:,::-1]; v,t=fs.simplify(v.astype(np.float32),t.astype(np.int32),target_count=nt,agg=agg)
    e=.006; g=lambda q:f(q.T); nn=np.stack([g(v+np.eye(3)[i]*e)-g(v-np.eye(3)[i]*e) for i in range(3)],1); nn/=np.linalg.norm(nn,axis=1)[:,None]; m=np.cross(v[t[:,1]]-v[t[:,0]],v[t[:,2]]-v[t[:,0]])
    if (np.einsum('ij,ij->i',m,nn[t].mean(1))>0).mean()<.5: t=t[:,::-1]
    return np.c_[v,nn,np.zeros(len(v)),np.ones(len(v)),v],t
if __name__=='__main__':
    names=sys.argv[1:] or list(M); head=[]; blob=b''; raws={}
    from concurrent.futures import ProcessPoolExecutor
    jobs=[(n,h) for n in names for h in ((3600,'h'),(520,'l'))]
    with ProcessPoolExecutor(2) as ex: res=list(ex.map(mesh,[M[n] for n,_ in jobs],[h[0] for _,h in jobs],[n for n,_ in jobs]))
    if len(sys.argv)<2: jobs+=[('coche',(0,'h')),('coche',(0,'l'))]; res+=[coche(2600),coche(440,6)]
    for (n,h),(V,I) in zip(jobs,res):
        raws[n+h[1]]=(V,I); nv=len(V); p=np.round(V[:,:3]*8000).astype('<i2'); nr=np.round(V[:,3:6]*127).astype('i1'); pa=np.c_[np.round(V[:,6]*10),np.round(V[:,7]*255)].astype('u1'); lq=np.round(V[:,8:11]*8000).astype('<i2'); ia=I.astype('<u2')
        b=p.tobytes(); b+=b'\0'*(-len(b)%4); b2=nr.tobytes(); b2+=b'\0'*(-len(b2)%4); b3=pa.tobytes(); b3+=b'\0'*(-len(b3)%4); b4=ia.tobytes(); b4+=b'\0'*(-len(b4)%4); head.append([n,h[1],nv,ia.size]); b5=lq.tobytes(); b5+=b'\0'*(-len(b5)%4); blob+=b+b2+b3+b5+b4; print(n,h[1],nv,len(I))
    if len(sys.argv)<2:
        j=json.dumps(head).encode(); j+=b' '*(-len(j)%4); open('../site/gente.bin','wb').write(struct.pack('<I',len(j))+j+blob); print(4+len(j)+len(blob))
    import pickle; pickle.dump(raws,open('m.pkl','wb'))
