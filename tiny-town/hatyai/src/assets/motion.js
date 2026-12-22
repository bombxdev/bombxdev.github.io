// drive mode state (set up at the end of this file)
let drive = null
const movers = []
function model(parts) {
  const obj = new T.Group()
  for (const [x, y, z, w, h, d, color, shape = cube] of parts) {
    const part = new T.Mesh(shape, new T.MeshLambertMaterial({ color }))
    part.position.set(x, y, z)
    part.scale.set(w, h, d)
    part.castShadow = true
    obj.add(part)
  }
  scene.add(obj)
  return obj
}
const paint = [0xffc437, 0xc83824, 0x1e84a6, 0xfff2d9, 0x178a68]
// instanced fleets: every car, walker and boat shares one draw call per part
const fleets = []
function fleet(parts, capacity) {
  const meshes = parts.map(([, , , , , , , shape = cube]) => {
    const m = new T.InstancedMesh(shape, standard, capacity)
    m.castShadow = true
    m.frustumCulled = false
    m.count = 0
    scene.add(m)
    return m
  })
  const base = parts.map(([x, y, z, w, h, d]) => [new T.Vector3(x, y, z), new T.Vector3(w, h, d)])
  const f = { parts, meshes, base, units: [] }
  f.add = (colors = {}) => {
    const i = f.units.length
    if (i >= capacity) return null
    const u = { o: new T.Object3D(), visible: true, swing: 0 }
    parts.forEach((p, j) => {
      meshes[j].setColorAt(i, new T.Color(colors[j] ?? p[6]))
      meshes[j].instanceColor.needsUpdate = true
    })
    f.units.push(u)
    meshes.forEach((m) => (m.count = f.units.length))
    return u
  }
  fleets.push(f)
  return f
}
const zero = new T.Matrix4().makeScale(0, 0, 0),
  mA = new T.Matrix4(),
  mB = new T.Matrix4(),
  q0 = new T.Quaternion(),
  qS = new T.Quaternion(),
  zAxis = new T.Vector3(0, 0, 1)
function flushFleets() {
  for (const f of fleets) {
    f.units.forEach((u, i) => {
      if (!u.visible) return f.meshes.forEach((m) => m.setMatrixAt(i, zero))
      u.o.updateMatrix()
      f.base.forEach(([pos, size], j) => {
        const sw = f.parts[j][8]
        if (sw) qS.setFromAxisAngle(zAxis, sw * u.swing)
        mB.compose(pos, sw ? qS : q0, size)
        mA.multiplyMatrices(u.o.matrix, mB)
        f.meshes[j].setMatrixAt(i, mA)
      })
    })
    for (const m of f.meshes) m.instanceMatrix.needsUpdate = true
  }
}
const walkerParts = [
  [0, 0.32, 0, 0.16, 0.28, 0.18, 0xffffff],
  [0, 0.53, 0, 0.18, 0.19, 0.19, 0xffbf92, leaf],
  [0, 0.606, 0, 0.2, 0.12, 0.2, wood, leaf],
  [0, 0.102, 0.056, 0.075, 0.213, 0.07, 0x284057, cube, 1],
  [0, 0.102, -0.056, 0.075, 0.213, 0.07, 0x284057, cube, -1],
]
const walkers = fleet(walkerParts, 3000),
  shoppers = fleet([...walkerParts, [0.02, 0.27, 0.15, 0.1, 0.13, 0.06, 0xffffff]], 400)
// true scale: cars ~1.5x and people ~1.3x life size so they stay visible
const PS = REAL ? 0.08 : S < 1 ? S * 1.15 : 1,
  CS = REAL ? 0.15 : S < 1 ? S * 1.1 : 1
function person(bag) {
  const u = (bag ? shoppers : walkers).add({ 0: pick(paint) })
  if (u) u.o.scale.setScalar(PS)
  return u || { o: new T.Object3D(), visible: false, swing: 0 }
}
const wheels = (x) => [-1, 1].flatMap((s) => [-1, 1].map((v) => [s * x, 0.105, v * 0.226, 0.205, 0.208, 0.09, 0x302e31]))
const sedans = fleet(
  [
    [0, 0.2, 0, 1.02, 0.26, 0.49, 0xffffff],
    [0, 0.385, 0, 0.63, 0.21, 0.45, 0x294658],
    [0, 0.51, 0, 0.68, 0.07, 0.49, 0xffffff],
    [0.506, 0.24, 0, 0.032, 0.09, 0.34, ivory],
    ...wheels(0.33),
  ],
  1500,
)
const songthaews = fleet(
  [
    [0, 0.21, 0, 1.12, 0.26, 0.5, 0x2f63b0],
    [0.33, 0.42, 0, 0.42, 0.22, 0.46, 0x2f63b0],
    [0.36, 0.43, 0, 0.3, 0.16, 0.47, 0x294658],
    [-0.2, 0.47, 0, 0.72, 0.36, 0.48, 0xfff2d9],
    [-0.2, 0.68, 0, 0.78, 0.06, 0.52, 0x2f63b0],
    [0.566, 0.24, 0, 0.032, 0.09, 0.34, ivory],
    ...wheels(0.35),
  ],
  600,
)
// places where traffic is hidden: the fountain island and out-of-scale insets
const hideAt = town.landmarks
  .filter((l) => l.kind === 'fountain' || l.inset)
  .map((l) => {
    const [pw, pd] = KINDS[l.kind].plaza
    return [...l.at, (max(pw, pd) * (l._k || 1)) / 2 + (l.inset ? 1.3 : 0.1)]
  })
const hidden = (x, z) => hideAt.some(([u, v, r]) => hypot(x - u, z - v) < r)
const busy = (ri) => town.roadClass?.[ri] !== 'minor'
// ---- traffic lights: each junction cluster alternates two phases (roads crossing at ~90 degrees)
// each phase: green, amber, then a short all-red so the junction clears before the other phase goes
const CYCLE = 18
function lightOf(cl, phase, time) {
  const t = (((time + cl.shift) % CYCLE) + CYCLE) % CYCLE
  if (phase === 0) return t < 7 ? 'G' : t < 8.5 ? 'Y' : 'R'
  return t < 9 ? 'R' : t < 16 ? 'G' : t < 17.5 ? 'Y' : 'R'
}
const junctions = [...new Set(signalPoles.map((p) => p.cl))]
// where each busy road passes a signalled junction: its stop points along the road
const stopsOf = new Map()
for (const cl of junctions)
  for (const [ri, road] of roads.entries()) {
    if (!busy(ri) || !near(cl.x, cl.z, road.parts, 0.35)) continue
    const n = nearest(road, [cl.x, cl.z]),
      a = road.at(n)[2]
    if (!stopsOf.has(ri)) stopsOf.set(ri, [])
    stopsOf.get(ri).push({ n, cl, phase: Math.abs(cos(a - cl.a0)) > 0.707 ? 0 : 1 })
  }
// the stop line sits where the road meets the edge of the crossing roads (not at the junction centre, which
// on a wide crossing is out in the middle of the other traffic): one per direction of approach
for (const [ri, list] of stopsOf)
  for (const st of list) {
    const road = roads[ri],
      cross = []
    for (const [rj, other] of stopsOf)
      if (rj !== ri && other.some((o) => o.cl === st.cl && o.phase !== st.phase)) cross.push([roads[rj].parts, roadW(rj)[0] / 2 + 0.05])
    const clearOf = (m) => {
      const [x, z] = road.at(clamp(m, 0, road.length))
      return cross.every(([parts, r]) => closest(x, z, parts)[2] > r)
    }
    // the stretch of this road that lies on the crossing roads, searched around the junction
    let lo = Infinity,
      hi = -Infinity
    if (cross.length)
      for (let m = st.n - 1.5; m <= st.n + 1.5; m += 0.02)
        if (m >= 0 && m <= road.length && !clearOf(m)) {
          lo = min(lo, m)
          hi = max(hi, m)
        }
    // cars wait with their nose (about half a car, plus a little) short of the crossing
    const HALF = 0.1
    st.back = lo < Infinity ? st.n - lo + HALF : 0.22
    st.ahead = hi > -Infinity ? hi - st.n + HALF : 0.22
  }
