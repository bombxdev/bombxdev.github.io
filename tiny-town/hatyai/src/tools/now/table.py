# table.py: what is different in Hat Yai at the end of 2026, by hand, each line with where it is known from (read on 1 January 2027).
# The steps of this folder read it: shops.py (the shops on the streets), labels.py (the names on the map and on the towers).
# x, z are in units of the plan (41.667 m; x = (lng - 100.4905) * 2651.66, z = (7.018 - lat) * 2653.776).

# ---- the chains ----
# (the list of All the Places, the kind of the shop, the name on its board, the line under it, what it is called in the other lists,
#  the name on the map, the sort of the name on the map). A chain in here has exactly the branches of its own list.
import math

CHAINS = [
    ('seven_eleven_th', 'seven', '7-ELEVEN', '', r'7[- ]?(?:11|eleven)|เซเว่น ?(?:อีเลฟเว่น|-?11)', 'เซเว่น อีเลฟเว่น', 'mini'),
    ('big_c_th/Big C Mini', 'mini', 'มินิบิ๊กซี', '', r'mini ?big ?c|big ?c ?mini|มินิ ?บิ๊กซี|บิ๊กซี ?มินิ', 'มินิบิ๊กซี', 'mini'),
    ('cafe_amazon', 'cafe', 'คาเฟ่ อเมซอน', 'Café Amazon', r'amazon|อเม[ซช]อน', None, None),
    ('kfc_th', 'west', 'เคเอฟซี', 'KFC', r'\bkfc\b|เค ?เอฟ ?ซี', None, None),
    ('mcdonalds_th', 'west', 'แมคโดนัลด์', "McDonald's", r'mc ?donald|แมคโดนัลด์', None, None),
    ('starbucks_th', 'cafe', 'สตาร์บัคส์', 'Starbucks', r'starbuck|สตาร์บั[คก]', None, None),
    ('swensens_th', 'ice', 'สเวนเซ่นส์', "Swensen's", r'swensen|สเวนเซ่น', None, None),
    ('the_pizza_company_th', 'west', 'เดอะ พิซซ่า คอมปะนี', 'The Pizza Company', r'pizza ?company|พิซซ่า ?คอมปะนี', None, None),
    ('pizza_hut_th', 'west', 'พิซซ่าฮัท', 'Pizza Hut', r'pizza ?hut|พิซซ่า ?ฮัท', None, None),
    ('dairy_queen_th', 'ice', 'แดรี่ควีน', 'Dairy Queen', r'dairy ?queen|แดรี่ ?ควีน', None, None),
    ('hachiban_ramen_th', 'japan', 'ฮะจิบัง ราเมน', 'Hachiban Ramen', r'hachiban|ฮ[ะา]จิบัง', None, None),
    ('sizzler_th', 'west', 'ซิซซ์เล่อร์', 'Sizzler', r'sizzler|ซิซซ?์?เล่อร์', None, None),
    ('subway_th', 'west', 'ซับเวย์', 'Subway', r'\bsubway\b|ซับเวย์', None, None),
    ('burger_king_th', 'west', 'เบอร์เกอร์คิง', 'Burger King', r'burger ?king|เบอร์เกอร์ ?คิง', None, None),
    ('ptt_th/Texas Chicken', 'fried', 'เท็กซัส ชิคเก้น', 'Texas Chicken', r'texas ?chicken|เท็กซัส ?ชิคเก้น', None, None),
    ('boots_th', 'drug', 'บู๊ทส์', 'Boots', r'\bboots\b|บู๊ทส์', None, None),
    ('tyreplus_th', 'tyre', 'ไทร์พลัส', 'Tyreplus', r'tyre ?plus|ไทร์ ?พลัส', None, None),
    ('thailand_post_th', 'post', 'ไปรษณีย์ไทย', 'Thailand Post', r'^ไปรษณีย์(?!.*(?:กล่อง|ซอง))|thailand post|post office', None, None),
    ('kasikorn_bank_th/ธนาคารกสิกรไทย', 'bank', 'ธนาคารกสิกรไทย', 'KBank', r'กสิกร|kasikorn|\bk ?bank', 'ธนาคารกสิกรไทย', 'bank'),
    ('ttbbank_th/ธนาคารทหารไทย', 'bank', 'ธนาคารทีเอ็มบีธนชาต', 'ttb', r'ทหารไทย|ธนชาต|\bttb\b|ทีทีบี|ทีเอ็มบี|\btmb\b|thanachart', 'ธนาคารทีเอ็มบีธนชาต', 'bank'),
]

# ---- the banks without such a list ----
# bank: [(where the branch is, its street)], after the banks' own notices: the Government Savings Bank's live list
# https://www.gsb.or.th/contacts/gsbbranch/?branch_type=bank&branch_province=26 (the branch on ราษฎร์อุทิศ closed on 24 February 2026);
# Bangkok Bank and Krungthai 24 November 2025, SCB 1 December 2025 (the branches open again after the flood):
# https://www.thansettakij.com/general-news/644815 https://www.thansettakij.com/finance/financial-banking/645422
# https://www.dailynews.co.th/news/5336711/
# A branch in no notice stays if nothing says it is closed (keep), and goes if the notice left it out (shut)
BANKS = [
    ('ธนาคารออมสิน', r'ออมสิน|government savings|\bgsb\b', [(-55.15, 40.26, 'ถนนนิพัทธ์อุทิศ 1'), (-96.12, 43.83, 'ถนนเพชรเกษม'), (-38.22, 53.33, 'ถนนศรีภูวนารถ'), (-59.03, -40.66, 'ถนนลพบุรีราเมศวร์')], []),
    ('ธนาคารกรุงเทพ', r'ธนาคารกรุงเทพ|bangkok bank', [(-54.76, 32.14, 'ถนนนิพัทธ์อุทิศ 2'), (-53.46, 18.66, 'ถนนเพชรเกษม'), (-75.95, 34.18, 'ถนนเพชรเกษม'), (-33.39, 52.62, 'ถนนศรีภูวนารถ'), (12.25, 27.44, ''), (3.63, -4.14, 'ถนนเพชรเกษม'), (-60.22, -43.55, 'ถนนลพบุรีราเมศวร์'), (-86.4, -48.91, ''), (-61.23, 13.98, 'ถนนรัถการ')], []),
    ('ธนาคารกรุงไทย', r'ธนาคารกรุงไทย|krung ?thai bank|\bktb\b', [(-56.19, 29.78, 'ถนนนิพัทธ์อุทิศ 1'), (-55.23, 30.92, 'ถนนนิพัทธ์อุทิศ 2'), (-44.28, 7.59, 'ถนนเพชรเกษม'), (-69.9, 49.49, 'ถนนราษฎร์อุทิศ'), (-52.34, -0.98, ''), (13.92, 42.65, 'ถนนปุณณกัณฑ์')], [(-26.4, 29.6)]),
    ('ธนาคารไทยพาณิชย์', r'ไทยพาณิชย์|siam commercial|\bscb\b', [(-53.22, 32.19, 'ถนนนิพัทธ์อุทิศ 3'), (-22.88, 6.71, 'ถนนราษฎร์ยินดี'), (-57.09, 40.34, '')], [(-98.2, 46.0), (18.4, 24.5)]),
]

