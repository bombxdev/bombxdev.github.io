// ---- the name boards of the well-known places, and the fronts and steps they hang over ----
// town.signs says what stands where: { kind, at: [x, z], a: the way it faces, ... }. For places of which photographs were
// found (README names them) the wording, the colours, the sizes and the front round the board follow those; every other
// place has a plain board with its name, as such places have them (kind: 'wall', 'granite', ...). All in metres, as in
// landmarks.js. The letters are cut out of open fonts (letters.js) and raised, so they are sharp from any distance.

// ---- letters ----
// every letter once: its rings, straightened a little for small writing, and the triangles between them
const types = new Map()
function typeOf(kind, n, coarse) {
  const key = kind + n + (coarse ? '~' + coarse : '')
  if (types.has(key)) return types.get(key)
  const rings = LETTERS.kinds[kind].shapes[n].map((list) => {
    let x = 0,
      y = 0
    const ring = []
    for (let i = 0; i < list.length; i += 2) ring.push(new T.Vector2((x += list[i]), (y += list[i + 1])))
    return coarse < 0 ? sparest(ring, -coarse) : coarse ? straighter(ring, coarse) : ring
  })
  const areas = rings.map((r) => T.ShapeUtils.area(r)),
    way = Math.sign(areas.reduce((p, q) => (Math.abs(q) > Math.abs(p) ? q : p), 0)),
    outer = rings.filter((_, i) => areas[i] * way > 0).map((ring) => ({ ring, holes: [] }))
  rings.forEach((ring, i) => {
    if (areas[i] * way > 0) return
    // (a hole belongs to the smallest ring round it)
    const home = outer.filter((o) => within2(o.ring, ring[0])).sort((p, q) => Math.abs(T.ShapeUtils.area(p.ring)) - Math.abs(T.ShapeUtils.area(q.ring)))[0]
    if (home) home.holes.push(ring)
  })
  const dots = [],
    tris = [],
    edges = []
  for (const { ring, holes } of outer) {
    if (T.ShapeUtils.isClockWise(ring)) ring.reverse()
    for (const h of holes) if (!T.ShapeUtils.isClockWise(h)) h.reverse()
    const from = dots.length
    for (const [i, j, k] of T.ShapeUtils.triangulateShape(ring, holes)) tris.push(from + i, from + j, from + k)
    for (const r of [ring, ...holes]) {
      const first = dots.length
      r.forEach((p, i) => edges.push(first + i, first + ((i + 1) % r.length)))
      dots.push(...r)
    }
  }
  for (let t = 0; t < tris.length; t += 3) {
    const [a, b, c] = [dots[tris[t]], dots[tris[t + 1]], dots[tris[t + 2]]]
    if ((b.x - a.x) * (c.y - a.y) < (b.y - a.y) * (c.x - a.x)) [tris[t + 1], tris[t + 2]] = [tris[t + 2], tris[t + 1]]
  }
  const type = { dots, tris, edges }
  types.set(key, type)
  return type
}
function within2(ring, p) {
  let inside = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = ring[i],
      b = ring[j]
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) inside = !inside
  }
  return inside
}
// leaves out the points that move the outline by less than `off`
function straighter(ring, off) {
  const p = ring.slice()
  for (let again = true; again; ) {
    again = false
    for (let i = 0; i < p.length && p.length > 5; i++) {
      const a = p[(i + p.length - 1) % p.length],
        b = p[i],
        c = p[(i + 1) % p.length],
        l = hypot(c.x - a.x, c.y - a.y) || 1
      if (Math.abs((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x)) / l < off && hypot(b.x - a.x, b.y - a.y) < 14) {
        p.splice(i, 1)
        again = true
      }
    }
  }
  return p
}
// the fewest points of an outline that stay within `off` of it (for the smallest writing)
function sparest(ring, off) {
  const n = ring.length,
    keep = new Set(),
    split = (a, b) => {
      // (from a on to b, round the end of the list if need be)
      const p = ring[a],
        q = ring[b % n],
        l = hypot(q.x - p.x, q.y - p.y) || 1
      let far = off,
        at = -1
      for (let i = a + 1; i < b; i++) {
        const r = ring[i % n],
          d = Math.abs((r.x - p.x) * (q.y - p.y) - (r.y - p.y) * (q.x - p.x)) / l
        if (d > far) [far, at] = [d, i]
      }
      keep.add(a % n)
      if (at < 0) return
      split(a, at)
      split(at, b)
    }
  let far = 0
  ring.forEach((p, i) => hypot(p.x - ring[0].x, p.y - ring[0].y) > hypot(ring[far].x - ring[0].x, ring[far].y - ring[0].y) && (far = i))
  split(0, far)
  split(far, n)
  return ring.filter((_, i) => keep.has(i))
}
// how wide a wording is when a plain letter is `high`
function widthOf(kind, text, high) {
  const { tall, lines } = LETTERS.kinds[kind]
  return ((lines[text]?.[0] || 0) * high) / plainOf(tall, text)
}
const plainOf = (tall, text) => (/[\u0e00-\u0e7f]/.test(text) ? tall[0] : /[\u3400-\u9fff]/.test(text) ? tall[2] : tall[1])
// like carving(): what is written, as one mesh. x to the right, y up, z out of the board; all of it K times as large
function inking(K = 1) {
  const pos = [],
    col = [],
    idx = [],
    tint = new T.Color()
  let ox = 0,
    oy = 0,
    oz = 0,
    k = 1,
    tc = 1,
    ts = 0
  const g = {
    at(x = 0, y = 0, z = 0, size = 1, t = 0) {
      ;[ox, oy, oz, k, tc, ts] = [x, y, z, size, cos(t), sin(t)]
      return g
    },
    // `text` as letters.json has it, round x, standing on the line y. high: of a consonant without a tail, or a capital
    // wide: squeezed if it would be longer. deep: how far the letters stand out. side: -1 begins at x, 1 ends there
    // bend: on a drum of this radius that bulges towards you. along(x): how far the wall comes forward there. track: more room between the letters, in letters' heights
    // coarse: how far the outlines may be straightened, in 1/250 of the letter's square (below 0: with as few points as can be)
    words(kind, text, x, y, z, high, color, { wide = Infinity, deep = 0.04, side = 0, bend = 0, along, track = 0, narrow = 1, lean = 0, coarse = high < 0.16 ? 5 : high < 0.34 ? 2.4 : 0 } = {}) {
      const { tall, lines } = LETTERS.kinds[kind],
        line = lines[text]
      if (!line) return void console.warn('no letters for', kind, text)
      const s = high / plainOf(tall, text),
        n = (line.length - 1) / 3,
        extra = track * high,
        long = line[0] * s * narrow + extra * (n - 1),
        q = min(1, wide / long),
        from = x - ((side + 1) / 2) * long * q
      tint.set(color)
      for (let i = 0; i < n; i++) {
        const type = typeOf(kind, line[1 + i * 3], coarse),
          gx = from + (line[2 + i * 3] * s * narrow + extra * i) * q,
          gy = y + line[3 + i * 3] * s,
          v0 = pos.length / 3,
          m = type.dots.length
        for (const d of deep ? [deep, 0] : [0]) {
          for (const p of type.dots) {
            let u = gx + (p.x * narrow + p.y * lean) * s * q,
              w = z + d
            const v = gy + p.y * s
            if (bend) [u, w] = [(bend + w) * sin(u / bend), (bend + w) * cos(u / bend) - bend]
            else if (along) w += along(u)
            pos.push((ox + (tc * u + ts * w) * k) * K, (oy + v * k) * K, (oz + (tc * w - ts * u) * k) * K)
            col.push(tint.r, tint.g, tint.b)
          }
        }
        for (const t of type.tris) idx.push(v0 + t)
        if (deep) for (let e = 0; e < type.edges.length; e += 2) {
          const [a, b] = [v0 + type.edges[e], v0 + type.edges[e + 1]]
          idx.push(a + m, b + m, b, a + m, b, a)
        }
      }
      return long * q
    },
    // capitals, the first of each word larger: '^...' in letters.json
    caps(kind, text, x, y, z, high, color, { small = 0.78, narrow = 1, wide = Infinity, space = 0.42, ...o } = {}) {
      const parts = text.split(' ').flatMap((w, i) => [[i ? space * high : 0, w[0], high], [0.03 * high, w.slice(1), high * small]]),
        long = parts.reduce((n, [gap, t, h]) => n + (gap + widthOf(kind, t, h)) * narrow, 0),
        q = min(1, wide / long)
      let u = x - (long * q) / 2
      for (const [gap, t, h] of parts) {
        u += gap * narrow * q
        u += t ? g.words(kind, t, u, y, z, h, color, { ...o, side: -1, narrow: narrow * q }) : 0
      }
    },
    empty: () => !idx.length,
    done() {
      const geo = new T.BufferGeometry()
      geo.setAttribute('position', new T.BufferAttribute(Float32Array.from(pos), 3))
      geo.setAttribute('color', new T.BufferAttribute(Float32Array.from(col), 3))
      geo.setIndex(new T.BufferAttribute((pos.length > 196605 ? Uint32Array : Uint16Array).from(idx), 1))
      // (airy: nothing to bump into, and ready as it is for pack.js)
      Object.assign(geo.userData, { painted: true, airy: true, ready: true })
      return geo
    },
  }
  return g
}

// ---- what the fronts are made of ----
// a box between two corners
const block = (g, x0, x1, y0, y1, z0, z1, color) => g.box((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(z1 - z0), color)
// steps from the ground up to `top`: the landing reaches out to z, below it n risers in all, each tread `run` deep
function steps(g, x0, x1, z, top, n, run, color, nose, y = 0) {
  for (let i = 0; i < n; i++) {
    const h = top - (i * (top - y)) / n,
      f = z + i * run
    block(g, x0, x1, y, h, i ? f - run : z - 0.02, f, color)
    if (nose !== undefined) block(g, x0 + 0.02, x1 - 0.02, h - 0.05, h + 0.012, f - 0.06, f + 0.008, nose)
  }
}
// a flat plate in any outline (corners anticlockwise as seen from the front, bulging outwards everywhere)
const sheet = (g, pts, z0, z1, color) => g.skin([z0, z1].map((z) => pts.map(([x, y]) => [x, y, z])), color)
const FLAGS = { thai: [[0xc8242c, 1], [0xf4f5f8, 1], [0x2a2f78, 2], [0xf4f5f8, 1], [0xc8242c, 1]], king: [[0xf2c21a, 6]], faith: [[0xe9b522, 6]], saffron: [[0xe07f1c, 6]] }
// a pole with a flag, blown to the right (dir -1: to the left)
function flag(g, kind, x, y, z, high, wide = 1.5, dir = 1) {
  const h = wide / 1.5
  g.limb([[x, y, z, 0.035], [x, y + high, z, 0.025]], 0xe2e3e0, 5)
  let top = y + high - 0.06
  for (const [color, part] of FLAGS[kind]) {
    const b = (h * part) / 6
    // (a fold in the cloth)
    for (let i = 0; i < 2; i++) {
      const u = [x + (dir * wide * i) / 2, x + (dir * wide * (i + 1)) / 2],
        w = [z + (i ? 0.1 : 0), z + (i ? 0.02 : 0.1)],
        d = i ? 0.1 : 0.05
      const p = [[u[0], top - b - d * i, w[0]], [u[1], top - b - d * (i + 1), w[1]], [u[1], top - d * (i + 1), w[1]], [u[0], top - d * i, w[0]]]
      for (const q of dir > 0 ? [p, [p[1], p[0], p[3], p[2]]] : [[p[1], p[0], p[3], p[2]], p]) g.quad(...q, color)
    }
    top -= b
  }
}
// the outdoor part of an air conditioner
function cooler(g, x, y, z) {
  g.box(x, y + 0.33, z, 0.86, 0.62, 0.34, 0xd9dad6)
  g.plate(x - 0.12, y + 0.33, z + 0.17, 0.25, 0.02, 0x50555a, 8)
}
// a row of upright bars, posts or mullions
function rowOf(n, x0, x1, make) {
  for (let i = 0; i < n; i++) make(n < 2 ? (x0 + x1) / 2 : x0 + ((x1 - x0) * i) / (n - 1), i)
}

// a sloping roof of strips along x, from the wall (y0, z0) down to its front edge (y1, z1), with a hanging edge
function canopy(g, x0, x1, [y0, z0], [y1, z1], colors, pitch, lip = 0.2, under = 0x8f8b84) {
  const n = max(1, Math.round((x1 - x0) / pitch))
  for (let i = 0; i < n; i++) {
    const a = x0 + ((x1 - x0) * i) / n,
      b = x0 + ((x1 - x0) * (i + 1)) / n,
      c = colors[i % colors.length]
    g.quad([a, y1, z1], [b, y1, z1], [b, y0, z0], [a, y0, z0], c)
    if (lip) g.quad([a, y1 - lip, z1 + 0.01], [b, y1 - lip, z1 + 0.01], [b, y1, z1], [a, y1, z1], c)
  }
  g.quad([x1, y1 - 0.03, z1], [x0, y1 - 0.03, z1], [x0, y0 - 0.03, z0], [x1, y0 - 0.03, z0], under)
  if (lip) g.quad([x1, y1 - lip, z1], [x0, y1 - lip, z1], [x0, y1, z1], [x1, y1, z1], under)
}
// a board on a steel frame, lamps on long arms over it
function hoarding(g, x0, x1, y0, y1, z, face, { lamps = 0, back = 0x5d6266, rim = 0xd8d9d6 } = {}) {
  block(g, x0, x1, y0, y1, z - 0.12, z, back)
  block(g, x0 + 0.06, x1 - 0.06, y0 + 0.06, y1 - 0.06, z, z + 0.04, face)
  for (const y of [y0 + 0.4, y1 - 0.4]) block(g, x0, x1, y - 0.05, y + 0.05, z - 0.55, z - 0.45, back)
  rowOf(max(2, Math.round((x1 - x0) / 1.6)), x0 + 0.1, x1 - 0.1, (x) => g.limb([[x, y0 - 0.2, z - 0.5, 0.05], [x, y1, z - 0.5, 0.05]], back, 4))
  rowOf(lamps, x0 + (x1 - x0) / (2 * lamps), x1 - (x1 - x0) / (2 * lamps), (x) => {
    g.limb([[x, y1 - 0.1, z - 0.4, 0.035], [x, y1 + 0.9, z + 0.4, 0.03], [x, y1 + 1, z + 1.1, 0.03]], back, 4)
    g.box(x, y1 + 0.98, z + 1.25, 0.5, 0.12, 0.35, rim)
  })
}
// a market stall: a table on legs with goods in trays and baskets
const GOODS = [0xc98f3f, 0xe0b45a, 0x8c4a2a, 0xd8402c, 0xe9762b, 0x6f9b3a, 0xf0d36a, 0xb7472f, 0x9a6a3c, 0xe7e0cf, 0xd46a8a]
function stall(g, x, z, w, d, n) {
  g.box(x, 0.72, z, w, 0.07, d, 0xb98a55)
  g.box(x, 0.38, z - d * 0.32, w * 0.94, 0.6, 0.05, [0x2c6d9f, 0xc23a2e, 0x2d8a62, 0xe3dccb][n % 4])
  for (const i of [-1, 1]) for (const j of [-1, 1]) g.box(x + i * (w / 2 - 0.05), 0.36, z + j * (d / 2 - 0.05), 0.05, 0.7, 0.05, 0x6d7073)
  const m = max(2, Math.round(w / 0.5))
  for (let i = 0; i < m; i++)
    for (let j = 0; j < 2; j++) {
      const c = GOODS[Math.floor(dice(n, i, j) * GOODS.length)],
        u = x - w / 2 + ((i + 0.5) * w) / m,
        v = z - d / 4 + (j * d) / 2,
        h = 0.08 + 0.14 * dice(n, j, i + 40)
      g.box(u, 0.755 + h / 2 + 0.08 * (1 - j), v, (w / m) * 0.88, h, d * 0.42, c)
    }
}

// a mast or beam of steel bars from p to q (along one axis), w thick
function lattice(g, p, q, w, color, bar = 0.045) {
  const k = [0, 1, 2].find((i) => p[i] !== q[i]),
    [i, j] = [0, 1, 2].filter((n) => n !== k),
    long = q[k] - p[k],
    n = max(1, Math.round(Math.abs(long) / (w * 1.15))),
    at = (f, a, c) => {
      const v = [0, 0, 0]
      v[k] = p[k] + long * f
      v[i] = p[i] + (a * w) / 2
      v[j] = p[j] + (c * w) / 2
      return v
    },
    rod = (a, b, r) => g.limb([[...a, r], [...b, r]], color, 4)
  const corner = [[-1, -1], [1, -1], [1, 1], [-1, 1]]
  corner.forEach((a, m) => {
    const b = corner[(m + 1) % 4]
    rod(at(0, ...a), at(1, ...a), bar)
    for (let h = 0; h < n; h++) rod(at(h / n, ...(h % 2 ? a : b)), at((h + 1) / n, ...(h % 2 ? b : a)), bar * 0.6)
  })
}
// a rail with clothes on it
function rack(g, x, z, w, n) {
  for (const i of [-1, 1]) g.box(x + (i * w) / 2, 0.8, z, 0.04, 1.6, 0.04, 0x9aa0a3)
  g.box(x, 1.58, z, w, 0.04, 0.04, 0x9aa0a3)
  const m = Math.round(w / 0.26)
  for (let i = 0; i < m; i++) {
    const h = 0.6 + 0.35 * dice(n, i, 7)
    g.box(x - w / 2 + ((i + 0.5) * w) / m, 1.54 - h / 2, z, 0.2, h, 0.34, CLOTHES[Math.floor(dice(n, i, 3) * CLOTHES.length)])
  }
}
const CLOTHES = [0xd8d4cc, 0x2f3338, 0xb8342e, 0x2c5f9e, 0xe5a93a, 0x6a3f7c, 0x3f8a62, 0xe07b96, 0xf1efe8, 0x7a5136, 0x59a7c2, 0x8d2438]

// ---- what Thai temples and their gates are made of ----
// a beam between two points of the same upright plane, w across it and d deep
function beam(g, [x0, y0], [x1, y1], z, w, d, color) {
  const l = hypot(x1 - x0, y1 - y0) || 1,
    [u, v] = [(-(y1 - y0) / l) * (w / 2), ((x1 - x0) / l) * (w / 2)]
  g.skin([z - d / 2, z + d / 2].map((q) => [[x0 - u, y0 - v, q], [x1 - u, y1 - v, q], [x1 + u, y1 + v, q], [x0 + u, y0 + v, q]]), color)
}
// the pointed front over a gate or a porch: its sides bend inwards, flames grow along them, and a spike stands on top
function pediment(g, x, half, y0, y1, z, d, { field, edge, flame = edge, bow = 0.12, n = 8, rim = 0.3, tip = 1.2, teeth = 2, size = 0.5 }) {
  const side = (t) => half * (1 - t) - bow * half * sin(t * PI),
    up = (t) => y0 + (y1 - y0) * t
  for (let i = 0; i < n; i++) {
    const [t, u] = [i / n, (i + 1) / n],
      [a, c, y, v] = [side(t), side(u), up(t), up(u)]
    g.quad([x - a, y, z + d / 2], [x + a, y, z + d / 2], [x + c, v, z + d / 2], [x - c, v, z + d / 2], field)
    g.quad([x + a, y, z - d / 2], [x - a, y, z - d / 2], [x - c, v, z - d / 2], [x + c, v, z - d / 2], field)
    for (const s of [-1, 1]) {
      beam(g, [x + s * a, y], [x + s * c, v], z, rim, d + 0.16, edge)
      for (let k = 0; k < teeth; k++) {
        const q = t + (k + 0.5) / (n * teeth),
          e = 0.5 / (n * teeth),
          [p0, p1] = [[x + s * (side(q - e) + rim * 0.3), up(q - e)], [x + s * (side(q + e) + rim * 0.3), up(q + e)]],
          top = [x + s * (side(q) + rim * 0.4 + size * 0.75), up(q) + size]
        for (const w of [-1, 1]) {
          const f = [p0, top, p1].map(([X, Y]) => [X, Y, z + w * 0.05])
          s * w > 0 ? g.tri(...f, flame) : g.tri(f[0], f[2], f[1], flame)
        }
      }
    }
  }
  if (tip) g.limb([[x, y1 - 0.2, z, rim * 0.55], [x, y1 + tip * 0.3, z, rim * 0.6], [x, y1 + tip * 0.5, z, rim * 0.22], [x, y1 + tip, z, 0.02]], flame, 6)
}
// the horn at the end of a ridge or an eave: it curls outwards (dir) and up
const horn = (g, x, y, z, k, dx, dz, color) => g.limb([[0, -0.1, 0.16], [0.35, 0.25, 0.17], [0.42, 0.8, 0.14], [0.22, 1.25, 0.1], [0.5, 1.9, 0.02]].map(([o, u, r]) => [x + dx * o * k, y + u * k, z + dz * o * k, r * k]), color, 5)
// a golden scroll on a panel
const scroll = (g, x, y, z, r, dir, color, turn = 0) =>
  g.limb(Array.from({ length: 9 }, (_, i) => {
    const t = turn + (i / 8) * 4.6,
      q = r * (1 - i * 0.095)
    return [x + dir * q * cos(t), y + q * sin(t), z, r * (0.15 - i * 0.009)]
  }), color, 4, 0.7)
// the wheel of the teaching
function wheel(g, x, y, z, r, color, hub = color) {
  const n = 16
  for (let i = 0; i < n; i++) {
    const [a, c] = [(i / n) * 2 * PI, ((i + 1) / n) * 2 * PI]
    beam(g, [x + r * 0.88 * cos(a), y + r * 0.88 * sin(a)], [x + r * 0.88 * cos(c), y + r * 0.88 * sin(c)], z, r * 0.24, r * 0.16, color)
  }
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * 2 * PI
    beam(g, [x, y], [x + r * 0.84 * cos(a), y + r * 0.84 * sin(a)], z, r * 0.1, r * 0.12, color)
    g.plate(x + r * 1.06 * cos(a), y + r * 1.06 * sin(a), z - r * 0.04, r * 0.09, r * 0.1, color, 6)
  }
  g.plate(x, y, z, r * 0.24, r * 0.14, hub, 12)
}
// a square pillar with a base and a lotus on top
function pillar(g, x, z, y0, y1, w, color, { cap, foot = color, high = 0.5 } = {}) {
  block(g, x - w * 0.72, x + w * 0.72, y0, y0 + high, z - w * 0.72, z + w * 0.72, foot)
  block(g, x - w * 0.6, x + w * 0.6, y0 + high, y0 + high * 1.5, z - w * 0.6, z + w * 0.6, foot)
  block(g, x - w / 2, x + w / 2, y0 + high * 1.5, y1, z - w / 2, z + w / 2, color)
  if (cap === undefined) return
  const h = w * 1.3
  g.skin([[y1 - h, 0.52], [y1 - h * 0.86, 0.62], [y1 - h * 0.6, 0.56], [y1 - h * 0.2, 0.74], [y1, 0.8]].map(([y, q]) => [[x - w * q, y, z + w * q], [x + w * q, y, z + w * q], [x + w * q, y, z - w * q], [x - w * q, y, z - w * q]]), cap)
}
// a long roof along x: tiles in two reds, boards at its ends, horns. half: how far down it comes at each side
function longRoof(g, x0, x1, y0, y1, half, tiles, board, { z = 0, n = 8, horns = 1, thick = 0.25 } = {}) {
  for (const s of [-1, 1])
    for (let i = 0; i < n; i++) {
      const [a, c] = [x0 + ((x1 - x0) * i) / n, x0 + ((x1 - x0) * (i + 1)) / n],
        [p, q] = s > 0 ? [a, c] : [c, a],
        m = (y0 + y1) / 2 - (y1 - y0) * 0.05 // (it hangs in a little)
      g.quad([p, y0, z + s * half], [q, y0, z + s * half], [q, m, z + (s * half) / 2], [p, m, z + (s * half) / 2], tiles[i % 2])
      g.quad([p, m, z + (s * half) / 2], [q, m, z + (s * half) / 2], [q, y1, z], [p, y1, z], tiles[i % 2])
      g.quad([q, y0 - thick, z + s * half], [p, y0 - thick, z + s * half], [p, y1 - thick * 2, z], [q, y1 - thick * 2, z], board)
      g.quad([p, y0 - thick, z + s * half], [q, y0 - thick, z + s * half], [q, y0, z + s * half], [p, y0, z + s * half], board)
    }
  for (const [x, d] of [[x0, -1], [x1, 1]]) {
    for (const s of [-1, 1]) {
      g.limb([[x, y0 - 0.1, z + s * (half + 0.15), 0.24], [x, (y0 + y1) / 2 - (y1 - y0) * 0.05, z + (s * half) / 2, 0.24], [x, y1 + 0.1, z, 0.24]], board, 4)
      if (horns) horn(g, x, y0 + 0.1, z + s * half, 0.75 * horns, 0, s, board)
    }
    if (horns) horn(g, x, y1 + 0.15, z, 1.1 * horns, d, 0, board)
    // (the ends are closed between the tiles and the boards below)
    for (const s of [-1, 1]) {
      const p = [[x, y0 - thick, z + s * half], [x, y1 - thick * 2, z], [x, y1, z], [x, (y0 + y1) / 2 - (y1 - y0) * 0.05, z + (s * half) / 2], [x, y0, z + s * half]]
      if (s * d > 0) p.reverse()
      for (let i = 1; i < 4; i++) g.tri(p[0], p[i], p[i + 1], board)
    }
  }
  block(g, x0, x1, y1 - 0.12, y1 + 0.16, z - 0.14, z + 0.14, board)
}
// the standing figure of a Buddha, small, all of one colour
function figure(g, x, y, z, k, color) {
  g.turned([[0, 0.24, 0.2], [0.06, 0.24, 0.2], [0.07, 0.15, 0.1], [0.55, 0.13, 0.09], [0.8, 0.11, 0.08], [1.05, 0.17, 0.09], [1.22, 0.16, 0.08], [1.27, 0.05, 0.05], [1.33, 0.08, 0.08], [1.45, 0.085, 0.09], [1.55, 0.05, 0.05], [1.68, 0.005, 0.005]].map(([h, a, c]) => [y + h * k, a * k, c * k, x, z]), color, 8)
  for (const s of [-1, 1]) g.limb([[x + s * 0.16 * k, y + 1.18 * k, z, 0.045 * k], [x + s * 0.2 * k, y + 0.9 * k, z, 0.04 * k], [x + s * 0.18 * k, y + 0.62 * k, z + 0.03 * k, 0.03 * k]], color, 5)
}
// a wall with a coping and posts that end in lotus buds, from x0 to x1
function fence(g, x0, x1, high, color, { z = 0, post = 2.6, bud = color, open = false } = {}) {
  const n = max(1, Math.round((x1 - x0) / post))
  if (open) for (let i = 0; i < Math.round((x1 - x0) / 0.34); i++) g.box(x0 + 0.17 + i * 0.34, high * 0.55, z, 0.14, high * 0.7, 0.14, color)
  block(g, x0, x1, 0, high * (open ? 0.25 : 0.94), z - 0.09, z + 0.09, color)
  block(g, x0, x1, high * 0.9, high, z - 0.15, z + 0.15, color)
  rowOf(n + 1, x0, x1, (x) => {
    block(g, x - 0.2, x + 0.2, 0, high + 0.12, z - 0.2, z + 0.2, color)
    g.turned([[0.12, 0.12], [0.2, 0.2], [0.36, 0.22], [0.52, 0.12], [0.72, 0.01]].map(([y, r]) => [high + y, r, r, x, z]), bud, 6)
  })
}

