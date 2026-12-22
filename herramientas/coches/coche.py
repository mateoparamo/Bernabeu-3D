import sys; sys.argv=['x']
exec(open('cuerpo.py').read().split("if __name__=='__main__':")[0])
import json
o={}
for l,(n,a) in dict(h=(2600,3),l=(440,6)).items():
    V,I=coche(n,a); o[l]=dict(p=[round(float(x),3) for x in V[:,:3].ravel()],n=[round(float(x),2) for x in V[:,3:6].ravel()],i=[int(x) for x in np.asarray(I).ravel()])
json.dump(o,open('../site/coche.json','w'),separators=(',',':'))
