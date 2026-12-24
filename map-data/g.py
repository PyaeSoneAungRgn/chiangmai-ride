# Flyovers and underpasses, then the packed road file.
# A flyover is lifted between its first and last crossing and comes down on ramps. An underpass keeps its street level here; the file says how deep it goes and where a street lies on top (field `low`), and the game digs it.
# Where a ramp or an underpass has no room beside the next street, both get a little narrower and move apart.
from base import *
import pickle, heapq, collections
from scipy.spatial import cKDTree
N,ed,NL=pickle.load(open('graph.pkl','rb'));N=N.copy();N0=N.copy()
ONE,BRIDGE,LINK,RAISED,SUNK=1,2,4,16,64;H,SL,DEEP=6.2,.06,6.
line=lambda e:shapely.LineString(e['p'][:,:2])
Ls=[line(e) for e in ed];ln=np.array([l.length for l in Ls]);tree=shapely.STRtree(Ls);adj=collections.defaultdict(list)
for i,e in enumerate(ed): adj[e['a']].append(i);adj[e['b']].append(i)
def half(e): # as in city.js
    c,f=e['c'],e['f'];top=e['p'][:,2].mean()>352
    if f&LINK: return 2.75
    if top: return [4.5,4,4,3.5,2.75,2.5,2,1.6][c]
    if c>3: return [3.25,2.75,2.1,1.6][c-4]
    return ([5.25,4.5,3.75,3] if f&ONE else [7,6.5,6,4.5])[c]
W=np.array([half(e) for e in ed]);W0=W.copy()
def lift(u,H,m,c): # the way down from height H at slope m, rounded over c metres at the top and at the foot; u: metres beyond the level part
    u=np.asarray(u,float);R=H/m+c;return np.where(u<=0,H,np.where(u<c,H-m*u*u/(2*c),np.where(u<R-c,H-m*(u-c/2),np.where(u<R,m*(R-np.minimum(u,R))**2/(2*c),0))))
share=lambda e,f:{e['a'],e['b']}&{f['a'],f['b']}
def crossings(i,ok):
    o=[]
    for j in tree.query(Ls[i],predicate='intersects'):
        f=ed[j]
        if j==i or share(ed[i],f) or f['c']==7 or not ok(f): continue
        x=Ls[i].intersection(Ls[j]);o+=[(float(Ls[i].project(q)),int(j)) for q in getattr(x,'geoms',[x]) if q.geom_type=='Point']
    return sorted(o)
# ---- which roads go under, which go over
low={};deck=set()
for i,e in enumerate(ed):
    if not(e['L']<0 or e['f']&8) or ln[i]<150: continue
    S=[(s,j) for s,j in crossings(i,lambda f:f['L']>e['L']) if not(ed[j]['L']>=1 and ln[j]>130)] # a long road above is a flyover, a short one only the lid of the underpass
    if S: low[i]=S;deck|={j for _,j in S if ed[j]['L']>=1}
flat={i for i,e in enumerate(ed) if e['L']>=1 and ln[i]<100 and not e['f']&LINK} # little bridges over a canal road stay on the ground
up={}
for i,e in enumerate(ed):
    if e['L']>=1 and i not in deck and i not in flat:
        S=[s for s,j in crossings(i,lambda f:f['L']<e['L'])]
        if S: up[i]=[min(S),max(S)]
print('underpasses',len(low),'flyovers',len(up),'left on the ground',len(deck|flat))
def onward(): # where the map calls a road level although it still runs over other roads right beside its flyover: that part belongs to the flyover
    more=True;n=0
    while more:
        more=False
        for i in list(up):
            for v in(ed[i]['a'],ed[i]['b']):
                for j in adj[v]:
                    if j in up or ed[j]['c']>2 or ed[j]['L']>0 and j in deck: continue
                    near=lambda s:s if ed[j]['a']==v else ln[j]-s
                    q=[s for s,k in crossings(j,lambda f:f['L']<=ed[j]['L'] and f['c']<3 and not f['f']&LINK) if near(s)<150 and not any(k in adj[w] for w in(ed[i]['a'],ed[i]['b'])) and k not in up]
                    if q: up[j]=[0.,max(q)] if ed[j]['a']==v else [min(q),ln[j]];more=True;n+=1;print('  goes on',j,[round(x) for x in up[j]],'of',round(ln[j]),'at',[round(x) for x in N[v,:2]],'class',ed[j]['c'],'flags',ed[j]['f'])
    return n
