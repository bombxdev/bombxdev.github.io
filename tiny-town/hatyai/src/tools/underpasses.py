"""Streets that pass under the railway, and the railway that is carried over them.

Until version 17 the railway lay flat on the ground and every street simply ran across it. In OpenStreetMap (22 December
2026) none of them does: inside this map seven streets pass UNDER the railway (railway=rail with bridge=yes, layer=1, or
the street with tunnel=yes). This takes the plan of version 17 and writes one with

  1. `underpasses`: the two streets that go down below the ground, as cross sections from wall to wall
  2. `railway`: where the track lies higher than the ground: its height, the bank it lies on, and its bridges
  3. the streets that the plan had on the railway's own ground, moved beside it
  4. the houses that stood on the track: cut back, or gone (`gone`), so that no train drives through a house any more
  5. no signs of a level crossing at these places, the label of the black bridge where the railway really crosses the
     canal, two new places to start from

    python3 underpasses.py ../../output/hatyai-plan-v17.json new-plan.json
    node ../scripts/letters.mjs FONTS ../assets/letters.js new-plan.json      (the letters that the boards need)

Where the bridges are, and how long, is from the map. How deep a street goes and how high the track lies is NOT: no
source gives it. They are chosen so that every vehicle of the town just fits through (its lorry is 2.75 m high, drawn half
as large again), with gradients that a street and a railway can have.
"""
import json, math, sys

P = json.load(open(sys.argv[1]))
if P.get('railway'): sys.exit('this plan has its underpasses already')
ROADS, RAILS, B = P['roads'], P['rails'], P['buildings']
CLASS, ONEWAY, NAMES = P['roadClass'], P['roadOneway'], P['roadNames']

# from the road to the underside of a bridge: 0.113 (4.7 m on the scale of the town). The deck is 0.022 thick
ROOM, DECK, ROAD = 0.113, 0.022, 0.003
UP = ROOM + DECK + ROAD  # how high the track lies over a street that stays on the ground
TOP = 0.115  # half the width of the bank at the top
OWN = 0.16  # so far from the middle of the track the ground is the railway's: no house stands on it

# The bridges of the railway: [rail, from, to, look]. Distances along the rail; the stretches are those of the map, drawn out
# a little where a street of the town is wider than the real one
BRIDGES = [
    (0, 32.27, 32.86, 'girder'),    # ถนนนิพัทธ์ภักดี (way 321674140)
    (0, 35.86, 36.78, 'girder'),    # ถนนจันทร์วิโรจน์ and คลองเตย (102006996)
    (0, 50.62, 51.86, 'girder'),    # ถนนศรีภูวนารถ (102007096)
    (0, 103.60, 104.12, 'slab'),    # อุโมงค์กัลยาณมิตร (1351235557)
    (0, 128.04, 131.62, 'girder'),  # a street without a name on the map, off ถนนโชคสมาน 5 (1420031244)
    (0, 149.10, 151.36, 'truss'),   # ถนนสาครมงคล and คลองอู่ตะเภา: สะพานดำ (243079604)
    (1, 0.12, 1.80, 'girder'),      # a street without a name on the map, and คลองหวะ (155690220)
    (1, 26.88, 27.82, 'girder'),    # ถนนศรีภูวนารถ (102007099)
]
# where a bridge of several spans has its piers (they have to stand clear of the streets and of the middle of the water)
PIERS = {(0, 128.04): [128.62, 129.2, 129.78, 130.36], (0, 149.10): [149.86, 151.17], (1, 0.12): [1.2], (0, 35.86): []}

