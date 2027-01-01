# from the raw list of places to shops with a name as it would stand on a board, a second line, a kind and a spot
import json, os, re, sys, math, unicodedata, collections
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kinds import BY_NAME, BY_CAT, settle
from streets import place, away
import malls
S = os.environ['HATYAI_WORK'].rstrip('/') + '/'
P = json.load(open(S + 'places.json'))
TH, EN, ZH = '\u0e00-\u0e7f', 'A-Za-zÀ-ÿ', '\u4e00-\u9fff'
def norm(s):
    s = unicodedata.normalize('NFC', s or '')
    s = ''.join(unicodedata.normalize('NFKC', c) if 0x1d400 <= ord(c) <= 0x1d7ff or 0xff01 <= ord(c) <= 0xff5e else c for c in s)
    s = s.replace('\u0e33\u0e49', '\u0e49\u0e33').replace('\u0e33\u0e48', '\u0e48\u0e33')
    s = re.sub('[\u200b-\u200f\ufeff\u2060\u00ad]', '', s)
    s = s.replace('\u0e4d\u0e32', '\u0e33').replace('เเ', 'แ').replace('ํ้า', '้ำ').replace('ํ่า', '่ำ')
    s = re.sub('\u0e4d([\u0e48-\u0e4b])\u0e32', '\\1\u0e33', s)
    s = re.sub('([\u0e48-\u0e4b])\u0e4d\u0e32', '\\1\u0e33', s)
    s = re.sub('([\u0e48-\u0e4b\u0e34-\u0e39])\\1+', '\\1', s)
    s = re.sub('^[\u0e31\u0e34-\u0e3a\u0e47-\u0e4e]+', '', s)
    out = ''
    for c in s:
        k = unicodedata.category(c)
        if k in ('So', 'Sk', 'Cs', 'Co', 'Cn', 'Cc', 'Cf') or c in '★☆♥♡❤️™®©^~*#="“”„`_\\{}[]<>':
            out += ' '
        else: out += c
    return re.sub(r'\s+', ' ', out).strip()
