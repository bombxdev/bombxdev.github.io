"""Banks, petrol stations, 7-Elevens, supermarkets and stores at their real places.

Takes the plan of version 16 and writes one with
  1. the boards of the banks, 7-Elevens, small and large supermarkets, coffee and chicken shops where hatyai-brands.json has
     them (it was chosen by hand from three open sources; see there), instead of the older ones; what has closed or was
     named wrongly is gone
  2. their labels: `places`, with a category of its own for the convenience stores
  3. 25 petrol stations: `stations`, each with the roof over its pumps, the islands, the yard with its ways in, its sign,
     the houses of the plan that stood in the way, and its shop
  4. the wholesale stores that were missing, and the names on them

    python3 brands.py ../../output/hatyai-plan-v16.json new-plan.json
    node ../scripts/letters.mjs FONTS ../assets/letters.js new-plan.json      (the letters that the boards need)

The numbers of the buildings and roads are those of that plan.
"""
import json, math, os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
P = json.load(open(sys.argv[1]))
D = json.load(open(os.path.join(HERE, 'hatyai-brands.json')))
if P.get('stations'): sys.exit('this plan has its petrol stations already')
METRE = 1 / 41.667
B = P['buildings']
near = lambda x, z, u, v, r: math.hypot(x - u, z - v) < r

