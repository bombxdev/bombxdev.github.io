# วัดโคกสมานคุณ, put into a finished plan (in place, after chedis.py): the hall with its three spires (houses 45528 and 52143 of the
# plan, after the outlines of OpenStreetMap), หลวงปู่ทวด and the monks' house beside him (16598, 16599), the paved courts, the
# ground levelled as it is there. Usage: python3 khok.py PLAN
import json, math, sys

path = sys.argv[1]
P = json.load(open(path))
M = P['terrain']['metresPerUnit']
C, A = (-69.37, 24.54), 0.19          # the middle of the hall, and how it is turned
HOUSES = [45528, 52143, 16598, 16599]

def at(u, w):
    return [round(C[0] + (math.cos(A) * u + math.sin(A) * w) / M, 3), round(C[1] + (math.cos(A) * w - math.sin(A) * u) / M, 3)]

# ---- the ground: level over the temple's courts; the heights measured from space jump by metres from one point to the next there,
# so round about them they are smoothed, less and less with the distance ----
T = P['terrain']
W, D = P['size']
X0, X1, Z0, Z1, HIGH, FAR = -71, -68, 23, 26, 12, 3.6
g = T['metres']
k = lambda x, z: int(z + D / 2) * T['cols'] + int(x + W / 2)
old = {}
for x in range(X0 - 7, X1 + 8):
    for z in range(Z0 - 7, Z1 + 8): old[x, z] = g[k(x, z)]
def blurred(x, z):
    s = t = 0
    for i in range(-3, 4):
        for j in range(-3, 4):
            f = math.exp(-(i * i + j * j) / 4.5)
            s += f * old[x + i, z + j]; t += f
    return s / t
for x in range(X0 - 4, X1 + 5):
    for z in range(Z0 - 4, Z1 + 5):
        d = math.hypot(max(X0 - x, 0, x - X1), max(Z0 - z, 0, z - Z1))
        if d >= FAR + 0.5: continue
        if d == 0: v = HIGH
        else:
            f = max(0, 1 - d / (FAR + 0.5))
            near = f * f * (3 - 2 * f)
            v = (1 - min(1, near * 2)) * old[x, z] + min(1, near * 2) * blurred(x, z)
            v = (1 - near * 0.6) * v + near * 0.6 * HIGH
        g[k(x, z)] = round(v, 1)

P['gone'] = sorted(set(P.get('gone', [])) | set(HOUSES))
gone = set(HOUSES)
P['boards'] = [b for b in P['boards'] if not (len(b) > 4 and b[4] in gone)]

P['signs'] = [s for s in P['signs'] if s['kind'] not in ('samprang', 'thuat')] + [
    {'kind': 'samprang', 'at': list(C), 'a': A, 'text': ['พระปรางค์สามยอด', 'Phra Prang Sam Yot']},
    {'kind': 'thuat', 'at': [-68.47, 23.955], 'a': round(A + math.pi / 2, 4), 'text': ['นะโม โพธิสัตโต อาคันติมายะ อิติ ภะคะวา']},
]
NAME = 'วัดโคกสมานคุณ'
P['landmarks'] = [l for l in P['landmarks'] if l['kind'] != 'samprang']
i = next(i for i, l in enumerate(P['landmarks']) if l['kind'] == 'chuechang')
P['landmarks'].insert(i + 1, {'kind': 'samprang', 'yaw': round(math.degrees(A), 2), 'name': NAME, 'caption': 'วิหารพระปรางค์สามยอด หนึ่งเดียวในหาดใหญ่', 'at': list(C), 'scale': 0.024, 'high': 27})
P['places'] = [p for p in P['places'] if p['name'] != NAME]
P['starts'] = [s for s in P['starts'] if s['name'] != NAME]
i = next(i for i, s in enumerate(P['starts']) if s['name'] == 'ท้าวมหาพรหม')
P['starts'].insert(i, {'name': NAME, 'of': NAME, 'from': [-67.93, 24.5, 1.873]})

# ---- the courts: between the gate and the fence; behind the hall as far as the green giant ----
P['grounds'] = [q for q in P['grounds'] if q.get('of') != 'khok']
for pts in [
    [(-33, 22.9), (20.5, 22.9), (20.5, 37), (-18.6, 37), (-18.6, 53.5), (-33, 53.5)],
    [(-33, -7.6), (-25.2, -7.6), (-25.2, 22.9), (-33, 22.9)],
    [(-25.2, -18.6), (20.8, -18.6), (20.8, -7.6), (-25.2, -7.6)],
    [(20.8, -48), (28.9, -48), (28.9, -12.2), (20.8, -12.2)],
    [(16.6, -7.6), (20.8, -7.6), (20.8, 22.9), (16.6, 22.9)],
    [(20.8, -12.2), (50.2, -12.2), (53, 17.3), (20.8, 17.3)],
]:
    P['grounds'].append({'kind': 'yard', 'of': 'khok', 'points': [at(*p) for p in pts]})
json.dump(P, open(path, 'w'), ensure_ascii=False, separators=(',', ':'))
print('landmarks', len(P['landmarks']), 'signs', len(P['signs']), 'starts', len(P['starts']), 'gone', len(P['gone']), 'grounds', len(P['grounds']))
for z in range(20, 31): print(z, [g[k(x, z)] for x in range(-76, -62)])
