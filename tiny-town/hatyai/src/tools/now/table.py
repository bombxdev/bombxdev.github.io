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
TWICE = [(r'^icbc$', -4.4, -2.9, 1), (r'^โลตัสเอ็กเพรส', -23.1, 61.3, 1), (r'^the wisdom lounge', -16.9, 70.1, 1)]

# ---- the map: places that are new, or had no name yet ----
# (the name, its sort, x, z, where from)
PLACES = [
    ('จี แกเธอร์ (g gather)', 'mall', -8.3, 57.0, 'https://www.greenwaynightmarket.com/shops/g-gather/'),
    ('อินดิโก้ เซ็นเตอร์', 'mall', -43.6, 54.4, 'https://www.openstreetmap.org'),
    ('โอ๊ควูด เซ็นทรัล หาดใหญ่ (เปิดต้นปี 2027)', 'hotel', -16.26, 71.41, 'https://www.discoverasr.com/en/oakwood/thailand/oakwood-central-hat-yai'),
    ('ตึกศูนย์อุบัติเหตุ รพ.หาดใหญ่', 'hospital', -60.57, 4.53, 'https://www.openstreetmap.org'),
    ('ตลาดเปิดท้ายฟลอริดา', 'market', -51.2, 54.9, 'https://www.openstreetmap.org'),
]
# hotels that our map has at the wrong place
MOVED = {'โรงแรมหรรษา เจบี': (-38.94, 11.9)}
# hotels that opened since 2023 (read on their pages at Trip.com): the name, x, z, where from
HOTELS = [
    ('โรงแรมหาดใหญ่ ฮาวร์', -52.83, 42.35, 'https://www.trip.com/hotels/hat-yai-hotel-detail-113227428/'),
    ('โรงแรมเฟาวน์เทน วิว', -50.55, 11.85, 'https://www.trip.com'),
    ('โรงแรมเออร์เบินลี', -53.3, 32.4, 'https://www.trip.com'),
    ('ซีซี โฮเทล', -41.06, 24.9, 'https://www.trip.com'),
    ('สแน็ป แมนชั่น', -22.65, 1.62, 'https://www.trip.com'),
    ('โรงแรมหาดใหญ่ มิดทาวน์', -30.6, 52.8, 'https://www.trip.com'),
    ('โรงแรมเทอร็อค', -54.7, 30.6, 'https://www.trip.com'),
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
    {'kind': 'chinagate', 'name': 'ซุ้มประตูไชน่าทาวน์', 'caption': 'ซุ้ม 中國城 คร่อมถนนศุภสารรังสรรค์ ขับรถลอดได้ ข้างสวนหย่อมศุภสารรังสรรค์', 'at': [-31.95, 23.751], 'high': 14, 'clear': 0.01},
    {'kind': 'dragonpillar', 'name': 'เสามังกร ท่งเซียเซี่ยงตึ๊ง', 'caption': 'เสาหินแกรนิตแกะสลักมังกรพัน สูงราว 24 เมตร หน้ามูลนิธิมิตรภาพสามัคคี สมโภชกุมภาพันธ์ 2026', 'at': [-37.7275, 22.745], 'high': 26, 'clear': 0.01},
]
NEW_SIGNS = [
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
    {'kind': 'marquee', 'at': [-54.5, 16.81], 'a': 1.5539, 'wide': 38, 'deep': 8, 'y': 0},
    # Oakwood Central Hat Yai, a skin round the new house that houses.py puts up
    {'kind': 'oakwood', 'at': [-17.342, 68.541], 'a': 2.6469, 'wide': 44.4, 'deep': 16.2, 'high': 57.2},
    # the new building of ตลาดพลาซ่า 2, all round its house
    {'kind': 'plaza2', 'at': [-59.04, 16.705], 'a': 0, 'wide': 126, 'deep': 58, 'high': 15.2, 'text': ['ตลาดพลาซ่า 2', 'PLAZA MARKET 2']},
    # จี แกเธอร์: its front on ถนนกาญจนวณิชย์, and the sides towards the night market
    {'kind': 'ggather', 'at': [-8.168, 56.981], 'a': 1.2201, 'on': 36.4, 'wide': 36.4, 'high': 9.4},
    {'kind': 'ggather', 'at': [-9.021, 56.888], 'a': 2.881, 'on': 38.8, 'wide': 38.8, 'high': 9.4, 'market': 1},
    {'kind': 'ggather', 'at': [-8.467, 56.724], 'a': -1.9238, 'on': 25.3, 'wide': 25.3, 'high': 9.4, 'market': 1},
    {'kind': 'mall', 'at': [-7.605, 51.797], 'a': 3.1108, 'on': 27.1, 'high': 9.4, 'text': ['INDIGO CENTER', 'อินดิโก้ เซ็นเตอร์'], 'paint': [0x2b2f6b, 0xffffff]},
    # ท็อปส์ in Robinson after the works of 2026
    {'kind': 'tops', 'at': [-57.882, 38.064], 'a': -1.4298, 'on': 15, 'wide': 15},
    # the steam engine before the station, the quail of the floating market
    {'kind': 'engine32', 'at': [-60.28, 36.86], 'a': 1.691},
    {'kind': 'quail', 'at': [-43.9, -75.2], 'a': 3.1416},
]
# signs of before that the new ones take the place of: kind, x, z
OLD_SIGNS = [('arch', -60.731, 16.904), ('shrine', -37.954, 22.402)]
# open ground that is laid otherwise today: a point in it, what it is now. (The square of the clock tower: bricks since 2025)
GROUNDS = [(-54.4, 16.9, 'brick')]
# ground that is new: the yards of the foundation ท่งเซียเซี่ยงตึ๊ง and of the hotel beside Central
NEW_GROUNDS = [
    {'kind': 'yard', 'of': 'now', 'points': [[-37.79, 22.7], [-37.24, 22.66], [-37.12, 23.88], [-37.2, 23.96], [-37.68, 23.98]]},
    {'kind': 'yard', 'of': 'now', 'points': [[-18.1, 67.96], [-16.72, 68.705], [-16.95, 69.13], [-18.33, 68.385]]},
]
STARTS = [
    {'name': 'ซุ้มไชน่าทาวน์', 'of': 'ซุ้มประตูไชน่าทาวน์', 'from': [-34.2, 24.0, -0.083], 'see': [-31.95, 23.75]},
]
