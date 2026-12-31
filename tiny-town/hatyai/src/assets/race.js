// ---- a motorcycle race: three honks in a row are a challenge (drive.js), and three riders from the streets around you
// take it up. The course (course.js) is closed for the traffic; first over the line wins ----
// A rival is a car of no lane: { car: what you see, m, w: where on the course, v, h ... }. It rides the ideal line as
// fast as the bends allow, keeps clear of the others and of you, and when it is knocked over it is a body like any
// other (bodies.js) until its rider is back on it
const RIVALS = 3,
  RIDERS = ['บอย', 'แบงค์', 'นัท', 'เจ', 'ฟิล์ม', 'ต้น', 'เบล', 'ไอซ์', 'โอ๊ต', 'กาย', 'ฝน', 'นิว', 'อาร์ม', 'บาส', 'มายด์', 'แนน'],
  SKILLS = [1.015, 0.965, 0.91], // how they ride, compared to you (see paceOf)
  TAGS = ['#ffb02e', '#4fc3ff', '#ff7eb0'],
  ARROW = { on: 'M24 41V9M12 21L24 8 36 21', turn: 'M14 42V25Q14 16 23 16H38M28 5L39 16 28 27' }
let race = null, // the one that is on
  rivals = null, // the three others, and
  fans = null, // those who watch: made once, for the first race
  raceEl = null
// what is kept from race to race: how many you have won, and how well you ride (1: the ideal line at its full speed)
const record = () => ({ won: 0, all: 0, pace: 0.88, ...JSON.parse(localStorage.getItem('tinyTownRace') || '{}') }),
  paceOf = (c, s) => clamp((c.ideal + 1.6) / s, 0.5, 1.1)
const clockOf = (s, n = Math.round(s * 10)) => `${Math.floor(n / 600)}:${String(Math.floor(n / 10) % 60).padStart(2, '0')}.${n % 10}`,
  // what a motorcycle can do at a speed (like the one you ride)
  pulls = (v) => 0.36 * max(0, 1 - v / 1.02) ** 1.15
function someRivals() {
  rivals ||= SKILLS.map((_, i) => {
    const car = bikes.add(0xffffff, 0xffffff)
    if (!car) return null
    car.visible = false
    car.solo = true
    car.o.rotation.order = 'YXZ'
    return { car, skill: 1, race: true, ln: null, long: bikes.long, wide: bikes.wide, v: 0, acc: 0, free: null, hit: 0, pass: 0, cross: 0, stuck: 0, wreck: false, turn: 0, on: [], exit: null, near: true, m: 0, w: 0, vw: 0, h: 0, y: 0, lastH: undefined, bias: 0, mood: 1, wait: 0, done: null, name: '', tag: TAGS[i], fellAt: -9 }
  }).filter(Boolean)
  return rivals
}
// ---- how a rival rides, for one short step ----
function rideOn(r, dt, field) {
  const { course: c, phase } = race,
    going = phase === 'go' || phase === 'over'
  let top = along(c, c.v, r.m + r.v * 0.12) * r.skill * r.mood,
    want = along(c, c.line, r.m + 0.12 + r.v * 0.3) + r.bias
  if (!going || race.clock < r.wait) top = 0
  const lo = -along(c, c.left, r.m + r.v * 0.2),
    hi = along(c, c.right, r.m + r.v * 0.2),
    close = 2 * r.long + 0.012
  // (behind the finish it rolls to a stop at the side of the street, out of the way of those who are still coming)
  if (r.done !== null) {
    top = min(top, Math.sqrt(0.3 * max(0, r.stop - r.m)))
    want = lo + 0.012
  }
  for (const o of field) {
    if (o === r || o.free || o.lost) continue
    const ahead = o.m - r.m,
      need = r.wide + o.wide + 0.013
    if (ahead < -close || ahead > 0.2 + close + max(0, r.v - o.v) * 1.1) continue
    if (Math.abs(o.w - want) < need) {
      // past it where there is room, on the nearer side
      const l = o.w - need,
        g = o.w + need
      if (l > lo && (g > hi || Math.abs(l - r.w) < Math.abs(g - r.w))) want = l
      else if (g < hi) want = g
    }
    if (ahead > 0 && Math.abs(o.w - r.w) < need - 0.004) top = min(top, max(0, o.v + (ahead - close) * 1.7))
  }
  const acc = r.v < top ? min(pulls(r.v) * r.pull, (top - r.v) / dt) : max(-0.5, (top - r.v) / dt)
  r.acc += (acc - r.acc) * min(1, dt * 12)
  r.v = max(0, r.v + acc * dt)
  // sideways only as it rides
  const most = 0.015 + 0.22 * r.v,
    vw = clamp((clamp(want, lo, hi) - r.w) * 2.6, -most, most) * min(1, r.v * 12)
  r.vw += (vw - r.vw) * min(1, dt * 5)
  const bend = (along(c, c.h, r.m + 0.1) - along(c, c.h, r.m - 0.1)) / 0.2,
    slip = atan2(r.vw, max(r.v, 0.03))
  r.m += (r.v * cos(slip) * dt) / max(0.4, 1 + bend * r.w)
  r.w += r.vw * dt
  r.h = along(c, c.h, r.m) - slip
}
// two that ride side by side do not go through each other
function apart(field, dt) {
  for (let i = 0; i < field.length; i++)
    for (let j = i + 1; j < field.length; j++) {
      const a = field[i],
        b = field[j]
      if (a.free || b.free || a.lost || b.lost || Math.abs(a.m - b.m) > a.long + b.long) continue
      const d = b.w - a.w,
        over = a.wide + b.wide + 0.003 - Math.abs(d)
      if (over <= 0) continue
      const push = min(over, 0.25 * dt) * (Math.sign(d) || 1),
        both = !a.you && !b.you
      if (!a.you) a.w -= push * (both ? 0.5 : 1)
      if (!b.you) b.w += push * (both ? 0.5 : 1)
    }
}
// where that is in the town, and how it looks: wheels, bars, lean
function placeRival(r, dt) {
  const { course: c } = race,
    { car } = r,
    { o } = car,
    h0 = along(c, c.h, r.m),
    x = along(c, c.x, r.m) + sin(h0) * r.w,
    z = along(c, c.z, r.m) + cos(h0) * r.w,
    fx = cos(r.h) * 0.05,
    fz = -sin(r.h) * 0.05
  r.y = groundY(x, z, r.y || along(c, c.y, r.m), true)
  const y1 = groundY(x + fx, z + fz, r.y, true),
    y0 = groundY(x - fx, z - fz, r.y, true)
  o.position.set(x, r.y + 0.001 * LV, z)
  o.rotation.set(tiltAt(x, z, r.h)[1], r.h, atan2(y1 - y0, 0.1))
  const yaw = r.lastH === undefined || !dt ? 0 : sin(r.h - r.lastH) / dt,
    ease = min(1, dt * 7)
  r.lastH = r.h
  car.roll = (car.roll - (r.v * dt) / car.kind.roll) % (2 * PI)
  car.steer += (clamp((yaw * car.kind.axles) / max(0.06, r.v), -0.5, 0.5) - car.steer) * ease
  car.foot += ((r.v < 0.012 ? 1 : 0) - car.foot) * ease
  leanInto(car, -Math.atan(clamp((yaw * r.v) / GRAVITY, -1, 1)) - 0.05 * car.foot, dt)
  car.pitch += (clamp(r.acc * 0.07, -0.05, 0.05) - car.pitch) * ease
  car.brake = r.acc < -0.06 || r.v < 0.01
  car.signal = 0
  car.visible = true
}
// (once a picture, before you move: driveLanes in motion.js)
function moveRivals(dt) {
  if (!race?.course || !race.field) return
  const { field, course: c, you } = race
  for (const r of rivals) {
    if (r.free) {
      // knocked over, or shoved off: until its rider is back on it (see settle)
      r.v = 0
      r.lastH = undefined
      r.car.damage = min(r.car.damage, 0.3)
      continue
    }
    // nobody rides away from you for good, and nobody is left behind for good
    const lead = you.lost ? 1 : r.m - you.m,
      calm = race.clock < 3 || r.done !== null ? 1 : clamp(1 - lead * (lead > 0 ? 0.045 : 0.03) - 0.04 * max(0, lead - 1.5), 0.6, 1.1),
      home = c.length - r.m < 3
    r.mood += ((home ? clamp(calm, 0.92, 1.03) : calm) - r.mood) * min(1, dt * 0.8)
    for (let left = dt; left > 1e-5; left -= 0.017) rideOn(r, min(left, 0.017), field)
  }
  apart(field, dt)
  for (const r of rivals) {
    if (r.free) continue
    placeRival(r, dt)
    if (r.done === null && r.m >= c.length && race.phase !== 'count') {
      r.done = race.clock - (r.m - c.length) / max(r.v, 0.05)
      r.stop = c.length + 1.95 - 0.17 * race.home.length
      race.home.push(r)
    }
  }
}
// its rider is up again: on from where it lies (bodies.js)
function rideAgain(r, b) {
  const { car } = r
  r.free = null
  r.hit = r.v = r.vw = 0
  r.wreck = false
  r.lastH = undefined
  car.lean = car.pitch = car.tip = 0
  if (!race?.course) return void (car.visible = false)
  const q = nearestOn(race.course, b.x, b.z, 1.4, null, r.m - 3, r.m + 3)
  if (!q) return
  r.m = q.m
  r.w = clamp(q.w, -along(race.course, race.course.left, q.m), along(race.course, race.course.right, q.m))
  r.y = along(race.course, race.course.y, q.m)
}
// elbow to elbow with you: that is racing, not an accident. The two go apart, each with a little of the push
function rub(c, r, { nx, nz, depth }) {
  const vx = cos(r.car.o.rotation.y) * r.v,
    vz = -sin(r.car.o.rotation.y) * r.v,
    closing = -((c.vx - vx) * nx + (c.vz - vz) * nz),
    { course } = race,
    h = along(course, course.h, r.m),
    side = nx * sin(h) + nz * cos(h),
    fore = nx * cos(h) - nz * sin(h)
  // (from the side it takes more to throw somebody over than from behind)
  if (closing > (Math.abs(side) > 0.7 ? 0.27 : 0.2)) return false
  shift(c, nx * depth * 0.6, nz * depth * 0.6)
  r.w -= side * depth * 0.4
  r.m -= fore * depth * 0.4
  r.car.o.position.x -= nx * depth * 0.4
  r.car.o.position.z -= nz * depth * 0.4
  if (closing > 0) {
    c.vx += nx * closing * 0.6
    c.vz += nz * closing * 0.6
    r.vw -= side * closing * 0.6
    r.v = max(0, r.v - fore * closing * 0.5)
  }
  return true
}

