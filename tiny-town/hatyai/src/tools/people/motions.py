# Turns recorded movements (BVH) into postures of our skeleton (rig.py).
# The recordings: Open Motion Project by ACCAD / The Ohio State University, CC BY 3.0
# (https://accad.osu.edu/research/motion-lab/mocap-system-and-data).
import os, re
import numpy as np
from rig import *
HERE = os.path.dirname(os.path.abspath(__file__))
BVH = os.path.join(os.environ.get('PEOPLE_SOURCES', os.path.join(HERE, '../sources')), 'bvh')

class Take:
    # P[joint]: [frames, 3] in metres, game axes (x forward is where the recording says z; no matter: turned later), R[joint]: turns
    def __init__(s, path):
        t = open(path).read().split(); i = 0; stack = []; J = []; s.par, s.off, chan = {}, {}, []
        while t[i] != 'MOTION':
            w = t[i]
            if w in ('ROOT', 'JOINT'): name = t[i + 1]; s.par[name] = stack[-1] if stack else None; stack.append(name); J.append(name); i += 3; continue
            if w == 'End': stack.append(stack[-1] + '_end'); s.par[stack[-1]] = stack[-2]; J.append(stack[-1]); i += 3; continue
            if w == 'OFFSET': s.off[stack[-1]] = np.array([float(x) for x in t[i + 1:i + 4]]); i += 4; continue
            if w == 'CHANNELS': n = int(t[i + 1]); chan += [(stack[-1], c) for c in t[i + 2:i + 2 + n]]; i += 2 + n; continue
            if w == '}': stack.pop()
            i += 1
        n = int(t[i + 2]); s.dt = float(t[i + 5]); D = np.array(t[i + 6:i + 6 + n * len(chan)], float).reshape(n, -1); s.n = n; s.J = J
        s.R, s.P = {}, {}; ax = {'X': [1, 0, 0], 'Y': [0, 1, 0], 'Z': [0, 0, 1]}
        for j in J:
            q = np.tile([0, 0, 0, 1.0], (n, 1)); tr = np.tile(s.off[j], (n, 1))
            for k, (jj, c) in enumerate(chan):
                if jj != j: continue
                if c.endswith('position'): tr[:, 'XYZ'.index(c[0])] = D[:, k]
                else:
                    a = np.radians(D[:, k]) / 2; q = qmul(q, np.concatenate([np.outer(np.sin(a), ax[c[0]]), np.cos(a)[:, None]], 1))
            p = s.par[j]
            if p is None: s.R[j] = q; s.P[j] = tr
            else: s.R[j] = qmul(s.R[p], q); s.P[j] = s.P[p] + qrot(s.R[p], tr)
        s.P = {k: v / 100 for k, v in s.P.items()}
NAMES = {'pelvis': 'Hips', 'spine': 'Spine', 'chest': 'Spine1', 'neck': 'Neck', 'head': 'Head', 'clavL': 'LeftShoulder', 'armL': 'LeftArm', 'foreL': 'LeftForeArm', 'handL': 'LeftHand', 'thighL': 'LeftUpLeg', 'shinL': 'LeftLeg', 'footL': 'LeftFoot', 'toesL': 'LeftToeBase'}
NAMES.update({k[:-1] + 'R': v.replace('Left', 'Right') for k, v in NAMES.items() if k.endswith('L')})
unit = lambda v: v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)
def frames(y, z):
    # turns whose y axis is y and whose z axis is as near as can be to z, for many frames
    y = unit(y); z = unit(z - y * (z * y).sum(-1, keepdims=True)); x = np.cross(y, z); M = np.stack([x, y, z], -1); return np.array([qmat(m) for m in M])