onward()
for i in up: # one long flyover in several pieces stays up between them
    for v,end in((ed[i]['a'],0),(ed[i]['b'],1)):
        if any(j!=i and j in up for j in adj[v]): up[i][end]=0. if end==0 else ln[i]
STEEP=(5.6,.085,16);EASY=(H,SL,24);R=H/SL+24;steep=set() # a short bridge or a U-turn bridge has steeper ramps, so that the streets at its foot stay on the ground
for i,(a,b) in up.items():
    e=ed[i]
    if e['f']&LINK and ln[i]<130 or min([125]+[d for v,d in((e['a'],a),(e['b'],ln[i]-b)) if d>0 and any(ed[j]['c']>2 for j in adj[v])])<125: steep.add(i)
print('steep',len(steep),[(i,round(ln[i]),[round(x) for x in up[i]]) for i in steep])
# ---- how high every road near a flyover is lifted
def heights():
    lnn=[line(e).length for e in ed];far={};q=[]
    for i,(a,b) in up.items():
        for v,d in((ed[i]['a'],a-12),(ed[i]['b'],lnn[i]-b-12)): heapq.heappush(q,(max(0,d),v))
    while q:
        d,v=heapq.heappop(q)
        if d>R or v in far: continue
        far[v]=d
        for i in adj[v]:
            w=ed[i]['b'] if ed[i]['a']==v else ed[i]['a']
            if w not in far: heapq.heappush(q,(d+lnn[i],w))
    E=[i for i in range(len(ed)) if i in up or ed[i]['a'] in far or ed[i]['b'] in far];S={};nx=collections.defaultdict(list);ids={};pts=[];n=0
    def node(v):
        nonlocal n
        if v not in ids: ids[v]=n;pts.append(N[v,:2]);n+=1
        return ids[v]
    for i in E:
        L=line(ed[i]);s=np.linspace(0,L.length,max(2,int(np.ceil(L.length/6))+1));c=shapely.get_coordinates(shapely.line_interpolate_point(L,s));k=[node(ed[i]['a'])]+list(range(n,n+len(s)-2))
        for p in c[1:-1]: pts.append(p);n+=1
        k.append(node(ed[i]['b']));S[i]=(s,np.array(k),c)
        for a,b,d in zip(k,k[1:],np.diff(s)): nx[a].append((b,d));nx[b].append((a,d))
    def spread(who):
        D=np.full(n,1e9);q=[]
        for i,(a,b) in up.items():
            if (i in steep)!=who: continue
            for s,k in zip(*S[i][:2]): d=max(0,a-12-s,s-b-12);q.append((d,k))
        heapq.heapify(q)
        while q:
            d,k=heapq.heappop(q)
            if d>R or D[k]<=d: continue
            D[k]=d
            for m,w in nx[k]:
                if d+w<D[m]: heapq.heappush(q,(d+w,m))
        return D
    high=lambda:np.maximum(lift(spread(False),*EASY),lift(spread(True),*STEEP));up_=high();P=np.array(pts);tie=0
    for v in {v for i in E for v in(ed[i]['a'],ed[i]['b'])}: # where two lifted roads part they are at the same height until there is room between them
        A=[i for i in set(adj[v]) if i in S and up_[S[i][1]].max()>.4]
        for x in range(len(A)):
            for y in range(x+1,len(A)):
                i,j=A[x],A[y];sg=lambda i:(S[i][1],S[i][2]) if ed[i]['a']==v else (S[i][1][::-1],S[i][2][::-1]);(ki,ci),(kj,cj)=sg(i),sg(j);need=W[i]+W[j]+.7
                for m in range(1,min(len(ki),40)):
                    d=np.hypot(*(cj-ci[m]).T);t=int(d.argmin())
                    if d[t]>need or t==0 and m>2: break
                    nx[ki[m]].append((kj[t],0));nx[kj[t]].append((ki[m],0));tie+=1
    return S,high(),tie
