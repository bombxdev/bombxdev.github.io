// ---- what sticks out of the fronts, seen from the street ----
// On the walls themselves the shops of the map have their fronts and the colours of their boards (facade.js). Here the boards
// get their depth, with the names on them (signs.js); over the pavement go awnings and, before many a shop, a second sign for
// those who come along the street. All that in one mesh with the walls' own material. Along one side of the streets go the
// concrete poles with their wires. Only the driver sees any of this; it is put together once, before the town is packed
// (pack.js)
const hung = {
  v: 0,
  f: 0,
  start(n = 1 << 17) {
    Object.assign(this, { v: 0, f: 0, pos: new Float32Array(n * 3), col: new Uint8Array(n * 3), wl: new Uint16Array(n * 2), wt: new Uint8Array(n * 4), idx: new Uint32Array(n * 4) })
  },
  more(key) {
    const old = this[key]
    this[key] = new old.constructor(old.length * 2)
    this[key].set(old)
  },
  // a corner: where it is, and which spot of which layer it shows
  dot(x, y, z, s, t, layer, c) {
    return this.put(x, y, z, clamp(s, 0, 1), t, HUNG, layer, 0, 1, c.r * 255, c.g * 255, c.b * 255)
  },
  // the same as the walls themselves have it (`raise` in facade.js): bays along and storeys up, the ranges at street level and
  // above (or HUNG or PLAIN and a layer), the building's own number, and how many floors it has (or how light it is there)
  put(x, y, z, u, s, wear, layer, own, floors, r, g, b) {
    const v = this.v++
    if ((v + 1) * 2 > this.wl.length) for (const key of ['pos', 'col', 'wl', 'wt']) this.more(key)
    this.pos[v * 3] = x
    this.pos[v * 3 + 1] = y
    this.pos[v * 3 + 2] = z
    this.col[v * 3] = r
    this.col[v * 3 + 1] = g
    this.col[v * 3 + 2] = b
    this.wl[v * 2] = u * 256
    this.wl[v * 2 + 1] = max(0, 1 + s) * 256
    this.wt[v * 4] = wear
    this.wt[v * 4 + 1] = layer
    this.wt[v * 4 + 2] = own
    this.wt[v * 4 + 3] = floors
    return v
  },
  // four corners in a ring
  quad(a, b, c, d) {
    if (this.f + 6 > this.idx.length) this.more('idx')
    this.idx.set([a, b, c, a, c, d], this.f)
    this.f += 6
  },
}
// the lines overhead: { x, y, z } from pole to pole
const wires = { pos: [], run: [], thick: [], idx: [] }
function wire(x0, y0, z0, x1, y1, z1, sag, thick, steps = 6) {
  const dx = x1 - x0,
    dz = z1 - z0,
    l = hypot(dx, dz) || 1
  for (let i = 0; i <= steps; i++) {
    const t = i / steps,
      slope = (y1 - y0 - 4 * sag * (1 - 2 * t)) / l,
      k = 127 / hypot(1, slope),
      v = wires.pos.length / 3
    for (const side of [-127, 127]) {
      wires.pos.push(x0 + dx * t, y0 + (y1 - y0) * t - 4 * sag * t * (1 - t), z0 + dz * t)
      wires.run.push((dx / l) * k, slope * k, (dz / l) * k, side)
      wires.thick.push(thick)
    }
    if (i) wires.idx.push(v - 2, v - 1, v, v - 1, v + 1, v)
  }
}

// how colourful a colour is, from 0 to 1
const vivid = (c) => {
  const v = [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16))
  return (max(...v) - min(...v)) / 255
}
// the cloth of an awning: that of the board or of its letters, whichever has more colour; else one of those one sees everywhere
const CLOTHS = ['#1f6b50', '#2a5f9f', '#8e2a22', '#b5672a', '#4a5a5f', '#7a7f7c', '#2f7f86'],
  clothOf = ([back, ink], die) => (vivid(back) > 0.4 ? back : vivid(ink) > 0.45 ? ink : CLOTHS[Math.floor(die * CLOTHS.length)])