# ---- 1. petrol stations -------------------------------------------------------------------------------------------------
# Which stations there are, and whose: OpenStreetMap (26 December 2026), the branch lists of ปตท., เชลล์ and คาลเท็กซ์ in Overture
# Maps (release 2026-12-16.0), the entries of Meta and Foursquare there, checked against a survey of all stations of the
# district (Prince of Songkla University, 2012). All stations of Esso became บางจาก after August 2023.
# The roof over the pumps, the yard and the ways in follow the map where it has them: the outline of the roof (o), or of the
# house that the plan had in its place (h), or an outline found in pictures from above (g: Google Open Buildings and Microsoft
# in Overture Maps' buildings), or the lanes across the yard (w). Where they have nothing, the place of the parts on the plot is
# a likely one (?). The houses beside them are those of the plan, or simple shops of one storey, on such outlines if there are any.
#
# Everything is measured from the street: `at` is a point on its middle line, `along` the direction to the right for whoever
# looks at the station from there. Then [e, n] = so far along, so far away from the street, in units of the town.
#   roof: middle, turned by so many degrees, [along, deep] in metres, one drives under it along 'e' or 'n', and the islands with
#         the pumps, in metres from its middle (a third number: their length, else 5.5); then, where it matters, the side of
#         the lane that is always left free for you: 1 to the right, -1 to the left. `roof2`: a second one
#   yard: front edge, its left and right end, the ways in [from, to] with the edge of the asphalt they reach, and round the
#         back from right to left
#   sign: 'totem' (a board from the ground up) or 'mast', and where
#   gone: houses of the plan that are not there. shop: [e, n] corners, height in metres. boards: on the houses beside it
EDGE = {'major': 0.10, 'mid': 0.13, 'half': 0.055, 'minor': 0.09}
STATIONS = [
    dict(brand='ptt', name='ปตท. หาดใหญ่ใน', at=(-100.664, 46.429), along=(-0.9134, 0.4072), street='major',  # o; 1121 เพชรเกษม
         roof=((0.005, 0.855), 6.8, (16.3, 28.4), 'e', [(0, -10.5), (0, -3.5), (0, 3.5), (0, 10.5)]),
         yard=(0.26, -0.42, 0.72, [(-0.36, -0.10), (0.44, 0.70)], [(0.72, 0.5), (0.66, 0.8), (0.66, 2.36), (-0.42, 2.36)]),
         sign=('totem', 0.17, 0.215), gone=[110], shop=[([(-0.02, 1.50), (0.34, 1.50), (0.34, 1.74), (-0.02, 1.74)], 4.5)],
         boards=[('ฟิต ออโต้', 'motor', 0.16, 1.49)]),
    dict(brand='bcp', name='บางจาก หาดใหญ่ใน', at=(-80.558, 36.406), along=(-0.8240, 0.5665), street='major',  # h; 46/1 เพชรเกษม
         roof=((0.0, 0.60), 0, (14, 10.5), 'e', [(-3.6, 0), (3.6, 0)]),
         yard=(0.27, -0.33, 0.50, [(0.13, 0.40)], [(0.50, 0.90), (0.36, 0.91), (0.36, 0.97), (-0.41, 0.97), (-0.41, 0.73), (-0.33, 0.73)]),
         sign=('totem', -0.10, 0.225), gone=[15392],
         shop=[([(-0.17, 0.97), (0.24, 0.97), (0.24, 1.25), (-0.17, 1.25)], 10.5), ([(0.363, 0.912), (0.487, 0.906), (0.498, 1.189), (0.372, 1.192)], 4)],
         boards=[('อินทนิล', 'cafe', 0.12, 0.96)]),
    dict(brand='caltex', name='คาลเท็กซ์ บุญธรรมเซอร์วิส', at=(-80.514, 45.947), along=(0.5675, 0.8234), street='mid',  # o; 37/2 พลพิชัย
         roof=((-0.005, 0.420), 0, (28.8, 7.5), 'e', [(-8.5, 0), (0, 0), (8.5, 0)]),
         yard=(0.20, -0.54, 0.50, [(-0.54, -0.30), (0.22, 0.50)], [(0.50, 0.30), (0.46, 0.40), (0.46, 0.78), (-0.54, 0.78)]),
         sign=('mast', -0.03, 0.225), gone=[], shop=[([(0.067, 0.803), (0.316, 0.770), (0.335, 0.930), (0.087, 0.963)], 4)]),
    dict(brand='ptt', name='ปตท. ถนนเพชรเกษม', at=(-75.152, 32.323), along=(0.8176, -0.5758), street='major',  # o; 50/18 เพชรเกษม
         roof=((0.010, 0.470), 0, (9.2, 15.8), 'n', [(0, -3.9), (0, 3.9)]),
         yard=(0.20, -0.42, 0.32, [(-0.42, -0.16), (0.06, 0.32)], [(0.32, 0.95), (-0.20, 0.95), (-0.42, 0.60)]),
         sign=('totem', 0.01, 0.215), gone=[38691], boards=[('คาเฟ่ อเมซอน', 'cafe', 0.32, 0.62)]),
    dict(brand='ptt', name='ปตท. ถนนราษฎร์อุทิศ', at=(-75.455, 38.178), along=(0.4731, 0.8810), street='half',  # w, ?; 226 ราษฎร์อุทิศ
         roof=((-0.17, 0.46), 0, (24, 13), 'n', [(-8, 0), (0, 0), (8, 0)]),
         yard=(0.15, -0.72, 0.75, [(-0.70, -0.44), (0.05, 0.32)], [(0.75, 0.36), (0.77, 1.20), (0.60, 1.30), (-0.72, 1.30)]),
         sign=('totem', -0.17, 0.17), gone=[],
         shop=[([(0.25, 0.46), (0.41, 0.46), (0.41, 0.80), (0.25, 0.80)], 4.5), ([(0.757, 0.363), (1.169, 0.350), (1.195, 1.190), (0.784, 1.203)], 4.5)],
         boards=[('เค เอฟ ซี', 'food', 0.33, 0.45), ('คาเฟ่ อเมซอน', 'cafe', 0.24, 0.6), ('7-ELEVEN', 'seven', 0.75, 0.60)]),
    dict(brand='caltex', name='คาลเท็กซ์ ดาวเมืองใหม่', at=(-65.143, -55.464), along=(-0.3289, -0.9444), street='major',  # w; 500/2 หมู่ 3 คลองแห
         roof=((0.05, 0.75), 0, (9.5, 20), 'n', [(0, -6.4), (0, 0), (0, 6.4)]),
         yard=(0.22, -0.36, 0.39, [(-0.33, -0.07), (0.16, 0.39)], [(0.39, 1.38), (-0.36, 1.38)]),
         sign=('totem', 0.045, 0.215), gone=[]),
    dict(brand='shell', name='เชลล์ คลองแห', at=(-63.341, -69.821), along=(0.7796, -0.6262), street='minor',  # h; 107 หมู่ 3 คลองแห
         roof=((-0.073, 0.630), -23.9, (10.1, 22), 'n', [(0, -7), (0, 0), (0, 7)]),
         yard=(0.15, -0.66, 0.16, [(-0.64, -0.38), (-0.12, 0.14)], [(0.28, 0.32), (0.56, 1.10), (0.50, 1.42), (-0.28, 1.42), (-0.42, 0.98)]),
         sign=('mast', -0.25, 0.165), gone=[4530], shop=[('behind', 1.0, 12)],
         boards=[('เดลี คาเฟ่', 'cafe', 0.06, 0.92)]),
    dict(brand='bcp', name='บางจาก ถนนลพบุรีราเมศวร์', at=(-59.640, -39.662), along=(-0.3289, -0.9444), street='major',  # g; 500/10 ลพบุรีราเมศวร์
         roof=((-0.12, 0.650), 0, (10.8, 25), 'n', [(0, -8), (0, 0), (0, 8)]),
         yard=[(-0.72, 0.10), (-0.48, 0.10), (-0.24, 0.30), (0.24, 0.30), (0.46, 0.10), (0.72, 0.10), (0.43, 0.50), (0.43, 1.55), (-0.45, 1.55), (-0.45, 0.50)],
         sign=('totem', 0.10, 0.235), gone=[7115], shop=[('behind', 0.8, 12)]),
    dict(brand='shell', name='เชลล์ วงเวียนน้ำพุ', at=(-51.998, 12.539), along=(0.3524, -0.9359), street='major',  # w; 380 เพชรเกษม
         roof=((0.01, 0.365), 0, (11, 11), 'e', [(-2.7, 0, 4.2), (2.7, 0, 4.2)]),
         yard=(0.20, -0.44, 0.60, [(-0.44, -0.18), (0.34, 0.60)], [(0.47, 0.32), (0.36, 0.44), (0.20, 0.56), (-0.44, 0.56)]),
         sign=('mast', 0.09, 0.205), gone=[183], shop=[([(-0.24, 0.56), (0.15, 0.52), (0.15, 0.79), (0.06, 0.95), (-0.03, 0.91), (-0.23, 0.93)], 4.2)],
         boards=[('เชลล์ ซีเล็ค', 'store', -0.05, 0.54)]),
    dict(brand='bcp', name='บางจาก นิพัทธ์อุทิศ 2', at=(-53.245, 48.782), along=(0.9956, -0.0941), street='mid',  # w; 205/5 นิพัทธ์อุทิศ 2
         roof=((-0.05, 0.52), 0, (22, 14), 'e', [(-5, -3.6), (5, -3.6), (-5, 3.6), (5, 3.6)]),
         yard=[(-0.84, 0.22), (-0.18, 0.22), (-0.21, 0.13), (0.11, 0.13), (0.08, 0.22), (0.74, 0.22), (0.74, 0.35), (0.82, 0.32), (0.82, 0.63), (0.74, 0.60), (0.74, 0.72),
               (-0.84, 0.72), (-0.84, 0.60), (-0.91, 0.63), (-0.91, 0.32), (-0.84, 0.35)],
         sign=('totem', 0.69, 0.66), gone=[352],
         shop=[([(-0.31, 0.74), (0.21, 0.74), (0.21, 0.94), (-0.31, 0.94)], 4.2), ([(0.272, 0.654), (0.446, 0.654), (0.447, 0.867), (0.274, 0.867)], 4)]),
    dict(brand='bcp', name='บางจาก เอราวัณปิโตรเลียม', at=(-29.611, 20.457), along=(0.0166, 0.9999), street='mid',  # h; 247 สามชัย
         roof=((-0.02, 0.545), 0, (12, 22), 'n', [(0, -7), (0, 0), (0, 7)]),
         yard=(0.23, -0.42, 0.50, [(-0.42, -0.14), (0.08, 0.34)], [(0.50, 0.98), (-0.40, 0.98)]),
         sign=('totem', -0.03, 0.215), gone=[48777, 48778, 48779], shop=[([(0.33, 0.35), (0.47, 0.35), (0.47, 0.60), (0.33, 0.60)], 4)],
         boards=[('อินทนิล', 'cafe', 0.32, 0.47)]),
    dict(brand='shell', name='เชลล์ ถนนราษฎร์ยินดี', at=(-28.578, 47.190), along=(0.1640, -0.9865), street='major',  # h; 104/2 ราษฎร์ยินดี
         roof=((-0.054, 0.498), -17.4, (10.9, 20), 'n', [(0, -6.4), (0, 0), (0, 6.4)]),
         yard=(0.21, -0.58, 0.34, [(-0.58, -0.32), (0.06, 0.32)], [(0.48, 1.0), (0.50, 1.13), (-0.08, 1.31), (-0.33, 0.58), (-0.50, 0.50)]),
         sign=('mast', -0.13, 0.205), gone=[13173], shop=[('behind', 1.5, 13.5)],
         boards=[('7-ELEVEN', 'seven', -0.02, 0.76)]),
    dict(brand='bcp', name='บางจาก ถนนศรีภูวนารถ', at=(-26.956, 52.520), along=(-0.9994, -0.0346), street='major',  # o; 266 ศรีภูวนารถ
         roof=((0.005, 0.415), 1.3, (16.7, 18.4), 'e', [(-3.7, -4.2), (3.7, -4.2), (-3.7, 4.2), (3.7, 4.2)]),
         yard=(0.20, -0.53, 0.53, [(-0.53, -0.27), (0.27, 0.53)], [(0.53, 0.85), (-0.53, 0.85)]),
         sign=('totem', -0.235, 0.205), gone=[500], shop=[([(-0.17, 0.72), (0.18, 0.72), (0.18, 0.90), (-0.17, 0.90)], 4)]),
    dict(brand='ptt', name='ปตท. หาดใหญ่-ช่องเขา', at=(-9.006, 24.565), along=(-0.9995, -0.0313), street='half',  # o; 486 ศุภสารรังสรรค์
         roof=((0.0, 0.445), 2.6, (11.7, 18.5), 'n', [(0, -4.4), (0, 4.4)]),
         yard=(0.14, -0.36, 0.38, [(-0.36, -0.12), (0.14, 0.38)], [(0.30, 0.30), (0.30, 0.95), (-0.35, 0.95)]),
         sign=('totem', 0.01, 0.15), gone=[4409], boards=[('คาเฟ่ อเมซอน', 'cafe', 0.31, 0.80)]),
    dict(brand='ngv', name='สถานีก๊าซ NGV ประชายินดี', at=(-6.233, 31.394), along=(-0.3475, -0.9377), street='mid',  # h; ประชายินดี
         roof=((0.0, 0.370), 0, (16, 10), 'e', [(-4, 0), (4, 0)]),
         yard=(0.22, -0.40, 0.38, [(-0.40, -0.16), (0.10, 0.34)], [(0.38, 0.62), (-0.40, 0.62)]),
         sign=('mast', -0.03, 0.21), gone=[8283], shop=[([(0.114, 0.507), (0.330, 0.509), (0.330, 0.600), (0.114, 0.598)], 3.4)]),
    dict(brand='bcp', name='บางจาก ถนนเพชรเกษม', at=(-5.512, -3.278), along=(0.9943, -0.1065), street='major',  # h; 729-731 เพชรเกษม
         roof=((-0.899, 0.575), -2.6, (9.6, 25.9), 'n', [(0, -8), (0, 0), (0, 8)]),
         yard=(0.20, -1.36, -0.61, [(-1.36, -1.10), (-0.87, -0.63)], [(-0.60, 0.80), (-0.24, 0.80), (-0.24, 1.16), (-1.36, 1.16)]),
         sign=('totem', -0.917, 0.205), gone=[29553], shop=[([(-0.608, 0.230), (-0.223, 0.221), (-0.209, 0.791), (-0.595, 0.800)], 4.5)],
         boards=[('7-ELEVEN', 'seven', -0.62, 0.50)]),
    dict(brand='caltex', name='คาลเท็กซ์ ส.อรัญออยล์', at=(-5.728, 53.966), along=(-0.5218, 0.8530), street='major',  # w; 139 กาญจนวณิชย์
         roof=((-0.03, 0.70), 24, (13, 14), 'n', [(-3.4, 0), (3.4, 0)]),
         yard=(0.24, -0.36, 0.62, [(-0.36, -0.10), (0.36, 0.62)], [(0.55, 0.60), (0.45, 0.78), (0.24, 1.55), (-0.30, 1.66), (-0.72, 1.42), (-0.60, 1.20), (-0.34, 0.80)]),
         sign=('totem', 0.13, 0.215), gone=[], shop=[([(0.870, 0.396), (0.909, 0.240), (1.239, 0.323), (1.198, 0.479)], 4.2)],
         boards=[('เค เอฟ ซี', 'food', 0.44, 0.85), ('7-ELEVEN', 'seven', 1.08, 0.26)]),
    dict(brand='ptt', name='ปตท. ถนนนวลแก้วอุทิศ', at=(-2.800, -29.680), along=(-0.9979, 0.0643), street='mid',  # w; 303 นวลแก้วอุทิศ
         roof=((-0.12, 0.55), 0, (10, 22), 'n', [(0, -7), (0, 0), (0, 7)]),
         yard=(0.23, -0.50, 0.30, [(-0.50, -0.25), (0.03, 0.30)], [(0.20, 0.45), (0.20, 1.22), (-0.49, 1.22)]),
         sign=('totem', -0.11, 0.215), gone=[], boards=[('คาเฟ่ อเมซอน', 'cafe', 0.21, 0.75)]),
    dict(brand='ptt', name='ปตท. ถนนปุณณกัณฑ์', at=(5.612, 43.398), along=(-0.9905, 0.1376), street='half',  # g; 88 ปุณณกัณฑ์
         roof=((-0.267, 0.576), -2.4, (10.4, 18.2), 'n', [(0, -4.4), (0, 4.4)], 1), roof2=((0.202, 0.577), -3.1, (9.4, 24.5), 'n', [(0, -7.6), (0, 0), (0, 7.6)], -1),
         yard=(0.15, -0.50, 0.40, [(-0.47, -0.20), (0.12, 0.38)], [(0.40, 0.92), (0.10, 0.93), (0.10, 0.99), (-0.16, 0.99), (-0.16, 0.82), (-0.50, 0.82)]),
         sign=('totem', -0.04, 0.16), gone=[],
         shop=[([(-0.368, 0.814), (-0.164, 0.815), (-0.166, 0.989), (-0.368, 0.985)], 4), ([(0.108, 0.925), (0.334, 0.912), (0.338, 0.981), (0.110, 0.994)], 3.2)],
         boards=[('คาเฟ่ อเมซอน', 'cafe', 0.40, 0.40)]),
    dict(brand='shell', name='เชลล์ ถนนกาญจนวณิชย์', at=(12.457, 9.577), along=(0.4148, -0.9099), street='major',  # w; 956 กาญจนวณิชย์
         roof=((-0.13, 0.42), 12.1, (17, 13), 'e', [(-3.8, -3.1), (3.8, -3.1), (-3.8, 3.1), (3.8, 3.1)]),
         yard=(0.20, -0.60, 0.46, [(-0.60, -0.30), (0.18, 0.46)], [(0.44, 0.34), (0.30, 0.72), (0.22, 1.02), (0.20, 1.33), (0.0, 1.30), (-0.64, 1.22), (-0.72, 1.22), (-0.72, 0.75), (-0.58, 0.55)]),
         sign=('mast', -0.06, 0.205), gone=[4087],
         shop=[([(0.30, 0.72), (0.60, 0.78), (0.50, 1.08), (0.24, 1.02)], 4.2), ([(-0.92, 0.22), (-0.62, 0.22), (-0.62, 0.50), (-0.92, 0.50)], 4.2),
               ([(-0.643, 1.225), (0.000, 1.304), (-0.039, 1.613), (-0.682, 1.533)], 5)],
         boards=[('เชลล์ ซีเล็ค', 'store', 0.26, 0.86), ('7-ELEVEN', 'seven', -0.77, 0.21)]),
    dict(brand='bcp', name='บางจาก สหกรณ์บริการ ม.อ.', at=(11.739, 25.035), along=(1.0, 0.0019), street='half',  # o; 15 กาญจนวณิชย์
         roof=((-0.005, 0.750), -7.8, (19.1, 11.0), 'e', [(-4.6, 0), (4.6, 0)]),
         yard=(0.15, -0.66, 0.38, [(-0.66, -0.42), (0.10, 0.36)], [(0.38, 0.93), (0.15, 0.97), (-0.34, 1.04), (-0.34, 0.88), (-0.54, 0.89), (-0.62, 0.89)]),
         sign=('totem', -0.15, 0.16), gone=[],
         shop=[([(-0.331, 1.033), (0.144, 0.965), (0.157, 1.050), (-0.318, 1.118)], 4), ([(-0.538, 0.890), (-0.360, 0.879), (-0.349, 1.057), (-0.527, 1.068)], 4)],
         boards=[('อินทนิล', 'cafe', -0.21, 1.00)]),
    dict(brand='ptt', name='ปตท. ถนนกาญจนวณิชย์', at=(33.495, -57.595), along=(0.2235, -0.9747), street='major',  # o; 270/1 กาญจนวณิชย์
         roof=((-0.076, 1.098), 12.7, (10.3, 39.7), 'e', [(0, -14.4), (0, -7.2), (0, 0), (0, 7.2), (0, 14.4)]),
         yard=(0.30, -0.32, 0.90, [(-0.32, -0.02), (0.60, 0.90)], [(0.66, 0.46), (0.44, 1.12), (0.26, 1.82), (0.20, 2.02), (0.04, 2.68), (-0.16, 2.68), (-0.76, 2.50), (-0.30, 0.50)]),
         sign=('totem', 0.29, 0.22), gone=[22685], shop=[([(-0.385, 2.139), (-0.281, 2.166), (-0.336, 2.379), (-0.439, 2.352)], 3.4)],
         boards=[('เค เอฟ ซี', 'food', 0.58, 0.65), ('คาเฟ่ อเมซอน', 'cafe', 0.40, 1.35)]),
    dict(brand='bcp', name='บางจาก หาดใหญ่วิลเลจ', at=(23.486, -32.043), along=(-0.9951, 0.0994), street='mid',  # h; 9 นวลแก้วอุทิศ
         roof=((0.001, 0.764), -16.9, (17.5, 14.4), 'n', [(-4.1, 0), (4.1, 0)]),
         yard=[(-0.72, 0.13), (-0.42, 0.13), (-0.36, 0.24), (0.20, 0.24), (0.24, 0.13), (0.52, 0.13), (0.50, 0.30), (0.50, 1.30), (-0.60, 1.30), (-0.60, 0.40)],
         sign=('totem', -0.08, 0.22), gone=[49132]),
    dict(brand='pt', name='พีที ถนนราษฎร์อุทิศ', at=(-88.118, 14.444), along=(-0.4623, -0.8867), street='half',  # w; 491 ราษฎร์อุทิศ
         roof=((-0.06, 0.72), 0, (12, 20), 'n', [(0, -6.4), (0, 0), (0, 6.4)]),
         yard=(0.15, -0.55, 0.40, [(-0.55, -0.28), (0.10, 0.37)], [(0.40, 1.23), (-0.55, 1.23)]),
         sign=('totem', -0.06, 0.16), gone=[22965], shop=[([(-0.22, 1.25), (0.05, 1.25), (0.05, 1.42), (-0.22, 1.42)], 4)],
         boards=[('กาแฟพันธุ์ไทย', 'cafe', -0.09, 1.24)]),
    dict(brand='bcp', name='บางจาก หน้าค่ายเสนาณรงค์', at=(23.829, -13.635), along=(0.441, -0.898), street='major',  # h; 726 กาญจนวณิชย์
         roof=((0.205, 0.440), 15.5, (12.9, 17), 'n', [(-3.2, -4), (3.2, -4), (-3.2, 4), (3.2, 4)], 1),
         yard=(0.19, -0.13, 0.48, [(-0.10, 0.08), (0.17, 0.42)], [(0.48, 0.70), (0.42, 0.80), (-0.29, 0.80), (-0.17, 0.35)]),
         sign=('totem', 0.455, 0.205), gone=[19958], shop=[([(0.500, 0.208), (0.690, 0.213), (0.684, 0.496), (0.498, 0.494)], 4.2)]),
]
def world(s, e, n):
    (x, z), (ex, ez) = s['at'], s['along']
    l = math.hypot(ex, ez); ex, ez = ex / l, ez / l
    return [round(x + ex * e + ez * n, 3), round(z + ez * e - ex * n, 3)]
