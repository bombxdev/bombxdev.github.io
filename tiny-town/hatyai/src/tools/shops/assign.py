# every shop gets the bay of the row of houses that it most likely has in reality
import json, math, os, sys, collections
import numpy as np
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import min_weight_full_bipartite_matching
from shapely.geometry import Polygon, Point
from shapely.strtree import STRtree
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from streets import place as streets_of, away, plan
import malls
S = os.environ['HATYAI_WORK'].rstrip('/') + '/'
SRC = sys.argv[1] if len(sys.argv) > 1 else S + 'merged.json'
OUT = sys.argv[2] if len(sys.argv) > 2 else S + 'placed.json'
M = json.load(open(SRC)); B = json.load(open(S + 'bays.json'))
NAMES = plan['roadNames']
houses = plan['buildings']
polys = []
for h in houses:
    x, z, pts = 0, 0, []
    for i in range(2, len(h) - 1, 2):
        x += h[i]; z += h[i + 1]; pts.append((x / 100, z / 100))
    try:
        p = Polygon(pts); p = p if p.is_valid else p.buffer(0)
    except Exception: p = Polygon()
    polys.append(p)
tree = STRtree(polys)
def inside(x, z):
    q = Point(x, z)
    for k in tree.query(q):
        if polys[k].contains(q): return int(k)
    return -1
# walls that carry shops: rows of shops, high houses, sheds, small houses; the big stores, temples and offices look after themselves
OPEN = {0: 0.16, 1: 0, 2: 0.05, 8: 0.12, 9: 0.3, 13: 0.3}
BIG = {10, 14, 15, 13, 12, 16, 18, 7, 3}
# … but a bank or a 7-Eleven whose place on such a house OpenStreetMap knows to the metre stands there (big stores, hospitals,
# the houses of the university)
HOME = {10, 7, 3}
land = [(l['kind'], l['at'][0], l['at'][1]) for l in plan['landmarks']]
CELL = 0.4
grid = collections.defaultdict(list)
every = collections.defaultdict(list)
for i, b in enumerate(B):
    if b[5] in HOME or b[5] in OPEN: every[(math.floor(b[0] / CELL), math.floor(b[1] / CELL))].append(i)
    if b[5] not in OPEN: continue
    if b[6] == 2: continue           # nothing in front of it: the back of a row
    grid[(math.floor(b[0] / CELL), math.floor(b[1] / CELL))].append(i)
def rate(r):
    # (life: how likely it is still there, now/shops.py)
    q = 1.2 * r['life'] if 'life' in r else min(r['c'], 1.2)
    q += 0.22 * min(r.get('m', 1) - 1, 2) + (0.2 if r['sure'] else 0) + (0.1 if r['s'] else 0)
    if r['k'] in ('shop', 'office', 'tutor', 'law', 'farm'): q -= 0.3
    if r.get('hand'): q += 2
    return q
REACH = 1.15
# the address names a street that has houses a little farther on: pins are often set by eye, a street is known by heart
FAR = 4.5
along = collections.defaultdict(list)
for i, b in enumerate(B):
    if b[5] in OPEN and b[6] != 2 and b[10] >= 0 and NAMES[b[10]]: along[NAMES[b[10]]].append(i)
along = {n: (np.array(v), np.array([B[i][:2] for i in v], float)) for n, v in along.items()}
# a spot known to the metre: any wall close to it will do, also one that looks out on a yard
def closest(r, h):
    i, j = math.floor(r['x'] / CELL), math.floor(r['z'] / CELL)
    out = []
    for a in range(i - 2, i + 3):
        for b in range(j - 2, j + 3):
            for q in every.get((a, b), ()):
                e = B[q]; d = math.hypot(e[0] - r['x'], e[1] - r['z'])
                if d < 0.62: out.append((d + 0.05 * e[6] + (0 if e[4] == h else 0.22), q))
    return sorted(out)[:36]
# the walls of the shopping centres, for the shops inside them
centre = []
for m in malls.MALLS:
    ids = {inside(*at) for at in m['homes']} - {-1}
    assert len(ids) == len(m['homes']), m['name']
    centre.append((ids, [q for q, e in enumerate(B) if e[4] in ids and malls.free(m, e)]))
