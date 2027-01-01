# The sights of the park on the hill, put into a finished plan (in place): พระโพธิสัตว์กวนอิม with the dragon's stairs, ท้าวมหาพรหม,
# and the cable car between the hill of the Buddha and his. Where they stand is after the outlines of OpenStreetMap and the
# heights measured from the air (houses.py). Usage: python3 sights.py PLAN
import json, math, sys

path = sys.argv[1]
P = json.load(open(path))
B = P['buildings']
M = 1 / 41.6667

def inside(ring, x, z):
    c = False
    for i in range(len(ring)):
        (ax, az), (bx, bz) = ring[i - 1], ring[i]
        if (az > z) != (bz > z) and x < (bx - ax) * (z - az) / (bz - az) + ax: c = not c
    return c
def ring(b):
    x, z = b[2], b[3]
    out = [(x / 100, z / 100)]
    for i in range(4, len(b), 2):
        x += b[i]; z += b[i + 1]
        out.append((x / 100, z / 100))
    return out

GUAN = (47.90, -59.61, -math.pi / 8)
BRAHMA = (61.02, -73.83, -0.86)
BUDDHA = next(l for l in P['landmarks'] if l['kind'] == 'buddha')
# the ropes: from behind the statue to the hall beside the Brahma
LOW, HIGH = (54.64, -62.50), (60.97, -72.86)
along = math.atan2(HIGH[0] - LOW[0], HIGH[1] - LOW[1])

# ---- the houses that were drawn in their place (found by where they stand, so that the order of the list does not matter) ----
gone = set(P.get('gone', []))
spots = [(56.52, -58.4), (56.62, -58.84), (47.9, -59.6), (60.75, -73.3), (61.08, -73.8), (60.95, -72.85), (61.16, -72.9), (60.44, -73.86)]
for i, b in enumerate(B):
    if not (44 < b[2] / 100 < 64 and -76 < b[3] / 100 < -56): continue
    r = ring(b)
    if any(inside(r, *p) for p in spots): gone.add(i); print('gone', i, b[:4])
P['gone'] = sorted(gone)
P['boards'] = [b for b in P['boards'] if not (len(b) > 4 and (b[4] in gone or b[0].startswith('ศูนย์การเรียนรู้วิทยาศาสตร์ดาราศาสตร์')))]

# ---- what stands there ----
P['signs'] = [s for s in P['signs'] if s['kind'] not in ('guanyin', 'dragon', 'brahma', 'ropeway', 'observatory') and not (s['kind'] == 'shrine' and s['at'][0] > 44)]
P['signs'] += [
    {'kind': 'guanyin', 'at': [GUAN[0], GUAN[1]], 'a': round(GUAN[2], 4), 'text': ['พระโพธิสัตว์กวนอิม', 'นครหาดใหญ่']},
    {'kind': 'dragon', 'at': [47.07, -59.53], 'a': 0, 'way': [[47.07, -59.53], [47.06, -59.64], [47.12, -59.76], [47.26, -59.82], [47.42, -59.81], [47.596, -59.736]], 'top': [GUAN[0], GUAN[1], 1.5]},
    {'kind': 'brahma', 'at': [BRAHMA[0], BRAHMA[1]], 'a': BRAHMA[2], 'text': ['ท้าวมหาพรหม', 'THAO MAHA PHROM']},
    {'kind': 'observatory', 'at': [56.53, -58.57], 'a': 2.74, 'text': ['ศูนย์การเรียนรู้วิทยาศาสตร์', 'ดาราศาสตร์ นครหาดใหญ่']},
    {'kind': 'ropeway', 'at': list(LOW), 'a': round(along, 4), 'text': ['กระเช้าลอยฟ้าหาดใหญ่', 'สถานีพระพุทธมงคลมหาราช · HATYAI CABLE CAR'], 'deck': 'buddha'},
    {'kind': 'ropeway', 'at': list(HIGH), 'a': round(along + math.pi, 4), 'text': ['กระเช้าลอยฟ้าหาดใหญ่', 'สถานีท้าวมหาพรหม · HATYAI CABLE CAR'], 'deck': 7.5},
]
P['cable'] = {'from': {'at': list(LOW), 'deck': 'buddha'}, 'to': {'at': list(HIGH), 'deck': 7.5}, 'pylons': [0.13, 0.82]}
BUDDHA.pop('cable', None)
BUDDHA['caption'] = 'พระยืนทองเหลือง สูง 19.90 เมตร บนเขาคอหงส์ จุดชมวิวเมือง ขึ้นกระเช้าลอยฟ้าได้จากที่นี่'

# ---- on the map: places to visit ----
new = [
    {'kind': 'guanyin', 'yaw': round(math.degrees(GUAN[2]), 2), 'name': 'เจ้าแม่กวนอิม', 'caption': 'พระโพธิสัตว์กวนอิมนครหาดใหญ่ องค์หยกขาวบนฐานดอกบัว รวมฐานสูงราว 20 เมตร ขึ้นทางบันไดมังกร', 'at': [GUAN[0], GUAN[1]], 'high': 25},
    {'kind': 'brahma', 'yaw': round(math.degrees(BRAHMA[2]), 2), 'name': 'ท้าวมหาพรหม', 'caption': 'องค์พระพรหมสี่พักตร์กับช้างเอราวัณ ปลายทางกระเช้าลอยฟ้าหาดใหญ่', 'at': [BRAHMA[0], BRAHMA[1]], 'high': 20},
]
names = {n['name'] for n in new}
P['landmarks'] = [l for l in P['landmarks'] if l['kind'] not in ('guanyin', 'brahma')]
i = next(i for i, l in enumerate(P['landmarks']) if l['kind'] == 'buddha')
P['landmarks'][i + 1:i + 1] = new
P['places'] = [p for p in P['places'] if p['name'] not in ('พระโพธิสัตว์กวนอิมนครหาดใหญ่', 'ท้าวมหาพรหม')]
P['places'] = [p for p in P['places'] if p['name'] != 'หอดูดาวหาดใหญ่'] + [{'name': 'หอดูดาวหาดใหญ่', 'at': [56.53, -58.57], 'cat': 'landmark'}]
P['buildings'][50849][0] = 11  # (the low wing of the observatory: an office of the city, no shop)
starts = [s for s in P['starts'] if s['name'] not in names]
i = next(i for i, s in enumerate(starts) if s['name'] == 'พระพุทธมงคลมหาราช')
starts[i + 1:i + 1] = [{'name': n['name'], 'of': n['name']} for n in new]
P['starts'] = starts
json.dump(P, open(path, 'w'), ensure_ascii=False, separators=(',', ':'))
print('landmarks', len(P['landmarks']), 'signs', len(P['signs']), 'starts', len(P['starts']), 'gone', len(P['gone']), 'rope', round(math.hypot(HIGH[0] - LOW[0], HIGH[1] - LOW[1]) * 41.667), 'm')
