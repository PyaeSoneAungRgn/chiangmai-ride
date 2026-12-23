from base import *
import shapely.ops, scipy.sparse.csgraph, io, urllib.request, pyarrow.parquet as pq, collections, pickle, time
from concurrent.futures import ThreadPoolExecutor
from PIL import Image
from scipy.ndimage import gaussian_filter, map_coordinates
import scipy.sparse as sp
t0=time.time()
Zm=13;n=2**Zm;tx=lambda lon:(lon+180)/360*n;ty=lambda lat:(1-np.arcsinh(np.tan(np.radians(lat)))/math.pi)/2*n
x0,x1=int(tx(98.75)),int(tx(99.11));y0,y1=int(ty(18.97)),int(ty(18.63))
def g(a):
    x,y=a;b=urllib.request.urlopen(f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{Zm}/{x}/{y}.png',timeout=60).read()
    im=np.asarray(Image.open(io.BytesIO(b)).convert('RGB')).astype(np.float32);return a,im[...,0]*256+im[...,1]+im[...,2]/256-32768
D=np.zeros(((y1-y0+1)*256,(x1-x0+1)*256),np.float32)
with ThreadPoolExecutor(12) as ex:
    for (x,y),im in ex.map(g,[(x,y) for x in range(x0,x1+1) for y in range(y0,y1+1)]): D[(y-y0)*256:(y-y0+1)*256,(x-x0)*256:(x-x0+1)*256]=im
A=gaussian_filter(D,1.2);B=gaussian_filter(D,7);w=np.clip((B-335)/60,0,1);rough=np.abs(A-B);S=A*w+B*(1-w)
def H(x,z):
    lon,lat=I.transform(OE+np.asarray(x),ON-np.asarray(z));return map_coordinates(S,[(ty(np.asarray(lat))-y0)*256-.5,(tx(np.asarray(lon))-x0)*256-.5],order=1,mode='nearest')
ST=30;gx,gz=np.meshgrid(np.arange(X0-300,X1+301,ST),np.arange(Z0-300,Z1+301,ST));h=H(gx.ravel(),gz.ravel()).reshape(gx.shape);print('dem',h.shape,h.min(),h.max(),round(time.time()-t0))
q=np.round(h*10).astype(np.int32);d=q.copy();d[:,1:]-=q[:,:-1];d[1:,0]=q[1:,0]-q[:-1,0]
print('terrain bytes',dump('terrain.json',dict(x0=X0-300,z0=Z0-300,step=ST,w=h.shape[1],h=h.shape[0],d=pack(planes(d)))))
pickle.dump((S,x0,y0),open('dem.pkl','wb'))
# ---- road graph
CL={'motorway':0,'trunk':0,'primary':1,'secondary':2,'tertiary':3,'unclassified':4,'residential':5,'living_street':5,'unknown':5,'service':6,'track':7}
rows=[r for r in pq.read_table('seg.parquet').to_pylist() if r['subtype']=='road' and r['class'] in CL]
use=collections.Counter()
for r in rows:
    for c in r['connectors']: use[c['connector_id']]+=1
names={};NL=[];nodes={};NP=[];edges=[]
def name(r):
    nm=r['names']
    ref=next((q['ref'] for q in (r['routes'] or []) if q.get('ref')),'')
    if not nm or not nm['primary']: 
        if not ref: return -1
        k=(('Route '+ref),'')
    else:
        p=nm['primary'];c=dict(nm['common'] or []);en=c.get('en') or (p if not any('\u0e00'<=ch<='\u0e7f' for ch in p) else '')
        th=c.get('th') or (p if any('\u0e00'<=ch<='\u0e7f' for ch in p) else '');k=(en,th)
    if k not in names: names[k]=len(NL);NL.append(k)
    return names[k]
G=loc(shapely.from_wkb([r['geometry'] for r in rows]))
def node(c,p):
    if c not in nodes: nodes[c]=len(NP);NP.append(p)
    return nodes[c]
for r,l in zip(rows,G):
    f=[(q.get('values') or [],q.get('between')) for q in (r['road_flags'] or [])]
    if any('is_abandoned' in v or 'is_indoor' in v for v,_ in f): continue
    ow=0;bad=False
    for a in r['access_restrictions'] or []:
        wh=a.get('when') or {};m=wh.get('mode');
        if a['access_type']=='denied' and not m and not wh.get('during'):
            if wh.get('heading')=='backward': ow=1
            elif wh.get('heading')=='forward': ow=-1
            elif not a.get('between') and not any(wh.get(k) for k in ('using','recognized','vehicle')): bad=r['class'] in('track','service')
    cs=sorted(r['connectors'],key=lambda c:c['at']);cs=[c for i,c in enumerate(cs) if use[c['connector_id']]>1 or i in(0,len(cs)-1)]
    nm=name(r);lv=[(q['value'],q.get('between')) for q in (r['level_rules'] or [])]
    for a,b in zip(cs,cs[1:]):
        if b['at']-a['at']<1e-6: continue
        k=shapely.ops.substring(l,a['at'],b['at'],normalized=True) if len(cs)>2 or a['at']>0 or b['at']<1 else l
        if k.geom_type!='LineString' or k.length<.3: continue
        mid=(a['at']+b['at'])/2;at=lambda B:B is None or B[0]<=mid<=B[1]
        fl=0
        for v,B in f:
            if at(B): fl|=(2 if 'is_bridge' in v else 0)|(4 if 'is_link' in v else 0)|(8 if 'is_tunnel' in v else 0)
        L=next((v for v,B in lv if at(B)),0)
        if bad: fl|=32
        p=np.array(k.coords);na,nb=node(a['connector_id'],p[0]),node(b['connector_id'],p[-1])
        if ow==-1: p=p[::-1];na,nb=nb,na
        edges.append([na,nb,CL[r['class']],fl|(1 if ow else 0),nm,p,L])
NP=np.array(NP);ins=(NP[:,0]>X0+30)&(NP[:,0]<X1-30)&(NP[:,1]>Z0+30)&(NP[:,1]<Z1-30)
edges=[e for e in edges if ins[e[0]] and ins[e[1]]]
# keep what can be reached from the city
m=sp.coo_matrix((np.ones(len(edges)),([e[0] for e in edges],[e[1] for e in edges])),shape=(len(NP),)*2);nc,lab=sp.csgraph.connected_components(m,directed=False)
main=np.bincount(lab[[e[0] for e in edges]]).argmax();print('all edges',len(edges));edges=[e for e in edges if lab[e[0]]==main];print('connected',len(edges),round(time.time()-t0))
# ---- heights: spread along the network so roads climb smoothly
idx=np.full(len(NP),-1);k=0;Px=[]
for e in edges:
    for v in e[:2]:
        if idx[v]<0: idx[v]=k;k+=1;Px.append(NP[v])
aa=[];bb=[];ww=[];cnt=k;ext=[]
for e in edges:
    p=e[5];seg=np.hypot(*np.diff(p,axis=0).T);c=np.r_[0,np.cumsum(seg)];L=c[-1];m_=max(1,int(round(L/12)));s=np.unique(np.r_[np.linspace(0,L,m_+1),c]);s=s[np.r_[True,np.diff(s)>.5]];s[-1]=L
    if len(s)<2: s=np.array([0,L])
    q=np.stack([np.interp(s,c,p[:,0]),np.interp(s,c,p[:,1])],1);ids=np.r_[idx[e[0]],np.arange(cnt,cnt+len(s)-2),idx[e[1]]].astype(int);cnt+=len(s)-2;ext.append(q[1:-1]);e.append(q);e.append(ids)
    aa+=list(ids[:-1]);bb+=list(ids[1:]);ww+=list(1/np.maximum(np.diff(s),3))
Q=np.concatenate([np.array(Px)]+ext);h0=H(Q[:,0],Q[:,1]);W=sp.coo_matrix((ww+ww,(aa+bb,bb+aa)),shape=(cnt,cnt)).tocsr();dg=np.asarray(W.sum(1)).ravel();W=sp.diags(1/np.maximum(dg,1e-9))@W
hh=h0.copy()
for i in range(150): hh=.5*hh+.5*(W@hh)
print('points',cnt,'moved rms',np.std(hh-h0),round(time.time()-t0))
def rdp(p,eps):
    keep=np.zeros(len(p),bool);keep[[0,-1]]=True;st=[(0,len(p)-1)]
    while st:
        a,b=st.pop()
        if b-a<2: continue
        ab=p[b]-p[a];L=ab@ab;v=p[a+1:b]-p[a];t=np.clip(v@ab/L,0,1) if L>0 else np.zeros(len(v));d=np.linalg.norm(v-t[:,None]*ab,axis=1);i=d.argmax()
        if d[i]>eps: keep[a+1+i]=True;st+=[(a,a+1+i),(a+1+i,b)]
    return keep
tot=0;grade=[]
for e in edges:
    q,ids=e[7],e[8];z=hh[ids];P3=np.c_[q,z*1.6];K=rdp(P3,.35);e.append(np.c_[q,z][K]);tot+=K.sum();sl=np.abs(np.diff(z))/np.maximum(np.hypot(*np.diff(q,axis=0).T),1);grade.append(sl.max())
print('stored points',tot,'grades 50/99/max',np.percentile(grade,[50,99,100]),round(time.time()-t0))
used=sorted({v for e in edges for v in e[:2]});re={v:i for i,v in enumerate(used)}
N=np.array([np.r_[NP[v],hh[idx[v]]] for v in used])
ed=[dict(a=re[e[0]],b=re[e[1]],c=e[2],f=e[3],n=e[4],p=e[9],L=e[6]) for e in edges]
pickle.dump((N,ed,NL),open('graph.pkl','wb'));print('nodes',len(N),'classes',collections.Counter(e['c'] for e in ed),'levels',collections.Counter(e['L'] for e in ed),round(time.time()-t0))
