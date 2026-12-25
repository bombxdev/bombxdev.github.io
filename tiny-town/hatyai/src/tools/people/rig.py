# the skeleton of the game: 27 bones, all turned relative to a "zero" stance: upright, arms hanging, palms to the thighs.
# Axes of the game: x forward, y up, z to the right (metres); MakeHuman: x to the left, y up, z forward (decimetres)
import numpy as np, mhlib as mh
SIDES = 'LR'
BONES = ['pelvis', 'spine', 'chest', 'neck', 'head']
PARENT = {'pelvis': None, 'spine': 'pelvis', 'chest': 'spine', 'neck': 'chest', 'head': 'neck'}
FROM = {'pelvis': ['pelvis', 'Root'], 'spine': ['spine_01'], 'chest': ['spine_02', 'spine_03'], 'neck': ['neck_01'], 'head': ['head']}
JOINT = {'pelvis': None, 'spine': 'spine_01', 'chest': 'spine_02', 'neck': 'neck_01', 'head': 'head'}
for s in SIDES:
    e = '_l' if s == 'L' else '_r'
    for b, p, src, j in [('clav', 'chest', ['clavicle'], 'clavicle'), ('arm', 'clav', ['upperarm'], 'upperarm'), ('fore', 'arm', ['lowerarm'], 'lowerarm'), ('hand', 'fore', ['hand', 'thumb_01'], 'hand'),
                         ('fing', 'hand', ['index_01', 'middle_01', 'ring_01', 'pinky_01'], None), ('tips', 'fing', ['index_02', 'index_03', 'middle_02', 'middle_03', 'ring_02', 'ring_03', 'pinky_02', 'pinky_03'], None), ('thumb', 'hand', ['thumb_02', 'thumb_03'], 'thumb_02')]:
        BONES.append(b + s); PARENT[b + s] = p if p == 'chest' else p + s; FROM[b + s] = [x + e for x in src]; JOINT[b + s] = j and j + e
for s in SIDES:
    e = '_l' if s == 'L' else '_r'
    for b, p, src in [('thigh', 'pelvis', 'thigh'), ('shin', 'thigh', 'calf'), ('foot', 'shin', 'foot'), ('toes', 'foot', 'ball')]:
        BONES.append(b + s); PARENT[b + s] = p if p == 'pelvis' else p + s; FROM[b + s] = [src + e]; JOINT[b + s] = src + e
ID = {b: i for i, b in enumerate(BONES)}
PAR = [-1 if PARENT[b] is None else ID[PARENT[b]] for b in BONES]

def turn(p):
    # MakeHuman -> game axes, still in decimetres
    p = np.asarray(p, float)
    return np.stack([p[..., 2], p[..., 1], -p[..., 0]], -1)

# ---- quaternions (x, y, z, w) ----
def qmul(a, b):
    ax, ay, az, aw = np.moveaxis(np.asarray(a, float), -1, 0); bx, by, bz, bw = np.moveaxis(np.asarray(b, float), -1, 0)
    return np.stack([aw * bx + ax * bw + ay * bz - az * by, aw * by - ax * bz + ay * bw + az * bx, aw * bz + ax * by - ay * bx + az * bw, aw * bw - ax * bx - ay * by - az * bz], -1)
def qrot(q, v):
    q = np.asarray(q, float); v = np.asarray(v, float)
    u = q[..., :3]; w = q[..., 3:]
    t = 2 * np.cross(u, v)
    return v + w * t + np.cross(u, t)
def qconj(q): return np.asarray(q, float) * [-1, -1, -1, 1]
def qaxis(axis, a):
    axis = np.asarray(axis, float); axis = axis / np.linalg.norm(axis)
    return np.append(axis * np.sin(a / 2), np.cos(a / 2))
def qbetween(a, b):
    a = a / np.linalg.norm(a); b = b / np.linalg.norm(b)
    d = a @ b
    if d < -0.9999: return qaxis([1, 0, 0], np.pi)
    q = np.append(np.cross(a, b), 1 + d); return q / np.linalg.norm(q)
def qmat(m):
    # from a rotation matrix (columns: where the axes go)
    m = np.asarray(m, float); t = np.trace(m)
    if t > 0:
        s = np.sqrt(t + 1) * 2; q = [(m[2, 1] - m[1, 2]) / s, (m[0, 2] - m[2, 0]) / s, (m[1, 0] - m[0, 1]) / s, s / 4]
    else:
        i = int(np.argmax(np.diag(m))); j = (i + 1) % 3; k = (i + 2) % 3
        s = np.sqrt(max(1e-12, 1 + m[i, i] - m[j, j] - m[k, k])) * 2
        q = [0] * 4; q[i] = s / 4; q[j] = (m[j, i] + m[i, j]) / s; q[k] = (m[k, i] + m[i, k]) / s; q[3] = (m[k, j] - m[j, k]) / s
    q = np.array(q); return q / np.linalg.norm(q)
def frame(y, z):
    # the rotation whose y axis is y and whose z axis is as near as can be to z
    y = y / np.linalg.norm(y); z = z - y * (z @ y); z = z / np.linalg.norm(z); x = np.cross(y, z)
    return np.stack([x, y, z], 1)

