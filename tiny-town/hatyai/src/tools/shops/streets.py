# which of the town's streets does an address mean?
import json, os, re, difflib, collections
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
 'supasarnrangsan': 'ถนนศุภสารรังสรรค์', 'supasanrangsan': 'ถนนศุภสารรังสรรค์', 'supasarnrangson': 'ถนนศุภสารรังสรรค์', 'supasarn': 'ถนนศุภสารรังสรรค์', 'prajatipat': 'ถนนประชาธิปัตย์', 'tumnunviti': 'ถนนธรรมนูญวิถี', 'tammanunviti': 'ถนนธรรมนูญวิถี', 'tamnunviti': 'ถนนธรรมนูญวิถี', 'tumnonviti': 'ถนนธรรมนูญวิถี', 'tumnunvitee': 'ถนนธรรมนูญวิถี', 'sangsri': 'ถนนแสงศรี', 'sangsi': 'ถนนแสงศรี', 'petkasem': 'ถนนเพชรเกษม', 'petjkasem': 'ถนนเพชรเกษม', 'petcasem': 'ถนนเพชรเกษม', 'sangjan': 'ถนนแสงจันทร์', 'jutianusorn': 'ถนนจุติอนุสรณ์', 'jutianuson': 'ถนนจุติอนุสรณ์', 'jutianusarn': 'ถนนจุติอนุสรณ์', 'juitianusorn': 'ถนนจุติอนุสรณ์', 'sanehanusorn': 'ถนนเสน่หานุสรณ์', 'sanehanusarn': 'ถนนเสน่หานุสรณ์', 'sanahanusorn': 'ถนนเสน่หานุสรณ์', 'sanehanuson': 'ถนนเสน่หานุสรณ์', 'sripuvanart': 'ถนนศรีภูวนารถ', 'sripuvanat': 'ถนนศรีภูวนารถ', 'sipuvanat': 'ถนนศรีภูวนารถ', 'jaiyakulutit': 'ถนนฉัยยากุล', 'jaiyakul': 'ถนนฉัยยากุล', 'montri1': 'ถนนมนตรี 1', 'montri2': 'ถนนมนตรี 2', 'padungpakdi': 'ถนนผดุงภักดี', 'padungpukdi': 'ถนนผดุงภักดี', 'pratanutit': 'ถนนประธานอุทิศ', 'duangjan': 'ถนนดวงจันทร์', 'ratakarn': 'ถนนรัถการ', 'ratakan': 'ถนนรัถการ', 'kimpradit': 'ถนนกิมประดิษฐ์', 'sripadungviti': 'ถนนศรีผดุงวิถี', 'tanratanakorn': 'ถนนตันรัตนากร', 'prajarom': 'ถนนประชารมย์', 'homhaun': 'ถนนหอมหวล', 'homhual': 'ถนนหอมหวล', 'janivet': 'ถนนจันทร์นิเวศน์', 'niputpakdi': 'ถนนนิพัทธ์ภักดี', 'nipatpakdi': 'ถนนนิพัทธ์ภักดี', 'rajutit': 'ถนนราษฎร์อุทิศ', 'ratutit': 'ถนนราษฎร์อุทิศ', 'ratjautit': 'ถนนราษฎร์อุทิศ', 'rajyindi': 'ถนนราษฎร์ยินดี', 'ratyindi': 'ถนนราษฎร์ยินดี', 'kanjanavanij': 'ถนนกาญจนวณิชย์', 'karnjanavanij': 'ถนนกาญจนวณิชย์', 'kanjanavanit': 'ถนนกาญจนวณิชย์', 'kanjanavanis': 'ถนนกาญจนวณิชย์', 'tungsao2': 'ถนนทุ่งเสา 2', 'jiutit': 'ถนนชีอุทิศ', 'niyomrat': 'ถนนนิยมรัฐ', 'niyomrut': 'ถนนนิยมรัฐ', 'prajarak': 'ถนนประชารักษ์', 'manatrudi': 'ถนนมนัสฤดี', 'lopburiramet': 'ถนนลพบุรีราเมศวร์', 'lopburiramas': 'ถนนลพบุรีราเมศวร์', 'satjakul': 'ถนนสัจจกุล', 'sajjakul': 'ถนนสัจจกุล', 'polpijai': 'ถนนพลพิชัย', 'polpijay': 'ถนนพลพิชัย', 'samjai': 'ถนนสามชัย', 'jotivityakul3': 'ถนนโชติวิทยะกุล 3', 'jotivitayakul3': 'ถนนโชติวิทยะกุล 3'}
def known(n):
    # the name as the town's data write it
    k = th(n)
    return KEY.get(k)
HAND = {k: known(v) for k, v in HAND.items()}
CACHE = {}
def street(addr):
    if not addr: return None
    if addr in CACHE: return CACHE[addr]
    r = None
    a = addr
    m = re.findall(r'(?:ถนน|ถ\.|ถ )\s*([฀-๿]+(?:\s*\d+(?!/))?)', a)
    cand = [th(t) for t in m]
    if not cand:
        cand = [th(t) for t in re.findall(r'(?:^|[\d/\-,\s])([฀-๿]{5,}(?:\s*\d+(?!/))?)', a)]
    for t in cand:
        base = re.sub(r'\d+$', '', t)
        for k in (t, base):
            if k in KEY: r = KEY[k]; break
        if r: break
        q = difflib.get_close_matches(t, KEY, 1, 0.84)
        if q and re.sub(r'\D', '', q[0]) == re.sub(r'\D', '', t): r = KEY[q[0]]; break
    if not r:
        for part in re.split(r',|\bsub-?district\b|\bt\.', a, flags=re.I):
            part = re.sub(r'^\s*[\d/\-–,\s]+', '', part)
            for t in re.findall(r'([A-Za-z][A-Za-z .\']{4,}(?:\s*\d)?)', part):
                k = en(t)
                if len(k) < 5 or re.search('hatyai|hadyai|songk|tailand|kohong|kuanlang|klonghae|kohhong|moo', k): continue
                r = HAND.get(k) or EKEY.get(k) or HAND.get(re.sub(r'\d$', '', k)) or EKEY.get(re.sub(r'\d$', '', k))
                if not r:
                    q = difflib.get_close_matches(k, list(HAND) + list(EKEY), 1, 0.86)
                    if q and re.sub(r'\D', '', q[0]) == re.sub(r'\D', '', k): r = HAND.get(q[0]) or EKEY.get(q[0])
                if r: break
            if r: break
    CACHE[addr] = r
    return r
if __name__ == '__main__':
    M = json.load(open(os.environ['HATYAI_WORK'] + '/merged.json'))
    print(len(NAMES), len(EKEY), [k for k, v in HAND.items() if not v])
    c, miss = collections.Counter(), collections.Counter()
    for r in M:
        if not r['a']: c['no address'] += 1; continue
        s = street(r['a'])
        c['found' if s else 'not found'] += 1
        if not s: miss[re.sub(r'^[\d/\-, ]+', '', r['a'])[:46]] += 1
    print(c); print('; '.join(f'{k} {v}' for k, v in miss.most_common(110)))
