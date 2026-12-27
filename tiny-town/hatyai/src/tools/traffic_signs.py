#!/usr/bin/env python3
"""The traffic signs of the plan: which ones, at which street, facing whom.

  python3 traffic_signs.py ../../output/hatyai-plan.json NEW.json     adds or renews `traffic` in the plan
  python3 traffic_signs.py --extract SIGNS.json ROADS.json            makes hatyai-traffic.json (see below)

`traffic.signs` is a list of [what, road, n, way, side, more]: beside which road of the plan and how far along it, for
the traffic that drives along it (way 1) or against it (-1); side 'l' the left kerb, 'r' the right one, 'm' the median,
'p' the pole of the traffic light there. `more` is a number, the words of a guide sign, or the signs below on the same
post. The page looks for the exact spot (roadsigns.js). `traffic.crossings` lists zebra crossings: [road, n].

Where the signs come from:
 - map: OpenStreetMap has it: stop signs, turn restrictions, one-way streets, speed limits, height limits, zebra
   crossings, humps, level crossings (hatyai-traffic.json, made from the answers to QUERY and to osm_to_plan.py's
   query; (c) OpenStreetMap contributors, ODbL)
 - photo: seen on street photographs (PHOTOS)
 - rule: put where the Thai rules want one: who joins a bigger street has to stop, the left arm of a junction with
   lights is free, a warning before a railway, a bend, a school
"""
import collections, json, math, os, sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from board import BBOX, ORIGIN, UNITS_PER_KM  # noqa: E402

QUERY = '[out:json][timeout:180];(node["highway"~"^(stop|give_way|crossing|traffic_signals|mini_roundabout)$"]({b});node["traffic_calming"]({b});relation["type"="restriction"]({b}););out geom;'.format(b=','.join(map(str, BBOX)))
M = UNITS_PER_KM / 1000
WIDTH = {'major': (0.62, 0.5), 'mid': (0.4, 0.31), 'minor': (0.24, 0.18)}  # as roadW in scene.js


def proj(lon, lat):
    return ((lon - ORIGIN[0]) * 111.320 * math.cos(math.radians(ORIGIN[1])) * UNITS_PER_KM, (ORIGIN[1] - lat) * 110.574 * UNITS_PER_KM)


class Streets:
    """The raw streets of the map with the turns it forbids: may whoever comes to a junction turn left or right there after
    all, over a slip road or from the next lane? Most of those restrictions tell route planners which of the short pieces
    inside a big junction belong together; nobody has put up a sign for them. All in metres, headings as in the page."""
    NO = ('footway', 'path', 'steps', 'cycleway', 'pedestrian', 'track', 'construction', 'proposed')

    def __init__(self, signs, roads):
        self.out, self.into, self.name = collections.defaultdict(list), collections.defaultdict(list), {}
        for e in roads:
            t = e.get('tags', {})
            if t.get('highway', 'path') in self.NO or 'geometry' not in e:
                continue
            self.name[e['id']] = t.get('name', '')
            line, one = [self.spot(p) for p in e['geometry']], 'yes' if t.get('junction') == 'roundabout' else t.get('oneway')
            for a, b in zip(line, line[1:]):
                for p, q, go in ((a, b, one != '-1'), (b, a, one not in ('yes', 'true', '1'))):
                    if go:
                        self.out[p].append((q, e['id'], math.dist(p, q)))
                        self.into[q].append((p, e['id'], math.dist(p, q)))
        self.shut, self.spots = collections.defaultdict(set), []
        for e in signs:
            w = self.words(e)
            if w and w[0].startswith('no_') and w[0] != 'no_u_turn':
                self.shut[w[1], w[2]].add(w[3])
                self.spots.append(w[2])

    @staticmethod
    def spot(p):
        return tuple(round(v / M, 1) for v in proj(p['lon'], p['lat']))

    def words(self, e):
        """a restriction: what, the way it is about, where, the way one may not take"""
        role = {m['role']: m for m in e.get('members', []) if m['type'] == 'way' or m['role'] == 'via'}
        if 'restriction' not in e.get('tags', {}) or not {'from', 'via', 'to'} <= set(role) or role['via']['type'] != 'node':
            return None
        return e['tags']['restriction'], role['from']['ref'], self.spot(role['via']), role['to']['ref']

    @staticmethod
    def by(a, b, c):
        """how far left (+) one turns at b, from a on to c"""
        return turn(math.atan2(a[1] - b[1], b[0] - a[0]), math.atan2(b[1] - c[1], c[0] - b[0]))

    def come(self, via, way):
        """a place on the way there, 130 m before it: (place, way), the last bit of it, how far that is"""
        a = next((q for q in self.into[via] if q[1] == way), None)
        if not a:
            return None
        path, d = [via, a[0]], a[2]
        while d < 130:
            on = [(abs(self.by(p, path[-1], path[-2])) + (0 if self.name[w] == self.name[way] else 0.45), p, w, l) for p, w, l in self.into[path[-1]] if p not in path]
            if not on or min(on)[0] > 1.65:
                break
            _, p, way, l = min(on)
            path.append(p)
            d += l
        return (path[-1], way), path[1], d

    def leaves(self, via, way):
        """the sides a junction can be left on, for whoever comes along that way: 'left', 'right', 'ahead', 'back'"""
        import heapq
        start = self.come(via, way)
        if not start:
            return None
        (p, w), last, far = start
        sides, heap, seen = set(), [(0, p, w, last, False)], set()
        heap[0] = (0, p, w, (0, 0), False)
        while heap:
            d, p, w, was, been = heapq.heappop(heap)
            if (p, w, was, been) in seen:
                continue
            seen.add((p, w, was, been))
            for q, v, l in self.out[p]:
                if q == was or v in self.shut[w, p] or d + l > far + 425 or d and abs(self.by(was, p, q)) > 2.6:
                    continue
                here = been or near(via, p, q) < 40
                if math.dist(via, q) > 95 and here:
                    # (where it comes out of a ring of 95 m round the junction, within a sensible way)
                    t = next(k / 20 for k in range(21) if math.dist(via, [p[i] + (q[i] - p[i]) * k / 20 for i in (0, 1)]) > 95 or k == 20)
                    o = [p[i] + (q[i] - p[i]) * t for i in (0, 1)]
                    by, on = self.by(last, via, o), self.by(last, via, [via[i] + q[i] - p[i] for i in (0, 1)])
                    if d + l * t < far + 225 and abs(turn(by, on)) < 1.3:
                        sides.add('ahead' if abs(by) < 0.7 else 'back' if abs(by) > 2.44 else 'left' if by > 0 else 'right')
                else:
                    heapq.heappush(heap, (d + l, q, v, p, here))
        return sides

    def true(self, e):
        """does it deserve a sign?"""
        w = self.words(e)
        if not w:
            return e['tags']['restriction'] == 'no_u_turn'
        what, way, via, _ = w
        # (a junction with eight of them and more is drawn lane by lane)
        if sum(math.dist(via, q) < 130 for q in self.spots) >= 8:
            return False
        if what == 'no_u_turn':
            return True
        sides = self.leaves(via, way)
        return sides is not None and {'no_left_turn': 'left', 'no_right_turn': 'right', 'no_straight_on': 'ahead'}.get(what, '') not in sides