PHONE = re.compile(r'(โทร\.?|tel\.?|line|ไลน์|id|call)?\s*:?\s*(\+66|0)[\d][\d\- ]{6,12}\d', re.I)
TOWN = r'(?:สาขา)?\s*(?:อ\.|อำเภอ|เมือง|@|(?<![A-Za-z])(?:in|at|of)(?![A-Za-z])|จ\.|จังหวัด|ใน|ที่)?\s*(?:หาดใหญ่(?:ใน)?|hat ?-?yai|had ?-?yai|haadyai|hdy|สงขลา|songkhla|songkla|thailand|ประเทศไทย|ไทยแลนด์|south(?:ern)? thailand)'
TAIL = re.compile(r'(?<!นคร)(?:[\s,\-:/]*' + TOWN + r')+\s*$', re.I)
BRANCH = re.compile(r'(?:\s*[\-,(]?\s*(?:สาขา|branch\b)|(?:\s+|[\-,(]\s*)ส\.).*$', re.I)
PLACE_TAIL = re.compile(r'\s+(?:(?:หน้า|หลัง|ข้าง|ตรงข้าม|ใกล้|ตรง|ใน|หน้าซอย|ปากซอย|แยก|ซอย|ซ\.|ถนน|ถ\.|ม\.อ|ตลาด|ชั้น|อาคาร|ล็อก|ล็อค|แผง)[' + TH + r'\d].*|soi .*|near .*|opposite .*|floor .*)$', re.I)
SLOGAN = re.compile(r'\s*(?:เจ้าเก่า.*|เจ้าแรก.*|ของแท้.*|อร่อยสุดยอด.*|อร่อยที่สุด.*|ราคา(?:ถูก|ส่ง|พิเศษ|โรงงาน|กันเอง).*|บริการ(?:ส่ง|นอก|24).*|รับ(?:จัด|ทำ|ส่ง|ซื้อ|ซ่อม|ตัด|สร้าง|เหมา|ติด|ผลิต|พิมพ์|ออก|สอน|สมัคร).*|จำหน่าย.*|ศูนย์รวม.*|พร้อมส่ง.*|เปิด(?:ทุก|บริการ|24).*|โดย.*|(?<![A-Za-z])(?:by .*|official.*|since .*|est\.? ?\d.*)|24 ?(?:ชม|ชั่วโมง|hr|hours?).*)$', re.I)
CO = [(re.compile(r'บริษัท\s*(.+?)\s*(?:จำกัด|(?<=\s)จก\.?(?![ก-๙]))(?:\s*\(มหาชน\))?(.*)$'), r'บจก.\1'), (re.compile(r'(?:ห้างหุ้นส่วนจำกัด|ห้างหุ้นส่วนสามัญ|หจก\.?)\s*(.+)$'), r'หจก.\1'), (re.compile(r'\s*,?\s*co\.?,? ?,?\.? ?ltd\.?.*$', re.I), ' Co.,Ltd.')]
JUNK = re.compile(r'เบอร์(?:มงคล|สวย)|รับซื้อ|ขายบ้าน|บ้านมือสอง|ขายที่ดิน|ที่ดินเปล่า|ให้เช่า|ขายคอนโด|รับสมัคร|หางาน|แฟนคลับ|fan ?club|ชมรม|รุ่น ?\d|กลุ่ม|ออนไลน์|on-?line|พรีออเดอร์|pre-?order|ไลฟ์สด|\bfm ?\d|radio|วิทยุ|โครงการ|หมู่บ้าน|ทริป|อุทยาน|น้ำตก|ชายหาด|\bbeach\b|เกาะ(?!ยอ)|island|สนามบิน|airport|\bcity\b(?! ?(hotel|bar|cafe|optic|gym|fitness|inn|residence))|ข่าว|news|เพจ|\bpage\b|รีวิว|review|เที่ยวหาดใหญ่|กินไหน|พาเที่ยว|พากิน|แจก|หวย|บาคาร่า|slot|casino|สล็อต|แทงบอล|คนหาดใหญ่|ชาวหาดใหญ่|เสียชีวิต|ฟรีแลนซ์|freelance|ตัวแทน|เครือข่าย|ขายตรง|ประชาสัมพันธ์|ร้องเรียน|นักศึกษา|คณะ|สาขาวิชา|ภาควิชา|มหาวิทยาลัย|university|faculty|สำนักงาน(?!.*(ทนาย|บัญชี|กฎหมาย|ใหญ่))|กรม|กอง(?!ทัพ)|ด่าน|เทศบาล|อบต|ตำรวจ|police|โรงพยาบาล(?!สัตว์)|\bhospital\b|\bparking\b|ที่จอดรถ|ห้องน้ำ|toilet|ป้ายรถ|bus stop|ท่ารถ|สถานี(?!.*(ก๋วย|กาแฟ|ข้าว))|station|โกดัง|warehouse|\bfarm\b|ฟาร์ม(?!าซ|า)|condo|คอนโด|หมู่ที่|ศพ|งานแต่ง|\bevent|อีเวนท์|concert|คอนเสิร์ต|ประกวด|แข่งขัน|\bexpo\b|เอ็กซ์โป|festival|เทศกาล|วันเกิด|birthday|ปาร์ตี้|พรรค|เลือกตั้ง|นาย(?:ก|แบบ)|ครู(?!ภัณฑ์)|\bgate \d|terminal|ลานจอด|จุดชมวิว|view ?point|ทะเลสาบ|\blake\b|พิพิธภัณฑ์|museum|อนุสาวรีย์|\bpark\b(?! ?(hotel|inn))|สวนสาธารณะ|สวนหย่อม|สวนสัตว์|\bzoo\b|ปัตตานี|นราธิวาส|สตูล|พัทลุง|ตรัง|นครศรี|สุราษฎร์|ภูเก็ต|phuket|กระบี่|krabi|bangkok|กรุงเทพ(?!.*ธนาคาร)|ธนาคารโลหิต|มาเลเซีย(?!.*(อาหาร|ร้าน))|สะเดา|sadao|padang|ปาดัง|จะนะ|เทพา|สทิงพระ|ระโนด|รัตภูมิ|ควนเนียง|บางกล่ำ|นาทวี|samila|สมิหลา')
GENERIC = {'ร้าน', 'ร้านอาหาร', 'ร้านกาแฟ', 'กาแฟ', 'โรงแรม', 'hotel', 'cafe', 'coffee', 'shop', 'restaurant', 'ร้านขายของชำ', 'ตลาด', 'market', 'massage', 'นวด', 'spa', 'ร้านอร่อย', 'คลินิก', 'clinic', 'food', 'ก๋วยเตี๋ยว', 'ข้าวแกง', 'ร้านค้า', 'บ้าน', 'home', 'house', 'store', 'bar', 'fashion', 'beauty', 'ร้านเสริมสวย', 'ห้างทอง', 'ร้านทอง', 'ร้านขายยา', 'ร้านยา', 'pharmacy', 'ร้านก๋วยเตี๋ยว', 'อาหาร', 'ที่พัก', 'ห้องพัก', 'ธนาคาร', 'bank', 'the', 'old', 'my', 'ร้านนวด', 'ร้านตัดผม', 'office', 'ร้านข้าว', 'ร้านน้ำชา', 'street food', 'ร้านอาหารทะเล'}
def tidy(s):
    s = re.sub(r'\s+', ' ', s).strip(' .,-–—:;/|&+•·')
    s = re.sub(r'\(\s*\)', '', s)
    if s.count('(') != s.count(')'): s = s.replace('(', ' ').replace(')', ' ')
    return re.sub(r'\s+', ' ', s).strip(' .,-–—:;/|&+•·')
