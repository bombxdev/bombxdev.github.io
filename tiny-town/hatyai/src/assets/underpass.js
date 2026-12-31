// ---- streets that pass under the railway ----
// town.underpasses: two streets go down below the ground, given as cross sections from wall to wall. town.railway: where the
// track lies higher than the ground, on a bank or on a bridge (both made by src/tools/underpasses.py). scene.js keeps them
// as `dips` and `mounds`; here is what they look like, how deep and how high they are at a point, and what they stop.

// one cross section after the other: { lx, lz: at the left wall, rx, rz: at the right one, d: how deep, w: how wide, nx, nz: the
// way on }
function dipFrom({ name, at, ways, rows }) {
  const list = rows.map(([lx, lz, rx, rz, d]) => {
    const w = hypot(rx - lx, rz - lz)
    return { lx, lz, rx, rz, d, w, nx: (rz - lz) / w, nz: -(rx - lx) / w }
  })
  if ((list[1].lx - list[0].lx) * list[0].nx + (list[1].lz - list[0].lz) * list[0].nz < 0) for (const r of list) (r.nx = -r.nx), (r.nz = -r.nz)
  const xs = list.flatMap((r) => [r.lx, r.rx]),
    zs = list.flatMap((r) => [r.lz, r.rz]),
    dip = { name, at, ways, rows: list, deep: max(...list.map((r) => r.d)), box: [min(...xs), max(...xs), min(...zs), max(...zs)], quads: [] }
  // the ground it leaves open, in as few pieces as its walls allow (it ends within their thickness: at their very face the
  // ground would shine through as a thin line)
  const straight = (i, k) =>
    ['l', 'r'].every((s) => {
      const a = list[i],
        ex = list[k][s + 'x'] - a[s + 'x'],
        ez = list[k][s + 'z'] - a[s + 'z']
      return list.slice(i + 1, k).every((q) => Math.abs((q[s + 'x'] - a[s + 'x']) * ez - (q[s + 'z'] - a[s + 'z']) * ex) < 0.002 * hypot(ex, ez))
    })
  for (let i = 0, j; i < list.length - 1; i = j) {
    j = i + 1
    while (j + 1 < list.length && straight(i, j + 1)) j++
    const [a, b] = [list[i], list[j]],
      edge = (r, s, k) => [r[s + 'x'] + ((k * (r.rx - r.lx)) / r.w) * 0.006, r[s + 'z'] + ((k * (r.rz - r.lz)) / r.w) * 0.006]
    dip.quads.push([edge(a, 'l', -1), edge(b, 'l', -1), edge(b, 'r', 1), edge(a, 'r', 1)])
  }
  // the streets go down with it
  for (const ri of ways.flat()) {
    const road = roads[ri],
      before = lift[ri],
      deep = table(0, road.length, 0.05, (n) => {
        const [x, z] = road.at(n)
        return depthIn(dip, x, z)
      })
    lift[ri] = (n) => before(n) - deep(n)
  }
  return dip
}
// where a point lies in a dip: d: how deep it is there, u: how far across from the left wall (0) to the right one (1), or beyond,
// p, q: the rows before and behind it. null: neither in it nor beside it (pad: how far beside counts)
function placeIn({ box, rows }, x, z, pad = 0) {
  if (x < box[0] - pad || x > box[1] + pad || z < box[2] - pad || z > box[3] + pad) return null
  const past = (r) => (x - r.lx) * r.nx + (z - r.lz) * r.nz
  let a = 0,
    b = rows.length - 1
  if (past(rows[a]) < 0 || past(rows[b]) > 0) return null
  while (b - a > 1) {
    const m = (a + b) >> 1
    if (past(rows[m]) >= 0) a = m
    else b = m
  }
  const p = rows[a],
    q = rows[b],
    t = past(p) / (past(p) - past(q) || 1),
    lx = mix(p.lx, q.lx, t),
    lz = mix(p.lz, q.lz, t),
    ex = mix(p.rx, q.rx, t) - lx,
    ez = mix(p.rz, q.rz, t) - lz
  return { d: mix(p.d, q.d, t), u: ((x - lx) * ex + (z - lz) * ez) / (ex * ex + ez * ez), w: hypot(ex, ez), p, q }
}
// how deep a dip is at a point: 0 beside it
function depthIn(dip, x, z) {
  const o = placeIn(dip, x, z)
  return !o || o.u < 0 || o.u > 1 ? 0 : o.d
}
// how far the ground lies below the rest of the town at a point
function dipAt(x, z) {
  for (const dip of dips) {
    const d = depthIn(dip, x, z)
    if (d) return d
  }
  return 0
}
// What it is for a vehicle at height y: 0: nothing is there, 1: it is down in it and free to go; or the wall in its way (the edge,
// for one that is up on the ground), as the direction in which it pushes back: [x, z]
function dipWall(x, z, y) {
  for (const dip of dips) {
    const o = placeIn(dip, x, z, 0.15)
    if (!o) continue
    const { d, u, w, p, q } = o,
      inside = u >= 0 && u <= 1
    // (its wheels are not all at one height: some way up or down is no wall)
    if (inside ? y <= 0.019 - d : y >= -0.006 || max(-u, u - 1) * w > 0.15) return inside ? 1 : 0
    const s = u < 0.5 ? 'l' : 'r',
      ex = q[s + 'x'] - p[s + 'x'],
      ez = q[s + 'z'] - p[s + 'z'],
      // (towards the other wall from inside, away from it from outside)
      k = (Math.sign(ex * (p.rz - p.lz) - ez * (p.rx - p.lx)) * (s === 'l' ? 1 : -1) * (inside ? -1 : 1)) / hypot(ex, ez)
    return [-ez * k, ex * k]
  }
  return 0
}
// the parts of a flat piece (corners [x, z, …]) that no dip takes away
function besideDips(poly) {
  let list = [poly]
  const size = (p) => Math.abs(p.reduce((n, v, i) => n + v[0] * p[(i + 1) % p.length][1] - p[(i + 1) % p.length][0] * v[1], 0))
  for (const { box, quads } of dips) {
    if ([(v) => v[0] < box[0], (v) => v[0] > box[1], (v) => v[1] < box[2], (v) => v[1] > box[3]].some((f) => poly.every(f))) continue
    for (const quad of quads)
      list = list.flatMap((whole) => {
        const turn = Math.sign((quad[1][0] - quad[0][0]) * (quad[2][1] - quad[0][1]) - (quad[1][1] - quad[0][1]) * (quad[2][0] - quad[0][0])),
          out = []
        let rest = whole
        for (let i = 0; i < 4; i++) {
          const [ax, az] = quad[i],
            [bx, bz] = quad[(i + 1) % 4],
            inner = (v) => ((bx - ax) * (v[1] - az) - (bz - az) * (v[0] - ax)) * turn,
            beyond = cutPiece(rest, (v) => -inner(v))
          rest = cutPiece(rest, inner)
          // (nothing of it lies in this one)
          if (rest.length < 3 || size(rest) < 1e-7) return [whole]
          if (beyond.length > 2 && size(beyond) > 1e-8) out.push(beyond)
        }
        return out
      })
  }
  return list
}

