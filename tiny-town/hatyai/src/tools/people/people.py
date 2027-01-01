# Makes the people of the town: one man and one woman with all they may wear, light enough for a phone.
# Out of open data: the bodies, clothes, hair and skins of MakeHuman (CC0, https://static.makehumancommunity.org).
#   python people.py OUT_DIR      -> OUT_DIR/people.bin, people.json (what is where), people.webp (one picture for all)
# How: the figures are shaped and dressed (mhlib.py), hung on a skeleton of 27 bones (rig.py), the hidden parts are cut
# away, hair and headscarf are turned into smooth shells, everything is made lighter in four steps (thin.py), and the
# pictures are packed into one, without lettering or marks of any maker.
import json, os, sys
import numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage
import mhlib as mh
from rig import *
from thin import Thin, weld

OUT = sys.argv[1] if len(sys.argv) > 1 else 'out'
os.makedirs(OUT, exist_ok=True)
rad = np.radians
bend = lambda d: qaxis([0, 0, 1], rad(d))
def turned(*a):
    q = np.array([0, 0, 0, 1.0])
    for ax, d in a: q = qmul(q, qaxis(ax, rad(d)))
    return q
X, Y, Z = [1, 0, 0], [0, 1, 0], [0, 0, 1]
def fist(k):
    p = {}
    for s, e in (('R', 1), ('L', -1)): p['fing' + s] = qaxis(X, rad(80 * k * e)); p['tips' + s] = qaxis(X, rad((95 + 45 * k) * k * e)); p['thumb' + s] = qaxis([0.2 * e, 0.8 * e, -1.12], 1.39 * k)
    return p
# the postures in which a lighter figure must still look right
POSES = [{}, dict(thighR=bend(90), shinR=bend(-90), thighL=bend(60), shinL=bend(-110), armR=bend(35), foreR=bend(80), armL=bend(-30), foreL=bend(100), **fist(0.6)),
         dict(armR=turned((X, -150)), armL=turned((X, 60)), foreL=bend(120), thighR=turned((X, -35)), thighL=bend(-20), shinL=bend(-60), foreR=bend(20), **fist(1))]

# what a figure is made of (the number is written at every corner; the graphics card leaves out what is not worn)
PARTS = ['head', 'eyes', 'skin', 'shin', 'foot', 'shirt', 'upper', 'lower', 'shoes', 'skirt', 'hem', 'hair1', 'hair2', 'hair3', 'hair4', 'tail', 'scarf', 'cap', 'helmet', 'cone', 'bag', 'pack', 'carry', 'sandal', 'strap']
PN = {k: i for i, k in enumerate(PARTS)}

# ---------------------------------------------------------------- the picture: 1024 x 1024, cut up as follows (x, y, w, h)
SIZE = 1024
RECT = {('head', g, a): (a * 256, g * 341, 256, 341) for g in (0, 1) for a in (0, 1, 2)}
RECT.update({('hair', g, i): (768 + 128 * (i % 2), (i // 2 + g * 2) * 128, 128, 128) for g in (0, 1) for i in range(4)})
RECT.update({('tail',): (768, 512, 64, 128), ('scarf',): (832, 512, 192, 128), ('skirt',): (768, 640, 256, 42),
             ('cloth', 0): (0, 682, 342, 342), ('cloth', 1): (342, 682, 342, 342), ('shoes',): (684, 682, 170, 170), ('white',): (854, 682, 16, 16), ('eye',): (872, 682, 48, 48),
             ('handR',): (684, 852, 120, 114), ('handL',): (804, 852, 120, 114), ('body',): (924, 736, 100, 230), ('footR',): (684, 966, 60, 58), ('footL',): (744, 966, 60, 58)})
atlas = np.zeros((SIZE, SIZE, 4)); atlas[..., 3] = 1
def into(rect, uv, frm=(0, 0, 1, 1), pad=1.5):
    # uv within `frm` (u0, v0, u1, v1; v upwards) -> place in the picture (v downwards from the top)
    x, y, w, h = RECT[rect]; u0, v0, u1, v1 = frm
    return np.stack([(x + pad + (uv[:, 0] - u0) / (u1 - u0) * (w - 2 * pad)) / SIZE, (y + pad + (v1 - uv[:, 1]) / (v1 - v0) * (h - 2 * pad)) / SIZE], 1)
def picture(path): return np.asarray(Image.open(mh.PACK + '/' + path).convert('RGBA')).astype(float) / 255
def cut(img, frm, rect, pad=1.5):
    # the part `frm` of a picture, made smaller (averaged), at its place in the big one
    x, y, w, h = RECT[rect]; H, W = img.shape[:2]; u0, v0, u1, v1 = frm
    du = (u1 - u0) / (w - 2 * pad); dv = (v1 - v0) / (h - 2 * pad)
    box = [(u0 - pad * du) * W, (1 - v1 - pad * dv) * H, (u1 + pad * du) * W, (1 - v0 + pad * dv) * H]
    out = []
    for c in range(img.shape[2]):
        im = Image.fromarray((img[..., c] * 65535).clip(0, 65535).astype(np.uint16).astype(np.int32), 'I').convert('F')
        e = 40; big = Image.fromarray(np.pad(np.asarray(im), e, mode='edge'))
        out.append(np.asarray(big.resize((w, h), Image.BOX if False else Image.LANCZOS, box=[b + e for b in box])) / 65535)
    return np.stack(out, -1).clip(0, 1)
def put(rect, img):
    x, y, w, h = RECT[rect]; atlas[y:y + h, x:x + w, :img.shape[2]] = img
def spread(img, known):
    # fills what is not known with the nearest known colour
    i = ndimage.distance_transform_edt(~known, return_distances=False, return_indices=True)
    return img[tuple(i)]
srgb = lambda v: np.where(v <= 0.0031308, v * 12.92, 1.055 * np.maximum(v, 1e-9) ** (1 / 2.4) - 0.055)
linear = lambda v: np.where(v <= 0.04045, v / 12.92, ((np.maximum(v, 0) + 0.055) / 1.055) ** 2.4)

def paint(shape, tris, uv, values, wrap=False):
    # triangles laid flat into a picture of this shape: for every pixel the blended corner values, and which are covered
    h, w = shape; out = np.zeros((h, w, values.shape[1])); known = np.zeros((h, w), bool)
    P = np.stack([uv[:, 0] * w - 0.5, uv[:, 1] * h - 0.5], 1)
    for a, b, c in tris:
        p = P[[a, b, c]]; lo = np.floor(p.min(0)).astype(int); hi = np.ceil(p.max(0)).astype(int)
        lo = np.maximum(lo, 0); hi = np.minimum(hi, [w - 1, h - 1])
        if (hi < lo).any(): continue
        gx, gy = np.meshgrid(np.arange(lo[0], hi[0] + 1), np.arange(lo[1], hi[1] + 1))
        d = (p[1, 1] - p[2, 1]) * (p[0, 0] - p[2, 0]) + (p[2, 0] - p[1, 0]) * (p[0, 1] - p[2, 1])
        if abs(d) < 1e-12: continue
        l0 = ((p[1, 1] - p[2, 1]) * (gx - p[2, 0]) + (p[2, 0] - p[1, 0]) * (gy - p[2, 1])) / d
        l1 = ((p[2, 1] - p[0, 1]) * (gx - p[2, 0]) + (p[0, 0] - p[2, 0]) * (gy - p[2, 1])) / d
        l2 = 1 - l0 - l1; ok = (l0 >= -0.01) & (l1 >= -0.01) & (l2 >= -0.01)
        out[gy[ok], gx[ok]] = l0[ok][:, None] * values[a] + l1[ok][:, None] * values[b] + l2[ok][:, None] * values[c]; known[gy[ok], gx[ok]] = True
    return out, known

# ---------------------------------------------------------------- meshes
def fans(f, ft):
    out = []
    for a, b in zip(f, ft):
        for i in range(1, len(a) - 1): out.append((a[0], a[i], a[i + 1], b[0], b[i], b[i + 1]))
    return np.array(out)
def normals(P, T):
    n = np.zeros_like(P); f = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]])
    for j in range(3): np.add.at(n, T[:, j], f)
    return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)
def welded_normals(p):
    ids, first = weld(p.P, p.T, 5); return normals(p.P[first], ids[p.T])[ids]
