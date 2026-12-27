# The movements of the people of the town, cut out of the recordings (see motions.py) and written for our skeleton.
import numpy as np
from motions import *
from scipy.ndimage import gaussian_filter1d as gf
from scipy.interpolate import PchipInterpolator
JOINTS = [b for b in BONES if b in NAMES]          # 21 of the 27 bones: fingers and thumbs are set by a grip number
SETUP = {'Male1': ('A1_Stand', ['B3_Walk', 'C03_Run', 'A7_Crouch', 'A5_PickUpBox']), 'Male2': ('A1_Stand', ['B3_Walk', 'C3_Run', 'A7_Crouch', 'E1_JabLeft']), 'Female1': ('A01_Stand', ['B03_Walk1', 'C03_Run', 'A07_Crouch', 'A05_PickUpBox'])}
_actors = {}
def actor(name):
    a = name.split('_')[0]
    if a not in _actors: s, b = SETUP[a]; _actors[a] = Actor(take(f'{a}_{s}'), [take(f'{a}_{x}') for x in b])
    return _actors[a]
def slerp(a, b, f):
    d = (a * b).sum(-1, keepdims=True); b = np.where(d < 0, -b, b); r = a * (1 - f) + b * f; return r / np.linalg.norm(r, axis=-1, keepdims=True)
class Clip:
    # L: turns of the bones [frames, 4] relative to the bone before; root: [frames, 3] metres (hips; soles at 0); fps; loop
    def __init__(s, L, root, fps, loop=False, grip=0.25, **more): s.L = L; s.root = np.asarray(root, float); s.fps = fps; s.loop = loop; s.n = len(s.root); s.grip = np.broadcast_to(np.asarray(grip, float), (s.n,)).copy(); s.__dict__.update(more)
    def at(s, i): return {b: q[i] for b, q in s.L.items()}, s.root[i]
def resample(G, root, dt, t0, t1, fps):
    n = int(round((t1 - t0) * fps)) + 1; x = np.clip((t0 + np.arange(n) / fps) / dt, 0, len(root) - 1.001); i = np.floor(x).astype(int); f = (x - i)[:, None]; return {b: slerp(q[i], q[i + 1], f) for b, q in G.items()}, root[i] * (1 - f) + root[i + 1] * f
def raw(name, k, t0, t1, fps, smooth=0.0):
    t = take(name); G, root, yaw, size = actor(name).play(t, k)
    if smooth: root = gf(root, smooth / t.dt, axis=0, mode='nearest')
    P = positions(k, G, root); floor = min(np.percentile(np.stack(soles(k, G, P, q), 1)[:, :, 1].min(1), 6) for q in SIDES); root = root - [0, floor, 0]; return resample(G, root, t.dt, t0, t1, fps)
def heading(G, i=0):
    r = qrot(G['pelvis'][i], [1.0, 0, 0]); return np.arctan2(-r[2], r[0])
def feet_on(k, G, root, low=0.004):
    # nothing below the ground, and the lowest foot on it when it nearly is
    P = positions(k, G, root); y = np.minimum(*[np.stack(soles(k, G, P, q), 1)[:, :, 1].min(1) for q in SIDES]); fix = np.where(y < 0.05, -y, 0); return root + np.stack([np.zeros(len(y)), gf(np.maximum(fix, -y), 1.0), np.zeros(len(y))], 1)
def segment(name, k, t0, t1, fps, aim=None, plant=True, grip=0.25, **more):
    # a piece of a take; aim: the direction (seen at the start) that shall be straight ahead: a number (turned by that many degrees), or None: where the hips face
    G, root = raw(name, k, t0, t1, fps); a = heading(G) if aim is None or isinstance(aim, (int, float)) else aim(G, root); a += np.radians(aim) if isinstance(aim, (int, float)) else 0
    G, root = spin(G, root, a, root[0]); root = feet_on(k, G, root) if plant else root; return Clip(locals_(G), root, fps, grip=grip, **more)
