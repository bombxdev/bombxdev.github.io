// ---- petrol stations, and the wholesale stores ----
// town.stations says where each station stands, as the maps have it (src/tools/brands.py): its roofs with the islands
// under them, the tall sign at the street, and the forecourt, which reaches over the pavement to the asphalt at the ways
// in. The look follows the colours everybody knows them by, much simplified: no emblem was copied. All in metres, like
// nameboards.js, whose list of places the models join.
const stations = town.stations || [],
  goneHouses = new Set([...stations.flatMap((s) => s.gone || []), ...(town.gone || [])]), // outlines on the map that are really these roofs
  yardCells = new Map(), // square of the board -> the forecourts in it
  yardKey = (x, z) => Math.floor(x) * 4096 + Math.floor(z),
  lids = [], // the roofs from below, for the camera behind a car: { x, z, c, s, hu, hw, y }
  attendants = [] // who fills the tanks: { x, z, h, shirt }
for (const { yard } of stations) {
  const [x0, x1, z0, z1] = [0, 1].flatMap((k) => [Math.min(...yard.map((p) => p[k])), Math.max(...yard.map((p) => p[k]))])
  for (let i = Math.floor(x0); i <= x1; i++)
    for (let j = Math.floor(z0); j <= z1; j++) yardCells.set(yardKey(i, j), [...(yardCells.get(yardKey(i, j)) || []), yard])
}
// is a point on the forecourt of a station?
function inYard(x, z) {
  const list = yardCells.get(yardKey(x, z))
  return !!list && list.some((p) => insidePoly(p, x, z))
}
// so close to a station's tall sign that a pole or a traffic sign here would stand before its prices?
const atPrices = (x, z) => stations.some(({ sign: { at } }) => hypot(x - at[0], z - at[1]) < 0.2)
// the roof of a station over a point, or nothing
const lidOver = (x, z) =>
  lids.find((q) => {
    const dx = x - q.x,
      dz = z - q.z
    return Math.abs(dx * q.c - dz * q.s) < q.hu && Math.abs(dx * q.s + dz * q.c) < q.hw
  })
// The forecourts of concrete slabs, one layer of the road (scene.js: flushRibbons): over the pavement, its gutter and the
// asphalt of a soi, under that of the streets, so that each way in begins right at it. Every dot knows where it lies under
// the roof: at night the lamps up there light the ground
function layYards() {
  if (!stations.length) return
  const height = 0.1455 * LV,
    pos = [],
    col = [],
    rd = [],
    idx = [],
    tint = new T.Color(TONE.concrete).multiplyScalar(1.06)
  for (const { roofs, yard } of stations) {
    const { at: [x, z], a } = roofs[0],
      [c, s] = [cos(a), sin(a)],
      own = ([px, pz]) => [(px - x) * c - (pz - z) * s, (px - x) * s + (pz - z) * c],
      // (all its roofs in one box)
      ends = roofs.flatMap((r) => {
        const [u, w] = own(r.at),
          turned = Math.abs(cos(r.a - a)) > 0.7 ? r.size : r.size.slice().reverse()
        return [-0.5, 0.5].map((q) => [u + (q * turned[0]) / MPU, w + (q * turned[1]) / MPU])
      }),
      [u0, u1, w0, w1] = [0, 1].flatMap((k) => [min(...ends.map((p) => p[k])), max(...ends.map((p) => p[k]))]),
      size = Math.round(((u1 - u0) / 2) * 1000) + clamp((w1 - w0) / 2, 0.01, 0.99),
      points = yard.map(([px, pz]) => new T.Vector2(px, pz))
    for (const tri of T.ShapeUtils.triangulateShape(points, []))
      drape(tri.map((i) => yard[i]), (poly, level) => {
        const n = pos.length / 3
        for (const v of poly) {
          const [u, w] = own(v)
          pos.push(v[0], level(v) + height, v[1])
          col.push(tint.r, tint.g, tint.b)
          rd.push(u - (u0 + u1) / 2, w - (w0 + w1) / 2, size, KIND.court + 0.6)
        }
        const up = (poly[1][0] - poly[0][0]) * (poly[2][1] - poly[0][1]) < (poly[1][1] - poly[0][1]) * (poly[2][0] - poly[0][0])
        for (let k = 2; k < poly.length; k++) idx.push(n, ...(up ? [n + k - 1, n + k] : [n + k, n + k - 1]))
      })
  }
  ribbonLayers.set(height, { pos, col, rd, fans: [], idx })
}

