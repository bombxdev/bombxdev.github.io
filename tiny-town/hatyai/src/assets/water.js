// ---- canals, the river and the ponds as the driver sees them: dug out, with walls or banks, and water that moves ----
// Where the waters are is known to `dug` and shoreAt() in scene.js. Their shore line is traced once (at the first drive);
// from it come the walls and banks, the coping, and the hole in the ground (a mark in the stencil: grass and everything
// else that lies flat leaves those dots out). The water itself is two level sheets: the murk at the bottom, and the surface.
// Whatever stands in the water fades into the murk with depth (see `sunk`), so nothing has to know how deep it is.
// a tile of ripples: how steep the water is, across and along, in two independent patterns
let rippleTile = null
function ripples() {
  if (rippleTile) return rippleTile
  const N = 128,
    px = new Uint8Array(N * N * 4)
  let s = 77
  const rnd = () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296
  // waves that repeat after one tile, in all directions, the short ones lower
  const waves = [0, 1].map(() =>
    Array.from({ length: 22 }, (_, i) => {
      const k = 2 + i * 0.62,
        a = rnd() * 2 * PI
      return { kx: Math.round(k * cos(a)), ky: Math.round(k * sin(a)), at: rnd() * 2 * PI, high: 1 / (1.5 + k) }
    }).filter((w) => w.kx || w.ky),
  )
  const v = new Float32Array(N * N * 4)
  let most = 0
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++)
      waves.forEach((list, q) => {
        let dx = 0,
          dy = 0
        for (const w of list) {
          const f = cos(((w.kx * x + w.ky * y) / N) * 2 * PI + w.at) * w.high
          dx += w.kx * f
          dy += w.ky * f
        }
        const o = (y * N + x) * 4 + q * 2
        v[o] = dx
        v[o + 1] = dy
        most = max(most, Math.abs(dx), Math.abs(dy))
      })
  for (let i = 0; i < v.length; i++) px[i] = 127.5 + (v[i] / most) * 127
  const t = (rippleTile = new T.DataTexture(px, N, N))
  t.wrapS = t.wrapT = T.RepeatWrapping
  t.magFilter = T.LinearFilter
  t.minFilter = T.LinearMipmapLinearFilter
  t.generateMipmaps = true
  t.anisotropy = 4
  t.needsUpdate = true
  return t
}
// ---- the shore, traced ----
// squares are halved until they are clear of the shore or a small cell wide; a cell on the shore is cut along it
const SHORE_CELL = 1 / 16
function traceShore() {
  const h = SHORE_CELL,
    nx = Math.round(W / h) + 1,
    X = (i) => i * h - W / 2,
    Z = (j) => j * h - D / 2,
    known = new Map(),
    value = (i, j) => {
      const k = j * nx + i
      let v = known.get(k)
      if (v === undefined) {
        v = shoreAt(clamp(X(i), 0.0005 - W / 2, W / 2 - 0.0005), clamp(Z(j), 0.0005 - D / 2, D / 2 - 0.0005))
        if (Math.abs(v) < 1e-5) v = 1e-5
        known.set(k, v)
      }
      return v
    }
  // the hole: corners [x, z] and triangles
  const at = [],
    tris = [],
    corner = new Map(),
    point = (id, x, z) => {
      let v = corner.get(id)
      if (v === undefined) {
        v = at.length / 2
        at.push(x, z)
        corner.set(id, v)
      }
      return v
    }
  // whole squares, kept by the row (and the size) they are in, and joined to strips at the end
  const rows = new Map(),
    whole = (i, j, n) => {
      const k = n * 65536 + j
      if (!rows.has(k)) rows.set(k, [])
      rows.get(k).push(i)
    }
  const strips = () => {
    const e = 0.0015, // (they reach a hair over their edge, so that no seam shows)
      most = Math.round(PACK / h)
    for (const [k, list] of rows) {
      const n = Math.floor(k / 65536),
        j = k % 65536
      list.sort((a, b) => a - b)
      for (let a = 0, b; a < list.length; a = b + 1) {
        // (none longer than the squares the town is drawn in)
        for (b = a; list[b + 1] === list[b] + n && list[b + 1] % most; ) b++
        const v = at.length / 2,
          x0 = X(list[a]) - e,
          x1 = X(list[b] + n) + e
        at.push(x0, Z(j) - e, x0, Z(j + n) + e, x1, Z(j + n) + e, x1, Z(j) - e)
        tris.push(v, v + 1, v + 2, v, v + 2, v + 3)
      }
    }
  }
  const next = new Map(), // the shore: from which point of it to which (the water on the left, seen with z upwards)
    came = new Set()
  function cell(i, j) {
    const c = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]],
      v = c.map(([a, b]) => value(a, b)),
      wetOnes = v.filter((q) => q < 0).length
    if (!wetOnes) return
    if (wetOnes === 4) return whole(i, j, 1)
    // the point where the shore crosses the side from corner q to the next
    const cross = (q) => {
      const [a, b] = c[q],
        [a1, b1] = c[(q + 1) % 4],
        f = v[q] / (v[q] - v[(q + 1) % 4]),
        id = q % 2 ? (min(b, b1) * nx + a) * 3 + 2 : (b * nx + min(a, a1)) * 3 + 1
      return point(id, mix(X(a), X(a1), f), mix(Z(b), Z(b1), f))
    }
    const own = (q) => point((c[q][1] * nx + c[q][0]) * 3, X(c[q][0]), Z(c[q][1])),
      fill = (list) => {
        for (let k = 2; k < list.length; k++) tris.push(list[0], list[k], list[k - 1])
      },
      shoreline = (a, b) => {
        if (a === b) return
        next.set(a, b)
        came.add(b)
      }
    if (wetOnes === 2 && v[0] < 0 === v[2] < 0 && shoreAt(X(i) + h / 2, Z(j) + h / 2) > 0) {
      // two corners of water that do not touch
      for (const q of v[0] < 0 ? [0, 2] : [1, 3]) {
        const out = cross(q),
          back = cross((q + 3) % 4)
        fill([back, own(q), out])
        shoreline(out, back)
      }
      return
    }
    const list = []
    let left = null,
      first = null
    for (let q = 0; q < 4; q++) {
      if (v[q] < 0) list.push(own(q))
      if (v[q] < 0 === v[(q + 1) % 4] < 0) continue
      const p = cross(q)
      list.push(p)
      if (v[q] < 0) left = p
      else if (left === null) first = p
      else {
        shoreline(left, p)
        left = null
      }
    }
    if (left !== null) shoreline(left, first)
    fill(list)
  }
  const visit = (i, j, n) => {
    const s = n * h,
      v = shoreAt(X(i) + s / 2, Z(j) + s / 2)
    if (Math.abs(v) > s * 0.7072 + 0.002) return v < 0 ? whole(i, j, n) : undefined
    if (n === 1) return cell(i, j)
    const m = n / 2
    visit(i, j, m)
    visit(i + m, j, m)
    visit(i, j + m, m)
    visit(i + m, j + m, m)
  }
  const n = Math.round(1 / h)
  for (const k of dug.cells.keys()) {
    const i = Math.floor(k / 8192) - 4096,
      j = (k % 8192) - 4096
    if (i < -W / 2 || i >= W / 2 || j < -D / 2 || j >= D / 2) continue
    visit((i + W / 2) * n, (j + D / 2) * n, n)
  }
  strips()
  // the pieces joined to lines, thinned out where they run straight
  const lines = [],
    follow = (from) => {
      const line = [from]
      for (let p = from, q; (q = next.get(p)) !== undefined; p = q) {
        next.delete(p)
        line.push(q)
        if (q === from) break
      }
      return line
    }
  for (const p of [...next.keys()]) if (!came.has(p)) lines.push(follow(p))
  for (const p of [...next.keys()]) if (next.has(p)) lines.push(follow(p))
  const thin = (pts, a, b, keep, tol = 0.0016) => {
    const [ax, az] = pts[a],
      ex = pts[b][0] - ax,
      ez = pts[b][1] - az,
      l = hypot(ex, ez)
    let far = tol,
      best = 0
    for (let i = a + 1; i < b; i++) {
      const dx = pts[i][0] - ax,
        dz = pts[i][1] - az,
        d = l > 1e-6 ? Math.abs(dx * ez - dz * ex) / l : hypot(dx, dz)
      if (d > far) {
        far = d
        best = i
      }
    }
    if (!best) return
    keep.add(best)
    thin(pts, a, best, keep, tol)
    thin(pts, best, b, keep, tol)
  }
  return {
    hole: { at, tris },
    lines: lines.map((line) => {
      const pts = line.map((v) => [at[v * 2], at[v * 2 + 1]]),
        closed = line[0] === line.at(-1),
        last = pts.length - 1,
        keep = new Set([0, last]),
        mid = Math.floor(last / 2)
      if (closed) {
        keep.add(mid)
        thin(pts, 0, mid, keep)
        thin(pts, mid, last, keep)
      } else thin(pts, 0, last, keep)
      const out = pts.filter((_, i) => keep.has(i))
      if (closed) out.pop()
      return { pts: out, closed }
    }).filter(({ pts, closed }) => pts.length > (closed ? 2 : 1)),
  }
}
// ---- walls, banks, copings, and the undersides of the streets that cross ----
// (kinds of surface, in the fourth byte of the colour)
const LAID = { wall: 255, coping: 200, earth: 120, under: 40, iron: 20 }
let shores = [], // the shore lines, for those who look for a place at the water
  ladders = [] // the iron ladders on the walls: { x, z: at the wall, nx, nz: which way the water is }
