# one place, one shop: what is in the list twice (under two names, in two scripts, in two sources) becomes one entry
import json, os, re, sys, math, collections
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from clean import norm, script, letters, title, cut, split, short, TH, EN
S = os.environ['HATYAI_WORK'].rstrip('/') + '/'
Q = json.load(open(S + 'clean.json'))
plan = json.load(open(S + 'plan-houses.json'))
CHAIN = {'seven': 1.5, 'mini': 1.0, 'bank': 0.8, 'post': 1.3}
# the boards of the last version: OpenStreetMap knows where these are to the metre
OLDK = {'food': 'food', 'cafe': 'cafe', 'hotel': 'hotel', 'gold': 'gold', 'seven': 'seven', 'bank': 'bank', 'mini': 'mini', 'store': 'grocery', 'drug': 'drug', 'clinic': 'clinic', 'tour': 'tour', 'motor': 'repair', 'phone': 'phone', 'beauty': 'beauty', 'home': 'hardware', 'post': 'post', 'shop': 'shop'}
from kinds import BY_NAME
base = []
for q in plan['boards']:
    k = next((k for k, r in BY_NAME if r.search(q[0])), None)
    if k in (None, 'worship', 'market', 'estate', 'atm', 'fuel') or q[1] in ('seven', 'bank', 'mini', 'post', 'gold', 'hotel'): k = OLDK[q[1]]
    base.append({'n': q[0], 's': '', 'zh': '', 'k': k, 'sure': 1, 'cat': 'osm', 'c': 1.2, 'x': q[2], 'z': q[3], 'a': '', 'raw': q[0], 'ph': [], 'brand': None, 'home': q[4] if len(q) > 4 else None, 'osm': 1})
import hand
A = [r for r in (hand.mend(r) for r in base + sorted(Q, key=lambda r: -r['c'])) if r]
def key(s):
    s = norm(s).lower()
    s = re.sub('^(ร้าน|บจก\.|หจก\.|บริษัท|the |โรงแรม)', '', s)
    s = re.sub('(ร้านอาหาร|สาขา.*$|hat ?yai|หาดใหญ่|restaurant|hotel|cafe|coffee|shop|store|massage|clinic|คลินิก|co\.?,?ltd\.?)', '', s)
    return re.sub('[^' + TH + 'a-z0-9\u4e00-\u9fff]', '', s)
