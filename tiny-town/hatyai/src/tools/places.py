"""Buildings, places, traffic lights and grounds for the Hat Yai plan (OpenStreetMap, ODbL).

hatyai-places.json is a compact copy of three Overpass answers (see QUERIES). Make it with
  python3 places.py compact buildings.json pois.json areas.json hatyai-places.json
"""
import json, math, sys

from board import B
QUERIES = {
    'buildings': f'[out:json][timeout:300];(way["building"]({B});relation["building"]({B}););out geom tags;',
    'pois': f'[out:json][timeout:180];(node["highway"="traffic_signals"]({B});'
            f'nwr["amenity"~"^(school|college|university|kindergarten|place_of_worship|fuel|restaurant|cafe|fast_food|marketplace|townhall|police|fire_station|post_office|courthouse|hospital|clinic|bank|bus_station)$"]({B});'
            f'nwr["office"="government"]({B});nwr["shop"~"^(mall|department_store|supermarket)$"]({B});'
            f'nwr["tourism"~"^(attraction|museum|hotel|viewpoint)$"]({B});nwr["railway"="station"]({B}););out center tags;',
    'areas': f'[out:json][timeout:200];(nwr["amenity"~"^(hospital|school|college|university|marketplace|bus_station|police|place_of_worship|townhall|kindergarten)$"]({B});'
             f'nwr["leisure"~"^(stadium|track|pitch|park|sports_centre)$"]({B});nwr["shop"~"^(mall|department_store)$"]({B});'
             f'nwr["railway"="station"]({B});nwr["landuse"="religious"]({B});nwr["office"="government"]({B}););out geom tags;',
}
KEEP = ('building', 'building:levels', 'height', 'name', 'name:th', 'amenity', 'shop', 'religion', 'leisure', 'brand',
        'highway', 'office', 'tourism', 'railway', 'landuse', 'cuisine', 'layer', 'aeroway')

def _geom(e):
    if e['type'] == 'way' and e.get('geometry'):
        return [[[round(p['lon'], 7), round(p['lat'], 7)] for p in e['geometry']]]
    if e['type'] == 'relation':
        out = []
        for m in e.get('members', []):
            if m.get('role', 'outer') == 'outer' and m.get('geometry'):
                out.append([[round(p['lon'], 7), round(p['lat'], 7)] for p in m['geometry']])
        return out
    return []

def compact(bsrc, psrc, asrc, dst):
    tags = lambda e: {k: v for k, v in e.get('tags', {}).items() if k in KEEP}
    out = {'buildings': [], 'areas': [], 'pois': []}
    for e in json.load(open(bsrc))['elements']:
        g = _geom(e)
        if g:
            out['buildings'].append({'id': e['id'], 't': tags(e), 'g': g})
    for e in json.load(open(asrc))['elements']:
        g = _geom(e)
        if g:
            out['areas'].append({'id': e['id'], 't': tags(e), 'g': g})
    for e in json.load(open(psrc))['elements']:
        c = e.get('center') or ({'lon': e['lon'], 'lat': e['lat']} if 'lon' in e else None)
        if c:
            out['pois'].append({'id': e['id'], 'type': e['type'], 't': tags(e), 'at': [round(c['lon'], 7), round(c['lat'], 7)]})
    json.dump(out, open(dst, 'w'), ensure_ascii=False, separators=(',', ':'))
    print(len(out['buildings']), 'buildings', len(out['areas']), 'areas', len(out['pois']), 'pois')

# ---- geometry helpers (board units) ----
def area(poly):
    return abs(sum(poly[i - 1][0] * poly[i][1] - poly[i][0] * poly[i - 1][1] for i in range(len(poly)))) / 2

def centroid(poly):
    return [sum(p[0] for p in poly) / len(poly), sum(p[1] for p in poly) / len(poly)]

def inside(pt, poly):
    x, z = pt
    c = False
    j = len(poly) - 1
    for i in range(len(poly)):
        xi, zi = poly[i]
        xj, zj = poly[j]
        if (zi > z) != (zj > z) and x < (xj - xi) * (z - zi) / (zj - zi) + xi:
            c = not c
        j = i
    return c

class Region:
    def __init__(self, poly, info):
        self.poly, self.info = poly, info
        xs = [p[0] for p in poly]; zs = [p[1] for p in poly]
        self.box = (min(xs), max(xs), min(zs), max(zs))
    def has(self, pt):
        b = self.box
        return b[0] <= pt[0] <= b[1] and b[2] <= pt[1] <= b[3] and inside(pt, self.poly)

