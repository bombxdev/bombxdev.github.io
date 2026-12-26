// ---- where the streets lead ----
// The plan draws every street in pieces. A piece ends where the next one begins, at a junction or at the edge of the
// map: such a place is a knot. A knot knows the streets that end there and those that only pass through, and from that
// come the ways a driver can take at the end of a lane, or into a side street half way along: straight on, left, right,
// and back again where there is nothing else. A way (K) knows how far along the lane the turn begins (at), how fast to
// take it (v), where to wait (gate) and whose lanes it crosses. All of that is worked out when the first car comes by.
// Distances along a way are those of the car's nose along its lane, counted on past the turn.
const knots = [],
  lanesOf = new Map(),
  STEP_K = 0.02, // between the points of a way
  LEAD_IN = 0.56 // how long before the turn a way begins
const wrapped = (a) => atan2(sin(a), cos(a)),
  STRAIGHT = 0.45 // less of a bend than this is no turn
if (REAL) {
  lanes.forEach((ln, i) => {
    Object.assign(ln, { id: i, knots: [], starts: null, p: 0 })
    if (!lanesOf.has(ln.ri)) lanesOf.set(ln.ri, [])
    lanesOf.get(ln.ri).push(ln)
  })
  // the pieces of the busier streets by where they are
  const cells = new Map(),
    level = (ri, n) => lift[ri](clamp(n, 0, roads[ri].length))
  for (const p of streets) {
    if (!busy(p.ri)) continue
    const x1 = p.x + p.l * p.c,
      z1 = p.z - p.l * p.s
    for (let i = Math.floor(min(p.x, x1) - 0.15); i <= Math.floor(max(p.x, x1) + 0.15); i++)
      for (let j = Math.floor(min(p.z, z1) - 0.15); j <= Math.floor(max(p.z, z1) + 0.15); j++) {
        const k = cellKey(i, j)
        if (!cells.has(k)) cells.set(k, [])
        cells.get(k).push(p)
      }
  }
  const partsAt = (x, z) => cells.get(cellKey(Math.floor(x), Math.floor(z))) || []
  // both ends of every piece; those that meet are one knot, and so are the two ends of a very short piece
  const ends = [],
    top = (e) => {
      while (e.up !== e) e = e.up = e.up.up
      return e
    },
    tie = (a, b) => (top(a).up = top(b))
  for (const [ri, road] of roads.entries()) {
    if (!busy(ri) || road.length < 0.01) continue
    const pair = [0, road.length].map((n) => {
      const [x, z] = road.at(n),
        e = { ri, n, x, z }
      e.up = e
      ends.push(e)
      return e
    })
    if (!lanesOf.has(ri)) tie(...pair)
  }
  const endOf = (ri, n) => ends.find((e) => e.ri === ri && (n < roads[ri].length / 2 ? e.n === 0 : e.n > 0))
  const byX = [...ends].sort((a, b) => a.x - b.x)
  for (let i = 0; i < byX.length; i++)
    for (let j = i + 1; j < byX.length && byX[j].x - byX[i].x < 0.12; j++)
      if (hypot(byX[i].x - byX[j].x, byX[i].z - byX[j].z) < 0.12 && Math.abs(level(byX[i].ri, byX[i].n) - level(byX[j].ri, byX[j].n)) < 0.05) tie(byX[i], byX[j])
  // a piece that ends on another street: somewhere along it, or (almost) where that one ends too
  const touches = []
  for (const e of ends)
    for (const p of partsAt(e.x, e.z)) {
      const dx = e.x - p.x,
        dz = e.z - p.z,
        u = clamp(dx * p.c - dz * p.s, 0, p.l),
        n = p.start + u,
        L = roads[p.ri].length
      if (hypot(dx - p.c * u, dz + p.s * u) > 0.12 || Math.abs(level(p.ri, n) - level(e.ri, e.n)) > 0.05) continue
      if (p.ri === e.ri) {
        // (a street may come back to itself)
        if (min(n, L - n) > 0.6) touches.push([e, p.ri, n])
        continue
      }
      if (min(n, L - n) < 0.3 || !lanesOf.has(p.ri)) tie(e, endOf(p.ri, n))
      else touches.push([e, p.ri, n])
    }
  const groups = new Map()
  const knotOf = (e) => {
    const t = top(e)
    if (!groups.has(t)) {
      const k = { x: 0, z: 0, y: level(e.ri, e.n), members: [], on: [], cl: null, lanes: [] }
      groups.set(t, k)
      knots.push(k)
    }
    return groups.get(t)
  }
  const count = new Map()
  for (const e of ends) {
    const k = knotOf(e),
      n = (count.get(k) || 0) + 1
    count.set(k, n)
    k.x += (e.x - k.x) / n
    k.z += (e.z - k.z) / n
    if (lanesOf.has(e.ri)) k.members.push({ ri: e.ri, n: e.n, end: true })
  }
  const through = (k, ri, n) => k.members.some((m) => m.ri === ri && Math.abs(m.n - n) < 0.6) || k.members.push({ ri, n, end: false })
  for (const [e, ri, n] of touches) if (lanesOf.has(ri)) through(knotOf(e), ri, n)
  // two streets that cross without either of them ending
  for (const list of cells.values())
    for (let i = 0; i < list.length; i++)
      for (let j = i + 1; j < list.length; j++) {
        const p = list[i],
          q = list[j]
        if (p.ri === q.ri || !lanesOf.has(p.ri) || !lanesOf.has(q.ri)) continue
        const den = -p.c * q.s + p.s * q.c
        if (Math.abs(den) < 0.3) continue
        const dx = q.x - p.x,
          dz = q.z - p.z,
          t = (-dx * q.s - dz * q.c) / den,
          u = (-dx * p.s - dz * p.c) / den
        if (t < 0 || t > p.l || u < 0 || u > q.l) continue
        const n = p.start + t,
          m = q.start + u
        if (min(n, roads[p.ri].length - n) < 0.3 || min(m, roads[q.ri].length - m) < 0.3 || Math.abs(level(p.ri, n) - level(q.ri, m)) > 0.05) continue
        const x = p.x + t * p.c,
          z = p.z - t * p.s,
          y = level(p.ri, n)
        // (not one on the bridge above, or on the street below it)
        let k = knots.find((k) => hypot(k.x - x, k.z - z) < 0.3 && Math.abs(k.y - y) < 0.05)
        if (!k) knots.push((k = { x, z, y, members: [], on: [], cl: null, lanes: [] }))
        through(k, p.ri, n)
        through(k, q.ri, m)
      }
  for (const k of knots) {
    // are there lights?
    k.cl = junctions.find((cl) => hypot(cl.x - k.x, cl.z - k.z) < 0.55 && k.members.some((m) => stopsOf.get(m.ri)?.some((s) => s.cl === cl))) || null
    // two pieces of one street and nothing else: nobody to give way to
    k.simple = k.members.length < 3 && k.members.every((m) => m.end)
    for (const m of k.members)
      for (const ln of lanesOf.get(m.ri)) {
        const d = ln.dir > 0 ? m.n : ln.L - m.n,
          comes = d > 0.05,
          t = { k, d, end: m.end && comes, start: m.end && !comes, ln }
        k.lanes.push(t)
        if (comes) ln.knots.push(t)
        else ln.starts = t
      }
  }
  for (const ln of lanes) ln.knots.sort((a, b) => a.d - b.d)
}
// (a short bit of a bigger street among nothing but alleys: nobody gets there)
for (const ln of lanes) if (REAL && ln.L < 3 && ln.starts && [ln.starts, ln.knots.at(-1)].every((t) => t && t.k.lanes.every((o) => o.ln.road === ln.road))) ln.dead = true
// the streets that run off the edge of the map: who drives out there comes back in on one of them, a little later
const rim = lanes.filter((ln) => {
    const [x, z] = REAL ? ln.road.at(ln.dir > 0 ? 0 : ln.L) : [0, 0]
    if (REAL && ln.knots.at(-1)?.end) {
      const [u, w] = ln.road.at(ln.dir > 0 ? ln.L : 0)
      ln.knots.at(-1).rim = Math.abs(u) > W / 2 - 1 || Math.abs(w) > D / 2 - 1
    }
    return Math.abs(x) > W / 2 - 1 || Math.abs(z) > D / 2 - 1
  }),
  away = []
