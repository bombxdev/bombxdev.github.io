# reads the CC0 data of MakeHuman (base mesh, shape targets, clothes, rig weights) and builds dressed people from it
import gzip, json, os, re
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__))
SOURCES = os.environ.get('PEOPLE_SOURCES', os.path.join(HERE, '../sources'))
DATA, PACK = os.path.join(SOURCES, 'mpfb2'), os.path.join(SOURCES, 'pack')

class Mesh:
    pass

def load_obj(path):
    v, vt, faces, tex, group = [], [], [], [], []
    g = ''
    for line in open(path, encoding='utf-8', errors='replace'):
        p = line.split()
        if not p: continue
        if p[0] == 'v': v.append([float(x) for x in p[1:4]])
        elif p[0] == 'vt': vt.append([float(x) for x in p[1:3]])
        elif p[0] == 'g': g = p[1] if len(p) > 1 else ''
        elif p[0] == 'f':
            a, b = [], []
            for q in p[1:]:
                r = q.split('/')
                a.append(int(r[0]) - 1)
                b.append(int(r[1]) - 1 if len(r) > 1 and r[1] else -1)
            faces.append(a); tex.append(b); group.append(g)
    m = Mesh()
    m.v = np.array(v); m.vt = np.array(vt) if vt else np.zeros((0, 2)); m.f = faces; m.ft = tex; m.g = group
    return m

_base = None
def base():
    global _base
    if _base is None: _base = load_obj(DATA + '/3dobjs/base.obj')
    return _base

_targets = {}
def target(name):
    if name not in _targets:
        path = f'{DATA}/targets/{name}.target.gz'
        d = np.zeros_like(base().v)
        if not os.path.exists(path): raise FileNotFoundError(path)
        for line in gzip.open(path, 'rt'):
            if line.startswith('#'): continue
            p = line.split()
            if len(p) == 4: d[int(p[0])] += [float(x) for x in p[1:]]
        _targets[name] = d
    return _targets[name]

def two(x, names):
    # a value 0..1 between three named shapes
    if x <= 0.5: return {names[0]: 1 - 2 * x, names[1]: 2 * x}
    return {names[1]: 2 - 2 * x, names[2]: 2 * x - 1}

def human(gender='male', age=0.5, race='asian', muscle=0.5, weight=0.5, height=0.5, ideal=0.5, extra=()):
    v = base().v.copy()
    ages = {'young': 1.0} if age <= 0.5 else {'young': 2 - 2 * age, 'old': 2 * age - 1}
    if age < 0.5: ages = {'child': 1 - (age - 0.1875) / 0.3125, 'young': (age - 0.1875) / 0.3125}
    for a, ka in ages.items():
        if ka <= 0: continue
        v += ka * target(f'macrodetails/{race}-{gender}-{a}')
        for m, km in two(muscle, ['minmuscle', 'averagemuscle', 'maxmuscle']).items():
            for w, kw in two(weight, ['minweight', 'averageweight', 'maxweight']).items():
                k = ka * km * kw
                if k <= 0: continue
                v += k * target(f'macrodetails/universal-{gender}-{a}-{m}-{w}')
                if height != 0.5: v += k * abs(2 * height - 1) * target(f'macrodetails/height/{gender}-{a}-{m}-{w}-{"maxheight" if height > 0.5 else "minheight"}')
                if ideal != 0.5: v += k * abs(2 * ideal - 1) * target(f'macrodetails/proportions/{gender}-{a}-{m}-{w}-{"idealproportions" if ideal > 0.5 else "uncommonproportions"}')
    for name, k in extra: v += k * target(name)
    return close_fingers(v)

def close_fingers(v, k=0.8):
    # the model holds its fingers spread; at ease (and in a fist) they lie side by side: each turned about its knuckle,
    # in the plane of the palm, towards the middle one
    names, w = weights(); J = joints(v); v = v.copy(); r = rig()[0]; b = base(); cubes = {}; one = lambda a: a / np.linalg.norm(a)
    for f, g in zip(b.f, b.g):
        if g.startswith('joint-'): cubes.setdefault(g, set()).update(f)
    for e in ('_l', '_r'):
        F = ('index', 'middle', 'ring', 'pinky'); base_ = {f: J[(f + '_01' + e, 'head')] for f in F}; d = {f: one(J[(f + '_03' + e, 'tail')] - base_[f]) for f in F}
        m = one(d['middle'] + d['ring']); n = one(np.cross(base_['index'] - base_['pinky'], m))
        for f in F:
            q = d[f] - n * (d[f] @ n); a = k * np.arctan2(np.cross(q, m) @ n, q @ m); c = np.clip(sum(w[:, names.index(f'{f}_0{i}{e}')] for i in (1, 2, 3)), 0, 1)
            for bone, end in ((f'{f}_01{e}', 'tail'), (f'{f}_02{e}', 'head'), (f'{f}_02{e}', 'tail'), (f'{f}_03{e}', 'head'), (f'{f}_03{e}', 'tail')):
                if r[bone][end]['strategy'] == 'CUBE': c[sorted(cubes[r[bone][end]['cube_name']])] = 1
            i = np.flatnonzero(c > 0); p = v[i] - base_[f]; t = (a * c[i])[:, None]
            v[i] = base_[f] + p * np.cos(t) + np.cross(n, p) * np.sin(t) + n * (p @ n)[:, None] * (1 - np.cos(t))
    return v

