# The street round the markets and where the visitors are, put into a finished plan (in place, after khok.py): rows of stalls,
# waiting tuk-tuks, rows of motorcycles, lanterns over the street, the lanes where nobody drives, concrete yards. Where they stand
# was worked out from the outlines of OpenStreetMap and published pictures and descriptions of those places (README).
# Usage: python3 markets.py PLAN
import json, math, sys

path = sys.argv[1]
P = json.load(open(path))

def street(ri):
    """(how far along, x, z) of a road's corners"""
    out, n = [], 0
    for i, (x, z) in enumerate(P['roads'][ri]):
        if i: n += math.hypot(x - out[-1][1], z - out[-1][2])
        out.append((n, x, z))
    return out

def along(ri, n, off):
    """the place n along the road, off to its right"""
    s = street(ri)
    for (a, x0, z0), (b, x1, z1) in zip(s, s[1:]):
        if b > a and (n <= b or b == s[-1][0]):
            t, l = (n - a) / (b - a), b - a
            ux, uz = (x1 - x0) / l, (z1 - z0) / l
            return [round(x0 + t * (x1 - x0) - uz * off, 3), round(z0 + t * (z1 - z0) + ux * off, 3)]

def beside(ri, a, b, off):
    """a row beside a lane where nobody drives, the fronts to its middle: seen by those who buy it runs from left to right"""
    p, q = along(ri, a, off), along(ri, b, off)
    return [*q, *p] if off > 0 else [*p, *q]

def shifted(x0, z0, x1, z1, a, b, off):
    """from a to b along a line, off to its left"""
    l = math.hypot(x1 - x0, z1 - z0)
    ux, uz = (x1 - x0) / l, (z1 - z0) / l
    return [round(v, 3) for v in (x0 + ux * a + uz * off, z0 + uz * a - ux * off, x0 + ux * b + uz * off, z0 + uz * b - ux * off)]