# The height of the track, [distance along the rail, height]: level from one of these points to the next, or a ramp
SRI, KAN = 0.10, 0.035  # how deep ถนนศรีภูวนารถ and อุโมงค์กัลยาณมิตร go down
RISE = [
    (0, [(26.7, 0), (31.9, UP), (37.1, UP), (48.4, UP - SRI), (52.6, UP - SRI), (56.5, 0)]),
    (0, [(100.0, 0), (103.4, UP - KAN), (104.3, UP - KAN), (108.0, 0)]),
    (0, [(118.0, 0), (127.8, UP), (131.8, UP), (138.0, 0.055), (142.0, 0.055), (148.7, UP), (151.7, UP), (156.67, 0.055)]),
    (1, [(0, UP), (2.0, UP), (7.2, 0)]),
    # (north of the bridge both tracks run into the yard side by side, one as high as the other)
    (1, [(23.2, 0), (26.2, UP - SRI), (28.84, UP - SRI), (32.5, 0)]),
]
# ---- lines -------------------------------------------------------------------------------------------------------------
def cum(p):
    n = [0]
    for a, b in zip(p, p[1:]): n.append(n[-1] + math.dist(a, b))
    return n
def at(p, n):
    """the point of a line at a distance along it, and its direction there"""
    c = cum(p)
    for i in range(len(p) - 1):
        if n <= c[i + 1] or i == len(p) - 2:
            l = c[i + 1] - c[i]; t = (n - c[i]) / l
            return p[i][0] + t * (p[i + 1][0] - p[i][0]), p[i][1] + t * (p[i + 1][1] - p[i][1]), (p[i + 1][0] - p[i][0]) / l, (p[i + 1][1] - p[i][1]) / l
def beside(p, n, off):
    """a point beside a line: off to the right of its direction (- to the left)"""
    x, z, u, w = at(p, n)
    return x - w * off, z + u * off
def locate(p, x, z):
    """where a point lies at a line: (how far away, how far along, how far to the right)"""
    best, run = (9e9, 0, 0), 0
    for a, b in zip(p, p[1:]):
        dx, dz = b[0] - a[0], b[1] - a[1]; l = math.hypot(dx, dz)
        t = max(0, min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / l / l)); ex, ez = x - a[0] - dx * t, z - a[1] - dz * t; d = math.hypot(ex, ez)
        if d < best[0]: best = (d, run + t * l, (-dz * ex + dx * ez) / l)
        run += l
    return best
def widths(i):
    """half the width of a street with its pavement, and of its asphalt (scene.js: roadW)"""
    k, a = {'major': (0.62, 0.5), 'mid': (0.4, 0.31), 'minor': (0.24, 0.18)}[CLASS[i]]
    return (k * 0.55 / 2, a * 0.52 / 2) if ONEWAY[i] == 2 else (k / 2, a / 2)
def ramp(f, r=0.25):
    """from 0 to 1 at an even gradient, rounded off at both ends"""
    f = max(0, min(1, f))
    if f < r: return f * f / (2 * r * (1 - r))
    if f > 1 - r: return 1 - (1 - f) ** 2 / (2 * r * (1 - r))
    return (f - r / 2) / (1 - r)
def profile(points, n):
    if n <= points[0][0]: return points[0][1]
    for (a, y0), (b, y1) in zip(points, points[1:]):
        if n <= b: return y0 + (y1 - y0) * ramp((n - a) / (b - a))
    return points[-1][1]
def outline(b):
    p = [(b[2] / 100, b[3] / 100)]
    for i in range(4, len(b), 2): p.append((p[-1][0] + b[i] / 100, p[-1][1] + b[i + 1] / 100))
    return p
def area(p): return sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(p, p[1:] + p[:1])) / 2
def within(p, x, z):
    r = False
    for (ax, az), (bx, bz) in zip(p, p[1:] + p[:1]):
        if (az > z) != (bz > z) and x < (bx - ax) * (z - az) / (bz - az) + ax: r = not r
    return r
def cut(p, f):
    """the part of a polygon where f is not below 0"""
    out = []
    for a, b in zip(p, p[1:] + p[:1]):
        u, v = f(*a), f(*b)
        if u >= 0: out.append(a)
        if u * v < 0: t = u / (u - v); out.append((a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])))
    return out

# ---- 1. the streets that the plan had on the railway's ground -------------------------------------------------------------
# Drawn half as wide again as life, they ran along on the track itself. Now they keep beside its bank.
rail = lambda k, n, off: tuple(round(v, 3) for v in beside(RAILS[k], n, off))
def shift(i, moves):
    for k, p in moves.items(): ROADS[i][k] = [round(v, 3) for v in p]
