# Writes the baked figures (main.py) and the movements (clips.py) as the game reads them:
#   python pack.py OUT_DIR  ->  OUT_DIR/people.bin, people.json (what is where), people.webp (the picture)
import json, os, pickle, sys
import numpy as np
from PIL import Image
OUT = sys.argv[1] if len(sys.argv) > 1 else 'out'
from people import *
import clips as K
EXT, FAR_OUT = 2.2, 0.16      # metres that the largest numbers stand for: corners, and what a stouter build adds

def cache_order(T, size=24):
    # triangles in an order in which corners just worked out are used again soon (after Tom Forsyth)
    T = np.asarray(T).reshape(-1, 3); n = T.max() + 1; at = [[] for _ in range(n)]
    for i, t in enumerate(T):
        for v in t: at[v].append(i)
    left = np.array([len(a) for a in at]); pos = np.full(n, -1); done = np.zeros(len(T), bool); cache = []; out = []
    def score(v):
        if left[v] == 0: return -1
        p = pos[v]; s = 0 if p < 0 else 0.75 if p < 3 else ((size - p) / (size - 3)) ** 1.5; return s + 2 * left[v] ** -0.5
    vs = np.array([score(v) for v in range(n)]); ts = vs[T].sum(1); best = int(np.argmax(ts))
    while len(out) < len(T):
        if best < 0: ts[done] = -9; best = int(np.argmax(ts))
        out.append(best); done[best] = True; t = T[best]
        for v in t: left[v] -= 1; at[v].remove(best)
        old = cache; cache = list(t) + [v for v in cache if v not in t]; drop = cache[size:]; cache = cache[:size]
        for v in drop: pos[v] = -1
        for i, v in enumerate(cache): pos[v] = i
        touched = set(cache) | set(drop)
        for v in touched: vs[v] = score(v)
        best = -1; b = -1
        for v in cache:
            for i in at[v]:
                ts[i] = vs[T[i]].sum()
                if ts[i] > b: b = ts[i]; best = i
    return T[out]
def blob(parts):
    out = b''; at = []
    for p in parts:
        while len(out) % 4: out += b'\0'
        at.append(len(out)); out += p
    return out, at

(out, sk, atlas, img, tone_) = pickle.load(open(OUT + '/baked.pickle', 'rb')); parts, meta = [], dict(ext=EXT, out=FAR_OUT, bones=BONES, par=PAR, parts=PARTS, sex=[])
for (V, I), (p, z, o, hip) in zip(out, sk):
    I = [cache_order(i) for i in I]; n = len(V['P']); new = np.full(n, -1); c = 0; marks = []
    for l in range(len(I))[::-1]:
        for v in I[l].ravel():
            if new[v] < 0: new[v] = c; c += 1
        marks.append(c)
    order = np.argsort(np.where(new < 0, n + 1, new))[:c]; V = {k: v[order] for k, v in V.items()}; I = [new[i].astype(np.uint16) for i in I]; n = c
    pos = np.zeros((n, 4), np.int16); pos[:, :3] = np.round(V['P'] / EXT * 32767); assert np.abs(V['P']).max() < EXT
    nor = np.zeros((n, 4), np.int8); nn = V['N'] / np.maximum(np.linalg.norm(V['N'], axis=1, keepdims=True), 1e-9); nor[:, :3] = np.round(nn * 127)
    uv = np.round(V['U'].clip(0, 1) * 65535).astype(np.uint16); d = np.zeros((n, 4), np.int8); print('most added', np.abs(V['D']).max().round(3)); d[:, :3] = np.round((V['D'] / FAR_OUT).clip(-1, 1) * 127); d[:, 3] = np.round(V['loose'].clip(0, 1) * 127)
    more = np.zeros((n, 4), np.uint8); more[:, 0] = V['part']; more[:, 1] = np.round(V['ao'].clip(0, 1) * 255)
    W = V['W']; b = np.argsort(-W, axis=1)[:, :4]; w = np.take_along_axis(W, b, 1); w = np.where(w < 0.02, 0, w); w = w / w.sum(1, keepdims=True); q = np.floor(w * 255).astype(int); q[:, 0] += 255 - q.sum(1); b = np.where(q > 0, b, 0)
    s = dict(n=n, marks=marks, idx=[int(i.size) for i in I], p=np.round(np.concatenate([p[x] for x in BONES]), 5).tolist(), z=np.round(np.concatenate([z[x] for x in BONES]), 6).tolist(), o=np.round(np.concatenate([o[x] for x in BONES]), 5).tolist(), hip=round(float(hip), 5)); s['first'] = len(parts); parts += [pos.tobytes(), nor.tobytes(), uv.tobytes(), d.tobytes(), more.tobytes(), b.astype(np.uint8).tobytes(), q.astype(np.uint8).tobytes(), np.concatenate([i.ravel() for i in I]).tobytes()]
    meta['sex'].append(s); print('corners', n, marks, 'triangles', [i.size // 3 for i in I])
# ---- the movements
man, manb, woman, womanb = shapes(); figs = [Figure('male', 1.70, man, manb, None, None, None), Figure('female', 1.60, woman, womanb, None, None, None)]
C = K.everything(figs[0].k, figs[1].k); meta['joints'] = [ID[b] for b in K.JOINTS]; meta['clips'] = {}; frames = []; at = 0
for name, c in C.items():
    q = np.stack([c.L[b] for b in K.JOINTS], 1); q = q * np.where(q[..., 3:] < 0, -1, 1); assert np.abs(np.linalg.norm(q, axis=-1) - 1).max() < 1e-3
    f = np.concatenate([np.round(c.root * 8000), np.round(q[..., :3].reshape(c.n, -1) * 32767)], 1); assert np.abs(f).max() < 32768; frames.append(f.astype(np.int16))
    e = dict(at=at, n=c.n, fps=round(float(c.fps), 3), grip=round(float(c.grip[0]), 2)); at += c.n
    if c.loop: e['loop'] = 1
    for k in ('dist', 'T', 'hit', 'off', 'on'):
        if hasattr(c, k): e[k] = round(float(getattr(c, k)), 4)
    if hasattr(c, 'down'): e['down'] = [round(float(x), 3) for q2 in 'LR' for x in c.down[q2]]
    if hasattr(c, 'reach'): e['reach'] = np.round(c.reach, 3).tolist(); e['limb'] = c.limb
    e['sex'] = 1 if name[-1] == 'F' or name in ('wait', 'watch', 'talk') else 0; meta['clips'][name] = e
meta['frames'] = at; meta['clipsAt'] = len(parts); parts.append(np.concatenate(frames).tobytes())
data, where = blob(parts); meta['where'] = where; open(OUT + '/people.bin', 'wb').write(data)
json.dump(meta, open(OUT + '/people.json', 'w'), separators=(',', ':'))
im = Image.fromarray((atlas * 255).clip(0, 255).round().astype(np.uint8)); im.save(OUT + '/people.webp', quality=80, alpha_quality=80, method=6, exact=True)
print({f: os.path.getsize(f'{OUT}/{f}') for f in ('people.bin', 'people.json', 'people.webp')})