class Piece:
    # P corners in metres (as modelled, soles at 0), N normals, W bone weights, D what a stouter build adds; T triangles;
    # U places in the picture and UT the triangles there; part: the number of the part, per triangle
    def __init__(s, P, T, U, UT, W, part, D=None, N=None, care=None):
        s.P = np.asarray(P, float); s.T = np.asarray(T, int); s.U = np.asarray(U, float); s.UT = np.asarray(UT, int); s.W = np.asarray(W, float)
        s.part = np.full(len(s.T), PN[part]) if isinstance(part, str) else np.asarray(part)
        s.D = np.zeros_like(s.P) if D is None else np.asarray(D, float); s.N = normals(s.P, s.T) if N is None else np.asarray(N, float)
        s.care = np.ones(len(s.P)) if care is None else np.asarray(care, float); s.loose = np.zeros(len(s.P))
    def only(s, keep):
        # the triangles `keep`, and the corners they use
        T, UT = s.T[keep], s.UT[keep]; v = np.unique(T); u = np.unique(UT); nv = np.zeros(len(s.P), int); nv[v] = np.arange(len(v)); nu = np.zeros(len(s.U), int); nu[u] = np.arange(len(u))
        return Piece(s.P[v], nv[T], s.U[u], nu[UT], s.W[v], s.part[keep], s.D[v], s.N[v], s.care[v])
    def slice(s, side, below):
        # cut along the line where side(corner) = 0; the triangles on the negative side become the part `below`
        d = side(s.P); d = np.where(np.abs(d) < 1e-7, 1e-7, d)
        P, U, W, D, N, C = list(s.P), list(s.U), list(s.W), list(s.D), list(s.N), list(s.care); T, UT, part = [], [], []; vm, um = {}, {}
        def cutv(a, b):
            k = (min(a, b), max(a, b))
            if k not in vm:
                t = d[k[0]] / (d[k[0]] - d[k[1]]); mixv = lambda L: L[k[0]] * (1 - t) + L[k[1]] * t
                vm[k] = len(P); P.append(mixv(P)); W.append(mixv(W)); D.append(mixv(D)); C.append(mixv(C)); n = mixv(N); N.append(n / max(np.linalg.norm(n), 1e-9))
            return vm[k]
        def cutu(a, b, ua, ub):
            k = (ua, ub) if ua < ub else (ub, ua); t = d[a] / (d[a] - d[b])
            if (k, a < b) not in um: um[(k, a < b)] = len(U); U.append(U[ua] * (1 - t) + U[ub] * t)
            return um[(k, a < b)]
        for t, u, p in zip(s.T, s.UT, s.part):
            up = [d[i] > 0 for i in t]
            if all(up) or not any(up): T.append(list(t)); UT.append(list(u)); part.append(p if up[0] else below); continue
            for want in (True, False):
                poly, pu = [], []
                for j in range(3):
                    k = (j + 1) % 3
                    if up[j] == want: poly.append(t[j]); pu.append(u[j])
                    if up[j] != up[k]: poly.append(cutv(t[j], t[k])); pu.append(cutu(t[j], t[k], u[j], u[k]))
                for j in range(1, len(poly) - 1): T.append([poly[0], poly[j], poly[j + 1]]); UT.append([pu[0], pu[j], pu[j + 1]]); part.append(p if want else below)
        return Piece(P, T, U, UT, W, part, D, N, C)

class Figure:
    def __init__(s, gender, tall, body, stout, body_mesh, suit, shoes):
        s.g = 0 if gender == 'male' else 1
        s.v = body; s.big = stout
        ys = s.v[sorted({i for f, g in zip(mh.base().f, mh.base().g) if g == 'body' for i in f})][:, 1]
        s.size = tall / (ys.max() - ys.min()); s.k = Skeleton(s.v, s.size); s.kb = Skeleton(s.big, s.size)
        s.pieces = []; s.quota = []
        print(gender, 'hips', round(s.k.hip, 3), 'head', s.k.p['head'].round(3))
    def grown(s, P, Pb, W):
        # what the stouter build adds, hung on the same skeleton
        sh = np.array([s.kb.p[b] - s.k.p[b] for b in BONES]); return Pb - P - W @ sh
    def take(s, name, part, uv=None, tris=None):
        m = mh.piece(name); T = fans(m.f, m.ft)
        if tris is not None: T = T[tris]
        P = s.k.place(mh.wear(m.clo, s.v)); Pb = s.kb.place(mh.wear(m.clo, s.big)); W = piece_weights(m, bone_w)
        return Piece(P, T[:, :3], m.vt if uv is None else uv(m.vt), T[:, 3:], W, part, s.grown(P, Pb, W), normals(P, fans(m.f, m.ft)[:, :3])).only(np.ones(len(T), bool))
    def add(s, piece, quota): s.pieces.append(piece); s.quota.append(quota)

bone_w = bone_weights()
main = lambda W: np.array(BONES)[W.argmax(1)]

def shapes():
    # the build of the two figures (from the open shape targets): of average weight, faces of South-East Asia
    man = mh.human('male', muscle=0.56, weight=0.46, ideal=0.7, extra=[('mouth/mouth-scale-vert-decr', 0.3), ('mouth/mouth-angles-up', 0.75), ('eyebrows/eyebrows-angle-up', 0.55), ('eyebrows/eyebrows-trans-up', 0.35)])
    manb = mh.human('male', muscle=0.5, weight=0.95, ideal=0.5)
    woman = mh.human('female', muscle=0.46, weight=0.42, ideal=0.9, extra=[('mouth/mouth-scale-vert-decr', 0.4), ('mouth/mouth-angles-up', 0.95), ('eyebrows/eyebrows-angle-up', 0.45), ('eyebrows/eyebrows-trans-up', 0.3)])
    womanb = mh.human('female', muscle=0.45, weight=0.95, ideal=0.5)
    return man, manb, woman, womanb

# ---------------------------------------------------------------- hair: a smooth shell instead of hundreds of loose strips
# The strips are laid down on a map of the head: across: the direction (0 and 1: behind, 0.5: the face), down: from the
# crown to level with the ears, then on down in steps of height. What lies outermost there counts.
MAP = 128
class Dome:
    def __init__(s, c, low, top=0.5):
        s.c = np.asarray(c, float); s.low = low; s.top = top   # low: how far below the middle the map reaches (metres)
    def to(s, P):
        d = P - s.c; h = np.hypot(d[:, 0], d[:, 2]); u = (np.arctan2(d[:, 2], -d[:, 0]) / (2 * np.pi)) % 1
        u = (np.arctan2(-d[:, 2], -d[:, 0]) / (2 * np.pi)) % 1
        up = d[:, 1] > 0; t = np.where(up, np.arctan2(h, d[:, 1]) / (np.pi / 2) * s.top, s.top + (1 - s.top) * (-d[:, 1] / s.low))
        return u, t, np.where(up, np.linalg.norm(d, axis=1), h)
    def at(s, u, t, r):
        a = u * 2 * np.pi; up = t < s.top; e = np.minimum(t / s.top, 1) * np.pi / 2
        h = np.where(up, r * np.sin(e), r); y = np.where(up, r * np.cos(e), -(t - s.top) / (1 - s.top) * s.low)
        return s.c + np.stack([-h * np.cos(a), y, -h * np.sin(a)], -1)
def lay(dome, P, T, uv, UT, tex, skip=None, seed=1, thick=0.45):
    # lays triangles down on the map; returns distance, brightness and cover for every field
    rng = np.random.default_rng(seed); n = MAP * 2; R = np.zeros((n, n)); L = np.zeros((n, n)); H, W = tex.shape[:2]
    a, b, c = P[T[:, 0]], P[T[:, 1]], P[T[:, 2]]; area = np.linalg.norm(np.cross(b - a, c - a), axis=1) / 2
    k = np.maximum(8, (area / (0.0011 ** 2) * 1.6).astype(int)); idx = np.repeat(np.arange(len(T)), k)
    r1, r2 = np.sqrt(rng.random(len(idx))), rng.random(len(idx)); w = np.stack([1 - r1, r1 * (1 - r2), r1 * r2], 1)
    p = (P[T[idx]] * w[:, :, None]).sum(1); q = (uv[UT[idx]] * w[:, :, None]).sum(1)
    col = tex[((1 - q[:, 1]) % 1 * H).astype(int).clip(0, H - 1), (q[:, 0] % 1 * W).astype(int).clip(0, W - 1)]
    ok = col[:, 3] > thick
    if skip is not None: ok &= ~skip(p)
    p, col = p[ok], col[ok]; u, t, r = dome.to(p); i = (u * n).astype(int) % n; j = (t * n).astype(int); ok = (j >= 0) & (j < n); i, j, r, col = i[ok], j[ok], r[ok], col[ok]
    lum = col[:, :3] @ [0.3, 0.55, 0.15]; o = np.argsort(r); R[j[o], i[o]] = r[o]; L[j[o], i[o]] = lum[o]
    return R, L, R > 0
def shell(dome, R, L, C, close=2, soft=3.0, rim=None):
    # smooth: small gaps closed, stray hairs left out; then distance and brightness everywhere, cover with a soft edge
    n = MAP * 2; pad = 24; wrap = lambda a: np.concatenate([a[:, -pad:], a, a[:, :pad]], 1); un = lambda a: a[:, pad:-pad]
    C = ndimage.binary_closing(np.pad(wrap(C), ((8, 0), (0, 0)), mode='edge'), iterations=close)[8:]; C = ndimage.binary_opening(C, iterations=2)
    C = ndimage.binary_fill_holes(C) if rim is None else C
    R, L = wrap(R), wrap(L); known = (R > 0) & C
    R2, L2 = spread(R, known), spread(L, known)
    R2 = ndimage.percentile_filter(R2, 60, size=9); R2 = ndimage.gaussian_filter(R2, soft)
    # (near the crown a whole row is one point)
    for j in range(16): R2[j] = R2[j] * (j / 16) + R2[j].mean() * (1 - j / 16)
    C = ndimage.gaussian_filter(C.astype(float), 1.6); L2 = ndimage.gaussian_filter(L2, 0.5)
    return un(R2), un(L2), un(C)