def near(v, a, b):
    """how near the line from a to b comes to v"""
    dx, dz = b[0] - a[0], b[1] - a[1]
    t = max(0, min(1, ((v[0] - a[0]) * dx + (v[1] - a[1]) * dz) / ((dx * dx + dz * dz) or 1)))
    return math.dist(v, (a[0] + dx * t, a[1] + dz * t))


def beyond(ways, via):
    """a point on the way a restriction forbids, some metres behind the junction"""
    line = ways.get('to', [])
    if len(line) > 1 and math.dist(line[-1], via) < math.dist(line[0], via):
        line = line[::-1]
    return next((p for p in line if math.dist(p, via) > 0.12), None)


def extract(signs, roads):
    """what of the raw map data is needed, in board units"""
    out = {'stop': [], 'crossing': [], 'hump': [], 'round': [], 'turn': [], 'shut': [], 'speed': [], 'height': [], 'link': [], 'ref': []}
    at = lambda p: [round(v, 2) for v in proj(p['lon'], p['lat'])]
    streets = Streets(signs, roads)
    for e in signs:
        t = e.get('tags', {})
        if e['type'] == 'node':
            kind = {'stop': 'stop', 'crossing': 'crossing', 'mini_roundabout': 'round'}.get(t.get('highway')) or ('hump' if 'traffic_calming' in t else None)
            if kind and t.get('crossing') != 'unmarked':
                out[kind].append(at(e))
        elif 'restriction' in t:
            ways = {m['role']: [at(p) for p in m['geometry']] for m in e['members'] if m['type'] == 'way'}
            via = [at(m) for m in e['members'] if m['role'] == 'via' and m['type'] == 'node'] or ways.get('via') or ways.get('to')
            if 'from' not in ways or not via:
                continue
            line = ways['from']
            # (it ends where it meets the way that comes next)
            if min(math.dist(line[0], q) for q in via) < min(math.dist(line[-1], q) for q in via):
                line = line[::-1]
            via = line[-1]
            # a point on the way there, some metres before it
            far = next((p for p in reversed(line) if math.dist(p, via) > 0.12), line[0])
            by = turn(math.atan2(far[1] - via[1], via[0] - far[0]), math.atan2(via[1] - to[1], to[0] - via[0])) if (to := beyond(ways, via)) else 0
            # (a turn back into the other carriageway is no turn to the right)
            if streets.true(e) and (t['restriction'] == 'no_u_turn' or abs(by) < 2.4):
                out['turn'].append([t['restriction'], far, via])
            # an opening nobody may turn into from there
            if t['restriction'] in ('no_right_turn', 'no_u_turn'):
                out['shut'].append([far, via])
    for e in roads:
        t = e.get('tags', {})
        if 'highway' not in t or 'geometry' not in e:
            continue
        line = [at(p) for p in e['geometry']]
        if t.get('maxspeed', '').isdigit():
            out['speed'].append([int(t['maxspeed']), line])
        if 'maxheight' in t:
            out['height'].append([float(t['maxheight']), line])
        if t['highway'].endswith('_link'):
            out['link'].append(line)
        if t.get('ref', '').isdigit():
            out['ref'].append([t['ref'], line])
    return out


class Road:
    def __init__(self, i, plan):
        self.i, self.pts, self.cls, self.way = i, plan['roads'][i], plan['roadClass'][i], plan['roadOneway'][i]
        self.name = plan['roadNames'][i]
        self.at_ = [0]
        for a, b in zip(self.pts, self.pts[1:]):
            self.at_.append(self.at_[-1] + math.dist(a, b))
        self.L = self.at_[-1]
        self.busy = self.cls != 'minor'
        self.rank = {'major': 3, 'mid': 2, 'minor': 1}[self.cls]

    def at(self, n):
        """x, z and the way it points there (radians, as in the page: forward is (cos, -sin))"""
        n = max(0, min(self.L, n))
        k = next((k for k in range(1, len(self.at_)) if self.at_[k] >= n and self.at_[k] > self.at_[k - 1]), len(self.pts) - 1)
        a, b = self.pts[k - 1], self.pts[k]
        t = (n - self.at_[k - 1]) / ((self.at_[k] - self.at_[k - 1]) or 1)
        return a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, math.atan2(a[1] - b[1], b[0] - a[0])


def turn(a, b):
    """how far left (+) or right (-) from heading a to heading b"""
    return math.atan2(math.sin(b - a), math.cos(b - a))


class Net:
    """the roads of the plan, and where they meet"""

    def __init__(self, plan):
        self.plan = plan
        self.roads = [Road(i, plan) for i in range(len(plan['roads']))]
        self.cells = collections.defaultdict(list)
        for r in self.roads:
            for k, (a, b) in enumerate(zip(r.pts, r.pts[1:])):
                for u in range(math.floor(min(a[0], b[0]) - 0.7), math.floor(max(a[0], b[0]) + 0.7) + 1):
                    for v in range(math.floor(min(a[1], b[1]) - 0.7), math.floor(max(a[1], b[1]) + 0.7) + 1):
                        self.cells[u, v].append((r, k))
        self.decks = {o['road']: (o['n'][0], o['n'][1]) for o in plan.get('overpasses', [])}
        self.meet()

    def near(self, x, z, far=0.6):
        """the roads round a point: [(distance, road, n)], nearest first"""
        best = {}
        for r, k in self.cells.get((math.floor(x), math.floor(z)), []):
            a, b = r.pts[k], r.pts[k + 1]
            dx, dz = b[0] - a[0], b[1] - a[1]
            l2 = dx * dx + dz * dz
            t = max(0, min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / l2)) if l2 else 0
            d = math.hypot(x - a[0] - dx * t, z - a[1] - dz * t)
            if d <= far and d < best.get(r.i, (9,))[0]:
                best[r.i] = (d, r, r.at_[k] + t * math.sqrt(l2))
        return sorted(best.values(), key=lambda q: q[0])

    def up(self, r, n):
        """is that place on one of the bridges?"""
        d = self.decks.get(r.i)
        return bool(d) and d[0] + 1 < n < d[1] - 1

    def meet(self):
        spots = []  # [road, n, group]
        tops = []

        def top(k):
            while tops[k] != k:
                tops[k] = tops[tops[k]]
                k = tops[k]
            return k

        def spot(r, n):
            for k in self.spots_of[r.i]:
                if abs(spots[k][1] - n) < 0.12:
                    return k
            spots.append((r, n))
            tops.append(len(tops))
            self.spots_of[r.i].append(len(spots) - 1)
            return len(spots) - 1

        self.spots_of = collections.defaultdict(list)
        for r in self.roads:
            for n in (0, r.L):
                x, z, _ = r.at(n)
                for d, o, m in self.near(x, z, 0.12):
                    if o is not r and self.up(r, n) == self.up(o, m):
                        tops[top(spot(r, n))] = top(spot(o, m))
        seen = set()
        for cell in self.cells.values():
            for i, (r, k) in enumerate(cell):
                for o, m in cell[i + 1:]:
                    if o is r or (r.i, k, o.i, m) in seen:
                        continue
                    seen.add((r.i, k, o.i, m))
                    (ax, az), (bx, bz), (cx, cz), (dx, dz) = r.pts[k], r.pts[k + 1], o.pts[m], o.pts[m + 1]
                    den = (bx - ax) * (dz - cz) - (bz - az) * (dx - cx)
                    if abs(den) < 1e-9:
                        continue
                    t = ((cx - ax) * (dz - cz) - (cz - az) * (dx - cx)) / den
                    u = ((cx - ax) * (bz - az) - (cz - az) * (bx - ax)) / den
                    if 0 <= t <= 1 and 0 <= u <= 1:
                        p, q = r.at_[k] + t * math.hypot(bx - ax, bz - az), o.at_[m] + u * math.hypot(dx - cx, dz - cz)
                        if self.up(r, p) == self.up(o, q):
                            tops[top(spot(r, p))] = top(spot(o, q))
        groups = collections.defaultdict(list)
        for k, (r, n) in enumerate(spots):
            groups[top(k)].append((r, n))
        self.knots = [Knot(g) for g in groups.values()]
        self.knots_of = collections.defaultdict(list)
        for k in self.knots:
            for r, n in k.on:
                self.knots_of[r.i].append((n, k))
        for q in self.knots_of.values():
            q.sort(key=lambda t: t[0])


