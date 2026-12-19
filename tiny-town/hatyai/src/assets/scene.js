const $ = (selector) => document.querySelector(selector)
document.title = $('h1').textContent = town.title
$('small').textContent = town.subtitle
$('footer').textContent = town.credit
const scene = new T.Scene(),
  camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 500)
const renderer = new T.WebGLRenderer({ antialias: true, alpha: true })
const canvas = renderer.domElement
document.body.append(canvas)
renderer.shadowMap.enabled = true
renderer.shadowMap.type = T.PCFSoftShadowMap
const sky = new T.HemisphereLight(0xfff9ed, 0xffddbf, 1.85)
const sun = new T.DirectionalLight(0xffedce, 2.25)
sun.position.set(-36, 62, 28)
sun.castShadow = true
const [W, D] = town.size,
  R = Math.hypot(W, D) / 2 + 3
Object.assign(sun.shadow.camera, { left: -R, right: R, top: R, bottom: -R, near: 1, far: 200 })
sun.shadow.mapSize.set(2048, 2048)
sun.shadow.bias = -0.00025
sun.shadow.normalBias = 0.035
scene.add(sun, sky)
const { sin, cos, hypot, PI, atan2, min, max } = Math
const clamp = (n, a, b) => min(b, max(n, a)),
  mix = (a, b, s) => a + (b - a) * s
let seed = town.seed >>> 0
function random() {
  seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
  return seed / 4294967296
}
const pick = (list) => list[Math.floor(random() * list.length)]
const cube = new T.BoxGeometry(),
  leaf = new T.DodecahedronGeometry(0.5),
  cone = new T.ConeGeometry(0.5, 1, 8),
  disc = new T.CylinderGeometry(0.5, 0.5, 1, 24)
const standard = new T.MeshLambertMaterial({ flatShading: true })
const glass = new T.MeshLambertMaterial({ color: 0x244857 })
const lamp = new T.MeshLambertMaterial({ color: 0xfff4d6 })
const special = { glass, lamp }
const batches = new Map(),
  tmp = new T.Object3D()
function frame(x = 0, z = 0, a = 0, y = 0) {
  const c = cos(a),
    s = sin(a)
  return (u, v, w, b, h, d, color, geo = cube, tilt = 0, turn = 0, roll = 0) => {
    tmp.position.set(x + c * u + s * w, y + v, z - s * u + c * w)
    tmp.rotation.set(tilt, a + turn, roll, 'YXZ')
    tmp.scale.set(b, h, d)
    tmp.updateMatrix()
    const key = special[color] || geo
    if (!batches.has(key)) batches.set(key, [])
    batches.get(key).push([tmp.matrix.clone(), new T.Color(special[color] ? 0xffffff : color)])
  }
}
const box = frame()
box(0, -1, 0, W, 1.55, D, 0xb48152)
box(0, -1.79, 0, W - 0.3, 0.17, D - 0.3, 0x654b42)
box(0, -0.125, 0, W, 0.25, D, 0x9eb66b)
const floor = new T.Mesh(new T.PlaneGeometry(400, 400), new T.ShadowMaterial({ opacity: 0.22 }))
floor.rotation.x = -PI / 2
floor.position.y = -1.9
floor.receiveShadow = true
scene.add(floor)

function path(points) {
  let length = 0
  const parts = points.slice(1).map(([X, Z], i) => {
    const [x, z] = points[i],
      l = hypot(X - x, Z - z),
      a = atan2(z - Z, X - x),
      start = length
    length += l
    return { x, z, a, l, start, end: length, c: cos(a), s: sin(a) }
  })
  function at(n, offset = 0) {
    const p = parts.find((v) => v.end >= n) || parts.at(-1),
      u = n - p.start
    return [p.x + u * p.c + p.s * offset, p.z - u * p.s + p.c * offset, p.a]
  }
  return { length, parts, at }
}
const rivers = town.rivers.map(path),
  roads = town.roads.map(path),
  rails = (town.rails || []).map(path)
