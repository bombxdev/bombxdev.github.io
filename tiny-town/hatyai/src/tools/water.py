#!/usr/bin/env python3
"""Waters of the plan: real outlines from OpenStreetMap's multipolygons, and terrain that lies level under a pond.

A river whose banks are mapped (คลองอู่ตะเภา, คลองแห, คลอง ร.1) is a relation in OpenStreetMap: many ways, joined here to
closed rings, with its islands as holes. Everything is in board units, see board.py.
"""
import math

def join_rings(members, role, proj):
    """The ways of one role, joined end to end: closed rings of [x, z] (what does not close is left out)."""
    parts = [[tuple(proj(p['lon'], p['lat'])) for p in m['geometry']] for m in members if m.get('role', 'outer') == role and m.get('geometry')]
    out = []
    while parts:
        ring = parts.pop(0)
        going = True
        while ring[0] != ring[-1] and going:
            going = False
            for i, s in enumerate(parts):
                if s[0] == ring[-1] or s[-1] == ring[-1]:
                    ring = ring + (s if s[0] == ring[-1] else s[::-1])[1:]
                    parts.pop(i)
                    going = True
                    break
        if ring[0] == ring[-1] and len(ring) > 3:
            out.append([list(p) for p in ring])
    return out

def mapped_banks(relations, origin, per_km, names, tidy_ring, clip_poly, area):
    """The water areas of OpenStreetMap's relations: [{name, points, holes?}] in board units, cut off at the board's edge."""
    fine = lambda lon, lat: (round((lon - origin[0]) * 111.320 * math.cos(math.radians(origin[1])) * per_km, 3), round((origin[1] - lat) * 110.574 * per_km, 3))
    two = lambda ring: [[round(a, 2), round(b, 2)] for a, b in ring]
    out = []
    for e in relations:
        tags = e.get('tags', {})
        if tags.get('intermittent') == 'yes':
            continue
        holes = [tidy_ring(r, 0.03) for r in join_rings(e['members'], 'inner', fine)]
        for ring in join_rings(e['members'], 'outer', fine):
            poly = clip_poly(tidy_ring(ring, 0.03))
            if len(poly) < 3 or area(poly) < 0.25:
                continue
            points = two(poly)
            # (without the points that rounding laid on top of each other)
            one = {'name': names.get(e['id'], tags.get('name', '')), 'points': [p for i, p in enumerate(points) if p != points[i - 1]]}
            islands = [two(h) for h in holes if inside(poly, *h[0])]
            if islands:
                one['holes'] = islands
            out.append(one)
    return out

def inside(ring, x, z):
    odd = False
    for (xi, zi), (xj, zj) in zip(ring, ring[-1:] + ring[:-1]):
        if (zi > z) != (zj > z) and x < (xj - xi) * (z - zi) / (zj - zi) + xi:
            odd = not odd
    return odd

def in_water(poly, x, z):
    return inside(poly['points'], x, z) and not any(inside(h, x, z) for h in poly.get('holes', ()))

def meets_square(ring, x0, z0, x1, z1):
    """does the outline touch the square, or lie around it?"""
    if any(x0 <= x <= x1 and z0 <= z <= z1 for x, z in ring) or inside(ring, (x0 + x1) / 2, (z0 + z1) / 2):
        return True
    for (ax, az), (bx, bz) in zip(ring, ring[1:] + ring[:1]):
        t0, t1 = 0.0, 1.0
        for p, q in ((ax - bx, ax - x0), (bx - ax, x1 - ax), (az - bz, az - z0), (bz - az, z1 - az)):
            if p == 0:
                if q < 0:
                    break
                continue
            if p < 0:
                t0 = max(t0, q / p)
            else:
                t1 = min(t1, q / p)
        else:
            if t0 <= t1:
                return True
    return False