S,add,tie=heights();print('points tied together',tie)
# ---- room beside ramps and underpasses
slope=lambda e:(.09,14) if e['c']>3 else (.06,26)
def lids(i,pad=0): # the stretches of an underpass with streets on top: [from, to, from, to...]
    e=ed[i];L=line(e);hw=W[i];n=int(L.length);p=shapely.get_coordinates(shapely.line_interpolate_point(L,np.arange(n)+.5));t=np.gradient(p,axis=0);t/=np.linalg.norm(t,axis=1)[:,None];off=np.arange(-(hw+.5),hw+.51,.5);G=shapely.points(np.stack([p[:,None,0]-t[:,None,1]*off,p[:,None,1]+t[:,None,0]*off],-1));hit=np.zeros(G.shape,bool);lo=low[i][0][0]-40;hi=low[i][-1][0]+40
    for j in tree.query(L.buffer(hw+14)):
        if j==i or j in low or share(ed[j],e): continue
        hit|=shapely.distance(G,line(ed[j]))<W[j]+(1.9 if ed[j]['c']<4 and not ed[j]['f']&LINK else .6)
    s=np.arange(n);on=(hit.mean(1)>.12)&(s>lo)&(s<hi);k=np.flatnonzero(on);o=[]
    for v in k:
        if o and v-o[-1]<24: o[-1]=int(v)+1
        else: o+=[int(v),int(v)+1]
    return [q+(-1.3 if m%2==0 else 1.3) for m,q in enumerate(o)]
def depth(i,s,lid): m,c=slope(ed[i]);s=np.asarray(s,float);return np.max([lift(np.maximum(0,np.maximum(a-s,s-b)),DEEP,m,c) for a,b in zip(lid[::2],lid[1::2])],0)
def under(s,lid): return np.any([(s>a)&(s<b) for a,b in zip(lid[::2],lid[1::2])],0)
MIN={0:4.5,1:3.1,2:3.1,3:2.8,4:3.,5:2.5,6:2.,7:1.6};two={0:6,1:5,2:4.5,3:3.75}
least=lambda e:2.5 if e['f']&LINK else MIN[e['c']] if e['f']&ONE or e['c']>3 else two[e['c']]
for i in list(up)+list(low): # bridges and underpasses are a little narrower than the open road
    if not ed[i]['f']&LINK and ed[i]['f']&ONE and ed[i]['c']<3: W[i]=[4.6,4.,3.5][ed[i]['c']]
lid={i:lids(i) for i in low}
special=[i for i in S if add[S[i][1]].max()>1.5]+list(low);sp=set(special)
reach=set()
for i in special:
    for j in tree.query(Ls[i].buffer(26)):
        if ed[j]['c']<7: reach.add(int(j))
for i in list(reach):
    for v in(ed[i]['a'],ed[i]['b']): reach|={j for j in adj[v] if ed[j]['c']<7}
reach=sorted(reach);ids={};pts=[];seg=[];own=[];z=[];act=[];T={}
def nid(v):
    if v not in ids: ids[v]=len(pts);pts.append(N[v,:2]);
    return ids[v]
for i in reach:
    L=Ls[i];s=np.linspace(0,L.length,max(2,int(np.ceil(L.length/5))+1));c=shapely.get_coordinates(shapely.line_interpolate_point(L,s));k=[nid(ed[i]['a'])]
    for p in c[1:-1]: k.append(len(pts));pts.append(p)
    k.append(nid(ed[i]['b']));T[i]=(s,np.array(k));p=ed[i]['p'];cu=np.r_[0,np.cumsum(np.hypot(*np.diff(p[:,:2],axis=0).T))];h=np.interp(s,cu,p[:,2])
    if i in S: h=h+np.interp(s,S[i][0],add[S[i][1]])
    if i in low: h=h-depth(i,s,lid[i])
    for m in range(len(s)-1): seg.append((k[m],k[m+1]));own.append(i);z.append((h[m],h[m+1]))
    if i in sp:
        rise=np.interp(s,S[i][0],add[S[i][1]]) if i in S else 0*s
        for m in range(len(s)):
            if i in low: a=0<m<len(s)-1 and depth(i,s[m],lid[i])>.25 and not under(s[m],lid[i])
            else: a=.3<rise[m]<4.7
            if a: act.append((k[m],i,h[m]))
