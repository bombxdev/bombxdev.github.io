# table.py: what is different in Hat Yai at the end of 2026, by hand, each line with where it is known from (read on 1 January 2027).
# The steps of this folder read it: shops.py (the shops on the streets), labels.py (the names on the map and on the towers).
# x, z are in units of the plan (41.667 m; x = (lng - 100.4905) * 2651.66, z = (7.018 - lat) * 2653.776).

# ---- the chains ----
# (the list of All the Places, the kind of the shop, the name on its board, the line under it, what it is called in the other lists,
#  the name on the map, the sort of the name on the map). A chain in here has exactly the branches of its own list.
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
]

# ---- what is called otherwise today ----
# (words, x, z, how far around, the name on the map, the name in Latin letters as it stands on the tower, where from)
NAMED = [
    (r'red ?planet|เรด ?แพลนเน็ต', -52.77, 41.52, 2, 'โรงแรมอีซี่ แพลนเนต หาดใหญ่', 'EASY PLANET', 'https://us.trip.com/hotels/hat-yai-hotel-detail-996830/easy-planet-hat-yai/review.html'),
    (r'sakura ?grand|ซากุระ ?แกรนด์', -51.41, 46.17, 2, 'โรงแรมญันนะตีย์ ฮาลาล', 'YANNATY HOTEL HALAL', 'https://us.trip.com/hotels/hat-yai-hotel-detail-45743725/yannaty-hotel/'),
    (r'siam ?center|สยามเซ็?นเตอร์', -54, 31, 6, 'โรงแรมสยามเซ็นเตอร์ ฮาลาล', 'SIAM CENTER HALAL HOTEL', 'https://www.reic.or.th/News/RealEstate/440393'),
    (r'\bj\.?b\.?\b.*hotel|เจ\.?บี\.?', -39, 12, 4, 'โรงแรมหรรษา เจบี', 'HANSA JB HOTEL', 'https://sg.trip.com/hotels/hat-yai-hotel-detail-1512414/hansa-jb-hotel-hatyai/review.html'),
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