def dome_piece(dome, R, C, rect, part, across=18, down=13, weight=None, lift=0.0, most=1.0, edge=0.02):
    # the shell as a mesh; fields without anything on them are left out
    n = MAP * 2; us = np.linspace(0, 1, across + 1); ts = np.concatenate([[0], np.linspace(0.075, most, down)])
    G, TT = np.meshgrid(us, ts); g, t = G.ravel(), TT.ravel()
    r = ndimage.map_coordinates(np.concatenate([R, R[:, :1]], 1), [np.minimum(t * n - 0.5, n - 1).clip(0), (g * n - 0.5).clip(0)], order=1, mode='nearest') + lift
    P = dome.at(g, t, r); w = across + 1; T = []
    cov = ndimage.maximum_filter(C, size=3)
    for j in range(len(ts) - 1):
        for i in range(across):
            a = cov[int(ts[j] * n):max(int(ts[j + 1] * n), int(ts[j] * n) + 1), int(us[i] * n):max(int(us[i + 1] * n), 1)]
            if a.size and a.max() < 0.3: continue
            q = [j * w + i, j * w + i + 1, (j + 1) * w + i + 1, (j + 1) * w + i]
            if j: T += [[q[0], q[1], q[2]], [q[0], q[2], q[3]]] if (i + j) % 2 else [[q[0], q[1], q[3]], [q[1], q[2], q[3]]]
            else: T += [[q[0], q[2], q[3]]]
    T = np.array(T); ids, first = weld(P, T, 5); uv = into(rect, np.stack([g, 1 - t], 1), pad=3.0)
    V = P[first]; T2 = ids[T]; ok = (T2[:, 0] != T2[:, 1]) & (T2[:, 1] != T2[:, 2]) & (T2[:, 0] != T2[:, 2])
    N = normals(V, T2[ok]); out = np.sign((N * (V - dome.c)).sum()); T3, UT3 = T2[ok], T[ok]
    if out < 0: T3, UT3 = T3[:, [0, 2, 1]], UT3[:, [0, 2, 1]]; N = -N
    W = np.zeros((len(V), len(BONES))); W[:, ID['head']] = 1
    if weight is not None: W = weight(V)
    return Piece(V, T3, uv, UT3, W, part, None, N)
