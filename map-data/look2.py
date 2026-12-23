import pyarrow.parquet as pq, collections as C, shapely, numpy as np
for f in ['lu','land','water','div']:
    t=pq.read_table(f+'.parquet').to_pylist(); print(f,C.Counter((r['subtype'],r['class']) for r in t).most_common(45))
t=pq.read_table('places.parquet').to_pylist(); print(C.Counter(r['basic_category'] for r in t).most_common(90))
c=np.array([r['confidence'] or 0 for r in t]); print([(q,int((c>q).sum())) for q in (.5,.7,.77,.85,.9,.95)])
b=pq.read_table('bld.parquet',columns=['height','num_floors','class','names']); print(b.num_rows-b['height'].null_count,b.num_rows-b['num_floors'].null_count, b.num_rows-b['names'].null_count, b['class'].value_counts().to_pylist()[:30])