// cars keep their place in a lane, queue behind each other and stop at red lights
const lanes = []
function lane(ri, road, side, dir = side) {
  const L = road.length,
    total = min(12, Math.floor(L / 3)),
    asphalt = roadW(ri)[1],
    up = lift[ri]
  const stops = (stopsOf.get(ri) || [])
    .map((s) => ({ ...s, d: dir > 0 ? s.n - s.back : L - s.n - s.ahead }))
    .filter((s) => s.d > 0.05)
    .sort((p, q) => p.d - q.d)
  const cars = []
  for (let i = 0; i < total; i++) {
    const c = pick(paint),
      car = random() < 0.3 ? songthaews.add() : sedans.add({ 0: c, 2: c })
    if (!car) continue
    car.o.scale.setScalar(CS)
    cars.push({ car, d: L - ((i + random() * 0.5) * L) / total, v: 0.42 + random() * 0.12 })
  }
  return { ri, road, side, dir, L, cars, stops, asphalt, up }
}
const GAP = 0.24
function driveLanes(time, dt) {
  for (const ln of lanes) {
    const { cars, L } = ln
    if (!cars.length) continue
    cars.sort((p, q) => q.d - p.d)
    cars.forEach((c, i) => {
      let target = c.d + c.v * dt
      for (const st of ln.stops) {
        if (st.d < c.d - 0.01 || st.d > target + 0.3) continue
        const light = lightOf(st.cl, st.phase, time)
        if (light === 'R' || (light === 'Y' && st.d - c.d > 0.15)) target = min(target, max(c.d, st.d))
      }
      const lead = i ? cars[i - 1].d : cars.length > 1 ? cars.at(-1).d + L : Infinity
      target = min(target, max(c.d, lead - GAP))
      c.d = target
    })
    for (const c of cars) if (c.d > L) c.d -= L
    for (const c of cars) {
      const m = ln.dir > 0 ? c.d : L - c.d
      const [x, z, a] = ln.road.at(clamp(m, 0, L), ln.side * ln.asphalt * 0.25)
      c.car.o.position.set(x, 0.151 * LV + ln.up(m) + roadY(x, z), z)
      c.car.o.rotation.y = a + (ln.dir === 1 ? 0 : PI)
      c.car.visible = !hidden(x, z) && c.d > 0.05 && c.d < L - 0.05
    }
  }
}
// signal lamps: red, amber, green per pole, lit by the junction's phase
const lampDisc = new T.CylinderGeometry(0.5, 0.5, 1, 16)
const lampMesh = new T.InstancedMesh(lampDisc, new T.MeshBasicMaterial(), max(1, signalPoles.length * 6))
lampMesh.count = signalPoles.length * 6
const LAMPS = [[0xff3b2f, 0x3a1512], [0xffc21a, 0x3a2e10], [0x2fe06a, 0x10301a]]
// round lamps (red on top) that show through both faces of each head
signalPoles.forEach((p, i) => {
  p.heads.forEach(([w, yc], h) => {
    for (let k = 0; k < 3; k++) {
      tmp.position.set(p.x + sin(p.a) * w, p.y + yc + 0.019 - k * 0.019, p.z + cos(p.a) * w)
      tmp.rotation.set(0, p.a, PI / 2)
      tmp.scale.set(0.015, 0.019, 0.015)
      tmp.updateMatrix()
      lampMesh.setMatrixAt(i * 6 + h * 3 + k, tmp.matrix)
      lampMesh.setColorAt(i * 6 + h * 3 + k, new T.Color(LAMPS[k][1]))
    }
  })
})
scene.add(lampMesh)
const lampColor = new T.Color()
let lastLight = -1
function paintLights(time) {
  const tick = Math.floor(time * 4)
  if (tick === lastLight) return
  lastLight = tick
  signalPoles.forEach((p, i) => {
    const on = { R: 0, Y: 1, G: 2 }[lightOf(p.cl, p.phase, time)]
    for (let h = 0; h < 2; h++) for (let k = 0; k < 3; k++) lampMesh.setColorAt(i * 6 + h * 3 + k, lampColor.set(LAMPS[k][k === on ? 0 : 1]))
  })
  if (lampMesh.instanceColor) lampMesh.instanceColor.needsUpdate = true
}
let lastDrive = null
movers.push((time) => {
  let dt = lastDrive === null ? 0 : time - lastDrive
  lastDrive = time
  if (dt < 0 || dt > 0.5) dt = 0.05
  driveLanes(time, dt)
  paintLights(time)
})
for (const [ri, road] of roads.entries()) {
  if (S >= 1 && ri >= 14) break
  const up = lift[ri],
    [kerb, asphalt] = roadW(ri)
  if (road.length < 4) continue
  const count =
    S < 1
      ? min(busy(ri) ? 10 : FULL ? 1 : 3, Math.floor(road.length / (busy(ri) ? 6 : FULL ? 14 : 10)))
      : min(12, Math.floor(road.length / 5))
  for (let i = 0; i < count; i++) {
    const obj = person(),
      side = i % 2 ? 1 : -1,
      speed = (0.43 + random() * 0.22) * (S < 1 ? 0.7 : 1)
    movers.push((time) => {
      const q = (i / count + (time * speed) / road.length) % 1
      const n = (side === 1 ? q : 1 - q) * road.length
      const [x, z, a] = road.at(n, side * (kerb / 2 - (REAL ? 0.03 : 0.12 * (S < 1 ? 1 : 2.1))))
      obj.o.position.set(x, 0.13 * LV + up(n) + hillAt(x, z) + 0.016 * PS * Math.abs(sin(time * 8 + i)), z)
      obj.o.rotation.y = a + (side === 1 ? 0 : PI)
      obj.swing = sin(time * 8 + i) * 0.57
      obj.visible = !hidden(x, z)
    })
  }
  if (road.length < 10 || !busy(ri)) continue
  if (REAL) {
    // OSM one-way ways run in their drawing direction: both lanes go the same way
    const one = town.roadOneway?.[ri]
    for (const side of [-1, 1]) lanes.push(lane(ri, road, side, one ? 1 : side))
    continue
  }
  for (const side of [-1, 1]) {
    const total = S < 1 ? min(14, Math.floor(road.length / 5)) : min(9, Math.floor(road.length / 4.6)),
      spacing = road.length / total
    for (let i = 0; i < total; i++) {
      const c = pick(paint),
        car = random() < 0.3 ? songthaews.add() : sedans.add({ 0: c, 2: c })
      if (!car) continue
      car.o.scale.setScalar(CS)
      const speed = 2.05 * (S < 1 ? 0.75 : 1)
      movers.push((time) => {
        const distance = (time * speed + i * spacing) % road.length
        const u = distance / road.length
        const n = road.length * (u + (0.65 * sin(2 * PI * u)) / (2 * PI))
        const m = side > 0 ? n : road.length - n
        const [x, z, a] = road.at(m, side * (S < 1 ? asphalt * 0.25 : 0.43))
        car.o.position.set(x, 0.151 + up(m) + hillAt(x, z), z)
        car.o.rotation.y = a + (side === 1 ? 0 : PI)
        car.visible = !hidden(x, z)
      })
    }
  }
}
const boats = fleet(
  [
    [0, 0.13, 0, 2.12, 0.24, 0.59, wood],
    [0, 0.25, 0, 1.88, 0.1, 0.48, ivory],
    [-0.24, 0.52, 0, 1.03, 0.49, 0.41, 0x277579],
    [-0.24, 0.79, 0, 1.32, 0.12, 0.65, gold],
    [0.62, 0.43, 0, 0.25, 0.28, 0.26, 0xe55b23],
    [0.62, 0.63, 0, 0.21, 0.19, 0.21, 0xffcc97, leaf],
    [-1.29, 0.019, 0.37, 0.97, 0.018, 0.066, 0xacebe1],
    [-1.29, 0.019, -0.37, 0.97, 0.018, 0.066, 0xacebe1],
  ],
  80,
)
for (const [ri, river] of rivers.entries()) {
  if (S >= 1 ? ri >= 4 || river.length < 5 : river.length < 20) continue
  const w = riverW(ri)[2]
  for (const side of [-1, 1])
    for (let k = 0; k < (S < 1 ? max(1, Math.floor(river.length / 60)) : 1); k++) {
      const boat = boats.add({ 3: side === 1 ? gold : 0xd44b32 })
      if (!boat) continue
      if (S < 1) boat.o.scale.setScalar(REAL ? clamp(w * 0.2, 0.08, 0.14) : clamp(w * 0.42, 0.4, 0.75))
      const off = S < 1 ? side * w * 0.22 : side * 0.98,
        shift = k / max(1, Math.floor(river.length / 60))
      movers.push((time) => {
        const q = (0.29 + shift + (time * 1.32 * (S < 1 ? 0.6 : 1)) / river.length) % 1
        const [x, z, a] = river.at((side > 0 ? q : 1 - q) * river.length, off)
        boat.o.position.set(x, 0.091 * LV + hillAt(x, z) + sin(time * 3) * 0.024 * LV, z)
        boat.o.rotation.y = a + (side === 1 ? 0 : PI)
        boat.visible = !near(x, z, streets, REAL ? 0.15 : S < 1 ? 0.5 : 1.05)
      })
    }
}
// ---- Hat Yai additions: train, plaza life, labels ----
function scaled(k, parts) {
  const obj = model(parts)
  obj.scale.setScalar(k)
  return obj
}
function heading(obj, x0, z0, x1, z1) {
  if (hypot(x1 - x0, z1 - z0) > 1e-5) obj.rotation.y = atan2(-(z1 - z0), x1 - x0)
}
const smooth = (f) => f * f * (3 - 2 * f)
for (const rail of S < 1 ? rails.filter((r) => r.length > 40).slice(0, 2) : rails.slice(0, 2)) {
  const st = town.landmarks.find((l) => l.kind === 'station')
  let stop = rail.length / 2
  if (st) {
    let best = Infinity
    for (let n = 0; n < rail.length; n += 0.1) {
      const [x, z] = rail.at(n),
        d = hypot(x - st.at[0], z - st.at[1])
      if (d < best) [best, stop] = [d, n]
    }
  }
  const cars = [],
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
  }
  const travel = S < 1 ? 15 : 11,
    dwell = 6,
    rest = 3,
    period = 2 * travel + dwell + rest,
    over = count * gap + 6 * RS
  movers.push((time) => {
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
      car.visible = n > 0.6 && n < rail.length - 0.6
      if (!car.visible) return
      const [x, z, a] = rail.at(clamp(n, 0, rail.length))
      car.position.set(x, REAL ? 0.025 : 0.17, z)
      car.rotation.y = a + (dir > 0 ? 0 : PI)
    })
  })
}
// fountain jets
for (const l of town.landmarks)
  if (l.kind === 'fountain') {
    const jets = [],
      k = l._k || 1
    for (let i = 0; i < 7; i++) {
      const t = (i / 6) * 2 * PI,
        r = i ? 0.95 * k : 0
      jets.push([model([[0, 0.5, 0, 0.09 * k, 1, 0.09 * k, 0xc9f4ee]]), l.at[0] + cos(t) * r, l.at[1] + sin(t) * r, i])
    }
    movers.push((time) => {
      for (const [m, x, z, i] of jets) {
        const h = i ? 0.55 + 0.35 * Math.abs(sin(time * 1.6 + i)) : 1.3 + 0.3 * sin(time * 2.3)
        m.position.set(x, (i ? 0.5 : 1.55) * k, z)
        m.scale.set(1, h * k, 1)
      }
    })
  }