around = [[polys[inside(*at)] for at in ([m['at']] if not m['homes'] else m['homes']) if inside(*at) >= 0] for m in malls.MALLS]
def tenant(r):
    # the centre a shop is in: as its name or address says; a shop of a chain also if it is only a few steps from one
    if r.get('mall') is not None: return r['mall']
    if r.get('osm') or not malls.CHAINS.search(r['raw']): return None
    p = Point(r['x'], r['z'])
    return next((i for i, near in enumerate(around) if any(h.distance(p) < malls.MALLS[i].get('near', 0.6) for h in near)), None)
def add(r, found):
    i = len(info); info.append(r)
    for c, q in found[:36]: rows.append(i); cols.append(q); cost.append(c + 0.001)
rows, cols, cost = [], [], []
info = []
lost = collections.Counter()
# which of them show: one of a trade, the chains first
shown = set()
trades = [{r['k'] for r in M if r.get('osm') and inside(r['x'], r['z']) in ids} for ids, _ in centre]
for r in sorted((r for r in M if not r.get('osm') and tenant(r) is not None), key=lambda r: (not malls.CHAINS.search(r['raw']), -rate(r))):
    i = tenant(r)
    if len([1 for a, b in shown if a == i]) >= malls.MALLS[i].get('most', 0) or r['k'] in trades[i] or r['k'] in ('shop', 'office') or malls.UP.search(r['raw'] + ' | ' + r['a']): continue
    shown.add((i, id(r))); trades[i].add(r['k'])
for r in M:
    r['w'] = rate(r)
    names, family = streets_of(r['a'])
    r['st'] = sorted(names)[0] if names else None
    h = r.get('home')
    if h is None or polys[h].distance(Point(r['x'], r['z'])) > 0.35: # (the house it stood on may have been divided since)
        k = inside(r['x'], r['z']); h = k if k >= 0 or h is None else h
    r['h'] = h
    t = tenant(r)
    if t is not None and not r.get('osm'):
        found = [] if (t, id(r)) not in shown else sorted((min(1.1, 0.3 * math.hypot(B[q][0] - r['x'], B[q][1] - r['z'])) + (0.5 if B[q][6] == 2 and 'only' not in malls.MALLS[t] else 0), q) for q in centre[t][1])
        if found: add(r, found)
        else: lost['inside a shopping centre'] += 1
        continue
    if h >= 0 and houses[h][0] in BIG and not r.get('hand'):
        found = closest(r, h) if r.get('osm') and houses[h][0] in HOME else []
        if found: add(r, found)
        else: lost['inside something big'] += 1
        continue
    if r.get('spot'): # (looked up by hand: the nearest wall, whatever lies before it)
        found = closest(r, inside(r['x'], r['z']))
        if found: add(r, found); continue
    ci, cj = math.floor(r['x'] / CELL), math.floor(r['z'] / CELL)
    k = int(REACH / CELL) + 1
    found = []
    direct = []
    for n in names:
        if n not in along: continue
        ids, at = along[n]; d = np.hypot(at[:, 0] - r['x'], at[:, 1] - r['z'])
        for q in np.argsort(d)[:30]:
            if REACH < d[q] < FAR: direct.append((0.5 + 0.12 * float(d[q]) + OPEN[B[ids[q]][5]] + (0.15 if B[ids[q]][11] > 0.5 else 0), int(ids[q])))
            elif d[q] <= REACH: direct.append(None)
    if r.get('osm') or None in direct: direct = [] # (a spot known to the metre, or the street is right here)
    for a in range(ci - k, ci + k + 1):
        for b in range(cj - k, cj + k + 1):
            for q in grid.get((a, b), ()):
                e = B[q]
                d = math.hypot(e[0] - r['x'], e[1] - r['z'])
                if d > REACH: continue
                c = d + OPEN[e[5]]
                name = NAMES[e[10]] if e[10] >= 0 else None
                # (a lane without a name may well belong to the street of the address, a lane of another name does not)
                if names: c += 0 if name in names else 0.4 if not name else 0.25 if name in family else 0.9 if direct else 0.4
                elif family: c += 0 if not name else 0.1 if name in family else 0.3
                elif not name: c += 0.1
                if e[11] > 0.5: c += 0.15
                if h >= 0: c += 0 if e[4] == h else 0.22
                if e[6] == 1: c += 0.03
                found.append((c, q))
    found += direct
    if not found and r.get('osm'): found = closest(r, h)
    if not found: lost['no wall near'] += 1; continue
    found.sort(); add(r, found)
