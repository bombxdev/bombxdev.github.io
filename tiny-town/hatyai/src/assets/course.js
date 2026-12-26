// ---- a race course through the streets (for race.js): where it runs, how fast it can be ridden, and how the town keeps
// off it ----
// It follows the ways that cars can take through the junctions (ways.js), over the whole width of the street, and is a
// different one each time. Its points lie CSTEP apart; the distance m is counted from the start line, w is to the right
// of the middle of the course
const CSTEP = 0.05,
  COURSE = {
    short: 32, // (1.3 km)
    ideal: 44, // (1.8 km: about a minute)
    long: 56,
    before: 1.2, // room before the start line, where they line up,
    after: 2.8, // and behind the finish, to slow down
    grip: 0.45, // how hard a rider leans into a bend (u/s²), and brakes for it
    brakes: 0.3,
    top: 0.93,
  }
// every turn that can be taken at a knot, from whichever lane of this side of the street
function turnsAt(t) {
  if (t.turns) return t.turns
  t.turns = []
  for (const m of t.ln.mates) {
    const q = !m.thin && m.knots.find((o) => o.k === t.k && Math.abs(o.d - t.d) < 0.4)
    if (q) for (const K of waysOf(q)) if (!K.pass && !K.back && Math.abs(K.turn) < 2.2 && !t.turns.some((o) => o.to.road === K.to.road && o.to.dir === K.to.dir && Math.abs(o.d0 - K.d0) < 0.3)) t.turns.push(K)
  }
  return t.turns
}
// just riding about from there: the streets it takes, [{ ln, a, b: from where to where, K: how it goes on }]
function rideAbout(ln, d) {
  const legs = [{ ln, a: d, b: d, K: null }],
    seen = new Set(),
    pick = (list, weight) => {
      let r = list.reduce((n, K) => n + weight(K), 0) * Math.random()
      return list.find((K) => (r -= weight(K)) <= 0)
    }
  let far = 0,
    since = 0,
    bends = 0
  while (far < COURSE.long + COURSE.after + 1 && legs.length < 70) {
    const leg = legs.at(-1),
      t = leg.ln.knots.find((o) => o.d > d + 0.04)
    // (never twice over the same junction)
    if (!t || t.rim || seen.has(t.k)) {
      leg.b = max(leg.a, t ? t.d - 0.5 : leg.ln.L)
      far += leg.b - d
      break
    }
    seen.add(t.k)
    far += t.d - d
    since += t.d - d
    leg.b = d = t.d
    const ring = isRing(leg.ln.ri),
      ways = turnsAt(t),
      sharp = ways.filter((K) => Math.abs(K.turn) > STRAIGHT)
    let K = null
    if (t.end) K = pick(ways, (K) => (Math.abs(K.turn) < STRAIGHT ? 2 : since > 1.5 ? 3 : 0.7))
    else if (sharp.length && (ring || since > 1.8) && Math.random() < (ring ? 0.45 : 0.36)) K = pick(sharp, () => 1)
    if (!K) {
      if (t.end) break
      continue
    }
    const o = K.k.lanes.filter((q) => q.ln === K.to).sort((p, q) => Math.abs(p.d - K.d0) - Math.abs(q.d - K.d0))[0]
    leg.K = K
    d = o ? o.d : max(0, K.d0)
    legs.push({ ln: K.to, a: d, b: d, K: null })
    if (Math.abs(K.turn) > STRAIGHT) {
      since = 0
      bends++
    }
  }
  return { legs, far, bends }
}
const tarred = (x, z) => asphaltAt(x, z) > 0
// the streets as one line: the middle of what a motorcycle can use of them, and how far that reaches to either side
function traceCourse(legs) {
  const raw = [], // { x, z, y, r: half the width, ri, turn: in a junction }
    here = [0, 0, 0],
    strip = (ln, d) => {
      const [lo, hi, kerb] = ln.room(clamp(d, 0, ln.L), 0.0122),
        a = lo + 0.008 * kerb,
        b = hi - 0.008 * kerb
      spot(ln, d, (a + b) / 2, false, here)
      return { x: here[0], z: here[1], h: here[2], y: ln.up(ln.dir > 0 ? d : ln.L - d) + roadY(here[0], here[1]) + 0.15 * LV, r: max(0, (b - a) / 2), ri: ln.ri, turn: false }
    }
  let from = legs[0].a
  for (let i = 0; i < legs.length; i++) {
    const { ln, b, K } = legs[i],
      next = legs[i + 1]
    let to = b,
      into = 0
    if (K) {
      const wide = min(strip(ln, b - 0.1).r, strip(next.ln, next.a + 0.1).r),
        cut = Math.abs(K.turn) < STRAIGHT ? 0.2 : clamp(2.3 * wide + 0.1, 0.16, 0.44)
      to = b - min(cut, (b - from) / 2)
      into = next.a + min(cut, max(0.02, (next.b - next.a) / 2))
    }
    for (let d = from; d < to; d += CSTEP) raw.push(strip(ln, d))
    if (!K) break
    // round the corner: a curve that leaves the one street and enters the other the way they run
    const A = strip(ln, to),
      B = strip(next.ln, into),
      th = Math.abs(wrapped(B.h - A.h)),
      far = hypot(B.x - A.x, B.z - A.z),
      arm = th < 0.05 ? far / 3 : (far * (2 / 3) * Math.tan(th / 4)) / sin(th / 2),
      P = [[A.x, A.z], [A.x + cos(A.h) * arm, A.z - sin(A.h) * arm], [B.x - cos(B.h) * arm, B.z + sin(B.h) * arm], [B.x, B.z]],
      n = max(2, Math.ceil((far * 1.15) / CSTEP))
    for (let k = 0; k < n; k++) {
      const t = k / n,
        f = [(1 - t) ** 3, 3 * t * (1 - t) ** 2, 3 * t * t * (1 - t), t ** 3],
        at = (j) => P.reduce((v, p, i) => v + p[j] * f[i], 0)
      raw.push({ x: at(0), z: at(1), h: 0, y: mix(A.y, B.y, t), r: mix(A.r, B.r, t), ri: t < 0.5 ? ln.ri : next.ln.ri, turn: Math.abs(K.turn) > 0.2 })
    }
    from = into
  }
  // points at equal distances, a little smoothed
  const out = []
  let left = 0
  for (let i = 1; i < raw.length; i++) {
    const a = raw[i - 1],
      b = raw[i],
      l = hypot(b.x - a.x, b.z - a.z)
    for (; left < l; left += CSTEP) {
      const t = left / l
      out.push({ ...a, x: mix(a.x, b.x, t), z: mix(a.z, b.z, t), y: mix(a.y, b.y, t), r: mix(a.r, b.r, t) })
    }
    left -= l
  }
  for (let k = 0; k < 3; k++) {
    let [px, pz] = [out[0].x, out[0].z]
    for (let i = 1; i < out.length - 1; i++) {
      const p = out[i],
        q = out[i + 1],
        x = (px + 2 * p.x + q.x) / 4,
        z = (pz + 2 * p.z + q.z) / 4
      px = p.x
      pz = p.z
      p.x = x
      p.z = z
    }
  }
  return out
}
// all a race needs to know of it, or null if it cannot be ridden
function makeCourse(legs) {
  const pts = traceCourse(legs),
    n = pts.length,
    head = (i) => {
      const a = pts[max(0, i - 1)],
        b = pts[min(n - 1, i + 1)]
      return atan2(a.z - b.z, b.x - a.x)
    }
  if (n * CSTEP < COURSE.before + COURSE.short + COURSE.after) return null
  const x = new Float32Array(n),
    z = new Float32Array(n),
    y = new Float32Array(n),
    h = new Float32Array(n), // the way it goes (counted on, without jumps),
    left = new Float32Array(n), // how far the middle of a motorcycle can get to either side,
    right = new Float32Array(n)
  for (let i = 0; i < n; i++) {
    const p = pts[i]
    x[i] = p.x
    z[i] = p.z
    y[i] = p.y
    h[i] = i ? h[i - 1] + wrapped(head(i) - h[i - 1]) : head(0)
  }
  const cells = new Map()
  for (let i = 0; i < n; i++) {
    const p = pts[i],
      up = deckAt(p.x, p.z),
      high = !!up && p.y > up.y - 0.05
    if (Math.abs(p.x) > W / 2 - 2.5 || Math.abs(p.z) > D / 2 - 2.5 || hidden(p.x, p.z)) return null
    if (!high && (!tarred(p.x, p.z) || solid(p.x, p.z, true, p.y))) return null
    // (wide enough for two side by side)
    if (!p.turn && p.r < 0.03) return null
    left[i] = right[i] = p.r
    if (p.turn && !high)
      for (const [side, list] of [[-1, left], [1, right]]) {
        let e = 0
        while (e < p.r + 0.05 && tarred(p.x + sin(h[i]) * side * (e + 0.03), p.z + cos(h[i]) * side * (e + 0.03)) && !solid(p.x + sin(h[i]) * side * (e + 0.03), p.z + cos(h[i]) * side * (e + 0.03), true, p.y)) e += 0.01
        list[i] = max(0.004, e)
      }
    // (it must not come back to where it has been)
    const key = cellKey(Math.floor(p.x / 0.6), Math.floor(p.z / 0.6))
    for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (const j of cells.get(cellKey(Math.floor(p.x / 0.6) + a, Math.floor(p.z / 0.6) + b)) || []) if (i - j > 34 && hypot(x[j] - p.x, z[j] - p.z) < 0.6 && Math.abs(y[j] - p.y) < 0.12) return null
    if (!cells.has(key)) cells.set(key, [])
    cells.get(key).push(i)
  }
  // (nowhere does it get wide or narrow from one step to the next)
  for (const list of [left, right])
    for (let k = 0; k < 2; k++) {
      for (let i = 1; i < n; i++) list[i] = min(list[i], list[i - 1] + 0.012)
      for (let i = n - 2; i >= 0; i--) list[i] = min(list[i], list[i + 1] + 0.012)
    }
  const zero = Math.round(COURSE.before / CSTEP),
    straight = (from, to) => {
      let lo = Infinity,
        hi = -Infinity
      for (let i = max(0, from); i <= min(n - 1, to); i++) {
        lo = min(lo, h[i])
        hi = max(hi, h[i])
      }
      return hi - lo
    }
  // the finish: on a straight bit
  let end = 0,
    best = Infinity
  for (let i = zero + COURSE.short / CSTEP; i < min(n - COURSE.after / CSTEP, zero + COURSE.long / CSTEP); i += 2) {
    if (min(left[i], right[i]) < 0.05 || pts[i].turn || deckAt(x[i], z[i]) || noGround(x[i], z[i], 0.1)) continue
    const bent = straight(i - 44, i + 30)
    if (bent > 0.4) continue
    const cost = Math.abs((i - zero) * CSTEP - COURSE.ideal) / 6 + bent * 4
    if (cost < best) [best, end] = [cost, i]
  }
  if (!end) return null
  // the bends: [{ m: where it begins, end, turn: how far round (left is positive) }]
  const bends = [],
    turning = (i) => (h[min(n - 1, i + 5)] - h[max(0, i - 5)]) / (10 * CSTEP)
  for (let i = zero; i < end; i++) {
    const k = turning(i)
    if (Math.abs(k) < 0.7) continue
    const from = i
    while (i < end && turning(i) * k > 0 && Math.abs(turning(i)) > 0.45) i++
    const turn = h[min(n - 1, i + 4)] - h[max(0, from - 4)]
    if (Math.abs(turn) > 0.5) bends.push({ m: (from - zero) * CSTEP, end: (i - zero) * CSTEP, turn })
  }
  const c = {
    n, zero, x, z, y, h, left, right, bends, pts,
    up: y.map((v, i) => v - roadY(x[i], z[i])), // (above the ground)
    length: (end - zero) * CSTEP,
    line: null, // the ideal line: how far right of the middle,
    v: null, // how fast it can be ridden,
    ideal: 0, // and in how many seconds
    box: [Infinity, -Infinity, Infinity, -Infinity],
    cells: new Map(),
    names: [],
    score: 0,
  }
  for (let i = 0; i < n; i++) {
    c.box = [min(c.box[0], x[i]), max(c.box[1], x[i]), min(c.box[2], z[i]), max(c.box[3], z[i])]
    const key = cellKey(Math.floor(x[i] / 0.5), Math.floor(z[i] / 0.5))
    if (!c.cells.has(key)) c.cells.set(key, [])
    c.cells.get(key).push(i)
    const name = i > zero && i < end && town.roadNames?.[pts[i].ri]
    if (name && !c.names.includes(name)) c.names.push(name)
  }
  idealLine(c)
  // the best ones have many bends, and pass something worth seeing
  const sights = town.landmarks.filter((l) => !l.inset && nearestOn(c, l.at[0], l.at[1], 1.4)).length,
    quick = c.length / (c.ideal = c.v.slice(zero, end).reduce((t, v) => t + CSTEP / max(v, 0.05), 0))
  c.score = min(bends.length, 11) + 1.4 * sights - Math.abs(c.length - COURSE.ideal) / 5 + 6 * quick
  return c
}
// the line with the gentlest bends that fits between the edges: each point is moved to where a bent strip of steel would
// lie, first in big steps, then in finer ones. And the speed it allows: as fast as the tyres hold in the bends, braking
// in time before them
function idealLine(c) {
  const { n, x, z, h, left, right } = c,
    w = new Float32Array(n),
    s = h.map(sin),
    k = h.map(cos),
    X = (i) => x[i] + s[i] * w[i],
    Z = (i) => z[i] + k[i] * w[i]
  for (const [step, rounds] of [[8, 200], [4, 120], [2, 70], [1, 40]]) {
    for (let r = 0; r < rounds; r++)
      for (let i = 2 * step; i < n - 2 * step; i += step) {
        const a = i - step,
          b = i + step,
          p = i - 2 * step,
          q = i + 2 * step,
          tx = (4 * (X(a) + X(b)) - X(p) - X(q)) / 6 - x[i],
          tz = (4 * (Z(a) + Z(b)) - Z(p) - Z(q)) / 6 - z[i]
        w[i] += (clamp(tx * s[i] + tz * k[i], -left[i], right[i]) - w[i]) * 0.9
      }
    if (step > 1)
      for (let i = 2 * step; i < n - 3 * step; i += step) {
        const half = step / 2
        w[i + half] = clamp((w[i] + w[i + step]) / 2, -left[i + half], right[i + half])
      }
  }
  const v = new Float32Array(n).fill(COURSE.top)
  for (let i = 4; i < n - 4; i++) {
    const a = atan2(Z(i - 4) - Z(i), X(i) - X(i - 4)),
      b = atan2(Z(i) - Z(i + 4), X(i + 4) - X(i)),
      bend = Math.abs(wrapped(b - a)) / (4 * CSTEP)
    v[i] = min(COURSE.top, Math.sqrt(COURSE.grip / max(bend, 0.01)))
  }
  for (let i = n - 2; i >= 0; i--) v[i] = min(v[i], Math.sqrt(v[i + 1] ** 2 + 2 * COURSE.brakes * CSTEP))
  c.line = w
  c.v = v
}
// a value along the course (m from the start line)
function along(c, list, m) {
  const i = clamp(m / CSTEP + c.zero, 0, c.n - 1.001),
    k = Math.floor(i)
  return list[k] + (list[k + 1] - list[k]) * (i - k)
}
// the point of the course next to a place: { m, w, away }, or null if it is further off than r, or on another level
// (counted from the ground there: a street up a hill is on many heights, but on one level).
// from, to: only between these (m)
function nearestOn(c, px, pz, r = 0.5, y = null, from = -Infinity, to = Infinity) {
  let best = -1,
    d2 = r * r
  const up = y === null ? 0 : y - roadY(px, pz),
    R = Math.ceil(r / 0.5),
    ci = Math.floor(px / 0.5),
    cj = Math.floor(pz / 0.5)
  for (let a = -R; a <= R; a++)
    for (let b = -R; b <= R; b++)
      for (const i of c.cells.get(cellKey(ci + a, cj + b)) || []) {
        const q = (c.x[i] - px) ** 2 + (c.z[i] - pz) ** 2
        if (q >= d2 || (y !== null && Math.abs(c.up[i] - up) > 0.07)) continue
        const m = (i - c.zero) * CSTEP
        if (m < from || m > to) continue
        d2 = q
        best = i
      }
  if (best < 0) return null
  const dx = px - c.x[best],
    dz = pz - c.z[best],
    h = c.h[best]
  return { i: best, m: (best - c.zero) * CSTEP + dx * cos(h) - dz * sin(h), w: dx * sin(h) + dz * cos(h), away: Math.sqrt(d2) }
}
// a course that begins on a straight street near you (within r), if there is one
function layCourse(px, pz, h, r = 8) {
  const starts = []
  for (const ln of lanes) {
    const box = (ln.road.box ||= boxOf(ln.road))
    if (ln.thin || ln.dead || ln.L < 2.4 || box[0] - r > px || box[1] + r < px || box[2] - r > pz || box[3] + r < pz) continue
    if (starts.some((s) => s.ln.road === ln.road && s.ln.dir === ln.dir)) continue
    const [n] = locate(ln.road, px, pz),
      about = ln.dir > 0 ? n : ln.L - n
    let near = null
    for (let d = max(COURSE.before + 0.1, about - r); d < min(ln.L - 0.7, about + r); d += 0.2) {
      if (ln.knots.some((t) => t.d > d - COURSE.before - 0.1 && t.d < d + 0.35)) continue
      const [x, z, a] = lineAt(ln, d),
        back = lineAt(ln, d - COURSE.before),
        on = lineAt(ln, d + 0.6)
      if (Math.abs(wrapped(a - back[2])) + Math.abs(wrapped(on[2] - a)) > 0.12 || deckAt(x, z) || deckAt(back[0], back[1]) || noGround(x, z, 0.1) || noGround(back[0], back[1], 0.1)) continue
      const [lo, hi] = ln.room(d, 0.0122)
      if (hi - lo < 0.14) continue
      const cost = hypot(x - px, z - pz) + 0.8 * (1 - cos(a - h)) + max(0, 0.26 - (hi - lo)) * 14
      if (!near || cost < near.cost) near = { ln, d, cost }
    }
    if (near && near.cost < r + 3) starts.push(near)
  }
  starts.sort((a, b) => a.cost - b.cost)
  starts.length = min(starts.length, 9)
  const rides = []
  for (const s of starts)
    for (let k = 0; k < 110; k++) {
      const q = rideAbout(s.ln, s.d - COURSE.before)
      if (q.far > COURSE.before + COURSE.short + COURSE.after) rides.push({ ...q, rate: min(q.bends, 11) + min(0, q.far - COURSE.ideal - 5) / 4 - s.cost * 0.3 + Math.random() * 1.5 })
    }
  rides.sort((a, b) => b.rate - a.rate)
  // the best of those that can be ridden
  let best = null
  for (let i = 0, good = 0; i < min(rides.length, 160) && good < 10; i++) {
    const c = makeCourse(rides[i].legs)
    if (!c) continue
    good++
    if (!best || c.score > best.score) best = c
  }
  // (out in the fields the nearest one may be further away)
  return best || (r < 30 ? layCourse(px, pz, h, r * 2) : null)
}