# ---- hotels ----
# The hotels of the town are those one can book today (Trip.com, 316 pages read, proof.py); these are open too, or have closed,
# although that list does not say so. (words, x, z, how far around, what is known, where from)
OPEN = [
    (r'grand ?plaza|แกรนด์ ?พลาซ่า', -49.6, 33.0, 2, 'guests on 22 December 2026', 'https://sa.trip.com/hotels/hat-yai-hotel-detail-1547924/grand-plaza-hotel/review.html'),
    (r'hadyai rama|หาดใหญ่ ?รามา', -50.7, 52.5, 2, 'guests on 7 December 2026', 'https://th.trip.com/hotels/hat-yai-hotel-detail-3264277/hat-yai-rama-hotel/review.html'),
    (r'\bg2\b', -27.94, 21.03, 2, 'open in May 2026', 'https://us.trip.com/hotels/hat-yai-hotel-detail-3639485/g2-hotel-hatyai/review.html'),
    (r'florida|ฟลอริดา', -51.6, 54.4, 2.5, 'listed, its night market too', 'https://www.hotelscombined.com/Hotel/The_Florida_Hotel_Hatyai.htm'),
    (r'indra|อินทรา', -47, 36, 4, 'listed', 'https://www.trip.com/hotels/hat-yai-hotel-detail-28772901/indra-hotel-hatyai/'),
    (r'เค ?แอนด์ ?เค|\bk ?& ?k\b', 0, 0, 150, 'all its supermarkets are open again after the flood of November 2025', 'https://www.openstreetmap.org, KBank\'s list of cash machines'),
    (r'^(?:โรงแรม)? ?(?:sakura|ซากุระ)(?: hotel)?$', -50.69, 45.52, 1.5, 'guests in the flood of November 2025', 'https://www.thansettakij.com/business/tourism/644702'),
]
# (words, x, z, how far around, what is known, where from)
GONE = [
    (r'ambassador|แอมบาสเดอร์', -43.2, 46.5, 4, 'closed', 'https://www.top-rated.online/cities/Ban+Khlong+Wa/place/p/1321802/Hat+Yai+Ambassador+Hotel'),
    (r'^(?:โรงแรม)? ?(?:scala|สกาล่า|wiang ?pin|เวียงพิงค์)', -44, 48, 6, 'closed', 'Trip.com'),
    (r'louise|หลุยส์', -56.87, 37.46, 2, 'no sign of it since 2015, cannot be booked', 'Trip.com, OpenStreetMap'),
    (r'ladda|ลัดดา', -57.34, 37.47, 2, 'cannot be booked', 'Trip.com'),
    (r'green ?view|กรีนวิว', -45.8, 18.2, 3, 'sold in 2019, cannot be booked', 'Trip.com'),
    (r'hansa ?venetian|หรรษา ?เวเนเชี่ยน', -94.6, 7.7, 3, 'cannot be booked', 'Trip.com'),
    (r'^full ?house|ฟูล ?เฮ้าส์', 44.2, 51.2, 3, 'cannot be booked', 'Trip.com'),
    (r'\brado\b|ราโด(?! ?เจ้า)', -50.25, 38.78, 2, 'for sale since 2019, cannot be booked', 'hotels.txt'),
    (r'^(?:โรงแรม)? ?(?:lee ?gardens? ?hotel|ลี ?การ์เด้?นส์?)$', -53.15, 49.08, 2, 'for sale since 2019, cannot be booked', 'https://www.hotelscombined.com/Hotel/Lee_Gardens_Hotel.htm'),
    (r'wee?nn?ee|เดอะ ?วีนี่', -23, -10.5, 3, 'closed in 2019', 'Foursquare OS Places'),
    (r'president|เพรสซิเดนท์', -52.42, 9.8, 2, 'last heard of in 2011, cannot be booked', 'Trip.com'),
    (r'p\.?b\.? ?grand|พีบี ?แกรนด์', -85.6, 16.9, 2, 'cannot be booked; PB Resort beside it can', 'Trip.com'),
    (r'kim ?hua|กิมฮั้ว', -52.27, 38.19, 2, 'cannot be booked', 'Trip.com'),
    # places to eat
    (r'salma|ซัลมา', -47.6, 31.2, 1.6, 'closed for good in August 2020', 'https://wanderlog.com'),
    (r'mr\.? ?steak|มิสเตอร์ส?เต[๊็]ก', -42.6, 49.3, 2, 'closed, last guest August 2025', 'https://wanderlog.com'),
    (r'boat ?bakery', -51.9, 48.9, 3, 'moved to กาญจนวนิช ซอย 16/1', 'Foursquare OS Places'),
    (r'sizzler|ซิซซ์เล่อร์|shabushi|ชาบูชิ|hachiban|ฮ[ะา]จิบัง', -50.2, 32.3, 2, 'left Lee Gardens Plaza', 'https://alltheplaces.xyz'),
    (r'คอหนัง ?แต้?่?เตี้?๊?ยม', 26.1, 49.6, 3, 'closed for good', 'https://wanderlog.com/place/details/10379006'),
    (r'samila ?seafood|สมิหลา ?ซีฟู้ด', -44.6, 24.1, 3, 'closed for good', 'https://wanderlog.com/place/details/3072555'),
    (r'^kenta$', -35.3, 24.1, 2, 'closed for good', 'https://wanderlog.com/place/details/8147067'),
    (r'crown ?bakery', 5.2, 52.1, 2, 'closed for good', 'https://wanderlog.com/place/details/17282483'),
    (r'^im ?house', -6.3, 11, 2, 'closed for good', 'https://wanderlog.com/place/details/3072530'),
    (r'sulbing|ซอลบิง', -30, 40, 60, 'closed for good', 'https://wanderlog.com/place/details/3010467'),
    (r'black ?canyon|แบล็ค ?แคนยอน', -20, 69, 5, 'left Central', 'https://wanderlog.com/place/details/2680392'),
    (r'black ?canyon|แบล็ค ?แคนยอน', 2.9, 28.7, 4, 'left Lotus\'s', 'https://wanderlog.com/place/details/11586108'),
    (r'สุกี้ ?จินดา|suki ?jinda', -30, 20, 80, 'closed for good on 5 February 2026', 'https://thethaiger.com/th/news/1526525/'),
    (r'ซิตี้ ?ปาร์ค|city ?park', -9.04, -4.48, 2, 'its plot is the building site of พลัส เพชรเกษม', 'https://sereneproperty.com/2019/phetkasem/'),
]

# ---- what is called otherwise today ----
# (words, x, z, how far around, the name on the map, the name in Latin letters as it stands on the tower, where from)
NAMED = [
    (r'red ?planet|เรด ?แพลนเน็ต', -52.77, 41.52, 2, 'โรงแรมอีซี่ แพลนเนต หาดใหญ่', 'EASY PLANET', 'https://us.trip.com/hotels/hat-yai-hotel-detail-996830/easy-planet-hat-yai/review.html'),
    (r'sakura ?grand|ซากุระ ?แกรนด์', -51.41, 46.17, 2, 'โรงแรมญันนะตีย์ ฮาลาล', 'YANNATY HOTEL HALAL', 'https://us.trip.com/hotels/hat-yai-hotel-detail-45743725/yannaty-hotel/'),
    (r'siam ?center|สยามเซ็?นเตอร์', -54, 31, 6, 'โรงแรมสยามเซ็นเตอร์ ฮาลาล', 'SIAM CENTER HALAL HOTEL', 'https://www.reic.or.th/News/RealEstate/440393'),
    (r'\bj\.?b\.?\b.*hotel|เจ\.?บี\.?', -39, 12, 7, 'โรงแรมหรรษา เจบี', 'HANSA JB HOTEL', 'https://sg.trip.com/hotels/hat-yai-hotel-detail-1512414/hansa-jb-hotel-hatyai/review.html'),
    (r'ชัชฎา|cha?u?d?t?chada', -35.32, 62.69, 2, 'โรงแรมชัชฎา', 'CHUDCHADA PLACE', 'https://us.trip.com/hotels/hat-yai-hotel-detail-3723986/chudchada-place-hat-yai/review.html'),
    (r'magic ?museum', 30.3, -46.1, 2, 'Magic Theater & Museum', '', 'https://www.openstreetmap.org'),
    (r'^โซล|^seoul', -36.9, 10.2, 3, 'โซล บาร์บีคิว', '', 'https://wanderlog.com/place/details/10908659'),
    (r'บุฟเฟ่?ต?์?ริมน้ำ', -77.4, 57.5, 9, 'บุฟเฟ่ต์ริมน้ำ กะทะร้อน', '', 'https://wanderlog.com/place/details/1624322'),
    (r'^ตลาดหาดใหญ่พลาซ่า$', -59.1, 16.7, 2, 'ตลาดพลาซ่า 2 (อาคารใหม่)', '', 'https://www.hatyaifocus.com/news-detail/32311/'),
]