def soft_step(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def hanging(k):
    # long hair and scarves: the upper part goes with the head, what lies on the shoulders with the chest
    def f(V):
        W = np.zeros((len(V), len(BONES))); y = soft_step(k.p['neck'][1] + 0.0, k.p['head'][1] + 0.03, V[:, 1]); W[:, ID['head']] = y; W[:, ID['neck']] = (1 - y) * soft_step(k.p['neck'][1] - 0.09, k.p['neck'][1] + 0.02, V[:, 1]); W[:, ID['chest']] = 1 - W.sum(1)
        return W
    return f

# ---------------------------------------------------------------- the skins
SKINS = [['skins/young_asian_male/young_lightskinned_male_diffuse3.png', 'skins/middleage_asian_male/middleage_lightskinned_male_diffuse2.png', 'skins/old_asian_male/old_lightskinned_male_diffuse2.png'],
         ['skins/young_asian_female/young_lightskinned_female_diffuse3.png', 'skins/middleage_asian_female/middleage_lightskinned_female_diffuse2.png', 'skins/old_asian_female/old_lightskinned_female_diffuse2.png']]
BROWS = [[1, 4, 9], [8, 6, 6]]
FACE = (0.638, 0.148, 0.995, 0.820)   # where the head lies in the skins of MakeHuman
HANDS = {'handR': (0.358, 0.006, 0.557, 0.200), 'handL': (0.567, 0.006, 0.766, 0.200), 'footR': (0.022, 0.008, 0.194, 0.170), 'footL': (0.195, 0.008, 0.367, 0.170)}
BODY = (0.008, 0.135, 0.755, 0.978)
def tone(img):
    # the plain colour of a skin: the middle of forehead and cheeks
    H, W = img.shape[:2]; a = linear(img[int((1 - 0.56) * H):int((1 - 0.40) * H), int(0.80 * W):int(0.90 * W), :3]).reshape(-1, 3)
    return np.median(a, axis=0)
def brows(fig, img, number, dark=0.92):
    # lays the eyebrows (little strips of their own there) into the picture of the face
    m = mh.piece(f'eyebrows/eyebrow{number:03d}'); T = fans(m.f, m.ft); P = fig.k.place(mh.wear(m.clo, fig.v)); tex = picture(f'eyebrows/eyebrow{number:03d}/eyebrow{number:03d}.png')
    b = mh.base(); ids = [i for i, g in enumerate(b.g) if g == 'body']; F = fans([b.f[i] for i in ids], [b.ft[i] for i in ids]); V = fig.k.place(fig.v)
    lo, hi = P.min(0) - 0.012, P.max(0) + 0.012; c = V[F[:, :3]].mean(1); F = F[((c > lo) & (c < hi)).all(1)]
    H, W = img.shape[:2]; uv = np.stack([b.vt[:, 0], 1 - b.vt[:, 1]], 1); q = uv[np.unique(F[:, 3:])]
    x0, y0 = np.floor(q.min(0) * [W, H]).astype(int) - 2; x1, y1 = np.ceil(q.max(0) * [W, H]).astype(int) + 2
    # (the place on the face of every pixel in that window)
    val = np.zeros((len(uv), 3)); val[F[:, 3:].ravel()] = V[F[:, :3].ravel()]
    at, known = paint((y1 - y0, x1 - x0), F[:, 3:], (uv * [W, H] - [x0, y0]) / [x1 - x0, y1 - y0], val)
    N = normals(V, fans([b.f[i] for i in ids], [b.ft[i] for i in ids])[:, :3]); val[F[:, 3:].ravel()] = N[F[:, :3].ravel()]
    nor, _ = paint((y1 - y0, x1 - x0), F[:, 3:], (uv * [W, H] - [x0, y0]) / [x1 - x0, y1 - y0], val)
    p, d = at[known], nor[known]; best = np.zeros((len(p), 4)); A, B, C = P[T[:, 0]], P[T[:, 1]], P[T[:, 2]]
    for t in range(len(T)):
        e1, e2 = B[t] - A[t], C[t] - A[t]; h = np.cross(d, e2); det = h @ e1; ok = np.abs(det) > 1e-12; f = np.where(ok, 1 / np.where(ok, det, 1), 0); s = p - A[t]
        u = f * (s * h).sum(1); qv = np.cross(s, e1); v = f * (d * qv).sum(1); r = f * (qv @ e2); hit = ok & (u >= 0) & (v >= 0) & (u + v <= 1) & (np.abs(r) < 0.014)
        if not hit.any(): continue
        w = (m.vt[T[t, 3]] * (1 - u - v)[:, None] + m.vt[T[t, 4]] * u[:, None] + m.vt[T[t, 5]] * v[:, None])[hit]
        th, tw = tex.shape[:2]; col = tex[((1 - w[:, 1]) * th).astype(int).clip(0, th - 1), (w[:, 0] * tw).astype(int).clip(0, tw - 1)]
        more = col[:, 3] > best[hit, 3]; k = np.flatnonzero(hit)[more]; best[k] = col[more]
    a = np.zeros(known.shape); a[known] = best[:, 3]; a = ndimage.gaussian_filter(a, 1.6) * dark
    win = img[y0:y1, x0:x1]; win[..., :3] = win[..., :3] * (1 - a[..., None]) + np.array([0.10, 0.075, 0.065]) * a[..., None]
def skins(figs):
    for g, fig in enumerate(figs):
        for a, path in enumerate(SKINS[g]):
            img = picture(path).copy(); brows(fig, img, BROWS[g][a], [0.95, 0.9, 0.6][a]); t = tone(img); print(' skin', path.split('/')[1], (srgb(t) * 255).round())
            put(('head', g, a), srgb((linear(cut(img[..., :3], FACE, ('head', g, a))) / t * 0.5).clip(0, 1)))
    img = picture(SKINS[0][0]); t = tone(img)
    for k, f in HANDS.items(): put((k,), srgb((linear(cut(img[..., :3], f, (k,))) / t * 0.5).clip(0, 1)))
    e = cut(picture('eyes/materials/brown_eye.png')[..., :3], (0, 0, 1, 1), ('eye',)); c = np.clip((e.max(2) - e.min(2)) * 2.4, 0, 1)[..., None]; put(('eye',), e * (1 - c) + e * [0.55, 0.5, 0.5] * c)
    # skirts: soft folds; the tail of hair: strands
    x, y, w, h = RECT[('skirt',)]; u, v = np.meshgrid((np.arange(w) + 0.5) / w, (np.arange(h) + 0.5) / h); q = u * 2 * np.pi * 2
    f = 1 + v * (0.10 * np.sin(q * 9 + 2.2 * np.sin(q * 2)) + 0.06 * np.sin(q * 17 + 1.3)); put(('skirt',), srgb(np.stack([f * 0.5, np.full_like(f, 0.5), np.full_like(f, 0.5)], -1)))
    x, y, w, h = RECT[('tail',)]; r = np.random.default_rng(5); n = ndimage.gaussian_filter(r.normal(size=(h, w)), (22, 0.9), mode=('nearest', 'wrap')); n /= n.std(); u, v = np.meshgrid((np.arange(w) + 0.5) / w, (np.arange(h) + 0.5) / h)
    put(('tail',), srgb(np.repeat(((1 + 0.22 * n) * (1.05 - 0.25 * v) * 0.5)[..., None], 3, 2).clip(0, 1)))
    return img, t
def covered_by(rect, uv, tris, k=4):
    # which fields of a part of the picture lie wholly under these triangles
    x, y, w, h = RECT[rect]; _, known = paint((h * k, w * k), tris, (uv * SIZE - [x, y]) / [w, h], np.ones((len(uv), 1))); return known.reshape(h, k, w, k).mean((1, 3)) > 0.97
def clean(rect, known):
    # (what lies beside the skin in the open pictures is black: it must not show at the seams)
    x, y, w, h = RECT[rect]; atlas[y:y + h, x:x + w, :3] = spread(atlas[y:y + h, x:x + w, :3], known)
def bare_picture(uv, tris, img, t):
    # neck, arms and shins: only what is ever seen of them; the rest of the field is filled with the nearest of that
    rect = ('body',); x, y, w, h = RECT[rect]; c = linear(cut(img[..., :3], BODY, rect)) / t * 0.5; known = covered_by(rect, uv, tris)
    old = BARE.setdefault('known', np.zeros((h, w), bool)); old |= known; c = spread(c, old); put(rect, srgb(c.clip(0, 1)))
BARE = {}

# ---------------------------------------------------------------- clothes: folds and shade from the open pictures, no colours, no marks
def folds(name, deep=0.55, ao=0.55, blur=0):
    n = picture(f'{name}/{name.split("/")[1]}_normal.png')[..., :3] * 2 - 1; a = picture(f'{name}/{name.split("/")[1]}_ao.png')[..., 0]
    k = 1024; f = lambda c: np.asarray(Image.fromarray(c.astype(np.float32), 'F').resize((k, k), Image.BOX))
    nx, ny, a = f(n[..., 0]), f(n[..., 1]), f(a)
    if blur: nx, ny = ndimage.gaussian_filter(nx, blur), ndimage.gaussian_filter(ny, blur)
    q = (1 + deep * ny + deep * 0.35 * nx).clip(0.35, 1.5) * (1 - ao + ao * a); return 1 + np.where(q < 1, 0.7, 1) * (q - 1)
def cloth(g, name, jeans):
    # red: folds; green: the worn look of jeans; blue: hems and collar (0.5 everywhere = plain)
    sh = folds(name); d = picture(f'{name}/{name.split("/")[1]}_diffuse.png')[..., :3]; k = 1024
    lum = np.asarray(Image.fromarray(linear(d @ [0.25, 0.6, 0.15]).astype(np.float32), 'F').resize((k, k), Image.BOX))
    y0 = int((1 - jeans) * k) ; j = lum[y0:].copy(); blue = np.asarray(Image.fromarray((d[..., 2] - d[..., 0]).astype(np.float32), 'F').resize((k, k), Image.BOX))[y0:] > 0.08
    m = np.median(j[blue]); worn = np.ones((k, k)); worn[y0:] = np.where(blue, (j / m) ** 0.8, 1)
    out = np.stack([sh, worn.clip(0.3, 2), np.ones((k, k))], -1) * 0.5
    put(('cloth', g), srgb(cut(out, (0, 0, 1, 1), ('cloth', g)).clip(0, 1)))
def shoe_picture():
    d = picture('clothes/shoes05/shoes05_diffuse.png'); lum = linear(d[..., :3] @ [0.3, 0.4, 0.3]); known = d[..., 3] > 0.5; lum = spread(lum, known)
    # (the sole: dark; no lettering, no maker's marks: only light and dark, softened)
    lum = ndimage.gaussian_filter(lum, 16); k = lum / np.percentile(lum, 97); out = np.repeat((0.07 + 0.95 * k)[..., None], 3, 2) * 0.5
    put(('shoes',), srgb(cut(out, (0, 0, 1, 1), ('shoes',)).clip(0, 1)))

# ---------------------------------------------------------------- things made here
def sheet(rows, close=False):
    # a net of corners [rows][columns] as triangles
    R, C = len(rows), len(rows[0]); T = []
    for i in range(R - 1):
        for j in range(C - (0 if close else 1)):
            a, b, c, d = i * C + j, i * C + (j + 1) % C, (i + 1) * C + (j + 1) % C, (i + 1) * C + j
            T += [[a, b, c], [a, c, d]]
    return np.array(rows, float).reshape(-1, 3), np.array(T)
def plain(P, T, W, part, rect=('white',), uv=None, outward=None, D=None):
    # a piece of one colour; outward: a point inside it, so that all faces look away from there
    ids, first = weld(P, T, 5); V = P[first]; T2 = ids[T]; ok = (T2[:, 0] != T2[:, 1]) & (T2[:, 1] != T2[:, 2]) & (T2[:, 0] != T2[:, 2]); T2 = T2[ok]; T1 = T[ok]
    if outward is not None:
        n = np.cross(V[T2[:, 1]] - V[T2[:, 0]], V[T2[:, 2]] - V[T2[:, 0]]); c = V[T2].mean(1); o = np.asarray(outward, float); o = o[None] if o.ndim == 1 else o
        near = o[np.argmin(((c[:, None] - o[None]) ** 2).sum(2), 1)]; bad = (n * (c - near)).sum(1) < 0; T2[bad] = T2[bad][:, [0, 2, 1]]; T1 = T1.copy(); T1[bad] = T1[bad][:, [0, 2, 1]]
    W = np.asarray(W, float); W = np.repeat(W[None], len(V), 0) if W.ndim == 1 else W[first]
    x, y, w, h = RECT[rect]
    if uv is None: U, UT = np.array([[(x + w / 2) / SIZE, (y + h / 2) / SIZE]]), np.zeros_like(T2)
    else: U, UT = into(rect, uv), T1
    return Piece(V, T2, U, UT, W, part, None if D is None else D[first])
def on(bone, k=1.0):
    w = np.zeros(len(BONES)); w[ID[bone]] = k; return w
def rounded(c, size, r=0.3, n=8, m=5, squash=None):
    # a box with round edges (a super-ellipsoid), as rows from the bottom up
    c, size = np.asarray(c, float), np.asarray(size, float) / 2; rows = []; p = lambda v: np.sign(v) * np.abs(v) ** r
    for i in range(m + 1):
        b = -np.pi / 2 + np.pi * i / m; row = []
        for j in range(n):
            a = 2 * np.pi * (j + 0.5) / n; q = np.array([p(np.cos(b)) * p(np.cos(a)), p(np.sin(b)), p(np.cos(b)) * p(np.sin(a))]) * size
            if squash: q = squash(q)
            row.append(c + q)
        rows.append(row)
    return sheet(rows, True)
def farthest(P, T, o, d):
    # how far along each ray (from o, direction d) the outermost of these triangles is; 0: none
    A, B, C = P[T[:, 0]], P[T[:, 1]], P[T[:, 2]]; e1, e2 = B - A, C - A; out = np.zeros(len(d))
    for i in range(len(d)):
        h = np.cross(d[i], e2); det = (e1 * h).sum(1); ok = np.abs(det) > 1e-14; f = np.where(ok, 1 / np.where(ok, det, 1), 0); s = o[i] - A
        u = f * (s * h).sum(1); q = np.cross(s, e1); v = f * (q @ d[i]); t = f * (e2 * q).sum(1); hit = ok & (u >= -1e-6) & (v >= -1e-6) & (u + v <= 1 + 1e-6) & (t > 0)
        out[i] = t[hit].max() if hit.any() else 0
    return out
def drape(p, k, slope=0.30, blur=5):
    # cloth hangs: from the widest place down it may only go in a little at a time
    arm = p.W[:, [ID['armL'], ID['armR'], ID['foreL'], ID['foreR']]].sum(1); ax = np.array([k.p['chest'][0], 0, 0]); d = p.P - ax; an = np.arctan2(d[:, 2], d[:, 0]); r = np.hypot(d[:, 0], d[:, 2]); y = p.P[:, 1]; y0, y1 = y.min(), y.max()
    A, B = 48, 40; tree_uv = np.stack([an, (y - y0)], 1); ok = arm < 0.35; from scipy.interpolate import griddata
    ga, gy = np.meshgrid(np.linspace(-np.pi, np.pi, A, endpoint=False), np.linspace(0, y1 - y0, B)); pts = np.concatenate([tree_uv[ok] + [q, 0] for q in (-2 * np.pi, 0, 2 * np.pi)]); val = np.tile(r[ok], 3)
    m = griddata(pts, val, (ga, gy), 'linear'); near = griddata(pts, val, (ga, gy), 'nearest'); m = np.where(np.isnan(m), near, m); n = m.copy(); step = (y1 - y0) / (B - 1)
    for j in range(B - 2, -1, -1): n[j] = np.maximum(n[j], n[j + 1] - slope * step)
    more = ndimage.gaussian_filter(np.concatenate([n - m] * 3, 1), (1.6, 1.6))[:, A:2 * A]
    q = ndimage.map_coordinates(np.concatenate([more, more[:, :1]], 1), [(y - y0) / step, (an + np.pi) / (2 * np.pi) * A], order=1, mode='nearest') * (1 - soft_step(0.1, 0.45, arm))
    u = np.stack([np.cos(an), np.zeros_like(an), np.sin(an)], 1); p.P = p.P + u * q[:, None]; p.N = normals(p.P, p.T) if len(p.U) == 0 else p.N; print(' draped by up to', round(q.max(), 3)); return p
def nearest_weights(piece, V):
    from scipy.spatial import cKDTree
    d, i = cKDTree(piece.P).query(V, k=4); w = 1 / (d + 1e-4); w /= w.sum(1, keepdims=True); return (piece.W[i] * w[:, :, None]).sum(1), (piece.D[i] * w[:, :, None]).sum(1)
def band(piece, path, width, part, out=0.004, side=None):
    # a strap along a path on a piece of clothing: [corners on it, directions away from the body], width across
    P, n = [np.asarray(a, float) for a in path]; t = np.gradient(P, axis=0); t /= np.linalg.norm(t, axis=1, keepdims=True); s = np.cross(t, n); s /= np.linalg.norm(s, axis=1, keepdims=True)
    rows = [[p + q * width / 2 + m * out, p + m * (out + 0.004), p - q * width / 2 + m * out] for p, q, m in zip(P, s, n)]; V, T = sheet(rows); W, D = nearest_weights(piece, V)
    r = plain(V, T, W, part, D=D); c = P.mean(0)
    f = np.cross(r.P[r.T[:, 1]] - r.P[r.T[:, 0]], r.P[r.T[:, 2]] - r.P[r.T[:, 0]]).sum(0) @ n.mean(0)
    return r
def body_normals(fig):
    b = mh.base(); ids = [i for i, g in enumerate(b.g) if g == 'body']; F = fans([b.f[i] for i in ids], [b.ft[i] for i in ids]); return normals(fig.k.place(fig.v), F[:, :3])

# how many triangles a piece has in each of the five versions: three with the pictures on them, two for afar
QUOTA = dict(head=(800, 240, 112, 50, 12), eyes=(56, 8, 0, 0, 0), hand=(216, 52, 20, 8, 2), arms=(216, 92, 50, 32, 12), shin=(150, 64, 36, 24, 8), foot=(150, 36, 14, 8, 2), shirt=(470, 200, 104, 66, 20), trousers=(470, 220, 110, 62, 20), shoe=(136, 40, 16, 8, 4),
             skirt=(300, 130, 70, 44, 14), hair=(260, 110, 56, 32, 9), tail=(60, 30, 16, 10, 4), scarf=(420, 170, 84, 48, 14), cap=(110, 50, 26, 18, 6), helmet=(190, 80, 44, 26, 10), cone=(56, 56, 14, 14, 8), bag=(90, 40, 20, 12, 4), pack=(150, 60, 26, 14, 4), strap=(60, 28, 14, 0, 0), carry=(60, 24, 14, 8, 4), sandal=(56, 20, 10, 6, 0))

def build(fig, body, suit, shoes, hairs, img, t):
    g = fig.g; k = fig.k; gone = np.zeros(len(mh.base().v), bool); hidden = {}
    for n in (suit, shoes): hidden[n] = np.zeros(len(gone), bool); hidden[n][mh.piece(n).clo.delete] = True
    m = mh.piece(body); ref, rw = m.clo.ref, m.clo.w; T = fans(m.f, m.ft); Nb = body_normals(fig); under = {n: hidden[n][ref].all(1) for n in hidden}
    # ---- the bare parts
    def skin_uv(vt):
        return vt
    full = fig.take(body, 'skin'); fine = (Nb[ref] * rw[:, :, None]).sum(1); ln = np.linalg.norm(fine, axis=1, keepdims=True); full.N = np.where(ln > 0.3, fine / np.maximum(ln, 1e-9), full.N)
    full.P = full.P - full.N * np.where(under[shoes], 0.012, np.where(under[suit], 0.003 + 0.019 * soft_step(k.p['shinR'][1] + 0.02, k.p['shinR'][1] + 0.10, full.P[:, 1]), 0))[:, None]
    s0 = fig.take(suit, 'shirt'); v = np.flatnonzero((full.P[:, 1] > k.p['chest'][1]) & ~under[suit] & (full.W[:, [ID[b + q] for b in ('fore', 'hand', 'fing', 'tips', 'thumb') for q in SIDES]].sum(1) < 0.3) & (full.P[:, 1] < k.p['neck'][1] + 0.05))
    f = farthest(s0.P, s0.T, full.P[v], full.N[v]); cov = (f > 0) & (f < 0.035); edges = {}
    for t_ in s0.T:
        for j in range(3): e = (min(t_[j], t_[(j + 1) % 3]), max(t_[j], t_[(j + 1) % 3])); edges[e] = edges.get(e, 0) + 1
    rim_ = s0.P[np.unique([i for e, q in edges.items() if q == 1 for i in e])]; deep = np.sqrt(((full.P[v][:, None] - rim_[None]) ** 2).sum(2)).min(1); full.P[v] -= full.N[v] * (cov * (0.002 + 0.012 * soft_step(0.0, 0.022, deep)))[:, None]; print(' under the collar', int(cov.sum()))
    u = m.vt[T[:, 3:]].mean(1); inside = lambda r: (u[:, 0] > r[0]) & (u[:, 0] < r[2]) & (u[:, 1] > r[1]) & (u[:, 1] < r[3])
    # (the fields overlap a little: what is an arm or a leg is no face)
    limb = lambda names: full.W[:, [ID[b + q] for b in names for q in SIDES]].sum(1)[T[:, :3]].mean(1); arm_, leg_ = limb(('arm', 'fore', 'hand', 'fing', 'tips', 'thumb')), limb(('thigh', 'shin', 'foot', 'toes'))
    where = {'head': inside(FACE) & (arm_ + leg_ < 0.1), **{h: inside(r) & ((arm_ if h[0] == 'h' else leg_) > 0.5) for h, r in HANDS.items()}}; where['body'] = inside(BODY) & ~np.any([where[q] for q in where], 0)
    def bare(sel, rect, frm, part, care=None):
        p = full.only(np.flatnonzero(sel)); p.U = into(rect, p.U, frm); p.part[:] = PN[part]
        if care: p.care = care(p)
        return p
    covered = lambda n: under[n][T[:, :3]].all(1)
    face_care = lambda p: 1 + 5 * soft_step(0.03, 0.07, p.P[:, 0] - k.p['head'][0]) * (p.P[:, 1] > k.p['head'][1] - 0.06)
    head = bare(where['head'], ('head', g, 0), FACE, 'head', face_care); known = covered_by(('head', g, 0), head.U, head.UT); fig.add(head, QUOTA['head'])
    for a in range(3): clean(('head', g, a), known)
    legs = k.p['shinR'][1] + 0.15; low = (full.P[T[:, :3], 1] < legs).all(1)
    arms, shins = bare(where['body'] & ~covered(suit) & ~low, ('body',), BODY, 'skin'), bare(where['body'] & low, ('body',), BODY, 'shin')
    for p in (arms, shins): bare_picture(p.U, p.UT, img, t)
    # (long sleeves: these corners of the arms, down to the wrist)
    def sleeve(p):
        al = p.W[:, [ID[b + q] for b in ('arm', 'fore', 'hand') for q in SIDES]].sum(1); wr = np.array([k.p['hand' + q] for q in SIDES]); el = np.array([k.p['fore' + q] for q in SIDES]); q = (p.P[:, 2] > 0).astype(int); d = ((p.P - wr[q]) * (el[q] - wr[q])).sum(1) / np.linalg.norm(el[q] - wr[q], axis=1); p.loose = (al > 0.10) * np.clip((d + 0.004) / 0.03 + 0.5, 0, 1); return p
    sleeve(arms)
    for h in ('handR', 'handL'):
        p = bare(where[h], (h,), HANDS[h], 'skin')
        if g == 0: clean((h,), covered_by((h,), p.U, p.UT))
        fig.add(sleeve(p), QUOTA['hand'])
    fig.add(arms, QUOTA['arms']); fig.add(shins, QUOTA['shin'])
    for h in ('footR', 'footL'):
        p = bare(where[h], (h,), HANDS[h], 'foot')
        if g == 0: clean((h,), covered_by((h,), p.U, p.UT))
        fig.add(p, QUOTA['foot'])
    e = fig.take('eyes/low-poly', 'eyes', lambda vt: into(('eye',), vt)); c = [e.P[np.sign(e.P[:, 2]) == s].mean(0) for s in (-1, 1)]
    f = e.P[e.T].mean(1); e = e.only(np.flatnonzero((f - np.array([c[0] if z < 0 else c[1] for z in f[:, 2]]))[:, 0] > 0.002)); fig.add(e, QUOTA['eyes'])
    # ---- shirt, trousers (cut at the knee, for shorts), shoes
    s = fig.take(suit, 'shirt', lambda vt: into(('cloth', g), vt, pad=1.5)); par = np.arange(len(s.P))
    def root(i):
        while par[i] != i: par[i] = par[par[i]]; i = par[i]
        return i
    for t in s.T:
        for i in t[1:]: par[root(i)] = root(t[0])
    r = np.array([root(i) for i in range(len(par))]); high = {q: s.P[r == q][:, 1].max() for q in np.unique(r)}; top = max(high, key=high.get)
    shirt = s.only(np.flatnonzero(r[s.T[:, 0]] == top)); tr = s.only(np.flatnonzero(r[s.T[:, 0]] != top)); tr.part[:] = PN['upper']
    knee = {q: (k.p['shin' + q], (k.p['thigh' + q] - k.p['shin' + q]) / np.linalg.norm(k.p['thigh' + q] - k.p['shin' + q])) for q in SIDES}
    def above(P, up=0.03):
        a = np.stack([(P - knee[q][0]) @ knee[q][1] - up for q in SIDES], 1); return np.where(P[:, 2] < 0, a[:, 0], a[:, 1])
    tr = tr.slice(above, PN['lower']); shirt = drape(shirt, k, 0.22 if g else 0.35); shirt.N = welded_normals(shirt)
    sl = shirt.W[:, [ID[b + q] for b in ('arm', 'fore') for q in SIDES]].sum(1); q = (shirt.P[:, 2] > 0).astype(int); a0, a1 = np.array([k.p['arm' + e] for e in SIDES]), np.array([k.p['fore' + e] for e in SIDES]); ax = (a1 - a0) / np.linalg.norm(a1 - a0, axis=1, keepdims=True); far = ((shirt.P - a0[q]) * ax[q]).sum(1) * (sl > 0.4); end = far.max(); print(' sleeves end at', round(end, 3), 'of', np.linalg.norm(a1 - a0, axis=1).round(3))
    off = shirt.P - a0[q]; off -= ax[q] * (off * ax[q]).sum(1, keepdims=True); off /= np.maximum(np.linalg.norm(off, axis=1, keepdims=True), 1e-9); shirt.P = shirt.P + off * (0.008 * soft_step(end - 0.09, end - 0.01, far) * (sl > 0.4))[:, None]
    shirt.loose = (1 - soft_step(0.01, 0.13, shirt.P[:, 1] - shirt.P[:, 1].min())) * (sl < 0.4); tr.loose = soft_step(0.22, 0.0, above(tr.P)) if False else (1 - soft_step(0.0, 0.2, np.maximum(above(tr.P), 0))) * (above(tr.P) > -0.002)
    hem_ = shirt.P[sl < 0.4][:, 1].min(); tr.P = tr.P - tr.N * (0.016 * soft_step(hem_ + 0.012, hem_ + 0.05, tr.P[:, 1]))[:, None]
    shirt.P = shirt.P + shirt.N * ((0.008 + 0.014 * (1 - soft_step(0.03, 0.10, np.abs(shirt.P[:, 2]))) * (shirt.P[:, 0] > k.p['chest'][0])) * (1 - soft_step(0.03, 0.15, shirt.P[:, 1] - hem_)) * (sl < 0.4))[:, None]
    E = np.concatenate([shirt.T[:, [0, 1]], shirt.T[:, [1, 2]], shirt.T[:, [2, 0]]]); E = np.concatenate([E, E[:, ::-1]])
    for _ in range(2):
        n_ = shirt.N * 1.0; np.add.at(n_, E[:, 0], shirt.N[E[:, 1]] * 0.5); shirt.N = n_ / np.maximum(np.linalg.norm(n_, axis=1, keepdims=True), 1e-9)
    fig.add(shirt, QUOTA['shirt']); fig.add(tr, QUOTA['trousers'])
    sh = fig.take(shoes, 'shoes', lambda vt: into(('shoes',), vt))
    for q in SIDES:
        a = k.p['foot' + q]; w = soft_step(a[1] - 0.012, a[1] + 0.012, sh.P[:, 1]) * (np.sign(sh.P[:, 2]) == (1 if q == 'R' else -1)); sh.P[:, 0] -= (sh.P[:, 0] - a[0]) * 0.30 * w; sh.P[:, 2] -= (sh.P[:, 2] - a[2]) * 0.30 * w; sh.P[:, 1] = np.where(w > 0, np.minimum(sh.P[:, 1], a[1] + 0.03), sh.P[:, 1])
    for q in (-1, 1): fig.add(sh.only(np.flatnonzero(np.sign(sh.P[sh.T].mean(1)[:, 2]) == q)), QUOTA['shoe'])
    # ---- hair
    c = k.p['head'] + np.array([0.018, 0.075, 0]); scalp = {}
    def skull(low):
        if low not in scalp:
            d = Dome(c, low); h = np.flatnonzero(where['head'] | (where['body'] & (full.P[T[:, :3], 1] > c[1] - low - 0.05).all(1)))
            R, L, C = lay(d, full.P, T[h][:, :3], m.vt, T[h][:, 3:], np.ones((8, 8, 4))); R = spread(R, C); scalp[low] = ndimage.gaussian_filter(R, 2)
        return scalp[low]
    def under_hat(p, dome):
        # how far a corner of the hair moves in when something is worn on the head
        u2, t2, r2 = dome.to(p.P); n = MAP * 2; rs = skull(dome.low)[(t2 * n).astype(int).clip(0, n - 1), (u2 * n).astype(int) % n]; pull = np.minimum(0, rs + 0.003 - r2) * (1 - soft_step(0.40, 0.52, t2))
        o = dome.at(u2, t2, r2 + pull) - p.P; return o
    for i, h in enumerate(hairs):
        low = 0.40 if h == 'long01' else 0.19; dome = Dome(c, low); hm = mh.piece('hair/' + h); HT = fans(hm.f, hm.ft); HP = k.place(mh.wear(hm.clo, fig.v)); tex = picture(f'hair/{h}/{h}_diffuse.png')
        skip = (lambda p: (p[:, 0] < c[0] - 0.09) & (np.linalg.norm(p - c, axis=1) > 0.112)) if h == 'ponytail01' else None
        R, L, C = lay(dome, HP, HT[:, :3], hm.vt, HT[:, 3:], tex, skip); R, L, C = shell(dome, R, L, C, close=5 if h == 'ponytail01' else 3)
        base = skull(low); R = np.where(C > 0.05, np.maximum(R, base + 0.007), R); R = ndimage.gaussian_filter(R, 1.2)
        lum = 1 + (L / np.median(L[C > 0.5]) - 1) * 0.55; im = np.stack([lum * 0.5] * 3, -1).clip(0.12, 1); im = np.concatenate([srgb(im), C[..., None]], -1)
        x, y, w, hh = RECT[('hair', g, i)]; put(('hair', g, i), im.reshape(hh, 2, w, 2, 4).mean((1, 3)))
        p = dome_piece(dome, R, C, ('hair', g, i), f'hair{i + 1}', weight=hanging(k) if h == 'long01' else None); p.D = under_hat(p, dome); fig.add(p, QUOTA['hair'])
        if h == 'ponytail01':
            # the tail: a tapering tuft from the knot down
            way = [np.array([c[0] - 0.098, c[1] + 0.03, 0]), np.array([c[0] - 0.135, c[1] + 0.035, 0]), np.array([c[0] - 0.158, c[1] - 0.02, 0]), np.array([c[0] - 0.163, c[1] - 0.10, 0]), np.array([c[0] - 0.158, c[1] - 0.19, 0]), np.array([c[0] - 0.152, c[1] - 0.25, 0])]
            wide = [0.012, 0.017, 0.030, 0.034, 0.028, 0.006]; rows, uv = [], []
            for j, (q, w0) in enumerate(zip(way, wide)):
                d = (way[min(j + 1, 5)] - way[max(j - 1, 0)]); d /= np.linalg.norm(d); a = np.cross(d, [0, 0, 1])
                rows.append([q + a * np.cos(b) * w0 * 0.8 + np.array([0, 0, 1]) * np.sin(b) * w0 for b in np.linspace(0, 2 * np.pi, 8)]); uv += [[b, 1 - j / 5] for b in np.linspace(0, 1, 8)]
            V, TT = sheet(rows); t = plain(V, TT, on('head'), 'tail', ('tail',), np.array(uv), outward=np.array(way)); fig.add(t, QUOTA['tail'])
    # ---- on the head: cap, motorcycle helmet, the wide hat of palm leaves, headscarf
    n = MAP * 2; dome = Dome(c, 0.19); R0 = ndimage.gaussian_filter(skull(0.19), 5); UU, TT_ = np.meshgrid((np.arange(n) + 0.5) / n, (np.arange(n) + 0.5) / n); front = np.cos((UU - 0.5) * 2 * np.pi)
    def crown(part, more, rim, quota, across=14, down=6, extra=None):
        us = np.linspace(0, 1, across + 1)[:-1]; rows = []
        for j in range(down + 1):
            t = np.array([rim(np.cos((a - 0.5) * 2 * np.pi)) for a in us]) * j / down; r = R0[(t * n).astype(int).clip(0, n - 1), (us * n).astype(int) % n] + more(us, t); rows.append(dome.at(us, t, r))
        V, T3 = sheet(rows, True); p = plain(V, T3, on('head'), part, outward=c); fig.add(p, quota); return rows[-1], us
    rim, us = crown('cap', lambda u, t: 0.015 + 0.010 * (1 - (t / 0.5) ** 2), lambda f: 0.43 - 0.07 * f, QUOTA['cap'])
    rows = []
    for o, dn in ((0, 0), (0.035, 0.005), (0.074, 0.017)):
        a = np.linspace(0.365, 0.635, 9); t = np.array([0.43 - 0.07 * np.cos((q - 0.5) * 2 * np.pi) for q in a]); r = R0[(t * n).astype(int), (a * n).astype(int)] + 0.016; P = dome.at(a, t, r); f = np.cos((a - 0.5) / 0.135 * np.pi / 2)[:, None] ** 0.6
        rows.append(P + np.array([1, 0, 0]) * o * f - np.array([0, 1, 0]) * (dn + 0.10 * o * np.abs(a - 0.5)[:, None] / 0.135) * f)
    V, T3 = sheet(rows); fig.add(plain(V, T3, on('head'), 'cap'), (32, 14, 8, 6, 2))
    crown('helmet', lambda u, t: 0.040 + 0.006 * np.cos((u - 0.5) * 2 * np.pi), lambda f: 0.64 - 0.21 * soft_step(0.05, 0.62, f), QUOTA['helmet'], 20, 8)
    a = np.linspace(0, 2 * np.pi, 15)[:-1]; ring = lambda r, y: [c + np.array([r * np.cos(q) - 0.012, y, r * np.sin(q)]) for q in a]
    V, T3 = sheet([ring(0.004, 0.205), ring(0.10, 0.15), ring(0.225, 0.055)], True); fig.add(plain(V, T3, on('head'), 'cone', outward=c - [0, 0.3, 0]), QUOTA['cone'])
    if g == 1:
        # the headscarf: over head, neck and shoulders, open for the face
        d2 = Dome(c, 0.40); h = np.flatnonzero(where['head'] | where['body']); R, L, C = lay(d2, full.P, T[h][:, :3], m.vt, T[h][:, 3:], np.ones((8, 8, 4))); R1, L1, C1 = lay(d2, shirt.P, shirt.T, shirt.U, shirt.UT, np.ones((8, 8, 4)))
        R = np.maximum(R, R1); C = R > 0; R = spread(R, C); u, t = UU, TT_; f = front; R = np.minimum(R, 0.125 + 0.10 * soft_step(0.6, 0.85, t))
        R = R + 0.012 + 0.022 * soft_step(-0.35, -0.9, f) * np.exp(-((t - 0.42) / 0.16) ** 2); W3 = np.concatenate([R, R, R], 1); R = ndimage.gaussian_filter(np.maximum(ndimage.gaussian_filter(W3, (12, 9)), W3 * 0.985), (6, 6))[:, n:2 * n]
        for j in range(16): R[j] = R[j] * (j / 16) + R[j].mean() * (1 - j / 16)
        opening = (np.abs(u - 0.5) / 0.150) ** 2.3 + (np.abs(t - 0.462) / np.where(t < 0.462, 0.172, 0.176)) ** 2.3 < 1; hem = 0.86 + 0.12 * soft_step(0.1, 0.9, f) + 0.09 * soft_step(-0.2, -0.95, f); C = ((~opening) & (t < hem)).astype(float); C = ndimage.gaussian_filter(C, 1.3)
        p = dome_piece(d2, R, C, ('scarf',), 'scarf', across=20, down=16, weight=hanging(k)); fig.add(p, QUOTA['scarf'])
        # folds that run together under the chin
        a = np.arctan2(u - 0.5, t - 0.60 + 1e-6); q = np.hypot((u - 0.5) * 2.2, t - 0.60); w = 1 + 0.16 * np.sin(a * 13 + 5 * q) * soft_step(0.05, 0.3, q) * soft_step(0.4, 0.66, t) + 0.05 * np.sin(u * 50 + 9 * t); w *= 1 - 0.28 * np.exp(-(q / 0.10) ** 2)
        x, y, ww, hh = RECT[('scarf',)]; im = np.concatenate([srgb(np.repeat((w * 0.5)[..., None], 3, 2).clip(0, 1)), C[..., None]], -1); put(('scarf',), np.stack([np.asarray(Image.fromarray(im[..., q].astype(np.float32), 'F').resize((ww, hh), Image.BOX)) for q in range(4)], -1))
        # ---- skirts: long, and to the knee
        b = mh.base(); ids = [i for i, q in enumerate(b.g) if q == 'helper-skirt']; F = fans([b.f[i] for i in ids], [b.ft[i] for i in ids])[:, :3]; v = np.unique(F); no = np.zeros(len(b.v), int); no[v] = np.arange(len(v))
        P, Pb = k.place(fig.v)[v], fig.kb.place(fig.big)[v]; W = bone_w[v]; F = no[F]; mid = np.array([P[:, 0].mean(), 0, 0]); an = (np.arctan2(P[:, 2], P[:, 0] - mid[0]) / (2 * np.pi)) % 1; y0, y1 = P[:, 1].min(), P[:, 1].max()
        U, UT = [], []
        for t in F:
            q = an[t]; q = np.where(q < q.max() - 0.5, q + 1, q); UT.append([len(U), len(U) + 1, len(U) + 2]); U += [[(q[j] / 2) , (P[t[j], 1] - y0) / (y1 - y0)] for j in range(3)]
        U = np.array(U); key = {}; UT = np.array([[key.setdefault(tuple(np.round(U[i], 4)), len(key)) for i in t] for t in UT]); U = np.array(list(key))
        p = Piece(P, F, into(('skirt',), U), UT, W, 'skirt', fig.grown(P, Pb, W)); cy = k.p['shinR'][1] - 0.01; p = p.slice(lambda q: q[:, 1] - cy, PN['hem']); fig.add(p, QUOTA['skirt'])
    # ---- bags: over the shoulder, on the back, in the hand
    def loop(o, e1, e2, angles):
        d = np.cos(angles)[:, None] * e1 + np.sin(angles)[:, None] * e2; r = farthest(shirt.P, shirt.T, np.repeat(o[None], len(d), 0), d); i = np.arange(len(r)); ok = r > 0; r = np.interp(i, i[ok], r[ok]); return o + d * r[:, None], d
    hip = k.p['pelvis'][1]; sho = k.p['armR']; a0 = np.array([k.p['chest'][0], sho[1] + 0.03, 0.055]); b0 = np.array([k.p['chest'][0], hip + 0.10, -0.165]); o = (a0 + b0) / 2; e2 = (a0 - b0) / np.linalg.norm(a0 - b0); e1 = np.array([1.0, 0, 0])
    P, d = loop(o, e1, e2, np.linspace(-np.pi / 2, 1.5 * np.pi, 17)); fig.add(band(shirt, (P, d), 0.03, 'bag'), (64, 32, 16, 0, 0))
    V, T3 = rounded([0.0, hip + 0.015, -0.205], [0.27, 0.21, 0.075], 0.35, 8, 5); fig.add(plain(V, T3, on('pelvis'), 'bag', outward=V.mean(0)), QUOTA['bag'])
    back = shirt.P[(np.abs(shirt.P[:, 2]) < 0.05) & (np.abs(shirt.P[:, 1] - k.p['neck'][1] + 0.2) < 0.06)][:, 0].min(); top = k.p['neck'][1] - 0.02
    V, T3 = rounded([back - 0.062, top - 0.215, 0], [0.155, 0.43, 0.285], 0.42, 10, 7, lambda q: np.array([q[0] * (1 - 0.25 * max(0, q[1] / 0.215)), q[1], q[2] * (1 - 0.18 * max(0, q[1] / 0.215))])); fig.add(plain(V, T3, on('chest'), 'pack', outward=V.mean(0)), QUOTA['pack'])
    V, T3 = rounded([back - 0.145, top - 0.30, 0], [0.055, 0.19, 0.21], 0.4, 8, 5); fig.add(plain(V, T3, on('chest'), 'pack', outward=V.mean(0)), (56, 24, 12, 0, 0))
    for q in (-1, 1):
        o = np.array([k.p['chest'][0], top - 0.15, q * 0.09]); an = np.linspace(np.pi * 0.80, -np.pi * 0.86, 13); d = np.stack([np.cos(an), np.sin(an) * np.where(an < 0, 0.75, 1), q * 1.0 * soft_step(0.05, -1.2, an) * soft_step(-3.3, -2.2, an)], 1); d /= np.linalg.norm(d, axis=1, keepdims=True)
        body_ = shirt.T[(shirt.W[:, [ID[b + e] for b in ('arm', 'fore') for e in SIDES]].sum(1)[shirt.T] < 0.45).all(1)]; r = farthest(shirt.P, body_, np.repeat(o[None], len(d), 0), d); i = np.arange(len(r)); ok = r > 0; r = np.interp(i, i[ok], r[ok]); fig.add(band(shirt, (o + d * r[:, None], d), 0.045, 'strap'), QUOTA['strap'])
    zb = k.z['handR']; P0 = np.array([0.004, -0.09, 0]); V, T3 = rounded([0, -0.17, 0], [0.25, 0.30, 0.10], 0.5, 8, 5, lambda q: q * np.array([1 - 0.55 * max(0, q[1] / 0.15), 1, 1 - 0.5 * max(0, q[1] / 0.15)]))
    V = qrot(qconj(zb), V + P0) + k.p['handR']; fig.add(plain(V, T3, on('handR'), 'carry', outward=V.mean(0)), QUOTA['carry'])
    # ---- sandals: a sole under the bare foot, and the two straps from between the toes
    for q in SIDES:
        ft = full.P[np.unique(T[where['foot' + q]][:, :3])]; ft = ft[ft[:, 1] < 0.05]; cx = ft[:, [0, 2]].mean(0); out = []
        for a in np.linspace(0, 2 * np.pi, 13)[:-1]:
            d = np.array([np.cos(a), np.sin(a)]); s2 = ((ft[:, [0, 2]] - cx) @ d); j = np.argsort(s2)[-3:]; out.append(d * (s2.max() + 0.002))
        # (the outline: where the lines square to those directions meet)
        pts = []
        for j in range(12):
            d0, d1 = out[j], out[(j + 1) % 12]; A = np.array([d0 / np.linalg.norm(d0), d1 / np.linalg.norm(d1)]); pts.append(np.linalg.solve(A, [np.linalg.norm(d0), np.linalg.norm(d1)]) * 0.97 + cx)
        V, T3 = sheet([[np.array([cx[0], 0.0, cx[1]])] * 12, [np.array([a, 0.0, b]) for a, b in pts], [np.array([a, 0.016, b]) for a, b in pts], [np.array([cx[0], 0.016, cx[1]])] * 12], True)
        W = np.zeros((len(V), len(BONES))); to = soft_step(k.p['toes' + q][0] - 0.02, k.p['toes' + q][0] + 0.02, V[:, 0]); W[:, ID['toes' + q]] = to; W[:, ID['foot' + q]] = 1 - to
        fig.add(plain(V, T3, W, 'sandal', outward=[cx[0], 0.008, cx[1]]), QUOTA['sandal'])
        F3 = T[where['foot' + q] | where['body']][:, :3]; fx = k.p['toes' + q]; e = 1 if q == 'R' else -1
        for z1 in (-1, 1):
            way = np.array([[fx[0] + 0.045, fx[2] - e * 0.012], [fx[0] + 0.012, fx[2] - e * 0.008 + z1 * 0.020], [fx[0] - 0.035, fx[2] + z1 * 0.036], [fx[0] - 0.06, fx[2] + z1 * 0.043]]); o = np.stack([way[:, 0], np.zeros(4), way[:, 1]], 1)
            r = farthest(full.P, F3, o, np.repeat([[0, 1.0, 0]], 4, 0)); r = np.where(r > 0, r, 0.02); P = o + np.stack([np.zeros(4), np.where(r > [0.03, 0.045, 0.062, 0.05], [0.022, 0.03, 0.028, 0.02], r), np.zeros(4)], 1); P[-1, 1] = 0.018
            V, T3 = sheet([[a + np.array([0.006, 0.004, 0.004 * z1]), a + np.array([-0.008, 0.005, -0.004 * z1])] for a in P]); W = np.repeat(on('foot' + q)[None], len(V), 0); W[:2] = on('toes' + q) * 0.5 + on('foot' + q) * 0.5; fig.add(plain(V, T3, W, 'sandal'), (6, 6, 6, 0, 0))
    return shirt

# ---------------------------------------------------------------- how much sky each corner sees
def shade(fig, rays=48, seed=3):
    rng = np.random.default_rng(seed); d = rng.normal(size=(rays, 3)); d /= np.linalg.norm(d, axis=1, keepdims=True); d[:, 1] = np.abs(d[:, 1]) * 1.15 - 0.15; d /= np.linalg.norm(d, axis=1, keepdims=True)
    def around(worn):
        P, T, at = [], [], 0
        for p, q in zip(fig.pieces, fig.light):
            w = q[1]; keep = [t for t, a in zip(w['T'], w['part']) if PARTS[a] in worn]
            if keep: P.append(p.P); T.append(np.array(keep) + at); at += len(p.P)
        P, T = np.concatenate(P), np.concatenate(T); return P[T[:, 0]], P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]
    dressed = {'head', 'skin', 'shirt', 'upper', 'lower', 'shoes'}; sets = {'shin': {'skin', 'shirt', 'upper', 'shin', 'foot'}, 'skirt': {'skin', 'shirt'}}; sets['foot'] = sets['sandal'] = sets['shin']; sets['hem'] = sets['skirt']; cache = {}
    for p in fig.pieces:
        name = PARTS[p.part[0]]; worn = sets.get(name, dressed); key = tuple(sorted(worn)); A, e1, e2 = cache[key] = cache.get(key) or around(worn); near = 0.004 if name == 'head' else 0.03
        s, w = np.zeros(len(p.P)), np.zeros(len(p.P)); O = p.P + p.N * 0.004
        for q in d:
            c = np.maximum(p.N @ q, 0); h = np.cross(q, e2); det = (e1 * h).sum(1); ok = np.abs(det) > 1e-14; f = np.where(ok, 1 / np.where(ok, det, 1), 0)
            for i in range(0, len(O), 400):
                S = O[i:i + 400, None] - A[None]; u = f * (S * h).sum(2); Q = np.cross(S, e1); v = f * (Q @ q); t = f * (Q * e2).sum(2); hit = (ok & (u >= 0) & (v >= 0) & (u + v <= 1) & (t > near) & (t < 0.6)).any(1); s[i:i + 400] += c[i:i + 400] * ~hit
            w += c
        a = s / np.maximum(w, 1e-9)
        if name != 'head':
            # (smooth)
            E = np.concatenate([p.T[:, [0, 1]], p.T[:, [1, 2]], p.T[:, [2, 0]]]); E = np.concatenate([E, E[:, ::-1]])
            for _ in range(3): n = np.bincount(E[:, 0], minlength=len(a)); m = np.bincount(E[:, 0], a[E[:, 1]], minlength=len(a)) / np.maximum(n, 1); a = np.where(n > 0, 0.4 * a + 0.6 * m, a)
        p.ao = a