def house(style, height, pts):
    """a building of the plan: whole hundredths, each corner from the one before"""
    q = [(round(x * 100), round(z * 100)) for x, z in pts]
    out = [style, round(height * 10), *q[0]]
    for a, b in zip(q, q[1:]): out += [b[0] - a[0], b[1] - a[1]]
    return out
def corners(b):
    p = [[b[2] / 100, b[3] / 100]]
    for i in range(4, len(b), 2): p.append([p[-1][0] + b[i] / 100, p[-1][1] + b[i + 1] / 100])
    return p
stations, boards = [], []
for s in STATIONS:
    (e, n), turn, (wide, deep), lanes, islands = s['roof'][:5]
    t = math.radians(turn); U = (math.cos(t), math.sin(t)); V = (-math.sin(t), math.cos(t))
    l = math.hypot(*s['along']); ex, ez = s['along'][0] / l, s['along'][1] / l
    toward = lambda de, dn: math.atan2(ex * de + ez * dn, ez * de - ex * dn)    # the angle of a front that looks that way
    roofs = []
    for (re, rn), rt, size, way, isles, *free in [s['roof']] + ([s['roof2']] if 'roof2' in s else []):
        rt = math.radians(rt)
        roofs.append({'at': world(s, re, rn), 'a': round(toward(math.sin(rt), -math.cos(rt)), 4), 'size': size, 'lanes': way, 'islands': isles, **({'free': free[0]} if free else {})})
    y = s['yard']
    if isinstance(y, tuple):
        front, left, right, ways, back = y
        g = [(left, front)]
        for p, q in ways: g += [(p, front), (p - 0.03, EDGE[s['street']]), (q + 0.03, EDGE[s['street']]), (q, front)]
        g += [(right, front)] + back
        y = [p for i, p in enumerate(g) if p != g[i - 1]]
    kind, se, sn = s['sign']
    for pts, height in [(q[0], q[1]) if q[0] != 'behind' else (None, q[1:]) for q in s.get('shop', [])]:
        if pts is None:
            # (behind the roof, in line with it: so far away, so deep, in metres)
            gap, d = height
            v0, v1, u = deep / 2 + gap, deep / 2 + gap + d, wide / 2
            pts = [(e + (U[0] * a + V[0] * b) * METRE, n + (U[1] * a + V[1] * b) * METRE) for a, b in [(-u, v0), (u, v0), (u, v1), (-u, v1)]]
            height = 4.2
        B.append(house(1, height, [world(s, *p) for p in pts]))
    boards += [[name, k, *(round(v, 2) for v in world(s, a, b))] for name, k, a, b in s.get('boards', [])]
    stations.append({'brand': s['brand'], 'name': s['name'], 'at': world(s, e, n), 'roofs': roofs, 'sign': {'kind': kind, 'at': world(s, se, sn), 'a': round(toward(1, 0), 4)},
                     'yard': [world(s, *p) for p in y], 'gone': s['gone']})
