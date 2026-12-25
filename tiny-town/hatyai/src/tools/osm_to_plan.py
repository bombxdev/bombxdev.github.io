#!/usr/bin/env python3
"""Build the Hat Yai Tiny Town plan from OpenStreetMap data at one uniform scale.

Usage:
  python3 osm_to_plan.py hatyai-osm.json hatyai-dem.json hatyai-places.json ../../output/hatyai-plan.json

hatyai-osm.json is the raw Overpass answer (`out geom tags`) for QUERY below. Fetch it with
  curl -X POST https://overpass.openstreetmap.fr/api/interpreter --data-urlencode "data=$(python3 osm_to_plan.py --query)"
hatyai-water.json holds the waters whose banks are mapped (multipolygons), the answer to `--water-query`, see water.py.
hatyai-dem.json is SRTM elevation sampled on the board grid by dem_grid.py.
hatyai-places.json holds building footprints, places and traffic lights (see places.py).
Road names are Thai: see road_names.py and road-names-th.json.
Map data © OpenStreetMap contributors, ODbL (openstreetmap.org/copyright).

Every road, canal, railway and landmark is placed with the same projection: UNITS_PER_KM board
units per kilometre, centred on ORIGIN (see board.py). Terrain uses true vertical scale.
"""
import json, math, os, sys
import water
from road_names import th_name

from board import BBOX, ORIGIN, UNITS_PER_KM, SIZE

QUERY = (
    '[out:json][timeout:180];('
    'way["highway"~"^(motorway|trunk|primary|secondary|tertiary|motorway_link|trunk_link|primary_link|secondary_link|tertiary_link|unclassified|residential|living_street|service|road|track)$"]({b});'
    'way["railway"="rail"]({b});'
    'way["waterway"]({b});'
    'way["natural"="water"]({b});'
    'way["waterway"="riverbank"]({b});way["landuse"="reservoir"]({b});'
    'node["natural"="peak"]({b});'
    ');out geom tags;'
).format(b=','.join(map(str, BBOX)))
WATER_QUERY = '[out:json][timeout:180];relation["natural"="water"]({b});out geom;'.format(b=','.join(map(str, BBOX)))

# OSM highway class -> board road class (sets width, traffic and street lamps)
ROAD_CLASS = {
    'motorway': 'major', 'trunk': 'major', 'primary': 'major', 'secondary': 'major',
    'tertiary': 'mid', 'unclassified': 'mid', 'residential': 'minor', 'living_street': 'minor',
    'service': 'minor', 'road': 'minor', 'track': 'minor',
}
# service lanes and farm tracks are kept only when both ends meet another road (a real through link)
CONNECTOR_ONLY = {'service', 'road', 'track'}
# waterway type -> water width in board units when OSM gives no width tag
WATER_WIDTH = {'river': 1.0, 'canal': 0.55, 'stream': 0.3, 'drain': 0.25}
M_PER_UNIT = 1000 / UNITS_PER_KM
TERRAIN_BASE = 20  # metres: ground lower than this is the flat town floor

EN = {
    'Thanon Jirnakorn': 'ถนนจิระนคร', 'Duangchan Road': 'ถนนดวงจันทร์', 'Thanon Nipatpukdee': 'ถนนนิพัทธ์ภักดี',
    'Thanon Pracharak': 'ถนนประชารักษ์', 'Chokesamam 1 Road': 'ถนนโชคสมาน 1', 'Thanon Chokesaman 5': 'ถนนโชคสมาน 5',
    'Khlong Hae-Khu Tao Road': 'ถนนคลองแห-คูเต่า',
}
RIVER_NAMES = {
    'คลองอุ่ตะเภา': 'คลองอู่ตะเภา', 'Klong Toei': 'คลองเตย', 'Klong Samsib Mate': 'คลองสามสิบเมตร',
    'Klong Hae': 'คลองแห', 'Klong Reian': 'คลองเรียน', 'Klong Ror See': 'คลอง ร.4',
}
POND_NAMES = {'Catfish Pond': 'บ่อปลาดุก', 'Small Pond': 'สระเล็ก'}
# mapped banks that carry no name of their own in OSM: the name of the waterway inside them
BANK_NAMES = {3287424: 'คลองอู่ตะเภา', 3289547: 'คลองแห'}

def proj(lon, lat):
    kx = 111.320 * math.cos(math.radians(ORIGIN[1])) * UNITS_PER_KM
    kz = 110.574 * UNITS_PER_KM
    return [round((lon - ORIGIN[0]) * kx, 2), round((ORIGIN[1] - lat) * kz, 2)]