dressing.push(() => {
  hung.start()
  for (const key of Object.keys(wires)) wires[key] = []
  // the lines the lanterns hang from (goods.js hangs them up)
  for (const r of bazaar.strings) {
    const { ends, sag } = bazaar.rope(r)
    wire(...ends[0], ...ends[1], sag, 0.0007, 8)
  }
  // a wall in its own measures: s bays along (as they are counted on the wall), y storeys up, o units out of it
  const at = (f, s, y, o) => {
    const u = (f.l * (s - f.ua)) / (f.ub - f.ua)
    return [f.x + f.ux * u + f.nx * o, f.y + y * f.storey, f.z + f.uz * u + f.nz * o]
  }
  const corner = (f, s, y, o, tx, ty, layer, c) => {
    const p = at(f, s, y, o)
    return hung.dot(p[0], p[1], p[2], tx, ty, layer, c)
  }
  // a box whose front shows what its four corners say, and its edges the rim of that. make(s, y, o, tx, ty): a corner
  const box_ = (make, a, b, y0, y1, o0, o1, [s0, s1, t0, t1]) => {
    const [p, w] = [o1, o0].map((q) => [make(a, y0, q, s0, t0), make(b, y0, q, s1, t0), make(b, y1, q, s1, t1), make(a, y1, q, s0, t1)])
    hung.quad(p[0], p[1], p[2], p[3])
    for (let i = 0; i < 4; i++) hung.quad(p[i], p[(i + 1) % 4], w[(i + 1) % 4], w[i])
    return w
  }
  const slab = (f, a, b, y0, y1, o, layer, [s0, s1, t0, t1], c) => box_((s, y, q, tx, ty) => corner(f, s, y, q, tx, ty, layer, c), a, b, y0, y1, 0, o, [s0, s1, t0, t1])
  // what is deep enough to stand on, for whoever climbs (solids.js): from a to b along the front, joined to the one before
  // it if they are in line
  const shelves = []
  const shelf = (f, a, b, y0, y1, out, drop = 0) => {
    const last = shelves.findLast((q) => q.y1 === y1 && q.out === out && Math.abs(q.b - a) < 0.03)
    last ? (last.b = b) : shelves.push({ a, b, y0, y1, out, drop })
  }
  const settle = (f) => {
    for (const { a, b, y0, y1, out, drop } of shelves) {
      const p = at(f, (a + b) / 2, y0, out / 2)
      solids.box(p[0], p[2], atan2(f.nx, f.nz), (Math.abs(b - a) * f.l) / Math.abs(f.ub - f.ua) / 2, out / 2, p[1], f.y + y1 * f.storey, { fall: drop * f.storey })
    }
    shelves.length = 0
  }
  // a cloth on a frame: down from the wall, over an edge, and a hem
  const awning = (f, a, b, y, drop, out, hem, layer, [s0, s1, t0, t1], c, ends) => {
    const fold = t0 + (t1 - t0) * 0.25,
      top = [corner(f, a, y, 0.0008, s0, t1, layer, c), corner(f, b, y, 0.0008, s1, t1, layer, c)],
      mid = [corner(f, a, y - drop, out, s0, fold, layer, c), corner(f, b, y - drop, out, s1, fold, layer, c)],
      low = [corner(f, a, y - drop - hem, out, s0, t0, layer, c), corner(f, b, y - drop - hem, out, s1, t0, layer, c)]
    shelf(f, a, b, y - drop - hem, y, out, drop)
    hung.quad(top[0], top[1], mid[1], mid[0])
    hung.quad(mid[0], mid[1], low[1], low[0])
    for (const i of [0, 1]) {
      if (!ends[i]) continue
      const s = i ? b : a,
        foot = corner(f, s, y - drop, 0.0008, i ? s1 : s0, fold, layer, c)
      hung.quad(top[i], mid[i], foot, foot)
    }
  }
  const STEEL = new T.Color(0x9a9d9b),
    RAIL = new T.Color(0x2c2f31),
    tone = new T.Color(),
    ink = new T.Color()
  // (y0 to y1: is there something of a name sign on the wall between these floors? out: or of a traffic sign, up to so far
  // before it)
  const covered = (f, a, b, y0, y1, out = 0) => {
    const list = (f.signs ||= signsBy(f.x, f.z, f.x + f.ux * f.l, f.z + f.uz * f.l, 0.1))
    if (!list.length) return false
    const n = out ? Math.ceil((b - a) * 5) : 2
    for (let i = 0; i <= n; i++)
      for (const o of out ? [0.006, 0.016, 0.026, 0.036] : [0.006]) {
        if (o > out + 0.006) break
        const p = at(f, mix(a, b, 0.1 + (0.8 * i) / n), y0, o)
        if (atSign(list, p[0], p[2], 0.002, p[1], p[1] + (y1 - y0) * f.storey)) return true
      }
    return false
  }
  // is it lit in the evening? Those that are open late are, of the others every second one
  const LATE = new Set(['seven', 'mini', 'hotel', 'bar', 'karaoke', 'drug', 'massage', 'tea', 'cafe', 'bank']),
    glowOf = (shop) => (LATE.has(shop.kind) || shop.brand ? 0.95 : [0.15, 0.5, 0.85, 0.3][Math.floor(((shop.die * 97) % 1) * 4)])
  // the board of a shop: a box on the wall, or on the edge of the eaves
  const board = (f, { a, b, shop }) => {
    const [y0, belt] = f.board,
      y1 = mix(y0, belt, shop.high),
      deep = 0.0028 + 0.0052 * ((shop.die * 17) % 1),
      o = f.eaves ? f.eaves + 0.001 : 0
    if (covered(f, a, b, y0, y1)) return
    const [back, letters] = shop.paint,
      k = Math.floor(shop.die * 3)
    tone.set(back)
    ink.set(letters)
    const rim = [ink.r * 255, ink.g * 255, ink.b * 255, tone.r * 255, tone.g * 255, tone.b * 255],
      make = (s, y, q, tx, ty) => hung.put(...at(f, s, y, q), tx, ty, BOARD, ...rim),
      // (a front that runs round a corner has its name on the longer side only)
      named = (b - a) * 2 > shop.b - shop.a - 0.01
    const w = box_(make, a + 0.012, b - 0.012, y0, y1, o, o + deep, named ? [a - shop.a, b - shop.a, (k + 0.03) / 3, (k + 0.97) / 3] : [0.1, 0.9, 0.03, 0.09])
    if (o) hung.quad(w[0], w[1], w[2], w[3])
    if (!named) return
    const [x, y, z] = at(f, (a + b) / 2, (y0 + y1) / 2, o + deep + 0.0004)
    addFace({ x, y, z, nx: f.nx, nz: f.nz, w: ((b - a - 0.03) * f.l) / Math.abs(f.ub - f.ua), h: (y1 - y0) * f.storey * 0.985, key: shop, shop, draw: drawBoard, tones: boardTones(shop), glow: glowOf(shop) })
  }
  // A second sign that stands out over the pavement, for those who come along the street: at one end of the front, above the
  // awning and clear of the one next door
  const beside = (f, { a, b, shop }, taken) => {
    const { trade } = shop,
      floors = f.floors,
      [d0, d1, d2] = [(shop.die * 53) % 1, (shop.die * 29) % 1, (shop.die * 37) % 1]
    if (f.eaves || floors < 2 || d0 > trade.side) return
    const tall = floors > 2 && (trade.tall ? d1 < 0.85 : d1 < 0.16 + (shop.han ? 0.4 : 0)),
      flat = !tall && d1 > 0.62,
      wide = tall ? 0.0175 + 0.003 * d2 : flat ? 0.028 + 0.004 * d2 : 0.022 + 0.004 * d2,
      high = tall ? min(f.storey * (floors - 1.45), 0.062 + 0.05 * d2 + (trade.tall ? 0.04 : 0)) : flat ? wide / (2 + 0.5 * d2) : wide / (0.95 + 0.3 * d2),
      y0 = max(f.board[1] + 0.07, 1.26) + (tall ? 0.05 : 0.12 * d2),
      y1 = y0 + high / f.storey,
      s = (d2 < 0.5 ? [a + 0.03, b - 0.03] : [b - 0.03, a + 0.03]).find((s) => !taken.some((q) => Math.abs(q.s - s) < 0.9 && y0 < q.y1 + 0.1 && y1 > q.y0 - 0.1))
    if (s === undefined || y1 > floors - 0.05 || covered(f, s - 0.12, s + 0.12, y0, y1, 0.036)) return
    taken.push({ s, y0, y1 })
    const from = 0.0034,
      half = (0.0018 * Math.abs(f.ub - f.ua)) / f.l,
      [back, letters] = boardTones(shop),
      rim = [letters.r * 255, letters.g * 255, letters.b * 255, back.r * 255, back.g * 255, back.b * 255],
      k = Math.floor(shop.die * 3),
      // (its two large sides look along the street)
      make = (y, q, i, tx, ty) => hung.put(...at(f, s + half * i, y, q), tx, ty, BOARD, ...rim)
    for (const i of [-1, 1]) {
      const t = tall ? [0.03, 0.09] : [(k + 0.03) / 3, (k + 0.97) / 3],
        c = [make(y0, from, i, 0, t[0]), make(y0, from + wide, i, 1, t[0]), make(y1, from + wide, i, 1, t[1]), make(y1, from, i, 0, t[1])]
      i > 0 ? hung.quad(c[3], c[2], c[1], c[0]) : hung.quad(c[0], c[1], c[2], c[3])
      hung.quad(c[0], c[3], c[2], c[1])
      const way = i * Math.sign(f.ub - f.ua),
        [x, y, z] = at(f, s + half * i, (y0 + y1) / 2, from + wide / 2)
      addFace({ x: x + f.ux * way * 0.0004, y, z: z + f.uz * way * 0.0004, nx: f.ux * way, nz: f.uz * way, w: wide * 0.985, h: high * 0.985, key: (shop.beside ||= { shop }), shop, draw: drawSide, tones: boardTones(shop), glow: glowOf(shop), turned: tall })
    }
    // its edges, and the two arms that hold it
    const e = [[y0, from], [y0, from + wide], [y1, from + wide], [y1, from]].map(([y, q]) => [-1, 1].map((i) => make(y, q, i, 0.5, 0.05)))
    e.forEach((p, i) => {
      const n = e[(i + 1) % 4]
      hung.quad(p[0], p[1], n[1], n[0])
      hung.quad(p[0], n[0], n[1], p[1])
    })
    for (const y of [y0 + (y1 - y0) * 0.12, y1 - (y1 - y0) * 0.12]) {
      const arm = [[-0.02, 0], [0.02, 0], [0.02, from], [-0.02, from]].map(([u, q]) => corner(f, s, y + u * 0.5, q, 0.4, 0.1, LAYER.canopy, RAIL))
      hung.quad(...arm)
      hung.quad(arm[3], arm[2], arm[1], arm[0])
    }
  }

  const upper = RANGE.upper,
    worn = RANGE.worn
  let hangs = 0
  for (const f of shopFronts) {
    const { own, kind, floors, foot } = f,
      lo = min(f.ua, f.ub),
      hi = max(f.ua, f.ub),
      has = (pair, k) => k >= lo - 0.02 && k + 1 <= hi + 0.02 && k >> 1 === pair
    // ---- the shops of the map
    const beside_ = []
    for (const q of f.shops) {
      const { a, b, shop } = q
      hangs++
      board(f, q)
      beside(f, q, beside_)
      // its awning, of cloth in its own colours or of tin; none before glass from pillar to pillar, nor where a traffic sign is
      if (!shop.trade.cloth || f.eaves || covered(f, a, b, foot - 0.2, foot, 0.036)) continue
      const die = (shop.die * 7) % 1,
        cloth = die < shop.trade.cloth
      if (!cloth && (shop.die * 23) % 1 > 0.4) continue
      if (cloth) tone.set(clothOf(shop.paint, (shop.die * 41) % 1)).multiplyScalar(0.92)
      const k_ = Math.floor(((shop.die * 31) % 1) ** 1.6 * 3)
      for (let k = Math.floor(a + 0.001); k < b - 0.001; k++) {
        const [s, e] = [max(k, a), min(k + 1, b)],
          ends = [s <= a + 0.001, e >= b - 0.001]
        if (cloth) awning(f, s, e, foot - 0.005, 0.1, 0.036, 0.06, LAYER.cloth, [s - k, e - k, (k_ + 0.02) / 3, (k_ + 0.98) / 3], tone, ends)
        else awning(f, s, e, foot - 0.015, 0.055, 0.04, 0.02, LAYER.tin, [s - k, e - k, 0.02, 0.98], STEEL, ends)
      }
    }
    if (kind > 1) {
      settle(f)
      continue
    }
    // ---- the rest of the row, bay by bay: nobody knows what is there, so there is no sign
    for (let k = Math.floor(lo + 0.02); k < hi - 0.02; k++) {
      const a = max(k, lo),
        b = min(k + 1, hi)
      if (b - a < 0.6 || covered(f, a, b, 0.05, 1.25)) continue
      const pair = k >> 1,
        shop = f.shops.find((q) => k + 0.5 > q.a && k + 0.5 < q.b)
      // the paint of this pair of bays (as the wall has it)
      const hue = Math.floor(dice(pair, own, SHOP.paint) * PAINTS.length * 1.8)
      tone.copy(f.wall)
      if (hue < PAINTS.length) tone.lerp(ink.set(PAINTS[hue]), 0.8)
      if (!shop) {
        const die = dice(pair, own, SHOP.awning),
          free = (q) => has(pair, q) && !f.shops.some((s) => q + 0.5 > s.a && q + 0.5 < s.b),
          ends = [!free(k - 1), !free(k + 1)]
        if (die < 0.62 && !covered(f, max(pair * 2, lo), min(pair * 2 + 2, hi), foot - 0.2, foot, 0.036)) {
          if (die < 0.24) {
            // an old awning, its colours washed out
            const c = ink.set(CLOTHS[Math.floor(dice(pair, own, SHOP.cloth) * CLOTHS.length)]).lerp(STEEL, 0.35)
            awning(f, a, b, foot - 0.005, 0.1, 0.034, 0.06, LAYER.cloth, [a - k, b - k, 0.02 / 3, 0.98 / 3], c, ends)
          } else awning(f, a, b, foot - 0.015, 0.055, 0.04, 0.02, LAYER.tin, [a - k, b - k, 0.02, 0.98], STEEL, ends) // a sheet of metal on brackets
        }
      }
      if (kind) continue
      // the floors above, on the streets only: balconies (the air conditioners: yards.js)
      for (let s = 1; s < floors; s++) {
        const pick = dice(dice(0, own, SHOP.alike) < 0.6 ? 0 : pair, own, SHOP.window),
          spoilt = !f.old && dice(k, own, 16 + s) < 0.17,
          layer = f.old ? -1 : spoilt ? worn[0] + Math.floor(dice(k, own, 70 + s) * worn[1]) : upper[0] + Math.floor(pick * upper[1])
        if (covered(f, a, b, s, s + 0.95, layer === LAYER.balcony ? 0.02 : 0)) continue
        if (layer === LAYER.balcony && (s > 1 || !shop)) {
          // a floor that juts out, and a steel railing one can see through
          slab(f, a + 0.01, b - 0.01, s - 0.02, s + 0.035, 0.02, LAYER.canopy, [0, 1, 0.1, 0.2], tone)
          shelf(f, a + 0.01, b - 0.01, s - 0.02, s + 0.035, 0.02)
          slab(f, a + 0.01, b - 0.01, s + 0.285, s + 0.3, 0.0205, LAYER.canopy, [0.4, 0.5, 0.1, 0.2], RAIL)
          for (let i = 0; i <= 6; i++) {
            const m = mix(a + 0.02, b - 0.02, i / 6)
            hung.quad(...[[m - 0.005, 0.03], [m + 0.005, 0.03], [m + 0.005, 0.29], [m - 0.005, 0.29]].map(([u, y]) => corner(f, u, s + y, 0.02, 0.4, 0.1, LAYER.canopy, RAIL)))
          }
        }
      }
    }
    settle(f)
  }
  if (window.tinyTownStats) Object.assign(window.tinyTownStats, { boards: hangs })
})