const water = rivers.flatMap((r) => r.parts),
  streets = roads.flatMap((r) => r.parts),
  tracks = rails.flatMap((r) => r.parts)
function near(x, z, segments, r) {
  return segments.some((p) => {
    const dx = x - p.x,
      dz = z - p.z,
      u = clamp(dx * p.c - dz * p.s, 0, p.l)
    return (dx - p.c * u) ** 2 + (dz + p.s * u) ** 2 < r * r
  })
}
function strip(route, width, height, color) {
  for (const { x, z, l, a, start } of route.parts) {
    const line = frame(x, z, a)
    line(l / 2, height / 2, 0, l + 0.02, height, width, color)
    if (start) line(0, height / 2, 0, width, height, width, color, disc)
  }
}
for (const river of rivers) {
  strip(river, 6.1, 0.045, 0xdcb07c)
  strip(river, 5.45, 0.065, 0x50bcac)
  strip(river, 4.85, 0.083, 0x129b99)
  for (let i = 0; i < river.length * 4; i++) {
    const b = frame(...river.at(random() * river.length, random() * 4.4 - 2.2))
    b(
      0,
      0.091,
      0,
      0.08 + random() * 0.48,
      0.009,
      0.025 + random() * 0.04,
      pick([0x91e8cf, 0x49bcad, 0x5dd8cf]),
    )
  }
}
for (const road of roads) {
  strip(road, 2.55, 0.127, 0xe6cd9f)
  strip(road, 1.78, 0.15, 0x726960)
  for (let n = 0.7; n < road.length - 0.4; n += 1.4)
    frame(...road.at(n))(0, 0.155, 0, 0.54, 0.009, 0.047, 0xffebc2)
  for (let n = 0.25; n < road.length; n += 0.5) {
    const [x, z, a] = road.at(n)
    if (!near(x, z, water, 2.8)) continue
    const b = frame(x, z, a)
    for (const side of [-1, 1]) {
      b(0, 0.32, side * 1.23, 0.075, 0.4, 0.075, 0xffefd5)
      b(0, 0.52, side * 1.23, 0.53, 0.07, 0.082, 0xa44c29)
    }
  }
}
for (const rail of rails) {
  strip(rail, 2.1, 0.1, 0xa39788)
  strip(rail, 1.7, 0.115, 0x8a7f74)
  for (let n = 0.2; n < rail.length; n += 0.42) frame(...rail.at(n))(0, 0.13, 0, 0.16, 0.05, 1.45, 0x6b4f3a)
  for (const { x, z, l, a } of rail.parts)
    for (const side of [-0.48, 0.48]) frame(x, z, a)(l / 2, 0.19, side, l + 0.04, 0.07, 0.07, 0x9aa0a6)
}
// level-crossing signs where roads meet the railway
for (const road of roads)
  for (let n = 0.25; n < road.length; n += 0.5) {
    const [x, z, a] = road.at(n)
    if (!near(x, z, tracks, 1.0)) continue
    for (const side of [-1, 1]) {
      const [px, pz] = road.at(n - side * 2.2, side * 1.55)
      const b = frame(px, pz, a)
      b(0, 0.6, 0, 0.07, 1.2, 0.07, 0xffffff)
      for (const t of [-1, 1]) b(0, 1.12, 0, 0.5, 0.07, 0.05, t > 0 ? 0xd62b2b : 0xffffff, cube, 0, 0, t * 0.7)
    }
    n += 6
  }
const lots = [],
  rects = []
