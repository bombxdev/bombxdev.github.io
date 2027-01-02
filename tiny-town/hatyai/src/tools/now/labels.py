# labels.py PLAN: the names on the map, the sights and the large signs, brought to the end of 2026. After sights/finish.py.
# Reads living.json and placed.json (HATYAI_WORK), the signs of life (proof.py) and the table by hand (table.py)
import json, os, sys, re, math, collections
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from proof import proofs, Near, both, read, like, norm, grams
import table
path = sys.argv[1]
S = os.environ['HATYAI_WORK'].rstrip('/') + '/'
P = json.load(open(path))
L = json.load(open(S + 'living.json')); placed = {(r['n'], r['x'], r['z']): (r['px'], r['pz']) for r in json.load(open(S + 'placed.json'))}
near = Near(proofs())
W, D = P['size']
def spot(r):
    # where its board hangs, if it got one
    x, z = placed.get((r['n'], r['x'], r['z']), (r['x'], r['z']))
    return [round(x, 2), round(z, 2)]
def score(a, b): return max((like((norm(p), grams(norm(p))), (norm(q), grams(norm(q)))) for p in a for q in b if norm(p) and norm(q)), default=0)
old = P['places']; new = []; said = []
def put(name, at, cat): new.append({'name': name, 'at': [round(at[0], 2), round(at[1], 2)], 'cat': cat})
def hit(rows, text, x, z): return next((g for g in rows if re.search(g[0], text, re.I) and math.hypot(x - g[1], z - g[2]) <= g[3]), None)

# ---- small shops and banks: exactly those whose boards hang in the streets ----
SHOP = {'7-ELEVEN': ('เซเว่น อีเลฟเว่น', 'mini'), 'มินิบิ๊กซี': ('มินิบิ๊กซี', 'mini')}
BANK = {n: n for n in ('ธนาคารกรุงเทพ', 'ธนาคารกรุงไทย', 'ธนาคารกสิกรไทย', 'ธนาคารไทยพาณิชย์', 'ธนาคารออมสิน', 'ธนาคารกรุงศรีอยุธยา', 'ธนาคารยูโอบี', 'ธนาคารอิสลามแห่งประเทศไทย', 'ธนาคารอาคารสงเคราะห์', 'ธนาคารซีไอเอ็มบี ไทย', 'ธ.ก.ส.', 'ธนาคารไอซีบีซี (ไทย)', 'ธนาคารเกียรตินาคินภัทร', 'ธนาคารทิสโก้', 'ธนาคารทีเอ็มบีธนชาต', 'ธนาคารแห่งประเทศไทย')}
for r in L:
    if abs(r['x']) > W / 2 - 1 or abs(r['z']) > D / 2 - 1: continue
    if r['n'] in SHOP: put(SHOP[r['n']][0], spot(r), SHOP[r['n']][1])
    elif r['k'] == 'bank' and r['n'] in BANK and r['life'] >= 0.7: put(BANK[r['n']], spot(r), 'bank')
# ---- what stays as it was: schools, temples, offices, petrol stations …, without what is gone and with the names of today ----
AWAY = {'hospital': [r'ชัชปวิตร'], 'mall': [r'^จุลดิศ']}
for p in old:
    c = p['cat']
    if c in ('bank', 'food', 'hotel') or (c == 'mini' and p['name'] != 'โลตัส โก เฟรช'): continue
    if any(re.search(w, p['name']) for w in AWAY.get(c, ())): said.append('gone: ' + p['name']); continue
    name = next((g[4] for g in table.NAMED if re.search(g[0], p['name'], re.I) and math.hypot(p['at'][0] - g[1], p['at'][1] - g[2]) <= g[3]), p['name'])
    put(name, table.STATIONS[name]['at'] if c == 'fuel' and name in table.STATIONS else p['at'], c)
for name, cat, x, z, _ in table.PLACES: put(name, (x, z), cat)
# ---- hotels: what can be booked today. Where OpenStreetMap has the house its place is taken, else that of the list ----
HERE = read('web/hotels/here.json')
for q in HERE: q['n'] = int(re.sub(r'\D', '', str(q['n'])) or 0)
HOME = re.compile(r'villa|พูล|วิลล่า|private|whole|family|cozy|cosy|by |bedroom|ห้องนอน|condo|คอนโด|@|apartment|อพาร์ทเม|\bhouse\b(?!.*(?:hotel|hostel|guest))', re.I)
def thai(full):
    # "โรงแรมทองมณี(Thongmanee Hotel)" → the name as it is called in the street, without the town
    th = next((n for n in both(full)[1:] if re.search('[ก-๙]', n)), '') or full
    th = re.sub(r'\s*\(?(?:Hat ?Yai|Hatyai|Haatyai|Hadyai|Songkhla)\)?$', '', re.sub(r'\s*หาดใหญ[่๋]$', '', re.sub(r'\s*ประเทศไทย$', '', th.strip())))
    return re.sub(r'^โรงแรม\s+', 'โรงแรม', re.sub(r'\s+', ' ', th)).strip(' ()-')
