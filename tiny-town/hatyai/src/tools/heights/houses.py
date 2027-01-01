# houses.py : the houses of the town as they really are. Three things are done to the plan's list of buildings:
#   1. houses that OpenStreetMap lacks are added: outlines of Google and Microsoft (in Overture Maps), and for what none of
#      them has, boxes drawn round what the height data shows
#   2. every house gets its real height, from Google's Open Buildings 2.5D Temporal (2023)
#   3. an outline whose roof lies at very different heights (a tower on a podium, a long row built in parts) is cut there
# The order of the list never changes: what is new comes at its end.
import json, math, os, sys, time, collections
import numpy as np, pyproj
from scipy import ndimage
from rasterio.features import rasterize
from rasterio.transform import from_origin, Affine
from shapely import contains_xy, affinity
from shapely.geometry import Polygon, LineString, Point, MultiPolygon, box, mapping
from shapely.ops import unary_union, polygonize
from shapely.strtree import STRtree
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import field
os.chdir(os.environ['HATYAI_WORK'])
M = 41.667  # metres to a unit of the town
t00 = time.time()
plan = json.load(open('plan-before.json')); B = [list(b) for b in plan['buildings']]; N0 = len(B)
H = np.load('h_2023.npy').astype(np.float32) / 100; P = np.load('p_2023.npy').astype(np.float32); P[P > 200] = 0; P /= 200
H[P < 0.05] = 0
T = pyproj.Transformer.from_crs(4326, 32647, always_xy=True)
KNOWN = {int(k): v for k, v in json.load(open('known.json')).items()}
SIGNED = {int(k): v for k, v in json.load(open('signed.json')).items()}
LEVEL = 3.3
S_HOUSE, S_SHOP, S_TALL, S_EDU, S_TEMPLE, S_MOSQUE, S_SHRINE, S_HOSP, S_IND, S_ROOF, S_MALL, S_GOV, S_STATION, S_MARKET, S_CENTRAL, S_LEE, S_BUS, S_POLICE, S_TERMINAL, S_CONDO = range(20)

def outline(b):
    x, z = b[2], b[3]; q = [(x / 100, z / 100)]
    for k in range(4, len(b), 2): x += b[k]; z += b[k + 1]; q.append((x / 100, z / 100))
    return q
def row(style, h, pts):
    """An outline in units as the plan keeps it: whole hundredths, each corner from the one before; None if nothing is left."""
    q = []
    for x, z in pts:
        p = (round(x * 100), round(z * 100))
        if not q or p != q[-1]: q.append(p)
    while len(q) > 1 and q[0] == q[-1]: q.pop()
    if len(q) < 3: return None
    b = [style, round(h * 10), *q[0]]
    for (a, c), (x, z) in zip(q, q[1:]): b += [x - a, z - c]
    return b
SHAPES = []
for b in B:
    p = Polygon(outline(b))
    SHAPES.append(p if p.is_valid else p.buffer(0))
# ---- the data under a place of the plan
def where(x, z):
    e, n = T.transform(100.4905 + np.asarray(x) / 2651.66, 7.018 - np.asarray(z) / 2653.776)
    return e, n
def look(x, z):
    e, n = where(x, z); de, dn = field.shift(np.ravel(e)[:1], np.ravel(n)[:1])
    i = np.clip((field.Y1 - n - dn[0]).astype(int), 0, H.shape[0] - 1); j = np.clip((e + de[0] - field.X0).astype(int), 0, H.shape[1] - 1)
    return H[i, j], P[i, j]
def axis(poly):
    """The direction most of the walls run in (0 to 90 degrees)."""
    q = list(poly.exterior.coords); best = collections.Counter(); w = []
    for (x0, z0), (x1, z1) in zip(q, q[1:]):
        l = math.hypot(x1 - x0, z1 - z0)
        if l > 1e-6: w.append((math.atan2(z1 - z0, x1 - x0) % (math.pi / 2), l))
    if not w: return 0
    def score(a): return sum(l * max(0, math.cos(4 * (a - t))) ** 8 for t, l in w)
    return max((t for t, l in w), key=score)
# ---- how many floors a measured height means. Under 17 m the data lies too close together (a house of one floor comes out
# at 5 to 6 m), so there are limits found with 170 houses whose floors OpenStreetMap knows; above that it is taken as it is,
# and a little more where it is known to fall short (towers)
LIMITS = [5.9, 8.3, 11.3, 14.2, 17.2]
HOUSE = [6.3, 9.4, 12, 14.5, 17.2]
def floors(h, style):
    lim = HOUSE if style == S_HOUSE else LIMITS
    for i, l in enumerate(lim):
        if h < l: return i + 1
    return max(6, round((h - 0.6) / LEVEL))
def height(n, style):
    return n * (LEVEL if n < 10 else 3.4) + (0.3 if style == S_HOUSE and n < 4 else 0.6)