class Actor:
    # how the joints of one recorded person correspond to ours: from a take in which they stand still, and one in which they bend everything
    def __init__(s, stand, bends, still=0):
        t = stand; f = still; N = NAMES; s.keep = {}
        g = lambda j: t.P[N[j]][f]
        right = unit((g('thighR') - g('thighL')) * [1, 0, 1]); ahead = np.cross([0, 1.0, 0], right); s.F = qmat(np.stack([ahead, [0, 1, 0], right], 1))
        # our turn = theirs * keep; upright parts: as they are when standing
        for b in ('pelvis', 'spine', 'chest', 'neck', 'head'): s.keep[b] = qmul(qconj(t.R[N[b]][f]), s.F)
        # limbs: along the bone, and the axis of knee and elbow, found where they are bent
        for q in SIDES:
            for up, lo, end, sign in (('arm', 'fore', 'hand', 1), ('thigh', 'shin', 'foot', -1)):
                H = {up: np.zeros(3), lo: np.zeros(3)}
                for b in bends:
                    a, k, e = b.P[N[up + q]], b.P[N[lo + q]], b.P[N[end + q]]; h = np.cross(k - a, e - k) * sign; w = np.linalg.norm(h, axis=1); w = np.where(w > np.percentile(w, 60), 1, 0) * w
                    for x in (up, lo): H[x] = H[x] + (qrot(qconj(b.R[N[x + q]]), unit(h)) * w[:, None]).sum(0)
                for x, y in ((up, lo), (lo, end)):
                    d = -t.off[N[y + q]]; s.keep[x + q] = frames(d[None], H[x][None])[0]
            # the hand: straight on from the forearm, as it hangs when standing, palm to the thigh
            d = -(t.P[N['hand' + q] + '_end'][f] - g('hand' + q)); s.keep['hand' + q] = qmul(qconj(t.R[N['hand' + q]][f]), frames(d[None], right[None])[0])
            # the foot: flat on the ground when standing, pointing where it points
            d = (g('toes' + q) - g('foot' + q)) * [1, 0, 1]; d = unit(d); z = np.cross(d, [0, 1, 0]); G = qmat(np.stack([d, [0, 1, 0], z], 1))
            for b in ('foot', 'toes'): s.keep[b + q] = qmul(qconj(t.R[N[b + q]][f]), G)
            # collar bones: at rest when standing
            s.keep['clav' + q] = qmul(qconj(t.R[N['clav' + q]][f]), s.F)
        s.hip = ((g('thighL') + g('thighR')) / 2)[1] - min(g('footL')[1], g('footR')[1]); s.ankle = min(g('footL')[1], g('footR')[1])
    def play(s, t, k):
        # the take as turns of our bones (each relative to the one before it) and the way of the hips, for the skeleton k; facing x at the start
        G = {b: qmul(t.R[NAMES[b]], s.keep[b]) for b in BONES if b in NAMES}
        hip = (t.P[NAMES['thighL']] + t.P[NAMES['thighR']]) / 2; size = (k.p['pelvis'][1] - k.p['footR'][1]) / s.hip
        root = np.stack([hip[:, 0] * size, (hip[:, 1] - s.ankle) * size + k.p['footR'][1] + (k.hip - k.p['pelvis'][1]), hip[:, 2] * size], 1)
        r = qrot(G['pelvis'], [1.0, 0, 0]); yaw = np.arctan2(-r[:, 2], r[:, 0])
        return G, root, yaw, size
def swing_twist(q, axis):
    # the part of a turn that is about this axis
    a = np.asarray(axis, float); p = (q[..., :3] * a).sum(-1); t = np.concatenate([a * p[..., None], q[..., 3:]], -1); n = np.linalg.norm(t, axis=-1, keepdims=True); return np.where(n > 1e-9, t / np.maximum(n, 1e-9), [0, 0, 0, 1.0])
def locals_(G):
    out = {}
    for b in BONES:
        if b not in G: continue
        q = G[b] if PARENT[b] is None else qmul(qconj(G[PARENT[b]]), G[b]); q = q * np.sign(q[..., 3:] + 1e-12)
        for i in range(1, len(q)):
            if q[i] @ q[i - 1] < 0: q[i] = -q[i]
        out[b] = q
    return out
