# which of the town's streets does an address mean?
import json, os, re, difflib, collections
import numpy as np
PLAN = os.environ['HATYAI_WORK'] + '/plan-houses.json'
plan = json.load(open(PLAN))
NAMES = sorted({n for n in plan['roadNames'] if n})
ENG = plan.get('roadEnglish') or {}
def th(s):
    s = re.sub('^(ถนน|ถ\\.|ซอย|ซ\\.)', '', s.strip())
    for a, b in (('ราษฏร์', 'ราษฎร์'), ('นิพัทธิ์', 'นิพัทธ์'), ('ศุถ', 'ศุภ'), ('กาญจนวนิชย์', 'กาญจนวณิชย์'), ('กาญจนวานิช', 'กาญจนวณิชย์'), ('กาญจนวนิช', 'กาญจนวณิชย์'), ('สัจกุล', 'สัจจกุล'), ('รัตถการ', 'รัถการ'), ('หอยมุกต์', 'หอยมุกข์'), ('จุติอุทิศ', 'จุติอุทิศ'), ('เพชรเกษร', 'เพชรเกษม'), ('ศรีภูวนารถใน', 'ศรีภูวนารถ'), ('ชัยกุลอุทิศ', 'ฉัยยากุล')):
        if a in s: s = s.replace(a, b)
    s = re.sub('กาญจนวณิช(?!ย์)', 'กาญจนวณิชย์', s)
    return re.sub(r'\s+', '', s)
KEY = {}
for n in NAMES: KEY.setdefault(th(n), n)
def en(s):
    s = s.lower()
    s = re.sub(r'(road|rd|street|st|soi|thanon|alley|lane|\.|,|\'|-)', ' ', s)
    s = re.sub(r'\s+', '', s)
    for a, b in (('ph', 'p'), ('th', 't'), ('kh', 'k'), ('ch', 'j'), ('oo', 'u'), ('ee', 'i'), ('aa', 'a'), ('w', 'v'), ('ae', 'a'), ('dd', 'd'), ('tt', 't'), ('pp', 'p'), ('nn', 'n'), ('ss', 's')): s = s.replace(a, b)
    return s
EKEY = {}
for t, e in ENG.items():
    if t in NAMES: EKEY.setdefault(en(e), t)
