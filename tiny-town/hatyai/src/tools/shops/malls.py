# the shops inside the shopping centres. In the lists their pins lie somewhere in the building or beside it, and without this they
# would end up on the houses round it. They belong on the walls of their own centre, or nowhere
import re, math
BIGC, CENTRAL = r'บิ๊ก ?ซี|บิกซี|big ?c\b|bigc', r'เซ็นทรัล|เซนทรัล|เซ็ลทรัล|เซ็นทรัส|central'
# the words in a name or an address, the number of its address, where it is, how far its pins stray, and the houses whose walls
# carry the boards (none: it is closed, or its front is made by hand from end to end). shut, only: the part of the front, in metres
# from the middle of the hand-made piece (x, z, a), that its porch hides, or that is left free. most: how many of its shops
# show their boards outside, next to those that OpenStreetMap knows; near: how far from it a shop of a chain is taken for one of them
MALLS = [
    dict(name='ไดอาน่า', words=r'ไดอาน่า|ไดอาน้า|diana', number=r'55/3.{0,14}(?:ศรีภูวนา|srip)', at=(-32.3, 53.4), far=1.9, homes=[(-32.3, 53.4)], shut=(-32.34, 52.705, 3.1052, -37, -13), most=9),
    dict(name='โรบินสัน', words=r'โรบินสัน|robinson', number=r'^(?:เลขที่ )?9\b.{0,12}(?:ธรรมนูญ|tha?m|thum)', at=(-57.1, 38.9), far=2, homes=[(-57.0, 38.5), (-56.9, 39.9)], most=5),
    dict(name='บิ๊กซี เอ็กซ์ตร้า', words=BIGC, number=r'\b67[678]\b.{0,14}(?:เพชร|ph?et)', at=(-13.8, -4.9), far=3.6, homes=[]),
    dict(name='บิ๊กซี คลองแห', words=BIGC, number=None, at=(-60.1, -53.35), far=3.6, homes=[]),
    dict(name='โลตัส', words=r'โลตั[สล]|lotus', number=r'\b1142\b', at=(2.9, 28.7), far=3.4, homes=[(2.9, 28.7)], only=(4.9, 28.38, 1.543, -46, -16), most=5),
    dict(name='แม็คโคร', words=r'แม็คโคร|แมคโคร|แม๊คโคร|makro|marko', number=None, at=(-5.3, 76.6), far=3, homes=[(-5.3, 76.6)], most=1),
    dict(name='เซ็นทรัลเฟสติวัล', words=CENTRAL, number=r'\b15(?:18|20)\b', at=(-20, 69.3), far=6, homes=[], near=1.2),
    dict(name='เซ็นทรัล เสน่หานุสรณ์', words=CENTRAL, number=None, at=(-51.4, 32.8), far=1.6, homes=[]), # (closed in 2020)
    dict(name='โอเดียน', words=r'โอเดียน|ode[ao]n', number=r'\b79/7\b', at=(-51.4, 35.6), far=1.3, homes=[]),
    dict(name='ลีการ์เด้นส์ พลาซ่า', words=r'lee ?gardens? ?plaza|ลีการ์เด้?นส?์? ?พลาซ่า', number=None, at=(-50.0, 32.2), far=1.3, homes=[]),
]
# beside it, behind it, across the road from it: a neighbour, no tenant
BESIDE = r'(?:โซน|อยู่|ซอย)?\s*(?:หลัง|ข้าง|ตรงข้าม|ตรง|หน้า|ใกล้|แยก|ติด|ก่อนถึง|เยื้อง|ทางเข้า|ทางไป|ประตู|ริม|opposite|near|behind|next to|beside|in front of)\s*(?:กับ|ของ|ๆ)?\s*(?:ห้าง(?:สรรพสินค้า)?|ศูนย์การค้า|ตลาด)?\s*'
# names of their own that only sound like one
OWN = re.compile(r'mini ?big ?c|big ?c ?mini|มินิ ?บิ๊กซี|บิ๊กซี ?มินิ|express|เอ็กซ?์? ?เพ[รล]ส|เอกซ์ ?เพ[รล]ส|go ?fresh|โก ?เฟรช|เซ็นทรัล ?แลบ|central ?lab|เซนทรัลคลินิก|central medical|เซ็นทรัลเคมี|^ไดอาน่าเนล', re.I)
ALL = '(?:' + '|'.join(dict.fromkeys(m['words'] for m in MALLS)) + ')'
AFTER = r"(?:\s*(?:'s\b|store|เอ็กซ?์? ?ตร้า|เอ็กตร้า|extra|เฟสติวัล|เฟสติวอล|เฟส|เฟช|fest\w*|feat\w*|department store|คลองแห|k?h?long ?[hk]ae|คอมเพล็กซ์|complex|ซีนีเพล็กซ?์?|พลาซ่า|plaza|ม\.? ?อ\.?|หน้า ?ม\.?อ?\.?|ม\b|psu|หาดใหญ่ ?\d?|hat ?yai ?\d?|had ?yai ?\d?|\d\b|ชั้น.*|city))*"
NOTE = re.compile(r'[\s\-–@(,\']*' + BESIDE + ALL + AFTER + r'\s*\)?\s*$', re.I)
TAIL = re.compile(r"[\s\-–@(,']*(?:สาขา|at\b|ที่|ใน|ณ)?\s*(?:ห้าง(?:สรรพสินค้า)?|ศูนย์การค้า)?\s*(?:เทสโก้ ?|tesco ?)?" + ALL + AFTER + r'\s*\)?\s*$', re.I)
def free(m, b):
    # may this bay [x, z, nx, nz …] of the centre carry a board?
    for key, want in (('shut', False), ('only', True)):
        if key not in m: continue
        x, z, a, u0, u1 = m[key]
        c, s = math.cos(a), math.sin(a)
        u = ((b[0] - x) * c - (b[1] - z) * s) * 41.667
        front = b[2] * s + b[3] * c > 0.8
        if want and not (front and u0 < u < u1) or not want and front and u0 < u < u1: return False
    return True
