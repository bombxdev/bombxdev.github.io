// ---- the floating market of Khlong Hae ----
// It lies where the map has it: a strip along the north bank of the canal, across from the temple. The boats of the
// vendors lie with their bows at a long landing; above it, on the bank, runs the market on land.
// (drawMarket is called while the map is put together, before the rest of this file has run: it keeps its measures to itself)
function marketSpots() {
  return { OUT: [0.058, 0.128], WALK: 0.118, SLOT: 0.13, STALL: -0.196 }
}
// l.bank: its side at the water, from the plan. A frame at the middle of that shore: u along it, w out over the water
function marketAt(l) {
  const ends = [l.bank[0], l.bank.at(-1)].map(([x, z]) => {
    for (let k = 0; k < 5; k++) {
      const d = shoreAt(x, z),
        [nx, nz] = ashoreFrom(x, z)
      x -= nx * d
      z -= nz * d
    }
    return [x, z]
  })
  // (clear of the bridge at its end)
  let [p, q] = ends,
    far = hypot(q[0] - p[0], q[1] - p[1])
  const step = [(q[0] - p[0]) / far, (q[1] - p[1]) / far]
  for (; far > 1 && nearStreet(...p, 0.12); far -= 0.05) p = [p[0] + step[0] * 0.05, p[1] + step[1] * 0.05]
  for (; far > 1 && nearStreet(...q, 0.12); far -= 0.05) q = [q[0] - step[0] * 0.05, q[1] - step[1] * 0.05]
  const x = (p[0] + q[0]) / 2,
    z = (p[1] + q[1]) / 2,
    [nx, nz] = ashoreFrom(x, z)
  let a = atan2(-step[1], step[0])
  if (sin(a) * nx + cos(a) * nz > 0) a += PI
  const half = far / 2 - 0.05,
    stairs = Math.round((half * 2) / 0.8)
  // (the first point of its bank lies at the street: people come in there)
  const at = (u, w) => [x + cos(a) * u + sin(a) * w, z - sin(a) * u + cos(a) * w],
    gate = (p[0] - x) * cos(a) - (p[1] - z) * sin(a) > 0 ? 1 : -1
  // (the steps down to the landing begin where the bank really ends: rim, how far out that is)
  const rim = (u) => {
    let w = -0.03
    while (w < 0.045 && shoreAt(...at(u, w)) > 0) w += 0.002
    return w
  }
  return { x, z, a, half, gate, at, stairs: Array.from({ length: stairs + 1 }, (_, i) => mix(0.05 - half, half - 0.05, i / stairs)).map((u) => [u, max(rim(u - 0.03), rim(u), rim(u + 0.03))]) }
}
// the landing, the stalls and the lanterns. map: for the view from above, where the water is flat and nothing is dug out
function drawMarket(m, map) {
  const { OUT, WALK, SLOT, STALL } = marketSpots(),
    [box, ball, tube] = map ? mapShapes : [cube, leaf, disc],
    { x, z, a, half, gate } = m,
    f = frame(x, z, a),
    dice = (i, k) => {
      const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453
      return v - Math.floor(v)
    },
    one = (list, i, k) => list[Math.floor(dice(i, k) * list.length)],
    WOOD = 0x9a7a55,
    BAMBOO = 0xc9a86a,
    CLOTH = [0xd8433a, 0x2b6ea8, 0xffbc26, 0x2b978e, 0xf46934, 0xf1f1ee, 0x4f8f3f],
    FRUIT = [0xe85324, 0xffae15, 0xabc747, 0x7b3f8c, 0xd8433a]
  // the way along the top of the bank
  f(0, 0.0006, -0.012 - WALK / 2, half * 2, 0.0052, WALK, 0xb9ab92, box)
  if (map) {
    f(0, 0.012, (OUT[0] + OUT[1]) / 2, half * 2, 0.005, OUT[1] - OUT[0], WOOD, box)
    for (let u = -half + 0.02; u < half; u += 0.16) for (const w of OUT) f(u, 0.007, w, 0.006, 0.014, 0.006, 0x6a4c32, box)
    for (const [u] of m.stairs) f(u, 0.008, 0.024, 0.06, 0.005, 0.07, WOOD, box)
  }
  // the stalls: a table, a canvas over it, and what they sell; now and then a platform to sit on and eat
  const n = Math.floor((half * 2) / SLOT)
  for (let i = 0; i < n; i++) {
    const u = (i - (n - 1) / 2) * SLOT,
      cloth = one(CLOTH, i, 1)
    if (i % 6 === 3) {
      f(u, 0.012, STALL, 0.112, 0.0036, 0.076, WOOD, box)
      for (const p of [-1, 1]) for (const q of [-1, 1]) f(u + p * 0.048, 0.006, STALL + q * 0.03, 0.005, 0.012, 0.005, 0x6a4c32, box)
      f(u, 0.0205, STALL, 0.032, 0.0022, 0.026, 0xb98a58, box)
      for (let k = 0; k < 3; k++) f(u - 0.009 + k * 0.009, 0.0235, STALL + (k % 2 ? 0.004 : -0.004), 0.0066, 0.0038, 0.0066, [0x8a5a34, 0xe9e2d2, 0xd98a2a][k], tube)
      // (a tree gives the shade there)
      continue
    }
    for (const p of [-1, 1]) {
      f(u + p * 0.054, 0.037, STALL + 0.05, 0.0028, 0.074, 0.0028, BAMBOO, box)
      f(u + p * 0.054, 0.044, STALL - 0.05, 0.0028, 0.088, 0.0028, BAMBOO, box)
    }
    f(u, 0.0825, STALL, 0.124, 0.002, 0.122, cloth, box, 0.14)
    f(u, 0.0695, STALL + 0.0605, 0.124, 0.0095, 0.0014, i % 2 ? 0xf4f1e6 : cloth, box)
    f(u, 0.0255, STALL + 0.034, 0.108, 0.0026, 0.04, 0xb98a58, box)
    f(u, 0.0125, STALL + 0.0535, 0.108, 0.0245, 0.0014, one([0xf4f1e6, 0xd8433a, 0x2b6ea8, 0x4f8f3f], i, 2), box)
    const kind = Math.floor(dice(i, 3) * 5),
      top = 0.0268
    if (kind === 0) for (let k = 0; k < 10; k++) f(u - 0.043 + (k % 5) * 0.0215, top + 0.0046, STALL + 0.026 + Math.floor(k / 5) * 0.0165, 0.013, 0.012, 0.013, FRUIT[(i + (k % 5)) % 5], ball)
    else if (kind === 1)
      for (let k = 0; k < 4; k++) {
        f(u - 0.039 + k * 0.026, top + 0.0012, STALL + 0.035, 0.023, 0.0026, 0.029, 0xc9ced3, box)
        f(u - 0.039 + k * 0.026, top + 0.0032, STALL + 0.035, 0.02, 0.0028, 0.026, one([0xb5602a, 0xe0a52a, 0x6f8f3a, 0xd8c08a, 0x9a3a24], i, 10 + k), box)
      }
    else if (kind === 2) for (let k = 0; k < 12; k++) f(u - 0.044 + (k % 6) * 0.0175, top + 0.0062, STALL + 0.026 + Math.floor(k / 6) * 0.017, 0.0068, 0.0125, 0.0068, k % 3 ? 0xb7c27a : 0xc9a86a, tube)
    else if (kind === 3) {
      for (let k = 0; k < 6; k++) f(u - 0.045 + k * 0.018, 0.0615, STALL + 0.042, 0.0135, 0.019, 0.0022, one([0xf1f1ee, ...CLOTH], i, 20 + k), box)
      for (let k = 0; k < 3; k++) f(u - 0.03 + k * 0.03, top + 0.0035, STALL + 0.034, 0.024, 0.007, 0.026, one(CLOTH, i, 30 + k), box)
    } else
      for (let k = 0; k < 4; k++) {
        f(u - 0.038 + k * 0.0255, top + 0.0055, STALL + 0.035, 0.017, 0.011, 0.017, 0xa8562f, tube)
        f(u - 0.038 + k * 0.0255, top + 0.0116, STALL + 0.035, 0.0185, 0.0016, 0.0185, 0x7a3a20, tube)
      }
    // (what is cooked there steams, what lies on the charcoal smokes)
    if (!map && !m.cooks && (kind === 4 || kind === 1)) {
      const [px, pz] = m.at(u + 0.02 * (dice(i, 5) - 0.5), STALL + 0.035)
      fumes.push({ x: px, y: top + 0.014, z: pz, a, what: kind === 4 ? 'steam' : 'grill' })
    }
    // the card with the prices
    f(u + 0.036, 0.051, STALL + 0.057, 0.03, 0.013, 0.0012, 0xfdfdf8, box)
    f(u + 0.036, 0.053, STALL + 0.0577, 0.022, 0.0024, 0.0008, 0xc0341d, box)
    if (!map) f(u, 0.071, STALL + 0.01, 0.0052, 0.0062, 0.0052, 'lamp')
  }
  if (!map) m.cooks = true
  // lanterns on a line along the edge of the bank
  const poles = Math.round((half * 2) / 0.34),
    HIGH = 0.108
  for (let i = 0; i <= poles; i++) {
    const u = mix(-half, half, i / poles)
    f(u, HIGH / 2, -0.007, 0.0038, HIGH, 0.0038, BAMBOO, box)
    if (i === poles) break
    const wide = (half * 2) / poles
    for (let k = 1; k < 6; k++) {
      const q = k / 6,
        sag = HIGH - 0.004 - 0.018 * 4 * q * (1 - q)
      f(u + q * wide, sag - 0.0045, -0.007, 0.0086, 0.0092, 0.0086, map || k % 2 ? [0xd8433a, 0xffbc26, 0xf4f1e6][(i + k) % 3] : 'lamp', !map && k % 2 === 0 ? cube : ball)
    }
    if (!map)
      for (let k = 0; k < 6; k++) {
        const y = (q) => HIGH - 0.004 - 0.018 * 4 * q * (1 - q),
          [p, q] = [k / 6, (k + 1) / 6]
        f(u + ((p + q) / 2) * wide, (y(p) + y(q)) / 2, -0.007, hypot(wide / 6, y(q) - y(p)), 0.0009, 0.0009, 0x2b2d31, cube, 0, 0, Math.atan2(y(q) - y(p), wide / 6))
      }
  }
  // the gate over the way, at the end where the street is
  const g = gate * (half - 0.02)
  for (const w of [-0.02, -0.126]) f(g, 0.062, w, 0.0062, 0.124, 0.0062, 0x8a5a34, box)
  f(g, 0.121, -0.073, 0.005, 0.031, 0.136, 0x8a2f22, box)
  f(g, 0.1385, -0.073, 0.0076, 0.0042, 0.146, 0xe0b04a, box)
}
// (called for the map, see scene.js)
function placeMarket(l) {
  const m = marketAt(l),
    { half, gate } = m
  drawMarket(m, true)
  // its name over the gate, to be read from both sides
  for (const d of [1, -1]) {
    const [x, z] = m.at(gate * (half - 0.02), -0.073)
    placeName([x, z, m.a + (d > 0 ? PI / 2 : -PI / 2), 0, 1], [{ text: 'ตลาดน้ำคลองแห', size: 62, y: 66, weight: 800 }, { text: 'KLONGHAE FLOATING MARKET', size: 26, y: 108, weight: 600 }], 0, 0.121, 0.0032, 0.128, 0.029, '#8a2f22', '#ffe9b0')
  }
  return m
}
const khlongHae = town.landmarks.find((l) => l._market)?._market
if (khlongHae) {
  const { OUT, WALK, SLOT, STALL } = marketSpots(),
    { x, z, a, half, gate, at, stairs } = khlongHae,
    along = (u) => a + (u < 0 ? PI : 0)
  // the landing is a pier like the others: something to walk on, and to come alongside
  const pier = { x, z, c: cos(a), s: sin(a), stone: false, market: true, shape: { parts: [...stairs.map(([u, e]) => [u - 0.03, u + 0.03, e - 0.006, OUT[0], PIER_TOP, PIER_Y, 'd']), [-half, half, ...OUT, PIER_Y]] } }
  piers.push(pier)
  for (let u = -half; u <= half + 0.2; u += 0.2)
    for (const w of [-0.02, 0.05, OUT[1]]) {
      const [i, j] = at(min(u, half), w).map(Math.floor),
        key = cellKey(i, j)
      if (!pierCells.has(key)) pierCells.set(key, [])
      if (!pierCells.get(key).includes(pier)) pierCells.get(key).push(pier)
    }
  dressing.push(() => drawMarket(khlongHae, false))
  // the others keep clear of the boats that lie there
  for (const c of courses)
    [-1, 1].forEach((side, i) =>
      c.room[i].forEach((r, k) => {
        const [px, pz] = c.river.at(c.from + min(c.L, k * ROOM))
        for (; r > 0.02; r -= 0.02) {
          const [qx, qz] = c.river.at(c.from + min(c.L, k * ROOM), side * r),
            [u, w] = pierLocal(pier, qx, qz)
          if (Math.abs(u) > half + 0.25 || w > 0.33 || pierLocal(pier, px, pz)[1] < 0.3) break
        }
        c.room[i][k] = r
      }),
    )
  // the vendors: bows at the landing, a sunshade over the goods; and at the end by the street one boat to take
  const lie = (kind, wear, u, w, h, rider) => {
    const unit = newBoat(kind, wear, Math.random)
    if (!unit) return
    const [bx, bz] = at(u, w)
    unit.rider = unit.vendor = rider
    Object.assign(leaveAfloat(unit, bx, bz, h, 0, 0, 0, [bx, bz, h]), { berth: [bx, bz, h], vendor: rider })
  }
  for (let u = 0.06 - half; u < half - 0.42; u += 0.107) lie(sampans, ABOARD.roof | ABOARD.goods, u * gate, OUT[1] + 0.014 + sampans.long, a + PI / 2 + (Math.random() - 0.5) * 0.12, true)
  lie(longtails, 0, gate * (half - 0.2), OUT[1] + 0.008 + longtails.wide, along(gate), false)
  // the people: behind the tables, on the platforms, and up and down along the boats and the stalls
  const folk = [],
    n = Math.floor((half * 2) / SLOT)
  for (let i = 0; i < n; i++) {
    const u = (i - (n - 1) / 2) * SLOT
    if (i % 6 !== 3) folk.push({ u, w: STALL - 0.014, y: 0, h: a - PI / 2, sit: 0 })
    else for (const [p, q] of [[-0.024, 1], [0.022, 1], [0.0, -1]]) folk.push({ u: u + p, w: STALL + q * 0.034, y: 0.0138 - 0.0243, h: a - (q * PI) / 2, sit: 1 })
  }
  const [[u0, e0], [u1, e1]] = [stairs[0], stairs.at(-1)]
  for (let i = 0; i < 26; i++) {
    const e = random(),
      [wd, ww] = [mix(OUT[0] + 0.014, OUT[1] - 0.012, e), mix(-0.034, -WALK, e)],
      way = [[u0 + e * 0.02 - 0.01, wd], [u1 - e * 0.02 + 0.01, wd], [u1 - e * 0.02 + 0.01, ww], [u0 + e * 0.02 - 0.01, ww]].map((p, k, l) => ({ p, q: l[(k + 1) % 4] }))
    let len = 0
    for (const s of way) {
      s.from = len
      len += s.l = hypot(s.q[0] - s.p[0], s.q[1] - s.p[1])
    }
    folk.push({ way, len, m: random() * len, dir: random() < 0.5 ? 1 : -1, v: 0.027 + random() * 0.012, beat: 0.25 + random() * 0.25, phase: random() * 9, gone: random() * 9, turn: 0, last: null })
  }
  for (const g of folk) g.obj = person(!!g.way && random() < 0.3)
  const box = [x - half, x + half, z - half, z + half],
    height = (u, w) => {
      const top = drive ? (u < 0 ? e0 : e1) - 0.006 : -0.012
      return mix(0.0034, drive ? PIER_Y : 0.0146, clamp((w - top) / (OUT[0] - top), 0, 1))
    }
  let was = null
  movers.push((now) => {
    const dt = clamp(now - (was ?? now), 0, 0.1)
    was = now
    if (!nearFocus(box, 3)) return
    for (const g of folk) {
      const { obj } = g
      if (!g.way) {
        const [px, pz] = at(g.u, g.w)
        obj.o.position.set(px, g.y + 0.001, pz)
        obj.o.rotation.set(0, g.h + 0.16 * sin(now * 0.4 + g.u * 40), 0)
        obj.sit = g.sit
        continue
      }
      // on, slower at what there is to see, and on again
      const go = obj.knock ? 0 : 1 - 0.95 * smooth(clamp(0.5 + 1.4 * sin(now * g.beat + g.phase), 0, 1)),
        d = g.v * go * dt
      g.m = (((g.m + g.dir * d) % g.len) + g.len) % g.len
      g.gone += d
      const s = g.way.find((s) => g.m < s.from + s.l) || g.way.at(-1),
        t = (g.m - s.from) / s.l,
        u = mix(s.p[0], s.q[0], t),
        w = mix(s.p[1], s.q[1], t),
        [px, pz] = at(u, w),
        // (the way it goes; standing still, towards the boats or the stalls)
        way = a + atan2(-(s.q[1] - s.p[1]) * g.dir, (s.q[0] - s.p[0]) * g.dir),
        look = Math.abs(s.q[0] - s.p[0]) > 0.2 && go < 0.25 ? a + (w > 0 ? -PI / 2 : PI / 2) : way
      g.h = g.h === undefined ? way : g.h + wrapped(look - g.h) * min(1, dt * 3.5)
      const amp = 0.5 * min(1, go * 1.6),
        f = g.gone * STROLL.stride
      obj.o.position.set(px, height(u, w) + (drive ? 0 : 0.016 * PS * Math.abs(sin(f)) * amp * 2), pz)
      obj.o.rotation.set(0, g.h, 0)
      obj.swing = sin(f) * amp
      obj.lift = cos(f) * amp
    }
  })
}