// ---- the railway on its banks and bridges ----
// a stretch of a rail that lies higher than the ground: `up(n)` how high, `at(n, off)` a point beside it, `rows` the places
// along it where something changes { n, y, l, r: how far the foot of the bank reaches }, one of them at every bend
function moundFrom({ rail, rows, bridges }) {
  const route = rails[rail],
    from = rows[0][0],
    to = rows.at(-1)[0]
  const read = (n) => {
    let i = 1
    while (i < rows.length - 1 && rows[i][0] < n) i++
    const [a, b] = [rows[i - 1], rows[i]],
      t = clamp((n - a[0]) / (b[0] - a[0]), 0, 1)
    return { n, y: mix(a[1], b[1], t), l: mix(a[2], b[2], t), r: mix(a[3], b[3], t) }
  }
  const at = (n, off) => {
    const i = max(0, route.parts.findIndex((p) => n <= p.end + 1e-6)),
      p = route.parts[i],
      q = route.parts[i + 1],
      x = p.x + p.c * (n - p.start),
      z = p.z - p.s * (n - p.start)
    if (!q || p.end - n > 1e-4) return [x + p.s * off, z + p.c * off]
    // (on a bend: along the line that halves its angle)
    const s = p.s + q.s,
      c = p.c + q.c,
      k = (off * 2) / (s * s + c * c)
    return [x + s * k, z + c * k]
  }
  const over = (n) => bridges.find((b) => n >= b.from && n <= b.to),
    ns = new Set(rows.map((r) => r[0]))
  for (const p of route.parts) if (p.start > from + 0.01 && p.start < to - 0.01) ns.add(p.start)
  for (const b of bridges) for (let k = 1, N = Math.round((b.to - b.from) / 0.15); k < N; k++) ns.add(mix(b.from, b.to, k / N))
  const list = [...ns].sort((a, b) => a - b).filter((n, i, all) => !i || n - all[i - 1] > 0.004)
  return { rail, route, from, to, bridges, over, at, up: (n) => (n < from || n > to ? 0 : read(n).y), rows: list.map(read) }
}
// how high the track of a rail lies above the ground
function riseAt(rail, n) {
  for (const m of mounds) if (m.rail === rail && n >= m.from && n <= m.to) return m.up(n)
  return 0
}
// a rail in pieces that are straight and of one gradient: { x, z: the middle, a, y, l: how long, pitch, n }. every: only the places
// that far apart, for the sleepers
function railBits(i, every) {
  const rail = rails[i],
    bits = [],
    add = (n, n0, n1) => {
      const [x, z, a] = rail.at(n),
        [y0, y1] = [riseAt(i, n0), riseAt(i, n1)]
      bits.push({ x, z, a, n, y: (y0 + y1) / 2 + (y0 + y1 > 0 ? 0.0012 : 0), l: n1 - n0, pitch: atan2(y1 - y0, n1 - n0) })
    }
  if (every) for (let n = every / 2; n < rail.length; n += every) add(n, max(0, n - every / 3), min(rail.length, n + every / 3))
  else {
    const cuts = [...rail.parts.map((p) => p.start), rail.length, ...mounds.filter((m) => m.rail === i).flatMap((m) => m.rows.map((r) => r.n))].sort((a, b) => a - b)
    for (let k = 1; k < cuts.length; k++) if (cuts[k] - cuts[k - 1] > 1e-3) add((cuts[k] + cuts[k - 1]) / 2, cuts[k - 1], cuts[k])
  }
  return bits
}
// the raised railway at a point: { m, n: how far along the rail, off: how far to its right, over: the bridge, if it is one, y: how
// high the track lies there, top: and the bank under that very point }. pad: also so far beside it
function railwayAt(x, z, pad = 0) {
  for (const m of mounds) {
    if (!m.box) {
      const p = m.rows.flatMap(({ n, l, r }) => [m.at(n, -l), m.at(n, r)])
      m.box = [min(...p.map((q) => q[0])), max(...p.map((q) => q[0])), min(...p.map((q) => q[1])), max(...p.map((q) => q[1]))]
    }
    if (x < m.box[0] - pad || x > m.box[1] + pad || z < m.box[2] - pad || z > m.box[3] + pad) continue
    const [n, off, away] = locate(m.route, x, z, m.from, m.to)
    if (n < m.from || n > m.to || away > 0.4 + pad) continue
    const over = m.over(n)
    let i = 1
    while (i < m.rows.length - 1 && m.rows[i].n < n) i++
    const a = m.rows[i - 1],
      b = m.rows[i],
      t = clamp((n - a.n) / (b.n - a.n), 0, 1),
      half = over ? TRACK.deck : off < 0 ? mix(a.l, b.l, t) : mix(a.r, b.r, t)
    if (Math.abs(off) > half + pad) continue
    const y = mix(a.y, b.y, t)
    return { m, n, off, over, y, top: over ? y : y * clamp((half - Math.abs(off)) / max(half - TRACK.top, 0.001), 0, 1) }
  }
  return null
}
// where nothing may be put up on the ground: in a dip, on a bank, or under a bridge of the railway
function noGround(x, z, pad = 0.02) {
  return dipAt(x, z) > 0 || !!railwayAt(x, z, pad)
}
// how far from the middle of its street a pole stands that belongs `off` beside it. Where the street is down in a dip: up on the
// edge, behind the wall (0: there is none on this side, only the other carriageway)
function behindWall(road, n, side, off) {
  if (!dipAt(...road.at(n, side * off))) return off
  for (let o = off; o < off + 0.13; o += 0.004) if (!dipAt(...road.at(n, side * o))) return o + 0.022
  return 0
}
// does a wire from one pole to another run through the raised railway?
function throughBank(p, q) {
  for (let i = 0; i <= 12; i++) if (railwayAt(mix(p.x, q.x, i / 12), mix(p.z, q.z, i / 12), 0.02)?.y > 0.03) return true
  return false
}

