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
    levels = level_ponds(terrain, polys, size)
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
def level_ponds(terrain, polys, size):
    """The heights were measured on a grid of about 40 m, and a pond on a slope came out as a slope: its water lay under the
    ground. The ground under a pond and just around it takes the height of the water (the middle one of the heights measured
    on it). Ponds so close together that they share a corner of the grid get one height, between those of all of them.
    Changes terrain['metres']; returns {number of the pond: metres} of all that were levelled above the level ground."""
    cols, rows, step, m, base = terrain['cols'], terrain['rows'], terrain['step'], terrain['metres'], terrain['base']
    at = lambda x, z: ((x + size[0] / 2) / step, (z + size[1] / 2) / step)
    place = lambda a, b: (a * step - size[0] / 2, b * step - size[1] / 2)
    def height(x, z):
        i, j = at(x, z)
        a, b = min(cols - 2, max(0, int(i))), min(rows - 2, max(0, int(j)))
        u, v = min(1, max(0, i - a)), min(1, max(0, j - b))
        q = lambda p, r: max(base, m[r * cols + p])
        return (q(a, b) * (1 - u) + q(a + 1, b) * u) * (1 - v) + (q(a, b + 1) * (1 - u) + q(a + 1, b + 1) * u) * v
    groups, done = [], {}
    for k, poly in enumerate(polys):
        ring = poly['points']
        xs, zs = [p[0] for p in ring], [p[1] for p in ring]
        rim = sorted(height(x, z) for x, z in ring)
        nodes = [(a, b) for a in range(int(at(min(xs), 0)[0]), int(at(max(xs), 0)[0]) + 2) for b in range(int(at(0, min(zs))[1]), int(at(0, max(zs))[1]) + 2)
                 if a < cols - 1 and b < rows - 1 and a >= 0 and b >= 0]
        inner = sorted(height(*place(a, b)) for a, b in nodes if inside(ring, *place(a, b)))
        # the corners of all the squares it touches
        under = {c for a, b in nodes if meets_square(ring, *place(a, b), *place(a + 1, b + 1)) for c in ((a, b), (a + 1, b), (a, b + 1), (a + 1, b + 1))}
        area = abs(sum(p[0] * q[1] - q[0] * p[1] for p, q in zip(ring, ring[1:] + ring[:1]))) / 2
        low = max(rim + inner) <= base + 0.01
        level = base if low else inner[len(inner) // 2] if len(inner) > 2 else rim[len(rim) // 4]
        one = [[k], under, level * area, area, low]
        for g in [g for g in groups if g[1] & under]:
            groups.remove(g)
            one = [one[0] + g[0], one[1] | g[1], one[2] + g[2], one[3] + g[3], one[4] or g[4]]
        groups.append(one)
    for ponds, under, sum_, area, low in groups:
        level = base if low else round(sum_ / area, 2)
        for a, b in under:
            # (what lies below the ground the town stands on is level ground anyway)
            m[b * cols + a] = level if level > base else min(base, m[b * cols + a])
        if level > base:
            done.update((k, level) for k in ponds)
    return done