function clear(x, z, r) {
  return (
    Math.abs(x) + r < W / 2 &&
    Math.abs(z) + r < D / 2 &&
    !near(x, z, water, 3 + r) &&
    !near(x, z, streets, 1.28 + r) &&
    !near(x, z, tracks, 1.3 + r) &&
    lots.every(([u, v, b]) => (x - u) ** 2 + (z - v) ** 2 >= (r + b) ** 2) &&
    rects.every(({ x: cx, z: cz, c, s, hw, hd, ou, ow }) => {
      const dx = x - cx,
        dz = z - cz
      const u = c * dx - s * dz - ou,
        w = s * dx + c * dz - ow
      const qx = max(0, Math.abs(u) - hw),
        qz = max(0, Math.abs(w) - hd)
      return qx * qx + qz * qz >= r * r
    })
  )
}
function roof(b, y, w, d, h, color) {
  const angle = Math.atan2(h, d / 2),
    depth = hypot(d / 2, h)
  for (const s of [-1, 1]) {
    b(0, y + h / 2, (d * s) / 4, w, 0.125, depth, color, cube, angle * s)
    b(0, y, (d * s) / 2, w, 0.092, 0.09, 0xffd894)
  }
  b(0, y + h, 0, w + 0.08, 0.14, 0.15, color)
  for (const side of [-1, 1])
    for (let i = 0; i < 8; i++) {
      const f = (i + 0.5) / 8
      b(side * (w / 2 - 0.19), y + h * f, 0, 0.055, h / 8 + 0.008, d * (1 - f), ivory)
    }
}
const paintCars = [0xffc437, 0xc83824, 0x1e84a6, 0xfff2d9, 0x178a68, 0x9aa0a6]
const gold = 0xf9ae36,
  ivory = 0xfff1cd,
  wood = 0x82412c