def level_town(metres, cols, rows, base, small=60):
    """The radar that measured the heights saw the roofs of tall buildings: around ลีการ์เด้นส์ it made a hill of 16 m
    that is not there. Raised ground that stands alone in the flat town and covers less than `small` cells goes."""
    out, seen, gone = list(metres), set(), 0
    for i in range(len(out)):
        if out[i] <= base or i in seen:
            continue
        piece, todo = [], [i]
        seen.add(i)
        while todo:
            q = todo.pop()
            piece.append(q)
            for a in range(max(0, q % cols - 1), min(cols, q % cols + 2)):
                for b in range(max(0, q // cols - 1), min(rows, q // cols + 2)):
                    n = b * cols + a
                    if out[n] > base and n not in seen:
                        seen.add(n)
                        todo.append(n)
        if len(piece) < small:
            gone += len(piece)
            for q in piece:
                out[q] = base
    return out, gone

def rdp(pts, tol):
    if len(pts) < 3:
        return pts
    (ax, az), (bx, bz) = pts[0], pts[-1]
    dx, dz = bx - ax, bz - az
    L = math.hypot(dx, dz) or 1e-9
    best, idx = 0, 0
    for i in range(1, len(pts) - 1):
        d = abs(dz * pts[i][0] - dx * pts[i][1] + bx * az - bz * ax) / L
        if d > best:
            best, idx = d, i
    if best <= tol:
        return [pts[0], pts[-1]]
    return rdp(pts[: idx + 1], tol)[:-1] + rdp(pts[idx:], tol)

def clip(pts, margin=0.6):
    hw, hd = SIZE[0] / 2 - margin, SIZE[1] / 2 - margin
    inside = lambda p: abs(p[0]) <= hw and abs(p[1]) <= hd
    def cut(a, b):  # point where segment a->b crosses the board edge
        t0, t1 = 0.0, 1.0
        dx, dz = b[0] - a[0], b[1] - a[1]
        for p, q in ((-dx, a[0] + hw), (dx, hw - a[0]), (-dz, a[1] + hd), (dz, hd - a[1])):
            if p == 0:
                if q < 0:
                    return None
                continue
            r = q / p
            if p < 0:
                t0 = max(t0, r)
            else:
                t1 = min(t1, r)
        if t0 > t1:
            return None
        return [[round(a[0] + t0 * dx, 2), round(a[1] + t0 * dz, 2)], [round(a[0] + t1 * dx, 2), round(a[1] + t1 * dz, 2)]]
    pieces, cur = [], []
    for i in range(1, len(pts)):
        seg = cut(pts[i - 1], pts[i])
        if not seg:
            if cur:
                pieces.append(cur)
                cur = []
            continue
        if not cur:
            cur = [seg[0]]
        cur.append(seg[1])
        if not inside(pts[i]):
            pieces.append(cur)
            cur = []
    if cur:
        pieces.append(cur)
    return pieces

def length(pts):
    return sum(math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]) for i in range(1, len(pts)))

def chains(ways):
    """Join ways that share end points into longer polylines (endpoint index, linear time)."""
    key = lambda p: (round(p['lon'], 7), round(p['lat'], 7))
    segs = {i: [(key(p), (p['lon'], p['lat'])) for p in w['geometry']] for i, w in enumerate(ways)}
    ends = {}
    for i, sg in segs.items():
        for k in (sg[0][0], sg[-1][0]):
            ends.setdefault(k, set()).add(i)
    out = []
    def take(k, cur_id):
        for j in ends.get(k, ()):
            if j != cur_id and j in segs:
                return j
        return None
    while segs:
        i = next(iter(segs))
        cur = segs.pop(i)
        for k in (cur[0][0], cur[-1][0]):
            ends[k].discard(i)
        for back in (False, True):
            while True:
                k = cur[0][0] if back else cur[-1][0]
                j = take(k, None)
                if j is None or cur[0][0] == cur[-1][0]:
                    break
                sg = segs.pop(j)
                for kk in (sg[0][0], sg[-1][0]):
                    ends[kk].discard(j)
                if back:
                    sg = sg if sg[-1][0] == k else sg[::-1]
                    cur = sg[:-1] + cur
                else:
                    sg = sg if sg[0][0] == k else sg[::-1]
                    cur = cur + sg[1:]
        out.append([proj(*c) for _, c in cur])
    return out

def clip_poly(poly):
    """Sutherland-Hodgman clip of a polygon to the board."""
    hw, hd = SIZE[0] / 2, SIZE[1] / 2
    for axis, sign, lim in ((0, 1, hw), (0, -1, hw), (1, 1, hd), (1, -1, hd)):
        inside = lambda p: sign * p[axis] <= lim
        out = []
        for i, cur in enumerate(poly):
            prev = poly[i - 1]
            if inside(cur):
                if not inside(prev):
                    t = (sign * lim - prev[axis]) / (cur[axis] - prev[axis])
                    out.append([round(prev[0] + t * (cur[0] - prev[0]), 2), round(prev[1] + t * (cur[1] - prev[1]), 2)])
                out.append(cur)
            elif inside(prev):
                t = (sign * lim - prev[axis]) / (cur[axis] - prev[axis])
                out.append([round(prev[0] + t * (cur[0] - prev[0]), 2), round(prev[1] + t * (cur[1] - prev[1]), 2)])
        poly = out
        if not poly:
            return []
    return poly

def area(poly):
    return abs(sum(poly[i - 1][0] * poly[i][1] - poly[i][0] * poly[i - 1][1] for i in range(len(poly)))) / 2

def seg_dist(p, a, b):
    dx, dz = b[0] - a[0], b[1] - a[1]
    L = dx * dx + dz * dz
    u = 0 if L == 0 else max(0, min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / L))
    return math.hypot(p[0] - a[0] - u * dx, p[1] - a[1] - u * dz)

def line_dist(p, line):
    return min(seg_dist(p, line[i - 1], line[i]) for i in range(1, len(line)))

def tidy(pts, tol):
    if len(pts) > 3 and pts[0] == pts[-1]:  # closed loop (roundabout): simplify as a ring, keep it closed
        ring = tidy_ring(pts, tol)
        return ring + [ring[0]] if len(ring) >= 3 else pts
    pts = rdp(pts, tol)
    res = []
    for p in pts:
        if not res or math.hypot(p[0] - res[-1][0], p[1] - res[-1][1]) > 0.05:
            res.append(p)
    return res

def tidy_ring(ring, tol):
    """Simplify a closed ring (split in two so the end points differ). Returns it open."""
    pts = ring[:-1] if ring[0] == ring[-1] else ring
    h = len(pts) // 2
    return tidy(pts[: h + 1], tol)[:-1] + tidy(pts[h:] + [pts[0]], tol)[:-1]