P0=np.array(pts);seg=np.array(seg);own=np.array(own);z=np.array(z);U=np.zeros_like(P0);mid=(P0[seg[:,0]]+P0[seg[:,1]])/2;kd=cKDTree(mid);A=[];B=[]
for m,(k,i,h) in enumerate(act):
    for b in kd.query_ball_point(P0[k],19):
        j=own[b]
        if j==i: continue
        zz=z[b].mean();dz=abs(h-zz)
        if i in low and j in low: 
            if dz<1.5: A.append(m);B.append(b)
        elif dz>.35 and (h>zz and dz<4.7 or i in low): A.append(m);B.append(b)
A=np.array(A);B=np.array(B);ak=np.array([a[0] for a in act]);ai=np.array([a[1] for a in act]);both=np.array([ai[a] in low and own[b] in low for a,b in zip(A,B)]);GAP=np.where(both,.5,.85)
def gaps(U):
    P=P0+U;p=P[ak[A]];a=P[seg[B,0]];b=P[seg[B,1]];ab=b-a;t=np.clip(((p-a)*ab).sum(1)/np.maximum(1e-6,(ab**2).sum(1)),0,1);q=a+t[:,None]*ab;v=q-p;d=np.hypot(*v.T);return d,v/np.maximum(d,.01)[:,None],t
def report(tag,U):
    d,_,_=gaps(U);v=W[ai[A]]+W[own[B]]+GAP-d;w=collections.defaultdict(float)
    for x,i,j in zip(v,ai[A],own[B]):
        if x>.1: w[(i,j)]=max(w[(i,j)],x)
    print(tag,'pairs without room',len(w),'worst',sorted([(round(x,1),int(i),int(j)) for (i,j),x in w.items()],reverse=True)[:12])
report('before',U);d,_,_=gaps(U);v=W[ai[A]]+W[own[B]]+GAP-d;most=collections.defaultdict(float)
for x,i,j in zip(v,ai[A],own[B]):
    if x>.05:
        most[int(j)]=max(most[int(j)],x)
for j,x in most.items():
    if j not in low and j not in up: W[j]=max(min(W[j],least(ed[j])),W[j]-x)
report('narrower',U)
nb=collections.defaultdict(set)
for a,b in seg: nb[a].add(b);nb[b].add(a)
edge_nodes={ids[v] for v in ids if any(j not in T for j in adj[v])};free=np.array([k not in edge_nodes for k in range(len(P0))]) # the ends of the piece of map that may move
ia=np.concatenate([seg[:,0],seg[:,1]]);ib=np.concatenate([seg[:,1],seg[:,0]]);dg=np.bincount(ia,minlength=len(P0)).astype(float)
for it in range(1500):
    d,dr,t=gaps(U);v=W[ai[A]]+W[own[B]]+GAP+.05-d;m=v>0;F=np.zeros_like(U);c=np.zeros(len(U));x=v[m,None]*dr[m]*.5
    for k,wt in((ak[A[m]],-1.),): np.add.at(F,k,wt*x);np.add.at(c,k,1)
    for k,wt in((seg[B[m],0],(1-t[m])),(seg[B[m],1],t[m])): np.add.at(F,k,wt[:,None]*x);np.add.at(c,k,wt)
    U+=F/np.maximum(c,1)[:,None]*.6;av=np.zeros_like(U)
    for q in(0,1): av[:,q]=np.bincount(ia,U[ib,q],minlength=len(P0))
    U+=.35*(av/np.maximum(dg,1)[:,None]-U);U*=.9995;r=np.hypot(*U.T);U*=np.minimum(1,3.4/np.maximum(r,1e-6))[:,None];U[~free]=0
report('moved apart',U);r=np.hypot(*U.T);print('points moved',(r>.1).sum(),'of',len(r),'furthest',round(r.max(),2),'edges narrower',(W<W0-.01).sum())
moved=set()
for i,(s,k) in T.items():
    if r[k].max()<.05: continue
    p=ed[i]['p'];cu=np.r_[0,np.cumsum(np.hypot(*np.diff(p[:,:2],axis=0).T))];ss=np.unique(np.r_[cu,s]);ss=ss[np.r_[True,np.diff(ss)>.3]];ss[-1]=cu[-1];q=np.stack([np.interp(ss,cu,p[:,m]) for m in range(3)],1)
    for m in(0,1): q[:,m]+=np.interp(ss,s,U[k,m])
    ed[i]['p']=q;moved.add(i)