# the sound of a Thai name in Latin letters is not worth guessing at; what helps is the same telephone, or the same spot
cell = collections.defaultdict(list)
out = []
FOODS = {'food', 'noodle', 'rice', 'porridge', 'duck', 'fried', 'roti', 'isan', 'seafood', 'china', 'bird', 'dimsum', 'vegan', 'grill', 'japan', 'korea', 'west', 'cafe', 'tea', 'juice', 'dessert', 'ice', 'bakery', 'bar', 'stall'}
SLEEP = {'hotel', 'hostel', 'apart'}
CARE = {'beauty', 'barber', 'nail', 'cosmetic', 'massage', 'clinic'}
CARS = {'repair', 'bike', 'bikefix', 'parts', 'tyre', 'cars', 'carwash'}
def group(k): return 1 if k in FOODS else 2 if k in SLEEP else 3 if k in CARE else 4 if k in CARS else k
# how a name sounds, by its consonants: สากล and Sakol, ซากุระ and Sakura are the same house
TC = {**dict.fromkeys('กขฃคฅฆ', 'k'), **dict.fromkeys('จฉชฌ', 'c'), **dict.fromkeys('ซสศษ', 's'), **dict.fromkeys('ดฎ', 'd'), **dict.fromkeys('ตฏถทธฐฑฒ', 't'), **dict.fromkeys('นณ', 'n'), 'บ': 'b', **dict.fromkeys('ปผพภ', 'p'), **dict.fromkeys('ฝฟ', 'f'), 'ม': 'm', **dict.fromkeys('ยญ', 'y'), 'ร': 'r', **dict.fromkeys('ลฬ', 'l'), 'ว': 'w', **dict.fromkeys('หฮ', 'h'), 'ง': 'g', 'อ': ''}
GEN = re.compile('โรงแรม|ร้านอาหาร|ภัตตาคาร|ร้าน|นวด(?:เพื่อสุขภาพ|แผนโบราณ|แผนไทย|ไทย)?|ห้างทอง|อาหาร|คลี?ินิ[กค]|แมนชั่น|รีสอร์ท|บาร์|เพื่อสุขภาพ|หาดใหญ่|สงขลา|มาสสาจ|สปา|กาแฟ|คาเฟ่|อพาร์ทเม้?นท?์?|เกสท์เฮ้าส์|โฮสเทล|เรสซิเดนซ์|แอนด์')
GENE = re.compile(r'\b(?:the|hotel|restaurant|massage|spa|cafe|coffee|shop|hat ?yai|songkhla|thailand|clinic|mansion|resort|bar|pub|and|thai|for|health|house|hostel|guest ?house|residence|place|apartment|goldsmith|gold|store|noodles?|food|seafood)\b', re.I)
def sound(s):
    if script(s) == 'th':
        s = re.sub('[' + 'ก-ฮ' + ']์', '', GEN.sub('', s)); s = re.sub('ห(?=[งญนมยรลว])', '', s)
        t = ''.join(TC.get(c, '') for c in s if c in TC)
    elif script(s) == 'en':
        s = re.sub('[^a-z]', '', GENE.sub('', s).lower())
        for a, b in (('ng', 'g'), ('th', 't'), ('ph', 'p'), ('kh', 'k'), ('ch', 'C'), ('sh', 's'), ('ck', 'k'), ('c', 'k'), ('C', 'c'), ('j', 'c'), ('v', 'w'), ('z', 's'), ('x', 'ks'), ('q', 'k'), ('g', 'k')) : s = s.replace(a, b) if a != 'g' else s
        t = re.sub('[aeiou]', '', s)
    else: return ''
    t = t.replace('l', 'n').replace('r', 'n') if t[-1:] in 'lr' else t
    return re.sub(r'(.)\1+', r'\1', t)
import difflib
def alike(a, b):
    if len(a) < 3 or len(b) < 3: return a == b and len(a) == 2
    return difflib.SequenceMatcher(None, a, b).ratio() > 0.79
BRAND = re.compile(r'(amazon|อเมซอน)|(starbucks|สตาร์บัค)|(\bkfc\b|เคเอฟซี)|(mixue|มี่เสวี่ย)|(watson|วัตสัน)|(พันธุ์ไทย|punthai)|(inthanin|อินทนิล)|(s&p)|(swensen|สเวนเซ่น)|(pizza hut|พิซซ่าฮัท)|(pizza company|พิซซ่า คอมปะนี)|(mcdonald|แมคโดนัลด์)|(otteri)|(top charoen|ท็อปเจริญ|ท้อปเจริญ)|(tops|ท็อปส์)|(แบล็คแคนยอน|black canyon)|(โนบิชา|nobi ?cha)|(ตรามือ|chatramue)|(ฮะจิบัง|hachiban)|(chester)|(dairy queen)|(mister donut|มิสเตอร์ โดนัท)|(เชสเตอร์)|(jotun|โจตัน)|(naiin|นายอินทร์)|(se-?ed|ซีเอ็ด)|(b2s)|(เงินติดล้อ)|(ศรีสวัสดิ์)|(western union|เวสเทิร์น ยู)|(boots)|(ไทยพาณิชย์|siam commercial|\bscb\b)|(กสิกร|kasikorn|k ?bank)|(ธนาคารกรุงไทย|krung ?thai bank|\bktb\b)|(ธนาคารกรุงเทพ|bangkok bank)|(กรุงศรี(?!.*ออโต้)|krungsri(?! auto)|ayudhya)|(ทหารไทย|ธนชาต|\bttb\b|ทีทีบี|ทีเอ็มบี|\btmb\b|thanachart)|(ออมสิน|government savings)|(\buob\b|ยูโอบี)|(cimb|ซีไอเอ็มบี)|(ธ\.ก\.ส|ธกส|เพื่อการเกษตร)|(อิสลามแห่ง|\bi ?bank\b|islamic bank)|(อาคารสงเคราะห์|ธอส)|(\blh ?bank)|(tisco|ทิสโก้)|(เกียรตินาคิน)|(texas|เท็กซัส)|(โชคดีแต่เตี้ยม)|(ไทเซ่งฮง|ไท้เซ่งฮง)', re.I)
def brand(r):
    m = BRAND.search(r['raw'])
    return m.lastindex if m else 0
