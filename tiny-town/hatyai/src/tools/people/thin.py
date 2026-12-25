# Makes a mesh lighter by pulling corners onto their neighbours, cheapest first (half-edge collapse with quadrics).
# The error is summed over several postures, so elbows, knees and knuckles keep the rows of corners they bend at.
# Every lighter version uses corners of the heavier one: one list of corners, several lists of triangles.
import heapq
import numpy as np

class Thin:
    # P: [postures, corners, 3]; T: triangles (corners by place); W: the same triangles by "wedge" (place + picture + part)
    # care: how precious each place is; keys: what each wedge is (place, picture corner, part): may get longer, see `free`
    def __init__(s, P, T, W, care=None, keep=None, border=30.0, keys=None):
        s.P = np.asarray(P, float); s.K, s.n = s.P.shape[:2]
        s.T = [list(map(int, t)) for t in T]; s.W = [list(map(int, t)) for t in W]
        s.alive = [len(set(t)) == 3 for t in s.T]
        s.at = [set() for _ in range(s.n)]
        for i, t in enumerate(s.T):
            if s.alive[i]:
                for v in t: s.at[v].add(i)
        s.care = np.ones(s.n) if care is None else np.asarray(care, float)
        s.keep = np.zeros(s.n, bool) if keep is None else np.asarray(keep, bool)
        x, y, z = s.P[..., 0], s.P[..., 1], s.P[..., 2]; o = np.ones_like(x)
        s.M = np.stack([x * x, 2 * x * y, 2 * x * z, 2 * x, y * y, 2 * y * z, 2 * y, z * z, 2 * z, o], -1).transpose(1, 0, 2)  # [corner, posture, 10]
        s.Q = np.zeros((s.n, s.K, 10))
        T = np.array(s.T)
        for k in range(s.K):
            a, b, c = s.P[k][T[:, 0]], s.P[k][T[:, 1]], s.P[k][T[:, 2]]
            n = np.cross(b - a, c - a); l = np.linalg.norm(n, axis=1); area = l / 2
            n = n / np.maximum(l, 1e-15)[:, None]; d = -(n * a).sum(1)
            q = s.plane(n, d) * area[:, None]
            for j in range(3): np.add.at(s.Q[:, k], T[:, j], q)
        # edges with one triangle only, or where the picture or the part changes: a wall stands on them
        s.edges = {}
        for i, t in enumerate(s.T):
            if not s.alive[i]: continue
            for j in range(3):
                u, v = t[j], t[(j + 1) % 3]; s.edges.setdefault((min(u, v), max(u, v)), []).append(i)
        for (u, v), ts in s.edges.items():
            seam = len(ts) != 2 or {s.wedge(ts[0], u), s.wedge(ts[0], v)} != {s.wedge(ts[1], u), s.wedge(ts[1], v)}
            if not seam: continue
            hard = len(ts) != 2 or (keys is not None and keys[s.wedge(ts[0], u)][2] != keys[s.wedge(ts[1], u)][2])
            for k in range(s.K):
                e = s.P[k, v] - s.P[k, u]; l = np.linalg.norm(e)
                if l < 1e-9: continue
                for i in ts[:2]:
                    a, b, c = s.P[k][s.T[i]]; n = np.cross(b - a, c - a); m = np.cross(e, n); lm = np.linalg.norm(m)
                    if lm < 1e-15: continue
                    m /= lm; q = s.plane(m[None], np.array([-(m @ s.P[k, u])]))[0] * l * l * border * (1 if len(ts) == 1 else 0.6 if hard else 0.1) / 10
                    s.Q[u, k] += q; s.Q[v, k] += q
        s.Q *= s.care[:, None, None] / s.K
        s.keys = keys if keys is not None else [(0, 0, 0)] * 0; s.no = {k: i for i, k in enumerate(s.keys)}; s.free = False
        s.count = sum(s.alive); s.gone = np.zeros(s.n, bool); s.stamp = [0] * s.n; s.heap = []
        for u in range(s.n):
            if s.at[u]: s.offer(u)
    @staticmethod
    def plane(n, d):
        a, b, c = n[:, 0], n[:, 1], n[:, 2]
        return np.stack([a * a, a * b, a * c, a * d, b * b, b * c, b * d, c * c, c * d, d * d], -1)
    def wedge(s, i, v): return s.W[i][s.T[i].index(v)]
    def near(s, u):
        r = set()
        for i in s.at[u]: r.update(s.T[i])
        r.discard(u); return r
    def offer(s, u):
        # the best neighbour this corner could be pulled onto
        if s.keep[u] or s.gone[u]: return
        N = list(s.near(u))
        if not N: return
        c = ((s.Q[u] + s.Q[N]) * s.M[N]).sum((1, 2))
        d = ((s.P[0, N] - s.P[0, u]) ** 2).sum(1)
        c = np.maximum(c, 0) + d * d * 1e-3 * s.care[u] + d * 1e-9
        s.stamp[u] += 1
        for j in np.argsort(c): heapq.heappush(s.heap, (float(c[j]), u, N[j], s.stamp[u]))
    def pull(s, u, v, strict=1.0):
        both = [i for i in s.at[u] if v in s.T[i]]
        if not both or len(both) > 2: return False
        # a corner on an edge of the cloth moves along that edge only
        def rim(a):
            r = {}
            for i in s.at[a]:
                q = s.keys[s.W[i][0]][2] if s.keys else 0
                for b in s.T[i]:
                    if b != a: r.setdefault(b, []).append(q)
            return {b for b, k in r.items() if len(k) == 1 or k[0] != k[1]}
        R = rim(u)
        if R and v not in R: return False
        if len(R) > 2: return False
        if not both or len(both) > 2: return False
        if len(s.near(u) & s.near(v)) != len(both): return False
        # every wedge of the corner that goes must have a partner at the corner that stays
        to = {}
        for i in both:
            a, b = s.wedge(i, u), s.wedge(i, v)
            if to.get(a, b) != b: return False
            to[a] = b
        rest = [i for i in s.at[u] if i not in both]
        if not s.free:
            if any(s.wedge(i, u) not in to for i in rest): return False
        else:
            # (far enough off, the picture may be stretched over a seam)
            for i in rest:
                a = s.wedge(i, u)
                if a in to: continue
                k = (v,) + tuple(s.keys[a][1:])
                if k not in s.no: s.no[k] = len(s.keys); s.keys.append(k)
                to[a] = s.no[k]
        if rest:
            T = np.array([s.T[i] for i in rest]); N = np.where(T == u, v, T)
            a, b, c = s.P[:, T[:, 0]], s.P[:, T[:, 1]], s.P[:, T[:, 2]]; n0 = np.cross(b - a, c - a)
            a, b, c = s.P[:, N[:, 0]], s.P[:, N[:, 1]], s.P[:, N[:, 2]]; n1 = np.cross(b - a, c - a)
            l0 = np.linalg.norm(n0, axis=2); l1 = np.linalg.norm(n1, axis=2)
            dot = (n0 * n1).sum(2)
            if (l1 < 1e-12).any() or (dot < 0.35 * strict * l0 * l1).any(): return False
            e = np.maximum(((b - a) ** 2).sum(2), np.maximum(((c - b) ** 2).sum(2), ((a - c) ** 2).sum(2)))
            if (l1[0] < 0.035 * strict * e[0]).any(): return False
        for i in both:
            s.alive[i] = False; s.count -= 1
            for w in s.T[i]: s.at[w].discard(i)
        for i in rest:
            j = s.T[i].index(u); s.W[i][j] = to[s.W[i][j]]; s.T[i][j] = v; s.at[v].add(i)
        s.at[u] = set(); s.gone[u] = True; s.Q[v] += s.Q[u]
        s.offer(v)
        for w in s.near(v): s.offer(w)
        return True
    def down(s, most, rounds=(1.0, 1.0)):
        # lighter, until this many triangles are left; returns them as wedges
        # (what could not be done at first may be possible later on: a few more rounds, less and less strict)
        for strict in rounds:
            while s.count > most and s.heap:
                c, u, v, k = heapq.heappop(s.heap)
                if s.gone[u] or s.gone[v] or k != s.stamp[u]: continue
                s.pull(u, v, strict)
            if s.count <= most: break
            for u in range(s.n):
                if s.at[u]: s.offer(u)
        return [list(w) for w, a in zip(s.W, s.alive) if a]

def weld(v, T, digits=6):
    # corners at the same place become one
    key = {}; ids = np.zeros(len(v), int)
    for i, p in enumerate(np.round(v, digits)): ids[i] = key.setdefault(tuple(p), len(key))
    first = np.zeros(len(key), int); first[ids[::-1]] = np.arange(len(v))[::-1]
    return ids, first
