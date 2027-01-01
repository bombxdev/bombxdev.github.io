# the buildings that carry a sign made by hand, or that a landmark is modelled on
import json, math, os
from shapely.geometry import Polygon, Point, LineString
from shapely.strtree import STRtree
os.chdir(os.environ['HATYAI_WORK'])
p = json.load(open('plan-before.json')); B = p['buildings']; M = json.load(open('measured.json'))
P = []
for b in B:
    x, z = b[2], b[3]; q = [(x / 100, z / 100)]
    for k in range(4, len(b), 2): x += b[k]; z += b[k + 1]; q.append((x / 100, z / 100))
    P.append(Polygon(q).buffer(0))
tree = STRtree(P)
out = {}
for s in p['signs']:
    x, z = s['at']; a = s['a']; w = s.get('on') or s.get('wide') or 8
    # a line along the wall, a little behind it
    c, t = math.cos(a), math.sin(a); u = w / 2 / 41.667 * 0.9
    l = LineString([(x - c * u - t * 0.03, z + t * u - c * 0.03), (x + c * u - t * 0.03, z - t * u - c * 0.03)])
    for i in tree.query(l):
        if P[i].intersection(l).length > 0.3 * l.length: out.setdefault(int(i), []).append(s['kind'] + ('*' if s.get('on') else '') + (' %s' % s['high'] if s.get('high') else '') + ' ' + (s.get('text') or [''])[0])
json.dump({i: v for i, v in out.items()}, open('signed.json', 'w'), ensure_ascii=False)
for i, v in sorted(out.items()):
    print(i, 'style', B[i][0], 'now', B[i][1] / 10, 'area', round(P[i].area * 41.667 ** 2), 'measured', M[i][:6], v)
