"""Thai road names for Hat Yai.

OpenStreetMap has many Hat Yai roads named only in romanised Thai. th_name() turns a name into
Thai with three rules:
  1. road-names-th.json: names checked by hand (by the project owner) always win.
  2. Thai OSM names have known misspellings fixed (FIX).
  3. Romanised names are split into road word + base + soi number, and the base is looked up in
     BASE. BASE holds only spellings that match a Thai-named road elsewhere in OSM or a well-known
     Hat Yai street. A base that is not in BASE gives None: the road is drawn but not labelled
     until someone supplies its Thai name in road-names-th.json.
"""
import json, os, re

HERE = os.path.dirname(os.path.abspath(__file__))
FIX = {
    'ราฎร์': 'ราษฎร์', 'ราษฏร์': 'ราษฎร์', 'เเ': 'แ', 'นิพันธ์': 'นิพัทธ์', 'กาญจนวนิช-': 'กาญจนวณิชย์-',
    'หงส้': 'หงส์', 'สุะาทิพย์': 'สุธาทิพย์', 'ปุ่น': 'ปุ่น',
}
# romanised base -> Thai (keys: lower case, no spaces or dashes)
BASE = {}
def _add(th, *keys):
    for k in keys:
        BASE[re.sub(r'[\s\-]', '', k.lower())] = th
_add('รัถการ', 'rattakarn')
_add('เพชรเกษม', 'phetkasem')
_add('กาญจนวณิชย์', 'karnchanawanich', 'karnjanavanit', 'karjanavanit', 'karnjanavit', 'kanchanavanich',
     'kanchanawanich', 'karnjanavanitroad', 'karnjanavanit', 'karnjanav anit', 'karnjanavit')
_add('คลองเรียน', 'klongrien', 'klongren', 'klongkren')
_add('คลองเรียน 1', 'klongren1', 'klongrenroad1')
_add('คลองเรียน 2', 'klongren2', 'klongkren2', 'klongrien2')
_add('คลองเตย', 'khlongtoei', 'klongtoey', 'klongtoei', 'klongtoeiroad')
_add('คลองเตย-คลองเปล', 'klongtoei-klongplea')
_add('คลองเตยพัฒนา', 'klongtoeypattana')
_add('ราษฎร์ยินดี', 'rajyindee')
_add('ราษฎร์อุทิศ', 'rajuthit')
_add('ราษฎร์ดำริ', 'rajdamri', 'rajdamrei', 'ratdumri')
_add('ราษฎร์บูรณะ', 'rajburana', 'rathboonrana', 'rajburna')
_add('นิพัทธ์สงเคราะห์', 'nipatsongkaew', 'nipatsongkrew', 'nipatsonkrew', 'nipatsongaew', 'nipatsongkren',
     'nipasogkaew', 'niphatsongkraw', 'niphatsongkhro', 'niphatsongkaew', 'nipatsongkror')
_add('นิพัทธ์อุทิศ', 'nipatuthit')
_add('นิพัทธ์ภักดี', 'nipatpukdee')
_add('สาครมงคล', 'sakornmongkol', 'sakormmongkol')
_add('โชคสมาน', 'chokesaman', 'chokesamam')
_add('ทุ่งเสา', 'thungsao')
_add('ศรีภูวนารถ', 'sripoovanart', 'sripoomvanart', 'sripoonvanart', 'sripunwanart', 'sripuwanart', 'srioovanart')
_add('ปุณณกัณฑ์', 'poonnakan', 'poonnnakan', 'punnakan')
_add('ปุณณกัณฑ์-ทุ่งโดน', 'poonnnakan-thungdone')
_add('พลพิชัย', 'phonphichai', 'polpichai')
_add('รัตนอุทิศ', 'rattanauthit')
_add('วัดหาดใหญ่ใน', 'wathatyainai')
_add('ดวงจันทร์', 'duangchan')
_add('แสงจันทร์', 'sangchan')
_add('สัจจกุล', 'sajjakul')
_add('จิระนคร', 'jirnakorn')
_add('ประชาอุทิศ', 'prachauthit')
_add('ประธานอุทิศ', 'prathanuthit')
_add('ศุภสารรังสรรค์', 'supasarnrangsan', 'sophasarnrungsen')
_add('โชติวิทยะกุล', 'chotevittayakul')
_add('จันทร์นิเวศน์', 'channivate', 'chanmiwate', 'jannavate')
_add('จันทร์วิโรจน์', 'chanviroj')
_add('ฉัยยากุลอุทิศ', 'chaiyakuluthit')
_add('บุญรองอุทิศ', 'boonronguthit')
_add('ละม้ายสงเคราะห์', 'lamaisongkraw')
_add('คึกฤทธิ์', 'kukrit')
_add('อัมพวัน', 'amphawan')
_add('ทุ่งโดน', 'thungdone', 'tumgdon')
_add('บ้านทุ่งรี', 'banthungree')
_add('ทุ่งรี', 'thungree')
_add('ทุ่งรี-โคกวัด', 'thungree-khokwat', 'tungree-kohwat', 'thungree-kohkwat')
_add('โคกวัด', 'khokwat')
_add('ซอยสะพานดำ', 'saphandum')
_add('หน้าสถานี', 'nhasathanee')
_add('ยกอุทิศ', 'yokutid')
_add('ภาสว่าง', 'pasawang')
_add('โรงอิฐ', 'rongit')
_add('ทิพรัตน์', 'tiparat')
_add('ธรรมนูญวิถี', 'thumnoonvithi')
_add('วิทย์วิถี', 'witwithee')
_add('ประชาธิปัตย์', 'prachathipat')
_add('ประชายินดี', 'prachayindee')
_add('พัฒโนอุทิศ', 'pattanouthit')
_add('ทวีรัตน์', 'taveerat', 'thaveerat')
_add('แสงศรี', 'sangsri')
_add('ร่มเย็น', 'romyen')
_add('สามัคคี', 'samakkea', 'samakee', 'samarkee')
_add('ประชาสามัคคี', 'prachasamakee')
_add('ร่วมพัฒนา', 'ruamoattana', 'ruampattana')
_add('คลองวาด', 'khlongwad')
_add('เลียบคลอง ร.6', 'leabklongror6')
_add('สุทธิสมิทธิ์', 'sutthisamit')
_add('หมู่บ้านทานตะวัน', 'tantawan')
_add('หมู่บ้านทานตะวัน', 'moobantantawan')
_add('ประชารักษ์', 'pracharak')
_add('เมืองใหม่ 6', 'muangmai6')
_add('บ้านกลางนา', 'banklangna')
_add('ชุมอุทิศ', 'chumuthit')
_add('บุญราช', 'boonraj')
_add('เซ็นทรัลพาร์ค', 'centralpark')
_add('ศุภโชค', 'supachoke')
_add('บุญวิไล', 'bunwilai')
_add('ราษฎร์ยินดี 9', 'rajyindee9')
_add('คลองเรียน 2 ซอย 6', 'klongrien2soi6')
_add('ศรีภูวนารถ ซอย 16/1', 'sripuwanartsoi16/1')
_add('วิทย์วิถี', 'witwithee')
ROAD = r'(?:thanon|tanon|5anon|thanoj|thankn|thanong|thanoon|road)'

