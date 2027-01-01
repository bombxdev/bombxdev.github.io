# towers.py PLAN OUTLINES OUT : the names along the tops of the towers, put on the wall that is seen from the streets most.
# OUTLINES: the houses as the page cuts them back from the streets: [[number, [[x, z], ...]], ...]
import json, math, sys
from shapely.geometry import Polygon, LineString, Point
from shapely.strtree import STRtree
M = 41.667
plan = json.load(open(sys.argv[1])); cut = json.load(open(sys.argv[2])); B = plan['buildings']
RED, BLUE, GOLD, GREEN, WHITE, DARK, WINE, ORANGE, TEAL = 0xc5222a, 0x1e4e9c, 0xd7a02c, 0x1f7a4a, 0xf4f4f0, 0x2d3236, 0x7d1f35, 0xd9641e, 0x1a7f86
# x, z, the name, its colour, on the wall (0) or standing on the edge of the roof (1), and where its front must carry it too: which way that looks
NAMES = [
    (-51.58, 33.04, 'CENTARA', GOLD, 0), (-49.54, 33.02, 'GRAND PLAZA HOTEL', RED, 1), (-51.19, 29.72, 'THE REGENCY', GOLD, 0), (-55.09, 31.72, 'SIAM CENTER HALAL HOTEL', GREEN, 1),
    (-57.48, 28.59, 'V.L. HOTEL', RED, 1), (-52.14, 29.88, 'DIAMOND PLAZA HOTEL', BLUE, 1), (-48.61, 41.82, 'B.P. GRAND TOWER', RED, 1), (-51.28, 45.97, 'YANNATY HOTEL HALAL', GREEN, 1),
    (-38.94, 11.62, 'HANSA JB HOTEL', RED, 0), (-51.53, 43.46, 'HATYAI CENTRAL HOTEL', BLUE, 1), (-54.1, 30.2, 'ASIAN HOTEL', RED, 1), (-51.53, 54.72, 'FLORIDA HOTEL', GREEN, 1),
    (-54.89, 37.7, "KING'S HOTEL", RED, 1), (-25.06, 51.02, 'SIAM ORIENTAL HOTEL', RED, 0), (-26.42, 51.21, 'B2 HOTEL', ORANGE, 1), (-83.5, 11.9, 'HATYAI PARADISE HOTEL', BLUE, 1),
    (-27.63, 21.0, 'G2 HOTEL', DARK, 1), (-35.27, 12.1, 'THE GREAT HOTEL', BLUE, 1), (-34.92, 14.51, 'THE HOUSE', DARK, 1), (44.51, 49.53, 'NECA REICHE HOTEL', GOLD, 1),
    (-50.8, 52.4, 'HADYAI RAMA HOTEL', RED, 1), (-22.5, 17.5, 'HI-SEASON HOTEL', BLUE, 1), (17.2, 55.1, 'RICHMANN RESORT HOTEL', GREEN, 1), (34.3, 63.1, 'TR ROCK HILL HOTEL', RED, 1),
    (-48.2, 38.5, 'CHING HAO GRAND', RED, 1), (-44.8, 42.5, 'FRIENDLYTEL HOTEL', BLUE, 1), (-45.9, 45.4, 'สิงห์โกลเด้นเพลส', GOLD, 1), (-59.5, 23.3, 'HATYAI HOLIDAY HOTEL', RED, 1),
    (-29.6, 58.4, 'GOOD DREAM HOTEL', BLUE, 1), (8.9, 4.8, 'C.S. APARTMENT', BLUE, 1), (27.58, 64.14, 'อพาร์ทเมนท์คุณป้า', RED, 1), (-14.8, 76.3, 'AT APARTMENT', BLUE, 1), (-40.1, 23.9, 'โรงพยาบาลมิตรภาพสามัคคี', GREEN, 1),
    (-8.39, 29.74, 'THE RISE RESIDENCE', DARK, 0), (-19.67, 0.74, 'PLUS CONDO', ORANGE, 0), (-77.69, 36.56, 'PLUS CONDO', ORANGE, 0), (-5.7, -8.7, 'PLUS CONDO', ORANGE, 1), (-27.08, 26.85, 'PLUS CONNEX', ORANGE, 0),
    (-26.42, 49.25, 'NAPALAI PLACE', GREEN, 0), (-26.09, 65.13, 'ESCENT', DARK, 0), (-2.39, -9.44, 'CITY RESORT', BLUE, 0), (-13.05, 62.67, 'ASEAN CITY RESORT', BLUE, 0), (4.17, -8.54, 'CITY HOME', GREEN, 0),
    (-18.6, 26.5, 'ศุภสารคอนโด', BLUE, 1), (27.0, -47.1, 'THE PARK RESIDENCE', GREEN, 1),
    # opened or renamed since 2024 (now/houses.py, now/table.py)
    (-52.94, 41.63, 'EASY PLANET', ORANGE, 0), (-52.83, 42.35, 'HATYAI HOUR', GOLD, 0, (-1, 0.14)), (-50.71, 11.89, 'FOUNTAIN VIEW', BLUE, 1), (-53.30, 32.28, 'URBANLI HOTEL', DARK, 0, (1, -0.14)),
    (-41.06, 24.90, 'CC HOTEL', WINE, 1), (-22.65, 1.62, 'SNAP MANSION', ORANGE, 1), (-31.0, 52.6, 'HATYAI MIDTOWN HOTEL', DARK, 1),
]
S = [(k, Polygon(p)) for k, p in cut if len(p) > 2]; S = [(k, s if s.is_valid else s.buffer(0)) for k, s in S]
tree = STRtree([s for _, s in S]); ROAD = [(LineString(r), c) for r, c in zip(plan['roads'], plan['roadClass'])]; rt = STRtree([r for r, _ in ROAD])
out = []
for x, z, name, color, stand, *front in NAMES:
    p = Point(x, z); near = [(S[i][0], S[i][1], S[i][1].distance(p)) for i in tree.query(p.buffer(0.5))]
    near = [t for t in near if t[2] < 0.35 and t[1].area * M * M > 60]
    if not near: print('nothing at', name); continue
    k, s, d = max(near, key=lambda t: B[t[0]][1] - t[2] * 300); high = B[k][1] / 10
    q = list(s.exterior.coords)[:-1]; n = len(q); sign = 1 if s.exterior.is_ccw else -1
    sides = []
    for i in range(n):
        (x0, z0), (x1, z1) = q[i], q[(i + 1) % n]; l = math.hypot(x1 - x0, z1 - z0)
        if l < 1e-4: continue
        u = ((x1 - x0) / l, (z1 - z0) / l)
        if sides and sides[-1][2][0] * u[0] + sides[-1][2][1] * u[1] > 0.995: a = sides[-1]; sides[-1] = (a[0], (x1, z1), a[2])
        else: sides.append(((x0, z0), (x1, z1), u))
    best = []
    for (x0, z0), (x1, z1), u in sides:
        l = math.hypot(x1 - x0, z1 - z0) * M
        if l < 7: continue
        nx, nz = u[1] * sign, -u[0] * sign; mx, mz = (x0 + x1) / 2, (z0 + z1) / 2
        if s.contains(Point(mx + nx * 0.02, mz + nz * 0.02)): nx, nz = -nx, -nz
        # how free it stands: no other house as high before it; and which streets it looks at
        free = 1
        for t, w in ((0.06, 0.25), (0.2, 0.25), (0.5, 0.25), (0.9, 0.25)):
            o = Point(mx + nx * t, mz + nz * t)
            if any(S[i][0] != k and S[i][1].contains(o) and B[S[i][0]][1] / 10 > high - 4 - t * 20 for i in tree.query(o)): free -= w
        see = 0
        for i in rt.query(Point(mx, mz).buffer(2.5)):
            r, c = ROAD[i]; v = r.interpolate(r.project(Point(mx, mz))); dx, dz = v.x - mx, v.y - mz; dd = math.hypot(dx, dz)
            if dd > 2.5 or dd < 1e-6 or (dx * nx + dz * nz) / dd < 0.5: continue
            see = max(see, {'major': 1, 'mid': 0.8, 'minor': 0.35}[c] * (1 - dd / 4))
        best.append((min(l, 32) / 32 * (0.3 + see) * free, l, mx, mz, nx, nz))
    if not best: print('no wall for', name); continue
    best.sort(reverse=True); take = [best[0]]
    if high > 42: take += [b for b in best[1:] if b[4] * best[0][4] + b[5] * best[0][5] < 0.5 and b[0] > 0.1][:1]
    for fx, fz in front:
        b = max(best, key=lambda b: b[4] * fx + b[5] * fz)
        if b not in take: take.insert(0, b)
    for _, l, mx, mz, nx, nz in take:
        out.append({'kind': 'crown', 'at': [round(mx, 3), round(mz, 3)], 'a': round(math.atan2(nx, nz), 4), 'text': [name], 'on': round(l, 1), 'high': high, 'color': color, 'stand': stand})
    print(name, '#%d' % k, high, 'm', [(round(b[1]), round(b[0], 2), round(b[4], 1), round(b[5], 1)) for b in take])
json.dump(out, open(sys.argv[3], 'w'), ensure_ascii=False); print(len(out), 'signs')