n = len(info)
# not to be placed at all costs as much as the shop is worth
for i, r in enumerate(info):
    rows.append(i); cols.append(len(B) + i); cost.append(0.75 + 0.5 * r['w'])
A = coo_matrix((cost, (rows, cols)), shape=(n, len(B) + n)).tocsr()
ri, ci = min_weight_full_bipartite_matching(A)
place = {}                             # bay → shop
for i, q in zip(ri, ci):
    if q < len(B): place[int(q)] = info[i]; info[i]['bay'] = int(q)
    else: lost['no room'] += 1
print(len(M), 'placed', len(place), dict(lost))
# who stands beside whom: bays whose middles are one house apart and that look the same way
near = collections.defaultdict(list)
where = collections.defaultdict(list)
known = {B[r['bay']][4] for r in info if r.get('spot') and 'bay' in r}
for q, b in enumerate(B):
    if b[5] in OPEN and b[6] != 2 or b[5] in HOME or b[4] in known: where[(math.floor(b[0] / 0.15), math.floor(b[1] / 0.15))].append(q)
def beside(q):
    if q in near: return near[q]
    b = B[q]; i, j = math.floor(b[0] / 0.15), math.floor(b[1] / 0.15)
    out = []
    for a in range(i - 1, i + 2):
        for c in range(j - 1, j + 2):
            for p in where.get((a, c), ()):
                if p == q: continue
                e = B[p]
                if math.hypot(e[0] - b[0], e[1] - b[1]) < 0.135 and e[2] * b[2] + e[3] * b[3] > 0.6: out.append(p)
    near[q] = out
    return out
WIDE = {'hotel': 3, 'bank': 2, 'food': 2, 'grill': 2, 'seafood': 2, 'china': 2, 'cars': 3, 'bike': 2, 'furniture': 2, 'karaoke': 2, 'hardware': 2, 'tyre': 2, 'repair': 2, 'carwash': 2, 'mini': 2, 'seven': 2, 'west': 2, 'japan': 2, 'korea': 2, 'bar': 2, 'gym': 2, 'dimsum': 2, 'porridge': 2, 'electric': 2, 'curtain': 2, 'vet': 2, 'exchange': 1, 'apart': 2, 'hostel': 2}
SAME = {'rice': 'food', 'china': 'food', 'vegan': 'food', 'hostel': 'hotel', 'apart': 'hotel', 'barber': 'beauty', 'parts': 'repair', 'bikefix': 'repair', 'juice': 'tea', 'tea': 'tea', 'office': 'law', 'insure': 'law', 'estate': 'law', 'loan': 'bank', 'kids': 'clothes', 'uniform': 'clothes', 'grocery': 'grocery', 'shop': 'grocery', 'gift': 'gift', 'toy': 'gift', 'dental': 'clinic', 'nail': 'beauty', 'cosmetic': 'cosmetic', 'mini': 'seven', 'atm': 'bank', 'textile': 'textile', 'ice': 'dessert', 'computer': 'phone', 'stationery': 'book', 'paint': 'hardware', 'courier': 'courier', 'post': 'courier', 'keys': 'hardware'}
def look(r): return SAME.get(r['k'], r['k'])
def clash(q, r, but=None):
    return [p for p in beside(q) if p in place and place[p] is not r and place[p] is not but and look(place[p]) == look(r)]