P['stations'] = stations
# The map draws the lanes across a yard as roads. They stay in the list, so that every road keeps its number, but as short
# ends under the roof: the yard is drawn as a yard now
LANES = {0: [3021, 3022], 1: [3071, 3072], 2: [3194], 3: [3171], 5: [3178, 3179], 6: [3167], 7: [3162], 10: [3192, 3193], 12: [3182], 13: [3185], 15: [3007],
         16: [3189, 3190, 3191], 19: [3204, 3205], 21: [3187, 3188, 3200]}
for i, ways in LANES.items():
    q = stations[i]['roofs'][0]; (x, z), a = q['at'], q['a']
    for w in ways:
        if P['roadClass'][w] != 'minor' or P['roadNames'][w]: sys.exit(f'road {w} is not a lane')
        P['roads'][w] = [[round(x + math.sin(a) * k, 3), round(z + math.cos(a) * k, 3)] for k in (-0.08, 0.08)]

# ---- houses for shops that stand where the plan has none -------------------------------------------------------------------
# Some have an outline in the pictures from above, for the others stands a simple shop of 11 x 12 m (or as given) at the place,
# its front to the nearest street
for source, pts in D['houses']: B.append(house(1, 4.2, pts))
HALF = {'major': (0.31, 0.1705), 'mid': (0.2, 0.11), 'minor': (0.12, 0.066)}    # from the middle of a street to the edge of its pavement: a whole one, half of a divided one
def inside(x, z, p):
    c = False
    for a, b in zip(p, p[1:] + p[:1]):
        if (a[1] > z) != (b[1] > z) and x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]: c = not c
    return c
