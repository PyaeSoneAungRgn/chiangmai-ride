from base import *
import pickle, pyarrow.parquet as pq, sys, time, collections, re
from multiprocessing import Pool
t0=time.time();N,ed=pickle.load(open('graph2.pkl','rb'));S,dx0,dy0=pickle.load(open('dem.pkl','rb'))
from scipy.ndimage import map_coordinates
n=2**13
def H(x,z):
    lon,lat=I.transform(OE+np.asarray(x),ON-np.asarray(z));return map_coordinates(S,[((1-np.arcsinh(np.tan(np.radians(lat)))/math.pi)/2*n-dy0)*256-.5,((lon+180)/360*n-dx0)*256-.5],order=1,mode='nearest')
def width(e):
    c,f=e['c'],e['f'];hill=e['p'][:,2].mean()>352
    if f&4: return 5.5
    if hill: return [9,8,8,7,5.5,5,4,3.2][c]
    return ([10.5,9,7.5,6] if f&1 else [14,13,12,9])[c] if c<4 else [0,0,0,0,6.5,5.5,4.2,3.2][c]
W=np.array([width(e) for e in ed])/2
Ls=np.array([shapely.LineString(e['p'][:,:2]) for e in ed]);tree=shapely.STRtree(Ls);cls=np.array([e['c'] for e in ed]);raised=np.array([(e['f']&16)>0 for e in ed])
def rects(x,z,w,d,a):
    c,s=np.cos(a),np.sin(a);o=[]
    for i,j in((1,1),(1,-1),(-1,-1),(-1,1),(1,1)): o.append(np.stack([x+c*w/2*i-s*d/2*j,z+s*w/2*i+c*d/2*j],1))
    return shapely.polygons(np.stack(o,1))
def work(rng):
    t=pq.read_table('bld.parquet',columns=['geometry','height','num_floors','class','names']).slice(*rng)
    G=loc(shapely.from_wkb(t['geometry'].to_numpy(zero_copy_only=False)));ar=shapely.area(G);M=shapely.oriented_envelope(G)
    ok=(ar>14)&(shapely.get_type_id(M)==3);ix=np.flatnonzero(ok);C=shapely.get_coordinates(shapely.get_exterior_ring(M[ix])).reshape(-1,5,2)
    A,B=C[:,1]-C[:,0],C[:,2]-C[:,1];w,d=np.hypot(*A.T),np.hypot(*B.T);an=np.arctan2(A[:,1],A[:,0]);sw=d>w;an=np.where(sw,np.arctan2(B[:,1],B[:,0]),an);w,d=np.where(sw,d,w),np.where(sw,w,d)
    f=np.sqrt(ar[ix]/np.maximum(1,w*d));w,d=w*f,d*f;ctr=(C[:,0]+C[:,2])/2;x,z=ctr.T
    inb=(x>X0)&(x<X1)&(z>Z0)&(z<Z1);k=np.flatnonzero(inb);ix,x,z,w,d,an,ar2=ix[k],x[k],z[k],w[k],d[k],an[k],ar[ix[k]]
    alive=np.ones(len(x),bool)
    for it in range(4): # shrink away from the road, then give up
        P=rects(x,z,w,d,an);bi,ri=tree.query(P,predicate='dwithin',distance=7.2);gap=shapely.distance(P[bi],Ls[ri])-W[ri]-np.where(cls[ri]<4,1.6,.7);hit=np.zeros(len(x),bool);hit[bi[gap<0]]=True;hit&=alive
        if it==3: alive&=~hit;break
        w=np.where(hit,w*.82,w);d=np.where(hit,d*.82,d)
    alive&=(np.minimum(w,d)>2.2)
    # which wall faces the nearest road, and how far away the road is
    pc=shapely.points(x,z);bi,ri=tree.query_nearest(pc,max_distance=60,all_matches=False);face=np.full(len(x),255,np.uint8);dist=np.full(len(x),255,np.uint8);rc=np.full(len(x),9,np.uint8)
    q=shapely.get_coordinates(shapely.line_interpolate_point(Ls[ri],shapely.line_locate_point(Ls[ri],pc[bi])));ddx,ddz=q[:,0]-x[bi],q[:,1]-z[bi];L=np.hypot(ddx,ddz)+1e-6;c,s=np.cos(an[bi]),np.sin(an[bi]);u=(ddx*c+ddz*s)/L;v=(-ddx*s+ddz*c)/L
    fc=np.where(np.abs(v)>np.abs(u),np.where(v>0,0,2),np.where(u>0,1,3));face[bi]=fc;dep=np.where(fc%2==0,d[bi],w[bi])/2;dist[bi]=np.clip(L-dep-W[ri],0,254);rc[bi]=cls[ri]
    hh=t['height'].to_pylist();fl=t['num_floors'].to_pylist();kl=t['class'].to_pylist();nm=t['names'].to_pylist();rg=np.random.default_rng(rng[0]);r=rg.random(len(x));ht=np.zeros(len(x));kind=np.zeros(len(x),np.uint8)
    for j,i in enumerate(ix):
        a=ar2[j];city=np.hypot(x[j]+1500,z[j])<4200;h=hh[i] or (fl[i] or 0)*3.3
        if not h:
            if a<60: h=3.4+r[j]*1.2
            elif a<230: h=[3.6,3.9,6.6,6.6,7,9.9 if city else 4][int(r[j]*6)]
            elif a<800: h=[4.5,6.6,9.9,9.9,13.2 if city else 6.6,16.5 if city else 6][int(r[j]*6)]
            else: h=[6,7.5,9.9,13.2,19.8 if city else 8][int(r[j]*5)]
        if rc[j]<4 and a>40 and a<400 and dist[j]<14 and h<6: h=6.6 if r[j]<.6 else 9.9
        ht[j]=min(h,70);k=kl[i];p=((nm[i] or {}).get('primary') or '')
        if k=='temple' or re.match(r'(วัด|wat )',p.lower()): kind[j]=1
        elif k in('house','detached','hut') or (a<190 and ht[j]<7.2 and rc[j]>=4): kind[j]=2
        elif k in('industrial','warehouse','greenhouse','glasshouse') or (a>900 and ht[j]<9): kind[j]=3
    q=np.flatnonzero(alive);return x[q],z[q],w[q],d[q],an[q],ht[q],kind[q],face[q],dist[q],ar2[q]
if __name__=='__main__':
    nb=pq.read_metadata('bld.parquet').num_rows;st=20000
    with Pool(4) as p: Rr=p.map(work,[(i,min(st,nb-i)) for i in range(0,nb,st)],chunksize=1)
    Bd=[np.concatenate(v) for v in zip(*Rr)];print('buildings',nb,'kept',len(Bd[0]),round(time.time()-t0));pickle.dump(Bd,open('bld.pkl','wb'));print(collections.Counter(Bd[6]))