function goOut(c, time) {
  // (one of the extra cars around you has done its part: see traffic.js)
  if (extras.has(c)) return dismiss(c)
  const of = rim.filter((ln) => ln.thin === c.ln.thin && !ln.dead)
  if (!of.length) return
  forget(c)
  c.ln.cars.splice(c.ln.cars.indexOf(c), 1)
  c.car.visible = false
  c.leaves = null
  // (the emptiest of a few)
  let to = null
  for (let i = 0; i < 4; i++) {
    const ln = of[Math.floor(Math.random() * of.length)]
    if (!to || fullness(ln) < fullness(to)) to = ln
  }
  away.push({ c, to, t: time + 1 + 3 * Math.random() })
}
let asked = 0
function comeIn(time) {
  // (a few of them each time)
  for (let k = min(3, away.length); k > 0; k--) {
    const i = (asked = (asked + 1) % away.length),
      { c, to, t } = away[i],
      last = to.cars.at(-1)
    // (not before your eyes)
    if (time < t || (last && last.d - last.long < 4 * c.long + 0.1) || inSight(...to.road.at(to.dir > 0 ? 0 : to.L))) {
      if (time > t + 20) away[i] = { c, to: rim.find((ln) => ln.thin === to.thin && !ln.dead && Math.random() < 0.1) || to, t: time }
      continue
    }
    away.splice(i, 1)
    Object.assign(c, { ln: to, d: 0, s: to.home(0, c.wide), v: c.pace * 0.7, turn: 0, pass: 0, held: 0, stuck: 0, shut: null, lastH: undefined, prev: null, then: time, every: 1 })
    c.car.lean = c.car.tip = c.car.steer = 0
    to.cars.push(c)
    placeCar(c)
  }
}
// would you see it if a car were not there any more, or suddenly there?
const inSight = (x, z) => (drive && focus ? hypot(x - focus[0], z - focus[1]) < 7 : view.zoom > 5 && Math.abs(x - view.x) < 110 / view.zoom && Math.abs(z - view.z) < 110 / view.zoom)
// nobody stands for ever: the first of a queue that has not moved for a long time is taken away where you do not see it
function towAway(c, time) {
  if (c.fore && c.fore.stuck > 9 && c.fore.d - c.d < c.fore.long + c.long + 0.2) return false
  const { x, z } = c.car.o.position
  if (inSight(x, z)) return false
  goOut(c, time)
  return true
}
// a point of the line a lane's cars drive along: [x, z, the way they point there]; it goes on straight past the ends
const lineAt = (ln, d) => spot(ln, d, ln.home(d, ln.thin ? 0.0122 : 0.032), false, [0, 0, 0])
// a point as seen from a lane: how far along it, how far right of the middle of the road
function fix(ln, x, z, about, close = false) {
  const { road, dir, L } = ln,
    n0 = dir > 0 ? about : L - about,
    [n, off] = locate(road, x, z, n0 - 0.9, n0 + 0.9)
  let d = dir > 0 ? n : L - n,
    s = clamp(dir * off, -0.4, 0.4)
  // (past the ends, and on the outside of a bend, that is not quite it yet)
  for (let i = 0; i < 4; i++) {
    const [u, w, way] = spot(ln, d, s, close, THERE),
      ex = x - u,
      ez = z - w
    if (ex * ex + ez * ez < 1e-9) break
    d += ex * cos(way) - ez * sin(way)
    s += ex * sin(way) + ez * cos(way)
  }
  return [d, s]
}
const THERE = [0, 0, 0]
const carLanes = (ln) => ln.mates.reduce((n, m) => n + !m.thin, 0),
  // of two lanes next to each other: the left one (-1) or the right one (1)
  sideOf = (ln) => (ln.thin || carLanes(ln) < 2 ? 0 : ln.dir * ln.side),
  // how sharply a car turns: see steer (motion.js)
  bendOf = (v) => 6 + 9 * (1 - min(1, v / 0.18))