def split_hairpins(roads, cls, names, oneway):
    """Where a street divides into two carriageways, chains() joins the one that leads in and the one that leads out into
    a single line with a hairpin bend at the end of the undivided street. Those are two streets: cut them there, so that
    the traffic goes on straight and does not turn round. The second parts are added at the end of the list."""
    def near(p, line):
        best = 9.0
        for a, b in zip(line, line[1:]):
            l = math.dist(a[:2], b[:2])
            if l > 1e-9:
                u = max(0.0, min(l, ((p[0] - a[0]) * (b[0] - a[0]) + (p[1] - a[1]) * (b[1] - a[1])) / l))
                best = min(best, math.hypot(p[0] - a[0] - u * (b[0] - a[0]) / l, p[1] - a[1] - u * (b[1] - a[1]) / l))
        return best
    def off(line, k, step, far=0.15):
        """the point `far` along the line from its vertex k, forward or back"""
        while 0 <= k + step < len(line):
            a, b = line[k], line[k + step]
            l = math.dist(a[:2], b[:2])
            if l >= far:
                return [a[0] + (b[0] - a[0]) * far / l, a[1] + (b[1] - a[1]) * far / l]
            far -= l
            k += step
        return line[k]
    cuts, i = 0, 0
    while i < len(roads):
        line = roads[i]
        # (not a roundabout; but in and out may be joined at both ends of the divided street)
        if cls[i] != 'minor' and (math.dist(line[0][:2], line[-1][:2]) > 0.05 or length(line) > 3):
            for k in range(1, len(line) - 1):
                v, a, b = line[k], off(line, k, -1), off(line, k, 1)
                turn = abs((math.atan2(b[1] - v[1], b[0] - v[0]) - math.atan2(v[1] - a[1], v[0] - a[0]) + math.pi) % (2 * math.pi) - math.pi)
                if turn < (1.66 if oneway[i] else 1.88) or min(length(line[:k + 1]), length(line[k:])) < 0.25:
                    continue
                if not any(j != i and cls[j] != 'minor' and near(v, r) < 0.12 for j, r in enumerate(roads)):
                    continue
                roads[i] = line[:k + 1]
                roads.append([list(p) for p in line[k:]])
                cls.append(cls[i])
                names.append(names[i])
                oneway.append(oneway[i])
                cuts += 1
                break
        i += 1
    return cuts

def narrow_beside(roads, cls, oneway):
    """A one-way street that runs close beside another bigger street for most of its length (the other carriageway has no
    name, or a side road along a highway) is as narrow as one carriageway of a divided road: on the board the streets are
    wider than in real life, and would lie on top of each other. Returns the numbers of those streets."""
    WIDE = {'major': 0.5, 'mid': 0.31}  # the asphalt, see roadW in scene.js
    half = lambda i: WIDE[cls[i]] * (0.52 if oneway[i] == 2 else 1) / 2
    grid = {}
    for j, r in enumerate(roads):
        if cls[j] == 'minor':
            continue
        for a, b in zip(r, r[1:]):
            l = math.dist(a[:2], b[:2])
            if l < 1e-9:
                continue
            for x in range(math.floor(min(a[0], b[0]) - 0.6), math.floor(max(a[0], b[0]) + 0.6) + 1):
                for z in range(math.floor(min(a[1], b[1]) - 0.6), math.floor(max(a[1], b[1]) + 0.6) + 1):
                    grid.setdefault((x, z), []).append((j, a, b, l))
    out = []
    for i, r in enumerate(roads):
        if cls[i] == 'minor' or oneway[i] != 1:
            continue
        there = close = 0
        for a, b in zip(r, r[1:]):
            l = math.dist(a[:2], b[:2])
            for k in range(int(l / 0.1) + 1 if l > 1e-9 else 0):
                x, z = a[0] + (b[0] - a[0]) * k * 0.1 / l, a[1] + (b[1] - a[1]) * k * 0.1 / l
                there += 1
                for j, c, d, m in grid.get((math.floor(x), math.floor(z)), []):
                    if j == i or abs((b[0] - a[0]) * (d[0] - c[0]) + (b[1] - a[1]) * (d[1] - c[1])) < 0.93 * l * m:
                        continue
                    u = max(0.0, min(m, ((x - c[0]) * (d[0] - c[0]) + (z - c[1]) * (d[1] - c[1])) / m))
                    off = math.hypot(x - c[0] - u * (d[0] - c[0]) / m, z - c[1] - u * (d[1] - c[1]) / m)
                    if 0.02 < off < half(i) + half(j) - 0.012:
                        close += 1
                        break
        if there and close > 0.4 * there:
            out.append(i)
    for i in out:
        oneway[i] = 2
    return out

