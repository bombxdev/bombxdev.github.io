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

def level_ponds(terrain, polys, size):
    """The heights were measured on a grid of about 40 m, and a pond on a slope came out as a slope: its water lay under the
    ground. The ground under a pond and just around it takes the height of the water (the middle one of the heights measured
    on it). Changes terrain['metres']; returns how many ponds were levelled."""
    cols, rows, step, m = terrain['cols'], terrain['rows'], terrain['step'], terrain['metres']
    base, done = terrain['base'], 0
    at = lambda x, z: ((x + size[0] / 2) / step, (z + size[1] / 2) / step)
    def height(x, z):
        i, j = at(x, z)
        a, b = min(cols - 2, max(0, int(i))), min(rows - 2, max(0, int(j)))
        u, v = min(1, max(0, i - a)), min(1, max(0, j - b))
        q = lambda p, r: max(base, m[r * cols + p])
        return (q(a, b) * (1 - u) + q(a + 1, b) * u) * (1 - v) + (q(a, b + 1) * (1 - u) + q(a + 1, b + 1) * u) * v
    new = list(m)
    for poly in sorted(polys, key=lambda p: -len(p['points'])):
        ring = poly['points']
        xs, zs = [p[0] for p in ring], [p[1] for p in ring]
        rim = [height(x, z) for x, z in ring]
        nodes = [(a, b) for a in range(int(at(min(xs), 0)[0]), int(at(max(xs), 0)[0]) + 2) for b in range(int(at(0, min(zs))[1]), int(at(0, max(zs))[1]) + 2)
                 if a < cols - 1 and b < rows - 1 and a >= 0 and b >= 0]
        inner = [height(a * step - size[0] / 2, b * step - size[1] / 2) for a, b in nodes if inside(ring, a * step - size[0] / 2, b * step - size[1] / 2)]
        if max(rim + inner) <= base + 0.01:
            continue
        some = sorted(inner) if len(inner) > 2 else sorted(rim)
        level = round(some[len(some) // 2] if len(inner) > 2 else some[len(some) // 4], 2)
        for a, b in nodes:
            x, z = a * step - size[0] / 2, b * step - size[1] / 2
            if meets_square(ring, x, z, x + step, z + step):
                for p, q in ((a, b), (a + 1, b), (a, b + 1), (a + 1, b + 1)):
                    new[q * cols + p] = level
        poly['level'] = level
        done += 1
    m[:] = new
    return done
