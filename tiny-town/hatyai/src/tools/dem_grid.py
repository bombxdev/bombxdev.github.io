# dem_grid.py out.json : SRTM elevation (AWS Terrain Tiles, Terrarium PNG) sampled on the board grid, in metres
import json, math, os, sys, urllib.request
from PIL import Image
ORIGIN = (100.4905, 7.0180); U = 24.0; SIZE = (212, 164); Z = 13; STEP = 1.0
kx = 111.320 * math.cos(math.radians(ORIGIN[1])) * U; kz = 110.574 * U
n = 2 ** Z
CACHE = os.environ.get('DEM_CACHE', '/tmp/dem-tiles')
os.makedirs(CACHE, exist_ok=True)
def tile(x, y):
    f = os.path.join(CACHE, f'{Z}_{x}_{y}.png')
    if not os.path.exists(f):
        open(f, 'wb').write(urllib.request.urlopen(urllib.request.Request(
            f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{Z}/{x}/{y}.png', headers={'User-Agent': 'tiny-town-builder/1.0'}), timeout=30).read())
    return Image.open(f).convert('RGB').load()
cache = {}
def px(X, Y):
    tx, ty = int(X // 256), int(Y // 256)
    if (tx, ty) not in cache: cache[(tx, ty)] = tile(tx, ty)
    r, g, b = cache[(tx, ty)][int(X % 256), int(Y % 256)]
    return r * 256 + g + b / 256 - 32768
def elev(lon, lat):
    X = (lon + 180) / 360 * n * 256
    Y = (1 - math.log(math.tan(math.radians(lat)) + 1 / math.cos(math.radians(lat))) / math.pi) / 2 * n * 256
    X -= 0.5; Y -= 0.5
    x0, y0 = math.floor(X), math.floor(Y); fx, fy = X - x0, Y - y0
    return (px(x0, y0) * (1 - fx) * (1 - fy) + px(x0 + 1, y0) * fx * (1 - fy) + px(x0, y0 + 1) * (1 - fx) * fy + px(x0 + 1, y0 + 1) * fx * fy)
cols, rows = int(SIZE[0] / STEP) + 1, int(SIZE[1] / STEP) + 1
grid = [[round(elev(ORIGIN[0] + (-SIZE[0] / 2 + i * STEP) / kx, ORIGIN[1] - (-SIZE[1] / 2 + j * STEP) / kz), 1) for i in range(cols)] for j in range(rows)]
json.dump({'step': STEP, 'cols': cols, 'rows': rows, 'metres': grid}, open(sys.argv[1], 'w'))
flat = sorted(v for r in grid for v in r)
print('cols', cols, 'rows', rows, 'min', flat[0], 'p10', flat[len(flat) // 10], 'p50', flat[len(flat) // 2], 'p80', flat[len(flat) * 8 // 10], 'max', flat[-1])
for name, lon, lat in [('peak387', 100.5206365, 7.0173039), ('bandainang338', 100.5186033, 7.0381966), ('khohong257', 100.5283581, 7.017722), ('clock', 100.47019, 7.01173), ('psu', 100.49727, 7.00925), ('buddha', 100.51089, 7.04132)]:
    print(name, round(elev(lon, lat)))