# the spellings one meets on doors and in lists
HAND = {'nipatutit1': 'ถนนนิพัทธ์อุทิศ 1', 'nipatutit2': 'ถนนนิพัทธ์อุทิศ 2', 'nipatutit3': 'ถนนนิพัทธ์อุทิศ 3', 'niputit1': 'ถนนนิพัทธ์อุทิศ 1', 'niputit2': 'ถนนนิพัทธ์อุทิศ 2', 'niputit3': 'ถนนนิพัทธ์อุทิศ 3', 'nipatutis1': 'ถนนนิพัทธ์อุทิศ 1', 'nipatutis2': 'ถนนนิพัทธ์อุทิศ 2', 'nipatutis3': 'ถนนนิพัทธ์อุทิศ 3',
 'supasarnrangsan': 'ถนนศุภสารรังสรรค์', 'supasanrangsan': 'ถนนศุภสารรังสรรค์', 'supasarnrangson': 'ถนนศุภสารรังสรรค์', 'supasarn': 'ถนนศุภสารรังสรรค์', 'prajatipat': 'ถนนประชาธิปัตย์', 'tumnunviti': 'ถนนธรรมนูญวิถี', 'tammanunviti': 'ถนนธรรมนูญวิถี', 'tamnunviti': 'ถนนธรรมนูญวิถี', 'tumnonviti': 'ถนนธรรมนูญวิถี', 'tumnunvitee': 'ถนนธรรมนูญวิถี', 'sangsri': 'ถนนแสงศรี', 'sangsi': 'ถนนแสงศรี', 'petkasem': 'ถนนเพชรเกษม', 'petjkasem': 'ถนนเพชรเกษม', 'petcasem': 'ถนนเพชรเกษม', 'sangjan': 'ถนนแสงจันทร์', 'jutianusorn': 'ถนนจุติอนุสรณ์', 'jutianuson': 'ถนนจุติอนุสรณ์', 'jutianusarn': 'ถนนจุติอนุสรณ์', 'juitianusorn': 'ถนนจุติอนุสรณ์', 'sanehanusorn': 'ถนนเสน่หานุสรณ์', 'sanehanusarn': 'ถนนเสน่หานุสรณ์', 'sanahanusorn': 'ถนนเสน่หานุสรณ์', 'sanehanuson': 'ถนนเสน่หานุสรณ์', 'sripuvanart': 'ถนนศรีภูวนารถ', 'sripuvanat': 'ถนนศรีภูวนารถ', 'sipuvanat': 'ถนนศรีภูวนารถ', 'jaiyakulutit': 'ถนนฉัยยากุลอุทิศ', 'jaiyakul': 'ถนนฉัยยากุล', 'montri1': 'ถนนมนตรี 1', 'montri2': 'ถนนมนตรี 2', 'padungpakdi': 'ถนนผดุงภักดี', 'padungpukdi': 'ถนนผดุงภักดี', 'pratanutit': 'ถนนประธานอุทิศ', 'duangjan': 'ถนนดวงจันทร์', 'ratakarn': 'ถนนรัถการ', 'ratakan': 'ถนนรัถการ', 'kimpradit': 'ถนนกิมประดิษฐ์', 'sripadungviti': 'ถนนศรีผดุงวิถี', 'tanratanakorn': 'ถนนตันรัตนากร', 'prajarom': 'ถนนประชารมย์', 'homhaun': 'ถนนหอมหวล', 'homhual': 'ถนนหอมหวล', 'janivet': 'ถนนจันทร์นิเวศน์', 'niputpakdi': 'ถนนนิพัทธ์ภักดี', 'nipatpakdi': 'ถนนนิพัทธ์ภักดี', 'rajutit': 'ถนนราษฎร์อุทิศ', 'ratutit': 'ถนนราษฎร์อุทิศ', 'ratjautit': 'ถนนราษฎร์อุทิศ', 'rajyindi': 'ถนนราษฎร์ยินดี', 'ratyindi': 'ถนนราษฎร์ยินดี', 'kanjanavanij': 'ถนนกาญจนวณิชย์', 'karnjanavanij': 'ถนนกาญจนวณิชย์', 'kanjanavanit': 'ถนนกาญจนวณิชย์', 'kanjanavanis': 'ถนนกาญจนวณิชย์', 'tungsao2': 'ถนนทุ่งเสา 2', 'jiutit': 'ถนนชีอุทิศ', 'niyomrat': 'ถนนนิยมรัฐ', 'niyomrut': 'ถนนนิยมรัฐ', 'prajarak': 'ถนนประชารักษ์', 'manatrudi': 'ถนนมนัสฤดี', 'lopburiramet': 'ถนนลพบุรีราเมศวร์', 'lopburiramas': 'ถนนลพบุรีราเมศวร์', 'satjakul': 'ถนนสัจจกุล', 'sajjakul': 'ถนนสัจจกุล', 'polpijai': 'ถนนพลพิชัย', 'polpijay': 'ถนนพลพิชัย', 'samjai': 'ถนนสามชัย', 'jotivityakul3': 'ถนนโชติวิทยะกุล 3', 'jotivitayakul3': 'ถนนโชติวิทยะกุล 3'}
def known(n):
    # the name as the town's data write it
    k = th(n)
    return KEY.get(k)
HAND = {k: known(v) for k, v in HAND.items()}
# a street's name as (street, lane): 'ซอย 2 ถนนนิพัทธ์อุทิศ 3' is lane 2 of นิพัทธ์อุทิศ 3, and so is 'ถนนนิพัทธ์อุทิศ 3 ซอย 2'
DIGITS = str.maketrans('๐๑๒๓๔๕๖๗๘๙', '0123456789')
def parts(n):
    n = n.translate(DIGITS).strip()
    m = re.match(r'^(?:ซอย|ซ\.)\s*(\d+(?:/\d+)?)\s*(?:ถนน|ถ\.)?\s*([ก-๙].*)$', n)
    if m: return th(m[2]), m[1]
    m = re.match(r'^(.*?[ก-๙].*?)\s*(?:ซอย|ซ\.)\s*(\d+(?:/\d+)?)\s*/?$', n)
    if m and th(m[1]): return th(m[1]), m[2]
    return th(n), ''