// the ways out of a lane at one of its knots
function waysOf(t) {
  if (t.ways) return t.ways
  const { k, ln, end } = t,
    all = [],
    sharp = []
  t.ways = []
  for (const o of k.lanes) {
    const to = o.ln
    if (to.dead || to.thin !== ln.thin || to.L - o.d < 0.3 || (to === ln && (!end || o === t))) continue
    // (streets that only cross go straight on; nobody turns round here)
    if (!end && (!o.start || to.road === ln.road)) continue
    if (to.road === ln.road && to.dir !== ln.dir) continue
    const K = connect(t, to, o.d)
    ;(Math.abs(K.turn) < 2.45 ? all : sharp).push(K)
  }
  const from = sideOf(ln)
  let ways = all.filter((K) => {
    const to = sideOf(K.to),
      want = from || (K.turn > STRAIGHT ? -1 : K.turn < -STRAIGHT ? 1 : 0)
    return !to || !want || to === want
  })
  if (from) {
    // of two lanes the left one turns left and the right one right, unless that leaves a lane nowhere to go
    const fit = ways.filter((K) => (from < 0 ? K.turn > -STRAIGHT : K.turn < STRAIGHT))
    if (fit.length || !end) ways = fit
  }
  // the motorcycles at the edge turn right only where everybody has to
  if (ln.thin && !end) ways = ways.filter((K) => K.turn > 0)
  if (!ways.length && end) ways = sharp.length && lanesOf.get(ln.ri).every((o) => o.dir === ln.dir) ? sharp : lastResort(t)
  // streets that cross without lights: the lesser one waits for a gap
  if (!end && !k.cl && k.lanes.some((o) => o.ln.road !== ln.road && !o.start && !o.end && rankOf(o) > rankOf(t))) {
    const K = connect(t, ln, t.d)
    if (K.gate !== null) t.pass = K
  }
  t.ways = ways
  return ways
}
// a lane that leads nowhere: into the street beside it if one runs on there; or else, at the edge of the map and at the
// end of a street, round and back on the other side of the road or on its twin
function lastResort(t) {
  const { ln } = t,
    [x, z, h] = lineAt(ln, ln.L),
    y = ln.up(ln.dir > 0 ? ln.L : 0) // (nor is a bridge overhead any way on)
  let best = null,
    near = 0.65
  for (const p of gridOf(streets).get(cellKey(Math.floor(x / CELL), Math.floor(z / CELL))) || []) {
    if (p.ri === ln.ri || !lanesOf.has(p.ri)) continue
    const dx = x - p.x,
      dz = z - p.z,
      n = p.start + clamp(dx * p.c - dz * p.s, 0, p.l)
    for (const o of lanesOf.get(p.ri)) {
      const d = o.dir > 0 ? n : o.L - n
      if (o.dead || o.thin !== ln.thin || o.L - d < 0.6 || Math.abs(o.up(n) - y) > 0.05) continue
      const [u, w, a] = lineAt(o, d),
        off = hypot(u - x, w - z)
      if (off < near && Math.abs(wrapped(a - h)) < 1.1) [best, near] = [[o, d], off]
    }
  }
  if (best) return [connect(t, ...best)]
  near = 1.6
  for (const o of lanes) {
    if (o === ln || o.dead || o.thin !== ln.thin || o.L < 0.5 || Math.abs(o.up(o.dir > 0 ? 0 : o.L) - y) > 0.05) continue
    const [u, w] = lineAt(o, 0),
      off = o.road === ln.road && o.dir !== ln.dir ? 0 : hypot(u - x, w - z)
    if (off < near && cos(lineAt(o, 0.1)[2] - h) < 0) [best, near] = [o, off]
  }
  return best ? [connect(t, best, 0, true)] : []
}
// who goes first at a knot: those in a roundabout, then the greater street, then the one that goes straight on
function rankOf(t) {
  return (t.rank ??= (isRing(t.ln.ri) ? 400 : 0) + (town.roadClass[t.ln.ri] === 'major' ? 100 : 0) + (t.end ? (straightOn(t) ? 40 : 0) : 60) + min(39, Math.round(t.ln.L)) * 0.5 + t.ln.ri * 1e-4)
}
// (without working out its ways: does another street go on from here more or less in the same direction?)
function straightOn(t) {
  const h = lineAt(t.ln, max(0.01, t.d - 0.12))[2]
  return t.k.lanes.some((o) => o.ln.road !== t.ln.road && !o.end && o.ln.L - o.d > 0.3 && Math.abs(wrapped(lineAt(o.ln, o.d + 0.12)[2] - h)) < STRAIGHT)
}
// a slip road may run so close beside the street it comes to that two cars have no room there side by side. How long
// before the turn does that begin?
function leadIn({ k, ln, d }, at) {
  let lead = LEAD_IN
  for (const o of k.lanes) {
    const X = o.ln
    if (X.road === ln.road || o.start) continue
    const reach = (ln.thin ? 0.0122 : 0.033) + (X.thin ? 0.0122 : 0.033) + 0.02
    for (let b = lead; b < 1.5 && at - b > 0.06; b += 0.04) {
      const about = o.d - (d - at + b)
      if (about < 0) break
      const [x, z, h] = lineAt(ln, at - b),
        [e] = fix(X, x, z, about),
        [u, w, way] = lineAt(X, e)
      if (hypot(u - x, w - z) > reach || cos(way - h) < 0.7) break
      lead = b + 0.06
    }
  }
  return max(LEAD_IN, min(lead, at - 0.02))
}
function connect(t, to, d0, back = false) {
  const { ln, k, end } = t,
    pass = to === ln && !end
  // once round a roundabout: just on
  if (to === ln && end && d0 < 0.05) {
    const line = []
    for (let d = t.d - LEAD_IN; d < t.d + 0.3; d += STEP_K) line.push(...lineAt(ln, d < t.d ? d : d - t.d).slice(0, 2))
    return { t, k, to, turn: 0, back, pass, at: t.d - 0.001, d0: 0, dm: 0.12, v: 9, gate: null, over: [], along: [], join: null, joins: false, path: Float32Array.from(line), from: t.d - LEAD_IN, end: t.d + 0.3 }
  }
  const
    A = lineAt(ln, max(0.01, t.d - 0.1)),
    B = lineAt(to, pass ? t.d + 0.1 : min(to.L, d0 + 0.1)),
    turn = back ? -PI : pass ? 0 : wrapped(B[2] - A[2]),
    K = { t, k, to, turn, back, pass, at: t.d - 0.01, d0: t.d, dm: t.d, v: 9, gate: null, over: [], along: [], join: null, joins: false }
  if (back) {
    K.at = max(0.05, t.d - 0.2)
    K.v = 0.062
  } else if (pass) K.at = t.d + 0.2
  else if (Math.abs(turn) > STRAIGHT) {
    // the turn begins where a circle touches both lanes
    const ax = cos(A[2]),
      az = -sin(A[2]),
      bx = cos(B[2]),
      bz = -sin(B[2]),
      on = ((B[0] - A[0]) * bz - (B[1] - A[1]) * bx) / (ax * bz - az * bx)
    K.v = clamp(0.225 - 0.06 * Math.abs(turn), 0.08, 0.19) * (ln.thin ? 0.85 : 1)
    K.at = max(0.03, clamp(max(0.01, t.d - 0.1) + on - Math.tan(Math.abs(turn) / 2) / bendOf(K.v), t.d - 0.7, t.d + 0.3))
  } else if (Math.abs(turn) > 0.2) K.v = 0.42
  // the way itself: along the lane, then as steer() will swing the car into the other one
  const path = [],
    v = min(K.v, 0.3),
    slow = 1 - min(1, v / 0.18),
    lead = end && !back ? leadIn(t, K.at) : LEAD_IN
  for (let d = K.at - lead; d < K.at - 0.001; d += STEP_K) path.push(...lineAt(ln, d).slice(0, 2))
  let [x, z, h] = lineAt(ln, K.at)
  if (pass) for (let d = K.at; d < K.at + 0.1; d += STEP_K) path.push(...lineAt(ln, d).slice(0, 2))
  else {
    let first = true,
      lean = 0,
      about = d0
    for (let i = 0; i < 60; i++) {
      const [d, s] = fix(to, x, z, about),
        way = spot(to, d, s, false, THERE)[2],
        off = to.home(d, to.thin ? 0.0122 : 0.032) - s
      about = d
      if (first) {
        K.d0 = d
        lean = wrapped(way - h)
        if (back && lean > 0) lean -= 2 * PI
        first = false
      } else lean += wrapped(way - h - lean)
      path.push(x, z)
      K.dm = d
      if (Math.abs(off) < 0.012 && Math.abs(lean) < 0.12) break
      const most = 0.28 + 0.27 * slow,
        want = clamp(atan2(off, max(0.09, v * 0.38)), -most, most),
        r = bendOf(v) * STEP_K
      lean += clamp(want - lean, -r, r)
      h = way - lean
      x += cos(h) * STEP_K
      z -= sin(h) * STEP_K
    }
  }
  K.path = Float32Array.from(path)
  K.from = K.at - lead
  K.end = K.from + (path.length / 2 - 1) * STEP_K
  // (out: from there on it is clear of all the other lanes)
  K.out = pass ? K.at : K.from
  // two pieces of one street, and as many lanes as before
  if (k.simple && !back && carLanes(ln) <= carLanes(to)) return K
  // whose lanes it crosses, and how far it can go before it is in anybody's way
  let gate = back ? K.at + 0.04 : Infinity
  for (const o of k.lanes) {
    const X = o.ln
    if (X === ln || (X === to && !pass)) continue
    const line = lead > LEAD_IN ? linePoints(o, lead + 0.2) : (o.line ??= linePoints(o)),
      beside = X.road === ln.road && X.dir === ln.dir,
      reach = (ln.thin ? 0.0122 : 0.033) + (X.thin ? 0.0122 : 0.033) + (beside ? 0.004 : 0.02)
    let best = Infinity,
      at = 0,
      on = 0,
      close = -1,
      far = -1,
      in0 = 0,
      in1 = 0
    for (let i = 0; i < path.length; i += 2) {
      let least = Infinity,
        d = 0
      for (let j = 0; j < line.length; j += 3) {
        const q = (path[i] - line[j]) ** 2 + (path[i + 1] - line[j + 1]) ** 2
        if (q < least) [least, d] = [q, line[j + 2]]
      }
      if (least < best) [best, at, on] = [least, i / 2, d]
      if (least > reach * reach) continue
      if (close < 0) [close, in0] = [i / 2, d]
      ;[far, in1] = [i / 2, d]
    }
    if (best > 0.03 ** 2) continue
    const x = { t: o, ln: X, d: on, s: K.from + at * STEP_K }
    if (lead > LEAD_IN && in1 - in0 > 0.2 && far - close > 10) {
      // not just across, but along that street for a while
      Object.assign(x, { d: in0, s: K.from + close * STEP_K, d2: in1, s2: K.from + far * STEP_K })
      K.along.push(x)
      at = far
    }
    K.over.push(x)
    gate = min(gate, K.from + (close - 1) * STEP_K)
    K.out = max(K.out, K.from + at * STEP_K + reach)
  }
  // (and of those behind it in its own street)
  if (!pass && !end) {
    t.line ??= linePoints(t)
    const reach = ln.thin ? 0.04 : 0.07
    let last = 0
    for (let i = 0; i < path.length; i += 2) for (let j = 0; j < t.line.length; j += 3) if ((path[i] - t.line[j]) ** 2 + (path[i + 1] - t.line[j + 1]) ** 2 < reach * reach) last = i / 2
    K.out = max(K.out, K.from + last * STEP_K)
  }
  if (pass) {
    if (!K.over.length) return K
    K.d0 = K.dm = max(...K.over.map((x) => x.s)) + 0.05
    K.at = K.d0 + 0.05
  } else {
    const o = k.lanes.find((o) => o.ln === to && Math.abs(o.d - d0) < 0.05)
    K.joins = !o || !o.start || k.lanes.some((q) => q.end && q.ln !== ln && q.ln.thin === ln.thin && (q.ln.road !== to.road || q.ln.dir === to.dir))
    if (K.joins) {
      if (Math.abs(turn) < STRAIGHT && (!o || o.start)) gate = min(gate, t.d - 0.17)
      else if (o) {
        const line = lead > LEAD_IN ? linePoints(o, lead + 0.2) : (o.line ??= linePoints(o)),
          reach = (ln.thin ? 0.0122 : 0.033) * 2 + 0.016
        search: for (let i = 0; i < path.length; i += 2)
          for (let j = 0; j < line.length; j += 3)
            if ((path[i] - line[j]) ** 2 + (path[i + 1] - line[j + 1]) ** 2 < reach * reach) {
              gate = min(gate, K.from + (i / 2 - 1) * STEP_K)
              if (K.dm - line[j + 2] > 0.5) K.along.push((K.join = { t: o, ln: to, d: line[j + 2], s: K.from + (i / 2) * STEP_K, d2: K.dm, s2: K.end }))
              break search
            }
      }
    }
  }
  if (gate < Infinity) K.gate = max(gate, K.from)
  if (K.along.length) k.reach = max(k.reach || 0, lead)
  return K
}
// a lane near a knot as points: x, z, how far along
function linePoints({ ln, d }, back = 0.5) {
  const out = []
  for (let e = max(-0.02, d - back); e <= min(ln.L + 0.02, d + 0.5); e += 0.03) {
    const [x, z] = lineAt(ln, e)
    out.push(x, z, e)
  }
  return Float32Array.from(out)
}
// do two ways get in each other's way?
function meets(K, J) {
  if (K.to === J.to && !K.pass && !J.pass) return true
  const known = (K.met ??= new Map())
  if (known.has(J)) return known.get(J)
  const a = K.t.ln,
    b = J.t.ln,
    beside = a.road === b.road && a.dir === b.dir,
    r2 = ((a.thin ? 0.0122 : 0.033) + (b.thin ? 0.0122 : 0.033) + (beside ? 0 : 0.008)) ** 2,
    from = (W) => 2 * max(0, Math.round(((W.gate ?? W.from) - W.from) / STEP_K))
  let hit = false
  for (let i = from(K); i < K.path.length && !hit; i += 2)
    for (let j = from(J); j < J.path.length; j += 2)
      if ((K.path[i] - J.path[j]) ** 2 + (K.path[i + 1] - J.path[j + 1]) ** 2 < r2) {
        hit = true
        break
      }
  known.set(J, hit)
  ;(J.met ??= new Map()).set(K, hit)
  return hit
}
// the stretches of a lane on which others drive across: nobody should come to stand there
function zonesOf(ln) {
  if (ln.zones) return ln.zones
  const out = ln.stops.filter((st) => !st.cl.closed).map((st) => [st.d + 0.03, st.d + st.back + st.ahead])
  for (const t of ln.starts ? [ln.starts, ...ln.knots] : ln.knots) {
    let lo = Infinity,
      hi = -Infinity
    const add = (d) => {
      lo = min(lo, d - 0.05)
      hi = max(hi, d + 0.05)
    }
    for (const o of t.k.lanes) {
      if (o.ln === ln || o.start) continue
      for (const K of waysOf(o)) {
        for (const x of K.over)
          if (x.ln === ln) {
            add(x.d)
            if (x.d2) add(x.d2)
          }
        if (K.to === ln && !t.start && !K.back) {
          lo = min(lo, (K.join?.d ?? K.d0) - 0.08)
          hi = max(hi, K.dm)
        }
      }
      if (o.pass) for (const x of o.pass.over) if (x.ln === ln) add(x.d)
    }
    if (!t.start) waysOf(t)
    if (t.pass) for (const x of t.pass.over) add(x.s)
    if (lo < hi) out.push([lo, hi])
  }
  return (ln.zones = out.sort((a, b) => a[0] - b[0]))
}
// a car whose nose may not come further than g: where does it wait without standing in anybody's way?
function haltAt(ln, g, len, nose = -9) {
  const z = ln.zones
  // (just after the start: not known yet)
  if (!z) return g
  for (let i = z.length - 1; i >= 0; i--) {
    const [lo, hi] = z[i]
    if (lo >= g || hi <= g - len) continue
    if (lo < nose - 0.01) break
    g = lo
  }
  return g
}
// ---- which way? Any that is not full of cars already: so the streets keep their traffic for as long as you watch
const fullness = (ln) => ln.cars.length / (ln.L / (ln.thin ? 4.2 : 3.2) + 0.4)
// (nor into a street that only leads back here, if there is something better; and through the gap between two carriageways
// only where a car can wait in it without standing in the way of those behind)
const blind = (ln) => (ln.blind ??= ln.knots.length > 0 && !ln.knots.at(-1).rim && ln.knots.every((t) => (t.end ? waysOf(t).every((K) => K.back) : !waysOf(t).length)))
function tight(K) {
  if (K.tight !== undefined) return K.tight
  const t = K.to.knots.find((t) => t.d > K.d0 + 0.04 && t.end),
    gate = K.pass || K.to.L > 0.6 || !t ? null : waysOf(t).reduce((g, W) => (W.gate === null ? g : min(g ?? 9, W.gate)), null)
  return (K.tight = gate !== null && haltAt(K.to, gate, 0.12) < clearOf(K, 0.12) - 0.02)
}
function choose(t) {
  const ways = (t.end ? waysOf(t) : waysOf(t).filter((K) => !tight(K))).filter((K) => !K.shut), // (shut: there is a race on)
    w = (K) => clamp(1.4 - fullness(K.to), 0.05, 1.4) * (Math.abs(K.turn) < STRAIGHT ? 3 : K.turn > 0 ? 1.2 : 0.8) * (blind(K.to) ? 0.25 : 1) * (tight(K) ? 0.2 : 1)
  let total = t.end ? 0 : 3.2 * clamp(1.4 - fullness(t.ln), 0.25, 1.4)
  const stay = total
  for (const K of ways) total += w(K)
  let r = Math.random() * total - stay
  if (r < 0) return t.pass || null
  for (const K of ways) if ((r -= w(K)) <= 0) return K
  return ways.at(-1) || t.pass || null
}
// ---- may I? The time to drive a distance, speeding up from v to at most `top`
function timeFor(s, v, top) {
  if (s <= 0) return 0
  const a = 0.11
  if (v >= top) return s / max(top, (v + top) / 2)
  const s1 = (top * top - v * v) / (2 * a)
  return s < s1 ? (Math.sqrt(v * v + 2 * a * s) - v) / a : (top - v) / a + (s - s1) / top
}
// is it standing at a red light (or about to) before it gets as far as xd?
const held = (q, xd, time) =>
  q.ln.stops.some((st) => st.d > q.d - 0.06 && st.d < xd + 0.05 && lightOf(st.cl, st.phase, time) !== 'G' && !(q.v > 0.05 && q.v * q.v > 1.1 * max(st.d - q.d, 0.001)))
