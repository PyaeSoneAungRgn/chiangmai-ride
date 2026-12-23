import pyarrow.parquet as pq, collections as C, json
t=pq.read_table('seg.parquet').to_pylist()
print(C.Counter((r['subtype'],r['class']) for r in t).most_common(40))
r0=[r for r in t if r['subtype']=='road']
for k in ['access_restrictions','road_flags','level_rules','width_rules']:
    c=C.Counter()
    for r in r0:
        for q in r[k] or []:
            q=dict(q); full= not q.get('between'); 
            if k=='access_restrictions': c[(q.get('access_type'),(q.get('when') or {}).get('heading'),str((q.get('when') or {}).get('mode')),full)]+=1
            elif k=='width_rules': c['w']+=1
            else: c[(str(q.get('values',q.get('value'))),full)]+=1
    print(k,c.most_common(14))
r=next(r for r in r0 if r['class']=='primary' and r['names']); print(r['names'],r['routes'],r['connectors'][:3])
print(C.Counter(bool(r['names']) for r in r0))
