"""The English line of the street-name signs.

Real signs in Hat Yai carry the Thai name and below it the name in capitals. english() finds it for every street of
the plan: from name:en in OpenStreetMap, or from the romanised name of a street that OSM names only that way. A soi
without one gets it from its main street. A street with neither keeps a sign in Thai only.

    python3 street_signs.py ../../output/hatyai-plan.json      (adds or renews `roadEnglish` in the plan)
"""
import collections, json, os, re, sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from road_names import BASE, th_name  # noqa: E402

# one spelling per street, so that the signs of a street and of its sois agree. Where the map has several, or none:
# as painted on a real sign (KartaView photo 10070169: "ศรีภูวนารถ ซอย ๑๖/๑ / SRIPUWANART SOI 16/1"), or the usual one
SPELL = {
    'ศรีภูวนารถ': 'SRIPUWANART', 'นิพัทธ์อุทิศ': 'NIPHAT UTHIT', 'นิพัทธ์สงเคราะห์': 'NIPHAT SONGKHRO',
    'เพชรเกษม': 'PHETKASEM', 'รัถการ': 'RATTAKARN', 'ราษฎร์อุทิศ': 'RAJUTHIT', 'คลองเรียน': 'KLONGRIAN',
    'ฉัยยากุลอุทิศ': 'CHAIYAKUL UTHIT', 'ทุ่งรี-โคกวัด': 'THUNGREE-KHOKWAT', 'ปุณณกัณฑ์-ทุ่งโดน': 'POONNAKAN-THUNGDONE',
    'หน้าสถานี': 'NA SATHANI', 'จุติอนุสรณ์': 'JUTI ANUSORN', 'คลองแห-คูเต่า': 'KHLONGHAE-KHUTAO', 'โชคสมาน': 'CHOKESAMAN',
    'เลียบคลอง ร.5': 'LIAPKLONG R.5', 'เลียบคลอง ร.6': 'LIAPKLONG R.6', 'ทุ่งโดน': 'THUNGDONE', 'ชีอุทิศ': 'CHI UTHIT',
    'เทพสงเคราะห์': 'THEP SONGKHRO', 'คลองเตย-คลองเปล': 'KLONGTOEI-KLONGPLEA', 'หอมนวล': 'HOMNUAN', 'กาญจนวนิช': 'KANCHANAWANIT',
}
NUM = r'\d[\d/]*'


def parts(thai):
    """'ถนนนิพัทธ์สงเคราะห์ 1 ซอย 2' -> (street, its number, its soi); 'ซอย 8 ราษฎร์ยินดี' too. Last: is it a street itself?"""
    m = re.match(rf'^ซอย ?({NUM}) ?(?:ถนน ?)?([^\d]+?)(?: ({NUM}))?$', thai)
    if m:
        return m.group(2).strip(), m.group(3), m.group(1), False
    m = re.match(rf'^(ถนน ?|ซอย ?|)(.+?)(?: ({NUM}))?(?: ซอย ?({NUM})?/?)?$', thai)
    return m.group(2).strip(), m.group(3), m.group(4), m.group(1).startswith('ถนน')


def tidy(s):
    """'Thanon Niphat Uthit 2' -> 'NIPHAT UTHIT', 'Tiparat Road Soi 4' -> 'TIPARAT'"""
    s = re.sub(r'\(.*?\)', ' ', s)
    s = re.sub(r'\b(thanon|tanon|thanong|thanoon|road|roafd|rd|soi|nsoi)\b\.?', ' ', s, flags=re.I)
    s = re.sub(rf'(?<![A-Za-z.]){NUM}(?![A-Za-z])', ' ', s)
    return re.sub(r'\s+', ' ', s).strip(' -,').upper()


def english(names, osm):
    found = collections.defaultdict(collections.Counter)
    for e in osm['elements']:
        t = e.get('tags', {})
        if 'highway' not in t or not t.get('name'):
            continue
        thai = th_name(t['name'])
        roman = t.get('name:en') or (t['name'] if not re.search(r'[\u0e00-\u0e7f]', t['name']) else '')
        if thai and roman and not re.search(r'[\u0e00-\u0e7f]', roman) and tidy(roman):
            found[parts(thai)[0]][tidy(roman)] += 1
    spell = {k: max(v.items(), key=lambda q: (q[1], q[0]))[0] for k, v in found.items()}
    for key, thai in BASE.items():
        spell.setdefault(thai, key.upper())
    spell.update(SPELL)
    out = {}
    for name in sorted(set(filter(None, names))):
        base, number, soi, street = parts(name)
        s = spell.get(base)
        if not s:
            continue
        if number:
            s += ' ' + number
        if soi:
            s += ' SOI ' + soi
        elif name.startswith('ซอย'):
            s = 'SOI ' + s
        elif street:
            s += ' RD.'
        out[name] = s
    return out


if __name__ == '__main__':
    path = sys.argv[1]
    plan = json.load(open(path))
    osm = json.load(open(os.path.join(HERE, 'hatyai-osm.json')))
    plan['roadEnglish'] = english(plan['roadNames'], osm)
    json.dump(plan, open(path, 'w'), ensure_ascii=False, separators=(',', ':'))
    total = len({n for n in plan['roadNames'] if n})
    print(len(plan['roadEnglish']), 'of', total, 'street names have an English line')