# building styles: index = style code used in the plan (walls/roofs are picked per building)
STYLES = [
    {'name': 'บ้านพักอาศัย', 'walls': ['#f6dfb0', '#f0b98a', '#a9d3c2', '#f2d29b', '#e39a6f', '#c9dbe6', '#f3c4b4', '#d9e6b0'], 'roofs': ['#b8432a', '#d4622f', '#8e3b2c', '#3d6f86', '#5c6b73', '#c24a2a'], 'hip': True},
    {'name': 'ตึกแถว/อาคารพาณิชย์', 'walls': ['#ecd9b4', '#e8c9a0', '#d9d2c4', '#f0d48e', '#c6d8de', '#ebbf9c', '#d5dfd2', '#e6c2b8', '#cfdcb6', '#f1dfae', '#bfcfd8', '#e2b88f'], 'roofs': ['#8f8a80', '#7f7b73', '#9a948a', '#78818a', '#8c8177']},
    {'name': 'อาคารสูง/คอนโด/โรงแรม', 'walls': ['#e9e1cf', '#d9cdb5', '#c9d8de', '#b9cbd6'], 'roofs': ['#8a8f94', '#7d8388']},
    {'name': 'สถานศึกษา', 'walls': ['#f6ecd6', '#f3efe6'], 'roofs': ['#3b5f8a', '#2f5d8a', '#b8432a'], 'hip': True},
    {'name': 'วัด', 'walls': ['#fff1cd', '#f8e7c0'], 'roofs': ['#cb3d1e', '#d4622f', '#17815d'], 'hip': True},
    {'name': 'มัสยิด', 'walls': ['#f7f7f2', '#eef3ea'], 'roofs': ['#1f7a4d', '#2f8f5f']},
    {'name': 'ศาลเจ้า/โบสถ์', 'walls': ['#c8382c', '#f2d38a'], 'roofs': ['#d4622f', '#e3a23a'], 'hip': True},
    {'name': 'โรงพยาบาล', 'walls': ['#f7f7f4', '#eef4f4'], 'roofs': ['#2a8c8c', '#5fa9a9']},
    {'name': 'โรงงาน/โกดัง', 'walls': ['#cfc8ba', '#b9bfc5', '#d8ccb4'], 'roofs': ['#6f7d8a', '#5f7d95', '#8a949c', '#4f7a8c']},
    {'name': 'หลังคาโล่ง', 'walls': ['#a9a59c'], 'roofs': ['#5f7d95', '#3d6f86']},
    {'name': 'ห้าง/อาคารพาณิชย์ใหญ่', 'walls': ['#e3d8c4', '#dccfb9'], 'roofs': ['#9a948a']},
    {'name': 'สถานที่ราชการ', 'walls': ['#f1e3c4'], 'roofs': ['#7a3b2a', '#8e3b2c'], 'hip': True},
    {'name': 'สถานีรถไฟชุมทางหาดใหญ่', 'walls': ['#fbe9c8'], 'roofs': ['#b5452b'], 'hip': True},
    {'name': 'ตลาด', 'walls': ['#f3e2c0'], 'roofs': ['#2f7f6f', '#3d8c6f']},
    {'name': 'เซ็นทรัล หาดใหญ่', 'walls': ['#f4f1ea'], 'roofs': ['#d9d4ca'], 'band': '#d7262f'},
    {'name': 'ลีการ์เด้นส์ พลาซ่า', 'walls': ['#f6f3ec'], 'roofs': ['#b8bcc0'], 'band': '#c8102e'},
    {'name': 'สถานีขนส่ง', 'walls': ['#f2ead8'], 'roofs': ['#3d6f86']},
    {'name': 'สถานีตำรวจ', 'walls': ['#f1e3c4'], 'roofs': ['#7a3b2a'], 'hip': True},
    {'name': 'อาคารผู้โดยสาร ท่าอากาศยานหาดใหญ่', 'walls': ['#eef2f4'], 'roofs': ['#8fb3c9'], 'band': '#2f5d8a'},
]
S_HOUSE, S_SHOP, S_TALL, S_EDU, S_TEMPLE, S_MOSQUE, S_SHRINE, S_HOSP, S_IND, S_ROOF, S_MALL, S_GOV, S_STATION, S_MARKET, S_CENTRAL, S_LEE, S_BUS, S_POLICE, S_TERMINAL = range(19)
LEVEL_M = 3.3

