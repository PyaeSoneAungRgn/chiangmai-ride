from base import *
import pyarrow.parquet as pq,re
t=pq.read_table('places.parquet').to_pylist();lu=pq.read_table('lu.parquet').to_pylist()
W=['wat phra singh','wat chedi luang','wat suan dok','wat umong','wat jed yod|wat chet yot','night bazaar','central chiangmai|central festival|centralfestival','chiang mai international airport','warorot','royal park rajapruek|rajapruek','nawarat bridge','iron bridge','chiang mai railway station|chiang mai train|สถานีรถไฟเชียงใหม่','wat sri suphan','chiang mai night safari','bhubing palace|bhuping','700','chiang mai university','promenada','central airport|central plaza chiang','wat phra that doi kham','wat chiang man','grand canyon','huay tung tao','maya','wiang kum kam','chiang mai gate','suan dok gate|suan buak hat|buak hard','tha phae gate','one nimman','bus terminal|arcade bus','jing jai','ginger farm','wat ku tao','three kings']
for w in W:
    c=[]
    for q in t:
        n=(q['names'] or {}).get('primary') or ''
        if re.search(w,n,re.I): 
            g=loc(shapely.from_wkb(q['geometry']));c.append((round(q['confidence'] or 0,2),n[:44],round(g.x),round(g.y),q['basic_category']))
    print(w,'|',sorted(c,reverse=True)[:4])
for r in lu:
    n=(r['names'] or {}).get('primary')
    if n and r['class'] in('religious','park','national_park','stadium','university','zoo','military'):
        g=loc(shapely.from_wkb(r['geometry']));c=g.centroid;print(r['class'],n[:30],round(c.x),round(c.y),round(g.area),end=' ; ')