// who comes past the spot xd of a lane between `enter` and `leave` seconds from now?
// mine: my own standing at the knot, for those who have to wait their turn there like me; push: how long I have been
// waiting: after a while it is enough if the others can still slow down for me. until: a whole stretch, from xd to there
function comes(ln, xd, enter, leave, K, mine, push, time, deep = 0, until = xd) {
  const { k } = K,
    t = ln.knots.find((t) => t.k === k),
    asks = t && (t.end || !!t.pass)
  for (let i = ln.cars.length - 1; i >= 0; i--) {
    const q = ln.cars[i],
      far = xd - q.d
    if (q.d > until + 0.35) break
    if (q.on?.some((e) => e.K.k === k)) continue // (one of those on their way over the knot: ask() has looked at them)
    const reach = q.long + 0.045
    if (far < reach && q.d < until + reach) {
      // on the very spot: will it have moved on?
      if (q.v * enter < until - q.d + reach && !(push > 20 && q.stuck > 12)) return q
      continue
    }
    if (far < 0) continue
    const X = q.exit?.k === k && !q.exit.pass ? q.exit : null
    if (q.v < 0.03 && (asks || X || q.free)) continue
    if (X && !meets(K, X)) continue // (it turns off before it gets here)
    if ((asks && rankOf(t) <= mine) || held(q, xd, time)) continue
    const s = far - reach
    if (push > 4 && s > q.v * q.v * 1.9 + 0.05) continue
    const eta = q.v < 0.06 ? Math.sqrt(s / 0.065) + 0.3 : s / q.v
    if (eta < leave + 0.35 && eta + (2 * reach) / max(q.v, 0.12) > enter - 0.25) return q
  }
  // and those still on the piece of street before this one
  if (xd < 2 && deep < 2)
    for (const f of feeders(ln)) {
      const q = f.at + xd - f.d0 > 0 && comes(f.t.ln, f.at + xd - f.d0, enter, leave, K, mine, push, time, deep + 1)
      if (q) return q
    }
  return null
}
// the ways that lead straight into this lane
function feeders(ln) {
  if (ln.fed) return ln.fed
  ln.fed = []
  if (ln.starts) for (const t of ln.starts.k.lanes) if (t.end && t.ln !== ln && t.ln.thin === ln.thin) for (const K of waysOf(t)) if (K.to === ln && Math.abs(K.turn) < STRAIGHT) ln.fed.push(K)
  return ln.fed
}
// the knots that come right after the next one: where to there?
function onwards(c) {
  const { plan } = c
  let K = plan.at(-1),
    from = K.pass ? K.t.d : max(K.d0, 0)
  for (let n = 0; n < 4; n++) {
    const t = K.to.knots.find((t) => t.d > from + 0.04 && (t.k !== K.k || t.end))
    if (!t || t.d > from + 0.75) return
    from = t.d
    const N = choose(t)
    if (!N) {
      if (t.end) return
      continue
    }
    plan.push(N)
    K = N
    if (!N.pass) from = max(N.d0, 0)
  }
}
// how far into the next street does the nose of a car this long have to get, so that its tail is in nobody's way?
const clearOf = (K, len) => (K.pass ? K.d0 + len : max(K.dm, K.d0 + len * 0.9, K.d0 + K.out - K.at + len))
// where the nose of a car waits for its first turn; null: it can just go on. (A turn that is in nobody's way itself, but
// leads into a short piece where the car would have to wait with its tail on the street behind: wait before it)
function gateOf(c) {
  const [K, N] = c.plan
  if (!K) return null
  if (K.gate !== null || !N || N.gate === null || K.pass) return K.gate
  const len = 2 * c.long
  return haltAt(K.to, N.gate, len) < clearOf(K, len) - 0.02 ? max(K.from, K.at) : null
}
// the ways of the plan that have to be free now for c to get to the next place where it can wait, or null
function ask(c, time) {
  const { plan } = c,
    len = 2 * c.long,
    nose = c.d + c.long,
    push = time - c.since,
    lose = []
  let off = 0 // what to add to a place on this lane to count it from the lane I am on
  for (let i = 0; i < plan.length; i++) {
    const K = plan[i],
      next = plan[i + 1],
      top = min(K.v, c.pace),
      when = (s) => timeFor(s + off - nose, c.v, top),
      // (on the free left turn everybody else goes first)
      mine = K === c.exit && K.k.cl && turnsFree(c, K.k.cl) ? -1 : rankOf(K.t)
    if (K.gate !== null) {
      const { k } = K
      // somebody who has been waiting for longer?
      if (k.next && k.next !== c) {
        const w = k.next.exit
        if (w?.k !== k || k.next.on?.some((e) => e.K === w) || time - k.nextAt > 8) k.next = null
        else if (meets(K, w)) return null
      }
      for (const e of k.on)
        if (e.c !== c && e.from !== K.t.ln && meets(K, e.K)) {
          // (who has leave to go but cannot, because I am in front of it or something else is, has to ask again)
          const before = pos(e) < (e.K.gate ?? e.K.at) + 0.03
          if (before ? (e.c.ln.mates === c.ln.mates && e.c.d < c.d) || (e.c.v < 0.02 && time - e.t > 2) : push > 3 && e.c.v < 0.02 && e.c.stuck > 3 && !inMyWay(e.c, K)) {
            lose.push(e)
            continue
          }
          if (push > 5 && !k.next) {
            k.next = c
            k.nextAt = time
          }
          return null
        }
      for (const x of K.over)
        // (a lane that leads away from here: only what is still on the spot)
        if (comes(x.ln, x.d, when(x.s - 0.05), when((x.s2 ?? x.s) + 0.05 + len), K, mine, push, time, x.t.start ? 9 : 0, x.d2 ?? x.d)) return null
      if (K.join ? comes(K.to, K.join.d, when(K.join.s - 0.05), when(K.end + c.long) + 0.7, K, mine, push, time, 0, K.dm) : K.joins && comes(K.to, K.dm, when(K.at + c.long), when(K.end + c.long) + 0.7, K, mine, push, time)) return null
      if (youAreComing(c, K, off - nose, top)) return null
    }
    // beyond it: where would I have to stop?
    const enter = clearOf(K, len) - 0.02
    let room = next && next.gate !== null ? haltAt(K.to, next.gate, len) : Infinity
    const { cars } = K.to
    for (let j = cars.length - 1; j >= 0; j--) {
      const q = cars[j]
      if (q === c || q.d < (K.pass ? (i ? plan[i - 1].d0 : c.d) : K.d0 - 0.02) || Math.abs(q.s - K.to.home(q.d, c.wide)) > q.wide + c.wide) continue
      // (it may have to stop as well)
      const tail = q.d - q.long - 0.03
      if (haltAt(K.to, tail + q.v * q.v * 1.6, len) < enter || (!K.pass && tail < K.d0 + c.long)) return null
      break
    }
    if (room >= enter) {
      for (const e of lose) leave(e.c, e)
      return plan.slice(0, i + 1)
    }
    off += K.pass ? 0 : K.at - K.d0
  }
  for (const e of lose) leave(e.c, e)
  return plan.slice()
}
// does it stand on this way?
function inMyWay(q, K) {
  const { x, z } = q.car.o.position,
    h = q.car.o.rotation.y,
    c = cos(h),
    s = sin(h),
    { path } = K
  for (let i = 2 * max(0, Math.round((K.gate - K.from) / STEP_K)); i < path.length; i += 2) {
    const dx = path[i] - x,
      dz = path[i + 1] - z
    if (Math.abs(dx * c - dz * s) < q.long + 0.04 && Math.abs(dx * s + dz * c) < q.wide + 0.036) return true
  }
  return false
}
// you, on your way across: where will you be when I am there?
function youAreComing(c, K, off, top) {
  if (!drive || !focus || hypot(K.k.x - focus[0], K.k.z - focus[1]) > 3) return false
  const { path } = K
  for (const y of youNow)
    for (let i = 2 * max(0, Math.round((-off - K.from) / STEP_K)); i < path.length; i += 6) {
      const t = timeFor(K.from + (i / 2) * STEP_K + off, c.v, top)
      for (const e of [0, 0.5]) if (hypot(y.x + y.vx * (t + e) - path[i], y.z + y.vz * (t + e) - path[i + 1]) < c.wide + y.long + 0.02) return true
    }
  return false
}
// go: until it is across, every knot on its way knows about it. pos(e): how far its nose has got along the way
function grant(c, ways, time) {
  let off = 0
  c.on ??= []
  for (const K of ways) {
    if ((K.gate !== null || K === c.exit) && !c.on.some((e) => e.K === K)) {
      const e = { c, K, from: K.t.ln, base: c.odo - (c.d + c.long) + off, t: time }
      c.on.push(e)
      K.k.on.push(e)
    }
    off += K.pass ? 0 : K.at - K.d0
  }
}
const pos = (e) => e.c.odo - e.base
function leave(c, e) {
  const drop = (list, e) => list.splice(list.indexOf(e), 1)
  for (const x of e ? [e] : c.on ? [...c.on] : []) {
    drop(x.K.k.on, x)
    drop(c.on, x)
  }
}
// a car that is taken out of its lane, or put somewhere else, has no plans any more
function forget(c) {
  leave(c)
  c.exit = c.knotsOf = c.gate = null
  c.plan = []
}
// ---- how fast through the bends? From the way the street turns within 15 m either way; and in time before them
function bendsOf({ road, dir, L, ri }) {
  const STEP = 0.1,
    n = Math.ceil(L / STEP) + 2,
    ring = isRing(ri),
    v = new Float32Array(n).fill(9),
    bends = road.parts.map((p) => [dir > 0 ? p.end : L - p.end, Math.abs(2 * Math.atan(p.t1 || 0))]).filter((b) => b[1] > 0.01 || ring)
  if (ring) bends.at(-1)[1] = Math.abs(wrapped(road.parts[0].a - road.parts.at(-1).a))
  for (const [at, by] of bends)
    for (let i = Math.floor((at - 0.35) / STEP); i <= (at + 0.35) / STEP; i++) {
      const k = ring ? (i + n - 1) % (n - 1) : i
      if (k >= 0 && k < n) v[k] = v[k] === 9 ? by : v[k] + by
    }
  for (let i = 0; i < n; i++) v[i] = v[i] < 9 && v[i] > 0.05 ? max(0.09, 0.25 / Math.sqrt(v[i])) : 9
  for (let k = 0; k < (ring ? 2 : 1); k++) for (let i = n - 2; i >= 0; i--) v[i] = min(v[i], Math.sqrt((ring && i === n - 2 ? v[0] : v[i + 1]) ** 2 + 0.2 * STEP))
  return v
}
// ---- the way ahead of a car: turning off, slowing down for the turn, giving way. How hard to speed up (or brake) for it
const LOOK = 1.7
function wayAhead(c, time, dt) {
  const { ln, d, v, long: HL } = c,
    nose = d + HL,
    len = 2 * HL
  let acc = 9
  c.odo += v * dt
  // (just after the start: nobody knows yet where this street leads)
  if (!ln.ready) return ln.L - d < 1 ? follow(v, c.pace, max(0.002, ln.L - 0.05 - nose)) : acc
  if (c.on.length) for (const e of [...c.on]) if (pos(e) > e.K.end + len || time - e.t > 25 || (v < 0.02 && time - e.t > 8)) leave(c, e)
  if (c.knotsOf !== ln) {
    c.knotsOf = ln
    c.exit = c.gate = null
    c.plan = []
    c.ti = c.tk = 0
    while (ln.knots[c.ti]?.d < d + 0.05 && !ln.knots[c.ti].end) c.ti++
  }
  while (!c.exit && ln.knots[c.ti]?.d - d < LOOK) {
    const t = ln.knots[c.ti++]
    c.exit = t.rim && !inSight(t.k.x, t.k.z) ? null : choose(t)
    if (c.exit) {
      c.plan = [c.exit]
      c.since = Infinity
      onwards(c)
      c.gate = gateOf(c)
    } else if (t.rim) c.leaves = ln
    else if (t.end) c.shut = ln
  }
  // the place up to which it can go
  let stop = Infinity
  const K = c.exit
  if (K) {
    const far = K.at - d
    if (K.v < c.pace) acc = follow(v, max(K.v, Math.sqrt(K.v * K.v + 0.17 * max(0, far - 0.02))))
    if (!K.pass && far < 1.1 && Math.abs(K.turn) > STRAIGHT) c.signal = K.turn > 0 ? -1 : 1
    if (c.gate !== null && !c.on.some((e) => e.K === K)) {
      const g = haltAt(ln, c.gate, len, nose),
        room = g - nose
      if (room < v * v * 2.4 + 0.17) {
        // (one after the other: not while somebody in front of me is still waiting there)
        const first = !c.fore || c.fore.ln !== ln || c.fore.d - d > room + HL + 0.02 || c.fore.on.some((e) => e.K.k === K.k) || Math.abs(c.fore.s - c.s) > c.fore.wide + c.wide
        if (first && time > (c.asked || 0) && redAhead(c, time) > room + HL) {
          if (c.since > time) c.since = time
          const ways = room < -0.06 - HL && time - c.since > 6 ? [K] : ask(c, time)
          if (ways) grant(c, ways, time)
          else {
            c.asked = time + 0.17 + 0.05 * Math.random()
            stop = g
            if (time - c.since > 11) elsewhere(c, time)
          }
        } else stop = g
      }
    }
  } else if (c.shut === ln) stop = ln.L - 0.05
  // behind something that stands: not on a crossing
  let tail = Infinity
  if (c.fore && c.fore.ln === ln) {
    // (one that is slow may stop as well)
    if (c.fore.v < 0.16) tail = c.fore.d - c.fore.long + c.fore.v * c.fore.v * 1.6
    if (K && !K.pass && tail > K.at + HL - 0.01) tail = Infinity
  } else if (K && !K.pass && K.at - d < 1.2) {
    const { cars } = K.to
    for (let i = cars.length - 1; i >= 0; i--)
      if (cars[i] !== c && cars[i].d > K.d0 - 0.05) {
        if (cars[i].v < 0.16) tail = K.at + cars[i].d - cars[i].long - K.d0 + cars[i].v * cars[i].v * 1.6
        break
      }
  }
  if (tail < nose + 0.9) {
    const g = haltAt(ln, tail - 0.03, len, nose)
    // (if it is not too late for that)
    if (g < tail - 0.03 && g - nose > v * v * 1.1 - 0.01) stop = min(stop, g)
  }
  if (stop < Infinity) acc = min(acc, follow(v, c.pace, max(0.002, stop - nose + 0.035)))
  // on my way along another street before I am in it: behind whoever drives there
  if (K?.along.length && c.on.some((e) => e.K === K))
    for (const y of K.along) {
      const my = y.d + nose - y.s,
        { cars } = y.ln
      if (nose < y.s - 0.4 || nose > y.s2 + 0.05) continue
      for (let i = cars.length - 1; i >= 0; i--) {
        const q = cars[i]
        if (q.d < my - HL * 0.5) continue
        if (q.d - q.long < y.d2 + 0.1) acc = min(acc, follow(v, c.pace, max(0.002, q.d - q.long - my), q.v))
        break
      }
    }
  if (c.prev) {
    const g = c.prev,
      p = g.car.o.position,
      o = c.car.o.position,
      h = c.way - c.turn,
      ahead = (p.x - o.x) * cos(h) - (p.z - o.z) * sin(h),
      side = (p.x - o.x) * sin(h) + (p.z - o.z) * cos(h)
    if (g.ln === ln || ahead < 0 || ahead > 0.6 || Math.abs(side) > 0.2) c.prev = null
    else {
      const lean = Math.abs(wrapped(g.car.o.rotation.y - h)),
        across = g.wide * Math.abs(cos(lean)) + g.long * sin(lean)
      if (Math.abs(side) < c.wide + across + 0.004) acc = min(acc, follow(v, c.pace, max(0.002, ahead - HL - g.long * Math.abs(cos(lean)) - g.wide * sin(lean)), g.v * max(0, cos(lean)), 0.03))
    }
  }
  const slow = ln.slow || (ln.slow = bendsOf(ln)),
    most = d > 0 ? slow[Math.floor(d * 10 + 0.5)] || 9 : 9
  if (most < c.pace) acc = min(acc, follow(v, most))
  // still swinging round: not too fast
  if (Math.abs(c.turn) > 0.25 && !c.pass) acc = min(acc, follow(v, 0.13 + 0.36 * max(0, cos(c.turn)) ** 2))
  // somebody is crossing my lane in front of me, or coming into it
  while (ln.knots[c.tk]?.d < d - 0.15) c.tk++
  for (let i = c.tk; i < ln.knots.length; i++) {
    const t = ln.knots[i]
    if (t.d - d > 0.9 + (t.k.reach || 0)) break
    if (t.d - d > 0.9 && !t.k.on.length) continue
    for (const e of t.k.on) {
      const g = e.c
      if (g === c || e.from === ln || g.ln === ln) continue
      // (two on their way over the same knot have been told that they can)
      if (c.on?.some((o) => o.K.k === t.k)) continue
      const x = e.K.over.find((x) => x.ln === ln),
        at = pos(e),
        y = e.K.along.find((y) => y.ln === ln)
      if (y && at > y.s - 0.04) {
        // it drives along my lane: I am behind it, or else it has let me pass
        const room = y.d + (at - y.s) * ((y.d2 - y.d) / (y.s2 - y.s)) - 2 * g.long - nose
        if (room > -0.12 && at < y.s2 + 2 * g.long) acc = min(acc, follow(v, c.pace, max(0.002, room), g.v))
        continue
      }
      if (t.d - d > 0.9 && !y) continue
      if (x) {
        const past = x.s + 0.05 + 2 * g.long - at,
          room = x.d - 0.06 - nose
        if (past < 0 || room < -0.03) continue
        // (still far away: I am through before it comes)
        if ((x.s - 0.05 - at) / max(g.v, 0.1) > (room + 0.12 + len) / max(v, 0.05) + 0.3) continue
        if (room / max(v, 0.05) < past / max(g.v, 0.07) + 0.2) acc = min(acc, follow(v, c.pace, max(0.002, room + 0.03)))
      } else if (e.K.to === ln) {
        // (level with it I am the first: it drops in behind me)
        const room = e.K.d0 - g.long - nose
        if (d > e.K.d0 - 0.05 || (e.K.at + g.long - at) / max(g.v, 0.1) > (room + len + 0.1) / max(v, 0.05) + 0.5) continue
        acc = min(acc, follow(v, c.pace, max(0.002, room), g.v * 0.7))
      }
    }
  }
  return acc // (the way ahead)
}
// it has been waiting for its turn for long: straight on instead, or into another street
function elsewhere(c, time) {
  const { t } = c.exit,
    was = c.exit.to
  c.since = time
  if (t.end) {
    const N = choose(t)
    if (!N || N.to === was) return
    c.plan = [(c.exit = N)]
  } else {
    if (c.exit.pass) return
    c.exit = t.pass || null
    c.plan = c.exit ? [c.exit] : []
  }
  if (c.exit) onwards(c)
  c.gate = gateOf(c)
}
// across, or into the turn itself: from here on it is a car of the other lane, exactly where it is and pointing the way
// it points
function hop(c, time) {
  const K = c.exit,
    { ln } = c,
    { to } = K,
    { plan } = c
  plan.shift()
  c.exit = plan[0] || null
  c.gate = gateOf(c)
  c.since = Infinity
  if (K.pass) {
    if (c.exit) c.ti = ln.knots.indexOf(c.exit.t) + 1
    return
  }
  const close = isClose(c.car.o),
    [x, z, was] = spot(ln, c.d, c.s, close, [0, 0, 0]),
    h = was - c.turn,
    [d, s] = fix(to, x, z, K.d0, close),
    [u, w, way] = spot(to, d, s, close, THERE)
  // (on the inside of a sharp bend there is no such place in the other lane: what is missing goes away bit by bit)
  c.offX = (c.offX || 0) + x - u
  c.offZ = (c.offZ || 0) + z - w
  const rank = ln.cars.indexOf(c)
  ln.cars.splice(rank, 1)
  if (ln.cars[rank] && c.d - ln.cars[rank].d < 0.8) ln.cars[rank].prev = c
  Object.assign(c, { ln: to, d, s, way, turn: wrapped(way - h), knotsOf: to, ti: 0, tk: 0, shut: null, pass: 0, held: 0, hop: time })
  if (K.back && c.turn > 0) c.turn -= 2 * PI
  // (the lights and the side streets of the crossing it is on are behind it)
  c.past = K.k.cl
  c.pastAt = time + 5
  if (c.exit) c.ti = to.knots.indexOf(c.exit.t) + 1
  // (never past the end of the street, however short it is: without a way out it would drive on through the houses)
  else while (to.knots[c.ti] && !to.knots[c.ti].end && (to.knots[c.ti].d < d + 0.03 || to.knots[c.ti].k === K.k)) c.ti++
  let i = to.cars.findIndex((q) => q.d < d)
  if (i < 0) i = to.cars.length
  to.cars.splice(i, 0, c)
}