def classify(t, ar_m2, ring_dist, poly_n):
    """Style and height (metres) from OSM tags; untagged heights are estimated from size and district."""
    b = t.get('building', 'yes')
    style = S_SHOP
    if b in ('house', 'detached', 'semidetached_house', 'residential', 'bungalow', 'terrace', 'farm', 'hut', 'shed', 'garage', 'farm_auxiliary', 'cabin'):
        style = S_HOUSE
    elif b in ('apartments', 'dormitory', 'hotel'):
        style = S_TALL
    elif b in ('school', 'university', 'college', 'kindergarten'):
        style = S_EDU
    elif b in ('temple',):
        style = S_TEMPLE
    elif b in ('mosque',):
        style = S_MOSQUE
    elif b in ('church', 'shrine', 'chapel'):
        style = S_SHRINE
    elif b in ('hospital',):
        style = S_HOSP
    elif b in ('industrial', 'warehouse', 'factory', 'manufacture', 'service', 'hangar'):
        style = S_IND
    elif b in ('roof', 'carport'):
        style = S_ROOF
    elif b in ('retail', 'commercial', 'supermarket'):
        style = S_MALL if ar_m2 > 2500 else S_SHOP
    elif b in ('government', 'public', 'civic', 'office'):
        style = S_GOV
    elif b == 'train_station':
        style = S_STATION
    if t.get('aeroway') == 'terminal':
        style = S_TERMINAL
        b = 'terminal'
    elif b == 'yes':
        # untagged: small detached footprints away from the centre are houses
        if ring_dist > 0 and ar_m2 < (400 if ring_dist > 1 else 220) and poly_n <= 6:
            style = S_HOUSE
        elif ar_m2 > 3000:
            style = S_IND if ring_dist > 0 else S_MALL
    levels = None
    try:
        levels = float(t['building:levels'])
    except (KeyError, ValueError):
        pass
    try:
        h = float(t['height'].split()[0])
        return style, h
    except (KeyError, ValueError):
        pass
    if levels:
        return style, levels * LEVEL_M + (0.6 if style != S_HOUSE else 0)
    # estimates by type, footprint and district (0 = downtown, 1 = inner town, 2 = outskirts)
    if style == S_ROOF:
        return style, 5
    if style == S_HOUSE:
        return style, 3.6 if ar_m2 < 70 else 6.8 if ring_dist < 2 or ar_m2 > 140 else 3.8
    if style == S_TALL:
        return style, (6 if b == 'hotel' else 5) * LEVEL_M
    if style in (S_EDU, S_GOV):
        return style, 3 * LEVEL_M + 0.6
    if style == S_HOSP:
        return style, 5 * LEVEL_M
    if style == S_IND:
        return style, 8
    if style in (S_TEMPLE, S_SHRINE, S_MOSQUE):
        return style, 8
    if style == S_MALL:
        return style, 14
    if style == S_TERMINAL:
        return style, 16
    if ar_m2 < 35:
        return style, 3.2
    return style, [4, 3, 2][ring_dist] * LEVEL_M + 0.6 if ar_m2 < 900 else 3 * LEVEL_M

POI_CATS = [
    ('landmark', 'จุดเด่น', '★'), ('gov', 'สถานที่ราชการ', '🏛'), ('school', 'โรงเรียน/สถานศึกษา', '🎓'),
    ('temple', 'วัด', '☸'), ('mosque', 'มัสยิด', '☪'), ('shrine', 'ศาลเจ้า/โบสถ์', '⛩'),
    ('hospital', 'โรงพยาบาล/คลินิก', '✚'), ('market', 'ตลาด', '🧺'), ('mall', 'ห้าง/ซูเปอร์มาร์เก็ต', '🛍'),
    ('fuel', 'ปั๊มน้ำมัน', '⛽'), ('food', 'ร้านอาหาร/คาเฟ่', '🍜'), ('bank', 'ธนาคาร', '฿'),
    ('hotel', 'โรงแรม', '🛏'), ('transit', 'สถานีรถ', '🚉'),
]