def link_dead_ends(roads, cls, names, oneway, size, reach=8.0):
    """City traffic keeps to the bigger streets. Where a one-way street ends at nothing but an alley, the cars have to
    go on along that alley to the next bigger street: that stretch of it becomes a road of its own, one-way that way.
    Returns the numbers of those stretches (they are added at the end, so that no other road changes its number)."""
    def along(p, line):
        best, at, n = 9.0, 0.0, 0.0
        for a, b in zip(line, line[1:]):
            l = math.dist(a[:2], b[:2])
            if l > 1e-9:
                u = max(0.0, min(l, ((p[0] - a[0]) * (b[0] - a[0]) + (p[1] - a[1]) * (b[1] - a[1])) / l))
                d = math.hypot(p[0] - a[0] - u * (b[0] - a[0]) / l, p[1] - a[1] - u * (b[1] - a[1]) / l)
                if d < best:
                    best, at = d, n + u
            n += l
        return best, at
    def part(line, n0, n1):
        out, n = [], 0.0
        for a, b in zip(line, line[1:]):
            l = math.dist(a[:2], b[:2])
            for q in (n0, n1):
                if n <= q <= n + l and l > 1e-9:
                    u = (q - n) / l
                    out.append((q, [round(a[0] + (b[0] - a[0]) * u, 3), round(a[1] + (b[1] - a[1]) * u, 3)]))
            for q, p in ((n, a), (n + l, b)):
                if n0 < q < n1:
                    out.append((q, list(p)))
            n += l
        out.sort(key=lambda e: e[0])
        pts = []
        for q, p in out:
            if not pts or math.dist(pts[-1][:2], p[:2]) > 0.004:
                pts.append(p)
        return pts
    links = []
    for i in range(len(roads)):
        if cls[i] == 'minor' or not oneway[i]:
            continue
        e = roads[i][-1]
        if abs(e[0]) > size[0] / 2 - 1 or abs(e[1]) > size[1] / 2 - 1:
            continue
        if any(j != i and cls[j] != 'minor' and along(e, r)[0] < 0.12 for j, r in enumerate(roads)):
            continue
        # (a street that comes back to itself is no dead end)
        if along(e, part(roads[i], 0, length(roads[i]) - 0.6))[0] < 0.12:
            continue
        best = None
        for j, r in enumerate(roads):
            if cls[j] != 'minor' or j in links:
                continue
            d, n = along(e, r)
            if d > 0.12:
                continue
            for k, q in enumerate(roads):
                if k == i or (cls[k] == 'minor' and k not in links):
                    continue
                # (not where that one ends as well)
                meets = [along(p, r) for p in ((q[0],) if oneway[k] else (q[0], q[-1]))]
                meets += [(along(p, q)[0], m) for p, m in ((r[0], 0.0), (r[-1], length(r))) if not oneway[k] or math.dist(p[:2], q[-1][:2]) > 0.12]
                for far, m in meets:
                    if far < 0.12 and 0.3 < abs(m - n) < reach and (m > n or not oneway[j]) and (best is None or abs(m - n) < best[0]):
                        best = (abs(m - n), j, n, m)
        if not best:
            continue
        _, j, n, m = best
        line, total = roads[j], length(roads[j])
        link = part(line, min(n, m), max(n, m))
        rest = [p for p in (part(line, 0, min(n, m)), part(line, max(n, m), total)) if len(p) > 1 and length(p) > 0.12]
        rest.sort(key=length, reverse=True)
        if rest:
            roads[j] = rest.pop(0)
            for p in [link if m > n else link[::-1]] + rest:
                roads.append(p)
                cls.append('minor')
                names.append(names[j])
                oneway.append(oneway[j])
            links.append(len(roads) - 1 - len(rest))
        else:
            roads[j] = link if m > n else link[::-1]
            links.append(j)
        oneway[links[-1]] = 1
    return links

STARTS = [
    ('หอนาฬิกา', 'หอนาฬิกาหาดใหญ่'),
    ('ตลาดกิมหยง', 'ตลาดกิมหยง'),
    ('สถานีรถไฟ', 'สถานีรถไฟชุมทางหาดใหญ่', [-60.0, 37.1, -1.5]),
    ('ลีการ์เด้นส์', 'ลีการ์เด้นส์ พลาซ่า'),
    ('วงเวียนน้ำพุ', 'วงเวียนน้ำพุ'),
    ('วัดฉื่อฉาง', 'วัดฉื่อฉาง'),
    ('เซ็นทรัล หาดใหญ่', 'เซ็นทรัล หาดใหญ่', [-17.0, 74.2, 1.06]),
    ('ตลาดกรีนเวย์', 'ตลาดกรีนเวย์ ไนท์มาร์เก็ต'),
    ('อาเซียนไนท์บาซาร์', 'ตลาดนัดอาเชี่ยนไนซ์บาซาร์ หาดใหญ่'),
    ('พระพุทธมงคลมหาราช', 'พระพุทธมงคลมหาราช'),
    ('วัดหาดใหญ่ใน', 'วัดหาดใหญ่ใน'),
    ('ตลาดน้ำคลองแห', 'ตลาดน้ำคลองแห'),
    ('ม.อ. หาดใหญ่', 'มหาวิทยาลัยสงขลานครินทร์'),
    ('สนามกีฬาจิระนคร', 'สนามกีฬาจิระนคร'),
    ('สถานีขนส่ง', 'สถานีขนส่งหาดใหญ่', [-24.9, 62.0, 0.28]),
    ('รพ.หาดใหญ่', 'โรงพยาบาลหาดใหญ่'),
    ('สภ.หาดใหญ่', 'สถานีตำรวจภูธรหาดใหญ่'),
]