def free(x, z, cat, r): return all(q['cat'] != cat or math.hypot(q['at'][0] - x, q['at'][1] - z) > r for q in new)
taken = set()
for p in sorted((p for p in old if p['cat'] == 'hotel'), key=lambda p: p['name']):
    x, z = p['at']; names = both(p['name']) + [re.sub('โรงแรม', '', p['name'])]
    g = hit(table.GONE, p['name'], x, z)
    if g: said.append(f"gone: {p['name']}"); continue
    rename = hit(table.NAMED, p['name'], x, z)
    if rename: names.append(rename[4]); names.append(rename[5])
    found = sorted((s, -d, r) for s, d, r in near.best(names, x, z, 5, 0.8) if r[5] == 'hotels')
    shop = [r for r in L if r['k'] in ('hotel', 'hostel', 'apart') and math.hypot(r['x'] - x, r['z'] - z) < 4 and score(names, [r['n'], r['s'], r['raw']]) > 0.85]
    if not (found or hit(table.OPEN, p['name'], x, z) or rename or any(r['life'] >= 0.85 for r in shop)): said.append(f"cannot be booked: {p['name']}"); continue
    for s, d, r in found: taken.add(r[0][0])
    name = rename[4] if rename else p['name']
    if any(q['cat'] == 'hotel' and math.hypot(q['at'][0] - x, q['at'][1] - z) < 6 and score([q['name']], [name]) > 0.9 for q in new): said.append('twice: ' + name); continue
    at = table.MOVED.get(name)
    put(name, at or (x, z), 'hotel')
for q in sorted(HERE, key=lambda q: -q['n']):
    if q['name'] in taken or q['n'] < 150 or HOME.search(q['name']): continue
    x, z = q['x'], q['z']
    if abs(x) > W / 2 - 1 or abs(z) > D / 2 - 1: continue
    name = thai(q['name'])
    row = next((r for r in L if r['k'] in ('hotel', 'hostel', 'apart') and math.hypot(r['x'] - x, r['z'] - z) < 3 and score(both(q['name']), [r['n'], r['s'], r['raw']]) > 0.85), None)
    if row: x, z = spot(row)
    if score([name], [p['name'] for p in new if p['cat'] == 'hotel' and math.hypot(p['at'][0] - x, p['at'][1] - z) < 6]) > 0.85: continue
    if not free(x, z, 'hotel', 0.35) or any(math.hypot(l['at'][0] - x, l['at'][1] - z) < 2 and score([name], [l['name']]) > 0.8 for l in P['landmarks']): continue
    if re.search('[ก-๙]', name) and not re.search('โรงแรม|โฮเท|โฮเต|รีสอร์ท|โฮสเทล|โพชเทล|แมนชั่น|เรสซิเด|เพลส|เกส[ทต]์|ที่พัก', name): name = 'โรงแรม' + name
    put(name, (x, z), 'hotel')
for name, x, z, _ in table.HOTELS:
    if score([name], [p['name'] for p in new if p['cat'] == 'hotel' and math.hypot(p['at'][0] - x, p['at'][1] - z) < 4]) > 0.8: continue
    put(name, (x, z), 'hotel')
# ---- places to eat: those of the reports of 2026 first, then ours if anything says that they are still there ----
def board(names, x, z, reach):
    # the shop of that name among the boards
    best = max(((score(names, [r['n'], r['s'], r['raw']]), -math.hypot(r['x'] - x, r['z'] - z), i) for i, r in enumerate(L) if math.hypot(r['x'] - x, r['z'] - z) < reach), default=None)
    return L[best[2]] if best and best[0] > 0.82 else None
for name, other, x, z, _ in table.FOOD:
    r = board([name, other], x, z, 4)
    if r: x, z = spot(r)
    if not any(q['cat'] == 'food' and score([q['name']], [name]) > 0.9 and math.hypot(q['at'][0] - x, q['at'][1] - z) < 3 for q in new): put(name, (x, z), 'food')
