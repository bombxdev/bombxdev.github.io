#!/usr/bin/env python3
"""Build the Hat Yai Tiny Town plan from OpenStreetMap data at one uniform scale.

Usage:
  python3 osm_to_plan.py hatyai-osm.json ../../output/hatyai-plan.json

hatyai-osm.json is the raw Overpass answer (`out geom tags`) for QUERY below. Fetch it with
  curl -X POST https://overpass.openstreetmap.fr/api/interpreter --data-urlencode "data=$(python3 osm_to_plan.py --query)"
Map data © OpenStreetMap contributors, ODbL (openstreetmap.org/copyright).

Every road, canal, railway and landmark is placed with the same projection: UNITS_PER_KM board
units per kilometre, centred on ORIGIN. Only the airport (about 12 km south-west) is drawn as a
labelled inset because it lies far outside the board.
"""
import json, math, sys

BBOX = (6.980, 100.445, 7.052, 100.535)  # south, west, north, east for the query
ORIGIN = (100.4905, 7.0180)  # lon, lat of the board centre
UNITS_PER_KM = 24.0
SIZE = (212, 164)  # board width (x, east) and depth (z, south) in units

QUERY = (
    '[out:json][timeout:120];('
    'way["highway"~"^(trunk|primary|secondary|tertiary|residential|unclassified)$"]({b});'
    'way["railway"="rail"]({b});'
    'way["waterway"~"river|canal|stream|drain"]["name"]({b});'
    ');out geom tags;'
).format(b=','.join(map(str, BBOX)))

MAJOR = {
    'ถนนเพชรเกษม', 'ถนนกาญจนวณิชย์', 'ถนนศรีภูวนารถ', 'ถนนราษฎร์ยินดี', 'ถนนลพบุรีราเมศวร์',
    'ถนนธรรมนูญวิถี', 'ถนนศุภสารรังสรรค์', 'ถนนประชาธิปัตย์', 'ถนนนิพันธ์สงเคราะห์', 'ถนนรัถการ',
    'ถนนราษฏร์อุทิศ', 'ถนนปุณณกัณฑ์', 'ถนนสัจจกุล', 'ถนนจุติอนุสรณ์', 'ถนนสงขลานครินทร์',
    'ถนนนวลแก้วอุทิศ', 'Khlong Hae-Khu Tao Road', 'ถนนพลพิชัย', 'ถนนทุ่งรี', 'สข.4029',
    'ถนนกาญจนวนิช-ทุ่งโดน',
}
MINOR = {
    'ถนนนิพัทธ์อุทิศ 1', 'ถนนนิพัทธ์อุทิศ 2', 'ถนนนิพัทธ์อุทิศ 3', 'ถนนเสน่หานุสรณ์', 'ถนนหน้าสถานี',
    'ถนนนิพัทธ์สงเคราะห์ 2', 'ถนนนิพัทธ์สงเคราะห์ 3', 'ถนนนิพัทธ์สงเคราะห์ 4', 'ถนนชีอุทิศ',
    'ถนนผดุงภักดี', 'ถนนหอยมุกต์', 'ถนนละม้ายสงเคราะห์', 'ถนนทุ่งเสา 2', 'ถนนสามชัย', 'ถนนประชายินดี',
    'ถนนคลองเรียน 1', 'ถนนคลองเรียน 2', 'ถนนสาครมงคล', 'ถนนเลียบคลอง ร.5', 'ถนนมนตรี 1',
    'Duangchan Road', 'ถนนฉัยยากุลอุทิศ', 'Thanon Jirnakorn', 'ถนนกิมประดิษฐ์', 'ถนนสวนศิริ',
    'ถนนประชาธิปัตย์ 1', 'Thanon Nipatpukdee', 'ถนนนิยมรัฐ', 'อุโมงค์กัลยาณมิตร', 'Thanon Pracharak',
    'ถนนแสงอาทิตย์', 'ถนนทิพรัตน์', 'Thanon Chokesaman 5', 'Chokesamam 1 Road', 'ถนนสุนทรวิถี',
}
# Canal name -> (display name, water width in units)
EN = {
    'Thanon Jirnakorn': 'ถนนจิระนคร', 'Duangchan Road': 'ถนนดวงจันทร์', 'Thanon Nipatpukdee': 'ถนนนิพัทธ์ภักดี',
    'Thanon Pracharak': 'ถนนประชารักษ์', 'Chokesamam 1 Road': 'ถนนโชคสมาน 1', 'Thanon Chokesaman 5': 'ถนนโชคสมาน 5',
    'Khlong Hae-Khu Tao Road': 'ถนนคลองแห-คูเต่า',
}
RIVERS = {
    'คลองอุ่ตะเภา': ('คลองอู่ตะเภา', 2.2), 'คลองอู่ตะเภา': ('คลองอู่ตะเภา', 2.2),
    'คลองเตย': ('คลองเตย', 1.5), 'Klong Toei': ('คลองเตย', 1.5),
    'Klong Samsib Mate': ('คลองสามสิบเมตร', 1.1), 'Klong Hae': ('คลองแห', 1.3),
    'Klong Reian': ('คลองเรียน', 1.0), 'คลองหวะ': ('คลองหวะ', 1.3),
}