def loop(name, k, t0, t1, fps, blend=0.6, grip=0.25, seek=0.0, **more):
    # a piece that can be repeated: its last moments are blended into what comes before its beginning
    best = (t0, t1)
    if seek:
        G, root = raw(name, k, max(0, t0 - seek), t1 + seek, 15); P = positions(k, G, root); X = np.concatenate([P[b] - P['pelvis'] * [1, 0, 1] for b in ('head', 'handL', 'handR', 'footL', 'footR', 'pelvis')], 1); V = np.gradient(X, axis=0); m = int(seek * 15); e = 1e9
        for i in range(0, 2 * m + 1):
            for j in range(len(X) - 2 * m - 1, len(X)):
                if j <= i + 10: continue
                d = np.linalg.norm(X[i] - X[j]) + 4 * np.linalg.norm(V[i] - V[j])
                if d < e: e = d; best = (max(0, t0 - seek) + i / 15, max(0, t0 - seek) + j / 15)
        t0, t1 = best
    n = int(round((t1 - t0) * fps)); b = min(int(blend * fps), n - 2); G, root = raw(name, k, t0, t1, fps); a = heading(G); G, root = spin(G, root, a, root[0]); L = locals_(G); n = len(root) - 1; off = root[-1] - root[0]
    # the end turned towards the beginning over the last b frames
    out = {q: v[:n].copy() for q, v in L.items()}; r = root[:n].copy()
    for j in range(b + 1):
        f = 0.5 - 0.5 * np.cos(np.pi * j / (b + 1)); i = n - b - 1 + j
        if i < 0: continue
        for q in L:
            d = qmul(qconj(L[q][n]), L[q][0]); d = d * np.sign(d[3] + 1e-12); out[q][i] = qmul(L[q][i], slerp(np.array([0, 0, 0, 1.0]), d, f))
        r[i] = root[i] - off * f
    c = Clip(out, r, fps, True, grip=grip, **more); c.root = feet_on(k, globals_(c.L), c.root); print(f'  {name}: loop {t0:.2f} .. {t1:.2f} s, {n} frames'); return c
def join(k, *cs, blend=4):
    # one piece after the other: the next one is moved and turned to where the one before ended, with a soft passage
    a = cs[0]; L = {q: v.copy() for q, v in a.L.items()}; root = a.root.copy(); grip = a.grip
    for c in cs[1:]:
        G = globals_(c.L); r = c.root.copy(); h0 = heading(globals_({q: v[-1:] for q, v in L.items()})); h1 = heading(G); G, r = spin(G, r, h1 - h0, r[0]); r = r + (root[-1] - r[0]) * [1, 0, 1]; M = locals_(G); m = min(blend, len(r) - 1)
        for i in range(m):
            f = (i + 1) / (m + 1); f = f * f * (3 - 2 * f)
            for q in M: M[q][i] = slerp(L[q][-1], M[q][i], f)
            r[i] = root[-1] * (1 - f) + r[i] * f
        for q in L: L[q] = np.concatenate([L[q], M[q]])
        root = np.concatenate([root, r]); grip = np.concatenate([grip, c.grip])
    return Clip(L, feet_on(k, globals_(L), root), a.fps, a.loop, grip=grip)
def strike(name, k, limb, before, after, fps=30, turn=0.0, at=None, **more):
    # a punch or a kick: found by its fastest moment, straight ahead is where fist or foot goes; hit: when it lands (s after the start)
    t = take(name); G, root, yaw, size = actor(name).play(t, k); P = positions(k, G, root); end = 'hand' if limb[0] == 'h' else 'foot'; q = limb[-1]
    x = P[end + q] - P['pelvis']; v = np.linalg.norm(np.gradient(x, axis=0), axis=1) / t.dt; i = int(np.argmax(v)) if at is None else int(at / t.dt)
    # (it lands where it is farthest from the hips, soon after)
    far = np.linalg.norm(x * [1, 0, 1], axis=1); w = int(0.16 / t.dt); j = i + int(np.argmax(far[i:i + w])); th = j * t.dt
    aim = P[end + q][j] - (P['pelvis'][max(0, int((th - before) / t.dt))]); a = np.arctan2(-aim[2], aim[0]) + np.radians(turn)
    floor = min(np.percentile(np.stack(soles(k, G, P, s), 1)[:, :, 1].min(1), 6) for s in SIDES); root = root - [0, floor, 0]; G, root = resample(G, root, t.dt, th - before, th + after, fps); G, root = spin(G, root, a, root[0]); root = feet_on(k, G, root)
    P = positions(k, G, root); h = int(round(before * fps)); print(f'  {name}: hits at {th:.2f} s, reach {P[end + q][h].round(2)}, fastest {v.max():.1f} m/s, frames {len(root)}, the hips move {(root[-1] - root[0]).round(2)}, faces {np.degrees(heading(G)):.0f}')
    return Clip(locals_(G), root, fps, grip=1.0, hit=h / fps, reach=P[end + q][h], limb=limb, **more)