LEE, NORTH, KIM, KIM2, N2, N3, GREEN, ASEAN, SANG2, SANG4, SUPHA, PLAZA, STATION, ROB = 529, 430, 476, 471, 419, 421, 3030, 3115, 530, 531, 469, 445, 3140, 4016
rows = [
    # Lee Gardens: food from late in the afternoon till midnight along the street before the hotels
    {'sort': 'night', 'road': LEE, 'side': -1, 'from': 6.66, 'to': 8.12},
    {'sort': 'food', 'line': [-51.95, 33.748, -51.13, 33.65]},
    {'sort': 'both', 'road': NORTH, 'side': -1, 'from': 1.42, 'to': 2.3},
    # Kim Yong: chestnuts, fruit and nuts round the market's outside, souvenirs in the alley beside the hall
    {'sort': 'kimyong', 'road': KIM, 'side': -1, 'from': 0.46, 'to': 1.34},
    {'sort': 'kimyong', 'road': KIM2, 'side': 1, 'from': 0.4, 'to': 1.1},
    {'sort': 'dry', 'line': [-54.787, 27.148, -54.983, 25.948], 'roof': 'tent'},
    {'sort': 'kimyong', 'line': [-54.798, 25.97, -54.61, 27.12], 'roof': 'tent'},
    # Santisuk: on both its streets, beside its two doors
    {'sort': 'wear', 'road': N2, 'side': 1, 'from': 18.72, 'to': 19.6},
    {'sort': 'both', 'road': N2, 'side': 1, 'from': 19.94, 'to': 20.5},
    {'sort': 'both', 'road': N3, 'side': 1, 'from': 11.3, 'to': 12.0},
    {'sort': 'wear', 'road': N3, 'side': 1, 'from': 12.32, 'to': 13.0},
    # Greenway: the lane between its halls
    {'sort': 'food', 'line': beside(GREEN, 0.26, 1.86, -0.112), 'roof': 'tent'},
    {'sort': 'wear', 'line': beside(GREEN, 2.16, 2.66, -0.112), 'roof': 'tent'},
    {'sort': 'both', 'line': beside(GREEN, 0.55, 2.42, 0.112), 'roof': 'tent'},
    # ASEAN: the open lane between its halls
    {'sort': 'wear', 'line': beside(ASEAN, 0.25, 3.02, 0.125), 'roof': 'tent'},
    {'sort': 'both', 'line': beside(ASEAN, 1.36, 3.06, -0.148), 'roof': 'tent'},
    {'sort': 'food', 'line': beside(ASEAN, 0.36, 1.16, -0.148)},
    # the night market of Chue Chang: round the house that has its name on it
    {'sort': 'food', 'road': SANG2, 'side': -1, 'from': 5.05, 'to': 6.05},
    {'sort': 'food', 'road': SANG2, 'side': 1, 'from': 5.05, 'to': 5.95},
    {'sort': 'food', 'road': SANG4, 'side': -1, 'from': 0.42, 'to': 1.34},
    {'sort': 'night', 'road': SUPHA, 'side': -1, 'from': 9.36, 'to': 9.62},
    # before the Plaza
    {'sort': 'both', 'line': [-54.84, 17.46, -54.835, 17.13]},
    # where ตรอกสุคนธหงส์ meets ถนนเสน่หานุสรณ์: before the pink house
    {'sort': 'night', 'road': LEE, 'side': 1, 'from': 5.34, 'to': 5.86},
    {'sort': 'food', 'road': 2578, 'side': 1, 'from': 0.36, 'to': 0.9},
]
ranks = [
    {'road': LEE, 'side': 1, 'from': 7.34, 'to': 8.2},
    {'road': KIM, 'side': 1, 'from': 0.52, 'to': 1.0},
    # side by side between the two salas before the clock tower, their noses to the street; more of them at its kerb
    {'spots': [[round(-54.5 + 0.074 * i, 3), 17.535, -1.5708] for i in range(5)]},
    {'road': PLAZA, 'side': 1, 'from': 1.0, 'to': 1.6},
    {'road': STATION, 'side': 1, 'from': 3.16, 'to': 4.06},
    {'road': ROB, 'side': 1, 'from': 1.66, 'to': 2.26},
]
racks = [
    [-55.25, 27.2, -55.447, 26.0],
    [-10.585, 56.1, -10.572, 55.4],
    [-8.5, 55.42, -8.15, 55.43], [-8.5, 55.56, -8.23, 55.565], [-8.64, 55.8, -8.37, 55.8], [-8.64, 55.94, -8.44, 55.94],
    shifted(-16.55, 60.28, -14.66, 61.19, 0.1, 0.96, 0.162), shifted(-16.55, 60.28, -14.66, 61.19, 1.14, 2.0, 0.162),
]
lanterns = [[*p, *q, 7.6] for p, q in (([-50.88, 34.17], [-50.47, 34.1]), ([-50.85, 34.42], [-50.43, 34.4]), ([-50.83, 34.6], [-50.4, 34.58]), ([-50.8, 34.78], [-50.38, 34.76]))]
lanterns += [[*along(ASEAN, 0.5 + 0.17 * i, -0.15), *along(ASEAN, 0.5 + 0.17 * i, 0.128), 5.0] for i in range(15)]
P['bazaar'] = {'walk': [GREEN, ASEAN], 'rows': rows, 'ranks': ranks, 'racks': racks, 'lanterns': lanterns}

# ---- the halls: open below, sheet metal above and on their gables. The height measured from space is that of the roof's middle.
# (The second hall of the Plaza, house 671, is a new building of concrete since 2026: now/houses.py) ----
HALLS = [892, 50357, 50358, 968, 43641, 43644, 43645, 43646, 52118, 50432, 623, 670, 1749, 10598, 10599, 10600, 10601, 10603]
STYLE = {'name': 'โรงตลาด', 'walls': ['#c3c6c2', '#b8bdbb', '#cdcbc0'], 'roofs': ['#9aa4a8', '#8b979c', '#a7acab'], 'gables': 18}
if P['buildingStyles'][-1]['name'] != STYLE['name']:
    P['buildingStyles'].append(STYLE)
    for i in HALLS:
        b = P['buildings'][i]
        assert b[0] == 13 or i == 43641, (i, b)
        b[0], b[1] = len(P['buildingStyles']) - 1, max(48, b[1] - 12)