// ---- the town keeps off: whoever is on the course goes, nobody turns into it, in the side streets they wait, and nothing
// is parked along it ----
const CLOSED = { closed: true }
let closure = null
// how far a point is from the asphalt that the race needs (negative: on it), or null if that is nowhere near
function offCourse(c, x, z, y, r = 1) {
  const q = nearestOn(c, x, z, r, y)
  return q && q.away - max(c.left[q.i], c.right[q.i]) - 0.1
}
function closeStreets(c) {
  const shutWays = new Set(),
    places = [],
    [x0, x1, z0, z1] = c.box,
    around = (b, r) => b[0] - r < x1 && b[1] + r > x0 && b[2] - r < z1 && b[3] + r > z0
  closure = { course: c, gone: [], ways: shutWays, lanes: [], places }
  for (const ln of lanes) {
    if (!around((ln.road.box ||= boxOf(ln.road)), 0.5)) continue
    const runs = [],
      wide = ln.thin ? 0.012 : 0.035
    let lo = null
    for (let d = 0; ; ) {
      const [x, z] = lineAt(ln, d),
        off = offCourse(c, x, z, ln.up(ln.dir > 0 ? d : ln.L - d) + roadY(x, z) + 0.15 * LV),
        on = off !== null && off < wide
      if (on) lo ??= d
      if (lo !== null && (!on || d === ln.L)) {
        if (runs.length && lo - runs.at(-1)[1] < 0.6) runs.at(-1)[1] = d
        else runs.push([lo, d])
        lo = null
      }
      if (d === ln.L) break
      // (in big steps where it is far off)
      d = min(ln.L, d + (on ? 0.05 : max(0.05, (off ?? 0.9) - 0.1)))
    }
    if (!runs.length) continue
    ln.shut = runs
    closure.lanes.push([ln, ln.stops])
    ln.stops = [...ln.stops, ...runs.filter(([a]) => a > 0.12).map(([a]) => ({ d: max(0.02, a - (ln.thin ? 0.05 : 0.1)), n: 0, back: 0, ahead: 0, cl: CLOSED, phase: 0 }))].sort((p, q) => p.d - q.d)
  }
  // the ways that lead over it or into it
  for (const k of knots) {
    if (!nearestOn(c, k.x, k.z, 1.6)) continue
    for (const t of k.lanes) {
      if (!t.ln.knots.includes(t)) continue
      const wide = t.ln.thin ? 0.012 : 0.035,
        ways = waysOf(t) // (first: it finds t.pass as well)
      for (const K of t.pass ? [...ways, t.pass] : ways) {
        // (nor into a street that is closed a few steps further on: there is no room to wait in there)
        let over = !!K.to.shut?.some(([a, b]) => K.dm > a - (K === t.pass ? 0.05 : 0.42) && K.d0 < b)
        for (let i = 0; i < K.path.length && !over; i += 4) {
          const off = offCourse(c, K.path[i], K.path[i + 1], k.y + roadY(K.path[i], K.path[i + 1]) + 0.15 * LV, 0.5)
          over = off !== null && off < wide
        }
        if (!over) continue
        K.shut = true
        shutWays.add(K)
      }
    }
  }
  // off the course with them, and those who would have come here look for another way
  for (const ln of lanes)
    for (const q of [...ln.cars]) {
      const { x, z, y } = q.car.o.position,
        near = ln.shut?.some(([a, b]) => q.d > a - 0.12 - q.long - max(0.36, q.v * q.v * 1.3) && q.d < b + 0.3),
        off = near ? 0 : x > x0 - 1 && x < x1 + 1 && z > z0 - 1 && z < z1 + 1 && offCourse(c, x, z, y, 0.6)
      if (near || (typeof off === 'number' && off < q.long)) {
        if (q.free) mend(q)
        extras.has(q) ? dismiss(q) : setAside(q)
      } else if (q.plan.some((K) => K.shut)) forget(q)
    }
  for (const [i, { c: q }] of [...away.entries()].reverse()) if (away[i].to.shut?.some(([a]) => a < 1)) away[i].to = rim.find((ln) => ln.thin === q.car.kind.thin && !ln.dead && !ln.shut) || away[i].to
  // the parked ones
  for (const list of parkPlaces.values())
    for (const q of list) {
      if (q.x < x0 - 0.6 || q.x > x1 + 0.6 || q.z < z0 - 0.6 || q.z > z1 + 0.6) continue
      const off = offCourse(c, q.x, q.z, q.y, 0.6)
      if (off === null || off > (q.car ? 0.09 : 0.035)) continue
      if (q.by) clearAway(q.by)
      q.by = CLOSED
      places.push(q)
    }
  for (const p of parked) if (p.hit && offCourse(c, p.b.x, p.b.z, p.b.g) < 0.05 && offCourse(c, p.b.x, p.b.z, p.b.g) !== null) clearAway(p)
}
// out of the streets until the race is over
function setAside(q) {
  const { ln } = q
  forget(q)
  ln.cars.splice(ln.cars.indexOf(q), 1)
  q.car.visible = false
  closure.gone.push({ q, ln, d: q.d })
}
// (x, z: where you are; nobody turns up out of nothing right beside you)
function openStreets(x, z) {
  if (!closure) return
  const { gone, ways, lanes: shut, places } = closure
  closure = null
  for (const [ln, stops] of shut) {
    ln.stops = stops
    ln.shut = null
  }
  for (const K of ways) K.shut = false
  for (const q of places) if (q.by === CLOSED) q.by = null
  // (those who found no way on look again)
  for (const ln of lanes) for (const q of ln.cars) if (q.shut) q.shut = q.knotsOf = null
  for (const { q, ln, d } of gone) {
    const [u, w] = lineAt(ln, d),
      full = hypot(u - x, w - z) < 0.7 || ln.cars.some((o) => Math.abs(o.d - d) < o.long + q.long + 0.05)
    Object.assign(q, { v: q.pace * 0.6, turn: 0, hit: 0, pass: 0, held: 0, cross: 0, stuck: 0, shut: null, lastH: undefined, prev: null, then: time, every: 1 })
    if (full) {
      const to = rim.filter((o) => o.thin === ln.thin && !o.dead)
      if (to.length) away.push({ c: q, to: to[Math.floor(Math.random() * to.length)], t: time + 6 * Math.random() })
      continue
    }
    q.ln = ln
    q.d = d
    q.s = ln.home(d, q.wide)
    q.car.lean = q.car.tip = q.car.steer = 0
    let i = ln.cars.findIndex((o) => o.d < d)
    if (i < 0) i = ln.cars.length
    ln.cars.splice(i, 0, q)
    placeCar(q)
  }
}
