import numpy as np, math, json, zlib, base64, shapely, os
from pyproj import Transformer
T=Transformer.from_crs(4326,32647,always_xy=True);I=Transformer.from_crs(32647,4326,always_xy=True)
r=json.load(open('/root/route/routes.json'))['suthep']
_o=T.transform(*r[0]);OE,ON=_o
# the first build smoothed the route, so its origin is that of the smoothed line; recover it so old landmark positions stay right
from scipy.ndimage import gaussian_filter1d
R=shapely.LineString([T.transform(*p) for p in r]);s=np.arange(0,R.length,4.);P=np.array([R.interpolate(v).coords[0] for v in s]);P=np.stack([gaussian_filter1d(P[:,k],2.6,mode='nearest') for k in(0,1)],1);OE,ON=map(float,P[0])
X0,Z0,X1,Z1=-22000,-16000,9000,14000   # metres from Tha Phae Gate: x east, z south
def loc(g): return shapely.transform(g,lambda a:(lambda e:np.stack([e[0]-OE,ON-e[1]],1))(T.transform(a[:,0],a[:,1])))
def pack(a): return base64.b64encode(zlib.compress(np.ascontiguousarray(a).tobytes(),9)).decode()
def planes(a): # int16 as low bytes then high bytes, which squeezes better
    b=np.asarray(a,np.int16).ravel().view(np.uint8).reshape(-1,2);return np.concatenate([b[:,0],b[:,1]])
def dump(n,o):
    s=json.dumps(o,ensure_ascii=False,separators=(',',':'));open('out/'+n,'w').write(s);return len(s.encode())