# ---- houses seen on pictures: the pink one at ตรอกสุคนธหงส์; the front of จัตุรัสนครหาดใหญ่ and the portal of the Grand Plaza ----
PINKS = [210, 12278]
PINK = {'name': 'ตึกแถวสีชมพู', 'walls': ['#eda5b0'], 'roofs': ['#b9b3a8']}
if P['buildingStyles'][-1]['name'] != PINK['name']:
    P['buildingStyles'].append(PINK)
    for i in PINKS: P['buildings'][i][0] = len(P['buildingStyles']) - 1
    for i in (50802, 50803): P['buildings'][i][1] = P['buildings'][148][1]
# (on its corner there is a 7-Eleven; where the portal is, there is no shop)
P['boards'] = [b for b in P['boards'] if not (b[4] == 12286 and b[2] < -50.55) and not (b[4] in (210, 12287) and b[1] == 'seven')] + [['7-Eleven', 'seven', -50.418, 34.475, 210, '', 2]]
P['signs'] = [s for s in P['signs'] if s['kind'] not in ('plaza', 'granite')] + [
    {'kind': 'plaza', 'at': [-54.868, 16.765], 'a': 1.5539, 'text': ['หอประชุมจัตุรัสนครหาดใหญ่', 'ยินดีต้อนรับสู่หาดใหญ่', 'WELCOME TO HAT YAI']},
    {'kind': 'granite', 'at': [-50.617, 33.02], 'a': -1.4288, 'text': ['โรงแรม แกรนด์ พลาซ่า', 'GRAND PLAZA HOTEL'], 'wide': 8.0},
]
# Robinson looks out on the street before the station, not on its own yard
for s in P['signs']:
    if s['kind'] == 'mall' and s['text'][-1] == 'โรบินสัน หาดใหญ่':
        s.update({'at': [-57.823, 38.541], 'a': -1.4298, 'text': ['ROBINSON', 'โรบินสัน หาดใหญ่'], 'on': 60, 'high': 12, 'large': 2.2, 'paint': [0xf4f3ef, 0x0f7a4a]})
# the museum of pictures one steps into, on ถนนกาญจนวณิชย์ (its place: Overture Maps)
if not any(q['name'].startswith('Magic Museum') for q in P['places']):
    P['signs'].append({'kind': 'mall', 'at': [30.312, -46.25], 'a': 1.546, 'text': ['MAGIC MUSEUM HATYAI', 'by Black Crystal'], 'on': 16.4, 'high': P['buildings'][2370][1] / 10})
    P['places'].append({'name': 'Magic Museum Hatyai', 'at': [30.3, -46.1], 'cat': 'landmark'})

yards = [
    [[-55.66, 25.82], [-54.45, 25.66], [-54.22, 27.33], [-55.46, 27.51]],
    [[-10.79, 55.26], [-8.06, 55.31], [-8.23, 55.63], [-8.41, 55.98], [-8.6, 56.34], [-8.78, 56.6], [-9.1, 56.63], [-10.6, 56.5]],
    [[-17.0, 59.84], [-14.5, 61.02], [-14.62, 61.2], [-16.55, 60.27], [-17.12, 61.38], [-17.97, 60.95], [-17.5, 60.62], [-17.33, 60.35]],
]
P['grounds'] = [g for g in P['grounds'] if g.get('of') != 'market'] + [{'kind': 'yard', 'of': 'market', 'points': q} for q in yards]
json.dump(P, open(path, 'w'), ensure_ascii=False, separators=(',', ':'))
print(len(rows), 'rows', len(ranks), 'ranks', len(racks), 'racks', len(lanterns), 'strings;', len(P['grounds']), 'grounds')
