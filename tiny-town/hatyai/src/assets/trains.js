// ---- trains ----
// On the map a toy runs to and fro on the longest line, much too fast, as toys do. While you drive there is one that keeps to the
// scale of everything else on wheels instead: a diesel engine and six coaches. It comes by now and then, climbs the banks to the
// bridges, stops at the station, and never gives way. Its colours are those of the toy, not those of one real train.

// the barriers where a street crosses it on the level (levelGates in motion.js): { arm, gate, at: 0 down … 1 up }
const barriers = []
if (levelGates.length) {
  const paint = new T.MeshLambertMaterial({ vertexColors: true, flatShading: true }),
    made = (boxes) => {
      const parts = boxes.map(([x, y, z, w, h, d, hex, a = 0]) => {
          const g = new T.BoxGeometry(w, h, d).rotateY(a).translate(x, y, z).toNonIndexed(),
            { r, g: green, b } = new T.Color(hex)
          g.setAttribute('color', new T.Float32BufferAttribute(Array.from({ length: g.attributes.position.count }, () => [r, green, b]).flat(), 3))
          return g
        }),
        geo = new T.BufferGeometry()
      for (const key of ['position', 'normal', 'color']) geo.setAttribute(key, new T.Float32BufferAttribute(parts.flatMap((g) => [...g.attributes[key].array]), 3))
      const m = new T.Mesh(geo, paint)
      m.castShadow = m.receiveShadow = true
      scene.add(m)
      return m
    },
    still = [],
    [RED, WHITE] = [0xc8261d, 0xf4f3ee]
  for (const gate of levelGates) {
    const road = roads[gate.ri],
      wide = roadW(gate.ri)[1],
      one = town.roadOneway?.[gate.ri]
    for (const dir of one ? [1] : [1, -1]) {
      // (it stands at the left kerb and reaches across the lanes of those who come towards it)
      const [x, z, a] = road.at(gate.n - dir * (dir > 0 ? gate.back : gate.ahead), -dir * (wide / 2 + 0.017)),
        y = roadY(x, z),
        turn = a - (dir * PI) / 2,
        long = (one ? wide : wide / 2) + 0.014,
        N = Math.max(4, Math.round(long / 0.03))
      still.push([x, y + 0.02, z, 0.02, 0.04, 0.016, 0xd9d6cc, turn], [x, y + 0.045, z, 0.014, 0.014, 0.014, 0x33363a, turn], [x, y + 0.002, z, 0.034, 0.005, 0.03, 0xa9a59a, turn])
      const arm = made([
        ...Array.from({ length: N }, (_, k) => [((k + 0.5) * long) / N, 0, 0, long / N, 0.0038, 0.0026, k % 2 ? WHITE : RED]),
        [-0.014, 0, 0, 0.022, 0.009, 0.009, 0x33363a],
      ])
      arm.position.set(x, y + 0.037, z)
      arm.rotation.order = 'YXZ'
      arm.rotation.y = turn
      barriers.push({ arm, gate, at: 1 })
      stakes.push({ x, z, r: 0.011, y })
    }
  }
  made(still)
  let was = 0
  movers.push((time) => {
    const dt = clamp(time - was, 0, 0.1)
    was = time
    for (const b of barriers) {
      b.at = clamp(b.at + (b.gate.shut ? -dt : dt) / 2.2, 0, 1)
      b.arm.rotation.z = 1.36 * smooth(b.at)
    }
  })
}
// where a rail is nearest to the station
function stationOn(rail) {
  const st = town.landmarks.find((l) => l.kind === 'station')
  let stop = rail.length / 2,
    best = Infinity
  if (st)
    for (let n = 0; n < rail.length; n += 0.1) {
      const [x, z] = rail.at(n),
        d = hypot(x - st.at[0], z - st.at[1])
      if (d < best) [best, stop] = [d, n]
    }
  return stop
}
const lines = S < 1 ? rails.filter((r) => r.length > 40).slice(0, 2) : rails.slice(0, 2)
// ---- the toy ----
for (const rail of lines) {
  const stop = stationOn(rail),
    ri = rails.indexOf(rail),
    cars = [],
    gap = 2.42 * RS,
    count = 5
  for (let k = 0; k < count; k++) {
    const loco = k === 0
    const body = loco ? 0xe8732a : 0x2d5591
    cars.push(
      scaled(RS, [
        [0, 0.55, 0, 2.2, 0.72, 0.92, body],
        [0, 0.97, 0, 2.15, 0.12, 0.86, loco ? 0x2d3a4a : 0xe9eef2],
        [0, 0.62, 0, 2.21, 0.12, 0.93, loco ? 0xfff2d9 : 0xf2c14e],
        [0, 0.74, 0, 1.9, 0.2, 0.94, loco ? 0x294658 : 0x9fd2e8],
        ...(loco ? [[0.95, 0.74, 0, 0.32, 0.28, 0.95, 0x294658]] : []),
        [0, 0.18, 0, 1.7, 0.16, 0.7, 0x2b2b2b],
      ]),
    )
    // nearer the real proportions, and low enough to pass under the road bridges
    if (REAL) cars.at(-1).scale.set(RS, RS * 0.75, RS * 0.85)
    cars.at(-1).rotation.order = 'YXZ'
  }
  const travel = S < 1 ? 15 : 11,
    dwell = 6,
    rest = 3,
    period = 2 * travel + dwell + rest,
    over = count * gap + 6 * RS
  movers.push((time) => {
    if (drive && REAL) {
      if (cars[0].on !== false) for (const car of cars) car.on = car.visible = false
      return
    }
    const cycle = Math.floor(time / period),
      t = time - cycle * period,
      dir = cycle % 2 ? -1 : 1
    const mid = ((count - 1) * gap) / 2,
      halt = stop + dir * mid
    const from = dir > 0 ? -over : rail.length + over,
      to = dir > 0 ? rail.length + over : -over
    let head
    if (t < travel) head = mix(from, halt, 1 - (1 - t / travel) ** 2)
    else if (t < travel + dwell) head = halt
    else if (t < 2 * travel + dwell) head = mix(halt, to, ((t - travel - dwell) / travel) ** 2)
    else head = to
    cars.forEach((car, k) => {
      const n = head - dir * k * gap
      car.on = car.visible = n > 0.6 && n < rail.length - 0.6
      if (!car.visible) return
      const [x, z, a] = rail.at(clamp(n, 0, rail.length)),
        // (up the banks and over the bridges)
        [fore, aft] = [1, -1].map((s) => riseAt(ri, n + s * dir * gap * 0.35))
      car.position.set(x, (REAL ? 0.025 : 0.17) + (fore + aft) / 2, z)
      car.rotation.set(0, a + (dir > 0 ? 0 : PI), atan2(fore - aft, gap * 0.7))
    })
    for (const g of levelGates) if (g.rail === ri) g.shut = (g.at - head) * dir < 9 && (g.at - head) * dir > -count * gap - 0.3
  })
}
// ---- the real one: its models, in metres above the top of the rails ----
const [LOCO, COACH] = [9.2, 10.8] // half their lengths
function bogie(s, x, axles, r, fine) {
  s.box(x, r + 0.12, 0, axles.at(-1) - axles[0] + 1.5, 0.3, 2.02, 0x202225)
  for (const a of axles) fine ? both((d) => s.wheel(x + a, d * 0.52, r, 0.13, false, 0x74787c, 9)) : s.box(x + a, r, 0, r * 1.8, r * 1.9, 1.16, 0x2b2d30)
  if (fine) both((d) => s.box(x, r + 0.06, d * 1.0, axles.at(-1) - axles[0] + 0.5, 0.34, 0.1, 0x33363a))
}
function locomotive(fine = true) {
  const s = sculpt(),
    ORANGE = 0xd9641f,
    CREAM = 0xf6e7c8,
    ROOF = 0x39424c,
    // the way up its side: sill, waist, band, window, eaves, roof
    full = [[0.95, 1.36], [1.25, 1.4], [1.86, 1.4], [2.18, 1.4], [2.98, 1.4], [3.32, 1.3], [3.62, 0.86], [3.7, 0]],
    nose = [[0.95, 1.2], [1.25, 1.27], [1.86, 1.27], [2.18, 1.25], [2.2, 1.24], [2.22, 1.16], [2.24, 0.78], [2.25, 0]],
    side = [-LOCO, -8.6, -8.3, -7.3, -6.7, -5.9, -2.2, -1.5, 1.5, 2.2, 5.9, 6.7, 7.3, 8.3, 8.6, LOCO],
    N = side.length - 1
  s.glossy(0.7, () =>
    s.loft(
      side.map((x, i) => ({ x, p: i && i < N ? full : nose })),
      (i, j) => {
        // (windscreens at both ends, the doors and windows of the cabs, and the louvres before the engine)
        const end = i === 0 || i === N - 1
        if (i < 0 || i >= N) return [j === 2 ? CREAM : ORANGE, 0, 0.5]
        if (j === 2) return [CREAM, 0, 0.6]
        if (j < 2) return [ORANGE, 0, 0.6]
        if (j === 3) return end || i === 2 || i === N - 3 ? [GLASS, 0, 1] : i === 5 || i === 9 || i === 7 ? [0x4a4f55, 0, 0] : [ORANGE, 0, 0.6]
        if (end) return j < 7 ? [GLASS, 0, 1] : [ROOF, 0, 0.2]
        return j === 4 ? [ORANGE, 0, 0.4] : [ROOF, 0, 0.1]
      },
    ),
  )
  s.box(0, 0.82, 0, 2 * LOCO - 0.5, 0.28, 2.5, 0x2a2c30)
  s.box(0, 0.62, 0, 4.6, 0.62, 2.4, 0x35383c)
  for (const e of [-1, 1]) {
    s.box(e * (LOCO + 0.02), 0.86, 0, 0.14, 0.34, 2.3, 0xc9a227).box(e * (LOCO + 0.24), 0.86, 0, 0.5, 0.16, 0.22, 0x1c1d20)
    s.box(e * (LOCO - 0.2), 0.46, 0, 0.14, 0.36, 2.1, 0x2a2c30)
    both((d) => s.as(e > 0 ? PART.head : d < 0 ? PART.tailL : PART.tailR, [0, 0, 0], () => s.box(e * (LOCO + 0.02), 1.55, d * 0.92, 0.08, 0.2, 0.34, e > 0 ? 0xf1f3f4 : 0x7d1512)))
    s.as(e > 0 ? PART.head : PART.body, [0, 0, 0], () => s.box(e * (LOCO - 0.82), 3.52, 0, 0.2, 0.18, 0.5, 0xf1f3f4))
    bogie(s, e * 5.9, [-1.65, 0, 1.65], 0.48, fine)
  }
  // (the fans and the exhaust on its roof)
  for (const x of [-3.6, -2.2, 3.4]) fine && s.bar([x, 3.66, 0], [x, 3.78, 0], 0.52, 0.5, 0x23272b, 0, 10)
  s.box(0.6, 3.75, 0, 1.3, 0.14, 0.5, 0x23272b)
  return s.geometry(0.5)
}
function coach(fine = true) {
  const s = sculpt(),
    BLUE = 0x2d5591,
    DEEP_ = 0x24457a,
    YELLOW = 0xf0b93a,
    WHITE = 0xe6eaec,
    ROOF = 0xc3c9cc,
    half = [[0.98, 1.34], [1.3, 1.4], [1.62, 1.4], [1.78, 1.4], [1.98, 1.4], [2.72, 1.4], [3.02, 1.38], [3.36, 1.16], [3.6, 0.7], [3.68, 0]],
    // from the end: a wall, a door, a window of the corridor, and the windows of the seats
    xs = [-COACH, -10.35, -9.55, -9.1],
    kinds_ = ['wall', 'door', 'wall']
  for (let x = -8.6; x < 8.5; x += 1.72) {
    xs.push(x, x + 1.32)
    kinds_.push('wall', 'pane')
  }
  xs.push(9.1, 9.55, 10.35, COACH)
  kinds_.push('wall', 'wall', 'door', 'wall')
  const paint = (i, j) => {
    const what = kinds_[i] || 'wall'
    if (j > 6) return [ROOF, 0, 0]
    if (j === 6) return [WHITE, 0, 0.2]
    if (what === 'door' && j > 0) return [j === 4 ? GLASS : DEEP_, 0, j === 4 ? 0.8 : 0.3]
    if (j === 4 || j === 5) return j === 4 && what === 'pane' ? null : [WHITE, 0, 0.4]
    return [j === 2 ? YELLOW : BLUE, 0, 0.4]
  }
  s.loft(xs.map((x) => ({ x, p: half })), paint)
  // (the panes: lit up at dusk)
  s.as(PART.head, [0, 0, 0], () =>
    s.glossy(0.9, () => {
      for (let x = -8.6; x < 8.5; x += 1.72)
        both((d) => {
          const q = [[x, 1.98, 1.395 * d], [x + 1.32, 1.98, 1.395 * d], [x + 1.32, 2.72, 1.395 * d], [x, 2.72, 1.395 * d]]
          s.face(d > 0 ? q : q.reverse(), GLASS)
        })
    }),
  )
  s.box(0, 0.86, 0, 2 * COACH - 0.6, 0.24, 2.4, 0x2a2c30)
  s.box(-2.4, 0.56, 0.62, 3.4, 0.5, 1.0, 0x3a3d41).box(2.0, 0.58, -0.62, 2.6, 0.46, 1.0, 0x3a3d41).box(2.9, 0.6, 0.66, 1.5, 0.42, 0.9, 0x33363a)
  for (const e of [-1, 1]) {
    // the way through to the next one
    s.box(e * (COACH + 0.16), 2.16, 0, 0.36, 2.1, 1.24, 0x202225)
    s.box(e * (COACH + 0.1), 0.86, 0, 0.6, 0.16, 0.22, 0x1c1d20)
    both((d) => s.box(e * (COACH - 0.55), 0.62, d * 1.14, 0.7, 0.05, 0.4, 0x3a3d41))
    bogie(s, e * 7.5, [-1.1, 1.1], 0.43, fine)
  }
  both((d) => s.as(d < 0 ? PART.tailL : PART.tailR, [0, 0, 0], () => s.box(-COACH - 0.02, 1.5, d * 1.05, 0.06, 0.18, 0.2, 0x7d1512)))
  if (fine) for (const x of [-7.2, -3.6, 0, 3.6, 7.2]) s.box(x, 3.73, 0, 0.8, 0.12, 0.6, 0xaeb4b8)
  return s.geometry(0.5)
}
// ---- and how it runs ----
const trains = (() => {
  if (!REAL || !lines.length) return null
  const rail = lines[0],
    ri = rails.indexOf(rail),
    L = rail.length,
    halt = stationOn(rail),
    COACHES = 6,
    CRUISE = 0.4, // 60 km/h
    PULL = 0.011,
    BRAKE = 0.016,
    HEAD = 0.0062, // how high the top of the rails lies over the track
    more = { scale: CS, heavy: 400, roll: 0.45 * LEN, seat: [0, 0], train: true },
    engine = kind('train', { far: () => locomotive(false), near: locomotive, most: 1, close: 1, away: 1, long: LOCO * LEN, wide: 1.4 * LEN, high: 3.7, ...more }),
    coaches = kind('coach', { far: () => coach(false), near: coach, most: COACHES, close: COACHES, away: COACHES, long: COACH * LEN, wide: 1.4 * LEN, high: 3.7, ...more }),
    cars = [],
    // the streets of the city that cross it on the level, and how far along
    gates = levelGates.filter((g) => g.rail === ri),
    state = { n: 0, was: 0, v: 0, dir: 1, wait: 0, served: false, near: [], far: 99 }
  let long = 0
  for (let k = 0; k <= COACHES; k++) {
    const unit = k ? coaches.add(0xffffff) : engine.add(0xffffff),
      half = unit.kind.long
    unit.visible = false
    unit.o.rotation.order = 'YXZ'
    // off: from the front of the train to its middle; axle: from there to the middle of its bogies
    cars.push({ unit, off: long + half, axle: (k ? 7.5 : 5.9) * LEN, long: half, wide: unit.kind.wide, heavy: more.heavy, inertia: 1e4, x: 0, z: 0, h: 0, g: 0, y: 0, pitch: 0, vx: 0, vz: 0, r: 0, seen: false, rails: true, flank: k > 0 })
    long += 2 * half + 0.028
  }
  engine.map.m.visible = coaches.map.m.visible = false
  const spot = {}
  // where a car is while the front of the train is at n
  function place(car, n) {
    const m = n - state.dir * car.off
    spot.on = m > 0.45 && m < L - 0.45
    if (!spot.on) return spot
    const [f, b] = [m + state.dir * car.axle, m - state.dir * car.axle].map((e) => rail.at(e)),
      [yf, yb] = [riseAt(ri, m + state.dir * car.axle), riseAt(ri, m - state.dir * car.axle)]
    spot.x = (f[0] + b[0]) / 2
    spot.z = (f[1] + b[1]) / 2
    spot.h = atan2(b[1] - f[1], f[0] - b[0])
    spot.y = (yf + yb) / 2
    spot.pitch = atan2(yf - yb, 2 * car.axle)
    return spot
  }
  // somewhere down the line from you, on its way to you
  function set(x, z) {
    const [n] = locate(rail, x, z)
    state.dir = n < L * 0.35 ? -1 : n > L * 0.65 ? 1 : Math.random() < 0.5 ? 1 : -1
    state.n = state.was = clamp(n - state.dir * (13 + Math.random() * 9), 0, L)
    state.v = CRUISE
    state.wait = 0
    state.served = (state.n - halt) * state.dir > long / 2 - 0.01
    for (const c of cars) c.seen = false
  }
  // is all of it off the map?
  const gone = () => (state.dir > 0 ? state.n - L : -state.n) > long
  function run(dt) {
    const s = state
    s.was = s.n
    // (far from you its time runs faster, so that you need not wait for long until it comes again)
    dt *= 1 + 3 * clamp((s.far - 15) / 9, 0, 1)
    if (s.wait > 0) {
      s.v = 0
      if ((s.wait -= dt) > 0) return
      // out of sight at the end of the line: back it comes
      if (gone()) {
        s.dir = -s.dir
        s.n = s.was = s.dir > 0 ? 0 : L
        s.served = false
        s.v = CRUISE
        for (const c of cars) c.seen = false
      }
    }
    // to the station: its middle stops at the building
    const goal = (halt - s.n) * s.dir + long / 2,
      most = s.served || goal < 0 ? CRUISE : min(CRUISE, Math.sqrt(2 * BRAKE * max(goal - 0.001, 0)) + 0.002)
    s.v = min(s.v + PULL * dt, most)
    s.n += s.dir * s.v * dt
    if (!s.served && goal > 0 && goal < 0.004) {
      s.served = true
      s.v = 0
      s.wait = 24
    }
    if (gone()) s.wait = 12 + Math.random() * 20
  }
  return {
    cars, state, set, gates, halt, long,
    // for each step of the laws of motion: where its cars are, and how fast, for whoever is near it
    step(dt, x, z) {
      run(dt)
      const s = state,
        moved = (s.n - s.was) / dt
      s.near.length = 0
      s.far = 99
      for (const c of cars) {
        const p = place(c, s.n)
        c.on = p.on
        if (!p.on) continue
        const d = hypot(p.x - x, p.z - z)
        if (d < s.far) s.far = d
        c.vx = cos(p.h) * s.dir * moved
        c.vz = -sin(p.h) * s.dir * moved
        c.r = 0
        c.x = p.x
        c.z = p.z
        c.h = p.h
        c.g = p.y + HEAD
        c.pitch = p.pitch
        if (d < 1.6) s.near.push(c)
      }
      // the streets wait for it from some time before it comes until its last coach has passed
      for (const g of gates) {
        const to = (g.at - s.n) * s.dir
        g.shut = s.wait <= 0 && to < max(1.2, s.v * 11) && to > -long - 0.2
      }
      return s
    },
    // what you see of it, between two steps
    show(t) {
      const s = state,
        n = mix(s.was, s.n, t)
      for (const c of cars) {
        const p = place(c, n),
          { o } = c.unit
        c.unit.visible = p.on
        if (!p.on) continue
        o.position.set(p.x, p.y + HEAD, p.z)
        o.rotation.set(0, p.h, p.pitch)
        c.unit.roll = -(s.dir * n) / (0.45 * LEN)
      }
      return s
    },
    hide() {
      for (const c of cars) c.unit.visible = false
      for (const g of gates) g.shut = false
      state.near.length = 0
    },
  }
})()