# ถนนนิพัทธ์ภักดี comes down to the railway, runs along it and passes under it. There is only room for a narrow street between
# the bank and the houses: from where it reaches the railway on it is one of its own
cutoff = next(k for k, p in enumerate(ROADS[339]) if tuple(p) == (-47.22, 66.6))
ROADS[339] = ROADS[339][:cutoff] + [[-47.17, 66.2]]
NEW = len(ROADS)
corner = rail(0, 32.76, 0.262)
ROADS.append([[-47.17, 66.2], list(rail(0, 34.56, 0.262)), list(corner)])
CLASS.append('minor'); ONEWAY.append(0); NAMES.append(NAMES[339])
ROADS[152] = [list(corner), ROADS[152][-1]]
CLASS[152] = 'minor'
P['links'] += [NEW, 152]
ROADS[2243][:3] = [list(corner), list(rail(0, 31.72, 0.262)), list(rail(0, 31.14, 0.262))]
# ถนนสาครมงคล beside the bank, before and behind the bridge
k = next(k for k, p in enumerate(ROADS[496]) if tuple(p) == (-98.97, -25.57))
shift(496, {k: rail(0, 149.36, -0.355), k + 1: rail(0, 148.68, -0.362)})
# three small streets along the track
shift(976, {0: (-105.4, -28.7), 1: (-105.34, -28.67), 2: rail(0, 152.17, -0.29)})
k = len(ROADS[800]) - 1
shift(800, {k - 1: rail(0, 135.15, 0.262), k: rail(0, 141.07, 0.262)} if tuple(ROADS[800][k - 1]) == (-85.92, -19.86) else {})
k = next(k for k, p in enumerate(ROADS[2225]) if tuple(p) == (-39.4, 72.52))
shift(2225, {k: rail(0, 24.82, 0.262), k + 1: rail(0, 25.18, 0.262), k + 2: rail(0, 26.05, 0.262), k + 3: rail(0, 26.2, 0.262)})
MOVED = [NEW, 152, 2243, 496, 976, 800, 2225]

# ---- 2. streets below the ground ------------------------------------------------------------------------------------------
# A row every tenth of a unit from wall to wall: [x, z of its left end, x, z of its right end, depth]. `ways`: the roads of the
# carriageway on the left, one after the other, and of the one on the right
def dig(name, at_, left, right, x0, x1, x2, x3, depth, step=0.1):
    """left, right: the two carriageways as lines from west to east. Down from x0 to x1, up again from x2 to x3"""
    WEST = min(widths(i)[0] for i in left[0]) + 0.003
    a, b = left[1], right[1]
    n = lambda x: next(c + (x - p[0]) / (q[0] - p[0]) * math.dist(p, q) for p, q, c in zip(a, a[1:], cum(a)) if p[0] <= x <= q[0])
    n0, n1, n2, n3 = n(x0), n(x1), n(x2), n(x3)
    count = round((n3 - n0) / step)
    marks = sorted({n0 + (n3 - n0) * k / count for k in range(count + 1)})
    rows = []
    for m in marks:
        x, z, _, _ = at(a, m)
        d, q, _ = locate(b, x, z)
        u, w, _, _ = at(b, q)
        dx, dz = (u - x) / d, (w - z) / d
        deep = depth * min(ramp((m - n0) / (n1 - n0)), ramp((n3 - m) / (n3 - n2)))
        rows.append([round(x - dx * WEST, 3), round(z - dz * WEST, 3), round(u + dx * WEST, 3), round(w + dz * WEST, 3), round(deep, 4)])
    P.setdefault('underpasses', []).append({'name': name, 'at': at_, 'ways': [left[0], right[0]], 'rows': rows})
def chain(*ids):
    line = []
    for i in ids: line += [tuple(p) for p in (ROADS[i] if not line or math.dist(ROADS[i][0], line[-1]) < 0.02 else ROADS[i][::-1]) if not line or math.dist(p, line[-1]) > 0.02]
    return line if line[0][0] < line[-1][0] else line[::-1]