// aircraft at the airport
function plane(tail) {
  return model([
    [0, 0.45, 0, 2.6, 0.34, 0.34, 0xf4f6f8],
    [1.38, 0.45, 0, 0.3, 0.26, 0.26, 0xf4f6f8, leaf],
    [1.2, 0.52, 0, 0.25, 0.1, 0.3, 0x294658],
    [0.05, 0.38, 0, 0.55, 0.05, 2.7, 0xdfe5ea],
    [-1.15, 0.85, 0, 0.42, 0.62, 0.06, tail],
    [-1.15, 0.5, 0, 0.32, 0.05, 1.1, 0xdfe5ea],
    ...[-0.75, 0.75].map((w) => [0.25, 0.27, w, 0.48, 0.17, 0.17, 0x9aa0a6]),
    [0.9, 0.14, 0, 0.06, 0.2, 0.06, 0x30343a],
    ...[-0.3, 0.3].map((w) => [-0.05, 0.14, w, 0.08, 0.2, 0.08, 0x30343a]),
  ])
}
for (const l of town.landmarks)
  if (l.kind === 'airport') {
    const a = ((l.yaw || 0) * PI) / 180,
      c = cos(a),
      sn = sin(a),
      [lx, lz] = l.at,
      k = l._k || 1,
      y0 = l._y || 0
    const place = (u, w) => [lx + (c * u + sn * w) * k, lz + (-sn * u + c * w) * k]
    for (const [u, tail] of [[-3, 0x6b3fa0], [3, 0x1e84a6]]) {
      const p = plane(tail),
        [x, z] = place(u, -2.6)
      p.scale.setScalar(k)
      p.position.set(x, y0 + 0.1 * k, z)
      p.rotation.y = a - PI / 2
    }
    const land = plane(0xc8382c),
      up = plane(0x178a68),
      period = 26
    land.scale.setScalar(k)
    up.scale.setScalar(k)
    // waypoints in airport-local coordinates [u, w, y]
    const lerp3 = (p, q, f) => p.map((v, i) => mix(v, q[i], f))
    const path = (keys, t) => {
      for (let i = 1; i < keys.length; i++)
        if (t <= keys[i][0]) {
          const f = (t - keys[i - 1][0]) / (keys[i][0] - keys[i - 1][0])
          return lerp3(keys[i - 1][1], keys[i][1], keys[i][2] ? keys[i][2](f) : f)
        }
      return keys.at(-1)[1]
    }
    const easeOut = (f) => 1 - (1 - f) ** 2,
      easeIn = (f) => f * f
    const landing = [
      [0, [70, 4.2, 12]],
      [8, [11, 4.2, 0.1]],
      [12, [-9, 4.2, 0.1], easeOut],
      [14, [-11, 0.9, 0.1]],
      [17, [-6, 0.9, 0.1]],
      [18, [-6, -1.2, 0.1]],
      [26, [-6, -1.2, 0.1]],
    ]
    const takeoff = [
      [0, [6, -1.2, 0.1]],
      [3, [9, 0.9, 0.1]],
      [5, [12, 4.2, 0.1]],
      [6, [12, 4.2, 0.1]],
      [12, [-6, 4.2, 0.1], easeIn],
      [20, [-70, 4.2, 14], easeIn],
      [26, [-70, 4.2, 14]],
    ]
    const fly = (obj, keys, t) => {
      const [u, w, y] = path(keys, t),
        [u1, w1, y1] = path(keys, t + 0.05)
      const [x, z] = place(u, w),
        [x1, z1] = place(u1, w1)
      obj.position.set(x, y0 + y * k, z)
      // an inset airport keeps its planes inside the card
      obj.visible = l.inset
        ? Math.abs(u) < 14 && t < 25.5
        : Math.abs(x) < W / 2 + 1 && Math.abs(z) < D / 2 + 1 && t < 25.5
      if (hypot(x1 - x, z1 - z) > 1e-4) obj.rotation.y = atan2(-(z1 - z), x1 - x)
      obj.rotation.z = clamp((y1 - y) * 3, -0.25, 0.25)
    }
    movers.push((time) => {
      fly(land, landing, time % period)
      fly(up, takeoff, (time + 13) % period)
    })
  }
// no airport on the board: airliners pass over the town now and then on the way to or from Hat Yai airport
// (about 12 km south-west), at true size and a few hundred metres up
if (REAL && !town.landmarks.some((l) => l.kind === 'airport')) {
  const beacon = new T.MeshBasicMaterial({ color: 0xff3b30 })
  const routes = [
    // arrival: in from the north-east, descending towards the airport in the south-west
    { from: [W * 0.62, -D * 0.6, 26], to: [-W * 0.62, D * 0.62, 9], tail: 0xc8382c, offset: 0 },
    // departure: out of the south-west, climbing away to the north
    { from: [-W * 0.6, D * 0.5, 7], to: [W * 0.1, -D * 0.68, 30], tail: 0x1e84a6, offset: 40 },
  ]
  const period = 80,
    pass = 38
  for (const r of routes) {
    const p = plane(r.tail)
    p.scale.setScalar(0.42)
    const strobe = new T.Mesh(cube, beacon)
    strobe.scale.set(0.12, 0.12, 0.12)
    strobe.position.set(0, 0.7, 0)
    p.add(strobe)
    const [x0, z0, y0] = r.from,
      [x1, z1, y1] = r.to
    p.rotation.y = atan2(-(z1 - z0), x1 - x0)
    movers.push((time) => {
      const f = ((time + r.offset) % period) / pass
      p.visible = f <= 1
      if (!p.visible) return
      p.position.set(mix(x0, x1, f), mix(y0, y1, f), mix(z0, z1, f))
      p.rotation.z = Math.sign(y1 - y0) * 0.06
      strobe.visible = dusk && time % 1.2 < 0.15
    })
  }
}
// street lamps glow at dusk (soft points, kept a fixed size on the ground as the camera zooms)
const glowTex = (() => {
  const c = document.createElement('canvas')
  c.width = c.height = 64
  const g = c.getContext('2d'),
    r = g.createRadialGradient(32, 32, 0, 32, 32, 32)
  r.addColorStop(0, 'rgba(255,240,200,1)')
  r.addColorStop(0.25, 'rgba(255,200,110,0.55)')
  r.addColorStop(1, 'rgba(255,170,60,0)')
  g.fillStyle = r
  g.fillRect(0, 0, 64, 64)
  return new T.CanvasTexture(c)
})()
const glowGeo = new T.BufferGeometry()
glowGeo.setAttribute('position', new T.Float32BufferAttribute(lampGlows, 3))
const glowMat = new T.PointsMaterial({ map: glowTex, size: 8, sizeAttenuation: false, transparent: true, depthWrite: false, blending: T.AdditiveBlending })
const glows = new T.Points(glowGeo, glowMat)
glows.visible = false
glows.frustumCulled = false
scene.add(glows)
// cable car cabins
for (const c of cables) {
  const cabins = [0, 1, 2].map(() =>
    model([
      [0, -0.35, 0, 0.55, 0.5, 0.5, 0xe8732a],
      [0, -0.3, 0, 0.57, 0.2, 0.52, 0x9fd2e8],
      [0, 0, 0, 0.04, 0.5, 0.04, 0x30343a],
    ]),
  )
  cabins.forEach((cab) => cab.scale.setScalar(REAL ? 0.15 : max(S, 0.6)))
  movers.push((time) => {
    cabins.forEach((cab, i) => {
      const f = (time / 14 + i / 3) % 1,
        g = f < 0.5 ? f * 2 : 2 - f * 2
      cab.position.set(mix(c.from[0], c.to[0], g), mix(c.from[1], c.to[1], g) + (0.25 - 0.3 * sin(PI * g)) * Q, mix(c.from[2], c.to[2], g))
    })
  })
}
const crowds = {
  market: { n: 9, c: [0, 2.6], r: [3.4, 0.8], v: 0.32 },
  station: { n: 6, c: [0, -2.7], r: [4.2, 0.35], v: 0.25 },
  school: { n: 10, c: [1.3, 1.45], r: [2.5, 1.3], v: 0.75 },
  mall: { n: 7, c: [0.6, 3.95], r: [3.2, 0.3], v: 0.28 },
  temple: { n: 3, c: [0, 2.3], r: [2.1, 0.3], v: 0.2 },
  church: { n: 3, c: [0, 2.4], r: [2.1, 0.3], v: 0.2 },
  police: { n: 3, c: [-0.6, 1.9], r: [2.2, 0.3], v: 0.18 },
  clocktower: { n: 4, c: [0, 0], r: [1.75, 1.75], v: 0.22 },
  reclining: { n: 5, c: [0, 2.6], r: [3.6, 0.25], v: 0.16 },
  airport: { n: 6, c: [0, -7.25], r: [5.5, 0.2], v: 0.3 },
  hospital: { n: 6, c: [-1.2, 2.6], r: [2.6, 0.4], v: 0.2 },
  bus: { n: 8, c: [2.0, -1.6], r: [3.4, 0.4], v: 0.22 },
  central: { n: 8, c: [0, 3.0], r: [4.3, 0.3], v: 0.3 },
  university: { n: 7, c: [1.2, 1.3], r: [2.0, 1.0], v: 0.3 },
  buddha: { n: 5, c: [0, 2.6], r: [2.6, 0.5], v: 0.15 },
  floating: { n: 8, c: [0, 2.0], r: [4.0, 0.35], v: 0.25 },
  stadium: { n: 10, c: [0, 0], r: [3.2, 1.8], v: 0.8, small: true },
}
for (const l of town.landmarks) {
  const cr = crowds[l.kind]
  if (!cr || (REAL && !l._model)) continue
  const a = ((l.yaw || 0) * PI) / 180,
    c = cos(a),
    sn = sin(a),
    [lx, lz] = l.at,
    k = l._k || 1
  const place = (u, w) => [lx + (c * u + sn * w) * k, lz + (-sn * u + c * w) * k]
  for (let i = 0; i < cr.n; i++) {
    const bag = random() < 0.5 && l.kind === 'market'
    const obj = person(bag),
      phase = random() * 2 * PI,
      dir = random() < 0.5 ? -1 : 1,
      speed = cr.v * (0.7 + random() * 0.6),
      wobble = random()
    if (l.kind === 'school' || cr.small) obj.o.scale.multiplyScalar(0.8)
    const pos = (t) => {
      const q = phase + dir * t * speed
      const pause = l.kind === 'market' || l.kind === 'mall' ? 0.5 * sin(t * 0.6 + wobble * 9) : 0
      const qq = q - max(0, pause) * 0.6
      const u = cr.c[0] + cr.r[0] * cos(qq),
        w = cr.c[1] + cr.r[1] * sin(qq) * (0.6 + 0.4 * wobble)
      return place(u, w)
    }
    movers.push((time) => {
      const [x, z] = pos(time),
        [x1, z1] = pos(time + 0.05)
      const y = (l._y || 0) + (l.kind === 'station' ? 0.44 * k : l.kind === 'floating' ? 0.29 * k : l.inset ? 0.06 : REAL ? 0.01 : 0.094)
      obj.o.position.set(x, y + 0.016 * Math.abs(sin(time * 8 + i)), z)
      heading(obj.o, x, z, x1, z1)
      const moving = hypot(x1 - x, z1 - z) > 0.002
      obj.swing = moving ? sin(time * 8 + i) * 0.57 : 0
    })
  }
}
// ---- labels: landmarks, places by category, roads and water, shown by zoom level ----
const labelLayer = document.createElement('div')
labelLayer.id = 'labels'
document.body.append(labelLayer)
const labels = []
const tall = {
  mall: 10.8, station: 5, school: 4.4, market: 3.8, temple: 6.8, church: 8, police: 4.2, clocktower: 10,
  fountain: 2.6, reclining: 5.4, airport: 6.4, central: 4.2, university: 6.2, buddha: 6.4, floating: 3.4, stadium: 5,
  hospital: 8.4, bus: 3, chuechang: 33,
}
const cats = new Map((town.placeCategories || []).map((c) => [c.id, c]))
const off = new Set(JSON.parse(localStorage.getItem('tinyTownOff') || '[]'))
// minZoom: the zoom from which a label may show (1 = whole board)
function addLabel(text, x, y, z, minor, o = {}) {
  const el = document.createElement('div')
  el.style.display = 'none'
  const cat = o.cat || (minor ? 'road' : 'landmark')
  el.className = 'pin' + (minor ? ' minor' : '') + (o.icon ? ' poi' : '') + (cat === 'water' ? ' water' : '')
  if (o.icon) {
    const i = document.createElement('i')
    i.textContent = o.icon
    el.append(i)
  }
  el.append(text)
  labelLayer.append(el)
  const lb = { el, p: new T.Vector3(x, y, z), minor, cat, minZoom: o.minZoom ?? (minor ? 3 : 0), name: text, at: [x, z], on: false }
  if (o.fly !== false)
    el.onclick = () => {
      flyTo(x, z, max(view.zoom, o.zoomTo || (REAL ? 28 : 6)))
      card(text, o.caption || cats.get(cat)?.name || '')
    }
  labels.push(lb)
  return lb
}
// a landmark is a place to visit; other modelled buildings (school, police, hospital ...) carry the label of
// their place category, so they look like the other places and follow that category's switch
for (const l of town.landmarks)
  if (l.name) {
    const place = l.cat && l.cat !== 'landmark' ? cats.get(l.cat) : null
    addLabel(
      l.name,
      l.at[0],
      l._top ?? (l._y || 0) + (tall[l.kind] || 5) * (l._k || 1) + (REAL ? 0.08 : 0.3),
      l.at[1],
      false,
      place
        ? { cat: l.cat, icon: place.icon || '•', minZoom: 5, caption: place.name, zoomTo: l.kind === 'university' ? 12 : 30 }
        : { cat: 'landmark', caption: l.caption, zoomTo: l.inset ? 3 : REAL ? (l.kind === 'university' ? 12 : 30) : 6 },
    )
  }