NEARER, VERSIONS = 3, 5
def lighter(fig):
    # the three heavier versions keep the pictures; the two for afar are of plain colours (their own corners), so they can be much lighter
    fig.light = []; alpha = atlas[..., 3]
    for p, q in zip(fig.pieces, fig.quota):
        poses = [p.P] + [fig.k.skin(p.P, p.W, o) for o in POSES]; L = []
        for far in (False, True):
            key = {}; W = []; T = p.T; UT = p.UT; part = p.part
            if far:
                c = p.U[UT].mean(1) * SIZE; seen = alpha[c[:, 1].astype(int).clip(0, SIZE - 1), c[:, 0].astype(int).clip(0, SIZE - 1)] > 0.5; T, UT, part = T[seen], UT[seen], part[seen]
                ids, first = weld(p.P, T, 4); T = first[ids[T]]; ok = (T[:, 0] != T[:, 1]) & (T[:, 1] != T[:, 2]) & (T[:, 0] != T[:, 2]); T, part = T[ok], part[ok]; UT = np.full_like(T, -1)
            for t, u, a in zip(T, UT, part): W.append([key.setdefault((int(v), int(w), int(a)), len(key)) for v, w in zip(t, u)])
            K = [(a, b, c) for a, b, c in key]; n2 = q[NEARER:] if far else q[:NEARER]
            if not len(T) or not any(n2): L += [dict(W=[], T=[], part=[], K=K)] * len(n2); continue
            th = Thin(poses, T, W, p.care, border=8.0 if far else 30.0, keys=K); th.free = far
            for n in n2:
                r = th.down(n, (1.0, 1.0, 0.5, 0.25) if far else (1.0, 1.0)) if n else []; L.append(dict(W=r, T=[[K[i][0] for i in t] for t in r], part=[K[t[0]][2] for t in r], K=K)); th.free = True
        fig.light.append(L)

WHITE = np.array([(RECT[('white',)][0] + 8) / SIZE, (RECT[('white',)][1] + 8) / SIZE])
def bake(fig):
    # one list of corners (those of the heaviest version), and the triangles of all the versions
    V = {k: [] for k in ('P', 'N', 'U', 'D', 'W', 'part', 'ao', 'loose')}; I = [[] for _ in range(VERSIONS)]; no = {}
    for n, (p, L) in enumerate(zip(fig.pieces, fig.light)):
        for l in range(VERSIONS):
            for t in L[l]['W']:
                for w in t:
                    w = L[l]['K'][w]
                    if (n, w) not in no:
                        v, u, a = w; no[(n, w)] = len(V['P'])
                        V['P'].append(p.P[v]); V['N'].append(p.N[v]); V['U'].append(p.U[u] if u >= 0 else WHITE); V['D'].append(p.D[v]); V['W'].append(p.W[v]); V['part'].append(a); V['ao'].append(p.ao[v]); V['loose'].append(p.loose[v])
                    I[l].append(no[(n, w)])
    V = {k: np.array(v) for k, v in V.items()}
    # corners in the order in which the triangles ask for them
    return V, [np.array(i, int) for i in I]