def poi_cat(t):
    a = t.get('amenity')
    if a in ('townhall', 'police', 'fire_station', 'post_office', 'courthouse') or t.get('office') == 'government':
        return 'gov'
    if a in ('school', 'college', 'university', 'kindergarten'):
        return 'school'
    if a == 'place_of_worship':
        r, n = t.get('religion', ''), t.get('name:th') or t.get('name', '')
        if r == 'muslim' or 'มัสยิด' in n or 'Masjid' in n:
            return 'mosque'
        if r == 'buddhist' or n.startswith('วัด'):
            return 'temple'
        return 'shrine'
    if a in ('hospital', 'clinic'):
        return 'hospital'
    if a == 'marketplace':
        return 'market'
    if t.get('shop') in ('mall', 'department_store', 'supermarket'):
        return 'mall'
    if a == 'fuel':
        return 'fuel'
    if a in ('restaurant', 'cafe', 'fast_food'):
        return 'food'
    if a == 'bank':
        return 'bank'
    if t.get('tourism') == 'hotel':
        return 'hotel'
    if a == 'bus_station' or t.get('railway') == 'station':
        return 'transit'
    if t.get('tourism') in ('attraction', 'museum', 'viewpoint'):
        return 'landmark'
    return None

FUEL = {'PTT': 'ปตท.', 'Shell': 'เชลล์', 'Bangchak': 'บางจาก', 'Caltex': 'คาลเท็กซ์', 'Esso': 'เอสโซ่', 'PT': 'พีที', 'Susco': 'ซัสโก้'}

def poi_name(t, cat):
    n = t.get('name:th') or t.get('name') or ''
    if cat == 'fuel':
        b = t.get('brand') or n
        for k, v in FUEL.items():
            if b.lower().startswith(k.lower()):
                return 'ปั๊ม' + v
        return n or 'ปั๊มน้ำมัน'
    return n

