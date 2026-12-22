import cv2,numpy as np,json,math,random
random.seed(5); M=.6;H=1500; acc=np.load('acc.npy'); N=acc.shape[1]
b,o,r,g=[(a>.5).astype(np.uint8) for a in acc]
X=lambda p:p*M-H/2; Z=lambda p:-(p*M-H/2)
el=lambda k:cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(k,k))
# edificios
m=cv2.medianBlur(b,3); full=cv2.morphologyEx(np.maximum(m,o*0),cv2.MORPH_CLOSE,el(7)); 
lines=cv2.morphologyEx(o,cv2.MORPH_OPEN,np.ones((1,1),np.uint8)); full[(o>0)&(cv2.erode(cv2.morphologyEx(np.maximum(b,o),cv2.MORPH_CLOSE,el(5)),el(5))==0)]=0
full=cv2.morphologyEx(full,cv2.MORPH_OPEN,el(5)); full[cv2.morphologyEx(((acc[1]>.5)&(acc[0]>.5)).astype(np.uint8),cv2.MORPH_CLOSE,el(5))>0]=1
n,l,st,ce=cv2.connectedComponentsWithStats(full,connectivity=4); out=[]
def P(c): return [[round(float(X(p[0][1])),1),round(float(Z(p[0][0])),1)] for p in c]
stad=l[int((-80+H/2)/M),int((H/2)/M)]
for i in range(1,n):
    if i==stad: continue
    A=st[i,4]*M*M
    if A<55: continue
    mk=(l==i).astype(np.uint8); x0,y0,w,h=st[i,:4]; sub=cv2.copyMakeBorder(mk[y0:y0+h,x0:x0+w],2,2,2,2,cv2.BORDER_CONSTANT)
    cs,hi=cv2.findContours(sub,cv2.RETR_CCOMP,cv2.CHAIN_APPROX_NONE,offset=(int(x0)-2,int(y0)-2)); hi=hi[0]
    big=max([k for k in range(len(cs)) if hi[k][3]<0],key=lambda k:cv2.contourArea(cs[k])); poly=cv2.approxPolyDP(cs[big],2.1,True)
    if len(poly)<3: continue
    holes=[cv2.approxPolyDP(cs[k],2.2,True) for k in range(len(cs)) if hi[k][3]==big and cv2.contourArea(cs[k])*M*M>70]; holes=[q for q in holes if len(q)>2]
    cx,cz=X(ce[i][1]),Z(ce[i][0]); d=math.hypot(cx,cz)
    church=acc[1][int(ce[i][1]),int(ce[i][0])]>.5 and acc[0][int(ce[i][1]),int(ce[i][0])]>.5
    if cx>150 and cz<-130 and A<520: fl=random.choice([2,2,3,3]) 
    elif A<220: fl=random.choice([2,3,4])
    elif cz<-330: fl=random.choice([4,5,6,7])
    elif 100<cz<300: fl=random.choice([8,9,10,11])
    else: fl=random.choice([7,7,8,8,9,9,10])
    out.append(dict(p=P(poly),h=[P(q) for q in holes],f=fl,a=round(A),c=[round(cx),round(cz)],i=int(church)))
print(len(out),'edificios',sum(len(q['p']) for q in out),'vertices')
for q in sorted(out,key=lambda q:-q['a'])[:45]: print(q['a'],q['c'],q['f'],q['i'],len(q['p']))
json.dump(out,open('ed.json','w'))
# calles y verde -> distancias con signo
ln=np.zeros((N,N),np.uint8)
def L(w,*p):
    q=np.array([[int((-z+H/2)/M),int((x+H/2)/M)] for x,z in p]); cv2.polylines(ln,[q],False,1,max(1,int(w/M)))