// ---- plain boards, for places of which no photograph of the name sign was found: the right name on a board as such
// places have them. They stand by the road before the place, or hang on its front (s.on: how wide that is in metres,
// s.high: how high) ----
// shrubs along the foot of a wall
function shrubs(g, x0, x1, z, k, colors) {
  rowOf(max(2, Math.round((x1 - x0) / (0.7 * k))), x0, x1, (x, i) =>
    g.turned([[0, 0.2], [0.35, 0.42], [0.75, 0.32], [0.95, 0.05]].map(([y, r]) => [y * k, r * k, r * k, x, z + 0.1 * dice(i, 3, 9)]), colors[i % colors.length], 6),
  )
}
// lines of a name in the middle of a board from y0 to y1, as large as they fit into w. sizes: of the lines to each other
function title(ink, kind, lines, x, y0, y1, z, w, color, { sizes = [1, 0.62, 0.62], most = 0.6, gap = 1, behind, ...o } = {}) {
  const fit = lines.map((t, i) => (w * 1.1) / widthOf(kind, t, 1) / sizes[i]),
    rows = lines.reduce((n, _, i) => n + sizes[i], 0) + gap * lines.reduce((n, _, i) => n + (i ? sizes[i] : 0), 0),
    // (room for the marks above the letters and the tails under them)
    h = min(most, ...fit, (y1 - y0) / (rows + 0.95 * sizes[0]))
  let y = (y0 + y1) / 2 + (h * (rows - 0.28 * sizes[0])) / 2
  lines.forEach((t, i) => {
    y -= h * sizes[i]
    if (behind) ink.at(0, 0, 0, 1, PI)
    ink.words(kind, t, x, y, z, h * sizes[i], color, { deep: 0, wide: w, ...o })
    if (behind) ink.at()
    y -= gap * h * (sizes[i + 1] || 0)
  })
  return h
}
// a board on the front of a house: under its eaves if it has several storeys, else over the door
function onWall({ on, high }, w, h) {
  const wide = min(on - 0.8, w),
    y = high > 9 ? high - 1.35 : high > 5.6 ? 3.95 : max(2.2, high - 0.75)
  return { w: wide, y0: y - h / 2, y1: y + h / 2 }
}
const sizeOf = (kind, lines, high) => max(...lines.map((t, i) => widthOf(kind, t, high * (i ? 0.62 : 1))))