# which bank it is, whatever stands before and after
def bank(n): return re.sub(r'^(ธนาคาร|ธ\.)\s*', '', n)[:6]
def same(p, q, d):
    if p.get('osm') and q.get('osm') and d > 0.6: return False # (two on the map are two)
    if p['_b'] and p['_b'] == q['_b'] and d < 1.5: return True
    if p['_b'] != q['_b'] and p['_b'] and q['_b']: return False
    kp, kq = p['_k'], q['_k']
    if p['k'] == q['k'] == 'bank' and bank(p['n']) != bank(q['n']): return False
    if p['k'] == q['k'] and p['k'] in CHAIN and d < CHAIN[p['k']]: return True
    # (two shops that are both called only after their trade are two, unless they stand in one place)
    if hand.DOES.match(p['n']) and hand.DOES.match(q['n']): return p['k'] == q['k'] and d < 0.4 and not (p['s'] and q['s'])
    if kp and kp == kq and d < (3 if len(kp) > 5 else 1.2): return True
    ks = p['_ks'], q['_ks']
    if ks[0] & ks[1] and d < (2.5 if max(len(t) for t in ks[0] & ks[1]) > 5 else 0.8): return True
    if group(p['k']) != group(q['k']): return False
    if set(p['ph']) & set(q['ph']) and d < 1.2 and p['_b'] == q['_b']: return True
    for a in ks[0]:
        for b in ks[1]:
            if min(len(a), len(b)) >= 5 and (a in b or b in a) and d < 1.0: return True
    # the same sound in two scripts
    if d < 1.3 and script(p['n']) != script(q['n']) and (group(p['k']) == group(q['k'])):
        if alike(p['_o'], q['_o']): return True
    if d < 1.3 and group(p['k']) == group(q['k']) == 2 and p['_o'] and q['_o'] and alike(p['_o'], q['_o']) and len(p['_o']) > 3: return True
    # the very same spot, one name in Thai and one in English: the same shop
    if d < 0.03 and p['k'] == q['k'] and script(p['n']) != script(q['n']) and not p['s'] and not q['s']: return True
    return False
twice = 0
for r in A:
    r['_k'] = key(r['n']); r['_ks'] = {r['_k'], '' if hand.offers(r['s']) else key(r['s'])} - {''}
    r['_o'] = sound(r['n']); r['_b'] = brand(r)
    r['spots'] = [(r['x'], r['z'], r['c'])]
    i, j = math.floor(r['x']), math.floor(r['z'])
    hit = None
    for a in range(i - 3, i + 4):
        for b in range(j - 3, j + 4):
            for q in cell[(a, b)]:
                d = math.hypot(q['x'] - r['x'], q['z'] - r['z'])
                if d < 3.1 and same(q, r, d) and (hit is None or d < hit[0]): hit = (d, q)
    if hit:
        q = hit[1]; twice += 1
        q['_ks'] |= r['_ks'] # (all the names it has been found under)
        # Thai first, the other script under it
        if script(q['n']) != 'th' and script(r['n']) == 'th' and q['k'] not in ('seven',):
            q['n'], q['s'] = r['n'], q['n'] if len(q['n']) <= 34 else q['s']
        elif script(q['n']) == 'th' and script(r['n']) == 'en' and (not q['s'] or script(q['s']) == 'th') and len(r['n']) <= 34: q['s'] = r['n']
        elif not q['s'] and r['s']: q['s'] = r['s']
        if q['k'] == 'seven': q['s'] = ''
        if not q['zh']: q['zh'] = r['zh']
        if not q['a']: q['a'] = r['a']
        if q['k'] in ('shop', 'food', 'grocery', 'gift') and r['sure'] and (not q.get('osm') or (q['k'] == 'food' and r['k'] in FOODS)) and not q.get('fixed'): q['k'], q['sure'] = r['k'], 1
        q['ph'] = list(set(q['ph']) | set(r['ph']))
        if q.get('mall') is None: q['mall'] = r.get('mall')
        q['m'] = q.get('m', 1) + 1
        q['c2'] = max(q.get('c2', 0), r['c']) # (how sure the other source is of it: now/shops.py)
        continue
    out.append(r); cell[(i, j)].append(r)