L(8.5,(-750,226),(70,226)); L(8.5,(170,226),(750,226)); L(8,(-750,144),(72,144)); L(8,(168,143),(750,143)); L(30,(-750,189),(750,189)); L(9,(-127,144),(-127,-92)); L(8,(-246,12),(-246,-90)); L(8,(-246,12),(-190,68),(-127,70)); L(7,(137,-9),(342,-11)); L(7,(137,67),(268,67)); L(7,(137,-68),(262,-68)); L(8,(-246,12),(-560,23)); L(9,(-560,-91),(-122,-94)); L(10,(-122,-94),(74,-195)); L(12,(126,143),(126,-185)); L(11,(128,-235),(112,-640)); L(8,(190,-262),(420,-268))
r=np.maximum(r,ln); rd=cv2.morphologyEx(cv2.morphologyEx(r,cv2.MORPH_CLOSE,el(13)),cv2.MORPH_OPEN,el(9)); gr=cv2.morphologyEx(cv2.morphologyEx(g,cv2.MORPH_CLOSE,el(5)),cv2.MORPH_OPEN,el(5)); 
bd=cv2.dilate(full,el(3)); rd[(bd>0)&(ln==0)]=0; gr[(bd>0)|(rd>0)]=0
sd=(l==stad).astype(np.uint8); sd=cv2.morphologyEx(sd,cv2.MORPH_CLOSE,el(61)); c=max(cv2.findContours(sd,0,2)[0],key=cv2.contourArea); sd[:]=0; cv2.drawContours(sd,[cv2.convexHull(c)],-1,1,-1); rd[cv2.dilate(sd,el(5))>0]=0; gr[sd>0]=0
json.dump([[round(float(math.degrees(math.atan2(-Z(p[0][0]),X(p[0][1])))),1),round(float(math.hypot(X(p[0][1]),Z(p[0][0]))),1)] for p in c[::12]],open('estadio_osm.json','w'))
def sdf(k): 
    d=cv2.distanceTransform(k,cv2.DIST_L2,5)-cv2.distanceTransform(1-k,cv2.DIST_L2,5); return cv2.GaussianBlur(d*M,(0,0),1.6)
R,Gs=sdf(rd),sdf(gr); T=1536
enc=lambda d:np.clip(np.round((cv2.resize(d,(T,T),interpolation=cv2.INTER_AREA)/6*.5+.5)*63)*4,0,255).astype(np.uint8)
im=np.dstack([np.zeros((T,T),np.uint8),enc(Gs),enc(R)]); cv2.imwrite('site/suelo.png',im,[cv2.IMWRITE_PNG_COMPRESSION,9])
# arboles: rejilla en verde y borde de acera
tr=[]; occ=np.zeros((N,N),np.uint8); blk=(bd>0)|(cv2.dilate(sd,el(17))>0)|(rd>0); order=[(i,j) for i in range(60,N-60,3) for j in range(60,N-60,3)]; random.shuffle(order)
for i,j in order:
    x,z=X(i),Z(j); 
    if math.hypot(x,z)>560 or occ[i,j] or blk[i,j]: continue
    gg=Gs[i,j]>.6; edge=-3.2<R[i,j]<-1.8
    if not(gg or edge and random.random()<.75): continue
    if gg and random.random()<.35: continue
    if Gs[i,j]>9: continue
    tr.append([round(x,1),round(z,1)]); cv2.circle(occ,(j,i),int((7.5 if gg else 8.5)/M),1,-1)
print(len(tr),'arboles'); json.dump(dict(e=[[q['p'],q['h'],q['f'],q['i'],q['a'],q['c']] for q in out],t=tr),open('site/zona.json','w'),separators=(',',':'))
import os;print(os.path.getsize('site/zona.json'),os.path.getsize('site/suelo.png'))
v=np.full((N,N,3),235,np.uint8); v[gr>0]=(120,200,140); v[rd>0]=(110,110,110)
for q in out: cv2.fillPoly(v,[np.array([[int((-p[1]+H/2)/M),int((p[0]+H/2)/M)] for p in q['p']])],(int(q['f']*18),130,220-q['f']*12))
for a,c2 in tr: cv2.circle(v,(int((-c2+H/2)/M),int((a+H/2)/M)),3,(30,110,30),-1)
cv2.imwrite('vis2.png',v[400:2100,400:2100])