def about(axis, a):
    # turns about one axis, for many angles (degrees)
    a = np.radians(a) / 2; return np.concatenate([np.outer(np.sin(a), axis), np.cos(a)[:, None]], 1)
WEIGHT = [('pelvis', 'spine', 14), ('spine', 'chest', 14), ('chest', 'neck', 22), ('head', 'head', 8)] + [(a + q, b + q, w) for q in 'RL' for a, b, w in (('arm', 'fore', 2.8), ('fore', 'hand', 2.2), ('thigh', 'shin', 10), ('shin', 'foot', 4.6), ('foot', 'toes', 1.4))]
def balance(P):
    # where the weight of the body hangs, for all frames
    return sum((P[a] + P[b]) / 2 * w for a, b, w in WEIGHT) / sum(w for _, _, w in WEIGHT)
def jump(name, k, begin, off, on, end, fps, spot=False, tuck=0.0, bow=1.0, deep=1.0, grip=0.45):
    # crouch, push, flight and landing. off: when the last foot leaves the ground, on: when the first is back on it. The flight itself is taken out: whoever
    # moves the figure takes it over (the hips stay as high as they are when the feet leave the ground and reach it again). spot: on the spot, the feet stay
    # where they are and the weight above them; if not, the hips stay above the place where the figure is, and the feet pass below. bow: how much of the
    # bending forward is kept, deep: how much of the sinking into the knees at the end
    G, root = raw(name, k, begin, end, fps); n = len(root); io, il = (off - begin) * fps, (on - begin) * fps; d = root[int(round(il))] - root[int(round(io))]; G, root = spin(G, root, np.arctan2(-d[2], d[0]), root[0])
    pitch = {b: np.degrees(np.arctan2(*[qrot(G[b], [0, 1.0, 0])[:, i] for i in (0, 1)])) * (1 - bow) for b in ('pelvis', 'chest', 'head')}; pitch['spine'] = (pitch['pelvis'] + pitch['chest']) / 2; pitch['neck'] = (pitch['chest'] + pitch['head']) / 2
    for b in G:
        if b[:-1] not in ('thigh', 'shin', 'foot', 'toes'): G[b] = qmul(about([0, 0, 1.0], pitch.get(b, pitch['chest'])), G[b])
    t = np.arange(n); fly = (t > io) & (t < il); f = np.clip((t - io) / (il - io), 0, 1); y = root[:, 1].copy(); yo, yl = np.interp([io, il], t, y); new = np.where(fly, yo + (yl - yo) * f, np.where(t >= il, yl + (y - yl) * np.where(y < yl, deep, 1), y))
    P = positions(k, G, root); C = balance(P); bell = np.where(fly, np.sin(np.pi * f), 0)
    ball = {q: P['toes' + q] for q in SIDES}; heel = {q: P['foot' + q] - P['toes' + q] for q in SIDES}; low = {q: k.p['toes' + q][1] for q in SIDES}
    if spot:
        ahead = gf(sum(ball[q][:, 0] for q in SIDES) / 2 - C[:, 0], 1.0); r = root.copy(); r[:, 0] = root[:, 0] - C[:, 0] - 0.2 * ahead; r[:, 2] = root[:, 2] - C[:, 2]; r[:, 1] = new; Q = {b: g.copy() for b, g in G.items()}
        for q, e in (('R', 1), ('L', -1)):
            up = np.where(fly, new - (y - ball[q][:, 1]) + tuck * bell, low[q]); up = np.maximum(up, low[q]); spots = np.stack([np.full(n, -0.045 * e), up, np.full(n, 0.1 * e)], 1)
            for i in range(n):
                g = leg_to(k, {b: v[i] for b, v in Q.items()}, r[i], q, spots[i] + heel[q][i] * [1, 1, 0.4]); Q['thigh' + q][i] = g['thigh' + q]; Q['shin' + q][i] = g['shin' + q]
        G, root = Q, r
    else:
        lean = C[:, 0] - root[:, 0]; root = np.stack([lean.mean() - lean, new, root[:, 2] * 0], 1)
    P = positions(k, G, root); s = np.minimum(*[np.stack(soles(k, G, P, q), 1)[:, :, 1].min(1) for q in SIDES]); s = np.interp(t, t[~fly], s[~fly]); root = root - np.stack([s * 0, gf(s, 0.8), s * 0], 1)
    c = Clip(locals_(G), root, fps, grip=grip, off=off - begin, on=on - begin); print(f'  {name}: a jump, {n} frames, off the ground at {c.off:.2f}, back at {c.on:.2f} s'); return c