// ---- the traffic that is not close to you (and all of it on the map) drives by a few plain rules: keep behind what is
// in front in my line, pass the slow ones at the edge if there is room beside them, stop at the lights
// (one that is turning takes up more of the street)
const broad = (q) => (Math.abs(q.turn) > 0.2 ? q.wide + (q.long - q.wide) * Math.abs(sin(q.turn)) : q.wide)
function cruise(c, i, time) {
  const { ln, d, s, v, long: HL, wide: HW } = c,
    { cars, mates, thin } = ln,
    { pace } = c
  let goal = ln.home(d, HW),
    lead = null,
    gap = 9
  const front = (q, far) => {
    // (round a sharp bend the way on the inside is shorter than the middle of the street says)
    if (far < 0.5 && Math.abs(wrapped(q.way - c.way)) > 0.35) {
      const a = q.car.o.position,
        b = c.car.o.position
      far = min(far, hypot(a.x - b.x, a.z - b.z))
    }
    const room = far - q.long - HL
    if (room < gap) {
      gap = room
      lead = q
    }
  }
  // what is on the other lanes that go my way
  let edge = -9, // how far right the slow ones on my left reach,
    wall = 9, // and how far left what drives on my right
    slow = null,
    slowFar = 9,
    busyBeside = false
  for (const m of mates) {
    if (m === ln) continue
    const list = m.cars
    let p = m.p
    while (p < list.length && list[p].d > d + 1.1) p++
    m.p = p
    for (; p < list.length; p++) {
      const q = list[p],
        far = q.d - d,
        both = q.long + HL
      if (far < -both - 0.7) break
      if (thin) {
        // (cars keep clear of the edge; one that does not is something to stop for)
        if (far < 0.8) busyBeside = true
        if (far > 0 && Math.abs(q.s - s) < broad(q) + HW - 0.004) front(q, far)
      } else if (m.thin) {
        if (far < -both - 0.06) break
        if (far < both + 0.26 + max(0, v - q.v) * 1.3) edge = max(edge, q.s + q.wide)
        if (far > 0 && Math.abs(q.turn) > 0.5 && Math.abs(q.s - s) < broad(q) + HW - 0.004) front(q, far)
        else if (far > 0 && far < slowFar && q.s + q.wide > goal - HW - 0.003) {
          slow = q
          slowFar = far
        }
      } else {
        if (far < -both - 0.35) break
        if (q.s > s && Math.abs(far) < both + 0.12 + Math.abs(v - q.v)) wall = min(wall, q.s - q.wide)
        else if (far > 0 && Math.abs(q.s - goal) < broad(q) + HW - 0.002) front(q, far)
      }
    }
  }
  if (edge > goal - HW - 0.003) {
    const line = edge + HW + 0.005,
      most = town.roadOneway?.[ln.ri] ? min(wall - 0.003, ln.room(d, HW)[1] + HW) : 0.013
    if (line + HW <= most) {
      goal = line
      // (not until it is out of its line)
      if (slow) {
        const beside = slow.wide + HW - Math.abs(slow.s - s)
        if (beside > 0.002 && slowFar - slow.long - HL < beside / 0.22 + 0.05) front(slow, slowFar)
      }
    } else if (slow) front(slow, slowFar)
  }
  // in my own lane
  for (let k = i - 1; k >= 0; k--) {
    const q = cars[k],
      far = q.d - d
    if (far > 2) break
    if (thin && !busyBeside && q.pace < pace - 0.05 && far < q.long + HL + 0.5) {
      // a motorcycle behind a saleng: past it, while there is no car beside
      const line = q.s + q.wide + HW + 0.005
      goal = max(goal, line)
      if (s > line - 0.006 || far > q.long + HL + 0.2) continue
    }
    if (Math.abs(q.s - goal) < q.wide + HW - 0.002 || Math.abs(q.s - s) < q.wide + HW - 0.006 || Math.abs(q.turn) > 0.3) {
      front(q, far)
      break
    }
  }
  if (thin && !busyBeside)
    // (still beside the one it is passing)
    for (let k = i + 1; k < cars.length && d - cars[k].d < cars[k].long + HL + 0.03; k++) if (cars[k].pace < pace) goal = max(goal, cars[k].s + cars[k].wide + HW + 0.005)
  // or else on the next piece of the street
  const K = c.exit
  if (!lead && K && !K.pass && K.at - d < 1.4) {
    const next = K.to.cars
    for (let k = next.length - 1; k >= 0; k--) {
      const q = next[k]
      if (q.d < K.d0 - 0.05) continue
      front(q, K.at - d + q.d - K.d0)
      break
    }
  }
  let acc = follow(v, pace)
  if (lead) acc = min(acc, follow(v, pace, max(gap, 0.002), lead.v * max(0, cos(lead.turn))))
  const red = redAhead(c, time, lead && lead.v < 0.1 ? gap : Infinity)
  if (red < 2) acc = min(acc, follow(v, pace, red + 0.045))
  c.goal = goal
  c.swerve = c.reverse = c.twist = false
  c.signal = 0
  return acc
}
// The ways are worked out bit by bit after the start, a few milliseconds a picture: all at once would hold a phone up for
// seconds. While you drive the streets near you come first
let unready = [...lanes],
  inHand = null, // the lane it is at,
  knotNo = 0, // how many of its knots are done,
  sorted = 0
