# The movements of the people of the town, cut out of the recordings (see motions.py) and written for our skeleton.
import numpy as np
from motions import *
from scipy.ndimage import gaussian_filter1d as gf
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

def everything(M, W):
    # M, W: the skeletons of the man and of the woman
    C = {}
    def cyc(key, name, k, run=False, **o): c = tidy(even(cycle(actor(name), name, k, **o)), k, run); C[key] = Clip(c['L'], c['root'], c['n'] / c['T'], True, 0.7 if run else 0.3, dist=c['dist'], T=c['T'], down=c['down'], sex=0 if k is M else 1)
    cyc('walk', 'Male2_B3_Walk', M); cyc('stroll', 'Male1_B3_Walk', M); cyc('walkF', 'Female1_B03_Walk1', W); cyc('run', 'Male1_C03_Run', M, True); cyc('jog', 'Male2_C3_Run', M, True); cyc('runF', 'Female1_C03_Run', W, True)
    C['stand'] = loop('Male1_A2_Sway', M, 1.0, 7.0, 10, 1.0, seek=0.9); C['standF'] = loop('Female1_A02_Sway', W, 0.8, 9.6, 10, 1.0, seek=0.8); C['look'] = loop('Male1_A4_LookAround', M, 0.2, 7.2, 10, 1.0, seek=0.4)
    C['wait'] = loop('Female1_D2_Wait', W, 12.0, 18.2, 10, 0.8, seek=0.4); C['watch'] = loop('Female1_D2_Wait', W, 30.0, 34.6, 10, 0.8, seek=0.4); C['talk'] = loop('Female1_D3_ConversationGestures', W, 27.0, 36.6, 10, 0.9, seek=0.5)
    C['guard'] = loop('Male2_E8_Bounce', M, 3.6, 5.4, 15, 0.5, seek=0.4, grip=1.0); C['advance'] = loop('Male2_E3_Advance', M, 0.6, 2.4, 15, 0.4, grip=1.0)
    C['jab'] = strike('Male2_E1_JabLeft', M, 'handL', 0.20, 0.44); C['cross'] = strike('Male2_E4_CrossRight', M, 'handR', 0.23, 0.50); C['hook'] = strike('Male2_E5_HookLeft', M, 'handL', 0.23, 0.50); C['upper'] = strike('Male2_E8_UppercutRight', M, 'handR', 0.23, 0.50)
    C['kick'] = strike('Male2_G15_RoundhouseBodyRight', M, 'footR', 0.36, 0.62); C['high'] = strike('Male2_G9_RoundhouseRight', M, 'footR', 0.36, 0.62); C['push'] = strike('Male2_G18_PushKickRight', M, 'footR', 0.40, 0.60, at=0.75); C['front'] = strike('Male2_G2_FrontKick', M, 'footR', 0.34, 0.60); C['spin'] = strike('Male2_G4_SpinningBackKick', M, 'footL', 0.50, 0.66)
    C['duck'] = segment('Male2_E19_DodgeLeft', M, 0.45, 1.75, 20, grip=1.0); C['block'] = segment('Male2_E17_BlockMiddleHigh', M, 0.30, 1.45, 20, grip=1.0)
    C['rise'] = join(M, segment('Male1_A10_LieToCrouch', M, 2.05, 4.75, 15), segment('Male1_A7_Crouch', M, 3.75, 5.0, 15), blend=5); C['squat'] = segment('Male1_A7_Crouch', M, 2.6, 2.7, 10); C['flee'] = segment('Male1_C27_CrouchToRun', M, 1.10, 2.30, 20); C['jump'] = segment('Male1_C20_Run2Jump2Walk', M, 0.55, 2.35, 20, plant=False); C['leap'] = segment('Male1_B18_Walk2Leap2Walk', M, 2.75, 4.55, 20, plant=False); C['halt'] = segment('Male1_C02_RunToStand', M, 1.0, 2.7, 20)
    return C
if __name__ == '__main__':
    import sys
    sys.argv = ['x', 'out']
    from try5 import *
    C = everything(figs[0].k, figs[1].k); tot = 0
    for n, c in C.items(): tot += c.n; print(f'{n:8s} {c.n:4d} frames {c.fps:.0f}/s', 'loop' if c.loop else '')
    print('frames', tot, 'bytes', tot * 132)
    import pickle; pickle.dump({n: c.__dict__ for n, c in C.items()}, open('out/clips.pickle', 'wb'))
    def V(names, pic):
        J = []
        for j, n in enumerate(names):
            c = C[n]; g = 1 if n[-1] == 'F' or n in ('wait', 'watch', 'talk') else 0; a = 0.75
            for i, f in enumerate(np.linspace(0, c.n - 1, 12).round().astype(int)): p, r = c.at(f); J.append((g, 1, base | HAIR[g], p, i * 11, -j * 20, a, r * [0, 1, 0]))
        view(J, pic + '.json'); h = len(names); import subprocess; subprocess.run(['node', '../work/look1.cjs', pic + '.json', pic + '.png', '1800', str(int(1800 * 20 * h / 132)), f'60.5,{-10*(h-1)+8},260,60.5,{-10*(h-1)+8},0,{2*np.degrees(np.arctan(10*h/260)):.1f}'])
    V(['jab', 'cross', 'hook', 'upper', 'kick', 'high', 'push', 'front', 'spin'], 'c1'); V(['guard', 'advance', 'duck', 'block', 'rise', 'flee', 'jump', 'leap', 'halt'], 'c2'); V(['stand', 'standF', 'look', 'wait', 'watch', 'talk'], 'c3')
