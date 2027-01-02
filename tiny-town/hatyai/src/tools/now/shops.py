# shops.py: which of the shops are still there at the end of 2026. Between shops/merge.py and shops/assign.py:
#   merged.json (every shop any source knows) → living.json (those that are likely there today, each with how likely: life),
#   left.json (those left out, and why)
import json, os, sys, re, math, collections
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); sys.path.insert(1, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'shops'))
from proof import proofs, Near, both, read, like, norm, grams
import table
import malls
S = os.environ['HATYAI_WORK'].rstrip('/') + '/'
M = json.load(open(S + 'merged.json'))
P = proofs(); near = Near(P)
STREETS = {q['name']: q['street'] for q in read('web/hotels/here.json')}
SLEEP = {'hotel', 'hostel', 'apart'}
STAYS = {'cars', 'bike', 'hardware', 'gold', 'clinic', 'school', 'mini', 'optic', 'dental', 'furniture', 'textile', 'pawn', 'bank', 'post'}
left = []
def go(r, why): r['left'] = why; left.append([why, r['n'], r['s'], r['k'], round(r['x'], 2), round(r['z'], 2), r['c'], r.get('day', '')])
def names(r): return {r['n'], r['s'], r['raw'], *both(r['raw'])} - {''}
def said(r): return ' | '.join(names(r))
def at(row, r): return math.hypot(row[1] - r['x'], row[2] - r['z']) <= row[3]
def is_there(r, life=1): r['life'] = life; r['told'] = 1
def row(kind, name, second, x, z, street, raw, **more):
    r = dict(n=name, s=second, zh='', k=kind, sure=1, cat='now', c=1.1, x=x, z=z, a=street or '', raw=raw, ph=[], brand=None, life=1, told=1, m=1, day='2026-12-26', **more)
    m = malls.mall(raw, r['a'], kind, x, z)
    if m is not None and m >= 0: r['mall'] = m
    M.append(r); return r
def pair(mine, theirs, reach):
    # who is who: the nearest two first, each only once
    a, b = {}, {}
    for d, i, j in sorted((math.hypot(r['x'] - t[0], r['z'] - t[1]), i, j) for i, r in enumerate(mine) for j, t in enumerate(theirs)):
        if d <= reach and i not in a and j not in b: a[i] = j; b[j] = i
    return a, b
told = []
# ---- when was each of them last seen? ----
REACH = {'osm': 1.5, 'fsq': 3, 'hotels': 4}
booked = set()
for r in M:
    day = shut = ''
    for s, d, p in near.best(names(r), r['x'], r['z'], 4, 0.82):
        if p[5].startswith('atp') or d > REACH[p[5]] or (p[5] == 'hotels' and r['k'] not in SLEEP): continue
        if p[5] == 'hotels': booked.add(id(p))
        if p[4]: shut = max(shut, p[4])
        else: day = max(day, p[3])
    r['day'] = day; r['shut'] = shut
# ---- the chains have exactly the branches of their own lists ----
A = read('atp/hatyai.json') + read('atp/world_here.json')
for src, kind, name, second, words, label, cat in table.CHAINS:
    spider, _, which = src.partition('/')
    theirs = []
    for e in A:
        if e['src'] != spider or abs(e['x']) > 106 or abs(e['z']) > 82: continue
        if which and not (e['name'] or '').startswith(which): continue # (a cash machine has no name of its own there)
        if not any(math.hypot(e['x'] - t[0], e['z'] - t[1]) < 0.12 for t in theirs): theirs.append((e['x'], e['z'], e['branch'] or e['name'] or '', e.get('addr') or ''))
    w = re.compile(words, re.I)
    mine = [r for r in M if 'told' not in r and (w.match(r['n']) or w.match(r['raw'].strip()) or (r['k'] == kind and w.search(said(r))))]
    a, b = pair(mine, theirs, 4 if kind in ('ice', 'west', 'japan', 'bank') else 3.2)
    for i, r in enumerate(mine):
        if i in a: is_there(r)
        elif r.get('osm') and r['day'] >= '2025-07' and kind != 'bank': is_there(r, 0.95)
        else: r['told'] = 1; go(r, 'not in the list of the chain')
    for j, t in enumerate(theirs):
        if j not in b: row(kind, name, second, t[0], t[1], t[3], name + ' ' + t[2])
    told.append(f'{name} {len(theirs)}: {len(a)} here, {len(mine) - len(a)} without, {len(theirs) - len(b)} new')
# ---- banks ----
for name, words, theirs, keep in table.BANKS:
    w = re.compile(words, re.I)
    mine = [r for r in M if 'told' not in r and r['k'] == 'bank' and w.search(said(r))]
    a, b = pair(mine, [(x, z) for x, z, _ in theirs] + list(keep), 3.5)
    for i, r in enumerate(mine):
        if i in a: is_there(r)
        else: r['told'] = 1; go(r, 'not in the notice of the bank')
    for j, (x, z, street) in enumerate(theirs):
        if j not in b: row('bank', name, '', x, z, street, name)
    told.append(f'{name} {len(theirs) + len(keep)}: {len(a)} here, {len(mine) - len(a)} without, {sum(j not in b for j in range(len(theirs)))} new')