// ---- the places, each after its photographs ----
const PLACES = {
  // สถานีตำรวจภูธรหาดใหญ่: four white storeys with bands running all along, POLICE on the parapet, a porch with the
  // dark red name board, five steps, a ramp
  police(g, ink, b, { wide: W }, { hold }) {
    const white = 0xf4f4f0,
      shade = 0xd3d6d8,
      red = 0x94303a,
      board = 0x7c2430,
      H = 0.85,
      L = -W / 2,
      R = W / 2,
      top = 15.7
    block(g, L - 0.08, R + 0.08, 0, top, -0.4, 0.06, shade)
    block(g, L - 0.1, R + 0.1, 0, 1.75, 0, 0.16, red)
    // the bands between the windows
    for (const [y0, y1, z] of [[4.05, 5.35, 0.95], [7.45, 8.8, 0.95], [10.9, 12.25, 0.95], [13.95, top, 0.95]]) block(g, L - 0.35, R + 0.35, y0, y1, -0.6, z, white)
    block(g, R - 5.4, R - 0.4, top, top + 1.9, -6, 0.3, white)
    b(R - 2.9, top + 1.05, 0.32, 2.6, 0.8, 0.06, 'glass')
    // three floors of white windows: pairs of casements with a pane over them
    const x0 = L + 2.5,
      n = Math.round((R - x0) / 2.35),
      bay = (R - 0.2 - x0) / n
    for (const [f, y] of [5.35, 8.8, 12.25].entries()) {
      const h = f < 2 ? 2.1 : 1.7
      b((x0 + R - 0.2) / 2, y + h / 2, 0.09, R - 0.2 - x0, h, 0.06, 'glass')
      for (let i = 0; i < n; i++) {
        const x = x0 + bay * i,
          c = f < 2 ? white : 0x5a6064
        block(g, x - 0.28, x + 0.28, y, y + h, 0.06, 0.24, shade)
        if (f < 2) {
          block(g, x + 0.28, x + bay - 0.28, y, y + 0.16, 0.08, 0.2, white)
          block(g, x + 0.28, x + bay - 0.28, y + 1.32, y + 1.42, 0.08, 0.19, white)
          // (curtains behind the upper panes)
          block(g, x + 0.34, x + bay - 0.34, y + 1.42, y + h, 0.06, 0.13, i % 3 ? 0xb9c0b2 : 0x9fa8a4)
        }
        for (const t of [0, 1, 2, 3]) if (t % 3 || f < 2) block(g, x + 0.28 + ((bay - 0.56) * t) / 3 - 0.04, x + 0.28 + ((bay - 0.56) * t) / 3 + 0.04, y, y + h, 0.08, 0.2, c)
      }
      if (f < 2) for (const i of f ? [1, 9] : [2, 4, 5, 8, 9, 11]) if (i < n) cooler(g, x0 + bay * (i + 0.5), y, 0.62)
    }
    // the louvres at the left end
    block(g, L - 0.1, L + 2.1, 5.35, 13.95, 0, 0.4, 0x6f7579)
    for (let y = 5.5; y < 13.9; y += 0.42) if (y < 7.2 || (y > 8.9 && y < 10.8) || y > 12.3) block(g, L - 0.14, L + 2.14, y, y + 0.12, 0.3, 0.52, 0x9aa0a3)
    // the ground floor: dark glass over the red wall, the doors in the middle
    b(0, 2.9, 0.09, W - 0.6, 2.3, 0.08, 'glass')
    rowOf(Math.round(W / 1.7), L + 0.2, R - 0.2, (x) => Math.abs(x) > 2.8 && block(g, x - 0.13, x + 0.13, 1.75, 4.05, 0.05, 0.22, white))
    block(g, -2.7, 2.7, H, 3.5, 0.02, 0.1, 0x1f2a33)
    b(0, (H + 3.4) / 2, 0.16, 5.2, 3.4 - H, 0.05, 'glass')
    for (const x of [-2.7, -1.35, 0, 1.35, 2.7]) block(g, x - 0.06, x + 0.06, H, 3.5, 0.1, 0.24, 0xe4e5e2)
    // the porch: its edge steps forward, the corners cut off
    const pw = 7.6
    sheetAcross(g, [[-pw - 1, 0.5], [-pw, 3.4], [pw, 3.4], [pw + 1, 0.5]], 3.75, 5.5, white)
    for (const s of [-1, 1]) block(g, s * 6.6 - 0.2, s * 6.6 + 0.2, H, 3.75, 2.3, 2.7, white)
    // the name on it
    const y = 4.62,
      z = 3.42
    const plaque = (d, c, z0, z1) => {
      block(g, -3.2 - d, 3.2 + d, y - 0.57 - d, y + 0.57 + d, z0, z1, c)
      for (const s of [-1, 1]) sheet(g, [[s * 3.1, -0.42 - d], [s * (3.52 + d), -0.42 - d], [s * (3.52 + d), -0.3], [s * (3.84 + d), 0], [s * (3.52 + d), 0.3], [s * (3.52 + d), 0.42 + d], [s * 3.1, 0.42 + d]].map(([u, v]) => [u, y + v]).sort(() => 0)[s > 0 ? 'slice' : 'reverse'](), z0, z1, c)
    }
    plaque(0.06, 0xf6f4ee, z, z + 0.05)
    plaque(0, board, z, z + 0.1)
    ink.words('book', 'สถานีตำรวจภูธรหาดใหญ่', 0.42, y - 0.02, z + 0.1, 0.34, 0xf2f1ec, { wide: 4.9, deep: 0.05 })
    ink.words('loop', 'HATYAI PROVINCIAL POLICE STATION', 0.42, y - 0.4, z + 0.1, 0.15, 0xe2e1dc, { wide: 4.9, deep: 0.03 })
    // the shield with the sword across it
    g.limb([[-2.62, y + 0.04, z + 0.09, 0.27], [-2.62, y + 0.04, z + 0.14, 0.25]], 0xb9bcbf, 14)
    g.limb([[-2.62, y + 0.04, z + 0.13, 0.17], [-2.62, y + 0.04, z + 0.16, 0.16]], 0x8d9296, 12)
    g.limb([[-3, y + 0.42, z + 0.14, 0.035], [-2.24, y - 0.34, z + 0.14, 0.03]], 0xd2d4d6, 4)
    // POLICE over everything
    block(g, -7, 7, top - 1.95, top + 0.3, 0.9, 1.15, 0x40303f)
    ink.words('thin', 'POLICE', 0, top - 1.33, 1.15, 0.98, 0xf3f1f0, { wide: 7.6, deep: 0.06, track: 0.12 })
    // flags on the porch, the gilded stand between them
    for (const [i, x] of [-3.6, -2.7, 2.7, 3.6].entries()) flag(g, i % 3 ? 'king' : 'thai', x, 5.5, 2.6, 2.5, 0.95)
    block(g, -1.9, 1.9, 5.5, 5.95, 1.5, 3, 0xe9b52a)
    block(g, -1.4, 1.4, 5.95, 6.35, 1.6, 2.8, 0xf2c83e)
    for (const s of [-1, 1]) urn(g, s * 1.6, 5.95, 2.6, 0.17, 0xe5b32e, 0xc8951d)
    // five steps between sloping cheeks, a ramp along the wall
    block(g, -3.1, 3.1, 0, H, 0, 1.9, 0xcfc8ba)
    steps(g, -2.75, 2.75, 1.9, H, 5, 0.32, 0xe2dccd, 0x4d4a48)
    for (const s of [-1, 1]) {
      const x = s * 2.93
      g.skin([-0.18, 0.18].map((d) => [[x + d, 0, 3.6], [x + d, 0, 0.2], [x + d, H + 0.45, 0.2], [x + d, H + 0.45, 1.9], [x + d, 0.32, 3.6]]), 0xb9b1a2)
      g.limb([[x, H + 1.15, 1.7, 0.03], [x, 1, 3.5, 0.03]], 0xb5babd, 5)
      for (const [w, h] of [[1.7, H + 1.15], [3.5, 1]]) g.limb([[x, h - 0.8, w, 0.03], [x, h, w, 0.03]], 0xb5babd, 5)
    }
    const rl = min(10, W / 2 - 4)
    hold(-3.1 - rl, 3.1, 0, 3.4, 1, true)
    g.skin([0.25, 1.7].map((w) => [[-3.1, 0, w], [-3.1, H, w], [-3.1 - rl, 0.02, w], [-3.1 - rl, 0, w]]), 0xb8b2a6)
    g.railing([-3.2, H, 1.65], [-3.1 - rl, 0.02, 1.65], 0xe9eaea, { h: 0.95, post: 1.6, bars: 9, thick: 0.05 })
    // the paving in front with its red and white kerb
    block(g, L, R, -0.1, 0.13, 0, 6.2, 0x9b9a94)
    for (let i = 0, m = Math.round(W / 1.05); i < m; i++) block(g, L + (W * i) / m, L + (W * (i + 1)) / m, -0.1, 0.17, 6.2, 6.42, i % 2 ? 0xe9e7e0 : 0xb22c33)
    // the little board right of the doors
    block(g, 3.4, 5.9, 2.0, 2.5, 0.2, 0.28, 0x33251d)
    ink.words('book', 'โรงพักเพื่อประชาชน', 4.65, 2.16, 0.28, 0.17, 0xe3b64a, { wide: 2.2, deep: 0.02 })
  },
  // ตลาดกิมหยง, the front on ถนนศุภสารรังสรรค์: the blue gable with the name on its white balcony, the tiled panel with
  // the golden letters, boards for hire, and the long orange roof over the stalls
  kimyong(g, ink, b, { wide: W }, { hold }) {
    const navy = 0x232f86,
      white = 0xefefec,
      L = -W / 2,
      R = W / 2,
      left = L - 11.5
    // the grey front, dark between its pillars at the bottom
    block(g, L, R, 3.4, 7.5, -0.2, 0.25, 0xa7a49d)
    block(g, L, R, 0, 3.4, -0.2, 0.05, 0x2b2927)
    rowOf(5, L + 0.25, R - 0.25, (x) => block(g, x - 0.22, x + 0.22, 0, 3.6, 0, 0.45, 0xc9c2b4))
    // the gable
    const gable = [[-4.75, 4.2], [4.75, 4.2], [4.75, 7.5], [0, 10.25], [-4.75, 7.5]]
    sheet(g, gable, -0.1, 0.55, navy)
    for (const s of [-1, 1]) {
      g.limb([[s * 5, 7.25, 0.62, 0.1], [0, 10.35, 0.62, 0.1]], 0x303da0, 4)
      block(g, s * 4.4, s * 5.2, 7.2, 7.4, 0.5, 0.9, white)
    }
    // its half-round window
    const arc = (r, m = 10) => Array.from({ length: m + 1 }, (_, i) => [r * cos((i / m) * PI), 8.2 + r * sin((i / m) * PI)])
    sheet(g, arc(1.05), 0.5, 0.6, white)
    sheet(g, arc(0.9), 0.55, 0.64, 0x26333c)
    for (const x of [-0.3, 0.3]) block(g, x - 0.04, x + 0.04, 8.1, 8.98, 0.6, 0.68, white)
    block(g, -0.9, 0.9, 8.44, 8.51, 0.6, 0.68, white)
    // the balcony bends forward and carries the name
    const r = 9,
      around = (x, z) => [(r + z) * sin(x / r), (r + z) * cos(x / r) - r + 1.15],
      n = 14
    for (let i = 0; i < n; i++) {
      const p = -3.35 + (6.7 * i) / n,
        q = -3.35 + (6.7 * (i + 1)) / n,
        [[x0, z0], [x1, z1], [X0, Z0], [X1, Z1]] = [around(p, 0), around(q, 0), around(p, -0.7), around(q, -0.7)]
      g.quad([x0, 7.1, z0], [x1, 7.1, z1], [x1, 8.1, z1], [x0, 8.1, z0], white)
      g.quad([x0, 8.1, z0], [x1, 8.1, z1], [X1, 8.1, Z1], [X0, 8.1, Z0], 0xdcdcd8)
      g.quad([X0, 7.1, Z0], [X1, 7.1, Z1], [x1, 7.1, z1], [x0, 7.1, z0], 0xb9b9b4)
      for (const y of [8.29, 8.51]) g.quad([x0, y, z0 - 0.03], [x1, y, z1 - 0.03], [x1, y + 0.06, z1 - 0.03], [x0, y + 0.06, z0 - 0.03], white)
      g.box((x0 + x1) / 2, 8.33, (z0 + z1) / 2 - 0.05, 0.06, 0.48, 0.06, white)
    }
    ink.at(0, 0, 1.15).words('heavy', 'ตลาดกิมหยง', -0.95, 7.36, 0, 0.44, navy, { wide: 3.9, deep: 0.05, bend: r, track: 0.04 })
    ink.words('carve', '金榮', 2.15, 7.34, 0, 0.5, 0xd2342a, { deep: 0.05, bend: r, track: 0.2 })
    ink.at()
    // the tiled panel over the orange roof
    block(g, -4.95, 4.95, 3.95, 4.98, 0.2, 0.75, 0xd9d3cb)
    block(g, -4.75, 4.75, 4.1, 4.84, 0.7, 0.8, 0xece6df)
    ink.words('loop', 'ศูนย์การค้าตลาดกิมหยง', -1.95, 4.31, 0.8, 0.31, 0xc9a548, { wide: 4.9, deep: 0.04 })
    ink.words('brush', '金榮百貨商場', 2.85, 4.29, 0.8, 0.36, 0xc9a548, { wide: 3, deep: 0.04, track: 0.2 })
    g.limb([[0.85, 4.47, 0.78, 0.31], [0.85, 4.47, 0.88, 0.29]], 0x6b5140, 16)
    g.limb([[0.85, 4.47, 0.88, 0.21], [0.85, 4.47, 0.9, 0.2]], 0xc09a55, 14)
    // boards: the dark screen, the silver sheet, the tall one that is for hire
    block(g, L - 1.8, -4.95, 4.4, 9.2, -0.6, 0.6, 0x22262a)
    block(g, L - 1.55, -5.2, 5.4, 9, 0.6, 0.66, 0x131a22)
    for (const [x, y, w, h, c] of [[-0.9, 7.6, 1.5, 1.6, 0x1f5a7a], [0.8, 6.7, 1.3, 1.1, 0x2b8f9c], [-0.5, 6.1, 2.4, 0.5, 0x173b55]]) g.box((L - 6.75) / 2 + x, y, 0.68, w, h, 0.02, c)
    hoarding(g, -4.7, 4.55, 5.05, 6.95, 1.6, 0xc9ced2, { lamps: 0 })
    hoarding(g, 4.75, R + 1.2, 4.3, 11.2, 1.15, 0xe9a22c, { lamps: 3 })
    block(g, 4.81, R + 1.14, 4.36, 7.4, 1.19, 1.2, 0xe2662a)
    ink.words('bold', 'ติดต่อโฆษณา', (4.75 + R + 1.2) / 2, 8.3, 1.2, 0.5, 0x3a3230, { wide: 4, deep: 0.01 })
    // further left they stand on the stalls' own frame
    for (const [x0, x1, y1, c, d] of [[left + 0.2, left + 3.1, 9.3, 0x2467b5, 0x7fb0e2], [left + 3.3, L - 1.9, 9.1, 0xf0d24a, 0xf7ecc0]]) {
      hoarding(g, x0, x1, 4.6, y1, 0.9, c, { lamps: 2 })
      block(g, x0 + 0.3, x1 - 0.3, 5, 6.1, 0.94, 0.95, d)
    }
    ink.words('bold', 'ติดต่อโฆษณา', (left + 3.3 + L - 1.9) / 2, 7.5, 0.94, 0.46, 0x2b4a9a, { wide: 4.4, deep: 0.01 })
    // the long roofs: orange sheets, cloth under them
    canopy(g, left, R + 1.2, [4, 0.3], [3.35, 2.9], [0xe0622f, 0xc9532a], 0.36, 0.22)
    const cloth = [[0x2f8f6b], [0x2f8f6b], [0x2a66ad, 0xe3b33c, 0x2a66ad, 0xe9e3d2], [0x8d8f86], [0x2f8f6b], [0x2a5fa8]]
    const parts = cloth.length
    cloth.forEach((c, i) => {
      const x0 = R + 1.2 - ((R + 1.2 - left) * (i + 1)) / parts,
        x1 = R + 1.2 - ((R + 1.2 - left) * i) / parts
      canopy(g, x0 + 0.05, x1 - 0.05, [3.05, 1.5], [2.5, 4.3], c, 0.6, 0.18, 0x5e6a62)
    })
    rowOf(8, left + 0.1, R + 1.1, (x) => g.limb([[x, 0, 4.15, 0.04], [x, 2.6, 4.15, 0.035]], 0x8a8d8f, 5))
    rowOf(4, left + 0.1, L - 0.6, (x) => g.limb([[x, 0, 0.2, 0.06], [x, 4.6, 0.2, 0.05]], 0x6d7174, 5))
    hold(left, -1.4, 2, 3.4)
    hold(1.4, R, 2, 3.4)
    // the stalls, a way in between them
    for (let i = 0; i < 12; i++) {
      const x = left + 1.2 + i * ((R - left - 1.4) / 11)
      if (Math.abs(x) > 1.6) stall(g, x, 2.6 + 0.5 * dice(i, 3, 1), 1.9, 0.95, i)
      if (i % 2) stall(g, x, 0.95, 1.7, 0.7, i + 20)
    }
  },
  // ลีการ์เด้นส์ พลาซ่า: a wide podium with pale green bands, over its western half the white tower with its small windows, and
  // on ถนนเสน่หานุสรณ์ the stone entrance of the hotel: the name on two pillars, seven granite steps
  lee(g, ink, b, { wide: W, deep: D }, { hull, hold }) {
    const white = 0xf4f5f2,
      green = 0xa5cfba,
      dark = 0x272f34,
      stone = 0xe4d9c3,
      base = 0x35413d,
      granite = 0x8d8f8e,
      L = -W / 2,
      R = W / 2,
      H = 50,
      [n0, n1, nd] = [-2.5, 8.5, 6], // the porch goes into the building here
      up = 1.19
    // a box on one of the four sides: s from the left end as seen from outside, o how far out
    const on = (k, s0, s1, y0, y1, o0, o1, color, q = hull) =>
      k === 0 ? block(q, L + s0, L + s1, y0, y1, o0, o1, color)
      : k === 1 ? block(q, L - o1, L - o0, y0, y1, -D + s0, -D + s1, color)
      : k === 2 ? block(q, R - s1, R - s0, y0, y1, -D - o1, -D - o0, color)
      : block(q, R + o0, R + o1, y0, y1, -s1, -s0, color)
    const long = [W, D, W, D]
    for (let k = 0; k < 4; k++) {
      const l = long[k],
        part = (p, q, ...r) => on(k, l * p, l * q, ...r)
      on(k, -0.3, l + 0.3, k ? 5 : 7, H, 0, 0.3, white)
      for (const [y0, y1] of [[9.4, 12.6], [14.4, 17.8], [19.8, 27], [33.8, 39.4]]) on(k, -0.42, l + 0.42, y0, y1, 0.28, 0.42, green)
      for (const [y, h, p, q] of [[13.2, 0.55, 0.04, 0.44], [13.5, 0.55, 0.54, 0.98], [18.5, 0.6, 0.02, 0.4], [18.9, 0.6, 0.5, 0.98], [28.2, 1.7, 0.05, 0.97], [31.1, 1.7, 0.05, 0.97]]) part(p, q, y, y + h, 0.28, 0.36, dark)
      for (let i = 0; i < 10; i++) part(0.07 + i * 0.09, 0.1 + i * 0.09, 36.3, 36.8, 0.4, 0.46, dark)
      // the glazed floor under the eaves, and the eaves
      part(0.06, 0.97, 40.6, 45.6, 0.28, 0.34, 0xb9c8c6)
      const n = Math.round((l * 0.91) / 2.3)
      for (let i = 0; i <= n; i++) part(0.06 + (0.91 * i) / n - 0.05 / l, 0.06 + (0.91 * i) / n + 0.05 / l, 40.6, 45.6, 0.3, 0.42, white)
      for (const y of [42.2, 43.9]) part(0.06, 0.97, y, y + 0.12, 0.3, 0.42, white)
      on(k, -1.1, l + 1.1, 46.8, H + 0.9, 0.3, 1.1, white)
      // the ground floor: shop windows (the porch is open)
      for (const [p, q] of k ? [[0, l]] : [[0, n0 - L], [n1 - L, l]]) {
        on(k, p, q, 4.4, 7.1, 0, 0.3, white, g)
        const e = Math.round((q - p) / 3)
        for (let i = 0; i <= e; i++) on(k, p + ((q - p) * i) / e - 0.12, p + ((q - p) * i) / e + 0.12, 0, 4.4, 0, 0.3, 0xd5d8d5, g)
        on(k, p, q, 0, 0.35, 0, 0.32, 0x6c706f, g)
        const [x, z, w, d] = k === 0 ? [L + (p + q) / 2, 0.1, q - p, 0.12] : k === 1 ? [L - 0.1, -D + (p + q) / 2, 0.12, q - p] : k === 2 ? [R - (p + q) / 2, -D - 0.1, q - p, 0.12] : [R + 0.1, -(p + q) / 2, 0.12, q - p]
        b(x, 2.4, z, w, 4.1, d, 'glass')
      }
    }
    // McDonald's on the corner
    for (const [k, s0, s1] of [[0, -0.6, 9.5], [1, D - 15, D + 0.6]]) {
      on(k, s0, s1, 4.3, 5.5, 0.25, 0.6, 0x1d1c1c, g)
      const [m0, m1] = k ? [s1 - 9.6, s1 - 7.2] : [3.6, 6]
      on(k, m0, m1, 4.1, 5.7, 0.55, 0.7, 0xc4161c, g)
      if (k) ink.at(L, 0, -D, 1, -PI / 2)
      else ink.at(L, 0, 0)
      ink.words('bold', 'M', (m0 + m1) / 2, 4.4, 0.7, 1.05, 0xffc72c, { deep: 0.05 })
      ink.words('bold', "McDonald's", m0 - 2.2 - (k ? 0.6 : -0.4), 4.68, 0.6, 0.42, 0xf4f4f2, { deep: 0.04, wide: 3 })
      if (k) ink.words('bold', "McDonald's", m1 + 3.2, 4.68, 0.6, 0.42, 0xf4f4f2, { deep: 0.04 })
    }
    // and the 7-Eleven beside it on the side street
    on(1, D - 25, D - 16, 4.2, 5.6, 0.25, 0.6, 0xf6f7f4, g)
    ;[0xee7f1b, 0xd8292f, 0x0b8457].forEach((c, i) => on(1, D - 25, D - 16, 3.7 + i * 0.17, 3.87 + i * 0.17, 0.25, 0.62, c, g))
    ink.at(L, 0, -D, 1, -PI / 2).words('bold', '7-ELEVEN', D - 20.5, 4.58, 0.6, 0.68, 0x0b6b43, { deep: 0.04, wide: 8 })
    ink.at()
    // over the porch the building goes on
    block(hull, n0, n1, 7, H, -nd - 0.1, 0.05, white)
    // the porch: stone at its sides, the dark doors at the back
    for (const x of [n0, n1]) block(g, x - 0.12, x + 0.12, 0, 7, -nd, 0.3, stone)
    block(g, n0, n1, 0, 7, -nd - 0.05, -nd + 0.15, stone)
    block(g, n0 + 2.2, n1 - 2.2, up, 5.2, -nd + 0.1, -nd + 0.28, 0x2c3a37)
    b((n0 + n1) / 2, up + 1.45, -nd + 0.32, 5, 2.8, 0.08, 'glass')
    for (let i = 0; i < 5; i++) block(g, n0 + 3 + i * 1.25 - 0.04, n0 + 3 + i * 1.25 + 0.04, up, up + 2.9, -nd + 0.3, -nd + 0.42, 0x9fa8a4)
    // the landing and the seven steps
    block(g, n0, n1, 0, up, -nd, -0.55, granite)
    steps(g, n0 + 0.1, n1 - 0.1, -0.55, up, 7, 0.32, 0x9b9d9b, 0x6e7170)
    // two pillars on dark bases, green tubs beside them
    for (const x of [0, 6]) {
      block(g, x - 1, x + 1, 0, up + 0.95, -1.6, 0.35, base)
      block(g, x - 1.05, x + 1.05, up + 0.78, up + 0.88, -1.65, 0.4, 0x4b5a55)
      block(g, x - 0.72, x + 0.72, up + 0.95, 6.3, -1.35, 0.1, stone)
      for (const y of [3.4, 4.6]) block(g, x - 0.74, x + 0.74, y, y + 0.05, -1.37, 0.12, 0xb8ab92)
      block(g, x - 0.85, x + 0.85, 6.1, 6.35, -1.48, 0.23, 0x4a5450)
      block(g, x - 1, x + 1, 6.35, 7, -1.6, 0.38, 0x39433f)
      g.turned([[up + 0.95, 0.24, 0.24, x + 0.3, 0.7], [up + 1.05, 0.42, 0.42, x + 0.3, 0.7], [up + 1.3, 0.5, 0.5, x + 0.3, 0.7]].map(([y, ...q]) => [y - up - 0.5, ...q]), 0x1f5a41, 10)
      hold(x - 1, x + 1, -1.6, 0.4, 7)
    }
    hold(n0, n1, -1.6, 1.4, up, true)
    // the stone front with the name, its ends slanting back
    const front = [[n0 - 0.5, 0], [n0 + 0.6, 1.25], [n1 - 0.6, 1.25], [n1 + 0.5, 0]],
      slab = (y0, y1, grow, color) => g.skin([y0, y1].map((y) => [[front[0][0], -0.1], ...front, [front[3][0], -0.1]].map(([x, z], i) => [x + (i < 3 ? -grow : grow), y, z + (i > 1 && i < 4 ? grow : 0)])), color)
    slab(7, 11.9, 0, 0xe9dfcb)
    slab(6.95, 7.12, 0.08, 0x3a3f3c)
    slab(11.8, 12.05, 0.12, 0x3a3f3c)
    const mid = (n0 + n1) / 2
    ink.caps('book', 'LEE GARDENS PLAZA HOTEL', mid, 7.75, 1.25, 1.05, 0x1f4a45, { narrow: 0.74, wide: 8.9, deep: 0.1 })
    ink.words('bold', 'โรงแรม ลี การ์เดนส์ พลาซ่า', mid, 9.18, 1.25, 0.42, 0x2f3b38, { wide: 5.6, deep: 0.07 })
    g.skin([1.24, 1.36].map((z) => Array.from({ length: 18 }, (_, i) => [mid + 0.88 * cos((i / 9) * PI), 10.65 + 0.62 * sin((i / 9) * PI), z])), 0x27332f)
    ink.words('book', 'L', mid - 0.05, 10.32, 1.36, 0.68, 0xc9d2cc, { deep: 0.04, lean: 0.35 })
    // the hotel's lit board on the pavement
    block(g, -5.6, -3.6, 2.55, 4, 1.2, 1.42, 0xf4f4f0)
    g.limb([[-4.6, 4, 1.3, 0.62], [-4.6, 4, 1.42, 0.62]], 0xf4f4f0, 14)
    for (const x of [-5.4, -3.8]) g.limb([[x, 0, 1.3, 0.06], [x, 2.6, 1.3, 0.06]], 0xb9bcbd, 6)
    ink.words('bold', 'โรงแรม ลี การ์เดนส์ พลาซ่า', -4.6, 3.6, 1.42, 0.13, 0x2a7a4f, { wide: 1.8, deep: 0.01 })
    ink.caps('book', 'LEE GARDENS PLAZA HOTEL', -4.6, 3.28, 1.42, 0.15, 0x1f4a45, { narrow: 0.8, wide: 1.8, deep: 0.01 })
    block(g, -5.3, -4.2, 2.8, 2.98, 1.42, 1.44, 0xe8862a)
    g.tri([-4.2, 2.72, 1.44], [-3.85, 2.89, 1.44], [-4.2, 3.06, 1.44], 0xe8862a)
    g.limb([[-4.6, 4.25, 1.42, 0.2], [-4.6, 4.25, 1.46, 0.2]], 0x2a7a4f, 10)
    // the garden on the podium
    for (const [x0, x1, z0, z1] of [[L + 0.8, L + 2.6, -D + 6, -3], [L + 2.6, R - 2, -2.8, -1.2], [R - 2.6, R - 1.2, -D + 8, -3]]) block(hull, x0, x1, H, H + 1.3, z0, z1, 0x4f7f43)
    for (let i = 0; i < 13; i++) {
      const [x, z] = i < 8 ? [L + 2.4, -5 - i * 6.3] : [L + 8 + (i - 8) * 6, -2.6],
        r = 1.2 + 0.7 * dice(i, 5, 2)
      b(x, H + 1.5, z, 0.25, 3, 0.25, 0x6d5a40)
      b(x, H + 2.8, z, r * 2, r * 1.9, r * 2, [0x4f8a3f, 0x3f7a3a, 0x6a9a48][i % 3], leaf)
    }
    // the tower: twelve windows to a floor on its long sides, nineteen floors
    const [t0, t1, z0, z1, top] = [L + 4.6, L + 20.6, -4.5, -46.5, 110]
    block(hull, t0, t1, H, top - 9, z1, z0, white)
    block(hull, t0, t1, top - 9, top + 1.2, z1, z0 - 7.5, white)
    block(hull, t0 + 0.6, t1 - 0.6, H, H + 2.6, z1 + 0.6, z0 + 0.12, 0xc9cfca)
    const pane = (k, s, y) => {
      // two dark panes with a white bar between them
      for (const [p, q] of [[-0.78, -0.06], [0.06, 0.78]]) {
        const [a, c] = [s + p, s + q],
          at = k === 1 ? (u, v) => [t0 - 0.05, v, z1 + u] : k === 3 ? (u, v) => [t1 + 0.05, v, z0 - u] : k === 0 ? (u, v) => [t0 + u, v, z0 + 0.05] : (u, v) => [t1 - u, v, z1 - 0.05]
        hull.quad(at(a, y), at(c, y), at(c, y + 1.3), at(a, y + 1.3), dark)
      }
    }
    const rows = 19,
      pitch = (top - H - 4.4) / rows
    for (let r = 0; r < rows; r++) {
      const y = H + 3.6 + r * pitch
      for (let i = 0; i < 12; i++) {
        if (r > 15 && i > 9) continue
        const s = ((i + 0.5) * (z0 - z1)) / 12
        pane(1, s, y)
        pane(3, z0 - z1 - s, y)
      }
      if (r < 16) for (let i = 0; i < 4; i++) for (const k of [0, 2]) pane(k, ((i + 0.5) * (t1 - t0)) / 4, y)
      else for (let i = 0; i < 4; i++) pane(2, ((i + 0.5) * (t1 - t0)) / 4, y)
    }
    // at its corner the steps of dark and turquoise glass, and the round room on top
    for (let i = 0; i < 4; i++) block(hull, t0 - 0.1, t1 + 0.1, top - 8.8 + i * 2, top - 7.6 + i * 2, z0 - 7.6, z0 - 1.6 - i * 1.3, i % 2 ? 0x2fa9b8 : 0x2a4750)
    hull.turned([[top - 1, 5.4], [top + 0.4, 6.6], [top + 1, 6.9]].map(([y, r]) => [y, r, r, t0 + 7.6, z0 - 7]), 0x2fa9b8, 22)
    hull.turned([[top + 1, 6.6], [top + 3.4, 6.6]].map(([y, r]) => [y, r, r, t0 + 7.6, z0 - 7]), 0x3f6a74, 22)
    hull.turned([[top + 3.4, 7], [top + 4.3, 7], [top + 4.9, 5]].map(([y, r]) => [y, r, r, t0 + 7.6, z0 - 7]), 0x8fd3da, 22)
    // the machine house with the red board
    block(hull, t0 + 1, t0 + 10, top + 1, top + 7.6, z0 - 24, z0 - 15.5, white)
    block(hull, t0 + 0.7, t0 + 1.05, top + 2.4, top + 7, z0 - 22, z0 - 17, 0xc4161c)
    ink.at(t0 + 0.7, 0, z0 - 19.5, 1, -PI / 2).words('bold', 'M', 0, top + 3.2, 0, 3, 0xffc72c, { deep: 0.2 })
    ink.at()
    for (const [x, z, w, h, d] of [[t0 + 5, z1 + 6, 7, 2.6, 5], [t0 + 11, z1 + 16, 4, 2, 6]]) block(hull, x - w / 2, x + w / 2, top + 1, top + 1 + h, z - d / 2, z + d / 2, 0xd9dcd8)
  },
  // ตลาดสันติสุข: the orange-red board along the arcade, on both its streets
  santisuk(g, ink, b, { wide: W }) {
    const L = -W / 2,
      R = W / 2,
      gold = 0xffd23a
    block(g, L, R, 3.3, 4.75, 0.05, 1.5, 0xd8421e)
    block(g, L, R, 4.75, 4.85, 0, 1.6, 0xb9b4a8)
    block(g, L, R, 3.2, 3.32, 0, 1.52, 0xe9e2d2)
    rowOf(Math.round(W / 2.4), L + 1, R - 1, (x) => g.box(x, 3.18, 0.8, 0.22, 0.05, 0.22, 0xfff3d0))
    rowOf(Math.round(W / 4.6) + 1, L + 0.2, R - 0.2, (x) => block(g, x - 0.2, x + 0.2, 0, 3.3, 1, 1.4, 0xd9d2c4))
    const n = Math.max(1, Math.round(W / 14))
    for (let i = 0; i < n; i++) {
      const x = L + ((i + 0.5) * W) / n
      ink.words('bold', 'สันติสุข', x - 2.6, 3.62, 1.5, 0.62, gold, { deep: 0.08 })
      ink.words('brush', '太平門市', x + 2.2, 3.95, 1.5, 0.62, gold, { deep: 0.06, track: 0.35 })
      ink.words('bold', 'SANTISUK MARKET', x + 2.2, 3.47, 1.5, 0.3, gold, { deep: 0.05, track: 0.1 })
    }
    for (let i = 0; i < Math.round(W / 2.3); i++) {
      const x = L + 1.2 + i * 2.3
      if (x < R - 0.8) i % 3 ? rack(g, x, 0.62, 1.7, i) : stall(g, x, 0.6, 1.8, 0.8, i)
    }
  },
  // โอเดียน: a tall white block without windows over a glazed ground floor, the bare frame of a giant board at the corner,
  // and the upright sign over the street
  odean(g, ink, b, { wide: W, deep: D, high: H }, { hull }) {
    const L = -W / 2,
      R = W / 2,
      white = 0xeaeef0,
      blue = 0xd3e0ea,
      steel = 0x8b9196
    // two sides: the one on ถนนเสน่หานุสรณ์ and, round its left corner, the one on ถนนธรรมนูญวิถี
    const on = (k, s0, s1, y0, y1, o0, o1, color, q = hull) => (k ? block(q, L - o1, L - o0, y0, y1, -D + s0, -D + s1, color) : block(q, L + s0, L + s1, y0, y1, o0, o1, color))
    for (const [k, l] of [[0, W], [1, D]]) {
      on(k, -0.25, l, 5.6, H + 0.6, 0, 0.25, white)
      for (let y = 9.4; y < H; y += 4.1) on(k, -0.26, l, y, y + 0.08, 0.2, 0.27, 0xc3cdd3)
      on(k, -0.28, l, H - 5, H - 1.2, 0.2, 0.3, blue)
      // the ground floor under its canopy
      on(k, -1.5, l, 4.3, 5.7, 0, 1.5, 0xb7bab9, g)
      on(k, 0, l, 0, 0.5, 0, 0.25, 0x5b5048, g)
      rowOf(Math.round(l / 5), 0.5, l - 0.5, (s) => on(k, s - 0.35, s + 0.35, 0, 4.4, 0, 0.55, 0x8d7f72, g))
      if (k) b(L - 0.1, 2.4, -D / 2, 0.12, 3.8, D - 0.4, 'glass')
      else b(0, 2.4, 0.1, W - 0.4, 3.8, 0.12, 'glass')
    }
    ink.at(L - 1.5, 0, -D + 9, 1, -PI / 2).words('bold', 'STARBUCKS COFFEE', 0, 4.72, 0, 0.58, 0x1d6b4a, { deep: 0.08 })
    ink.at()
    // the frame
    for (const [s0, s1] of [[0.4, 7]]) {
      for (let y = 6.4; y < H - 0.5; y += 3.1) {
        g.box(L + (s0 + s1) / 2, y, 1.15, s1 - s0, 0.12, 0.12, steel)
        g.box(L - 1.15, y, -(s0 + s1) / 2, 0.12, 0.12, s1 - s0, steel)
      }
      rowOf(5, s0, s1, (s) => {
        g.box(L + s, (6 + H) / 2, 1.2, 0.12, H - 6, 0.12, steel)
        g.box(L - 1.2, (6 + H) / 2, -s, 0.12, H - 6, 0.12, steel)
      })
    }
    // the upright sign: read from up and down the street
    const x = L + 8.4,
      y0 = 6.2
    block(g, x - 0.18, x + 0.18, y0, y0 + 7.2, 0.35, 2.15, 0xc22d72)
    block(g, x - 0.19, x + 0.19, y0 + 5.7, y0 + 7.2, 0.33, 2.17, 0xf5f3f4)
    for (const y of [y0 + 1, y0 + 6]) g.box(x, y, 0.2, 0.1, 0.1, 0.5, steel)
    for (const s of [-1, 1]) {
      ink.at(x + s * 0.18, 0, 1.25, 1, (s * PI) / 2)
      ;[...'ODEAN'].forEach((c, i) => ink.words('bold', c, 0, y0 + 4.62 - i * 1.1, 0, 0.84, 0xffffff, { deep: 0.05 }))
      ink.words('bold', 'ODEAN', 0, y0 + 6.45, 0.01, 0.42, 0xb3266a, { deep: 0.03 })
      ink.words('bold', 'Fashion Mall', 0, y0 + 6, 0.01, 0.2, 0xb3266a, { deep: 0.03, wide: 1.6 })
    }
    ink.at()
  },
  // ไดอาน่า: a grey front with white slashes, green steel branches climbing over it, an orange frame, and wide dark steps
  // up to the doors
  diana(g, ink, b, { wide: W, deep: D, high: H, from: [n0, n1] }, { hull, hold, bare }) {
    const L = -W / 2,
      R = W / 2,
      grey = 0x9ba1a3,
      pale = 0xe8ebe9,
      leaf_ = 0x3f9a4c,
      dark = 0x2a2b2e,
      up = 0.75,
      nd = 5,
      y0 = 6.6
    block(hull, L - 0.2, R + 0.2, y0, H + 0.8, 0, 0.3, grey)
    block(hull, n0, n1, y0, H, -nd - 0.1, 0.1, grey)
    bare(n1 + 0.6, R, y0 - 0.3)
    // white slashes
    for (const [a, c, w] of [[0.02, 0.16, 1.6], [0.3, 0.12, 1.2], [0.24, 0.4, 1], [0.78, 0.94, 1.4], [0.99, 0.84, 1.1]]) {
      const [x0, x1] = [L + a * W, L + c * W]
      hull.skin([0.29, 0.38].map((z) => [[x0 - w / 2, y0, z], [x0 + w / 2, y0, z], [x1 + w / 2, H, z], [x1 - w / 2, H, z]]), pale)
    }
    // the orange frame round a bay of glass
    const [q0, q1] = [L + W * 0.46, L + W * 0.72]
    for (const [a, c, y, Y] of [[q0, q1, 7, 7.9], [q0, q1, H - 7.4, H - 6.5], [q0, q0 + 0.9, 7, H - 6.5], [q1 - 0.9, q1, 7, H - 6.5]]) block(hull, a, c, y, Y, 0.2, 1.9, 0xd9562b)
    b((q0 + q1) / 2, (7.9 + H - 7.4) / 2, 0.9, q1 - q0 - 1.8, H - 15.3, 0.2, 'glass')
    rowOf(6, q0 + 1.6, q1 - 1.6, (x) => block(hull, x - 0.06, x + 0.06, 7.9, H - 7.4, 0.9, 1.1, 0xdfe3e2))
    // the branches
    const twig = (list, r) => hull.limb(list.map(([x, y, z = 1.1]) => [L + x * W, y0 + y * (H - y0), z, r]), leaf_, 5)
    twig([[0.18, 0], [0.2, 0.35], [0.16, 0.6], [0.23, 1.04]], 0.42)
    twig([[0.2, 0.35], [0.29, 0.62], [0.27, 0.98]], 0.32)
    twig([[0.29, 0.62], [0.4, 0.8], [0.43, 1.05]], 0.28)
    twig([[0.4, 0], [0.37, 0.4], [0.44, 0.7], [0.41, 1]], 0.36)
    twig([[0.75, 0], [0.78, 0.42], [0.73, 0.66], [0.8, 1.05]], 0.4)
    twig([[0.78, 0.42], [0.88, 0.66], [0.86, 1]], 0.3)
    twig([[0.16, 0.6], [0.05, 0.86], [0.07, 1.02]], 0.28)
    block(hull, L + 0.13 * W, L + 0.32 * W, H - 1.6, H - 0.7, 0.4, 2, leaf_)
    // the porch: dark stone, lamps in its ceiling, glass doors, and the name over them
    block(g, n0, n1, y0 - 0.15, y0 + 0.9, -0.1, 0.5, 0x7c2a33)
    block(g, n0, n1, up, y0, -nd - 0.05, -nd + 0.1, 0x3a3b3e)
    b((n0 + n1) / 2, up + 1.5, -nd + 0.16, n1 - n0 - 1, 2.9, 0.1, 'glass')
    rowOf(Math.round((n1 - n0) / 1.6), n0 + 0.5, n1 - 0.5, (x) => block(g, x - 0.05, x + 0.05, up, up + 3, -nd + 0.15, -nd + 0.28, 0x1c1d1f))
    rowOf(8, n0 + 1.5, n1 - 1.5, (x) => g.limb([[x, y0 - 0.19, -1.2, 0.16], [x, y0 - 0.14, -1.2, 0.16]], 0xfff2cf, 8))
    const m = n0 + (n1 - n0) * 0.3
    block(g, m - 4.6, m + 4.6, up + 3.05, y0, -nd + 0.1, -nd + 0.55, dark)
    ink.at(0, 0, -nd + 0.55).words('book', 'DIANA', m + 0.9, 4.45, 0, 1, 0xffffff, { deep: 0.12, track: 0.05 })
    ink.at()
    for (const [t, c] of [[0.8, 0xf2a044], [2.35, 0xffffff], [3.95, 0xf2a044], [5.5, 0xffffff]]) {
      const [x, y] = [m - 2.75, 4.95],
        p = (r, d) => [x + r * cos(t + d), y + r * sin(t + d)]
      sheet(g, [[x, y], p(0.52, -0.42), p(0.92, 0), p(0.52, 0.42)], -nd + 0.55, -nd + 0.68, c)
    }
    block(g, n0, n1, 0, up, -nd, -1.9, 0x3b3c3f)
    steps(g, n0, n1, -1.9, up, 5, 0.42, 0x4a4b4f, 0x26272a)
    for (const x of [n0, n1]) block(g, x - 0.35, x + 0.35, 0, y0, -1.2, -0.1, 0x55585b)
    hold(n0, n1, -3, -0.6, up, true)
  },
  // กรีนเวย์: over the lane into the market a gate of black steel lattice, the lit name on top, a banner under it
  greenway(g, ink, b, { wide: W }, { hold, big }) {
    const x = W / 2 - 0.4,
      y = 5.5,
      black = 0x23262a
    for (const s of [-1, 1]) {
      lattice(g, [s * x, 0, 0], [s * x, y + 0.7, 0], 0.62, black, 0.05)
      block(g, s * x - 0.45, s * x + 0.45, 0, 0.16, -0.45, 0.45, 0x8f8d86)
      hold(s * x - 0.4, s * x + 0.4, -0.4, 0.4, y)
    }
    lattice(g, [-x, y + 0.35, 0], [x, y + 0.35, 0], 0.62, black, 0.05)
    // the letters stand on the beam, a board of light behind them
    const line = (kind, text, u, c) => big.words(kind, text, u, y + 0.86, 0.2, 1.05, c, { deep: 0.16, side: -1, lean: 0.2 })
    const green = widthOf('bold', 'Green', 1.05),
      all = green + widthOf('bold', 'way', 1.05)
    line('bold', 'Green', -all / 2, 0x86eadb)
    line('bold', 'way', -all / 2 + green, 0xfafcff)
    for (const s of [-1, 1]) for (let u = -all / 2; u < all / 2; u += 0.7) g.limb([[u, y + 0.62, s * 0.12, 0.02], [u + 0.1, y + 1.6, 0.1, 0.02]], black, 4)
    // the banner of the healthy market
    block(g, -2.6, 2.6, y - 1.85, y - 0.1, 0.36, 0.4, 0xf3e7c6)
    g.limb([[1.2, y - 0.95, 0.4, 0.82], [1.2, y - 0.95, 0.42, 0.82]], 0x8cb63c, 20)
    ink.words('bold', 'ตลาดสุขภาพ', -1, y - 0.92, 0.42, 0.3, 0x2f7d46, { deep: 0.01, wide: 2.6 })
    ink.words('bold', 'ของคนเมืองหาดใหญ่', -1, y - 1.36, 0.42, 0.2, 0x7a4a2c, { deep: 0.01, wide: 2.7 })
    // a small board to each side: navy on cream
    for (const s of [-1, 1]) {
      block(g, s * (x + 1.7) - 1.25, s * (x + 1.7) + 1.25, 2.7, 3.45, 0, 0.08, 0xf1ead6)
      ink.words('bold', 'กรีนเวย์', s * (x + 1.7), 2.94, 0.08, 0.36, 0x263a72, { deep: 0.02 })
      for (const u of [-1.1, 1.1]) g.limb([[s * (x + 1.7) + u, 0, 0, 0.035], [s * (x + 1.7) + u, 3.45, 0, 0.035]], 0x8b9196, 5)
      hold(s * (x + 1.7) - 1.25, s * (x + 1.7) + 1.25, -0.1, 0.15, 3)
    }
    // strings of bulbs
    for (const s of [-1, 1]) for (let i = 0; i < 9; i++) b(s * (x + 0.4 + i * 0.35), 4.9 - 1.1 * sin((i / 8) * PI) * 0.4 - i * 0.12, 0.2, 0.1, 0.12, 0.1, 'lamp')
  },
  // อาเซียน ไนท์ บาซาร์: the long hall of corrugated sheet, open to the street, its name in orange letters at the eaves
  asean(g, ink, b, { wide: W }, { big, hull }) {
    const L = -W / 2,
      R = W / 2,
      steel = 0x565b60
    block(hull, L, R, 6.4, 9.2, 0, 0.3, 0x9da3a5)
    canopy(hull, L - 0.6, R + 0.6, [9.3, -0.4], [7.5, 4.6], [0xb7bcbd, 0xaeb4b6], 1.5, 0.75, 0x7b8184)
    // the trusses under it
    const n = Math.round(W / 6.2)
    for (let i = 0; i <= n; i++) {
      const x = L + (W * i) / n
      g.limb([[x, 0, 4, 0.09], [x, 7.5, 4, 0.09]], steel, 6)
      g.limb([[x, 6.4, 0.2, 0.05], [x, 6.6, 4, 0.05]], steel, 4)
      for (const [w0, w1] of [[0.3, 1.5], [2.7, 1.5], [2.7, 3.9]]) g.limb([[x, 6.45, w0, 0.035], [x, 8.6 - w1 * 0.36, w1, 0.035]], steel, 4)
    }
    for (const y of [6.7, 7.4]) block(g, L, R, y - 0.05, y + 0.05, 3.95, 4.05, steel)
    block(g, -7.6, 7.6, 5.7, 7.45, 4.62, 4.72, 0x2c2f33)
    big.caps('heavy', 'ASEAN NIGHT BAZAAR', 0, 6.35, 4.72, 0.86, 0xf08a1c, { narrow: 0.86, deep: 0.12, wide: 13.6 })
    ink.words('bold', 'อาเซียน ไนท์ บาซาร์', 3.4, 5.9, 4.72, 0.26, 0xe8c63a, { deep: 0.05 })
    // clothes on rails, tables, lamps: an open front all along (the stalls inside are those of the hall's own walls)
    block(g, L, R, 3.35, 6.4, -0.1, 0.06, 0x54595b)
    for (let i = 0; i < Math.floor(W / 2.5); i++) {
      const x = L + 1.3 + i * 2.5,
        d = dice(i, 3, 91)
      if (i % 9 === 4) continue // (the ways in)
      if (d < 0.62) {
        rack(g, x, 2.9, 2, i)
        if (d < 0.4) rack(g, x, 1.5, 2, i + 50)
        // and more of it hung up high
        for (let k = 0; k < 5; k++) g.box(x - 0.9 + k * 0.45, 2.6, 0.2, 0.4, 0.8 + 0.3 * dice(i, k, 5), 0.05, CLOTHES[Math.floor(dice(i, k, 9) * CLOTHES.length)])
      } else stall(g, x, 2.6, 2.1, 1, i)
      if (i % 2) b(x, 4.6, 2.2, 1.2, 0.08, 0.14, 'lamp')
    }
  },
  // บิ๊กซี เอ็กซ์ตร้า: a white roof that sweeps down to the right, under it the red shell and the wall of glass between
  // round silver columns, the name in red letters on the roof; by the street the tall mast with its two boxes
  bigc(g, ink, b, { wide: W }, { hull, big, hold, park }) {
    const R = W / 2,
      red = 0xc8202b,
      white = 0xeef0ef,
      silver = 0xb9bfc3,
      x0 = -44,
      x1 = 24,
      n = 17,
      s = (i) => i / n,
      X = (i) => x0 + (x1 - x0) * s(i),
      // the edge of the roof, the upper and the lower edge of the shell, and how far they stand out
      roof = (i) => 16.6 - 4.2 * s(i) ** 2.4,
      high = (i) => 14.9 - 4.4 * s(i) ** 1.9,
      low = (i) => 8.7 + 1.8 * s(i) ** 1.5 - 0.9 * sin(PI * s(i)),
      out = (i) => 3.2 * (1 - s(i) ** 2)
    for (let i = 0; i < n; i++) {
      const [p, q] = [X(i), X(i + 1)],
        strip = (f, h, c, e = 0) => hull.quad([p, f(i), out(i) + e], [q, f(i + 1), out(i + 1) + e], [q, h(i + 1), out(i + 1) + e], [p, h(i), out(i) + e], c)
      strip(low, high, i % 2 ? red : 0xbd1c27)
      strip(high, roof, white, 0.3)
      hull.quad([p, roof(i), out(i) + 0.3], [q, roof(i + 1), out(i + 1) + 0.3], [q, roof(i + 1) - 0.4, -12], [p, roof(i) - 0.4, -12], 0xdfe2e1)
      hull.quad([p, low(i), out(i)], [p, low(i), 0], [q, low(i + 1), 0], [q, low(i + 1), out(i + 1)], 0xa81a24)
      hull.quad([p, high(i), out(i)], [q, high(i + 1), out(i + 1)], [q, high(i + 1), out(i + 1) + 0.3], [p, high(i), out(i) + 0.3], 0xcdd1d0)
    }
    for (const [x, i] of [[x0, 0], [x1, n]]) block(hull, x - 0.15, x + 0.15, low(i), roof(i), -12, out(i) + 0.3, white)
    // the wall of glass
    const [g0, g1] = [x0 + 0.5, 8]
    b((g0 + g1) / 2, 6.7, 0.25, g1 - g0, 5.4, 0.3, 'glass')
    b((g0 + g1) / 2, 1.9, 0.25, g1 - g0, 3.7, 0.3, 'glass')
    rowOf(24, g0, g1, (x) => block(g, x - 0.05, x + 0.05, 0, 9.4, 0.38, 0.5, 0xe4e7e6))
    for (const y of [5.4, 7.2]) block(g, g0, g1, y - 0.05, y + 0.05, 0.38, 0.5, 0xe4e7e6)
    for (const x of [x0 + 1.4, -18, g1 + 0.6]) hull.turned([[0, 1], [18, 1]].map(([y, r]) => [y, r, r, x, 1.4]), silver, 14)
    // the lower canopy: red, with a white lip
    const lip = Array.from({ length: 13 }, (_, i) => [x0 + 2 + (g1 - x0 - 1) * (i / 12), 3.4 + 2.4 * sin((i / 12) * PI)])
    sheetAcross(g, [[x0 + 2, 0.3], ...lip, [g1 + 1, 0.3]], 3.9, 4.6, red)
    sheetAcross(g, [[x0 + 2, 0.3], ...lip.map(([x, z]) => [x, z + 0.12]), [g1 + 1, 0.3]], 3.72, 3.9, white)
    for (const x of [x0 + 6, -28, -9, 3]) g.limb([[x, 0, 3.6, 0.16], [x, 3.75, 3.6, 0.16]], silver, 8)
    // the plain wall to the right: green and grey waves, a few small windows
    block(hull, g1 + 2, R, 0, 12.2, 0, 0.3, white)
    for (const [y0, y1, c, d] of [[1.2, 3.4, 0xb4babb, 0.36], [6.3, 7.1, 0x7cc142, 0.38], [8.6, 10.2, 0xb4babb, 0.36]]) block(hull, g1 + 2, R, y0, y1, 0.3, d, c)
    for (let i = 0; i < 5; i++) block(hull, 27 + i * 2.4, 28.6 + i * 2.4, 7.6, 8.4, 0.3, 0.4, 0x2b333a)
    block(hull, -R, x0, 0, 12.2, 0, 0.3, white)
    block(hull, -R, x0, 6.3, 7.1, 0.3, 0.38, 0x7cc142)
    // the name on the roof
    const at = -9
    big.words('heavy', 'Big C Extra', at, 18.1, 2.6, 2.5, red, { deep: 0.35, narrow: 1.3, track: 0.12 })
    big.words('heavy', 'บิ๊กซี เอ็กซ์ตร้า', at + 8.6, 21.5, 2.6, 0.95, red, { deep: 0.2 })
    rowOf(9, at - 14, at + 14, (x) => g.limb([[x, roof((n * (x - x0)) / (x1 - x0)) - 0.2, 2.3, 0.07], [x, 18.3, 2.5, 0.07]], silver, 5))
    // the mast by the street
    const [mx, mz] = [43, 17.4]
    hull.turned([[0, 0.75], [23, 0.62]].map(([y, r]) => [y, r, r, mx, mz]), 0xdfe2e1, 12)
    hold(mx - 0.8, mx + 0.8, mz - 0.8, mz + 0.8, 20)
    for (const t of [PI / 2, -PI / 2]) {
      hull.at(mx, 0, mz, 1, t)
      big.at(mx, 0, mz, 1, t)
      block(hull, -4, 4, 15, 23.4, 0, 1.1, white)
      block(hull, -0.6, 3.8, 15.2, 23.2, 1.1, 1.16, 0xc4d83a)
      big.words('heavy', 'C', -0.5, 17.6, 1.17, 4.3, red, { deep: 0.12, narrow: 1.15 })
      big.words('heavy', 'Big', -1.9, 20.7, 1.32, 1.3, 0xf2b81d, { deep: 0.1, narrow: 1.1 })
      block(hull, -3.8, 3.8, 15.2, 17, 1.12, 1.2, 0x23418f)
      big.words('heavy', 'eXtra', 0, 15.6, 1.2, 1.1, 0xffffff, { deep: 0.08, narrow: 1.2 })
      block(hull, -4, 4, 10.6, 14.6, 0, 1.1, 0x1d5fae)
      big.words('heavy', 'Home', -1.3, 11.5, 1.1, 1, 0xffffff, { deep: 0.08, side: 0 })
      big.words('heavy', 'Pro', 1.9, 11.5, 1.1, 1, 0xf28a1e, { deep: 0.08, side: 0 })
      hull.limb([[-2.6, 13, 1.12, 0.1], [-0.6, 14, 1.12, 0.1], [1.4, 13, 1.12, 0.1]], 0xffffff, 4)
    }
    hull.at()
    big.at()
    // cars in the bays
    for (let i = 0; i < 38; i++) if (dice(i, 11, 5) < 0.42) park(-R + 3.75 * (i + 1.5), 11.75, dice(i, 11, 6) < 0.6 ? 1 : -1)
  },
  // บิ๊กซี on ถนนลพบุรีราเมศวร์ (no photograph: a plain front of the same chain)
  bigc2(g, ink, b, { wide: W }, { hull, big, hold, park }) {
    const L = -W / 2,
      R = W / 2,
      red = 0xc8202b,
      white = 0xeef0ef
    block(hull, L, R, 4.4, 11.4, 0, 0.4, white)
    block(hull, L, R, 4.4, 5.4, 0.4, 0.46, red)
    block(hull, L, R, 5.4, 5.8, 0.4, 0.45, 0xc4d83a)
    block(hull, -15, 15, 4.4, 14.4, 0, 1.4, 0xc4d83a)
    block(hull, -14.4, 14.4, 5.6, 13.8, 1.4, 1.46, white)
    big.words('heavy', 'Big C', 0, 9.35, 1.46, 3.6, red, { deep: 0.3, narrow: 1.25 })
    big.words('heavy', 'บิ๊กซี', 0, 6.0, 1.46, 1.0, 0x2f7d46, { deep: 0.15 })
    b(0, 2.2, 0.2, 28, 4.2, 0.3, 'glass')
    rowOf(15, -14, 14, (x) => block(g, x - 0.05, x + 0.05, 0, 4.4, 0.3, 0.42, 0xe4e7e6))
    block(g, -15.5, 15.5, 4.2, 4.6, 0, 4.6, white)
    block(g, -15.6, 15.6, 4.3, 4.5, 4.5, 4.7, red)
    for (const x of [-14, -7, 7, 14]) g.limb([[x, 0, 4, 0.16], [x, 4.2, 4, 0.16]], 0xb9bfc3, 8)
    for (let i = 0; i < 27; i++) if (dice(i, 12, 5) < 0.42) park(L + 3.75 * (i + 1.5), 11.75, dice(i, 12, 6) < 0.6 ? 1 : -1)
  },
  // โลตัส (its mast after a photograph of 2020, with the name the chain has had since 2021)
  lotus(g, ink, b, { wide: W, mast: [mx, mz] }, { hull, big, hold, park, bare }) {
    const L = -W / 2,
      R = W / 2,
      mint = 0x10a79a,
      white = 0xeff2f0
    bare(L, -16, 4.6) // (the restaurant beside the car park)
    block(hull, L, R, 5, 13.6, 0, 0.4, white)
    block(hull, L, R, 11.6, 13.6, 0.4, 0.5, mint)
    block(hull, L, R, 5, 5.5, 0.4, 0.5, 0xc9d0cc)
    block(hull, -14, 14, 5, 16.4, 0, 2.2, mint)
    big.words('bold', "Lotus's", 0, 9.5, 2.2, 3.4, 0xffffff, { deep: 0.3 })
    big.words('bold', 'โลตัส', 0, 6.7, 2.2, 1.2, 0xffffff, { deep: 0.15 })
    b(0, 2.5, 0.3, 26, 4.8, 0.3, 'glass')
    rowOf(14, -13, 13, (x) => block(g, x - 0.05, x + 0.05, 0, 5, 0.42, 0.55, 0xe4e7e6))
    block(g, -15, 15, 4.7, 5.1, 0, 6, white)
    block(g, -15.1, 15.1, 4.75, 5.05, 5.9, 6.1, mint)
    for (const x of [-13.5, -5, 5, 13.5]) g.limb([[x, 0, 5.2, 0.2], [x, 4.7, 5.2, 0.2]], 0xb9bfc3, 8)
    // the mast: two green lattices, the small boards between them, the great one on top
    hull.at(mx, 0, mz, 1, PI / 2)
    g.at(mx, 0, mz, 1, PI / 2)
    for (const s of [-1, 1]) lattice(g, [s * 3.1, 0, 0], [s * 3.1, 14.2, 0], 1.1, 0x3fa98a, 0.07)
    for (const [y, h, c] of [[12.2, 1.5, 0x2a9a63], [10.4, 1.5, 0xc7363a], [8.4, 1.7, 0x2d3f7c], [6.4, 1.7, 0xd9dcd8], [4.4, 1.7, 0x30343a]]) block(hull, -2.4, 2.4, y, y + h, -0.4, 0.4, c)
    block(hull, -7.2, 7.2, 14.2, 20.6, -0.9, 0.9, white)
    for (const s of [-1, 1]) {
      block(hull, -6.9, 6.9, 14.5, 20.3, s * 0.9, s * 1, mint)
      big.at(mx, 0, mz, 1, (s * PI) / 2).words('bold', "Lotus's", 0, 16.4, 1, 2.6, 0xffffff, { deep: 0.12 })
    }
    hull.at()
    g.at()
    big.at()
    hold(mx - 1, mx + 1, mz - 4, mz + 4, 14)
    for (let j = 0; j < 2; j++) for (let i = 0; i < 18; i++) if (dice(i, 13 + j, 5) < 0.42) park(-26 + 3.75 * (i + 0.5), 11.75 + 7.5 * j, j ? 1 : -1)
  },
  // ตลาดน้ำคลองแห: letters on thin posts over a hedge, the water behind them
  khlonghae(g, ink) {
    const y = 2.25
    // the hedge
    for (let i = 0; i < 14; i++) g.turned([[0, 0.3], [0.5, 0.42], [0.95, 0.34], [1.05 + 0.12 * dice(i, 2, 6), 0.1]].map(([h, r]) => [h, r * 1.05, r * 0.8, -3.9 + i * 0.6, 0]), [0x4c7a35, 0x3f6c31, 0x5a8a3d][i % 3], 7)
    for (const x of [-2.6, -1.3, 0, 1.3, 2.6]) g.limb([[x, 0, 0, 0.03], [x, x % 2.6 ? 4 : 3.4, 0, 0.03]], 0x24272a, 5)
    ink.words('bold', 'ตลาดน้ำคลองแห', 0, y + 0.62, 0.02, 0.6, 0xe6a21c, { deep: 0.1, wide: 4.6 })
    ink.words('bold', 'KLONGHAE FLOATING MARKET', 0, y, 0.02, 0.46, 0xc4262b, { deep: 0.1, narrow: 0.72, wide: 6 })
    // the round boards over them
    for (const [x, h, r, ...c] of [[-2.1, 4.1, 0.44, 0xe8c83a, 0x2f5fa8, 0xe8c83a], [-1.05, 4, 0.36, 0xd9a02a, 0x3a3f4a, 0xd9a02a], [0.15, 4.15, 0.46, 0xdfe3e6, 0x4c86b8, 0xf3f4f1], [1.6, 4.1, 0.5, 0xe2622a, 0xf0a13c, 0x7a3b26]]) c.forEach((color, i) => g.limb([[x, h, i * 0.03 - 0.04, r * (1 - i * 0.3)], [x, h, i * 0.03, r * (1 - i * 0.3)]], color, 18))
  },
  // วัดฉื่อฉาง: the two gates with their green tiles, the name in Thai over the one in Chinese, the verses on the pillars;
  // behind them the steps of red tiles up to the terrace of the halls
  chuechang(g, ink, b, { wide: W, front: f1, up, gate: gz }, { hold }) {
    const white = 0xf3f1ea,
      cream = 0xe4d8c6,
      maroon = 0x55211d,
      gold = 0xe2b13c,
      tiles = [0x3f9a6c, 0x2f8458],
      FLOWER = [0xb8362c, 0x2f8f5a, 0xe0a52c, 0x3f6fb0]
    for (const side of [-1, 1]) {
      const x = side * (W / 2 - 3.9)
      for (const t of [-1, 1]) {
        const p = x + t * 2.6
        block(g, p - 0.62, p + 0.62, 0, 0.5, gz - 0.62, gz + 0.62, 0xc9c0ae)
        block(g, p - 0.45, p + 0.45, 0.5, 6.7, gz - 0.45, gz + 0.45, white)
        // tiles with flowers round the board with the verse
        for (const w of [-1, 1]) for (let i = 0; i < 9; i++) g.box(p + w * 0.36, 0.95 + i * 0.4, gz + 0.46, 0.12, 0.2, 0.03, FLOWER[(i + (w > 0 ? 2 : 0)) % 4])
        block(g, p - 0.27, p + 0.27, 0.7, 4.45, gz + 0.45, gz + 0.5, maroon)
        block(g, p - 0.4, p + 0.4, 4.5, 4.66, gz + 0.44, gz + 0.54, gold)
        g.plate(p, 5.6, gz + 0.45, 0.28, 0.05, 0xb8362c, 8)
        g.plate(p, 5.6, gz + 0.5, 0.14, 0.04, gold, 8)
        const verse = t < 0 ? '千家喜悅賜國泰民安' : '龍騰四海   雨順'
        ;[...verse].forEach((c, i) => c !== ' ' && ink.words('brush', c, p, 4.08 - i * 0.405, gz + 0.5, 0.33, gold, { deep: 0.02 }))
        // (what stands in the middle of the right one is not to be read on the photograph: a lantern hangs before it)
        if (t > 0) {
          g.turned([[1.72, 0.12], [1.85, 0.38], [2.2, 0.48], [2.55, 0.38], [2.68, 0.12]].map(([y, r]) => [y, r, r, p, gz + 1]), 0xc22a20, 10)
          g.turned([[2.66, 0.16], [2.78, 0.16]].map(([y, r]) => [y, r, r, p, gz + 1]), gold, 8)
          g.limb([[p, 2.78, gz + 1, 0.02], [p, 3.2, gz + 1, 0.02], [p, 3.3, gz + 0.45, 0.03]], 0x6a4a2c, 4)
        }
        hold(p - 0.6, p + 0.6, gz - 0.6, gz + 0.6, 7)
      }
      // the beams between them: painted flowers, the great board with pointed ends, the Thai name, flowers again
      const band = (y, h, c, z = 0.3) => block(g, x - 2.2, x + 2.2, y, y + h, gz - z, gz + z, c)
      band(3.75, 0.5, 0x2f7f8c)
      for (let i = 0; i < 9; i++) g.plate(x - 1.92 + i * 0.48, 4, gz + 0.3, 0.17, 0.03, FLOWER[i % 4], 7)
      band(4.25, 1.32, 0xb8c9c4, 0.24)
      sheet(g, [[-2.15, 4.9], [-1.75, 4.38], [1.75, 4.38], [2.15, 4.9], [1.75, 5.44], [-1.75, 5.44]].map(([u, v]) => [x + u, v]), gz + 0.2, gz + 0.32, maroon)
      ;[...'寺善慈'].forEach((c, i) => ink.words('brush', c, x - 1.2 + i * 1.2, 4.52, gz + 0.32, 0.78, gold, { deep: 0.03 }))
      band(5.57, 0.62, 0x2f8f72, 0.26)
      block(g, x - 1.75, x + 1.75, 5.62, 6.12, gz + 0.2, gz + 0.32, maroon)
      ink.words('heavy', 'วัดฉือฉาง', x, 5.72, gz + 0.32, 0.225, gold, { deep: 0.04, wide: 3.1, narrow: 1.35 })
      band(6.19, 0.5, 0xd9d2c2)
      for (let i = 0; i < 8; i++) g.plate(x - 1.75 + i * 0.5, 6.44, gz + 0.3, 0.16, 0.03, FLOWER[(i * 3) % 4], 7)
      g.eave(6.75, 9, 3.6, 6.2, 0.6, 1.4, 0.9, { x, z: gz, tiles, rim: 0xe0b440, under: 0x2f8a68, out: 0.45, horn: 0.2 })
      block(g, x - 3.2, x + 3.2, 8.1, 8.45, gz - 0.2, gz + 0.2, 0xe6ebe6)
      for (const t of [-1, 1]) g.limb([[x + t * 0.5, 8.4, gz, 0.13], [x + t * 1.3, 8.85, gz, 0.16], [x + t * 2.1, 8.5, gz, 0.15], [x + t * 2.8, 9.2, gz, 0.06]], 0x3f9a6c, 5)
      g.turned([[8.4, 0.2], [8.6, 0.32], [8.85, 0.3], [9.05, 0.06]].map(([y, r]) => [y, r, r, x, gz]), gold, 8)
    }
    // the terrace: tiled fields all along, a white balustrade, and three flights of steps
    const top = 0.8 + up,
      z = f1 + 1.5,
      E = W / 2 - 0.5,
      flights = [[0, 1.9], [-(E - 3.4), 1.25], [E - 3.4, 1.25]].sort((p, q) => p[0] - q[0])
    let from = -E
    for (const [x, half] of [...flights, [E + 9, 9]]) {
      const to = min(E, x - half)
      if (to - from > 0.8) {
        g.railing([from + 0.1, top, z - 0.2], [to - 0.1, top, z - 0.2], white, { h: 0.95, post: 1.9, bars: 0.42, thick: 0.13 })
        block(g, from, to, top - 0.22, top - 0.02, z, z + 0.08, white)
        block(g, from, to, 0, 0.22, z, z + 0.1, 0xc9c0ae)
        rowOf(max(1, Math.round((to - from) / 1.5)), from + 0.75, to - 0.75, (u) => {
          block(g, u - 0.6, u + 0.6, 0.35, top - 0.35, z, z + 0.05, 0xeee9dd)
          g.plate(u, top / 2, z + 0.05, 0.3, 0.03, 0x7d9bb5, 8)
          g.plate(u, top / 2, z + 0.08, 0.14, 0.02, 0xb8362c, 6)
        })
      }
      if (x > E) break
      steps(g, x - half + 0.2, x + half - 0.2, z, top, 9, 0.3, 0x9c4a34, 0x7a3425)
      for (const t of [-1, 1]) {
        g.railing([x + t * half, top, z], [x + t * half, 0.17, z + 2.5], white, { h: 0.9, post: 2.4, bars: 0.42, thick: 0.13 })
        g.skin([-0.13, 0.13].map((d) => [[x + t * half + d, 0, z + 2.6], [x + t * half + d, 0, z], [x + t * half + d, top, z], [x + t * half + d, 0.2, z + 2.6]]), cream)
      }
      from = x + half
    }
    // the old name over the upper door
    ink.words('heavy', 'วัดฉื่อฉาง', -0.85, 11.62 + up, f1 + 0.12, 0.3, 0x8c2a1e, { deep: 0.03, wide: 2 })
    ;[...'寺善慈'].forEach((c, i) => ink.words('brush', c, 0.85 + i * 0.5, 11.6 + up, f1 + 0.12, 0.42, 0x8c2a1e, { deep: 0.03 }))
  },
  // วัดหาดใหญ่ใน, the hall of the reclining Buddha: white square pillars, dark red roofs in tiers, and over his head the
  // tall porch with its blue and golden front; low steps of granite
  naihall(g, ink, b, s, { hull, hold }) {
    const white = 0xf3f3f1,
      blue = 0x9db8d6,
      gold = 0xd9a62e,
      green = 0x2f8a5e,
      board = 0x6b1f1c,
      tiles = [0x8f2a26, 0x812320],
      P = 1.2,
      px = -11
    // the floor
    block(g, -24.5, 24.5, 0, 0.3, -10.6, 10.6, 0xd9d7d0)
    block(g, -24, 24, 0.3, P, -10.1, 10.1, white)
    block(g, -24.3, 24.3, P - 0.2, P, -10.4, 10.4, 0xe6e4dc)
    block(g, px - 5.6, px + 5.6, 0, P, 10, 13, 0xb9b6ae)
    steps(g, px - 4.2, px + 4.2, 13, P, 7, 0.34, 0xc3c0b8, 0x8f8c86)
    for (const t of [-1, 1]) g.box(px + t * 4.95, 0.475, 14.2, 1.3, 0.95, 2.4, white)
    for (const t of [-1, 1]) g.box(px + t * 4.95, 1.01, 14.2, 1.5, 0.13, 2.6, 0xe6e4dc)
    // the pillars: a tall pair before the porch, the others round about
    for (const t of [-1, 1]) {
      for (const z of [12.2, 8]) pillar(hull, px + t * 4.5, z, P, 17.4, 1.05, white, { cap: 0xb98d3a, foot: blue, high: 0.7 })
      pillar(hull, px + t * 7.6, 11.6, P, 13.6, 0.95, white, { cap: 0xb98d3a, foot: blue, high: 0.6 })
    }
    for (const x of [-21.5, 1.5, 6.5, 11.5, 16.5, 21.5]) pillar(hull, x, 9.2, P, 13, 0.9, white, { cap: 0xb98d3a, foot: blue, high: 0.6 })
    for (let x = -21.5; x < 23; x += 6.15) pillar(hull, x, -9.2, P, 13, 0.9, white, { cap: 0xb98d3a, foot: blue, high: 0.6 })
    for (const x of [-22.6, 22.6]) for (const z of [-3.2, 3.2]) pillar(hull, x, z, P, 13, 0.9, white, { cap: 0xb98d3a, foot: blue, high: 0.6 })
    for (const z of [-9.2, 9.2]) block(hull, -23, 23, 13, 13.8, z - 0.5, z + 0.5, white)
    for (const x of [-22.6, 22.6]) block(hull, x - 0.5, x + 0.5, 13, 13.8, -9.2, 9.2, white)
    block(hull, -22.4, 22.4, 14.9, 15.2, -9, 9, 0xe9dcc0) // (the ceiling)
    // the roofs: a skirt all round, the long roof, the higher one over his head
    const skirt = (x0, x1, y0, y1, z0, z1) => {
      for (const t of [-1, 1]) {
        const n = 7
        for (let i = 0; i < n; i++) {
          const [a, c] = [x0 + ((x1 - x0) * i) / n, x0 + ((x1 - x0) * (i + 1)) / n],
            [p, q] = t > 0 ? [a, c] : [c, a]
          hull.quad([p, y0, t * z0], [q, y0, t * z0], [q, y1, t * z1], [p, y1, t * z1], tiles[i % 2])
        }
        hull.quad([t > 0 ? x0 : x1, y0 - 0.3, t * z0], [t > 0 ? x1 : x0, y0 - 0.3, t * z0], [t > 0 ? x1 : x0, y0, t * z0], [t > 0 ? x0 : x1, y0, t * z0], 0xe8dfcf)
      }
    }
    skirt(-25, 25, 13.3, 15.6, 11.2, 8.6)
    for (const t of [-1, 1]) {
      hull.quad(...(t > 0 ? [[25, 13.3, 11.2], [25, 13.3, -11.2], [22, 15.6, -8.6], [22, 15.6, 8.6]] : [[-25, 13.3, -11.2], [-25, 13.3, 11.2], [-22, 15.6, 8.6], [-22, 15.6, -8.6]]), tiles[1])
      for (const w of [-1, 1]) horn(hull, t * 25, 13.4, w * 11.2, 1, t * 0.7, w * 0.7, board)
    }
    longRoof(hull, -8, 23.6, 15.7, 20.4, 8.4, tiles, board, { horns: 1 })
    longRoof(hull, -22.4, 4, 16.9, 23, 7.8, tiles, board, { horns: 1.1 })
    longRoof(hull, -19.6, 0.6, 19, 25, 6.4, tiles, board, { horns: 1.2 })
    for (const [x, y0, y1, h] of [[23.2, 15.6, 19.6, 7.6], [-22, 16.8, 22.2, 7]]) hull.tri(...(x > 0 ? [[x, y0, h], [x, y0, -h], [x, y1, 0]] : [[x, y0, -h], [x, y0, h], [x, y1, 0]]), 0x2f5f9e)
    // the porch, its roof across the others
    hull.at(px, 0, 0, 1, -PI / 2)
    longRoof(hull, -2, 14, 17.9, 26.2, 6.5, tiles, board, { horns: 1.1 })
    longRoof(hull, 3, 13, 13.9, 17.2, 9.4, tiles, board, { horns: 0 })
    hull.at()
    pediment(hull, px, 5.6, 18, 25.4, 13.4, 0.3, { field: 0x2f63a8, edge: 0xe9e4d6, flame: board, rim: 0.34, tip: 3, size: 0.55, bow: 0.06 })
    // gold on blue
    const f = 13.62
    figure(hull, px, 20.6, f, 1.5, gold)
    hull.turned([[20.2, 0.9, 0.16], [20.6, 0.7, 0.14]].map(([y, r, d]) => [y, r, d, px, f]), gold, 10)
    for (const t of [-1, 1]) {
      scroll(hull, px + t * 1.5, 20.4, f, 0.8, t, gold, 0.6)
      scroll(hull, px + t * 3, 19.1, f, 0.72, t, gold, 1.2)
      scroll(hull, px + t * 1.4, 19, f, 0.62, -t, gold, 2)
      scroll(hull, px + t * 0.9, 22.2, f, 0.5, t, gold, 0.4)
    }
    block(hull, px - 5.6, px + 5.6, 17.3, 18.05, 12.9, 13.7, 0xe9e4d6)
    // green panels with golden flowers, and the lace of plaster under them
    const frieze = (x0, x1, y0, y1, z, n) => {
      block(hull, x0, x1, y0, y1, z - 0.2, z, white)
      for (let i = 0; i < n; i++) {
        const u = x0 + ((i + 0.5) * (x1 - x0)) / n,
          w = (x1 - x0) / n / 2 - 0.1
        block(hull, u - w, u + w, y0 + 0.12, y1 - 0.12, z, z + 0.05, green)
        hull.plate(u, (y0 + y1) / 2, z + 0.05, min(w, (y1 - y0) / 2) * 0.62, 0.05, gold, 8)
      }
    }
    frieze(px - 3.95, px + 3.95, 15.4, 17.3, 12.5, 6)
    for (const t of [-1, 1]) frieze(px + min(t * 5.05, t * 7.1), px + max(t * 5.05, t * 7.1), 11.9, 14.4, 12, 2)
    const lace = (x0, x1, y, z, n) => rowOf(n, x0 + 0.2, x1 - 0.2, (x, i) => hull.tri([x - 0.32, y, z], [x, y - (i % 2 ? 0.5 : 0.95), z], [x + 0.32, y, z], 0xd9b45a))
    lace(px - 3.9, px + 3.9, 15.4, 12.45, 15)
    for (const [x0, x1] of [[2, 6], [7, 11], [12, 16], [17, 21]]) lace(x0, x1, 13, 9.4, 7)
    // his pedestal, carved, and before it the table for flowers and incense
    block(g, -19.4, 19.4, P, 1.55, -6.4, 2.9, 0x8f8c88)
    block(g, -19, 19, 1.55, 2.75, -6, 2.5, 0xe9e7e2)
    block(g, -19.2, 19.2, 2.75, 3, -6.2, 2.7, 0xf6f4ee)
    for (let i = 0; i < 13; i++) {
      const x = -17.6 + i * 2.93
      block(g, x - 1.2, x + 1.2, 1.7, 2.62, 2.5, 2.56, 0xd3d0c9)
      g.plate(x, 2.16, 2.56, 0.34, 0.05, 0xf4f2ec, 10)
      for (const t of [-1, 1]) scroll(g, x + t * 0.72, 2.16, 2.58, 0.26, t, 0xf4f2ec)
    }
    // the gilded triangle with his name
    const nx = px + 2.2
    sheet(g, [[nx - 2.3, 3], [nx + 2.3, 3], [nx, 5.1]], 2.5, 2.62, 0x9c7a4a)
    sheet(g, [[nx - 1.85, 3.32], [nx + 1.85, 3.32], [nx, 5]], 2.6, 2.68, 0xe0c791)
    g.plate(nx, 3.85, 2.68, 0.26, 0.05, 0xc9d6dc, 10)
    for (const t of [-1, 1]) for (const [u, v, r] of [[0.65, 3.7, 0.24], [1.15, 3.55, 0.16], [0.3, 4.4, 0.16]]) scroll(g, nx + t * u, v, 2.7, r, t, 0xa37c3f)
    sheet(g, [[nx - 1.5, 3.14], [nx - 1.36, 3.02], [nx + 1.36, 3.02], [nx + 1.5, 3.14], [nx + 1.36, 3.27], [nx - 1.36, 3.27]], 2.66, 2.74, 0x3a2418)
    ink.words('hand', 'พระพุทธมหัตตมงคล', nx, 3.09, 2.74, 0.13, 0xe6c15a, { deep: 0.02, wide: 2.5 })
    block(g, nx - 1.6, nx + 1.6, P, 1.5, 3, 7.2, 0x6f6d6a)
    block(g, nx - 1.1, nx + 1.1, 1.5, 2.5, 3.1, 4, 0xe2e0da)
    b(nx, 2.95, 3.55, 2, 0.8, 0.7, 'glass')
    block(g, nx - 1.05, nx + 1.05, 3.35, 3.42, 3.15, 3.95, 0xcaa03c)
    for (const [y, z, w] of [[1.75, 4.8, 2.4], [2.05, 4.5, 1.8]]) block(g, nx - w / 2, nx + w / 2, y - 0.12, y, z - 0.3, z + 0.3, 0x5a3322)
    for (let i = 0; i < 7; i++) g.turned([[0, 0.12], [0.1, 0.24], [0.3, 0.26], [0.42, 0.1]].map(([y, r]) => [(i % 2 ? 2.05 : 1.75) + y, r, r, nx - 0.95 + i * 0.32, i % 2 ? 4.5 : 4.85]), i % 3 ? 0xf2f1dc : 0xdfe6a8, 7)
    for (const t of [-1, 1]) g.turned([[1.5, 0.18], [1.75, 0.34], [2.15, 0.36], [2.3, 0.28], [2.36, 0.34]].map(([y, r]) => [y, r, r, nx + t * 1.45, 5.4]), t > 0 ? 0x8fa9c6 : 0xe7e9ea, 10)
    // the blue board on the wall by the steps
    block(g, px + 4.35, px + 5.55, 1.05, 1.62, 15.05, 15.12, 0x1f3f8f)
    ink.words('loop', 'วิหารพระพุทธมหัตตมงคล', px + 4.95, 1.38, 15.12, 0.09, 0xf4f4f2, { deep: 0.01, wide: 1.1 })
    ink.words('loop', '(พระนอน)', px + 4.95, 1.17, 15.12, 0.09, 0xf4f4f2, { deep: 0.01 })
    hold(-24, 24, -10, 10, P, true)
    hold(px - 5.6, px + 5.6, 10, 15.4, P, true)
  },
  // วัดมหัตตมังคลาราม (วัดหาดใหญ่ใน), the gate over the lane beside the school
  naigate(g, ink, b, s, { hull, hold }) {
    const gold = 0xd8a92e,
      board = 0x5a2a22,
      tiles = [0xa8372c, 0x9a2f26],
      X = 3.5
    for (const t of [-1, 1]) {
      for (const z of [-1.5, 1.5]) {
        pillar(hull, t * X, z, 0, 6.6, 0.95, 0xf3f3f0, { cap: gold, foot: 0xb8322c, high: 1 })
      }
      block(g, t * X - 0.8, t * X + 0.8, 0, 0.35, -2.4, 2.4, 0xb8322c)
      hold(t * X - 0.9, t * X + 0.9, -2.4, 2.4, 7)
      // the low red wall beside the lane
      g.box(t * (X + 1.1), 0.85, 0.55, 0.8, 1.7, 2.1, 0xb8322c)
      g.box(t * (X + 1.1), 1.82, 0.55, 1, 0.25, 2.3, 0xc9463e)
    }
    block(hull, -X - 0.6, X + 0.6, 6.6, 7.1, -2.1, 2.1, 0xe9c65a)
    block(hull, -X - 0.8, X + 0.8, 7.1, 7.4, -2.3, 2.3, 0x4f8f5a)
    // the roofs: along the wall, and across it the gilded front, one before the other
    longRoof(hull, -4.7, 4.7, 7.5, 9.4, 3.1, tiles, board, { horns: 0.7 })
    longRoof(hull, -3.9, 3.9, 9, 12.9, 2.4, tiles, board, { horns: 1 })
    for (const t of [-1, 1]) {
      pediment(hull, 0, 3.4, 7.5, 13.2, t * 2.5, 0.2, { field: 0x2f8fb0, edge: gold, rim: 0.36, tip: 0.8, size: 0.5, bow: 0.13 })
      pediment(hull, 0, 2.6, 7.5, 11.2, t * 2.75, 0.2, { field: 0x2a7f9f, edge: gold, rim: 0.3, tip: 0.6, size: 0.4, bow: 0.13 })
      const f = t * 2.9
      wheel(hull, 0, 9.75, f, 0.38, gold)
      for (const q of [-1, 1]) {
        scroll(hull, q * 0.85, 9.1, f, 0.32, q, gold)
        scroll(hull, q * 0.4, 10.4, f, 0.2, q, gold)
        scroll(hull, q * 1.95, 8.2, f, 0.3, q, gold)
      }
      // the panel with the names
      ink.at(0, 0, t * 2.86, 1, t > 0 ? 0 : PI)
      g.at(0, 0, t * 2.86, 1, t > 0 ? 0 : PI)
      block(g, -1.55, 1.55, 7.55, 8.72, 0, 0.12, gold)
      block(g, -1.45, 1.45, 7.65, 8.62, 0.12, 0.16, 0x58b7d8)
      ink.words('heavy', 'วัดมหัตตมังคลาราม', 0, 8.12, 0.16, 0.25, 0xf0c64a, { deep: 0.05, wide: 2.7 })
      ink.words('heavy', '(วัดหาดใหญ่ใน) WATHATYAINAI', 0, 7.79, 0.16, 0.14, 0xf0c64a, { deep: 0.03, wide: 2.6 })
      g.at()
    }
    ink.at()
    hull.turned([[12.9, 0.75], [13.6, 0.5], [13.9, 0.62], [14.4, 0.34], [14.7, 0.42], [15.3, 0.2], [16, 0.13], [18.6, 0.02]].map(([y, r]) => [y, r, r, 0, 0]), gold, 8)
    // the wall of the school to the left, its black board in a yellow frame
    block(g, -13.5, -X - 1.5, 0, 1.9, 0.2, 0.45, 0xefe6c8)
    block(g, -13.5, -X - 1.5, 1.9, 2.05, 0.1, 0.55, 0xe2b52e)
    block(g, -12.4, -6.2, 0.62, 1.92, 0.45, 0.52, 0xe2b52e)
    block(g, -12.25, -6.35, 0.76, 1.78, 0.52, 0.56, 0x1c1d1f)
    ink.words('book', 'โรงเรียนเทศบาล ๕', -9.3, 1.3, 0.56, 0.27, 0xe8c45a, { deep: 0.03, wide: 5 })
    ink.words('book', '(วัดหาดใหญ่)', -9.3, 0.88, 0.56, 0.17, 0xe8c45a, { deep: 0.03 })
    hold(-13.5, -X - 1.5, 0.1, 0.55, 2)
  },
  // พระพุทธมงคลมหาราช: the name across the lotus he stands on; before the terraces two white open pavilions, the white
  // balustrade and the hedges
  mongkol(g, ink, b, s, { hull }) {
    const white = 0xf4f3ef,
      red = [0x9c3026, 0x912a21],
      y = 0.1,
      [X, Z, a, Y, k] = s.place,
      ground = (u, w) => (hillAt(X + (cos(a) * u + sin(a) * w) * k, Z + (cos(a) * w - sin(a) * u) * k) - Y) / k
    for (let i = 1, f = 28; i < 40; i++, f += 0.42) {
      const h = y - i * 0.19
      if ([-4, 0, 4].every((u) => ground(u, f + 0.4) > h)) break
      block(g, -4.4, 4.4, h - 2.5, h, f - 0.1, f + 0.42, i % 2 ? 0xc9c3b6 : 0xbdb7aa)
    }
    // the way up for cars: on the side where the hill reaches nearly up to the forecourt its paving slopes down to it
    const edge = 20,
      foot = (w) => min(y, ground(edge + 6.5, w) - 0.12)
    for (let w = -5; w < 19; w += 2) {
      const a = foot(w),
        b = foot(w + 2)
      g.quad([edge, y, w], [edge, y, w + 2], [edge + 6.5, b, w + 2], [edge + 6.5, a, w], (w + 5) % 4 ? 0xb3aca2 : 0xaaa39a)
      // (its two ends)
      if (w === -5) g.tri([edge, y, w], [edge + 6.5, a, w], [edge, y - 3.2, w], 0x9a938a)
      if (w > 16) g.tri([edge, y, w + 2], [edge, y - 1.5, w + 2], [edge + 6.5, b, w + 2], 0x9a938a)
    }
    block(g, -2.6, 2.6, 7.3, 7.86, 3.08, 3.2, 0xa8241f)
    block(g, -2.66, 2.66, 7.24, 7.3, 3.08, 3.24, 0xe2a92f)
    ink.words('book', 'พระพุทธมงคลมหาราช', 0, 7.47, 3.2, 0.27, 0xf6e7bd, { deep: 0.05, wide: 4.6 })
    // the plaque on the plinth below
    sheet(g, [[-0.62, 6.1], [0, 5.55], [0.62, 6.1], [0.62, 6.62], [-0.62, 6.62]], 4.9, 5.06, white)
    g.plate(0, 6.22, 5.06, 0.24, 0.04, 0xd9a637, 12)
    for (const t of [-1, 1]) {
      const x = t * 14.6,
        z = 22.6
      block(g, x - 4.7, x + 4.7, y, y + 0.35, z - 3.6, z + 3.6, 0xdad7cf)
      for (const u of [-4.1, -1.4, 1.4, 4.1]) for (const w of [-3, 3]) {
        block(hull, x + u - 0.17, x + u + 0.17, y + 0.35, 4, z + w - 0.17, z + w + 0.17, white)
        // (the struts that carry the eaves)
        g.limb([[x + u, 2.7, z + w, 0.07], [x + u, 3.9, z + w * 1.38, 0.07]], white, 4)
      }
      block(hull, x - 4.4, x + 4.4, 3.8, 4.1, z - 3.2, z + 3.2, white)
      hull.eave(3.7, 11.2, 8.8, 7.6, 5.2, 1.5, 0.12, { x, z, tiles: red, rim: white, under: 0xe9e6de, out: 0, horn: 0 })
      hull.gable(5.35, 8.6, 5.6, 3.1, red, white, { x, z, fill: white })
      for (const q of [-1, 1]) horn(hull, x + q * 4.3, 8.5, z, 0.8, q, 0, white)
      // benches inside
      for (const w of [-1.6, 1.6]) block(g, x - 3.6, x + 3.6, y + 0.75, y + 0.85, z + w - 0.25, z + w + 0.25, 0x8a6a48)
      for (const w of [-1.6, 1.6]) for (const u of [-3, 0, 3]) block(g, x + u - 0.2, x + u + 0.2, y + 0.35, y + 0.75, z + w - 0.2, z + w + 0.2, 0xc9c4ba)
      // the balustrade, and at its end by the way in a white arch with a golden figure, an elephant's head over it
      whiteRail(g, t > 0 ? 7.6 : -19.8, t > 0 ? 19.8 : -7.6, y, 27.4, white)
      const ax = t * 6.4,
        az = 26.6
      for (const u of [-0.62, 0.62]) block(g, ax + u - 0.18, ax + u + 0.18, y, 2.3, az - 0.3, az + 0.3, white)
      block(g, ax - 0.85, ax + 0.85, y, 0.7, az - 0.45, az + 0.45, white)
      g.skin([-0.3, 0.3].map((d) => [[-0.8, 2.3], [0.8, 2.3], [0.62, 2.75], [0, 3], [-0.62, 2.75]].map(([u, v]) => [ax + u, v, az + d])), white)
      figure(g, ax, 0.72, az, 0.82, 0xe0a52c)
      g.turned([[2.9, 0.42], [3.15, 0.56], [3.55, 0.52], [3.8, 0.24]].map(([h, r]) => [h, r, r * 1.05, ax, az]), white, 9)
      g.limb([[ax, 3.3, az + 0.5, 0.2], [ax, 2.95, az + 0.85, 0.15], [ax, 2.6, az + 0.8, 0.1]], white, 6)
      for (const u of [-1, 1]) g.limb([[ax + u * 0.45, 3.55, az, 0.1], [ax + u * 0.85, 3.3, az, 0.26], [ax + u * 0.8, 3, az, 0.12]], white, 5, 0.4)
      // clipped hedges and little cloud trees
      block(g, t > 0 ? 9.4 : -19.8, t > 0 ? 19.8 : -9.4, y, 0.75, 27.8, 28.3, 0x3f6f33)
      for (const [u, k] of [[8.4, 1], [10.8, 0.8]]) {
        g.limb([[t * u, y, 28.4, 0.09], [t * u + 0.15, 1 * k, 28.4, 0.07], [t * u, 1.7 * k, 28.4, 0.05]], 0x6a5238, 5)
        for (const [dx, h, r] of [[-0.45, 1, 0.34], [0.5, 1.25, 0.36], [0, 1.85, 0.42]]) g.turned([[-0.6, 0.3], [-0.1, 1], [0.35, 0.8], [0.6, 0.2]].map(([q, w]) => [(h + q * r) * k, r * w * k, r * w * k, t * u + dx * k, 28.4]), 0x4f7f3a, 7)
      }
    }
  },
  // วัดโคกนาว: gold on black granite, in a cream gable that stands in the wall beside the way in
  khoknao(g, ink, b, { right = 17 }, { hold }) {
    const cream = 0xeadbb4,
      pale = 0xf4edda
    const gable = (d) => [[-1.65 - d, 0.2], [1.65 + d, 0.2], [1.65 + d, 1.9], [0, 2.4 + d], [-1.65 - d, 1.9]]
    sheet(g, gable(0.22), -0.16, 0.16, cream)
    sheet(g, gable(0), 0.12, 0.2, 0x1f2022)
    ink.words('hand', 'วัดโคกนาว', 0, 1.27, 0.2, 0.36, 0xe0b04a, { deep: 0.05, wide: 2.8 })
    ink.words('loop', 'ต.หาดใหญ่ อ.หาดใหญ่ จ.สงขลา', 0, 0.62, 0.2, 0.15, 0xe0b04a, { deep: 0.03, wide: 2.7 })
    fence(g, 2.1, right, 1.75, cream, { bud: pale })
    fence(g, -5.6, -2.1, 1.75, cream, { bud: pale })
    // the open panels with their round flowers
    for (const x of [-4.7, -3]) {
      block(g, x - 0.62, x + 0.62, 0.35, 1.55, 0.09, 0.13, 0xcdb98a)
      for (const [u, v] of [[-0.3, 0.65], [0.3, 0.65], [-0.3, 1.25], [0.3, 1.25]]) g.plate(x + u, v, 0.13, 0.25, 0.04, pale, 8)
    }
    for (const x of [3.2, 5, 6.8, 8.6]) g.turned([[0, 0.3], [0.35, 0.5], [0.62, 0.36], [0.72, 0.1]].map(([y, r]) => [y, r, r, x, 0.85]), 0x5a8a3d, 7)
    hold(-5.8, right, -0.3, 0.3, 2)
  },
  // วัดโคกสมานคุณ: a golden gate, its front edged with flames round a red disc with the wheel on dark blue
  samankhun(g, ink, b, { left = 14, right = 14 }, { hull, hold }) {
    const gold = 0xdba032,
      deep = 0xc47e22,
      sky = 0x2b3f86,
      X = 3.7
    for (const t of [-1, 1]) {
      block(hull, t * X - 0.75, t * X + 0.75, 0, 0.6, -0.75, 0.75, 0xc9b98a)
      block(hull, t * X - 0.55, t * X + 0.55, 0.6, 5.5, -0.55, 0.55, gold)
      // the diamonds
      for (const w of [-1, 1]) for (let i = 0; i < 5; i++) {
        const y = 1.25 + i * 0.86,
          p = [[-0.34, 0], [0, -0.38], [0.34, 0], [0, 0.38]].map(([u, v]) => [t * X + u * w, y + v])
        g.skin([[0.55, 0.6]].flatMap(([p0, p1]) => [p0, p1]).map((d) => p.map(([u, v]) => [u, v, w * d])), i % 2 ? sky : 0xe2b04a)
      }
      g.skin([[5.2, 0.62], [5.5, 0.8], [5.75, 0.72], [6, 0.86]].map(([y, q]) => [[t * X - q, y, q], [t * X + q, y, q], [t * X + q, y, -q], [t * X - q, y, -q]]), deep)
      hold(t * X - 0.75, t * X + 0.75, -0.75, 0.75, 6)
      // the iron gate stands open
      for (let i = 0; i < 9; i++) g.box(t * (X - 0.55), 1.3, 0.7 + i * 0.22, 0.05, 2.3 + 0.3 * sin(i / 3), 0.05, 0x8d8f92)
      for (const y of [0.4, 1.5, 2.3]) block(g, t * (X - 0.55) - 0.03, t * (X - 0.55) + 0.03, y, y + 0.06, 0.6, 2.6, 0x8d8f92)
    }
    block(hull, -X - 0.7, X + 0.7, 6, 6.35, -0.8, 0.8, gold)
    block(hull, -X - 0.5, X + 0.5, 6.35, 7.35, -0.55, 0.55, deep)
    block(hull, -X - 0.85, X + 0.85, 7.35, 7.7, -0.85, 0.85, gold)
    pediment(hull, 0, 4.7, 7.7, 13, 0, 0.7, { field: sky, edge: gold, flame: deep, rim: 0.5, tip: 1.6, size: 0.62, bow: -0.14, n: 9 })
    for (const w of [1, -1]) {
      for (const q of [g, ink, hull]) q.at(0, 0, 0, 1, w > 0 ? 0 : PI)
      sheet(g, [[-2.75, 6.85], [-2.45, 6.52], [2.45, 6.52], [2.75, 6.85], [2.45, 7.2], [-2.45, 7.2]], 0.55, 0.62, 0xbf322c)
      ink.words('show', 'วัดโคกสมานคุณ', 0, 6.74, 0.62, 0.27, 0xf4cf6a, { deep: 0.05, wide: 4.4, track: 0.12 })
      hull.plate(0, 9.6, 0.35, 1.35, 0.08, 0xbf322c, 22)
      wheel(hull, 0, 9.6, 0.46, 1, gold)
      for (const t of [-1, 1]) for (const [u, v, r, c] of [[2.1, 8.5, 0.62, 0.4], [3.3, 8.3, 0.42, 1], [1.75, 10.6, 0.4, 0.2], [0.7, 11.6, 0.36, 0.6]]) scroll(hull, t * u, v, 0.42, r, t, gold, c)
      for (const q of [g, ink, hull]) q.at()
    }
    // the walls to both sides
    for (const [x0, x1] of [[-left, -X - 0.8], [X + 0.8, right]]) {
      if (x1 - x0 < 1) continue
      fence(g, x0, x1, 1.7, 0xf1ead4, { bud: 0xe3d3a4, open: x0 < 0 })
      hold(x0, x1, -0.2, 0.2, 2)
    }
  },
  // วัดคลองเรียน: the board in its dark red frame, blue mosaic under golden flames, beside the gate with the white pillars
  khlongrian(g, ink, b, s, { hull, hold }) {
    const red = 0x7c2431,
      gold = 0xd8a63a,
      X = 3.1,
      at = -6.6
    for (const q of [g, ink]) q.at(at)
    block(g, -1.95, 1.95, 0, 0.32, -0.25, 0.3, 0xd9d2c0)
    block(g, -1.85, 1.85, 0.32, 0.5, -0.2, 0.22, red)
    for (const t of [-1, 1]) block(g, min(t * 1.85, t * 1.6), max(t * 1.85, t * 1.6), 0.5, 2.55, -0.2, 0.22, red)
    block(g, -1.9, 1.9, 2.4, 2.62, -0.24, 0.28, red)
    block(g, -1.6, 1.6, 0.5, 2.4, -0.1, 0.1, 0x20272b)
    // the frame of thin gold round the foundation's name
    for (const [x0, x1, y0, y1] of [[-1.15, 1.15, 2.2, 2.23], [-1.15, 1.15, 1.42, 1.45], [-1.15, -1.12, 1.42, 2.23], [1.12, 1.15, 1.42, 2.23]]) block(g, x0, x1, y0, y1, 0.1, 0.115, gold)
    ink.words('book', 'มูลนิธิพระครูปัญญาภิมัณฑ์', 0, 1.88, 0.1, 0.15, gold, { deep: 0.015, wide: 2.05 })
    ink.words('book', '(พ่อท่านแก้ว)', 0, 1.6, 0.1, 0.12, gold, { deep: 0.015 })
    pediment(g, 0, 1.78, 2.62, 4.05, 0, 0.22, { field: 0x2446a8, edge: gold, rim: 0.14, tip: 0.55, size: 0.24, bow: -0.2, n: 9 })
    wheel(g, 0, 3.58, 0.13, 0.21, gold)
    ink.words('heavy', 'วัดคลองเรียน', 0, 2.98, 0.11, 0.27, 0xe6bd55, { deep: 0.08, wide: 2.5 })
    ink.words('heavy', 'อ.หาดใหญ่ จ.สงขลา', 0, 2.72, 0.11, 0.13, 0xe6bd55, { deep: 0.04, wide: 2.2 })
    block(g, -7, -1.95, 0, 1.55, -0.12, 0.1, 0xe4ddcb)
    block(g, -7, -1.95, 1.55, 1.68, -0.18, 0.16, red)
    for (const q of [g, ink]) q.at()
    hold(at - 7, at + 1.95, -0.3, 0.3, 2)
    // the gate: white pillars with golden capitals under a roof of dark red tiles
    for (const t of [-1, 1]) {
      for (const z of [-0.9, 0.9]) pillar(hull, t * X, z, 0, 6.6, 0.62, 0xf1f1ee, { cap: 0xb98d3a, foot: 0xd9d5cc, high: 0.6 })
      hold(t * X - 0.5, t * X + 0.5, -1.4, 1.4, 6)
    }
    block(hull, -X - 0.6, X + 0.6, 6.6, 7, -1.4, 1.4, 0x7c2431)
    longRoof(hull, -X - 1.4, X + 1.4, 6.9, 8.8, 2.6, [0x8f2a26, 0x812320], 0x6b2a20, { horns: 0.7 })
    longRoof(hull, -X - 0.5, X + 0.5, 8.3, 10.2, 1.7, [0x8f2a26, 0x812320], 0x6b2a20, { horns: 0.8 })
  },
  // its other gate: brown pillars with golden scrolls, over them a steep front, a wheel and a standing Buddha on dark blue
  riangate(g, ink, b, s, { hull, hold }) {
    const gold = 0xd8a63a,
      X = 3.3
    for (const t of [-1, 1]) {
      const x = t * X
      block(hull, x - 0.95, x + 0.95, 0, 0.7, -0.95, 0.95, 0x8d7a68)
      block(hull, x - 0.75, x + 0.75, 0.7, 1.1, -0.75, 0.75, 0xa08c78)
      block(hull, x - 0.6, x + 0.6, 1.1, 5.2, -0.6, 0.6, 0x6d5646)
      for (const w of [-1, 1]) {
        block(g, x - 0.42, x + 0.42, 1.3, 5, min(w * 0.6, w * 0.66), max(w * 0.6, w * 0.66), 0x9a7434)
        for (let i = 0; i < 6; i++) scroll(g, x, 1.65 + i * 0.6, w * 0.68, 0.26, i % 2 ? 1 : -1, gold)
      }
      hold(x - 0.9, x + 0.9, -0.9, 0.9, 5)
    }
    block(hull, -X - 1.2, X + 1.2, 5.2, 5.75, -1, 1, 0x5a4636)
    block(hull, -X - 1.5, X + 1.5, 5.75, 6.05, -1.2, 1.2, 0x4f6f60)
    pediment(hull, 0, 4.6, 6.05, 14.4, 0, 0.8, { field: 0x232a56, edge: 0x5f8f7c, flame: 0x4f7f6c, rim: 0.5, tip: 1.5, size: 0.6, bow: 0.02, n: 10 })
    for (const w of [0, PI]) {
      for (const q of [g, hull]) q.at(0, 0, 0, 1, w)
      for (let i = 0; i < 15; i++) g.plate(-4 + i * 0.57, 5.47, 1, 0.2, 0.05, gold, 6)
      wheel(hull, 0, 8.3, 0.46, 0.85, gold)
      figure(hull, 0, 10.6, 0.52, 1.35, gold)
      block(hull, -1.75, 1.75, 10.1, 10.45, 0.4, 0.56, 0x9a7434)
      for (const t of [-1, 1]) for (const [u, v, r, c] of [[2.3, 7.1, 0.62, 0.5], [1.55, 7, 0.42, 1.4], [1.5, 9.1, 0.42, 0.2], [0.75, 11, 0.36, 0.3], [3.3, 6.75, 0.34, 0.9]]) scroll(hull, t * u, v, 0.44, r, t, gold, c)
    }
    for (const q of [g, hull]) q.at()
  },
  // สวนสาธารณะเทศบาลนครหาดใหญ่: the long wall of ochre stone with letters of steel over a basin
  parkwall(g, ink, b, s, { hold }) {
    const n = 12,
      L = 11,
      bow = (x) => 0.013 * x * x,
      stone = [0xc99a55, 0xc2924d, 0xcfa15e]
    for (let i = 0; i < n; i++) {
      const [p, q] = [-L + (2 * L * i) / n, -L + (2 * L * (i + 1)) / n],
        [z0, z1] = [bow(p), bow(q)],
        h = (x) => 3 - 0.05 * (x + L) * 0.5
      g.quad([p, 0, z0], [q, 0, z1], [q, h(q), z1], [p, h(p), z0], stone[i % 3])
      g.quad([q, 0, z1 - 0.35], [p, 0, z0 - 0.35], [p, h(p), z0 - 0.35], [q, h(q), z1 - 0.35], stone[2])
      g.quad([p, h(p), z0], [q, h(q), z1], [q, h(q), z1 - 0.35], [p, h(p), z0 - 0.35], 0xd9b87c)
      // (courses of stone)
      for (let k = 1; k < 9; k++) g.quad([p, k * 0.32, z0 + 0.012], [q, k * 0.32, z1 + 0.012], [q, k * 0.32 + 0.025, z1 + 0.012], [p, k * 0.32 + 0.025, z0 + 0.012], 0x9c7338)
      // the basin before it
      g.quad([p, 0.42, z0 + 1.7], [q, 0.42, z1 + 1.7], [q, 0.42, z1], [p, 0.42, z0], 0x6f9fa0)
      g.quad([p, 0, z0 + 2], [q, 0, z1 + 2], [q, 0.62, z1 + 2], [p, 0.62, z0 + 2], 0xd98a4a)
      g.quad([p, 0.62, z0 + 2], [q, 0.62, z1 + 2], [q, 0.62, z1 + 1.7], [p, 0.62, z0 + 1.7], 0xe0955a)
      g.quad([q, 0.4, z1 + 1.7], [p, 0.4, z0 + 1.7], [p, 0.62, z0 + 1.7], [q, 0.62, z1 + 1.7], 0x8a7a66)
    }
    for (const t of [-1, 1]) g.quad(...(t > 0 ? [[L, 0, bow(L)], [L, 0, bow(L) - 0.35], [L, 1.95, bow(L) - 0.35], [L, 1.95, bow(L)]] : [[-L, 0, bow(L) - 0.35], [-L, 0, bow(L)], [-L, 3, bow(L)], [-L, 3, bow(L) - 0.35]]), stone[1])
    // the crest of the town
    g.at(-7.6, 0, bow(7.6) + 0.04, 1, 0.195)
    g.plate(0, 1.75, 0, 0.95, 0.08, 0x9aa0a4, 24)
    g.plate(0, 1.75, 0.08, 0.78, 0.03, 0xc3c8cb, 24)
    for (let i = 0; i < 9; i++) beam(g, [0, 1.85], [0.7 * cos((i / 8) * PI), 1.85 + 0.62 * sin((i / 8) * PI)], 0.12, 0.05, 0.03, 0x8f9599)
    figure(g, 0, 1.2, 0.14, 0.66, 0x7f868a)
    g.at()
    ink.words('loop', 'สวนสาธารณะเทศบาลนครหาดใหญ่', 1.4, 1.72, 0.03, 0.46, 0xb9bfc2, { deep: 0.1, wide: 12.4, along: bow })
    ink.words('loop', 'จังหวัดสงขลา', 1.4, 1.12, 0.03, 0.25, 0xb9bfc2, { deep: 0.08, along: bow })
    hold(-L, L, -0.4, 1.9, 1)
  },
  // the cream slab on the island at the way in
  parkgate(g, ink, b, s, { hold }) {
    block(g, -2.7, 2.7, 0, 0.35, -0.5, 0.7, 0xb8b2a4)
    block(g, -2.5, 2.5, 0.35, 2.3, -0.2, 0.2, 0xeee9da)
    for (const w of [1, -1]) {
      for (const q of [g, ink]) q.at(0, 0, 0, 1, w > 0 ? 0 : PI)
      g.plate(0, 2.5, 0.12, 0.55, 0.12, 0x2b5ea8, 20)
      g.plate(0, 2.5, 0.24, 0.42, 0.03, 0xe9eef2, 20)
      g.plate(0, 2.5, 0.27, 0.2, 0.03, 0x2b5ea8, 12)
      ink.words('loop', 'สวนสาธารณะเทศบาลนครหาดใหญ่', 0, 1.42, 0.2, 0.22, 0x2f3a44, { deep: 0.04, wide: 4.5 })
      ink.words('loop', 'HAT YAI CITY MUNICIPALITY PARK', 0, 0.92, 0.2, 0.17, 0x2f3a44, { deep: 0.03, wide: 4.5 })
      for (const q of [g, ink]) q.at()
    }
    for (let i = 0; i < 9; i++) g.turned([[0, 0.2], [0.3, 0.36], [0.5, 0.2], [0.55, 0.05]].map(([y, r]) => [y, r, r, -2.9 + i * 0.72, 1.15]), [0xd8433a, 0xf0b52a, 0x5a8a3d][i % 3], 7)
    hold(-2.7, 2.7, -0.5, 1.4, 2)
  },
  // หอนาฬิกา: a slim square shaft, cream with golden lines, white dials, an open belfry and a little stepped spire; round it
  // a bed of shrubs behind a low wall, and four flag poles
  clocktower(g, ink, b, s, { hull, hold }) {
    const cream = 0xf1e4c6,
      gold = 0xd9a93c,
      pale = 0xf8f1df
    const bed = Array.from({ length: 8 }, (_, i) => [8.4 * cos(((i + 0.5) / 8) * 2 * PI), 6.4 * sin(((i + 0.5) / 8) * 2 * PI)]).reverse()
    sheetAcross(g, bed, 0, 1.1, 0xe3c9b2)
    sheetAcross(g, bed.map(([x, z]) => [x * 0.96, z * 0.95]), 1.1, 1.14, 0x6d5a3c)
    for (let i = 0; i < 46; i++) {
      const t = dice(i, 1, 77) * 2 * PI,
        r = 0.42 + 0.5 * dice(i, 2, 77),
        [x, z, k] = [8 * r * cos(t), 6 * r * sin(t), 0.45 + 0.5 * dice(i, 3, 77)]
      if (Math.abs(x) < 2.5 && Math.abs(z) < 2.5) continue
      g.turned([[0, 0.5], [0.6, 1], [1.1, 0.7], [1.35, 0.15]].map(([y, q]) => [1.12 + y * k, q * k * 0.8, q * k * 0.8, x, z]), [0x4f7f3a, 0x3f6c31, 0x6d9440, 0x8a5a4a][i % 4], 6)
    }
    // its foot: eight-sided steps and a little balustrade
    for (const [r, y0, y1, c] of [[2.6, 1.1, 1.7, cream], [2.2, 1.7, 2.3, pale], [1.85, 2.3, 3.6, cream], [2.05, 3.6, 3.85, gold]]) hull.turned([[y0, r], [y1, r]].map(([y, q]) => [y, q, q]), c, 8)
    for (let i = 0; i < 8; i++) g.turned([[3.85, 0.1], [4.05, 0.16], [4.3, 0.1], [4.5, 0.02]].map(([y, r]) => [y, r, r, 1.9 * cos(((i + 0.5) / 8) * 2 * PI), 1.9 * sin(((i + 0.5) / 8) * 2 * PI)]), pale, 6)
    // the shaft with its golden corners and small windows
    const w = 1.32,
      top = 17.6
    block(hull, -w, w, 3.6, top, -w, w, cream)
    for (const p of [-1, 1]) for (const q of [-1, 1]) block(hull, p * w - 0.1, p * w + 0.1, 3.85, top, q * w - 0.1, q * w + 0.1, gold)
    for (const y of [5.2, 13.9, 17.4]) block(hull, -w - 0.12, w + 0.12, y, y + 0.22, -w - 0.12, w + 0.12, gold)
    for (let k = 0; k < 4; k++) {
      hull.at(0, 0, 0, 1, (k * PI) / 2)
      for (const y of [6.4, 8.9, 11.4]) {
        block(hull, -0.3, 0.3, y, y + 0.95, w, w + 0.07, pale)
        block(hull, -0.2, 0.2, y + 0.1, y + 0.85, w + 0.07, w + 0.1, 0x3a4148)
      }
      // the dial: twelve, three, six and nine
      block(hull, -1.02, 1.02, 14.7, 16.75, w, w + 0.1, gold)
      block(hull, -0.93, 0.93, 14.79, 16.66, w + 0.1, w + 0.15, 0xfaf9f4)
      const c = 15.72,
        f = w + 0.17
      for (let i = 0; i < 12; i++) {
        const t = (i / 12) * 2 * PI,
          big = i % 3 === 0
        beam(hull, [0.8 * sin(t), c + 0.8 * cos(t)], [(big ? 0.62 : 0.72) * sin(t), c + (big ? 0.62 : 0.72) * cos(t)], f, big ? 0.09 : 0.045, 0.03, 0x23272b)
      }
      beam(hull, [0, c], [0.36, c + 0.2], f + 0.02, 0.09, 0.03, 0x23272b)
      beam(hull, [0, c], [-0.1, c + 0.62], f + 0.03, 0.06, 0.03, 0x23272b)
      // the belfry: an arch to each side
      for (const p of [-1, 1]) block(hull, p * 1.32, p * 0.86, 17.6, 20.6, 0.86, 1.32, cream)
      hull.skin([0.95, 1.25].map((z) => Array.from({ length: 7 }, (_, i) => [0.88 * cos((i / 6) * PI), 19.7 + 0.75 * sin((i / 6) * PI), z]).concat([[-0.88, 20.6, z], [0.88, 20.6, z]])), cream)
      block(hull, -1.7, 1.7, 17.55, 17.8, 1.2, 1.7, pale)
    }
    hull.at()
    g.turned([[18.4, 0.1], [18.5, 0.42], [18.75, 0.36], [19.2, 0.28], [19.35, 0.08]].map(([y, r]) => [y, r, r]), 0x8a6a2c, 10)
    for (const [r, y] of [[1.75, 20.6], [1.45, 20.95], [1.15, 21.3], [0.85, 21.65]]) block(hull, -r, r, y, y + 0.36, -r, r, r > 1.7 || r < 0.9 ? gold : pale)
    hull.turned([[22, 0.6], [22.6, 0.52], [23.4, 0.24], [24.6, 0.02]].map(([y, r]) => [y, r, r]), cream, 4)
    for (const [i, [x, z]] of [[-6.6, 3.4], [-5.1, 4.6], [5.4, 4.4], [6.9, 3.1]].entries()) flag(g, i % 3 ? 'king' : 'thai', x, 1.1, z, 13 + (i % 2), 2.4)
    hold(-8, 8, -4, 4, 4, true)
    hold(-5, 5, -6.2, 6.2, 4, true)
  },
  // วงเวียนน้ำพุ: a round island with a black and white kerb, a clipped hedge, beds of flowers, red railings and the basins
  fountain(g, ink, b, s, { hull, round }) {
    const ring = (q, r0, r1, y0, y1, n, color, h0 = 0) => {
      for (let i = 0; i < n; i++) {
        const [t, u] = [(i / n) * 2 * PI, ((i + 1) / n) * 2 * PI],
          p = (r, y, a) => [r * cos(a), y, r * sin(a)],
          c = typeof color === 'function' ? color(i) : color
        // (outside, on top, and inside where it stands above what is within)
        q.quad(p(r1, h0, u), p(r1, h0, t), p(r1, y1, t), p(r1, y1, u), c)
        q.quad(p(r1, y1, u), p(r1, y1, t), p(r0, y0, t), p(r0, y0, u), c)
        if (y0 > h0) q.quad(p(r0, h0, t), p(r0, h0, u), p(r0, y0, u), p(r0, y0, t), c)
      }
    }
    const beds = [0xb8433a, 0x5f8c3e, 0xd9a93a, 0x5f8c3e, 0xe6dcc4, 0x5f8c3e]
    ring(hull, 15.45, 15.9, 0.3, 0.27, 80, (i) => (i % 2 ? 0xf2f1ec : 0x25272a))
    ring(hull, 14, 15.45, 0.3, 0.3, 40, 0xb9a893, 0.2)
    ring(hull, 13, 14, 0.95, 0.9, 40, (i) => (i % 3 ? 0x3f7a35 : 0x477f3a), 0.25)
    ring(hull, 9.6, 13, 0.8, 0.45, 36, (i) => beds[Math.floor(i / 2) % 6], 0.25)
    ring(hull, 8.6, 9.6, 0.3, 0.3, 24, 0xcfc4b2, 0.25)
    for (let i = 0; i < 120; i++) {
      const t = dice(i, 4, 31) * 2 * PI,
        r = 9.9 + 2.9 * dice(i, 5, 31),
        y = 0.8 - ((r - 9.6) / 3.4) * 0.35
      g.turned([[0, 0.1], [0.22, 0.26], [0.36, 0.16], [0.4, 0.03]].map(([h, q]) => [y - 0.05 + h, q, q, r * cos(t), r * sin(t)]), [0xd8382f, 0xf2b92a, 0xf4ead2, 0xe8732a, 0xd8587a][i % 5], 5)
    }
    // the railing
    for (let i = 0; i < 24; i++) {
      const [t, u] = [(i / 24) * 2 * PI, ((i + 1) / 24) * 2 * PI]
      g.railing([9.1 * cos(t), 0.3, 9.1 * sin(t)], [9.1 * cos(u), 0.3, 9.1 * sin(u)], 0xc8322a, { h: 1, post: 9, bars: 0.6, thick: 0.09 })
    }
    // three basins, one above the other
    for (const [r, y0, y1] of [[8.2, 0.25, 1], [4.6, 0.25, 1.9], [2, 0.25, 3]]) {
      ring(hull, r - 0.4, r, y1, y1, 24, 0xe6d3bd, y0)
      ring(hull, r - 0.52, r + 0.12, y1 + 0.14, y1 + 0.14, 24, 0xf3e9da, y1)
      hull.turned([[y1 - 0.12, r - 0.3], [y1 - 0.1, 0.05]].map(([y, q]) => [y, q, q]), 0x63cfd0, 24)
    }
    hull.turned([[3, 0.5], [3.3, 0.5], [3.7, 0.9], [3.85, 0.2]].map(([y, q]) => [y, q, q]), 0xf3e9da, 12)
    round(15.9, 1, true)
  },
  // the open pavilions at the corners of its square: a pyramid of brown shingles on posts
  sala(g, ink, b, { wide: W, deep: D }) {
    block(g, -W / 2, W / 2, 0, 0.3, -D / 2, D / 2, 0xc3b8a6)
    for (const x of [-1, 1]) for (const z of [-1, 1]) {
      g.box(x * (W / 2 - 0.72), 1.95, z * (D / 2 - 0.72), 0.35, 3.3, 0.35, 0xd9cbb0)
      g.limb([[x * (W / 2 - 0.8), 2.7, z * (D / 2 - 0.8), 0.07], [x * (W / 2 - 0.1), 3.5, z * (D / 2 - 0.1), 0.07]], 0x8a6a48, 4)
    }
    g.eave(3.45, W + 1.4, D + 1.4, 1.1, 1.1, 3.3, 0.1, { tiles: [0xa8845c, 0x9a764e], rim: 0x7a5a3a, under: 0xb9a07c, out: 0, horn: 0 })
    g.turned([[6.7, 0.6], [6.95, 0.7], [7.3, 0.3], [8.1, 0.03]].map(([y, r]) => [y, r, r]), 0x8a6a48, 4)
    for (const [x, z, w, d] of [[0, -D / 2 + 1.1, W - 2.6, 0.45], [-W / 2 + 1.1, 0, 0.45, D - 2.6], [W / 2 - 1.1, 0, 0.45, D - 2.6]]) g.box(x, 0.62, z, w, 0.62, d, 0xb8a488)
  },
  // โรงพยาบาลหาดใหญ่, the way in from ถนนรัถการ: the name on two slabs of sandstone between dark wings, a very wide flat
  // canopy over both lanes
  hospital(g, ink, b, s, { hull, hold }) {
    const white = 0xf3f4f3,
      stone = 0xcdb996,
      maroon = 0x74242a
    block(hull, -16, 14.6, 5.1, 6.1, -4.3, 4.3, white)
    block(hull, -15.4, 14, 5, 5.1, -3.8, 3.8, 0xd5d8d8)
    for (const x of [-15.2, -4.4, 4.4, 13.8]) for (const z of [-2.8, 2.8]) {
      g.turned([[0, 0.6], [0.5, 0.6], [0.52, 0.4], [5, 0.4]].map(([y, r]) => [y, r, r, x, z]), white, 12)
      hold(x - 0.6, x + 0.6, z - 0.6, z + 0.6, 6)
    }
    block(g, -3.9, 3.9, 0, 0.35, -0.8, 1.5, 0x9b948a)
    block(g, -2.35, 2.35, 0.35, 1.62, -0.3, 0.2, 0xc6b08c)
    block(g, -2.55, 2.55, 1.62, 2.95, -0.34, 0.27, stone)
    for (const [w, y0, y1] of [[2.15, 2.95, 3.2], [1.4, 3.2, 3.5], [0.85, 3.5, 3.85]]) block(g, -w, w, y0, y1, -0.2, 0.18, 0xb7a27c)
    for (const t of [-1, 1]) sheet(g, [[2.55, 0.35], [3.65, 0.35], [2.95, 2.75], [2.55, 2.75]].map(([u, v]) => [t * u, v])[t > 0 ? 'slice' : 'reverse'](), -0.28, 0.18, 0x38332f)
    g.plate(0, 3, 0.27, 0.31, 0.04, 0x2f8f6a, 18)
    g.plate(0, 3, 0.31, 0.22, 0.03, 0xeef3ee, 18)
    for (const [w, h] of [[0.09, 0.28], [0.28, 0.09]]) g.box(0, 3, 0.35, w, h, 0.03, 0x2f8f6a)
    ink.words('book', 'โรงพยาบาลหาดใหญ่', 0, 2.14, 0.27, 0.4, maroon, { deep: 0.05, wide: 4.3 })
    ink.words('book', 'HATYAI HOSPITAL', 0, 1.8, 0.27, 0.18, maroon, { deep: 0.03, wide: 3 })
    for (let i = 0; i < 9; i++) g.turned([[0.35, 0.18], [0.62, 0.34], [0.86, 0.26], [0.95, 0.06]].map(([y, r]) => [y, r, r, -3.4 + i * 0.85, 1.05]), i % 2 ? 0xd8433a : 0x4f8a3d, 7)
    hold(-3.9, 3.9, -0.8, 1.5, 3)
  },
  // its white tower: wavy balconies on a base of grey brick, a blank wall at the corner with the name and a golden cross
  wards(g, ink, b, { wide: W, high: H }, { hull, big }) {
    const white = 0xf2f2f4,
      R = W / 2 + 0.4,
      x1 = R - 10.5,
      x0 = -W / 2,
      cx = R - 5.2,
      n = 26,
      wave = (d) => Array.from({ length: n + 1 }, (_, i) => [x0 + ((x1 - x0) * i) / n, 0.75 + d + 0.6 * sin((i / n) * 4 * PI)])
    block(hull, x1, R, 0, H + 4.6, -7, 0.7, white)
    block(hull, x0, x1, 0, 9.2, -0.3, 0.4, 0x9c918d)
    for (let y = 9.2; y < H - 1; y += 3.3) {
      sheetAcross(hull, wave(0), y, y + 1.05, white)
      sheetAcross(g, wave(0.03), y + 0.72, y + 0.9, 0x9ec6c3)
    }
    sheetAcross(hull, wave(0.35), H, H + 1.3, white)
    for (const y of [2.4, 6.4]) rowOf(Math.round((x1 - x0) / 2), x0 + 1.2, x1 - 1.2, (x) => block(g, x - 0.55, x + 0.55, y, y + 1.35, 0.38, 0.43, 0x2b3138))
    for (const x of [R - 1.7, R - 1.1]) block(g, x, x + 0.16, 10, H + 2, 0.7, 0.74, 0x3b4147)
    big.words('loop', 'โรงพยาบาลหาดใหญ่', cx - 0.6, H + 0.9, 0.7, 0.98, 0x3e4b5a, { deep: 0.14, wide: 8.2 })
    for (const [w, h] of [[0.42, 1.5], [1.5, 0.42]]) hull.box(cx - 0.6, H + 3.2, 0.78, w, h, 0.18, 0xdcb53e)
  },
  // สถานีขนส่ง: gold on a wall of black granite tiles, shrubs before it and seven flags behind
  busterminal(g, ink, b, s, { hold }) {
    const stone = 0x212529,
      coping = 0x3a3e44,
      gold = 0xe4b93f
    sheet(g, [[-5, 0], [5, 0], [5, 1.85], [0, 2.32], [-5, 1.85]], -0.2, 0.2, stone)
    for (const t of [-1, 1]) {
      beam(g, [t * 5.15, 1.9], [0, 2.38], 0, 0.15, 0.62, coping)
      g.box(t * 6.4, 0.65, -0.02, 2.8, 1.3, 0.34, stone)
      g.box(t * 6.4, 1.36, -0.02, 2.9, 0.13, 0.5, coping)
      for (let i = 0; i < 4; i++) g.box(t * (5.4 + i * 0.6), 0.65, 0.152, 0.015, 1.3, 0.004, 0x3f444a)
    }
    // (the joints between the tiles)
    for (let i = -8; i <= 8; i++) g.box(i * 0.6, 0.93, 0.201, 0.015, 1.84, 0.004, 0x3f444a)
    for (let y = 0.45; y < 1.9; y += 0.45) g.box(0, y, 0.201, 10, 0.015, 0.004, 0x3f444a)
    g.plate(0, 1.88, 0.2, 0.24, 0.03, gold, 20)
    g.plate(0, 1.88, 0.23, 0.19, 0.02, 0x2a2a28, 20)
    figure(g, 0, 1.72, 0.25, 0.19, gold)
    ink.words('book', 'สถานีขนส่งผู้โดยสาร อำเภอหาดใหญ่ แห่งที่ ๑', 0, 1.3, 0.2, 0.25, gold, { deep: 0.04, wide: 8.9 })
    ink.words('book', 'HATYAI BUS TERMINAL 1', 0, 1.05, 0.2, 0.14, gold, { deep: 0.025 })
    ink.words('book', 'เทศบาลนครหาดใหญ่', 0, 0.74, 0.2, 0.19, gold, { deep: 0.03 })
    for (let i = 0; i < 22; i++) {
      const x = -6.6 + i * 0.63 + 0.3 * dice(i, 1, 5),
        k = Math.abs(x) > 3.4 ? 0.85 : 0.4
      g.turned([[0, 0.18], [0.4 * k, 0.42], [0.85 * k, 0.34], [1.05 * k, 0.06]].map(([y, r]) => [y, r, r, x, 0.75 + 0.35 * dice(i, 2, 5)]), [0x3f7a2f, 0x5b9436, 0x2f6a34][i % 3], 6)
    }
    rowOf(7, -4.8, 4.8, (x, i) => flag(g, i % 2 ? 'king' : 'thai', x, 0, -0.9, 4.1, 1.15))
    hold(-7.8, 7.8, -0.3, 0.9, 2)
  },
  // โรงเรียนแสงทองวิทยา: gold on black granite with a coping of light granite, five low steps, steel posts with chains
  saengthong(g, ink, b, { wide: W }, { hull, hold }) {
    const gran = 0xb9b2a5,
      pale = 0xc9c6bf,
      gold = 0xd9b04a,
      E = 4.5,
      z = 0.62,
      top = [[-E, 2.55], [-3.5, 2.55], [0, 3.3], [3.5, 2.55], [E, 2.55]]
    block(hull, -W / 2, W / 2, 0, 13.75, -0.1, 0.12, 0xcfcac0)
    block(g, -E - 0.2, E + 0.2, 0, 0.75, 0.1, 1.05, gran)
    steps(g, -E - 0.2, E + 0.2, 1.05, 0.75, 5, 0.34, gran, 0x857c70)
    sheet(g, [[-E, 0.75], [E, 0.75], ...top.slice().reverse()], 0.12, z, 0x1f2428)
    for (let i = 0; i < 4; i++) beam(g, top[i], top[i + 1], (z + 0.2) / 2, 0.24, z + 0.16, pale)
    for (const t of [-1, 1]) block(g, t * E - 0.14, t * E + 0.14, 0.75, 2.6, 0.1, z + 0.12, pale)
    for (let i = -6; i <= 6; i++) g.box(i * 0.68, 1.65, z + 0.002, 0.014, 1.75, 0.004, 0x3d4247)
    // the emblem: a drop with a burning light in it
    sheet(g, [[0, 2.36], [0.2, 2.46], [0.25, 2.64], [0.14, 2.84], [0, 3.04], [-0.14, 2.84], [-0.25, 2.64], [-0.2, 2.46]], z, z + 0.05, gold)
    g.plate(0, 2.62, z + 0.05, 0.16, 0.02, 0x2a2a28, 14)
    for (let i = 0; i < 9; i++) beam(g, [0, 2.55], [0.15 * cos((i / 8) * PI), 2.55 + 0.17 * sin((i / 8) * PI)], z + 0.08, 0.02, 0.02, gold)
    ink.words('book', 'โรงเรียนแสงทองวิทยา', 0, 1.7, z, 0.44, gold, { deep: 0.06, wide: 7.4 })
    ink.words('book', 'SAENGTHONG VITTHAYA SCHOOL', 0, 1.14, z, 0.3, gold, { deep: 0.05, wide: 7.4 })
    rowOf(6, -E, E, (x, i) => {
      g.turned([[0, 0.09], [0.06, 0.05], [0.88, 0.05], [0.9, 0.08], [0.98, 0.08], [1.04, 0.02]].map(([y, r]) => [y, r, r, x, 2.85]), 0xc3c7ca, 8)
      const d = (2 * E) / 5
      if (i < 5) g.limb([0, 0.25, 0.5, 0.75, 1].map((t) => [x + d * t, 0.86 - 1.1 * t * (1 - t), 2.85, 0.018]), 0xa9adb0, 4)
    })
    hold(-E - 0.2, E + 0.2, 0, 2.95, 3)
  },
  // โรงเรียนหาดใหญ่วิทยาลัย: the lime green middle of the long building, the name across its top, mint green balconies and
  // the stage in front of the yard
  yowo(g, ink, b, { wide: W }, { hull, big }) {
    const lime = 0xb6c244,
      mint = 0x57b492,
      white = 0xf0f1ec,
      Z = 1
    block(hull, -5.3, 5.3, 0, 17, -0.6, Z, lime)
    block(hull, -5.7, 5.7, 17, 17.5, -0.7, Z + 0.35, 0x98a436)
    for (const t of [-1, 1]) {
      block(hull, t * 5.3 - 0.25, t * 5.3 + 0.25, 0, 17, Z - 0.1, Z + 0.2, 0xa7b33c)
      const [p, q] = t < 0 ? [-W / 2, -5.3] : [5.3, W / 2]
      for (const y of [3.4, 6.8, 10.2]) {
        block(hull, p, q, y - 0.2, y + 0.95, 0, 0.3, mint)
        block(g, p, q, y + 0.95, y + 1.05, -0.1, 0.38, white)
      }
      block(hull, p, q, 13.3, 14, -0.4, 0.7, white)
      for (const y of [4.4, 7.8, 11.2]) for (const u of [2.2, 3.9]) block(g, t * u - 0.6, t * u + 0.6, y, y + 1.5, Z, Z + 0.05, 0x3a4a4a)
    }
    big.words('loop', 'โรงเรียนหาดใหญ่วิทยาลัย', 0, 15.1, Z, 0.78, 0x2b302c, { deep: 0.14, wide: 9.6 })
    // the panel with the trident
    block(g, -1.35, 1.35, 9.6, 13.4, Z, Z + 0.12, 0xd98f52)
    const f = Z + 0.16
    for (const t of [-1, 1]) g.limb([[t * 0.62, 12.6, f, 0.02], [t * 0.68, 11.9, f, 0.09], [t * 0.45, 11.45, f, 0.1], [0, 11.3, f, 0.09]], 0x4a3326, 5)
    g.limb([[0, 10.6, f, 0.06], [0, 11.6, f, 0.09], [0, 12.2, f, 0.13], [0, 12.95, f, 0.01]], 0x4a3326, 6)
    // the stage
    block(g, -7, 7, 0, 1.05, Z, 5.4, 0xcdb765)
    block(g, -7.15, 7.15, 1.05, 1.17, Z, 5.55, 0xe0cf86)
    steps(g, -2.2, 2.2, 5.5, 1.17, 7, 0.3, 0xd5c274, 0x8f7e36)
    for (const t of [-1, 1]) g.turned([[1.17, 0.3], [1.6, 0.5], [2, 0.42], [2.3, 0.1]].map(([y, r]) => [y, r, r, t * 5.9, 4.6]), 0x4f8a3d, 7)
  },
  // the wall by its gate, brown with a curved top
  yowowall(g, ink, b, s, { hold }) {
    const tan = 0x9c7c47,
      n = 14,
      arc = Array.from({ length: n + 1 }, (_, i) => [-5.4 + (10.8 * i) / n, 2.05 + 1 * sin((i / n) * PI)])
    sheet(g, [[-5.4, 0], [5.4, 0], ...arc.slice().reverse()], -0.25, 0.25, tan)
    for (let i = 0; i < n; i++) beam(g, arc[i], arc[i + 1], 0, 0.16, 0.72, 0xb4945c)
    for (const t of [-1, 1]) {
      g.box(t * 7.2, 0.8, 0, 3.6, 1.6, 0.4, 0x8d6f3f)
      g.box(t * 7.2, 1.66, 0, 3.7, 0.12, 0.56, 0xb4945c)
    }
    for (const t of [-1, 1]) g.limb([[t * 0.21, 2.66, 0.27, 0.01], [t * 0.23, 2.42, 0.27, 0.035], [t * 0.13, 2.26, 0.27, 0.035], [0, 2.2, 0.27, 0.03]], 0xd9b04a, 5)
    g.limb([[0, 2.04, 0.27, 0.02], [0, 2.36, 0.27, 0.035], [0, 2.55, 0.27, 0.05], [0, 2.8, 0.27, 0.005]], 0xd9b04a, 6)
    ink.words('loop', 'โรงเรียนหาดใหญ่วิทยาลัย', 0, 1.3, 0.25, 0.4, 0x2a221a, { deep: 0.06, wide: 7.6 })
    for (let i = 0; i < 12; i++) g.turned([[0, 0.22], [0.3, 0.4], [0.55, 0.28], [0.65, 0.06]].map(([y, r]) => [y, r, r, -5.2 + i * 0.95, 0.75]), i % 3 ? 0x4f8a3d : 0xc94a6a, 7)
    hold(-9, 9, -0.35, 1, 2)
  },
  // โรงพยาบาลสงขลานครินทร์: the low curved front with its turquoise louvres, the name on the white parapet; at the other end
  // the round white tower of อาคารรัตนชีวรักษ์
  psuhospital(g, ink, b, { wide: W, high: H }, { hull, big }) {
    const white = 0xeff0ef,
      teal = 0x6fbfba,
      x1 = W / 2 + 0.3,
      x0 = x1 - 25,
      n = 16,
      curve = (u) => 0.5 + 2.4 * sin(clamp((u - x0) / (x1 - x0), 0, 1) * PI) ** 0.8,
      line = (d) => Array.from({ length: n + 1 }, (_, i) => [x0 + ((x1 - x0) * i) / n, curve(x0 + ((x1 - x0) * i) / n) + d])
    sheetAcross(hull, line(-0.35), 0, 14.6, 0x2c4550)
    sheetAcross(hull, line(0.1), 14.4, 19.2, white)
    sheetAcross(hull, line(0.25), 3.2, 4.1, white)
    for (let y = 4.7; y < 14; y += 0.72) sheetAcross(hull, line(0.05), y, y + 0.2, teal)
    big.words('loop', 'โรงพยาบาลสงขลานครินทร์', x0 + 14.6, 16.75, 0.12, 1.2, 0x23282c, { deep: 0.15, wide: 17, along: curve })
    big.words('loop', 'SONGKLANAGARIND HOSPITAL', x0 + 14.6, 15.2, 0.12, 0.78, 0x23282c, { deep: 0.12, wide: 17, along: curve })
    const ex = x0 + 4.4,
      ez = curve(ex) + 0.14
    g.at(ex, 0, ez, 1, -0.18)
    g.plate(0, 16.8, 0, 1.15, 0.12, 0xd9c99a, 20)
    g.limb([[0, 15.95, 0.18, 0.05], [0, 16.6, 0.18, 0.16], [0, 17.1, 0.18, 0.22], [0, 17.8, 0.18, 0.02]], 0x8a6f35, 6)
    g.at()
    // the wards above it: rows of windows between turquoise bands
    for (let y = 19; y < H - 5; y += 3.9) {
      block(hull, -11.5, 13.6, y, y + 1.5, -7.2, -6.5, 0x5aa9b4)
      block(hull, -11.5, 13.6, y + 1.5, y + 3.9, -7.2, -6.85, 0x2f4a57)
    }
    rowOf(8, -11.6, 13.7, (x) => block(hull, x - 0.22, x + 0.22, 17, H - 4, -7.2, -6.3, 0xe6e9e9))
    block(hull, -12, 14, H - 4, H + 0.6, -7.4, -6.2, white)
    // the drum
    const cx = -W / 2 + 6.4,
      cz = -5.6,
      r = 6.6
    hull.turned([[0, r], [H, r]].map(([y, q]) => [y, q, q, cx, cz]), white, 28)
    hull.turned([[H, r + 0.25], [H + 1.1, r + 0.25], [H + 1.1, 0.1]].map(([y, q]) => [y, q, q, cx, cz]), 0xe3e5e5, 28)
    for (let y = 7; y < H - 9; y += 3.9) for (const t of [0.52, 0.72]) {
      const [u, v] = [sin(t), cos(t)]
      g.box(cx + u * (r + 0.02), y + 1, cz + v * (r + 0.02), 0.9, 2.1, 0.12, 0x33424c, t)
    }
    big.at(cx, 0, cz)
    big.words('loop', 'อาคารรัตนชีวรักษ์', 0, H - 7.4, r, 0.72, 0x7d6a3c, { deep: 0.1, wide: 6.4, bend: r })
    big.at()
    for (const [y, q] of [[H - 5.6, 0.75], [H - 4.7, 0.95], [H - 3.7, 0.55], [H - 2.4, 0.2]]) hull.limb([[cx, y, cz + r + 0.1, q * 0.35], [cx, y + 0.7, cz + r + 0.12, q * 0.45]], 0xcdb36b, 6, 0.4)
  },
  // เทศบาลนครหาดใหญ่: an off-white office block, close rows of concrete fins in front of its windows, white bands
  cityhall(g, ink, b, { wide: W, high: H }, { hull }) {
    const pale = 0xe9e6db,
      floors = Math.round((H - 3.6) / 3.4)
    for (let f = 0; f <= floors; f++) block(hull, -W / 2, W / 2, 3.2 + f * 3.4, 3.95 + f * 3.4, -0.3, 1.15, 0xf4f2ea)
    rowOf(Math.round(W / 1.45), -W / 2 + 0.2, W / 2 - 0.2, (x) => block(hull, x - 0.11, x + 0.11, 3.9, 3.3 + floors * 3.4, 0, 0.95, pale))
    rowOf(Math.round(W / 7), -W / 2 + 0.5, W / 2 - 0.5, (x) => block(g, x - 0.3, x + 0.3, 0, 3.3, 0.3, 0.9, pale))
    // the porch
    block(hull, -7, 7, 3.6, 4.4, 0.5, 6.6, 0xf4f2ea)
    for (const x of [-6.2, 6.2]) for (const z of [5.6]) block(g, x - 0.3, x + 0.3, 0, 3.6, z - 0.3, z + 0.3, pale)
    for (const [i, x] of [-5, -2.5, 2.5, 5].entries()) flag(g, i % 3 ? 'king' : 'thai', x, 4.4, 6, 2.6, 1)
  },
  // สนามกีฬาจิระนคร: the outline of its stands as on the map: open terraces round both ends and the far side, in the
  // middle of it the roofed stand, green seats at its ends and light blue ones between. x along the pitch, z towards the west
  stadium(g, ink, b, { strips }, { hull, big, shut }) {
    const grey = 0xc4beb0,
      cream = 0xeee8da,
      green = 0x1f6a5b,
      blue = 0x9fc4de,
      white = 0xf6f6f2,
      rows = 8,
      up = 0.4
    for (const strip of strips) {
      const spot = ([a, c, e, f], t) => [a + (e - a) * t, c + (f - c) * t],
        n = strip.length - 1,
        // (which way round the strip runs)
        [p0, q0, p1] = [spot(strip[0], 0), spot(strip[0], 1), spot(strip[1], 0)],
        turn = (p1[0] - p0[0]) * (q0[1] - p0[1]) - (p1[1] - p0[1]) * (q0[0] - p0[0]) < 0,
        face = (q, a, c, e, f, color) => (turn ? q.quad(a, c, e, f, color) : q.quad(c, a, f, e, color))
      for (let i = 0; i < n; i++)
        for (let r = 0; r < rows; r++) {
          const [a, c] = [spot(strip[i], r / rows), spot(strip[i + 1], r / rows)],
            [e, f] = [spot(strip[i], (r + 1) / rows), spot(strip[i + 1], (r + 1) / rows)],
            [y, v] = [r * up, (r + 1) * up]
          face(hull, [a[0], y, a[1]], [c[0], y, c[1]], [c[0], v, c[1]], [a[0], v, a[1]], 0xa9a294)
          face(hull, [a[0], v, a[1]], [c[0], v, c[1]], [f[0], v, f[1]], [e[0], v, e[1]], grey)
        }
      const H = rows * up
      for (let i = 0; i < n; i++) {
        const [a, c] = [spot(strip[i], 1), spot(strip[i + 1], 1)]
        face(hull, [c[0], 0, c[1]], [a[0], 0, a[1]], [a[0], H + 0.9, a[1]], [c[0], H + 0.9, c[1]], cream)
        face(hull, [a[0], H, a[1]], [c[0], H, c[1]], [c[0], H + 0.9, c[1]], [a[0], H + 0.9, a[1]], cream)
      }
      for (const i of [0, n]) {
        // the ends are closed
        const steps_ = Array.from({ length: rows }, (_, r) => [spot(strip[i], r / rows), spot(strip[i], (r + 1) / rows), (r + 1) * up])
        for (const [a, c, v] of steps_) {
          const f = [[a[0], 0, a[1]], [c[0], 0, c[1]], [c[0], v, c[1]], [a[0], v, a[1]]]
          ;(i === 0) === turn ? hull.quad(...f, grey) : hull.quad(f[1], f[0], f[3], f[2], grey)
        }
      }
      shut([...strip.map((q) => spot(q, 0)), ...strip.map((q) => spot(q, 1)).reverse()], 4)
    }
    // ---- the roofed stand
    const [L, R, F, B] = [-26.6, 26.6, -57.4, -69]
    block(hull, L, R, 0, 2.3, B, F, cream)
    const aisles = [-13.2, -4.4, 4.4, 13.2],
      parts = [[L + 0.4, -13.8, green], [-12.6, -5, blue], [-3.8, 3.8, blue], [5, 12.6, blue], [13.8, R - 0.4, green]]
    for (let r = 0; r < 11; r++) {
      const [y, z] = [2.3 + (r + 1) * 0.4, F - 0.4 - r * 0.8]
      block(hull, L, R, 2.3, y, B + 2, z, 0xd9d2c2)
      for (const [p, q, c] of parts) block(g, p, q, y, y + 0.36, z - 0.62, z - 0.2, c)
      if (r < 10) for (const x of aisles) block(g, x - 0.5, x + 0.5, y, y + 0.2, z - 0.8, z - 0.42, cream)
    }
    block(hull, L, R, 0, 10.4, B - 0.1, B + 2.1, cream)
    for (let i = 0; i < 9; i++) block(g, L + 2 + i * 5.75, L + 5.6 + i * 5.75, 7.7, 9.3, B + 2.1, B + 2.2, 0x35454f)
    const side = (x0, x1, pts, color) => hull.skin([x0, x1].map((x) => pts.map(([z, y]) => [x, y, z])), color)
    for (const x of [L - 0.3, R]) side(x, x + 0.3, [[F, 0], [F, 3.4], [B + 3, 10.9], [B - 0.1, 10.4], [B - 0.1, 0]], cream)
    side(L - 0.9, R + 0.9, [[-55.2, 13.25], [-55.2, 13.7], [B - 0.8, 11.4], [B - 0.8, 10.2]], 0xf2eee2)
    rowOf(13, L + 0.4, R - 0.4, (x) => g.skin([x - 0.14, x + 0.14].map((u) => [[u, 12.95, -56], [u, 13.3, -56], [u, 10.5, B + 0.4], [u, 9.7, B + 0.4]]), cream))
    // doors and shutters towards the street
    for (let i = 0; i < 8; i++) block(g, L + 2.4 + i * 6.4, L + 6 + i * 6.4, 0, 2.7, B - 0.16, B - 0.1, i % 3 ? 0x7f8a90 : 0x2f62a8)
    // (no photograph shows the name; plain letters towards the street)
    big.at(0, 0, B - 0.1, 1, PI)
    big.words('heavy', 'สนามกีฬาจิระนคร', 0, 6.3, 0, 1.7, 0x2f62a8, { deep: 0.12 })
    big.at()
    // the way up from the track
    for (const x of [-13.2, 13.2]) {
      block(g, x - 1.1, x + 1.1, 0, 2.3, F, F + 1.2, 0xd9d2c2)
      steps(g, x - 1.1, x + 1.1, F + 1.2, 2.3, 13, 0.3, 0xd9d2c2, 0xa9a294)
    }
    // the fence before it
    for (let x = L; x < R - 1; x += 3.55) if (Math.abs(Math.abs(x + 1.77) - 13.2) > 3.2) {
      block(g, x, x + 3.4, 0.15, 1.35, -52.62, -52.55, 0x2f62b0)
      block(g, x - 0.06, x + 0.06, 0, 1.5, -52.66, -52.5, 0xdfe3e6)
    }
    shut([[L, F], [R, F], [R, B], [L, B]], 10)
    // ---- the lines of the track and of the pitch
    const line = (x0, z0, x1, z1, w = 0.2) => {
      const l = hypot(x1 - x0, z1 - z0) || 1,
        [u, v] = [(-(z1 - z0) / l) * (w / 2), ((x1 - x0) / l) * (w / 2)]
      g.quad([x0 + u, 0.05, z0 + v], [x1 + u, 0.05, z1 + v], [x1 - u, 0.05, z1 - v], [x0 - u, 0.05, z0 - v], white)
    }
    const arc = (cx, cz, r, t0, t1, n, w) => {
      for (let i = 0; i < n; i++) {
        const [t, u] = [t0 + ((t1 - t0) * i) / n, t0 + ((t1 - t0) * (i + 1)) / n]
        line(cx + r * cos(t), cz + r * sin(t), cx + r * cos(u), cz + r * sin(u), w)
      }
    }
    for (let k = 0; k <= 8; k++) {
      const r = 36.5 + k * 1.22
      for (const t of [-1, 1]) {
        line(t * 42.2, t * r, -t * 42.2, t * r, 0.09)
        arc(t * 42.2, 0, r, t > 0 ? -PI / 2 : PI / 2, t > 0 ? PI / 2 : (3 * PI) / 2, 18, 0.09)
      }
    }
    for (const t of [-1, 1]) {
      line(-52.5, t * 34, 52.5, t * 34)
      line(t * 52.5, -34, t * 52.5, 34)
      for (const [w, d] of [[20.15, 16.5], [9.15, 5.5]]) {
        line(t * 52.5, -w, t * (52.5 - d), -w)
        line(t * 52.5, w, t * (52.5 - d), w)
        line(t * (52.5 - d), -w, t * (52.5 - d), w)
      }
      // the goals
      g.limb([[t * 52.5, 0, -3.66, 0.07], [t * 52.5, 2.44, -3.66, 0.07], [t * 52.5, 2.44, 3.66, 0.07], [t * 52.5, 0, 3.66, 0.07]], white, 6)
      for (const z of [-3.66, 3.66]) g.limb([[t * 52.5, 2.44, z, 0.035], [t * 53.6, 2.3, z, 0.035], [t * 54.3, 0, z, 0.035]], 0xd9dcde, 4)
      // the masts, a square rack of lamps on each
      for (const z of [-66.6, 53]) {
        const x = t * 41
        hull.limb([[x, 0, z, 0.42], [x, 15, z, 0.32], [x, 31, z, 0.22]], 0xb9bec2, 8)
        const f = z < 0 ? 1 : -1
        for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) b(x + (i - 1.5) * 1.15, 29.2 + j * 1.1, z + f * 0.35, 0.95, 0.9, 0.3, 'lamp')
        block(hull, x - 2.4, x + 2.4, 28.6, 33, z - 0.1, z + 0.1, 0x8d9398)
      }
    }
    line(0, -34, 0, 34)
    arc(0, 0, 9.15, 0, 2 * PI, 28)
  },
  // ---- plain boards (see above)
  // a faculty of the university: granite, dark blue letters
  faculty(g, ink, b, s, { hold }) {
    const blue = 0x1d3f7d
    if (s.on) {
      const { w, y0, y1 } = onWall(s, sizeOf('book', s.text, 0.78) + 1.4, s.text.length > 1 ? 1.75 : 1.3)
      block(g, -w / 2, w / 2, y0, y1, 0, 0.16, 0xe9e8e3)
      block(g, -w / 2, w / 2, y0 - 0.09, y0, 0, 0.2, blue)
      return void title(ink, 'book', s.text, 0, y0, y1, 0.19, w - 0.5, blue, { most: 0.78 })
    }
    block(g, -3, 3, 0, 0.25, -0.35, 0.45, 0x8d8a84)
    block(g, -2.7, 2.9, 0.25, 1.85, -0.18, 0.18, 0xb9b4aa)
    block(g, -2.8, 3, 1.85, 1.97, -0.24, 0.24, 0x8d8a84)
    block(g, -3.05, -2.45, 0.25, 2.45, -0.26, 0.26, 0x8d8a84)
    block(g, -2.95, -2.55, 1.5, 2.2, 0.26, 0.29, blue)
    title(ink, 'book', s.text, 0.22, 0.3, 1.85, 0.21, 4.9, blue, { most: 0.42 })
    shrubs(g, -2.6, 2.7, 0.85, 0.55, [0x3f7a2f, 0x5b9436, 0xc94a6a])
    hold(-3.05, 3, -0.35, 0.45, 2)
  },
  // a school: a wall with a dark panel and golden letters, the flag behind it
  school(g, ink, b, s, { hold }) {
    const [wall, panel, edge] = [[0xe9dfc6, 0x6d2024, 0xc9b27a], [0xdfe3e2, 0x1e3f63, 0x9fb0b8], [0xe8e2d2, 0x20493a, 0xb7b58c], [0xd9c8ae, 0x23272b, 0xb08d52]][Math.floor(dice(s.text[0].length, s.text[0].charCodeAt(9) || 7, 3) * 4)],
      gold = 0xe3bd55
    if (s.on) {
      const { w, y0, y1 } = onWall(s, sizeOf('book', s.text, 0.72) + 1.4, s.text.length > 1 ? 1.75 : 1.3)
      block(g, -w / 2, w / 2, y0, y1, 0, 0.14, edge)
      block(g, -w / 2 + 0.1, w / 2 - 0.1, y0 + 0.1, y1 - 0.1, 0.14, 0.18, panel)
      return void title(ink, 'book', s.text, 0, y0 + 0.08, y1 - 0.08, 0.21, w - 0.6, gold, { most: 0.72 })
    }
    block(g, -3.8, 3.8, 0, 0.3, -0.3, 0.4, 0x9b948a)
    block(g, -3.6, 3.6, 0.3, 2.1, -0.2, 0.16, wall)
    block(g, -3.75, 3.75, 2.1, 2.24, -0.28, 0.28, edge)
    block(g, -3.3, 3.3, 0.5, 1.95, 0.16, 0.2, panel)
    for (const t of [-1, 1]) {
      block(g, t * 3.55 - 0.25, t * 3.55 + 0.25, 0.3, 2.4, -0.27, 0.27, wall)
      g.turned([[2.4, 0.3], [2.5, 0.3], [2.52, 0.14], [2.62, 0.22], [2.8, 0.24], [2.98, 0.14], [3.04, 0.01]].map(([y, r]) => [y, r, r, t * 3.55, 0]), edge, 8)
    }
    title(ink, 'book', s.text, 0, 0.5, 1.95, 0.23, 6.1, gold, { most: 0.5 })
    flag(g, 'thai', -2.9, 0, -0.55, 6.2, 1.6)
    shrubs(g, -3.4, 3.4, 0.9, 0.55, [0x4f8a3d, 0x3f7a2f, 0xd8433a])
    hold(-3.8, 3.8, -0.3, 0.4, 2)
  },
  // a temple: golden letters on red, a little roof with horns over it
  wat(g, ink, b, s, { hold }) {
    const gold = 0xe2b23c,
      red = 0x8e2420,
      tiles = [0xd8782e, 0xc96a26]
    if (s.on) {
      const { w, y0, y1 } = onWall(s, sizeOf('book', s.text, 0.62) + 1.2, 1.1)
      block(g, -w / 2, w / 2, y0, y1, 0, 0.14, gold)
      block(g, -w / 2 + 0.08, w / 2 - 0.08, y0 + 0.08, y1 - 0.08, 0.14, 0.18, red)
      return void title(ink, 'book', s.text, 0, y0 + 0.05, y1 - 0.05, 0.21, w - 0.5, 0xf0c95a, { most: 0.62 })
    }
    block(g, -2.8, 2.8, 0, 0.35, -0.4, 0.45, 0xcfc9bd)
    for (const t of [-1, 1]) pillar(g, t * 2.45, 0, 0.35, 2.75, 0.4, 0xf2efe6, { foot: red, high: 0.3 })
    block(g, -2.25, 2.25, 0.75, 2.3, -0.12, 0.12, gold)
    block(g, -2.13, 2.13, 0.87, 2.18, 0.12, 0.16, red)
    block(g, -2.6, 2.6, 2.6, 2.8, -0.16, 0.16, 0xf2efe6)
    longRoof(g, -2.95, 2.95, 2.75, 3.6, 0.75, tiles, 0x2f6a4b, { n: 6, horns: 0.42, thick: 0.1 })
    title(ink, 'book', s.text, 0, 0.87, 2.18, 0.19, 3.9, 0xf0c95a, { most: 0.52 })
    hold(-2.8, 2.8, -0.4, 0.45, 3)
  },
  // a mosque: green and white, a pointed arch in the middle with the crescent on top
  masjid(g, ink, b, s, { hold }) {
    const green = 0x1f6b4a,
      white = 0xf2f3ee,
      gold = 0xd9b04a
    const board = (w, y0, y1, z, d) => {
      block(g, -w / 2, w / 2, y0, y1, z - d, z, white)
      block(g, -w / 2 + 0.12, w / 2 - 0.12, y0 + 0.12, y1 - 0.12, z, z + 0.04, green)
      sheet(g, [[-0.75, y1], [0.75, y1], [0.78, y1 + 0.35], [0.5, y1 + 0.75], [0, y1 + 1.15], [-0.5, y1 + 0.75], [-0.78, y1 + 0.35]], z - d, z, white)
      g.plate(0, y1 + 0.42, z, 0.28, 0.03, gold, 18)
      g.plate(0.11, y1 + 0.47, z + 0.03, 0.22, 0.012, white, 16)
      title(ink, 'book', s.text, 0, y0 + 0.1, y1 - 0.1, z + 0.07, w - 0.7, 0xf4d98a, { most: 0.6 })
    }
    if (s.on) {
      const { w, y0, y1 } = onWall(s, sizeOf('book', s.text, 0.6) + 1.4, 1.2)
      return void board(w, y0, y1, 0.16, 0.16)
    }
    block(g, -2.6, 2.6, 0, 0.3, -0.3, 0.4, 0x9b948a)
    board(4.8, 0.3, 1.9, 0.18, 0.36)
    for (const t of [-1, 1]) g.turned([[0.3, 0.2], [2.2, 0.2], [2.22, 0.27], [2.34, 0.27], [2.5, 0.3], [2.75, 0.17], [2.95, 0.02]].map(([y, r]) => [y, r, r, t * 2.5, 0]), white, 10)
    hold(-2.7, 2.7, -0.3, 0.4, 2)
  },
  // a Chinese shrine: gold on red under a green roof, two lanterns
  shrine(g, ink, b, s, { hold }) {
    const red = 0xa8231f,
      gold = 0xe7b93f
    const lantern = (x, y, z) => {
      g.turned([[y - 0.32, 0.1], [y - 0.28, 0.2], [y, 0.3], [y + 0.24, 0.2], [y + 0.28, 0.1]].map(([v, r]) => [v, r, r, x, z]), 0xd0281f, 10)
      g.box(x, y + 0.42, z, 0.02, 0.3, 0.02, 0x3a3a3a)
      g.box(x, y - 0.45, z, 0.05, 0.28, 0.05, gold)
    }
    if (s.on) {
      const { w, y0, y1 } = onWall(s, sizeOf('book', s.text, 0.62) + 1.2, s.text.length > 1 ? 1.7 : 1.15)
      block(g, -w / 2, w / 2, y0, y1, 0, 0.14, gold)
      block(g, -w / 2 + 0.1, w / 2 - 0.1, y0 + 0.1, y1 - 0.1, 0.14, 0.18, red)
      for (const t of [-1, 1]) lantern(t * (w / 2 - 0.2), y0 - 0.75, 0.4)
      return void title(ink, 'book', s.text, 0, y0 + 0.08, y1 - 0.08, 0.21, w - 0.6, 0xf3cf62, { most: 0.62 })
    }
    block(g, -2.3, 2.3, 0, 0.3, -0.35, 0.4, 0x9b948a)
    for (const t of [-1, 1]) {
      g.turned([[0.3, 0.2], [0.45, 0.2], [0.47, 0.14], [2.75, 0.14]].map(([y, r]) => [y, r, r, t * 2, 0]), red, 10)
      lantern(t * 2.35, 2.1, 0.1)
    }
    block(g, -1.86, 1.86, 0.75, 2.25, -0.1, 0.1, gold)
    block(g, -1.76, 1.76, 0.85, 2.15, 0.1, 0.14, red)
    longRoof(g, -2.55, 2.55, 2.68, 3.4, 0.7, [0x2f7d5b, 0x277050], gold, { n: 6, horns: 0.36, thick: 0.1 })
    g.turned([[3.45, 0.1], [3.6, 0.2], [3.75, 0.2], [3.95, 0.02]].map(([y, r]) => [y, r, r, 0, 0]), gold, 8)
    title(ink, 'book', s.text, 0, 0.85, 2.15, 0.17, 3.2, 0xf3cf62, { most: 0.46 })
    hold(-2.3, 2.3, -0.35, 0.4, 3)
  },
  // a hospital: white, green letters, a green cross
  clinic(g, ink, b, s, { hold }) {
    const green = 0x1f8a5c,
      white = 0xf6f7f5
    const cross = (x, y, z, k) => {
      block(g, x - 0.5 * k, x + 0.5 * k, y - 0.5 * k, y + 0.5 * k, z, z + 0.04, green)
      for (const [w, h] of [[0.7, 0.22], [0.22, 0.7]]) g.box(x, y, z + 0.055, w * k, h * k, 0.03, white)
    }
    if (s.on) {
      const { w, y0, y1 } = onWall(s, sizeOf('book', s.text, 0.75) + 2.8, 1.4)
      block(g, -w / 2, w / 2, y0, y1, 0, 0.16, white)
      block(g, -w / 2, w / 2, y0 - 0.12, y0, 0, 0.18, green)
      cross(-w / 2 + 0.85, (y0 + y1) / 2, 0.16, 1.1)
      return void title(ink, 'book', s.text, 0.7, y0, y1, 0.19, w - 2.2, green, { most: 0.75 })
    }
    block(g, -3, 3, 0, 0.25, -0.35, 0.45, 0x9b948a)
    block(g, -2.9, 2.9, 0.25, 2.1, -0.2, 0.18, white)
    block(g, -2.9, 2.9, 0.25, 0.5, 0.18, 0.2, green)
    cross(-2.2, 1.35, 0.18, 1)
    title(ink, 'book', s.text, 0.55, 0.6, 2.05, 0.21, 4.1, green, { most: 0.46 })
    shrubs(g, -2.6, 2.6, 0.9, 0.5, [0x4f8a3d, 0x3f7a2f])
    hold(-3, 3, -0.35, 0.45, 2)
  },
  // a market: a board across two posts, coloured pennants under it
  arch(g, ink, b, s, { hold }) {
    const [back, face] = [[0x1f55a5, 0xffe14d], [0xf2c21a, 0xb3201c], [0x1f8a5c, 0xffffff], [0xc42a22, 0xffe98a]][Math.floor(dice(s.text[0].length, s.text[0].charCodeAt(5) || 5, 4) * 4)],
      flags = [0xe33b2e, 0xf6c92a, 0x2f8f5a, 0x2b6cc4, 0xf4f4f0]
    if (s.on) {
      const { w, y0, y1 } = onWall({ ...s, high: min(s.high, 8) }, sizeOf('heavy', s.text, 0.85) + 1.4, 1.5)
      block(g, -w / 2, w / 2, y0, y1, 0, 0.16, back)
      block(g, -w / 2 + 0.08, w / 2 - 0.08, y0 + 0.08, y0 + 0.16, 0.16, 0.18, face)
      return void title(ink, 'heavy', s.text, 0, y0 + 0.1, y1, 0.19, w - 0.6, face, { most: 0.85 })
    }
    for (const t of [-1, 1]) {
      g.limb([[t * 3.8, 0, 0, 0.12], [t * 3.8, 5, 0, 0.1]], 0x9aa0a4, 6)
      block(g, t * 3.8 - 0.3, t * 3.8 + 0.3, 0, 0.35, -0.3, 0.3, 0xb7b1a5)
      hold(t * 3.8 - 0.3, t * 3.8 + 0.3, -0.3, 0.3, 5)
    }
    block(g, -3.9, 3.9, 3.35, 4.9, -0.12, 0.12, back)
    block(g, -3.8, 3.8, 3.43, 3.5, 0.12, 0.14, face)
    title(ink, 'heavy', s.text, 0, 3.5, 4.85, 0.15, 7, face, { most: 0.66 })
    title(ink, 'heavy', s.text, 0, 3.5, 4.85, 0.15, 7, face, { most: 0.66, behind: true })
    for (let i = 0; i < 16; i++) {
      const x = -3.55 + i * 0.473,
        y = 3.3 - 0.35 * sin((i / 15) * PI)
      for (const w of [1, -1]) g.tri([x - w * 0.15, y, 0], [x, y - 0.36, 0], [x + w * 0.15, y, 0], flags[i % 5])
    }
  },
  // a post office: red and white, the red pillar box beside it
  post(g, ink, b, s, { hold }) {
    const red = 0xd2232a,
      white = 0xf7f6f3
    const box = (x, z) => {
      block(g, x - 0.3, x + 0.3, 0, 0.12, z - 0.27, z + 0.27, 0x7d7a76)
      block(g, x - 0.27, x + 0.27, 0.12, 1.25, z - 0.24, z + 0.24, red)
      sheet(g, [[x - 0.27, 1.25], [x + 0.27, 1.25], [x + 0.2, 1.4], [x, 1.46], [x - 0.2, 1.4]], z - 0.24, z + 0.24, red)
      block(g, x - 0.17, x + 0.17, 1.06, 1.12, z + 0.24, z + 0.255, 0x2a1512)
      block(g, x - 0.17, x + 0.17, 0.6, 0.9, z + 0.24, z + 0.255, white)
    }
    if (s.on) {
      const { w, y0, y1 } = onWall({ ...s, high: min(s.high, 8) }, sizeOf('book', s.text, 0.66) + 1.4, s.text.length > 1 ? 1.6 : 1.2)
      block(g, -w / 2, w / 2, y0, y1, 0, 0.16, red)
      block(g, -w / 2, w / 2, y0 - 0.14, y0, 0, 0.18, white)
      box(w / 2 - 0.2, 0.4)
      return void title(ink, 'book', s.text, 0, y0, y1, 0.19, w - 0.6, white, { most: 0.66 })
    }
    block(g, -2.3, 2.3, 0, 0.25, -0.3, 0.4, 0x9b948a)
    for (const t of [-1, 1]) block(g, t * 1.9 - 0.1, t * 1.9 + 0.1, 0.25, 2.3, -0.1, 0.1, 0xb9bdc0)
    block(g, -2.2, 2.2, 1.05, 2.4, -0.14, 0.14, red)
    block(g, -2.2, 2.2, 0.85, 1.05, -0.16, 0.16, white)
    title(ink, 'book', s.text, 0, 1.05, 2.4, 0.17, 3.9, white, { most: 0.5 })
    box(2.75, 0)
    hold(-2.3, 3.05, -0.3, 0.4, 2)
  },
  // a police office: dark red, white frame, yellow letters
  station: (g, ink, b, s, o) => officeBoard(g, ink, s, o, { wall: 0xf1efe8, panel: 0x6e1f22, face: 0xf4d35e }),
  // the fire station
  fire: (g, ink, b, s, o) => officeBoard(g, ink, s, o, { wall: 0xf4f2ec, panel: 0xb8231e, face: 0xffffff }),
  // any other office: granite, golden letters, flags
  office: (g, ink, b, s, o) => officeBoard(g, ink, s, o, { wall: 0xb9b2a6, panel: 0x33373c, face: 0xe0bb58 }),
  // a department store, a terminal: large letters on a light band
  mall(g, ink, b, s) {
    const [band, face] = s.paint || [[0xf4f3ef, 0xb3201c], [0x23272c, 0xf6f3ea], [0xf4f3ef, 0x1f4f9a], [0xe9c23a, 0x5b1a18]][Math.floor(dice(s.text[0].length, s.text[0].charCodeAt(3) || 5, 6) * 4)],
      // (large: how many times as large as others, on the long walls of a department store)
      k = s.large || 1,
      { w, y0, y1 } = onWall({ ...s, high: s.high > 9 ? s.high - (k - 1) * 1.2 : max(s.high, 4.4) }, sizeOf('heavy', s.text, 1.1 * k) + 2 * k, (s.text.length > 1 ? 2.3 : 1.7) * k)
    if (s.high < 3) {
      // (a bus bay without a house)
      for (const t of [-1, 1]) g.limb([[t * 2.2, 0, -0.1, 0.07], [t * 2.2, 3.1, -0.1, 0.07]], 0x9aa0a4, 6)
      block(g, -2.6, 2.6, 2.2, 3.2, -0.05, 0.05, band)
      return void title(ink, 'heavy', s.text, 0, 2.2, 3.2, 0.08, 4.7, face, { most: 0.42 })
    }
    block(g, -w / 2, w / 2, y0, y1, 0, 0.2, band)
    title(ink, 'heavy', s.text, 0, y0, y1, 0.23, w - 0.8, face, { most: 1.1 * k })
  },
  // the name of a hotel or of flats along the top of its tower, in letters that shine at night: fixed to the wall under the
  // roof, or standing on the edge of the roof before a rail
  crown(g, ink, b, { on, high, text: [name], color, stand }, { hull, big, lit }) {
    const want = clamp(1.1 + high * 0.034, 1.6, 4.3),
      fits = (list) => min(want, ...list.map((t) => (on * 0.86) / widthOf('bold', t, 1))),
      // (a long name on a narrow tower stands in two lines)
      cut = name
        .split(' ')
        .flatMap((_, i, all) => (i ? [[all.slice(0, i).join(' '), all.slice(i).join(' ')]] : []))
        .sort((p, q) => fits(q) - fits(p))[0],
      lines = !stand && cut && fits([name]) < want * 0.72 && fits(cut) > fits([name]) * 1.25 ? cut : [name],
      size = fits(lines),
      w = max(...lines.map((t) => widthOf('bold', t, size))),
      tall = size * (1.1 + 1.28 * (lines.length - 1)),
      y = stand ? high + 0.5 : high - 1.5 - tall,
      z = stand ? -0.5 : 0.1
    lines.forEach((t, i) => big.words('bold', t, 0, y + size * 1.28 * (lines.length - 1 - i), z, size, color, { deep: 0.16 + size * 0.05, coarse: 6 }))
    if (stand) {
      for (const q of [0.12, 0.8]) block(lit, -w / 2, w / 2, y + size * q, y + size * q + 0.1, z - 0.2, z - 0.08, 0x8b8f92)
      for (let i = 0, n = max(2, Math.round(w / 3.2)); i <= n; i++) block(hull, w * (i / n - 0.5) - 0.06, w * (i / n - 0.5) + 0.06, high - 0.4, y + size * 0.86, z - 0.3, z - 0.18, 0x6f7376)
    } else {
      // (on a panel it can be told from: golden letters on a dark one, all others on a light one)
      const bright = ((color >> 16) + ((color >> 8) & 255) + (color & 255)) / 765 > 0.42
      block(hull, -w / 2 - 0.9, w / 2 + 0.9, y - size * 0.32, y + tall + size * 0.12, -0.05, 0.08, bright ? 0x272c31 : 0xf0eee7)
      block(lit, -w / 2 - 0.9, w / 2 + 0.9, y - size * 0.32 - 0.14, y - size * 0.32, -0.05, 0.16, 0x8b8f92)
    }
  },
  // a roof over the way in (the university, the city hall), as the map has it: white posts, the name along its edge on both
  // sides. lanes: where the posts stand
  gateway(g, ink, b, { wide: W, deep: D, lanes, text, tall: T = 6, edge, tiles }, { hull, hold }) {
    const white = 0xf1f1ec,
      e = T > 5 ? 1.6 : 1.1, // how high the edge is
      top = T + 0.65 + e,
      post = T > 5 ? 0.32 : 0.24
    for (const [y0, y1, w, d, c] of [[T, T + 0.35, W, D, 0xd9d8d2], [T + 0.35, T + 0.35 + e, W + 0.5, D + 0.5, edge], [T + 0.35 + e, top, W + 0.9, D + 0.9, white]]) block(hull, -w / 2, w / 2, y0, y1, -d / 2, d / 2, c)
    hull.skin([[top, 0.5], [top + min(1.75, D * 0.16), 0.12]].map(([y, q]) => [[-W * q, y, D * q], [W * q, y, D * q], [W * q, y, -D * q], [-W * q, y, -D * q]]), tiles)
    for (const x of lanes) for (const z of [-D / 2 + 0.7, D / 2 - 0.7]) {
      block(g, x - post, x + post, 0, T, z - post, z + post, white)
      block(g, x - post - 0.08, x + post + 0.08, 0, 0.7, z - post - 0.08, z + post + 0.08, 0x8d8a84)
      hold(x - post - 0.08, x + post + 0.08, z - post - 0.08, z + post + 0.08, T)
    }
    for (const turn of [0, PI]) {
      ink.at(0, 0, 0, 1, turn)
      ink.words('book', text[0], 0, T + 0.35 + e * 0.36, D / 2 + 0.25, e * 0.45, 0xf5e6b0, { deep: 0.06, wide: W - 0.8 })
    }
    ink.at()
  },
}
function officeBoard(g, ink, s, { hold }, { wall, panel, face }) {
  if (s.on) {
    const { w, y0, y1 } = onWall(s, sizeOf('book', s.text, 0.72) + 1.4, s.text.length > 1 ? 1.8 : 1.3)
    block(g, -w / 2, w / 2, y0, y1, 0, 0.14, wall)
    block(g, -w / 2 + 0.1, w / 2 - 0.1, y0 + 0.1, y1 - 0.1, 0.14, 0.18, panel)
    return void title(ink, 'book', s.text, 0, y0 + 0.08, y1 - 0.08, 0.21, w - 0.6, face, { most: 0.72 })
  }
  block(g, -3.1, 3.1, 0, 0.3, -0.35, 0.45, 0x8d8a84)
  block(g, -2.95, 2.95, 0.3, 2, -0.22, 0.18, wall)
  block(g, -2.65, 2.65, 0.48, 1.84, 0.18, 0.22, panel)
  block(g, -3.05, 3.05, 2, 2.13, -0.3, 0.26, wall)
  title(ink, 'book', s.text, 0, 0.48, 1.84, 0.25, 4.9, face, { most: 0.48 })
  flag(g, 'thai', -2.5, 0, -0.55, 5.6, 1.5)
  flag(g, 'king', 1.2, 0, -0.55, 5.6, 1.5)
  shrubs(g, -2.7, 2.7, 0.95, 0.5, [0x4f8a3d, 0x3f7a2f, 0xe0a52a])
  hold(-3.1, 3.1, -0.35, 0.45, 2)
}
// the white balustrade of the hill, from x0 to x1 along z
const whiteRail = (g, x0, x1, y, z, color) => g.railing([x0, y, z], [x1, y, z], color, { h: 1.25, post: 2, bars: 0.42, thick: 0.17 })
// a slab whose outline is seen from above: [x, z] corners from left to right along its front
function sheetAcross(g, pts, y0, y1, color) {
  const ring = [[pts[0][0], -0.4], ...pts, [pts.at(-1)[0], -0.4]]
  g.skin([y0, y1].map((y) => ring.map(([x, z]) => [x, y, z])), color)
}