moved = dropped = kept = 0
for turn in range(4):
    again = 0
    for r in sorted((r for r in info if 'bay' in r), key=lambda r: r['w']):
        q = r['bay']
        if not clash(q, r): continue
        again += 1
        b = B[q]
        # another free bay a few steps on, in the same street, whose neighbours sell something else
        best = None
        i, j = math.floor(b[0] / 0.15), math.floor(b[1] / 0.15)
        for a in range(i - 5, i + 6):
            for c in range(j - 5, j + 6):
                for p in where.get((a, c), ()):
                    if p in place: continue
                    e = B[p]
                    if e[10] != b[10] or (e[5] in HOME or b[5] in HOME) and e[4] != b[4]: continue
                    d = math.hypot(e[0] - r['x'], e[1] - r['z']) + OPEN.get(e[5], 0) + 0.6 * (1 - (e[2] * b[2] + e[3] * b[3]))
                    if math.hypot(e[0] - b[0], e[1] - b[1]) > 0.75: continue
                    if (best is None or d < best[0]) and not clash(p, r): best = (d, p)
        if best:
            del place[q]; place[best[1]] = r; r['bay'] = best[1]; moved += 1; continue
        # change places with the neighbour's neighbour
        done = False
        for p in sorted(where_ for where_ in {x for y in beside(q) for x in beside(y)} | set(beside(q)) if where_ in place and place[where_] is not r):
            o = place[p]
            if look(o) == look(r): continue
            place[q], place[p] = o, r
            if not clash(p, r) and not clash(q, o):
                o['bay'], r['bay'] = q, p; done = True; moved += 1; break
            place[q], place[p] = r, o
        if done: continue
        if r['w'] < 1.25 and turn > 0:
            del place[q]; del r['bay']; dropped += 1
    print('turn', turn, 'side by side', again)
    if not again: break
print('moved', moved, 'dropped', dropped, 'left', sum(1 for r in info if 'bay' in r and clash(r['bay'], r)))
# the big ones take what is free beside them, in their own house and row
order = sorted((r for r in info if 'bay' in r), key=lambda r: -r['w'])
taken = set(place)
for r in order:
    q = r['bay']; b = B[q]; r['bays'] = [q]
    want = WIDE.get(r['k'], 1)
    if r['k'] in ('food', 'cafe', 'clinic') and r['w'] > 1.35: want = max(want, 2)
    while len(r['bays']) < want:
        ok = None
        for e in (r['bays'][-1], r['bays'][0]):
            for p in beside(e):
                if p in taken or B[p][4] != b[4] or B[p][8] != b[8]: continue
                # leave the last gap between two of a kind
                if [x for x in beside(p) if x in place and place[x] is not r and look(place[x]) == look(r)]: continue
                if ok is None or abs(B[p][9] - b[9]) < abs(B[ok][9] - b[9]): ok = p
            if ok is not None: break
        if ok is None: break
        r['bays'].append(ok); r['bays'].sort(key=lambda p: B[p][9]); taken.add(ok); place[ok] = r
P = []
for r in info:
    if 'bay' not in r: continue
    b = [B[q] for q in r['bays']]
    P.append({**{k: r[k] for k in ('n', 's', 'zh', 'k', 'x', 'z', 'a', 'st', 'c', 'raw', 'sure', 'cat', 'brand')}, 'w': round(r['w'], 2), 'm': r.get('m', 1), 'osm': r.get('osm', 0), 'bays': r['bays'], 'px': round(sum(q[0] for q in b) / len(b), 3), 'pz': round(sum(q[1] for q in b) / len(b), 3), 'house': b[0][4], 'face': NAMES[b[0][10]] if b[0][10] >= 0 else None, 'ri': b[0][10]})
json.dump(P, open(OUT, 'w'), ensure_ascii=False)
off = np.array([math.hypot(p['px'] - p['x'], p['pz'] - p['z']) for p in P])
print(len(P), 'shops on', len(taken), 'bays; metres off: median %.1f, 80%% %.1f, 95%% %.1f' % tuple(np.percentile(off, [50, 80, 95]) * 41.667))
wrong = sum(1 for p in P if p['st'] and p['face'] != p['st']); print('address names another street', wrong, 'of', sum(1 for p in P if p['st']))
core = [b for i, b in enumerate(B) if -63 < b[0] < -41 and 6 < b[1] < 64 and b[5] in (1, 2, 8, 0) and b[11] < 0.4]
t = collections.Counter(); f = collections.Counter()
for i, b in enumerate(B):
    if -63 < b[0] < -41 and 6 < b[1] < 64 and b[5] in OPEN and b[6] != 2 and b[11] < 0.4:
        n = NAMES[b[10]] if b[10] >= 0 else '-'; t[n] += 1; f[n] += i in taken
print('; '.join(f'{n} {f[n]}/{t[n]}' for n, _ in t.most_common(50)))