# ---- hotels that can be booked today and that no other list has. (Whole houses and villas let by the day are homes: left out) ----
HOME = re.compile(r'villa|พูล|วิลล่า|private|whole|family|cozy|cosy|บ้าน(?!.*(?:โรงแรม|รีสอร์ท))|by |bedroom|ห้องนอน|condo|คอนโด|@|\bhouse\b(?!.*(?:hotel|hostel|guest))', re.I)
new = 0
for p in P:
    if p[5] != 'hotels' or id(p) in booked or p[3] < '2026-03' or HOME.search(p[0][0]): continue
    full = p[0][0]; th = next((n for n in p[0][1:] if re.search('[ก-๙]', n)), ''); en = next((n for n in p[0][1:] if not re.search('[ก-๙]', n)), '')
    kind = 'hostel' if re.search('hostel|poshtel|โฮสเทล|โพชเทล|พอชเทล|hometel|dorm', full, re.I) else 'apart' if re.search('apart|mansion|residence|อพาร์ท|แมนชั่น|เรสซิเด', full, re.I) and not re.search('hotel|โรงแรม', full, re.I) else 'hotel'
    th = re.sub(r'\s+', ' ', re.sub(r'\s*หาดใหญ่$', '', th)).strip(); en = re.sub(r'\s*(?:Hat ?Yai|Hatyai|Haatyai)$', '', en).strip()
    row(kind, (th or en)[:34], en[:34] if th else '', p[1], p[2], STREETS[full], full); new += 1
# ---- by hand ----
for kind, name, second, x, z, street, src in table.NEW:
    same = next((r for r in M if 'left' not in r and math.hypot(r['x'] - x, r['z'] - z) < 1.2 and max((like((norm(n), grams(norm(n))), (norm(name), grams(norm(name)))) for n in names(r)), default=0) > 0.85), None)
    if same: is_there(same)
    else: row(kind, name, second, x, z, street, name, hand=1)
# ---- how likely is each of the others still there? ----
SEEN = (('2026', 1), ('2025', 0.95), ('2024', 0.9), ('2023', 0.8), ('2022', 0.72), ('2020', 0.58), ('2018', 0.42), ('', 0.25))
SURE = ((0.97, 0.9), (0.9, 0.85), (0.77, 0.72), (0.65, 0.58), (0.55, 0.48), (0.45, 0.4), (-1, 0.3))
for r in M:
    if 'told' in r: continue
    if any(re.search(g[0], said(r), re.I) and at(g, r) for g in table.OPEN): is_there(r); continue
    if any(re.search(g[0], said(r), re.I) and at(g, r) for g in table.GONE): go(r, 'by hand'); continue
    # (the places of OpenStreetMap are known to the metre but not when they were last seen: what the other source says counts)
    # (and a showroom, a goldsmith, a surgery stays longer than a place to eat)
    sure = max(r.get('c2', 0), 0.6 if r['k'] in STAYS else 0.5 if r['k'] == 'mini' else 0) if r.get('osm') else max(r['c'], r.get('c2', 0))
    a = next(v for least, v in SURE if sure >= least); b = next(v for since, v in SEEN if r['day'] >= since) if r['day'] else 0
    r['life'] = round(min(1, max(a, b) + (0.05 if min(a, b) > 0.5 else 0)), 2)
    if r['shut'] and r['shut'] >= r['day']: go(r, 'closed in ' + r['shut'][:4])
    elif r['life'] < 0.45: go(r, 'no sign of life')
    elif r['k'] in ('hotel', 'hostel') and r['life'] < 0.7: go(r, 'cannot be booked')
# ---- the brands' names of today ----
for words, name, second, _ in table.CALLED:
    for r in M:
        if re.search(words, r['n'], re.I): r['n'], r['s'] = name, second
for words, x, z, reach in table.TWICE:
    for r in M:
        if 'left' not in r and re.search(words, r['n'], re.I) and math.hypot(r['x'] - x, r['z'] - z) < reach: go(r, 'the same twice')
# ---- and where they stand ----
for words, x, z, reach, at_, _ in table.STANDS:
    for r in M:
        if 'left' not in r and re.search(words, r['n'], re.I) and math.hypot(r['x'] - x, r['z'] - z) < reach: r['x'], r['z'] = at_; r['osm'] = r['hand'] = r['spot'] = 1
out = [r for r in M if 'left' not in r]
for r in out: r.pop('told', None); r.pop('shut', None)
json.dump(out, open(S + 'living.json', 'w'), ensure_ascii=False)
json.dump(left, open(S + 'left.json', 'w'), ensure_ascii=False)
print(len(M), '->', len(out), 'hotels added', new, collections.Counter(re.sub(r'\d+', '…', w) for w, *_ in left).most_common())
print('\n'.join(told))