// ---- all of them ----
// On the map they are three meshes: boards, letters and whole buildings; for the driver each is set up at its place, and
// pack.js sorts them by size: letters are entered smaller than they are measured (it leaves them out far away), and what
// is to be seen from anywhere larger
const INK = 0.7,
  HULL = 2.5,
  raised = [], // { place, solid, ink, hull, lit, steel, big }: the parts are geometries in metres, or nothing (lit: shines at night; steel: one sees the sky in it)
  carBays = [], // where cars stand in the car parks before them: { x, z, h }
  onMap = [], // their meshes on the map
  // the room they take: { x, z, c, s, x0, x1, z0, z1, y0, y1, ahead, bare }, in units of the town, by cells of four. ahead:
  // how far before a board nothing else may stand, so that it can be read. bare: [x0, x1, y1], where the wall below y1 is
  // left as it is, so that shops may have their boards there
  signAreas = new Map(),
  AHEAD = { faculty: 5, school: 5, wat: 5, masjid: 5, shrine: 4, clinic: 5, arch: 4, post: 5, station: 5, fire: 5, office: 5, khoknao: 5, samankhun: 5, khlongrian: 4, riangate: 4, naigate: 4, parkwall: 6, parkgate: 5, busterminal: 6, yowowall: 5, saengthong: 5, hospital: 6, gateway: 13 }