for (const pk of town.peaks || []) addLabel(pk.name, pk.at[0], hillAt(...pk.at) + (REAL ? 0.1 : 0.4), pk.at[1], false, { cat: 'landmark', zoomTo: 10 })
for (const h of hills) if (h.name) addLabel(h.name, h.at[0] + h.r[0] * 0.35, h.h * 0.7, h.at[1] + h.r[1] * 0.3, false)
for (const o of town.labels || []) addLabel(o.text, o.at[0], REAL ? 0.2 : o.y || 1, o.at[1], o.minor ?? false, { cat: 'landmark', minZoom: 3 })
for (const sp of spans)
  if (sp.name) {
    const [x, z] = roads[sp.road].at((sp.n0 + sp.n1) / 2)
    addLabel(sp.name, x, REAL ? 0.35 : 2.4, z, true, { cat: 'road', minZoom: 4 })
  }
const IMPORTANT = new Set(['gov', 'school', 'temple', 'mosque', 'shrine', 'hospital', 'market', 'mall', 'transit', 'landmark'])
const placeLabels_ = (filter) => {
  for (const p of town.places || [])
    if (filter(p)) {
      const c = cats.get(p.cat) || {}
      addLabel(p.name, p.at[0], hillAt(...p.at) + 0.12, p.at[1], false, {
        cat: p.cat, icon: c.icon || '•', minZoom: IMPORTANT.has(p.cat) ? 5 : p.cat === 'food' ? 12 : 8, caption: c.name,
      })
    }
}
placeLabels_((p) => IMPORTANT.has(p.cat))
// road names: every named piece, repeated along long roads; minor streets only when close
const roadZoom = (i) => ({ major: 2.2, mid: 5, minor: 11 })[town.roadClass?.[i] || 'major']
const named = (town.roadNames || []).map((n, i) => [n, i]).filter(([n]) => n)
const roadSeen = new Map()
const roadLabel = (i) => {
  const r = roads[i],
    name = town.roadNames[i]
  if (S >= 1 || !REAL) return
  const every = { major: 22, mid: 14, minor: 6 }[town.roadClass?.[i] || 'major']
  const count = max(1, Math.round(r.length / every))
  if (r.length < 1.2) return
  for (let k = 0; k < count; k++) {
    const [x, z] = r.at((r.length * (k + 0.5)) / count)
    // the two carriageways of a divided road (and pieces of one road) share one name label nearby
    const seen = roadSeen.get(name) || []
    if (seen.some(([px, pz]) => hypot(px - x, pz - z) < every * 0.6)) continue
    seen.push([x, z])
    roadSeen.set(name, seen)
    addLabel(name, x, hillAt(x, z) + 0.03, z, true, { cat: 'road', minZoom: roadZoom(i) * (k ? 1.6 : 1), zoomTo: 30 })
  }
}
if (REAL) {
  for (const [, i] of named) if (town.roadClass[i] === 'major') roadLabel(i)
} else {
  // one label per name, on its longest piece (major roads only on true-scale plans)
  const labelled = (i) => S >= 1 || (!FULL && busy(i)) || town.roadClass?.[i] === 'major' ||
    (town.roadClass?.[i] === 'mid' && roads[i].length > 8 && !/ซอย|Soi/.test(town.roadNames[i]))
  const best = new Map()
  for (const [name, i] of named) if (labelled(i) && (!best.has(name) || roads[best.get(name)].length < roads[i].length)) best.set(name, i)
  for (const [name, i] of best) {
    const r = roads[i],
      [x, z] = r.at(r.length * (i === 0 ? 0.72 : S < 1 ? 0.5 : 0.36))
    addLabel(name, x, 0.3, z, true)
  }
}
{
  const best = new Map()
  ;(town.riverNames || []).forEach((name, i) => {
    if (name && (!best.has(name) || rivers[best.get(name)].length < rivers[i].length)) best.set(name, i)
  })
  for (const [name, i] of best) {
    const r = rivers[i],
      [x, z] = r.at(r.length * (S < 1 ? 0.4 : 0.18))
    addLabel(name, x, REAL ? 0.05 : 0.3, z, true, { cat: 'water', minZoom: 2 })
  }
}
if (rails[0]) {
  const [x, z] = rails[0].at(rails[0].length * 0.2)
  addLabel('ทางรถไฟสายใต้', x, REAL ? 0.05 : 0.4, z, true, { cat: 'road', minZoom: 2 })
}
if (REAL) for (const [, i] of named) if (town.roadClass[i] === 'mid') roadLabel(i)
placeLabels_((p) => !IMPORTANT.has(p.cat))
if (REAL) for (const [, i] of named) if (town.roadClass[i] === 'minor') roadLabel(i)
const projected = new T.Vector3()
// earlier labels win; a label that would cover one already placed stays hidden
// the title card, search box, buttons and bottom bar: no label goes under them
const UI_BOXES = ['main', '#search', '#mapui', 'nav', '#stop', '#layers', '#shotbar']
function placeLabels() {
  const taken = [],
    zoomNow = view.zoom
  for (const sel of UI_BOXES) {
    const el = document.querySelector(sel)
    // fixed elements have no offsetParent: a hidden one simply has an empty box
    if (!el) continue
    const r = el.getBoundingClientRect()
    if (r.width && r.height) taken.push([r.left - 4, r.top - 4, r.right + 4, r.bottom + 4])
  }
  for (const lb of labels) {
    const { el, p, minor } = lb
    let on = zoomNow >= lb.minZoom && !off.has(lb.cat) && !(minor && document.body.classList.contains('clean') && lb.cat !== 'landmark')
    let sx = 0,
      sy = 0
    if (on) {
      projected.copy(p).project(drive ? chase : camera)
      sx = (projected.x * 0.5 + 0.5) * innerWidth
      sy = (-projected.y * 0.5 + 0.5) * innerHeight
      on = sx > -80 && sx < innerWidth + 80 && sy > -40 && sy < innerHeight + 40
      // driving: only nearby landmarks and places in front of the car
      if (drive) on = on && projected.z < 1 && (lb.cat === 'landmark' || p.distanceTo(chase.position) < 6) && lb.cat !== 'road'
    }
    if (on) {
      if (!lb.w) {
        el.style.display = ''
        lb.on = true
        lb.w = el.offsetWidth || 80
        lb.h = el.offsetHeight || 22
      }
      const box = [sx - lb.w / 2, sy - lb.h, sx + lb.w / 2, sy]
      on = !taken.some((t) => box[0] < t[2] + 2 && box[2] > t[0] - 2 && box[1] < t[3] + 2 && box[3] > t[1] - 2)
      if (on) taken.push(box)
    }
    if (on !== lb.on || (!on && lb.w && el.style.display !== 'none')) el.style.display = on ? '' : 'none'
    lb.on = on
    if (on) el.style.transform = `translate(${sx.toFixed(1)}px,${sy.toFixed(1)}px) translate(-50%,-100%)`
  }
}
const params = new URLSearchParams(location.search)
let lastFrame = ''
const view = { x: 0, z: 0, yaw: -0.24, elevation: 0.72, zoom: 1 }
const MAXZOOM = REAL ? 90 : S < 1 ? 24 : 12
function homeAngle() {
  // the board as it is, north up, on every screen; a compass shows the direction when the camera turns
  return 0
}
view.yaw = homeAngle()
// ?top: straight down with north up, for checking the plan against a map
if (params.has('top')) Object.assign(view, { yaw: 0, elevation: PI / 2 - 0.0001 })
const initial = { ...view }
let paused = matchMedia('(prefers-reduced-motion: reduce)').matches,
  tour = false,
  dusk = false,
  time = 0,
  start = 0,
  previous = 0