def letters(s, k=TH + EN + ZH): return len(re.findall('[' + k + ']', s))
def script(s):
    n = {'th': letters(s, TH), 'en': letters(s, EN), 'zh': letters(s, ZH) * 2}
    return max(n, key=n.get) if any(n.values()) else None
# words that say what is done there, or where it is, and are no name
TALK = re.compile(r'^(?:สำนักงานใหญ่|รับ|ซื้อ|ขาย|ซ่อม|ผ่อน|สอน|จำหน่าย|บริการ|ให้|หา|วิธี|ตัด(?!สูท)|พร้อม|ราคา|สาขา|ซอย|ซ\.|ถนน|ถ\.|แยก|สี่แยก|สามแยก|ตรงข้าม|หน้า|หลัง|ข้าง|ใกล้|ปากซอย|ชั้น|อาคาร|\d+ ?(?:ถนน|ถ\.|ซอย|หมู่|ม\.)|โทร|ติดต่อ|สนใจ|เปิด|มี|ที่|ใน|จาก|และ|หรือ|กับ|สำหรับ|ทำ(?!เนียบ)|จัด|ล้าง|เปลี่ยน|เรียน|เดิม|มหาชน|near|opposite|branch|by |at |in |the best|best |size|open|new |sale|we |your |my home)', re.I)
WHERE = re.compile(r'^(?:ร้าน)?(?:' + TOWN + r'|กิมหยง|ตลาดกิมหยง|สันติสุข|ลีการ์เด้น\S*|central ?\S*|เซ็นทรัล ?\S*|เฟสติวัล|robinson|โรบินสัน|โอเดียน|ไดอาน่า|diana|big ?c ?\S*|บิ๊กซี ?\S*|lotus\S*|โลตัส ?\S*|ฉื่อฉาง|clinic|คลินิก|shop|cafe|coffee|hotel|limited|ltd|co|จำกัด|noodle|massage|studio|academy|group|กรุ๊ป)$', re.I)
def cut(s):
    # what does not belong on a board: numbers to call, where it is, praise
    s = PHONE.sub(' ', s)
    t = s
    for r in (SLOGAN, PLACE_TAIL, BRANCH, TAIL):
        q = tidy(r.sub('', t))
        # a short name grown together with the town's keeps it: อีซูซุหาดใหญ่ is what the board says
        if r is TAIL and letters(q) <= 8 and re.search('[' + TH + ']หาดใหญ่$', t) and not re.search('\\sหาดใหญ่$', t): continue
        if letters(q) >= 3 and q.lower() not in GENERIC: t = q
    return tidy(t)
def split(name):
    parts = [p for p in re.split(r'\s*(?:\||•|::|\s:\s|\s[-–—]\s|–|—|\(|\)|/|,(?!\d{3})|\sl\s|\s:|:\s|\.\.+)\s*', name) if letters(p) >= 2]
    out = []
    for p in parts:
        # Thai and Latin in one: two names, if both are long enough to be one
        m = re.match('^([' + TH + r'\s\d.&\'’\-]+?)\s*((?:[' + EN + r'][' + EN + r'\s\d.&\'’\-+!]*))$', p) or re.match('^((?:[' + EN + r'][' + EN + r'\s\d.&\'’\-+!]*?))\s*([' + TH + r'][' + TH + r'\s\d.&\'’\-]*)$', p)
        z = re.match('^(.*?)\s*([' + ZH + ']{2,})\s*(.*)$', p)
        if m and letters(m[1]) >= 3 and letters(m[2]) >= 3 and cut(m[1]).lower() not in GENERIC and re.sub('^ร้าน', '', m[1].strip()): out += [m[1], m[2]]
        elif z and letters(z[1] + z[3]) >= 3: out += [z[1] + ' ' + z[3], z[2]]
        else: out.append(p)
    return [q for q in (cut(p) for p in out) if letters(q) >= 2 and not WHERE.match(q)]