def main():
    if sys.argv[1:] in (['--query'], ['--water-query']):
        print(QUERY if sys.argv[1] == '--query' else WATER_QUERY)
        return
    src, dem_src, places_src, dst = sys.argv[1:5]
    els = json.load(open(src))['elements']
    ways = [e for e in els if e['type'] == 'way' and 'geometry' in e]

    # roads: every OSM road of the listed classes, grouped by name and class
    nkey = lambda q: (round(q['lon'], 7), round(q['lat'], 7))
    main_nodes, end_count = set(), {}
    for w in ways:
        t = w.get('tags', {})
        h = t.get('highway', '').replace('_link', '')
        if h in ROAD_CLASS and h not in CONNECTOR_ONLY:
            main_nodes.update(nkey(q) for q in w['geometry'])
            for q in (w['geometry'][0], w['geometry'][-1]):
                end_count[nkey(q)] = end_count.get(nkey(q), 0) + 1
    # ends of roads that stop dead in the road network: a lane or track leaving from there carries the road on
    dead_ends = {k for k, c in end_count.items() if c == 1}
    def through(w):
        t = w['tags']
        if t.get('service') not in (None, 'alley') or t.get('access') in ('private', 'no') or t.get('area') == 'yes':
            return False
        g = w['geometry']
        if len(g) < 2:
            return False
        a, b = nkey(g[0]), nkey(g[-1])
        return (a in main_nodes and b in main_nodes) or a in dead_ends or b in dead_ends
    # lanes that continue a kept lane are kept too (a few rounds)
    for _ in range(3):
        for w in ways:
            t = w.get('tags', {})
            if t.get('highway') in CONNECTOR_ONLY and through(w):
                g = w['geometry']
                for q in (g[0], g[-1]):
                    k = nkey(q)
                    if k not in main_nodes:
                        dead_ends.add(k)
                main_nodes.update(nkey(q) for q in g)
    groups = {}
    TH_OF = {}
    long_bridges = []
    for w in ways:
        t = w.get('tags', {})
        h = t.get('highway', '').replace('_link', '')
        if h not in ROAD_CLASS or (h in CONNECTOR_ONLY and not through(w)):
            continue
        cls = ROAD_CLASS[h]
        # (slip roads have one lane)
        if cls == 'major' and t['highway'].endswith('_link'):
            cls = 'mid'
        name = t.get('name', '')
        if t.get('name:th') and name and name not in TH_OF:
            TH_OF[name] = t['name:th']
        if 'คู่ขนาน' in name:  # frontage roads beside a highway are narrow service roads
            cls = 'minor'
        # (a roundabout is one-way, whether or not it is tagged so)
        groups.setdefault((name or '#' + cls, cls, t.get('oneway') == 'yes' or t.get('junction') in ('roundabout', 'circular')), []).append(w)
        if t.get('bridge') and t.get('layer', '0') not in ('0', '-1') and cls != 'minor':
            pts = [proj(p['lon'], p['lat']) for p in w['geometry']]
            if length(pts) > 4:
                long_bridges.append((name, pts[0], pts[-1]))

    # a one-way way with an opposite one-way of the same road close beside it is one carriageway of a divided
    # road: both carriageways are drawn, each at its own (narrower) width, so they meet the roads they join
    pl = lambda w: [proj(q['lon'], q['lat']) for q in w['geometry']]
    def divided(w, group):
        pts = pl(w)
        mid = pts[len(pts) // 2]
        return any(o is not w and len(o['geometry']) >= 2 and line_dist(mid, pl(o)) < 1.3 for o in group)
    order = {'major': 0, 'mid': 1, 'minor': 2}
    roads, road_class, road_names, road_oneway = [], [], [], []
    for (name, cls, oneway), ws in sorted(groups.items(), key=lambda kv: (order[kv[0][1]], kv[0][0], kv[0][2])):
        sets = [ws]
        if oneway and cls != 'minor':
            dual = [w for w in ws if divided(w, ws)]
            sets = [dual, [w for w in ws if not any(w is d for d in dual)]]
        for k, part in enumerate(sets):
            for ch in chains(part):
                for piece in clip(tidy(ch, 0.03)):
                    if len(piece) >= 2 and length(piece) > 0.12:
                        roads.append(piece)
                        road_class.append(cls)
                        road_names.append('' if name.startswith('#') else th_name(name, TH_OF.get(name)) or '')
                        # 2 = one carriageway of a divided road, 1 = one-way street
                        # (and the ring of a very small roundabout is one lane wide, or nothing would be left of its island)
                        ring = math.hypot(piece[0][0] - piece[-1][0], piece[0][1] - piece[-1][1]) < 0.02 and length(piece) < 1.5
                        road_oneway.append(2 if oneway and (ring or len(sets) == 2 and k == 0) else 1 if oneway else 0)

    split_hairpins(roads, road_class, road_names, road_oneway)
    narrow_beside(roads, road_class, road_oneway)
    links = link_dead_ends(roads, road_class, road_names, road_oneway, SIZE)

    # waterways: rivers, canals and streams as lines, width from the OSM width tag when present
    rgroups = {}
    for w in ways:
        t = w.get('tags', {})
        kind = t.get('waterway')
        if kind not in WATER_WIDTH or t.get('tunnel') in ('yes', 'culvert'):
            continue
        width = WATER_WIDTH[kind]
        try:
            width = min(2.0, max(width * 0.6, float(t['width'].split()[0]) / M_PER_UNIT))
        except (KeyError, ValueError):
            pass
        name = RIVER_NAMES.get(t.get('name', ''), t.get('name', ''))
        rgroups.setdefault((name, round(width, 2)), []).append(w)
    rivers, river_names, river_widths = [], [], []
    for (name, width), ws in sorted(rgroups.items(), key=lambda kv: -kv[0][1]):
        for ch in chains(ws):
            for piece in clip(tidy(ch, 0.08)):
                if len(piece) >= 2 and length(piece) > 1.0:
                    rivers.append(piece)
                    river_names.append(name)
                    river_widths.append(width)

    # water areas: lakes, ponds, reservoirs and mapped river banks
    polys = []
    for e in els:
        t = e.get('tags', {})
        if not (t.get('natural') == 'water' or t.get('waterway') == 'riverbank' or t.get('landuse') == 'reservoir'):
            continue
        if e['type'] != 'way' or len(e.get('geometry', ())) < 4:
            continue
        ring = [proj(p['lon'], p['lat']) for p in e['geometry']]
        if math.hypot(ring[0][0] - ring[-1][0], ring[0][1] - ring[-1][1]) > 0.05:
            continue
        poly = clip_poly(tidy_ring(ring, 0.05))
        if len(poly) >= 3 and area(poly) > 0.25:
            polys.append({'name': POND_NAMES.get(t.get('name'), t.get('name', '')), 'points': poly})
    # the river and the canals whose banks are mapped, with their islands
    with open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'hatyai-water.json')) as f:
        polys += water.mapped_banks(json.load(f)['elements'], ORIGIN, UNITS_PER_KM, BANK_NAMES, tidy_ring, clip_poly, area)

    # railway main lines (no service tracks)
    rw = [w for w in ways if w.get('tags', {}).get('railway') == 'rail' and not w['tags'].get('service')]
    rails = []
    for ch in chains(rw):
        for piece in clip(tidy(ch, 0.25)):
            if len(piece) >= 2 and length(piece) > 12:
                rails.append(piece)

    # elevated road spans: long road bridges that cross the railway, each carriageway on its own. OSM's bridge way
    # is the structure itself; the ramp runs on along the road at both ends (BANK), but it has to be back on the
    # ground by the next junction at street level
    BANK, RAMP, HEIGHT = 1.0, 4.0, 0.22
    def crosses(p1, p2, p3, p4):
        d = lambda a, b, c: (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
        return d(p1, p2, p3) * d(p1, p2, p4) < 0 and d(p3, p4, p1) * d(p3, p4, p2) < 0
    def near_rail(a, b):
        return any(crosses(a, b, r[i - 1], r[i]) for r in rails for i in range(1, len(r)))
    def along(q, r):
        """(distance of q from the line r, how far along r that is)"""
        best, s = (1e9, 0), 0
        for (ax, az), (bx, bz) in zip(r, r[1:]):
            l = math.hypot(bx - ax, bz - az)
            if l:
                u = max(0, min(l, ((q[0] - ax) * (bx - ax) + (q[1] - az) * (bz - az)) / l))
                best = min(best, (math.hypot(q[0] - ax - (bx - ax) * u / l, q[1] - az - (bz - az) * u / l), s + u))
            s += l
        return best
    def point(r, n):
        for (ax, az), (bx, bz) in zip(r, r[1:]):
            l = math.hypot(bx - ax, bz - az)
            if n <= l:
                return [ax + (bx - ax) * n / l, az + (bz - az) * n / l]
            n -= l
        return r[-1]
    overpasses = []
    for name, a, b in long_bridges:
        if not near_rail(a, b):
            continue
        d, i = min((along(a, r)[0] + along(b, r)[0], i) for i, r in enumerate(roads) if road_names[i] == name)
        if d > 0.5 or any(o['road'] == i for o in overpasses):
            continue
        n0, n1 = sorted((along(a, roads[i])[1], along(b, roads[i])[1]))
        mid = (n0 + n1) / 2
        lo, hi = max(0.25, n0 - BANK), min(length(roads[i]) - 0.25, n1 + BANK)
        for j, r in enumerate(roads):
            for q in r if j != i else ():
                d, n = along(q, roads[i])
                if d < 0.04 and lo - 0.3 < n <= n0 + 0.1:
                    lo = max(lo, n + 0.25)
                if d < 0.04 and n1 - 0.1 <= n < hi + 0.3:
                    hi = min(hi, n - 0.25)
        overpasses.append({'road': i, 'n': [lo, hi], 'height': HEIGHT, 'ramp': RAMP,
                           # half widths of the deck, left and right of the road's middle: about true to life (the
                           # streets on the ground are drawn wider than that), so the streets beside the ramps stay open
                           'half': [0.115, 0.1] if road_oneway[i] == 2 else [0.112, 0.112],
                           'name': 'สะพานข้ามทางรถไฟ ' + th_name(name)})
    # the two carriageways of one bridge share a deck: the same ramps, seen from either side
    for o in overpasses:
        for q in overpasses:
            if q is o or q['name'] != o['name'] or 'pair' in o or 'pair' in q:
                continue
            ends = sorted(along(point(roads[q['road']], n), roads[o['road']])[1] for n in q['n'])
            o['n'] = [max(o['n'][0], ends[0]), min(o['n'][1], ends[1])]
            q['n'] = sorted(along(point(roads[o['road']], n), roads[q['road']])[1] for n in o['n'])
            o['pair'], q['pair'] = q['road'], o['road']
            q['name'] = ''
    for o in overpasses:
        o['n'] = [round(v, 2) for v in o['n']]
        print('overpass on road', o['road'], o['name'] or '(other carriageway)', 'from', o['n'][0], 'to', o['n'][1], 'of', round(length(roads[o['road']]), 1))

    # terrain: SRTM metres on a 1-unit grid, true vertical scale above the town floor
    dem = json.load(open(dem_src))
    terrain = {
        'step': dem['step'], 'cols': dem['cols'], 'rows': dem['rows'], 'base': TERRAIN_BASE,
        'metresPerUnit': round(M_PER_UNIT, 3), 'source': 'SRTM 30 m (AWS Terrain Tiles)',
        'metres': [int(round(v)) for row in dem['metres'] for v in row],
    }
    terrain['metres'], gone = level_town(terrain['metres'], dem['cols'], dem['rows'], TERRAIN_BASE)
    print(gone, 'points of false hills levelled')
    # and no pond may lie on a slope
    print(water.lay_low(terrain, polys, SIZE), 'lakes laid at the height of the town,', len(water.level_ponds(terrain, polys, SIZE)), 'ponds levelled on the hills')
    peaks = []
    for e in els:
        t = e.get('tags', {})
        if e['type'] == 'node' and t.get('natural') == 'peak' and t.get('ele'):
            ele = int(float(t['ele']))
            if t.get('name') or ele >= 300:
                peaks.append({'name': (t.get('name', '').replace('บันใด', 'บันได') or 'ยอดเขา') + f' {ele} ม.', 'at': proj(e['lon'], e['lat']), 'ele': ele})

    peaks.sort(key=lambda pk: (pk['name'].startswith('ยอดเขา '), -pk['ele']))
    P = lambda lon, lat: proj(lon, lat)
    plan = {
        'title': 'หาดใหญ่ เมืองจิ๋ว',
        'subtitle': 'HAT YAI  /  SONGKHLA  /  THAILAND',
        'credit': 'ถนน คลอง แหล่งน้ำ ทางรถไฟ อาคาร ไฟจราจร และสถานที่ ตามจริงจาก © OpenStreetMap contributors (openstreetmap.org/copyright) · ความสูงภูเขาจาก SRTM · สเกลเดียวทั้งผัง ~1:42,000 · ความสูงอาคารที่ OSM ไม่ระบุเป็นค่าประมาณ · รถ คน เรือเป็นภาพจำลอง',
        'scale': {'unitsPerKm': UNITS_PER_KM, 'origin': list(ORIGIN), 'source': 'OpenStreetMap (ODbL)'},
        'seed': 90,
        'size': list(SIZE),
        'detail': 0.3,
        'cityCenter': P(100.4720, 7.0070),
        'cityRadius': 34,
        'mainStreet': {'name': 'ถนนเพชรเกษม ย่านกิมหยง', 'at': P(100.4712, 7.0080)},
        'walls': ['#fff1d6', '#f3c79b', '#b9dccf', '#f7e3c7', '#e9a77d', '#d8e3ea', '#f6d27a'],
        'roofs': ['#b8432a', '#d4622f', '#8e3b2c', '#3d6f86', '#5c6b73', '#c24a2a'],
        'roads': roads,
        'roadClass': road_class,
        'roadNames': road_names,
        'roadOneway': road_oneway,
        'links': links,
        'overpasses': overpasses,
        'noCrossing': [{'name': 'อุโมงค์กัลยาณมิตร', 'at': P(100.4656, 7.0172)}],
        'rivers': rivers,
        'riverNames': river_names,
        'riverWidths': river_widths,
        'waterAreas': polys,
        'rails': rails,
        'terrain': terrain,
        'peaks': peaks,
        'labels': [{'text': 'สะพานดำ (สะพานรถไฟข้ามคลองอู่ตะเภา)', 'at': P(100.4599, 7.02455), 'y': 1.6}],
        'landmarks': [
            {'kind': 'market', 'name': 'ตลาดกิมหยง', 'caption': 'ตลาดเก่ากลางเมือง ข้างถนนเพชรเกษมเชิงสะพานข้ามทางรถไฟ', 'at': P(100.46989, 7.00838), 'view': P(100.4675, 7.0075), 'overMinor': True},
            {'kind': 'police', 'name': 'สถานีตำรวจภูธรหาดใหญ่', 'caption': 'ถนนหน้าสถานี ฝั่งตะวันตกของทางรถไฟ ใต้สะพานเพชรเกษม', 'at': P(100.46476, 7.00627)},
            {'kind': 'clocktower', 'name': 'หอนาฬิกาหาดใหญ่', 'caption': 'ถนนเพชรเกษม ข้างท่ารถหอนาฬิกา', 'at': P(100.47019, 7.01173)},
            {'kind': 'fountain', 'name': 'วงเวียนน้ำพุ', 'caption': 'วงเวียนบนถนนเพชรเกษม/นิพัทธ์สงเคราะห์', 'at': P(100.47140, 7.01400)},
            {'kind': 'hospital', 'name': 'โรงพยาบาลหาดใหญ่', 'caption': 'ถนนรัถการ ทางเหนือของวงเวียนน้ำพุ', 'at': P(100.46904, 7.01711)},
            {'kind': 'mall', 'name': 'ลีการ์เด้นส์ พลาซ่า', 'caption': 'ย่านนิพัทธ์อุทิศ ใจกลางเมือง', 'at': P(100.47163, 7.00588)},
            {'kind': 'station', 'name': 'สถานีรถไฟชุมทางหาดใหญ่', 'caption': 'ชุมทางรถไฟสายใต้ สุดถนนธรรมนูญวิถี', 'at': P(100.46765, 7.00397)},
            {'kind': 'school', 'name': 'โรงเรียนแสงทองวิทยา', 'caption': 'ถนนธรรมนูญวิถี', 'at': P(100.47551, 7.00523), 'overMinor': True},
            {'kind': 'bus', 'name': 'สถานีขนส่งหาดใหญ่', 'caption': 'ถนนกาญจนวณิชย์ ใกล้เซ็นทรัล', 'at': P(100.48191, 6.99466)},
            {'kind': 'central', 'name': 'เซ็นทรัล หาดใหญ่', 'caption': 'ถนนกาญจนวณิชย์ ทางใต้ของเมือง', 'at': P(100.48349, 6.99189)},
            {'kind': 'chuechang', 'name': 'วัดฉื่อฉาง', 'caption': 'วัดจีนนิกาย ผนังขาวกรุกระเบื้อง ชายคาส้มงอนซ้อนชั้น ซุ้มประตูเขียว ถนนศุภสารรังสรรค์', 'at': P(100.47212, 7.00868), 'yaw': 7.6, 'front': 'ถนนศุภสารรังสรรค์'},
            {'kind': 'reclining', 'name': 'วัดหาดใหญ่ใน', 'caption': 'พระพุทธหัตถมงคล พระนอนยาว 35 เมตร ฝั่งตะวันตกคลองอู่ตะเภา', 'at': P(100.4536, 7.00364), 'yaw': 108.1},
            {'kind': 'stadium', 'name': 'สนามกีฬาจิระนคร', 'caption': 'เหนือวงเวียนน้ำพุ', 'at': P(100.471806, 7.020231), 'yaw': -83.5},
            {'kind': 'university', 'name': 'มหาวิทยาลัยสงขลานครินทร์', 'caption': 'ม.อ. วิทยาเขตหาดใหญ่ ริมอ่างเก็บน้ำ', 'at': P(100.49727, 7.00925)},
            {'kind': 'buddha', 'name': 'พระพุทธมงคลมหาราช', 'caption': 'พระยืนทองเหลือง สูง 19.90 เมตร บนเขาคอหงส์ มีกระเช้าลอยฟ้า', 'at': P(100.51089, 7.04132), 'yaw': -51.7, 'cable': P(100.5040, 7.0428)},
            {'kind': 'floating', 'name': 'ตลาดน้ำคลองแห', 'caption': 'ริมคลองแห ทางเหนือของเมือง', 'at': P(100.4738, 7.04617),
             # its side at the water: the north bank, across from the temple (OSM way 1156247874)
             'bank': [P(100.4746035, 7.0462508), P(100.4737223, 7.0460892), P(100.4731492, 7.0460237)]},
        ],
    }
    # v5: real building footprints, places, traffic lights; landmark models at real size
    import places as PL, shop_boards, street_signs
    kx = 111.320 * math.cos(math.radians(ORIGIN[1])) * UNITS_PER_KM
    kz = 110.574 * UNITS_PER_KM
    fine = lambda lon, lat: [(lon - ORIGIN[0]) * kx, (ORIGIN[1] - lat) * kz]
    # model size: board units per model unit (clock tower ~20 m, Buddha statue 19.9 m on its base,
    # reclining Buddha hall ~50 m, roundabout island ~30 m, stadium track ~170 m)
    MODEL_SCALE = {'clocktower': 0.05, 'buddha': 0.03, 'reclining': 0.024, 'fountain': 0.095, 'floating': 0.16, 'stadium': 0.36}
    # landmarks are places to visit; other modelled buildings are labelled under their place category
    NOT_SIGHTS = {'police': 'gov', 'hospital': 'hospital', 'school': 'school', 'university': 'school', 'bus': 'transit',
                  'station': 'transit', 'mall': 'mall', 'central': 'mall', 'stadium': 'gov'}
    for l in plan['landmarks']:
        if l['kind'] in NOT_SIGHTS:
            l['cat'] = NOT_SIGHTS[l['kind']]
    for l in plan['landmarks']:
        if l['kind'] in MODEL_SCALE and not l.get('inset'):
            l['scale'] = MODEL_SCALE[l['kind']]
        if l['kind'] == 'fountain':
            # sit the fountain on the real roundabout island: the centre of the closed loop road around it
            best = None
            for i, r in enumerate(roads):
                if len(r) > 4 and r[0] == r[-1]:
                    c = [sum(q[0] for q in r[:-1]) / (len(r) - 1), sum(q[1] for q in r[:-1]) / (len(r) - 1)]
                    d = math.hypot(c[0] - l['at'][0], c[1] - l['at'][1])
                    if d < 2 and (best is None or d < best[0]):
                        best = (d, c, r)
            if best:
                _, c, r = best
                rad = sum(math.hypot(q[0] - c[0], q[1] - c[1]) for q in r[:-1]) / (len(r) - 1)
                island = max(0.15, rad - 0.62 / 2)
                l['at'] = [round(c[0], 2), round(c[1], 2)]
                l['scale'] = round(2 * island / 5.2, 4)
                l['clear'] = round(island + 0.05, 2)
        if l['kind'] == 'chuechang':
            # the OSM footprint (about 30 x 37 m) sets the position and the facing of the model (1 model unit = 1 m)
            l['scale'] = round(1 / M_PER_UNIT, 5)
    extra = PL.build(places_src, fine, SIZE, plan['landmarks'], plan['cityCenter'])
    plan.update({
        'realScale': True,
        'buildings': extra['buildings'],
        'buildingStyles': extra['styles'],
        'grounds': extra['grounds'],
        'signals': extra['signals'],
        'placeCategories': extra['categories'],
        'places': extra['places'],
    })
    # heights that photographs show plainly (decimetres): the station's wings and its front block, and Central
    for b in plan['buildings']:
        if b[0] == PL.S_STATION:
            b[1] = 150 if len(b) <= 10 else 105
        elif b[0] == PL.S_CENTRAL:
            b[1] = 240
    print(len(extra['buildings']), 'buildings', extra['stats'], len(extra['places']), 'places', len(extra['signals']), 'signals', len(extra['grounds']), 'grounds')
    plan['roadEnglish'] = street_signs.english(road_names, {'elements': els})
    plan['boards'] = shop_boards.boards(plan['size'])
    # where a drive can begin: the names in the list, the place each stands for, and for some a view chosen by eye
    # [x, z, heading] (start.js finds the others by itself)
    plan['starts'] = [{'name': name, 'of': of, **({'from': view[0]} if view else {})} for name, of, *view in STARTS]
    print('roads without a Thai name:', sum(1 for n in road_names if not n), 'of', len(road_names))
    with open(dst, 'w') as f:
        json.dump(plan, f, ensure_ascii=False, separators=(',', ':'))
    segs = sum(len(r) - 1 for r in roads)
    print(f'{len(roads)} roads ({road_class.count("major")} major, {road_class.count("mid")} mid), {segs} segments, '
          f'{len(rivers)} waterways ({sum(len(r) - 1 for r in rivers)} segments), {len(polys)} water areas, {len(rails)} rails, '
          f'{len(overpasses)} overpasses {[o["name"] for o in overpasses]}, {len(peaks)} peaks')

if __name__ == "__main__":
    main()
