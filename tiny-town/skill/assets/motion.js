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
      const car = model([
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
}
function pause(on) {
  paused = on
  pressed('pause', on)
  $('#pause').textContent = on ? 'Play' : 'Pause'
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
const targets = [
  [0, 0],
  ...town.landmarks.map((l) => l.at),
  roads[0].at(roads[0].length * 0.48).slice(0, 2),
]
function flight(t) {
  const n = (t / 5.5) % targets.length,
    i = Math.floor(n),
    j = (i + 1) % targets.length
  const f = clamp((n - i - 0.38) / 0.62, 0, 1),
    s = f * f * (3 - 2 * f)
  view.x = mix(targets[i][0], targets[j][0], s)
  view.z = mix(targets[i][1], targets[j][1], s)
  const wide = homeAngle()
  view.yaw =
    mix(i ? -0.26 : wide, j ? -0.26 : wide, s) +
    0.19 * sin((t * 2 * PI) / (targets.length * 5.5)) * (i && j ? 1 : i ? 1 - s : s)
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