const pressed = (name, value) => $('#' + name).setAttribute('aria-pressed', String(value))
function setTour(on) {
  tour = on
  start = time
  pressed('tour', tour)
  if (!on) showStop(-1)
}
function light(on) {
  dusk = on
  pressed('light', on)
  document.body.classList.toggle('dusk', on)
  sky.color.set(on ? 0x98adff : 0xfff9ed)
  sky.groundColor.set(on ? 0x917cab : 0xffddbf)
  sky.intensity = on ? 1.02 : 1.85
  sun.color.set(on ? 0xffad83 : 0xffedce)
  sun.intensity = on ? 0.63 : 2.25
  glass.emissive.set(on ? 0xffad44 : 0)
  lamp.emissive.set(on ? 0xffd27a : 0)
  windowGlow.value = on ? 1 : 0
  glows.visible = on
}
function pause(on) {
  paused = on
  pressed('pause', on)
  $('#pause').textContent = on ? 'เล่น' : 'หยุด'
}
function toggleClean() {
  document.body.classList.toggle('clean')
}
$('#tour').onclick = () => {
  setTour(!tour)
  if (tour) pause(false)
}
$('#home').onclick = () => {
  setTour(false)
  fly = null
  Object.assign(view, initial, { yaw: homeAngle() })
}
$('#pause').onclick = () => pause(!paused)
$('#light').onclick = () => light(!dusk)
addEventListener('keydown', (e) => {
  if (e.target.tagName === 'INPUT') return
  if (e.key.toLowerCase() === 'h') toggleClean()
  if (e.key === 'Escape') $('#home').click()
  if (e.key === '+' || e.key === '=') zoomAt(1.6)
  if (e.key === '-') zoomAt(1 / 1.6)
})
const stops = town.landmarks.filter((l) => l.tour !== false && (!l.cat || l.cat === 'landmark'))
const targets = [
  [0, 0],
  ...stops.map((l) => l.view || l.at),
  town.mainStreet?.at || roads[0].at(roads[0].length * 0.48).slice(0, 2),
]
const info = [
  { name: 'ภาพรวมเมือง', caption: town.subtitle },
  ...stops,
  { name: town.mainStreet?.name || (town.roadNames || [])[0] || 'ถนนสายหลัก', caption: 'รถ สองแถว ไฟจราจร และคนเดินบนถนนสายหลัก' },
]
const STOP = REAL ? 7 : 6
let shown = -1
function showStop(i) {
  if (i === shown) return
  shown = i
  if (i < 0) return $('#stop').classList.remove('on')
  card(info[i].name, info[i].caption)
}
function card(name, caption) {
  const el = $('#stop')
  el.querySelector('b').textContent = name || ''
  el.querySelector('span').textContent = caption || ''
  el.classList.add('on')
  clearTimeout(card.t)
  if (!tour) card.t = setTimeout(() => el.classList.remove('on'), 6000)
}
function flight(t) {
  const n = (t / STOP) % targets.length,
    i = Math.floor(n),
    j = (i + 1) % targets.length
  const f = clamp((n - i - 0.45) / 0.55, 0, 1),
    s = f * f * (3 - 2 * f)
  showStop(f < 0.5 ? i : j)
  view.x = mix(targets[i][0], targets[j][0], s)
  view.z = mix(targets[i][1], targets[j][1], s)
  const wide = homeAngle()
  // at true scale the camera circles each place slowly, the way the first version panned around the town
  const orbit = REAL ? -0.26 + 0.075 * t : -0.26
  view.yaw =
    mix(i ? orbit : wide, j ? orbit : wide, s) +
    (REAL ? 0 : 0.19 * sin((t * 2 * PI) / (targets.length * STOP)) * (i && j ? 1 : i ? 1 - s : s))
  const low = REAL ? 0.46 : 0.52
  view.elevation = mix(i ? low : 0.72, j ? low : 0.72, s)
  const close = REAL ? (innerWidth < innerHeight ? 48 : 62) : clamp(max(W, D) / (innerWidth < innerHeight ? 20 : 16), 1.7, S < 1 ? 14 : 6)
  const hop = REAL && i && j ? clamp(hypot(targets[j][0] - targets[i][0], targets[j][1] - targets[i][1]) / 25, 0, 1) * 1.7 * sin(PI * s) : 0
  view.zoom = Math.exp(mix(i ? Math.log(close) : 0, j ? Math.log(close) : 0, s) - hop)
}
// ---- camera ----
let units = 1
function updateCamera() {
  const { x, z, yaw, elevation, zoom } = view
  const c = cos(yaw),
    s = sin(yaw),
    a = sin(elevation),
    b = cos(elevation)
  const spanX = W * Math.abs(c) + D * Math.abs(s)
  const spanY = (W * Math.abs(s) + D * Math.abs(c)) * a + 9 * b
  const aspect = innerWidth / innerHeight
  const width = max(spanX * 1.1, spanY * aspect * 1.34) / zoom
  const height = width / aspect
  units = width / innerWidth
  // a lamp's pool of light is about 14 m across, never smaller than a few pixels
  glowMat.size = clamp((14 / MPU / units) * renderer.getPixelRatio(), 3, 60)
  Object.assign(camera, { left: -width / 2, right: width / 2, top: height / 2, bottom: -height / 2 })
  const y = REAL ? hillAt(clamp(x, -W / 2, W / 2), clamp(z, -D / 2, D / 2)) * clamp((zoom - 1) / 6, 0, 1) : 1.2 + min(1, (zoom - 1) * 0.46)
  camera.position.set(x + 180 * b * s, y + 180 * a, z + 180 * b * c)
  camera.lookAt(x, y, z)
  camera.updateProjectionMatrix()
  camera.updateMatrixWorld()
}
// the ground point under a screen position (plane at the local ground height)
const ray = new T.Raycaster(),
  ndc = new T.Vector2(),
  hit = new T.Vector3()
function groundAt(cx, cy) {
  ndc.set((cx / innerWidth) * 2 - 1, -(cy / innerHeight) * 2 + 1)
  ray.setFromCamera(ndc, camera)
  let h = 0
  for (let k = 0; k < 3; k++) {
    const t = (h - ray.ray.origin.y) / ray.ray.direction.y
    if (!Number.isFinite(t)) return null
    hit.copy(ray.ray.direction).multiplyScalar(t).add(ray.ray.origin)
    h = hillAt(clamp(hit.x, -W / 2, W / 2), clamp(hit.z, -D / 2, D / 2))
  }
  return [hit.x, hit.z]
}
const keep = () => {
  view.x = clamp(view.x, -W / 2, W / 2)
  view.z = clamp(view.z, -D / 2, D / 2)
}
// zoom keeping the point under the cursor fixed, as on a web map
function zoomAt(ratio, cx = innerWidth / 2, cy = innerHeight / 2) {
  fly = null
  updateCamera()
  const p0 = groundAt(cx, cy)
  view.zoom = clamp(view.zoom * ratio, 0.5, MAXZOOM)
  updateCamera()
  const p1 = groundAt(cx, cy)
  if (p0 && p1) {
    view.x += p0[0] - p1[0]
    view.z += p0[1] - p1[1]
  }
  keep()
}
let fly = null
function flyTo(x, z, zoom, ms = 1100, elevation = view.elevation) {
  setTour(false)
  fly = { from: { ...view }, to: { x, z, zoom: clamp(zoom, 0.5, MAXZOOM), elevation }, t0: performance.now(), ms }
}
function flying(now) {
  if (!fly) return
  const f = clamp((now - fly.t0) / fly.ms, 0, 1),
    e = f < 0.5 ? 4 * f ** 3 : 1 - (-2 * f + 2) ** 3 / 2
  const { from, to } = fly
  view.x = mix(from.x, to.x, e)
  view.z = mix(from.z, to.z, e)
  view.elevation = mix(from.elevation, to.elevation, e)
  // zoom out a little mid-way on long hops, like a map fly-over
  const dist = hypot(to.x - from.x, to.z - from.z),
    dip = clamp(dist / 40, 0, 1) * sin(PI * e)
  view.zoom = Math.exp(mix(Math.log(from.zoom), Math.log(to.zoom), e) - dip * 1.2)
  if (f >= 1) fly = null
}
// ---- pointer: drag pans, right/ctrl drag turns and tilts, two fingers pinch, twist and pan ----
const points = new Map()
let grab = null,
  lastTap = 0
