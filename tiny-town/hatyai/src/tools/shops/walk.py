# walk.py STREET[,STREET…]: walk along a street and read the signs, one side after the other (after assign.py)
import json, os, sys, math, collections
S = os.environ['HATYAI_WORK'].rstrip('/') + '/'
P = json.load(open(S + (sys.argv[2] if len(sys.argv) > 2 else 'placed.json'))); B = json.load(open(S + 'bays.json'))
def walk(name, box=None):
    pts = [(i, p) for i, p in enumerate(P) if p['face'] == name and (not box or box[0] < p['px'] < box[1] and box[2] < p['pz'] < box[3])]
    if not pts: print(name, 'none'); return
    # the way the street runs
    xs = [p['px'] for _, p in pts]; zs = [p['pz'] for _, p in pts]
    mx, mz = sum(xs) / len(xs), sum(zs) / len(zs)
    a = 0.5 * math.atan2(2 * sum((x - mx) * (z - mz) for x, z in zip(xs, zs)), sum((x - mx) ** 2 for x in xs) - sum((z - mz) ** 2 for z in zs))
    dx, dz = math.cos(a), math.sin(a)
    if abs(dz) > abs(dx) and dz < 0 or abs(dx) >= abs(dz) and dx < 0: dx, dz = -dx, -dz
    sides = collections.defaultdict(list)
    for i, p in pts:
        b = B[p['bays'][0]]
        sides[b[2] * -dz + b[3] * dx > 0].append((p['px'] * dx + p['pz'] * dz, i, p))
    print('=====', name, len(pts), 'shops; from', 'north to south' if abs(dz) > abs(dx) else 'west to east')
    for s in (False, True):
        print('--', 'side', 'A' if s else 'B')
        out = []
        for t, i, p in sorted(sides[s], key=lambda e: e[0]):
            off = math.hypot(p['px'] - p['x'], p['pz'] - p['z']) * 41.67
            out.append(f"{i}:{p['n']}" + (f" / {p['s']}" if p['s'] else '') + f" [{p['k']}{len(p['bays']) if len(p['bays']) > 1 else ''}{'*' if p['osm'] else ''}{' %dm' % off if off > 15 else ''}{' ?' if p['w'] < 0.9 else ''}]")
        print(' · '.join(out))
for a in sys.argv[1].split(','): walk(a)
