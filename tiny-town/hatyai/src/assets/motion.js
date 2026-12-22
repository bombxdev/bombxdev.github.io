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
    parts.forEach((p, j) => meshes[j].setColorAt(i, new T.Color(colors[j] ?? p[6])))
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
const PS = S < 1 ? S * 1.15 : 1,
  CS = S < 1 ? S * 1.1 : 1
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
      const [x, z, a] = road.at(n, side * (kerb / 2 - 0.12 * (S < 1 ? 1 : 2.1)))
      obj.o.position.set(x, 0.13 + up(n) + hillAt(x, z) + 0.016 * Math.abs(sin(time * 8 + i)), z)
      obj.o.rotation.y = a + (side === 1 ? 0 : PI)
      obj.swing = sin(time * 8 + i) * 0.57
      obj.visible = !hidden(x, z)
    })
  }
  if (road.length < 10 || !busy(ri)) continue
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
      if (S < 1) boat.o.scale.setScalar(clamp(w * 0.42, 0.4, 0.75))
      const off = S < 1 ? side * w * 0.22 : side * 0.98,
        shift = k / max(1, Math.floor(river.length / 60))
      movers.push((time) => {
        const q = (0.29 + shift + (time * 1.32 * (S < 1 ? 0.6 : 1)) / river.length) % 1
        const [x, z, a] = river.at((side > 0 ? q : 1 - q) * river.length, off)
        boat.o.position.set(x, 0.091 + hillAt(x, z) + sin(time * 3) * 0.024, z)
        boat.o.rotation.y = a + (side === 1 ? 0 : PI)
        boat.visible = !near(x, z, streets, S < 1 ? 0.5 : 1.05)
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
      car.position.set(x, 0.17, z)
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
// cable car cabins
for (const c of cables) {
  const cabins = [0, 1, 2].map(() =>
    model([
      [0, -0.35, 0, 0.55, 0.5, 0.5, 0xe8732a],
      [0, -0.3, 0, 0.57, 0.2, 0.52, 0x9fd2e8],
      [0, 0, 0, 0.04, 0.5, 0.04, 0x30343a],
    ]),
  )
  cabins.forEach((cab) => cab.scale.setScalar(max(S, 0.6)))
  movers.push((time) => {
    cabins.forEach((cab, i) => {
      const f = (time / 14 + i / 3) % 1,
        g = f < 0.5 ? f * 2 : 2 - f * 2
      cab.position.set(mix(c.from[0], c.to[0], g), mix(c.from[1], c.to[1], g) + 0.25 - 0.3 * sin(PI * g), mix(c.from[2], c.to[2], g))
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
  if (!cr) continue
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
      const y = (l._y || 0) + (l.kind === 'station' ? 0.44 * k : l.kind === 'floating' ? 0.29 * k : l.inset ? 0.06 : 0.094)
      obj.o.position.set(x, y + 0.016 * Math.abs(sin(time * 8 + i)), z)
      heading(obj.o, x, z, x1, z1)
      const moving = hypot(x1 - x, z1 - z) > 0.002
      obj.swing = moving ? sin(time * 8 + i) * 0.57 : 0
    })
  }
}
// floating labels
const labelLayer = document.createElement('div')
labelLayer.id = 'labels'
document.body.append(labelLayer)
const labels = []
const tall = {
  mall: 10.8, station: 5, school: 4.4, market: 3.8, temple: 6.8, church: 8, police: 4.2, clocktower: 10,
  fountain: 2.6, reclining: 5.4, airport: 6.4, central: 4.2, university: 6.2, buddha: 6.4, floating: 3.4, stadium: 5,
  hospital: 8.4, bus: 3,
}
function addLabel(text, x, y, z, minor) {
  const el = document.createElement('div')
  el.className = 'pin' + (minor ? ' minor' : '')
  el.textContent = text
  labelLayer.append(el)
  labels.push({ el, p: new T.Vector3(x, y, z), minor })
}
for (const l of town.landmarks)
  if (l.name) addLabel(l.name, l.at[0], (l._y || 0) + (tall[l.kind] || 5) * (l._k || 1) + 0.3, l.at[1], false)
for (const pk of town.peaks || []) addLabel(pk.name, pk.at[0], hillAt(...pk.at) + 0.4, pk.at[1], false)
for (const h of hills) if (h.name) addLabel(h.name, h.at[0] + h.r[0] * 0.35, h.h * 0.7, h.at[1] + h.r[1] * 0.3, false)
for (const o of town.labels || []) addLabel(o.text, o.at[0], o.y || 1, o.at[1], o.minor ?? false)
for (const sp of spans)
  if (sp.name) {
    const [x, z] = roads[sp.road].at((sp.n0 + sp.n1) / 2)
    addLabel(sp.name, x, 2.4, z, true)
  }
// one label per name, on its longest piece (major roads only on true-scale plans)
function nameLines(names, lines, keep) {
  const best = new Map()
  names.forEach((name, i) => {
    if (!name || !lines[i] || !keep(i)) return
    if (!best.has(name) || lines[best.get(name)].length < lines[i].length) best.set(name, i)
  })
  return [...best].map(([name, i]) => [name, lines[i], i])
}
const labelled = (i) =>
  S >= 1 ||
  (!FULL && busy(i)) ||
  town.roadClass?.[i] === 'major' ||
  (town.roadClass?.[i] === 'mid' && roads[i].length > 8 && !/ซอย|Soi/.test(town.roadNames[i]))
for (const [name, r, i] of nameLines(town.roadNames || [], roads, labelled)) {
  const [x, z] = r.at(r.length * (i === 0 ? 0.72 : S < 1 ? 0.5 : 0.36))
  addLabel(name, x, 0.3, z, true)
}
for (const [name, r] of nameLines(town.riverNames || [], rivers, () => true)) {
  const [x, z] = r.at(r.length * (S < 1 ? 0.4 : 0.18))
  addLabel(name, x, 0.3, z, true)
}
if (rails[0]) {
  const [x, z] = rails[0].at(rails[0].length * 0.2)
  addLabel('ทางรถไฟสายใต้', x, 0.4, z, true)
}
const projected = new T.Vector3()
// labels that would cover an earlier one stay hidden, so the wide view stays readable
function placeLabels() {
  const showMinor = view.zoom >= (S < 1 ? 3 : 1.7),
    taken = []
  for (const lb of labels) {
    const { el, p, minor } = lb
    projected.copy(p).project(camera)
    const sx = (projected.x * 0.5 + 0.5) * innerWidth,
      sy = (-projected.y * 0.5 + 0.5) * innerHeight
    let on = (!minor || showMinor) && sx > -80 && sx < innerWidth + 80 && sy > -40 && sy < innerHeight + 40
    if (on) {
      if (!lb.w) {
        el.style.display = ''
        lb.w = el.offsetWidth || 80
        lb.h = el.offsetHeight || 22
      }
      const box = [sx - lb.w / 2, sy - lb.h, sx + lb.w / 2, sy]
      on = !taken.some((t) => box[0] < t[2] + 2 && box[2] > t[0] - 2 && box[1] < t[3] + 2 && box[3] > t[1] - 2)
      if (on) taken.push(box)
    }
    el.style.display = on ? '' : 'none'
    if (on) el.style.transform = `translate(${sx.toFixed(1)}px,${sy.toFixed(1)}px) translate(-50%,-100%)`
  }
}
const params = new URLSearchParams(location.search)
const view = { x: 0, z: 0, yaw: -0.24, elevation: 0.72, zoom: 1 }
function homeAngle() {
  if (params.has('top')) return 0
  return innerHeight > innerWidth * 1.2 && W > D ? -PI / 2 + 0.11 : -0.24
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
  Object.assign(view, initial, { yaw: homeAngle() })
}
$('#pause').onclick = () => pause(!paused)
$('#light').onclick = () => light(!dusk)
addEventListener('keydown', (e) => {
  if (e.key.toLowerCase() === 'h') toggleClean()
  if (e.key === 'Escape') $('#home').click()
})
const stops = town.landmarks.filter((l) => l.tour !== false)
const targets = [
  [0, 0],
  ...stops.map((l) => l.view || l.at),
  town.mainStreet?.at || roads[0].at(roads[0].length * 0.48).slice(0, 2),
]
const info = [
  { name: 'ภาพรวมเมือง', caption: town.subtitle },
  ...stops,
  { name: town.mainStreet?.name || (town.roadNames || [])[0] || 'ถนนสายหลัก', caption: 'รถ สองแถว และคนเดินบนถนนสายหลัก' },
]
const STOP = 6
let shown = -1
function showStop(i) {
  if (i === shown) return
  shown = i
  const el = $('#stop')
  if (i < 0) return el.classList.remove('on')
  el.querySelector('b').textContent = info[i].name || ''
  el.querySelector('span').textContent = info[i].caption || ''
  el.classList.add('on')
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
  view.yaw =
    mix(i ? -0.26 : wide, j ? -0.26 : wide, s) +
    0.19 * sin((t * 2 * PI) / (targets.length * STOP)) * (i && j ? 1 : i ? 1 - s : s)
  view.elevation = mix(i ? 0.52 : 0.72, j ? 0.52 : 0.72, s)
  const close = clamp(max(W, D) / (innerWidth < innerHeight ? 20 : 16), 1.7, S < 1 ? 14 : 6)
  view.zoom = Math.exp(mix(i ? Math.log(close) : 0, j ? Math.log(close) : 0, s))
}
const points = new Map()
function span() {
  const [a, b] = points.values()
  return hypot(a.clientX - b.clientX, a.clientY - b.clientY)
}
canvas.onpointerdown = (e) => {
  setTour(false)
  canvas.setPointerCapture(e.pointerId)
  points.set(e.pointerId, e)
}
canvas.onlostpointercapture = (e) => points.delete(e.pointerId)
canvas.oncontextmenu = (e) => e.preventDefault()
function zoom(ratio) {
  view.zoom = clamp(view.zoom * ratio, 0.5, S < 1 ? 24 : 12)
}
let units = 1
canvas.onpointermove = (e) => {
  const last = points.get(e.pointerId)
  if (!last) return
  const dx = e.clientX - last.clientX,
    dy = e.clientY - last.clientY
  const multi = points.size === 2,
    before = multi ? span() : 0
  points.set(e.pointerId, e)
  if (multi || e.shiftKey || e.buttons === 2) {
    if (multi && before > 0) zoom(span() / before)
    const u = units * (multi ? 0.5 : 1),
      v = dy / sin(view.elevation)
    view.x = clamp(view.x - u * (cos(view.yaw) * dx + sin(view.yaw) * v), -W / 2, W / 2)
    view.z = clamp(view.z - u * (-sin(view.yaw) * dx + cos(view.yaw) * v), -D / 2, D / 2)
  } else {
    view.yaw -= dx * 0.007
    view.elevation = clamp(view.elevation + dy * 0.005, 0.21, 1.53)
  }
}
canvas.onwheel = (e) => {
  e.preventDefault()
  setTour(false)
  zoom(Math.exp(-e.deltaY * 0.0014))
}
function resize() {
  if (view.zoom === 1 && !tour) view.yaw = homeAngle()
  renderer.setPixelRatio(min(2, devicePixelRatio))
  renderer.setSize(innerWidth, innerHeight)
}
addEventListener('resize', resize)
resize()
let lastFrame = ''
function draw(t) {
  const state = [
    t,
    tour,
    dusk,
    view.x,
    view.z,
    view.yaw,
    view.zoom,
    view.elevation,
    innerWidth,
    innerHeight,
  ].join('/')
  if (paused && state === lastFrame) return
  lastFrame = state
  if (tour) flight(t - start)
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
  Object.assign(camera, { left: -width / 2, right: width / 2, top: height / 2, bottom: -height / 2 })
  const y = 1.2 + min(1, (zoom - 1) * 0.46)
  camera.position.set(x + 180 * b * s, y + 180 * a, z + 180 * b * c)
  camera.lookAt(x, y, z)
  camera.updateProjectionMatrix()
  for (const move of movers) move(t)
  flushFleets()
  renderer.render(scene, camera)
  placeLabels()
}
function animate(ms) {
  const dt = previous ? min(0.075, (ms - previous) / 1000) : 0
  previous = ms
  if (!paused) time += dt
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
}
requestAnimationFrame(animate)
