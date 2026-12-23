# flyovers, then the packed road file
from base import *
import pickle, heapq, collections
N,ed,NL=pickle.load(open('graph.pkl','rb'))
Ls=[shapely.LineString(e['p'][:,:2]) for e in ed];tree=shapely.STRtree(Ls)
up=[i for i,e in enumerate(ed) if e['L']>=1];adj=collections.defaultdict(list)
for i,e in enumerate(ed): adj[e['a']].append(i);adj[e['b']].append(i)
ln=[l.length for l in Ls];seed=collections.defaultdict(list);nx=0
for i in up:
    e=ed[i]
    for j in tree.query(Ls[i],predicate='intersects'):
        f=ed[j]
        if f['L']>=e['L'] or {e['a'],e['b']}&{f['a'],f['b']} or f['c']==7: continue
        x=Ls[i].intersection(Ls[j])
        for q in getattr(x,'geoms',[x]):
            if q.geom_type=='Point': seed[i].append(Ls[i].project(q));nx+=1
print('flyover crossings',nx,'edges',len(seed));H=6.2;SL=.055
off={};pq_=[]
for i,ss in seed.items():
    for s in ss:
        for v,d in((ed[i]['a'],s),(ed[i]['b'],ln[i]-s)): heapq.heappush(pq_,(d,v))
while pq_:
    d,v=heapq.heappop(pq_)
    if d*SL>H-.05 or v in off: continue
    off[v]=d
    for i in adj[v]:
        w=ed[i]['b'] if ed[i]['a']==v else ed[i]['a']
        if w not in off: heapq.heappush(pq_,(d+ln[i],w))
o=lambda d:max(0,H-SL*max(0,d-12))
nr=0
for i,e in enumerate(ed):
    A,B=off.get(e['a'],1e9),off.get(e['b'],1e9);S=seed.get(i,[])
    if A>200 and B>200 and not S: continue
    p=e['p'];c=np.r_[0,np.cumsum(np.hypot(*np.diff(p[:,:2],axis=0).T))];L=c[-1]
    s=np.unique(np.r_[c,np.linspace(0,L,max(2,int(L/12)+1))]);s=s[np.r_[True,np.diff(s)>.3]];s[-1]=L
    q=np.stack([np.interp(s,c,p[:,k]) for k in range(3)],1);add=np.array([max([o(A+x),o(B+L-x)]+[o(abs(x-t)) for t in S]) for x in s]);q[:,2]+=add;e['p']=q
    if add.max()>1.5: e['f']|=16;nr+=1
for v,d in off.items(): N[v,2]+=o(d)
print('raised edges',nr)
used=sorted({e['n'] for e in ed if e['n']>=0});re={n:i for i,n in enumerate(used)}
# order edges by class so the map can draw big roads quickly
ed.sort(key=lambda e:e['c']);pts=[];cn=[]
for e in ed:
    p=e['p'].copy();p[0]=N[e['a']];p[-1]=N[e['b']];e['p']=p;cn.append(len(p)-2);pts.append(p[1:-1])
P=np.concatenate(pts);R=lambda a,k:np.round(np.asarray(a)*k).astype(np.int64)
def d16(a,first=None): return a
# points: difference from the previous one on the same edge, in decimetres
D=[]
for e in ed:
    q=R(e['p'],10);D.append(np.diff(q,axis=0)[:-1])
D=np.concatenate(D);print('max step',np.abs(D).max());assert np.abs(D).max()<32767
Nq=R(N,10);nd=np.diff(Nq,axis=0,prepend=0)
i32=lambda a:np.asarray(a,np.int32).view(np.uint8).reshape(-1,4).T.ravel()
a=np.array([e['a'] for e in ed]);b=np.array([e['b'] for e in ed])
o=dict(nodes=len(N),edges=len(ed),points=len(D),nx=pack(i32(Nq[:,0])),nz=pack(i32(Nq[:,1])),nh=pack(planes(Nq[:,2])),a=pack(i32(a)),b=pack(i32(b)),c=pack(np.array([e['c'] for e in ed],np.uint8)),f=pack(np.array([e['f'] for e in ed],np.uint8)),n=pack(planes([re.get(e['n'],-1) for e in ed])),k=pack(planes(cn)),px=pack(planes(D[:,0])),pz=pack(planes(D[:,1])),ph=pack(planes(D[:,2])),names=[list(NL[n]) for n in used])
print('roads.json',dump('roads.json',o),'names',len(used),'km',sum(ln)/1000)
pickle.dump((N,ed),open('graph2.pkl','wb'))