canvas.onpointerdown = (e) => {
  setTour(false)
  fly = null
  canvas.setPointerCapture(e.pointerId)
  points.set(e.pointerId, { x: e.clientX, y: e.clientY })
  updateCamera()
  grab = points.size === 1 ? groundAt(e.clientX, e.clientY) : null
  if (e.pointerType !== 'mouse' && points.size === 1) {
    const now = performance.now()
    if (now - lastTap < 300) zoomSmooth(2, e.clientX, e.clientY)
    lastTap = now
  }
}
canvas.onlostpointercapture = (e) => {
  points.delete(e.pointerId)
  grab = null
}
// one-finger / left drag: 'orbit' turns and tilts the camera (as in the first version), 'pan' slides the map
let dragMode = localStorage.getItem('tinyTownDrag') === 'pan' ? 'pan' : 'orbit'
canvas.oncontextmenu = (e) => e.preventDefault()
function zoomSmooth(ratio, cx, cy) {
  updateCamera()
  const p = groundAt(cx, cy)
  if (!p) return zoomAt(ratio, cx, cy)
  // fly so the clicked point ends up where it was clicked
  const z1 = clamp(view.zoom * ratio, 0.5, MAXZOOM),
    k = 1 - view.zoom / z1
  flyTo(view.x + (p[0] - view.x) * k, view.z + (p[1] - view.z) * k, z1, 450)
}
canvas.ondblclick = (e) => zoomSmooth(e.shiftKey ? 0.5 : 2, e.clientX, e.clientY)
canvas.onpointermove = (e) => {
  const last = points.get(e.pointerId)
  if (!last) return
  const dx = e.clientX - last.x,
    dy = e.clientY - last.y
  if (points.size === 2) {
    const [a, b] = [...points.values()]
    const before = { mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2, d: hypot(a.x - b.x, a.y - b.y), t: atan2(b.y - a.y, b.x - a.x) }
    points.set(e.pointerId, { x: e.clientX, y: e.clientY })
    const [c, d] = [...points.values()]
    const after = { mx: (c.x + d.x) / 2, my: (c.y + d.y) / 2, d: hypot(c.x - d.x, c.y - d.y), t: atan2(d.y - c.y, d.x - c.x) }
    if (before.d > 0) zoomAt(after.d / before.d, after.mx, after.my)
    let turn = after.t - before.t
    if (turn > PI) turn -= 2 * PI
    if (turn < -PI) turn += 2 * PI
    view.yaw -= turn
    // two fingers moving up or down together tilt the view
    if (Math.abs(after.d - before.d) < 2 && Math.abs(turn) < 0.01 && Math.abs(after.my - before.my) > Math.abs(after.mx - before.mx))
      view.elevation = clamp(view.elevation + (after.my - before.my) * 0.004, 0.12, 1.53)
    else {
      updateCamera()
      const p0 = groundAt(before.mx, before.my),
        p1 = groundAt(after.mx, after.my)
      if (p0 && p1) {
        view.x += p0[0] - p1[0]
        view.z += p0[1] - p1[1]
      }
    }
    keep()
    return
  }
  points.set(e.pointerId, { x: e.clientX, y: e.clientY })
  const alt = e.buttons === 2 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey
  if ((dragMode === 'orbit') !== alt) {
    view.yaw -= dx * 0.007
    view.elevation = clamp(view.elevation + dy * 0.005, 0.12, 1.53)
    grab = null
    return
  }
  if (!grab) {
    updateCamera()
    grab = groundAt(last.x, last.y)
  }
  updateCamera()
  const p = groundAt(e.clientX, e.clientY)
  if (grab && p) {
    view.x += grab[0] - p[0]
    view.z += grab[1] - p[1]
    keep()
  }
}
canvas.onwheel = (e) => {
  e.preventDefault()
  setTour(false)
  zoomAt(Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0016)), e.clientX, e.clientY)
}
// labels take clicks but let the wheel through to the map
labelLayer.addEventListener('wheel', (e) => canvas.onwheel(e), { passive: false })
// zoom buttons, compass, layers panel and search
const ui = document.createElement('div')
ui.id = 'mapui'
ui.innerHTML =
  '<button id="zin" title="ซูมเข้า (+)">+</button><button id="zout" title="ซูมออก (−)">−</button><button id="north" title="เข็มทิศ (กดเพื่อหันทิศเหนือขึ้น)" aria-label="เข็มทิศ"><svg viewBox="-20 -20 40 40" width="34" height="34"><circle r="17" fill="none" stroke="#c9bfa8" stroke-width="1.5"/><g id="needle"><path d="M0 -15 L5 0 L-5 0 Z" fill="#d23b2a"/><path d="M0 15 L5 0 L-5 0 Z" fill="#8f877a"/><text y="-17.5" text-anchor="middle" font-size="8" font-weight="800" fill="#d23b2a">N</text></g></svg></button><button id="tilt" title="เปลี่ยนมุมกล้อง: มองจากด้านบน / มุมเฉียง / มุมข้าง">มุม</button><button id="dragmode"></button><button id="layersbtn" title="เลือกป้ายที่แสดง">ป้าย</button><button id="shot" title="แคปรูปเฉพาะจุด: ลากกรอบแล้วบันทึกเป็น .png หรือคัดลอก" aria-label="แคปรูป"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg></button>'
document.body.append(ui)
$('#zin').onclick = () => zoomSmooth(2, innerWidth / 2, innerHeight / 2)
$('#zout').onclick = () => zoomSmooth(0.5, innerWidth / 2, innerHeight / 2)
const TILTS = [
  [1.25, 'มองจากด้านบน'],
  [0.62, 'มุมเฉียง'],
  [0.26, 'มุมข้าง'],
]
$('#tilt').onclick = () => {
  const i = TILTS.findIndex(([e]) => e < view.elevation - 0.05)
  const [e, name] = TILTS[i < 0 ? 0 : i]
  fly = { from: { ...view }, to: { x: view.x, z: view.z, zoom: view.zoom, elevation: e }, t0: performance.now(), ms: 700 }
  $('#tilt').title = name + ' (กดอีกครั้งเพื่อเปลี่ยน)'
}
function syncDrag() {
  const b = $('#dragmode')
  b.textContent = dragMode === 'orbit' ? '⟲' : '✥'
  b.title = dragMode === 'orbit' ? 'ลากตอนนี้ = หมุนกล้อง (คลิกขวา/Shift+ลาก = เลื่อน) · กดเพื่อเปลี่ยนเป็นลากเลื่อนแผนที่' : 'ลากตอนนี้ = เลื่อนแผนที่ (คลิกขวา/Shift+ลาก = หมุน) · กดเพื่อเปลี่ยนเป็นลากหมุนกล้อง'
  b.setAttribute('aria-pressed', String(dragMode === 'orbit'))
  localStorage.setItem('tinyTownDrag', dragMode)
}
$('#dragmode').onclick = () => {
  dragMode = dragMode === 'orbit' ? 'pan' : 'orbit'
  syncDrag()
}
syncDrag()
const needle = $('#needle')
$('#north').onclick = () => {
  fly = null
  view.yaw = 0
}
const panel = document.createElement('div')
panel.id = 'layers'
const layerList = [
  { id: 'landmark', name: 'จุดเด่น/Landmark', icon: '★' },
  { id: 'road', name: 'ชื่อถนน', icon: '🛣' },
  { id: 'water', name: 'คลอง/แม่น้ำ', icon: '〰' },
  ...(town.placeCategories || []).filter(
    (c) => c.id !== 'landmark' && [...(town.places || []), ...town.landmarks].some((p) => p.cat === c.id),
  ),
]
panel.innerHTML = '<b>ป้ายที่แสดง</b>' + layerList.map((c) => `<label><input type="checkbox" data-cat="${c.id}"><i>${c.icon}</i>${c.name}</label>`).join('') +
  '<div class="row"><button data-all="1">แสดงทั้งหมด</button><button data-all="0">ซ่อนทั้งหมด</button></div>'
document.body.append(panel)
const syncLayers = () => {
  panel.querySelectorAll('input').forEach((i) => (i.checked = !off.has(i.dataset.cat)))
  localStorage.setItem('tinyTownOff', JSON.stringify([...off]))
  lastFrame = ''
}
panel.onchange = (e) => {
  const c = e.target.dataset.cat
  if (!c) return
  e.target.checked ? off.delete(c) : off.add(c)
  syncLayers()
}
panel.onclick = (e) => {
  const all = e.target.dataset?.all
  if (all === undefined) return
  for (const c of layerList) all === '1' ? off.delete(c.id) : off.add(c.id)
  syncLayers()
}
syncLayers()
$('#layersbtn').onclick = () => {
  panel.classList.toggle('on')
  pressed('layersbtn', panel.classList.contains('on'))
}
const search = document.createElement('div')
search.id = 'search'
search.innerHTML = '<input type="search" placeholder="ค้นหาสถานที่ ถนน..." aria-label="ค้นหาสถานที่"><ul></ul>'
document.body.append(search)
const index = []
{
  const seen = new Set()
  for (const lb of labels)
    if (!seen.has(lb.name + lb.cat) && lb.name) {
      seen.add(lb.name + lb.cat)
      index.push(lb)
    }
}
const input = search.querySelector('input'),
  results = search.querySelector('ul')