function temple(b) {
  b(0, 0.38, 0, 4.8, 0.62, 3.3, ivory)
  b(0, 1.5, 0, 4, 1.9, 2.55, 0xffdc95)
  for (let i = -2; i <= 2; i++)
    for (const s of [-1, 1]) {
      b(i * 0.94, 1.52, s * 1.38, 0.16, 1.8, 0.16, ivory)
      b(i * 0.94, 2.22, s * 1.38, 0.22, 0.3, 0.22, gold)
      if (i !== 2) b(i * 0.94 + 0.47, 1.5, s * 1.29, 0.48, 1.15, 0.08, 0x992f1e)
    }
  for (let i = 0; i < 3; i++) {
    const w = 5.3 - i * 0.66,
      d = 4 - i * 0.67,
      y = 2.43 + i * 0.61
    roof(b, y, w, d, 1.1, i === 1 ? 0x17815d : 0xcb3d1e)
    for (const s of [-1, 1]) {
      b((s * w) / 2, y + 1.43, 0, 0.28, 0.95, 0.26, gold, cone)
      for (const t of [-1, 1]) b((s * w) / 2, y + 0.24, (t * d) / 2, 0.14, 0.54, 0.14, gold, cone)
    }
  }
}
function church(b) {
  b(0, 1.77, -0.3, 3.2, 3.4, 4.3, ivory)
  roof(b, 3.48, 3.45, 4.5, 1.38, 0x3c5164)
  for (const i of [-1, 1]) {
    b(i * 1.43, 2.35, 1.68, 1.06, 4.58, 1.12, 0xf8c5a6)
    b(i * 1.43, 4.64, 1.68, 1.27, 0.18, 1.33, ivory)
    b(i * 1.43, 5.87, 1.68, 1.42, 2.32, 1.42, 0x33495b, cone)
    b(i * 1.43, 7.17, 1.68, 0.07, 0.59, 0.07, gold)
    b(i * 1.43, 7.23, 1.68, 0.37, 0.07, 0.07, gold)
    for (let y = 1; y < 4.5; y += 1.32) b(i * 1.43, y, 2.25, 0.44, 0.94, 0.06, 'glass')
    for (let j = -2; j <= 0; j++) {
      b(i * 1.62, 1.99, j, 0.11, 1.68, 0.52, 'glass')
      b(i * 1.68, 1.75, j + 0.43, 0.21, 3.42, 0.18, ivory)
    }
  }
  b(0, 1, 1.9, 1, 1.82, 0.15, wood)
  for (const s of [-1, 1]) {
    b(s * 0.55, 1, 2, 0.1, 1.84, 0.12, 0xd79765)
    b(s * 0.29, 2.02, 2, 0.84, 0.12, 0.11, 0xd79765, cube, 0, 0, -s * 0.72)
    for (const u of [-1, 1]) b(s * 1.43 + u * 0.47, 2.42, 2.26, 0.1, 4.33, 0.13, ivory)
  }
  b(0, 1, 2, 0.046, 1.82, 0.07, gold)
  b(0, 2.82, 1.94, 1.24, 0.15, 1.24, 0xd09541, disc, PI / 2)
  b(0, 2.82, 2.03, 0.97, 0.15, 0.97, 0x467c88, disc, PI / 2)
  for (let i = 0; i < 4; i++) b(0, 2.82, 2.13, 0.94, 0.055, 0.055, ivory, cube, 0, 0, (i * PI) / 4)
}
function market(b) {
  // covered hall behind the stalls
  b(0, 1.05, -2.1, 7.2, 2.1, 2.4, 0xf3e2c0)
  for (let i = -3; i <= 3; i++) b(i * 1, 0.9, -0.88, 0.62, 1.3, 0.06, i % 2 ? 'glass' : 0x7c4a2c)
  b(0, 1.85, -0.86, 4.2, 0.36, 0.08, 0xc8382c)
  b(0, 1.85, -0.81, 3.6, 0.12, 0.04, 0xffd86b)
  roof(b, 2.1, 7.4, 2.7, 0.75, 0x2f7f6f)
  for (let i = -2; i <= 2; i++) {
    const x = i * 1.55,
      z = 0.9 + Math.abs(i % 2) * 0.75
    b(x, 0.58, z, 0.085, 1.15, 0.085, wood)
    b(x, 1.35, z, 1.6, 0.5, 1.6, [0xf46934, 0xffbc26, 0x2b978e, 0xd8433a, 0xffbc26][i + 2], cone)
    b(x, 0.39, z + 0.58, 1.36, 0.6, 0.57, wood)
    for (let j = 0; j < 6; j++)
      for (let k = 0; k < 2; k++)
        b(
          x - 0.53 + j * 0.2,
          0.79,
          z + 0.44 + k * 0.21,
          0.23,
          0.22,
          0.24,
          pick([0xe85324, 0xffae15, 0xabc747, 0x7b3f8c]),
          leaf,
        )
  }
}
function mall(b) {
  const wall = 0xece7de,
    red = 0xc8102e
  b(0, 1.3, 0, 8, 2.6, 6.4, wall)
  for (const y of [0.95, 2.0]) {
    b(0.6, y, 3.21, 6.4, y < 1 ? 0.9 : 0.55, 0.06, 'glass')
    for (const s of [-1, 1]) b(s * 4.01, y, 0, 0.06, y < 1 ? 0.9 : 0.55, 5.6, 'glass')
  }
  b(0, 2.72, 3.23, 8.1, 0.3, 0.1, red)
  b(-2.6, 2.1, 3.3, 2.2, 0.55, 0.08, red)
  b(-2.6, 2.1, 3.35, 1.9, 0.18, 0.04, 0xffffff)
  b(0.6, 1.25, 3.75, 2.8, 0.1, 1.1, 0x5c6b73)
  for (const s of [-1, 1]) b(0.6 + s * 1.3, 0.62, 4.2, 0.08, 1.24, 0.08, 0x5c6b73)
  // hotel tower
  b(-1.4, 5.9, -0.9, 3.4, 6.6, 3.0, 0xf6f3ec)
  for (let y = 3.2; y < 9; y += 0.62) {
    b(-1.4, y, 0.61, 3.0, 0.3, 0.06, 'glass')
    b(-1.4, y, -2.41, 3.0, 0.3, 0.06, 'glass')
    for (const s of [-1, 1]) b(-1.4 + s * 1.71, y, -0.9, 0.06, 0.3, 2.6, 'glass')
  }
  b(-1.4, 9.32, -0.9, 3.7, 0.28, 3.3, red)
  b(-1.4, 9.75, -0.9, 1.6, 0.6, 1.4, wall)
  b(-1.4, 9.9, 0.64, 2.6, 0.45, 0.08, red)
  // roof deck with parked cars and AC units
  for (let i = 0; i < 4; i++) b(2.2 + (i % 2) * 1.2, 2.72, -2 + Math.floor(i / 2) * 1.4, 0.5, 0.26, 0.9, pick(paintCars))
  for (let i = 0; i < 3; i++) b(1.8 + i * 0.7, 2.75, 1.6, 0.45, 0.3, 0.45, 0xb8bcc0)
}
function station(b) {
  const cream = 0xfbe9c8,
    tile = 0xb5452b
  b(0, 1.2, 0, 8.4, 2.4, 2.6, cream)
  b(0, 0.12, 0, 8.6, 0.24, 2.7, 0x8a6a52)
  b(0, 2.95, 0.1, 3.4, 1.1, 2.4, cream)
  roof(b, 2.4, 8.7, 2.9, 0.7, tile)
  roof(b, 3.5, 3.7, 2.7, 0.85, tile)
  b(0, 3.05, 1.32, 1.0, 0.08, 1.0, ivory, disc, PI / 2)
  b(0, 3.05, 1.37, 0.8, 0.06, 0.8, 0x2d4a5a, disc, PI / 2)
  b(0, 3.15, 1.41, 0.05, 0.3, 0.03, ivory)
  b(0.08, 3.05, 1.41, 0.22, 0.05, 0.03, ivory)
  for (let i = -3; i <= 3; i++) {
    if (i) b(i * 1.15, 1.0, 1.31, 0.55, 1.0, 0.06, 'glass')
    b(i * 1.15, 1.95, 1.31, 0.45, 0.55, 0.06, 'glass')
    b(i * 1.15 + 0.575, 1.2, 1.34, 0.14, 2.4, 0.1, ivory)
  }
  b(0, 0.75, 1.32, 1.0, 1.5, 0.07, wood)
  b(0, 1.62, 1.4, 3.6, 0.3, 0.08, 0x14685f)
  b(0, 1.62, 1.45, 3.0, 0.1, 0.03, 0xffd86b)
  b(0, 1.35, 2.0, 3.8, 0.1, 1.3, tile)
  for (const s of [-1, 1]) b(s * 1.8, 0.68, 2.55, 0.1, 1.36, 0.1, ivory)
  // platform and canopy toward the tracks
  b(0, 0.22, -3.05, 9.6, 0.44, 2.3, 0xd9cdb8)
  b(0, 0.45, -4.14, 9.6, 0.03, 0.12, 0xf6c445)
  for (let i = -4; i <= 4; i += 2) b(i, 0.98, -2.9, 0.1, 1.05, 0.1, 0x5c6b73)
  b(0, 1.55, -3.0, 9.8, 0.1, 2.7, 0x3d6f86, cube, 0.1)
  for (let i = -3; i <= 3; i += 3) b(i, 0.65, -2.4, 0.9, 0.1, 0.3, wood)
}
function school(b) {
  const wall = 0xf6ecd6,
    blue = 0x2f5d8a
  b(0, 1.4, -2.35, 9.2, 2.8, 2.0, wall)
  for (const y of [0.95, 1.9]) b(0, y, -1.22, 9.2, 0.08, 0.36, ivory)
  for (let i = -4; i <= 4; i++)
    for (const y of [0.55, 1.45, 2.35]) b(i * 0.98, y, -1.34, 0.6, 0.5, 0.06, 'glass')
  roof(b, 2.8, 9.4, 2.3, 0.65, blue)
  b(0, 2.6, -1.22, 2.6, 0.32, 0.08, 0xf2c14e)
  // sports field
  b(1.3, 0.1, 1.45, 6.2, 0.06, 3.6, 0x6fae4f)
  for (const s of [-1, 1]) b(1.3, 0.135, 1.45 + s * 1.7, 6.0, 0.01, 0.06, 0xffffff)
  for (const s of [-1, 1]) b(1.3 + s * 2.95, 0.135, 1.45, 0.06, 0.01, 3.4, 0xffffff)
  b(1.3, 0.135, 1.45, 0.06, 0.01, 3.4, 0xffffff)
  for (const s of [-1, 1]) b(1.3 + s * 2.8, 0.45, 1.45, 0.05, 0.7, 0.9, 0xffffff)
  // flagpole with the Thai tricolour
  b(-3.5, 1.6, 1.5, 0.06, 3.2, 0.06, 0xdddddd)
  b(-3.5, 0.15, 1.5, 0.7, 0.3, 0.7, ivory)
  const stripes = [0xa51931, 0xf4f5f8, 0x2d2a4a, 0x2d2a4a, 0xf4f5f8, 0xa51931]
  stripes.forEach((c, i) => b(-3.04, 3.05 - i * 0.1, 1.5, 0.86, 0.1, 0.03, c))
  // front gate
  for (const s of [-1, 1]) b(s * 4.6, 0.5, 3.7, 0.3, 1.0, 0.3, blue)
  b(0, 1.05, 3.7, 9.5, 0.2, 0.2, blue)
}
const KINDS = {
  temple: { draw: temple, plaza: [5.9, 5.4, 0] },
  church: { draw: church, plaza: [5.9, 5.4, 0] },
  market: { draw: market, plaza: [8.4, 7, 0] },
  mall: { draw: mall, plaza: [9, 7.8, 0.4] },
  station: { draw: station, plaza: [9.8, 6.8, -1.1] },
  school: { draw: school, plaza: [10.2, 8, 0.4] },
}
for (const l of town.landmarks) {
  const [x, z] = l.at,
    a = ((l.yaw || 0) * PI) / 180,
    b = frame(x, z, a)
  const [pw, pd, pz] = KINDS[l.kind].plaza
  rects.push({ x, z, c: cos(a), s: sin(a), hw: pw / 2 + 0.25, hd: pd / 2 + 0.25, ou: 0, ow: pz })
  b(0, 0.047, pz, pw, 0.094, pd, 0xe6cd9e)
  KINDS[l.kind].draw(b)
}
function house(b) {
  const wall = pick(town.walls || [0xffefcc, 0xefbc8c, 0x9ed4bc]),
    tile = pick(town.roofs || [0xbc4224, 0xdc6032, 0x35716a])
  const h = pick([1.55, 2.2, 2.44, 2.55, 2.8]),
    w = 1.74 + random() * 0.27
  b(0, h / 2, 0, w, h, 1.68, wall)
  b(0, 0.16, 0, w + 0.07, 0.3, 1.71, wood)
  b(0, 0.59, 0.86, 0.54, 1.13, 0.07, wood)
  for (const s of [-1, 1]) {
    b(s * 0.59, 0.72, 0.855, 0.42, 0.63, 0.06, 'glass')
    b(s * 0.5, h - 0.52, -0.85, 0.44, 0.58, 0.06, 'glass')
    if (h > 1.8) {
      b(s * 0.46, h - 0.54, 0.87, 0.61, 0.63, 0.065, 'glass')
      b(s * 0.46, h - 0.54, 0.92, 0.046, 0.65, 0.05, ivory)
      b(s * 0.46, h - 0.89, 0.917, 0.74, 0.072, 0.16, wood)
      b((s * w) / 2, h - 0.58, 0, 0.06, 0.67, 0.53, 'glass')
    }
  }
  if (h > 1.8 && w > 1.855) {
    b(0, h - 0.91, 1, w, 0.085, 0.42, wood)
    b(0, h - 0.56, 1.2, w, 0.06, 0.06, ivory)
    for (let j = -4; j <= 4; j++) b(j * 0.22, h - 0.74, 1.2, 0.05, 0.37, 0.05, ivory)
  }
  if (h > 1.8 && random() < 0.76) {
    const awning = pick([0x168677, 0xe56845, 0xe5a138])
    for (let i = -4; i <= 4; i++)
      b(i * 0.21, 1.24, 1.11, 0.21, 0.086, 0.63, i % 2 ? ivory : awning, cube, 0.26)
  }
  roof(b, h, 2.15, 2.01, 0.61, tile)
  for (let i = 1; i < 5; i++)
    for (const s of [-1, 1])
      b(0, h + 0.68 - i * 0.12, i * 0.2 * s, 2.16, 0.035, 0.045, new T.Color(tile).multiplyScalar(0.78))
}
for (const road of roads)
  for (const side of [-1, 1])
    for (let n = 1.64; n < road.length; n += 2.88) {
      const [x, z, a] = road.at(n, side * 2.79)
      if (clear(x, z, 1.38) && random() < 0.94) {
        lots.push([x, z, 1.38])
        house(frame(x, z, a + (side > 0 ? PI : 0)))
      }
    }