const ladderCells = new Map()
// the pieces of earth bank, by the half unit; and how high the ground is as it is drawn there (null: no bank here)
const bankCells = new Map()
function layBank(p, q) {
  const e = 0.17
  for (let i = Math.floor((min(p.x, q.x) - e) * 2); i <= Math.floor((max(p.x, q.x) + e) * 2); i++)
    for (let j = Math.floor((min(p.z, q.z) - e) * 2); j <= Math.floor((max(p.z, q.z) + e) * 2); j++) {
      const k = cellKey(i, j)
      if (!bankCells.has(k)) bankCells.set(k, [])
      bankCells.get(k).push(p, q)
    }
}
function bankY(x, z) {
  const list = bankCells.get(cellKey(Math.floor(x * 2), Math.floor(z * 2)))
  if (!list) return null
  let best = -1,
    past = 0.03,
    t = 0,
    d = 0
  for (let i = 0; i < list.length; i += 2) {
    const p = list[i],
      q = list[i + 1],
      out = (x - p.x) * p.nx + (z - p.z) * p.nz
    if (out < -0.012 || out > 0.17) continue
    const u = ((x - p.x) * (q.x - p.x) + (z - p.z) * (q.z - p.z)) / (p.l * p.l),
      over = max(0, -u, u - 1) * p.l
    if (over < past) {
      past = over
      best = i
      t = clamp(u, 0, 1)
      d = out
    }
  }
  if (best < 0) return null
  const a = list[best].slope,
    b = list[best + 1].slope
  let e0 = mix(a[0][0], b[0][0], t),
    y0 = mix(a[0][1], b[0][1], t)
  for (let k = 1; k < a.length; k++) {
    const e1 = mix(a[k][0], b[k][0], t),
      y1 = mix(a[k][1], b[k][1], t)
    if (d < e1) return mix(y0, y1, clamp((d - e0) / (e1 - e0), 0, 1))
    e0 = e1
    y0 = y1
  }
  return y0
}
function digOut() {
  const { hole, lines } = traceShore(),
    pos = [],
    col = [],
    run = [],
    idx = [],
    root = (v) => Math.round(Math.sqrt(clamp(v, 0, 1)) * 255)
  const vertex = (x, y, z, c, kind, n) => {
    pos.push(x, y, z)
    col.push(root(c[0]), root(c[1]), root(c[2]), kind)
    run.push(n)
    return pos.length / 3 - 1
  }
  const quad = (a, b, c, d) => idx.push(a, b, c, a, c, d)
  // blotches from the place itself, the same for the two pieces of bank that meet there
  const chance = (x, z, k) => {
    const v = sin(x * 127.1 + z * 311.7 + k * 74.7) * 43758.5453
    return v - Math.floor(v)
  }
  const CONCRETE = [0.42, 0.395, 0.34],
    COPING = [0.5, 0.475, 0.42]
  shores = []
  for (const { pts, closed } of lines) {
    // vertices close enough together for the bank to look alive
    const row = [],
      add = (x, z) => row.push({ x, z })
    const count = pts.length
    let n = 0
    for (let i = 0; i < (closed ? count : count - 1); i++) {
      const [ax, az] = pts[i],
        [bx, bz] = pts[(i + 1) % count],
        l = hypot(bx - ax, bz - az)
      shoreAt((ax + bx) / 2, (az + bz) / 2)
      const steps = max(1, Math.ceil(l / (shore?.stone ? 0.5 : 0.14)))
      for (let k = 0; k < steps; k++) add(mix(ax, bx, k / steps), mix(az, bz, k / steps))
    }
    if (!closed) add(...pts.at(-1))
    const m = row.length
    if (m < 2) continue
    // which way the water is, and what kind of shore it is from each point to the next
    for (let i = 0; i < m; i++) {
      const p = row[i],
        q = row[(i + 1) % m]
      if (i === m - 1 && !closed) break
      const l = hypot(q.x - p.x, q.z - p.z) || 1e-6
      p.l = l
      p.nx = -(q.z - p.z) / l
      p.nz = (q.x - p.x) / l
      shoreAt((p.x + q.x) / 2, (p.z + q.z) / 2)
      p.stone = !!shore?.stone
      p.of = shore
      // (along the edge of the board there is no bank)
      p.none = Math.abs(p.x) > W / 2 - 0.01 && Math.abs(q.x) > W / 2 - 0.01 ? true : Math.abs(p.z) > D / 2 - 0.01 && Math.abs(q.z) > D / 2 - 0.01
    }
    for (let i = 0; i < m; i++) {
      const p = row[i],
        a = closed || i ? row[(i + m - 1) % m] : p,
        b = i === m - 1 && !closed ? a : p,
        x = a.nx + b.nx,
        z = a.nz + b.nz,
        l = hypot(x, z) || 1,
        k = 1 / max(0.55, (x / l) * b.nx + (z / l) * b.nz)
      p.ix = (x / l) * k
      p.iz = (z / l) * k
      p.n = n
      n += p.l || 0
      p.under = onRoad(p.x - p.ix * 0.012, p.z - p.iz * 0.012)
    }
    shores.push({ row, closed, length: n })
    const total = closed ? m : m - 1
    // the profile of a bank at a point: down the slope and under the water
    const bank = (p, at_) =>
      (p.bank ||= SLOPE.map(([d, y], k) => {
        const wide = k > 0 && k < 5 ? (chance(p.x, p.z, k) - 0.5) * 0.014 : 0,
          high = k > 0 && k < 5 ? (chance(p.z, p.x, k + 9) - 0.5) * 0.007 : 0,
          g = chance(p.x, p.z, k + 20),
          // (it starts a little way back on the level ground, so that no gap shows)
          e = k ? d + wide : -0.012,
          up = k ? y + high : 0.0004,
          c = [[0.2, 0.235, 0.085], [0.16, 0.19, 0.062], [0.17, 0.125, 0.07], [0.12, 0.09, 0.052], [0.09, 0.07, 0.042], [0.07, 0.06, 0.04]][k]
        ;(p.slope ||= []).push([e, up])
        return vertex(p.x + p.ix * e, up, p.z + p.iz * e, c.map((v) => v * (0.82 + 0.36 * g)), LAID.earth, at_)
      }))
    for (let i = 0; i < total; i++) {
      const p = row[i],
        q = row[(i + 1) % m],
        n0 = p.n,
        n1 = p.n + p.l
      if (p.none) continue
      if (p.stone) {
        const wall = [p, q].map((v, k) => [
          vertex(v.x, 0.0034, v.z, CONCRETE, LAID.wall, k ? n1 : n0),
          vertex(v.x + v.ix * 0.004, BED - 0.004, v.z + v.iz * 0.004, CONCRETE, LAID.wall, k ? n1 : n0),
        ])
        quad(wall[0][0], wall[1][0], wall[1][1], wall[0][1])
        // the coping stone, unless a pavement reaches out over the wall
        if (!p.under && !q.under) {
          const cap = [p, q].map((v, k) =>
            [[-0.031, -0.001], [-0.029, 0.0034], [0.0025, 0.0034], [0.0025, -0.0042], [0, -0.0042]].map(([e, y]) => vertex(v.x + v.ix * e, y, v.z + v.iz * e, COPING, LAID.coping, k ? n1 : n0)),
          )
          for (let k = 0; k < 4; k++) quad(cap[0][k], cap[1][k], cap[1][k + 1], cap[0][k + 1])
        }
      } else {
        // (a line that comes back to its beginning: the last piece has corners of its own there)
        const end = i === total - 1 && closed ? { ...q, bank: null, slope: null } : q,
          a = bank(p, n0),
          b = bank(end, n1)
        for (let k = 0; k < a.length - 1; k++) quad(a[k], b[k], b[k + 1], a[k + 1])
        layBank(p, end)
      }
      // where a wall ends and a bank begins, the end of the wall shows
      if (!q.none && (i < total - 1 || closed) && q.stone !== p.stone) {
        const face = [[0, 0.003], ...SLOPE.slice(1), [0, BED]].map(([d, y]) => vertex(q.x + q.ix * d, y, q.z + q.iz * d, CONCRETE, LAID.wall, n1 + d))
        for (let k = 2; k < face.length; k++) idx.push(face[0], face[k - 1], face[k])
      }
    }
  }
  // iron ladders on the walls, never far to swim to: where there is room to stand behind them
  const IRON = [0.3, 0.17, 0.1]
  const bar = (x, z, nx, nz, u0, u1, y0, y1, out) => {
    const at = (u, y) => vertex(x - nz * u + nx * out, y, z + nx * u + nz * out, IRON, LAID.iron, 0)
    quad(at(u0, y0), at(u1, y0), at(u1, y1), at(u0, y1))
  }
  ladders = []
  for (const { row, closed } of shores) {
    const m = row.length
    let next = 0.25
    for (let i = 0; i < (closed ? m : m - 1); i++) {
      const p = row[i],
        q = row[(i + 1) % m]
      if (p.none || !p.stone) {
        next = max(next, p.n + p.l + 0.1)
        continue
      }
      for (; next < p.n + p.l; ) {
        const f = clamp((next - p.n) / p.l, 0, 1),
          x = mix(p.x, q.x, f),
          z = mix(p.z, q.z, f),
          { nx, nz } = p,
          room = (d) => !solid(x - nx * d, z - nz * d, false) && !stakeNear(x - nx * d, z - nz * d, 0.012)
        if (onRoad(x + nx * 0.02, z + nz * 0.02) || near(x + nx * 0.02, z + nz * 0.02, tracks, 0) || outside(x, z) || !room(0.012) || !room(0.034)) {
          next += 0.1
          continue
        }
        next += 0.85
        ladders.push({ x, z, nx, nz })
        const key = cellKey(Math.floor(x), Math.floor(z))
        if (!ladderCells.has(key)) ladderCells.set(key, [])
        ladderCells.get(key).push(ladders.at(-1))
        for (const k of [-1, 1]) {
          bar(x, z, nx, nz, k * 0.0072 - 0.0008, k * 0.0072 + 0.0008, -0.1, 0.016, 0.0046)
          // (the rails bend back over the coping at the top)
          const a = [0.0046, -0.012].map((o) => [-0.0008, 0.0008].map((e) => vertex(x - nz * (k * 0.0072 + e) + nx * o, o > 0 ? 0.016 : 0.0034, z + nx * (k * 0.0072 + e) + nz * o, IRON, LAID.iron, 0)))
          quad(a[0][0], a[0][1], a[1][1], a[1][0])
        }
        for (let y = -0.094; y < 0.006; y += 0.0098) bar(x, z, nx, nz, -0.0068, 0.0068, y, y + 0.0014, 0.0052)
      }
    }
  }
  // the streets (and the railway) over the water: a slab, seen from below and from the side
  const crossings = []
  // (the two carriageways of a divided road share one, up to the middle between them)
  const slab = (route, half, reach) => {
    const right = reach || (() => half)
    for (const [n0, n1] of overDug(route, () => half, right)) {
      const steps = max(1, Math.ceil((n1 - n0) / 0.2))
      let before = null
      for (let k = 0; k <= steps; k++) {
        const n = mix(n0, n1, k / steps),
          here = [-half, right(n)].map((off) => {
            const [x, z] = route.at(n, off)
            return [vertex(x, 0.0024, z, COPING, LAID.coping, n), vertex(x, -THICK_DECK, z, COPING, LAID.coping, n), vertex(x, -THICK_DECK, z, [0.2, 0.19, 0.17], LAID.under, n)]
          })
        if (before) {
          quad(before[0][0], here[0][0], here[0][1], before[0][1])
          if (right(n) <= half) quad(before[1][0], here[1][0], here[1][1], before[1][1])
          quad(before[0][2], here[0][2], here[1][2], before[1][2])
        }
        before = here
      }
      crossings.push({ route, n0, n1, half })
    }
  }
  roads.forEach((road, ri) => {
    const half = roadW(ri)[0] / 2
    if (!deckOf.has(ri)) slab(road, half, between[ri] && ((n) => (between[ri](n) < 0.9 ? max(half, between[ri](n) / 2 + 0.002) : half)))
  })
  rails.forEach((rail, i) => levelOf(i).forEach(([a, b]) => slab(stretchOf(rail, a, b), 1.05 * RS)))
  dug.crossings = crossings
  // the squares (of the size the town is packed in) that hold water
  const sheets = new Set()
  for (let i = 0; i < hole.tris.length; i += 3) {
    const v = hole.tris[i] * 2
    sheets.add(clamp(Math.floor((hole.at[v + 1] + D / 2) / PACK), 0, Math.ceil(D / PACK) - 1) * Math.ceil(W / PACK) + clamp(Math.floor((hole.at[v] + W / 2) / PACK), 0, Math.ceil(W / PACK) - 1))
  }
  // (the ground is open over the streets that go down under the railway as well)
  const dry = hole.at.length / 2
  for (const [a, b, c, d] of dips.flatMap((dip) => dip.quads)) {
    const v = hole.at.length / 2
    hole.at.push(...a, ...b, ...c, ...d)
    hole.tris.push(v, v + 1, v + 2, v, v + 2, v + 3)
  }
  const holePos = new Float32Array((hole.at.length / 2) * 3)
  // (over the dips a little higher than the ground: from above it has to cover it up to the very face of the walls)
  for (let i = 0; i < hole.at.length / 2; i++) holePos.set([hole.at[i * 2], i < dry ? 0 : 0.0009, hole.at[i * 2 + 1]], i * 3)
  return {
    pos: Float32Array.from(pos),
    col: Uint8Array.from(col),
    run: Float32Array.from(run),
    idx: Uint32Array.from(idx),
    hole: { pos: holePos, idx: Uint32Array.from(hole.tris) },
    sheets,
  }
}
// how thick a street is where it crosses a canal
const THICK_DECK = 0.0105
// ---- materials ----
const waterClock = { value: 0 }
// walls and banks: `lit` is what pack.js gives every material of the standing city
function channelLook(sh) {
  sh.uniforms.uGrain = { value: grain }
  sh.uniforms.uMurky = murky
  sh.vertexShader = sh.vertexShader
    .replace('#include <common>', '#include <common>\nattribute float run;\nvarying float vRun;\nvarying vec3 vDtl;')
    .replace('#include <project_vertex>', '#include <project_vertex>\nvRun = run;\nvDtl = (modelMatrix * vec4(transformed, 1.0)).xyz;')
  sh.fragmentShader = sh.fragmentShader
    .replace('#include <common>', `#include <common>\nvarying float vRun;\nvarying vec3 vDtl;\nuniform sampler2D uGrain;\nfloat drowned = 0.0;${SUNK}`)
    .replace(
      '#include <color_fragment>',
      `#include <color_fragment>
      {
        float kind = vColor.a * 255.0, fw = fwidth(vRun) + fwidth(vDtl.y), close = 1.0 - smoothstep(0.004, 0.03, fw);
        vec3 c = diffuseColor.rgb;
        if (kind > 220.0) {
          // a wall of concrete: cast in lengths of 5 m, streaked from the top, green where the water stands
          float stain = texture2D(uGrain, vec2(vRun * 0.8, vDtl.y * 2.6)).g, streak = texture2D(uGrain, vec2(vRun * 2.9, vDtl.y * 0.35 + 0.4)).r,
            slab = floor(vRun / 0.12);
          c *= 0.8 + 0.4 * stain + 0.12 * (fract(sin(slab * 91.7) * 431.3) - 0.5);
          c *= 1.0 - 0.4 * smoothstep(0.52, 0.78, streak) * smoothstep(-0.05, 0.0, vDtl.y);
          c *= 1.0 - 0.45 * close * step(abs(fract(vRun / 0.12) - 0.5), 0.012);
          float line = ${LEVEL.toFixed(4)} + 0.014 + (stain - 0.5) * 0.018 + (streak - 0.5) * 0.01;
          c = mix(c, vec3(0.075, 0.085, 0.04) * (0.7 + 0.6 * stain), 0.86 * (1.0 - smoothstep(line - 0.006, line + 0.008, vDtl.y)));
        } else if (kind > 160.0) {
          float g = texture2D(uGrain, vec2(vRun, vDtl.y * 3.0 + vDtl.x) * 1.7).g;
          c *= 0.8 + 0.4 * g;
          c *= 1.0 - 0.3 * close * step(abs(fract(vRun / 0.06) - 0.5), 0.018);
        } else if (kind > 80.0) {
          // earth: tufts of grass above, roots and mud below
          vec4 g = texture2D(uGrain, vDtl.xz * 2.1), f = texture2D(uGrain, vec2(vRun * 5.0, vDtl.y * 9.0));
          c *= 0.62 + 0.76 * g.g;
          c = mix(c, vec3(0.12, 0.17, 0.045) * (0.7 + 0.7 * f.r), smoothstep(0.5, 0.62, g.r * 0.6 + f.g * 0.4) * smoothstep(-0.052, -0.01, vDtl.y) * 0.85);
          c *= 1.0 - 0.45 * (1.0 - smoothstep(${LEVEL.toFixed(4)} - 0.001, ${LEVEL.toFixed(4)} + 0.006, vDtl.y));
        }
        drowned = sunk(vDtl.y);
        diffuseColor.rgb = mix(c, ${MURK}, drowned);${WET('vDtl', 'drowned')}
      }`,
    )
    .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize(mix(normal, (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz, drowned));')
}
// the murk at the bottom, as dark as whatever has sunk into it
function murkMaterial(o) {
  const m = new T.MeshLambertMaterial({ side: T.DoubleSide, ...o })
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uGrain = { value: grain }
    sh.uniforms.uTime = waterClock
    sh.uniforms.uMurky = murky
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vDtl;')
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(0.0, 1.0, 0.0);')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvDtl = (modelMatrix * vec4(transformed, 1.0)).xyz;')
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vDtl;\nuniform sampler2D uGrain;\nuniform float uTime, uMurky;')
      .replace('#include <color_fragment>', `#include <color_fragment>\ndiffuseColor.rgb = ${MURK} * (0.72 + 0.56 * texture2D(uGrain, vDtl.xz * 0.22 + vec2(0.0, uTime * 0.0016)).g);
        if (uMurky < 30.0) {
          // seen by whoever is down there: mud and dead leaves, and the light that the ripples throw on them
          vec4 mud = texture2D(uGrain, vDtl.xz * 2.7), bits = texture2D(uGrain, vDtl.xz * 11.0);
          diffuseColor.rgb = vec3(0.21, 0.17, 0.1) * (0.45 + 0.8 * mud.g) * (0.8 + 0.4 * bits.r);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.07, 0.06, 0.03), smoothstep(0.62, 0.72, bits.b) * 0.7);
          float net = 1.0 - abs(texture2D(uGrain, vDtl.xz * 3.1 + vec2(0.021, 0.013) * uTime).r + texture2D(uGrain, vDtl.xz * 2.3 - vec2(0.012, 0.024) * uTime).g - 1.0);
          diffuseColor.rgb += vec3(0.3, 0.34, 0.2) * pow(net, 14.0) * 0.55;
        }${WET('vDtl', '1.0')}`)
      // (seen from under a bridge, or from a boat, the sheet is lit the same)
      .replace('#include <normal_fragment_begin>', 'float faceDirection = 1.0;\nvec3 normal = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);\nvec3 nonPerturbedNormal = normal;')
  }
  m.customProgramCacheKey = () => 'murk'
  return m
}
// the surface: ripples that drift north with the stream, the sky and the rows of houses mirrored in them, and the sun
// what the water mirrors, as a small picture of the whole board (2 dots to a unit). Red: how far it is to the shore, over
// all wide waters (255: 8 units). Green: how high the houses reach there (255: half a unit)
function openMap() {
  const cols = Math.round(W * 2),
    rows = Math.round(D * 2),
    far = new Float32Array(cols * rows),
    at = (i, j) => (i < 0 || j < 0 || i >= cols || j >= rows ? 0 : far[j * cols + i])
  for (const k of dug.pools)
    for (let j = max(0, Math.floor((k.box[2] + D / 2) * 2)); j <= min(rows - 1, Math.ceil((k.box[3] + D / 2) * 2)); j++)
      for (let i = max(0, Math.floor((k.box[0] + W / 2) * 2)); i <= min(cols - 1, Math.ceil((k.box[1] + W / 2) * 2)); i++) if (shoreAt((i + 0.5) / 2 - W / 2, (j + 0.5) / 2 - D / 2) < 0) far[j * cols + i] = 99
  // there and back again: every dot is at most one step further out than its neighbours
  for (const [from, to, d] of [[0, rows, 1], [rows - 1, -1, -1]])
    for (let j = from; j !== to; j += d)
      for (let q = 0; q < cols; q++) {
        const i = d > 0 ? q : cols - 1 - q
        if (at(i, j)) far[j * cols + i] = min(at(i, j), at(i - d, j) + 0.5, at(i, j - d) + 0.5, at(i - d, j - d) + 0.7, at(i + d, j - d) + 0.7)
      }
  const px = new Uint8Array(cols * rows * 2)
  far.forEach((v, i) => (px[i * 2] = min(255, v * 32)))
  for (const b of outlines) {
    if (b.post) continue
    const v = clamp(b.top * 510, 0, 255)
    for (let j = max(0, Math.floor((b.z0 + D / 2) * 2)); j <= min(rows - 1, Math.floor((b.z1 + D / 2) * 2)); j++)
      for (let i = max(0, Math.floor((b.x0 + W / 2) * 2)); i <= min(cols - 1, Math.floor((b.x1 + W / 2) * 2)); i++) px[(j * cols + i) * 2 + 1] = max(px[(j * cols + i) * 2 + 1], v)
  }
  const t = new T.DataTexture(px, cols, rows, T.RGFormat)
  t.minFilter = t.magFilter = T.LinearFilter
  t.unpackAlignment = 1
  t.needsUpdate = true
  return t
}
// In the drive the water mirrors what stands around it (mirrors.js takes a picture of that from under it), and there are
// finer ripples on it. breeze: which way it leans at P (look: from the eye to it, over the distance far); what is smaller
// than a dot of the picture only blurs the mirror (lost). pond: what is mirrored at P in the direction d, some t away; as a
// ripple leans to you and away in turn, the mirror is drawn out in height rather than in width
const POND = `
  uniform sampler2D uPond;
  uniform mat4 uPondM;
  uniform float uPondOn, uLampInk;
  uniform vec3 uSunInk, uSkyInk;
  vec2 breeze(vec2 P, vec3 look, float far, vec4 a, vec4 b, vec4 w, out float lost) {
    float long_ = far * length(uRayX) / max(-look.y, 0.02);
    vec3 gone = smoothstep(vec3(0.0015, 0.006, 0.02), vec3(0.02, 0.07, 0.2), vec3(long_));
    vec4 f = texture2D(uRipple, P * 13.7 + vec2(-0.05, 0.11) * uTime) * 2.0 - 1.0, g = texture2D(uRipple, P.yx * 9.1 + vec2(0.06, 0.05) * uTime) * 2.0 - 1.0;
    // (a breath of wind ruffles it here, and leaves it smooth there)
    float calm = 0.45 + 0.9 * smoothstep(0.3, 0.7, texture2D(uGrain, P * 0.31 + vec2(0.004, 0.009) * uTime).g);
    lost = length(gone * vec3(0.026, 0.02, 0.016)) * calm * 2.0;
    return ((f.xy + g.zw) * 0.05 * (1.0 - gone.x) + b.zw * 0.052 * (1.0 - gone.y) + a.xy * 0.04 * (1.0 - gone.z)) * calm + w.xy * 0.016;
  }
  vec4 pond(vec3 P, vec3 d, float t, float lost, vec3 sky) {
    vec3 up = vec3(0.0, lost + 0.004, 0.0), sum = vec3(0.0);
    float full = 0.0;
    for (int i = 0; i < 4; i++) {
      vec4 q = uPondM * vec4(P + (d + up * (float(i) * 0.8 - 1.2)) * t, 1.0);
      vec4 s = texture2D(uPond, clamp(q.xy / q.w * 0.5 + 0.5, 0.002, 0.998));
      vec3 seen = s.rgb / max(s.a, 0.004);
      sum += seen * seen * ${FILM.toFixed(1)} * s.a;
      full += s.a;
    }
    return vec4(sum * 0.25 + sky * (1.0 - full * 0.25), full * 0.25);
  }`
