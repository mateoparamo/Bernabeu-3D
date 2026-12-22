import cv2,numpy as np,glob,os,json,math
D='/tmp/claude-tool-results/e2aa6394-22f7-59c3-b594-72beeb0e1ac4/mcp-remote-browser-blob-'
f18=glob.glob(D+'1797943202953-*')[0]; f17n=glob.glob(D+'1797943202954-*')[0]; f17s=glob.glob(D+'1797943202955-*')[0]
I={k:cv2.imread(f) for k,f in(('a',f18),('n',f17n),('s',f17s))}
K18=156543.034*math.cos(math.radians(40.45306))/2**18*1920/1527
a=I['a'].astype(int)
def near(im,rgb,t): return (np.abs(im.astype(int)-np.array(rgb[::-1])).max(2)<=t)
g=near(I['a'],(136,224,190),8).astype(np.uint8)
n,l,s,c=cv2.connectedComponentsWithStats(g); i=max(range(1,n),key=lambda i:s[i,4]*(abs(c[i][0]-763)<60)*(abs(c[i][1]-417)<60)); m=cv2.morphologyEx((l==i).astype(np.uint8),cv2.MORPH_CLOSE,np.ones((25,25)))
r=cv2.minAreaRect(cv2.findContours(m,0,2)[0][0]); print('campo',r,[v*K18 for v in r[1]],K18)
cx,cy=r[0]; b=cv2.boxPoints(r); b=b[np.argsort(b[:,1])]; top=b[:2].mean(0); bot=b[2:].mean(0); sv=(bot-top)/np.linalg.norm(bot-top); S=(float(sv[0]),-float(sv[1])); W=(S[1],-S[0]); print('eje sur (e,n)',S,'oeste',W,'giro',math.degrees(math.atan2(-S[0],-S[1])))
# clases en cada imagen
def classes(im):
    build=near(im,(217,208,201),5)|near(im,(196,182,171),6)|near(im,(243,227,221),0)
    out=near(im,(193,180,170),14)|near(im,(186,174,164),12)
    road=near(im,(255,255,255),2)|near(im,(247,250,191),7)|near(im,(249,178,156),9)|near(im,(252,214,164),7)
    green=near(im,(205,235,176),7)|near(im,(200,250,204),8)|near(im,(173,209,158),10)|near(im,(136,224,190),6)|near(im,(238,240,213),3)|near(im,(222,246,192),6)
    return build,out,road,green
def tf(px,py,k,ox,oy): # px-> metros este/norte respecto al centro del campo
    e=(px-763.5)*k+ox; n=-(py-416.5)*k+oy; return e,n
ox18,oy18=-(cx-763.5)*K18,(cy-416.5)*K18
R=6371008.8; lat=lambda d:math.radians(d-40.45306)*6378137*1.0
OFF={'a':(K18,ox18,oy18),'n':(K18*2,ox18,oy18+lat(40.4563)),'s':(K18*2,ox18,oy18+lat(40.4498))}
json.dump(dict(OFF=OFF,S=S,W=W),open('tf.json','w'))
# raster girado: 0.6 m/px, x sur -> abajo, z oeste -> izquierda. columnas = -z (este a la derecha), filas = x
M=.6; H=1500
def warp(mask,key):
    k,ox,oy=OFF[key]; N=int(2*H/2/M)
    yy,xx=np.mgrid[0:N,0:N].astype(np.float32); X=(yy*M-H/2); Z=-(xx*M-H/2); e=X*S[0]+Z*W[0]; n=X*S[1]+Z*W[1]
    u=((e-ox)/k+763.5).astype(np.float32); v=(-(n-oy)/k+416.5).astype(np.float32); return cv2.remap(mask.astype(np.float32),u,v,cv2.INTER_LINEAR,borderValue=0),u,v
N=int(H/M); acc=[np.zeros((N,N),np.float32) for _ in range(4)]
for key in 'nsa':
    im=I[key]; c=classes(im); 
    for q,mk in enumerate(c):
        w,u,v=warp(mk,key); ok=(u>3)&(u<1490)&(v>47)&(v<770)&~((u<282)&(v<(364 if key!='a' else 86)))
        acc[q]=np.where(ok,w,acc[q])
np.save('acc.npy',np.stack(acc))
vis=np.full((N,N,3),235,np.uint8); vis[acc[3]>.5]=(120,200,140); vis[acc[2]>.5]=(110,110,110); vis[acc[0]>.5]=(90,130,190); vis[acc[1]>.5]=(40,60,110)
for q in range(-700,701,100):
    p=int((q+H/2)/M); cv2.line(vis,(p,0),(p,N),(0,0,255) if q==0 else (200,180,255),1); cv2.line(vis,(0,p),(N,p),(0,0,255) if q==0 else (200,180,255),1); cv2.putText(vis,f'z{-q}',(p+2,12),0,.45,(0,0,200),1); cv2.putText(vis,f'x{q}',(2,p-3),0,.45,(0,0,200),1)
cv2.imwrite('vis.png',vis[250:2250,250:2250])