// ---- what the course looks like: arches, boards at the bends, barriers across the side streets ----
let props = null
const canvasOf = (w, h, paint) => {
    const el = document.createElement('canvas')
    el.width = w
    el.height = h
    paint(el.getContext('2d'), w, h)
    const map = new T.CanvasTexture(el)
    map.colorSpace = T.SRGBColorSpace
    map.anisotropy = 4
    return map
  },
  checks = (g, w, h, n, x0 = 0, y0 = 0) => {
    for (let i = 0; i * n < w; i++) for (let j = 0; j * n < h; j++) {
      g.fillStyle = (i + j) % 2 ? '#16181b' : '#f6f6f2'
      g.fillRect(x0 + i * n, y0 + j * n, n, n)
    }
  },
  words = (g, text, size, x, y, most, ink, weight = 800) => {
    g.font = `${weight} ${size}px ${SIGN_FONT}`
    const k = min(1, most / g.measureText(text).width)
    g.save()
    g.translate(x, y)
    g.scale(k, 1)
    g.fillStyle = ink
    g.textAlign = 'center'
    g.fillText(text, 0, 0)
    g.restore()
  }
// everything that all races share
function makeProps() {
  const lambert = (o) => new T.MeshLambertMaterial(o),
    root = new T.Group()
  root.visible = false
  scene.add(root)
  props = { root, own: new T.Group(), loose: [], barriers: null, boards: [], marks: [], tags: [] }
  root.add(props.own)
  // the plastic barriers of a road closure, orange and white, and the boards with arrows before a bend
  const barrier = new T.CylinderGeometry(0.009, 0.0175, 0.034, 4, 1, false, PI / 4)
  barrier.scale(1, 1, 3)
  barrier.translate(0, 0.017, 0)
  props.barriers = new T.InstancedMesh(barrier, lambert({ flatShading: true }), 700)
  props.barriers.instanceColor = new T.InstancedBufferAttribute(new Float32Array(700 * 3), 3)
  const board = (left) =>
    canvasOf(256, 128, (g, w, h) => {
      g.fillStyle = '#c4211c'
      g.fillRect(0, 0, w, h)
      g.strokeStyle = '#ffffff'
      g.lineWidth = 8
      g.strokeRect(6, 6, w - 12, h - 12)
      g.lineWidth = 24
      g.lineJoin = 'miter'
      for (let i = 0; i < 3; i++) {
        const x = 58 + i * 58,
          d = left ? -1 : 1
        g.beginPath()
        g.moveTo(left ? w - x : x, 26)
        g.lineTo((left ? w - x : x) + d * 34, 64)
        g.lineTo(left ? w - x : x, 102)
        g.stroke()
      }
    })
  for (const left of [true, false]) {
    const m = new T.InstancedMesh(new T.BoxGeometry(0.005, 0.045, 0.09), lambert({ map: board(left) }), 60)
    props.boards.push(m)
  }
  for (const m of [props.barriers, ...props.boards]) {
    m.count = 0
    m.castShadow = m.receiveShadow = true
    m.frustumCulled = false
    m.userData.moves = true
    root.add(m)
  }
  // the next two marks to ride through: a shimmer over the street, and which way it goes on from there
  const shimmer = () =>
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      forceSinglePass: true,
      uniforms: { uInk: { value: new T.Color(0xffc21a) }, uAlpha: { value: 0.5 } },
      vertexShader: 'varying float vUp; void main() { vUp = uv.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `${PLAINLY}uniform vec3 uInk; uniform float uAlpha; varying float vUp;
        void main() {
          gl_FragColor = vec4(uInk, uAlpha * pow(1.0 - vUp, 1.6));
          #include <colorspace_fragment>
        }`,
    }),
    tube = new T.CylinderGeometry(1, 1, 1, 28, 1, true)
  tube.translate(0, 0.5, 0)
  const signs = Object.fromEntries(
    ['on', 'left', 'right'].map((way) => [
      way,
      canvasOf(128, 128, (g) => {
        g.fillStyle = '#14181cd9'
        g.beginPath()
        g.arc(64, 64, 60, 0, 2 * PI)
        g.fill()
        g.lineWidth = 6
        g.strokeStyle = '#ffc21a'
        g.stroke()
        g.translate(way === 'left' ? 112 : 16, 16)
        g.scale(way === 'left' ? -2 : 2, 2)
        g.lineWidth = 6.5
        g.lineCap = g.lineJoin = 'round'
        g.strokeStyle = '#ffffff'
        g.stroke(new Path2D(way === 'on' ? ARROW.on : ARROW.turn))
      }),
    ]),
  )
  props.signs = signs
  for (let i = 0; i < 2; i++) {
    const ring = new T.Mesh(tube, shimmer()),
      sign = new T.Sprite(new T.SpriteMaterial({ map: signs.on, depthWrite: false, fog: false }))
    ring.renderOrder = 41
    sign.renderOrder = 42
    ring.visible = sign.visible = false
    root.add(ring, sign)
    props.marks.push({ ring, sign })
  }
  // the names over their heads
  for (const r of rivals) {
    const el = document.createElement('canvas')
    el.width = 192
    el.height = 52
    const map = new T.CanvasTexture(el)
    map.colorSpace = T.SRGBColorSpace
    const tag = new T.Sprite(new T.SpriteMaterial({ map, depthWrite: false, fog: false, sizeAttenuation: false }))
    tag.scale.set(0.105, 0.0284, 1)
    tag.renderOrder = 43
    root.add(tag)
    props.tags.push({ r, el, map, tag })
  }
}
// an arch of air over the street, as at every fun run here, with a banner on it, and the line across the road
function archOver(c, i, finish) {
  const asphalt = roadW(c.pts[i].ri)[1] / 2,
    half = asphalt + 0.045,
    [x, z, h] = [c.x[i], c.z[i], c.h[i]],
    high = 0.225,
    bow = 0.07,
    r = 0.02,
    pts = [[-half, -0.05]],
    group = new T.Group(),
    curve = new T.CurvePath()
  for (const s of [-1, 1])
    for (let k = 0; k <= 5; k++) {
      const a = ((s < 0 ? k : 5 - k) * PI) / 10
      pts.push([s * (half - bow + bow * cos(a)), high - bow + bow * sin(a)])
    }
  pts.push([half, -0.05])
  for (let k = 1; k < pts.length; k++) curve.add(new T.LineCurve3(new T.Vector3(0, pts[k - 1][1], pts[k - 1][0]), new T.Vector3(0, pts[k][1], pts[k][0])))
  const skin = canvasOf(64, 64, (g) => {
    if (finish) return checks(g, 64, 64, 32)
    g.fillStyle = '#d8231c'
    g.fillRect(0, 0, 64, 64)
    g.fillStyle = '#f6f6f2'
    g.fillRect(0, 0, 14, 64)
  })
  skin.wrapS = skin.wrapT = T.RepeatWrapping
  skin.repeat.set(Math.round(curve.getLength() / (finish ? 0.062 : 0.13)), finish ? 2 : 1)
  const arch = new T.Mesh(new T.TubeGeometry(curve, 48, r, 10), new T.MeshLambertMaterial({ map: skin }))
  arch.castShadow = arch.receiveShadow = true
  group.add(arch)
  const tall = min(0.078, (2 * half - 0.05) * 0.172),
    cloth = new T.MeshLambertMaterial({
      map: canvasOf(1024, 176, (g, w, ht) => {
        if (finish) checks(g, w, ht, 22)
        g.fillStyle = finish ? '#d8231c' : '#16305f'
        g.fillRect(finish ? 88 : 0, 0, finish ? w - 176 : w, ht)
        words(g, finish ? 'เส้นชัย' : 'จุดสตาร์ท', 104, w / 2, 102, 700, '#ffffff')
        words(g, finish ? 'FINISH' : 'HAT YAI STREET RACE', 40, w / 2, 156, 700, finish ? '#ffe08a' : '#ffc21a')
      }),
    }),
    banner = new T.PlaneGeometry(tall / 0.172, tall)
  for (const s of [-1, 1]) {
    const m = new T.Mesh(banner, cloth)
    m.position.set(s * (r + 0.003), high, 0)
    m.rotation.y = (s * PI) / 2
    m.castShadow = s > 0
    group.add(m)
  }
  group.position.set(x, c.y[i], z)
  group.rotation.y = h
  const N = 16,
    pos = [],
    uv = [],
    idx = []
  for (let k = 0; k <= N; k++)
    for (const e of [0, 1]) {
      const w = mix(-asphalt, asphalt, k / N),
        u = (e - 0.5) * 0.07,
        X = x + cos(h) * u + sin(h) * w,
        Z = z - sin(h) * u + cos(h) * w
      pos.push(X, groundY(X, Z, c.y[i], true) + 0.0012, Z)
      uv.push(k / N, e)
      if (e && k < N) idx.push(k * 2, k * 2 + 1, k * 2 + 2, k * 2 + 1, k * 2 + 3, k * 2 + 2)
    }
  const strip = new T.BufferGeometry()
  strip.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  strip.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  strip.setIndex(idx)
  const squares = max(4, Math.round((asphalt * 2) / 0.035)),
    line = new T.Mesh(strip, new T.MeshBasicMaterial({ map: canvasOf(squares * 16, 32, (g, w, ht) => checks(g, w, ht, 16)), transparent: true, opacity: 0.92, depthWrite: false, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3 }))
  line.renderOrder = 39
  props.own.add(group, line)
}
const propAt = new T.Object3D(),
  ORANGE = new T.Color(0xf0641e),
  WHITE = new T.Color(0xf2f2ee)
function setProp(mesh, i, p) {
  propAt.position.set(p.x, p.y, p.z)
  propAt.rotation.set(p.roll || 0, p.h, p.tilt || 0, 'YXZ')
  propAt.updateMatrix()
  mesh.setMatrixAt(i, propAt.matrix)
}
// across every street that meets the course, and at the outside of the bends
function dressCourse(c) {
  if (!props) makeProps()
  undress()
  props.root.visible = true
  archOver(c, c.zero, false)
  archOver(c, c.zero + Math.round(c.length / CSTEP), true)
  const list = props.loose,
    [x0, x1, z0, z1] = c.box
  for (const [ri, road] of roads.entries()) {
    const b = (road.box ||= boxOf(road))
    if (b[0] > x1 + 0.3 || b[1] < x0 - 0.3 || b[2] > z1 + 0.3 || b[3] < z0 - 0.3) continue
    let was = null
    for (let n = 0; ; ) {
      const [x, z] = road.at(n),
        off = offCourse(c, x, z, roadY(x, z) + lift[ri](n) + 0.15 * LV),
        on = off !== null && off < 0
      if (was !== null && on !== was) barriersAt(c, ri, road, n, on ? -1 : 1, list)
      was = on
      if (n === road.length) break
      n = min(road.length, n + (on ? 0.03 : max(0.03, (off ?? 0.9) - 0.05)))
    }
  }
  const m = props.barriers
  m.count = min(list.length, 700)
  list.length = m.count
  list.forEach((p, i) => {
    setProp(m, i, p)
    m.setColorAt(i, p.white ? WHITE : ORANGE)
  })
  m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = true
  // boards
  const at = [0, 0]
  for (const b of c.bends) {
    if (Math.abs(b.turn) < 0.6) continue
    const out = b.turn > 0 ? 1 : -1, // (outside: to the right in a left-hand bend)
      mesh = props.boards[b.turn > 0 ? 0 : 1],
      long = b.end - b.m
    for (let k = -1; k < 2; k++) {
      const q = b.m + long * 0.5 + k * max(0.13, long * 0.22),
        h = along(c, c.h, q),
        w = out * (along(c, out > 0 ? c.right : c.left, q) + 0.052),
        x = along(c, c.x, q) + sin(h) * w,
        z = along(c, c.z, q) + cos(h) * w,
        i = b.turn > 0 ? 0 : 1
      if (at[i] >= 60 || solid(x, z, true, along(c, c.y, q)) || nearestOn(c, x, z, 0.4)?.away < 0.045) continue
      setProp(mesh, at[i]++, { x, y: groundY(x, z, along(c, c.y, q)) + 0.024, z, h: along(c, c.h, q - 0.42 - long * 0.2) })
    }
  }
  props.boards.forEach((m, i) => {
    m.count = at[i]
    m.instanceMatrix.needsUpdate = true
  })
  fanOut(c)
}
// a row of them across a street. way: which way along the road is off the course
function barriersAt(c, ri, road, n, way, list) {
  const [, asphalt] = roadW(ri),
    count = max(2, Math.round(asphalt / 0.084)),
    m = clamp(n + way * 0.03, 0, road.length)
  for (let k = 0; k < count; k++) {
    const [x, z, a] = road.at(m, ((k + 0.5) / count - 0.5) * asphalt),
      q = nearestOn(c, x, z, 0.4)
    if ((q && q.away < max(c.left[q.i], c.right[q.i]) + 0.045) || buildingAt(x, z) || deckAt(x, z) || noGround(x, z) || list.some((p) => hypot(p.x - x, p.z - z) < 0.045)) continue
    list.push({ x, y: floorAt(x, z, true), z, h: a, white: list.length % 2 > 0, vx: 0, vy: 0, vz: 0, spin: 0, tilt: 0, roll: 0, x0: x, z0: z, h0: a, hit: false })
  }
}
function undress() {
  if (!props) return
  props.root.visible = false
  props.loose.length = 0
  for (const m of [...props.own.children]) {
    props.own.remove(m)
    m.traverse((o) => {
      o.geometry?.dispose()
      o.material?.map?.dispose()
      o.material?.dispose()
    })
  }
  for (const f of fans || []) f.u.visible = false
}
// knocked about: whoever rides into a barrier sends it flying
function kickProps(dt) {
  const { loose: list, barriers } = props,
    hits = [{ x: drive.body.x, z: drive.body.z, h: drive.body.h, y: drive.body.g, vx: drive.body.vx, vz: drive.body.vz, long: drive.body.long, wide: drive.body.wide, you: true }]
  for (const r of rivals) if (r.free) hits.push({ x: r.free.x, z: r.free.z, h: r.free.h, y: r.free.g, vx: r.free.vx, vz: r.free.vz, long: r.long, wide: r.wide })
  let moved = false,
    bang = 0
  list.forEach((p, i) => {
    if (!p.hit || p.still)
      for (const b of hits) {
        const dx = p.x - b.x,
          dz = p.z - b.z
        if (Math.abs(dx) > 0.12 || Math.abs(dz) > 0.12 || Math.abs(p.y - b.y) > 0.05) continue
        const v = hypot(b.vx, b.vz),
          u = dx * cos(b.h) - dz * sin(b.h),
          w = dx * sin(b.h) + dz * cos(b.h)
        if (v < 0.01 || Math.abs(u) > b.long + 0.012 || Math.abs(w) > b.wide + 0.02) continue
        Object.assign(p, { hit: true, still: false, vx: b.vx * 1.15 + either(0.03), vz: b.vz * 1.15 + either(0.03), vy: 0.03 + v * 0.12, spin: either(9) * min(1, v * 3), lay: Math.sign(w || 1) })
        if (b.you) bang = max(bang, v)
      }
    if (!p.hit || p.still) return
    moved = true
    const g = floorAt(p.x, p.z)
    p.vy -= 0.45 * dt
    p.x += p.vx * dt
    p.y += p.vy * dt
    p.z += p.vz * dt
    p.h += p.spin * dt
    p.roll += (p.lay * 1.45 - p.roll) * min(1, dt * 5)
    if (p.y < g + 0.008) {
      p.y = g + 0.008
      p.vy = Math.abs(p.vy) > 0.05 ? -p.vy * 0.3 : 0
      const slow = Math.exp(-5 * dt)
      p.vx *= slow
      p.vz *= slow
      p.spin *= slow
      if (hypot(p.vx, p.vz) < 0.004 && !p.vy) p.still = true
    }
    if (solid(p.x, p.z, false, p.y)) p.vx = p.vz = 0
    setProp(barriers, i, p)
  })
  if (moved) barriers.instanceMatrix.needsUpdate = true
  return bang
}
function resetProps() {
  props.loose.forEach((p, i) => {
    Object.assign(p, { x: p.x0, z: p.z0, h: p.h0, y: floorAt(p.x0, p.z0, true), vx: 0, vy: 0, vz: 0, spin: 0, tilt: 0, roll: 0, hit: false, still: false })
    setProp(props.barriers, i, p)
  })
  props.barriers.instanceMatrix.needsUpdate = true
}
// ---- those who watch, along the start and the finish ----
function fanOut(c) {
  fans ||= [...Array(44)].map(() => {
    const u = walkers.add(SHIRTS[Math.floor(Math.random() * SHIRTS.length)], TROUSERS[Math.floor(Math.random() * TROUSERS.length)])
    if (u) u.visible = false
    return u && { u, x: 0, y: 0, z: 0, h: 0, a: Math.random() * 9, joy: 0, on: false }
  }).filter(Boolean)
  let k = 0
  for (const [from, to, share] of [[-0.75, 1.0, 0.4], [c.length - 1.1, c.length + 1.0, 1]])
    for (let m = from; m < to && k < fans.length * share; m += 0.05 + Math.random() * 0.05)
      for (const side of [-1, 1]) {
        if (k >= fans.length * share || Math.random() < 0.18) continue
        const h = along(c, c.h, m),
          w = side * (roadW(c.pts[clamp(Math.round(m / CSTEP) + c.zero, 0, c.n - 1)].ri)[1] / 2 + 0.016 + Math.random() * 0.022),
          x = along(c, c.x, m) + sin(h) * w,
          z = along(c, c.z, m) + cos(h) * w,
          y = along(c, c.y, m)
        if (tarred(x, z) || solid(x, z, true, y) || stakeNear(x, z, 0.014) || fans.some((f, i) => i < k && hypot(f.x - x, f.z - z) < 0.026)) continue
        const f = fans[k++]
        Object.assign(f, { x, z, y: floorAt(x, z), h: h + (side < 0 ? -PI / 2 : PI / 2) + either(0.35), on: true, joy: 0 })
        const woman = Math.random() < 0.5
        f.u.paint.set(SHIRTS[Math.floor(Math.random() * SHIRTS.length)])
        f.u.wear = woman ? WEAR.hair : Math.random() < 0.3 ? WEAR.cap : 0
        f.u.visible = true
        delete f.u.knock
        f.u.o.rotation.order = 'XYZ'
      }
  for (let i = k; i < fans.length; i++) {
    fans[i].on = false
    fans[i].u.visible = false
  }
  walkers.age = 99
}
function cheerOn(dt) {
  const { field } = race,
    all = race.phase === 'over' || race.phase === 'count'
  for (const f of fans) {
    if (!f.on) continue
    if (f.u.knock) {
      // (knocked over: back on their feet they go to where they stood, see knockPose)
      f.u.o.position.set(f.x, f.y, f.z)
      f.u.o.rotation.set(0, f.h, 0)
      f.u.blow = f.joy = 0
      continue
    }
    let near = 9
    for (const r of field) {
      const p = r.you ? drive.body : r.car.o.position
      near = min(near, hypot(p.x - f.x, p.z - f.z))
    }
    f.joy += ((near < 1.3 ? 1 : all && near < 4 ? 0.6 : 0) - f.joy) * min(1, dt * 3)
    const t = time * 7 + f.a * 5,
      hop = max(0, sin(t)) * f.joy
    f.u.o.position.set(f.x, f.y + 0.006 * hop, f.z)
    f.u.o.rotation.set(0, f.h + sin(time * 0.7 + f.a) * 0.12, 0)
    // (arms: 4 and how high, see models.js)
    f.u.blow = f.joy > 0.08 ? 4 + clamp(0.88 * f.joy + 0.07 * sin(t * 1.3), 0.02, 0.97) : 0
    f.u.swing = 0
    f.u.lift = 0
  }
}

// ---- how it goes: the challenge, the grid, 3-2-1, the race, the result ----
function makeBoard(hud) {
  raceEl = document.createElement('div')
  raceEl.id = 'race'
  raceEl.innerHTML = `<div class="stand"><div class="rank"><b>1</b><span>/${RIVALS + 1}</span></div><div class="nums"><b>0:00.0</b><span></span></div><button class="quit">เลิกแข่ง</button></div>
    <div class="turn"><svg viewBox="0 0 48 48"><path/></svg><b></b></div>
    <div class="blink"></div><div class="count"></div><div class="shout"></div>
    <div class="card"><small></small><h2></h2><ol></ol><p></p><div class="go"><button data-a="again">แข่งอีกครั้ง</button><button data-a="other">สนามใหม่</button><button data-a="done">ขี่เล่นต่อ</button></div></div>
    <div class="veil"><small>ท้าแข่งมอเตอร์ไซค์</small><h2></h2><p></p><ul></ul></div>`
  hud.append(raceEl)
  raceEl.querySelector('.quit').onclick = () => quitRace()
  for (const b of raceEl.querySelectorAll('.card button')) b.onclick = () => nextRace(b.dataset.a)
}
const inRace = (q) => raceEl.querySelector(q),
  show = (q, on) => inRace(q).classList.toggle('show', !!on)
// seat: what the race can do with you (drive.js)
function challenge(seat) {
  if (race || !someRivals().length) return
  if (!raceEl) makeBoard(seat.hud)
  seat.hud.classList.add('racing')
  // the motorcycles around you: those are the ones who come along
  const b = drive.body,
    near = awake
      .filter((q) => q.car.kind === bikes && !q.free && !q.race && q.car.visible)
      .map((q) => ({ q, far: hypot(q.car.o.position.x - b.x, q.car.o.position.z - b.z) }))
      .filter((o) => o.far < 2.6)
      .sort((p, q) => p.far - q.far)
      .slice(0, RIVALS)
  race = { seat, phase: 'call', t: 0, clock: 0, course: null, field: null, home: [], you: null, near, count: 0, answered: 0, shown: {}, marks: [], next: 0, again: false, wrong: 0 }
  const names = [...RIDERS].sort(() => Math.random() - 0.5)
  rivals.forEach((r, i) => {
    const as = near[i]?.q.car
    r.name = names[i]
    r.car.paint.set(as ? as.paint : BIKES[Math.floor(Math.random() * BIKES.length)])
    r.car.trim = as ? as.trim : SHIRTS[Math.floor(Math.random() * SHIRTS.length)]
  })
  seat.tip(near.length ? `${names[0]} รับคำท้า! ไปที่จุดสตาร์ท` : 'มีคนรับคำท้าแล้ว! ไปที่จุดสตาร์ท', 1700)
}
// behind the curtain: the course is found and closed, everybody goes to the start
function setUp() {
  const { seat, near, again } = race
  let c = race.course
  if (!again || !c) {
    undress()
    openStreets(9e9, 9e9)
    c = race.course = layCourse(drive.body.x, drive.body.z, drive.body.h)
    if (!c) return false
    closeStreets(c)
    for (const { q } of near) if (q.ln?.cars.includes(q) && !q.free) extras.has(q) ? dismiss(q) : setAside(q)
    race.near = []
    clearCourse(c)
    dressCourse(c)
    // the marks to ride through: before each bend, and now and then on the way
    const marks = c.bends.filter((b) => Math.abs(b.turn) > 0.55).map((b) => ({ m: max(0.4, b.m - 0.12), way: b.turn > 0 ? 'left' : 'right' }))
    for (let i = marks.length - 1; i > 0; i--) if (marks[i].m - marks[i - 1].m < 0.7) marks.splice(i, 1)
    for (let i = 0, from = 0; i <= marks.length; i++) {
      const to = marks[i]?.m ?? c.length,
        n = Math.floor((to - from) / 3.6)
      for (let k = 1; k <= n; k++) marks.splice(i++, 0, { m: from + ((to - from) * k) / (n + 1), way: 'on' })
      from = to
    }
    race.marks = marks
  } else resetProps()
  // the grid: side by side as many as the street has room for, you in the first row
  const wide = c.left[c.zero] + c.right[c.zero],
    row = clamp(Math.floor(wide / 0.056) + 1, 2, RIVALS + 1),
    slots = [...Array(row).keys()].sort(() => Math.random() - 0.5)
  race.you = { you: true, m: 0, w: 0, v: 0, long: bikes.long, wide: bikes.wide, name: 'คุณ', done: null, lost: false, off: 0, free: null }
  race.field = [race.you, ...rivals]
  race.field.forEach((r, i) => {
    const line = Math.floor(i / row),
      s = line ? i - row : slots[i],
      n = line ? race.field.length - row : row
    r.m = -0.045 - r.long - line * 0.13
    r.w = -c.left[c.zero] + (wide * (s + 0.5)) / n
    r.v = 0
    if (r.you) return
    if (r.free) mend(r)
    heal(r.car)
    Object.assign(r, { vw: 0, acc: 0, done: null, stop: Infinity, mood: 1, wait: 0.1 + Math.random() * 0.3, bias: either(0.018), pull: 0.94 + 0.12 * Math.random(), h: along(c, c.h, r.m), y: along(c, c.y, r.m), lastH: undefined, free: null })
    r.car.keepDents = true
    placeRival(r, 0)
  })
  walkers.age = bikes.age = 99
  const { pace } = record()
  rivals.forEach((r, i) => (r.skill = clamp(pace * SKILLS[i], 0.45, 1.06)))
  const { you } = race,
    h = along(c, c.h, you.m)
  seat.put(along(c, c.x, you.m) + sin(h) * you.w, along(c, c.z, you.m) + cos(h) * you.w, h, along(c, c.y, you.m))
  Object.assign(race, { clock: 0, home: [], next: 0, count: 0, wrong: 0, shown: {}, again: false })
  return true
}
// whatever stands about on the course without a driver
function clearCourse(c) {
  for (const b of [...loose]) {
    if (b.c || b.unit === drive.body.unit) continue
    const q = nearestOn(c, b.x, b.z, 0.5, b.g)
    if (!q || q.away > max(c.left[q.i], c.right[q.i]) + 0.05) continue
    const i = strays.indexOf(b)
    if (i < 0) continue
    strays.splice(i, 1)
    loose.delete(b)
    b.unit.visible = false
    heal(b.unit)
    const s = stolen.findIndex(({ q }) => q.car === b.unit)
    if (s >= 0) home(stolen.splice(s, 1)[0])
  }
}
function curtain(on) {
  show('.veil', on)
  inRace('.veil').classList.remove('told')
  if (on) {
    for (const q of ['.stand', '.turn', '.count', '.shout', '.card']) show(q, false)
    race.phase = 'veil'
    race.t = race.ready = 0
  }
}
function titleCard() {
  const { course: c } = race,
    veil = inRace('.veil')
  veil.querySelector('h2').textContent = c.names.slice(0, 4).join(' › ') || 'สนามกลางเมืองหาดใหญ่'
  veil.querySelector('p').textContent = `ระยะทาง ${((c.length * MPU) / 1000).toFixed(1)} กม. · ${c.bends.length} โค้ง`
  veil.querySelector('ul').innerHTML = rivals.map((r) => `<li style="--ink:${r.tag}">${r.name}</li>`).join('')
  veil.classList.add('told')
  for (const { r, el, map } of props.tags) {
    const g = el.getContext('2d'),
      [w, h] = [el.width, el.height]
    g.clearRect(0, 0, w, h)
    g.fillStyle = '#12171bcc'
    g.beginPath()
    g.roundRect(2, 4, w - 4, h - 8, 14)
    g.fill()
    g.fillStyle = r.tag
    g.beginPath()
    g.arc(26, h / 2, 9, 0, 2 * PI)
    g.fill()
    words(g, r.name, 30, w / 2 + 14, h / 2 + 10, w - 64, '#ffffff', 700)
    map.needsUpdate = true
  }
}
// once a picture, while a race is on (driveStep)
function raceFrame(dt) {
  if (!race) return
  const { seat, course: c, you, shown } = race
  race.t += dt
  if (race.phase === 'call') {
    // they answer
    while (race.answered < 2 && race.t > 0.35 + race.answered * 0.3) {
      race.answered++
      toot?.(race.near[race.answered - 1]?.far ?? 0.8, 'bike')
    }
    if (race.t > 1.25) curtain(true)
    return
  }
  if (race.phase === 'veil') {
    // (when it is dark: this takes a moment)
    if (!race.ready && race.t > 0.4) {
      race.ready = race.t
      if (!setUp()) {
        endRace()
        return seat.tip('แถวนี้ไม่มีถนนยาวพอให้แข่ง ลองขี่เข้าไปใกล้ถนนใหญ่แล้วบีบแตรใหม่', 5000)
      }
      titleCard()
    }
    if (race.ready && race.t > race.ready + 1.9) {
      curtain(false)
      race.phase = 'count'
      race.t = 0
      show('.stand', true)
    }
    return
  }
  if (!c) return
  kickProps(dt) && seat.bang(0.12)
  cheerOn(dt)
  markOut(dt)
  if (race.phase === 'count') {
    const n = Math.floor((race.t - 0.7) / 0.85)
    if (n >= 0 && n !== race.count - 1 && n < 4) {
      race.count = n + 1
      shoutOut('.count', n < 3 ? String(3 - n) : 'ไป!')
      seat.note(n < 3 ? 440 : 880, 0, n < 3 ? 0.16 : 0.5, 0.16)
      if (n === 3) {
        race.phase = 'go'
        race.t = race.clock = 0
        seat.cheer(0.5, 2)
      }
    }
    return standings()
  }
  race.clock += dt
  if (you.done === null) keepTrack(dt)
  if (race.phase === 'over' && race.t > 1.5 && !shown.card) {
    shown.card = true
    show('.stand', false)
    show('.turn', false)
    show('.card', true)
    seat.freeMouse()
  }
  if (shown.card) writeCard()
  standings()
}
// where you are on the course; lost: off it, or off your motorcycle
function keepTrack(dt) {
  const { seat, course: c, you } = race,
    b = drive.body,
    riding = drive.mode === 'car',
    q = riding && nearestOn(c, b.x, b.z, 0.7, b.g, you.m - 1.3, you.m + 1.3)
  if (q && q.w > -c.left[q.i] - 0.22 && q.w < c.right[q.i] + 0.22) {
    you.m = q.m
    you.w = q.w
    you.v = b.vx * cos(c.h[q.i]) - b.vz * sin(c.h[q.i])
    you.lost = false
    you.off = 0
    // the wrong way round
    race.wrong = you.v < -0.06 || (you.v < 0.05 && cos(b.h - c.h[q.i]) < -0.3) ? race.wrong + dt : 0
  } else {
    you.lost = true
    you.v = 0
    you.off += dt
  }
  if (!riding && !drive.act && you.off > 2.3) backOn()
  else if (riding && you.off > 7) backOn()
  while (race.marks[race.next] && you.m > race.marks[race.next].m - 0.04) {
    race.next++
    seat.note(1180, 0, 0.09, 0.05)
  }
  if (you.m >= c.length) {
    you.done = race.clock - (you.m - c.length) / max(you.v, 0.05)
    race.home.push(you)
    race.home.sort((p, q) => p.done - q.done)
    const place = race.home.indexOf(you) + 1
    race.phase = 'over'
    race.t = 0
    race.place = place
    drive.stop = false
    shoutOut('.count', place === 1 ? 'ชนะ!' : `ที่ ${place}`)
    seat.cheer(1, 3.4)
    if (place === 1) {
      seat.fanfare()
      confetti(c)
    } else for (const [i, f] of [523, 494, 440].entries()) seat.note(f, i * 0.17, 0.22, 0.09)
    const score = record()
    score.all++
    if (place === 1) score.won++
    // (the next ones ride as well as you do)
    score.pace = mix(score.pace, paceOf(c, you.done), score.all < 3 ? 0.7 : 0.4)
    localStorage.setItem('tinyTownRace', JSON.stringify(score))
    race.score = score
  }
}
// back on the course, where you left it (R, or after a fall)
function backOn() {
  const { course: c, you, seat } = race
  let m = max(-0.1, you.m - 0.15)
  // (not on top of somebody)
  while (rivals.some((r) => Math.abs(r.m - m) < 0.12 && Math.abs(r.w) < 0.05 && !r.free) && m > you.m - 0.8) m -= 0.1
  const h = along(c, c.h, m)
  seat.put(along(c, c.x, m), along(c, c.z, m), h, along(c, c.y, m))
  Object.assign(you, { m, w: 0, off: 0, lost: false })
  shoutOut('.blink', '')
}
function confetti(c) {
  const i = c.zero + Math.round(c.length / CSTEP),
    inks = [0xff4d4d, 0xffc21a, 0x3fc1ff, 0x5fd35f, 0xff7eb0, 0xffffff]
  for (let k = 0; k < 210; k++) {
    const w = either(roadW(c.pts[i].ri)[1] / 2),
      u = Math.random() * 0.9 - 0.1
    mote(c.x[i] + sin(c.h[i]) * w + cos(c.h[i]) * u, c.y[i] + 0.16 + Math.random() * 0.12, c.z[i] + cos(c.h[i]) * w - sin(c.h[i]) * u, either(0.05), 0.02 + Math.random() * 0.05, either(0.05), -0.0022, inks[k % 6], 3.5 + Math.random() * 2, 0.055, 1)
  }
  for (const m of motes.slice(-210)) m.floor = c.y[i]
}
// the next two marks, and the arrows on them; the names
function markOut(dt) {
  const { course: c, marks, next, you } = race
  props.marks.forEach(({ ring, sign }, k) => {
    const mk = race.phase === 'over' ? null : marks[next + k]
    ring.visible = sign.visible = !!mk
    if (!mk) return
    const m = mk.m,
      y = along(c, c.y, m),
      r = min(0.2, max(along(c, c.left, m), along(c, c.right, m)) + 0.02),
      far = m - you.m
    ring.position.set(along(c, c.x, m), y, along(c, c.z, m))
    ring.scale.set(r, 0.2, r)
    ring.material.uniforms.uAlpha.value = (k ? 0.2 : 0.42) * clamp(far / 0.25, 0.15, 1)
    sign.position.set(ring.position.x, y + 0.155 + 0.006 * sin(time * 3), ring.position.z)
    const size = (0.085 + min(far, 5) * 0.012) * (k ? 0.75 : 1)
    sign.scale.set(size, size, 1)
    sign.material.opacity = (k ? 0.55 : 1) * clamp(far / 0.2, 0, 1)
    if (sign.material.map !== props.signs[mk.way]) sign.material.map = props.signs[mk.way]
  })
  for (const { r, tag } of props.tags) {
    const p = r.car.o.position,
      far = hypot(p.x - chase.position.x, p.z - chase.position.z)
    tag.visible = r.car.visible && far > 0.2 && far < 9
    tag.position.set(p.x, p.y + 0.082, p.z)
    tag.material.opacity = clamp((far - 0.2) * 4, 0, 1) * clamp((9 - far) / 2, 0, 1)
  }
}
function shoutOut(q, text) {
  const el = inRace(q)
  el.textContent = text
  el.classList.remove('show')
  void el.offsetWidth // (the animation from its beginning)
  el.classList.add('show')
}
const ahead = (p, q) => (p.done ?? Infinity) - (q.done ?? Infinity) || q.m - p.m
// the numbers: written only when they change
function standings() {
  const { course: c, you, shown, field } = race,
    set = (key, value, write) => {
      if (shown[key] === value) return
      shown[key] = value
      write(value)
    }
  set('rank', race.place || [...field].sort(ahead).indexOf(you) + 1, (v) => (inRace('.rank b').textContent = v))
  const t = you.done ?? race.clock
  if (race.t - (shown.at || 0) > 0.09 || race.t < (shown.at || 0)) {
    shown.at = race.t
    set('clock', clockOf(t), (v) => (inRace('.nums b').textContent = v))
    const left = max(0, Math.round(((c.length - you.m) * MPU) / 10) * 10)
    set('left', left >= 1000 ? `เหลือ ${(left / 1000).toFixed(1)} กม.` : `เหลือ ${left} ม.`, (v) => (inRace('.nums span').textContent = v))
    const mk = race.phase === 'go' ? race.marks.slice(race.next).find((m) => m.way !== 'on') : null,
      far = mk ? max(0, Math.round(((mk.m - you.m) * MPU) / 10) * 10) : Infinity,
      wrong = race.phase === 'go' && (race.wrong > 0.8 ? 'ผิดทาง! กลับรถ' : you.lost && you.off > 1.2 && drive.mode === 'car' ? 'ออกนอกสนาม กำลังพากลับ' : '')
    set('turn', far < 160 && !wrong ? `${mk.way}|${far}` : '', (v) => {
      show('.turn', v)
      if (!v) return
      const [way, m] = v.split('|')
      inRace('.turn path').setAttribute('d', ARROW.turn)
      inRace('.turn svg').style.transform = way === 'left' ? 'scaleX(-1)' : ''
      inRace('.turn b').textContent = m > 0 ? m + ' ม.' : 'เลี้ยว'
    })
    set('wrong', wrong || '', (v) => {
      inRace('.shout').textContent = v
      show('.shout', v)
    })
  }
}
function writeCard() {
  const { field, you, shown, score, place } = race,
    list = [...field].sort(ahead),
    text = list.map((r) => `${r.name}|${r.done === null ? '' : clockOf(r.done)}`).join()
  if (shown.results === text) return
  shown.results = text
  const card = inRace('.card')
  card.classList.toggle('won', place === 1)
  card.querySelector('small').textContent = place === 1 ? 'เข้าเส้นชัยคนแรก' : 'เข้าเส้นชัย'
  card.querySelector('h2').textContent = place === 1 ? 'คุณชนะ!' : `คุณได้ที่ ${place}`
  card.querySelector('ol').innerHTML = list.map((r) => `<li class="${r === you ? 'me' : ''}" style="--ink:${r.tag || '#ffffff'}"><b>${r.name}</b><span>${r.done === null ? 'กำลังมา' : clockOf(r.done)}</span></li>`).join('')
  card.querySelector('p').textContent = `ชนะแล้ว ${score.won} จาก ${score.all} สนาม`
}
// after the race
function nextRace(what) {
  if (!race || !race.shown.card) return
  if (what === 'done') return quitRace()
  race.again = what === 'again'
  race.place = 0
  curtain(true)
}
// enough of it: the streets are opened again behind the curtain
function quitRace() {
  if (!race || race.phase === 'quit') return
  if (!race.course) return endRace()
  curtain(true)
  race.phase = 'quit'
  const { seat } = race,
    mine = race
  setTimeout(() => {
    if (race === mine) endRace()
    seat.tip('', 0)
  }, 380)
}
function endRace() {
  if (!race) return
  race.seat.hud.classList.remove('racing')
  const b = drive?.body
  for (const r of rivals) {
    if (r.free) mend(r)
    r.car.visible = false
    r.car.keepDents = false
    r.free = null
  }
  undress()
  race = null
  openStreets(b ? b.x : 9e9, b ? b.z : 9e9)
  bikes.age = walkers.age = 99
  for (const q of ['.veil', '.stand', '.turn', '.count', '.shout', '.card', '.blink']) show(q, false)
}
// the others on the radar, and the finish
function raceDots() {
  if (!race?.field) return []
  const c = race.course,
    i = c.zero + Math.round(c.length / CSTEP)
  return [{ x: c.x[i], z: c.z[i], c: '#ffffff' }, ...rivals.map((r) => ({ x: r.car.o.position.x, z: r.car.o.position.z, c: r.tag }))]
}
// the course on the radar (its canvas is in units of the town here)
function drawCourse(g, px, pz, reach) {
  const c = race?.course
  if (!c || !race.you) return
  g.beginPath()
  let on = false
  for (let i = max(0, Math.round(race.you.m / CSTEP) + c.zero), end = c.zero + Math.round(c.length / CSTEP); i <= end; i += 2) {
    const near = Math.abs(c.x[i] - px) < reach && Math.abs(c.z[i] - pz) < reach
    if (near) on ? g.lineTo(c.x[i], c.z[i]) : g.moveTo(c.x[i], c.z[i])
    on = near
  }
  g.lineCap = g.lineJoin = 'round'
  g.lineWidth = 0.13
  g.strokeStyle = '#a03bff'
  g.stroke()
}