dig('ทางลอดใต้ทางรถไฟ ถนนศรีภูวนารถ', [-58.35, 54.07], ([4094], chain(4094)), ([68], chain(68)), -60.72, -59.35, -57.0, -54.62, SRI)
dig('อุโมงค์กัลยาณมิตร', [-66.03, 2.21], ([4111, 537, 269], chain(4111, 537, 269)), ([268, 538, 4112], chain(268, 538, 4112)), -66.64, -66.19, -65.86, -65.33, KAN)

# ---- 3. the houses ---------------------------------------------------------------------------------------------------------
gone, trimmed = [], []
boxes = {}
for i, b in enumerate(B):
    p = outline(b)
    boxes[i] = (min(q[0] for q in p), max(q[0] for q in p), min(q[1] for q in p), max(q[1] for q in p))
def around(line, d):
    """the houses near a line"""
    found = set()
    for a, b in zip(line, line[1:]):
        x0, x1, z0, z1 = min(a[0], b[0]) - d, max(a[0], b[0]) + d, min(a[1], b[1]) - d, max(a[1], b[1]) + d
        found |= {i for i, (u0, u1, w0, w1) in boxes.items() if u1 > x0 and u0 < x1 and w1 > z0 and w0 < z1}
    return found
def push_back(line, d, who, least=0.45):
    """cuts houses back so that they keep d away from a line; those that mostly stood in the way are gone"""
    for i in sorted(around(line, d)):
        if i in gone: continue
        p = outline(B[i]); full = abs(area(p)); q = p
        for a, b in zip(line, line[1:]):
            dx, dz = b[0] - a[0], b[1] - a[1]; l = math.hypot(dx, dz)
            along = lambda x, z: ((x - a[0]) * dx + (z - a[1]) * dz) / l
            across = lambda x, z: (-dz * (x - a[0]) + dx * (z - a[1])) / l
            # only where the house stands beside this very piece of the line
            strip = cut(cut(q, lambda x, z: along(x, z) + 0.0), lambda x, z: l - along(x, z))
            if len(strip) < 3 or min(abs(across(*v)) for v in strip) >= d - 1e-6 and not (min(across(*v) for v in strip) < 0 < max(across(*v) for v in strip)): continue
            sides = [cut(q, lambda x, z, s=s: s * across(x, z) - d) for s in (-1, 1)]
            q = max(sides, key=lambda s: abs(area(s)) if len(s) > 2 else 0)
            if len(q) < 3: q = []; break
        if q == p: continue
        # back into whole hundredths, rounded away from the line
        if q:
            mx, mz = sum(v[0] for v in q) / len(q), sum(v[1] for v in q) / len(q)
            r = []
            for x, z in q:
                v = (round(x * 100), round(z * 100))
                if not r or v != r[-1]: r.append(v)
            if len(r) > 1 and r[0] == r[-1]: r.pop()
            r = [v for k, v in enumerate(r) if (v[0] - r[k - 1][0]) * (r[(k + 1) % len(r)][1] - v[1]) != (v[1] - r[k - 1][1]) * (r[(k + 1) % len(r)][0] - v[0])]
            box = (max(v[0] for v in r) - min(v[0] for v in r), max(v[1] for v in r) - min(v[1] for v in r)) if len(r) > 2 else (0, 0)
        if not q or len(r) < 3 or abs(area(q)) < least * full or min(box) < 5:
            gone.append(i)
            continue
        flat = [r[0][0], r[0][1]]
        for a, b in zip(r, r[1:]): flat += [b[0] - a[0], b[1] - a[1]]
        B[i][2:] = flat
        trimmed.append(i)
boarded = {b[4]: b[0] for b in P['boards'] if len(b) > 4}
for k in (0, 1): push_back(RAILS[k], OWN, 'the track')
for k in (2, 3): push_back(RAILS[k], 0.12, 'the yard')
for i in MOVED: push_back([tuple(p) for p in ROADS[i]] if len(ROADS[i]) < 12 else [tuple(p) for p in ROADS[i] if min(locate(r, *p)[0] for r in RAILS[:2]) < 0.75], widths(i)[0] + 0.012, 'a street')
for u in P['underpasses']:
    for a, b in ((0, 1), (2, 3)): push_back([(r[a], r[b]) for r in u['rows'][::5]], 0.03, 'a wall')
