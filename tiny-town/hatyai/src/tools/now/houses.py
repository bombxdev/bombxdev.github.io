# houses.py: the houses as they are in 2026. Heights were measured from space in 2023 (heights/), so whatever was built, raised
# or rebuilt since then stands there with its old height or not at all. Number of floors and year: the hotels' own pages on
# Trip.com, the plans of the malls, the news (table.py and README name the sources). New houses go to the end of the list, for
# everything else counts houses by their number. What the picture from space of 30 November 2025 shows and the map does not know,
# houses pulled down and houses built, is listed in space.json. Usage: python3 houses.py PLAN OUT
import json, math, os, sys
from shapely.geometry import LineString, Point, Polygon
from shapely.ops import split
import table

M, FLOOR = 41.667, 3.4
HOTEL, STORE = 2, 10
P = json.load(open(sys.argv[1])); B = P['buildings']

def outline(b):
    x, z = b[2], b[3]; out = [(x / 100, z / 100)]
    for dx, dz in zip(b[4::2], b[5::2]): x += dx; z += dz; out.append((x / 100, z / 100))
    return out

def row(style, high, ring):
    """a house as the plan keeps it: whole hundredths, every corner from the one before"""
    q = [(round(x * 100), round(z * 100)) for x, z in ring]
    q = [p for i, p in enumerate(q) if p != q[i - 1]]
    out = [style, round(high * 10), *q[0]]
    for (a, b), (c, d) in zip(q, q[1:]): out += [c - a, d - b]
    return out

def at(x, z):
    """the house that stands on a place"""
    o = Point(x, z)
    for i, b in enumerate(B):
        if abs(b[2] / 100 - x) < 4 and abs(b[3] / 100 - z) < 4 and Polygon(outline(b)).buffer(0).contains(o): return i
    raise SystemExit(f'no house at {x},{z}')

# (the halls with red roofs beside โนรา ไนท์มาร์เก็ต, as the picture from space has them)
P['buildingStyles'][6]['roofs'] = ['#c9402f', '#d24a38']
# ---- where, floors, style, what: only those whose height does not fit any more
for x, z, floors, style, what in (
    (-52.83, 42.35, 8, HOTEL, 'Hatyai Hour, 160 ถนนนิพัทธ์อุทิศ 2 (Sep 2026)'),
    (-50.71, 11.89, 6, HOTEL, 'Fountain View, 415/5 ถนนเพชรเกษม (Nov 2026)'),
    (-22.65, 1.62, 8, HOTEL, 'Snap Mansion, 22 ซอยชุมอุทิศ 3 (2026)'),
    (-22.63, 1.85, 8, HOTEL, 'Snap Mansion, its other half'),
    (-53.30, 32.28, 9, HOTEL, 'Urbanli, 99 ถนนนิพัทธ์อุทิศ 3 (2025, the old Yong Dee)'),
    (-41.06, 24.90, 7, HOTEL, 'CC Hotel, 222 ถนนศุภสารรังสรรค์ (2024)'),
    (-45.30, 34.32, 4, 1, 'Hoshi, 23 ถนนประชารมย์ (2025)'),
    (-8.3, 57.0, 2.6, STORE, 'g gather beside Greenway (2026)'),
    (-7.61, 52.59, 2.6, STORE, 'Indigo Center, 442 ถนนศรีภูวนารถ'),
):
    i = at(x, z); b = B[i]; was = b[:2]; b[0], b[1] = style, round(floors * FLOOR * 10) + 6
    print(f'house {i}: style {was[0]} {was[1] / 10} m -> style {b[0]} {b[1] / 10} m  {what}')

# ---- Hatyai Midtown, 220 ถนนศรีภูวนารถ: five floors on the street's side of what was a low hall when it was measured
i = at(-30.4, 52.92); old = Polygon(outline(B[i]))
x0, z0, x1, z1 = -31.05, 52.49, -29.8, 52.65; l = math.hypot(x1 - x0, z1 - z0); nx, nz = -(z1 - z0) / l * 0.42, (x1 - x0) / l * 0.42
parts = sorted(split(old, LineString([(x0 - 2 * (x1 - x0) + nx, z0 - 2 * (z1 - z0) + nz), (x1 + 2 * (x1 - x0) + nx, z1 + 2 * (z1 - z0) + nz)])).geoms, key=lambda g: g.centroid.y)
assert len(parts) == 2, len(parts)
low = B[i][1] / 10
B[i] = row(HOTEL, 5 * FLOOR + 0.6, list(parts[0].exterior.coords)[:-1])
B.append(row(1, low, list(parts[1].exterior.coords)[:-1]))
print(f'house {i}: {old.area * M * M:.0f} m2 at {low} m -> {parts[0].area * M * M:.0f} m2 at {B[i][1] / 10} m, the rest is house {len(B) - 1}')