// ---- how the brands look ----
// edge: the bands round the roof, from below [how high, colour]; band: the one with the name, from y0 to y1 over the lower
// edge of the roof; line, board: the colours of the tall sign; pump: [body, head]
const FUEL = {
  ptt: { name: 'PTT Station', edge: [[0.16, 0xd42a2e], [1.0, 0x1b4a98], [0.14, 0xf4f6f7]], band: [0.16, 1.16], ink: 0xffffff, board: 0x1b4a98, line: 0xd42a2e, post: 0xeef1f2, foot: 0x1b4a98, pump: [0xf1f4f5, 0x1b4a98], shirt: 0x24529e },
  bcp: { name: 'บางจาก', edge: [[0.24, 0x9ccc3c], [0.98, 0x069b4c], [0.12, 0xf4f6f2]], band: [0.24, 1.22], ink: 0xffffff, board: 0x069b4c, line: 0x9ccc3c, post: 0xf0f3ee, foot: 0x069b4c, pump: [0xf3f6f0, 0x069b4c], shirt: 0x2a9d55 },
  shell: { name: 'Shell', edge: [[0.3, 0xf6f6f2], [0.16, 0xd8262c], [0.84, 0xf7c814]], band: [0.46, 1.3], ink: 0xd3222a, board: 0xf6f6f2, line: 0xf7c814, post: 0xf3f3ef, foot: 0xf7c814, pump: [0xf5f5f1, 0xf7c814], shirt: 0xe9b91a },
  caltex: { name: 'Caltex', edge: [[0.18, 0xf4f6f6], [1.0, 0x005f7c], [0.12, 0xf4f6f6]], band: [0.18, 1.18], ink: 0xffffff, board: 0x005f7c, line: 0xe0312f, post: 0xeef1f1, foot: 0x005f7c, pump: [0xf0f3f3, 0x005f7c], shirt: 0x1f7590 },
  pt: { name: 'PT', edge: [[0.2, 0xe2342c], [0.12, 0xf6f6f2], [0.96, 0x0a7d42]], band: [0.32, 1.28], ink: 0xffffff, board: 0x0a7d42, line: 0xe2342c, post: 0xf1f3ef, foot: 0x0a7d42, pump: [0xf3f5f1, 0x0a7d42], shirt: 0x1f8a4e },
  ngv: { name: 'NGV', edge: [[0.22, 0x86bf3a], [0.96, 0x2f93cf], [0.12, 0xf4f7f8]], band: [0.22, 1.18], ink: 0xffffff, board: 0x2f93cf, line: 0x86bf3a, post: 0xeef2f4, foot: 0x2f93cf, pump: [0xf1f5f7, 0x2f93cf], shirt: 0x3a8fc4 },
}
// what each is known by, in a few flat pieces of our own, as large as a ring of radius r round (x, y), on a board at z
const mirrored = (half) => [half[0], ...half.slice(1, -1).map(([u, v]) => [-u, v]), half.at(-1), ...half.slice(1, -1).reverse()]
const EMBLEM = {
  // a drop with a red heart
  ptt(g, x, y, z, r) {
    g.plate(x, y, z, r, 0.04, 0xf7f9fa, 16)
    const drop = (k, dy, t, color) => sheet(g, mirrored([[0, 1], [0.3, 0.5], [0.52, 0.05], [0.55, -0.3], [0.38, -0.62], [0, -0.78]]).map(([u, v]) => [x + u * k * r, y + (v * k + dy) * r]), z + 0.03, z + t, color)
    drop(0.86, 0, 0.06, 0x2a63b4)
    drop(0.56, -0.16, 0.08, 0x59b4e4)
    drop(0.3, -0.3, 0.1, 0xd92b2f)
  },
  // two leaves
  bcp(g, x, y, z, r) {
    g.plate(x, y, z, r, 0.04, 0xf7f9f5, 16)
    const leaf2 = (t, k, dx, dy, out, color) =>
      sheet(g, mirrored([[0, 0.95], [0.3, 0.55], [0.42, 0.05], [0.3, -0.5], [0, -0.95]]).map(([u, v]) => [x + (dx + (u * cos(t) - v * sin(t)) * k) * r, y + (dy + (u * sin(t) + v * cos(t)) * k) * r]), z + 0.03, z + out, color)
    leaf2(-0.7, 0.86, 0.06, 0.04, 0.06, 0x069b4c)
    leaf2(0.55, 0.5, -0.32, -0.2, 0.08, 0x9ccc3c)
  },
  // a shell with its ribs
  shell(g, x, y, z, r) {
    const fan = (k, t, color) => {
      const p = (list) => list.map(([u, v]) => [x + u * k * r, y + (v * k - 0.02) * r])
      sheet(g, p([[-0.36, -0.62], [0.36, -0.62], [0.97, -0.05], [0.96, 0.32], [0.74, 0.66], [0.4, 0.88], [0, 0.95], [-0.4, 0.88], [-0.74, 0.66], [-0.96, 0.32], [-0.97, -0.05]]), z, z + t, color)
      sheet(g, p([[-0.42, -0.92], [0.42, -0.92], [0.34, -0.55], [-0.34, -0.55]]), z, z + t, color)
    }
    fan(1, 0.05, 0xd8262c)
    fan(0.86, 0.08, 0xf9cf1f)
    for (let i = -2; i <= 2; i++) {
      const t = i * 0.36,
        [e, f] = [sin(t), cos(t)]
      sheet(g, [[-0.02, -0.5], [0.02, -0.5], [0.035, 0.62], [-0.035, 0.62]].map(([u, v]) => [x + (u * f + (v + 0.55) * e) * r, y + (-u * e + (v + 0.55) * f - 0.55) * r]), z + 0.07, z + 0.095, 0xd8262c)
    }
  },
  // a star
  caltex(g, x, y, z, r) {
    g.plate(x, y, z, r, 0.04, 0xf7f9f9, 16)
    const tip = (i, k) => [x + r * k * sin((i * PI) / 5), y + r * k * cos((i * PI) / 5), z + 0.06]
    for (let i = 0; i < 10; i++) g.tri([x, y, z + 0.1], tip(i + 1, i % 2 ? 0.86 : 0.34), tip(i, i % 2 ? 0.34 : 0.86), i % 2 ? 0xd8262c : 0xc01f27)
  },
}
// what the litre cost all over Thailand in the middle of December 2026 (README): [fuel, price, colour of its nozzle]
const PRICES = [['95', '38.19', 0xe8792a], ['91', '37.82', 0x2f9e4f], ['E20', '29.60', 0x9ab52c], ['ดีเซล', '38.64', 0x2f6fb8]]
// the panel with the prices, its upper edge at y, on a board at z
function prices(lit, ink, y, z, wide, row = 0.64) {
  const x = wide / 2
  block(lit, -x, x, y - row * 4 - 0.12, y, z, z + 0.04, 0x15181b)
  PRICES.forEach(([fuel, price, color], i) => {
    const y1 = y - 0.06 - row * i,
      chip = wide * 0.37
    block(lit, -x + 0.06, -x + chip, y1 - row + 0.05, y1 - 0.05, z + 0.04, z + 0.06, color)
    ink.words('bold', fuel, -x + 0.03 + chip / 2, y1 - row * 0.69, z + 0.075, row * (i < 3 ? 0.4 : 0.32), 0xffffff, { deep: 0, wide: chip - 0.16 })
    ink.words('bold', price, x - 0.08, y1 - row * 0.77, z + 0.06, row * 0.54, 0xffb03a, { deep: 0, side: 1, wide: wide - chip - 0.2 })
  })
}
// a pump on its island, x along it: two hoses with their nozzles on either side
function dispenser(g, x, [body, head], line) {
  block(g, x - 0.62, x + 0.62, 0.16, 0.36, -0.36, 0.36, 0x53585d)
  block(g, x - 0.56, x + 0.56, 0.36, 1.6, -0.29, 0.29, body)
  block(g, x - 0.62, x + 0.62, 1.6, 2.32, -0.34, 0.34, head)
  block(g, x - 0.62, x + 0.62, 2.32, 2.62, -0.36, 0.36, line)
  for (const s of [-1, 1]) {
    block(g, x - 0.44, x + 0.44, 1.72, 2.2, s * 0.34, s * 0.36, 0x1d2226)
    block(g, x - 0.36, x + 0.36, 1.98, 2.14, s * 0.36, s * 0.37, 0xb9c7a8)
    for (const q of [-1, 1]) {
      g.limb([[x + q * 0.22, 1.56, s * 0.32, 0.032], [x + q * 0.24, 0.62, s * 0.5, 0.032], [x + q * 0.4, 0.56, s * 0.52, 0.032], [x + q * 0.46, 1.12, s * 0.4, 0.032]], 0x202326, 3)
      g.box(x + q * 0.46, 1.26, s * 0.37, 0.1, 0.32, 0.16, PRICES[(q > 0 ? 1 : 0) + (s > 0 ? 2 : 0)][2])
    }
  }
}
Object.assign(AHEAD, { pumps: 0, totem: 5, mast: 5, store: 0 })
Object.assign(PLACES, {
  // The roof over the pumps. Its front looks to the street, the lanes under it run along the street (lanes: 'e') or away from it
  // (free: on which side the lane lies that nobody ever stops in, so that you can always drive through)
  pumps(g, ink, b, { brand, size: [W, D], lanes, islands, own, free }, { place, hull, lit, hold, spot, level }) {
    const c = FUEL[brand],
      T0 = 5.6, // how high it is from below
      [X, Z] = [W / 2, D / 2],
      [x, z, a, y, m] = place
    let up = T0
    for (const [h, color] of c.edge) block(lit, -X, X, up, (up += h), -Z, Z, color)
    block(lit, -X + 0.12, X - 0.12, T0 - 0.03, T0 + 0.1, -Z + 0.12, Z - 0.12, 0xf0f3f2)
    block(hull, -X + 0.3, X - 0.3, up - 0.1, up + 0.04, -Z + 0.3, Z - 0.3, 0xaeb4b4)
    lids.push({ x, z, c: cos(a), s: sin(a), hu: X * m, hw: Z * m, y: y + T0 * m })
    // the name on all four sides, what it is known by beside it where the traffic comes from
    const [y0, y1] = c.band,
      tall = /[\u0e00-\u0e7f]/.test(c.name) ? 0.5 : 0.56,
      high = (y1 - y0) * tall
    for (const [turn, out, wide] of [[0, Z, W], [PI, Z, W], [PI / 2, X, D], [-PI / 2, X, D]]) {
      const long = min(widthOf('bold', c.name, high), wide - 3.2),
        r = turn === PI || !EMBLEM[brand] ? 0 : (y1 - y0) * 0.43,
        from = -(long + (r ? 2 * r + 0.4 : 0)) / 2
      ink.at(0, 0, 0, 1, turn).words('bold', c.name, from + (r ? 2 * r + 0.4 : 0), T0 + y0 + (y1 - y0) * (tall < 0.55 ? 0.2 : 0.23), out + 0.02, high, c.ink, { deep: 0, side: -1, wide: long })
      if (r) EMBLEM[brand](lit.at(0, 0, 0, 1, turn), from + r, T0 + (y0 + y1) / 2, out, r)
    }
    ink.at()
    lit.at()
    rowOf(max(2, Math.round(W / 5.5)), -X + 2.2, X - 2.2, (u) => rowOf(max(2, Math.round(D / 5)), -Z + 2, Z - 2, (w) => b(u, T0 - 0.06, w, 0.8, 0.08, 0.8, 'lamp')))
    for (const q of [-0.25, 0.25]) {
      const [gx, gz] = spot(W > D ? q * W : 0, W > D ? 0 : q * D)
      lampGlows.push(gx, y + (T0 - 0.4) * m, gz)
    }
    // the islands: a kerb, the posts that carry the roof, the pumps between them, a steel hoop at each end
    let cars = 0
    const along = lanes === 'e',
      lane = ([u, v], side) => (along ? -v : u) + side * 2.36,
      way = free || (dice(own, islands.length, 30) < 0.5 ? -1 : 1),
      open = way * max(...islands.flatMap((q) => [-1, 1].map((side) => way * lane(q, side))))
    islands.forEach(([u, v, long = 5.5], i) => {
      const dy = level(u, -v),
        L = long / 2,
        two = long > 5,
        at = (p, q) => (along ? [u + p, -v + q] : [u + q, -v - p])
      g.at(u, dy, -v, 1, along ? 0 : PI / 2)
      block(g, -L, L, 0, 0.16, -0.6, 0.6, 0xc6c3ba)
      block(g, -L - 0.03, L + 0.03, 0, 0.1, -0.63, 0.63, c.foot)
      for (const p of two ? [-1.95, 1.95] : [-1.42, 1.42]) {
        block(g, p - 0.19, p + 0.19, 0.16, T0 - dy, -0.19, 0.19, c.post)
        block(g, p - 0.22, p + 0.22, 0.16, 1.35, -0.22, 0.22, c.foot)
      }
      for (const p of two ? [-0.74, 0.74] : [0]) dispenser(g, p, c.pump, c.line)
      for (const s of [-1, 1]) g.limb([[s * (L - 0.14), 0.16, -0.42, 0.05], [s * (L - 0.14), 1, -0.42, 0.05], [s * (L - 0.14), 1, 0.42, 0.05], [s * (L - 0.14), 0.16, 0.42, 0.05]], 0xf0c21c, 5)
      g.turned([[0.16, 0.1, 0.1], [0.72, 0.1, 0.1], [0.82, 0.03, 0.03]].map(([h, r]) => [h, r, r, two ? -2.32 : -1.78, 0.36]), 0xc9211f, 6)
      const [hu, hw] = along ? [L, 0.62] : [0.62, L]
      hold(u - hu, u + hu, -v - hw, -v + hw, 2.6)
      // somebody fills up here and there
      for (const side of [-1, 1]) {
        if (cars > 2 || Math.abs(lane([u, v], side) - open) < 1 || dice(own * 8 + i, side + 5, 31) > 0.6) continue
        cars++
        const [cx, cz] = spot(...at(0, side * 2.36))
        carBays.push({ x: cx, z: cz, h: a + (along ? 0 : PI / 2) + (dice(own * 8 + i, side + 5, 32) < 0.5 ? PI : 0) })
      }
      // and somebody who works there waits at its end
      if (i % 2 === 0) {
        const s = dice(own, i, 33) < 0.5 ? -1 : 1,
          [px, pz] = spot(...at(s * (L + 0.55), 0.3))
        attendants.push({ x: px, z: pz, h: a + dice(own, i, 34) * 6.28, shirt: c.shirt, id: 7000 + own * 16 + i })
      }
    })
    g.at()
  },
  // The tall sign at the street, to be read from both ways: its name, and what the litre costs
  totem(g, ink, b, { brand }, { lit, hold }) {
    const c = FUEL[brand],
      H = 7.4,
      w = 1.2,
      d = 0.27
    block(g, -w - 0.22, w + 0.22, 0, 0.42, -d - 0.22, d + 0.22, 0x98958d)
    block(lit, -w, w, 0.42, H, -d, d, c.board)
    block(lit, -w - 0.03, w + 0.03, H - 0.14, H + 0.04, -d - 0.03, d + 0.03, 0xf4f6f6)
    for (const turn of [0, PI]) {
      lit.at(0, 0, 0, 1, turn)
      ink.at(0, 0, 0, 1, turn)
      const mark = EMBLEM[brand]
      if (mark) mark(lit, 0, H - 1.22, d, 0.86)
      ink.words('bold', c.name, 0, mark ? H - 2.62 : H - 1.9, d + 0.02, mark ? 0.42 : 1.1, c.ink, { deep: 0, wide: 2 * w - 0.32 })
      prices(lit, ink, H - 3, d, 2 * w - 0.2)
      block(lit, -w, w, 1.06, 1.24, d, d + 0.02, c.line)
      block(lit, -w, w, 0.78, 0.96, d, d + 0.02, 0xf4f6f6)
    }
    lit.at()
    ink.at()
    hold(-w - 0.22, w + 0.22, -d - 0.22, d + 0.22, H)
  },
  // the same on two posts, high over whoever walks there
  mast(g, ink, b, { brand }, { hull, lit, hold }) {
    const c = FUEL[brand],
      shell = brand === 'shell',
      H = shell ? 9 : 8.2,
      w = shell ? 1.3 : 1.55,
      low = shell ? H - 2.6 : H - 1.9 // the lower edge of the board with the name
    for (const s of [-1, 1]) {
      block(hull, s * 0.95 - 0.1, s * 0.95 + 0.1, 0, low, -0.1, 0.1, 0xdfe2e1)
      block(g, s * 0.95 - 0.28, s * 0.95 + 0.28, 0, 0.3, -0.28, 0.28, 0x98958d)
      hold(s * 0.95 - 0.28, s * 0.95 + 0.28, -0.28, 0.28, H)
    }
    block(lit, -w, w, low, H, -0.24, 0.24, c.board)
    block(lit, -w - 0.03, w + 0.03, low - 0.16, low, -0.27, 0.27, c.line)
    if (shell) block(lit, -w, w, low - 0.72, low - 0.16, -0.24, 0.24, c.line)
    for (const turn of [0, PI]) {
      lit.at(0, 0, 0, 1, turn)
      ink.at(0, 0, 0, 1, turn)
      if (shell) {
        EMBLEM.shell(lit, 0, low + 1.3, 0.24, 1.12)
        ink.words('bold', c.name, 0, low - 0.6, 0.26, 0.34, c.ink, { deep: 0, wide: 2.2 })
      } else if (EMBLEM[brand]) {
        EMBLEM[brand](lit, 0, low + 1.24, 0.24, 0.56)
        ink.words('bold', c.name, 0, low + 0.18, 0.26, 0.38, c.ink, { deep: 0, wide: 2.8 })
      } else {
        ink.words('bold', c.name, 0, low + 0.72, 0.26, 0.86, c.ink, { deep: 0, wide: 2.8 })
        ink.words('bold', 'ก๊าซธรรมชาติ', 0, low + 0.22, 0.26, 0.24, c.ink, { deep: 0, wide: 2.8 })
      }
      if (brand !== 'ngv') prices(lit, ink, shell ? low - 0.8 : low - 0.24, 0.12, 2.3, 0.56)
    }
    lit.at()
    ink.at()
    if (brand !== 'ngv') block(lit, -1.15, 1.15, (shell ? low - 0.8 : low - 0.24) - 2.36, shell ? low - 0.8 : low - 0.24, -0.12, 0.12, 0x2a2e32)
  },
  // A wholesale store, or a shopping village: its name on a coloured band along the edge of the roof, and over the doors a
  // porch, if it has one, with the trolleys under it
  store(g, ink, b, { on, high: H, band, face, porch, text }, { hull, big, hold, spot }) {
    const W = min(on - 1, 60) / 2,
      y1 = H + 0.6,
      y0 = max(H - 3.6, 4.6),
      pale = 0xf1f3f1
    // (no trees before it)
    rowOf(Math.ceil(W / 5) + 1, -W, W, (x) => [6, 16].forEach((z) => lots.push([...spot(x, z), 0.3])))
    block(hull, -W, W, y0, y1, 0, 0.5, band)
    block(hull, -W, W, y0 - 0.24, y0, 0, 0.56, pale)
    // (both names side by side if there is room for them, else one under the other)
    const h = (y1 - y0) * 0.44,
      long = text.map((t, i) => widthOf('heavy', t, h * (i ? 0.86 : 1))),
      whole = long.reduce((p, q) => p + q, 0) + (text.length - 1) * h
    if (whole < 2 * W - 3) {
      let x = -whole / 2
      text.forEach((t, i) => {
        big.words('heavy', t, x, y0 + (y1 - y0) * 0.24, 0.5, h * (i ? 0.86 : 1), face, { deep: 0.12, side: -1 })
        x += long[i] + h
      })
    } else title(big, 'heavy', text, 0, y0 + 0.1, y1 - 0.1, 0.5, 2 * W - 1.4, face, { most: h, deep: 0.1 })
    if (!porch) return
    const p = porch / 2,
      glass = porch * 0.62
    block(hull, -p, p, 4, 4.4, 0, 5.2, pale)
    block(hull, -p - 0.08, p + 0.08, 4.04, 4.36, 5.1, 5.28, band)
    rowOf(max(2, Math.round(porch / 6)), -p + 0.5, p - 0.5, (x) => {
      g.limb([[x, 0, 4.7, 0.18], [x, 4, 4.7, 0.18]], 0xb9bfc3, 8)
      hold(x - 0.25, x + 0.25, 4.45, 4.95, 4)
    })
    b(0, 1.9, 0.12, glass, 3.8, 0.24, 'glass')
    rowOf(Math.round(glass / 2) + 1, -glass / 2, glass / 2, (x) => block(g, x - 0.05, x + 0.05, 0, 3.8, 0.24, 0.34, 0xe4e7e6))
    // trolleys, pushed into each other
    for (const s of [-1, 1])
      for (let i = 0; i < 7; i++) {
        const x = s * (p - 2.6 + 0.32 * i - 0.9)
        block(g, x - 0.42, x + 0.42, 0.62, 1.12, 1.1, 1.72, i % 7 === 3 ? band : 0xb4babd)
        if (i % 3 === 0) block(g, x - 0.36, x + 0.36, 0.1, 0.2, 1.15, 1.67, 0x6d7276)
      }
  },
})
stations.forEach(({ brand, roofs, sign }, own) => {
  for (const r of roofs) staged.push({ kind: 'pumps', brand, own, ...r })
  staged.push({ brand, ...sign })
})
// ---- cars in the bays of a car park that has g.cars of them taken (its first side runs along the bays: surface.js) ----
function fillLots() {
  ;(town.grounds || []).forEach((g, own) => {
    if (!g.cars) return
    const [[x0, z0], [x1, z1]] = g.points,
      l = hypot(x1 - x0, z1 - z0),
      [ux, uz] = [(x1 - x0) / l, (z1 - z0) / l],
      at = (u, w) => [x0 + ux * u - uz * w, z0 + uz * u + ux * w],
      far = max(...g.points.map(([x, z]) => (z - z0) * ux - (x - x0) * uz)),
      ends = g.points.map(([x, z]) => (x - x0) * ux + (z - z0) * uz)
    for (let row = 0; row * 0.58 < far; row++)
      for (const [side, w] of [0.092, 0.27].entries())
        for (let k = Math.floor(min(...ends) / 0.09); k * 0.09 < max(...ends); k++) {
          const u = (k + 0.5) * 0.09 + 0.0018,
            v = row * 0.58 + w + (g.first || 0)
          if (dice(own * 64 + row * 2 + side, k + 900, 35) > g.cars || ![[-0.05, -0.1], [0.05, -0.1], [0.05, 0.1], [-0.05, 0.1]].every(([p, q]) => insidePoly(g.points, ...at(u + p, v + q)))) continue
          const [x, z] = at(u, v)
          carBays.push({ x, z, h: atan2(-ux, -uz) + (dice(own * 64 + row * 2 + side, k + 900, 36) < 0.7 ? 0 : PI) })
        }
  })
}