# ---- what is new, or was missing ----
# Shops: (kind, name, second line, x, z, street, where from). x, z after the address where no list has the place.
NEW = [
    ('noodle', 'บะหมี่หงส์ทอง', 'Hong Thong', -49.6, 46.7, 'ถนนผดุงภักดี', 'https://wanderlog.com/place/details/4679505'),
    ('noodle', 'บะหมี่เจ๊อ้วน', 'Je Ouan', -46.6, 25.3, 'ถนนศุภสารรังสรรค์', 'https://wanderlog.com/place/details/4175308'),
    ('noodle', 'เย็นตาโฟเจ๊เล็ก', 'Je Lek', -41.4, 37.6, 'ถนนธรรมนูญวิถี', 'https://wanderlog.com/place/details/4831847'),
    ('food', 'Bankampu', '', -39.6, 41.9, 'ถนนศรีภูวนารถ', 'https://wanderlog.com/place/details/1624351'),
    ('grill', 'ริมรั้ว กะทะร้อน', 'Rim Rua', -0.3, -35.5, '', 'https://wanderlog.com/place/details/1038376'),
    ('roti', 'ตำรับมุสลิม', 'Tamrab Muslim', -54.3, 45.8, 'ถนนนิยมรัฐ', 'https://www.wongnai.com'),
    ('duck', 'ข้าวมันไก่เบตง', 'Betong Chicken Rice', -47.5, 39.8, 'ถนนกิมประดิษฐ์', 'https://wanderlog.com/place/details/1624246'),
    ('fried', 'ไก่ทอดบังเลาะห์ กิมหยง', "Bang'loh", -53.6, 25.2, 'ถนนแสงอาทิตย์', 'https://wanderlog.com/place/details/11469022'),
    ('west', 'แมคโดนัลด์', "McDonald's", -50.25, 31.95, 'ถนนประชาธิปัตย์', 'https://wanderlog.com/place/details/1624275'),
]

# shops that stand elsewhere than their entry says: (words, x, z, how far around, where they are, where from)
STANDS = [
    (r'^ฟอร์ด พี', -5.24, -3.5, 1, (-4.83, -2.7), "no. 730, across the street: Ford's own list of dealers of November 2026, and the picture from space"),
    (r'^7-?eleven', -6.18, -3.71, 0.3, (-6.2, -3.96), 'the hall with the blue roof behind the yard: the same photo, and the picture from space'),
    (r'^mattress city', -4.47, -5.16, 1, (-4.4, -3.66), 'the hall on the street beside the petrol station: a photo of December 2026 shows its boards'),
    # shops of chains whose pin lies some metres beside their house: the house is the one of the picture from space
    (r'big ?c mini|มินิ ?บิ๊กซี', 16.21, 46.69, 0.5, (16.05, 47.1), 'the white house with the solar panels behind its car park'),
    (r'^7-?eleven', -98.3, 27.76, 0.3, (-98.36, 27.74), 'the white hall west of the car park'),
    (r'^7-?eleven', -38.03, -10.85, 0.3, (-37.86, -10.6), 'the long house beside its car park'),
    (r'^nana ramen', -37.67, -9.73, 0.3, (-37.79, -10.3), 'the same house, its southern half'),
    (r'^7-?eleven', 8.56, -65.11, 0.3, (8.54, -64.95), 'the house with the dark blue roof'),
    (r'^7-?eleven', -21.93, 33.52, 0.3, (-21.95, 33.5), 'the corner house'),
    (r'โคซี่เพลส', -22.23, 33.44, 0.3, (-22.1, 33.48), 'the corner house'),
    (r'อเมซอน|amazon', -35.36, 28.56, 0.3, (-35.5, 28.76), 'the white corner house on ถนนประชาธิปัตย์'),
    # Hatyai Village, house by house
    (r'อเมซอน|amazon', 28.5, -31.5, 1.1, (28.7, -30.78), 'the small house with tables in its garden, where two of the three pins are'),
    (r'เบอร์เกอร์ ?คิง|burger king', 28.83, -31.7, 0.5, (28.83, -31.72), 'the long house, to the car park'),
    (r'^starbucks|สตาร์บัคส์', 30.49, -31.9, 0.5, (30.12, -31.5), 'the house with the round corner'),
    (r'^jetts', 30.27, -30.73, 0.3, (29.78, -30.7), 'the large white hall'),
    (r'^ais shop hatyai village', 29.44, -31.77, 0.3, (29.35, -31.69), 'the long house'),
    (r'^บ้านสวนพร้าว 108', 15.99, 47.34, 0.2, (15.94, 47.32), 'the house of the Mini Big C, to the lane of its address'),
]