def lay_low(terrain, polys, size, most=8.5, wide=5):
    """Lakes that lie only a few metres above the level ground of the town (`most`) are laid at its height, because only
    there the page can dig them out (to swim, fish and sail in). The land around slopes gently down to them, over `wide`
    squares of the grid. Changes terrain['metres']; returns how many lakes that were."""
    cols, rows, step, m, base = terrain['cols'], terrain['rows'], terrain['step'], terrain['metres'], terrain['base']
    old = list(m)
    levels = level_ponds(terrain, polys, size, cut=False)
    m[:] = old
    place = lambda a, b: (a * step - size[0] / 2, b * step - size[1] / 2)
    low, done = set(), 0
    for k, level in levels.items():
        if level > base + most:
            continue
        done += 1
        ring = polys[k]['points']
        xs, zs = [q[0] for q in ring], [q[1] for q in ring]
        for a in range(max(0, int((min(xs) + size[0] / 2) / step)), min(cols - 1, int((max(xs) + size[0] / 2) / step) + 1)):
            for b in range(max(0, int((min(zs) + size[1] / 2) / step)), min(rows - 1, int((max(zs) + size[1] / 2) / step) + 1)):
                if meets_square(ring, *place(a, b), *place(a + 1, b + 1)):
                    low |= {(a, b), (a + 1, b), (a, b + 1), (a + 1, b + 1)}
    for b in range(rows):
        for a in range(cols):
            v = m[b * cols + a]
            if v <= base:
                continue
            d = min((((a - i) ** 2 + (b - j) ** 2) ** 0.5 for i, j in low if abs(a - i) <= wide and abs(b - j) <= wide), default=wide)
            if d < wide:
                t = d / wide
                m[b * cols + a] = round(base + (v - base) * t * t * (3 - 2 * t), 2)
    return done
def cut_off(ring, axis, at, keep):
    """The part of an outline on one side of a line of the grid: axis 0 = x, 1 = z; keep = -1 below it, 1 above it."""
    out = []
    for p, q in zip(ring, ring[1:] + ring[:1]):
        a, b = (p[axis] - at) * keep, (q[axis] - at) * keep
        if a >= 0:
            out.append(p)
        if (a > 0 > b) or (a < 0 < b):
            t = a / (a - b)
            out.append([round(p[0] + (q[0] - p[0]) * t, 3), round(p[1] + (q[1] - p[1]) * t, 3)])
    return [p for k, p in enumerate(out) if p != out[k - 1]]

def area_of(ring):
    return abs(sum(p[0] * q[1] - q[0] * p[1] for p, q in zip(ring, ring[1:] + ring[:1]))) / 2