def proj(lon, lat):
    kx = 111.320 * math.cos(math.radians(ORIGIN[1])) * UNITS_PER_KM
    kz = 110.574 * UNITS_PER_KM
    return [round((lon - ORIGIN[0]) * kx, 2), round((ORIGIN[1] - lat) * kz, 2)]

def rdp(pts, tol):
    if len(pts) < 3:
        return pts
    (ax, az), (bx, bz) = pts[0], pts[-1]
    dx, dz = bx - ax, bz - az
    L = math.hypot(dx, dz) or 1e-9
    best, idx = 0, 0
    for i in range(1, len(pts) - 1):
        d = abs(dz * pts[i][0] - dx * pts[i][1] + bx * az - bz * ax) / L
        if d > best:
            best, idx = d, i
    if best <= tol:
        return [pts[0], pts[-1]]
    return rdp(pts[: idx + 1], tol)[:-1] + rdp(pts[idx:], tol)

def clip(pts, margin=0.6):
    hw, hd = SIZE[0] / 2 - margin, SIZE[1] / 2 - margin
    inside = lambda p: abs(p[0]) <= hw and abs(p[1]) <= hd
    def cut(a, b):  # point where segment a->b crosses the board edge
        t0, t1 = 0.0, 1.0
        dx, dz = b[0] - a[0], b[1] - a[1]
        for p, q in ((-dx, a[0] + hw), (dx, hw - a[0]), (-dz, a[1] + hd), (dz, hd - a[1])):
            if p == 0:
                if q < 0:
                    return None
                continue
            r = q / p
            if p < 0:
                t0 = max(t0, r)
            else:
                t1 = min(t1, r)
        if t0 > t1:
            return None
        return [[round(a[0] + t0 * dx, 2), round(a[1] + t0 * dz, 2)], [round(a[0] + t1 * dx, 2), round(a[1] + t1 * dz, 2)]]
    pieces, cur = [], []
    for i in range(1, len(pts)):
        seg = cut(pts[i - 1], pts[i])
        if not seg:
            if cur:
                pieces.append(cur)
                cur = []
            continue
        if not cur:
            cur = [seg[0]]
        cur.append(seg[1])
        if not inside(pts[i]):
            pieces.append(cur)
            cur = []
    if cur:
        pieces.append(cur)
    return pieces

def length(pts):
    return sum(math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]) for i in range(1, len(pts)))

def chains(ways):
    """Join ways that share end points into longer polylines."""
    key = lambda p: (round(p['lon'], 7), round(p['lat'], 7))
    segs = [[(key(p), (p['lon'], p['lat'])) for p in w['geometry']] for w in ways]
    out = []
    while segs:
        cur = segs.pop(0)
        grown = True
        while grown:
            grown = False
            for i, s in enumerate(segs):
                if s[0][0] == cur[-1][0]:
                    cur += s[1:]
                elif s[-1][0] == cur[-1][0]:
                    cur += s[::-1][1:]
                elif s[-1][0] == cur[0][0]:
                    cur = s[:-1] + cur
                elif s[0][0] == cur[0][0]:
                    cur = s[::-1][:-1] + cur
                else:
                    continue
                segs.pop(i)
                grown = True
                break
        out.append([proj(*c) for _, c in cur])
    return out