# ---- well-known places to eat that had guests in 2026 ----
# (the name on the map, other ways it is written, x, z, where from: its page with the day of the newest guest's words)
FOOD = [
    ('ไก่ทอดเดชา', 'Decha', -44.42, 37.37, 'https://wanderlog.com/place/details/1624291'),
    ('ไก่ทอดซอฟียา', 'Sofeeya', -43.09, 37.82, 'https://wanderlog.com/place/details/2350124'),
    ('ไก่ทอดหาดใหญ่มีนา', 'Meena', -53.62, 27.33, 'https://wanderlog.com/place/details/4315714'),
    ('ไก่ทอดบังเลาะห์ กิมหยง', "Bang'loh", -53.54, 25.18, 'https://wanderlog.com/place/details/11469022'),
    ('โชคดี แต่เตี้ยม', 'Chokdee', -39.3, 42.67, 'https://wanderlog.com/place/details/2031463'),
    ('กุ๊กชัยติ่มซำ', 'Cook Chai', -38.61, 64.33, 'https://wanderlog.com/place/details/2680328'),
    ('อาม่าติ่มซำ', 'Ama', -2.36, 34.76, 'https://wanderlog.com/place/details/4685936'),
    ('ติ่มซำ ชาบูระ', 'Chabura', -60.67, -23.14, 'https://wanderlog.com/place/details/2680384'),
    ('ต้นม่วงติ่มซำ', 'Tonmoung', -17.37, -2.07, 'https://wanderlog.com/place/details/2851000'),
    ('โกตี๋โอชา', 'Gotee Ocha', -51.52, 39.04, 'https://wanderlog.com/place/details/5673692'),
    ('หนานหยวน', 'Nanyuan', -44.23, 48.88, 'https://wanderlog.com/place/details/1624363'),
    ('บะหมี่หงส์ทอง', 'Hong Thong', -49.59, 46.71, 'https://wanderlog.com/place/details/4679505'),
    ('บะหมี่เจ๊อ้วน', 'Je Ouan', -46.56, 25.26, 'https://wanderlog.com/place/details/4175308'),
    ('ถนัดศรีหาดใหญ่', 'Thanadsri', -53.03, 36.22, 'https://wanderlog.com/place/details/1624268'),
    ('ก๋วยเตี๋ยวเรือเฉินหลง', 'Cheng Long', -48.05, 30.07, 'https://wanderlog.com/place/details/1037381'),
    ('ก๋วยเตี๋ยวเรือชูเจริญ', 'Choo Jaroen', -39.46, 25.13, 'https://wanderlog.com/place/details/6723739'),
    ('เย็นตาโฟเจ๊เล็ก', 'Je Lek', -41.42, 37.55, 'https://wanderlog.com/place/details/4831847'),
    ('ราดหน้าโกฉ่อน', 'Ko Chon', -38.87, 24.6, 'https://wanderlog.com/place/details/4175466'),
    ('ข้าวมันไก่เบตง', 'Betong', -47.46, 39.81, 'https://wanderlog.com/place/details/1624246'),
    ('มุ่ยกี่โอชา', 'Mui Kee', -44.79, 31.42, 'https://wanderlog.com/place/details/1624348'),
    ('ต้าเหยิน เบตง', 'Da Yen', -50.14, 48.56, 'https://wanderlog.com'),
    ('ข้าวขาหมูอินเตอร์ โกชิว', 'Ko Chew', -47.76, 40.28, 'https://wanderlog.com/place/details/2851065'),
    ('เจ๊เช็ง ตือฮวนเกี้ยมฉ่าย', 'Qing Jie', -39.3, 41.64, 'https://wanderlog.com/place/details/4545853'),
    ('ข้าวต้มนายยาว', 'Nai Yao', -49.32, 42.67, 'https://wanderlog.com/place/details/3920305'),
    ('ข้าวต้มเซาะฮึ้ง', 'Sor Hueng', -57.25, 27.49, 'https://wanderlog.com/place/details/5673700'),
    ('โจ๊กสงขลา', 'Jok Songkhla', -52.82, -1.06, 'https://wanderlog.com/place/details/4608954'),
    ('ดาวเทียม', 'Dao Thiam', -51.73, 36.57, 'https://wanderlog.com/place/details/2680343'),
    ('กันเอง', 'Kan Eng', -45.66, 39.59, 'https://wanderlog.com/place/details/1624264'),
    ('อ้า', 'Ar', -55.31, 29.4, 'https://wanderlog.com'),
    ('ในรู', 'Nai Roo', -53.06, 23.14, 'https://wanderlog.com/place/details/1022599'),
    ('อาหารไทยเจ๊เล็ก สาย 2', 'Jaelek', -52.37, 45.83, 'https://wanderlog.com/place/details/2989191'),
    ('บ้านคุณปู่', 'Baan Khun Pu', -42.67, 25.48, 'https://wanderlog.com/place/details/2680303'),
    ('ป่ายาง', 'Pa Yang', -2.25, 34.26, 'https://wanderlog.com/place/details/2680364'),
    ('ครัวปะ-หยัด', 'Krua Pa-Yad', -24.87, 52.81, 'https://wanderlog.com/place/details/5145612'),
    ('อาหารบนเขา', 'Bon Khao', 41.87, -68.02, 'https://wanderlog.com/place/details/2103651'),
    ('เกียปิง', 'Jia Ping', -52.77, 42.91, 'https://wanderlog.com'),
    ('วอชิงตัน', 'Washington', -55.15, 38.43, 'https://wanderlog.com/place/details/4348909'),
    ('ต่อฮวด', 'Torhuad', -24.45, 20.51, 'https://wanderlog.com/place/details/7715974'),
    ('ครัวหาดใหญ่', 'Hatyai Kitchen', -11.43, 14.81, 'https://wanderlog.com/place/details/18832392'),
    ('เดอะ เติร์ด', 'The Third', -22.33, 7.62, 'https://wanderlog.com/place/details/12273272'),
    ('ส้มตำหัวไม้', 'Hua Mai', -18.06, 38.85, 'https://wanderlog.com/place/details/4831855'),
    ('ช่องเขาซีฟู้ด', 'Chong Khao', -11.59, 24.12, 'https://wanderlog.com/place/details/1624285'),
    ('Bankampu', '', -39.64, 41.85, 'https://wanderlog.com/place/details/1624351'),
    ('เจ๊มะนาว ปูไข่ดอง', 'J. Ma Now', -35.29, 68.39, 'https://wanderlog.com/place/details/4831879'),
    ('บุฟเฟ่ต์ริมน้ำ กะทะร้อน', 'Rimnam', -85.04, 21.55, 'https://wanderlog.com/place/details/1624322'),
    ('ริมรั้ว กะทะร้อน', 'Rim Rua', -0.32, -35.45, 'https://wanderlog.com/place/details/1038376'),
    ('คลองแห บุฟเฟต์ ทะเลเผา', 'Khlong Hae', -63.43, -66.13, 'https://wanderlog.com/place/details/4290590'),
    ('หมูกระทะแป๊ะยิ้ม', 'Paeyim', -42.72, 19.85, 'https://wanderlog.com/place/details/4552064'),
    ('Nikudake', '', -10.02, 24.79, 'https://wanderlog.com/place/details/14418926'),
    ('โซล บาร์บีคิว', 'Seoul', -36.96, 10.3, 'https://wanderlog.com/place/details/10908659'),
    ('ร้านอาหารฮามิด', 'Hamid', -48.95, 31.16, 'https://wanderlog.com/place/details/3460634'),
    ('ร้านอาหารกลันตัน', 'Kelantan', -46.64, 36.01, 'https://wanderlog.com/place/details/4290701'),
    ('ตำรับมุสลิม', '', -54.31, 45.8, 'https://wanderlog.com'),
    ('บ้านครัว', 'Ban Khrua', -85.89, 45.49, 'https://wanderlog.com/place/details/5251793'),
    ('หนมจีน ณ ภูเก็ต', 'Nomjeen', -8.51, 11.46, 'https://wanderlog.com/place/details/4780755'),
    ('โรตี ดิฟอเรส', 'De Forest', 33.33, 62.28, 'https://wanderlog.com/place/details/5051714'),
    ('กูโรตีชาชัก', 'Gu Roti', -29.17, 4.88, 'https://wanderlog.com/place/details/6807495'),
    ('มันเดือย หน้าสถานีรถไฟ', 'Mun Duey', -59.29, 40.87, 'https://wanderlog.com/place/details/3010436'),
    ('ชีวิตชีวา', 'Cheevit Cheeva', -21.16, 26.38, 'https://wanderlog.com/place/details/3789657'),
    ('ไอศกรีมไทย-ไท', 'Thai-Tai', -42.72, 36.86, 'https://wanderlog.com/place/details/3010457'),
    ('บัวลอยแป๊ะอ้วน', 'Paeauan', -36.04, 25.53, 'https://wanderlog.com/place/details/5052739'),
    ('ป้าแอ๊ะนมสด', 'Pa-Ad', -47.84, 37.74, 'https://wanderlog.com/place/details/1624267'),
    ('Have a bread day', '', -80.08, 37.18, 'https://wanderlog.com/place/details/9870647'),
    ('โลเคิลส์', 'Locals.hdy', -10.39, 30.68, 'https://wanderlog.com/place/details/1987807'),
    ('Lagom House', '', -42.51, -3.34, 'https://wanderlog.com/place/details/4658600'),
    ('ไทยอรุณรังนก', 'Thai Aroon', -44.28, 48.33, 'https://wanderlog.com'),
    ('แมคโดนัลด์', "McDonald's", -50.25, 31.95, 'https://wanderlog.com/place/details/1624275'),
    ('แมคโดนัลด์', "McDonald's", -34.63, 52.76, 'https://wanderlog.com/place/details/3072617'),
    ('ทันจิ ราเมง', 'Tanji', -36.83, 17.38, 'https://wanderlog.com/place/details/5301949'),
    ('คาเฟ่ อเมซอน', 'Café Amazon', -54.68, 27.97, 'https://wanderlog.com/place/details/4785479'),
]

