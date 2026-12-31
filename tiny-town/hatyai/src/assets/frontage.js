// ---- what sticks out of the fronts, seen from the street ----
// On the walls themselves sign boards, awnings and air conditioners are painted flat (facade.js). Here they get their
// depth, at the same places by the same throws of the dice, in one mesh with the walls' own material. Shops whose names
// OpenStreetMap knows get a board with that name. Along one side of the streets go the concrete poles with their wires.
// Only the driver sees any of this; it is put together once, before the town is packed (pack.js)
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

// ---- the boards of real shops ----
// [board, letters] by kind of shop, and for those everybody knows by their colours
const BOARD_PAINT = {
  food: [['#f2c22e', '#a81c17'], ['#c22a22', '#fff0c0'], ['#f7f1e1', '#a81c17'], ['#14704a', '#fff0c0'], ['#e8732a', '#ffffff']],
  cafe: [['#4a3226', '#f3e3c3'], ['#2f5d46', '#f7f4ec'], ['#f3eee2', '#4a3226']],
  hotel: [['#1f3f6b', '#ffffff'], ['#6b1f2a', '#ffe9b8'], ['#f7f4ec', '#7a5a1e'], ['#14504a', '#f6e7b4']],
  gold: [['#a81c17', '#ffd34d']],
  seven: [['#f7f7f3', '#0b6b43']],
  bank: [['#1d3f7a', '#ffffff']],
  mini: [['#f7f7f3', '#0d8a86'], ['#f7f7f3', '#c22a22']],
  store: [['#c22a22', '#ffffff'], ['#1d56a5', '#ffffff'], ['#f7f7f3', '#1d56a5']],
  drug: [['#fbfaf5', '#14704a'], ['#14704a', '#ffffff']],
  clinic: [['#f4f2ea', '#1f3f8f'], ['#2f8fc0', '#ffffff']],
  tour: [['#0f6b8f', '#ffffff'], ['#f7f4ec', '#0f4f8f']],
  motor: [['#f7f4ec', '#c22a22'], ['#c22a22', '#ffffff']],
  phone: [['#e8732a', '#ffffff'], ['#1d56a5', '#ffffff']],
  beauty: [['#d95a8a', '#ffffff'], ['#6b2f5e', '#ffe9b8']],
  home: [['#1d56a5', '#ffd34d'], ['#f2c22e', '#1f3f8f']],
  post: [['#c22a22', '#ffffff']],
  shop: [['#2b2e33', '#f0e6cc'], ['#1d56a5', '#ffffff'], ['#ffffff', '#c22a22'], ['#0f6b5f', '#ffffff']],
}
const KNOWN_PAINT = [
  ['กรุงไทย', '#0f9fd8', '#ffffff'], ['กสิกร', '#0f8a43', '#ffffff'], ['ไทยพาณิชย์', '#4b2a7b', '#ffffff'], ['กรุงศรี', '#f6c81e', '#4a3a2c'],
  ['ธนาคารกรุงเทพ', '#1b3f94', '#ffffff'], ['ทหารไทย', '#1a63b0', '#ffffff'],
  ['ทีเอ็มบีธนชาต', '#1c3f94', '#ffffff'], ['เกียรตินาคินภัทร', '#5b4a9e', '#ffffff'], ['ทิสโก้', '#1f55a5', '#ffffff'], ['ธ.ก.ส.', '#0f6b3a', '#f6dc7a'],
  ['อาคารสงเคราะห์', '#ec7a1c', '#ffffff'], ['ซีไอเอ็มบี', '#a31b27', '#ffffff'], ['ไอซีบีซี', '#c21f2b', '#ffffff'], ['ธนชาต', '#ef7a1f', '#ffffff'], ['ออมสิน', '#e2207f', '#ffffff'],
  ['อิสลาม', '#13693c', '#ffffff'], ['ยูโอบี', '#17366f', '#ffffff'], ['บิ๊กซี', '#f7f7f3', '#3f8f2f'], ['โลตัส', '#f7f7f3', '#0d8a86'],
  ['แม็คโคร', '#c22a22', '#ffffff'], ['ท็อปส์', '#f7f7f3', '#c8202a'], ['อเมซอน', '#25523f', '#ffffff'], ['สตาร์บัคส์', '#155c43', '#ffffff'],
  ['แมคโดนัลด์', '#bf2219', '#ffc72c'], ['เค เอฟ ซี', '#c1121f', '#ffffff'], ['วัตสัน', '#0f9ea0', '#ffffff'], ['Watsons', '#0f9ea0', '#ffffff'],
  ['โฮมโปร', '#1b3f94', '#ffffff'], ['Honda', '#c8202a', '#ffffff'], ['Suzuki', '#f7f7f3', '#1b3f94'], ['Yamaha', '#1b3f94', '#ffffff'],
  ['อินทนิล', '#3b2a20', '#e9d9bd'], ['กาแฟพันธุ์ไทย', '#7a2e1d', '#fbe9c8'], ['เดลี คาเฟ่', '#c22a22', '#ffffff'], ['เบอร์เกอร์คิง', '#8c2a16', '#ffc845'],
  ['เท็กซัส ชิคเก้น', '#e0641c', '#ffffff'], ['เชลล์ ซีเล็ค', '#f7f7f3', '#c8202a'], ['ฟิต ออโต้', '#1b4a98', '#ffffff'], ['เคแอนด์เค', '#c8202a', '#ffffff'],
  ['dtac', '#0f9fd8', '#ffffff'], ['3BB', '#ef7a1f', '#ffffff'], ['ไปรษณีย์', '#c22a22', '#ffffff'], ['MK', '#c22a22', '#ffffff'],
]
// what one sees under the board
const BOARD_FRONT = { gold: 'gold', seven: 'seven', bank: 'bank', mini: 'mart', cafe: 'cafe', food: 'food', store: 'goods', shop: 'goods', home: 'boxes', motor: 'boxes' }
// those that are two bays wide, and what is in the second; no awnings hang before them
const BESIDE = { seven: 'seven', mini: 'mart', bank: 'glass', store: 'glass', hotel: null }

