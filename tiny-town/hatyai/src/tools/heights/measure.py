# for every building of the plan: the heights the dataset has inside its outline, the outline moved to where the dataset has it
import json, os, sys, numpy as np, pyproj, time
from rasterio.features import rasterize
from rasterio.transform import from_origin
from shapely.geometry import Polygon, mapping
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import field
os.chdir(os.environ['HATYAI_WORK'])
t0 = time.time()
X0, X1, Y0, Y1 = field.X0, field.X1, field.Y0, field.Y1
H = np.load('h_2023.npy').astype(np.float32) / 100; P = np.load('p_2023.npy'); P[P > 200] = 0
B = json.load(open('plan-before.json'))['buildings']
T = pyproj.Transformer.from_crs(4326, 32647, always_xy=True)
polys = []
for b in B:
    x, z = b[2], b[3]; q = [(x, z)]
    for k in range(4, len(b), 2): x += b[k]; z += b[k + 1]; q.append((x, z))
    polys.append(q)
flat = np.array([q for p in polys for q in p], float) / 100
e, n = T.transform(100.4905 + flat[:, 0] / 2651.66, 7.018 - flat[:, 1] / 2653.776)
de, dn = field.shift(e, n); e = e + de; n = n + dn
off, whole, inner = 0, [], []
for i, p in enumerate(polys):
    k = len(p); q = Polygon([(e[off + j], n[off + j]) for j in range(k)]).buffer(0); off += k
    if q.is_empty: continue
    whole.append((mapping(q), i + 1))
    s = q.buffer(-1.6)
    if not s.is_empty and s.area > 8: inner.append((mapping(s), i + 1))
shape, tr = ((Y1 - Y0) * 2, (X1 - X0) * 2), from_origin(X0, Y1, 0.5, 0.5)
def take(shapes):
    ids = rasterize(shapes, out_shape=shape, transform=tr, fill=0, dtype='int32')
    r, c = np.nonzero(ids); I = ids[r, c]; o = np.argsort(I, kind='stable'); I, r, c = I[o], r[o], c[o]
    return np.searchsorted(I, np.arange(1, len(B) + 2)), H[r >> 1, c >> 1], P[r >> 1, c >> 1] / 200
s0, h0, p0 = take(whole); s1, h1, p1 = take(inner)
out = []
for i in range(len(B)):
    a, b = s1[i], s1[i + 1]; h, p = h1, p1
    if b - a < 24: a, b = s0[i], s0[i + 1]; h, p = h0, p0
    a0, b0 = s0[i], s0[i + 1]
    if b0 - a0 < 4: out.append([0] * 7); continue
    q, w = h[a:b], p[a:b]; good = w > 0.5
    v = q[good] if good.sum() > 3 else q
    out.append([round(float(t), 2) for t in np.percentile(v, [20, 50, 75, 90, 97])] + [round(float(p0[a0:b0].mean()), 2), int(b0 - a0)])
json.dump(out, open('measured.json', 'w'))
A = np.array(out); print('presence < .3:', int((A[:, 5] < 0.3).sum()), ' < .5:', int((A[:, 5] < 0.5).sum()), round(time.time() - t0, 1), 's')
K = json.load(open('known.json')); by = {}
for i, (lv, ht, name, kind) in K.items():
    i = int(i)
    try: l = float(lv)
    except Exception: continue
    if A[i, 5] < 0.5 or A[i, 6] < 120: continue
    by.setdefault(l, []).append(out[i][:5] + [i])
for l in sorted(by):
    v = np.array(by[l]); print(l, 'n', len(v), 'p20 p50 p75 p90 p97:', np.round(np.median(v[:, :5], 0), 1), ' p50 from-to', np.round(np.percentile(v[:, 1], [15, 85]), 1))
c = [i for i, b in enumerate(B) if b[0] == 1 and -60 < b[2] / 100 < -40 and 10 < b[3] / 100 < 60 and A[i, 5] > 0.5]
print('shophouses of the centre', len(c), np.round(np.percentile(A[c, 1], [5, 10, 25, 50, 75, 90, 95, 99]), 1))