# ---- brands that go by another name now ----
# (words in the name or the second line, the name, the second line, where from)
CALLED = [
    (r'^tesco|^เทสโก้', 'โลตัส', "Lotus's", 'https://corporate.lotuss.com'),
    (r'^ธนาคาร(?:ทหารไทย|ธนชาต)', 'ธนาคารทีเอ็มบีธนชาต', 'ttb', 'https://www.ttbbank.com'),
    (r'^kerry express', 'KEX Express', '', 'https://th.kex-express.com'),
    (r'^บริษัท กสท', 'โทรคมนาคมแห่งชาติ', 'NT', 'https://www.ntplc.co.th'),
    (r'^บี-?ควิก เอสโซ่', 'บี-ควิก', 'B-Quik', 'https://www.b-quik.com'),
]
# the same place under a second name: (words, x, z, how far around)
TWICE = [(r'^icbc$', -4.4, -2.9, 1), (r'^eveandboy', 28.39, -31.34, 0.5), (r'uniqlo|ยูนิโค', 29.1, -30.8, 0.8), # (the last two: their names are on the whole house, NEW_SIGNS)
         (r'^โลตัสเอ็กเพรส', -23.1, 61.3, 1), (r'^the wisdom lounge', -16.9, 70.1, 1)]

# ---- the map: places that are new, or had no name yet ----
# (the name, its sort, x, z, where from)
PLACES = [
    ('จี แกเธอร์ (g gather)', 'mall', -8.3, 57.0, 'https://www.greenwaynightmarket.com/shops/g-gather/'),
    ('อินดิโก้ เซ็นเตอร์', 'mall', -43.6, 54.4, 'https://www.openstreetmap.org'),
    ('โอ๊ควูด เซ็นทรัล หาดใหญ่ (เปิดต้นปี 2027)', 'hotel', -17.342, 68.541, 'https://www.discoverasr.com/en/oakwood/thailand/oakwood-central-hat-yai'),
    ('ตึกศูนย์อุบัติเหตุ รพ.หาดใหญ่', 'hospital', -60.57, 4.53, 'https://www.openstreetmap.org'),
    ('ตลาดฟลอริดา', 'market', -51.2, 54.9, 'https://www.openstreetmap.org'),
]
# hotels that our map has at the wrong place
MOVED = {'โรงแรมหรรษา เจบี': (-38.94, 11.9)}
# hotels that opened since 2023 (read on their pages at Trip.com): the name, x, z, where from
HOTELS = [
    ('โรงแรมหาดใหญ่ ฮาวร์', -52.83, 42.35, 'https://sg.trip.com/hotels/hat-yai-hotel-detail-135674555/hatyai-hour-hotel/'),
    ('โรงแรมเฟาวน์เทน วิว', -50.55, 11.85, 'https://sg.trip.com/hotels/hat-yai-hotel-detail-136536964/fountain-view-hotel/'),
    ('โรงแรมเออร์เบินลี', -53.3, 32.4, 'https://in.trip.com/hotels/hat-yai-hotel-detail-123796761/urbanli-hatyai-hotel/'),
    ('ซีซี โฮเทล', -41.06, 24.9, 'https://in.trip.com/hotels/hat-yai-hotel-detail-125413546/cc-hotel-hatyai/'),
    ('สแน็ป แมนชั่น', -22.65, 1.62, 'https://sg.trip.com/hotels/hat-yai-hotel-detail-135987220/snap-mansion-hatyai/'),
    ('โรงแรมหาดใหญ่ มิตรทาวน์', -30.6, 52.8, 'https://in.trip.com/hotels/hat-yai-hotel-detail-117741348/hatyai-midtown-hotel/'),
    ('เทอร็อค บูทีคสเตย์', -54.7, 30.6, 'https://sg.trip.com/hotels/hat-yai-hotel-detail-136093900/terroc-boutique-stay-hat-yai/'),
]
# large signs: (words in the sign, what is replaced, by what)
SIGNS = [
    (r'^MAGIC MUSEUM', r'^MAGIC MUSEUM HATYAI$', 'MAGIC THEATER & MUSEUM'),
    (r'^ตลาดหาดใหญ่พลาซ่า$', r'^ตลาดหาดใหญ่พลาซ่า$', 'ตลาดพลาซ่า 2'),
]
CAPTIONS = {
    'หอนาฬิกาหาดใหญ่': 'โฉมใหม่ปี 2026 แผ่นเหล็กฉลุลายดอกไม้หุ้มหอเดิม หน้าจัตุรัสนครหาดใหญ่',
    'วงเวียนน้ำพุ': 'โฉมใหม่ สระโค้งกรุกระเบื้องน้ำเงินหกสระ นั่งเล่นรอบน้ำพุได้',
    'ตลาดกิมหยง': 'ตลาดเก่ากลางเมือง ข้างถนนเพชรเกษมเชิงสะพานข้ามทางรถไฟ',
}
LANDMARKS = [
    {'kind': 'nora', 'name': 'โนรา ไนท์มาร์เก็ต', 'caption': 'ตลาดกลางคืนแห่งใหม่ เปิดเมื่อ 4 กรกฎาคม 2026 ในสวนหย่อมริมถนนธรรมนูญวิถี ข้างศูนย์วัฒนธรรมไทย-จีน', 'at': [-31.2, 35.09], 'high': 7, 'clear': 0.01},
    {'kind': 'chinagate', 'name': 'ซุ้มประตูไชน่าทาวน์', 'caption': 'ซุ้ม 中國城 คร่อมถนนศุภสารรังสรรค์ ขับรถลอดได้ ข้างสวนหย่อมศุภสารรังสรรค์', 'at': [-31.95, 23.751], 'high': 14, 'clear': 0.01},
    {'kind': 'dragonpillar', 'name': 'เสามังกร ท่งเซียเซี่ยงตึ๊ง', 'caption': 'เสาหินแกรนิตแกะสลักมังกรพัน สูงราว 24 เมตร หน้ามูลนิธิมิตรภาพสามัคคี สมโภชกุมภาพันธ์ 2026', 'at': [-37.7275, 22.745], 'high': 26, 'clear': 0.01},
]
def grove(x, z, trees, palms=()):
    """trees where the picture from space has them: [x, z, half as wide as the crown], palms: [x, z, size], in metres from a place"""
    return {'kind': 'grove', 'at': [x, z], 'a': 0, 'trees': [list(t) for t in trees], 'tall': [list(t) for t in palms]}
