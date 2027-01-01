# overture_places.py KEYS OUT: the places of Hat Yai out of a release of Overture Maps (parquet on S3, read in ranges over
# https). KEYS: a file with one line for each part of the release, its key and its size, e.g. from
#   https://overturemaps-us-west-2.s3.amazonaws.com/?list-type=2&prefix=release/2026-12-16.0/theme=places/type=place/
# Overture Maps Foundation, places: CDLA-Permissive-2.0, Apache-2.0, CC0. Needs pyarrow
import io, json, sys, time, urllib.request, concurrent.futures as cf
import pyarrow.parquet as pq
BASE = 'https://overturemaps-us-west-2.s3.amazonaws.com/'
KEYS = [l.strip() for l in open(sys.argv[1]) if l.strip()]
W, S, E, N = 100.4405, 6.977, 100.5405, 7.059
class Far(io.RawIOBase):
    def __init__(self, url, size): self.url, self.size, self.at, self.got = url, size, 0, 0
    def readable(self): return True
    def seekable(self): return True
    def tell(self): return self.at
    def seek(self, o, w=0): self.at = o if w == 0 else self.at + o if w == 1 else self.size + o; return self.at
    def read(self, n=-1):
        if n < 0: n = self.size - self.at
        if n <= 0: return b''
        for k in range(4):
            try:
                r = urllib.request.Request(self.url, headers={'Range': f'bytes={self.at}-{self.at + n - 1}', 'User-Agent': 'tiny-town-builder/1.0'})
                d = urllib.request.urlopen(r, timeout=60).read(); break
            except Exception as e:
                if k == 3: raise
                time.sleep(1 + k)
        self.at += len(d); self.got += len(d); return d
    def readinto(self, b): d = self.read(len(b)); b[:len(d)] = d; return len(d)
def one(line):
    key, size = line.split()
    f = Far(BASE + key, int(size)); p = pq.ParquetFile(f, pre_buffer=False); m = p.metadata
    names = {m.row_group(0).column(i).path_in_schema: i for i in range(m.num_columns)}
    hit = []
    for g in range(m.num_row_groups):
        r = m.row_group(g); st = {k: r.column(names['bbox.' + k]).statistics for k in ('xmin', 'xmax', 'ymin', 'ymax')}
        if st['xmin'].min <= E and st['xmax'].max >= W and st['ymin'].min <= N and st['ymax'].max >= S: hit.append(g)
    out = []
    cols = [c for c in p.schema_arrow.names if c not in ('geometry', 'version', 'theme', 'type')]
    for g in hit:
        t = p.read_row_group(g, columns=cols)
        b = t.column('bbox').combine_chunks()
        xs, ys = b.field('xmin').to_pylist(), b.field('ymin').to_pylist()
        keep = [i for i, (x, y) in enumerate(zip(xs, ys)) if W <= x <= E and S <= y <= N]
        if keep: out += t.take(keep).to_pylist()
    return key[-60:-40], m.num_row_groups, len(hit), len(out), f.got, out
rows = []
with cf.ThreadPoolExecutor(6) as ex:
    for name, n, h, k, got, out in ex.map(one, KEYS):
        print(name, 'groups', n, 'near', h, 'places', k, f'{got / 1e6:.1f} MB', flush=True); rows += out
json.dump(rows, open(sys.argv[2], 'w'), ensure_ascii=False, default=str)
print(len(rows), 'places')
