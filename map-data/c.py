from base import *
import pickle, pyarrow.parquet as pq, collections, re, time
from PIL import Image, ImageDraw
from b import H,width
t0=time.time();N,ed=pickle.load(open('graph2.pkl','rb'));x,z,w,d,an,ht,kind,face,dist,ar=pickle.load(open('bld.pkl','rb'))
Ls=np.array([shapely.LineString(e['p'][:,:2]) for e in ed]);RT=shapely.STRtree(Ls)
ll=lambda la,lo:(lambda e:(round(e[0]-OE,1),round(ON-e[1],1)))(T.transform(lo,la))
# ---- places
BAD={'real_estate_service','professional_service','media_service','home_service','event_or_party_service','rental_service','financial_service','surgery','community_center','campus_building','community_and_government','printing_service','corporate_or_business_office','b2b_service','technical_service','design_service','building_or_construction_service','private_lodging','religious_organization','social_or_community_service','manufacturer'}
K=dict(food=['restaurant','casual_eatery','fast_food_restaurant','food_truck_stand','food_and_drink','diner','food_court'],cafe=['coffee_shop','cafe','non_alcoholic_beverage_venue','smoothie_juice_bar','bakery','dessert_shop'],bar=['bar','music_venue','night_club','pub'],hotel=['hotel','lodging','resort','bed_and_breakfast','hostel'],temple=['buddhist_place_of_worship','christian_place_of_worship','place_of_worship','muslim_place_of_worship'],sight=['museum','historic_site','monument','art_gallery','stadium_arena','zoo','arts_and_entertainment','aquarium','tourist_attraction','theatre_venue'],nature=['park','waterfall','lake','mountain','garden','national_park','nature_reserve','campground','hiking_trail'],health=['hospital','pharmacy_and_drug_store','dental_clinic','health_care','medical_service','clinic'],school=['college_university','place_of_learning','education','elementary_school','high_school','middle_school','specialty_school','library'],fuel=['gas_station'],travel=['airport','train_station','bus_station','travel_and_transportation','public_transit_facility_or_service','transport_interchange'],mall=['shopping_mall','market','department_store','farmers_market'],gov=['government_office','bank_or_credit_union','post_office','police_station','embassy'])
KN=['food','cafe','bar','hotel','temple','sight','nature','health','school','fuel','travel','mall','gov','shop'];CI={c:KN.index(k) for k,v in K.items() for c in v}
def clean(n):
    n=re.split(r'\s[-|–:@•]\s?|[|(（,/]|\s{2,}|สาขา',n)[0];n=re.sub(r"[^\w\s&'’.+\-\u0e00-\u0e7f]",'',n).strip(' .-');n=re.sub(r'\s*,?\s*(Chiang ?mai|Thailand|เชียงใหม่)$','',n,flags=re.I) if len(n)>16 else n
    return re.sub(r'\s*(จังหวัด|จ\.|จ|branch| at| in)$','',n,flags=re.I).strip()
pl=[];seen=set();rows=pq.read_table('places.parquet').to_pylist();PG=shapely.get_coordinates(loc(shapely.from_wkb([r['geometry'] for r in rows])))
order=sorted(range(len(rows)),key=lambda i:-(rows[i]['confidence'] or 0))
for i in order:
    r=rows[i];cf=r['confidence'] or 0;c=r['basic_category'];k=CI.get(c,13);px,pz=PG[i]
    if c in BAD or c is None and cf<.9 or not(X0<px<X1 and Z0<pz<Z1) or cf<(.6 if k in(4,5,6,10,11) else .77): continue
    n=clean((r['names'] or {}).get('primary') or '')
    if not 3<=len(n)<=30 or re.search(r'festival|แปลง|\batm\b|memories|pattaya|bangkok|phuket|[\u4e00-\u9fff]|[\u3040-\u30ff]|[\uac00-\ud7af]|[\u0600-\u06ff]|[\u0400-\u04ff]',n,re.I): continue
    key=(n.lower()[:14],round(px/250),round(pz/250))
    if key in seen: continue
    seen.add(key);pl.append([n,px,pz,k,cf])
pl.sort(key=lambda p:-p[4]);print('places',len(pl),collections.Counter(KN[p[3]] for p in pl))
# ---- which building each sign hangs on
def rects(x,z,w,d,a):
    c,s=np.cos(a),np.sin(a);return shapely.polygons(np.stack([np.stack([x+c*w/2*i-s*d/2*j,z+s*w/2*i+c*d/2*j],1) for i,j in((1,1),(1,-1),(-1,-1),(-1,1),(1,1))],1))