NEW_SIGNS = [
    # ดูโฮม: one hall of 190 by 137 metres whose front hangs over the cars, its gate, its roof (the picture from space; 388 ถนนกาญจนวณิชย์:
    # https://www.dohome.co.th/p/branch-dohome-hat-yai)
    # Hatyai Village: the yellow house of EVEANDBOY, to the street and to the car park; the white hall of UNIQLO; the tables of the café
    {'kind': 'store', 'at': [28.108, -32.222], 'a': 3.1416, 'text': ['EVEANDBOY'], 'on': 21.4, 'band': 0xf4cf1c, 'face': 0x16171a, 'ways': [[28.5, -32.32, 0.15], [30.53, -31.36, 0.13]]},
    {'kind': 'store', 'at': [28.135, -31.5755], 'a': 0.006, 'text': ['EVEANDBOY'], 'on': 20.4, 'band': 0xf4cf1c, 'face': 0x16171a, 'porch': 12},
    {'kind': 'store', 'at': [29.853, -30.935], 'a': 1.6335, 'text': ['UNIQLO'], 'on': 26.6, 'band': 0xf3f3f1, 'face': 0xd5121b, 'porch': 14},
    {'kind': 'eat', 'at': [28.69, -30.99], 'a': 0.1, 'across': 3, 'along': 2},
    {'kind': 'dohome', 'at': [31.624, -53.0215], 'a': 1.2711, 'on': 136.4, 'gate': 49.2, 'hedges': [[47.4, 16.36, -30, 18.85], [-39, 19.14, -70.5, 20.15]], 'roof': [[42.1, -194.1], [-72.5, -190.6]], 'sun': [-62, -16.4, -46, -187], 'ways': [[31.824, -52.093, 0.11], [32.53, -54.5, 0.13]]},
    # โนรา ไนท์มาร์เก็ต, since 4 July 2026 in the park along ถนนธรรมนูญวิถี (https://www.reporternews5.com/archives/74113, and its look since
    # 30 October: https://www.seingmualchon.com/191467/): the beds of the park as the picture from space has them, the kitchen,
    # tables, strings of bulbs, and the trees round it. The stalls: ROWS
    {'kind': 'bed', 'at': [-35.224, 35.297], 'a': 0.094, 'wide': 45, 'deep': 6.5, 'trees': [[-15, -0.5, 2.2], [-4, 0.4, 2.4], [3, -0.6, 2.7], [9.5, 0.3, 2.5], [16, -0.4, 2.8]], 'tall': [[-20, 0, 1.3], [20.5, 0.4, 1.5]]},
    {'kind': 'bed', 'at': [-33.953, 35.168], 'a': 0.094, 'wide': 32, 'deep': 7, 'trees': [[-9.5, -0.5, 2.3], [-3, 0.4, 2.6], [3.5, -0.4, 2.4], [9.5, 0.3, 2.7]], 'tall': [[-14, 0, 1.4], [14, 0.3, 1.5]]},
    {'kind': 'bed', 'at': [-32.833, 35.06], 'a': 0.094, 'wide': 31, 'deep': 7, 'trees': [[-9, 0.4, 2.6], [-2.5, -0.5, 2.4], [4, 0.3, 2.7], [9.5, -0.4, 2.2]], 'tall': [[-13.5, 0, 1.5], [13.5, 0.2, 1.6]]},
    {'kind': 'bed', 'at': [-31.707, 34.955], 'a': 0.094, 'wide': 29, 'deep': 7, 'trees': [[-8, -0.4, 2.4], [-1.5, 0.5, 2.6], [5, -0.4, 2.5]], 'tall': [[-12.5, 0.2, 1.5], [11.5, 0, 1.7]]},
    {'kind': 'bed', 'at': [-30.604, 34.857], 'a': 0.094, 'wide': 30, 'deep': 7, 'trees': [[-4.5, 0.4, 2.5], [2, -0.5, 2.7], [8.5, 0.3, 2.4]], 'tall': [[-12, 0, 1.6], [13, 0.2, 1.4]]},
    {'kind': 'bed', 'at': [-29.4, 34.772], 'a': 0.094, 'wide': 50, 'deep': 8, 'trees': [[-18, 0.5, 2.6], [-11, -0.6, 2.8], [-4, 0.6, 2.5], [3, -0.5, 2.9], [10, 0.5, 2.6], [17, -0.4, 2.7]], 'tall': [[-23, 0, 1.5], [22.5, 0, 1.5]]},
    {'kind': 'nora', 'at': [-31.158, 34.93], 'a': 0.094, 'wide': 11.8, 'deep': 5.6},
    {'kind': 'eat', 'at': [-32.256, 34.985], 'a': 0.094, 'across': 4, 'along': 2},
    {'kind': 'eat', 'at': [-33.97, 35.415], 'a': 0.0, 'across': 5, 'along': 2},
    # its slabs of concrete, painted anew in February 2026 (https://www.thaipost.net/district-news/952178/)
    {'kind': 'slab', 'at': [-34.51, 35.315], 'a': 0.094, 'look': 0, 'arbor': 1},
    {'kind': 'slab', 'at': [-33.387, 35.205], 'a': 0.094, 'look': 1},
    {'kind': 'slab', 'at': [-30.122, 34.885], 'a': 0.094, 'look': 2},
    {'kind': 'festoon', 'at': [-32.256, 35.06], 'a': 0.094, 'ends': [[-13.2, 4.6], [-7.2, -5.6], [7.2, -5.6], [13.2, 4.4]]},
    {'kind': 'festoon', 'at': [-31.164, 35.035], 'a': 0.094, 'ends': [[-13.4, 1.6], [13.4, 1.4]]},
    {'kind': 'festoon', 'at': [-30.0, 34.975], 'a': 0.094, 'ends': [[-12.6, -0.6], [13.2, 0.8]]},
    grove(-32.0, 35.5, [[-28.6, 4.5, 6.5], [41.7, 0, 6.2], [28.3, -0.4, 5], [50, -2.5, 4.2], [75, -1.7, 4.8], [84.6, -2.9, 3.4], [33.3, 31.3, 6], [22.9, 40.4, 5], [-135.4, 0, 2.8], [-112.1, -0.4, 3.6], [-91.7, -1.3, 2.6]], [[-76.7, -2.1, 1.6], [-59.2, -9.6, 1.5]]),
    {'kind': 'carport', 'at': [-32.1, 35.565], 'a': 0.077, 'wide': 21, 'deep': 5.2, 'high': 2.8, 'cars': 0},
    # the red roofs beside it
    {'kind': 'shrine', 'at': [-33.43, 35.985], 'a': 3.1416, 'on': 14, 'text': ['ศูนย์วัฒนธรรมไทย-จีน']},
    # สวนหย่อมศุภสารรังสรรค์ beside the gate of Chinatown, and the large tree across the street
    grove(-34.3, 23.6, [[-40.1, -3.4, 6.1], [-34.5, 0.5, 5.5], [-57.8, 1.9, 5.5], [-48, 5.1, 4.3], [-12.5, -20.8, 5.5], [-12.7, -8.9, 4.3], [-20.9, -0.8, 4.9], [-10.7, -0.9, 4.3], [-1.3, -0.9, 4.3], [11.5, -3.5, 5.5], [20, -4.9, 4.3],
        [3.9, -26, 6.1], [11.9, -34, 6.1], [19.5, -34.8, 5.5], [20.8, -21.5, 5.5], [9.3, -16, 6.1], [0, -14.9, 4.3], [36, -33, 6], [43.5, -34.5, 5.4], [31.2, -15.7, 3.1], [50.2, -23.5, 5.5], [58.1, -31.3, 7.4], [61, -19.5, 5.8], [56.8, -8.8, 5.5], [13.2, 22.8, 8]]),
    {'kind': 'chinagate', 'at': [-31.95, 23.751], 'a': -1.5261, 'half': 7.55, 'couplet': '合順向善縱橫萬里錦繡中泰創未來'},
    {'kind': 'dragonpillar', 'at': [-37.7275, 22.745], 'a': 0.0887},
    # the rest of the foundation ท่งเซียเซี่ยงตึ๊ง as the picture from space shows it: shrine, arched hall, pavilions, gate, terrace
    {'kind': 'tongsia', 'at': [-38.03, 23.245], 'a': 1.6461, 'y': 0},
    {'kind': 'barrel', 'at': [-38.03, 22.415], 'a': 1.6461, 'wide': 32.5, 'deep': 30.5, 'high': 12.6, 'y': 0},
    {'kind': 'tilepavilion', 'at': [-37.66, 22.85], 'a': 1.6461, 'wide': 5.4, 'deep': 8.2, 'high': 5.6, 'y': 0},
    {'kind': 'tilepavilion', 'at': [-37.66, 23.69], 'a': 1.6461, 'wide': 3.2, 'deep': 3.2, 'high': 4.4, 'y': 0},
    {'kind': 'tilepavilion', 'at': [-37.65, 23.89], 'a': 1.6461, 'wide': 3.2, 'deep': 3.2, 'high': 4.4, 'y': 0},
    {'kind': 'tonggate', 'at': [-37.815, 23.975], 'a': 0.0836, 'half': 5.5, 'y': 0},
    {'kind': 'tongterrace', 'at': [-37.34, 23.72], 'a': 0, 'y': 0, 'shrine': [3.6, -0.8], 'small': [-3.8, 6.2],
     'pts': [[-2.9, -10.6], [-9.3, -5.6], [-7.9, 9], [-4.6, 10.6], [5.8, 9.8], [7.8, 5], [7.8, -7], [4.6, -10.6]]},
    {'kind': 'rescue', 'at': [-37.4425, 22.387], 'a': 0.088, 'on': 13.5, 'wide': 13.5},
    # the tent of the market between the clock tower and the Plaza, as wide as the picture from space has it
    {'kind': 'marquee', 'at': [-54.39, 16.826], 'a': 1.535, 'wide': 43, 'deep': 27.5, 'y': 0},
    # Oakwood Central Hat Yai, a skin round the new house that houses.py puts up (roof: nothing else goes on top of it)
    {'kind': 'oakwood', 'at': [-17.342, 68.541], 'a': 2.6469, 'wide': 44.4, 'deep': 16.2, 'high': 57.2, 'roof': True},
    # the new parking block of the hospital with a pitch in its roof, and the white roof over the courts of โรงเรียนแสงทองวิทยา
    {'kind': 'decks', 'at': [-57.423, 2.993], 'a': 0.0982, 'wide': 68, 'deep': 39, 'y': 0, 'roof': True},
    # the open roofs over Makro's car park, and the one over the way from there to the door
    {'kind': 'carport', 'at': [-7.68, 75.228], 'a': -0.317, 'wide': 82.8, 'deep': 11.2},
    {'kind': 'carport', 'at': [-8.008, 75.507], 'a': -0.3065, 'wide': 68.8, 'deep': 11.2},
    {'kind': 'carport', 'at': [-8.148, 75.895], 'a': -0.312, 'wide': 67.5, 'deep': 11.2},
    {'kind': 'carport', 'at': [-8.21, 76.315], 'a': -0.3025, 'wide': 68.5, 'deep': 11.2},
    {'kind': 'carport', 'at': [-8.357, 76.735], 'a': -0.3112, 'wide': 74.6, 'deep': 11.2},
    {'kind': 'carport', 'at': [-7.22, 76.25], 'a': -0.3148, 'wide': 18.8, 'deep': 5, 'high': 3.6, 'cars': 0},
    {'kind': 'membrane', 'at': [-42.184, 34.093], 'a': 0.1149, 'wide': 34, 'deep': 62, 'y': 0},
    # the new building of ตลาดพลาซ่า 2, all round its house
    {'kind': 'plaza2', 'at': [-59.04, 16.705], 'a': 0, 'wide': 126, 'deep': 58, 'high': 15.2, 'text': ['ตลาดพลาซ่า 2', 'PLAZA MARKET 2']},
    # จี แกเธอร์: its front on ถนนกาญจนวณิชย์, and the sides towards the night market
    {'kind': 'ggather', 'at': [-8.168, 56.981], 'a': 1.2201, 'on': 36.4, 'wide': 36.4, 'high': 9.4},
    {'kind': 'ggather', 'at': [-9.021, 56.888], 'a': 2.881, 'on': 38.8, 'wide': 38.8, 'high': 9.4, 'market': 1},
    {'kind': 'ggather', 'at': [-8.467, 56.724], 'a': -1.9238, 'on': 25.3, 'wide': 25.3, 'high': 9.4, 'market': 1},
    {'kind': 'mall', 'at': [-7.605, 51.797], 'a': 3.1108, 'on': 27.1, 'high': 9.4, 'text': ['INDIGO CENTER', 'อินดิโก้ เซ็นเตอร์'], 'paint': [0x2b2f6b, 0xffffff]},
    # ท็อปส์ in Robinson after the works of 2026
    {'kind': 'tops', 'at': [-57.882, 38.064], 'a': -1.4298, 'on': 15, 'wide': 15},
    # พลัส เพชรเกษม, thirty floors beside Big C Extra (the builder's plans and photos: https://sereneproperty.com/2019/phetkasem/), its board
    {'kind': 'plus', 'at': [-8.822, -4.663], 'a': 0.103, 'y': 0, 'roof': True},
    {'kind': 'billboard', 'at': [-7.035, -3.91], 'a': 0.0907, 'wide': 17.6, 'high': 10},
    # the steam engine before the station, the quail of the floating market
    {'kind': 'engine32', 'at': [-60.28, 36.86], 'a': 1.691},
    {'kind': 'quail', 'at': [-43.9, -75.2], 'a': 3.1416},
]
# the stalls of โนรา ไนท์มาร์เก็ต on both sides of ถนนสามชัย, whose people have the lane for themselves: [what they sell, from where, to where], each
# row seen from the left to the right by those who buy
WALK = [4039]
ROWS = [
    ('food', [-32.03, 35.126, -30.55, 35.013]), ('night', [-30.33, 35.008, -29.05, 35.05]), ('both', [-32.92, 35.253, -32.2, 35.15]),
    ('night', [-30.5, 35.262, -32.02, 35.377]), ('food', [-29.55, 35.284, -30.33, 35.259]),
]
# signs of before that the new ones take the place of: kind, x, z
OLD_SIGNS = [('arch', -60.731, 16.904), ('shrine', -37.954, 22.402), ('mall', -47.54, 49.06), ('store', 30.615, -53.39)]
# petrol stations that stand elsewhere than they did in the plan (the picture from space; its sign is in a photo of December 2026)
STATIONS = {'บางจาก ถนนเพชรเกษม':
    {'brand': 'bcp', 'name': 'บางจาก ถนนเพชรเกษม', 'at': [-5.179, -4.035], 'roofs': [{'at': [-5.179, -4.035], 'a': 0.12, 'size': [16.9, 35], 'lanes': 'n', 'islands': [[-4, -10.5], [-4, 0], [-4, 10.5], [4, -10.5], [4, 0], [4, 10.5]]}], 'sign': {'kind': 'totem', 'at': [-4.676, -3.594], 'a': 1.6775}, 'yard': [[-5.687, -3.46], [-5.677, -3.461], [-5.697, -3.359], [-5.378, -3.393], [-5.419, -3.489], [-5.076, -3.526], [-5.095, -3.423], [-4.777, -3.457], [-4.817, -3.554], [-4.748, -3.561], [-4.783, -3.98], [-4.912, -4.247], [-4.975, -4.744], [-5.711, -4.665]], 'gone': [29553, 29552]}}