LANES = collections.defaultdict(set)
for n in NAMES: LANES[parts(n)].add(n)
BASES = {k for k, _ in LANES}
for n in NAMES: # ('ซอยเพชรเกษม 6/2')
    m = re.match(r'^ซอย\s*([ก-๙]+)\s*(\d+/\d+)$', n)
    if m and th(m[1]) in BASES: LANES[(th(m[1]), m[2])].add(n)
NUM = r'(\d+(?:/\d+)?)(?![\d/])'
WORD = r'([ก-๙][ก-๙\-]+(?:\s*\d+(?![\d/]))?)'
def base_of(t):
    # the street a word means, also if it is not spelled quite as in the town's data
    t = th(t)
    for k in (t, re.sub(r'\d+$', '', t)):
        if k in BASES: return k
    q = difflib.get_close_matches(t, BASES, 1, 0.84)
    if q and re.sub(r'\D', '', q[0]) == re.sub(r'\D', '', t): return q[0]
    return None
# how the streets with a number or with lanes are written in Latin letters, the number left out
ROOTS = {'nipatsongkrev': 'นิพัทธ์สงเคราะห์', 'nipatsongkro': 'นิพัทธ์สงเคราะห์', 'nipatsongkrau': 'นิพัทธ์สงเคราะห์', 'nipatsongkroh': 'นิพัทธ์สงเคราะห์', 'ratanautit': 'รัตนอุทิศ', 'nuankaevutit': 'นวลแก้วอุทิศ', 'nuankevutit': 'นวลแก้วอุทิศ',
 'jutiutit': 'จุติอุทิศ', 'jutiutis': 'จุติอุทิศ', 'jotevitayakul': 'โชติวิทยะกุล', 'jotivityakul': 'โชติวิทยะกุล', 'jotvitayakul': 'โชติวิทยะกุล', 'lamaisongkrev': 'ละม้ายสงเคราะห์', 'suvanvong': 'สุวรรณวงศ์', 'suvanavong': 'สุวรรณวงศ์',
 'rajutit': 'ราษฎร์อุทิศ', 'ratutit': 'ราษฎร์อุทิศ', 'rajyindi': 'ราษฎร์ยินดี', 'ratyindi': 'ราษฎร์ยินดี', 'petkasem': 'เพชรเกษม', 'klongrien': 'คลองเรียน', 'klongrian': 'คลองเรียน', 'tungsao': 'ทุ่งเสา', 'anusornajarntong': 'อนุสรณ์อาจารย์ทอง', 'anusornajarn': 'อนุสรณ์อาจารย์ทอง',
 'kukrit': 'คึกฤทธิ์', 'ratanavibun': 'รัตนวิบูลย์', 'joksaman': 'โชคสมาน', 'joksamarn': 'โชคสมาน', 'homhaun': 'หอมหวล', 'homhual': 'หอมหวล', 'klongtoey': 'คลองเตย', 'klongtoei': 'คลองเตย', 'klongtuey': 'คลองเตย', 'sakornmongkol': 'สาครมงคล', 'sakonmongkon': 'สาครมงคล',
 'nipatutit': 'นิพัทธ์อุทิศ', 'niputit': 'นิพัทธ์อุทิศ', 'sangsri': 'แสงศรี', 'montri': 'มนตรี', 'janivet': 'จันทร์นิเวศน์', 'prajatipat': 'ประชาธิปัตย์', 'sripuvanart': 'ศรีภูวนารถ', 'sripuvanat': 'ศรีภูวนารถ'}
def english(a):
    for part in re.split(r',|\bsub-?district\b|\bt\.', a, flags=re.I):
        part = re.sub(r'^\s*[\d/\-–,\s]+', '', part)
        for t in re.findall(r'([A-Za-z][A-Za-z .\'\-]{4,}(?:\s*\d)?)', part):
            k = en(t)
            if len(k) < 5 or re.search('hatyai|hadyai|songk|tailand|kohong|kuanlang|klonghae|kohhong|moo', k): continue
            r = HAND.get(k) or EKEY.get(k)
            if not r:
                root, num = re.match(r'^(.*?)(\d*)$', k).groups()
                if root == 'kumutit': return None # (ขำอุทิศ, not ชุมอุทิศ)
                q = [root] if root in ROOTS else difflib.get_close_matches(root, ROOTS, 1, 0.88)
                if q and th(ROOTS[q[0]]) + num in BASES: return th(ROOTS[q[0]]) + num, ''
                r = HAND.get(root) or EKEY.get(root)
            if not r:
                q = difflib.get_close_matches(k, list(HAND) + list(EKEY), 1, 0.86)
                if q and re.sub(r'\D', '', q[0]) == re.sub(r'\D', '', k): r = HAND.get(q[0]) or EKEY.get(q[0])
            if r: return parts(r)
    return None