def nearest(x, z):
    """the nearest street: how far from its pavement, the point on its middle line, the way it runs, its half width"""
    best = None
    for ri, q in enumerate(P['roads']):
        half = HALF[P['roadClass'][ri]][P['roadOneway'][ri] == 2]
        for a, b in zip(q, q[1:]):
            if min(a[0], b[0]) - 2 > x or max(a[0], b[0]) + 2 < x or min(a[1], b[1]) - 2 > z or max(a[1], b[1]) + 2 < z: continue
            dx, dz = b[0] - a[0], b[1] - a[1]; l = math.hypot(dx, dz) or 1e-9
            u = max(0, min(l, ((x - a[0]) * dx + (z - a[1]) * dz) / l)); px, pz = a[0] + dx / l * u, a[1] + dz / l * u
            d = math.hypot(x - px, z - pz) - half
            if best is None or d < best[0]: best = (d, px, pz, dx / l, dz / l, half)
    return best
gone = {k for s in STATIONS for k in s['gone']}
solid = [corners(b) for k, b in enumerate(B) if k not in gone] + [s['yard'] for s in stations]
moved = {}
for x, z, *size in D['lone']:
    w, h = [q / 2 for q in size or (11, 12)]
    d, px, pz, ex, ez, half = nearest(x, z)
    nx, nz = ez, -ex
    if (x - px) * nx + (z - pz) * nz < 0: nx, nz = -nx, -nz
    away = max(math.hypot(x - px, z - pz), half + 0.06 + h * METRE)
    for step in (0, 0.08, -0.08, 0.16, -0.16, 0.24, -0.24, 0.32, -0.32, 0.4, -0.4):
        c = [px + ex * step + nx * away, pz + ez * step + nz * away]
        at = lambda u, v: [c[0] + ex * u * METRE + nx * v * METRE, c[1] + ez * u * METRE + nz * v * METRE]
        spots = [at(u, v) for u in (-w - 0.5, -3, 0, 3, w + 0.5) for v in (-h - 0.4, -h / 2, 0, h / 2, h + 0.4)]
        if not any(inside(*q, p) for p in solid if abs(p[0][0] - x) < 5 and abs(p[0][1] - z) < 5 for q in spots) and all(nearest(*q)[0] > 0.02 for q in spots): break
    else: sys.exit(f'no room for a shop at {x}, {z}')
    B.append(house(1, 4.2, [at(-w, -h), at(w, -h), at(w, h), at(-w, h)]))
    moved[x, z] = [round(v, 2) for v in at(0, -h - 0.3)]