for v,k in ids.items(): N[v,:2]+=U[k]
for i in moved: ed[i]['p'][0,:2]=N[ed[i]['a'],:2];ed[i]['p'][-1,:2]=N[ed[i]['b'],:2]
was=ln;Ls=[line(e) for e in ed];ln=np.array([l.length for l in Ls]);tree=shapely.STRtree(Ls);up={i:[a*ln[i]/was[i],b*ln[i]/was[i]] for i,(a,b) in up.items()}
low={i:[(s,j) for s,j in crossings(i,lambda f:f['L']>ed[i]['L']) if not(ed[j]['L']>=1 and ln[j]>130)] for i in low}
S,add,tie=heights();lid={i:lids(i) for i in low}
for i in low: # two carriageways side by side in one trench get their lids at the same places
    for j in low:
        if j<=i: continue
        q=[Ls[j].distance(Ls[i].interpolate(v)) for v in np.arange(lid[i][0]-95,lid[i][-1]+95,8)]
        if max(q)>W[i]+W[j]+4.6: continue
        print('  same trench',i,j,'before',lid[i],lid[j],end=' ')
        for _ in range(3):
            for x,y in((i,j),(j,i)):
                for m in range(0,len(lid[x]),2):
                    t=sorted(Ls[y].project(Ls[x].interpolate(v)) for v in lid[x][m:m+2])
                    for n in range(0,len(lid[y]),2):
                        if t[0]<lid[y][n+1] and t[1]>lid[y][n]: lid[y][n]=min(lid[y][n],t[0]);lid[y][n+1]=max(lid[y][n+1],t[1])
        print('after',[round(float(v),1) for v in lid[i]],[round(float(v),1) for v in lid[j]])
lid={i:[round(float(v),1) for v in l] for i,l in lid.items()}
def rdp(p,eps):
    keep=np.zeros(len(p),bool);keep[[0,-1]]=True;st=[(0,len(p)-1)]
    while st:
        a,b=st.pop()
        if b-a<2: continue
        ab=p[b]-p[a];L=ab@ab;v=p[a+1:b]-p[a];t=np.clip(v@ab/L,0,1) if L>0 else np.zeros(len(v));d=np.linalg.norm(v-t[:,None]*ab,axis=1);i=d.argmax()
        if d[i]>eps: keep[a+1+i]=True;st+=[(a,a+1+i),(a+1+i,b)]
    return keep
nr=0
for i,e in enumerate(ed):
    if i in S and add[S[i][1]].max()>0:
        s,k,_=S[i];p=e['p'];cu=np.r_[0,np.cumsum(np.hypot(*np.diff(p[:,:2],axis=0).T))];ss=np.unique(np.r_[cu,s*cu[-1]/s[-1]]);ss=ss[np.r_[True,np.diff(ss)>.3]];ss[-1]=cu[-1];q=np.stack([np.interp(ss,cu,p[:,m]) for m in range(3)],1);q[:,2]+=np.interp(ss,s*cu[-1]/s[-1],add[k]);e['p']=q[rdp(q*[1,1,3],.12)]
        if add[k].max()>1.5: e['f']|=RAISED;nr+=1
        for v,m in((e['a'],k[0]),(e['b'],k[-1])): N[v,2]=N0[v,2]+add[m]
    elif i in moved: e['p']=e['p'][rdp(e['p']*[1,1,1.6],.12)]