function claim(q) {
  const r = hypot(max(-q.x0, q.x1), max(-q.z0, q.z1 + q.ahead)) + 0.3
  for (let i = Math.floor((q.x - r) / 4); i <= Math.floor((q.x + r) / 4); i++)
    for (let j = Math.floor((q.z - r) / 4); j <= Math.floor((q.z + r) / 4); j++) {
      const key = cellKey(i, j)
      if (!signAreas.has(key)) signAreas.set(key, [])
      signAreas.get(key).push(q)
    }
}
// is a point where one of them stands, or closer to it than r (at a height between y0 and y1)? before: or in the way of
// whoever reads it
function bySign(x, z, r = 0, { y0 = -Infinity, y1 = Infinity, before = false } = {}) {
  const list = signAreas.get(cellKey(Math.floor(x / 4), Math.floor(z / 4)))
  if (!list) return false
  return list.some((q) => {
    const dx = x - q.x,
      dz = z - q.z,
      u = dx * q.c - dz * q.s,
      w = dx * q.s + dz * q.c
    return u > q.x0 - r && u < q.x1 + r && w > q.z0 - r && w < q.z1 + r + (before ? q.ahead : 0) && q.y1 > y0 && q.y0 < y1
  })
}
// the ones near the wall from (x, z) to (u, v): to be asked for one point after the other by atSign()
function signsBy(x, z, u, v, r) {
  const out = new Set(),
    n = Math.ceil(hypot(u - x, v - z) / 1.5) + 1
  for (let i = 0; i <= n; i++) {
    const px = mix(x, u, i / n),
      pz = mix(z, v, i / n)
    for (const q of signAreas.get(cellKey(Math.floor(px / 4), Math.floor(pz / 4))) || []) if (hypot(q.x - px, q.z - pz) < r + 0.8 + max(-q.x0, q.x1)) out.add(q)
  }
  return [...out]
}
const atSign = (list, x, z, r, y0, y1) =>
  list.some((q) => {
    if (q.y1 <= y0 || q.y0 >= y1) return false
    const dx = x - q.x,
      dz = z - q.z,
      u = dx * q.c - dz * q.s,
      w = dx * q.s + dz * q.c
    if (q.bare && y1 < q.bare[2] && u > q.bare[0] && u < q.bare[1]) return false
    return u > q.x0 - r && u < q.x1 + r && w > q.z0 - r && w < q.z1 + r
  })
