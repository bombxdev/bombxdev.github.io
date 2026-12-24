#!/usr/bin/env python3
"""Name boards for the shops along the streets: real names of real shops, from OpenStreetMap.

  python3 shop_boards.py compact <overpass-answer.json> hatyai-shops.json   # keep what is needed of an answer to QUERY
  python3 shop_boards.py plan ../../output/hatyai-plan.json                 # write the boards into a plan

hatyai-shops.json: (c) OpenStreetMap contributors, ODbL. A board is [name, kind, x, z]; the page hangs it on the front
nearest to it (src/assets/frontage.js). Offices, schools, temples and the like have no shop front and are left out.
"""
import json
import os
import sys

QUERY = '''[out:json][timeout:120];(nwr["shop"]["name"]({b});nwr["amenity"]["name"]({b});nwr["tourism"]["name"]({b});
nwr["craft"]["name"]({b});nwr["healthcare"]["name"]({b});nwr["office"]["name"]({b});nwr["leisure"]["name"]({b}););out center tags;'''

# kinds of shop front, and the OpenStreetMap values each one covers
KINDS = {
    'bank': 'bank bureau_de_change',
    'gold': 'jewelry',
    'food': 'restaurant fast_food food_court pub bar',
    'cafe': 'cafe coffee bakery confectionery ice_cream beverages tea',
    'drug': 'pharmacy chemist',
    'clinic': 'doctors clinic dentist optician veterinary',
    'hotel': 'hotel hostel guest_house apartment chalet motel',
    'store': 'supermarket mall department_store convenience',
    'tour': 'travel_agency travel_agent',
    'motor': 'motorcycle car bicycle car_repair car_parts motorcycle_repair',
    'phone': 'mobile_phone computer electronics telecommunication',
    'beauty': 'hairdresser beauty massage cosmetics',
    'home': 'hardware doityourself paint furniture interior_decoration houseware laundry electrical',
    'post': 'post_office',
    'shop': 'clothes copyshop books stationery gift pet art kiosk shoes fabric toys sports photo variety_store trade general',
}
KIND = {v: k for k, vs in KINDS.items() for v in vs.split()}
# one Thai name per bank, however it was written down
BANKS = {
    'กรุงไทย': ['krungthai'], 'กสิกรไทย': ['kbank', 'kasikorn'], 'กรุงศรีอยุธยา': ['krungsri', 'ayudhya'], 'ทหารไทย': ['tmb', 'thai military'],
    'ธนชาต': ['thanachart'], 'ออมสิน': ['omsin', 'gsb'], 'อิสลามแห่งประเทศไทย': ['islamic'], 'เกียรตินาคิน': ['kiatnakin'],
    'ยูโอบี': ['uob'], 'ไทยพาณิชย์': ['scb', 'siam commercial'], 'กรุงเทพ': ['bangkok bank'],
}
THAI = {'7-Eleven': '7-ELEVEN', 'เซเว่น': '7-ELEVEN', 'Pharmacy': 'ร้านขายยา', 'Starbucks': 'สตาร์บัคส์', 'Cafe Amazon': 'คาเฟ่ อเมซอน',
        "McDonald's": 'แมคโดนัลด์', "Mc Donald's drive thru": 'แมคโดนัลด์', 'watsons': 'วัตสัน', 'Big C': 'บิ๊กซี', 'Tops market': 'ท็อปส์',
        'Thailand Post': 'ไปรษณีย์ไทย', 'Santisuk Market': 'ตลาดสันติสุข'}
# remarks and descriptions that somebody entered as a name
NOT_NAMES = {'open from 5 p.m.', 'cook shop', 'Cooking Shop', 'wet market', 'Moto-Taxi', 'ETC', 'Tours', 'Kindergarden', 'Canteen',
             'garden market', 'Plants', 'Construction Products', 'Paving Tiles', 'Regency', 'Josh place 5th floor', 'dot', 'Thai li, food',
             'หอ 1', 'หอ 2', 'หอ 5', 'หอ 6', 'สวนสำราญ', 'copy shop', 'vegetables & fruits', 'เรือนรับรอง', '3 K', 'Kin', 'The DEMO',
             'Mamat bundle toy mahal songkhla nite market', 'Beef Noodle Shop', 'Vegetarian Food', 'Tom Yam Noodle Soup', 'Seafood'}


def compact(src, dst):
    out = []
    for e in json.load(open(src))['elements']:
        t = e.get('tags', {})
        at = e.get('center') or e
        kind = KIND.get(t.get('shop')) or KIND.get(t.get('amenity')) or KIND.get(t.get('tourism')) or KIND.get(t.get('healthcare')) \
            or KIND.get(t.get('office')) or ('shop' if t.get('shop') or t.get('craft') else None)
        name = ' '.join((t.get('name:th') or t.get('name') or '').replace('\u200b', '').split())
        if not kind or not name or name in NOT_NAMES or 'lat' not in at:
            continue
        low = name.lower()
        if kind == 'bank':
            for thai, others in BANKS.items():
                if thai in name or any(o in low for o in others):
                    name = 'ธนาคาร' + thai
                    break
        if '7-eleven' in low or 'เซเว่น' in name or '7-eleven' in t.get('brand', '').lower():
            kind, name = 'seven', '7-ELEVEN'
        name = THAI.get(name, name)
        out.append({'name': name, 'kind': kind, 'at': [round(at['lon'], 6), round(at['lat'], 6)]})
    out.sort(key=lambda q: (q['kind'], q['name'], q['at']))
    with open(dst, 'w') as f:
        f.write('{"source":"(c) OpenStreetMap contributors, ODbL 1.0","shops":[\n' + ',\n'.join(json.dumps(q, ensure_ascii=False) for q in out) + '\n]}\n')
    return out


def boards(size, src=None):
    from osm_to_plan import proj
    data = json.load(open(src or os.path.join(os.path.dirname(os.path.abspath(__file__)), 'hatyai-shops.json')))
    out, seen = [], []
    for q in data['shops']:
        x, z = proj(*q['at'])
        if abs(x) > size[0] / 2 - 0.3 or abs(z) > size[1] / 2 - 0.3:
            continue
        # the same shop entered twice (as a point and as an outline)
        if any(n == q['name'] and (x - u) ** 2 + (z - v) ** 2 < 0.8 ** 2 for n, u, v in seen):
            continue
        seen.append((q['name'], x, z))
        out.append([q['name'], q['kind'], round(x, 2), round(z, 2)])
    return out


if __name__ == '__main__':
    if len(sys.argv) == 4 and sys.argv[1] == 'compact':
        print(len(compact(sys.argv[2], sys.argv[3])), 'shops')
    elif len(sys.argv) == 3 and sys.argv[1] == 'plan':
        plan = json.load(open(sys.argv[2]))
        plan['boards'] = boards(plan['size'])
        with open(sys.argv[2], 'w') as f:
            json.dump(plan, f, ensure_ascii=False, separators=(',', ':'))
        print(len(plan['boards']), 'boards')
    else:
        sys.exit(__doc__)