// Everything of it that is drawn: one mesh for the ways (the street in the dip, the ballast on the banks), one for walls,
// banks and bridges. What people can stand on or bump into are the same triangles (firm: a list for each square of 4 x 4,
// see the end of this file); vehicles have outlines (posts)
function buildUnderpasses(firm) {
  if (!dips.length && !mounds.length) return
  const MADE = { steel: 0, concrete: 1, earth: 2 }
  const ways = { pos: [], col: [], rd: [] },
    rest = { pos: [], col: [], look: [] },
    tones = new Map(),
    tone = (hex, k = 1) => {
      if (!tones.has(hex)) tones.set(hex, new T.Color(hex))
      const { r, g, b } = tones.get(hex)
      return [r * k, g * k, b * k]
    },
    blend = (p, q, f) => p.map((v, i) => mix(v, q[i], f)),
    keep = (corners) => {
      const key = cellKey(Math.floor(corners[0][0] / 4), Math.floor(corners[0][2] / 4))
      if (!firm.has(key)) firm.set(key, [])
      for (const v of corners) firm.get(key).push(...v)
    },
    // (four corners in a row; tint: one colour, or one for each corner; what: MADE.steel, .concrete or .earth, and how far along
    // it each corner is)
    quad = (a, b, c, d, tint, what = MADE.steel, ns = [0, 0, 0, 0]) => {
      const t = Array.isArray(tint[0]) ? tint : [tint, tint, tint, tint],
        list = [a, b, c, a, c, d]
      list.forEach((v, i) => {
        const k = [0, 1, 2, 0, 2, 3][i]
        rest.pos.push(...v)
        rest.col.push(...t[k])
        rest.look.push(ns[k], what)
      })
      keep(list)
    },
    way = (a, b, c, d, rds, tint, walk) => {
      const list = [a, b, c, a, c, d]
      list.forEach((v, i) => {
        const k = [0, 1, 2, 0, 2, 3][i]
        ways.pos.push(...v)
        ways.rd.push(...rds[k])
        ways.col.push(...(Array.isArray(tint[0]) ? tint[k] : tint))
      })
      if (walk) keep(list)
    },
    post = (points, top, more) => posts.push(Object.assign(points, { top, wheels: true }, more))
  const CONCRETE = 0xb3b2ac,
    LIGHT = 0xc8c6be,
    STONE = 0x9b9992,
    GRASS = 0x9eb66b, // (as the board)
    STEEL = 0x4b5054,
    BLACK = 0x24262b,
    WALL = 0.012,
    HIGH = 0.024
  // the bridges over a point: how high their underside lies, and how dark it is below them (0 … 1)
  const decks = mounds.flatMap((m) => m.bridges.map((b) => ({ m, b, mid: m.at((b.from + b.to) / 2, 0), far: (b.to - b.from) / 2 + 0.3 })))
  const lidAt = (x, z, pad = 0) => {
    let low = Infinity,
      dark = 0
    for (const { m, b, mid, far } of decks) {
      if (hypot(x - mid[0], z - mid[1]) > far + pad) continue
      const [n, off] = locate(m.route, x, z, b.from, b.to)
      if (n < b.from || n > b.to) continue
      const beside = Math.abs(off) - TRACK.deck
      if (beside <= pad) low = min(low, m.up(n) - TRACK.thick)
      dark = max(dark, clamp(1 - beside / 0.07, 0, 1))
    }
    return { low, dark }
  }

  // ---- the streets below the ground
  for (const dip of dips) {
    const [LV_ROAD, LV_PAVE] = [0.15 * LV, 0.127 * LV],
      fine = dip.rows.flatMap((q, i) => {
        const p = dip.rows[i - 1]
        return p ? [{ ...q, lx: (p.lx + q.lx) / 2, lz: (p.lz + q.lz) / 2, rx: (p.rx + q.rx) / 2, rz: (p.rz + q.rz) / 2, d: (p.d + q.d) / 2, w: (p.w + q.w) / 2 }, q] : [q]
      }),
      // (how far along each row is)
      far = [0],
      spot = (q, u, y) => [mix(q.lx, q.rx, u / q.w), y, mix(q.lz, q.rz, u / q.w)],
      // the kerb of a carriageway stands this far from its middle, and its asphalt ends there
      [kerb, half] = roadW(dip.ways[0][0]).map((v) => v / 2),
      out = kerb + 0.003,
      // (the piece of the chain of roads that runs through here)
      roadAt = (q, k) => {
        const [x, , z] = spot(q, k ? q.w - out : out, 0)
        let best = null
        for (const ri of dip.ways[k]) {
          const [n, , away] = locate(roads[ri], x, z)
          if (!best || away < best.away) best = { ri, n, away }
        }
        return best
      },
      // (the parapet: where it is not deep yet, only the edge of the pavement)
      top = fine.map((q) =>
        [0, 1].map((k) => {
          const [x, , z] = spot(q, k ? q.w + WALL / 2 : -WALL / 2, 0)
          return min(mix(0.0032, HIGH, smoothstep(clamp((q.d - 0.012) / 0.014, 0, 1))), lidAt(x, z, 0.01).low - 0.0008)
        }),
      )
    for (let i = 1; i < fine.length; i++) far.push(far[i - 1] + hypot(fine[i].lx - fine[i - 1].lx, fine[i].lz - fine[i - 1].lz))
    for (let i = 1; i < fine.length; i++) {
      const p = fine[i - 1],
        q = fine[i]
      for (const k of [0, 1]) {
        const { ri } = roadAt({ ...q, lx: (p.lx + q.lx) / 2, lz: (p.lz + q.lz) / 2, rx: (p.rx + q.rx) / 2, rz: (p.rz + q.rz) / 2, w: (p.w + q.w) / 2 }, k),
          { kind } = surfaceOf[ri],
          // where on its road a row lies, and the two strips of it: pavement and asphalt, from the wall to the middle
          on = [p, q].map((r) => {
            const [x, , z] = spot(r, k ? r.w - out : out, 0),
              [n] = locate(roads[ri], x, z)
            return { n, gap: gapAt(ri, n), u: [0, out - half, r.w / 2].map((u) => (k ? r.w - u : u)), r }
          })
        for (const [s, x0, x1, what, hex, y] of [
          [0, -out, -half, KIND.median, TONE.pave, LV_PAVE],
          [1, -half, half, kind, TONE.asphalt, LV_ROAD],
        ]) {
          const corners = [[on[0], s, x0], [on[1], s, x0], [on[1], s + 1, x1], [on[0], s + 1, x1]].map(([o, j, x]) => ({ v: spot(o.r, o.u[j], y - o.r.d), rd: [x, o.n, o.gap, what + half] }))
          way(...corners.map((c) => c.v), corners.map((c) => c.rd), corners.map((c) => tone(hex, 1 - 0.5 * lidAt(c.v[0], c.v[2]).dark)))
        }
        // its wall, and the parapet on top of it
        const face = (r, w, y) => spot(r, k ? r.w + w : -w, y),
          [a, b] = [top[i - 1][k], top[i][k]],
          lit = (r) => 1 - 0.45 * lidAt(...[0, 2].map((j) => face(r, 0, 0)[j])).dark
        const ns = [far[i - 1], far[i], far[i], far[i - 1]]
        quad(face(p, 0, -p.d - 0.002), face(q, 0, -q.d - 0.002), face(q, 0, b), face(p, 0, a), [tone(CONCRETE, 0.62 * lit(p)), tone(CONCRETE, 0.62 * lit(q)), tone(CONCRETE, lit(q)), tone(CONCRETE, lit(p))], MADE.concrete, ns)
        quad(face(p, 0, a), face(q, 0, b), face(q, WALL, b), face(p, WALL, a), tone(LIGHT))
        quad(face(p, WALL, a), face(q, WALL, b), face(q, WALL, -0.004), face(p, WALL, -0.004), tone(CONCRETE, 0.9), MADE.concrete, ns)
      }
    }
  }

  // ---- the banks and the bridges
  for (const m of mounds) {
    const { rows } = m,
      T_ = TRACK.top,
      B_ = TRACK.bed,
      Dk = TRACK.deck,
      P = (r, off, y) => {
        const [x, z] = m.at(r.n, off)
        return [x, y, z]
      },
      lie = 0.0012, // (the ballast over the earth)
      // grass where the bank has room to slope, a wall where it has none
      soft = (r, foot) => (foot - T_) / max(r.y, 0.004) > 0.5,
      cap = (r, turn) => {
        // the end of a bank, at a bridge
        const [a, b, c, d] = [P(r, -r.l, -0.004), P(r, -T_, r.y), P(r, T_, r.y), P(r, r.r, -0.004)],
          foot = tone(CONCRETE, 0.7),
          head = tone(CONCRETE, 0.95)
        quad(...(turn ? [a, b, c, d] : [d, c, b, a]), [foot, head, head, foot], MADE.concrete, turn ? [-r.l, -T_, T_, r.r] : [r.r, T_, -T_, -r.l])
      }
    for (let i = 1; i < rows.length; i++) {
      const p = rows[i - 1],
        q = rows[i],
        bridge = m.bridges.find((b) => p.n >= b.from - 1e-6 && q.n <= b.to + 1e-6)
      // the ballast, with the sleepers in it
      const w = bridge ? Dk - 0.006 : T_
      way(P(p, -w, p.y + lie), P(q, -w, q.y + lie), P(q, w, q.y + lie), P(p, w, p.y + lie), [[-w, p.n], [-w, q.n], [w, q.n], [w, p.n]].map((v) => [...v, bridge ? 1 : 9, KIND.track + B_]), tone(TONE.ballast), true)
      if (!bridge) {
        for (const [s, k] of [[-1, 'l'], [1, 'r']]) {
          const [a, b] = [p[k], q[k]]
          const grass = soft(p, a) || soft(q, b),
            [foot, head] = grass ? [tone(GRASS, 0.9), tone(GRASS)] : [tone(STONE, 0.8), tone(STONE)]
          quad(P(p, s * a, -0.004), P(q, s * b, -0.004), P(q, s * T_, q.y + lie), P(p, s * T_, p.y + lie), [foot, foot, head, head], grass ? MADE.earth : MADE.concrete, [p.n, q.n, q.n, p.n])
        }
        const high = max(p.y, q.y)
        if (high > 0.004) post([P(p, -p.l, 0), P(q, -q.l, 0), P(q, q.r, 0), P(p, p.r, 0)].map(([x, , z]) => [x, z]), high, { bank: true })
        continue
      }
      const low = TRACK.thick,
        slab = bridge.look === 'slab',
        side = slab ? tone(CONCRETE) : tone(bridge.look === 'truss' ? BLACK : STEEL),
        dark = slab ? tone(CONCRETE, 0.42) : tone(0x34383b),
        rim = slab ? 0.016 : bridge.look === 'truss' ? 0.012 : 0.028
      quad(P(p, -Dk, p.y - low), P(q, -Dk, q.y - low), P(q, Dk, q.y - low), P(p, Dk, p.y - low), dark)
      for (const s of [-1, 1]) {
        const E = s * Dk,
          I = s * (Dk - 0.006),
          drop = slab ? low : low + 0.002
        quad(P(p, E, p.y - drop), P(q, E, q.y - drop), P(q, E, q.y + rim), P(p, E, p.y + rim), side, slab ? MADE.concrete : MADE.steel, [p.n, q.n, q.n, p.n])
        quad(P(p, E, p.y + rim), P(q, E, q.y + rim), P(q, I, q.y + rim), P(p, I, p.y + rim), side.map((v) => v * 1.25))
        quad(P(p, I, p.y + lie), P(q, I, q.y + lie), P(q, I, q.y + rim), P(p, I, p.y + rim), side.map((v) => v * 0.9))
      }
    }
    // where the bank ends: at the bridges, and where the town does
    for (const b of m.bridges) {
      const [p, q] = [rows.find((r) => Math.abs(r.n - b.from) < 1e-6), rows.find((r) => Math.abs(r.n - b.to) < 1e-6)]
      cap(p, true)
      cap(q, false)
      finishBridge(m, b, { quad, tone, P, lidAt, post })
    }
    if (rows[0].y > 0.01) cap(rows[0], false)
    if (rows.at(-1).y > 0.01) cap(rows.at(-1), true)
  }
  // (in squares of the town, so that only those in view are drawn)
  const squares = [ways, rest].flatMap((all) => {
    const by = new Map(),
      size = { pos: 3, col: 3, rd: 4, look: 2 }
    for (let i = 0, n = all.pos.length / 9; i < n; i++) {
      const key = cellKey(Math.floor(all.pos[i * 9] / 20), Math.floor(all.pos[i * 9 + 2] / 20))
      if (!by.has(key)) by.set(key, Object.fromEntries(Object.keys(all).map((k) => [k, []])))
      const part = by.get(key)
      for (const k in all) for (let j = i * 3 * size[k]; j < (i + 1) * 3 * size[k]; j++) part[k].push(all[k][j])
    }
    return [...by.values()]
  })
  for (const part of squares) {
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(part.pos, 3))
    geo.setAttribute('color', new T.Float32BufferAttribute(part.col, 3))
    if (part.rd) geo.setAttribute('rd', new T.Float32BufferAttribute(part.rd, 4))
    else geo.setAttribute('look', new T.Float32BufferAttribute(part.look, 2))
    geo.computeVertexNormals()
    // (the ways throw no shadow, like the decks of the bridges: seen from high above they would only stripe themselves)
    const mesh = new T.Mesh(geo, part.rd ? surfaceMaterial({ flatShading: true }) : bankMaterial())
    mesh.castShadow = !part.rd
    mesh.receiveShadow = true
    scene.add(mesh)
  }
  openBoard()
}
// walls of concrete, the grass on the banks, steel: what they look like from close by. look: how far along, what it is made of
function bankMaterial() {
  const mat = new T.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: T.DoubleSide })
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uGrain = { value: grain }
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec2 look;\nvarying vec2 vLook;\nvarying vec3 vDtl;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvLook = look;\nvDtl = (modelMatrix * vec4(transformed, 1.0)).xyz;')
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec2 vLook;\nvarying vec3 vDtl;\nuniform sampler2D uGrain;${COVER}`)
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        {
          vec2 P = vDtl.xz;
          float n = vLook.x, up = vDtl.y, fw = fwidth(P.x) + fwidth(P.y) + fwidth(up),
            close = 1.0 - smoothstep(0.02, 0.07, fw), closer = 1.0 - smoothstep(0.004, 0.013, fw);
          vec3 c = diffuseColor.rgb;
          if (vLook.y > 1.5) {
            // the grass of the banks, like that of the ground around them, with some bare earth
            vec4 g1 = texture2D(uGrain, P * 0.140625), g2 = texture2D(uGrain, P * 0.6), g3 = texture2D(uGrain, P * 2.9 + up);
            c = mix(c, c * vec3(1.16, 1.02, 0.72), smoothstep(0.45, 0.8, g1.g * 0.6 + g2.r * 0.4) * 0.7);
            c *= 1.0 + (g1.r * 0.55 + g2.g * 0.45 - 0.5) * close * 0.4 + (g3.b - 0.5) * closer * 0.55;
            c = mix(c, vec3(0.32, 0.25, 0.15) * (0.7 + 0.6 * g3.b), close * 0.5 * smoothstep(0.62, 0.74, g2.b * 0.6 + g3.r * 0.4));
          } else if (vLook.y > 0.5) {
            // concrete, cast in lengths of six metres: joints, stains, and what the rain has washed down from the top
            float stain = texture2D(uGrain, vec2(n * 1.7 + up * 0.6, up * 2.9)).g, streak = texture2D(uGrain, vec2(n * 4.3, up * 0.9 + 0.4)).r,
              slab = floor(n / 0.15 + 0.5), fine = texture2D(uGrain, vec2(n * 5.1, up * 5.1)).b;
            c *= 1.0 + close * (0.24 * (stain - 0.5) + 0.12 * (toss(vec2(slab, 3.7)) - 0.5)) + closer * 0.16 * (fine - 0.5);
            c *= 1.0 - 0.09 * close * smoothstep(0.62, 0.8, streak);
            // (the boards it was cast between: a fine line every 1.2 m of height)
            c *= 1.0 - 0.13 * closer * band(fract(up / 0.029) * 0.029, 0.0, 0.0007, max(fwidth(up), 1e-5));
            c *= 1.0 - 0.45 * band(fract(n / 0.15 + 0.5) * 0.15, 0.0738, 0.0762, max(fwidth(n), 1e-5));
          } else c *= 1.0 + close * 0.16 * (texture2D(uGrain, vec2(n + P.x + P.y, up) * 1.4).g - 0.5);
          diffuseColor.rgb = c;
        }`,
      )
  }
  mat.customProgramCacheKey = () => 'banks'
  return mat
}
// what a bridge has besides its deck: piers, the steel of a truss, ribs and warning stripes, lamps underneath, and the shelf of
// concrete between the wall of a dip and the bank
function finishBridge(m, b, { quad, tone, P, lidAt, post }) {
  const Dk = TRACK.deck,
    low = TRACK.thick,
    mid = m.at((b.from + b.to) / 2, 0),
    dip = dips.find((d) => depthIn(d, ...mid)),
    at = (n) => {
      const [x, z] = m.at(n, 0)
      return [x, z, m.route.at(n)[2], m.up(n)]
    }
  for (const n of b.piers) {
    const [x, z, a, y] = at(n),
      foot = shoreAt(x, z) < 0 ? BED : 0,
      top = y - low,
      f = frame(x, z, a)
    f(0, (top + foot) / 2 - 0.004, 0, 0.034, top - foot, 0.15, 0xb3b2ac)
    f(0, top - 0.009, 0, 0.046, 0.018, Dk * 2 - 0.02, 0xbfbdb6)
    const c = cos(a),
      s = sin(a)
    posts.push(Object.assign([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, w]) => [x + c * u * 0.019 + s * w * 0.077, z - s * u * 0.019 + c * w * 0.077]), { top }))
  }
  if (b.look === 'truss') {
    // black steel round the track, high enough for a train
    const N = Math.round((b.to - b.from) / 0.13),
      l = (b.to - b.from) / N,
      HIGH = 0.2,
      black = 0x24262b
    for (let k = 0; k <= N; k++) {
      const n = b.from + k * l,
        [x, z, a, y] = at(n),
        f = frame(x, z, a, y),
        end = k === 0 || k === N
      for (const s of [-1, 1]) {
        if (!end) f(0, HIGH / 2, s * (Dk + 0.004), 0.008, HIGH, 0.008, black)
        if (k === N) continue
        const g = frame(...at(n + l / 2).slice(0, 3), y),
          long = hypot(l, HIGH)
        if (k > 0 && k < N - 1) g(0, HIGH, s * (Dk + 0.004), l + 0.004, 0.011, 0.011, black)
        g(0, 0.006, s * (Dk + 0.004), l + 0.004, 0.014, 0.011, black)
        // (the diagonals lean towards the middle of the bridge, the first and the last one close its ends)
        g(0, HIGH / 2, s * (Dk + 0.004), long, 0.009, 0.007, black, cube, 0, 0, (k < N / 2 ? 1 : -1) * atan2(HIGH, l))
      }
      if (!end) f(0, HIGH, 0, 0.009, 0.009, Dk * 2, black)
    }
  } else if (b.look === 'girder')
    for (let k = 0, N = Math.round((b.to - b.from) / 0.09); k <= N; k++) {
      const [x, z, a, y] = at(mix(b.from + 0.004, b.to - 0.004, k / N))
      for (const s of [-1, 1]) frame(x, z, a, y)(0, 0.002, s * (Dk + 0.002), 0.004, 0.048, 0.005, 0x41464a)
    }
  // yellow and black over the street, on the side that comes towards you
  const STRIPE = 0.022
  for (const s of [-1, 1])
    for (let n = b.from + 0.02, k = 0; n < b.to - 0.03; n += STRIPE, k++) {
      const [x, z] = m.at(n, s * Dk)
      if (!(dipAt(x, z) > 0 || nearStreet(x, z, -0.012)) || shoreAt(x, z) < 0) continue
      const e = s * (Dk + (b.look === 'slab' ? 0.0008 : 0.0048)),
        y = m.up(n) - low - 0.0022,
        h = 0.0125,
        lean = 0.009
      quad(P({ n }, e, y), P({ n: n + STRIPE }, e, y), P({ n: min(b.to, n + STRIPE + lean) }, e, y + h), P({ n: min(b.to, n + lean) }, e, y + h), tone(k % 2 ? 0x1f2123 : 0xe7b416))
    }
  if (!dip) return
  // the shelf: what lies under the bridge between the street down there and the bank
  const STEP = 0.03,
    N = Math.ceil((b.to - b.from) / STEP),
    M = 8,
    open = (n, off) => {
      const [x, z] = m.at(clamp(n, b.from, b.to), off)
      return depthIn(dip, x, z) > 0
    },
    n = (i) => mix(b.from, b.to, i / N),
    o = (j) => mix(-Dk, Dk, j / M),
    solidAt = (i, j) => i >= 0 && i < N && j >= 0 && j < M && [0, 1].every((p) => [0, 1].every((q) => !open(n(i + p), o(j + q)))),
    wall = tone(0xb3b2ac, 0.6)
  for (let i = 0; i < N; i++)
    for (let j = 0; j < M; j++) {
      if (!solidAt(i, j)) continue
      const y = (r) => m.up(r) - low + 0.0005
      const side = (n0, o0, n1, o1) => quad(P({ n: n0 }, o0, -0.004), P({ n: n1 }, o1, -0.004), P({ n: n1 }, o1, y(n1)), P({ n: n0 }, o0, y(n0)), wall, 1, [n0 + o0, n1 + o1, n1 + o1, n0 + o0])
      if (!solidAt(i, j - 1)) side(n(i), o(j), n(i + 1), o(j))
      if (!solidAt(i, j + 1)) side(n(i), o(j + 1), n(i + 1), o(j + 1))
      if (i && !solidAt(i - 1, j)) side(n(i), o(j), n(i), o(j + 1))
      if (i < N - 1 && !solidAt(i + 1, j)) side(n(i + 1), o(j), n(i + 1), o(j + 1))
    }
  // no way through beside it, for anything on wheels up on the ground
  post([m.at(b.from, -Dk), m.at(b.to, -Dk), m.at(b.to, Dk), m.at(b.from, Dk)], m.up(b.from) + 0.03)
  // two rows of lamps along the walls
  for (let q = 0.1; q < b.to - b.from; q += 0.06)
    for (const s of [-0.6, 0, 0.6]) {
      const [x, z] = m.at(b.from + q, s * Dk)
      if (!depthIn(dip, x, z)) continue
      const near = [0, PI / 2, PI, -PI / 2].map((t) => m.route.at(b.from + q)[2] + t).some((t) => !depthIn(dip, x + cos(t) * 0.05, z - sin(t) * 0.05))
      if (!near) continue
      frame(x, z, m.route.at(b.from + q)[2])(0, m.up(b.from + q) - low - 0.002, 0, 0.012, 0.003, 0.04, 'lamp')
      q += 0.1
      break
    }
}
// The hole in the board for them, on the map: a sheet that is not seen marks the dots where the board is not to be drawn. (In
// the drive the ground has a way of its own to stay open, for the canals: water.js, pack.js.) The hills' triangles are left
// out there, they lie just under the board where the town is flat
function openBoard() {
  if (!dips.length) return
  const pos = dips.flatMap(({ quads }) => quads.flatMap(([a, b, c, d]) => [a, b, c, a, c, d].flatMap(([x, z]) => [x, 0.0002, z]))),
    geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  const sheet = new T.Mesh(geo, new T.MeshBasicMaterial({ side: T.DoubleSide, colorWrite: false, depthWrite: false, stencilWrite: true, stencilRef: 4, stencilWriteMask: 4, stencilFunc: T.AlwaysStencilFunc, stencilZPass: T.ReplaceStencilOp }))
  sheet.renderOrder = -2
  sheet.userData.mapOnly = true
  scene.add(sheet)
  for (const mesh of scene.children) {
    if (mesh.userData.board) Object.assign(mesh.material, { stencilWrite: true, stencilWriteMask: 0, stencilRef: 4, stencilFuncMask: 4, stencilFunc: T.NotEqualStencilFunc })
    if (!mesh.userData.hills) continue
    const p = mesh.geometry.attributes.position.array,
      idx = mesh.geometry.index.array,
      left = []
    for (let i = 0; i < idx.length; i += 3) {
      const t = [idx[i], idx[i + 1], idx[i + 2]],
        low = t.every((v) => p[v * 3 + 1] < 0),
        xs = t.map((v) => p[v * 3]),
        zs = t.map((v) => p[v * 3 + 2])
      if (!(low && dips.some(({ box }) => max(...xs) > box[0] && min(...xs) < box[1] && max(...zs) > box[2] && min(...zs) < box[3]))) left.push(...t)
    }
    mesh.geometry.setIndex(left)
  }
}
// ---- and for the drive ----
dressing.push(() => {
  const still = new T.Matrix4().toArray(),
    kind = { userData: { painted: true, firm: true } }
  for (const pos of trackSolids.values()) solids.thing(kind, still, 0, { v: Float64Array.from(pos), i: Uint32Array.from({ length: pos.length / 3 }, (_, i) => i) })
  // the rails, as thin as they are; where a street crosses them they are let into it
  rails.forEach((rail, i) => {
    for (const { n, l, pitch, y, a, ...at } of railBits(i)) {
      const N = max(1, Math.round(l / 0.06)),
        sunk = (k) => {
          const [x, z] = rail.at(n - l / 2 + ((k + 0.5) * l) / N)
          return !y && onRoad(x, z)
        }
      for (let k = 0, from = 0; k < N; k++) {
        if (k < N - 1 && sunk(k + 1) === sunk(k)) continue
        const u = (((from + k + 1) / 2) * l) / N - l / 2,
          low = sunk(k)
        for (const side of [-0.0185, 0.0185]) frame(at.x, at.z, a, y)(u * cos(pitch), u * sin(pitch) + (low ? 0.0015 : 0.004), side, ((k + 1 - from) * l) / N + 0.002, low ? 0.0036 : 0.0044, low ? 0.0052 : 0.0026, low ? 0x6d6e6f : 0x85878a, cube, 0, 0, pitch)
        from = k + 1
      }
    }
  })
})
