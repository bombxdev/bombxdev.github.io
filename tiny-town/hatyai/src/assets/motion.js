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
function person() {
  const shirt = pick(paint)
  return model([
    [0, 0.32, 0, 0.16, 0.28, 0.18, shirt],
    [0, 0.53, 0, 0.18, 0.19, 0.19, 0xffbf92, leaf],
    [0, 0.606, 0, 0.2, 0.12, 0.2, wood, leaf],
    ...[1, -1].map((s) => [0, 0.102, s * 0.056, 0.075, 0.213, 0.07, 0x284057]),
  ])
}
for (const [ri, road] of roads.slice(0, 14).entries()) {
  const up = lift[ri]
  if (road.length < 4) continue
  const count = min(12, Math.floor(road.length / 5))
  for (let i = 0; i < count; i++) {
    const obj = person(),
      side = i % 2 ? 1 : -1,
      speed = 0.43 + random() * 0.22
    movers.push((time) => {
      const q = (i / count + (time * speed) / road.length) % 1
      const n = (side === 1 ? q : 1 - q) * road.length
      const [x, z, a] = road.at(n, side * 1.02)
      obj.position.set(x, 0.13 + up(n) + 0.016 * Math.abs(sin(time * 8 + i)), z)
      obj.rotation.y = a + (side === 1 ? 0 : PI)
      for (const j of [3, 4]) obj.children[j].rotation.z = (j === 3 ? 1 : -1) * sin(time * 8 + i) * 0.57
    })
  }
  if (road.length < 10) continue
  for (const side of [-1, 1]) {
    const total = min(9, Math.floor(road.length / 4.6)),
      spacing = road.length / total
    for (let i = 0; i < total; i++) {
      const color = pick(paint)
      const songthaew = random() < 0.3
      const car = songthaew ? model([
        [0, 0.21, 0, 1.12, 0.26, 0.5, 0x2f63b0],
        [0.33, 0.42, 0, 0.42, 0.22, 0.46, 0x2f63b0],
        [0.36, 0.43, 0, 0.3, 0.16, 0.47, 0x294658],
        [-0.2, 0.47, 0, 0.72, 0.36, 0.48, 0xfff2d9],
        [-0.2, 0.68, 0, 0.78, 0.06, 0.52, 0x2f63b0],
        [0.566, 0.24, 0, 0.032, 0.09, 0.34, ivory],
        ...[-1, 1].flatMap((s) =>
          [-1, 1].map((v) => [s * 0.35, 0.105, v * 0.226, 0.205, 0.208, 0.09, 0x302e31]),
        ),
      ]) : model([
        [0, 0.2, 0, 1.02, 0.26, 0.49, color],
        [0, 0.385, 0, 0.63, 0.21, 0.45, 0x294658],
        [0, 0.51, 0, 0.68, 0.07, 0.49, color],
        [0.506, 0.24, 0, 0.032, 0.09, 0.34, ivory],
        ...[-1, 1].flatMap((s) =>
          [-1, 1].map((v) => [s * 0.33, 0.105, v * 0.226, 0.205, 0.208, 0.09, 0x302e31]),
        ),
      ])
      movers.push((time) => {
        const distance = (time * 2.05 + i * spacing) % road.length
        const u = distance / road.length
        const n = road.length * (u + (0.65 * sin(2 * PI * u)) / (2 * PI))
        const m = side > 0 ? n : road.length - n
        const [x, z, a] = road.at(m, side * 0.43)
        car.position.set(x, 0.151 + up(m), z)
        car.rotation.y = a + (side === 1 ? 0 : PI)
      })
    }
  }
}
for (const river of rivers.slice(0, 4)) {
  if (river.length < 5) continue
  for (const side of [-1, 1]) {
    const boat = model([
      [0, 0.13, 0, 2.12, 0.24, 0.59, wood],
      [0, 0.25, 0, 1.88, 0.1, 0.48, ivory],
      [-0.24, 0.52, 0, 1.03, 0.49, 0.41, 0x277579],
      [-0.24, 0.79, 0, 1.32, 0.12, 0.65, side === 1 ? gold : 0xd44b32],
      [0.62, 0.43, 0, 0.25, 0.28, 0.26, 0xe55b23],
      [0.62, 0.63, 0, 0.21, 0.19, 0.21, 0xffcc97, leaf],
      ...[-1, 1].map((s) => [-1.29, 0.019, s * 0.37, 0.97, 0.018, 0.066, 0xacebe1]),
    ])
    movers.push((time) => {
      const q = (0.29 + (time * 1.32) / river.length) % 1
      const [x, z, a] = river.at((side > 0 ? q : 1 - q) * river.length, side * 0.98)
      boat.position.set(x, 0.091 + sin(time * 3) * 0.024, z)
      boat.rotation.y = a + (side === 1 ? 0 : PI)
      boat.visible = !near(x, z, streets, 2.32)
    })
  }
}
// ---- Hat Yai additions: train, plaza life, labels ----
function heading(obj, x0, z0, x1, z1) {
  if (hypot(x1 - x0, z1 - z0) > 1e-5) obj.rotation.y = atan2(-(z1 - z0), x1 - x0)
}
const smooth = (f) => f * f * (3 - 2 * f)
for (const rail of rails.slice(0, 2)) {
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
    gap = 2.42,
    count = 5
  for (let k = 0; k < count; k++) {
    const loco = k === 0
    const body = loco ? 0xe8732a : 0x2d5591
    cars.push(
      model([
        [0, 0.55, 0, 2.2, 0.72, 0.92, body],
        [0, 0.97, 0, 2.15, 0.12, 0.86, loco ? 0x2d3a4a : 0xe9eef2],
        [0, 0.62, 0, 2.21, 0.12, 0.93, loco ? 0xfff2d9 : 0xf2c14e],
        [0, 0.74, 0, 1.9, 0.2, 0.94, loco ? 0x294658 : 0x9fd2e8],
        ...(loco ? [[0.95, 0.74, 0, 0.32, 0.28, 0.95, 0x294658]] : []),
        [0, 0.18, 0, 1.7, 0.16, 0.7, 0x2b2b2b],
      ]),
    )
  }
  const travel = 11,
    dwell = 6,
    rest = 3,
    period = 2 * travel + dwell + rest,
    over = count * gap + 6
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
    const jets = []
    for (let i = 0; i < 7; i++) {
      const t = (i / 6) * 2 * PI,
        r = i ? 0.95 : 0
      jets.push([model([[0, 0.5, 0, 0.09, 1, 0.09, 0xc9f4ee]]), l.at[0] + cos(t) * r, l.at[1] + sin(t) * r, i])
    }
    movers.push((time) => {
      for (const [m, x, z, i] of jets) {
        const h = i ? 0.55 + 0.35 * Math.abs(sin(time * 1.6 + i)) : 1.3 + 0.3 * sin(time * 2.3)
        m.position.set(x, i ? 0.5 : 1.55, z)
        m.scale.set(1, h, 1)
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
      [lx, lz] = l.at
    const place = (u, w) => [lx + c * u + sn * w, lz - sn * u + c * w]
    for (const [u, tail] of [[-3, 0x6b3fa0], [3, 0x1e84a6]]) {
      const p = plane(tail),
        [x, z] = place(u, -2.6)
      p.position.set(x, 0.1, z)
      p.rotation.y = a - PI / 2
    }
    const land = plane(0xc8382c),
      up = plane(0x178a68),
      period = 26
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
      obj.position.set(x, y, z)
      obj.visible = Math.abs(x) < W / 2 + 1 && Math.abs(z) < D / 2 + 1 && t < 25.5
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
    [lx, lz] = l.at
  const place = (u, w) => [lx + c * u + sn * w, lz - sn * u + c * w]
  for (let i = 0; i < cr.n; i++) {
    const obj = person(),
      phase = random() * 2 * PI,
      dir = random() < 0.5 ? -1 : 1,
      speed = cr.v * (0.7 + random() * 0.6),
      wobble = random()
    if (l.kind === 'school' || cr.small) obj.scale.setScalar(0.8)
    const bag = random() < 0.5 && l.kind === 'market'
    if (bag) obj.add(model([[0.02, 0.27, 0.15, 0.1, 0.13, 0.06, 0xffffff]]))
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
      const y = (l._y || 0) + (l.kind === 'station' ? 0.44 : l.kind === 'floating' ? 0.29 : 0.094)
      obj.position.set(x, y + 0.016 * Math.abs(sin(time * 8 + i)), z)
      heading(obj, x, z, x1, z1)
      const moving = hypot(x1 - x, z1 - z) > 0.002
      for (const j of [3, 4])
        obj.children[j].rotation.z = moving ? (j === 3 ? 1 : -1) * sin(time * 8 + i) * 0.57 : 0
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
}
function addLabel(text, x, y, z, minor) {
  const el = document.createElement('div')
  el.className = 'pin' + (minor ? ' minor' : '')
  el.textContent = text
  labelLayer.append(el)
  labels.push({ el, p: new T.Vector3(x, y, z), minor })
}
for (const l of town.landmarks)
  if (l.name) addLabel(l.name, l.at[0], (l._y || 0) + (tall[l.kind] || 5), l.at[1], false)
for (const h of hills) if (h.name) addLabel(h.name, h.at[0] + h.r[0] * 0.35, h.h * 0.7, h.at[1] + h.r[1] * 0.3, false)
for (const o of town.labels || []) addLabel(o.text, o.at[0], o.y || 1, o.at[1], o.minor ?? false)
for (const sp of spans)
  if (sp.name) {
    const [x, z] = roads[sp.road].at((sp.n0 + sp.n1) / 2)
    addLabel(sp.name, x, 2.4, z, true)
  }
;(town.roadNames || []).forEach((name, i) => {
  const r = roads[i]
  if (!r || !name) return
  const [x, z] = r.at(r.length * (i === 0 ? 0.72 : 0.36))
  addLabel(name, x, 0.3, z, true)
})
;(town.riverNames || []).forEach((name, i) => {
  const r = rivers[i]
  if (!r || !name) return
  const [x, z] = r.at(r.length * 0.18)
  addLabel(name, x, 0.3, z, true)
})
if (rails[0]) {
  const [x, z] = rails[0].at(rails[0].length * 0.2)
  addLabel('ทางรถไฟสายใต้', x, 0.4, z, true)
}
const projected = new T.Vector3()
function placeLabels() {
  const showMinor = view.zoom >= 1.7
  for (const { el, p, minor } of labels) {
    projected.copy(p).project(camera)
    const sx = (projected.x * 0.5 + 0.5) * innerWidth,
      sy = (-projected.y * 0.5 + 0.5) * innerHeight
    const on = (!minor || showMinor) && sx > -80 && sx < innerWidth + 80 && sy > -40 && sy < innerHeight + 40
    el.style.display = on ? '' : 'none'
    if (on) el.style.transform = `translate(${sx.toFixed(1)}px,${sy.toFixed(1)}px) translate(-50%,-100%)`
  }
}
const params = new URLSearchParams(location.search)
const view = { x: 0, z: 0, yaw: -0.24, elevation: 0.72, zoom: 1 }
function homeAngle() {
  return innerHeight > innerWidth * 1.2 && W > D ? -PI / 2 + 0.11 : -0.24
}
view.yaw = homeAngle()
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
  roads[0].at(roads[0].length * 0.48).slice(0, 2),
]
const info = [
  { name: 'ภาพรวมเมือง', caption: town.subtitle },
  ...stops,
  { name: (town.roadNames || [])[0] || 'ถนนสายหลัก', caption: 'รถ สองแถว และคนเดินบนถนนสายหลัก' },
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
  const close = clamp(max(W, D) / (innerWidth < innerHeight ? 20 : 16), 1.7, 6)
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
  view.zoom = clamp(view.zoom * ratio, 0.5, 12)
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