# ---- how healthy people walk and run, as textbooks of gait analysis draw it. Over one pair of steps, from the moment the foot comes down (per cent): how far
# the thigh is ahead of upright, how far the knee is bent, how far foot and toes point up (degrees). The people of the recordings went with bent knees (25 to 38
# degrees with their whole weight on the leg; others 5 to 20) and leaned forward: on our figures that looked as if they were about to fall. Hips, chest and arms stay theirs.
# down: how long the foot is on the ground, settles: how long the heel still slides when it comes down
WALKING = dict(down=62, settles=3, thigh=[(0, 25), (5, 24.5), (12, 21), (20, 14), (30, 4), (40, -6.5), (50, -16.5), (55, -18.5), (60, -15), (66, -5), (72, 7), (80, 20), (87, 27.5), (93, 28), (97, 26.5)],
               knee=[(0, 4), (5, 10), (10, 16.5), (14, 18), (20, 15.5), (28, 9), (36, 5), (42, 5), (48, 8.5), (53, 16), (58, 29), (62, 40), (67, 53), (72, 60), (75, 60), (80, 51), (86, 32), (91, 14), (95, 5), (98, 3)],
               foot=[(0, 21), (3, 14), (7, 2), (9, 0), (30, 0), (36, -1.5), (42, -7), (48, -17), (54, -33), (59, -51), (62, -59), (66, -60), (72, -46), (78, -25), (84, -7), (89, 4), (94, 15), (98, 21)],
               toes=[(0, 23), (3, 16), (7, 2), (9, 0), (50, 0), (54, -4), (58, -17), (62, -41), (66, -54), (72, -45), (78, -25), (84, -6), (89, 5), (94, 17), (98, 24)])
RUNNING = dict(down=35, settles=0, thigh=[(0, 32), (5, 30), (10, 25), (17, 13), (25, -5), (32, -21), (37, -27), (42, -27), (50, -15), (58, 6), (66, 27), (74, 43), (80, 48), (86, 47), (92, 41), (97, 35)],
               knee=[(0, 16), (5, 28), (10, 38), (15, 42), (20, 39), (26, 29), (32, 20), (36, 18), (40, 24), (46, 47), (52, 75), (58, 97), (63, 105), (68, 101), (75, 81), (82, 52), (88, 28), (93, 14), (97, 12)],
               foot=[(0, 7), (4, 0), (18, 0), (23, -8), (28, -24), (34, -47), (38, -61), (44, -78), (52, -92), (60, -93), (68, -75), (76, -44), (84, -14), (90, 1), (96, 9)],
               toes=[(0, 9), (4, 0), (25, 0), (30, -10), (35, -34), (39, -56), (44, -76), (52, -92), (60, -93), (68, -74), (76, -42), (84, -11), (90, 4), (96, 12)])
def curve(points, x):
    p, y = np.array(points, float).T; return PchipInterpolator(np.r_[p[-3:] - 100, p, p[:3] + 100], np.r_[y[-3:], y, y[:3]])(np.mod(x, 100))
