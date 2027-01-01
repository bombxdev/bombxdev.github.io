# proof.py: signs of life. Everything that says "this shop was there on that day", out of five sources, into one list:
#   [names, x, z, day 'YYYY-MM-DD', closed, where from, what it is]
# python3 -I is not used here on purpose (the step reads only the JSON files named below, from the folder HATYAI_NOW):
#   osm/named.json       every named thing in and around the town as OpenStreetMap has it today, with the day of its last edit
#   fsq/hatyai_wide.json Foursquare OS Places (day of the last confirmation, day it closed)
#   atp/hatyai.json      All the Places: the chains' own lists of their branches, December 2026
#   atp/world_here.json  the same for the chains that list all the world
#   web/hotels/here.json the hotels one can book today: name, street, year, newest guest
import json, os, sys, re, math, collections, difflib
NOW = os.environ['HATYAI_NOW'].rstrip('/') + '/'
def X(lat, lng): return (lng - 100.4905) * 2651.66, (7.018 - lat) * 2653.776
WORDS = ('โรงแรม', 'ธนาคาร', 'ร้านอาหาร', 'ร้าน', 'บริษัท', 'จำกัด', 'บจก', 'หจก', 'สาขา', 'หาดใหญ่', 'hatyai', 'hadyai', 'haatyai', 'hotel', 'restaurant', 'bank', 'the')
def norm(s):
    s = re.sub(r'[\s\-–—_.,()\[\]&\'’"“”/|+:@!?#*•·​]+', '', (s or '').lower())
    for w in WORDS: s = s.replace(w, '')
    return s
def grams(s): return {s[i:i + 2] for i in range(len(s) - 1)} or {s}
def like(a, b):
    # a, b: (norm, grams). The pairs of letters tell most of them apart at once, the slow comparison is for the rest
    if not a[0] or not b[0]: return 0
    if a[0] == b[0]: return 1
    n = len(a[1] & b[1])
    if n * 2 < 0.55 * (len(a[1]) + len(b[1])) and not (min(len(a[0]), len(b[0])) >= 5 and (a[0] in b[0] or b[0] in a[0])): return 0
    if min(len(a[0]), len(b[0])) >= 5 and (a[0] in b[0] or b[0] in a[0]): return 0.92
    return difflib.SequenceMatcher(None, a[0], b[0]).ratio()
def both(s):
    # a name in two scripts in one field: "โรงแรมทองมณี(Thongmanee Hotel)"
    th = ' '.join(re.findall(r'[฀-๿][฀-๿0-9 ]*', s)).strip(); en = ' '.join(re.findall(r"[A-Za-z0-9][A-Za-z0-9 '&.\-]*", s)).strip()
    return [s] + [t for t in (th, en) if len(t) > 2]
def read(name): return json.load(open(NOW + name))
def proofs():
    out = []
    E = read('osm/named.json')['elements']
    often = collections.Counter(e['changeset'] for e in E)
    for e in E:
        t = e['tags']; c = e.get('center', e)
        if 'lat' not in c: continue
        names = [t[k] for k in ('name', 'name:th', 'name:en', 'alt_name', 'official_name', 'brand', 'brand:th', 'brand:en') if k in t]
        # an edit that went over many things at once put tags right and says nothing about the shops; a thing that is new does
        sure = e['version'] == 1 or often[e['changeset']] < 4
        what = t.get('amenity') or t.get('shop') or t.get('tourism') or t.get('building') or ''
        out.append([names, *X(c['lat'], c['lon']), e['timestamp'][:10] if sure else min(e['timestamp'][:10], '2021-01-01'), None, 'osm', what])
    for r in read('fsq/hatyai_wide.json'):
        names = both(r['name']) + [re.sub(r'\([^)]*\)', '', r['name'])]
        out.append([names, *X(r['latitude'], r['longitude']), r['date_refreshed'] or r['date_created'] or '2012-01-01', r['date_closed'], 'fsq', (r['fsq_category_labels'] or [''])[0].split(' > ')[-1]])
    for r in read('atp/hatyai.json') + read('atp/world_here.json'):
        out.append([[v for v in (r['name'], r['branch'], r.get('brand')) if v], r['x'], r['z'], '2026-12-26', None, 'atp:' + r['src'], ''])
    for r in read('web/hotels/here.json'):
        out.append([both(r['name']), r['x'], r['z'], max([d for d in r['reviews'] if d <= '2027-01-01'] + ['2026-06-01']), None, 'hotels', 'hotel'])
    return out
class Near:
    def __init__(self, rows, size=3):
        self.size = size; self.cells = collections.defaultdict(list)
        for r in rows:
            self.cells[(math.floor(r[1] / size), math.floor(r[2] / size))].append((r, [(s, grams(s)) for s in {norm(n) for n in r[0]} if s]))
    def best(self, names, x, z, reach, least=0.78, only=None):
        # the newest sign of life among the things close by that carry the name
        mine = [(s, grams(s)) for s in {norm(n) for n in names} if s]; out = []
        k = math.ceil(reach / self.size)
        i, j = math.floor(x / self.size), math.floor(z / self.size)
        for a in range(i - k, i + k + 1):
            for b in range(j - k, j + k + 1):
                for r, theirs in self.cells.get((a, b), ()):
                    if only and not only(r): continue
                    d = math.hypot(r[1] - x, r[2] - z)
                    if d > reach: continue
                    s = max((like(p, q) for p in mine for q in theirs), default=0)
                    if s >= least: out.append((s, d, r))
        return out
if __name__ == '__main__':
    P = proofs(); print(len(P), collections.Counter(p[5].split(':')[0] for p in P))
