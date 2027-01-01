# grab.py: heights and presence of buildings over the board, 1 m to a pixel (EPSG:32647), for 2023, out of Google's Open
# Buildings 2.5D Temporal Dataset (CC BY 4.0 / ODbL; https://sites.research.google/gr/open-buildings/temporal/).
# Writes h_2023.npy (centimetres) and p_2023.npy (presence, 0-200) into the work folder. Needs rasterio, numpy
import os, sys, time, json, urllib.request, numpy as np, rasterio
from rasterio.windows import from_bounds
from rasterio.enums import Resampling
os.environ.update(GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR', GDAL_HTTP_USERAGENT='tiny-town-builder/1.0', GDAL_HTTP_MULTIPLEX='YES', GDAL_HTTP_MAX_RETRY='4', GDAL_NUM_THREADS='4')
if os.environ.get('HTTPS_PROXY'): os.environ.setdefault('GDAL_HTTP_PROXY', os.environ['HTTPS_PROXY'])
os.chdir(os.environ['HATYAI_WORK'])
year = '2023'
BUCKET = 'https://storage.googleapis.com/open-buildings-temporal-data/v1/'
X0, X1, Y0, Y1 = 660100, 669200, 772450, 779550
W, H = X1 - X0, Y1 - Y0
# (the list of the pictures of this part of the earth)
man = json.load(urllib.request.urlopen(urllib.request.Request(BUCKET + 'manifests/31_EPSG_32647_2023_06_30.json', headers={'User-Agent': 'tiny-town-builder/1.0'})))
tiles = []
for s in man['tilesets'][0]['sources']:
    a, w = s['affineTransform'], s['dimensions']
    x0, y1 = a['translateX'], a['translateY']; x1, y0 = x0 + a['scaleX'] * w['width'], y1 + a['scaleY'] * w['height']
    if x0 < X1 and x1 > X0 and y0 < Y1 and y1 > Y0: tiles.append((s['uris'][0], x0, x1, y0, y1))
hgt = np.full((H, W), -1, np.float32); pres = np.full((H, W), -1, np.float32)
t0 = time.time()
for uri, x0, x1, y0, y1 in tiles:
    a, b, c, d = max(x0, X0), min(x1, X1), max(y0, Y0), min(y1, Y1)
    a, b, c, d = np.ceil(a), np.floor(b), np.ceil(c), np.floor(d)
    with rasterio.open('/vsicurl/' + BUCKET + 'geotiffs/3' + uri) as r:
        win = from_bounds(a, c, b, d, r.transform)
        q = r.read([2, 3], window=win, out_shape=(2, int(d - c), int(b - a)), resampling=Resampling.average)
    i, j = int(Y1 - d), int(a - X0)
    h, p = q
    print(uri, q.shape, 'valid', float((p > -50).mean()), 'max h', float(h.max()), round(time.time() - t0, 1), 's', flush=True)
    ok = (p >= 0) & (h >= -0.001)
    A = hgt[i:i + h.shape[0], j:j + h.shape[1]]; B = pres[i:i + h.shape[0], j:j + h.shape[1]]
    A[ok] = h[ok]; B[ok] = p[ok]
np.save('h_%s.npy' % year, (np.clip(hgt, 0, 600) * 100).astype(np.uint16)); np.save('p_%s.npy' % year, np.where(pres < 0, 255, np.clip(pres * 200, 0, 200)).astype(np.uint8))
print('covered', float((pres >= 0).mean()), 'done', round(time.time() - t0, 1), 's')
