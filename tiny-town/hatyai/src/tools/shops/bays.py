# every bay of every front that looks out on something: where it is, whose it is, which street it faces
import json, math, collections, os
S = os.environ['HATYAI_WORK'].rstrip('/') + '/'
plan = json.load(open(S + 'plan-houses.json'))
walls = json.load(open(S + 'walls.json'))
CELL = 0.5
grid = collections.defaultdict(list)
for ri, pts in enumerate(plan['roads']):
    for i in range(len(pts) - 1):
        (x0, z0), (x1, z1) = pts[i], pts[i + 1]
        l = math.hypot(x1 - x0, z1 - z0)
        n = max(1, int(l / 0.3) + 1)
        for q in range(n + 1):
            t = q / n
            c = (math.floor((x0 + (x1 - x0) * t) / CELL), math.floor((z0 + (z1 - z0) * t) / CELL))
            e = (ri, x0, z0, x1, z1)
            if not grid[c] or grid[c][-1] is not e: grid[c].append(e)
cls = plan['roadClass']; names = plan['roadNames']
HALF = {'major': 0.31, 'mid': 0.2, 'minor': 0.12}
def facing(x, z, nx, nz, reach=1.0):
    # the first street in front of a spot on a wall: the nearest whose nearest point lies before the wall
    best = None
    seen = set()
    k = int(reach / CELL) + 1
    ci, cj = math.floor(x / CELL), math.floor(z / CELL)
    for i in range(ci - k, ci + k + 1):
        for j in range(cj - k, cj + k + 1):
            for e in grid.get((i, j), ()):
                if e in seen: continue
                seen.add(e)
                ri, x0, z0, x1, z1 = e
                dx, dz = x1 - x0, z1 - z0
                L = dx * dx + dz * dz or 1e-9
                t = max(0, min(1, ((x - x0) * dx + (z - z0) * dz) / L))
                qx, qz = x0 + dx * t - x, z0 + dz * t - z
                d = math.hypot(qx, qz)
                if d > reach + 0.3: continue
                f = (qx * nx + qz * nz) / (d or 1e-9)
                if f < 0.5: continue
                edge = d - HALF.get(cls[ri], 0.12)
                if best is None or edge < best[0]: best = (edge, ri)
    return best
out = []
for w in walls:
    k, st, look, x, z, X, Z, ua, ub, floors, o, storey, g0, old, run = w
    if look > 2: continue
    l = math.hypot(X - x, Z - z)
    if l < 0.05: continue
    ux, uz = (X - x) / l, (Z - z) / l
    nx, nz = uz * o, -ux * o
    lo, hi = min(ua, ub), max(ua, ub)
    for b in range(math.floor(lo + 0.02), math.ceil(hi - 0.02)):
        a0, a1 = max(b, lo), min(b + 1, hi)
        if a1 - a0 < 0.6: continue
        s = (a0 + a1) / 2
        u = l * (s - ua) / (ub - ua)
        px, pz = x + ux * u, z + uz * u
        f = facing(px, pz, nx, nz)
        out.append([round(px, 3), round(pz, 3), round(nx, 3), round(nz, 3), k, st, look, floors, run, b, f[1] if f else -1, round(f[0], 3) if f else 9, old])
json.dump(out, open(S + 'bays.json', 'w'))
print(len(out), 'bays')
core = [b for b in out if -63 < b[0] < -41 and 6 < b[1] < 64 and b[5] in (1, 2, 10, 13)]
c = collections.Counter(names[b[10]] if b[10] >= 0 else '-' for b in core if b[11] < 0.4)
print(len(core), sum(c.values()))
print(c.most_common(90))