def spin(G, root, a, about=None):
    # the whole take turned about the upright axis by -a (and moved so that `about` is at 0)
    q = qaxis([0, 1, 0], -a); c = np.zeros(3) if about is None else np.array([about[0], 0, about[2]]); return {b: qmul(q, g) for b, g in G.items()}, qrot(q, root - c)
_takes = {}
def take(name):
    if name not in _takes:
        a = name.split('_')[0]; _takes[name] = Take(f'{BVH}/{a}/{name}.bvh')
    return _takes[name]

# ---------------------------------------------------------------- one step after the other, for ever: cycles of walking and running
def leg_to(k, G, root, q, ankle, keep_foot=True):
    # bends the leg q of this one posture so that the ankle comes to `ankle` (knee in the plane in which it was)
    hip = root + qrot(G['pelvis'], k.o['thigh' + q]); a = np.linalg.norm(k.o['shin' + q]); b = np.linalg.norm(k.o['foot' + q]); d = ankle - hip; l = np.linalg.norm(d); m = min(l, (a + b) * 0.9995); n = d / l
    old = qrot(G['thigh' + q], [1.0, 0, 0]); f = old - n * (old @ n); f /= np.linalg.norm(f); c = (a * a + m * m - b * b) / (2 * a * m); c = np.clip(c, -1, 1); knee = hip + n * (a * c) + f * (a * np.sqrt(1 - c * c)); end = hip + n * m
    z = np.cross(n, f) * -1; side = qrot(G['thigh' + q], [0, 0, 1.0]); z = np.cross(f, n) if np.cross(f, n) @ side > 0 else np.cross(n, f)
    Q = dict(G); Q['thigh' + q] = qmat(frame(hip - knee, z)); Q['shin' + q] = qmat(frame(knee - end, z)); return Q
def positions(k, G, root):
    # where the joints are, for all frames
    P = {}
    for b in BONES:
        g = G.get(b)
        if PARENT[b] is None: P[b] = root
        else: P[b] = P[PARENT[b]] + qrot(G.get(PARENT[b], G.get(PARENT.get(PARENT[b]) or 'pelvis')), k.o[b])
    return P
def soles(k, G, P, q):
    # heel, ball and tip of the shoe (corners of the foot that may touch the ground), for all frames
    h = k.p['foot' + q][1]; f = P['foot' + q]; g = G['foot' + q]; t = P['toes' + q]; ht = k.p['toes' + q][1]
    return f + qrot(g, [-0.055, -h, 0]), t + qrot(g, [0.0, -ht, 0]), t + qrot(G['toes' + q], [0.085, -ht, 0])
