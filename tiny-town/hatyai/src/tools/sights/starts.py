# starts.py PLAN: where the drive begins when a place is chosen: so that you see it at once, from its best side.
# name: [x, z, heading] of the vehicle, in a lane (the game looks for the nearest one, start.js approach), and, where it is not
# the middle of the place that you should see, what the view is turned to. Found by trying: pictures from every lane near by
import json, sys
path = sys.argv[1]
P = json.load(open(path))
FROM = {
    'หอนาฬิกา': [[-52.93, 16.51, -1.896]],  # across ถนนเพชรเกษม: the tower before the hall of the Plaza
    'ตลาดกิมหยง': [[-55.23, 28.06, 1.709], [-54.97, 27.4]],  # the gable with the name, and the stalls before it
    'ลีการ์เด้นส์': [[-50.67, 34.73, 1.709]],  # lanterns, the pink houses, the stalls of ถนนเสน่หานุสรณ์
    'วงเวียนน้ำพุ': [[-52.09, 10.72, 0.124]],  # from ถนนประธานอุทิศ
    'วัดฉื่อฉาง': [[-48.89, 25.56, 0.269]],  # right before its front
    'ตลาดกรีนเวย์': [[-8.25, 55.87, 1.079]],  # its gate and the first row of stalls
    'อาเซียนไนท์บาซาร์': [[-18.17, 60.83, -2.433], [-17.9, 61.2]],  # where the lane of stalls begins
    'พระพุทธมงคลมหาราช': [[54.77, -58.72, 0.815]],
    'เจ้าแม่กวนอิม': [[48.15, -58.38, 1.742]],
    'เจดีย์สแตนเลส': [[68.98, 32.99, -2.279]],  # the forecourt with the name on its wall
    'เจดีย์ชเวดากองจำลอง': [[-48.0, -69.03, 0.154]],  # between the houses across the meadow
    'วัดหาดใหญ่ใน': [[-96.06, 41.35, 1.652], [-96.1, 40.65]],  # before its gate
    'ม.อ. หาดใหญ่': [[12.76, 25.0, -0.002], [13.49, 25.27]],  # before its gate
    'สนามกีฬาจิระนคร': [[-47.53, -7.33, -1.499], [-48.2, -6.0]],  # the stand with the name
    'วัดโคกสมานคุณ': [[-67.93, 24.5, 1.873], [-68.9, 24.1]],  # the forecourt and หลวงปู่ทวด
    'สถานีขนส่ง': [[-24.38, 63.59, 2.676], [-24.63, 63.23]],  # the wall with the name and the flags
    'รพ.หาดใหญ่': [[-62.95, 1.9, -1.43], [-62.4, 3.79]],  # the long white house with its waves, on ถนนรัถการ
    'สภ.หาดใหญ่': [[-68.15, 29.85, -2.983]],  # right before its front
}
n = 0
for s in P['starts']:
    f = FROM.pop(s['name'], None)
    if not f: continue
    s['from'] = f[0]; n += 1
    if len(f) > 1: s['see'] = f[1]
assert not FROM, list(FROM)
json.dump(P, open(path, 'w'), ensure_ascii=False, separators=(',', ':'))
print(n, 'of', len(P['starts']), 'starts before the front of their place')