// ---- concrete poles: cross arms, insulators, a transformer now and then, and the wires from one to the next ----
dressing.push(() => {
  const TOP = 0.236,
    GREY = 0x8d8f8c,
    BROWN = 0x6b3b2a,
    line = new Map() // the poles of a street, in the order they stand
  for (const p of lampSpots) {
    if (!p.pole) continue
    if (!line.has(p.ri)) line.set(p.ri, [])
    line.get(p.ri).push(p)
  }
  for (const list of line.values()) {
    list.sort((p, q) => p.m - q.m)
    list.forEach((p, i) => {
      const b = frame(p.x, p.z, p.a, p.y)
      for (const [y, l] of [[TOP - 0.006, 0.05], [TOP - 0.03, 0.036]]) {
        b(0.0035, y, 0, 0.0026, 0.003, l, GREY)
        for (const w of [-0.45, 0.45, ...(l > 0.04 ? [0.12] : [])]) b(0.0035, y + 0.0032, w * l, 0.0022, 0.0042, 0.0022, BROWN, disc)
      }
      // the box where the cables split up
      if (i % 3 === 1) b(0.005, 0.162, 0, 0.005, 0.013, 0.008, 0x3a3d3f)
      if (i % 9 === 4) {
        b(0.0085, 0.188, 0, 0.012, 0.021, 0.012, 0x8a938f, disc)
        b(0.0045, 0.178, 0, 0.007, 0.003, 0.014, GREY)
        for (const w of [-1, 1]) b(0.0085, 0.201, w * 0.0035, 0.0018, 0.006, 0.0018, BROWN, disc)
      }
      const q = list[i + 1]
      if (!q || q.m - p.m > 2.5 || hypot(q.x - p.x, q.z - p.z) > 2.5 || overBridge(p, q) || throughBank(p, q) || throughSign(p, q)) return
      const go = (y, w, sag, thick) => {
        const s0 = sin(p.a) * w, c0 = cos(p.a) * w, s1 = sin(q.a) * w, c1 = cos(q.a) * w
        wire(p.x + s0, p.y + y, p.z + c0, q.x + s1, q.y + y, q.z + c1, sag * hypot(q.x - p.x, q.z - p.z), thick)
      }
      for (const w of [-0.0225, 0.006, 0.0225]) go(TOP + 0.0005, w, 0.007, 0.00016)
      for (const w of [-0.016, 0.016]) go(TOP - 0.0235, w, 0.01, 0.00016)
      go(0.172, 0.004, 0.014, 0.0004)
      go(0.166, 0.005, 0.02, 0.0006)
      if (i % 2) go(0.162, 0.003, 0.03, 0.00025)
    })
  }
  for (const c of cables) c.hang(wire)
})
// would the wires run through a gate or a canopy?
function throughSign(p, q) {
  for (let i = 0; i <= 12; i++) if (bySign(mix(p.x, q.x, i / 12), mix(p.z, q.z, i / 12), 0.004, { y0: p.y + 0.14, y1: p.y + 0.24 })) return true
  return false
}
// is there a bridge between two poles?
function overBridge(p, q) {
  const deck = deckOf.get(p.ri)
  if (!deck) return false
  for (let i = 0; i <= 8; i++) if (deck.up(mix(p.m, q.m, i / 8)) > 0.01) return true
  return false
}
// a line keeps at least half a dot's width and fades instead of getting thinner, so that it neither breaks up nor
// flickers as you drive under it. Right before the camera it is left out: nothing may hang in front of the road
function wireMaterial() {
  const m = new T.MeshBasicMaterial({ color: 0x17191b, transparent: true, depthWrite: false, side: T.DoubleSide, forceSinglePass: true })
  m.uniforms = { uDot: { value: 0.002 } }
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, m.uniforms)
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 run;\nattribute float thick;\nuniform float uDot;\nvarying float vInk;').replace(
      '#include <project_vertex>',
      `vec4 mvPosition = modelViewMatrix * vec4(transformed, 1.0);
      vec3 across = cross(normalize((modelViewMatrix * vec4(run.xyz, 0.0)).xyz), normalize(mvPosition.xyz));
      float dotSize = max(-mvPosition.z, 0.01) * uDot / projectionMatrix[1][1], wide = max(thick, dotSize * 0.75);
      vInk = clamp(thick / wide, 0.0, 1.0) * smoothstep(0.12, 0.42, length(mvPosition.xyz));
      mvPosition.xyz += across / max(length(across), 0.001) * sign(run.w) * wide;
      gl_Position = projectionMatrix * mvPosition;`,
    )
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vInk;').replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.a *= vInk * 0.92;')
  }
  m.customProgramCacheKey = () => 'wires'
  return m
}
// ---- a low railing along the walled canals, wherever a street runs beside them ----
dressing.push(() => {
  const STEP = 0.16,
    TALL = 0.026,
    GREY = 0xbcb7ab
  rivers.forEach((river, ri) => {
    if (!walled(ri)) return
    const half = riverW(ri)[0] / 2 - 0.022,
      open = openings(ri)
    for (const side of [-1, 1]) {
      let last = null
      for (let n = 0.04; n < river.length; n += STEP) {
        // on the wall itself, or on the edge of the pavement that reaches out over it
        let off = half,
          [x, z, a] = river.at(n, side * off)
        while (off > 0.05 && onRoad(x, z)) [x, z] = river.at(n, side * (off -= 0.012))
        if (off <= 0.05 || open.some(([p, q]) => n > p - 0.03 && n < q + 0.03) || !nearStreet(x, z, 0.35) || deckAt(x, z) || buildingAt(x, z) || near(x, z, tracks, 0.05) || noGround(x, z) || stakeNear(x, z, 0.004)) {
          last = null
          continue
        }
        if (off < half) [x, z] = river.at(n, side * (off + 0.008))
        const y = max(0, floorAt(x, z))
        // (the bars run on from the last post to this one)
        if (last && Math.abs(last.off - off) < 0.05) fences.at(-1).q = [x, y, z]
        fences.push({ p: [x, y, z], q: null, tall: TALL, thick: 0.0042, color: GREY })
        last = { off }
      }
    }
  })
})