def read_clo(path):
    # which three corners of the body each corner of a piece hangs on
    c = Mesh(); c.map = []; c.scale = [None] * 3; c.delete = []; c.obj = None
    mode = None
    for line in open(path, encoding='utf-8', errors='replace'):
        line = line.split('#')[0].strip()
        if not line: continue
        p = line.split()
        if p[0] == 'verts': mode = 'v'; continue
        if p[0] == 'delete_verts': mode = 'd'; continue
        if p[0] in ('x_scale', 'y_scale', 'z_scale'): c.scale['xyz'.index(p[0][0])] = (int(p[1]), int(p[2]), float(p[3])); continue
        if p[0] == 'obj_file': c.obj = p[1]; continue
        if mode == 'v' and re.match(r'^\d', p[0]):
            if len(p) == 1: c.map.append(([int(p[0])] * 3, [1, 0, 0], [0, 0, 0]))
            else: c.map.append(([int(x) for x in p[:3]], [float(x) for x in p[3:6]], [float(x) for x in p[6:9]] if len(p) >= 9 else [0, 0, 0]))
        elif mode == 'd' and re.match(r'^\d', p[0]):
            i = 0
            while i < len(p):
                if i + 2 < len(p) and p[i + 1] == '-': c.delete += range(int(p[i]), int(p[i + 2]) + 1); i += 3
                else: c.delete.append(int(p[i])); i += 1
        # (other keys may stand between the header and the numbers)
    c.ref = np.array([m[0] for m in c.map]); c.w = np.array([m[1] for m in c.map]); c.off = np.array([m[2] for m in c.map], float)
    return c

def wear(c, v):
    s = np.ones(3)
    for i, q in enumerate(c.scale):
        if q: s[i] = abs(v[q[0], i] - v[q[1], i]) / q[2]
    return (v[c.ref] * c.w[:, :, None]).sum(1) + c.off * s

_pieces = {}
def piece(name):
    # 'clothes/male_casualsuit04', 'hair/short04', 'proxymeshes/male1591', 'eyes/low-poly'
    if name not in _pieces:
        d = f'{PACK}/{name}'
        clo = [f for f in os.listdir(d) if f.endswith(('.mhclo', '.proxy'))][0]
        c = read_clo(f'{d}/{clo}')
        m = load_obj(f'{d}/{c.obj}')
        assert len(m.v) == len(c.ref), (name, len(m.v), len(c.ref))
        m.clo = c
        _pieces[name] = m
    return _pieces[name]

_rig = {}
def rig(name='game_engine'):
    if name not in _rig:
        r = json.load(open(f'{DATA}/rigs/standard/rig.{name}.json')); r = r.get('bones', r)
        w = json.load(open(f'{DATA}/rigs/standard/weights.{name}.json'))['weights']
        _rig[name] = (r, w)
    return _rig[name]

def joints(v, name='game_engine'):
    # where the joints are in this body
    b = base(); cubes = {}
    for f, g in zip(b.f, b.g):
        if g.startswith('joint-'): cubes.setdefault(g, set()).update(f)
    out = {}
    for k, d in rig(name)[0].items():
        for end in ('head', 'tail'):
            e = d[end]
            if e['strategy'] == 'CUBE': p = v[sorted(cubes[e['cube_name']])].mean(0)
            elif e['strategy'] == 'MEAN': p = v[e['vertex_indices']].mean(0)
            elif e['strategy'] == 'VERTEX': p = v[e['vertex_index']]
            else: raise ValueError(e['strategy'])
            out[(k, end)] = p
    return out

def weights(name='game_engine'):
    # [corners of the body, bones]
    r, w = rig(name)
    names = list(w)
    m = np.zeros((len(base().v), len(names)))
    for j, k in enumerate(names):
        for i, x in w[k]: m[i, j] = x
    s = m.sum(1, keepdims=True); m = np.divide(m, s, out=np.zeros_like(m), where=s > 0)
    return names, m
