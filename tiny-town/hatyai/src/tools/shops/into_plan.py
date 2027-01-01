# into_plan.py OUT: the shops into a copy of the plan: [name, kind, x, z, house, second line, bays, the name in Chinese]
import json, os, sys
S = os.environ['HATYAI_WORK'].rstrip('/') + '/'
plan = json.load(open(S + 'plan-houses.json'))
P = json.load(open(S + 'placed.json'))
rows = []
for p in P:
    second = p['s'] or ''
    zh = p['zh'] if p['zh'] and p['zh'] != second and p['zh'] != p['n'] else ''
    row = [p['n'], p['k'], round(p['px'], 3), round(p['pz'], 3), p['house'], second, len(p['bays'])]
    if zh: row.append(zh)
    rows.append(row)
# street by street, so that the list can be read
rows.sort(key=lambda r: (int(r[2] // 4), int(r[3] // 4), r[4]))
plan['boards'] = rows
# (and the names along the tops of the towers: heights/towers.py)
plan['signs'] = [q for q in plan['signs'] if q['kind'] != 'crown'] + json.load(open(S + 'towers.json'))
s = json.dumps(plan, ensure_ascii=False, separators=(',', ':'))
open(sys.argv[1], 'w').write(s)
print(len(plan['buildings']), 'houses', len(rows), 'shops', len(plan['signs']), 'signs')
