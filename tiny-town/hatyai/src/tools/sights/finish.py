# finish.py PLAN: the line of credits under the map, and a last look at what goes into the page
import json, sys
path = sys.argv[1]
P = json.load(open(path))
P['credit'] = (
    'ถนน คลอง ทางรถไฟ อาคาร ไฟจราจร ร้านค้า และสถานที่ ตามจริงจาก © OpenStreetMap contributors (openstreetmap.org/copyright), '
    'Overture Maps Foundation · ความสูงอาคารวัดจากดาวเทียม: Google Open Buildings 2.5D (CC BY 4.0) · ความสูงภูเขา: SRTM · '
    'สเกลเดียวทั้งผัง ~1:42,000 · รถ คน เรือเป็นภาพจำลอง'
)
json.dump(P, open(path, 'w'), ensure_ascii=False, separators=(',', ':'))
print(len(P['buildings']), 'houses', len(P['boards']), 'shops', len(P['signs']), 'signs', len(P['places']), 'places', len(P['credit']), 'characters of credits')