def mall(raw, addr, kind, x, z):
    """which shopping centre a shop is in: its place in MALLS; None: in none of them; -1: in one that is not here, or only its name"""
    if OWN.search(raw): return None
    text = raw + ' | ' + addr
    best = None; said = False
    for i, m in enumerate(MALLS):
        w = '(?:' + m['words'] + ')'
        named = re.search(w, raw, re.I) or re.search(w, addr, re.I)
        if named and re.search(BESIDE + w, text, re.I): return None
        number = m['number'] and re.search(m['number'], addr, re.I)
        if named and kind in ('hotel', 'hostel', 'apart') and not number: continue
        if not (named or number): continue
        said = said or bool(named)
        d = math.hypot(x - m['at'][0], z - m['at'][1])
        if d < m['far'] and (best is None or d < best[0]): best = (d, i)
    if best: return best[1]
    return -1 if said else None
# upstairs, in the basement, at the back of the hall: nothing of it is seen from the street
UP = re.compile(r'ชั้น ?(?:ที่ ?)?(?:[2-9B]|ใต้ดิน)|\b[2-9](?:nd|rd|th|st)? ?(?:fl|floor)\b|\b(?:L|F|FL\.?|fl\.?) ?[2-9]\b|\bB ?(?:fl|floor)\b|floor [2-9]|ศูนย์อาหาร|food ?(?:court|center)|ล็อ[กค]', re.I)
# the chains that open in shopping centres: one of these a few steps from a centre is inside it
CHAINS = re.compile(r"swensen|เซนเซ่น|เซเว่นเซ็น|สเว่นเซ|\bs ?& ?p\b|เอสแอนด์พี|\bmk\b|เอ็มเค|\bkfc\b|เคเอฟซี|pizza (?:hut|company)|พิซซ่า ?(?:ฮัท|คอมปะนี)|watson|วัตสัน|\bboots\b|บู๊ทส์|se-?ed\b|ซีเอ็ด|\bb2s\b|power ?buy|เพาเวอร์ ?บาย|super ?sports|mister ?donut|มิสเตอร์ ?โดนัท|auntie|อานตี้|dairy queen|แดรี่|yayoi|ยาโยอิ|fuji|ฟูจิ|oishi|โออิชิ|shabushi|ชาบูชิ|sizzler|ซิซซ์|santa ?fe|ซานตา ?เฟ|mr\.? ?d\.?i\.?y|miniso|uniqlo|h&m|lacoste|levi|north face|charles & keith|jelly bunny|sabina|lyn around|body shop|shu uemura|lanc[oô]me|estee|etude|อีทูดี้|fitness first|samsung|ซัมซุง|banana|บานาน่า|3bb|beauty ?buffet|บิวตี้ ?บุฟ|manchester|bj jeans|wrangler|3brothers|macaron|laun sanae|sport ?world|นิติพล|\bais\b|\bdtac\b|ดีแทค|ดีแท็ค|\btrue\b|ชาวดอย|kid's village|major cineplex", re.I)