# ---- 2. boards on the shops ----------------------------------------------------------------------------------------------
def shown(name):
    return any(w in name.lower() for w in ("lotus's go", 'mini big', 'big c mini'))
OLD = {'7-11', 'Hatyai Market', 'Juldis Hadyai Plaza', 'K&K Pornattapol', 'Lee Gardens Plaza', 'Nora Plaza', 'Siam Nakarin', 'The Train Coffee', 'AEON', 'Gold Consultant',
       'ตลาดสันติสุข', 'พลาซ่า ช๊อปปิ๊งเซ็นเตอร์', 'เค แอนด์ เค'}
keep = []
for name, kind, x, z in P['boards']:
    if kind in ('bank', 'seven') or name in OLD or shown(name) or name == 'แม็คโคร': continue
    if any(w in name for w in ('อเมซอน', 'สตาร์บัคส์', 'เค เอฟ ซี', 'KFC', 'เท็กซัส', 'เบอร์เกอร์คิง', 'อินทนิล')): continue
    # (the name in big letters is on the house itself: nameboards.js)
    if kind == 'store' and any(w in name for w in ('เซนทรัล', 'เซ็นทรัล', 'บิ๊กซี', 'โลตัส', 'ไดอาน่า', 'โอเดียน', 'โรบินสัน')): continue
    keep.append([name, kind, x, z])