function prepare(ms) {
  if (!unready.length && !inHand) return
  const until = performance.now() + ms
  if (focus && unready.length > 50 && --sorted < 0) {
    sorted = 12
    const far = (ln) => {
      const [a, b, c, d] = ln.road.box || (ln.road.box = boxOf(ln.road))
      return max(a - focus[0], focus[0] - b, c - focus[1], focus[1] - d)
    }
    for (const ln of unready) ln.far = far(ln)
    unready.sort((p, q) => q.far - p.far)
  }
  do {
    if (!inHand) {
      if (!unready.length) return
      inHand = unready.pop()
      knotNo = 0
    }
    const ln = inHand,
      t = knotNo ? ln.knots[knotNo - 1] : ln.starts
    // (one knot at a time: a long street has more than a hundred)
    if (knotNo++ <= ln.knots.length) {
      if (t) for (const o of t.k.lanes) if (!o.start) waysOf(o)
      continue
    }
    zonesOf(ln)
    ln.slow ||= bendsOf(ln)
    ln.ready = true
    inHand = null
  } while (performance.now() < until)
}
// one-way streets with nothing but alleys at their end: no city traffic there
if (REAL)
  for (let again = true; again; ) {
    again = false
    for (const ln of lanes) {
      const t = ln.knots.at(-1)
      if (ln.dead || !t?.end || t.rim || lanesOf.get(ln.ri).some((o) => o.dir !== ln.dir)) continue
      if (t.k.lanes.some(({ ln: o, d }) => !o.dead && o.thin === ln.thin && o.road !== ln.road && o.L - d >= 0.3)) continue
      if (waysOf(t).length) continue
      again = ln.dead = true
      for (const c of ln.cars) away.push({ c, to: rim.find((o) => o.thin === ln.thin && Math.random() < 0.2) || rim[0], t: 0 })
      ln.cars = []
      // (nobody turns into it)
      for (const { k } of ln.starts ? [ln.starts, ...ln.knots] : ln.knots) for (const o of k.lanes) o.ways = null
    }
  }