for (const road of roads)
  for (const side of [-1, 1])
    for (let n = 2.2; n < road.length - 1; n += 5.6) {
      const [x, z, a] = road.at(n + (side > 0 ? 2.8 : 0), side * 1.5)
      if (
        Math.abs(x) > W / 2 - 0.4 ||
        Math.abs(z) > D / 2 - 0.4 ||
        near(x, z, water, 3.2) ||
        near(x, z, tracks, 1.6) ||
        near(x, z, streets, 1.35) ||
        !rects.every(({ x: cx, z: cz, c, s, hw, hd, ow }) => {
          const u = c * (x - cx) - s * (z - cz),
            w = s * (x - cx) + c * (z - cz) - ow
          return Math.abs(u) > hw + 0.2 || Math.abs(w) > hd + 0.2
        })
      )
        continue
      lots.push([x, z, 0.2])
      const b = frame(x, z, a)
      b(0, 0.75, 0, 0.06, 1.5, 0.06, 0x3a4550)
      b(0, 1.48, -side * 0.18, 0.06, 0.05, 0.4, 0x3a4550)
      b(0, 1.42, -side * 0.34, 0.2, 0.1, 0.16, 'lamp')
    }
for (let i = 0; i < W * D * 0.32; i++) {
  const x = (random() - 0.5) * W,
    z = (random() - 0.5) * D
  if (clear(x, z, 1.49)) {
    lots.push([x, z, 1.49])
    house(frame(x, z, pick([0, PI, PI / 2, -PI / 2]) + 0.25 * random()))
  }
}
for (let i = 0; i < W * D * 1.13; i++) {
  const x = (random() - 0.5) * W,
    z = (random() - 0.5) * D,
    r = random() * 0.86 + 0.53
  if (!clear(x, z, r * 0.76)) continue
  const b = frame(x, z),
    h = r * (1.5 + random() * 0.89)
  lots.push([x, z, r * 0.76])
  b(0, h * 0.48, 0, 0.22, h, 0.22, wood)
  b(
    0,
    h,
    0,
    r * 1.94,
    r * 2.37,
    r * 1.91,
    pick([0x347351, 0x448742, 0x649632, 0x779f39, 0x258064]),
    leaf,
  )
  b(
    0.29 * r,
    h + 0.52 * r,
    -0.28 * r,
    r * 1.35,
    r * 1.55,
    r * 1.37,
    pick([0x8bb840, 0x6aab43, 0xb2c347]),
    leaf,
  )
}
for (const [key, list] of batches) {
  const isMaterial = key === glass || key === lamp
  const mesh = new T.InstancedMesh(isMaterial ? cube : key, isMaterial ? key : standard, list.length)
  list.forEach(([matrix, color], i) => {
    mesh.setMatrixAt(i, matrix)
    mesh.setColorAt(i, color)
  })
  mesh.castShadow = mesh.receiveShadow = true
  scene.add(mesh)
}
batches.clear()