def build(src, proj, size, landmarks, city_center):
    """Returns buildings (encoded), styles, places, signals, grounds and per-landmark building styling."""
    data = json.load(open(src))
    hw, hd = size[0] / 2 - 0.2, size[1] / 2 - 0.2
    on_board = lambda p: abs(p[0]) < hw and abs(p[1]) < hd
    from osm_to_plan import tidy_ring, M_PER_UNIT
    m2 = M_PER_UNIT ** 2

    # areas: landmark grounds and context for buildings inside them
    regions = []
    grounds = []
    for a in data['areas']:
        t = a['t']
        for ring in a['g']:
            poly = [proj(*p) for p in ring]
            if len(poly) < 4:
                continue
            poly = poly[:-1] if poly[0] == poly[-1] else poly
            if not any(on_board(p) for p in poly):
                continue
            regions.append(Region(poly, a))
            kind = t.get('leisure')
            if kind in ('pitch', 'track', 'park', 'stadium') and 0.02 < area(poly) < (12 if kind == 'track' else 400):
                g = tidy_ring(poly + [poly[0]], 0.02)
                if len(g) >= 3 and all(on_board(p) for p in g):
                    grounds.append({'kind': kind, 'points': [[round(x, 2), round(z, 2)] for x, z in g]})

    def region_of(pt, test):
        best = None
        for r in regions:
            if test(r.info['t']) and r.has(pt):
                if best is None or area(r.poly) < area(best.poly):
                    best = r
        return best

    # landmark styling: the landmark's own OSM area (or the building under its point)
    LM = {
        'market': (S_MARKET, lambda t: t.get('amenity') == 'marketplace'),
        'hospital': (S_HOSP, lambda t: t.get('amenity') == 'hospital'),
        'mall': (S_LEE, lambda t: t.get('shop') == 'mall'),
        'central': (S_CENTRAL, lambda t: t.get('shop') == 'mall'),
        'bus': (S_BUS, lambda t: t.get('amenity') == 'bus_station'),
        'school': (S_EDU, lambda t: t.get('amenity') == 'school'),
        'university': (S_EDU, lambda t: t.get('amenity') == 'university'),
        'station': (S_STATION, None),
        'police': (S_POLICE, None),
    }
    HEIGHT = {'mall': 118.0}  # Lee Gardens Plaza hotel tower: 33 floors, 118 m
    lm_regions, lm_points = [], []
    for l in landmarks:
        spec = LM.get(l['kind'])
        if not spec:
            continue
        r = region_of(l['at'], spec[1]) if spec[1] else None
        if r:
            lm_regions.append((r, spec[0], l))
        else:
            lm_points.append((l['at'], spec[0], l))
    # model landmarks replace whatever footprint sits under them
    clear_r = {'clocktower': 0.3, 'buddha': 0.55, 'reclining': 0.75, 'stadium': 2.2, 'floating': 0.9, 'fountain': 0.4, 'chuechang': 0.62}
    clears = [(l['at'], l.get('clear', clear_r[l['kind']])) for l in landmarks if l['kind'] in clear_r and not l.get('inset')]

    ctx_tests = [
        (S_EDU, lambda t: t.get('amenity') in ('school', 'university', 'college', 'kindergarten')),
        (S_HOSP, lambda t: t.get('amenity') == 'hospital'),
        (S_MOSQUE, lambda t: t.get('amenity') == 'place_of_worship' and t.get('religion') == 'muslim'),
        (S_TEMPLE, lambda t: (t.get('amenity') == 'place_of_worship' or t.get('landuse') == 'religious') and t.get('religion', 'buddhist') == 'buddhist' and not (t.get('name') or '').startswith(('ศาล', 'Chinese'))),
        (S_SHRINE, lambda t: t.get('amenity') == 'place_of_worship'),
        (S_MARKET, lambda t: t.get('amenity') == 'marketplace'),
    ]
    cx, cz = city_center
    out, stats = [], {}
    for bd in data['buildings']:
        t = bd['t']
        if t.get('building') in ('construction', 'ruins', 'no'):
            continue
        for ring in bd['g']:
            poly = [proj(*p) for p in ring]
            if len(poly) < 4:
                continue
            closed = poly[0] == poly[-1]
            poly = tidy_ring(poly if closed else poly + [poly[0]], 0.012)
            if len(poly) < 3 or not all(on_board(p) for p in poly):
                continue
            ar = area(poly) * m2
            if ar < 8:
                continue
            c = centroid(poly)
            if any(math.hypot(c[0] - p[0], c[1] - p[1]) < r for p, r in clears):
                continue
            d = math.hypot(c[0] - cx, c[1] - cz)
            ring_dist = 0 if d < 20 else 1 if d < 42 else 2
            style, h = classify(t, ar, ring_dist, len(poly))
            if t.get('building') in ('yes', 'roof') or style == S_SHOP:
                for s, test in ctx_tests:
                    if any(test(r.info['t']) and r.has(c) for r in regions):
                        if not (style == S_ROOF):
                            style = s
                        break
            for r, s, l in lm_regions:
                if r.has(c):
                    style = s
                    h = HEIGHT.get(l['kind'], h)
            for p, s, l in lm_points:
                if inside(p, poly) or math.hypot(c[0] - p[0], c[1] - p[1]) < 0.35:
                    style = s
            if t.get('name') == 'Lee Gardens Plaza':
                style, h = S_LEE, 118.0
            if t.get('building') == 'train_station':
                style = S_STATION
            stats[style] = stats.get(style, 0) + 1
            q = [[round(x * 100), round(z * 100)] for x, z in poly]
            enc = [style, round(h * 10), q[0][0], q[0][1]]
            ok = True
            for i in range(1, len(q)):
                dx, dz = q[i][0] - q[i - 1][0], q[i][1] - q[i - 1][1]
                if dx == 0 and dz == 0:
                    continue
                enc += [dx, dz]
            if len(enc) >= 8 and ok:
                out.append(enc)

    # places
    places, seen = [], []
    for p in data['pois']:
        t = p['t']
        if t.get('highway') == 'traffic_signals':
            continue
        cat = poi_cat(t)
        if not cat:
            continue
        name = poi_name(t, cat)
        if not name:
            continue
        at = proj(*p['at'])
        if not on_board(at):
            continue
        if any(n == name and math.hypot(at[0] - q[0], at[1] - q[1]) < 1.5 for n, q in seen):
            continue
        if any(name == l.get('name') and math.hypot(at[0] - l['at'][0], at[1] - l['at'][1]) < 8 for l in landmarks):
            continue
        if any(math.hypot(at[0] - l['at'][0], at[1] - l['at'][1]) < 3 and (name in l.get('name', '') or l.get('name', '') in name or (t.get('name:th') or '') in l.get('name', '') and t.get('name:th')) for l in landmarks):
            continue
        seen.append((name, at))
        places.append({'cat': cat, 'name': name, 'at': [round(at[0], 2), round(at[1], 2)]})
    signals = []
    for p in data['pois']:
        if p['t'].get('highway') == 'traffic_signals':
            at = proj(*p['at'])
            if on_board(at):
                signals.append([round(at[0], 2), round(at[1], 2)])
    order = {c: i for i, (c, _, _) in enumerate(POI_CATS)}
    places.sort(key=lambda q: order[q['cat']])
    return {
        'buildings': out, 'styles': STYLES, 'places': places, 'signals': signals, 'grounds': grounds,
        'categories': [{'id': c, 'name': n, 'icon': i} for c, n, i in POI_CATS], 'stats': stats,
    }

if __name__ == '__main__':
    if sys.argv[1] == 'compact':
        compact(*sys.argv[2:6])
    elif sys.argv[1] == '--query':
        print(QUERIES[sys.argv[2]])