def bare(s):
    s = re.sub(r'^@\s*', '', s); s = re.sub(r'^(?:' + TOWN + r')\s*[-–:]\s*', '', s, flags=re.I); s = re.sub(r'\s*@.*$', '', s)
    return s
def short(s):
    s = bare(s) or s
    for r, to in CO:
        s = r.sub(to, s)
    return tidy(s)
def title(s):
    # shouting and whispering both look better as a name
    if script(s) == 'en' and (s == s.lower()) and len(s) > 3: s = re.sub(r"(^|[\s&\-(])([a-z])", lambda m: m[1] + m[2].upper(), s)
    return s
def kind(name, cat, hier):
    for k, r in BY_NAME:
        if r.search(name):
            if k == 'aircon' and re.search('auto', cat or ''): return 'repair', 1
            if k == 'post' and re.search('กล่อง', name): return 'courier', 1
            return settle(k, name, cat), 1
    if cat in BY_CAT: return BY_CAT[cat], 0
    if 'restaurant' in (cat or '') or 'food_and_drink' in hier: return 'food', 0
    if 'shopping' in hier: return 'shop', 0
    return None, 0
# an address in another district or province: somebody put the pin on the wrong town
ELSEWHERE = re.compile(r'(?:อ\.|อำเภอ|จ\.|จังหวัด|ต\.|ตำบล)\s*(?:เมือง)?\s*(?:กระบี่|กรุงเทพ|กาญจนบุรี|กาฬสินธุ์|กำแพงเพชร|ขอนแก่น|จันทบุรี|ฉะเชิงเทรา|ชลบุรี|ชัยนาท|ชัยภูมิ|ชุมพร|เชียงราย|เชียงใหม่|ตรัง|ตราด|ตาก|นครนายก|นครปฐม|นครพนม|นครราชสีมา|นครศรีธรรมราช|นครสวรรค์|นนทบุรี|นราธิวาส|น่าน|บึงกาฬ|บุรีรัมย์|ปทุมธานี|ประจวบ|ปราจีนบุรี|ปัตตานี|พระนครศรีอยุธยา|พะเยา|พังงา|พัทลุง|พิจิตร|พิษณุโลก|เพชรบุรี|เพชรบูรณ์|แพร่|ภูเก็ต|มหาสารคาม|มุกดาหาร|แม่ฮ่องสอน|ยะลา|ยโสธร|ร้อยเอ็ด|ระนอง|ระยอง|ราชบุรี|ลพบุรี|ลำปาง|ลำพูน|เลย|ศรีสะเกษ|สกลนคร|สตูล|สมุทร|สระแก้ว|สระบุรี|สิงห์บุรี|สุโขทัย|สุพรรณบุรี|สุราษฎร์|สุรินทร์|หนองคาย|หนองบัว|อ่างทอง|อำนาจเจริญ|อุดรธานี|อุตรดิตถ์|อุทัยธานี|อุบล|สะเดา|รัตภูมิ|สทิงพระ|กระแสสินธุ์|ควนเนียง|คลองหอยโข่ง|นาหม่อม|จะนะ|เทพา|นาทวี|สะบ้าย้อย|ระโนด|สิงหนคร|บ่อยาง|เขารูปช้าง|เบตง|ตะกั่วป่า|หลังสวน|ทุ่งสง|พะวง|เกาะแต้ว|ทุ่งหวัง|สำนักขาม|ท่าชะม่วง|ท่าชะมวง|เชิงแส|บ่อแดง|ทุ่งลาน)|เมืองสงขลา|เมือง(?:ยะลา|พัทลุง|ตรัง|สตูล|ปัตตานี)|พะวง|บางพลี|รังสิต|โรงพยาบาลสตูล|ศาลหลักเมืองสุราษฎร์|chiang ?mai|(?:อ\.|อำเภอ)\s*เมือง(?!.*หาดใหญ่)')
def spot(p):
    b = p['bbox']
    return ((b['xmin'] + b['xmax']) / 2 - 100.4905) * 2651.66, (7.018 - (b['ymin'] + b['ymax']) / 2) * 2653.776