def gait(c, k, way, at, speed, reach=1.0, bend=1.0, wide=0.05, out=6.0, hips=0.65, chest=1.0, lean=(1.0, 2.5, 1.5)):
    # c: a cycle out of a recording; at: where in it the right foot comes down (per cent); reach: how long the steps are, bend: how far the knee gives under the
    # weight; wide: how far from the middle the feet come down, out: how far they point outwards; hips, chest: how much of their turning is kept; lean: of hips, chest and head
    n = c['n']; ph = np.arange(n) * 100 / n; G = globals_(c['L']); up, over = [0, 1.0, 0], [0, 0, 1.0]
    pitch = lambda b: np.degrees(np.arctan2(*[qrot(G[b], [0, 1.0, 0])[:, i] for i in (0, 1)])); yaw = lambda b: np.degrees([heading(G, i) if b == 'pelvis' else np.arctan2(*[qrot(G[b][i], [1.0, 0, 0])[j] * e for j, e in ((2, -1), (0, 1))]) for i in range(n)])
    back = {b: np.mean(pitch(b)) - w for b, w in zip(('pelvis', 'chest', 'head'), lean)}; back['spine'] = (back['pelvis'] + back['chest']) / 2; back['neck'] = (back['chest'] + back['head']) / 2; less = {'pelvis': (hips - 1) * yaw('pelvis'), 'chest': (chest - 1) * yaw('chest')}; less['spine'] = (less['pelvis'] + less['chest']) / 2
    for b in list(G):
        if b[:-1] in ('thigh', 'shin', 'foot', 'toes'): continue
        t, y = (back[b], less.get(b, 0)) if b in back else (back['chest'] / 2, less['chest']); G[b] = qmul(qmul(about(up, np.zeros(n) + y), about(over, np.zeros(n) + t)), G[b])
    root = np.stack([np.zeros(n), np.zeros(n), c['root'][:, 2]], 1); low, go, on = {}, {}, {}
    for q, e, late in (('R', 1, 0), ('L', -1, 50)):
        x = np.mod(ph - at - late, 100); aside = about(up, np.full(n, -out * e)); knees = about(up, np.full(n, -out * e / 2)); f = np.clip((x - 40) / 15, 0, 1); f = f * f * (3 - 2 * f)
        t = (curve(way['thigh'], x) - 4) * reach + 4; G['thigh' + q] = qmul(knees, about(over, t)); G['shin' + q] = qmul(knees, about(over, t - curve(way['knee'], x) * (bend + (1 - bend) * f)))
        for b in ('foot', 'toes'): G[b + q] = qmul(aside, about(over, curve(way[b], x) * (0.35 + 0.65 * reach)))
        P = positions(k, G, root); swing = np.clip((x - way['down']) / (100 - way['down']), 0, 1); d = P['foot' + q] - P['thigh' + q]; side = e * (wide + 0.014 * np.sin(np.pi * swing) ** 2) - P['thigh' + q][:, 2]; spot = P['thigh' + q] + np.stack([d[:, 0], -np.sqrt((d ** 2).sum(1) - d[:, 0] ** 2 - side ** 2), side], 1)
        for i in range(n):
            g = leg_to(k, {b: v[i] for b, v in G.items()}, root[i], q, spot[i])
            for b in ('thigh' + q, 'shin' + q): G[b][i] = g[b]
        P = positions(k, G, root); S = np.stack(soles(k, G, P, q), 1); back_ = -(np.roll(S, -1, 0) - np.roll(S, 1, 0))[:, :, 0] / 2; w = np.exp(-(S[:, :, 1] - S[:, :, 1].min(1, keepdims=True)) / 0.004); w /= w.sum(1, keepdims=True); low[q] = S[:, :, 1].min(1); go[q] = (back_ * w).sum(1); on[q] = x < way['down']
    # the hips go as the foot on the ground lets them; between two steps of a run they fly
    y = np.where(on['R'] & on['L'], np.minimum(low['R'], low['L']), np.where(on['R'], low['R'], low['L'])); w = np.where(on['R'] & on['L'], 1 / (1 + np.exp(np.clip((low['R'] - low['L']) / 0.004, -50, 50))), np.where(on['R'], 1.0, 0.0)); v = w * go['R'] + (1 - w) * go['L']; stands = on['R'] | on['L']; i = np.flatnonzero(stands)
    y = np.interp(ph, ph[i], y[i], period=100); v = np.interp(ph, ph[i], v[i], period=100); step = v.mean(); root[:, 1] = -y
    if not stands.all():
        T = step * n / speed
        for s in (at + way['down'], at + way['down'] + 50):
            u = np.mod(ph - s, 100) / (50 - way['down']); root[:, 1] += np.where(u < 1, 9.81 / 2 * ((50 - way['down']) / 100 * T) ** 2 * u * (1 - u), 0)
    root[:, 1] = gf(root[:, 1], 0.8, mode='wrap') - 0.0025; x = np.cumsum(v - step) - (v - step) / 2; root[:, 0] = gf(x - x.mean(), 1.0, mode='wrap')
    print(f'   a step pair of {step * n:.2f} m; hips {root[:, 1].min():.3f} .. {root[:, 1].max():.3f} high, {root[:, 0].min():.3f} .. {root[:, 0].max():.3f} ahead'); return dict(c, L=locals_(G), root=root, dist=step * n, T=step * n / speed, given={q: (at + late + way['settles'], way['down'] - way['settles']) for q, late in (('R', 0), ('L', 50))})

