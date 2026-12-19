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
for (const road of roads.slice(0, 12)) {
  if (road.length < 4) continue
  const count = min(12, Math.floor(road.length / 5))
  for (let i = 0; i < count; i++) {
    const obj = person(),
      side = i % 2 ? 1 : -1,
      speed = 0.43 + random() * 0.22
    movers.push((time) => {
      const q = (i / count + (time * speed) / road.length) % 1
      const [x, z, a] = road.at((side === 1 ? q : 1 - q) * road.length, side * 1.02)
      obj.position.set(x, 0.13 + 0.016 * Math.abs(sin(time * 8 + i)), z)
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
        const [x, z, a] = road.at(side > 0 ? n : road.length - n, side * 0.43)
        car.position.set(x, 0.151, z)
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
const crowds = {
  market: { n: 9, c: [0, 2.6], r: [3.4, 0.8], v: 0.32 },
  station: { n: 6, c: [0, -2.7], r: [4.2, 0.35], v: 0.25 },
  school: { n: 10, c: [1.3, 1.45], r: [2.5, 1.3], v: 0.75 },
  mall: { n: 7, c: [0.6, 3.95], r: [3.2, 0.3], v: 0.28 },
  temple: { n: 3, c: [0, 2.3], r: [2.1, 0.3], v: 0.2 },
  church: { n: 3, c: [0, 2.4], r: [2.1, 0.3], v: 0.2 },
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
    if (l.kind === 'school') obj.scale.setScalar(0.8)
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
      const y = l.kind === 'station' ? 0.44 : 0.094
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
const tall = { mall: 10.8, station: 5, school: 4.4, market: 3.8, temple: 6.8, church: 8 }
function addLabel(text, x, y, z, minor) {
  const el = document.createElement('div')
  el.className = 'pin' + (minor ? ' minor' : '')
  el.textContent = text
  labelLayer.append(el)
  labels.push({ el, p: new T.Vector3(x, y, z), minor })
}
for (const l of town.landmarks) if (l.name) addLabel(l.name, l.at[0], tall[l.kind] || 5, l.at[1], false)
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
  ...stops.map((l) => l.at),
  roads[0].at(roads[0].length * 0.48).slice(0, 2),
]
const info = [
  { name: 'ภาพรวมเมือง', caption: town.subtitle },
  ...stops,
  { name: (town.roadNames || [])[0] || 'ถนนสายหลัก', caption: 'รถ สองแถว และคนเดินบนถนนสายหลัก' },
]
const STOP = 6.5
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