print('houses cut back', len(trimmed), 'gone', len(gone), 'with a board:', [(i, boarded[i]) for i in gone if i in boarded], '- cut:', [(i, boarded[i]) for i in trimmed if i in boarded])
P['gone'] = gone

# ---- 4. the raised track ----------------------------------------------------------------------------------------------------
def cells(x0, x1, z0, z1): return ((i, j) for i in range(math.floor(x0), math.floor(x1) + 1) for j in range(math.floor(z0), math.floor(z1) + 1))
beside_track = {c for r in RAILS[:2] for n in range(int(cum(r)[-1] * 2) + 1) for x, z in [at(r, n / 2)[:2]] for c in cells(x - 0.8, x + 0.8, z - 0.8, z + 0.8)}
there = {}  # what stands in each square of 1 x 1 beside the track: ('house', outline) and ('street', piece, half its width)
for i, b in enumerate(B):
    if i not in gone and boxes[i][0] < 0:
        for c in cells(*boxes[i]):
            if c in beside_track: there.setdefault(c, []).append(('house', outline(b), 0))
for i, q in enumerate(ROADS):
    e = widths(i)[0] + 0.004
    for a, b in zip(q, q[1:]):
        for c in cells(min(a[0], b[0]) - e, max(a[0], b[0]) + e, min(a[1], b[1]) - e, max(a[1], b[1]) + e):
            if c in beside_track: there.setdefault(c, []).append(('street', (a, b), e))
for q, w in zip(P['rivers'], P['riverWidths']):
    for a, b in zip(q, q[1:]):
        for c in cells(min(a[0], b[0]) - w / 2, max(a[0], b[0]) + w / 2, min(a[1], b[1]) - w / 2, max(a[1], b[1]) + w / 2):
            if c in beside_track: there.setdefault(c, []).append(('water', (a, b), w / 2 + 0.03))
walls = [[(r[0], r[1]) for r in u['rows']] + [(r[2], r[3]) for r in u['rows'][::-1]] for u in P['underpasses']] + [[tuple(p) for p in a['points']] for a in P['waterAreas']]
def taken(x, z):
    """is there a house, a street or water here?"""
    for what, p, e in there.get((math.floor(x), math.floor(z)), ()):
        if within(p, x, z) if what == 'house' else locate(p, x, z)[0] < e: return True
    return any(within(w, x, z) for w in walls)
P['railway'] = []
for k, points in RISE:
    line, L = RAILS[k], cum(RAILS[k])[-1]
    a, b = points[0][0], min(L, points[-1][0])
    bridges = [q for q in BRIDGES if q[0] == k and a <= q[1] < b]
    count = math.ceil((b - a) / 0.25)
    ns = {round(a + (b - a) * i / count, 3) for i in range(count + 1)} | {round(v, 3) for q in bridges for v in q[1:3]}
    ns = sorted(n for n in ns if not any(q[1] < n < q[2] for q in bridges))  # (nothing but the ends of a bridge)
    ns = [n for i, n in enumerate(ns) if i == 0 or n - ns[i - 1] > 0.04 or any(n in q[1:3] for q in bridges)]
    room = []
    for n in ns:
        both = []
        for s in (-1, 1):
            free = 0.45
            for m in (-0.15, -0.075, 0, 0.075, 0.15):
                if not 0 <= n + m <= L: continue
                # (a street under a bridge does not count for the bank before it)
                if any(q[1] - 0.001 < n + m < q[2] + 0.001 for q in bridges): continue
                off = TOP + 0.01
                while off < free and not taken(*beside(line, n + m, s * off)): off += 0.01
                free = min(free, off)
            both.append(free)
        room.append(both)
    rows = []
    for i, n in enumerate(ns):
        y = profile(points, n)
        foot = []
        for s in (0, 1):
            free = min(room[j][s] for j in range(max(0, i - 1), min(len(ns), i + 2)) if abs(ns[j] - n) < 0.4)
            foot.append(round(max(TOP + 0.006, min(TOP + 0.012 + 1.35 * y, free - 0.012)), 3))
        rows.append([n, round(y, 4), *foot])
    P['railway'].append({'rail': k, 'rows': rows, 'bridges': [{'from': q[1], 'to': q[2], 'look': q[3], 'piers': PIERS.get((k, q[1]), [])} for q in bridges]})
    print(f'rail {k}: raised from {a} to {b:.2f}, {len(rows)} rows, {len(bridges)} bridges, steepest {max(abs(p[1] - q[1]) / (q[0] - p[0]) for p, q in zip(rows, rows[1:])) * 100:.1f} %')