CACHE = {}
def place(addr):
    """the streets of the town that an address means: (names, near). names: the street itself, or the lane if it names one (none if
    the town's data do not know that one); near: the street with all its lanes"""
    if not addr: return frozenset(), frozenset()
    if addr in CACHE: return CACHE[addr]
    a = addr.translate(DIGITS)
    cand = [(m[2], m[1]) for m in re.finditer(r'(?:ซอย|ซ\.|ซ )\s*' + NUM + r'\s*(?:ถนน|ถ\.|ถ )?\s*' + WORD, a)]
    cand += [(m[1], m[2]) for m in re.finditer(r'(?:ถนน|ถ\.|ถ )?\s*' + WORD + r'\s*(?:ซอย|ซ\.|ซ )\s*' + NUM, a)]
    cand += [(m[1], '') for m in re.finditer(r'(?:ถนน|ถ\.|ถ )\s*' + WORD, a)]
    cand += [(m[1], 'ซอย') for m in re.finditer(r'(?:ซอย|ซ\.)\s*' + WORD, a)]
    if not cand: cand = [(t, '') for t in re.findall(r'(?:^|[\d/\-,\s])([฀-๿]{5,}(?:\s*\d+(?![\d/]))?)', a)]
    found = []
    for t, lane in cand:
        k = base_of(t)
        if k: found.append((k, lane))
    if not found:
        m = re.search(r'\bsoi\.?\s*' + NUM, a, re.I)
        k = english(re.sub(r'\bsoi\.?\s*\d+(?:/\d+)?(?![\d/])', ' ', a, flags=re.I))
        if k: found = [(k[0], k[1] or (m[1] if m else ''))]
    names, near = set(), set()
    for k, lane in sorted(found, key=lambda q: q[1] in ('', 'ซอย')): # (the one that names a lane knows best)
        near = {n for (b, l), v in LANES.items() if b == k for n in v}
        q = LANES.get((k, '' if lane == 'ซอย' else lane))
        if q:
            # (ถนนธรรมนูญวิถี and ซอยธรรมนูญวิถี are two: the one it says)
            lanes = {n for n in q if n.startswith('ซอย')}
            names = (lanes or q) if lane == 'ซอย' else (q - lanes or q) if not lane else q
            break
        break
    CACHE[addr] = frozenset(names), frozenset(near)
    return CACHE[addr]
LINES = collections.defaultdict(list)
for r, n in zip(plan['roads'], plan['roadNames']):
    if n: LINES[n] += [(a[0], a[1], b[0], b[1]) for a, b in zip(r, r[1:])]
LINES = {n: np.array(v, float) for n, v in LINES.items()}
def away(names, x, z):
    # how far a spot is from the nearest of these streets
    best = 1e9
    for n in names:
        a = LINES.get(n)
        if a is None: continue
        dx, dz = a[:, 2] - a[:, 0], a[:, 3] - a[:, 1]
        t = np.clip(((x - a[:, 0]) * dx + (z - a[:, 1]) * dz) / (dx * dx + dz * dz + 1e-12), 0, 1)
        best = min(best, float(np.hypot(a[:, 0] + dx * t - x, a[:, 1] + dz * t - z).min()))
    return best
def street(addr):
    names, _ = place(addr)
    return sorted(names)[0] if names else None
if __name__ == '__main__':
    M = json.load(open(os.environ['HATYAI_WORK'] + '/merged.json'))
    print(len(NAMES), len(EKEY), [k for k, v in HAND.items() if not v])
    c, miss = collections.Counter(), collections.Counter()
    for r in M:
        if not r['a']: c['no address'] += 1; continue
        s, near = place(r['a'])
        c['found' if s else 'a lane nobody knows' if near else 'not found'] += 1
        if not s and not near: miss[re.sub(r'^[\d/\-, ]+', '', r['a'])[:46]] += 1
    print(c); print('; '.join(f'{k} {v}' for k, v in miss.most_common(110)))