# towers whose floors are known from what is written about them (condominiums: property portals; hotels: their own pages)
WHOLES = {197}
CONDO = {821, 21771, 38608, 38607, 50657, 36824, 29561, 65, 894, 42366, 1281}
CONDO_AT = [(4.17, -8.54), (-2.39, -9.44)]
FLOORS = {821: 32, 21771: 32, 38608: 25, 50657: 28, 36824: 36, 29561: 24, 894: 25, 65: 30, 194: 20, 197: 11}
# ---- cutting: a tree of straight cuts along the axes of a house, each where the heights on both sides differ most
def tree(h, m, least, wide, step, most):
    """h: heights on a grid of whole metres, m: which of its cells count. Gives boxes (i0, i1, j0, j1)."""
    n0, n1 = h.shape
    A = np.zeros((n0 + 1, n1 + 1)); S = np.zeros((n0 + 1, n1 + 1))
    A[1:, 1:] = m.cumsum(0).cumsum(1); S[1:, 1:] = (h * m).cumsum(0).cumsum(1)
    def tot(Q, i0, i1, j0, j1): return Q[i1, j1] - Q[i0, j1] - Q[i1, j0] + Q[i0, j0]
    def best(i0, i1, j0, j1):
        out = None
        for turn in (0, 1):
            a0, a1 = (i0, i1) if turn == 0 else (j0, j1)
            # the stretch in which anything counts
            line = [tot(A, a, a + 1, j0, j1) if turn == 0 else tot(A, i0, i1, a, a + 1) for a in range(a0, a1)]
            on = [k for k, v in enumerate(line) if v > 0]
            if not on: continue
            b0, b1 = a0 + on[0], a0 + on[-1] + 1
            for c in range(b0 + wide, b1 - wide + 1):
                if turn == 0: l = (i0, c - 2, j0, j1); r = (c + 2, i1, j0, j1)
                else: l = (i0, i1, j0, c - 2); r = (i0, i1, c + 2, j1)
                nl, nr = tot(A, *l), tot(A, *r)
                if nl < least * 0.6 or nr < least * 0.6: continue
                hl, hr = tot(S, *l) / nl, tot(S, *r) / nr
                d = abs(hl - hr)
                if d < max(step, 0.16 * max(hl, hr)): continue
                g = nl * nr / (nl + nr) * d * d
                if out is None or g > out[0]: out = (g, turn, c)
        return out
    todo = [(0, n0, 0, n1)]; done = []
    while todo and len(todo) + len(done) < most:
        # the cut that gains most, of all boxes
        got = [(best(*q), q) for q in todo]
        done += [q for g, q in got if g is None]
        got = [(g, q) for g, q in got if g]
        if not got: todo = []; break
        got.sort(key=lambda t: -t[0][0]); (g, turn, c), q = got[0]
        todo = [t for _, t in got[1:]]
        i0, i1, j0, j1 = q
        todo += [(i0, c, j0, j1), (c, i1, j0, j1)] if turn == 0 else [(i0, i1, j0, c), (i0, i1, c, j1)]
    return done + todo
def grid(poly, a):
    """A grid of whole metres along the axes of a house: the places in the plan, and its corner."""
    c, s = math.cos(a), math.sin(a); ox, oz = poly.centroid.x, poly.centroid.y
    q = [((x - ox) * c + (z - oz) * s, -(x - ox) * s + (z - oz) * c) for x, z in poly.exterior.coords]
    u0, u1 = min(p[0] for p in q) * M, max(p[0] for p in q) * M; v0, v1 = min(p[1] for p in q) * M, max(p[1] for p in q) * M
    nu, nv = max(1, math.ceil(u1 - u0)), max(1, math.ceil(v1 - v0))
    pad = ((nu - (u1 - u0)) / 2, (nv - (v1 - v0)) / 2); u0 -= pad[0]; v0 -= pad[1]
    U, V = np.meshgrid(u0 + np.arange(nu) + 0.5, v0 + np.arange(nv) + 0.5, indexing='ij')
    X = ox + (U * c - V * s) / M; Z = oz + (U * s + V * c) / M
    def back(u, v): return (ox + (u * c - v * s) / M, oz + (u * s + v * c) / M)
    return X, Z, (u0, v0), back