kept = 0
for p in old:
    if p['cat'] != 'food': continue
    x, z = p['at']; names = both(p['name'])
    if hit(table.GONE, p['name'], x, z): said.append('gone: ' + p['name']); continue
    rename = hit(table.NAMED, p['name'], x, z); name = rename[4] if rename else p['name']
    if any(q['cat'] == 'food' and score([q['name']], [name, p['name']]) > 0.8 and math.hypot(q['at'][0] - x, q['at'][1] - z) < 6 for q in new): continue
    r = board(names, x, z, 3)
    signs = [t for s, d, t in near.best(names, x, z, 3, 0.82)]
    seen = any((t[5] == 'osm' and t[3] >= '2023') or (t[5] == 'fsq' and t[3] >= '2024' and not t[4]) or t[5].startswith('atp') for t in signs)
    if not (seen and (r or not signs or all(t[5] != 'fsq' or not t[4] for t in signs))) and not (r and r['life'] >= 0.9): said.append('no sign of life: ' + p['name']); continue
    if r: x, z = spot(r)
    put(name, (x, z), 'food'); kept += 1
# ---- the brands of Central, Lotus's and the streets that everybody looks for ----
BRANDS = {'เคเอฟซี': 'เค เอฟ ซี', 'แมคโดนัลด์': 'แมคโดนัลด์', 'สตาร์บัคส์': 'สตาร์บัคส์', 'เบอร์เกอร์คิง': 'เบอร์เกอร์คิง'}
for r in L:
    if r['n'] not in BRANDS or abs(r['x']) > W / 2 - 1 or abs(r['z']) > D / 2 - 1: continue
    x, z = spot(r)
    if not any(q['cat'] == 'food' and re.sub(r'\s', '', q['name']).startswith(re.sub(r'\s', '', BRANDS[r['n']])) and math.hypot(q['at'][0] - x, q['at'][1] - z) < 3 for q in new): put(BRANDS[r['n']], (x, z), 'food')
P['places'] = new
# ---- the large signs with a name on them ----
for s in P['signs']:
    t = s.get('text') or []
    for words, a, b in table.SIGNS:
        if any(re.search(words, v) for v in t): s['text'] = [re.sub(a, b, v) for v in t]; said.append(f'sign: {t} → {s["text"]}')
# ---- the sights: new ones, and what is said of them ----
for l in P['landmarks']:
    if l['name'] in table.CAPTIONS: l['caption'] = table.CAPTIONS[l['name']]
    if l['name'] in table.SIGHTS_AT: l['at'] = table.SIGHTS_AT[l['name']]
have = {l['name'] for l in P['landmarks']}
P['landmarks'] += [l for l in table.LANDMARKS if l['name'] not in have]
P['signs'] = [s for s in P['signs'] if not any(s['kind'] == k and math.hypot(s['at'][0] - x, s['at'][1] - z) < 0.05 for k, x, z in table.OLD_SIGNS)]
known = {(s['kind'], *s['at']) for s in P['signs']}
P['signs'] += [s for s in table.NEW_SIGNS if (s['kind'], *s['at']) not in known]
def within(points, x, z):
    odd = False
    for (ax, az), (bx, bz) in zip(points, points[-1:] + points[:-1]):
        if (az > z) != (bz > z) and x < (bx - ax) * (z - az) / (bz - az) + ax: odd = not odd
    return odd
for x, z, kind in table.GROUNDS:
    for g in P['grounds']:
        if g.get('of') != 'now' and within(g['points'], x, z): said.append(f"ground: {g['kind']} → {kind}"); g['kind'] = kind
P['grounds'] = [g for g in P['grounds'] if g['kind'] and g.get('of') != 'now'] + table.NEW_GROUNDS
# ---- the stalls of the new night market ----
Z = P['bazaar']
Z['walk'] = list(dict.fromkeys(Z['walk'] + table.WALK))
Z['rows'] = [r for r in Z['rows'] if r.get('of') != 'now'] + [{'sort': sort, 'line': line, 'roof': 'tent', 'of': 'now'} for sort, line in table.ROWS]
have = {s['name'] for s in P['starts']}
P['starts'] += [s for s in table.STARTS if s['name'] not in have]
assert len(P['landmarks']) <= 30, len(P['landmarks'])
# ---- who took the picture from space that the houses were compared with (now/space.json) ----
SEEN = 'บ้านและลานเทียบกับภาพดาวเทียมปลายปี 2025: © 2025 Vantor, Open Data Program (CC BY-NC 4.0)'
if SEEN not in P['credit']:
    assert P['credit'].count(' · ความสูงภูเขา') == 1
    P['credit'] = P['credit'].replace(' · ความสูงภูเขา', f' · {SEEN} · ความสูงภูเขา')
json.dump(P, open(path, 'w'), ensure_ascii=False, separators=(',', ':'))
print(len(old), '->', len(new), collections.Counter(p['cat'] for p in new), 'food kept', kept)
print('\n'.join(said))