for i in low: # its street level is made to fit the streets that run on top of it
    ed[i]['f']|=SUNK;p=ed[i]['p'];cu=np.r_[0,np.cumsum(np.hypot(*np.diff(p[:,:2],axis=0).T))];k=ln[i]/cu[-1];L=lid[i];K=[]
    for j in tree.query(Ls[i],predicate='intersects'):
        f=ed[j]
        if j==i or j in low or share(ed[i],f) or f['c']==7 or f['f']&RAISED: continue
        g=f['p'];cg=np.r_[0,np.cumsum(np.hypot(*np.diff(g[:,:2],axis=0).T))];x=Ls[i].intersection(Ls[j])
        for q in getattr(x,'geoms',[x]):
            if q.geom_type!='Point': continue
            v=float(Ls[i].project(q))
            if L[0]-6<v<L[-1]+6: K.append((v,float(np.interp(Ls[j].project(q)*cg[-1]/ln[j],cg,g[:,2])-np.interp(v/k,cu,p[:,2]))))
    if not K: continue
    K=np.array(sorted(K));u=np.arange(0,ln[i],5.);w=np.exp(-((u[:,None]-K[None,:,0])/14)**2)+1e-9;d=(w*K[None,:,1]).sum(1)/w.sum(1);d=np.where(u<K[0,0],K[0,1],np.where(u>K[-1,0],K[-1,1],d));far=np.maximum(0,np.maximum(L[0]-u,u-L[-1]));t=np.clip(1-far/min(130,L[0]-4,ln[i]-L[-1]-4),0,1);d*=t*t*(3-2*t)
    ss=np.unique(np.r_[cu,u/k]);ss=ss[np.r_[True,np.diff(ss)>.3]];ss[-1]=cu[-1];q=np.stack([np.interp(ss,cu,p[:,m]) for m in range(3)],1);q[:,2]+=np.interp(ss*k,u,d);ed[i]['p']=q[rdp(q*[1,1,3],.12)];print('  height of underpass',i,'moved by',round(float(d.min()),2),'to',round(float(d.max()),2),'streets on top',len(K))
print('raised edges',nr,'moved',len(moved))
for i in low: L=ln[i];l=lid[i];m,c=slope(ed[i]);R1=DEEP/m+c;print('  underpass',i,'at',[round(v) for v in Ls[i].interpolate(.5,normalized=True).coords[0]],'length',round(L),'lids',l,'starts',round(l[0]-R1),'ends',round(l[-1]+R1),'' if l[0]-R1>0 and l[-1]+R1<L else 'TOO SHORT')
used=sorted({e['n'] for e in ed if e['n']>=0});re={n:i for i,n in enumerate(used)}
# order edges by class so the map can draw big roads quickly
for i,e in enumerate(ed): e['w']=0 if abs(W[i]-W0[i])<.05 else int(round(W[i]*20));e['lid']=lid.get(i)
ed.sort(key=lambda e:e['c']);pts=[];cn=[]
for e in ed:
    p=e['p'].copy();p[0]=N[e['a']];p[-1]=N[e['b']];e['p']=p;cn.append(len(p)-2);pts.append(p[1:-1])
P=np.concatenate(pts);R=lambda a,k:np.round(np.asarray(a)*k).astype(np.int64)
# points: difference from the previous one on the same edge, in decimetres
D=[]
for e in ed:
    q=R(e['p'],10);D.append(np.diff(q,axis=0)[:-1])
D=np.concatenate(D);print('max step',np.abs(D).max());assert np.abs(D).max()<32767
Nq=R(N,10);nd=np.diff(Nq,axis=0,prepend=0)
i32=lambda a:np.asarray(a,np.int32).view(np.uint8).reshape(-1,4).T.ravel()
a=np.array([e['a'] for e in ed]);b=np.array([e['b'] for e in ed]);wide=[[i,e['w']] for i,e in enumerate(ed) if e['w']];lows=[[i,DEEP,*slope(e),e['lid']] for i,e in enumerate(ed) if e['lid']]
o=dict(nodes=len(N),edges=len(ed),points=len(D),nx=pack(i32(Nq[:,0])),nz=pack(i32(Nq[:,1])),nh=pack(planes(Nq[:,2])),a=pack(i32(a)),b=pack(i32(b)),c=pack(np.array([e['c'] for e in ed],np.uint8)),f=pack(np.array([e['f'] for e in ed],np.uint8)),n=pack(planes([re.get(e['n'],-1) for e in ed])),k=pack(planes(cn)),px=pack(planes(D[:,0])),pz=pack(planes(D[:,1])),ph=pack(planes(D[:,2])),names=[list(NL[n]) for n in used],wide=wide,low=lows)
print('roads.json',dump('roads.json',o),'names',len(used),'km',sum(ln)/1000,'narrower',len(wide),'underpasses',len(lows))
pickle.dump((N,ed),open('graph2.pkl','wb'))