# ---- ตลาดพลาซ่า 2, built anew on the whole plot: the picture from space of 30 November 2025 shows its roof. Three floors; what
# was left of the old market and stands inside is gone. So are two houses of the foundation ท่งเซียเซี่ยงตึ๊ง, which are open
# ground, a hall and a shrine (today.js puts them up)
i = at(-59.17, 16.75); gone = [at(*p) for p in ((-58.3, 16.05), (-57.5, 17.2), (-57.5, 16.8), (-57.5, 16.3), (-58.2, 17.51), (-38.4, 22.6), (-37.3, 23.7))]
B[i] = row(STORE, 15.2, [(-59.04 + x / M, 16.705 + z / M) for x, z in ((-63, -29), (63, -29), (63, 29), (-63, 29))])
P['gone'] = sorted(set(P.get('gone', [])) | set(gone)); print(f'house {i}: ตลาดพลาซ่า 2, 126 x 58 m; gone: {gone}')

# ---- Oakwood at the north-eastern corner of Central: a slab along the road there. (Its place from the picture from space, in
# which it was 40 m high already; its height from the drawing of the company. It opens early in 2027)
cx, cz, ux, uz, half, deep = -17.342, 68.541, -0.880, -0.475, 22.2 / M, 8.1 / M
vx, vz = -uz, ux # (towards the road)
B.append(row(HOTEL, 57.2, [(cx + ux * half * a + vx * deep * b, cz + uz * half * a + vz * deep * b) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))]))
o = Polygon(outline(B[-1])); near = [(i, round(o.distance(Polygon(outline(b)).buffer(0)) * M, 1)) for i, b in enumerate(B[:-1]) if abs(b[2] / 100 - cx) < 12 and abs(b[3] / 100 - cz) < 12 and o.distance(Polygon(outline(b)).buffer(0)) * M < 12]
roads = [(i, round(o.distance(LineString(r)) * M, 1)) for i, r in enumerate(P['roads']) if o.distance(LineString(r)) * M < 20]
print(f'house {len(B) - 1}: Oakwood, metres to its neighbours {near}, to the middle of the streets {roads}')
assert all(d > 1.5 for _, d in near)

# ---- what the picture from space shows
SKY = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'space.json')))
for i, (style, high, what, ring) in SKY['changed'].items():
    i = int(i); was = B[i][:2]; B[i] = row(style, high, ring) if ring else [style, round(high * 10)] + B[i][2:]
    print(f'house {i}: style {was[0]} {was[1] / 10} m -> style {style} {high} m  {what}')
first = len(B); B += [row(style, high, ring) for style, high, what, ring in SKY['built']]
P['gone'] = sorted(set(P['gone']) | set(SKY['gone']))
print(f"houses {first} to {len(B) - 1} are new, {len(SKY['gone'])} are gone: {len(P['gone'])} in all")
for i, s in enumerate(P['stations']):
    if s['name'] in table.STATIONS: P['stations'][i] = table.STATIONS[s['name']]; print('moved:', s['name'], s['at'], '->', P['stations'][i]['at'])
# ---- lanes that run otherwise
for i, points in table.ROADS.items():
    assert P['roadClass'][i] == 'minor' and not P['roadNames'][i], i
    P['roads'][i] = points

# ---- canals under the ground
for i in sorted(table.COVERED, reverse=True):
    print('covered:', P['riverNames'][i], P['rivers'][i])
    for k in ('rivers', 'riverNames', 'riverWidths'): del P[k][i]

# ---- streets that are missing
for r in table.NEW_ROADS:
    have = {tuple(p) for q in P['roads'] for p in q}; i = len(P['roads'])
    assert tuple(r['points'][0]) in have and tuple(r['points'][-1]) in have, 'it has to begin and end at a corner of another street'
    if r['points'] in P['roads']: continue
    P['roads'].append(r['points']); P['roadClass'].append(r['class']); P['roadNames'].append(r['name']); P['roadOneway'].append(0)
    line = LineString(r['points']); gone = set(P['gone'])
    print(f"road {i}: {line.length * M:.0f} m, houses nearer than 6 m:", [(k, round(line.distance(Polygon(outline(b))) * M, 1)) for k, b in enumerate(B) if k not in gone and abs(b[2] / 100 - r['points'][1][0]) < 9 and abs(b[3] / 100 - r['points'][1][1]) < 9 and line.distance(Polygon(outline(b))) * M < 6])
json.dump(P, open(sys.argv[2], 'w'), ensure_ascii=False, separators=(',', ':'))
print(len(B), 'houses')
