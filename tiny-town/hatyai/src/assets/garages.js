// ---- garages: the open ones among the folding gates of the houses ----
// On the map, and from afar, a house with a garage shows its gate shut (facade.js: hGate). Where the house is deep enough
// and the way out to the street is free, the driver finds the gate open: a hole in the wall and a real room behind it, with
// a car that stands in it as cars do, backed in or nose first, or a motorcycle or two where it is too narrow for one. One can
// walk in, and drive the car out (parked.js puts it there). The outline of the house, which is what stops everybody, goes
// round the room from then on; `plan` keeps the old one for the maps.
const garages = (() => {
  const THICK = 0.0035, // of a wall
    CARS = { sedan: { wide: 0.0317, long: 0.0806, deep: 0.174, high: 0.058 }, pickup: { wide: 0.0338, long: 0.0936, deep: 0.2, high: 0.069 } },
    PAST = 0.018, // so much room somebody needs to get past the car on the driver's side
    places = [] // { x, z, h, fits: 'sedan' | 'any' | 'bike', hue }
  let list = null
  // does the room fit into the house: does no wall of it (but the one at `skip`) come nearer than a hand's breadth?
  function fits({ pts }, w, a, b, deep) {
    const u0 = a - 0.003,
      u1 = b + 0.003,
      d0 = 0.0012,
      d1 = deep + 0.003
    for (let i = 0; i < pts.length; i++) {
      const [px, pz] = pts[i],
        [qx, qz] = pts[(i + 1) % pts.length],
        pu = (px - w.x) * w.ux + (pz - w.z) * w.uz,
        pd = -(px - w.x) * w.nx - (pz - w.z) * w.nz,
        qu = (qx - w.x) * w.ux + (qz - w.z) * w.uz,
        qd = -(qx - w.x) * w.nx - (qz - w.z) * w.nz
      // the part of this side that lies within the room
      let t0 = 0,
        t1 = 1
      for (const [p, q, lo, hi] of [[pu, qu, u0, u1], [pd, qd, d0, d1]]) {
        const v = q - p
        if (Math.abs(v) < 1e-9) {
          if (p < lo || p > hi) t0 = 2
          continue
        }
        const [s, e] = v > 0 ? [(lo - p) / v, (hi - p) / v] : [(hi - p) / v, (lo - p) / v]
        t0 = max(t0, s)
        t1 = min(t1, e)
      }
      if (t0 <= t1) return false
    }
    return true
  }
  // how far it is straight out to the street, if a car gets there; 0: it does not
  function wayOut(x, z, nx, nz, y, half) {
    for (let t = 0.012; t < 0.62; t += 0.02) {
      const X = x + nx * t,
        Z = z + nz * t,
        road = onRoad(X, Z)
      if (stakeNear(X, Z, half) || bySign(X, Z, half, { before: true }) || solids.bars(X, Z, y + ROLL_UP, y + BONNET, half)) return 0
      for (const s of [-half, 0, half]) {
        const A = X + nz * s,
          B = Z - nx * s
        if ((!road && solid(A, B)) || Math.abs(floorAt(A, B) - y) > 0.012 || noGround(A, B, 0.01)) return 0
      }
      if (road) return t
    }
    return 0
  }
  // the garages in one wall of a house. p: the first of its four corners in the mesh of all houses, t: its two triangles
  function search({ pos, wl, wt }, p, t) {
    const x = pos[p * 3],
      z = pos[p * 3 + 2],
      dx = pos[p * 3 + 3] - x,
      dz = pos[p * 3 + 5] - z,
      l = hypot(dx, dz),
      ua = wl[p * 2] / 256,
      ub = wl[p * 2 + 2] / 256,
      own = wt[p * 4 + 2],
      wide = l / Math.abs(ub - ua),
      out = ua > ub ? 1 : -1,
      w = { x, z, l, ux: dx / l, uz: dz / l, nx: (dz / l) * out, nz: (-dx / l) * out, p, t, holes: [] },
      y0 = pos[p * 3 + 1] + 0.01,
      top = pos[p * 3 + 7],
      high = (0.809 * (top - y0)) / wt[p * 4 + 3],
      gate = (k) => RANGE.houseFront[0] + Math.floor(dice(k, own, 1) * RANGE.houseFront[1]) === LAYER.hGate
    let fp = null
    for (let k = Math.ceil(min(ua, ub) - 0.01); k + 1 <= max(ua, ub) + 0.01; k++) {
      if (!gate(k)) continue
      const m = (l * (k + 0.5 - ua)) / (ub - ua),
        X = x + w.ux * m,
        Z = z + w.uz * m
      if (!fp) {
        fp = buildingAt(X - w.nx * 0.004, Z - w.nz * 0.004)
        if (!fp || fp.post || fp.pts.style || !(fp.pts.tiles || fp.top < 0.15)) return null
        w.edge = fp.pts.findIndex((q, i) => hypot(q[0] - x, q[1] - z) < 2e-4 && hypot(fp.pts[(i + 1) % fp.pts.length][0] - x - dx, fp.pts[(i + 1) % fp.pts.length][1] - z - dz) < 2e-4)
        if (w.edge < 0) return null
        w.fp = fp
        w.top = top
      }
      // the opening: as wide as the painted gate at least, wider if the neighbours leave room for it (their doors and windows
      // begin a tenth of a bay further on)
      const reach = (s) => {
          // towards the end of the wall on this side: is there another bay?
          const end = s > 0 ? l - m : m
          return end > wide * 0.75 ? min(0.56 * wide, 0.051) : min(end - 0.006, 0.051)
        },
        least = 0.43 * wide,
        half = max(least, min(reach(1), reach(-1)))
      if (half > l - m - 0.004 || half > m - 0.004) continue
      const y = floorAt(X + w.nx * 0.01, Z + w.nz * 0.01),
        lid = y0 + high,
        room = lid - y,
        die = dice(k, own, 101)
      if (room < 0.054) continue
      // what stands in it, and how deep it has to be for that
      const before = w.holes.at(-1),
        clash = (a, b) => before && a < before.b + 0.003 && b > before.a - 0.003
      let found = null
      for (const fit of ['pickup', 'sedan', 'bike']) {
        const c = CARS[fit],
          deep = c ? c.deep : 0.092
        if (c && (room < c.high || half * 2 < c.wide * 2 + PAST + 0.0035)) continue
        if (!fits(fp, w, m - half, m + half, deep) || clash(m - half, m + half)) continue
        // wider inside than the door, as far as the house goes
        let a = m - half,
          b = m + half
        for (const more of [0.03, 0.022, 0.016, 0.01, 0.005]) {
          if (a === m - half && fits(fp, w, a - more, b, deep) && !clash(a - more, b)) a -= more
          if (b === m + half && fits(fp, w, a, b + more, deep) && !clash(a, b + more)) b += more
        }
        if (!c) {
          found = { a, b, deep, fit }
          break
        }
        // the driver gets out on the right hand side: backed in that is one side of the room, nose first the other
        const spare = half * 2 - c.wide * 2,
          off = max(0, PAST - spare / 2), // (so far the car stands to the other side)
          has = (s) => (s > 0 ? b - m : m - a) + off > (fit === 'pickup' ? 0.053 : 0.0505),
          // (s: towards which end of the wall the driver gets out)
          backed = die < 0.62
        for (const back of [backed, !backed]) {
          const s = back ? out : -out
          if (!has(s)) continue
          found = { a, b, deep, fit, back, at: m - s * off, long: c.long }
          break
        }
        if (found) break
      }
      if (!found) continue
      // level ground inside and before it
      const level = [[found.a, found.deep], [found.b, found.deep], [found.a, -0.03], [found.b, -0.03], [m, found.deep / 2]].every(([u, d]) => Math.abs(floorAt(x + w.ux * u - w.nx * d, z + w.uz * u - w.nz * d) - y) < 0.0016)
      if (!level || !wayOut(X, Z, w.nx, w.nz, y, found.fit === 'bike' ? 0.016 : 0.036)) continue
      w.holes.push({ m, half, y, lid, die, own, ...found })
    }
    // (from one end of the wall to the other, whichever way its bays are counted)
    w.holes.sort((c, d) => c.m - d.m)
    return w.holes.length ? w : null
  }
  // the outline of the house goes round its garages
  function notch(w) {
    const { fp, edge, holes } = w,
      spot = (u, d) => [w.x + w.ux * u - w.nx * d, w.z + w.uz * u - w.nz * d],
      ring = []
    fp.pts.forEach((q, i) => {
      ring.push(q)
      if (i !== edge) return
      for (const { m, half, a, b, deep } of holes) {
        const way = [[m - half, 0], [m - half, THICK], [a, THICK], [a, deep], [b, deep], [b, THICK], [m + half, THICK], [m + half, 0]]
        way.forEach(([u, d], j) => {
          if (!j || hypot(u - way[j - 1][0], d - way[j - 1][1]) > 1e-6) ring.push(spot(u, d))
        })
      }
    })
    for (const key of Object.keys(fp.pts)) if (isNaN(key)) ring[key] = fp.pts[key]
    fp.plan ||= fp.pts
    fp.pts = ring
  }
  // the vehicles that belong into them
  function fill(w) {
    for (const { m, a, b, y, fit, back, at, long, die, own, half } of w.holes) {
      const put = (u, d, h, hue) => places.push({ x: w.x + w.ux * u - w.nx * d, z: w.z + w.uz * u - w.nz * d, y, h, fits: fit === 'pickup' ? 'any' : fit, hue }),
        inward = atan2(w.nz, -w.nx)
      if (fit !== 'bike') put(at, THICK + 0.006 + long, inward + (back ? PI : 0), (die * 7919) % 1)
      else {
        // one or two side by side, some nose out
        const n = half > 0.03 && (die * 13) % 1 < 0.55 ? 2 : 1
        for (let i = 0; i < n; i++) put(m + (n > 1 ? (i - 0.5) * 0.034 : clamp((die - 0.5) * 0.02, a - m + 0.016, b - m - 0.016)), 0.05 + ((die * 31 + i * 0.37) % 1) * 0.008, inward + ((die * 53 + i * 0.6) % 1 < 0.5 ? PI : 0) + (((die * 91 + i * 0.41) % 1) - 0.5) * 0.16, (die * 7919 + i * 0.37) % 1)
      }
    }
  }
  // the wall round the holes, and the rooms behind them, in the walls' own material
  function draw({ pos, col, wl, wt }, w) {
    const { p, l, holes, top } = w,
      own = wt[p * 4 + 2],
      [wear, above, , floors] = wt.subarray(p * 4, p * 4 + 4),
      base = pos[p * 3 + 1],
      q = p + 2,
      [ua, ub, s0, s1] = [wl[p * 2] / 256, wl[p * 2 + 2] / 256, wl[p * 2 + 1] / 256 - 1, wl[q * 2 + 1] / 256 - 1],
      lid = holes[0].lid,
      spot = (u, d) => [w.x + w.ux * u - w.nx * d, w.z + w.uz * u - w.nz * d],
      wall = (u, y) => {
        const t = (y - base) / (top - base),
          [X, Z] = spot(u, 0)
        return hung.put(X, y, Z, mix(ua, ub, u / l), mix(s0, s1, t), wear, above, own, floors, mix(col[p * 3], col[q * 3], t), mix(col[p * 3 + 1], col[q * 3 + 1], t), mix(col[p * 3 + 2], col[q * 3 + 2], t))
      },
      cuts = [0, ...holes.flatMap(({ m, half }) => [m - half, m + half]), l],
      grid = cuts.map((u) => [base, lid, top].map((y) => wall(u, y)))
    for (let i = 0; i + 1 < cuts.length; i++)
      for (const j of i % 2 ? [1] : [0, 1]) hung.quad(grid[i][j], grid[i + 1][j], grid[i + 1][j + 1], grid[i][j + 1])
    // (how light it is in there: less and less towards the back)
    const tint = [col[q * 3], col[q * 3 + 1], col[q * 3 + 2]],
      face = (layer, corners, paint = tint) =>
        hung.quad(...corners.map(([u, d, y, s, t, light]) => {
          const [X, Z] = spot(u, d)
          return hung.put(X, y, Z, s, t, layer < 0 ? PLAIN : HUNG, max(0, layer), own, light, ...paint)
        })),
      M = 1 / (FRONT.bay / MPU), // (bays to a unit)
      N = 1 / (FRONT.storey / MPU)
    for (const { m, half, a, b, deep, y: y0, die } of holes) {
      const y = y0 + 0.0004,
        h = (lid - y) * N,
        plaster = LAYER.wPlain,
        [l0, l1] = [m - half, m + half],
        [f, e] = [205, 128]
      // the edges of the wall, and its inside
      for (const [u, v] of [[l0, a], [l1, b]]) {
        face(plaster, [[u, 0, y, 0.2, 0, 225], [u, THICK, y, 0.24, 0, 200], [u, THICK, lid, 0.24, h, 200], [u, 0, lid, 0.2, h, 225]])
        if (Math.abs(u - v) > 1e-5) face(plaster, [[u, THICK, y, 0.3, 0, 110], [v, THICK, y, 0.3 + Math.abs(u - v) * M, 0, 110], [v, THICK, lid, 0.3 + Math.abs(u - v) * M, h, 110], [u, THICK, lid, 0.3, h, 110]])
      }
      face(plaster, [[l0, 0, lid, 0, 0.5, 190], [l1, 0, lid, 0.8, 0.5, 190], [l1, THICK, lid, 0.8, 0.52, 150], [l0, THICK, lid, 0, 0.52, 150]])
      // the room: two sides, the back with the door into the house or with what is kept there, the floor and the ceiling
      for (const u of [a, b]) face(plaster, [[u, THICK, y, 0.35, 0, f], [u, deep, y, 0.35 + deep * M, 0, e], [u, deep, lid, 0.35 + deep * M, h, e - 14], [u, THICK, lid, 0.35, h, f - 25]])
      const back = [LAYER.wDoor, LAYER.wPlain, LAYER.wCarton, LAYER.wDoor][Math.floor(((die * 97) % 1) * 4)],
        s = (b - a) * M,
        s_ = back === LAYER.wDoor ? 0.98 - s : 0.05
      face(back, [[a, deep, y, s_, 0, e + 6], [b, deep, y, s_ + s, 0, e + 6], [b, deep, lid, s_ + s, h, e - 8], [a, deep, lid, s_, h, e - 8]])
      const FLOOR = [168, 162, 150],
        ROOF = [205, 200, 190]
      face(-1, [[l0, -0.0005, y, 0, 0.5, 235], [l1, -0.0005, y, 1, 0.5, 235], [l1, THICK, y, 1, 0.5, 222], [l0, THICK, y, 0, 0.5, 222]], FLOOR)
      face(-1, [[a, THICK, y, 0, 0.5, 222], [b, THICK, y, s, 0.5, 222], [b, deep, y, s, 0.5 + deep * M, 135], [a, deep, y, 0, 0.5 + deep * M, 135]], FLOOR)
      face(-1, [[a, THICK, lid, 0, 0.5, 158], [b, THICK, lid, s, 0.5, 158], [b, deep, lid, s, 0.5 + deep * M, 100], [a, deep, lid, 0, 0.5 + deep * M, 100]], ROOF)
      // what is above it is full: nobody flies into it, and no camera
      const [X, Z] = spot((a + b) / 2, deep / 2)
      solids.box(X, Z, atan2(w.nx, w.nz), (b - a) / 2 + 0.002, deep / 2, lid, top, {})
    }
  }
  // the room at a point: { w: its wall, h: the hole in it }; before: or so far in front of its door
  const rooms = new Map()
  function enter() {
    for (const w of list)
      for (const h of w.holes) {
        const q = { w, h },
          keys = new Set()
        for (const u of [h.a, h.m, h.b]) for (const d of [-0.06, h.deep]) keys.add(cellKey(Math.floor(w.x + w.ux * u - w.nx * d), Math.floor(w.z + w.uz * u - w.nz * d)))
        for (const key of keys) rooms.has(key) ? rooms.get(key).push(q) : rooms.set(key, [q])
      }
  }
  function room(x, z, before = 0) {
    const some = rooms.get(cellKey(Math.floor(x), Math.floor(z)))
    if (some)
      for (const q of some) {
        const { w, h } = q,
          u = (x - w.x) * w.ux + (z - w.z) * w.uz,
          d = -(x - w.x) * w.nx - (z - w.z) * w.nz
        if (d < h.deep && (d > THICK ? u > h.a && u < h.b : d > -before && Math.abs(u - h.m) < h.half)) return q
      }
    return null
  }
  // Opens them, once the rest of the town stands (pack.js). geo: all the houses. Returns where in its index the walls begin
  // that are left out from now on. (After the graphics card has forgotten everything it only draws them again)
  function open(geo) {
    const { position, color, wl, wt } = geo.attributes,
      at = { pos: position.array, col: color.array, wl: wl.array, wt: wt.array },
      idx = geo.index.array
    if (!list) {
      list = []
      const front = rangeId('houseFront')
      for (let t = 0; t < idx.length; ) {
        const p = idx[t],
          wear = at.wt[p * 4]
        if (wear === front) {
          const w = search(at, p, t)
          if (w) list.push(w)
        }
        t += wear === PLAIN ? 3 : 6
      }
      // (only now: every house is looked at as it was)
      const done = new Set()
      list = list.filter((w) => !done.has(w.fp) && done.add(w.fp))
      for (const w of list) {
        notch(w)
        fill(w)
      }
      enter()
    }
    for (const w of list) draw(at, w)
    return list.map((w) => w.t)
  }
  return { open, places, room, all: () => list }
})()