input.oninput = () => {
  const q = input.value.trim().toLowerCase()
  results.innerHTML = ''
  if (!q) return
  const found = index.filter((lb) => lb.name.toLowerCase().includes(q)).slice(0, 8)
  for (const lb of found) {
    const li = document.createElement('li')
    li.textContent = (lb.el.querySelector('i')?.textContent || (lb.cat === 'road' ? '🛣' : '★')) + ' ' + lb.name
    li.onclick = () => {
      results.innerHTML = ''
      input.value = lb.name
      input.blur()
      off.delete(lb.cat)
      syncLayers()
      flyTo(lb.at[0], lb.at[1], lb.cat === 'road' ? 22 : REAL ? 30 : 6)
      card(lb.name, cats.get(lb.cat)?.name || '')
    }
    results.append(li)
  }
}
input.onkeydown = (e) => {
  if (e.key === 'Enter') results.querySelector('li')?.click()
  if (e.key === 'Escape') {
    input.value = ''
    results.innerHTML = ''
  }
}
// tilt-shift: the top and bottom of the picture go soft, like a macro photo of a model (off unless ?tilt)
const tilt = params.has('tilt') && !params.has('top')
const shiftRT = [0, 1].map((i) => {
  return new T.WebGLRenderTarget(2, 2, { samples: i ? 0 : 4, type: T.HalfFloatType })
})
const blurMat = new T.ShaderMaterial({
  uniforms: { map: { value: null }, dir: { value: new T.Vector2() }, amount: { value: 0 }, encode: { value: 0 } },
  vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
  fragmentShader: `uniform sampler2D map; uniform vec2 dir; uniform float amount, encode; varying vec2 vUv;
    void main() {
      float r = amount * smoothstep(0.16, 0.5, abs(vUv.y - 0.47));
      vec4 c = texture2D(map, vUv) * 0.2270270270;
      c += (texture2D(map, vUv + dir * r * 1.3846153846) + texture2D(map, vUv - dir * r * 1.3846153846)) * 0.3162162162;
      c += (texture2D(map, vUv + dir * r * 3.2307692308) + texture2D(map, vUv - dir * r * 3.2307692308)) * 0.0702702703;
      // the scene is blurred in linear light; the last pass writes sRGB to the screen
      if (encode > 0.5) {
        vec3 l = c.a > 0.0 ? c.rgb / c.a : c.rgb;
        l = mix(l * 12.92, 1.055 * pow(l, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, l));
        c.rgb = l * c.a;
      }
      gl_FragColor = c;
    }`,
  depthTest: false,
  depthWrite: false,
  blending: T.NoBlending,
})
const blurScene = new T.Scene(),
  blurCam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1)
blurScene.add(new T.Mesh(new T.PlaneGeometry(2, 2), blurMat))
function present() {
  // strongest on oblique views, none looking straight down
  const k = tilt ? clamp((1.25 - view.elevation) / 0.55, 0, 1) * clamp((view.zoom - 1.5) / 3, 0.35, 1) : 0
  if (drive) return renderer.render(scene, chase)
  if (k < 0.05) return renderer.render(scene, camera)
  const size = renderer.getDrawingBufferSize(new T.Vector2())
  for (const rt of shiftRT) if (rt.width !== size.x || rt.height !== size.y) rt.setSize(size.x, size.y)
  renderer.setRenderTarget(shiftRT[0])
  renderer.render(scene, camera)
  const px = 2.4 * k * renderer.getPixelRatio()
  blurMat.uniforms.amount.value = px
  blurMat.uniforms.map.value = shiftRT[0].texture
  blurMat.uniforms.encode.value = 0
  blurMat.uniforms.dir.value.set(1 / size.x, 0)
  renderer.setRenderTarget(shiftRT[1])
  renderer.render(blurScene, blurCam)
  blurMat.uniforms.map.value = shiftRT[1].texture
  blurMat.uniforms.dir.value.set(0, 1 / size.y)
  blurMat.uniforms.encode.value = 1
  renderer.setRenderTarget(null)
  renderer.render(blurScene, blurCam)
}
function resize() {
  if (view.zoom === 1 && !tour) view.yaw = homeAngle()
  renderer.setPixelRatio(min(2, devicePixelRatio))
  renderer.setSize(innerWidth, innerHeight)
}
addEventListener('resize', resize)
resize()
function draw(t) {
  if (tour) flight(t - start)
  const state = [t, tour, dusk, view.x, view.z, view.yaw, view.zoom, view.elevation, innerWidth, innerHeight].join('/')
  if (paused && state === lastFrame && !drive) return
  lastFrame = state
  updateCamera()
  if (drive) driveStep()
  needle.setAttribute('transform', `rotate(${(view.yaw * 180) / PI})`)
  for (const move of movers) move(t)
  flushFleets()
  present()
  placeLabels()
}
function animate(ms) {
  const dt = previous ? min(0.075, (ms - previous) / 1000) : 0
  previous = ms
  if (!paused) time += dt
  flying(performance.now())
  draw(time)
  requestAnimationFrame(animate)
}
light(params.has('dusk'))
pause(paused)
if (params.has('clean')) toggleClean()
if (params.has('tour')) {
  setTour(true)
  pause(false)
}
window.tinyTown = {
  seek(seconds) {
    pause(true)
    time = seconds
    start = 0
    lastFrame = ''
    draw(time)
  },
  tour: setTour,
  light,
  view,
  flyTo,
  zoomAt,
  labels: () => labels.filter((l) => l.on).map((l) => l.name),
}
requestAnimationFrame(animate)