def parts(poly, a, boxes, corner, back):
    """An outline cut along the edges of boxes, all corners on the plan's grid, so that neighbours share them exactly."""
    u0, v0 = corner
    lines = [LineString(r.coords) for r in [poly.exterior, *poly.interiors]]
    for i0, i1, j0, j1 in boxes:
        q = [back(u0 + i, v0 + j) for i, j in ((i0, j0), (i1, j0), (i1, j1), (i0, j1))]
        lines.append(LineString(q + [q[0]]).intersection(poly.buffer(1e-6)))
    net = unary_union(lines)
    snap = lambda g: [LineString([(round(x * 100) / 100, round(z * 100) / 100) for x, z in l.coords]) for l in getattr(g, 'geoms', [g]) if l.geom_type == 'LineString' and l.length > 0]
    net = unary_union([l for l in snap(net) if l.length > 0])
    faces = [f for f in polygonize(net) if f.area > 1e-7]
    mine = collections.defaultdict(list)
    c, s = math.cos(a), math.sin(a); ox, oz = poly.centroid.x, poly.centroid.y
    for f in faces:
        p = f.representative_point()
        if not poly.buffer(0.004).contains(p): continue
        u = ((p.x - ox) * c + (p.y - oz) * s) * M - u0; v = (-(p.x - ox) * s + (p.y - oz) * c) * M - v0
        k = min(range(len(boxes)), key=lambda t: max(boxes[t][0] - u, u - boxes[t][1], boxes[t][2] - v, v - boxes[t][3]))
        mine[k].append(f)
    out = []
    for k, fs in mine.items():
        g = unary_union(fs)
        for q in getattr(g, 'geoms', [g]):
            if q.geom_type == 'Polygon' and not q.interiors: out.append((k, q))
            elif q.geom_type == 'Polygon': return None # (a ring: left as it was)
    return out
def measure(h, p, m):
    """What is measured inside: the middle height, the height of its upper parts, how much of it is there."""
    w = ndimage.binary_erosion(m, iterations=2, border_value=0) if m.sum() > 90 else m
    if w.sum() < 16: w = m
    v = h[w & (p > 0.5)]
    if len(v) < 8: v = h[w]
    if not len(v): return 0, 0, 0
    return float(np.percentile(v, 55)), float(np.percentile(v, 82)), float(p[m].mean())
# (x, z of the middle, width and depth in metres, turned by, height in metres; and the ground that is cleared for them)
HANDBOXES = [(-49.08, 33.64, 31, 18, -6.5, 62), (-49.83, 33.72, 29, 17, -6.5, 30), (3.93, -8.66, 29, 19, -1, 66), (4.6, -8.56, 26, 13, -1, 31)]
CLEARED = [box(-50.6, 33.3, -48.42, 34.1), box(3.5, -8.96, 4.96, -8.34)]
def turned(x, z, w, d, t):
    return affinity.rotate(box(x - w / 2 / M, z - d / 2 / M, x + w / 2 / M, z + d / 2 / M), t, origin=(x, z))
# ---- where nothing may be built
ROAD = {'major': 0.31, 'mid': 0.2, 'minor': 0.12}
streets = [LineString(r).buffer(ROAD[c] + 0.008, cap_style='flat') for r, c in zip(plan['roads'], plan['roadClass']) if len(r) > 1]
ways = STRtree(streets)
closed = []
for g in plan['grounds']: closed.append(Polygon(g['points']).buffer(0).buffer(0.03))
for s in plan['stations']:
    closed.append(Polygon(s['yard']).buffer(0).buffer(0.08))
    for r in s['roofs']: closed.append(Point(r['at']).buffer(max(r['size']) / M * 0.75))
T_ = json.load(open('sign-areas.json'))
for x, z, c, s, x0, x1, z0, z1, top in T_['out']:
    closed.append(Polygon([(x + c * u + s * w, z + c * w - s * u) for u, w in ((x0, z0), (x1, z0), (x1, z1), (x0, z1))]).buffer(0.06))
for kind, r in (('clocktower', 0.4), ('fountain', 0.6), ('reclining', 1.5), ('stadium', 3.4), ('buddha', 6), ('floating', 3.2), ('chuechang', 0.95)):
    l = next(l for l in plan['landmarks'] if l['kind'] == kind); closed.append(Point(l['at']).buffer(r))
for r in plan['rails']: closed.append(LineString(r).buffer(0.2))
closed.append(box(-61.9, 33.4, -59.4, 43.5)) # (the platforms of the junction)
for r, w in zip(plan['rivers'], plan['riverWidths']): closed.append(LineString(r).buffer(w / 2 + 0.06))
for a in plan['waterAreas']: closed.append(Polygon(a['points'] if isinstance(a, dict) else a).buffer(0).buffer(0.05))
for u in plan['underpasses']:
    for r in u['rows']: closed.append(Polygon([(r[0], r[1]), (r[2], r[3]), (r[2] + 0.1, r[3]), (r[0] + 0.1, r[1])]).buffer(0.1))
closed = [c for c in closed if not c.is_empty]; NOT = STRtree(closed)
def shut(p): return any(closed[i].intersects(p) for i in NOT.query(p))
def free_of_streets(p):
    for i in ways.query(p): p = p.difference(streets[i])
    return p
cx, cz = plan['cityCenter']
def district(x, z):
    d = math.hypot(x - cx, z - cz); return 0 if d < 20 else 1 if d < 42 else 2