def cycle(actor, name, k, n=32, near=0.5, first=None, foot=None, wide=0.25):
    # one full step pair cut out of a take, joined end to beginning, facing x, hips above 0; it begins where the right ankle is farthest ahead
    from scipy.ndimage import gaussian_filter1d as gf
    t = take(name); G, root, yaw, size = actor.play(t, k); fps = 1 / t.dt; smooth = lambda x, s: gf(x, s * fps, axis=0, mode='nearest')
    P = positions(k, G, root); way = smooth(root, 0.4); d = np.gradient(way, axis=0); d[:, 1] = 0; d = unit(d); best = None
    for q in (foot or 'RL'):
        lead = smooth(((P['foot' + q] - root) * d).sum(1), 0.03); w = int(wide * fps)
        marks = [i for i in range(1, len(lead) - 1) if lead[i] == lead[max(0, i - w):i + w + 1].max() and lead[i] > 0.1 and lead[i] > lead[i - 1] and lead[i] >= lead[i + 1]]
        def fine(i): a, b, c = lead[i - 1], lead[i], lead[i + 1]; return i + 0.5 * (a - c) / (a - 2 * b + c) if abs(a - 2 * b + c) > 1e-12 else i
        pairs = [(fine(a), fine(b)) for a, b in zip(marks[:-1], marks[1:])]
        if pairs: best = (q, pairs); break
    q, pairs = best
    if first is None: first = min(range(len(pairs)), key=lambda i: abs((pairs[i][0] + pairs[i][1]) / 2 / len(root) - near))
    a, b = pairs[first]; T = (b - a) / fps; ph = a + (b - a) * np.arange(n + 1) / n
    def at(x):
        i = np.clip(np.floor(ph).astype(int), 0, len(x) - 2); f = (ph - i)[:, None]; return x[i] * (1 - f) + x[i + 1] * f
    def atq(q):
        i = np.clip(np.floor(ph).astype(int), 0, len(q) - 2); f = (ph - i)[:, None]; u, v = q[i], q[i + 1]; v = v * np.where((u * v).sum(1, keepdims=True) < 0, -1, 1); r = u * (1 - f) + v * f; return r / np.linalg.norm(r, axis=1, keepdims=True)
    r = at(root); go = r[-1] - r[0]; go[1] = 0; dist = np.linalg.norm(go); head = np.arctan2(-go[2], go[0]); g = {q: atq(v) for q, v in G.items()}; g, r = spin(g, r, head, r[0])
    r[:, 0] -= dist * np.arange(n + 1) / n; r = r - (r[-1] - r[0])[None] * (np.arange(n + 1) / n)[:, None]; L = locals_(g)
    # the end joined to the beginning
    for q in L:
        e = qmul(qconj(L[q][0]), L[q][-1]); e = e * np.sign(e[3] + 1e-12); ang = 2 * np.arccos(np.clip(e[3], -1, 1)); ax = e[:3] / max(np.linalg.norm(e[:3]), 1e-9)
        for i in range(n + 1): L[q][i] = qmul(L[q][i], qaxis(ax if ang > 1e-6 else [1, 0, 0], -ang * i / n))
    r = r[:-1]; L = {q: v[:-1] for q, v in L.items()}; r[:, 2] -= r[:, 2].mean(); r[:, 0] -= r[:, 0].mean()
    P = positions(k, globals_(L), r); i = int(np.argmax(P['footR'][:, 0])); L = {q: np.roll(v, -i, 0) for q, v in L.items()}; r = np.roll(r, -i, 0)
    print(f'  {name}: {T:.2f} s a cycle, {dist:.2f} m, {dist / T:.2f} m/s, cycles {len(pairs)}, took {first}'); return dict(L=L, root=r, T=T, dist=dist, n=n)
def globals_(L):
    G = {}
    for b in BONES:
        if b in L: G[b] = L[b] if PARENT[b] is None else qmul(G[PARENT[b]], L[b])
    return G
