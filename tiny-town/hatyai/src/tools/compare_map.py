# compare_map.py plan.json out.png [zoom]: OpenStreetMap tiles with the plan's roads (red/orange),
# water (blue), rails (black) and landmarks (purple) drawn on top, to check the plan against the real map
import json, math, sys, os, urllib.request
from PIL import Image, ImageDraw
plan = json.load(open(sys.argv[1])); out = sys.argv[2]; Z = int(sys.argv[3]) if len(sys.argv) > 3 else 14
ORIGIN = (100.4905, 7.0180); U = 24.0
kx = 111.320 * math.cos(math.radians(ORIGIN[1])) * U; kz = 110.574 * U
inv = lambda x, z: (ORIGIN[0] + x / kx, ORIGIN[1] - z / kz)
W, D = plan['size']
lon0, lat1 = inv(-W / 2, -D / 2); lon1, lat0 = inv(W / 2, D / 2)
n = 2 ** Z
CACHE = os.environ.get('TILE_CACHE', '/tmp/osm-tiles')
os.makedirs(CACHE, exist_ok=True)
tx = lambda lon: (lon + 180) / 360 * n
ty = lambda lat: (1 - math.log(math.tan(math.radians(lat)) + 1 / math.cos(math.radians(lat))) / math.pi) / 2 * n
X0, X1, Y0, Y1 = int(tx(lon0)), int(tx(lon1)), int(ty(lat1)), int(ty(lat0))
img = Image.new('RGB', ((X1 - X0 + 1) * 256, (Y1 - Y0 + 1) * 256))
for x in range(X0, X1 + 1):
    for y in range(Y0, Y1 + 1):
        f = os.path.join(CACHE, f'{Z}_{x}_{y}.png')
        if not os.path.exists(f):
            req = urllib.request.Request(f'https://tile.openstreetmap.org/{Z}/{x}/{y}.png', headers={'User-Agent': 'tiny-town-builder/1.0'})
            open(f, 'wb').write(urllib.request.urlopen(req, timeout=30).read())
        img.paste(Image.open(f).convert('RGB'), ((x - X0) * 256, (y - Y0) * 256))
img = Image.blend(img, Image.new('RGB', img.size, 'white'), 0.25)
dr = ImageDraw.Draw(img)
px = lambda p: ((tx(inv(*p)[0]) - X0) * 256, (ty(inv(*p)[1]) - Y0) * 256)
for a in plan.get('waterAreas', []): dr.polygon([px(p) for p in a['points']], outline=(0, 60, 255), fill=(90, 140, 255))
for r in plan.get('rivers', []): dr.line([px(p) for p in r], fill=(0, 60, 255), width=3)
for i, r in enumerate(plan['roads']):
    minor = plan.get('roadClass', [None] * 999)[i] == 'minor'
    dr.line([px(p) for p in r], fill=(255, 140, 0) if minor else (220, 0, 0), width=1 if minor else 3)
for r in plan.get('rails', []): dr.line([px(p) for p in r], fill=(0, 0, 0), width=3)
for l in plan['landmarks']:
    x, y = px(l['at']); dr.ellipse([x - 6, y - 6, x + 6, y + 6], outline=(150, 0, 150), width=3)
for h in plan.get('hills', []):
    (x0, y0), (x1, y1) = px([h['at'][0] - h['r'][0], h['at'][1] - h['r'][1]]), px([h['at'][0] + h['r'][0], h['at'][1] + h['r'][1]])
    dr.ellipse([x0, y0, x1, y1], outline=(0, 150, 0), width=3)
a, b = px([-W / 2, -D / 2]), px([W / 2, D / 2]); dr.rectangle([a, b], outline=(0, 0, 0), width=2)
img.crop((int(a[0]) - 5, int(a[1]) - 5, int(b[0]) + 5, int(b[1]) + 5)).save(out)
print(img.size)
