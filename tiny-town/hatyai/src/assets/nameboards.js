// ---- the name boards of the well-known places, and the fronts and steps they hang over ----
// town.signs says what stands where: { kind, at: [x, z], a: the way it faces, ... }. For places of which photographs were
// found (README names them) the wording, the colours, the sizes and the front round the board follow those; every other
// place has a plain board with its name, as such places have them (kind: 'wall', 'granite', ...). All in metres, as in
// landmarks.js. The letters are cut out of open fonts (letters.js) and raised, so they are sharp from any distance.

// ---- letters ----
// every letter once: its rings, straightened a little for small writing, and the triangles between them
const types = new Map()
function typeOf(kind, n, coarse) {
  const key = kind + n + (coarse ? '~' : '')
  if (types.has(key)) return types.get(key)
  const rings = LETTERS.kinds[kind].shapes[n].map((list) => {
    let x = 0,
      y = 0
    const ring = []
    for (let i = 0; i < list.length; i += 2) ring.push(new T.Vector2((x += list[i]), (y += list[i + 1])))
    return coarse ? straighter(ring, coarse) : ring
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
    // bend: on a drum of this radius that bulges towards you. track: more room between the letters, in letters' heights
    words(kind, text, x, y, z, high, color, { wide = Infinity, deep = 0.04, side = 0, bend = 0, track = 0, narrow = 1, lean = 0 } = {}) {
      const { tall, lines } = LETTERS.kinds[kind],
        line = lines[text]
      if (!line) return void console.warn('no letters for', kind, text)
      const s = high / plainOf(tall, text),
        n = (line.length - 1) / 3,
        extra = track * high,
        long = line[0] * s * narrow + extra * (n - 1),
        q = min(1, wide / long),
        from = x - ((side + 1) / 2) * long * q,
        coarse = high < 0.16 ? 5 : high < 0.34 ? 2.4 : 0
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
const FLAGS = { thai: [[0xc8242c, 1], [0xf4f5f8, 1], [0x2a2f78, 2], [0xf4f5f8, 1], [0xc8242c, 1]], king: [[0xf2c21a, 6]], faith: [[0xe9b522, 6]] }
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
    hold(-3.1 - rl, 3.1, 0, 3.4)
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
    hold(n0, n1, -1.6, 1.4, up)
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
  diana(g, ink, b, { wide: W, deep: D, high: H, from: [n0, n1] }, { hull, hold }) {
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
    hold(n0, n1, -3, -0.6, up)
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
    // clothes on rails, tables, lamps: an open front all along
    block(g, L, R, 0, 6.4, -0.2, 0.05, 0x2b2927)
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
    big.words('heavy', 'Big C', 0, 8.6, 1.46, 3.6, red, { deep: 0.3, narrow: 1.25 })
    big.words('heavy', 'บิ๊กซี', 0, 6.4, 1.46, 1.1, 0x2f7d46, { deep: 0.15 })
    b(0, 2.2, 0.2, 28, 4.2, 0.3, 'glass')
    rowOf(15, -14, 14, (x) => block(g, x - 0.05, x + 0.05, 0, 4.4, 0.3, 0.42, 0xe4e7e6))
    block(g, -15.5, 15.5, 4.2, 4.6, 0, 4.6, white)
    block(g, -15.6, 15.6, 4.3, 4.5, 4.5, 4.7, red)
    for (const x of [-14, -7, 7, 14]) g.limb([[x, 0, 4, 0.16], [x, 4.2, 4, 0.16]], 0xb9bfc3, 8)
    for (let i = 0; i < 27; i++) if (dice(i, 12, 5) < 0.42) park(L + 3.75 * (i + 1.5), 11.75, dice(i, 12, 6) < 0.6 ? 1 : -1)
  },
  // โลตัส (its mast after a photograph of 2020, with the name the chain has had since 2021)
  lotus(g, ink, b, { wide: W, mast: [mx, mz] }, { hull, big, hold, park }) {
    const L = -W / 2,
      R = W / 2,
      mint = 0x10a79a,
      white = 0xeff2f0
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
}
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
  raised = [], // { place, solid, ink, hull, big }: the parts are geometries in metres, or nothing
  carBays = [], // where cars stand in the car parks before them: { x, z, h }
  signAreas = [] // the ground they take: { x, z, c, s, x0, x1, z0, z1 }, in units of the town
// is a point where one of them stands, or closer to it than r?
const bySign = (x, z, r = 0) =>
  signAreas.some((q) => {
    const dx = x - q.x,
      dz = z - q.z,
      u = dx * q.c - dz * q.s,
      w = dx * q.s + dz * q.c
    return u > q.x0 - r && u < q.x1 + r && w > q.z0 - r && w < q.z1 + r
  })
function raiseSigns(m) {
  const list = [...(town.signs || [])],
    bank = town.landmarks.find((l) => l._market)?._market
  // (the letters by the water at Khlong Hae stand where its bank is, between two of the stairs)
  if (bank) {
    const at = bank.gate > 0 ? bank.stairs.slice(-2) : bank.stairs.slice(0, 2)
    list.push({ kind: 'khlonghae', at: bank.at((at[0][0] + at[1][0]) / 2, -0.02), a: bank.a + PI, y: 0 })
  }
  for (const s of list) {
    const make = PLACES[s.kind]
    if (!make) continue
    const [x, z] = s.at,
      a = s.a || 0,
      y = s.y ?? hillAt(x, z),
      place = [x, z, a, y, m],
      g = carving(),
      ink = inking(1 / INK),
      far = carving(),
      big = inking(1 / HULL),
      area = { x, z, c: cos(a), s: sin(a), x0: 0, x1: 0, z0: 0, z1: 0 },
      parts = { place }
    // what stops wheels: x0 to x1, z0 to z1 in metres (people have the steps and walls themselves: solids.js)
    const hold = (x0, x1, z0, z1, top = 1) =>
      posts.push(
        Object.assign(
          [[x0, z0], [x1, z0], [x1, z1], [x0, z1]].map(([u, w]) => [x + (cos(a) * u + sin(a) * w) * m, z + (cos(a) * w - sin(a) * u) * m]),
          { top: y + top * m, wheels: true },
        ),
      )
    // a car in a bay, its nose away from the front (out: 1) or towards it (-1)
    const park = (u, w, out) => carBays.push({ x: x + (cos(a) * u + sin(a) * w) * m, z: z + (cos(a) * w - sin(a) * u) * m, h: a - (out * PI) / 2 })
    make(g, ink, frame(...place), s, { place, hull: far, big, hold, park })
    for (const [key, geo, size] of [['solid', g.done(), 1], ['hull', far.done(), 1 / HULL]]) {
      if (!geo.attributes.position.count) continue
      if (size !== 1) geo.scale(size, size, size)
      geo.userData.firm = true
      parts[key] = geo
      geo.computeBoundingBox()
      const { min: p, max: q } = geo.boundingBox
      area.x0 = min(area.x0, (p.x * m) / size)
      area.x1 = max(area.x1, (q.x * m) / size)
      area.z0 = min(area.z0, (p.z * m) / size)
      area.z1 = max(area.z1, (q.z * m) / size)
    }
    if (!ink.empty()) parts.ink = ink.done()
    if (!big.empty()) parts.big = big.done()
    raised.push(parts)
    signAreas.push(area)
  }
  for (const [key, size] of [['solid', 1], ['hull', HULL], ['ink', INK], ['big', HULL]]) {
    const parts = raised.filter((d) => d[key]),
      n = parts.reduce((q, d) => q + d[key].attributes.position.count, 0),
      pos = new Float32Array(n * 3),
      col = new Float32Array(n * 3),
      idx = []
    if (!n) continue
    let v = 0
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
      if (geo.index) for (const i of geo.index.array) idx.push(v + i)
      else for (let i = 0; i < p.length / 3; i++) idx.push(v + i)
      v += p.length / 3
    }
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.BufferAttribute(pos, 3))
    geo.setAttribute('color', new T.BufferAttribute(col, 3))
    geo.setIndex(new T.BufferAttribute(Uint32Array.from(idx), 1))
    const mesh = new T.Mesh(geo, painted)
    mesh.userData.mapOnly = true
    mesh.castShadow = key === 'solid' || key === 'hull'
    mesh.receiveShadow = true
    scene.add(mesh)
  }
}
// (called by packCity: signs.js)
function setSigns() {
  for (const { place, solid, hull, ink, big } of raised) {
    const b = frame(...place)
    if (solid) b(0, 0, 0, 1, 1, 1, 0xffffff, solid)
    if (hull) b(0, 0, 0, HULL, HULL, HULL, 0xffffff, hull)
    if (ink) b(0, 0, 0, INK, INK, INK, 0xffffff, ink)
    if (big) b(0, 0, 0, HULL, HULL, HULL, 0xffffff, big)
  }
}