def seg_dist(p, a, b):
    dx, dz = b[0] - a[0], b[1] - a[1]
    L = dx * dx + dz * dz
    u = 0 if L == 0 else max(0, min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / L))
    return math.hypot(p[0] - a[0] - u * dx, p[1] - a[1] - u * dz)

def line_dist(p, line):
    return min(seg_dist(p, line[i - 1], line[i]) for i in range(1, len(line)))

def merge_carriageways(ws, gap=0.9):
    """Drop one side of a dual carriageway: at this scale both sides share one strip."""
    pl = lambda w: [proj(q['lon'], q['lat']) for q in w['geometry']]
    ws = sorted(ws, key=lambda w: -length(pl(w)))
    kept = []
    for w in ws:
        pts = pl(w)
        if w.get('tags', {}).get('oneway') == 'yes' and kept and len(pts) >= 2:
            if all(any(line_dist(q, pl(k)) < gap for k in kept if len(k['geometry']) >= 2) for q in pts):
                continue
        kept.append(w)
    return kept

def tidy(pts, tol):
    pts = rdp(pts, tol)
    res = []
    for p in pts:
        if not res or math.hypot(p[0] - res[-1][0], p[1] - res[-1][1]) > 0.05:
            res.append(p)
    return res

def main():
    if sys.argv[1:] == ['--query']:
        print(QUERY)
        return
    src, dst = sys.argv[1], sys.argv[2]
    els = json.load(open(src))['elements']
    ways = [e for e in els if e['type'] == 'way' and 'geometry' in e]

    groups = {}
    long_bridges = []
    for w in ways:
        t = w.get('tags', {})
        h = t.get('highway')
        if not h or t.get('junction') == 'roundabout' or 'คู่ขนาน' in t.get('name', ''):
            continue
        name = t.get('name', '')
        if name in MAJOR or (not name and h in ('trunk', 'primary', 'secondary')):
            cls = 'major'
        elif name in MINOR:
            cls = 'minor'
        else:
            continue
        groups.setdefault((name or '#' + h, cls), []).append(w)
        if t.get('bridge') and t.get('layer', '0') not in ('0', '-1'):
            pts = [proj(p['lon'], p['lat']) for p in w['geometry']]
            if length(pts) > 4 and not any(nm == name and math.hypot(pa[0] - pts[-1][0], pa[1] - pts[-1][1]) < 1.5 for nm, pa, _ in long_bridges):
                long_bridges.append((name, pts[0], pts[-1]))

    roads, road_class, road_names = [], [], []
    for (name, cls), ws in sorted(groups.items(), key=lambda kv: (kv[0][1] != 'major', kv[0][0])):
        for ch in chains(merge_carriageways(ws)):
            for piece in clip(tidy(ch, 0.2)):
                if len(piece) >= 2 and length(piece) > (2.5 if cls == 'major' else 1.5):
                    roads.append(piece)
                    road_class.append(cls)
                    road_names.append('' if name.startswith('#') else EN.get(name, name))

    # rivers
    rgroups = {}
    for w in ways:
        t = w.get('tags', {})
        if t.get('waterway') and t.get('name') in RIVERS:
            rgroups.setdefault(RIVERS[t['name']], []).append(w)
    rivers, river_names, river_widths = [], [], []
    for (name, width), ws in rgroups.items():
        for ch in chains(ws):
            for piece in clip(tidy(ch, 0.25)):
                if len(piece) >= 2 and length(piece) > 4:
                    rivers.append(piece)
                    river_names.append(name)
                    river_widths.append(width)

    # railway main lines (no service tracks)
    rw = [w for w in ways if w.get('tags', {}).get('railway') == 'rail' and not w['tags'].get('service')]
    rails = []
    for ch in chains(rw):
        for piece in clip(tidy(ch, 0.25)):
            if len(piece) >= 2 and length(piece) > 12:
                rails.append(piece)

    # elevated road spans: long road bridges that cross the railway
    def crosses(p1, p2, p3, p4):
        d = lambda a, b, c: (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
        return d(p1, p2, p3) * d(p1, p2, p4) < 0 and d(p3, p4, p1) * d(p3, p4, p2) < 0
    def near_rail(a, b):
        return any(crosses(a, b, r[i - 1], r[i]) for r in rails for i in range(1, len(r)))
    overpasses = []
    for name, a, b in long_bridges:
        if not near_rail(a, b):
            continue
        best = None
        for i, r in enumerate(roads):
            if road_names[i] != name:
                continue
            d = line_dist(a, r) + line_dist(b, r)
            if best is None or d < best[0]:
                best = (d, i)
        if best and best[0] < 3 and not any(o['road'] == best[1] for o in overpasses):
            overpasses.append({'road': best[1], 'from': a, 'to': b, 'height': 1.1, 'name': 'สะพานข้ามทางรถไฟ ' + name})

    P = lambda lon, lat: proj(lon, lat)
    plan = {
        'title': 'หาดใหญ่ เมืองจิ๋ว',
        'subtitle': 'HAT YAI  /  SONGKHLA  /  THAILAND',
        'credit': 'ถนน คลอง ทางรถไฟ และสถานที่ วางตามพิกัดจริงจาก © OpenStreetMap contributors (openstreetmap.org/copyright) สเกลเดียวทั้งผัง ~1:42,000 (ความสูงขยาย) · สนามบินเป็นภาพแทรกนอกสเกล · รถ คน เรือ รถไฟ เครื่องบินเป็นภาพจำลอง',
        'scale': {'unitsPerKm': UNITS_PER_KM, 'origin': list(ORIGIN), 'source': 'OpenStreetMap (ODbL)'},
        'seed': 90,
        'size': list(SIZE),
        'detail': 0.45,
        'cityCenter': P(100.4720, 7.0070),
        'cityRadius': 34,
        'mainStreet': {'name': 'ถนนเพชรเกษม ย่านกิมหยง', 'at': P(100.4712, 7.0080)},
        'walls': ['#fff1d6', '#f3c79b', '#b9dccf', '#f7e3c7', '#e9a77d', '#d8e3ea', '#f6d27a'],
        'roofs': ['#b8432a', '#d4622f', '#8e3b2c', '#3d6f86', '#5c6b73', '#c24a2a'],
        'roads': roads,
        'roadClass': road_class,
        'roadNames': road_names,
        'overpasses': overpasses,
        'noCrossing': [{'name': 'อุโมงค์กัลยาณมิตร', 'at': P(100.4656, 7.0172)}],
        'rivers': rivers,
        'riverNames': river_names,
        'riverWidths': river_widths,
        'rails': rails,
        'ponds': [{'name': 'อ่างเก็บน้ำ ม.อ.', 'at': P(100.50403, 7.0096), 'r': [3.9, 4.2]}],
        'hills': [
            {'name': 'เขาคอหงส์', 'at': P(100.5275, 7.0185), 'r': [13, 34], 'h': 13},
            {'name': 'สวนสาธารณะเทศบาลนครหาดใหญ่', 'at': P(100.5125, 7.0405), 'r': [13, 10], 'h': 9},
        ],
        'labels': [{'text': 'สะพานดำ (สะพานรถไฟข้ามคลองอู่ตะเภา)', 'at': P(100.4599, 7.02455), 'y': 1.6}],
        'landmarks': [
            {'kind': 'market', 'name': 'ตลาดกิมหยง', 'caption': 'ตลาดเก่ากลางเมือง ข้างถนนเพชรเกษมเชิงสะพานข้ามทางรถไฟ', 'at': P(100.46989, 7.00838), 'view': P(100.4675, 7.0075), 'overMinor': True},
            {'kind': 'police', 'name': 'สถานีตำรวจภูธรหาดใหญ่', 'caption': 'ถนนหน้าสถานี ฝั่งตะวันตกของทางรถไฟ ใต้สะพานเพชรเกษม', 'at': P(100.46476, 7.00627)},
            {'kind': 'clocktower', 'name': 'หอนาฬิกาหาดใหญ่', 'caption': 'ถนนเพชรเกษม ข้างท่ารถหอนาฬิกา', 'at': P(100.47019, 7.01173)},
            {'kind': 'fountain', 'name': 'วงเวียนน้ำพุ', 'caption': 'วงเวียนบนถนนเพชรเกษม/นิพัทธ์สงเคราะห์', 'at': P(100.47140, 7.01400)},
            {'kind': 'hospital', 'name': 'โรงพยาบาลหาดใหญ่', 'caption': 'ถนนรัถการ ทางเหนือของวงเวียนน้ำพุ', 'at': P(100.46904, 7.01711)},
            {'kind': 'mall', 'name': 'ลีการ์เด้นส์ พลาซ่า', 'caption': 'ย่านนิพัทธ์อุทิศ ใจกลางเมือง', 'at': P(100.47163, 7.00588)},
            {'kind': 'station', 'name': 'สถานีรถไฟชุมทางหาดใหญ่', 'caption': 'ชุมทางรถไฟสายใต้ ต้นถนนธรรมนูญวิถี', 'at': P(100.46765, 7.00397)},
            {'kind': 'school', 'name': 'โรงเรียนแสงทองวิทยา', 'caption': 'ถนนธรรมนูญวิถี', 'at': P(100.47551, 7.00523), 'overMinor': True},
            {'kind': 'bus', 'name': 'สถานีขนส่งหาดใหญ่', 'caption': 'ถนนกาญจนวณิชย์ ใกล้เซ็นทรัล', 'at': P(100.48191, 6.99466)},
            {'kind': 'central', 'name': 'เซ็นทรัล หาดใหญ่', 'caption': 'ถนนกาญจนวณิชย์ ทางใต้ของเมือง', 'at': P(100.48349, 6.99189)},
            {'kind': 'reclining', 'name': 'วัดหาดใหญ่ใน', 'caption': 'พระพุทธหัตถมงคล (พระนอน) ฝั่งตะวันตกคลองอู่ตะเภา', 'at': P(100.4536, 7.00364)},
            {'kind': 'stadium', 'name': 'สนามกีฬาจิระนคร', 'caption': 'เหนือวงเวียนน้ำพุ', 'at': P(100.47178, 7.02034)},
            {'kind': 'university', 'name': 'มหาวิทยาลัยสงขลานครินทร์', 'caption': 'ม.อ. วิทยาเขตหาดใหญ่ ริมอ่างเก็บน้ำ', 'at': P(100.49727, 7.00925)},
            {'kind': 'buddha', 'name': 'พระพุทธมงคลมหาราช', 'caption': 'บนเขาในสวนสาธารณะเทศบาลนครหาดใหญ่ มีกระเช้าลอยฟ้า', 'at': P(100.51089, 7.04132), 'cable': P(100.5040, 7.0428)},
            {'kind': 'floating', 'name': 'ตลาดน้ำคลองแห', 'caption': 'ริมคลองแห ทางเหนือของเมือง', 'at': P(100.4738, 7.04617)},
            {'kind': 'airport', 'name': 'ท่าอากาศยานหาดใหญ่ (ภาพแทรก)', 'caption': 'ภาพแทรกย่อส่วนนอกสเกล: สนามบินจริงอยู่ห่างตัวเมืองไปทางตะวันตกเฉียงใต้ราว 12 กม.', 'at': [-92, 73], 'yaw': 7, 'inset': True, 'scale': 0.55},
        ],
    }
    with open(dst, 'w') as f:
        json.dump(plan, f, ensure_ascii=False, separators=(',', ':'))
    segs = sum(len(r) - 1 for r in roads)
    print(f'{len(roads)} roads ({road_class.count("major")} major), {segs} segments, {len(rivers)} rivers, {len(rails)} rails, {len(overpasses)} overpasses:', [o['name'] for o in overpasses])

if __name__ == "__main__":
    main()