def _base(s):
    b = BASE.get(re.sub(r'[\s\-]', '', s.lower()))
    if b is None:
        # "chokesaman 5" -> "โชคสมาน 5"
        m = re.match(r'^(.+?)\s*(\d+(?:/\d+)?)$', s.strip())
        if m and BASE.get(re.sub(r'[\s\-]', '', m.group(1).lower())):
            b = BASE[re.sub(r'[\s\-]', '', m.group(1).lower())] + ' ' + m.group(2)
    return b

def _roadword(th):
    return th if th.startswith(('ถนน', 'ซอย', 'หมู่บ้าน', 'บ้าน', 'ตรอก')) else 'ถนน' + th

def _soi(n):
    return re.sub(r'\s+', '', n)

def _with_soi(b, n):
    return (b + ' ' if b.startswith('ซอย') else _roadword(b) + ' ซอย ') + _soi(n)

def auto(name):
    """Thai for a romanised name, or None when a part is not known."""
    s = re.sub(r'\s+', ' ', name.strip())
    s = re.sub(r'\(.*?\)', '', s).strip()
    low = s.lower()
    # "<road> Soi N" in any word order
    m = re.match(rf'^(?:{ROAD} )?(.+?)(?: (?:road|rd))?\s*(?:soi|nsoi|nsai)\s*([\d/ ]+)(?: (?:road|rd))?$', low)
    if m and _base(m.group(1)):
        return _with_soi(_base(m.group(1)), m.group(2))
    m = re.match(rf'^(?:{ROAD} )?(.+?)\s*(?:nsoi|nsai|soi)\s*([\d/ ]+)$', low)
    if m and _base(m.group(1)):
        return _with_soi(_base(m.group(1)), m.group(2))
    m = re.match(r'^soi ([\d/ ]+?) (?:thanon |thanoon |tanon )?(.+?)(?: (?:road|rd))?$', low)
    if m:
        b = _base(m.group(2))
        if not b:
            mm = re.match(r'^(.+?) (\d+(?:/\d+)?)$', m.group(2))
            if mm and _base(mm.group(1)):
                b = _base(mm.group(1)) + ' ' + mm.group(2)
        if b:
            return _with_soi(b, m.group(1))
    m = re.match(r'^soi ?(.+?)(?: (\d+(?:/\d+)?))?$', low)
    if m and _base(m.group(1)):
        b = _base(m.group(1))
        return ('ซอย' + b if not b.startswith(('ซอย', 'ถนน', 'หมู่บ้าน')) else b) + (' ' + m.group(2) if m.group(2) else '')
    m = re.match(rf'^(?:{ROAD} )?(.+?)(?: (\d+(?:/\d+)?))?(?: (?:road|rd))?$', low)
    if m:
        b = _base(m.group(1))
        if b:
            return _roadword(b) + (' ' + m.group(2) if m.group(2) else '')
        b = _base(m.group(1) + (m.group(2) or ''))
        if b:
            return _roadword(b)
    return None

def load_manual():
    p = os.path.join(HERE, 'road-names-th.json')
    if not os.path.exists(p):
        return {}
    return {k: v for k, v in json.load(open(p))['names'].items() if v}

MANUAL = load_manual()

def th_name(name, name_th=None):
    if not name:
        return ''
    if name_th and name not in MANUAL and re.search('[A-Za-z]', name):
        name = name_th
    if name in MANUAL:
        return MANUAL[name]
    if re.search('[A-Za-z]', name):
        return auto(name)
    for a, b in FIX.items():
        name = name.replace(a, b)
    # (one space at a time, and none between ถนน and the name)
    return re.sub(r'ถนน (?=[ก-๙])', 'ถนน', re.sub(r'\s+', ' ', name)).strip()