# open ground that is laid otherwise today: a point in it, what it is now. (The square of the clock tower: bricks since 2025.
# The courts of โรงเรียนแสงทองวิทยา under their new roof)
GROUNDS = [(-54.4, 16.9, 'brick'), (-42.3, 34.2, 'yard'), (-40.8, 34.1, 'park'), (-8.5, 75.5, None), (31.37, -53.15, None)]
def oval(x, z, half, r, turn, n=12):
    """the outline of a running track: two straights, half a circle at each end"""
    c, s = math.cos(turn), math.sin(turn)
    p = [(side * half + r * math.cos(a), r * math.sin(a)) for side, a0 in ((1, -math.pi / 2), (-1, math.pi / 2)) for a in (a0 + math.pi * i / n for i in range(n + 1))]
    return [[round(x + c * u - s * v, 3), round(z + s * u + c * v, 3)] for u, v in p]
# ground that is new: the yards of the foundation ท่งเซียเซี่ยงตึ๊ง and of the hotel beside Central
NEW_GROUNDS = [
    # the paved park of โนรา ไนท์มาร์เก็ต between ถนนธรรมนูญวิถี and ถนนสามชัย
    {'kind': 'yard', 'of': 'now', 'points': [[-28.62, 34.545], [-29.31, 34.618], [-35.24, 35.178], [-35.9, 35.23], [-36.0, 35.4], [-35.76, 35.53], [-34.04, 35.627], [-33.53, 35.525], [-32.93, 35.255], [-32.11, 35.138], [-30.42, 35.008], [-28.92, 35.055], [-28.58, 34.95]]},
    {'kind': 'yard', 'of': 'now', 'points': [[-37.79, 22.7], [-37.24, 22.66], [-37.12, 23.88], [-37.2, 23.96], [-37.68, 23.98]]},
    {'kind': 'yard', 'of': 'now', 'points': [[-17.640, 67.780], [-16.542, 68.372], [-16.896, 69.027], [-17.994, 68.435]]},
    # the plot of พลัส เพชรเกษม, the yard of the shop where a petrol station was before
    {'kind': 'yard', 'of': 'now', 'points': [[-9.983, -5.05], [-7.728, -5.18], [-7.612, -3.29], [-8.38, -3.209], [-8.607, -4.302], [-9.889, -4.17]]},
    {'kind': 'yard', 'of': 'now', 'points': [[-6.98, -4.85], [-6.5, -4.9], [-6.42, -3.95], [-6.05, -3.9], [-6.0, -3.42], [-6.9, -3.33]]},
    # the running track of โรงเรียนแสงทองวิทยา round its pitch; the car park of Makro, and the tar below its roofs
    {'kind': 'track', 'of': 'now', 'points': oval(-40.765, 34.086, 0.498, 0.51, -0.096)},
    {'kind': 'pitch', 'of': 'now', 'points': oval(-40.765, 34.086, 0.498, 0.406, -0.096)},
    {'kind': 'lot', 'of': 'now', 'first': 0.06, 'cars': 0.3, 'points': [[-9.4, 76.6], [-11.98, 75.74], [-11.46, 73.84], [-8.75, 74.48]]},
    # Hatyai Village: cars before the long house, on both sides of the way in from the highway; the yard between all its houses
    {'kind': 'lot', 'of': 'now', 'first': -0.178, 'cars': 0.75, 'points': [[28.63, -31.665], [29.76, -31.665], [29.76, -31.46], [28.63, -31.46]]},
    {'kind': 'lot', 'of': 'now', 'first': -0.178, 'cars': 0.6, 'points': [[30.56, -31.98], [30.5, -31.5], [30.3, -31.5], [30.36, -31.98]]},
    {'kind': 'lot', 'of': 'now', 'first': -0.178, 'cars': 0.6, 'points': [[30.345, -31.2], [30.345, -30.5], [30.14, -30.5], [30.14, -31.2]]},
    {'kind': 'yard', 'of': 'now', 'points': [[27.3, -31.54], [28.4, -31.565], [28.4, -32.19], [28.58, -32.17], [28.625, -31.675], [28.63, -31.46], [29.76, -31.46], [29.76, -31.67], [29.79, -32.2], [29.84, -32.19], [29.86, -31.6], [29.88, -31.49], [29.95, -31.43], [30.2, -31.43], [30.26, -31.49], [30.26, -31.61], [30.2, -31.63], [30.2, -31.91], [30.14, -32.22], [30.36, -32.26], [30.36, -31.98], [30.3, -31.5], [30.5, -31.5], [30.54, -31.45], [30.5, -31.2], [30.345, -31.2], [30.14, -31.2], [30.14, -30.5], [29.89, -30.5], [29.89, -30.62], [29.85, -31.28], [28.85, -31.23], [28.87, -30.83], [28.64, -30.83], [28.57, -30.5], [28.55, -30.42], [28.27, -30.42], [28.275, -31.18], [27.3, -31.18]]},
    # the car parks of two single 7-Elevens and of a Mini Big C, the yard before a third one
    {'kind': 'lot', 'of': 'now', 'cars': 0.55, 'points': [[-98.23, 27.95], [-98.44, 27.5], [-98.12, 27.324], [-97.96, 27.324], [-97.91, 27.42], [-97.72, 27.856], [-97.78, 28.02], [-98.1, 28.16]]},
    {'kind': 'lot', 'of': 'now', 'cars': 0.5, 'points': [[16.34, 47.075], [15.93, 47.075], [15.92, 46.84], [16.35, 46.735]]},
    {'kind': 'yard', 'of': 'now', 'points': [[8.397, -65.704], [9.016, -65.704], [9.007, -65.139], [8.512, -65.139], [8.504, -64.67], [8.447, -64.798], [8.082, -64.824], [8.189, -65.144]]},
    {'kind': 'yard', 'of': 'now', 'points': [[-13.76, 13.34], [-13.5, 13.33], [-13.48, 13.89], [-13.74, 13.9]]},
    # the yard before DoHome
    {'kind': 'yard', 'of': 'now', 'points': [[31.118, -51.394], [31.567, -51.256], [31.773, -52.008], [31.826, -51.992], [31.876, -52.177], [31.824, -52.194], [32.32, -54.002], [32.37, -54.097], [32.438, -54.227], [32.546, -54.621], [32.061, -54.771], [32.012, -54.612], [32.106, -54.593]]},
    {'kind': 'tar', 'of': 'now', 'points': [[-9.4, 76.6], [-8.75, 74.48], [-6.2, 75.08], [-6.2, 75.6], [-6.9, 76.05], [-7.05, 76.7], [-7.0, 77.36]]},
]
# lanes that run otherwise: the one behind the new tower, and the ends of two across the yard of the petrol station, under its roof
ROADS = {1372: [[-10.64, -3.97], [-8.565, -4.11], [-8.34, -2.97]],
    949: [[-33.26, 35.52], [-32.93, 35.84], [-32.84, 36.1], [-32.82, 36.42]], 902: [[-32.06, 38.53], [-32.47, 36.54], [-32.82, 36.42]], # (beside ศูนย์วัฒนธรรมไทย-จีน)
    3006: [[-5.189, -4.114], [-5.169, -3.956]], 3007: [[-5.149, -4.118], [-5.129, -3.96]]}
# a street that is missing, from corner to corner of others: the one along Central to ถนนโชติวิทยะกุล 1
NEW_ROADS = [{'class': 'minor', 'name': '', 'points': [[-17.67, 66.79], [-18.03, 67.53], [-14.36, 69.36]]}]
# canals that run below the ground: คลองเตย under สวนหย่อมธรรมนูญวิถี (the picture from space: a paved park from end to end)
COVERED = [15]
# sights that stand elsewhere than the map has them. (The clock tower: by the street. Streets, houses and pavilions round the
# square all lie 6 to 8 m west of the picture from space; it is put where it stands among them)
SIGHTS_AT = {'หอนาฬิกาหาดใหญ่': [-53.865, 16.755]}
STARTS = [
    {'name': 'โนรา ไนท์มาร์เก็ต', 'of': 'โนรา ไนท์มาร์เก็ต', 'from': [-29.2, 35.16, 3.16], 'see': [-31.0, 35.17]},
    {'name': 'ซุ้มไชน่าทาวน์', 'of': 'ซุ้มประตูไชน่าทาวน์', 'from': [-34.2, 24.0, -0.083], 'see': [-31.95, 23.75]},
]
