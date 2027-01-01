# stout.py PLAN [-v]: no small house stands there like a tower. The heights were measured from space on a grid of about 4 m,
# and at a house of hardly more than that they are those of a neighbour or of the trees around it. So whatever stands by
# itself gets no more storeys than its size carries; on a slope the wall below its floor counts too. (A narrow house in a
# row keeps its height: its neighbours are as high. So does a house whose number of floors is known)
import json, math, os, sys
from shapely.geometry import Polygon
from shapely.strtree import STRtree
path, say = sys.argv[1], '-v' in sys.argv
P = json.load(open(path))
T = P['terrain']
M, STOREY, land, cols, rows = T['metresPerUnit'], 3.3, T['metres'], T['cols'], T['rows']
known = json.load(open(os.environ['HATYAI_WORK'].rstrip('/') + '/known.json'))
def ground(x, z):
    u, v = x + (cols - 1) / 2, z + (rows - 1) / 2
    i, j = min(cols - 2, max(0, int(u))), min(rows - 2, max(0, int(v))); a, b = u - i, v - j; k = j * cols + i
    return (land[k] * (1 - a) + land[k + 1] * a) * (1 - b) + (land[k + cols] * (1 - a) + land[k + cols + 1] * a) * b
shapes, slopes = [], []
for q in P['buildings']:
    x, z = q[2], q[3]; p = [(x, z)]
    for dx, dz in zip(q[4::2], q[5::2]): x += dx; z += dz; p.append((x, z))
    shapes.append(Polygon([(u / 100 * M, v / 100 * M) for u, v in p]).buffer(0) if len(p) > 2 else Polygon())
    g = [ground(u / 100, v / 100) for u, v in p]; slopes.append(max(g) - min(g))
tree, gone, n = STRtree(shapes), set(P.get('gone', [])), 0
for i, (q, g) in enumerate(zip(P['buildings'], shapes)):
    h = q[1] / 10
    if g.is_empty or i in gone or str(i) in known or h < 2 * STOREY: continue
    r = g.minimum_rotated_rectangle
    if r.geom_type != 'Polygon': continue
    c = list(r.exterior.coords); wide, long = sorted((math.dist(c[0], c[1]), math.dist(c[1], c[2])))
    most = min(1.25 * long if long < 9 else 999, 3.3 * wide if wide < 5.5 else 999) - slopes[i]
    if h <= most: continue
    if any(j != i and j not in gone and P['buildings'][j][1] > q[1] * 0.45 and shapes[j].distance(g) < 0.9 for j in tree.query(g.buffer(0.9))): continue
    floors = math.floor(h / STOREY); less = max(1, math.floor((most - (h - floors * STOREY)) / STOREY))
    if less >= floors: continue
    q[1] = round((h - (floors - less) * STOREY) * 10); n += 1
    if say: print(f'house {i} style {q[0]} {wide:.1f} x {long:.1f} m, slope {slopes[i]:.1f}: {h} -> {q[1] / 10} at {g.centroid.x / M:.2f},{g.centroid.y / M:.2f}')
json.dump(P, open(path, 'w'), ensure_ascii=False, separators=(',', ':'))
print(n, 'small houses by themselves were too high')