# ---- 0. the roofs of towers lie beside their feet in the pictures the data was made from: how far, house by house
OWN = np.zeros(H.shape, np.int32) # whose roof a place of the data has been found to be (index + 1)
def lean(poly, east=11, south=4, hold=1, me=0, claim=0):
    a = axis(poly); X, Z, corner, back = grid(poly, a); m = contains_xy(poly, X, Z)
    ring = poly.buffer(8 / M).difference(poly.buffer(2 / M)); XR, ZR, _, _ = grid(Polygon(ring.exterior) if ring.geom_type == 'Polygon' else ring.convex_hull, a); r = contains_xy(ring, XR, ZR)
    def cells(x, z):
        e, n = where(x, z); de, dn = field.shift(e[:1], n[:1]); return (field.Y1 - n - dn[0]).astype(int), (e + de[0] - field.X0).astype(int)
    (i, j), (k, l) = cells(X[m], Z[m]), cells(XR[r], ZR[r]); best = None
    if len(i) < 20 or min(i.min(), k.min()) < 14 or min(j.min(), l.min()) < 24 or max(i.max(), k.max()) > H.shape[0] - 14 or max(j.max(), l.max()) > H.shape[1] - 24: return 0, 0
    for dj in range(-east, east + 1):
        for di in range(-south, south + 1):
            o = OWN[i + di, j + dj]
            s = (H[i + di, j + dj] * ((o == 0) | (o == me))).mean() - 0.7 * H[k + di, l + dj].mean() - hold * (0.12 * abs(dj) + 0.25 * abs(di))
            if best is None or s > best[0]: best = (s, di, dj)
    if claim:
        di, dj = best[1:]; i0, j0 = i.min() + di - 6, j.min() + dj - 6; w = np.zeros((i.max() + di + 7 - i0, j.max() + dj + 7 - j0), bool); w[i + di - i0, j + dj - j0] = True
        q = OWN[i0:i0 + w.shape[0], j0:j0 + w.shape[1]]; w = ndimage.binary_dilation(w, iterations=claim) & (q == 0) & (H[i0:i0 + w.shape[0], j0:j0 + w.shape[1]] > 15); q[w] = me
    return best[1], best[2]
M2 = json.load(open('measured.json')); LEAN = {}
for i in sorted(range(N0), key=lambda i: -M2[i][4] * SHAPES[i].area ** 0.5):
    a = SHAPES[i].area * M * M
    if i in WHOLES: continue
    if M2[i][4] >= 21 and a > 130: LEAN[i] = lean(SHAPES[i], 11, (14 if a > 1500 else 8) if M2[i][4] > 60 else 4, me=i + 1, claim=3 if M2[i][4] > 24 else 0)
    elif a > 170 and math.hypot(SHAPES[i].centroid.x - cx, SHAPES[i].centroid.y - cz) < 20: LEAN[i] = lean(SHAPES[i], 6, 6, 0.7, me=i + 1)
LEAN[197] = (11, 6) # (beside the 118 m of Lee Gardens: after the houses round it)
print('leaning', len(LEAN), 'east', np.round(np.percentile([v[1] for v in LEAN.values()], [10, 50, 90])), 'south', np.round(np.percentile([v[0] for v in LEAN.values()], [10, 50, 90])), round(time.time() - t00, 1), 's')
def look_(x, z, tilt=(0, 0), me=0):
    e, n = where(x, z); de, dn = field.shift(np.ravel(e)[:1], np.ravel(n)[:1])
    i = np.clip((field.Y1 - n - dn[0]).astype(int) + tilt[0], 0, H.shape[0] - 1); j = np.clip((e + de[0] - field.X0).astype(int) + tilt[1], 0, H.shape[1] - 1)
    o = OWN[i, j]; o = (o == 0) | (o == me)
    return H[i, j] * o, P[i, j] * o
# ---- 1. outlines of Google and Microsoft where the plan has nothing (they lie a little beside those of the plan)
MOVE = {'Google': (0.8, -0.6), 'Microsoft': (2.7, 1.5)}
V = [v for v in json.load(open('outlines.json')) if v['src'] != 'OpenStreetMap' and len(v['p']) > 2]
old = STRtree(SHAPES); fresh, FS = [], []
cand = []
for v in V:
    dx, dz = MOVE[v['src']]; o = affinity.translate(Polygon(v['p']).buffer(0), dx / M, dz / M)
    if o.is_empty or o.geom_type != 'Polygon': continue
    c = o.representative_point()
    if abs(c.x) > 104.8 or abs(c.y) > 80.8 or o.area * M * M < 24: continue
    cand.append((o.area, o, v['src']))
cand.sort(key=lambda t: -t[0]); why = collections.Counter()
taken = []
def room(o, others, gap=0.006):
    for g in others: o = o.difference(g.buffer(gap, join_style='mitre'))
    if o.is_empty: return None
    if o.geom_type != 'Polygon': o = max(getattr(o, 'geoms', [o]), key=lambda g: g.area)
    return Polygon(o.exterior).simplify(0.008) if o.geom_type == 'Polygon' else None