// ---- capture: drag a frame over the map, then save it as a .png or copy it to the clipboard ----
{
  const veil = document.createElement('div')
  veil.id = 'shotveil'
  veil.innerHTML = '<div class="tip">ลากกรอบบริเวณที่ต้องการแคป (คลิกเฉย ๆ = ทั้งจอ) · Esc เพื่อยกเลิก</div>'
  const bar = document.createElement('div')
  bar.id = 'shotbar'
  bar.innerHTML = '<button data-a="save">บันทึก .png</button><button data-a="copy">คัดลอก</button><button data-a="cancel">ยกเลิก</button><span></span>'
  const frameEl = document.createElement('div')
  frameEl.className = 'shotframe'
  document.body.append(veil, frameEl, bar)
  let from = null,
    rect = null,
    blob = null
  const done = () => {
    veil.classList.remove('on')
    bar.classList.remove('on')
    frameEl.style.display = 'none'
    from = rect = blob = null
    pressed('shot', false)
  }
  $('#shot').onclick = () => {
    if (veil.classList.contains('on') || bar.classList.contains('on')) return done()
    veil.classList.add('on')
    pressed('shot', true)
  }
  addEventListener('keydown', (e) => e.key === 'Escape' && (veil.classList.contains('on') || bar.classList.contains('on')) && done())
  const box = (e) => {
    const x0 = min(from[0], e.clientX),
      y0 = min(from[1], e.clientY)
    return [x0, y0, Math.abs(e.clientX - from[0]), Math.abs(e.clientY - from[1])]
  }
  veil.onpointerdown = (e) => {
    from = [e.clientX, e.clientY]
    veil.setPointerCapture(e.pointerId)
  }
  veil.onpointermove = (e) => {
    if (!from) return
    const [x, y, w, h] = box(e)
    Object.assign(frameEl.style, { display: 'block', left: x + 'px', top: y + 'px', width: w + 'px', height: h + 'px' })
  }
  veil.onpointerup = async (e) => {
    if (!from) return
    let [x, y, w, h] = box(e)
    // a click without dragging takes the whole screen
    if (w < 12 || h < 12) [x, y, w, h] = [0, 0, innerWidth, innerHeight]
    rect = [x, y, w, h]
    from = null
    veil.classList.remove('on')
    blob = await capture(rect)
    Object.assign(frameEl.style, { display: 'block', left: x + 'px', top: y + 'px', width: w + 'px', height: h + 'px' })
    bar.querySelector('span').textContent = `${Math.round(w)} × ${Math.round(h)} px`
    bar.classList.add('on')
  }
  // the 3D picture plus the visible labels, cropped to the frame, at the screen's pixel density
  async function capture([x, y, w, h]) {
    const pr = renderer.getPixelRatio(),
      out = document.createElement('canvas')
    out.width = Math.round(w * pr)
    out.height = Math.round(h * pr)
    const g = out.getContext('2d')
    present()
    g.drawImage(renderer.domElement, x * pr, y * pr, w * pr, h * pr, 0, 0, out.width, out.height)
    g.scale(pr, pr)
    g.translate(-x, -y)
    for (const lb of labels) {
      if (!lb.on) continue
      const el = lb.el,
        r = el.getBoundingClientRect()
      if (r.right < x || r.left > x + w || r.bottom < y || r.top > y + h) continue
      const cs = getComputedStyle(el)
      g.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`
      g.textBaseline = 'middle'
      g.textAlign = 'center'
      const cx = r.left + r.width / 2,
        cy = r.top + r.height / 2,
        text = el.textContent
      if (lb.minor) {
        g.lineJoin = 'round'
        g.lineWidth = 3.5
        g.strokeStyle = '#fffdf3'
        g.strokeText(text, cx, cy)
      } else {
        g.fillStyle = '#fffdf3ee'
        g.beginPath()
        g.roundRect(r.left, r.top, r.width, r.height, 9)
        g.moveTo(cx - 5, r.bottom)
        g.lineTo(cx, r.bottom + 5)
        g.lineTo(cx + 5, r.bottom)
        g.fill()
      }
      g.fillStyle = cs.color
      g.fillText(text, cx, cy)
    }
    return new Promise((ok) => out.toBlob(ok, 'image/png'))
  }
  bar.onclick = async (e) => {
    const a = e.target.dataset.a
    if (!a) return
    const note = bar.querySelector('span')
    if (a === 'cancel') return done()
    if (!blob) return
    if (a === 'save') {
      const url = URL.createObjectURL(blob),
        link = document.createElement('a')
      const d = new Date(),
        pad = (n) => String(n).padStart(2, '0')
      link.href = url
      link.download = `hatyai-${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}.png`
      link.click()
      setTimeout(() => URL.revokeObjectURL(url), 2000)
      return done()
    }
    try {
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })])
      note.textContent = 'คัดลอกแล้ว ✓'
      setTimeout(done, 900)
    } catch {
      note.textContent = 'เบราว์เซอร์นี้คัดลอกรูปไม่ได้ ใช้ บันทึก .png แทน'
    }
  }
}

// ---- drive mode: a car of your own, third-person chase camera, simple arcade physics ----
// W/↑ throttle, S/↓ brake then reverse, A/D or ←/→ steer, Space handbrake, Esc to leave.
// 1 unit = MPU metres; speeds below are in units per second (0.4 u/s is about 60 km/h)
const chase = new T.PerspectiveCamera(58, innerWidth / innerHeight, 0.004, 26)
// haze on the horizon while driving: softer distance, and less to draw
const driveFog = new T.Fog(0xf3ead6, 7, 25)
{
  const keys = new Set()
  const KEYMAP = { KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right', Space: 'hand' }
  addEventListener('keydown', (e) => {
    if (!drive || e.target.closest?.('input')) return
    if (e.code === 'Escape') return leave()
    const k = KEYMAP[e.code]
    if (k) {
      keys.add(k)
      e.preventDefault()
    }
  })
  addEventListener('keyup', (e) => KEYMAP[e.code] && keys.delete(KEYMAP[e.code]))
  addEventListener('blur', () => keys.clear())
  // building outlines in a coarse grid for bumping into
  const GRID = 2,
    cellsB = new Map()
  for (const pts of footprints) {
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity
    for (const [x, z] of pts) {
      x0 = min(x0, x); x1 = max(x1, x); z0 = min(z0, z); z1 = max(z1, z)
    }
    const fp = { pts, x0, x1, z0, z1 }
    for (let i = Math.floor(x0 / GRID); i <= Math.floor(x1 / GRID); i++)
      for (let j = Math.floor(z0 / GRID); j <= Math.floor(z1 / GRID); j++) {
        const key = i + ',' + j
        if (!cellsB.has(key)) cellsB.set(key, [])
        cellsB.get(key).push(fp)
      }
  }
  const inBuilding = (x, z) =>
    (cellsB.get(Math.floor(x / GRID) + ',' + Math.floor(z / GRID)) || []).some(({ pts, x0, x1, z0, z1 }) => {
      if (x < x0 || x > x1 || z < z0 || z > z1) return false
      let inside = false
      for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
        const [xi, zi] = pts[i], [xj, zj] = pts[j]
        if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside
      }
      return inside
    })
  const onRoad = (x, z) => near(x, z, streets, 0.01)
  const hud = document.createElement('div')
  hud.id = 'drivehud'
  hud.innerHTML =
    '<div class="speed"><b>0</b><small>กม./ชม.</small></div><div class="keys">W/↑ เร่ง · S/↓ เบรก/ถอย · A D เลี้ยว · Space เบรกมือ · Esc ออก</div><button id="driveexit">ออกจากโหมดขับ</button>' +
    '<div class="pads"><button data-k="left">◀</button><button data-k="right">▶</button><span></span><button data-k="down">เบรก</button><button data-k="up">เร่ง</button></div>'
  document.body.append(hud)
  const speedEl = hud.querySelector('.speed b')
  // touch pedals and steering for phones
  for (const btn of hud.querySelectorAll('[data-k]')) {
    const k = btn.dataset.k
    btn.onpointerdown = (e) => {
      keys.add(k)
      btn.setPointerCapture(e.pointerId)
    }
    btn.onpointerup = btn.onpointercancel = () => keys.delete(k)
  }
  $('#driveexit').onclick = () => leave()
  const btn = document.createElement('button')
  btn.id = 'drive'
  btn.title = 'ขับรถชมเมือง (มุมมองบุคคลที่ 3)'
  btn.textContent = 'ขับรถ'
  $('nav').insertBefore(btn, $('#pause'))
  btn.onclick = () => (drive ? leave() : enter())

  function enter() {
    if (tour) setTour(false)
    fly = null
    // start on the busy road nearest the middle of the screen, heading along it
    let best = null
    for (const [ri, road] of roads.entries()) {
      if (!busy(ri) || road.length < 2) continue
      const n = nearest(road, [view.x, view.z]),
        [x, z, a] = road.at(n)
      const d = hypot(x - view.x, z - view.z)
      if (!best || d < best.d) best = { d, x, z, a, ri }
    }
    if (!best) return
    const one = town.roadOneway?.[best.ri],
      side = roadW(best.ri)[1] * (one ? 0 : 0.25)
    const car = sedans.add({ 0: 0xd8342a, 2: 0xd8342a }) || songthaews.add()
    if (!car) return
    car.o.scale.setScalar(CS)
    drive = {
      car,
      x: best.x + sin(best.a) * side,
      z: best.z + cos(best.a) * side,
      h: best.a,
      v: 0,
      steer: 0,
      last: performance.now(),
      cam: null,
    }
    scene.fog = dusk ? new T.Fog(0x2a2f45, 6, 25) : driveFog
    document.body.classList.add('driving')
    pressed('drive', true)
    btn.textContent = 'เลิกขับ'
    lastFrame = ''
  }
  function leave() {
    if (!drive) return
    const { car, x, z, h } = drive
    car.visible = false
    car.o.position.set(0, -50, 0)
    drive = null
    keys.clear()
    scene.fog = null
    document.body.classList.remove('driving')
    pressed('drive', false)
    btn.textContent = 'ขับรถ'
    // back to the map, looking at where the car stopped, facing the same way
    flyTo(x, z, max(view.zoom, 40))
    view.yaw = PI / 2 - h
    lastFrame = ''
  }
  // per frame: throttle, brakes, drag and grip; the car turns like a bicycle (rate = speed / wheelbase * tan(steer))
  window.tinyTown.drive = { keys, state: () => drive && { v: drive.v, h: drive.h, x: drive.x, z: drive.z, kmh: Math.abs(drive.v) * MPU * 3.6 } }
  window.driveStep = function driveStep(step) {
    const d = drive,
      now = performance.now(),
      dt = step ?? min(0.05, (now - d.last) / 1000)
    d.last = now
    const road = onRoad(d.x, d.z)
    const MAX = 0.75, // about 110 km/h
      REV = 0.12,
      ACCEL = 0.13, // gentle at first, about 90 km/h after 10 s or so
      BRAKE = 0.42,
      WHEELBASE = 0.06
    let a = 0
    if (keys.has('up')) a += d.v < 0 ? BRAKE : ACCEL * (1 - (max(0, d.v) / MAX) ** 2)
    if (keys.has('down')) a -= d.v > 0.01 ? BRAKE : ACCEL * 0.6 * (1 + d.v / REV)
    // rolling resistance (more on grass) and air drag slow the car when you let go
    // grass: much more rolling resistance and drag, so the car slows down gradually off the road
    const roll = road ? 0.012 : 0.06,
      drag = (road ? 0.1 : 0.9) * d.v * Math.abs(d.v)
    const resist = Math.sign(d.v) * (roll + (keys.has('hand') ? 0.5 : 0)) + drag
    let v = d.v + (a - resist) * dt
    if (Math.sign(v) !== Math.sign(d.v) && !keys.has('up') && !keys.has('down')) v = 0
    if (Math.abs(v) < 0.002 && !a) v = 0
    d.v = v
    // steering: quick at low speed, gentler at high speed, centres itself when released
    const want = (keys.has('left') ? 1 : 0) - (keys.has('right') ? 1 : 0),
      lock = 0.55 / (1 + Math.abs(v) * 4)
    d.steer += (want * lock - d.steer) * min(1, dt * 6)
    d.h += (v / WHEELBASE) * Math.tan(d.steer) * dt
    const nx = d.x + cos(d.h) * v * dt,
      nz = d.z - sin(d.h) * v * dt
    // bump into buildings and the board's edge: stop and bounce back a little
    const fx = nx + cos(d.h) * 0.05 * Math.sign(v || 1),
      fz = nz - sin(d.h) * 0.05 * Math.sign(v || 1)
    // blocked only when moving into a building, so a car that ended up against a wall can always back out
    const wet = (x, z) => near(x, z, water, -0.02) && !onRoad(x, z)
    const hit = (inBuilding(fx, fz) && !inBuilding(d.x, d.z)) || (wet(fx, fz) && !wet(d.x, d.z))
    if (hit || Math.abs(fx) > W / 2 - 0.1 || Math.abs(fz) > D / 2 - 0.1) d.v = -d.v * 0.25
    else {
      d.x = nx
      d.z = nz
    }
    const y = roadY(d.x, d.z) + 0.151 * LV,
      ahead = roadY(d.x + cos(d.h) * 0.05, d.z - sin(d.h) * 0.05),
      behind = roadY(d.x - cos(d.h) * 0.05, d.z + sin(d.h) * 0.05)
    const o = d.car.o
    o.position.set(d.x, y, d.z)
    o.rotation.set(0, d.h, Math.atan2(ahead - behind, 0.1), 'YXZ')
    d.car.visible = true
    // chase camera: behind and above, swinging round smoothly, pulled back a little with speed
    const back = 0.42 + Math.abs(v) * 0.15,
      up = 0.15 + Math.abs(v) * 0.03
    const tx = d.x - cos(d.h) * back,
      tz = d.z + sin(d.h) * back,
      ty = max(y + up, hillAt(tx, tz) + 0.05)
    if (!d.cam) d.cam = new T.Vector3(tx, ty, tz)
    d.cam.lerp(new T.Vector3(tx, ty, tz), min(1, dt * 4))
    chase.position.copy(d.cam)
    chase.lookAt(d.x + cos(d.h) * 0.25, y + 0.035, d.z - sin(d.h) * 0.25)
    chase.aspect = innerWidth / innerHeight
    chase.updateProjectionMatrix()
    chase.updateMatrixWorld()
    view.x = d.x
    view.z = d.z
    view.yaw = PI / 2 - d.h
    speedEl.textContent = Math.round(Math.abs(v) * MPU * 3.6)
  }
}