function surfaceOfWater(o) {
  // (in one go: drawn once for each side, pack.js would only show its first stretch from below)
  const m = new T.MeshBasicMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, forceSinglePass: true, ...o })
  m.userData.lit = true // (its light is worked out below)
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { uGrain: { value: grain }, uRipple: { value: ripples() }, uTime: waterClock, uTop: skyTint.top, uHaze: skyTint.haze, uSunAt: skyTint.sun, uDay: skyTint.day, uOpen: { value: openMap() } })
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vDtl;').replace('#include <project_vertex>', '#include <project_vertex>\nvDtl = (modelMatrix * vec4(transformed, 1.0)).xyz;')
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vDtl;\nuniform sampler2D uGrain, uRipple, uOpen;\nuniform float uTime, uDay;\nuniform vec3 uTop, uHaze, uSunAt;')
      .replace('#include <fog_pars_fragment>', `#include <fog_pars_fragment>\n#ifdef STREET${POND}\n#endif`)
      .replace(
        '#include <opaque_fragment>',
        `if (cameraPosition.y < vDtl.y) {
          // from below: straight up you see the sky through it, wobbling; further out it is a mirror of the murk
          vec3 look = normalize(vDtl - cameraPosition);
          vec4 a = texture2D(uRipple, vDtl.xz * 1.9 + vec2(0.006, 0.019) * uTime) * 2.0 - 1.0, b = texture2D(uRipple, vDtl.xz * 4.3 + vec2(-0.021, 0.034) * uTime) * 2.0 - 1.0;
          float tilt = a.x * 0.16 + a.y * 0.1 + b.z * 0.12, pane = smoothstep(0.52, 0.74, look.y + tilt);
          vec3 light = mix(uHaze, uTop, 0.35) * vec3(0.72, 0.95, 0.74), green = vec3(0.062, 0.11, 0.066) * mix(0.35, 1.0, uDay);
          outgoingLight = mix(green * (1.0 + 2.2 * max(0.0, tilt)), light, pane) + uDay * vec3(0.9, 1.0, 0.7) * pow(max(dot(normalize(look + vec3(a.x, 0.0, a.y) * 0.25), uSunAt), 0.0), 40.0) * 0.8;
          diffuseColor.a = 0.97;
        } else {
          vec2 P = vDtl.xz;
          vec3 look = vDtl - cameraPosition;
          float far = length(look);
          look /= far;
          vec4 a = texture2D(uRipple, P * 1.9 + vec2(0.006, 0.019) * uTime) * 2.0 - 1.0, b = texture2D(uRipple, P * 4.3 + vec2(-0.021, 0.034) * uTime) * 2.0 - 1.0,
            w = texture2D(uRipple, P * 0.47 + vec2(0.002, 0.006) * uTime) * 2.0 - 1.0;
          vec2 slope = a.xy * 0.075 + b.zw * 0.05 + w.xy * 0.045;
          #ifdef STREET
            float lost;
            slope = breeze(P, look, far, a, b, w, lost);
          #endif
          vec3 N = normalize(vec3(slope.x, 1.0, slope.y)), R = reflect(look, N);
          R.y = abs(R.y);
          float face = clamp(dot(-look, N), 0.0, 1.0), F = 0.03 + 0.92 * pow(1.0 - face, 4.0), sunny = 1.0;
          // what is mirrored: the sky, and in front of it what stands on the shore that lies ahead, houses or trees and reeds
          const vec2 board = vec2(${W.toFixed(1)}, ${D.toFixed(1)});
          vec2 way = look.xz + N.xz * 0.12;
          way /= max(length(way), 0.001);
          float over = 0.1;
          for (int i = 0; i < 4; i++) over += texture2D(uOpen, (P + way * over) / board + 0.5).r * 7.5;
          vec2 there = P + way * (over + 0.25);
          float roofs = max(texture2D(uOpen, there / board + 0.5).g, texture2D(uOpen, (there + way * 0.4) / board + 0.5).g) * 0.5, house = smoothstep(0.03, 0.09, roofs);
          vec3 kind = texture2D(uGrain, there * 0.9).rgb, fine = texture2D(uGrain, there * 2.6 + 0.4).rgb;
          float high = 0.06 + max(roofs * (0.55 + 0.7 * kind.r), 0.02 + 0.09 * kind.g);
          high /= sqrt(high * high + (over + 0.4) * (over + 0.4));
          float soft = 0.012 + high * 0.2;
          vec3 mirror = mix(uHaze, uTop, sqrt(clamp(R.y * 1.25, 0.0, 1.0)));
          vec3 town = mix(vec3(0.1, 0.13, 0.05), mix(vec3(0.27, 0.2, 0.15), vec3(0.5, 0.46, 0.38), fine.r), house) * (0.3 + 0.7 * dot(uTop, vec3(0.6))) * mix(0.35, 1.0, uDay);
          // in the evening the lamps in the windows
          town += (1.0 - uDay) * house * smoothstep(0.5, 0.72, fine.b) * (1.0 - smoothstep(high * 0.5, high * 0.9, R.y)) * vec3(0.95, 0.62, 0.3);
          #ifdef STREET
            // close by, the banks themselves (mirrors.js); each ripple shows a place a little beside its own
            mirror = skyTone(normalize(vec3(R.x, max(R.y, 0.0), R.z)));
            vec3 banks = mix(mirror, town * (uLampInk > 0.0 ? 0.5 : 1.6), (1.0 - smoothstep(high - soft, high + soft, R.y)) * 0.8);
            if (uPondOn > 0.0) {
              vec4 s = pond(vDtl, normalize(vec3(R.x, max(R.y, 0.02), R.z)), over + 0.3, lost, mirror);
              banks = mix(banks, s.rgb, uPondOn);
              // (the sun does not glitter where a house is mirrored)
              sunny = 1.0 - s.a * uPondOn;
            }
            mirror = banks;
          #else
          mirror = mix(mirror, town, (1.0 - smoothstep(high - soft, high + soft, R.y)) * 0.8);
          #endif
          float glint = uDay * pow(max(dot(R, uSunAt), 0.0), 260.0) * 2.2 * sunny;
          #ifdef STREET
            float broad = 0.0012 + lost * lost * 0.5;
            glint = uDay * sunny * 1.7 * sqrt(0.0038 / broad) * exp((dot(R, uSunAt) - 1.0) / broad);
          #endif
          // scum and drifting dust in long streaks
          float streak = smoothstep(0.56, 0.8, texture2D(uGrain, vec2(P.x * 1.7, P.y * 0.5 + uTime * 0.0042)).b) * 0.1 * (1.0 - smoothstep(2.0, 8.0, far));
          float alpha = clamp(F + glint + streak, 0.0, 1.0);
          outgoingLight = (mirror * F + vec3(1.0, 0.93, 0.78) * glint + vec3(0.2, 0.2, 0.13) * streak * mix(0.25, 1.0, uDay)) / max(alpha, 0.001);
          #ifdef STREET
          outgoingLight += (vec3(2.4, 2.1, 1.6) * glint + vec3(0.25, 0.25, 0.16) * streak * uDay) / max(alpha, 0.001);
          #endif
          diffuseColor.a = alpha;
        }
        #include <opaque_fragment>`,
      )
  }
  m.customProgramCacheKey = () => 'water-surface'
  return m
}
// ---- railings over and along the water ----
// `fences` (scene.js, frontage.js) lists them piece by piece: a post at p and two bars on to q. They hold people and slow
// cars back; a car that comes fast enough breaks through, and leaves stumps
const fenceCells = new Map()
let fenceSpot = null
function buildFences() {
  const pos = new Float32Array(fences.length * 24 * 3),
    col = new Uint8Array(fences.length * 24 * 4),
    idx = new Uint32Array(fences.length * 108),
    BOX = [0, 2, 1, 1, 2, 3, 4, 5, 6, 5, 7, 6, 0, 1, 4, 1, 5, 4, 2, 6, 3, 3, 6, 7, 0, 4, 2, 2, 4, 6, 1, 3, 5, 3, 7, 5],
    ink = new T.Color()
  fences.forEach((f, i) => {
    f.no = i
    const { p, q, tall, thick } = f,
      l = q ? hypot(q[0] - p[0], q[2] - p[2]) || 1 : 1,
      dx = q ? (q[0] - p[0]) / l : 1,
      dz = q ? (q[2] - p[2]) / l : 0,
      box = (k, a, b, h0, h1, w) => {
        // from a to b, between the heights h0 and h1 over them, w wide
        for (let v = 0; v < 8; v++) {
          const e = v & 4 ? b : a,
            s = v & 1 ? 0.5 : -0.5,
            o = (i * 24 + k * 8 + v) * 3
          pos[o] = e[0] + (v & 4 ? 1 : -1) * dx * (k ? 0 : w / 2) - dz * w * s
          pos[o + 1] = e[1] + (v & 2 ? h1 : h0)
          pos[o + 2] = e[2] + (v & 4 ? 1 : -1) * dz * (k ? 0 : w / 2) + dx * w * s
        }
      }
    box(0, p, p, -0.004, tall * (f.end ? 1.12 : 1), thick * (f.end ? 1.6 : 1))
    for (const [k, h, w] of [[1, tall - thick * 0.45, thick * 0.82], [2, tall * 0.54, thick * 0.6]]) box(k, p, q || p, h - w / 2, h + w / 2, w)
    ink.set(f.color)
    for (let v = 0; v < 24; v++) {
      const o = (i * 24 + v) * 4
      col[o] = Math.sqrt(ink.r) * 255
      col[o + 1] = Math.sqrt(ink.g) * 255
      col[o + 2] = Math.sqrt(ink.b) * 255
      col[o + 3] = 255
    }
    for (let k = 0; k < 3; k++) for (let v = 0; v < 36; v++) idx[i * 108 + k * 36 + v] = i * 24 + k * 8 + BOX[v]
    if (!q) return
    for (let a = Math.floor(min(p[0], q[0]) - 0.1); a <= Math.floor(max(p[0], q[0]) + 0.1); a++)
      for (let b = Math.floor(min(p[2], q[2]) - 0.1); b <= Math.floor(max(p[2], q[2]) + 0.1); b++) {
        const k = cellKey(a, b)
        if (!fenceCells.has(k)) fenceCells.set(k, [])
        fenceCells.get(k).push(f)
      }
  })
  return { pos, col, idx }
}
// the railing that lies between two points (or closer to the second one than r): { f, nx, nz: away from it }
function fenceAt(x0, z0, x1, z1, r = 0, y = 0) {
  let best = null
  for (const f of fenceCells.get(cellKey(Math.floor(x1), Math.floor(z1))) || []) {
    if (f.broken || y > f.p[1] + f.tall || y < f.p[1] - 0.03) continue
    const [ax, , az] = f.p,
      ex = f.q[0] - ax,
      ez = f.q[2] - az,
      l2 = ex * ex + ez * ez,
      u = clamp(((x1 - ax) * ex + (z1 - az) * ez) / l2, 0, 1),
      dx = x1 - ax - ex * u,
      dz = z1 - az - ez * u,
      d = hypot(dx, dz),
      s0 = (x0 - ax) * ez - (z0 - az) * ex,
      s1 = (x1 - ax) * ez - (z1 - az) * ex,
      l = Math.sqrt(l2),
      k = Math.sign(s0) || 1
    // (crossed: the way from the one point to the other goes through it)
    const across = s0 * s1 < 0 && ((ax - x0) * (z1 - z0) - (az - z0) * (x1 - x0)) * ((f.q[0] - x0) * (z1 - z0) - (f.q[2] - z0) * (x1 - x0)) <= 0
    if (!across && d >= r) continue
    const deep = across ? r + d : r - d
    if (!best || deep > best.deep) best = { f, nx: (ez / l) * k, nz: (-ex / l) * k, deep }
  }
  return best
}
// it gives way: the bars are gone, of the post a stump is left
function breakFence(f, vx, vz) {
  if (f.broken) return
  f.broken = true
  const at = fenceSpot?.geometry.attributes.position
  if (!at) return
  const a = at.array,
    o = f.no * 72,
    foot = f.p[1]
  for (let v = 0; v < 24; v++) {
    if (v < 8) a[o + v * 3 + 1] = min(a[o + v * 3 + 1], foot + 0.005 + 0.004 * ((f.no * 7) % 3))
    else a.set(f.p, o + v * 3)
  }
  at.addUpdateRange(o, 72)
  at.needsUpdate = true
  const [x, y, z] = f.p
  for (let k = 0; k < 7; k++)
    mote(mix(x, f.q[0], Math.random()), y + Math.random() * f.tall, mix(z, f.q[2], Math.random()), vx * (0.4 + Math.random() * 0.7) + either(0.06), 0.05 + Math.random() * 0.1, vz * (0.4 + Math.random() * 0.7) + either(0.06), -0.003 - Math.random() * 0.004, 0xb9b4a8, 1.6, 0.235, 1)
}
// ---- what the water means for whoever gets into it ----
// open water at a point: how far it is to the shore (0: there is none, or a street or the railway lies over it).
// y: the height of whoever asks; from down there a bridge is overhead
function openWater(x, z, y = 0) {
  const d = shoreAt(x, z)
  return d < 0 && (y < -0.02 || (!onRoad(x, z) && !railOver(x, z))) ? -d : 0
}
// away from the water, across its shore (for whoever has to stay in it, or gets out of it)
function ashoreFrom(x, z) {
  const e = 0.004,
    dx = shoreAt(x + e, z) - shoreAt(x - e, z),
    dz = shoreAt(x, z + e) - shoreAt(x, z - e),
    l = hypot(dx, dz) || 1
  return [dx / l, dz / l]
}
// the ladder nearest a point, not further than r
function ladderNear(x, z, r) {
  let best = null
  for (let i = Math.floor(x - r); i <= Math.floor(x + r); i++)
    for (let j = Math.floor(z - r); j <= Math.floor(z + r); j++)
      for (const l of ladderCells.get(cellKey(i, j)) || []) {
        const d = hypot(l.x - x, l.z - z)
        if (d < (best ? best.d : r)) best = { l, d }
      }
  return best && best.l
}
// ---- a vehicle that goes into the water ----
// It tips over the edge, falls, hits the surface, floats nose down for some seconds while it fills up, and goes to the
// bottom. b.sea: { y: how high its wheels are, vy; p, vp: its pitch (nose up) and how fast that changes; q, vq: its roll;
// t: since when, in: since when it is in the water; full: how much water is in it, 0 .. 1; still: it lies at the bottom }
function launch(b, p = 0, q = 0) {
  b.sea = { y: b.g, vy: 0, p, vp: 0, q, vq: 0, t: 0, in: null, full: 0, still: 0, prev: null, by: Math.random() < 0.5 ? 1 : -1, air: 0 }
  b.deck = null
  b.daze = 0
}
function plunge(b, dt) {
  const s = b.sea,
    { kind: k } = b.unit
  if (s.still > 1.5) return
  s.prev = [s.y, s.p, s.q]
  s.t += dt
  const high = k.high * LEN,
    c = cos(b.h),
    n = sin(b.h),
    deep = s.y < -0.02 ? -1 : 0,
    under = (u, w) => floorAt(b.x + c * u + n * w, b.z - n * u + c * w, undefined, deep),
    ground = under(0, 0),
    e = b.long * 0.62,
    front = under(e, 0),
    rear = under(-e, 0),
    // how much of it is under water
    share = clamp((LEVEL - s.y) / high, 0, 1)
  if (share > 0 && s.in === null) {
    s.in = s.t
    b.unit.dead = true
    b.unit.damage = max(b.unit.damage || 0, 0.9)
    b.unit.signal = 0
    const hard = clamp(-s.vy * 2.6 + hypot(b.vx, b.vz) * 1.4, 0.15, 1.3)
    splash(b.x + c * b.long * 0.5, b.z - n * b.long * 0.5, hard, b.long)
    if (b.c) b.c.wreck = true
  }
  if (share > 0) s.full = min(1, s.full + dt / (k.thin ? 0.5 : k.open ? 4 : 7.5))
  // up and down
  s.vy += (-0.42 + min(1, share / 0.44) * 0.42 * (share > 0.44 ? 1 + (share - 0.44) * 1.6 : 1) * (1 - 0.72 * s.full * s.full)) * dt
  if (share > 0) s.vy *= Math.exp(-(3 + 3 * s.full) * dt)
  s.y += s.vy * dt
  // the nose goes down first: over the edge it tips by itself, in the water the engine pulls it down
  const lies = s.y < ground + 0.004
  if (share < 0.3 && lies) {
    // down an earth bank on its wheels
    s.vp += ((clamp(atan2(front - rear, 2 * e), -0.65, 0.65) - s.p) * 70 - s.vp * 14) * dt
    s.vq += ((clamp(atan2(under(0, -b.wide) - under(0, b.wide), 2 * b.wide), -0.6, 0.6) - s.q) * 70 - s.vq * 14) * dt
    const pull = -GRAVITY * 0.9 * sin(s.p) * dt,
      over = GRAVITY * 0.7 * sin(s.q) * dt
    b.vx += c * pull + n * over
    b.vz += -n * pull + c * over
  } else if (share < 0.3) {
    if (front < s.y - 0.012 && rear > s.y - 0.008) s.vp -= 7 * dt
    else if (rear < s.y - 0.012 && front > s.y - 0.008) s.vp += 7 * dt
    if (under(0, b.wide) < s.y - 0.012 && under(0, -b.wide) > s.y - 0.008) s.vq += 5 * dt
    else if (under(0, -b.wide) < s.y - 0.012 && under(0, b.wide) > s.y - 0.008) s.vq -= 5 * dt
  }
  if (share > 0) {
    const toP = lies ? clamp(atan2(front - rear, 2 * e), -0.5, 0.5) : -0.16 - 0.34 * s.full + 0.02 * sin(s.t * 2.1),
      toQ = lies ? 0.12 * s.by : 0.05 * sin(s.t * 1.7) + 0.16 * s.full * s.by
    s.vp += ((toP - s.p) * 7 - s.vp * 3.2) * dt
    s.vq += ((toQ - s.q) * 7 - s.vq * 3.2) * dt
    const slow = Math.exp(-(1.3 + 2 * share) * dt)
    b.vx *= slow
    b.vz *= slow
    b.r *= Math.exp(-1.6 * dt)
    // (the stream takes it along a little: to the north)
    if (!lies) b.vz -= 0.004 * dt
  }
  s.p = clamp(s.p + s.vp * dt, -1.15, 1.15)
  s.q = clamp(s.q + s.vq * dt, -1, 1)
  b.h += b.r * dt
  b.x += b.vx * dt
  b.z += b.vz * dt
  // the walls keep it in
  if (s.y < -0.012)
    for (const [u, w] of CORNER) {
      const x = b.x + cos(b.h) * u * b.long * cos(s.p) + sin(b.h) * w * b.wide,
        z = b.z - sin(b.h) * u * b.long * cos(s.p) + cos(b.h) * w * b.wide,
        d = shoreAt(x, z)
      if (d < -0.002 || d > 0.5 || (d < 0 && bankAt(d, shore.stone) < s.y + 0.02)) continue
      const [nx, nz] = ashoreFrom(x, z),
        away = min(d + 0.004, 0.25 * dt + 0.0002),
        v = b.vx * nx + b.vz * nz
      b.x -= nx * away
      b.z -= nz * away
      if (v > 0) {
        b.vx -= nx * v * 1.2
        b.vz -= nz * v * 1.2
        b.r *= 0.9
        if (v > 0.06) crunch(v * 0.5)
      }
    }
  const lie = floorAt(b.x, b.z, undefined, s.y < -0.02 ? -1 : 0) + (b.down ? 0.006 : 0)
  if (s.y < lie) {
    s.y = lie
    s.vy = max(0, s.vy)
    if (s.full === 1 && hypot(b.vx, b.vz) < 0.004) s.still += dt
  }
  b.g = s.y
}
// how it lies, and the bubbles that come up from it
function drawSea(b, x, z, h, t, dt) {
  const s = b.sea,
    { o, kind: k } = b.unit,
    [y, p, q] = s.prev ? [mix(s.prev[0], s.y, t), mix(s.prev[1], s.p, t), mix(s.prev[2], s.q, t)] : [s.y, s.p, s.q]
  o.position.set(x, y, z)
  o.rotation.set(q, h, p, 'YXZ')
  if (s.in === null || s.air > 9) return
  // air: thickest while it goes under, then less and less
  const under = LEVEL - y > k.high * LEN
  if (under) s.air += dt
  if (Math.random() > dt * (under ? 16 / (1 + s.air * 0.9) : 5 + 8 * s.full)) return
  const u = either(b.long * 0.8),
    w = either(b.wide),
    bx = x + cos(h) * u + sin(h) * w,
    bz = z - sin(h) * u + cos(h) * w
  Math.random() < 0.6 ? ring(bx, bz, 0.008 + Math.random() * 0.02, 1.1, 0.34) : foam(bx, bz, 0.012 + Math.random() * 0.016, 1.4, 0.5)
  if (Math.random() < 0.5) spray(bx, bz, 0.03, 1)
}
