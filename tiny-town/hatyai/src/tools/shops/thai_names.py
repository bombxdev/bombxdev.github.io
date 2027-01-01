# thai_names.py PLAN.json : places that OpenStreetMap only knows in English get their Thai names (in place)
import json, re, sys
f = sys.argv[1]; P = json.load(open(f))
T = {
 'Alive Cheevit Cheeva': 'อะไลฟ์ ชีวิตชีวา', 'Ban I-Tim': 'บ้านไอติม', 'Beef Noodle Shop': 'ก๋วยเตี๋ยวเนื้อเปื่อยโกตุ่ม', 'Black Canyon': 'แบล็คแคนยอน', 'Cafe Amazon': 'คาเฟ่ อเมซอน',
 'Cafe de Catcha': 'คาเฟ่แมว เดอแคทชา', 'Canteen': 'โรงอาหาร', 'Cha Phayom (Tee)': 'ชาพะยอม', 'Chailai Burger': 'ไฉไลเบอร์เกอร์', 'Char Koay Teow': 'ผัดก๋วยเตี๋ยวปีนัง', 'Chen loong Boat noodles': 'ก๋วยเตี๋ยวเรือ',
 'Chok Dee dimsum': 'โชคดีแต่เตี้ยม', 'City Duck': 'ซิตี้ ดั๊ก', 'Cooking Shop': 'ร้านอาหารตามสั่ง', 'Doi Chaang Cafe': 'กาแฟดอยช้าง', 'Dynasty': 'ภัตตาคารไดนาสตี้', 'Dé Van Cuisine': 'เดอ แวน คูซีน',
 'Florida Night Market': 'ตลาดโต้รุ่งฟลอริดา', 'Hamid restaurant': 'ร้านอาหารฮามิด', 'Hatyai Chinese Economy Rice': 'ข้าวแกงจีน', 'Hua Par mor fire': 'หัวปลาหม้อไฟ', 'Jok Songkhla': 'โจ๊กสงขลา', 'Kan Eng': 'ร้านกันเอง',
 'Kelantan restaurant': 'ร้านอาหารกลันตัน', 'Khrua Nong Noei': 'ครัวน้องเนย', 'Kowtom Naiyow': 'ข้าวต้มนายยาว', 'MK Restaurants': 'เอ็มเค สุกี้', 'Mai Mhorn': 'ร้านไม้หมอน', "Mc Donald's drive thru": 'แมคโดนัลด์ ไดรฟ์ทรู',
 "McDonald's": 'แมคโดนัลด์', 'Mixue': 'มี่เสวี่ย', 'Mookata': 'ร้านหมูกระทะ', 'Morning Market': 'ตลาดเช้า', 'Mr.Steak': 'มิสเตอร์สเต๊ก', 'Num Heng Vegetarian': 'ร้านอาหารเจนำเฮง', 'PSU Town': 'พีเอสยู ทาวน์',
 'Pad Thai Thai Ar-karn': 'ผัดไทยถนนไทยอาคาร', 'Palm Court': 'ห้องอาหารปาล์มคอร์ท', 'Phirom Fresh': 'ภิรมย์เฟรช', 'Potato Corner': 'โปเตโต้ คอร์เนอร์', 'Rocky Muslim': 'ร้านอาหารมุสลิมร็อคกี้', 'Rohana Restaurant muslim food': 'ร้านอาหารมุสลิมโรฮานา',
 'Roti De Forest': 'โรตี ดิฟอเรส', 'Salma restaurant': 'ร้านอาหารซัลมา', 'Satay stall': 'ร้านสะเต๊ะ', 'Seafood': 'ร้านอาหารทะเล', 'Seoul Korean BBQ': 'โซล เนื้อย่างเกาหลี', 'Shabu Shi': 'ชาบูชิ', 'Sizzler': 'ซิซซ์เล่อร์',
 'Sothern Coffee': 'เซาเทิร์น คอฟฟี่', 'Soy and taufu': 'ร้านน้ำเต้าหู้', 'Starbucks': 'สตาร์บัคส์', 'Suanchuensuk': 'สวนชื่นสุข', 'Sunny Vegan Hatyai': 'ซันนี่ วีแกน หาดใหญ่', 'Tasspun Bake Shop': 'ทัศปัณ เบคช็อป', 'The Fish Kitchen': 'ครัว ป.ปลา',
 'Tom Yam Noodle Soup': 'ก๋วยเตี๋ยวต้มยำ', 'Vegetarian Food': 'ร้านอาหารเจ', 'wet market': 'ตลาดสด', '新加坡肉骨茶': 'บะกุ๊ดเต๋สิงคโปร์', '炒河粉': 'ร้านผัดก๋วยเตี๋ยว', 'The Habita Cafe': 'เดอะ ฮาบิตา คาเฟ่',
 'Asia Grand Hotel': 'โรงแรมเอเชีย แกรนด์', 'Asian Hotel': 'โรงแรมเอเชี่ยน', 'B.P. Grand Tower Hotel': 'โรงแรมบี.พี. แกรนด์ ทาวเวอร์', 'Centara Hat Yai': 'โรงแรมเซ็นทารา หาดใหญ่', 'Crystal Hotel': 'โรงแรมคริสตัล',
 'Diamond Plaza Hotel': 'โรงแรมไดมอนด์ พลาซ่า', 'Friendlytel Hotel': 'โรงแรมเฟรนด์ลี่เทล', 'Full House': 'ฟูลเฮ้าส์', 'Genting Hat Yai Hotel': 'โรงแรมหาดใหญ่เก็นติ้ง', 'Hatyai Genting Hotel': 'โรงแรมหาดใหญ่เก็นติ้ง', 'Golden Crown Grand': 'โรงแรมโกลเด้น คราวน์ แกรนด์',
 'Grand Plaza Hotel': 'โรงแรมแกรนด์ พลาซ่า', 'HATYAI CHUCHADA HOTEL': 'โรงแรมหาดใหญ่ชัชฎา', 'Hansa Venetian Hotel': 'โรงแรมหรรษา เวเนเชี่ยน', 'Hat Yai Paradise Hotel': 'โรงแรมหาดใหญ่ พาราไดส์', 'Hatyai Green View': 'หาดใหญ่ กรีนวิว', 'Hotel President': 'โรงแรมเพรสซิเดนท์',
 'Ladda Guest House': 'ลัดดา เกสท์เฮ้าส์', 'Laem Thong Hotel': 'โรงแรมแหลมทอง', 'Lee Garden Hotel': 'โรงแรมลีการ์เดนส์', 'Leelawadee risort': 'ลีลาวดี รีสอร์ท', 'Leevana Hotel': 'โรงแรมลีวาน่า', 'Louise Guest House': 'หลุยส์ เกสท์เฮ้าส์', 'Merlin Grand Hotel': 'โรงแรมเมอร์ลิน',
 'Moonla Boutique': 'มูนล่า บูทีค', 'New Season Square': 'โรงแรมนิวซีซั่น สแควร์', 'PB Grand Hotel': 'โรงแรมพีบี แกรนด์', 'Pacific Residence': 'แปซิฟิค เรสซิเดนซ์', 'Rado Hotel': 'โรงแรมราโด', 'Red Planet Hotel': 'โรงแรมเรด แพลนเน็ต', 'Regency': 'โรงแรมเดอะ รีเจนซี่',
 'Richmann Resort Hotel': 'โรงแรมริชแมน รีสอร์ท', 'Sakura Grand View': 'โรงแรมซากุระ แกรนด์วิว', 'Sakura Hotel': 'โรงแรมซากุระ', 'THE THREE Lifestyle Living': 'เดอะ ทรี', 'TR Rock Hill': 'โรงแรมทีอาร์ ร็อคฮิลล์', 'The Bed Hotel Hatyai': 'โรงแรมเดอะเบด หาดใหญ่',
 'The Color Hotel': 'โรงแรมเดอะคัลเลอร์', 'The Habita Hatyai': 'โรงแรมเดอะ ฮาบิตา', 'The Ring Hotel': 'โรงแรมเดอะริง', 'The Weenee Boutique Resort': 'เดอะวีนี่ บูทีค รีสอร์ท', 'V Hotel & Resort': 'วี โฮเทล แอนด์ รีสอร์ท',
}
n = 0
for p in P['places']:
    t = T.get(p['name'])
    if t: n += 1; p['name'] = t
    if t == 'ร้านผัดก๋วยเตี๋ยว': p['cat'] = 'food'
open(f, 'w').write(json.dumps(P, ensure_ascii=False, separators=(',', ':')))
print('names in Thai', n, 'of', len(T), 'still Latin only', sum(not re.search('[\u0e00-\u0e7f]', p['name']) for p in P['places']))