for name, branch, x, z, why in D['banks']: keep.append([name, 'bank', x, z])
for x, z, why in D['seven']:
    # (those at the petrol stations hang on the shops built above)
    if not any(k == 'seven' and near(x, z, u, v, 1.0) for _, k, u, v in boards): keep.append(['7-ELEVEN', 'seven', *moved.get((x, z), (x, z))])
for x, z, why in D['bigcmini']: keep.append(['มินิบิ๊กซี', 'mini', x, z])
for x, z, why in D['gofresh']: keep.append(['โลตัส โก เฟรช', 'mini', x, z])
for name, kind, x, z, why in D['cafes']:
    if not any(name == q[0] and near(x, z, q[2], q[3], 1.5) for q in boards): keep.append([name, kind, *moved.get((x, z), (x, z))])
BIG = {'เซ็นทรัล', 'ลีการ์เด้นส์', 'โรบินสัน', 'โอเดียน', 'ไดอาน่า', 'สยามนครินทร์', 'จุลดิศ', 'หาดใหญ่พลาซ่า', 'โนราพลาซ่า', 'ตลาดสันติสุข', 'บิ๊กซี', 'โลตัส', 'แม็คโคร', 'โก โฮลเซลล์', 'ดูโฮม', 'หาดใหญ่วิลเลจ', 'โฮมโปร'}
for name, x, z, why in D['stores']:
    name = name.split(' (')[0]
    if not any(name.startswith(w) for w in BIG) and not any(name == q[0] and near(x, z, q[2], q[3], 0.5) for q in keep): keep.append([name, 'store', x, z])
P['boards'] = keep + boards

# ---- 3. labels on the map --------------------------------------------------------------------------------------------------
cats = P['placeCategories']
if not any(c['id'] == 'mini' for c in cats): cats.insert([c['id'] for c in cats].index('fuel'), {'id': 'mini', 'name': 'ร้านสะดวกซื้อ', 'icon': '🏪'})
places = [p for p in P['places'] if p['cat'] not in ('bank', 'fuel', 'mall')]
add = lambda cat, name, x, z: places.append({'cat': cat, 'name': name, 'at': [round(x, 2), round(z, 2)]})
for name, x, z, why in D['stores']:
    # (the two best known are landmarks of the town already)
    if not any(q['name'] == name for q in P['landmarks']): add('mall', name, x, z)
for s in stations: add('fuel', s['name'], *s['at'])
for name, kind, x, z in P['boards']:
    if kind == 'seven': add('mini', 'เซเว่น อีเลฟเว่น', x, z)
    if kind == 'mini': add('mini', name, x, z)
for name, branch, x, z, why in D['banks']: add('bank', name, x, z)
P['places'] = places

# Which house a board belongs to: the one the map has the shop in, or right beside it. There it gets its front, on whatever
# side that is; a plain house with a shop in it is a shop house
cells = {}
for k, b in enumerate(B):
    if k in gone: continue
    p = corners(b); xs, zs = [q[0] for q in p], [q[1] for q in p]
    for i in range(math.floor(min(xs) - 0.6), math.floor(max(xs) + 0.6) + 1):
        for j in range(math.floor(min(zs) - 0.6), math.floor(max(zs) + 0.6) + 1): cells.setdefault((i, j), []).append((k, p))