# One business with two pins far apart: a hotel has one house, and whoever gives the same address twice stands there only once.
# What OpenStreetMap knows goes first, then the pin that lies nearer to the street of the address
from streets import place, away
def plainly(s): return re.sub('[^' + TH + 'a-z0-9]', '', GENE.sub('', GEN.sub('', re.sub('หาดใหญ่', '', s))).lower())
def where(r):
    n = re.match(r'(?:เลขที่|no\.?|ที่)? ?(\d+(?:[/-]\d+)*)', r['a'].strip(), re.I); st, family = place(r['a'])
    return (n[1], tuple(sorted(st or family))) if n and (st or family) else None
def astray(r):
    st, family = place(r['a'])
    return round(away(st or family, r['x'], r['z']), 1) if st or family else 1.0
groups = collections.defaultdict(list)
for r in out:
    a = re.sub(r'\W', '', r['a'].lower()); w = where(r); chain = r['k'] in CHAIN or r['_b']
    for n in {r['n'], '' if hand.offers(r['s']) else r['s']} - {''}:
        p = plainly(n)
        if group(r['k']) == 2 and len(p) >= 4: groups[('house', p)].append(r)
        if r['k'] == 'bank' and w: groups[('bank', bank(r['n']), w)].append(r)
        if len(key(n)) >= 4:
            if w: groups[('door', key(n), w)].append(r)
            if len(a) >= 8 and not chain: groups[('address', key(n), a)].append(r)
double = set()
for what, g in groups.items():
    g = [r for r in g if id(r) not in double]
    if len(g) < 2: continue
    g.sort(key=lambda r: (not r.get('osm'), astray(r) > 2, -r['c'], astray(r)))
    for r in g[1:]:
        if r is not g[0] and not (r.get('osm') and what[0] != 'house'): double.add(id(r))
# … and the same name twice within a kilometre, unless each has a door of its own
named = collections.defaultdict(list)
for r in out:
    if id(r) not in double and not (r['k'] in CHAIN or r['_b']) and len(plainly(r['n'])) >= 6: named[key(r['n'])].append(r)
for g in named.values():
    if len(g) < 2: continue
    g.sort(key=lambda r: (not r.get('osm'), astray(r) > 2, -r['c'], astray(r)))
    for i, r in enumerate(g):
        if any(id(q) not in double and math.hypot(q['x'] - r['x'], q['z'] - r['z']) < 24 and not (where(q) and where(r) and where(q) != where(r)) for q in g[:i]) and not r.get('osm'): double.add(id(r))
out = [r for r in out if id(r) not in double]
print('one business at two places:', len(double), file=sys.stderr)
for r in out:
    for k in ('_k', '_ks', '_o', '_b', 'spots'): r.pop(k)
    hand.board(r)
    if r['s'] and re.sub(r'\W', '', r['s'].lower()) == re.sub(r'\W', '', r['n'].lower()): r['s'] = ''
json.dump(out, open(S + 'merged.json', 'w'), ensure_ascii=False)
print(len(A), '->', len(out), 'twice', twice)
core = [r for r in out if -63 < r['x'] < -41 and 6 < r['z'] < 64]
print('centre', len(core), collections.Counter(r['k'] for r in core).most_common(60))
