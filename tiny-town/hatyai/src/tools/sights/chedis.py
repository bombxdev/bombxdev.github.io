# Two chedis that were missing, put into a finished plan (in place, after sights.py): พระมหาธาตุเจดีย์ไตรภพ ไตรมงคล of stainless
# steel on เขาคอหงส์, and the copy of the Shwedagon beside วัดคลองแห. Where they stand is after the outlines of OpenStreetMap
# (ways 1454473202, 244061801 and 1156247882). Usage: python3 chedis.py PLAN
import json, sys

path = sys.argv[1]
P = json.load(open(path))
B = P['buildings']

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

STEEL = (68.48, 34.735, 2.644)
GOLD = (-47.845, -71.39, 0.2765)

# ---- the top of the hill was levelled for the temple (the grid of heights is that of a satellite, with the trees on it) ----
T = P['terrain']
W, D = P['size']
for (x, z), m in {(69, 34): 222, (69, 33): 223, (70, 33): 222, (69, 32): 225, (70, 32): 227, (70, 31): 231, (69, 31): 224}.items():
    k = int(z + D / 2) * T['cols'] + int(x + W / 2)
    print('height', x, z, T['metres'][k], '->', m)
    T['metres'][k] = m

gone = set(P.get('gone', []))
for i, b in enumerate(B):
    x, z = b[2] / 100, b[3] / 100
    if not ((66 < x < 71 and 32 < z < 37) or (-50 < x < -45 and -74 < z < -69)): continue
    r = ring(b)
    if any(inside(r, *p) for p in [STEEL[:2], (-47.85, -71.5)]): gone.add(i); print('gone', i, b[:4])
P['gone'] = sorted(gone)
P['boards'] = [b for b in P['boards'] if not (len(b) > 4 and b[4] in gone)]

P['signs'] = [s for s in P['signs'] if s['kind'] not in ('steelchedi', 'goldchedi')] + [
    {'kind': 'steelchedi', 'at': [STEEL[0], STEEL[1]], 'a': STEEL[2], 'up': 4.7, 'text': ['พระมหาธาตุเจดีย์ไตรภพ ไตรมงคล', 'ธรรมชาติ คือ ความจริง', 'ธรรมะ คือ ธรรมชาติ', 'รวย รวย เฮง เฮง HAPPY', 'เชิญชวนร่วมปฏิบัติตามรัฐธรรมนูญไทย', 'โดยใช้ธรรมะมาบูรณาการในหมวด ๔ หน้าที่ของปวงชนชาวไทย']},
    {'kind': 'goldchedi', 'at': [GOLD[0], GOLD[1]], 'a': GOLD[2], 'text': ['เจดีย์ชเวดากองจำลอง', 'วัดคลองแห']},
]
new = [
    {'kind': 'steelchedi', 'yaw': 151.49, 'name': 'เจดีย์สแตนเลส', 'caption': 'พระมหาธาตุเจดีย์ไตรภพ ไตรมงคล บนเขาคอหงส์ สูง 32 เมตร ทำด้วยสแตนเลสทั้งองค์', 'at': [STEEL[0], STEEL[1]], 'high': 41},
    {'kind': 'goldchedi', 'yaw': 15.84, 'name': 'เจดีย์ชเวดากองจำลอง', 'caption': 'เจดีย์ทองจำลองจากเมืองย่างกุ้ง กว้าง 20 เมตร สูง 17 เมตร ข้างวัดคลองแห ชาวเมียนมาร่วมกันสร้าง', 'at': [GOLD[0], GOLD[1]], 'high': 21},
]
names = {n['name'] for n in new}
P['landmarks'] = [l for l in P['landmarks'] if l['kind'] not in ('steelchedi', 'goldchedi')]
i = next(i for i, l in enumerate(P['landmarks']) if l['kind'] == 'brahma')
P['landmarks'][i + 1:i + 1] = new
P['places'] = [p for p in P['places'] if p['name'] not in names]
P['starts'] = [s for s in P['starts'] if s['name'] not in names]
i = next(i for i, s in enumerate(P['starts']) if s['name'] == 'ท้าวมหาพรหม')
P['starts'][i + 1:i + 1] = [{'name': n['name'], 'of': n['name']} for n in new]
json.dump(P, open(path, 'w'), ensure_ascii=False, separators=(',', ':'))
print('landmarks', len(P['landmarks']), 'signs', len(P['signs']), 'starts', len(P['starts']), 'gone', len(P['gone']))