def level_ponds(terrain, polys, size, steep=0.5, alike=3, cut=True, high=8):
    """The heights were measured on a grid of about 40 m, and a pond on a slope came out as a slope: its water lay under the
    ground. The ground under a pond and just around it takes the height of the water (the middle one of the heights measured
    on it). Ponds that share a corner of the grid get one height, between those of all of them, if they lie about as high
    (`alike` metres); where one lies well above the other, the two are cut back to the lines of the grid until there is a
    row of squares between them for the slope. The land beside a pond slopes no more than `steep`, or than it did before.
    Changes terrain['metres'] and (`cut`) the outlines of such ponds; returns {number of the pond: metres} of all that were
    levelled above the level ground."""
    cols, rows, step, m, base = terrain['cols'], terrain['rows'], terrain['step'], terrain['metres'], terrain['base']
    at = lambda x, z: ((x + size[0] / 2) / step, (z + size[1] / 2) / step)
    place = lambda a, b: (a * step - size[0] / 2, b * step - size[1] / 2)
    old = [max(base, v) for v in m]
    def height(x, z):
        i, j = at(x, z)
        a, b = min(cols - 2, max(0, int(i))), min(rows - 2, max(0, int(j)))
        u, v = min(1, max(0, i - a)), min(1, max(0, j - b))
        q = lambda p, r: old[r * cols + p]
        return (q(a, b) * (1 - u) + q(a + 1, b) * u) * (1 - v) + (q(a, b + 1) * (1 - u) + q(a + 1, b + 1) * u) * v
    def look(ring):
        """[the corners of all the squares it touches, its height, its area, does it lie on the level ground?]"""
        xs, zs = [p[0] for p in ring], [p[1] for p in ring]
        rim = sorted(height(x, z) for x, z in ring)
        nodes = [(a, b) for a in range(int(at(min(xs), 0)[0]), int(at(max(xs), 0)[0]) + 2) for b in range(int(at(0, min(zs))[1]), int(at(0, max(zs))[1]) + 2)
                 if a < cols - 1 and b < rows - 1 and a >= 0 and b >= 0]
        inner = sorted(height(*place(a, b)) for a, b in nodes if inside(ring, *place(a, b)))
        under = {c for a, b in nodes if meets_square(ring, *place(a, b), *place(a + 1, b + 1)) for c in ((a, b), (a + 1, b), (a, b + 1), (a + 1, b + 1))}
        low = max(rim + inner) <= base + 0.01
        return under, base if low else inner[len(inner) // 2] if len(inner) > 2 else rim[len(rim) // 4], area_of(ring), low
    rings = [poly['points'] for poly in polys]
    seen = [look(ring) for ring in rings]
    def put(k, ring):
        rings[k] = polys[k]['points'] = ring
        seen[k] = look(ring)
    hair = 0.01
    # a small pond up on a hill that only just reaches into one more row of squares is cut back to the line
    for k, ring in enumerate(rings if cut else ()):
        if seen[k][1] < base + high or max(max(p[i] for p in ring) - min(p[i] for p in ring) for i in (0, 1)) > 3 * step:
            continue
        for axis in (0, 1):
            for keep, end in ((-1, max(p[axis] for p in ring)), (1, min(p[axis] for p in ring))):
                line = math.floor((end + size[axis] / 2) / step) * step - size[axis] / 2 if keep < 0 else math.ceil((end + size[axis] / 2) / step) * step - size[axis] / 2
                if 0 < abs(end - line) < 0.2 * step:
                    ring = cut_off(ring, axis, line + keep * hair, keep)
        if ring != rings[k]:
            put(k, ring)
    # and where two of different heights share a corner of the grid
    for i in range(len(rings) if cut else 0):
        for j in range(i):
            if not seen[i][0] & seen[j][0] or abs(seen[i][1] - seen[j][1]) <= alike or min(seen[i][1], seen[j][1]) < base + high:
                continue
            ways = []
            for axis in (0, 1):
                corners = sorted({c[axis] for c in seen[i][0] & seen[j][0]})
                for line in range(corners[0] - 1, corners[-1] + 1):
                    for side in (-1, 1):
                        u = cut_off(rings[i], axis, (line if side < 0 else line + 1) * step - size[axis] / 2 + side * hair, side)
                        w = cut_off(rings[j], axis, (line + 1 if side < 0 else line) * step - size[axis] / 2 - side * hair, -side)
                        if len(u) > 2 and len(w) > 2:
                            ways.append((seen[i][2] + seen[j][2] - area_of(u) - area_of(w), axis, line, side, u, w))
            lost, _, _, _, u, w = min(ways, key=lambda q: q[:4])
            if lost < 0.4 * min(seen[i][2], seen[j][2]):
                put(i, u)
                put(j, w)
    groups, done = [], {}
    for k, (under, level, area, low) in enumerate(seen):
        one = [[k], under, level * area, area, low]
        for g in [g for g in groups if g[1] & under]:
            groups.remove(g)
            one = [one[0] + g[0], one[1] | g[1], one[2] + g[2], one[3] + g[3], one[4] or g[4]]
        groups.append(one)
    laid = {}
    for ponds, under, sum_, area, low in groups:
        level = base if low else round(sum_ / area, 2)
        for a, b in under:
            # (what lies below the ground the town stands on is level ground anyway)
            m[b * cols + a] = level if level > base else min(base, m[b * cols + a])
            if level > base:
                laid[a, b] = level
        if level > base:
            done.update((k, level) for k in ponds)
    # the land beside them: from pond to land, square by square
    edge, reach = list(laid), {}
    while edge:
        more = []
        for a, b in edge:
            here = m[b * cols + a]
            for c, d in ((a - 1, b), (a + 1, b), (a, b - 1), (a, b + 1)):
                if not (0 <= c < cols and 0 <= d < rows) or (c, d) in laid or m[d * cols + c] <= base:
                    continue
                v, most = m[d * cols + c], max(steep * step * terrain['metresPerUnit'], abs(old[d * cols + c] - old[b * cols + a]))
                to = round(min(max(v, here - most), here + most), 2)
                if abs(to - v) > 0.02 and reach.get((c, d), 0) < 12:
                    m[d * cols + c] = to
                    reach[c, d] = reach.get((c, d), 0) + 1
                    more.append((c, d))
        edge = more
    return done

if __name__ == '__main__':
    # python3 water.py PLAN.json NEW.json: the terrain and the ponds of a plan that is there already, laid level once more
    import json, sys
    from pathlib import Path
    import osm_to_plan as maker
    plan = json.load(open(sys.argv[1]))
    ground = dict(plan['terrain'])
    ground['metres'] = [round(v) for row in json.load(open(Path(__file__).with_name('hatyai-dem.json')))['metres'] for v in row]
    ground['metres'], _ = maker.level_town(ground['metres'], ground['cols'], ground['rows'], maker.TERRAIN_BASE)
    lay_low(ground, plan['waterAreas'], maker.SIZE)
    level_ponds(ground, plan['waterAreas'], maker.SIZE)
    changed = sum(a != b for a, b in zip(plan['terrain']['metres'], ground['metres']))
    plan['terrain'] = ground
    json.dump(plan, open(sys.argv[2], 'w'), ensure_ascii=False, separators=(',', ':'))
    print(f"{changed} of {len(ground['metres'])} heights changed")