def everything(M, W):
    # M, W: the skeletons of the man and of the woman
    C = {}
    def cyc(key, name, k, way, at, speed, arms=None, **o):
        run = way is RUNNING; c = even(cycle(actor(name), name, k))
        if arms: b = even(cycle(actor(arms), arms, k)); c['L'].update({x: b['L'][x] for q in SIDES for x in ('clav' + q, 'arm' + q, 'fore' + q, 'hand' + q)})
        c = tidy(gait(c, k, way, at, speed, **o), k, run); C[key] = Clip(c['L'], c['root'], c['n'] / c['T'], True, 0.7 if run else 0.3, dist=c['dist'], T=c['T'], down=c['down'], sex=0 if k is M else 1)
    cyc('walk', 'Male2_B3_Walk', M, WALKING, 3, 1.6); cyc('stroll', 'Male1_B3_Walk', M, WALKING, 3, 1.15, reach=0.82, bend=0.8); cyc('walkF', 'Female1_B03_Walk1', W, WALKING, 3, 1.3, reach=0.93, bend=0.9, wide=0.034, out=4, hips=1.0)
    cyc('run', 'Male1_C03_Run', M, RUNNING, 10, 4.6, wide=0.035, lean=(5, 8, 5)); cyc('jog', 'Male2_C3_Run', M, RUNNING, 8, 3.3, reach=0.78, wide=0.04, lean=(4, 6, 4)); cyc('runF', 'Female1_C03_Run', W, RUNNING, 8, 4.2, arms='Male2_C3_Run', reach=0.95, wide=0.03, out=3, hips=0.45, chest=0.4, lean=(4, 7, 3))
    C['stand'] = loop('Male1_A2_Sway', M, 1.0, 7.0, 10, 1.0, seek=0.9); C['standF'] = loop('Female1_A02_Sway', W, 0.8, 9.6, 10, 1.0, seek=0.8); C['look'] = loop('Male1_A4_LookAround', M, 0.2, 7.2, 10, 1.0, seek=0.4)
    C['wait'] = loop('Female1_D2_Wait', W, 12.0, 18.2, 10, 0.8, seek=0.4); C['watch'] = loop('Female1_D2_Wait', W, 30.0, 34.6, 10, 0.8, seek=0.4); C['talk'] = loop('Female1_D3_ConversationGestures', W, 27.0, 36.6, 10, 0.9, seek=0.5)
    C['guard'] = loop('Male2_E8_Bounce', M, 3.6, 5.4, 15, 0.5, seek=0.4, grip=1.0); C['advance'] = loop('Male2_E3_Advance', M, 0.6, 2.4, 15, 0.4, grip=1.0)
    C['jab'] = strike('Male2_E1_JabLeft', M, 'handL', 0.20, 0.44); C['cross'] = strike('Male2_E4_CrossRight', M, 'handR', 0.23, 0.50); C['hook'] = strike('Male2_E5_HookLeft', M, 'handL', 0.23, 0.50); C['upper'] = strike('Male2_E8_UppercutRight', M, 'handR', 0.23, 0.50)
    C['kick'] = strike('Male2_G15_RoundhouseBodyRight', M, 'footR', 0.36, 0.62); C['high'] = strike('Male2_G9_RoundhouseRight', M, 'footR', 0.36, 0.62); C['push'] = strike('Male2_G18_PushKickRight', M, 'footR', 0.40, 0.60, at=0.75); C['front'] = strike('Male2_G2_FrontKick', M, 'footR', 0.34, 0.60); C['spin'] = strike('Male2_G4_SpinningBackKick', M, 'footL', 0.50, 0.66)
    C['duck'] = segment('Male2_E19_DodgeLeft', M, 0.45, 1.75, 20, grip=1.0); C['block'] = segment('Male2_E17_BlockMiddleHigh', M, 0.30, 1.45, 20, grip=1.0)
    C['rise'] = join(M, segment('Male1_A10_LieToCrouch', M, 2.05, 4.75, 15), segment('Male1_A7_Crouch', M, 3.75, 5.0, 15), blend=5); C['squat'] = segment('Male1_A7_Crouch', M, 2.6, 2.7, 10); C['flee'] = segment('Male1_C27_CrouchToRun', M, 1.10, 2.30, 20); C['hop'] = jump('Female1_C20_RunToJumpToWalk', M, 1.03, 1.345, 1.75, 2.13, 30, spot=True, tuck=0.1, bow=0.6, deep=0.62); C['bound'] = jump('Male2_C19_RunToJumpToWalk', M, 0.24, 0.485, 1.115, 1.655, 30, bow=0.8, deep=0.8)
    return C
