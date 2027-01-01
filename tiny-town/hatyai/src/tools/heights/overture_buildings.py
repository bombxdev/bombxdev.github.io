# overture_buildings.py KEYS OUT: the buildings of Hat Yai out of a release of Overture Maps (outlines of OpenStreetMap, Google
# Open Buildings and Microsoft), in units of the board. KEYS: as for shops/overture_places.py, with theme=buildings/type=building.
# Overture Maps Foundation, buildings: ODbL. Needs pyarrow
import io, json, sys, time, urllib.request, struct
import pyarrow.parquet as pq
BASE='https://overturemaps-us-west-2.s3.amazonaws.com/'
W,S,E,N=100.4405,6.977,100.5405,7.059
class Far(io.RawIOBase):
    def __init__(self,url,size): self.url,self.size,self.at,self.got=url,size,0,0
    def readable(self): return True
    def seekable(self): return True
    def tell(self): return self.at
    def seek(self,o,w=0): self.at=o if w==0 else self.at+o if w==1 else self.size+o; return self.at
    def read(self,n=-1):
        if n<0: n=self.size-self.at
        if n<=0: return b''
        for k in range(4):
            try:
                r=urllib.request.Request(self.url,headers={'Range':f'bytes={self.at}-{self.at+n-1}','User-Agent':'tiny-town-builder/1.0'})
                d=urllib.request.urlopen(r,timeout=60).read(); break
            except Exception as e:
                if k==3: raise
                time.sleep(1+k)
        self.at+=len(d); self.got+=len(d); return d
    def readinto(self,b): d=self.read(len(b)); b[:len(d)]=d; return len(d)
def ring(w):
    # the outer ring of a WKB polygon or multipolygon
    o='<' if w[0]==1 else '>'; t=struct.unpack(o+'I',w[1:5])[0]&0xff
    if t==6: return ring(w[9:])
    if t!=3: return None
    n=struct.unpack(o+'I',w[9:13])[0]
    return [list(struct.unpack(o+'dd',w[13+16*i:29+16*i])) for i in range(n)]
rows=[]
for line in open(sys.argv[1]):
    key,size=line.split(); f=Far(BASE+key,int(size)); p=pq.ParquetFile(f,pre_buffer=False); m=p.metadata
    names={m.row_group(0).column(i).path_in_schema:i for i in range(m.num_columns)}
    hit=[]
    for g in range(m.num_row_groups):
        r=m.row_group(g); st={k:r.column(names['bbox.'+k]).statistics for k in('xmin','xmax','ymin','ymax')}
        if st['xmin'].min<=E and st['xmax'].max>=W and st['ymin'].min<=N and st['ymax'].max>=S: hit.append(g)
    print(key[-60:-40],'groups',m.num_row_groups,'near',len(hit),f'{f.got/1e6:.1f} MB',flush=True)
    for g in hit:
        t=p.read_row_group(g,columns=['id','bbox','geometry','height','num_floors','class','sources','names'])
        b=t.column('bbox').combine_chunks(); xs,ys=b.field('xmin').to_pylist(),b.field('ymin').to_pylist()
        keep=[i for i,(x,y) in enumerate(zip(xs,ys)) if W<=x<=E and S<=y<=N]
        if keep:
            for q in t.take(keep).to_pylist():
                g_=ring(q['geometry'])
                if g_: rows.append({'id':q['id'],'h':q['height'],'fl':q['num_floors'],'cls':q['class'],'src':[s['dataset'] for s in q['sources']],'when':[str(s.get('update_time'))[:10] for s in q['sources']],'name':(q['names'] or {}).get('primary'),'ring':[[round(a,6),round(b_,6)] for a,b_ in g_]})
        print('  group',g,'kept',len(keep),f'{f.got/1e6:.1f} MB',flush=True)
# in units of the board; without what lies outside it
out=[]
for r in rows:
    p=[[round((x-100.4905)*2651.66,3),round((7.018-y)*2653.776,3)] for x,y in r['ring'][:-1]]
    if all(abs(x)>106 or abs(z)>82 for x,z in p): continue
    out.append({'p':p,'src':r['src'][0].replace('Google Open Buildings','Google').replace('Microsoft ML Buildings','Microsoft') if r['src'] else '','h':r['h'],'fl':r['fl'],'cls':r['cls'],'when':r['when'][0] if r['when'] else None,'name':r['name']})
json.dump(out,open(sys.argv[2],'w'),ensure_ascii=False)
from collections import Counter
print(len(rows),Counter(tuple(r['src']) for r in rows).most_common(8))
