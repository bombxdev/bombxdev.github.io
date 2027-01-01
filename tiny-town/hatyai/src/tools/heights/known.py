# the buildings of the plan whose number of floors (or height) OpenStreetMap knows
import json, math, collections, os
from shapely.geometry import Polygon, Point
from shapely.strtree import STRtree
os.chdir(os.environ['HATYAI_WORK'])
B = json.load(open('plan-before.json'))['buildings']
P = []
for b in B:
    x, z = b[2], b[3]; q = [(x / 100, z / 100)]
    for k in range(4, len(b), 2): x += b[k]; z += b[k + 1]; q.append((x / 100, z / 100))
    P.append(Polygon(q).buffer(0))
tree = STRtree(P)
E = json.load(open('osm-buildings.json'))['elements'] # (places.py --query buildings)
def ring(g): return [((p['lon'] - 100.4905) * 2651.66, (7.018 - p['lat']) * 2653.776) for p in g]
out, lost = {}, 0
for e in E:
    t = e.get('tags') or {}
    if 'building:levels' not in t and 'height' not in t: continue
    g = e.get('geometry') or next((m['geometry'] for m in e.get('members', []) if m.get('role') == 'outer' and m.get('geometry')), None)
    if not g or len(g) < 4: continue
    o = Polygon(ring(g)).buffer(0)
    if o.is_empty: continue
    best = None
    for i in tree.query(o):
        c = P[i].intersection(o).area
        s = c / (P[i].area + o.area - c + 1e-9)
        if s > 0.5 and (best is None or s > best[0]): best = (s, int(i))
    if not best: lost += 1; continue
    out[best[1]] = [t.get('building:levels'), t.get('height'), t.get('name') or t.get('name:en'), t.get('building')]
json.dump(out, open('known.json', 'w'), ensure_ascii=False)
print(len(out), 'known;', lost, 'not in the plan')
print(collections.Counter(v[0] for v in out.values()).most_common(40))