# ---- 5. signs, labels, places to start from ------------------------------------------------------------------------------------
crossings = []
for q in BRIDGES:
    x, z, _, _ = at(RAILS[q[0]], (q[1] + q[2]) / 2)
    crossings.append({'name': '', 'at': [round(x, 2), round(z, 2)]})
crossings.append({'name': '', 'at': [round(v, 2) for v in at(RAILS[0], 130.9)[:2]]})
P['noCrossing'] = [q for q in P['noCrossing'] if q['name'] != 'อุโมงค์กัลยาณมิตร'] + [{'name': 'อุโมงค์กัลยาณมิตร', 'at': [-66.03, 2.21]}] + [q for q in crossings if math.dist(q['at'], (-66.03, 2.21)) > 1]
before = len(P['traffic']['signs'])
def point(road, n): return at(ROADS[road], n)[:2]
P['traffic']['signs'] = [s for s in P['traffic']['signs'] if not (s[0] == 'rail' and any(math.dist(point(s[1], min(s[2], cum(ROADS[s[1]])[-1])), q['at']) < 3.2 for q in P['noCrossing']))]
print('signs of a level crossing gone:', before - len(P['traffic']['signs']), '- left:', [s for s in P['traffic']['signs'] if s[0] == 'rail'])
for s in P['traffic']['signs']:
    if s[2] > cum(ROADS[s[1]])[-1]: sys.exit(f'a sign beyond the end of its road: {s}')
for l in P['labels']:
    if l['text'].startswith('สะพานดำ'): l['at'] = [round(v, 2) for v in at(RAILS[0], 150.4)[:2]]
P['labels'] += [{'text': u['name'], 'at': u['at'], 'y': 0.9, 'high': 1.0} for u in P['underpasses']]  # (high: over it, so that it does not hide it)
def start(name, u, road, x, way, lane):
    # on the left lane of a street, looking at the underpass
    n = min((k / 100 for k in range(int(cum(ROADS[road])[-1] * 100))), key=lambda n: abs(at(ROADS[road], n)[0] - x))
    (ax, az), (bx, bz) = at(ROADS[road], n)[:2], at(ROADS[road], n + 0.01)[:2]
    h = math.atan2(az - bz, bx - ax)
    if math.cos(h) * way < 0: h += math.pi
    return {'name': name, 'at': u['at'], 'from': [round(ax - math.sin(h) * lane, 3), round(az - math.cos(h) * lane, 3), round(h, 3)]}
P['starts'] += [start('ทางลอดศรีภูวนารถ', P['underpasses'][0], 4094, -61.9, 1, 0.065), start('อุโมงค์กัลยาณมิตร', P['underpasses'][1], 130, -64.1, -1, 0.0775)]
print('places to start from', P['starts'][-2:])
json.dump(P, open(sys.argv[2], 'w'), ensure_ascii=False, separators=(',', ':'))
print('roads', len(ROADS), 'new road', NEW, 'underpasses', [(u['name'], len(u['rows']), max(r[4] for r in u['rows'])) for u in P['underpasses']])
for u in P['underpasses']: print(u['name'], 'steepest %.1f %%' % max(100 * abs(p[4] - q[4]) / math.dist(p[:2], q[:2]) for p, q in zip(u['rows'], u['rows'][1:])), 'wide', round(min(math.dist(r[:2], r[2:4]) for r in u['rows']), 3), '-', round(max(math.dist(r[:2], r[2:4]) for r in u['rows']), 3))