cells_ = collections.defaultdict(list)
def near_new(o):
    x0, z0, x1, z1 = o.bounds; seen = {}
    for i in range(int(x0 // 1), int(x1 // 1) + 1):
        for j in range(int(z0 // 1), int(z1 // 1) + 1):
            for k in cells_[(i, j)]: seen[k] = 1
    return [taken[k][0] for k in seen if taken[k][0].intersects(o)]
def keep(o, src):
    k = len(taken); taken.append((o, src)); x0, z0, x1, z1 = o.bounds
    for i in range(int(x0 // 1), int(x1 // 1) + 1):
        for j in range(int(z0 // 1), int(z1 // 1) + 1): cells_[(i, j)].append(k)
for area, o, src in cand:
    c = o.representative_point(); d = district(c.x, c.y)
    if area * M * M < (30 if d == 0 else 60): why['small'] += 1; continue
    mine = [SHAPES[i] for i in old.query(o) if SHAPES[i].intersects(o)]
    if sum(g.intersection(o).area for g in mine) > 0.35 * area: why['in the plan'] += 1; continue
    if shut(o) or any(o.intersects(c) for c in CLEARED): why['closed ground'] += 1; continue
    q = room(o, mine + near_new(o))
    if q is None or not q.is_valid or q.area < 0.6 * area or q.area * M * M < (26 if d == 0 else 50) or q.area / q.length < 0.03: why['no room'] += 1; continue
    f = free_of_streets(q)
    if f.area < 0.55 * q.area or f.area * M * M < 24: why['on a street'] += 1; continue
    a = axis(q); X, Z, _, _ = grid(q, a); m = contains_xy(q, X, Z); h, p = look_(X, Z)
    if p[m].mean() < 0.45 or np.median(h[m]) < 2.5: why['not there'] += 1; continue
    keep(q, src); why[src] += 1
print('outlines', dict(why), round(time.time() - t00, 1), 's')
# ---- a tower on a podium: the data runs from one height into the other over some metres, in the town there are just two
def tower(h, m, least=80):
    """Boxes and their heights [(box, height)] for something higher than 24 m, or None: as high everywhere."""
    top = np.percentile(h[m], 93); low = m & (h < 0.5 * top)
    if low.sum() < 0.12 * m.sum() or low.sum() < 50: return None
    mid = (np.median(h[low]) + top) / 2; t = h >= mid; t = ndimage.binary_opening(t, np.ones((4, 4)))
    if (t & m).sum() < 60: return None
    far = m & (ndimage.distance_transform_edt(~t) > 5)
    bx = tree(t * 100.0, m, least, 8, 35, 9)
    if len(bx) < 2: return None
    got = []
    for i0, i1, j0, j1 in bx:
        s = np.zeros_like(m); s[i0:i1, j0:j1] = True; s &= m
        if not s.any(): got.append(((i0, i1, j0, j1), 0)); continue
        if t[s].mean() > 0.5: v = float(np.percentile(h[s & t], 75))
        else: f = s & far; v = float(np.median(h[f])) if f.sum() > 25 else float(np.percentile(h[s], 30))
        got.append(((i0, i1, j0, j1), v))
    return got
# ---- and what no map has at all: boxes round what the data shows where nobody has drawn a house
def ring_of(poly, tilt=(0, 0)):
    q = np.array(poly.exterior.coords); e, n = where(q[:, 0], q[:, 1]); de, dn = field.shift(e[:1], n[:1])
    return Polygon(list(zip(e + de[0] + tilt[1], n + dn[0] - tilt[0]))).buffer(0)
shapes = []
for i, p in enumerate(SHAPES):
    for q in getattr(p, 'geoms', [p]):
        shapes.append((mapping(ring_of(q).buffer(2.5)), 1))
        if LEAN.get(i, (0, 0)) != (0, 0): shapes.append((mapping(ring_of(q, LEAN[i]).buffer(4)), 1))
for o, s in taken: shapes.append((mapping(ring_of(o).buffer(2.5)), 1))
for c in closed: shapes.append((mapping(ring_of(c if c.geom_type == 'Polygon' else c.convex_hull)), 1))
used = rasterize([s for s in shapes if s[0]['coordinates']], out_shape=H.shape, transform=from_origin(field.X0, field.Y1, 1, 1), fill=0, dtype='uint8')
free = (used == 0) & (P > 0.5) & (H > 4.2)
free = ndimage.binary_opening(free, structure=np.ones((7, 7)))
lab, nlab = ndimage.label(free); ids = np.arange(1, nlab + 1); size = ndimage.sum_labels(free, lab, ids); boxes_ = ndimage.find_objects(lab)
I_ = pyproj.Transformer.from_crs(32647, 4326, always_xy=True)
def unwhere(e, n):
    de, dn = field.shift(np.ravel(e)[:1], np.ravel(n)[:1]); lng, lat = I_.transform(np.asarray(e) - de[0], np.asarray(n) - dn[0])
    return (lng - 100.4905) * 2651.66, (7.018 - lat) * 2653.776
n_ml = len(taken); big = []
for x0, z0, x1, z1, t, hh in HANDBOXES: keep(turned(x0, z0, x1, z1, t), 'hand')
HIGH = {}
def near_axis(x, z):
    # the walls round here: the largest house within 50 m; else the nearest street
    p = Point(x, z); best = None
    for i in old.query(p.buffer(1.3)):
        if SHAPES[i].geom_type == 'Polygon' and SHAPES[i].area > 0.05:
            s = SHAPES[i].area ** 0.5 / (0.15 + SHAPES[i].distance(p))
            if best is None or s > best[0]: best = (s, int(i))
    if best: return axis(SHAPES[best[1]])
    k = ways.nearest(p); r = plan['roads'][k]; s = min(zip(r, r[1:]), key=lambda s: LineString(s).distance(p)); return math.atan2(s[1][1] - s[0][1], s[1][0] - s[0][0]) % (math.pi / 2)
blobs = 0
for k in range(nlab):
    if size[k] < 110: continue
    sl = boxes_[k]; r, c = np.nonzero(lab[sl] == k + 1); e, n = field.X0 + sl[1].start + c + 0.5, field.Y1 - sl[0].start - r - 0.5
    x, z = unwhere(e, n); mx, mz = float(np.mean(x)), float(np.mean(z)); d = district(mx, mz)
    if abs(mx) > 104.5 or abs(mz) > 80.5 or size[k] < (110 if d == 0 else 170): continue
    a = near_axis(mx, mz); hull = MultiPolygon([Point(float(u), float(v)).buffer(0.014) for u, v in zip(x[:: max(1, len(x) // 400)], z[:: max(1, len(x) // 400)])]).convex_hull
    X, Z, corner, back = grid(hull, a); hh, pp = look_(X, Z)
    ee, nn = where(X, Z); de, dn = field.shift(ee.ravel()[:1], nn.ravel()[:1]); ii = np.clip((field.Y1 - nn - dn[0]).astype(int), 0, H.shape[0] - 1); jj = np.clip((ee + de[0] - field.X0).astype(int), 0, H.shape[1] - 1)
    on = lab[ii, jj] == k + 1
    v = np.where(on, hh, 0)
    todo = []
    if np.percentile(hh[on], 95) > 24:
        # something high, and perhaps lower parts round it
        got = tower(v, np.ones_like(on), 70)
        if got:
            for (i0, i1, j0, j1), t in got:
                if t > 0.45 * np.percentile(hh[on], 93) and on[i0:i1, j0:j1].mean() > 0.45: todo.append(((i0, i1, j0, j1), on)); v[max(0, i0 - 4):i1 + 4, max(0, j0 - 4):j1 + 4] = 0
            rest = v > 0
            if rest.sum() > 150: todo += [(q, rest) for q in tree(v, np.ones_like(on), 70, 7, 2.6, 5)]
        else: todo = [((0, on.shape[0], 0, on.shape[1]), on)]
    else: todo = [(q, on) for q in tree(v, np.ones_like(on), 70, 7, 2.6, max(3, min(14, int(size[k] / 200) + 2)))]
    for (i0, i1, j0, j1), here in todo:
        w = here[i0:i1, j0:j1]
        if w.mean() < 0.45: continue
        # drawn in to where it really is
        rr = np.nonzero(w.mean(1) > 0.45)[0]; cc = np.nonzero(w.mean(0) > 0.45)[0]
        if not len(rr) or not len(cc): continue
        i0, i1, j0, j1 = i0 + rr[0], i0 + rr[-1] + 1, j0 + cc[0], j0 + cc[-1] + 1; w = here[i0:i1, j0:j1]
        if w.mean() < 0.6 or (i1 - i0) < 7 or (j1 - j0) < 7 or (i1 - i0) * (j1 - j0) < (80 if d == 0 else 120): continue
        o = Polygon([back(corner[0] + i, corner[1] + j) for i, j in ((i0, j0), (i1, j0), (i1, j1), (i0, j1))])
        if shut(o) or any(o.intersects(c) for c in CLEARED): why['closed ground (box)'] += 1; continue
        mine = [SHAPES[i] for i in old.query(o) if SHAPES[i].intersects(o)] + near_new(o)
        # (the boxes of one blob share their walls)
        q = room(o, mine, 0.0005)
        if q is None or not q.is_valid or q.area * M * M < 60 or q.area / q.length < 0.05: why['no room (box)'] += 1; continue
        f = free_of_streets(q)
        if f.area < 0.5 * q.area or f.area * M * M < 50: why['on a street (box)'] += 1; continue
        keep(q, 'box'); why['box'] += 1
        t = float(np.percentile(hh[i0:i1, j0:j1], 80)); HIGH[len(taken) - 1] = t if t > 24 else None
        if t > 20: big.append((round(t, 1), round(q.area * M * M), round(q.centroid.x, 2), round(q.centroid.y, 2)))
print('boxes', dict(why), round(time.time() - t00, 1), 's'); print('tall boxes', sorted(big, reverse=True)[:60])
# ---- 2 and 3. heights, and cuts where they change
GONE = set(k for s in plan['stations'] for k in s.get('gone', [])) | set(plan.get('gone', []))
HAND = {i for i, v in SIGNED.items() if any('*' not in s.split(' ')[0] for s in v)}
ASIS = {S_STATION, S_CENTRAL, S_LEE, S_BUS, S_POLICE, S_TERMINAL}  # modelled by hand
WHOLE = {S_IND, S_ROOF, S_MALL, S_MARKET}  # one hall: as high as it is measured, no floors
ONE = {64}  # โรบินสัน: the higher half behind is the same department store, no hotel
SACRED = {S_TEMPLE, S_MOSQUE, S_SHRINE}
all_ = [(SHAPES[i], B[i][0], i) for i in range(N0)]
for k, (o, src) in enumerate(taken):
    c = o.centroid; d = district(c.x, c.y); a = o.area * M * M
    st = S_SHOP
    if d > 0 and a < (400 if d > 1 else 220) and len(o.exterior.coords) <= 9: st = S_HOUSE
    elif a > 3000: st = S_IND if d > 0 else S_MALL
    all_.append((o, st, None))
out = [None] * N0; extra = []; note = collections.Counter(); weak = []; cutlist = []
def styled(st, n, area, d):
    """What a house of n floors looks like."""
    if st == S_HOUSE and n >= 4: st = S_TALL if n >= 6 or area > 260 else S_SHOP
    if st == S_SHOP and (n >= 8 or (n >= 6 and area > 420)): st = S_TALL
    return st
def flats(st, n, i, q):
    """A tower of flats, where it is known to be one."""
    if n < 7 or st in (S_EDU, S_HOSP): return st
    return S_CONDO if i in CONDO or any(q.distance(Point(p)) < 0.3 for p in CONDO_AT) else st
def whole(h): return round(min(30, max(4, h + 0.4)) * 2) / 2
for g, (poly, st, i) in enumerate(all_):
    if i is not None and (i in GONE or i in HAND or st in ASIS): out[i] = B[i]; note['as it was'] += 1; continue
    if poly.geom_type != 'Polygon':
        if i is not None: out[i] = B[i]
        continue
    area = poly.area * M * M; c0 = poly.centroid; d = district(c0.x, c0.y)
    a = axis(poly); X, Z, corner, back = grid(poly, a); m = contains_xy(poly, X, Z)
    if m.sum() < 4:
        if i is not None: weak.append((i, st, c0.x, c0.y))
        continue
    tilt = LEAN.get(i, (0, 0)) if i is not None else (0, 0)
    h, p = look_(X, Z, tilt, -1 if i is None else i + 1)
    if i is None and np.percentile(h[m], 95) > 21: tilt = lean(poly, me=-1); h, p = look_(X, Z, tilt, -1)
    lo, hi, there = measure(h, p, m)
    if there < 0.3:
        if i is not None: weak.append((i, st, c0.x, c0.y))
        continue
    lv = None
    if i in KNOWN:
        try: lv = round(float(KNOWN[i][0]))
        except (TypeError, ValueError): pass
    if st in SACRED:
        q = B[i][:]; q[1] = round(min(13.5, max(4.5, lo + 0.3)) * 10); out[i] = q; note['temple'] += 1; continue
    done = False
    # large enough to be more than one: cut it, if its roofs differ (what lies under the widened streets does not count)
    if i not in WHOLES and (area > 230 and st != S_ROOF and lv is None) or (i not in WHOLES and area > 900 and st not in (S_ROOF, S_IND)):
        f = free_of_streets(poly); mm = m & contains_xy(f.buffer(0.002), X, Z) if not f.is_empty else m
        if mm.sum() > 120:
            vals = None; bx = []
            if np.percentile(h[mm], 95) > 24:
                got = tower(h, mm)
                if got: bx = [q for q, _ in got]; vals = [v for _, v in got]
            else: bx = tree(h, mm & (p > 0.35), 90 if area < 1500 else 140, 8, 2.7 if st != S_IND else 4, int(min(14, 2 + area / 260)))
            if len(bx) > 1:
                ps = parts(poly, a, bx, corner, back)
                if ps:
                    bits = []
                    for k, q in ps:
                        i0, i1, j0, j1 = bx[k]; s = np.zeros_like(m); s[i0:i1, j0:j1] = True; s &= m
                        # away from the cuts the data is clear; along them it runs from one height into the other
                        e = np.zeros_like(m); e[i0 + (2 if i0 else 0):i1 - (2 if i1 < m.shape[0] else 0), j0 + (2 if j0 else 0):j1 - (2 if j1 < m.shape[1] else 0)] = True
                        l, u, t = measure(h, p, s & e if (s & e).sum() > 30 else s)
                        v = vals[k] if vals else u if l > 20 else l
                        bits.append([q, v, t])
                    # crumbs go to the neighbour they share most wall with; then equal ones are joined
                    def join(test):
                        again = True
                        while again:
                            again = False
                            for x in range(len(bits)):
                                best = None
                                for y in range(len(bits)):
                                    if x == y or not test(bits[x], bits[y]): continue
                                    l = bits[x][0].intersection(bits[y][0]).length
                                    if l * M > 1.5 and (best is None or l > best[0]): best = (l, y)
                                if best:
                                    y = best[1]; u = unary_union([bits[x][0], bits[y][0]])
                                    if u.geom_type != 'Polygon' or u.interiors: continue
                                    big_, small = (x, y) if bits[x][0].area > bits[y][0].area else (y, x)
                                    bits[big_] = [u, bits[big_][1], bits[big_][2]]; bits.pop(small); again = True; break
                    join(lambda s, t: s[0].area * M * M < 40)
                    top = max(s[1] for s in bits)
                    if top > 24:
                        for s in bits:
                            if s[1] > 0.74 * top: s[1] = top
                    same = (lambda s, t: whole(s[1]) == whole(t[1])) if st in WHOLE else (lambda s, t: floors(s[1], st) == floors(t[1], st))
                    join(same)
                    if len(bits) > 1:
                        rows = []; peak = max(s[1] for s in bits)
                        for q, v, t in sorted(bits, key=lambda s: -s[0].area):
                            ar = q.area * M * M
                            if st in WHOLE and (v < 17 or i in ONE): s2, hh = st, whole(v)
                            else: n = FLOORS[i] if i in FLOORS and v == peak else floors(v, st); s2 = flats(S_TALL if st in WHOLE else styled(st, n, ar, d), n, i, q); hh = height(n, s2)
                            r = row(s2, hh, list(q.exterior.coords)[:-1])
                            if r: rows.append(r)
                        if len(rows) > 1:
                            if i is None: extra += rows
                            else: out[i] = rows[0]; extra += rows[1:]
                            done = True; note['cut'] += 1; note['pieces'] += len(rows); cutlist.append((i, round(area), [r[1] / 10 for r in rows], round(c0.x, 2), round(c0.y, 2)))
    if done: continue
    v = hi if lo > 20 else lo
    if i is not None and v > 20 and area < 120 and st != S_TALL: weak.append((i, st, c0.x, c0.y)); continue
    if i is None and HIGH.get(g - N0): v = HIGH[g - N0]
    if i is None and taken[g - N0][1] == 'hand': v = next(b[5] for b in HANDBOXES if abs(b[0] - c0.x) < 0.02 and abs(b[1] - c0.y) < 0.02)
    lv = FLOORS.get(i, lv)
    if st in WHOLE and lv is None and v < 17: s2, hh = st, whole(v)
    else: n = lv or floors(v, st); s2 = flats(st if st in (S_EDU, S_HOSP, S_GOV) else S_TALL if st in WHOLE else styled(st, n, area, d), n, i, poly); hh = height(n, s2)
    if i is None and v > 24 and area < 150 and taken[g - N0][1] != 'hand': note['edge of a tower'] += 1; continue
    if i is None:
        r = row(s2, hh, list(poly.exterior.coords)[:-1])
        if r: extra.append(r)
    else: out[i] = [s2, round(hh * 10)] + B[i][2:]
    note['whole'] += 1
# those of which the data shows nothing (trees over them, or gone since): like the houses round them
cells2 = collections.defaultdict(list)
for i in range(N0):
    if out[i] and i not in GONE and i not in HAND and out[i][0] in (S_HOUSE, S_SHOP): cells2[(out[i][0], int(B[i][2] // 100), int(B[i][3] // 100))].append(out[i][1])
for i, st, x, z in weak:
    v = []
    for r in (1, 2, 4):
        for u in range(-r, r + 1):
            for w in range(-r, r + 1): v += cells2[(st, int(x // 1) + u, int(z // 1) + w)]
        if len(v) >= 5: break
        v = []
    q = B[i][:]
    if st in (S_HOUSE, S_SHOP) and v: q[1] = int(sorted(v)[len(v) // 2])
    out[i] = q; note['like the neighbours'] += 1
for i in range(N0):
    if out[i] is None: out[i] = B[i]; note['left'] += 1
plan['buildings'] = out + extra
if len(plan['buildingStyles']) == S_CONDO: plan['buildingStyles'].append({'name': 'คอนโดมิเนียม', 'walls': ['#f0eee8', '#e6e2d8', '#dfe3e4', '#e9e0d1', '#dad7cf'], 'roofs': ['#aeb1b2', '#a09f9b']})
print(dict(note), 'new at the end', len(extra), 'all', len(plan['buildings']), round(time.time() - t00, 1), 's')
json.dump(plan, open('plan-houses.json', 'w'), ensure_ascii=False, separators=(',', ':')); json.dump(cutlist, open('cuts.json', 'w'))
cnt = collections.Counter((b[0], b[1]) for b in plan['buildings']); print(cnt.most_common(40))
