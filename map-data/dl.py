import pyarrow.dataset as ds, pyarrow.compute as pc, pyarrow.parquet as pq, pyarrow.fs as fs, os, sys, time
s=fs.S3FileSystem(anonymous=True,region='us-west-2',proxy_options=os.environ.get('HTTPS_PROXY') or os.environ.get('https_proxy'),tls_ca_file_path=os.path.expanduser('~/.ccr/ca-bundle.crt'))
B=(98.78,18.66,99.08,18.94)
th,ty,out,cols=sys.argv[1:5];t0=time.time()
d=ds.dataset(f'overturemaps-us-west-2/release/2026-12-16.0/theme={th}/type={ty}',filesystem=s,format='parquet')
f=(pc.field('bbox','xmin')<B[2])&(pc.field('bbox','xmax')>B[0])&(pc.field('bbox','ymin')<B[3])&(pc.field('bbox','ymax')>B[1])
c=[x for x in cols.split(',') if x in d.schema.names]
t=d.to_table(columns=c,filter=f);pq.write_table(t,out+'.parquet');print(out,t.num_rows,c,round(time.time()-t0),'s',flush=True)