if __name__ == '__main__':
    out, why = [], collections.Counter()
    # a pin that several different places share to the centimetre is no place of any of them: it is the middle of the town, of a
    # street or of a shopping centre, set by a machine from a vague address
    pins = collections.defaultdict(set)
    for p in P: pins[tuple(round(v, 3) for v in spot(p))].add(re.sub(r'[\W\d_]+', '', norm((p.get('names') or {}).get('primary')).lower())[:9])
    for p in P:
        x, z = spot(p)
        if not (-105.5 < x < 105.5 and -81.5 < z < 81.5): why['off the board'] += 1; continue
        raw = norm((p.get('names') or {}).get('primary'))
        t = p.get('taxonomy') or {}; cat, hier = t.get('primary'), t.get('hierarchy') or []
        conf = p.get('confidence') or 0
        a = ((p.get('addresses') or [{}])[0] or {}).get('freeform') or ''
        if p.get('operating_status') not in (None, 'open'): why['closed'] += 1; continue
        if len(pins[(round(x, 3), round(z, 3))]) >= 3: why['a pin that many share'] += 1; continue
        if ELSEWHERE.search(a): why['in another town'] += 1; continue
        if letters(raw) < 2: why['no letters'] += 1; continue
        k, sure = kind(raw, cat, hier)
        # what stands in a shopping centre belongs on its walls; and "behind the Big C" is no part of a name
        inside = malls.mall(raw, norm(a), k, x, z)
        if inside == -1: why['of a shopping centre that is not here'] += 1; continue
        if inside is not None and not malls.MALLS[inside]['homes']: why['inside a shopping centre'] += 1; continue
        full = raw
        for r in (malls.NOTE, malls.TAIL if inside is not None else None):
            q = r and tidy(r.sub('', raw))
            if q and letters(q) >= 2: raw = q
        if inside is not None and re.search('^(?:ห้าง)?(?:ศูนย์การค้า)?' + malls.ALL, raw, re.I): why['the shopping centre itself'] += 1; continue
        if JUNK.search(raw) and not (sure and k in ('hotel', 'seven', 'bank', 'mini', 'gold', 'dental', 'fuel', 'optic', 'noodle', 'cafe', 'vet', 'law') and not re.search('รับซื้อ|เบอร์|ขาย|รับสมัคร|ออนไลน์|สำนักงาน|มหาวิทยาลัย|คณะ|เทศบาล|กรม|ปาดัง|สะเดา|ปัตตานี|นราธิวาส|สตูล|ตรัง|พัทลุง|ภูเก็ต|กระบี่|สมิหลา', raw)): why['junk'] += 1; continue
        if cat and re.search('cannabis|lingerie|swimwear|adult|smoke|vape|tobacco|hookah', cat): why['left out: ' + cat] += 1; continue
        if re.match('^(?:ร้าน)?ตลาด(?!ทัวร์|เกรียบ)', raw) or re.match(r'^\d+ \d{5}|^คลองเรียน ?\d* ?(?:ซอย ?\d*)?$|^ชุดชั้นใน', raw) or 'ชุดชั้นใน' in raw: why['a market or an address'] += 1; continue
        if k is None: why['no kind: ' + str(hier[:1])] += 1; continue
        if re.search(r'weed|cannabis|canna|กัญชา|จอยกัญ|\b420\b|420$|dispensary|hemp|ganja|\bgreenrush|อาบ ?อบ ?นวด|sauna|ซาวน่า|นวดผู้ชาย|คาบาเร่|cabaret|shisha|บารากู่|เซลล์|sales exec|\bparking\b|deposit|ตู้ฝาก|ตู้ถอน|\batm\b|ห้องประชุม|หอประชุม|nicotine|vape|บุหรี่|ปืน|\bgun\b|พอตไฟฟ้า|หัวพอด', raw, re.I): why['left out'] += 1; continue
        if re.search('ปิดบริการ|ปิดกิจการ|ปิดถาวร|เลิกกิจการ|permanently|ย้าย(?:ไป|ร้าน|แล้ว)', raw, re.I): why['given up'] += 1; continue
        if re.match(r'^(?:อ\.|ต\.|จ\.|อำเภอ|ตำบล|จังหวัด|ถนน|ถ\.|ซอย|ซ\.|หมู่|ม\.\d|soi |thanon )', raw, re.I) and not sure: why['an address'] += 1; continue
        if k in ('worship', 'market', 'fuel', 'atm', 'estate', 'farm') and k != 'farm': why['kind ' + k] += 1; continue
        if not sure and hier[:1] and hier[0] in ('education', 'community_and_government', 'geographic_entities', 'cultural_and_historic', 'sports_and_recreation') and k not in ('gym', 'tutor', 'music'): why['not a shop'] += 1; continue
        if conf < (0.3 if sure else 0.45): why['doubtful'] += 1; continue
        parts = split(raw)
        if not parts: why['nothing left'] += 1; continue
        names_, talk = [q for q in parts if not TALK.match(q)], [q for q in parts if TALK.match(q)]
        if not names_: why['nothing but talk'] += 1; continue
        if not sure and cat in ('professional_service', 'party_and_event_planning', 'contractor', 'building_or_construction_service', 'shopping') and conf < 0.62: why['vague'] += 1; continue
        if k == 'tutor' and re.search('^โรงเรียน', raw) and not re.search('กวดวิชา|สอน|ดนตรี|ภาษา|ศิลป|เต้น|ขับ|เสริม|นวด|ตัด|พิเศษ|จินต|ว่าย', raw): why['a school'] += 1; continue
        parts = names_
        th = [q for q in parts if script(q) == 'th']; en = [q for q in parts if script(q) == 'en']; zh = [q for q in parts if script(q) == 'zh']
        main = short(th[0] if th and (letters(th[0]) >= 3) else en[0] if en else (th or zh)[0])
        rest = [q for q in ([en[0]] if en and main != en[0] else []) + ([zh[0]] if zh and main != zh[0] else [])]
        more = [q for q in th[1:] + [t for t in talk if not re.match('^(?:สาขา|ซอย|ซ\.|ถนน|ถ\.|แยก|สี่แยก|สามแยก|ตรงข้าม|หน้า|หลัง|ข้าง|ใกล้|ปากซอย|ชั้น|อาคาร|\d|โทร|near|at |in |by |มหาชน|เดิม)', t, re.I)] if 4 <= len(q) <= 44][:1]
        sub = title(short(rest[0])) if rest and len(rest[0]) <= 34 else more[0] if more else ''
        main = title(main)
        if main.lower() in GENERIC: why['only a general word'] += 1; continue
        if re.match(r'^(?:lee ?gardens?(?: street| plaza)?|midnight lee garden|ห้างเซ็นทรัล|central|ลีการ์เด้น\S*|กิมหยง|gim ?yong|kim ?yong|เซ็นทรัล\S*|robinson\S*|โรบินสัน\S*|top supermarket.*)$', main, re.I): why['a place'] += 1; continue
        if len(main) > 46: why['too long'] += 1; continue
        out.append({'n': main, 's': sub, 'zh': zh[0] if zh else '', 'k': k, 'sure': sure, 'cat': cat, 'c': round(conf, 2), 'x': round(x, 3), 'z': round(z, 3), 'a': norm(a), 'raw': full, 'mall': inside, 'ph': [re.sub(r'\D', '', q)[-8:] for q in (p.get('phones') or [])], 'brand': ((p.get('brand') or {}).get('names') or {}).get('primary') if p.get('brand') else None})
    # … and a pin far from the street that the address names (300 metres, and not in one of its lanes either) is as good as none;
    # unless others of that street stand round it: then the town's data do not know how far the street goes
    same = collections.defaultdict(set)
    for q in out:
        names, family = place(q['a'])
        q['far'] = bool(names and away(names, q['x'], q['z']) > 8 and away(family, q['x'], q['z']) > 3 or not names and family and away(family, q['x'], q['z']) > 8)
        q['key'] = names or family
        if q['key']: same[q['key']].add((q['x'], q['z']))
    for q in out:
        if q['far']: q['far'] = sum(0.05 < math.hypot(q['x'] - x, q['z'] - z) < 4 for x, z in same[q['key']]) < 2
    why['far from its street'] = sum(q['far'] for q in out)
    out = [{k: v for k, v in q.items() if k not in ('far', 'key')} for q in out if not q['far']]
    json.dump(out, open(S + 'clean.json', 'w'), ensure_ascii=False)
    print(len(P), '->', len(out)); print(why.most_common(60))
    print(collections.Counter(q['k'] for q in out).most_common())