def tidy(c, k, run=False, still=0.45):
    # the feet of a cycle: while a foot is down it goes back exactly as fast as the ground does, and neither sinks in nor floats
    from scipy.ndimage import gaussian_filter1d as gf
    n = c['n']; G = globals_(c['L']); root = c['root'].copy(); v = c['dist'] / n; dn = {}
    P = positions(k, G, root); S = {q: np.stack(soles(k, G, P, q), 1) for q in SIDES}; floor = np.percentile(np.concatenate([S[q][:, :, 1].min(1) for q in SIDES]), 12)
    for q in SIDES:
        # a foot is down while its lowest corner hardly moves over the ground and is low
        s = S[q]; go = (np.roll(s, -1, 0) - np.roll(s, 1, 0))[:, :, 0] / 2 + v; low = s[:, :, 1].argmin(1); g = np.abs(go[np.arange(n), low]) / v; y = s[:, :, 1].min(1) - floor
        d = (g < still) & (y < 0.035); 
        # one piece without holes: the longest one round the clock
        best = (0, 0); 
        for i in range(n):
            if d[i] and not d[i - 1]:
                j = 0
                while d[(i + j) % n] or (d[(i + j + 1) % n] and j < n): j += 1
                if j > best[0]: best = (j, i)
        # (or it is known when it is down)
        if 'given' in c: a, l = c['given'][q]; i = int(np.ceil(a * n / 100 - 1e-6)); best = (int(np.floor((a + l) * n / 100)) - i + 1, i % n)
        m = np.zeros(n, bool); m[[(best[1] + j) % n for j in range(best[0])]] = True; dn[q] = (best[1], best[0], m)
    share = {q: dn[q][1] / n for q in SIDES}; h = np.stack([S[q][:, :, 1].min(1) for q in SIDES], 1); down = np.stack([dn[q][2] for q in SIDES], 1)
    # the hips so that the feet that are down are on the ground
    any_ = down.any(1); y = np.where(down, h, np.inf).min(1); i = np.flatnonzero(any_); base = np.interp(np.arange(n), i, y[i], period=n); root[:, 1] -= 0 if 'given' in c else gf(base, 0.7, mode='wrap') if not run else np.median(y[i])
    P = positions(k, G, root); out = {b: x.copy() for b, x in G.items()}; slide = {}
    for q in SIDES:
        s = np.stack(soles(k, G, P, q), 1); y = s[:, :, 1].min(1); a, l, m = dn[q]; order = [(a + j) % n for j in range(l)]; swing = [(a + l + j) % n for j in range(n - l)]; up = np.zeros(n); fx = np.zeros(n)
        ref = [0.0]
        for g0, f in zip(order[:-1], order[1:]): w = int(np.argmin(s[f][:, 1])); ref.append(ref[-1] + s[f][w, 0] - s[g0][w, 0] + v)
        ref = np.array(ref); mid = np.median(ref); fx[order] = -(ref - mid); up[order] = -y[order]
        u = (np.arange(len(swing)) + 1) / (len(swing) + 1); u = u * u * (3 - 2 * u); fx[swing] = fx[order[-1]] * (1 - u) + fx[order[0]] * u; up[swing] = np.maximum(up[order[-1]] * (1 - u) + up[order[0]] * u, 0.004 - y[swing])
        slide[q] = np.abs(fx).max(); ank = P['foot' + q].copy(); ank[:, 0] += fx; ank[:, 1] += gf(up, 0.5, mode='wrap')
        for f in range(n):
            g = leg_to(k, {b: out[b][f] for b in out}, root[f], q, ank[f])
            for b in ('thigh' + q, 'shin' + q): out[b][f] = g[b]
    print('   down', {q: (dn[q][0], round(share[q], 2)) for q in SIDES}, 'feet moved by up to (m)', {q: round(float(x), 3) for q, x in slide.items()}, 'hips', root[:, 1].min().round(3), root[:, 1].max().round(3))
    c = dict(c); c['L'] = locals_(out); c['root'] = root; c['down'] = {q: (dn[q][0] / n, share[q]) for q in SIDES}; return c
def twin(c):
    # the same movement with left and right changed over
    L = {}; m = np.array([-1, -1, 1, 1.0]); n = c['n'] if 'n' in c else len(c['root'])
    for b, q in c['L'].items(): o = b[:-1] + ('R' if b[-1] == 'L' else 'L') if b[-1] in 'LR' and b[:-1] + 'L' in PARENT and b[:-1] + 'R' in PARENT else b; L[o] = q * m
    d = dict(c); d['L'] = L; d['root'] = c['root'] * [1, 1, -1]; return d
def even(c, amount=1.0):
    # a cycle made the same on both sides (people limp a little in recordings of one step)
    n = c['n']; t = twin(c); d = dict(c); L = {}
    for b, q in c['L'].items():
        o = np.roll(t['L'][b], n // 2, 0); o = o * np.where((o * q).sum(1, keepdims=True) < 0, -1, 1); r = q * (1 - amount / 2) + o * amount / 2; L[b] = r / np.linalg.norm(r, axis=1, keepdims=True)
    d['L'] = L; d['root'] = c['root'] * (1 - amount / 2) + np.roll(t['root'], n // 2, 0) * amount / 2; return d