def apart(x, z, p):
    if inside(x, z, p): return 0
    best = 9
    for a, b in zip(p, p[1:] + p[:1]):
        dx, dz = b[0] - a[0], b[1] - a[1]; u = max(0, min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz or 1e-9)))
        best = min(best, math.hypot(x - a[0] - dx * u, z - a[1] - dz * u))
    return best
# (Lee Gardens has the boards at its corner in its model: nameboards.js. What else is inside has none)
P['boards'] = [q for q in P['boards'] if apart(q[2], q[3], corners(B[199])) > 0.1]
turned, full = 0, set()
for q in P['boards']:
    near_by = [(apart(q[2], q[3], p) + (0.2 if k in full else 0), k, p) for k, p in cells.get((math.floor(q[2]), math.floor(q[3])), [])]
    if not near_by or min(near_by)[0] > 0.6: continue
    _, k, p = min(near_by)
    q.append(k)
    # (a small house has room for one shop: a second one goes to the house beside it)
    if max(math.dist(a, b) for a, b in zip(p, p[1:] + p[:1])) < 0.36: full.add(k)
    if B[k][0] == 0:
        turned += 1
        B[k] = [1, {68: 72}.get(B[k][1], max(42, B[k][1])), *B[k][2:]]

# ---- 4. the wholesale stores ------------------------------------------------------------------------------------------------
# Their fronts are walls of houses of the plan: [house, a point before its front, the name, colours of the band and the letters,
# width of the porch]. ดูโฮม has no outline in any open source: the map shows only the lanes round its plot and its car park, and
# the front, 104 m long, is put along those. The colours are simple ones, not those of the brands' marks.
def front(k, x, z):
    """the side of house k nearest to a point before it: its middle, the way it faces, its length in metres"""
    p = corners(B[k]); area = sum(p[i][0] * p[(i + 1) % len(p)][1] - p[(i + 1) % len(p)][0] * p[i][1] for i in range(len(p)))
    best = None
    for i in range(len(p)):
        a, b = p[i], p[(i + 1) % len(p)]; dx, dz = b[0] - a[0], b[1] - a[1]; l = math.hypot(dx, dz)
        if l < 0.05: continue
        u = max(0, min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / l / l)); d = math.hypot(x - a[0] - dx * u, z - a[1] - dz * u)
        s = 1 if area > 0 else -1
        if best is None or d < best[0]: best = (d, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], math.atan2(dz * s, -dx * s), l / METRE)
    return best[1:]
B.append(house(8, 12, [(30.97, -54.59), (30.26, -52.19), (28.24, -52.79), (28.95, -55.19)]))
WHOLESALE = [
    (140, (-8.0, 76.6), ['แม็คโคร', 'makro'], 0xc8202b, 0xffffff, 10),        # the round end towards the car park
    (140, (-2.5, 76.8), ['แม็คโคร'], 0xc8202b, 0xffffff, 0),                  # and towards ถนนกาญจนวณิชย์
    (50648, (9.5, 19.2), ['โก โฮลเซลล์', 'GO Wholesale'], 0x2b3036, 0xffffff, 24),
    (len(B) - 1, (31.5, -53.3), ['ดูโฮม', 'DoHome'], 0xe8791f, 0xffffff, 24),
    (49142, (24.6, -31.2), ['หาดใหญ่วิลเลจ', 'HATYAI VILLAGE'], 0xf1eee6, 0x3d4a3a, 0),
]
for k, before, text, band, face, porch in WHOLESALE:
    at, a, l = front(k, *before)
    P['signs'].append({'kind': 'store', 'at': [round(v, 3) for v in at], 'a': round(a, 4), 'text': text, 'on': round(l, 1), 'high': B[k][1] / 10, 'band': band, 'face': face, 'porch': porch})
# their car parks, as the map has the lanes on them (the bays run along the first side)
for pts in [[(-10.64, 74.51), (-7.2, 75.57), (-7.52, 76.8), (-11.02, 75.67)], [(8.6, 16.94), (9.75, 17.0), (9.14, 21.45), (8.34, 21.42)], [(30.45, -51.45), (31.45, -54.98), (32.24, -54.85), (31.33, -51.33)]]:
    P['grounds'].append({'kind': 'lot', 'points': [list(p) for p in pts], 'cars': 0.3})

# ---- 5. who the data are from ---------------------------------------------------------------------------------------------
known = '© OpenStreetMap contributors'
if P['credit'].count(known) != 1: sys.exit('the credit line has changed: name Overture Maps in it by hand')
P['credit'] = P['credit'].replace(known, known + ', Overture Maps Foundation')

json.dump(P, open(sys.argv[2], 'w'), ensure_ascii=False, separators=(',', ':'))
from collections import Counter
n = Counter(q[1] for q in P['boards'])
print(f"{len(stations)} petrol stations, {len(D['banks'])} banks, {n['seven']} 7-Elevens, {n['mini']} small supermarkets, {len(D['stores'])} stores; {len(P['boards'])} boards ({sum(len(q) > 4 for q in P['boards'])} with their house, {turned} of them plain houses so far), {len(places)} places, {len(B)} buildings")