// how high the house behind a board is as it was built (whole floors)
function behindBoard(x, z, a) {
  const [u, w] = [x - sin(a) * 0.02, z - cos(a) * 0.02]
  return footprints.find((p) => p.top && Math.abs(p[0][0] - u) < 5 && Math.abs(p[0][1] - w) < 5 && insidePoly(p, u, w))?.top
}
function raiseSigns(metre) {
  const weld = welder(),
    list = [...(town.signs || [])],
    bank = town.landmarks.find((l) => l._market)?._market
  // (the letters by the water at Khlong Hae stand where its bank is, between two of the stairs)
  if (bank) {
    const at = bank.gate > 0 ? bank.stairs.slice(-2) : bank.stairs.slice(0, 2)
    list.push({ kind: 'khlonghae', at: bank.at((at[0][0] + at[1][0]) / 2, -0.02), a: bank.a + PI, y: 0 })
  }
  list.push(...staged)
  for (const s of list) {
    const make = PLACES[s.kind]
    if (!make) continue
    // (a landmark says itself where it is, and how large)
    const place = s.place || [...s.at, s.a || 0, s.y ?? hillAt(...s.at), metre],
      [x, z, a, y, m] = place,
      g = carving(),
      ink = inking(1 / INK),
      far = carving(),
      big = inking(1 / HULL),
      lit = carving(),
      steel = carving(),
      area = { x, z, c: cos(a), s: sin(a), x0: 0, x1: 0, z0: 0, z1: 0, y0: Infinity, y1: y, ahead: s.on ? 0 : (AHEAD[s.kind] ?? 2) * m },
      parts = { kind: s.kind, place },
      top = s.on ? behindBoard(x, z, a) : 0
    if (top) s.high = (top - y) / m
    // what stops wheels: x0 to x1, z0 to z1 in metres (people have the steps and walls themselves: solids.js). climb: so
    // have the vehicles that you drive; it is only to keep others from being put there
    const hold = (x0, x1, z0, z1, top, climb) => shut([[x0, z0], [x1, z0], [x1, z1], [x0, z1]], top, climb),
      // the same for any other outline, and for something round
      shut = (pts, top = 1, climb = false) => posts.push(Object.assign(pts.map(([u, w]) => [x + (cos(a) * u + sin(a) * w) * m, z + (cos(a) * w - sin(a) * u) * m]), { top: y + top * m, wheels: true, climb })),
      round = (r, top, climb) => shut(Array.from({ length: 20 }, (_, i) => [r * cos((i / 20) * 2 * PI), r * sin((i / 20) * 2 * PI)]), top, climb)
    // a point of its own on the town's plan, and how much higher or lower the ground is there, in metres
    const spot = (u, w) => [x + (cos(a) * u + sin(a) * w) * m, z + (cos(a) * w - sin(a) * u) * m],
      level = (u, w) => (hillAt(...spot(u, w)) - y) / m
    // a car in a bay, its nose away from the front (out: 1) or towards it (-1)
    const park = (u, w, out) => carBays.push({ x: x + (cos(a) * u + sin(a) * w) * m, z: z + (cos(a) * w - sin(a) * u) * m, h: a - (out * PI) / 2 })
    const bare = (x0, x1, top) => (area.bare = [x0 * m, x1 * m, y + top * m])
    make(g, ink, frame(...place), s, { place, hull: far, big, lit, steel, hold, shut, round, park, spot, level, bare })
    for (const [key, geo, size] of [['solid', g.done(), 1], ['hull', far.done(), 1 / HULL], ['lit', lit.done(), 1 / HULL], ['steel', steel.done(), 1 / HULL]]) {
      if (!geo.attributes.position.count) continue
      if (size !== 1) geo.scale(size, size, size)
      // (they are kept for as long as the town is there: every corner only once, and without what nobody asks for)
      const one = weld(geo.attributes.position.array, null, geo.attributes.color.array),
        slim = new T.BufferGeometry()
      slim.setAttribute('position', new T.BufferAttribute(one.v, 3))
      slim.setAttribute('color', new T.BufferAttribute(one.c, 3))
      slim.setIndex(new T.BufferAttribute(one.i, 1))
      slim.userData = { ...geo.userData, firm: true, ready: key !== 'steel' }
      parts[key] = slim
      slim.computeBoundingBox()
      const { min: p, max: q } = slim.boundingBox
      area.x0 = min(area.x0, (p.x * m) / size)
      area.x1 = max(area.x1, (q.x * m) / size)
      area.z0 = min(area.z0, (p.z * m) / size)
      area.z1 = max(area.z1, (q.z * m) / size)
      area.y0 = min(area.y0, y + (p.y * m) / size)
      area.y1 = max(area.y1, y + (q.y * m) / size)
    }
    if (!ink.empty()) parts.ink = ink.done()
    if (!big.empty()) parts.big = big.done()
    // (the letters on a sign with a lamp in it shine with it; painted ones on a wall do not: s.painted)
    if (parts.lit) for (const key of s.painted ? ['lit'] : ['lit', 'ink', 'big']) if (parts[key]) parts[key].userData.lit = true
    if (parts.steel) parts.steel.userData.steel = true
    raised.push(parts)
    claim(area)
  }
  for (const [key, size] of [['solid', 1], ['hull', HULL], ['lit', HULL], ['steel', HULL], ['ink', INK], ['big', HULL]]) {
    const parts = raised.filter((d) => d[key]),
      n = parts.reduce((q, d) => q + d[key].attributes.position.count, 0),
      pos = new Float32Array(n * 3),
      col = new Float32Array(n * 3),
      idx = new Uint32Array(parts.reduce((q, d) => q + d[key].index.count, 0))
    if (!n) continue
    let v = 0,
      e = 0
    for (const { place: [x, z, a, y, k], [key]: geo } of parts) {
      const p = geo.attributes.position.array,
        s = k * size,
        [c, t] = [cos(a), sin(a)]
      for (let i = 0; i < p.length; i += 3) {
        pos[v * 3 + i] = x + (c * p[i] + t * p[i + 2]) * s
        pos[v * 3 + i + 1] = y + p[i + 1] * s
        pos[v * 3 + i + 2] = z + (c * p[i + 2] - t * p[i]) * s
      }
      col.set(geo.attributes.color.array, v * 3)
      for (const i of geo.index.array) idx[e++] = v + i
      v += p.length / 3
    }
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.BufferAttribute(pos, 3))
    geo.setAttribute('color', new T.BufferAttribute(col, 3))
    geo.setIndex(new T.BufferAttribute(idx, 1))
    const mesh = new T.Mesh(geo, painted)
    mesh.userData.mapOnly = true
    mesh.castShadow = key === 'solid' || key === 'hull' || key === 'lit' || key === 'steel'
    mesh.userData.from = { solid: 1.8, ink: 6 }[key] || 0
    onMap.push(mesh)
    mesh.receiveShadow = true
    scene.add(mesh)
  }
}
// (on the map: letters and small boards only once they are large enough to be seen)
const seeSigns = (zoom) => onMap.forEach((m) => (m.visible = zoom > m.userData.from))
// (called by packCity: signs.js)
function setSigns() {
  for (const { place, solid, hull, lit, steel, ink, big } of raised) {
    const b = frame(...place)
    if (solid) b(0, 0, 0, 1, 1, 1, 0xffffff, solid)
    if (hull) b(0, 0, 0, HULL, HULL, HULL, 0xffffff, hull)
    if (lit) b(0, 0, 0, HULL, HULL, HULL, 0xffffff, lit)
    if (steel) b(0, 0, 0, HULL, HULL, HULL, 0xffffff, steel)
    if (ink) b(0, 0, 0, INK, INK, INK, 0xffffff, ink)
    if (big) b(0, 0, 0, HULL, HULL, HULL, 0xffffff, big)
  }
}