class Knot:
    def __init__(self, on):
        self.on = on
        ps = [r.at(n) for r, n in on]
        self.x, self.z = (sum(p[k] for p in ps) / len(ps) for k in (0, 1))
        # its arms: the road, where on it, which way leads away from here (1 or -1), the heading of that way
        self.arms = []
        for r, n in on:
            if r.L - n > 0.12:
                self.arms.append(Arm(r, n, 1, r.at(min(r.L, n + 0.2))[2]))
            if n > 0.12:
                self.arms.append(Arm(r, n, -1, r.at(max(0, n - 0.2))[2] + math.pi))


class Arm:
    def __init__(self, r, n, way, h):
        self.r, self.n, self.way, self.h = r, n, way, h
        self.leaves = way == 1 or not r.way  # may one drive away from the knot here?
        self.comes = way == -1 or not r.way  # does traffic arrive here?


def dice(*k):
    """the same luck every time, 0 .. 1"""
    v = 2166136261
    for q in k:
        for b in str(q).encode():
            v = (v ^ b) * 16777619 & 0xffffffff
    return (v ^ v >> 13) * 1274126177 % 4294967296 / 4294967296


class Signs:
    def __init__(self, plan, data):
        self.plan, self.data, self.net = plan, data, Net(plan)
        self.list = []
        self.crossings = []
        self.lights = []  # junctions with lights, as scene.js groups them
        for x, z in plan['signals']:
            c = next((c for c in self.lights if math.dist((c[0] / c[2], c[1] / c[2]), (x, z)) < 1.2), None)
            if c:
                c[0], c[1], c[2] = c[0] + x, c[1] + z, c[2] + 1
            else:
                self.lights.append([x, z, 1])
        self.lights = [(x / n, z / n) for x, z, n in self.lights]
        self.rings = {r.i for r in self.net.roads if r.L < 6 and math.dist(r.pts[0], r.pts[-1]) < 0.02}

    def put(self, kind, r, n, way, side='l', more=None, why='rule'):
        s = [kind, r.i, round(max(0.02, min(r.L - 0.02, n)), 2), way, side, more]
        self.list.append((s, why))
        return s

    def lit(self, x, z, far=0.8):
        return any(math.dist((x, z), q) < far for q in self.lights)

    def there(self, r, n, way, far, *kinds):
        """is there one of these already, for the same traffic, not further than `far`?"""
        return any(s[1] == r.i and s[3] == way and abs(s[2] - n) < far and (not kinds or s[0] in kinds) for s, _ in self.list)

    def before(self, knot, arm, back=0.05):
        """the place on an arm just before the junction, where whoever comes along it has to stop"""
        wide = max((WIDTH[a.r.cls][0] / 2 / max(0.35, abs(math.sin(a.h - arm.h))) for a in knot.arms if a.r is not arm.r and abs(math.sin(a.h - arm.h)) > 0.3), default=0.05)
        return arm.n + arm.way * (wide + back)

    # ---- who has to wait
    def rank(self, arm, knot):
        """as rankOf in ways.js: who goes first"""
        r = arm.r
        ends = sum(a.r is r for a in knot.arms) < 2
        on = any(a.r is not r and a.leaves and abs(turn(arm.h + math.pi, a.h)) < 0.45 and sum(b.r is a.r for b in knot.arms) > 1 for a in knot.arms)
        return (400 if r.i in self.rings else 0) + (100 if r.cls == 'major' else 0) + ((40 if on else 0) if ends else 60) + min(39, r.L) * 0.5

    def waits(self):
        for x, z in self.data['stop']:
            for _, r, n in self.net.near(x, z, 0.12):
                # (it is for whoever comes to the nearer junction)
                k = min(self.net.knots_of[r.i], key=lambda q: abs(q[0] - n), default=None)
                if k:
                    self.put('stop', r, n, 1 if k[0] > n else -1, why='map')
        for k in self.net.knots:
            if self.lit(k.x, k.z) or len(k.arms) < 3:
                continue
            top = max(a.r.rank for a in k.arms)
            if top < 2:
                continue
            best = max(self.rank(a, k) for a in k.arms if a.r.busy)
            ring = any(a.r.i in self.rings for a in k.arms)
            for a in k.arms:
                r = a.r
                if not a.comes or r.i in self.rings or r.L < 1 or self.there(r, a.n, -a.way, 0.5):
                    continue
                n = self.before(k, a)
                others = [b for b in k.arms if b.r is not r]
                if ring and r.busy:
                    self.put('yield', r, n, -a.way, more=['round'])
                elif not r.busy:
                    if r.name and r.L > 2.4 and (top == 3 or dice(r.i, a.n) < 0.42):
                        self.put('stop', r, n, -a.way)
                elif self.rank(a, k) < best - 0.5 and len(others) > 1:
                    # joining at a flat angle (a slip road): give way. Another street that ends here: stop
                    flat = any(b.leaves and abs(turn(a.h + math.pi, b.h)) < 0.8 for b in others)
                    if sum(b.r is r for b in k.arms) > 1:
                        continue
                    if flat and r.way:
                        self.put('yield', r, n, -a.way)
                    elif top == 3 or r.name and dice(r.i, a.n) < 0.55:
                        self.put('stop' if top == 3 or dice(a.n, r.i) < 0.6 else 'yield', r, n, -a.way)

    # ---- which way the streets go
    def oneways(self):
        for r in self.net.roads:
            if r.way != 1 or r.i in self.rings or r.L < 1.4 or not (r.busy or r.name) or 'ทางคู่ขนาน' in r.name:
                continue
            last = -9
            for n, k in self.net.knots_of[r.i]:
                ins = [a for a in k.arms if a.r is not r and a.comes and (a.r.busy or a.r.name)]
                # the way on, where another busy street joins it
                if any(a.r.busy for a in ins) and r.L - n > 0.8 and n - last > 4.5:
                    wide = max(WIDTH[a.r.cls][0] / 2 for a in ins)
                    self.put('oneway', r, n + wide + 0.16, 1, why='map')
                    last = n
                if r.L - n < 0.12:
                    # its far end: nobody comes in from here (unless it only goes on under another number)
                    outs = [a for a in k.arms if a.r is not r]
                    if len(outs) > 1 or outs and not (outs[0].r.way == 1 and outs[0].leaves):
                        wide = max(WIDTH[a.r.cls][0] / 2 for a in outs)
                        self.put('noentry', r, r.L - wide - 0.07, -1, why='map')
                # who comes out of a side street reads there which way he has to go
                for a in ins:
                    if sum(b.r is a.r for b in k.arms) > 1 and abs(math.sin(a.h - r.at(n)[2])) < 0.5 or a.r.L < 1:
                        continue
                    go = turn(a.h + math.pi, r.at(min(r.L, n + 0.1))[2])
                    if abs(go) < 0.7 or r.L - n < 0.3:
                        continue
                    kind = 'onewayleft' if go > 0 else 'onewayright'
                    q = self.before(k, a)
                    old = next((s for s, _ in self.list if s[1] == a.r.i and s[3] == -a.way and abs(s[2] - q) < 0.4 and s[0] in ('stop', 'yield')), None)
                    if old:
                        old[5] = [kind]
                    elif not self.lit(k.x, k.z) and dice(a.r.i, 7) < (0.7 if a.r.busy else 0.3):
                        self.put(kind, a.r, q, -a.way, why='map')

    # ---- what the map says about turning
    def behind(self, r, n, way):
        """a place before the beginning of its road lies on the road that leads there"""
        over = 0.12 - n if way > 0 else n - (r.L - 0.12)
        end = 0 if way > 0 else r.L
        knot = next((k for m, k in self.net.knots_of[r.i] if abs(m - end) < 0.12), None)
        if over <= 0 or not knot:
            return r, n, way
        h = r.at(end)[2] + (0 if way > 0 else math.pi)
        for a in sorted(knot.arms, key=lambda a: abs(turn(a.h + math.pi, h))):
            if a.r is not r and a.comes and abs(turn(a.h + math.pi, h)) < 0.6 and a.r.L > over + 0.4:
                return a.r, a.n + a.way * (over + 0.05), -a.way
        return r, n, way

    def turns(self):
        KIND = {'no_right_turn': 'noright', 'no_left_turn': 'noleft', 'no_u_turn': 'nouturn', 'no_straight_on': 'noahead', 'only_left_turn': 'onlyleft'}
        for what, far, via in self.data['turn']:
            h = math.atan2(far[1] - via[1], via[0] - far[0])
            for _, r, n in self.net.near(*far, 0.25):
                a = r.at(n)[2]
                if abs(math.sin(a - h)) > 0.5:
                    continue
                way = 1 if math.cos(a - h) > 0 else -1
                if way < 0 and r.way:
                    continue
                # where it meets the next street
                m = min((q for q, k in self.net.knots_of[r.i] if (q - n) * way > -0.1), key=lambda q: abs(q - n), default=n)
                x, z, _ = r.at(m)
                k = next((k for q, k in self.net.knots_of[r.i] if q == m), None)
                arm = k and next((a for a in k.arms if a.r is r and a.way == -way), None)
                q = self.before(k, arm, 0.06) if arm else n
                kind = KIND[what]
                old = next((s for s, _ in self.list if s[1] == r.i and s[3] == way and abs(s[2] - q) < 0.5 and s[0] in ('stop', 'yield')), None)
                if old:
                    if not old[5]:
                        old[5] = [kind]
                    elif kind not in old[5] and len(old[5]) < 2:
                        old[5].append(kind)
                else:
                    r, q, way = self.behind(r, q, way)
                    # (neither to the right nor back: two plates on one post)
                    pair = {'nouturn': 'noright', 'noright': 'nouturn'}.get(kind)
                    mate = next((s for s, _ in self.list if s[0] == pair and s[1] == r.i and s[3] == way and abs(s[2] - q) < 0.5 and not s[5]), None)
                    if mate:
                        mate[5] = [kind]
                    elif not self.there(r, q, way, 0.8, kind):
                        self.put(kind, r, q, way, 'm' if kind in ('nouturn', 'noright') and r.way == 2 else 'l', why='map')
                break

    # ---- how fast, how high
    def clear(self, r, n, way, back=0.12):
        """moved on along the way of the traffic until no other busy street joins there"""
        for _ in range(60):
            hit = False
            for m, k in self.net.knots_of[r.i]:
                wide = max((WIDTH[a.r.cls][0] / 2 for a in k.arms if a.r is not r), default=0)
                if abs(n - m) < wide + back:
                    n, hit = m + way * (wide + back + 0.01), True
            if not hit:
                return n
        return n

    def limits(self):
        spans = collections.defaultdict(list)
        for v, line in self.data['speed']:
            for a, b in zip(line, line[1:]):
                l = math.dist(a, b)
                h = math.atan2(a[1] - b[1], b[0] - a[0])
                for k in range(int(l / 0.25) + 1):
                    p = (a[0] + (b[0] - a[0]) * min(1, k * 0.25 / l), a[1] + (b[1] - a[1]) * min(1, k * 0.25 / l)) if l else a
                    q = next(((r, n) for _, r, n in self.net.near(*p, 0.12) if abs(math.sin(r.at(n)[2] - h)) < 0.4), None)
                    if q:
                        spans[q[0].i, v].append(q[1])
        for (i, v), ns in sorted(spans.items()):
            r = self.net.roads[i]
            ns.sort()
            parts = [[ns[0], ns[0]]]
            for n in ns:
                if n - parts[-1][1] > 0.9:
                    parts.append([n, n])
                parts[-1][1] = n
            for a, b in parts:
                if b - a < 1.6:
                    continue
                self.put('speed', r, self.clear(r, a + 0.1, 1), 1, more=v, why='map')
                if not r.way:
                    self.put('speed', r, self.clear(r, b - 0.1, -1), -1, more=v, why='map')
        for v, line in self.data['height']:
            for _, r, n in self.net.near(*line[0], 0.12):
                h = math.atan2(line[0][1] - line[1][1], line[1][0] - line[0][0])
                if math.cos(r.at(n)[2] - h) > 0.8 and not self.there(r, n, 1, 3, 'height'):
                    self.put('height', r, self.clear(r, n + 0.05, 1), 1, more=v, why='map')
                    break
        # the main streets of the town: 50, as on the photographs
        for r in self.net.roads:
            if r.cls != 'major' or r.L < 6:
                continue
            stops = sorted(n for n, k in self.net.knots_of[r.i] if self.lit(k.x, k.z))
            starts = [0.5] + [n for n, m in zip(stops, stops[1:] + [9e9]) if m - n > 1.5]
            for way in (1,) if r.way else (1, -1):
                last = -99
                for n in starts if way == 1 else starts[::-1]:
                    while 0 < n < r.L:
                        q = self.clear(r, n + way * 1.4, way)
                        if 0.6 < q < r.L - 0.6 and abs(q - last) > 9 and not self.there(r, q, way, 7, 'speed') and not self.net.up(r, q):
                            self.put('speed', r, q, way, more=50)
                            last = q
                        n += way * 14
                        if any(abs(n - m) < 7 for m in starts):
                            break

    # ---- zebra crossings where the map has them, and their signs
    def zebras(self):
        for x, z in self.data['crossing']:
            for _, r, n in self.net.near(x, z, 0.14):
                if not r.busy or any(i == r.i and abs(m - n) < 0.35 for i, m in self.crossings) or not 0.2 < n < r.L - 0.2 or self.net.up(r, n):
                    continue
                self.crossings.append((r.i, round(n, 2)))
                if self.lit(x, z, 1):
                    continue
                for way in (1,) if r.way else (1, -1):
                    if not self.there(r, n, way, 1.2, 'crossing'):
                        self.put('crossing', r, n - way * 0.09, way, 'm' if r.way == 2 and dice(r.i, n) < 0.35 else 'l', why='map')
        self.crossings.sort()

    # ---- junctions with lights
    def approaches(self):
        """as scene.js finds them: (junction, road, where it meets the middle, way, heading, half the width of what crosses)"""
        for x, z in self.lights:
            through = [(r, n) for d, r, n in self.net.near(x, z, 0.45) if r.busy and r.L > 0.5]
            for r, n in through:
                for way in (1,) if r.way else (1, -1):
                    if (n if way == 1 else r.L - n) < 0.3:
                        continue
                    h = r.at(n - way * 0.25)[2] + (0 if way == 1 else math.pi)
                    cross = max((WIDTH[o.cls][0] / 2 for o, m in through if o is not r and abs(math.sin(o.at(m)[2] - h)) > 0.5), default=0.1)
                    outs = [turn(h, o.at(m + w * 0.25)[2] + (0 if w == 1 else math.pi)) for o, m in through for w in ((1,) if o.way else (1, -1)) if (o.L - m if w == 1 else m) > 0.3 and not (o is r and w == -way)]
                    yield (x, z), r, n, way, h, cross, outs

    def signals(self):
        slip = lambda p: any(math.dist(p, q) < 1.6 for l in self.data['link'] for q in l)
        cx, cz = self.plan['cityCenter']
        for (x, z), r, n, way, h, cross, outs in self.approaches():
            at = n - way * (cross + 0.1)
            banned = any(s[1] == r.i and s[3] == way and abs(s[2] - at) < 1 and (s[0] == 'noleft' or isinstance(s[5], list) and 'noleft' in s[5]) for s, _ in self.list)
            if any(0.6 < t < 2.4 for t in outs) and not banned:
                narrow = r.cls == 'mid' and not r.way == 2 and math.dist((x, z), (cx, cz)) < 14
                self.put('waitleft' if narrow and dice(r.i, x, way) < 0.5 and not slip((x, z)) else 'freeleft', r, at, way, 'p')
            # the nose of the median on the far side
            if r.way == 2 and r.L - n > 1.5:
                self.put('keepleft', r, n + cross + 0.16, 1, 'm')
            # lights ahead
            far = 4 if r.cls == 'major' else 2.6
            q = self.clear(r, at - way * far, -way)
            if 0.8 < q < r.L - 0.8 and not any(math.dist(r.at(q + way * k * 0.5)[:2], l) < 1.2 for l in self.lights if l != (x, z) for k in range(-1, int(far * 2))) and not self.net.up(r, q) and (r.cls == 'major' or dice(r.i, x) < 0.7):
                self.put('lights' if r.cls == 'major' else 'lightsdiamond', r, q, way, 'm' if r.way == 2 and dice(z, r.i) < 0.4 else 'l')

    # ---- places to turn round on the divided roads
    def closed(self, a):
        """does the map forbid to turn into the opening there, coming along that road?"""
        x, z, h = a.r.at(a.n)
        return any(math.dist((x, z), via) < 0.3 and math.cos(math.atan2(far[1] - via[1], via[0] - far[0]) - h) > 0.5 for far, via in self.data['shut'])

    def turnings(self):
        for u in self.net.roads:
            ks = self.net.knots_of[u.i]
            if u.L > 1.3 or u.i in self.rings or len(ks) < 2:
                continue
            on = [[a for a in k.arms if a.r.way == 2 and a.way == 1 and a.r is not u and a.r.busy and a.r.L > 8] for k in (ks[0][1], ks[-1][1])]
            for p in on[0]:
                for q in on[1]:
                    if p.r is q.r or math.cos(p.h - q.h) > -0.8 or p.r.name != q.r.name or self.lit(ks[0][1].x, ks[0][1].z, 1.5):
                        continue
                    for a, leaves in ((p, True), (q, not u.way)):
                        if leaves and not self.closed(a) and not self.there(a.r, a.n, 1, 1.2, 'uturn', 'nouturn'):
                            self.put('uturn', a.r, a.n + 0.24, 1, 'm', why='map')

    # ---- what lies ahead: a railway, a bump, a school, a steep hill, a sharp bend
    def warnings(self):
        for i, l in enumerate(self.plan['rails']):
            for c, d in zip(l, l[1:]):
                for r in self.net.roads:
                    for k, (a, b) in enumerate(zip(r.pts, r.pts[1:])):
                        if max(a[0], b[0]) < min(c[0], d[0]) or min(a[0], b[0]) > max(c[0], d[0]) or max(a[1], b[1]) < min(c[1], d[1]) or min(a[1], b[1]) > max(c[1], d[1]):
                            continue
                        den = (b[0] - a[0]) * (d[1] - c[1]) - (b[1] - a[1]) * (d[0] - c[0])
                        if abs(den) < 1e-9:
                            continue
                        t = ((c[0] - a[0]) * (d[1] - c[1]) - (c[1] - a[1]) * (d[0] - c[0])) / den
                        u = ((c[0] - a[0]) * (b[1] - a[1]) - (c[1] - a[1]) * (b[0] - a[0])) / den
                        if not (0 <= t <= 1 and 0 <= u <= 1):
                            continue
                        n = r.at_[k] + t * math.dist(a, b)
                        x, z, _ = r.at(n)
                        if self.net.up(r, n) or any(math.dist((x, z), q['at']) < 3 for q in self.plan['noCrossing']):
                            continue
                        for way in (1,) if r.way else (1, -1):
                            q = self.clear(r, n - way * 1.5, -way)
                            if 0.1 < q < r.L - 0.1 and not self.there(r, q, way, 3, 'rail'):
                                self.put('rail', r, q, way, why='map')
        for x, z in self.data['hump']:
            for _, r, n in self.net.near(x, z, 0.12)[:1]:
                self.humps.append((r.i, round(n, 2)))
                for way in (1,) if r.way else (1, -1):
                    q = self.clear(r, n - way * 0.7, -way)
                    if 0.1 < q < r.L - 0.1:
                        self.put('hump', r, q, way, why='map')
        for x, z in self.data['round']:
            for d, r, n in self.net.near(x, z, 0.2):
                for way in (1, -1):
                    if (n if way == 1 else r.L - n) > 0.6 and not (r.way and way == -1):
                        self.put('round', r, n - way * (WIDTH[r.cls][0] / 2 + 0.12), way, why='map')
        spots = [('school', p['at'], p['name']) for p in self.plan['places'] if p['cat'] == 'school' and 'มหาวิทยาลัย' not in p['name']]
        spots += [('school' if l['kind'] == 'school' else 'nohorn', l['at'], l['name']) for l in self.plan['landmarks'] if l['kind'] in ('school', 'hospital')]
        spots += [('nohorn', p['at'], p['name']) for p in self.plan['places'] if p['cat'] == 'hospital']
        for kind, at, _ in spots:
            near = [(d - (0.5 if r.busy else 0), r, n) for d, r, n in (q for e in ((0, 0), (0.7, 0), (-0.7, 0), (0, 0.7), (0, -0.7)) for q in self.net.near(at[0] + e[0], at[1] + e[1], 1.6)) if r.L > 1.6 and (r.busy or r.name) and r.i not in self.rings]
            near = [(math.dist(at, r.at(n)[:2]) - (0.5 if r.busy else 0), r, n) for _, r, n in near]
            if not near:
                continue
            _, r, n = min(near, key=lambda q: q[0])
            for way in (1,) if r.way else (1, -1):
                q = self.clear(r, n - way * 0.8, -way)
                if 0.15 < q < r.L - 0.15 and not self.there(r, q, way, 2.5, kind):
                    self.put(kind, r, q, way)
        self.hills()

    def ground(self, x, z):
        t = self.plan['terrain']
        w, d = self.plan['size']
        u, v = (x + w / 2) / t['step'], (z + d / 2) / t['step']
        i, j = max(0, min(t['cols'] - 2, int(u))), max(0, min(t['rows'] - 2, int(v)))
        a, b = u - i, v - j
        at = lambda i, j: (t['metres'][j * t['cols'] + i] - t['base']) / t['metresPerUnit']
        return max(0, (at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b)

    def hills(self):
        for r in self.net.roads:
            if not (r.busy or r.name) or r.L < 3 or r.i in self.rings:
                continue
            ups = [self.ground(*r.at(n * 0.5)[:2]) for n in range(int(r.L * 2) + 1)]
            # steep: more than 11 in 100 over 100 m and more
            steep = [0] * len(ups)
            for k in range(len(ups) - 5):
                s = (ups[k + 5] - ups[k]) / 2.5
                if abs(s) > 0.11:
                    for m in range(k, k + 6):
                        steep[m] = steep[m] or (1 if s > 0 else -1)
            k = 0
            while k < len(steep):
                m = k
                while m < len(steep) and steep[m] == steep[k]:
                    m += 1
                if steep[k]:
                    self.put('up' if steep[k] > 0 else 'down', r, self.clear(r, k * 0.5 - 0.2, -1), 1)
                    if not r.way:
                        self.put('down' if steep[k] > 0 else 'up', r, self.clear(r, m * 0.5 - 0.3, 1), -1)
                k = m
            # a sharp bend: more than 60 degrees within 35 m, where the road simply goes on
            if r.L < 7 or not r.busy:
                continue
            n = 1.2
            while n < r.L - 1.2:
                by = turn(r.at(n - 0.42)[2], r.at(n + 0.42)[2])
                if abs(by) > 1.05 and not any(abs(m - n) < 1 and any(a.r is not r and a.r.rank >= r.rank for a in k.arms) for m, k in self.net.knots_of[r.i]):
                    self.put('bendleft' if by > 0 else 'bendright', r, self.clear(r, n - 1.1, -1), 1)
                    if not r.way:
                        self.put('bendright' if by > 0 else 'bendleft', r, self.clear(r, n + 1.1, 1), -1)
                    n += 2.5
                n += 0.1

    # ---- along the streets: no parking, slow ones on the left, the number of the highway, sois without a way out
    def along(self):
        cx, cz = self.plan['cityCenter']
        for r in self.net.roads:
            if r.i in self.rings:
                continue
            if not r.busy:
                ks = self.net.knots_of[r.i]
                if not r.name or not 1.3 < r.L < 14 or r.way or not ks:
                    continue
                for n, k, way in ((ks[0][0], ks[0][1], 1), (ks[-1][0], ks[-1][1], -1)):
                    end = r.L if way == 1 else 0
                    # (the far end alone, and no way out on the way there)
                    if (n if way == 1 else r.L - n) > 0.12 or len(ks) > 1 or not any(a.r.busy for a in k.arms if a.r is not r) or self.net.near(*r.at(end)[:2], 0.35)[1:]:
                        continue
                    wide = max(WIDTH[a.r.cls][0] / 2 for a in k.arms if a.r is not r)
                    if dice(r.i, 3) < 0.6:
                        self.put('deadend', r, n + way * (wide + 0.12), way)
                continue
            x, z, _ = r.at(r.L / 2)
            if r.way == 2 and r.cls == 'major' and r.L > 12:
                n = 4 + 8 * dice(r.i)
                while n < r.L - 3:
                    if not self.there(r, self.clear(r, n, 1), 1, 1.2) and not self.net.up(r, n):
                        self.put('slowleft', r, self.clear(r, n, 1), 1)
                    n += 17 + 9 * dice(r.i, n)
            for n, k in self.net.knots_of[r.i]:
                if math.dist((k.x, k.z), (cx, cz)) > 17 or not any(a.r.busy and a.r is not r for a in k.arms):
                    continue
                for way in (1,) if r.way else (1, -1):
                    if (r.L - n if way == 1 else n) < 1.2 or dice(r.i, round(n, 1), way, 'p') > 0.36:
                        continue
                    wide = max(WIDTH[a.r.cls][0] / 2 for a in k.arms if a.r is not r)
                    q = self.clear(r, n + way * (wide + 0.5), way)
                    if 0.2 < q < r.L - 0.2 and not self.there(r, q, way, 2.6, 'nopark', 'nostop') and not self.lit(k.x, k.z, 0.4):
                        self.put('nostop' if dice(q, r.i) < 0.2 else 'nopark', r, q, way, more=int(3 * dice(r.i, q)))
        ways = collections.defaultdict(list)
        for ref, line in self.data['ref']:
            for p in line:
                for d, r, n in self.net.near(*p, 0.1)[:1]:
                    if r.cls == 'major' and r.L > 6:
                        ways[r.i, ref].append(n)
        for (i, ref), ns in sorted(ways.items()):
            r = self.net.roads[i]
            if max(ns) - min(ns) < 3:
                continue
            for way in (1,) if r.way else (1, -1):
                n = (min(ns) if way == 1 else max(ns)) + way * 1.2
                while min(ns) < n < max(ns):
                    q = self.clear(r, n, way)
                    if not self.net.up(r, q) and not self.there(r, q, way, 0.8):
                        self.put('route', r, q, way, more=int(ref), why='map')
                    n += way * 21

    # ---- signs that show the way: the arrows follow the shortest way along the streets of the plan
    def routes(self):
        net = self.net
        no = {id(k): i for i, k in enumerate(net.knots)}
        self.no = no
        # from knot to knot, against the traffic, so that one search finds the way from everywhere to one place
        back = collections.defaultdict(list)
        self.steps = collections.defaultdict(list)
        COST = {'major': 1, 'mid': 1.15, 'minor': 1.9}
        for r in net.roads:
            ks = net.knots_of[r.i]
            for (n, k), (m, q) in zip(ks, ks[1:]):
                a, b, l = no[id(k)], no[id(q)], m - n
                back[b].append((a, l * COST[r.cls]))
                self.steps[a].append((b, l, r, 1, n, m))
                if not r.way:
                    back[a].append((b, l * COST[r.cls]))
                    self.steps[b].append((a, l, r, -1, m, n))
        self.back = back

    def field(self, x, z):
        """how far it is from every knot to a place"""
        import heapq
        near = sorted((math.dist((k.x, k.z), (x, z)), i) for i, k in enumerate(self.net.knots) if any(a.r.busy for a in k.arms))[:3]
        cost = {i: d * 1.5 for d, i in near if d < near[0][0] + 0.8}
        heap = [(d, i) for i, d in cost.items()]
        heapq.heapify(heap)
        while heap:
            d, i = heapq.heappop(heap)
            if d > cost[i]:
                continue
            for j, l in self.back[i]:
                if d + l < cost.get(j, 9e9):
                    cost[j] = d + l
                    heapq.heappush(heap, (d + l, j))
        return cost

    def way(self, cost, r, n, way):
        """from a place on a road, driving on: [(x, z)] of the way there, its length"""
        ks = [q for q in self.net.knots_of[r.i] if (q[0] - n) * way > 0.05]
        if not ks:
            return None
        m, k = min(ks, key=lambda q: abs(q[0] - n))
        i, l, trace, last = self.no[id(k)], abs(m - n), [r.at(n)[:2], r.at(m)[:2]], (r, way)
        for _ in range(4000):
            if i not in cost:
                return None
            nexts = [(cost.get(j, 9e9) + s * {'major': 1, 'mid': 1.15, 'minor': 1.9}[q.cls] + (0.6 if q is last[0] and w != last[1] else 0), j, s, q, w, a, b) for j, s, q, w, a, b in self.steps[i]]
            if not nexts:
                return trace, l
            c, j, s, q, w, a, b = min(nexts, key=lambda t: (t[0], t[1]))
            if cost[i] <= min(cost.values()) + 0.9 and c >= cost[i] + 1e-6 or cost[i] == 0:
                return trace, l
            k = max(1, int(s / 0.15))
            trace += [q.at(a + (b - a) * e / k)[:2] for e in range(1, k + 1)]
            l += s
            if cost.get(j, 9e9) >= cost[i]:
                return trace, l
            i, last = j, (q, w)
        return None

    def guides(self):
        self.routes()
        cx, cz = self.plan['cityCenter']
        at = {l['kind']: l['at'] for l in self.plan['landmarks']}
        # where, its two names, how much it counts, how far away it is still named, and whether highways name it
        GOALS = [
            ('station', at['station'], 'สถานีรถไฟ', 'Railway Station', 9, 45, 0),
            ('bus', at['bus'], 'สถานีขนส่ง', 'Bus Station', 8, 60, 0),
            ('hospital', at['hospital'], 'โรงพยาบาลหาดใหญ่', 'Hat Yai Hospital', 8, 34, 0),
            ('psu', (13.49, 25.27), 'มหาวิทยาลัยสงขลานครินทร์', 'Prince of Songkla University', 8, 60, 0),
            ('hall', (37.42, 41.07), 'ศูนย์ประชุมนานาชาติ', 'Convention Center', 6, 60, 0),
            ('kimyong', at['market'], 'ตลาดกิมหยง', 'Kim Yong Market', 6, 22, 0),
            ('park', (32.9, -61.0), 'สวนสาธารณะหาดใหญ่', 'Hat Yai Municipal Park', 7, 70, 0),
            ('reclining', at['reclining'], 'วัดหาดใหญ่ใน', 'Wat Hat Yai Nai', 5, 40, 0),
            ('stadium', at['stadium'], 'สนามกีฬาจิระนคร', 'Jiranakorn Stadium', 5, 24, 0),
            ('floating', at['floating'], 'ตลาดน้ำคลองแห', 'Khlong Hae Floating Market', 6, 60, 0),
            ('city', (-46.6, 6.9), 'เทศบาลนครหาดใหญ่', 'Hat Yai City Hall', 5, 18, 0),
            ('district', (-88.2, 42.4), 'ที่ว่าการอำเภอหาดใหญ่', 'Hat Yai District Office', 4, 30, 0),
            ('clock', at['clocktower'], 'หอนาฬิกา', 'Clock Tower', 3, 14, 0),
            ('songkhla', (37.4, -81.4), 'สงขลา', 'Songkhla', 7, 999, 1),
            ('sadao', (-21.3, 81.4), 'สะเดา', 'Sadao', 7, 999, 1),
            ('pattani', (-21.3, 81.4), 'ปัตตานี', 'Pattani', 5, 999, 1),
            ('phatthalung', (-105.4, 48.5), 'พัทลุง', 'Phatthalung', 6, 999, 1),
            ('airport', (-105.4, 48.5), 'สนามบินหาดใหญ่', 'Hat Yai Airport', 7, 999, 1),
        ]
        fields = {g[0]: self.field(*g[1]) for g in GOALS}
        done = []
        for (x, z), r, n, way, h, cross, outs in self.approaches():
            # one for each way in: not for the short pieces inside the junction
            if (n if way == 1 else r.L - n) < 3 or r.i in self.rings:
                continue
            sort = 'green' if r.cls == 'major' and math.dist((x, z), (cx, cz)) > 26 else 'blue'
            q = self.clear(r, n - way * (cross + (2.1 if sort == 'green' else 1.35)), -way, 0.2)
            if not 0.6 < q < r.L - 0.6 or self.net.up(r, q) or any(self.lit(*r.at(q + way * k * 0.3)[:2], 1) and math.dist(r.at(q + way * k * 0.3)[:2], (x, z)) > 1.25 for k in range(1, 7)):
                continue
            if any(math.dist(r.at(q)[:2], p) < 1.5 and math.cos(h - g) > 0.8 for p, g in done):
                continue
            rows = []
            for name, to, thai, english, weight, reach, off in GOALS:
                t = self.way(fields[name], r, q, way)
                if not t:
                    continue
                trace, l = t
                if l > reach * 1.6 or l < 2.2:
                    continue
                # which way it leaves the junction
                k = next((k for k, p in enumerate(trace) if math.dist(p, (x, z)) < 0.9), None)
                if k is None:
                    continue
                e = next((e for e in range(k, len(trace)) if math.dist(trace[e], (x, z)) > 1.3), None)
                if e is None:
                    continue
                a, b = trace[e], trace[min(len(trace) - 1, e + 2)]
                o = turn(h, math.atan2(z - a[1], a[0] - x))
                arrow = 'u' if abs(o) < 0.7 else 'l' if 0 < o < 2.45 else 'r' if -2.45 < o < 0 else 'b'
                rows.append((weight * (1.25 if off and sort == 'green' else 0.8 if off else 1) - 6 * l / (reach if reach < 999 else 160), arrow, thai, english, l, off, name))
            rows.sort(reverse=True)
            pick = []
            # the best for every way out, then the best of the rest
            for arrow in 'ulr':
                best = next((q for q in rows if q[1] == arrow and q[0] > 0), None)
                if best:
                    pick.append(best)
            for w in rows:
                if len(pick) >= 3 or w[0] < 2.5:
                    break
                if w not in pick and w[1] != 'b':
                    pick.append(w)
            if len(pick) < 2:
                continue
            # (as on the real ones: straight on at the top, or whatever stays on this street)
            pick = sorted(pick[:3], key=lambda w: 'lur'.index(w[1]) if sort == 'blue' else 'ulr'.index(w[1]))
            far = sort == 'green'
            more = [[w[1], w[2], w[3], f'{w[4] / UNITS_PER_KM:.1f} กม.' if far and not w[5] and w[4] > 12 else ''] for w in pick]
            self.put(sort, r, q, way, more=more)
            done.append((r.at(q)[:2], h))

    # ---- what the photographs show (KartaView, sequence 1525017, 18 June 2019, CC BY-SA 4.0): the place in the plan, the
    # way the traffic goes that it is meant for, and the sign
    def photos(self):
        STATION, HALL, BUS, PSU = ['สถานีรถไฟ', 'Railway Station'], ['ศูนย์ประชุมนานาชาติ', 'Convention Center'], ['สถานีขนส่ง', 'Bus Station'], ['มหาวิทยาลัยสงขลานครินทร์', 'Prince of Songkla University']
        E, S = 0, 1  # east along Si Phuwanat, south along Kanchanawanit
        SEEN = [
            (-52.1, 53.4, E, 'l', 'blue', [['l', *STATION, ''], ['u', *HALL, ''], ['u', *BUS, '']]),
            (-48.8, 53.2, E, 'l', 'nopark', 1),
            (-16.85, 52.45, E, 'm', 'speed', 50),
            (-16.1, 52.35, E, 'p', 'freeleft', None),
            (-13.3, 52.1, E, 'm', 'crossing', None),
            (-5.6, 51.0, E, 'm', 'blue', [['r', *BUS, '1.4 กม.'], ['l', *PSU, '1.6 กม.'], ['l', *HALL, '2.0 กม.']]),
            (-4.2, 51.4, S, 'm', 'keepleft', None),
            (-6.9, 55.9, S, 'm', 'lights', None),
            (-7.7, 57.3, S, 'l', 'speed', 50),
            (-11.4, 64.1, S, 'l', 'green', [['r', *BUS, '650 ม.'], ['u', 'อ.สะเดา, ปาดังเบซาร์', 'Sadao, Padang Besar', ''], ['u', 'ปัตตานี, ยะลา, นราธิวาส', 'Pattani, Yala, Narathiwat', '']]),
            (-11.4, 64.0, S, 'm', 'blue', [['r', *BUS, '0.65 กม.'], ['u', 'อ.สะเดา', 'Sadao', '42 กม.'], ['b', 'สำนักงานประกันสังคม', 'Social Security Office', '0.15 กม.']]),
        ]
        for x, z, go, side, kind, more in SEEN:
            h = 0 if go == E else math.radians(240)
            for d, r, n in self.net.near(x, z, 0.7):
                a = r.at(n)[2]
                if r.cls != 'major' or not r.way or math.cos(a - h) < 0.5:
                    continue
                # what the rules had put there gives way to it
                self.list = [(s, w) for s, w in self.list if not (s[1] == r.i and w == 'rule' and abs(s[2] - n) < {'blue': 4, 'green': 4, 'speed': 7, 'lights': 5, 'freeleft': 1.5, 'keepleft': 1, 'crossing': 1.5, 'nopark': 3}[kind] and (s[0] == kind or kind in ('blue', 'green') and s[0] in ('blue', 'green')))]
                self.put(kind, r, n, 1, side, more, why='photo')
                break
            else:
                print('no street for the sign of the photograph at', x, z)

    def all(self):
        self.humps = []
        self.waits()
        self.oneways()
        self.turns()
        self.limits()
        self.zebras()
        self.signals()
        self.turnings()
        self.warnings()
        self.along()
        self.guides()
        self.photos()
        self.list.sort(key=lambda q: (q[0][1], q[0][3], q[0][2]))
        return {'signs': [s for s, _ in self.list], 'crossings': [list(c) for c in self.crossings], 'humps': [list(c) for c in self.humps]}


def main(src, dst):
    plan = json.load(open(src, encoding='utf-8'))
    data = json.load(open(os.path.join(HERE, 'hatyai-traffic.json'), encoding='utf-8'))
    s = Signs(plan, data)
    plan['traffic'] = s.all()
    with open(dst, 'w', encoding='utf-8') as f:
        json.dump(plan, f, ensure_ascii=False, separators=(',', ':'))
    n = collections.Counter((k[0], w) for k, w in s.list)
    print(len(s.list), 'signs:', {w: sum(c for (_, q), c in n.items() if q == w) for w in ('map', 'photo', 'rule')})
    for kind in sorted({k for k, _ in n}):
        print(f'  {kind:14}', *(f'{w} {n[kind, w]}' for w in ('map', 'photo', 'rule') if n[kind, w]))
    print(len(plan['traffic']['crossings']), 'zebra crossings')
    return s


if __name__ == '__main__':
    if sys.argv[1] == '--query':
        print(QUERY)
    elif sys.argv[1] == '--extract':
        data = extract(*(json.load(open(f, encoding='utf-8'))['elements'] for f in sys.argv[2:4]))
        with open(os.path.join(HERE, 'hatyai-traffic.json'), 'w', encoding='utf-8') as f:
            json.dump(data, f, ensure_ascii=False, separators=(',', ':'))
        print({k: len(v) for k, v in data.items()})
    else:
        main(*sys.argv[1:3])