class Skeleton:
    # v: corners of the body (MakeHuman), size: how much bigger (metres per decimetre of the model)
    def __init__(s, v, size=0.1):
        J = mh.joints(v); at = lambda k, end='head': turn(J[(k, end)])
        low = turn(v[J_ground()]).min(0)[1] if False else None
        s.size = size
        body = sorted({i for f, g in zip(mh.base().f, mh.base().g) if g == 'body' for i in f})
        s.ground = v[body][:, 1].min()
        p = {}
        for b in BONES:
            if JOINT[b]: p[b] = at(JOINT[b])
        # the hips: midway between the two hip joints
        p['pelvis'] = (p['thighL'] + p['thighR']) / 2
        for q, e in (('L', '_l'), ('R', '_r')):
            p['fing' + q] = np.mean([at(f'{f}_01{e}') for f in ('index', 'middle', 'ring', 'pinky')], 0)
            p['tips' + q] = np.mean([at(f'{f}_02{e}') for f in ('index', 'middle', 'ring', 'pinky')], 0)
        s.p = {b: (p[b] - [0, s.ground, 0]) * size for b in BONES}
        z = {b: np.array([0, 0, 0, 1.0]) for b in BONES}
        down = np.array([0, -1.0, 0])
        for q, e in (('L', '_l'), ('R', '_r')):
            side = -1 if q == 'L' else 1
            sh, el, wr = p['arm' + q], p['fore' + q], p['hand' + q]
            hinge = np.cross(el - sh, wr - el); hinge /= np.linalg.norm(hinge)
            if hinge[2] < 0: hinge = -hinge
            # of these two the length is laid down, and the axis the elbow turns about goes to the right
            for b, d in (('arm', el - sh), ('fore', wr - el)): z[b + q] = qconj(qmat(frame(-d, hinge)))
            # the hand: fingers down, the row of the knuckles from front (index) to back
            mid = p['fing' + q]; row = at(f'index_01{e}') - at(f'pinky_01{e}')
            F = frame(-(mid - wr), np.cross(row, -(mid - wr)))
            z['hand' + q] = qconj(qmat(F))
            for b, a, c in (('fing', p['fing' + q], p['tips' + q]), ('tips', p['tips' + q], np.mean([at(f'{f}_03{e}', 'tail') for f in ('index', 'middle', 'ring', 'pinky')], 0))):
                z[b + q] = qconj(qmat(frame(-(c - a), np.cross(row, -(c - a)))))
            z['thumb' + q] = z['hand' + q]
            for b, d in (('thigh', p['shin' + q] - p['thigh' + q]), ('shin', p['foot' + q] - p['shin' + q])): z[b + q] = qbetween(d, down)
            t = p['toes' + q] - p['foot' + q]; yaw = np.arctan2(-t[2], t[0])
            z['foot' + q] = z['toes' + q] = qaxis([0, 1, 0], -yaw)
        s.z = z
        s.o = {b: (qrot(z[PARENT[b]], s.p[b] - s.p[PARENT[b]]) if PARENT[b] else np.zeros(3)) for b in BONES}
        # standing, the soles on the ground
        s.hip = s.stand_height()
    def fk(s, pose, root=None):
        # pose: { bone: local rotation }; root: where the hips are
        G, P = {}, {}
        for b in BONES:
            q = np.asarray(pose.get(b, [0, 0, 0, 1.0]), float)
            if PARENT[b] is None: G[b] = q; P[b] = np.array([0, s.hip, 0]) if root is None else np.asarray(root, float)
            else: G[b] = qmul(G[PARENT[b]], q); P[b] = P[PARENT[b]] + qrot(G[PARENT[b]], s.o[b])
        return G, P
    def stand_height(s):
        d = 0
        for b in ('thighR', 'shinR', 'footR'): d += s.o[b][1]
        return -d + s.p['footR'][1]
    def duals(s, pose, root=None):
        G, P = s.fk(pose, root); R = np.zeros((len(BONES), 4)); D = np.zeros((len(BONES), 4))
        for i, b in enumerate(BONES):
            q = qmul(G[b], s.z[b]); t = P[b] - qrot(q, s.p[b])
            if PAR[i] >= 0 and q @ R[PAR[i]] < 0: q = -q
            R[i] = q; D[i] = 0.5 * qmul(np.append(t, 0), q)
        return R, D
    def skin(s, verts, w, pose, root=None, normals=None):
        # verts: in metres (game axes, soles at 0) in the stance they were modelled in; w: [corners, bones]
        R, D = s.duals(pose, root); r = w @ R; d = w @ D
        l = np.linalg.norm(r, axis=1, keepdims=True); r /= l; d /= l
        out = qrot(r, verts) + 2 * qmul(d, qconj(r))[:, :3]
        return out if normals is None else (out, qrot(r, normals))
    def place(s, v):
        # corners of the model -> metres in game axes
        return (turn(v) - [0, s.ground, 0]) * s.size
def J_ground(): return []

def bone_weights():
    names, w = mh.weights(); m = np.zeros((len(w), len(BONES)))
    for b in BONES:
        for k in FROM[b]: m[:, ID[b]] += w[:, names.index(k)]
    return m
def piece_weights(m, bw):
    # a piece of clothing hangs on three corners of the body
    c = m.clo; w = np.clip(np.asarray(c.w, float), 0, None); w /= w.sum(1, keepdims=True)
    out = (bw[c.ref] * w[:, :, None]).sum(1)
    return out / np.maximum(out.sum(1, keepdims=True), 1e-9)