// the bays that carry the name of a known shop, by the square in which their middle lies
const boardsAt = new Map(),
  hasBoard = (x, z) => (boardsAt.get(cellKey(Math.floor(x), Math.floor(z))) || []).some((p) => hypot(p[0] - x, p[2] - z) < 0.01)

dressing.push(() => {
  hung.start()
  boardsAt.clear()
  for (const key of Object.keys(wires)) wires[key] = []
  // a wall in its own measures: s bays along (as they are counted on the wall), y storeys up, o units out of it
  const at = (f, s, y, o) => {
    const u = (f.l * (s - f.ua)) / (f.ub - f.ua)
    return [f.x + f.ux * u + f.nx * o, f.y + y * f.storey, f.z + f.uz * u + f.nz * o]
  }
  const corner = (f, s, y, o, tx, ty, layer, c) => {
    const p = at(f, s, y, o)
    return hung.dot(p[0], p[1], p[2], tx, ty, layer, c)
  }
  // a box on the wall that shows one picture on its front; its edges carry the colours of the picture's rim
  const slab = (f, a, b, y0, y1, o, layer, [s0, s1, t0, t1], c) => {
    const v = [o, 0].map((q) => [corner(f, a, y0, q, s0, t0, layer, c), corner(f, b, y0, q, s1, t0, layer, c), corner(f, b, y1, q, s1, t1, layer, c), corner(f, a, y1, q, s0, t1, layer, c)])
    const [p, w] = v
    hung.quad(p[0], p[1], p[2], p[3])
    for (let i = 0; i < 4; i++) hung.quad(p[i], p[(i + 1) % 4], w[(i + 1) % 4], w[i])
  }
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
  const WHITE = new T.Color(1, 1, 1),
    STEEL = new T.Color(0x9a9d9b),
    RAIL = new T.Color(0x2c2f31),
    tone = new T.Color()

  // ---- the shops whose names are known, on the fronts nearest to where the map has them
  const byPlace = new Map(),
    byHouse = new Map((town.boards || []).map((q) => [q[4], []]))
  shopFronts.forEach((f, i) => {
    f.i = i
    byHouse.get(f.id)?.push(f)
    const key = cellKey(Math.floor(f.x + f.ux * f.l * 0.5), Math.floor(f.z + f.uz * f.l * 0.5))
    if (!byPlace.has(key)) byPlace.set(key, [])
    byPlace.get(key).push(f)
  })
  const taken = new Set(), // bays that carry a real name
    neat = new Set(),
    bayKey = (f, k) => f.i * 1024 + k,
    take = (f, k) => {
      taken.add(bayKey(f, k))
      const p = at(f, k + 0.5, 0, 0)
      for (const i of new Set([Math.floor(p[0] - 0.01), Math.floor(p[0] + 0.01)]))
        for (const j of new Set([Math.floor(p[2] - 0.01), Math.floor(p[2] + 0.01)])) boardsAt.set(cellKey(i, j), [...(boardsAt.get(cellKey(i, j)) || []), p])
    }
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
  const bayOf = (f, k) => {
    const lo = min(f.ua, f.ub),
      hi = max(f.ua, f.ub),
      a = max(k, lo),
      b = min(k + 1, hi)
    return b - a > 0.6 && !covered(f, a, b, 0.05, 1.25) ? [a, b] : null
  }
  let hangs = 0
  const lost = [] // those for which there is no front
  for (const [name, kind, x, z, home] of town.boards || []) {
    let best = null
    const weigh = (f, reach, steps) => {
      const u = clamp((x - f.x) * f.ux + (z - f.z) * f.uz, 0, f.l),
        d = hypot(x - f.x - f.ux * u, z - f.z - f.uz * u) + (f.kind === 1 ? 0.05 : 0)
      if (d > reach || (best && d > best.d + 0.1)) return
      const s = f.ua + ((f.ub - f.ua) * u) / f.l
      for (let i = 0; i <= steps * 2; i++) {
        const k = Math.floor(s) + (i % 2 ? (i + 1) / 2 : -i / 2),
          cost = d + Math.ceil(i / 2) * 0.04
        if ((best && cost >= best.cost) || taken.has(bayKey(f, k)) || !bayOf(f, k)) continue
        best = { f, k, d, cost }
      }
    }
    // (on its own house, however large that is; else on one close by)
    if (home !== undefined) for (const f of byHouse.get(home)) weigh(f, 3, 10)
    if (!best)
      for (let i = Math.floor(x) - 1; i <= Math.floor(x) + 1; i++)
        for (let j = Math.floor(z) - 1; j <= Math.floor(z) + 1; j++) for (const f of byPlace.get(cellKey(i, j)) || []) weigh(f, 0.7, 3)
    if (!best) {
      lost.push([name, kind, x, z])
      continue
    }
    const { f, k } = best
    let [a, b] = bayOf(f, k)
    take(f, k)
    const low = f.floors < 1.5,
      foot = low ? 0.7 : 0.86
    // the shop itself, open for business (a hotel and a big store have their own glass front)
    const open = ([a, b], k, what) => {
      if (what && (f.kind < 2 || (kind !== 'hotel' && kind !== 'store'))) hung.quad(...[[a, 0], [b, 0], [b, foot], [a, foot]].map(([s, y]) => corner(f, s, y, 0.0009, s - k, y, LAYER[what], WHITE)))
      if (kind in BESIDE) neat.add(bayKey(f, k))
    }
    open([a, b], k, BOARD_FRONT[kind] || 'glass')
    // a long name takes the bay next door as well
    if (name.length > 15 || kind in BESIDE)
      for (const q of [k + 1, k - 1]) {
        const next = bayOf(f, q)
        if (!next || taken.has(bayKey(f, q))) continue
        take(f, q)
        open(next, q, BESIDE[kind])
        a = min(a, next[0])
        b = max(b, next[1])
        break
      }
    const known = KNOWN_PAINT.find(([word]) => name.includes(word)),
      list = BOARD_PAINT[kind] || BOARD_PAINT.shop,
      [back, ink] = known ? known.slice(1) : list[Math.floor(dice(hangs, 7, 1) * list.length)],
      p = at(f, (a + b) / 2, foot + 0.17, 0),
      wide = (((b - a) * f.l) / Math.abs(f.ub - f.ua)) * 0.97,
      high = 0.34 * f.storey,
      deep = 0.0085,
      board = frame(p[0], p[2], atan2(-f.uz, f.ux), p[1])
    // (the frame's third direction points into the street or into the house, depending on which way the wall runs)
    const out = f.nx * f.uz - f.nz * f.ux > 0 ? -1 : 1
    board(0, 0, (out * deep) / 2, wide, high, deep, new T.Color(back).multiplyScalar(0.92).getHex())
    // letters never wider than twice their natural width: a board that is too long for its name keeps its ends plain
    const w = min(wide * 0.985, high * 4.6)
    addFace({
      x: p[0] + f.nx * (deep + 0.0004), y: p[1], z: p[2] + f.nz * (deep + 0.0004), nx: f.nx, nz: f.nz, w, h: high * 0.95,
      key: 'b' + name, lines: boardLines(name), back: new T.Color(back), ink: new T.Color(ink), glow: 0.75,
    })
    hangs++
  }

  // ---- the others, bay by bay
  const upper = RANGE.upper,
    worn = RANGE.worn,
    tall = LAYER.tall
  for (const f of shopFronts) {
    if (f.kind > 1) continue
    const { own, kind, floors } = f,
      foot = floors > 1.5 ? 0.86 : 0.7,
      lo = min(f.ua, f.ub),
      hi = max(f.ua, f.ub),
      has = (pair, k) => k >= lo - 0.02 && k + 1 <= hi + 0.02 && k >> 1 === pair
    for (let k = Math.floor(lo + 0.02); k < hi - 0.02; k++) {
      const bay = bayOf(f, k)
      if (!bay) continue
      const [a, b] = bay,
        pair = k >> 1,
        real = taken.has(bayKey(f, k))
      // the paint of this pair of bays (as the wall has it)
      const hue = Math.floor(dice(pair, own, SHOP.paint) * PAINTS.length * 1.8)
      tone.copy(f.wall)
      if (hue < PAINTS.length) tone.lerp(new T.Color(PAINTS[hue]), 0.8)
      const signed = real || dice(k, own, SHOP.sign) < SHOP.signShare[kind]
      if (signed && !real) {
        const q = Math.floor(dice(k, own, SHOP.which) * SHOP.signs),
          lean = 0.005 + 0.006 * dice(k, own, 61)
        slab(f, a + 0.02, b - 0.02, foot, foot + 0.32, lean, LAYER.sign0 + Math.floor(q / 3), [a + 0.02 - k, b - 0.02 - k, ((q % 3) + 0.01) / 3, ((q % 3) + 0.99) / 3], WHITE)
      }
      const ends = [k - 1, k + 1].map((q) => !has(pair, q) || neat.has(bayKey(f, q)))
      // (no room for an awning where a traffic sign stands)
      const barred = neat.has(bayKey(f, k)) || covered(f, max(pair * 2, lo), min(pair * 2 + 2, hi), foot - 0.2, foot, 0.036)
      if (!barred && dice(pair, own, SHOP.awning) < SHOP.awningShare[kind]) {
        const q = Math.floor(dice(pair, own, SHOP.cloth) * SHOP.awnings)
        awning(f, a, b, foot - 0.005, 0.1, 0.034, 0.06, LAYER.awning0 + Math.floor(q / 3), [a - k, b - k, ((q % 3) + 0.02) / 3, ((q % 3) + 0.98) / 3], WHITE, ends)
      } else if (!barred && dice(pair, own, 62) < 0.4) {
        // a sheet of metal on brackets
        awning(f, a, b, foot - 0.015, 0.055, 0.04, 0.02, LAYER.tin, [a - k, b - k, 0.02, 0.98], STEEL, ends)
      }
      if (kind) continue
      // the floors above, on the streets only: balconies (the air conditioners: yards.js)
      for (let s = 1; s < floors; s++) {
        const pick = dice(dice(0, own, SHOP.alike) < 0.6 ? 0 : pair, own, SHOP.window),
          spoilt = !f.old && dice(k, own, 16 + s) < 0.17,
          layer = f.old ? -1 : spoilt ? worn[0] + Math.floor(dice(k, own, 70 + s) * worn[1]) : upper[0] + Math.floor(pick * upper[1])
        if (covered(f, a, b, s, s + 0.95, layer === LAYER.balcony ? 0.02 : 0)) continue
        if (layer === LAYER.balcony && (s > 1 || !signed)) {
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
      // an upright sign across the pavement, to be read from both ends of the street
      if (floors > 2 && k === pair * 2 && dice(pair, own, 63) < 0.13 && !covered(f, a, b, 1.2, floors, 0.03)) {
        const j = Math.floor(dice(pair, own, 64) * 5),
          y0 = 1.28,
          y1 = min(floors - 0.1, y0 + 1.25),
          t = 0.02,
          faces = [-t, t].map((d, i) =>
            // (whoever looks along the wall to the right has the house on the left, and the other way round)
            [[0.004, y0], [0.031, y0], [0.031, y1], [0.004, y1]].map(([o, y], q) => corner(f, k + 0.04 + d, y, o, (j + ((q === 1 || q === 2) === (i === 0) ? 0.99 : 0.01)) / 5, q > 1 ? 1 : 0, tall, WHITE)),
          )
        for (const q of faces) hung.quad(...q)
        for (let i = 0; i < 4; i++) hung.quad(faces[0][i], faces[0][(i + 1) % 4], faces[1][(i + 1) % 4], faces[1][i])
      }
    }
    settle(f)
  }
  if (window.tinyTownStats) Object.assign(window.tinyTownStats, { boards: hangs, lost })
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
