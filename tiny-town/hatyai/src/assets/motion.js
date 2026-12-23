// drive mode state (set up at the end of this file); yieldTo(car): traffic waits behind you;
// focus [x, z, r]: while driving, only what is within r of you is moved and drawn (the rest is past the
// far end of the view anyway); frameMs: the time of the frame being drawn (from requestAnimationFrame)
let drive = null,
  yieldTo = null,
  focus = null,
  frameMs = 0
const nearFocus = (b) => !focus || (b[0] - focus[2] < focus[0] && focus[0] < b[1] + focus[2] && b[2] - focus[2] < focus[1] && focus[1] < b[3] + focus[2])
function boxOf(route) {
  const b = [Infinity, -Infinity, Infinity, -Infinity]
  for (const { x, z, l, c, s } of route.parts)
    for (const [px, pz] of [[x, z], [x + l * c, z - l * s]]) {
      b[0] = min(b[0], px)
      b[1] = max(b[1], px)
      b[2] = min(b[2], pz)
      b[3] = max(b[3], pz)
    }
  return b
}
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
    const u = { o: new T.Object3D(), visible: true, swing: 0, colors: parts.map((p, j) => new T.Color(colors[j] ?? p[6])) }
    parts.forEach((p, j) => {
      meshes[j].setColorAt(i, u.colors[j])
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
// a person knocked over by your car, or diving out of its way: thrown along and down, lies a moment, gets
// up and walks back onto its way (u.knock = { t0, x, y, z, vx, vz, a, lie, dive } set by the drive mode)
function knockPose(u) {
  const k = u.knock,
    o = u.o,
    e = time - k.t0
  if (e < 0 || e > k.lie + 2.1) {
    o.rotation.x = o.rotation.z = 0
    return void delete u.knock
  }
  // where its own way has it now (the mover just put it there)
  const rx = o.position.x,
    rz = o.position.z,
    ry = o.position.y
  const slide = (1 - Math.exp(-4 * min(e, k.lie))) / 4,
    x = k.x + k.vx * slide,
    z = k.z + k.vz * slide,
    PSc = o.scale.x
  let tilt = 0,
    px = x,
    pz = z,
    py = k.y,
    a = k.a,
    swing = 0
  if (e < k.lie) {
    // thrown: a hop, falling flat (backwards when hit, face first when diving), limbs flailing at first
    const f = min(1, e / (k.dive ? 0.3 : 0.38))
    tilt = (k.dive ? -1 : 1) * (PI / 2) * f * f * (3 - 2 * f)
    py += Math.max(0, sin(PI * min(1, e / 0.42))) * k.hop + Math.abs(sin(tilt)) * 0.1 * PSc
    swing = e < 0.5 ? sin(e * 40) * 0.9 : 0
  } else if (e < k.lie + 0.6) {
    // getting up
    const f = 1 - (e - k.lie) / 0.6
    tilt = (k.dive ? -1 : 1) * (PI / 2) * f * f
    py += Math.abs(sin(tilt)) * 0.1 * PSc
  } else {
    // walking back
    const f = min(1, (e - k.lie - 0.6) / 1.5),
      g = f * f * (3 - 2 * f)
    px = mix(x, rx, g)
    pz = mix(z, rz, g)
    py = mix(k.y, ry, g)
    if (hypot(rx - x, rz - z) > 0.01) a = atan2(-(rz - z), rx - x)
    swing = sin(time * 8) * 0.57
  }
  o.position.set(px, py, pz)
  o.rotation.set(0, a, tilt)
  u.swing = swing
  u.visible = true
}
function placeUnit(f, u, i) {
  if (u.knock) knockPose(u)
  u.o.updateMatrix()
  f.base.forEach(([pos, size], j) => {
    const sw = f.parts[j][8]
    if (sw) qS.setFromAxisAngle(zAxis, sw * u.swing)
    mB.compose(pos, sw ? qS : q0, size)
    mA.multiplyMatrices(u.o.matrix, mB)
    f.meshes[j].setMatrixAt(i, mA)
  })
}
const upload = (attr, n) => {
  if (!attr) return
  attr.clearUpdateRanges()
  attr.addUpdateRange(0, n)
  attr.needsUpdate = true
}
function flushFleets() {
  for (const f of fleets) {
    if (focus) {
      // driving: the units near you packed at the front (with their colours), the rest not drawn at all
      const [x, z, r] = focus
      let k = 0
      for (const u of f.units) {
        const p = u.o.position
        if (!u.visible || Math.abs(p.x - x) > r || Math.abs(p.z - z) > r) continue
        placeUnit(f, u, k)
        f.meshes.forEach((m, j) => m.setColorAt(k, u.colors[j]))
        k++
      }
      for (const m of f.meshes) {
        m.count = k
        upload(m.instanceMatrix, k * 16)
        upload(m.instanceColor, k * 3)
      }
      f.packed = true
      continue
    }
    if (f.packed) {
      f.units.forEach((u, i) => f.meshes.forEach((m, j) => m.setColorAt(i, u.colors[j])))
      for (const m of f.meshes) {
        m.count = f.units.length
        upload(m.instanceColor, f.units.length * 3)
      }
      f.packed = false
    }
    f.units.forEach((u, i) => (u.visible ? placeUnit(f, u, i) : f.meshes.forEach((m) => m.setMatrixAt(i, zero))))
    for (const m of f.meshes) upload(m.instanceMatrix, f.units.length * 16)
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
      if (yieldTo?.(c)) target = c.d
      c.d = target
    })
    for (const c of cars) if (c.d > L) c.d -= L
    if (focus && !nearFocus(ln.road.box || (ln.road.box = boxOf(ln.road)))) continue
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
const lampMesh = new T.InstancedMesh(lampDisc, new T.MeshBasicMaterial(), max(1, signalPoles.length * 3))
lampMesh.count = signalPoles.length * 3
const LAMPS = [[0xff3b2f, 0x3a1512], [0xffc21a, 0x3a2e10], [0x2fe06a, 0x10301a]]
// round lamps (red on top) on the front of each head only, facing the traffic the pole is for
signalPoles.forEach((p, i) => {
  p.heads.forEach(([w, yc]) => {
    for (let k = 0; k < 3; k++) {
      tmp.position.set(p.x + cos(p.a) * 0.0155 + sin(p.a) * w, p.y + yc + 0.019 - k * 0.019, p.z - sin(p.a) * 0.0155 + cos(p.a) * w)
      tmp.rotation.set(0, p.a, PI / 2)
      tmp.scale.set(0.015, 0.004, 0.015)
      tmp.updateMatrix()
      lampMesh.setMatrixAt(i * 3 + k, tmp.matrix)
      lampMesh.setColorAt(i * 3 + k, new T.Color(LAMPS[k][1]))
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
    for (let k = 0; k < 3; k++) lampMesh.setColorAt(i * 3 + k, lampColor.set(LAMPS[k][k === on ? 0 : 1]))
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
// true scale: the stretches of a road's pavement (offset `off` from its middle) that people can walk without
// stepping out into traffic. A main road's asphalt ends a stretch; a soi is crossed, but not walked along
const paved = new Map()
if (REAL)
  for (const p of streets) {
    const r = roadW(p.ri)[1] / 2,
      x1 = p.x + p.l * p.c,
      z1 = p.z - p.l * p.s
    for (let i = Math.floor(min(p.x, x1) - r); i <= Math.floor(max(p.x, x1) + r); i++)
      for (let j = Math.floor(min(p.z, z1) - r); j <= Math.floor(max(p.z, z1) + r); j++) {
        const k = cellKey(i, j)
        if (!paved.has(k)) paved.set(k, [])
        paved.get(k).push(p)
      }
  }
// 0: off the asphalt, 1: on a soi's, 2: on a main road's
function asphaltAt(x, z) {
  let on = 0
  for (const p of paved.get(cellKey(Math.floor(x), Math.floor(z))) || []) {
    const main = busy(p.ri) ? 2 : 1
    if (main <= on) continue
    const dx = x - p.x,
      dz = z - p.z,
      u = clamp(dx * p.c - dz * p.s, 0, p.l)
    if (hypot(dx - p.c * u, dz + p.s * u) < roadW(p.ri)[1] / 2 + 0.006) on = main
  }
  return on
}
function pavements(road, off) {
  const STEP = 0.06,
    runs = []
  let from = null,
    soi = null
  const close = (to) => {
    if (from !== null && to - from > 0.5) runs.push([from + 0.03, to - 0.03])
    from = soi = null
  }
  for (let n = 0; n <= road.length; n += STEP) {
    const [x, z] = road.at(n, off),
      on = asphaltAt(x, z)
    if (on === 2) close(soi ?? n)
    else if (on === 1) {
      soi ??= n
      if (from !== null && n - soi > 0.36) close(soi)
    } else {
      if (from === null) from = n
      soi = null
    }
  }
  close(soi ?? road.length)
  return runs
}
for (const [ri, road] of roads.entries()) {
  if (S >= 1 && ri >= 14) break
  const up = lift[ri],
    [kerb, asphalt] = roadW(ri)
  if (road.length < 4) continue
  const count =
    S < 1
      ? min(busy(ri) ? 10 : FULL ? 1 : 3, Math.floor(road.length / (busy(ri) ? 6 : FULL ? 14 : 10)))
      : min(12, Math.floor(road.length / 5))
  const box = (road.box = boxOf(road))
  if (REAL) {
    // people stroll up and down their stretch at a real walking pace (a little brisk). On one carriageway of
    // a divided road the inner side is the median: they keep to the outer pavement, on the left
    const off = (kerb + asphalt) / 4,
      sides = (town.roadOneway?.[ri] === 2 ? [-1] : [-1, 1]).flatMap((side) => (count ? pavements(road, side * off).map((run) => [side, ...run]) : [])),
      total = sides.reduce((l, [, a, b]) => l + b - a, 0)
    for (let i = 0; i < count && total; i++) {
      let at = ((i + 0.5) / count) * total
      const [side, a0, b0] = sides.find(([, a, b]) => (at -= b - a) <= 0) || sides.at(-1),
        len = b0 - a0,
        obj = person(),
        speed = 0.036 + random() * 0.022,
        start = clamp(len + at, 0, len) + (i % 2 ? len : 0)
      movers.push(Object.assign((time) => {
        const m = (start + time * speed) % (2 * len),
          n = a0 + (m < len ? m : 2 * len - m),
          [x, z, a] = road.at(n, side * off)
        obj.o.position.set(x, 0.13 * LV + up(n) + hillAt(x, z) + 0.016 * PS * Math.abs(sin(time * 5 + i)), z)
        obj.o.rotation.set(0, a + (m < len ? 0 : PI), 0)
        obj.swing = sin(time * 5 + i) * 0.5
        obj.visible = !hidden(x, z)
      }, { box }))
    }
  } else for (let i = 0; i < count; i++) {
    const obj = person(),
      side = i % 2 ? 1 : -1,
      speed = (0.43 + random() * 0.22) * (S < 1 ? 0.7 : 1)
    movers.push(Object.assign((time) => {
      const q = (i / count + (time * speed) / road.length) % 1
      const n = (side === 1 ? q : 1 - q) * road.length
      const [x, z, a] = road.at(n, side * (kerb / 2 - 0.12 * (S < 1 ? 1 : 2.1)))
      obj.o.position.set(x, 0.13 * LV + up(n) + hillAt(x, z) + 0.016 * PS * Math.abs(sin(time * 8 + i)), z)
      obj.o.rotation.y = a + (side === 1 ? 0 : PI)
      obj.swing = sin(time * 8 + i) * 0.57
      obj.visible = !hidden(x, z)
    }, { box }))
  }
  if (road.length < 10 || !busy(ri)) continue
  if (REAL) {
    // OSM one-way ways run in their drawing direction: both lanes go the same way
    const one = town.roadOneway?.[ri]
    // two-way: traffic keeps left (Thailand), so the lane on the right of the drawing direction runs backwards
    for (const side of [-1, 1]) lanes.push(lane(ri, road, side, one ? 1 : -side))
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
      obj.o.position.set(x, y + 0.016 * (REAL ? PS : 1) * Math.abs(sin(time * 8 + i)), z)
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
  else needle.setAttribute('transform', `rotate(${(view.yaw * 180) / PI})`)
  for (const move of movers) if (!move.box || nearFocus(move.box)) move(t)
  flushFleets()
  present()
  placeLabels()
}
function animate(ms) {
  const dt = previous ? min(0.075, (ms - previous) / 1000) : 0
  previous = ms
  frameMs = ms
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

// ---- drive mode, game style: your own car (and you, on foot), chase camera, radar, engine sound ----
// Car: W/↑ throttle, S/↓ brake then reverse, A D or ←/→ steer, Space handbrake (slides the tail), F get out.
// On foot: W A S D walk where the camera looks, Shift runs, F gets back in when you are by the car.
// Camera: drag to look around (it swings back behind you), wheel or V for the distance, C looks back.
// 1 unit = MPU metres (about 42 m): speeds are in units per second, 1 u/s = 150 km/h
const chase = new T.PerspectiveCamera(60, innerWidth / innerHeight, 0.004, 26)
// sky while driving: a gradient dome with drifting clouds, a sun by day and a glow and stars at dusk
const skyDome = new T.Mesh(
  new T.SphereGeometry(20, 32, 16),
  new T.ShaderMaterial({
    side: T.BackSide,
    depthWrite: false,
    depthTest: false,
    fog: false,
    uniforms: {
      uTop: { value: new T.Color() },
      uHorizon: { value: new T.Color() },
      uGlow: { value: new T.Color() },
      uSun: { value: sun.position.clone().normalize() },
      uDisc: { value: 1 },
      uNight: { value: 0 },
      uTime: { value: 0 },
    },
    vertexShader: `varying vec3 vDir;
      void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform vec3 uTop, uHorizon, uGlow, uSun; uniform float uDisc, uNight, uTime;
      varying vec3 vDir;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float vnoise(vec2 p) {
        vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
      }
      float fbm(vec2 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { s += a * vnoise(p); p = p * 2.03 + 17.0; a *= 0.5; } return s; }
      void main() {
        vec3 d = normalize(vDir);
        float h = clamp(d.y, 0.0, 1.0);
        vec3 col = mix(uHorizon, uTop, pow(h, 0.5));
        float sd = max(dot(d, uSun), 0.0);
        vec2 hz = normalize(d.xz + 1e-5), sz = normalize(uSun.xz + 1e-5);
        float az = max(dot(hz, sz), 0.0);
        col += uGlow * pow(az, 3.0) * pow(1.0 - h, 6.0) * uNight * 0.9;
        col += uGlow * (pow(sd, 900.0) * 3.0 + pow(sd, 18.0) * 0.22) * uDisc;
        if (d.y > 0.0) {
          vec2 uv = d.xz / (d.y + 0.12) * 1.6 + vec2(uTime * 0.012, uTime * 0.004);
          float c = smoothstep(0.52, 0.82, fbm(uv)) * smoothstep(0.0, 0.18, d.y);
          vec3 cc = mix(vec3(1.0, 0.99, 0.97), uHorizon, 0.3);
          cc = mix(cc, uHorizon * 0.6 + uGlow * 0.3 * az * az, uNight);
          col = mix(col, cc, c * 0.9);
          float star = step(0.9985, hash(floor(d.xz / (d.y + 0.3) * 160.0)));
          col += vec3(star) * uNight * (1.0 - c) * smoothstep(0.1, 0.4, d.y) * 0.8;
        }
        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
      }`,
  }),
)
skyDome.renderOrder = -10
skyDome.frustumCulled = false
skyDome.visible = false
scene.add(skyDome)
// headlights: one spot light, in the scene from the start (adding a light later recompiles every material)
const headLamp = new T.SpotLight(0xfff0d0, 0, 3.2, 0.5, 0.55, 1)
scene.add(headLamp, headLamp.target)
{
  const keys = new Set()
  const KEYMAP = {
    KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right',
    Space: 'hand', ShiftLeft: 'run', ShiftRight: 'run', KeyC: 'back', KeyH: 'horn',
  }
  // ---- the world as obstacles: building outlines (and their roof height) in a coarse grid, canals, the board edge
  const GRID = 2,
    cellsB = new Map()
  for (const pts of footprints) {
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity
    for (const [x, z] of pts) {
      x0 = min(x0, x); x1 = max(x1, x); z0 = min(z0, z); z1 = max(z1, z)
    }
    const fp = { pts, x0, x1, z0, z1, top: pts.top ?? 0 }
    for (let i = Math.floor(x0 / GRID); i <= Math.floor(x1 / GRID); i++)
      for (let j = Math.floor(z0 / GRID); j <= Math.floor(z1 / GRID); j++) {
        const key = i + ',' + j
        if (!cellsB.has(key)) cellsB.set(key, [])
        cellsB.get(key).push(fp)
      }
  }
  const buildingAt = (x, z) =>
    (cellsB.get(Math.floor(x / GRID) + ',' + Math.floor(z / GRID)) || []).find(({ pts, x0, x1, z0, z1 }) => {
      if (x < x0 || x > x1 || z < z0 || z > z1) return false
      let inside = false
      for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
        const [xi, zi] = pts[i], [xj, zj] = pts[j]
        if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside
      }
      return inside
    })
  const onRoad = (x, z) => near(x, z, streets, 0.01)
  const wet = (x, z) => near(x, z, water, -0.02) && !onRoad(x, z)
  const outside = (x, z) => Math.abs(x) > W / 2 - 0.1 || Math.abs(z) > D / 2 - 0.1
  const solid = (x, z, canals = true) => outside(x, z) || !!buildingAt(x, z) || (canals && wet(x, z))
  // which way is out: the average direction to the free points around a blocked one
  function normalAt(x, z) {
    let nx = 0,
      nz = 0
    for (let k = 0; k < 12; k++) {
      const a = (k * PI) / 6,
        c = cos(a),
        s = sin(a)
      if (solid(x + c * 0.03, z + s * 0.03)) {
        nx -= c
        nz -= s
      }
    }
    const l = hypot(nx, nz)
    return l > 0.01 ? [nx / l, nz / l] : null
  }
  // ground under a point: the road surface on a road, otherwise the terrain (the flat board is at 0)
  const groundY = (x, z, road = onRoad(x, z)) => (road ? roadY(x, z) + 0.15 * LV : max(0, meshAt(x, z)))

  // ---- your car: a proper model with turning wheels, brake, reverse and head lights ----
  const ride = (() => {
    const root = new T.Group(),
      body = new T.Group()
    root.add(body)
    const paintM = new T.MeshPhongMaterial({ color: 0xd42a20, shininess: 90, specular: 0x666666 }),
      glassM = new T.MeshPhongMaterial({ color: 0x172531, shininess: 140, specular: 0x9aaabb }),
      darkM = new T.MeshLambertMaterial({ color: 0x1c1d21 }),
      chromeM = new T.MeshPhongMaterial({ color: 0x9aa1a8, shininess: 80, specular: 0x888888 }),
      headM = new T.MeshBasicMaterial({ color: 0xfff6dc }),
      tailM = new T.MeshBasicMaterial({ color: 0x4a0b0b }),
      revM = new T.MeshBasicMaterial({ color: 0x777777 }),
      plateM = new T.MeshLambertMaterial({ color: 0xf4f1e6 })
    const add = (parent, geo, mat, x, y, z, sx = 1, sy = 1, sz = 1) => {
      const m = new T.Mesh(geo, mat)
      m.position.set(x, y, z)
      m.scale.set(sx, sy, sz)
      m.castShadow = m.receiveShadow = true
      parent.add(m)
      return m
    }
    // body: a side profile (sloped bonnet and boot) pushed out across the width, edges rounded
    const side = new T.Shape()
    side.moveTo(-0.5, 0.09)
    for (const [x, y] of [[0.5, 0.09], [0.52, 0.17], [0.49, 0.25], [0.2, 0.29], [-0.3, 0.3], [-0.49, 0.27], [-0.52, 0.16]]) side.lineTo(x, y)
    side.closePath()
    const bodyGeo = new T.ExtrudeGeometry(side, { depth: 0.44, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 2, curveSegments: 1 })
    bodyGeo.translate(0, 0, -0.22)
    add(body, bodyGeo, paintM, 0, 0, 0)
    const cab = new T.Shape()
    cab.moveTo(-0.36, 0.28)
    for (const [x, y] of [[0.17, 0.28], [0.02, 0.43], [-0.3, 0.43]]) cab.lineTo(x, y)
    cab.closePath()
    const cabGeo = new T.ExtrudeGeometry(cab, { depth: 0.4, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.012, bevelSegments: 1, curveSegments: 1 })
    cabGeo.translate(0, 0, -0.2)
    add(body, cabGeo, glassM, 0, 0, 0)
    add(body, cube, paintM, -0.14, 0.44, 0, 0.32, 0.024, 0.41)
    for (const s of [-1, 1]) {
      add(body, cube, paintM, -0.08, 0.36, s * 0.207, 0.035, 0.15, 0.01)
      add(body, cube, paintM, 0.11, 0.31, s * 0.25, 0.05, 0.035, 0.04)
      add(body, cube, headM, 0.512, 0.205, s * 0.15, 0.025, 0.045, 0.1)
      add(body, cube, tailM, -0.512, 0.215, s * 0.16, 0.025, 0.05, 0.09)
      add(body, cube, revM, -0.515, 0.215, s * 0.08, 0.02, 0.035, 0.04)
    }
    add(body, cube, darkM, 0.522, 0.135, 0, 0.012, 0.05, 0.2)
    add(body, cube, plateM, -0.527, 0.15, 0, 0.006, 0.045, 0.12)
    add(body, cube, darkM, 0, 0.1, 0, 0.98, 0.03, 0.42)
    const tyreGeo = new T.CylinderGeometry(0.1, 0.1, 0.075, 18).rotateX(PI / 2),
      rimGeo = new T.CylinderGeometry(0.062, 0.062, 0.079, 10).rotateX(PI / 2)
    const wheels = [[0.32, 1], [0.32, -1], [-0.33, 1], [-0.33, -1]].map(([x, s]) => {
      const pivot = new T.Group(),
        spin = new T.Group()
      pivot.position.set(x, 0.1, s * 0.232)
      pivot.add(spin)
      root.add(pivot)
      add(spin, tyreGeo, darkM, 0, 0, 0)
      add(spin, rimGeo, chromeM, 0, 0, s * 0.002)
      add(spin, cube, darkM, 0, 0, s * 0.006, 0.1, 0.014, 0.08)
      add(spin, cube, darkM, 0, 0, s * 0.006, 0.014, 0.1, 0.08)
      return { pivot, spin, front: x > 0 }
    })
    root.scale.setScalar(CS)
    root.visible = false
    scene.add(root)
    return { root, body, wheels, paintM, tailM, revM, headM }
  })()
  // ---- you, on foot: a blocky person whose arms and legs swing as they walk ----
  const me = (() => {
    const root = new T.Group()
    const mat = (color) => new T.MeshLambertMaterial({ color })
    const skin = mat(0xd9a27c),
      shirt = mat(0x2f7fb8),
      pants = mat(0x2d3646),
      hair = mat(0x1d1612),
      shoes = mat(0x202020)
    const part = (parent, mtl, x, y, z, w, h, d) => {
      const m = new T.Mesh(cube, mtl)
      m.position.set(x, y, z)
      m.scale.set(w, h, d)
      m.castShadow = true
      parent.add(m)
      return m
    }
    const limb = (y, z) => {
      const g = new T.Group()
      g.position.set(0, y, z)
      root.add(g)
      return g
    }
    const legs = [-1, 1].map((s) => {
      const g = limb(0.27, s * 0.048)
      part(g, pants, 0, -0.12, 0, 0.075, 0.25, 0.075)
      part(g, shoes, 0.018, -0.255, 0, 0.11, 0.035, 0.08)
      return g
    })
    const arms = [-1, 1].map((s) => {
      const g = limb(0.49, s * 0.128)
      part(g, shirt, 0, -0.06, 0, 0.06, 0.12, 0.06)
      part(g, skin, 0, -0.17, 0, 0.05, 0.11, 0.05)
      return g
    })
    part(root, shirt, 0, 0.39, 0, 0.13, 0.24, 0.2)
    part(root, skin, 0, 0.53, 0, 0.05, 0.04, 0.05)
    part(root, skin, 0, 0.6, 0, 0.12, 0.13, 0.12)
    part(root, hair, -0.008, 0.675, 0, 0.135, 0.035, 0.13)
    part(root, hair, -0.05, 0.63, 0, 0.04, 0.08, 0.13)
    root.scale.setScalar(0.072)
    root.visible = false
    scene.add(root)
    return { root, legs, arms }
  })()

  // ---- skid marks: a ring of dark quads laid behind the rear wheels while they slide ----
  const SKIDS = 600
  const skidPos = new Float32Array(SKIDS * 4 * 3),
    skidIdx = []
  for (let i = 0; i < SKIDS; i++) skidIdx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 2, i * 4 + 1, i * 4 + 3)
  const skidGeo = new T.BufferGeometry()
  skidGeo.setAttribute('position', new T.BufferAttribute(skidPos, 3))
  skidGeo.setIndex(skidIdx)
  const skids = new T.Mesh(
    skidGeo,
    new T.MeshBasicMaterial({ color: 0x15130f, transparent: true, opacity: 0.38, depthWrite: false, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 }),
  )
  skids.frustumCulled = false
  skids.renderOrder = 40
  scene.add(skids)
  let skidAt = 0
  const lastMark = [null, null]
  function skidMark(k, x, y, z, h) {
    const w = 0.006,
      sx = sin(h) * w,
      sz = cos(h) * w
    const prev = lastMark[k]
    lastMark[k] = [x, y, z]
    if (!prev || hypot(prev[0] - x, prev[2] - z) > 0.08) return
    const o = skidAt * 12
    skidPos.set([prev[0] - sx, prev[1], prev[2] - sz, prev[0] + sx, prev[1], prev[2] + sz, x - sx, y, z - sz, x + sx, y, z + sz], o)
    skidAt = (skidAt + 1) % SKIDS
    skidGeo.attributes.position.needsUpdate = true
  }

  // ---- sound: an engine that revs through the gears, tyre squeal, wind, bumps and a horn (Web Audio) ----
  let audio = null,
    muted = localStorage.getItem('tinyTownMute') === '1'
  function startAudio() {
    if (audio) return audio.ctx.resume()
    const AC = window.AudioContext || window.webkitAudioContext
    if (!AC) return
    const ctx = new AC()
    const master = ctx.createGain()
    master.gain.value = muted ? 0 : 0.55
    master.connect(ctx.destination)
    const noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate)
    const nd = noise.getChannelData(0)
    for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1
    const loop = () => {
      const s = ctx.createBufferSource()
      s.buffer = noise
      s.loop = true
      s.start()
      return s
    }
    const gain = (to, v = 0) => {
      const g = ctx.createGain()
      g.gain.value = v
      g.connect(to)
      return g
    }
    const filter = (type, f, q = 1) => {
      const b = ctx.createBiquadFilter()
      b.type = type
      b.frequency.value = f
      b.Q.value = q
      return b
    }
    const osc = (type, f) => {
      const o = ctx.createOscillator()
      o.type = type
      o.frequency.value = f
      o.start()
      return o
    }
    const engGain = gain(master),
      engLow = filter('lowpass', 600, 3)
    engLow.connect(engGain)
    const e1 = osc('sawtooth', 30),
      e2 = osc('sawtooth', 60),
      e3 = osc('triangle', 15)
    const g2 = gain(engLow, 0.45),
      g1 = gain(engLow, 0.8),
      g3 = gain(engLow, 0.9)
    e1.connect(g1)
    e2.connect(g2)
    e3.connect(g3)
    const tyreGain = gain(master),
      tyreBand = filter('bandpass', 1700, 7)
    loop().connect(tyreBand)
    tyreBand.connect(tyreGain)
    const windGain = gain(master),
      windLow = filter('lowpass', 420, 0.7)
    loop().connect(windLow)
    windLow.connect(windGain)
    const hornGain = gain(master),
      hornLow = filter('lowpass', 1800)
    hornLow.connect(hornGain)
    osc('square', 392).connect(hornLow)
    osc('square', 494).connect(hornLow)
    audio = { ctx, master, e1, e2, e3, engGain, engLow, tyreGain, windGain, hornGain, noise }
  }
  function sound(rpm, load, slip, speed, horn, running) {
    if (!audio) return
    const { ctx, e1, e2, e3, engGain, engLow, tyreGain, windGain, hornGain } = audio,
      t = ctx.currentTime
    const f = rpm / 30
    e1.frequency.setTargetAtTime(f, t, 0.03)
    e2.frequency.setTargetAtTime(f * 2.01, t, 0.03)
    e3.frequency.setTargetAtTime(f * 0.5, t, 0.03)
    engLow.frequency.setTargetAtTime(250 + load * 1100 + rpm * 0.12, t, 0.05)
    engGain.gain.setTargetAtTime(running ? 0.1 + load * 0.12 : 0, t, 0.06)
    tyreGain.gain.setTargetAtTime(clamp((slip - 0.05) * 1.6, 0, 0.32), t, 0.04)
    windGain.gain.setTargetAtTime(min(0.25, speed * speed * 0.22), t, 0.2)
    hornGain.gain.setTargetAtTime(horn ? 0.11 : 0, t, 0.015)
  }
  function bump(strength) {
    if (!audio || strength < 0.02) return
    const { ctx, master, noise } = audio,
      t = ctx.currentTime
    const s = ctx.createBufferSource()
    s.buffer = noise
    const low = ctx.createBiquadFilter()
    low.type = 'lowpass'
    low.frequency.value = 500 + strength * 1500
    const g = ctx.createGain()
    g.gain.setValueAtTime(min(0.9, strength * 2.2), t)
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.35)
    s.connect(low)
    low.connect(g)
    g.connect(master)
    s.start(t, Math.random())
    s.stop(t + 0.4)
  }
  function setMute(on) {
    muted = on
    localStorage.setItem('tinyTownMute', on ? '1' : '0')
    if (audio) audio.master.gain.value = on ? 0 : 0.55
    $('#drivemute').textContent = on ? '🔇' : '🔊'
  }

  // ---- only what is near you is drawn while driving: the big static meshes (buildings, roads, trees, ...)
  // are split once into tiles with their own bounds. The renderer then skips every tile that is off screen,
  // beyond the far end of the view or outside the sun's shadow box, each frame, with nothing to copy or
  // upload as you drive (the earlier version re-copied the nearby part every few seconds: a hitch each time)
  const TILE = 10
  let tiles = null
  function buildTiles() {
    const dynamic = new Set([...fleets.flatMap((f) => f.meshes), lampMesh])
    const big = []
    scene.traverse((m) => {
      if (!m.isMesh || dynamic.has(m) || m === skids || m.parent !== scene) return
      if (m.rotation.x || m.rotation.y || m.rotation.z || m.scale.x !== 1 || m.scale.y !== 1 || m.scale.z !== 1) return
      if (m.isInstancedMesh ? m.count >= 2000 : m.geometry.index && m.geometry.index.count > 60000) big.push(m)
    })
    const parts = [],
      still = new T.Group()
    const twin = (m, t) => {
      t.position.copy(m.position)
      t.castShadow = m.castShadow
      t.receiveShadow = m.receiveShadow
      t.renderOrder = m.renderOrder
      still.add(t)
      parts.push(t)
    }
    for (const m of big) {
      const ox = m.position.x,
        oz = m.position.z,
        groups = new Map()
      const group = (k) => groups.get(k) || (groups.set(k, []), groups.get(k))
      if (m.isInstancedMesh) {
        const arr = m.instanceMatrix.array,
          col = m.instanceColor?.array
        m.geometry.boundingSphere || m.geometry.computeBoundingSphere()
        const r0 = m.geometry.boundingSphere.radius
        for (let i = 0; i < m.count; i++) {
          const o = i * 16
          const sc = max(hypot(arr[o], arr[o + 1], arr[o + 2]), hypot(arr[o + 4], arr[o + 5], arr[o + 6]), hypot(arr[o + 8], arr[o + 9], arr[o + 10]))
          group(sc * r0 > TILE ? 'all' : cellKey(Math.floor((arr[o + 12] + ox) / TILE), Math.floor((arr[o + 14] + oz) / TILE))).push(i)
        }
        for (const list of groups.values()) {
          const t = new T.InstancedMesh(m.geometry, m.material, list.length)
          list.forEach((i, n) => {
            t.instanceMatrix.array.set(arr.subarray(i * 16, i * 16 + 16), n * 16)
            if (col) t.setColorAt(n, new T.Color().fromArray(col, i * 3))
          })
          t.computeBoundingSphere()
          twin(m, t)
        }
      } else {
        const geo = m.geometry,
          idx = geo.index.array,
          pos = geo.attributes.position.array
        for (let t = 0; t < idx.length; t += 3) {
          const a = idx[t] * 3,
            b = idx[t + 1] * 3,
            c = idx[t + 2] * 3
          const span = max(Math.abs(pos[a] - pos[b]), Math.abs(pos[a] - pos[c]), Math.abs(pos[a + 2] - pos[b + 2]), Math.abs(pos[a + 2] - pos[c + 2]))
          group(span > TILE ? 'all' : cellKey(Math.floor((pos[a] + pos[b] + pos[c]) / 3 / TILE), Math.floor((pos[a + 2] + pos[b + 2] + pos[c + 2]) / 3 / TILE))).push(t)
        }
        for (const list of groups.values()) {
          const sub = new idx.constructor(list.length * 3),
            box = new T.Box3()
          list.forEach((t, n) => {
            sub.set(idx.subarray(t, t + 3), n * 3)
            for (let k = 0; k < 3; k++) box.expandByPoint(v3.fromArray(pos, idx[t + k] * 3))
          })
          const g = new T.BufferGeometry()
          // the vertex buffers are shared with the whole mesh (uploaded once); only the triangle list is its own
          for (const [name, attr] of Object.entries(geo.attributes)) g.setAttribute(name, attr)
          g.setIndex(new T.BufferAttribute(sub, 1))
          g.boundingBox = box
          g.boundingSphere = box.getBoundingSphere(new T.Sphere())
          twin(m, new T.Mesh(g, m.material))
        }
      }
    }
    // they never move: placed once, then left out of the per-frame matrix updates
    scene.add(still)
    still.updateMatrixWorld(true)
    still.matrixWorldAutoUpdate = false
    tiles = { big, parts, still }
  }
  function useTiles(on) {
    if (on && !tiles) buildTiles()
    if (!tiles) return
    for (const m of tiles.big) m.visible = !on
    tiles.still.visible = on
  }

  // ---- HUD: radar, speedometer with gear and rev bar, street name, buttons, touch controls ----
  const hud = document.createElement('div')
  hud.id = 'drivehud'
  hud.innerHTML = `<canvas id="radar" width="400" height="400"></canvas>
    <div class="place"><b></b><small></small></div>
    <div class="speed"><b>0</b><small>กม./ชม.</small><i>1</i><span class="rpm"><span></span></span></div>
    <div class="top"><button id="drivesky" title="กลางวัน/แสงเย็น (N)">🌙</button><button id="drivemute" title="เสียง (M)">🔊</button><button id="drivecam" title="ระยะกล้อง (V)">🎥</button><button id="driveexit" title="ออกจากโหมดขับ (Esc)">ออก</button></div>
    <div class="keys"><b>รถ</b> W/↑ เร่ง · S/↓ เบรก/ถอย · A D เลี้ยว · Space เบรกมือ (ดริฟต์) · H แตร · F ลงรถ<br><b>เดิน</b> W A S D · Shift วิ่ง · F ขึ้นรถ · <b>กล้อง</b> ลากเมาส์มองรอบ · ล้อเมาส์/V ระยะ · C มองหลัง · R ตั้งรถ</div>
    <div class="tip"></div>
    <div class="rush"></div>
    <div class="pads"><button data-k="left">◀</button><button data-k="right">▶</button><span></span><button data-k="hand" class="small">เบรกมือ</button><button data-a="door" class="small">ลง/ขึ้นรถ</button><button data-k="down">เบรก</button><button data-k="up">เร่ง</button></div>`
  document.body.append(hud)
  const speedEl = hud.querySelector('.speed b'),
    gearEl = hud.querySelector('.speed i'),
    rpmEl = hud.querySelector('.rpm span'),
    rushEl = hud.querySelector('.rush'),
    placeEl = hud.querySelector('.place'),
    tipEl = hud.querySelector('.tip'),
    keysEl = hud.querySelector('.keys'),
    radar = hud.querySelector('#radar'),
    rctx = radar.getContext('2d')
  for (const b of hud.querySelectorAll('[data-k]')) {
    const k = b.dataset.k
    b.onpointerdown = (e) => {
      keys.add(k)
      b.setPointerCapture(e.pointerId)
    }
    b.onpointerup = b.onpointercancel = () => keys.delete(k)
  }
  hud.querySelector('[data-a="door"]').onclick = () => door()
  $('#driveexit').onclick = () => leave()
  $('#drivemute').onclick = () => setMute(!muted)
  $('#drivecam').onclick = () => cycleCam()
  $('#drivesky').onclick = () => light(!dusk)
  setMute(muted)
  const btn = document.createElement('button')
  btn.id = 'drive'
  btn.title = 'ขับรถชมเมือง (มุมมองบุคคลที่ 3)'
  btn.textContent = 'ขับรถ'
  // the car, its speeds and the camera are sized in real metres: offered on a true-scale town only
  if (REAL) $('nav').insertBefore(btn, $('#pause'))
  btn.onclick = () => (drive ? leave() : enter())

  // radar: roads, canals and buildings around you, turned so that up is where the camera looks
  const RG = 1.5,
    rgrid = new Map()
  const rcell = (i, j) => {
    const k = cellKey(i, j)
    if (!rgrid.has(k)) rgrid.set(k, { segs: [], fps: [] })
    return rgrid.get(k)
  }
  for (const [kind, list] of [[0, streets], [1, water]])
    for (const p of list) {
      const x1 = p.x + p.l * p.c,
        z1 = p.z - p.l * p.s
      for (let i = Math.floor(min(p.x, x1) / RG); i <= Math.floor(max(p.x, x1) / RG); i++)
        for (let j = Math.floor(min(p.z, z1) / RG); j <= Math.floor(max(p.z, z1) / RG); j++) rcell(i, j).segs.push([kind, p])
    }
  for (const list of cellsB.values()) for (const fp of list) rcell(Math.floor((fp.x0 + fp.x1) / 2 / RG), Math.floor((fp.z0 + fp.z1) / 2 / RG)).fps.push(fp)
  const blips = town.landmarks.filter((l) => !l.inset).map((l) => ({ x: l.at[0], z: l.at[1], c: l.cat && l.cat !== 'landmark' ? '#7fb2e5' : '#ffcf4a' }))
  // the roads, canals and buildings are drawn once into cached tiles (4 units, 192 px), at most two new
  // tiles a frame, then each frame only turns and places the tiles: cheap at any density of buildings
  const RT = 4,
    RPX = 192,
    rtiles = new Map()
  let rbuilt = 0
  function radarTile(i, j) {
    const key = cellKey(i, j) + (dusk ? 'd' : '')
    let t = rtiles.get(key)
    if (t) {
      rtiles.delete(key)
      rtiles.set(key, t)
      return t
    }
    if (rbuilt >= 2) return null
    rbuilt++
    t = document.createElement('canvas')
    t.width = t.height = RPX
    const g = t.getContext('2d'),
      k = RPX / RT
    g.setTransform(k, 0, 0, k, -i * RT * k, -j * RT * k)
    const seen = new Set(),
      fps = new Set(),
      byWidth = new Map()
    for (let a = Math.floor((i * RT - 2) / RG); a <= Math.floor(((i + 1) * RT + 2) / RG); a++)
      for (let b = Math.floor((j * RT - 2) / RG); b <= Math.floor(((j + 1) * RT + 2) / RG); b++) {
        const c = rgrid.get(cellKey(a, b))
        if (!c) continue
        c.fps.forEach((f) => fps.add(f))
        for (const sg of c.segs) {
          if (seen.has(sg[1])) continue
          seen.add(sg[1])
          const w = sg[0] + ':' + sg[1].hw.toFixed(3)
          if (!byWidth.has(w)) byWidth.set(w, [])
          byWidth.get(w).push(sg[1])
        }
      }
    g.fillStyle = dusk ? '#334043' : '#6d7f6a'
    g.beginPath()
    for (const { pts } of fps) {
      g.moveTo(pts[0][0], pts[0][1])
      for (let n = 1; n < pts.length; n++) g.lineTo(pts[n][0], pts[n][1])
      g.closePath()
    }
    g.fill()
    g.lineCap = 'round'
    g.lineJoin = 'round'
    for (const kind of ['1', '0'])
      for (const [w, segs] of byWidth) {
        if (w[0] !== kind) continue
        const hw = +w.slice(2)
        g.strokeStyle = kind === '1' ? '#3c9cc4' : dusk ? '#c9c2b0' : '#f1ede2'
        g.lineWidth = max(hw * (kind === '1' ? 1.7 : 1.5), 0.05)
        g.beginPath()
        for (const p of segs) {
          g.moveTo(p.x, p.z)
          g.lineTo(p.x + p.l * p.c, p.z - p.l * p.s)
        }
        g.stroke()
      }
    rtiles.set(key, t)
    if (rtiles.size > 80) rtiles.delete(rtiles.keys().next().value)
    return t
  }
  function drawRadar(px, pz, camYaw, heading, speed) {
    const S = radar.width,
      R = S / 2,
      range = 3.4 + min(1, Math.abs(speed)) * 2.6,
      k = (R - 6) / range,
      rot = camYaw - PI / 2
    rbuilt = 0
    rctx.setTransform(1, 0, 0, 1, 0, 0)
    rctx.clearRect(0, 0, S, S)
    rctx.save()
    rctx.beginPath()
    rctx.arc(R, R, R - 4, 0, 2 * PI)
    rctx.clip()
    rctx.fillStyle = dusk ? '#1d2a2b' : '#4d6a4c'
    rctx.fillRect(0, 0, S, S)
    rctx.translate(R, R)
    rctx.rotate(rot)
    rctx.scale(k, k)
    rctx.translate(-px, -pz)
    const reach = range * 1.45
    for (let i = Math.floor((px - reach) / RT); i <= Math.floor((px + reach) / RT); i++)
      for (let j = Math.floor((pz - reach) / RT); j <= Math.floor((pz + reach) / RT); j++) {
        const t = radarTile(i, j)
        if (t) rctx.drawImage(t, i * RT, j * RT, RT, RT)
      }
    rctx.setTransform(1, 0, 0, 1, 0, 0)
    // landmarks: a dot, held on the rim when it is beyond the radar's reach
    const cr = cos(rot),
      sr = sin(rot)
    for (const b of blips) {
      let u = ((b.x - px) * cr - (b.z - pz) * sr) * k,
        v = ((b.x - px) * sr + (b.z - pz) * cr) * k
      const d = hypot(u, v)
      if (d > (R - 14) * 4) continue
      if (d > R - 14) {
        u *= (R - 14) / d
        v *= (R - 14) / d
      }
      rctx.fillStyle = b.c
      rctx.strokeStyle = '#1c2622'
      rctx.lineWidth = 3
      rctx.beginPath()
      rctx.arc(R + u, R + v, 9, 0, 2 * PI)
      rctx.fill()
      rctx.stroke()
    }
    // north on the rim
    const na = rot - PI / 2
    rctx.font = '800 26px system-ui, sans-serif'
    rctx.textAlign = 'center'
    rctx.textBaseline = 'middle'
    rctx.fillStyle = '#1c2622'
    rctx.beginPath()
    rctx.arc(R + cos(na) * (R - 24), R + sin(na) * (R - 24), 17, 0, 2 * PI)
    rctx.fill()
    rctx.fillStyle = '#fff'
    rctx.fillText('N', R + cos(na) * (R - 24), R + sin(na) * (R - 24) + 1)
    // you: an arrow pointing the way you face
    const ya = -heading + rot
    rctx.translate(R, R)
    rctx.rotate(ya + PI / 2)
    rctx.fillStyle = '#ffffff'
    rctx.strokeStyle = '#1c2622'
    rctx.lineWidth = 4
    rctx.beginPath()
    rctx.moveTo(0, -20)
    rctx.lineTo(14, 16)
    rctx.lineTo(0, 9)
    rctx.lineTo(-14, 16)
    rctx.closePath()
    rctx.stroke()
    rctx.fill()
    rctx.restore()
    rctx.setTransform(1, 0, 0, 1, 0, 0)
    rctx.lineWidth = 8
    rctx.strokeStyle = '#11181599'
    rctx.beginPath()
    rctx.arc(R, R, R - 5, 0, 2 * PI)
    rctx.stroke()
  }
  // the street you are on and the nearest named place, shown when they change
  const places = labels.filter((l) => !l.minor && l.cat !== 'road' && l.cat !== 'water')
  let placeName = ''
  function whereAmI(x, z) {
    let best = 0.5,
      ri = -1
    for (const p of gridOf(streets).get(cellKey(Math.floor(x / CELL), Math.floor(z / CELL))) || []) {
      const dx = x - p.x,
        dz = z - p.z,
        u = clamp(dx * p.c - dz * p.s, 0, p.l),
        d = hypot(dx - p.c * u, dz + p.s * u) - p.hw
      if (d < best && town.roadNames?.[p.ri]) [best, ri] = [d, p.ri]
    }
    let area = '',
      bd = 3
    for (const l of places) {
      const d = hypot(l.at[0] - x, l.at[1] - z)
      if (d < bd) [bd, area] = [d, l.name]
    }
    const street = ri >= 0 ? town.roadNames[ri] : ''
    const name = street + '|' + area
    if (name === placeName) return
    placeName = name
    placeEl.querySelector('b').textContent = street || area
    placeEl.querySelector('small').textContent = street && area ? 'ใกล้ ' + area : ''
    placeEl.classList.remove('show')
    void placeEl.offsetWidth
    if (street || area) placeEl.classList.add('show')
  }

  // ---- camera: chase behind the car (or you), looking where you go; drag to look around ----
  const CAMS = [
    [0.19, 0.05],
    [0.29, 0.075],
    [0.45, 0.13],
  ]
  let camMode = 1,
    camZoom = 1
  function cycleCam() {
    camMode = (camMode + 1) % CAMS.length
    camZoom = 1
  }
  const look = { yaw: 0, pitch: 0, at: 0, drag: null }
  const capture = (type, fn) =>
    canvas.addEventListener(
      type,
      (e) => {
        if (!drive) return
        e.stopImmediatePropagation()
        fn(e)
      },
      { capture: true, passive: false },
    )
  capture('pointerdown', (e) => {
    canvas.setPointerCapture(e.pointerId)
    look.drag = { id: e.pointerId, x: e.clientX, y: e.clientY }
  })
  capture('pointermove', (e) => {
    if (!look.drag || look.drag.id !== e.pointerId) return
    look.yaw -= (e.clientX - look.drag.x) * 0.006
    look.pitch = clamp(look.pitch + (e.clientY - look.drag.y) * 0.004, -0.35, 0.9)
    look.drag.x = e.clientX
    look.drag.y = e.clientY
    look.at = performance.now()
  })
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) capture(t, () => (look.drag = null))
  capture('wheel', (e) => {
    e.preventDefault()
    camZoom = clamp(camZoom * Math.exp(e.deltaY * 0.001), 0.55, 2.2)
  })
  capture('dblclick', () => {})
  capture('contextmenu', (e) => e.preventDefault())

  // keys: held ones go in `keys`; while driving, the map's own shortcuts are switched off
  addEventListener(
    'keydown',
    (e) => {
      if (!drive || e.target.closest?.('input')) return
      e.stopImmediatePropagation()
      if (e.code === 'Escape') return leave()
      if (e.repeat && !KEYMAP[e.code]) return
      if (e.code === 'KeyF' || e.code === 'Enter') door()
      else if (e.code === 'KeyV') cycleCam()
      else if (e.code === 'KeyM') setMute(!muted)
      else if (e.code === 'KeyN') light(!dusk)
      else if (e.code === 'KeyR') reset()
      else if (e.code === 'Slash' || e.key === '?') keysEl.classList.toggle('show')
      const k = KEYMAP[e.code]
      if (k) {
        keys.add(k)
        e.preventDefault()
      }
    },
    true,
  )
  addEventListener('keyup', (e) => KEYMAP[e.code] && keys.delete(KEYMAP[e.code]))
  addEventListener('blur', () => keys.clear())

  // ---- physics: fixed small steps (smooth at any frame rate), drawn between the last two steps ----
  const STEP = 1 / 120
  const GEARS = [0.3, 0.5, 0.72, 0.95, 1.2], // each gear's top speed
    PULL = [0.36, 0.27, 0.2, 0.15, 0.115], // and its pull at peak torque (u/s²)
    BRAKE = 0.45,
    REV_MAX = 0.24,
    WB = 0.098, // wheelbase
    HL = 0.078, // half length and half width of the car, for bumping into things
    HW = 0.037,
    G = 9.8 / MPU
  const CORNERS = [[HL, HW], [HL, -HW], [-HL, HW], [-HL, -HW], [HL, 0], [-HL, 0], [0, HW], [0, -HW]]
  function newCar(x, z, h) {
    return { x, z, h, vx: 0, vz: 0, r: 0, steer: 0, gear: 0, shift: 0, rpm: 850, load: 0, slip: 0, y: groundY(x, z), road: true, spin: 0, pitch: 0, roll: 0, pv: 0, rv: 0, accel: 0, lat: 0, braking: false, prev: null }
  }
  let traffic = []
  function nearTraffic(x, z) {
    traffic = []
    for (const ln of lanes)
      for (const c of ln.cars) {
        const o = c.car.o
        if (c.car.visible && Math.abs(o.position.x - x) < 0.6 && Math.abs(o.position.z - z) < 0.6) traffic.push(o)
      }
  }
  // people on the pavements: knocked over when you run into them, and some dive out of the way when they
  // see you coming at them (others freeze)
  let people = []
  function nearPeople(x, z) {
    people = []
    for (const f of [walkers, shoppers])
      for (const u of f.units) {
        const p = u.o.position
        if (u.visible && Math.abs(p.x - x) < 0.7 && Math.abs(p.z - z) < 0.7) people.push(u)
      }
  }
  function hitPeople(c) {
    const sp = hypot(c.vx, c.vz)
    if (sp < 0.02) return
    const fx = cos(c.h),
      fz = -sin(c.h)
    for (const u of people) {
      if (u.knock && !u.knock.dive) continue
      const p = u.o.position,
        dx = p.x - c.x,
        dz = p.z - c.z,
        along = dx * fx + dz * fz,
        across = -dx * fz + dz * fx
      if (Math.abs(along) > HL + 0.014 || Math.abs(across) > HW + 0.014) continue
      // thrown along with the car and a little out to the side it was struck on
      const side = Math.sign(across) || 1,
        vx = c.vx * 0.9 - fz * side * sp * 0.35,
        vz = c.vz * 0.9 + fx * side * sp * 0.35
      u.knock = { t0: time, x: p.x, y: p.y, z: p.z, vx, vz, a: atan2(vz, -vx), lie: 2.6, hop: min(0.05, sp * 0.06), dive: false }
      c.vx *= 0.92
      c.vz *= 0.92
      shake = min(1, shake + 0.25)
      bump(min(0.3, 0.06 + sp * 0.2))
    }
  }
  function dodge(c) {
    const sp = hypot(c.vx, c.vz)
    if (sp < 0.12) return
    const ux = c.vx / sp,
      uz = c.vz / sp
    for (const u of people) {
      if (u.knock || u.saw > time - 3) continue
      const p = u.o.position,
        dx = p.x - c.x,
        dz = p.z - c.z,
        ahead = dx * ux + dz * uz,
        across = -dx * uz + dz * ux,
        ttc = (ahead - HL) / sp
      if (ahead < 0 || Math.abs(across) > HW + 0.03 || ttc > 0.9 || ttc < 0.12) continue
      u.saw = time
      if (Math.random() < 0.35) continue
      // a dive to its own side of your path, face first
      const side = across >= 0 ? 1 : -1,
        vx = -uz * side * 0.26,
        vz = ux * side * 0.26
      u.knock = { t0: time, x: p.x, y: p.y, z: p.z, vx, vz, a: atan2(-vz, vx), lie: 1.2, hop: 0.012, dive: true }
    }
  }
  // the traffic waits behind you instead of driving through you
  yieldTo = (c) => {
    if (!drive) return false
    const o = c.car.o,
      a = o.rotation.y
    return [drive.body, drive.walker].some((b) => {
      if (!b) return false
      const dx = b.x - o.position.x,
        dz = b.z - o.position.z
      const along = dx * cos(a) - dz * sin(a),
        side = Math.abs(dx * sin(a) + dz * cos(a))
      return along > 0 && along < 0.34 && side < 0.08
    })
  }
  function carStep(c, dt) {
    const up = keys.has('up') && drive.mode === 'car',
      down = keys.has('down') && drive.mode === 'car',
      hand = (keys.has('hand') && drive.mode === 'car') || drive.mode !== 'car'
    let fx = cos(c.h),
      fz = -sin(c.h),
      lx = -sin(c.h),
      lz = -cos(c.h)
    let vF = c.vx * fx + c.vz * fz,
      vL = c.vx * lx + c.vz * lz
    // gearbox: change up near the red line, down when the revs fall; a short cut in drive while it shifts
    const top = GEARS[c.gear],
      frac = clamp(vF / top, 0, 1)
    if (frac > 0.94 && c.gear < GEARS.length - 1 && up) {
      c.gear++
      c.shift = 0.16
    } else if (c.gear > 0 && vF < GEARS[c.gear - 1] * 0.62) c.gear--
    c.shift -= dt
    const f = clamp(vF / GEARS[c.gear], 0, 1)
    c.rpm += ((vF < -0.01 ? 900 + (-vF / REV_MAX) * 4000 : max(up ? 2300 * (1 - f) : 0, 850 + f * 6150)) - c.rpm) * min(1, dt * 12)
    let a = 0
    c.braking = false
    if (up) {
      if (vF < -0.02) {
        a += BRAKE
        c.braking = true
      } else if (c.shift <= 0 && f < 1) a += PULL[c.gear] * (0.72 + 0.6 * f - 0.5 * f * f)
    }
    if (down) {
      if (vF > 0.02) {
        a -= BRAKE
        c.braking = true
      } else a -= 0.16 * max(0, 1 + vF / REV_MAX)
    }
    c.load += ((up && !c.braking ? 1 : down && vF <= 0.02 ? 0.6 : 0) - c.load) * min(1, dt * 8)
    // up and down hill
    const ahead = groundY(c.x + fx * 0.06, c.z + fz * 0.06, c.road),
      behind = groundY(c.x - fx * 0.06, c.z - fz * 0.06, c.road)
    a -= G * clamp((ahead - behind) / 0.12, -0.35, 0.35) * 0.7
    // rolling resistance and air drag (much more on grass), the handbrake drags too
    const roll = c.road ? 0.012 : 0.05,
      drag = c.road ? 0.075 : 0.42
    // the handbrake locks the rear wheels: a firm drag, lighter while you keep the power on (to hold a slide)
    const resist = Math.sign(vF) * (roll + (hand ? (drive.mode !== 'car' ? 0.5 : up ? 0.05 : 0.14) : 0)) + drag * vF * Math.abs(vF)
    let v = vF + (a - resist) * dt
    if (vF !== 0 && Math.sign(v) !== Math.sign(vF) && (c.braking || (!up && !down))) v = 0
    if (Math.abs(v) < 0.002 && !up && !down) v = 0
    c.accel = (v - vF) / dt
    vF = v
    // steering: quick at low speed, less lock as you go faster, back to centre on its own
    const want = drive.mode === 'car' ? (keys.has('left') ? 1 : 0) - (keys.has('right') ? 1 : 0) : 0,
      lock = 0.62 / (1 + Math.abs(vF) * 1.8),
      rate = want ? 2.6 : 4.5
    c.steer += clamp(want * lock - c.steer, -rate * dt, rate * dt)
    // turning: the bicycle model, capped by the grip of the tyres (pushes wide when too fast), more with the
    // handbrake: the tail steps out and the car slides until the grip catches it again
    let rT = (vF / WB) * Math.tan(c.steer)
    const grip = c.road ? 0.62 : 0.42
    if (Math.abs(rT * vF) > grip) rT = (Math.sign(rT) * grip) / Math.abs(vF)
    const sliding = hand && Math.abs(vF) > 0.12 && drive.mode === 'car'
    if (sliding) rT *= 1.7
    c.r += (rT - c.r) * min(1, dt * (sliding ? 5 : 12))
    const oldH = c.h
    c.h += c.r * dt
    const wx = fx * vF + lx * vL,
      wz = fz * vF + lz * vL
    fx = cos(c.h)
    fz = -sin(c.h)
    lx = -sin(c.h)
    lz = -cos(c.h)
    vF = wx * fx + wz * fz
    vL = (wx * lx + wz * lz) * Math.exp(-(sliding ? 1.6 : c.road ? 12 : 7) * dt)
    c.vx = fx * vF + lx * vL
    c.vz = fz * vF + lz * vL
    c.lat = vF * c.r
    c.slip = Math.abs(vL) + (c.braking && Math.abs(vF) > 0.3 ? 0.09 : 0) + (sliding ? 0.06 : 0)
    // move, unless a corner would end up in a building or a canal: then slide along it and bounce a little
    const nx = c.x + c.vx * dt,
      nz = c.z + c.vz * dt
    let hit = null
    for (const [u, w] of CORNERS) {
      const px = nx + fx * u + lx * w,
        pz = nz + fz * u + lz * w
      const ox = c.x + cos(oldH) * u - sin(oldH) * w,
        oz = c.z - sin(oldH) * u - cos(oldH) * w
      if (solid(px, pz, u !== 0 || w === 0) && !solid(ox, oz)) {
        hit = [px, pz, u]
        break
      }
    }
    if (hit) {
      const n = normalAt(hit[0], hit[1]) || [-Math.sign(vF || 1) * fx, -Math.sign(vF || 1) * fz]
      const vn = c.vx * n[0] + c.vz * n[1]
      if (vn < 0) {
        const tx = -n[1],
          tz = n[0],
          vt = (c.vx * tx + c.vz * tz) * 0.82
        c.vx = tx * vt - n[0] * vn * 0.28
        c.vz = tz * vt - n[1] * vn * 0.28
        c.r += vn * hit[2] * 30 * Math.sign(fx * n[1] - fz * n[0])
        impact(-vn)
      }
      c.h = oldH
      c.r *= 0.4
    } else {
      c.x = nx
      c.z = nz
    }
    // other cars: two circles each, pushed apart, you bounce off
    for (const o of traffic) {
      const a2 = o.rotation.y,
        tfx = cos(a2),
        tfz = -sin(a2)
      for (const s of [-1, 1])
        for (const t of [-1, 1]) {
          const px = c.x + fx * s * 0.042,
            pz = c.z + fz * s * 0.042,
            qx = o.position.x + tfx * t * 0.045,
            qz = o.position.z + tfz * t * 0.045
          const dx = px - qx,
            dz = pz - qz,
            d = hypot(dx, dz)
          if (d >= 0.072 || d < 1e-6) continue
          const nx2 = dx / d,
            nz2 = dz / d
          c.x += nx2 * (0.072 - d)
          c.z += nz2 * (0.072 - d)
          const vn = c.vx * nx2 + c.vz * nz2
          if (vn < 0) {
            c.vx -= 1.35 * vn * nx2
            c.vz -= 1.35 * vn * nz2
            c.r += vn * s * 12
            impact(-vn)
          }
        }
    }
    c.road = onRoad(c.x, c.z)
    // wheels roll with the distance, the front ones turn with the steering
    c.spin -= (vF * dt) / (0.1 * CS)
    // body: squats when it pulls away, dives when it brakes, leans out of the turn (springs that settle)
    const pT = clamp(-c.accel * 0.05, -0.05, 0.05),
      rT2 = clamp(-c.lat * 0.06, -0.06, 0.06)
    c.pv += ((pT - c.pitch) * 140 - c.pv * 14) * dt
    c.rv += ((rT2 - c.roll) * 140 - c.rv * 14) * dt
    c.pitch += c.pv * dt
    c.roll += c.rv * dt
  }
  function footStep(p, dt, camYaw) {
    const ix = (keys.has('right') ? 1 : 0) - (keys.has('left') ? 1 : 0),
      iy = (keys.has('up') ? 1 : 0) - (keys.has('down') ? 1 : 0)
    let mx = cos(camYaw) * iy + sin(camYaw) * ix,
      mz = -sin(camYaw) * iy + cos(camYaw) * ix
    const l = hypot(mx, mz)
    const want = l > 0 ? (keys.has('run') ? 0.135 : 0.05) : 0
    if (l > 0) {
      mx /= l
      mz /= l
      let d = atan2(-mz, mx) - p.h
      d = ((d + PI) % (2 * PI) + 2 * PI) % (2 * PI) - PI
      p.h += clamp(d, -10 * dt, 10 * dt)
    }
    p.v += clamp(want - p.v, -0.8 * dt, 0.5 * dt)
    const nx = p.x + cos(p.h) * p.v * dt,
      nz = p.z - sin(p.h) * p.v * dt
    // walk round buildings and along canal banks: try the full step, then each axis on its own
    const free = (x, z) => !solid(x, z) || solid(p.x, p.z)
    if (free(nx, nz)) [p.x, p.z] = [nx, nz]
    else if (free(nx, p.z)) p.x = nx
    else if (free(p.x, nz)) p.z = nz
    else p.v = 0
    // not through cars either
    for (const o of [...traffic, ride.root]) {
      if (!o.visible && o !== ride.root) continue
      const a2 = o.rotation.y
      for (const t of [-1, 1]) {
        const qx = o.position.x + cos(a2) * t * 0.045,
          qz = o.position.z - sin(a2) * t * 0.045,
          dx = p.x - qx,
          dz = p.z - qz,
          d = hypot(dx, dz)
        if (d < 0.05 && d > 1e-6) {
          p.x += (dx / d) * (0.05 - d)
          p.z += (dz / d) * (0.05 - d)
        }
      }
    }
    p.phase += p.v * dt * 95
  }
  let shake = 0
  function impact(v) {
    if (v < 0.03) return
    shake = min(1, shake + v * 3)
    bump(v)
  }

  // ---- getting in and out, starting and leaving ----
  function door() {
    const d = drive
    if (!d) return
    const c = d.body
    if (d.mode === 'car') {
      const sp = hypot(c.vx, c.vz)
      if (sp > 0.08) return tip('ชะลอก่อนลงจากรถ', 1500)
      // out on the driver's side (right, as in Thailand), or the other side if that is blocked
      for (const s of [1, -1]) {
        const x = c.x + sin(c.h) * 0.07 * s,
          z = c.z + cos(c.h) * 0.07 * s
        if (!solid(x, z)) {
          d.mode = 'foot'
          d.walker = { x, z, h: c.h, v: 0, phase: 0, prev: null }
          me.root.visible = true
          keys.delete('hand')
          return tip('', 0)
        }
      }
      return tip('ประตูติด ขยับรถก่อน', 1500)
    }
    const w = d.walker
    if (hypot(w.x - c.x, w.z - c.z) < 0.16) {
      d.mode = 'car'
      d.walker = null
      me.root.visible = false
      look.yaw = 0
      d.camYaw = c.h
    } else tip('เดินไปใกล้รถแล้วกด F เพื่อขึ้นรถ', 1800)
  }
  function reset() {
    const d = drive
    if (!d || d.mode !== 'car') return
    const s = spawnPoint(d.body.x, d.body.z)
    if (!s) return
    Object.assign(d.body, newCar(s.x, s.z, s.h))
    d.camYaw = s.h
  }
  let tipTimer = 0
  function tip(text, ms) {
    tipEl.textContent = text
    tipEl.classList.toggle('show', !!text)
    clearTimeout(tipTimer)
    if (ms) tipTimer = setTimeout(() => tipEl.classList.remove('show'), ms)
  }
  // the busy road nearest a point: on its left lane, heading along it
  function spawnPoint(px, pz) {
    let best = null
    for (const [ri, road] of roads.entries()) {
      if (!busy(ri) || road.length < 2) continue
      let dd = Infinity
      for (const p of road.parts) {
        const dx = px - p.x,
          dz = pz - p.z,
          u = clamp(dx * p.c - dz * p.s, 0, p.l)
        dd = min(dd, hypot(dx - p.c * u, dz + p.s * u))
      }
      if (!best || dd < best.d) best = { d: dd, ri }
    }
    if (!best) return null
    const road = roads[best.ri],
      [x, z, a] = road.at(nearest(road, [px, pz]))
    const side = town.roadOneway?.[best.ri] ? 0 : roadW(best.ri)[1] * 0.25
    // in the left lane, as traffic keeps left
    return { x: x - sin(a) * side, z: z - cos(a) * side, h: a }
  }
  const saved = {}
  function shadowSize(n) {
    if (sun.shadow.mapSize.x === n) return
    sun.shadow.map?.dispose()
    sun.shadow.map = null
    sun.shadow.mapSize.set(n, n)
  }
  let quality = null,
    pinned = null
  function enter() {
    if (tour) setTour(false)
    fly = null
    const s = spawnPoint(view.x, view.z)
    if (!s) return
    pause(false)
    startAudio()
    drive = {
      mode: 'car',
      body: newCar(s.x, s.z, s.h),
      walker: null,
      camYaw: s.h,
      camY: null,
      reach: null,
      slope: 0,
      fov: 60,
      acc: 0,
      last: performance.now(),
      dusk: null,
      frame: 0,
      perf: { frames: [], bad: new Set(), at: performance.now() },
      shown: {},
    }
    focus = [s.x, s.z, 28]
    ride.root.visible = true
    look.yaw = look.pitch = 0
    // tight, sharp shadows that follow you
    const sd = sun.position.clone().normalize(),
      right = new T.Vector3(0, 1, 0).cross(sd).normalize()
    Object.assign(saved, {
      sun: sun.position.clone(),
      target: sun.target.position.clone(),
      cam: { ...sun.shadow.camera },
      bias: sun.shadow.bias,
      normalBias: sun.shadow.normalBias,
      sd,
      right,
      upL: sd.clone().cross(right),
    })
    if (!sun.target.parent) scene.add(sun.target)
    // the shadow box is small now, so a quarter of the texels still gives sharper shadows than the map view
    shadowSize(2048)
    sun.shadow.bias = -0.0004
    sun.shadow.normalBias = 0.0015
    skyDome.visible = true
    glowMat.sizeAttenuation = true
    glowMat.needsUpdate = true
    quality = pinned ?? min(1.5, devicePixelRatio)
    renderer.setPixelRatio(quality)
    useTiles(true)
    drive.dusk = dusk
    atmosphere()
    // the fog and the new objects need their shaders built: all of it now, at the click, instead of in
    // the middle of the first seconds of driving
    renderer.compile(scene, chase)
    document.body.classList.add('driving')
    keysEl.classList.add('show')
    setTimeout(() => drive && keysEl.classList.remove('show'), 9000)
    pressed('drive', true)
    btn.textContent = 'เลิกขับ'
    placeName = ''
    lastFrame = ''
  }
  function leave() {
    if (!drive) return
    const { x, z } = drive.mode === 'car' ? drive.body : drive.walker,
      yaw = drive.camYaw
    drive = null
    focus = null
    keys.clear()
    ride.root.visible = me.root.visible = false
    headLamp.intensity = 0
    skyDome.visible = false
    scene.fog = null
    sun.position.copy(saved.sun)
    sun.target.position.copy(saved.target)
    sun.target.updateMatrixWorld()
    Object.assign(sun.shadow.camera, { left: saved.cam.left, right: saved.cam.right, top: saved.cam.top, bottom: saved.cam.bottom, near: saved.cam.near, far: saved.cam.far })
    sun.shadow.camera.updateProjectionMatrix()
    sun.shadow.bias = saved.bias
    sun.shadow.normalBias = saved.normalBias
    shadowSize(4096)
    glowMat.sizeAttenuation = false
    glowMat.needsUpdate = true
    renderer.setPixelRatio(min(2, devicePixelRatio))
    useTiles(false)
    audio?.ctx.suspend()
    document.body.classList.remove('driving')
    tip('', 0)
    pressed('drive', false)
    btn.textContent = 'ขับรถ'
    // back to the map, looking at where you stopped, facing the same way
    flyTo(x, z, max(view.zoom, 40))
    view.yaw = PI / 2 - yaw
    lastFrame = ''
  }
  function atmosphere() {
    const u = skyDome.material.uniforms
    if (dusk) {
      u.uTop.value.set(0x0b1230)
      u.uHorizon.value.set(0x3b3554)
      u.uGlow.value.set(0xff7a3d)
      u.uDisc.value = 0
      u.uNight.value = 1
      scene.fog = new T.Fog(0x3b3554, 3.5, 22)
    } else {
      u.uTop.value.set(0x4b8fdc)
      u.uHorizon.value.set(0xe6e1d3)
      u.uGlow.value.set(0xfff1d2)
      u.uDisc.value = 1
      u.uNight.value = 0
      scene.fog = new T.Fog(0xe6e1d3, 6, 25)
    }
    $('#drivesky').textContent = dusk ? '☀️' : '🌙'
  }

  // ---- per frame: physics steps, then the car, you, the camera, shadows, sky, sound and HUD ----
  const lerpAngle = (a, b, t) => a + ((((b - a + PI) % (2 * PI)) + 2 * PI) % (2 * PI) - PI) * t
  const v3 = new T.Vector3(),
    camPos = new T.Vector3()
  window.tinyTown.drive = {
    keys,
    door,
    state: () =>
      drive && {
        mode: drive.mode,
        v: drive.body.vx * cos(drive.body.h) - drive.body.vz * sin(drive.body.h),
        h: drive.body.h,
        x: drive.body.x,
        z: drive.body.z,
        gear: drive.body.gear + 1,
        kmh: hypot(drive.body.vx, drive.body.vz) * MPU * 3.6,
        road: drive.body.road,
        traffic: Math.min(9, ...traffic.map((o) => hypot(o.position.x - drive.body.x, o.position.z - drive.body.z))),
        slip: drive.body.slip,
        walker: drive.walker && { x: drive.walker.x, z: drive.walker.z, v: drive.walker.v },
        tiles: tiles?.parts.length,
        people: people.length,
        knocked: [walkers, shoppers].reduce((n, f) => n + f.units.filter((u) => u.knock && !u.knock.dive).length, 0),
        dived: [walkers, shoppers].reduce((n, f) => n + f.units.filter((u) => u.knock?.dive).length, 0),
      },
    probe: (x, z) => ({ building: !!buildingAt(x, z), wet: wet(x, z), road: onRoad(x, z), outside: outside(x, z) }),
    near: () => people.map((u) => [u.o.position.x, u.o.position.z, u.o.rotation.y]),
    place: (x, z, h) => {
      if (!drive) return
      Object.assign(drive.body, newCar(x, z, h))
      drive.camYaw = h
      drive.reach = drive.camY = null
    },
    quality: (r) => {
      pinned = r
      if (drive) renderer.setPixelRatio((quality = r))
    },
  }
  window.driveStep = function driveStep(step) {
    const d = drive
    // the frame's own timestamp (the same for everything drawn in it), not the moment this code happens to
    // run, which wobbles with the work done before it and shows as a jitter in the motion
    const now = step ? performance.now() : frameMs || performance.now(),
      frameDt = step ?? clamp((now - d.last) / 1000, 0, 0.1)
    d.last = now
    // smoothing that behaves the same at any frame rate
    const ease = (k) => 1 - Math.exp(-k * frameDt)
    if (d.dusk !== dusk) {
      d.dusk = dusk
      atmosphere()
    }
    const c = d.body
    d.frame++
    if (d.frame % 3 === 1) nearTraffic(d.mode === 'foot' ? d.walker.x : c.x, d.mode === 'foot' ? d.walker.z : c.z)
    nearPeople(c.x, c.z)
    d.acc += frameDt
    let n = 0
    while (d.acc >= STEP && n < 40) {
      c.prev = [c.x, c.z, c.h]
      if (d.walker) d.walker.prev = [d.walker.x, d.walker.z, d.walker.h]
      carStep(c, STEP)
      if (people.length) hitPeople(c)
      if (d.mode === 'foot') footStep(d.walker, STEP, d.camYaw)
      d.acc -= STEP
      n++
    }
    if (n === 40) d.acc = 0
    if (people.length && d.mode === 'car') dodge(c)
    const t = c.prev ? clamp(d.acc / STEP, 0, 1) : 1
    const ip = (o) => (o.prev ? [mix(o.prev[0], o.x, t), mix(o.prev[1], o.z, t), lerpAngle(o.prev[2], o.h, t)] : [o.x, o.z, o.h])
    const [x, z, h] = ip(c)
    // the car on the ground, pitched along the slope (both eased: no snap at a kerb), the body on its springs
    const gy = groundY(x, z, c.road)
    c.y += (gy - c.y) * ease(14)
    const fx = cos(h),
      fz = -sin(h)
    d.slope += (atan2(groundY(x + fx * 0.05, z + fz * 0.05, c.road) - groundY(x - fx * 0.05, z - fz * 0.05, c.road), 0.1) - d.slope) * ease(12)
    const o = ride.root
    o.position.set(x, c.y, z)
    o.rotation.set(0, h, d.slope, 'YXZ')
    ride.body.rotation.set(c.roll, 0, c.pitch)
    for (const w of ride.wheels) {
      w.spin.rotation.z = c.spin
      w.pivot.rotation.y = w.front ? c.steer : 0
    }
    // brake lights, reversing lights, head lights at dusk
    const back = c.vx * fx + c.vz * fz < -0.01 && keys.has('down')
    ride.tailM.color.set(c.braking || (keys.has('down') && !back) ? 0xff2a1a : dusk ? 0x8a1410 : 0x4a0b0b)
    ride.revM.color.set(back ? 0xffffff : 0x777777)
    ride.headM.color.set(dusk ? 0xffffff : 0xfff6dc)
    headLamp.intensity = dusk && d.mode === 'car' ? 1.6 : dusk ? 0.8 : 0
    headLamp.position.set(x + fx * 0.08, c.y + 0.03, z + fz * 0.08)
    headLamp.target.position.set(x + fx * 1.4, c.y - 0.05, z + fz * 1.4)
    headLamp.target.updateMatrixWorld()
    // skid marks under the rear wheels while they slide
    if (c.slip > 0.07 && d.mode === 'car')
      for (const [k, s] of [[0, 1], [1, -1]]) skidMark(k, x - fx * 0.05 + sin(h) * 0.035 * s, gy + 0.0008, z - fz * 0.05 + cos(h) * 0.035 * s, h)
    else lastMark[0] = lastMark[1] = null
    // you, walking
    let px = x,
      pz = z,
      ph = h
    if (d.mode === 'foot') {
      const w = d.walker
      ;[px, pz, ph] = ip(w)
      me.root.position.set(px, groundY(px, pz), pz)
      me.root.rotation.set(0, ph, 0)
      const sw = sin(w.phase) * min(1, w.v / 0.05) * 0.7
      me.legs[0].rotation.z = sw
      me.legs[1].rotation.z = -sw
      me.arms[0].rotation.z = -sw * 0.8
      me.arms[1].rotation.z = sw * 0.8
      me.root.position.y += Math.abs(cos(w.phase)) * min(1, w.v / 0.05) * 0.002
      const close = hypot(w.x - c.x, w.z - c.z) < 0.16
      if (close !== d.close) tip(close ? 'กด F เพื่อขึ้นรถ' : '', 0)
      d.close = close
    } else if (d.close) d.close = tip('', 0)
    focus[0] = px
    focus[1] = pz
    // camera: behind you, swinging round after the way you move; a drag looks around and drifts back.
    // Placed straight from the smoothed angle and distance (no second chase of its own position, which lags
    // by a different amount each frame and makes the car wobble on screen)
    const speed = d.mode === 'car' ? hypot(c.vx, c.vz) : d.walker.v
    const moving = d.mode === 'car' ? speed > 0.05 : speed > 0.01
    let aim = ph
    if (d.mode === 'car' && speed > 0.15 && c.vx * fx + c.vz * fz > 0) aim = lerpAngle(h, atan2(-c.vz, c.vx), 0.5)
    if (d.mode === 'car' || moving) d.camYaw = lerpAngle(d.camYaw, aim, ease(d.mode === 'car' ? 2.5 + speed * 3 : 1.6))
    if (!look.drag && performance.now() - look.at > 1500 && moving) {
      look.yaw *= 1 - ease(2)
      look.pitch *= 1 - ease(2)
    }
    const lookBack = keys.has('back') ? PI : 0
    const yaw = d.camYaw + look.yaw + lookBack
    const [back0, up0] = d.mode === 'car' ? CAMS[camMode] : [0.11, 0.032]
    const dist = hypot(back0, up0) * camZoom * (d.mode === 'car' ? 1 + speed * 0.12 : 1),
      pitch = clamp(atan2(up0, back0) + look.pitch, -0.1, 1.35)
    const pivotY = (d.mode === 'car' ? c.y : groundY(px, pz)) + (d.mode === 'car' ? 0.045 : 0.04)
    // pulled in (quickly, not in one jump) when a building stands between you and the camera
    let reach = dist
    for (let k = 1; k <= 10; k++) {
      const r = (dist * k) / 10,
        cx = px - cos(yaw) * cos(pitch) * r,
        cz = pz + sin(yaw) * cos(pitch) * r,
        cy = pivotY + sin(pitch) * r
      const b = buildingAt(cx, cz)
      if (b && cy < b.top + 0.01) {
        reach = max(0.05, (dist * (k - 1)) / 10)
        break
      }
    }
    d.reach = d.reach == null ? reach : d.reach + (reach - d.reach) * ease(reach < d.reach ? 22 : 2.5)
    const cx = px - cos(yaw) * cos(pitch) * d.reach,
      cz = pz + sin(yaw) * cos(pitch) * d.reach
    const cy = max(pivotY + sin(pitch) * d.reach, max(0, meshAt(cx, cz)) + 0.012)
    d.camY = d.camY == null ? cy : d.camY + (cy - d.camY) * ease(12)
    // a knock on impact; a soft, smooth rumble on rough ground (not random per frame)
    shake *= 1 - ease(5)
    const rumble = d.mode === 'car' && !c.road ? min(speed, 1) * 0.0012 : 0,
      tt = now / 1000
    chase.position.set(
      cx + (Math.random() - 0.5) * shake * 0.012,
      d.camY + (Math.random() - 0.5) * shake * 0.012 + (sin(tt * 37) + sin(tt * 23.7)) * rumble,
      cz,
    )
    v3.set(px + cos(yaw) * 0.08, pivotY + 0.008, pz - sin(yaw) * 0.08)
    chase.lookAt(v3)
    // wider on a tall (portrait) screen, and opening up with speed
    const portrait = clamp((1 - innerWidth / innerHeight) * 26, 0, 16)
    d.fov += (58 + portrait + (d.mode === 'car' ? min(1, speed / 1.1) * 16 : 0) - d.fov) * ease(3)
    chase.fov = d.fov
    chase.aspect = innerWidth / innerHeight
    chase.updateProjectionMatrix()
    chase.updateMatrixWorld()
    skyDome.position.copy(chase.position)
    skyDome.material.uniforms.uTime.value = time
    // the sun and its shadow follow you: a small box, so shadows close by are sharp (snapped to the
    // shadow map's texels so they do not shimmer as you move)
    const SB = 4.5,
      { sd, right, upL } = saved,
      texel = (2 * SB) / sun.shadow.mapSize.x
    v3.set(px + cos(yaw) * 2, 0, pz - sin(yaw) * 2)
    const ru = Math.round(v3.dot(right) / texel) * texel,
      rv = Math.round(v3.dot(upL) / texel) * texel,
      rw = v3.dot(sd)
    v3.copy(right).multiplyScalar(ru).addScaledVector(upL, rv).addScaledVector(sd, rw)
    sun.target.position.copy(v3)
    sun.position.copy(v3).addScaledVector(sd, 30)
    sun.target.updateMatrixWorld()
    const sc = sun.shadow.camera
    if (sc.right !== SB) {
      Object.assign(sc, { left: -SB, right: SB, top: SB, bottom: -SB, near: 1, far: 60 })
      sc.updateProjectionMatrix()
    }
    // lamp glows sized in metres now that the view is in perspective
    glowMat.size = 0.2
    // the map below follows you (for the labels and for when you leave)
    view.x = px
    view.z = pz
    view.yaw = PI / 2 - yaw
    // sound
    sound(c.rpm, d.mode === 'car' ? c.load : 0, d.mode === 'car' ? c.slip : 0, speed, keys.has('horn'), d.mode === 'car')
    // HUD: written only when a value changes (each write makes the page redo its styles)
    const kmh = Math.round(speed * MPU * 3.6),
      reversing = c.vx * fx + c.vz * fz < -0.01,
      gear = d.mode !== 'car' ? (keys.has('run') ? 'วิ่ง' : 'เดิน') : reversing ? 'R' : kmh === 0 ? 'N' : String(c.gear + 1),
      rpm = d.mode === 'car' ? Math.round(clamp((c.rpm - 600) / 6600, 0, 1) * 50) / 50 : 0,
      rush = Math.round(clamp((speed - 0.5) / 0.6, 0, 1) * 20) / 20
    const shown = d.shown
    if (shown.kmh !== kmh) speedEl.textContent = shown.kmh = kmh
    if (shown.gear !== gear) gearEl.textContent = shown.gear = gear
    if (shown.rpm !== rpm) {
      rpmEl.style.transform = `scaleX(${(shown.rpm = rpm)})`
      rpmEl.classList.toggle('red', rpm > 0.86)
    }
    if (shown.rush !== rush) rushEl.style.opacity = 0.35 + (shown.rush = rush) * 0.65
    drawRadar(px, pz, yaw - lookBack, ph, speed)
    if (d.frame % 20 === 0) whereAmI(px, pz)
    // keep it smooth: lower the resolution a step when frames are slow for a while (the median of a second,
    // so one odd hitch does not count), and try a step up only after a long smooth stretch and never back
    // to a level that was already too slow, so it does not see-saw (each change also costs a frame)
    if (!step && pinned == null) {
      const pf = d.perf
      pf.frames.push(frameDt)
      if (pf.frames.length >= 60) {
        const med = pf.frames.sort((a, b) => a - b)[30]
        pf.frames.length = 0
        const best = min(1.5, devicePixelRatio),
          since = now - pf.at
        if (med > 1 / 45 && quality > 0.75 && since > 1500) {
          pf.bad.add(quality)
          renderer.setPixelRatio((quality = max(0.75, quality - 0.25)))
          pf.at = now
        } else if (med < 1 / 58 && quality < best && !pf.bad.has(quality + 0.25) && since > 6000) {
          renderer.setPixelRatio((quality = min(best, quality + 0.25)))
          pf.at = now
        }
      }
    }
  }
}
