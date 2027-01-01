# shift.py : how far the outlines of the plan lie beside the buildings of the dataset, square by square (metres: east, north)
import json, os, numpy as np, pyproj
from rasterio.features import rasterize
from rasterio.transform import from_origin
os.chdir(os.environ['HATYAI_WORK'])
X0, X1, Y0, Y1 = 660100, 669200, 772450, 779550
P = np.load('p_2023.npy').astype(np.float32); P[P > 200] = 0; P /= 200
B = json.load(open('plan-before.json'))['buildings']
T = pyproj.Transformer.from_crs(4326, 32647, always_xy=True)
polys = []
for b in B:
    x, z = b[2], b[3]; q = [(x, z)]
    for a in range(4, len(b), 2): x += b[a]; z += b[a + 1]; q.append((x, z))
    polys.append(q)
flat = np.array([q for p in polys for q in p], float) / 100
e, n = T.transform(100.4905 + flat[:, 0] / 2651.66, 7.018 - flat[:, 1] / 2653.776)
off, shapes = 0, []
for p in polys:
    k = len(p); shapes.append({'type': 'Polygon', 'coordinates': [[(e[off + j], n[off + j]) for j in range(k)] + [(e[off], n[off])]]}); off += k
M = rasterize(shapes, out_shape=(Y1 - Y0, X1 - X0), transform=from_origin(X0, Y1, 1, 1), fill=0, default_value=1, dtype='uint8').astype(np.float32)
R, S = 14, 700
res = []
for i in range(0, Y1 - Y0 - S // 2, S // 2):
    row = []
    for j in range(0, X1 - X0 - S // 2, S // 2):
        m = M[i:i + S, j:j + S]; p = P[i:i + S, j:j + S]
        if m.mean() < 0.06 or p.mean() < 0.05: row.append(None); continue
        m0 = m - m.mean(); p0 = p - p.mean()
        f = np.fft.irfft2(np.fft.rfft2(p0) * np.conj(np.fft.rfft2(m0)), s=m.shape)
        # f[dy, dx]: the plan moved by dy rows down and dx columns right
        w = np.array([[f[a, b] for b in range(-R, R + 1)] for a in range(-R, R + 1)])
        a, b = np.unravel_index(w.argmax(), w.shape)
        # a parabola through the peak
        def sub(v, k): 
            if k <= 0 or k >= len(v) - 1: return 0
            d = v[k - 1] - 2 * v[k] + v[k + 1]; return 0 if d == 0 else 0.5 * (v[k - 1] - v[k + 1]) / d
        da, db = sub(w[:, b], a), sub(w[a], b)
        c = w.max() / np.sqrt((m0 ** 2).sum() * (p0 ** 2).sum())
        row.append((round(b - R + db, 1), round(-(a - R + da), 1), round(float(c), 2)))
    res.append(row)
json.dump(res, open('shift.json', 'w'))
for row in res[::2]: print(' '.join('%5.1f,%5.1f' % r[:2] if r else '     .     ' for r in row[::2]))
v = np.array([r for row in res for r in row if r])
print('median', np.median(v, 0), 'spread', np.percentile(v, [10, 90], 0))