BP=rects(x,z,w,d,an);BT=shapely.STRtree(BP);pts=shapely.points([p[1] for p in pl],[p[2] for p in pl]);qi,bi=BT.query_nearest(pts,max_distance=14,all_matches=False)
signs=collections.defaultdict(list)
for q,b in zip(qi,bi):
    p=pl[q];k=p[3]
    if k==4 and ar[b]>70 and p[4]>.6 and re.search('wat |วัด',p[0].lower()): kind[b]=1
    if p[4]<.77 or k in(4,6) or len(p[0])>26 or dist[b]>45: continue
    if k in(3,7,11) and ar[b]>250 and ht[b]<12: ht[b]=13.2+(q%4)*3.3
    if len(signs[b])<3: signs[b].append(int(q))
print('buildings with signs',len(signs),'temples',int((kind==1).sum()))
# ---- land cover, 20 m
S=20;gw,gh=(X1-X0)//S,(Z1-Z0)//S;cx,cz=np.meshgrid(X0+S/2+S*np.arange(gw),Z0+S/2+S*np.arange(gh));el=H(cx.ravel(),cz.ravel()).reshape(gh,gw)
from scipy.ndimage import gaussian_filter
dn=np.zeros((gh,gw));np.add.at(dn,(((z-Z0)//S).astype(int),((x-X0)//S).astype(int)),np.minimum(ar,400));dn=gaussian_filter(dn/(S*S),1.6)
im=Image.new('L',(gw,gh),0);dr=ImageDraw.Draw(im)
def paint(geoms,v):
    for g in geoms:
        for p in getattr(g,'geoms',[g]):
            if p.geom_type=='Polygon': dr.polygon([((a-X0)/S,(b-Z0)/S) for a,b in p.exterior.coords],fill=v)
def grab(f,cl): 
    r=[r for r in pq.read_table(f).to_pylist() if r['class'] in cl];return list(loc(shapely.from_wkb([q['geometry'] for q in r])))
wood=grab('land.parquet',{'wood','forest'});scr=grab('land.parquet',{'scrub'});farm=grab('lu.parquet',{'farmland','meadow','farmyard'});orch=grab('lu.parquet',{'orchard','plant_nursery'});park=grab('lu.parquet',{'park','grass','pitch','garden','golf_course','fairway','cemetery','recreation_ground','stadium','village_green','track'});camp=grab('lu.parquet',{'university','zoo'})
paint(farm,4);paint(scr,5);paint(orch,5);paint(camp,2);paint(park,2);paint(wood,1);lc=np.array(im);hill=el>352;lc[hill&(lc==0)]=1;lc[(dn>.10)&(lc!=1)&(lc!=2)]=3;lc[(dn>.17)]=3;lc[(lc==0)&(el<352)]=np.where((np.sin(cx*.004)+np.cos(cz*.0051))[(lc==0)&(el<352)]>-.2,4,0)
print('land',collections.Counter(lc.ravel().tolist()))
# ---- water
wr=pq.read_table('water.parquet').to_pylist();wa=[]
for r,g in zip(wr,loc(shapely.from_wkb([r['geometry'] for r in wr]))):
    if r['class'] in('swimming_pool','stream','drain','ditch','spring','waterfall'): continue
    if 'Line' in g.geom_type: g=g.buffer(3.2,cap_style='flat') if r['class']=='canal' else g.buffer(12) if r['class']=='river' else None
    if g is None or g.area<220: continue
    nm=(r['names'] or {});en=dict(nm.get('common') or []).get('en') or nm.get('primary') or ''
    for p in getattr(g,'geoms',[g]):
        if p.geom_type=='Polygon' and p.area>200: wa.append((p.simplify(1.2),r['class'],en))
print('water',len(wa),round(time.time()-t0))
# ---- tiles of 2 km
TS=2000;tx=((x-X0)//TS).astype(int);tz=((z-Z0)//TS).astype(int);tw,th=int(np.ceil((X1-X0)/TS)),int(np.ceil((Z1-Z0)/TS));WT=shapely.STRtree([p for p,_,_ in wa]);tot=0;have=[]
for j in range(th):
    for i in range(tw):
        ox,oz=X0+i*TS,Z0+j*TS;q=np.flatnonzero((tx==i)&(tz==j))
        if len(q): q=q[np.lexsort((z[q]//160,x[q]//160))] # neighbours together
        R=lambda a:np.round(a).astype(np.int64);o=dict(n=len(q),x=pack(planes(R((x[q]-ox)*10))),z=pack(planes(R((z[q]-oz)*10))),w=pack(planes(R(np.minimum(w[q],3000)*10))),d=pack(planes(R(np.minimum(d[q],3000)*10))),a=pack(planes(R(an[q]*10000))),h=pack(R(np.minimum(ht[q],63)*4).astype(np.uint8)),k=pack(kind[q]),f=pack(face[q]),r=pack(dist[q]))
        o['s']=[[int(m),*signs[b]] for m,b in enumerate(q) if b in signs]
        box=shapely.box(ox,oz,ox+TS,oz+TS);W=[];mk=Image.new('1',(500,500));md=ImageDraw.Draw(mk)
        for g in WT.query(box,predicate='intersects'):
            c=wa[g][0].intersection(box)
            for p in getattr(c,'geoms',[c]):
                if p.geom_type!='Polygon' or p.area<60: continue
                co=np.array(p.exterior.coords);b=H(co[:,0],co[:,1]);lv=float(np.percentile(b,12))-1.0;hs=[[round((v-(ox if k_%2==0 else oz))*10) for k_,v in enumerate(np.array(r.coords)[:-1].ravel())] for r in [p.exterior,*[r for r in p.interiors if shapely.Polygon(r).area>40]]];W.append([round(lv,1),*hs])
                md.polygon([((a-ox)/4,(b-oz)/4) for a,b in p.exterior.coords],fill=1)
                for r in p.interiors: md.polygon([((a-ox)/4,(b-oz)/4) for a,b in r.coords],fill=0)
        o['W']=W;m=np.array(mk);o['m']=pack(np.packbits(m)) if m.any() else ''
        tot+=dump(f't/{i}_{j}.json',o)
print('tiles',tw*th,'bytes',tot,round(time.time()-t0))
# ---- the map and search file
P=lambda p,s:[int(round(v)) for v in np.array(p.simplify(s).exterior.coords)[:-1].ravel()]
wm=[[c,n]+P(p,3) for p,c,n in wa if p.area>1500];gm=[P(p,8) for g in park+wood for p in getattr(g,'geoms',[g]) if p.geom_type=='Polygon' and p.area>6000]
gm=[g for g in gm if len(g)<3000];ds=[]
for r in pq.read_table('div.parquet').to_pylist():
    nm=r['names'] or {};g=loc(np.array([shapely.from_wkb(r['geometry'])]))[0]
    if r['subtype'] in('locality','neighborhood') and nm.get('primary') and X0<g.x<X1 and Z0<g.y<Z1: ds.append([dict(nm.get('common') or []).get('en') or nm['primary'],int(g.x),int(g.y),{'city':0,'town':1,'village':2}.get(r['class'],3)])
rl=[]
for r in pq.read_table('seg.parquet').to_pylist():
    if r['subtype']=='rail' and r['class']=='standard_gauge': rl.append([int(round(v)) for v in shapely.get_coordinates(shapely.simplify(loc(np.array([shapely.from_wkb(r['geometry'])]))[0],2)).ravel()])
rg=np.random.default_rng(3);li=rg.choice(len(x),26000,replace=False,p=np.minimum(ar,600)/np.minimum(ar,600).sum())
i16=lambda a:pack(planes(np.round(a).astype(np.int64)))
print('city.json',dump('city.json',dict(x0=X0,z0=Z0,x1=X1,z1=Z1,tile=TS,tw=tw,th=th,lc=dict(step=S,w=gw,h=gh,d=pack(lc.astype(np.uint8))),water=wm,green=gm,towns=ds,rail=rl,lx=i16(x[li]),lz=i16(z[li]))))
print('places.json',dump('places.json',dict(kinds=KN,n=[p[0] for p in pl],x=i16([p[1] for p in pl]),z=i16([p[2] for p in pl]),k=pack(np.array([p[3] for p in pl],np.uint8)))),round(time.time()-t0))
for a in [('chedi luang',18.7869,98.9865),('phra singh',18.7886,98.9822),('rw N',18.7808,98.9626),('rw S',18.7530,98.9627),('bhubing',18.8047,98.8990),('doi pui',18.8166,98.8833),('sri suphan',18.7789,98.9835),('chedi liam',18.7538,98.9958),('umong',18.7833,98.9510),('angkaew',18.8058,98.9508),('iron',18.7826,99.0040),('nawarat',18.7879,99.0040)]: print(a[0],ll(*a[1:]),end=' ')
