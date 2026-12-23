const $ = (selector) => document.querySelector(selector)
document.title = $('h1').textContent = town.title
$('small').textContent = town.subtitle
$('footer').textContent = town.credit
const scene = new T.Scene(),
  camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 500)
// (on a laptop with two graphics cards, ask for the strong one)
const renderer = new T.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' })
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
sun.shadow.mapSize.set(4096, 4096)
sun.shadow.bias = -0.00025
sun.shadow.normalBias = 0.035
scene.add(sun, sky)
// The sun's shadow map is a depth texture that the graphics card compares and smooths by itself: four reads per
// pixel give the soft edge that took three.js sixteen. shadow.radius 0: a single read, for weak graphics cards
if (renderer.capabilities.isWebGL2) {
  T.ShaderChunk.shadowmap_pars_fragment = T.ShaderChunk.shadowmap_pars_fragment
    .replace('uniform sampler2D directionalShadowMap', 'uniform highp sampler2DShadow directionalShadowMap')
    .replace(
      'float getShadow(',
      `float getShadow( highp sampler2DShadow map, vec2 size, float bias, float radius, vec4 c ) {
        c.xyz /= c.w;
        c.z += bias;
        if ( !( c.x >= 0.0 && c.x <= 1.0 && c.y >= 0.0 && c.y <= 1.0 && c.z <= 1.0 ) ) return 1.0;
        if ( radius < 0.5 ) return textureLod( map, c.xyz, 0.0 );
        // a 3x3 tent filter out of four bilinear reads
        vec2 uv = c.xy * size, base = floor( uv + 0.5 ), f = uv + 0.5 - base;
        base -= 0.5;
        vec2 w0 = 3.0 - 2.0 * f, w1 = 1.0 + 2.0 * f;
        vec2 p0 = ( base + ( 2.0 - f ) / w0 - 1.0 ) / size, p1 = ( base + f / w1 + 1.0 ) / size;
        return ( w0.x * w0.y * textureLod( map, vec3( p0, c.z ), 0.0 ) + w1.x * w0.y * textureLod( map, vec3( p1.x, p0.y, c.z ), 0.0 )
          + w0.x * w1.y * textureLod( map, vec3( p0.x, p1.y, c.z ), 0.0 ) + w1.x * w1.y * textureLod( map, vec3( p1, c.z ), 0.0 ) ) / 16.0;
      }
      float getShadow(`,
    )
  // three.js draws into the render target and reads its colour texture; the shader gets the depth texture instead
  let target = null,
    seen = null,
    drawing = false
  const render = renderer.shadowMap.render
  renderer.shadowMap.render = function (...a) {
    drawing = true
    render.apply(this, a)
    drawing = false
  }
  Object.defineProperty(sun.shadow, 'map', {
    get: () => (drawing ? target : seen),
    set(map) {
      target = map
      if (!map) return void (seen = null)
      const depth = (map.depthTexture = new T.DepthTexture(map.width, map.height, T.UnsignedIntType))
      depth.compareFunction = T.LessEqualCompare
      depth.minFilter = depth.magFilter = T.LinearFilter
      seen = { texture: depth, dispose: () => map.dispose() }
    },
  })
}
const { sin, cos, hypot, PI, atan2, min, max } = Math
const [CX, CZ] = town.cityCenter || [0, 0]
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
// a tile of smooth random blotches, 64 x 64 of them, in four independent layers (r, g, b, a): the close-up
// texture of the ground and the clouds read it, instead of working the noise out again for every pixel
const grain = (() => {
  const N = 256,
    C = 64,
    px = new Uint8Array(N * N * 4)
  let s = 20260
  const rnd = () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296,
    ease = (f) => f * f * (3 - 2 * f)
  for (let k = 0; k < 4; k++) {
    const v = Float32Array.from({ length: C * C }, rnd),
      mean = v.reduce((a, b) => a + b, 0) / v.length
    for (let y = 0; y < N; y++)
      for (let x = 0; x < N; x++) {
        const cx = (x * C) / N,
          cy = (y * C) / N,
          i = Math.floor(cx),
          j = Math.floor(cy),
          fx = ease(cx - i),
          at = (a, b) => v[((j + b) % C) * C + ((i + a) % C)]
        px[(y * N + x) * 4 + k] = clamp(mix(mix(at(0, 0), at(1, 0), fx), mix(at(0, 1), at(1, 1), fx), ease(cy - j)) + 0.5 - mean, 0, 1) * 255
      }
  }
  const t = new T.DataTexture(px, N, N)
  t.wrapS = t.wrapT = T.RepeatWrapping
  t.magFilter = T.LinearFilter
  t.minFilter = T.LinearMipmapLinearFilter
  t.generateMipmaps = true
  t.needsUpdate = true
  return t
})()
// close-up texture for flat colours (grass, asphalt): soft blotches a few metres across and a fine grain.
// It fades out as the view zooms out, so the whole-town view stays clean; it shows when driving close up
function detail(mat, amount) {
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uGrain = { value: grain }
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vDtl;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvDtl = (modelMatrix * vec4(transformed, 1.0)).xyz;')
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vDtl;\nuniform sampler2D uGrain;')
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        {
          float fw = fwidth(vDtl.x) + fwidth(vDtl.z);
          float k1 = 1.0 - smoothstep(0.02, 0.06, fw), k2 = 1.0 - smoothstep(0.004, 0.012, fw);
          float big = texture2D(uGrain, vDtl.xz * 0.140625).r * 0.6 + texture2D(uGrain, vDtl.xz * 0.359375).g * 0.4;
          float fine = texture2D(uGrain, vDtl.xz * 1.40625).b;
          diffuseColor.rgb *= 1.0 + ((big - 0.5) * k1 + (fine - 0.5) * k2 * 0.6) * ${amount.toFixed(3)};
        }`,
      )
  }
  mat.customProgramCacheKey = () => 'detail' + amount
  return mat
}
// dusk strength for building windows (set by the light switch)
const windowGlow = { value: 0 }
// street-lamp heads, drawn as soft glows at dusk
const lampGlows = []
const batches = new Map(),
  tmp = new T.Object3D()
function frame(x = 0, z = 0, a = 0, y = 0, k = 1) {
  const c = cos(a),
    s = sin(a)
  return (u, v, w, b, h, d, color, geo = cube, tilt = 0, turn = 0, roll = 0) => {
    u *= k
    v *= k
    w *= k
    b *= k
    h *= k
    d *= k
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
{
  // the board's grass top (its own mesh, for the close-up texture)
  const top = new T.Mesh(cube, detail(new T.MeshLambertMaterial({ color: 0x9eb66b, flatShading: true }), 0.22))
  top.position.y = -0.125
  top.scale.set(W, 0.25, D)
  top.receiveShadow = true
  top.userData.board = true
  scene.add(top)
}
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
  // what moves along a route asks for the next place a little further on: start looking where the last one was
  let last = 0
  function at(n, offset = 0) {
    while (last > 0 && parts[last - 1].end >= n) last--
    while (last < parts.length - 1 && parts[last].end < n) last++
    const p = parts[last],
      u = n - p.start
    return [p.x + u * p.c + p.s * offset, p.z - u * p.s + p.c * offset, p.a]
  }
  return { length, parts, at }
}
// S < 1 means a true-scale plan: small houses, narrow roads, thin canals
const S = town.detail ?? 1,
  REAL = !!town.realScale,
  RS = REAL ? 0.2 : S < 1 ? 0.62 : 1,
  // ground-layer heights (roads, water) and small street furniture shrink on a true-scale plan
  LV = REAL ? 0.1 : 1,
  BS = REAL ? 0.12 : max(S, 0.6),
  Q = REAL ? 0.2 : 1
// road widths: [kerb to kerb, asphalt]. A full OSM network (S <= 0.35) needs narrower streets
const FULL = S <= 0.35
const WIDTHS = REAL
  ? { major: [0.62, 0.5], mid: [0.4, 0.31], minor: [0.24, 0.18] }
  : FULL
  ? { major: [1.0, 0.75], mid: [0.72, 0.52], minor: [0.42, 0.3] }
  : { major: S < 1 ? [1.7, 1.2] : [2.55, 1.78], mid: S < 1 ? [1.7, 1.2] : [2.55, 1.78], minor: [1.15, 0.8] }
// one carriageway of a divided road (roadOneway 2) is about half as wide as the whole road
const roadW = (i) => {
  const w = WIDTHS[town.roadClass?.[i] || 'major']
  return REAL && town.roadOneway?.[i] === 2 ? [w[0] * 0.55, w[1] * 0.52] : w
}
const riverW = (i) => {
  const w = town.riverWidths?.[i] ?? 4.85
  return REAL ? [w + 0.12, w + 0.06, w] : FULL ? [w + 0.3, w + 0.15, w] : [w + (S < 1 ? 0.75 : 1.25), w + (S < 1 ? 0.35 : 0.6), w]
}
const rivers = town.rivers.map(path),
  roads = town.roads.map(path),
  rails = (town.rails || []).map(path)
rivers.forEach((r, i) => r.parts.forEach((p) => (p.hw = riverW(i)[0] / 2)))
roads.forEach((r, i) => r.parts.forEach((p) => ((p.hw = roadW(i)[0] / 2), (p.ri = i))))
rails.forEach((r) => r.parts.forEach((p) => (p.hw = 1.05 * RS)))
const ponds = town.ponds || []
const water = rivers.flatMap((r) => r.parts),
  streets = roads.flatMap((r) => r.parts),
  tracks = rails.flatMap((r) => r.parts)
function nearest(route, [px, pz]) {
  let best = Infinity,
    at = 0
  for (let n = 0; n <= route.length; n += 0.05) {
    const [x, z] = route.at(n),
      d = hypot(x - px, z - pz)
    if (d < best) [best, at] = [d, n]
  }
  return at
}
const smoothstep = (f) => f * f * (3 - 2 * f)
// where a point lies along a route: [how far along, how far to its right (- left), how far away]
function locate(route, x, z, from = 0, to = route.length) {
  let best = Infinity,
    n = 0,
    side = 0
  for (const p of route.parts) {
    if (p.end < from || p.start > to) continue
    const dx = x - p.x,
      dz = z - p.z,
      u = clamp(dx * p.c - dz * p.s, 0, p.l),
      ex = dx - p.c * u,
      ez = dz + p.s * u,
      d = hypot(ex, ez)
    if (d < best) [best, n, side] = [d, p.start + u, ex * p.s + ez * p.c]
  }
  return [n, side, best]
}
// a function of the distance along a route, worked out once every `step` and read off in between
function table(from, to, step, fn) {
  const v = Float32Array.from({ length: Math.ceil((to - from) / step) + 2 }, (_, i) => fn(min(to, from + i * step)))
  return (n) => {
    const q = clamp((n - from) / step, 0, v.length - 1.001),
      i = Math.floor(q)
    return v[i] + (v[i + 1] - v[i]) * (q - i)
  }
}
// elevated road spans (overpasses): lift[i](n) is the deck height along road i
const lift = roads.map(() => () => 0)
const spans = (town.overpasses || []).map((o) => {
  const road = roads[o.road],
    h = o.height || 1.75
  let [n0, n1] = o.n || [nearest(road, o.from), nearest(road, o.to)]
  if (n0 > n1) [n0, n1] = [n1, n0]
  if (!o.n && S < 1) [n0, n1] = [max(0, n0 - 2.5), min(road.length, n1 + 2.5)]
  const ramp = o.ramp || (S < 1 ? min(4, (n1 - n0) / 3) : 7)
  const prev = lift[o.road]
  lift[o.road] = (n) =>
    max(prev(n), n < n0 || n > n1 ? 0 : h * smoothstep(clamp(min(n - n0, n1 - n) / ramp, 0, 1)))
  return { ...o, n0, n1 }
})
// true scale: the decks you can drive on. Two carriageways of one bridge share a deck, so the second one takes
// its height from the first, and each reaches in to the middle between them
const deckOf = new Map(),
  // from this height up, cars and people pass underneath; below it the ramp is a solid wall from the side
  CLEAR = 0.13
if (REAL)
  for (const sp of spans) {
    const road = roads[sp.road],
      twin = sp.pair === undefined ? null : roads[sp.pair],
      first = twin && deckOf.get(sp.pair),
      own = lift[sp.road],
      [, asphalt] = roadW(sp.road)
    // the same place on the other carriageway: [how far along it, how far to its right, how far apart]
    sp.across = (n, off = 0) => {
      const [x, z] = road.at(n, off)
      return locate(twin, x, z)
    }
    sp.up = table(sp.n0, sp.n1, 0.05, first ? (n) => first.up(sp.across(n)[0]) : own)
    lift[sp.road] = (n) => (n <= sp.n0 || n >= sp.n1 ? 0 : sp.up(n))
    // the road's own width at the foot of the ramp, drawn in to the width of the deck on the way up
    const edge = (half) => (n) => mix(asphalt / 2, half, smoothstep(clamp(min(n - sp.n0, sp.n1 - n) / 0.8, 0, 1)))
    sp.left = table(sp.n0, sp.n1, 0.1, edge(sp.half[0]))
    const inner = edge(sp.half[1])
    sp.right = table(sp.n0, sp.n1, 0.1, (n) => (twin ? clamp(sp.across(n)[2] / 2 + 0.002, inner(n), 0.18) : inner(n)))
    sp.box = [Infinity, -Infinity, Infinity, -Infinity]
    for (let n = sp.n0; n <= sp.n1; n += 0.25) {
      const [x, z] = road.at(n)
      sp.box = [min(sp.box[0], x - 0.4), max(sp.box[1], x + 0.4), min(sp.box[2], z - 0.4), max(sp.box[3], z + 0.4)]
    }
    deckOf.set(sp.road, sp)
  }
// the deck over (or under) a point: which span, how far along it, how far right of its middle, its height
function deckAt(x, z) {
  for (const sp of deckOf.values()) {
    if (x < sp.box[0] || x > sp.box[1] || z < sp.box[2] || z > sp.box[3]) continue
    const [n, off] = locate(roads[sp.road], x, z, sp.n0, sp.n1)
    if (n <= sp.n0 || n >= sp.n1 || off < -sp.left(n) || off > sp.right(n)) continue
    return { sp, n, off, up: sp.up(n), y: roadY(x, z) + sp.up(n) + 0.15 * LV }
  }
  return null
}
// a stretch of street that runs overhead, with room to pass underneath
const overhead = (p, u) => {
  const sp = deckOf.get(p.ri),
    n = p.start + u
  return !!sp && n > sp.n0 && n < sp.n1 && sp.up(n) > CLEAR
}
// terrain: real elevation grid (metres) when the plan has one, otherwise drawn hills
const hills = town.hills || []
const TR = town.terrain
const terrainY = TR
  ? TR.metres.map((m) => max(0, m - TR.base) / TR.metresPerUnit)
  : null
function hillAt(x, z) {
  if (TR) {
    const gx = clamp((x + W / 2) / TR.step, 0, TR.cols - 1.001),
      gz = clamp((z + D / 2) / TR.step, 0, TR.rows - 1.001)
    const i = Math.floor(gx),
      j = Math.floor(gz),
      fx = gx - i,
      fz = gz - j,
      at = (a, b) => terrainY[b * TR.cols + a]
    return mix(mix(at(i, j), at(i + 1, j), fx), mix(at(i, j + 1), at(i + 1, j + 1), fx), fz)
  }
  let y = 0
  for (const { at, r, h } of hills) {
    const q = ((x - at[0]) / r[0]) ** 2 + ((z - at[1]) / r[1]) ** 2
    if (q < 1) y = max(y, h * (1 - q) ** 1.25 * (1 + 0.06 * sin(x * 1.3) * cos(z * 1.1)))
  }
  return y
}
if (TR) {
  const geo = new T.PlaneGeometry(W, D, TR.cols - 1, TR.rows - 1)
  geo.rotateX(-PI / 2)
  const pos = geo.attributes.position,
    colors = [],
    c = new T.Color()
  const ramp = [
    [0, new T.Color(0x9eb66b)],
    [0.6, new T.Color(0x7aa851)],
    [2.5, new T.Color(0x4f8a3f)],
    [6, new T.Color(0x3a6e37)],
    [9.5, new T.Color(0x8c8a6a)],
  ]
  for (let i = 0; i < pos.count; i++) {
    const y = hillAt(pos.getX(i), pos.getZ(i))
    pos.setY(i, y > 0.02 ? y : -0.05)
    let k = 0
    while (k < ramp.length - 2 && y > ramp[k + 1][0]) k++
    c.copy(ramp[k][1]).lerp(ramp[k + 1][1], clamp((y - ramp[k][0]) / (ramp[k + 1][0] - ramp[k][0]), 0, 1))
    colors.push(c.r, c.g, c.b)
  }
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  geo.computeVertexNormals()
  const mesh = new T.Mesh(geo, detail(new T.MeshLambertMaterial({ vertexColors: true, flatShading: true }), 0.22))
  mesh.castShadow = mesh.receiveShadow = true
  mesh.userData.hills = true
  scene.add(mesh)
  // soil walls close the board edge under the hills
  const wall = [],
    n = 400
  const edges = [
    [(t) => [-W / 2 + W * t, -D / 2]],
    [(t) => [W / 2, -D / 2 + D * t]],
    [(t) => [W / 2 - W * t, D / 2]],
    [(t) => [-W / 2, D / 2 - D * t]],
  ]
  for (const [f] of edges)
    for (let i = 0; i < n; i++) {
      const [ax, az] = f(i / n),
        [bx, bz] = f((i + 1) / n),
        ya = hillAt(ax, az),
        yb = hillAt(bx, bz)
      if (ya < 0.02 && yb < 0.02) continue
      wall.push(ax, -0.2, az, bx, -0.2, bz, bx, yb, bz, ax, -0.2, az, bx, yb, bz, ax, ya, az)
    }
  if (wall.length) {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(wall, 3))
    g.computeVertexNormals()
    scene.add(new T.Mesh(g, new T.MeshLambertMaterial({ color: 0xb48152, side: T.DoubleSide })))
  }
}
for (const { at, r } of TR ? [] : hills) {
  // keep the terrain mesh on the board even when a hill runs off its edge
  const x0 = max(at[0] - r[0] - 0.5, -W / 2),
    x1 = min(at[0] + r[0] + 0.5, W / 2),
    z0 = max(at[1] - r[1] - 0.5, -D / 2),
    z1 = min(at[1] + r[1] + 0.5, D / 2)
  const geo = new T.PlaneGeometry(x1 - x0, z1 - z0, 36, 36)
  geo.rotateX(-PI / 2)
  geo.translate((x0 + x1) / 2 - at[0], 0, (z0 + z1) / 2 - at[1])
  const pos = geo.attributes.position,
    colors = []
  const low = new T.Color(0x86b552),
    high = new T.Color(0x3f7a3a),
    c = new T.Color()
  let top = 0
  for (let i = 0; i < pos.count; i++) top = max(top, hillAt(pos.getX(i) + at[0], pos.getZ(i) + at[1]))
  for (let i = 0; i < pos.count; i++) {
    const y = hillAt(pos.getX(i) + at[0], pos.getZ(i) + at[1])
    pos.setY(i, y > 0 ? y : -0.06)
    c.copy(low).lerp(high, top ? y / top : 0)
    colors.push(c.r, c.g, c.b)
  }
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  geo.computeVertexNormals()
  const mesh = new T.Mesh(geo, new T.MeshLambertMaterial({ vertexColors: true, flatShading: true }))
  mesh.position.set(at[0], 0, at[1])
  mesh.castShadow = mesh.receiveShadow = true
  scene.add(mesh)
}
// near(x, z, segments, r): within r of a segment's edge (segments carry their half width hw)
const grids = new WeakMap(),
  CELL = 5,
  PAD = 4.5
const cellKey = (i, j) => (i + 4096) * 8192 + (j + 4096)
function gridOf(segments) {
  let g = grids.get(segments)
  if (g) return g
  g = new Map()
  for (const p of segments) {
    const x1 = p.x + p.l * p.c,
      z1 = p.z - p.l * p.s,
      pad = PAD + (p.hw || 0)
    for (let i = Math.floor((min(p.x, x1) - pad) / CELL); i <= Math.floor((max(p.x, x1) + pad) / CELL); i++)
      for (let j = Math.floor((min(p.z, z1) - pad) / CELL); j <= Math.floor((max(p.z, z1) + pad) / CELL); j++) {
        const k = cellKey(i, j)
        if (!g.has(k)) g.set(k, [])
        g.get(k).push(p)
      }
  }
  grids.set(segments, g)
  return g
}
// near a street on the ground (a bridge overhead does not count)
function nearStreet(x, z, r) {
  const list = gridOf(streets).get(cellKey(Math.floor(x / CELL), Math.floor(z / CELL))) || []
  return list.some((p) => {
    const dx = x - p.x,
      dz = z - p.z,
      u = clamp(dx * p.c - dz * p.s, 0, p.l),
      e = r + (p.hw || 0)
    return (dx - p.c * u) ** 2 + (dz + p.s * u) ** 2 < e * e && !overhead(p, u)
  })
}
// near() but ignoring the parts of road `ri` (a lamp on a road's own pavement is not "in the street")
function nearOther(x, z, ri, r) {
  const list = gridOf(streets).get(cellKey(Math.floor(x / CELL), Math.floor(z / CELL))) || []
  return list.some((p) => {
    if (p.ri === ri) return false
    const dx = x - p.x,
      dz = z - p.z,
      u = clamp(dx * p.c - dz * p.s, 0, p.l),
      e = r + (p.hw || 0)
    return (dx - p.c * u) ** 2 + (dz + p.s * u) ** 2 < e * e && !overhead(p, u)
  })
}
function near(x, z, segments, r) {
  const list = r <= PAD ? gridOf(segments).get(cellKey(Math.floor(x / CELL), Math.floor(z / CELL))) || [] : segments
  return list.some((p) => {
    const dx = x - p.x,
      dz = z - p.z,
      u = clamp(dx * p.c - dz * p.s, 0, p.l),
      e = r + (p.hw || 0)
    return (dx - p.c * u) ** 2 + (dz + p.s * u) ** 2 < e * e
  })
}
// the closest point of a segment list, for facing buildings toward a street
function closest(x, z, segments) {
  let best = Infinity,
    at = null
  for (const p of segments) {
    const dx = x - p.x,
      dz = z - p.z,
      u = clamp(dx * p.c - dz * p.s, 0, p.l)
    const qx = p.x + p.c * u,
      qz = p.z - p.s * u,
      d = hypot(x - qx, z - qz)
    if (d < best) [best, at] = [d, [qx, qz, d]]
  }
  return at
}
// a flat band along a route; on terrain it is cut into short pitched pieces that follow the ground
// the terrain mesh's own height (same triangles as the PlaneGeometry), so ribbons lie exactly on it
function meshAt(x, z) {
  if (!TR) return 0
  const gx = clamp((x + W / 2) / TR.step, 0, TR.cols - 1.001),
    gz = clamp((z + D / 2) / TR.step, 0, TR.rows - 1.001)
  const i = Math.floor(gx),
    j = Math.floor(gz),
    fx = gx - i,
    fz = gz - j,
    at = (a, b) => {
      const y = terrainY[b * TR.cols + a]
      return y > 0.02 ? y : -0.05
    }
  const A = at(i, j),
    B = at(i, j + 1),
    C = at(i + 1, j + 1),
    Dd = at(i + 1, j)
  return fx + fz <= 1 ? A + fx * (Dd - A) + fz * (B - A) : C + (1 - fx) * (B - C) + (1 - fz) * (Dd - C)
}
// true scale: roads and canals are one continuous ribbon each (mitred corners, round ends) laid on the
// terrain, instead of a box per segment with a disc at every bend (which showed as beads on hill roads)
// one buffer per layer height: the layers are painted in height order (bank, water, kerb, asphalt) instead of
// by depth, so where pieces at slightly different ground levels overlap, the lower layer never shows through
const ribbonLayers = new Map()
let ribbonPos, ribbonCol, ribbonIdx
// right: the half width on the right of the way's direction (a divided carriageway keeps its kerb on the
// left, the outer side for left-hand traffic, so the median between the two carriageways stays open)
function ribbon(route, width, height, color, right = width / 2) {
  const left = width / 2,
    // a round end or join is a circle that spans both edges
    rr = (left + right) / 2,
    shift = (right - left) / 2
  const parts = route.parts
  if (!parts.length) return
  const pts = [[parts[0].x, parts[0].z]]
  for (const p of parts) {
    const n = TR ? Math.max(1, Math.ceil(p.l / 0.25)) : 1
    for (let k = 1; k <= n; k++) pts.push([p.x + (p.c * p.l * k) / n, p.z - (p.s * p.l * k) / n])
  }
  const closed = hypot(pts[0][0] - pts.at(-1)[0], pts[0][1] - pts.at(-1)[1]) < 1e-3
  const nrm = []
  for (let i = 1; i < pts.length; i++) {
    const dx = pts[i][0] - pts[i - 1][0],
      dz = pts[i][1] - pts[i - 1][1],
      L = hypot(dx, dz) || 1
    nrm.push([-dz / L, dx / L])
  }
  if (!ribbonLayers.has(height)) ribbonLayers.set(height, { pos: [], col: [], idx: [] })
  ;({ pos: ribbonPos, col: ribbonCol, idx: ribbonIdx } = ribbonLayers.get(height))
  const col = new T.Color(color),
    base = ribbonPos.length / 3
  // every layer of a road (kerb, asphalt) gets the same level cross-section per centre point, so the
  // layers keep their order on slopes instead of the wider kerb poking through the asphalt
  const lv = pts.map(([x, z]) => roadBase(x, z))
  const fan = (x, z, y) => {
    const c0 = ribbonPos.length / 3
    ribbonPos.push(x, y, z)
    ribbonCol.push(col.r, col.g, col.b)
    for (let t = 0; t <= 16; t++) {
      const an = (t / 16) * 2 * PI
      ribbonPos.push(x + cos(an) * rr, y, z + sin(an) * rr)
      ribbonCol.push(col.r, col.g, col.b)
      if (t) ribbonIdx.push(c0, c0 + t + 1, c0 + t)
    }
  }
  const joins = []
  for (let i = 0; i < pts.length; i++) {
    const a = nrm[i - 1] || (closed ? nrm.at(-1) : nrm[0]),
      b = nrm[i] || (closed ? nrm[0] : nrm.at(-1))
    let mx = a[0] + b[0],
      mz = a[1] + b[1]
    const ml = hypot(mx, mz) || 1
    mx /= ml
    mz /= ml
    // short mitres only: a sharp bend gets a round join instead of a long spike past the asphalt
    const d = mx * b[0] + mz * b[1],
      k = 1 / max(0.9, d)
    if (d < 0.985) joins.push(i)
    for (const sd of [-1, 1]) {
      const h = sd > 0 ? right : left,
        x = pts[i][0] + sd * mx * k * h,
        z = pts[i][1] + sd * mz * k * h
      ribbonPos.push(x, lv[i] + height, z)
      ribbonCol.push(col.r, col.g, col.b)
    }
    if (i) {
      const v = base + i * 2
      ribbonIdx.push(v - 2, v, v - 1, v - 1, v, v + 1)
    }
  }
  // round joins at bends, and round ends so a road meets the road it joins without a square notch
  const centre = (i) => {
    const n = nrm[Math.min(i, nrm.length - 1)]
    return [pts[i][0] + n[0] * shift, pts[i][1] + n[1] * shift]
  }
  for (const i of joins) if (i > 0 && i < pts.length - 1) fan(...centre(i), lv[i] + height - 0.0005)
  if (closed) return
  for (const i of [0, pts.length - 1]) fan(...centre(i), lv[i] + height - 0.0005)
}
// the level a road sits on at a centre point: the highest terrain within reach of its widest edge, plus a
// clearance that fades in smoothly (no step at the foot of a hill), 0 on the flat board
const ROAD_R = 0.3,
  RING = [...Array(8)].map((_, i) => [cos((i * PI) / 4) * ROAD_R, sin((i * PI) / 4) * ROAD_R])
function roadBase(x, z) {
  if (!TR) return 0
  let g = meshAt(x, z)
  for (const [dx, dz] of RING) g = max(g, meshAt(x + dx, z + dz))
  return g <= 0 ? 0 : g + 0.012 * smoothstep(clamp(g / 0.06, 0, 1))
}
// the top of the road surface at a point (for markings and cars on hill roads)
const roadY = (x, z) => (REAL && TR ? roadBase(x, z) : hillAt(x, z))
function flushRibbons() {
  const heights = [...ribbonLayers.keys()].sort((p, q) => p - q)
  heights.forEach((h, k) => {
    const { pos, col, idx } = ribbonLayers.get(h)
    if (!idx.length) return
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
    geo.setAttribute('color', new T.Float32BufferAttribute(col, 3))
    geo.setIndex(idx)
    geo.computeVertexNormals()
    // drawn after the ground and buildings, without writing depth: still hidden behind anything that stands
    // in front of it, while a higher layer always covers a lower one
    const mat = detail(new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide, depthWrite: false }), 0.12)
    const mesh = new T.Mesh(geo, mat)
    mesh.renderOrder = 1 + k
    mesh.receiveShadow = true
    mesh.userData.flat = h
    scene.add(mesh)
  })
  ribbonLayers.clear()
}
function strip(route, width, height, color, right) {
  if (REAL) return ribbon(route, width, height, color, right)
  for (const { x, z, l, a, c, s, start } of route.parts) {
    const line = frame(x, z, a)
    const hs = [0, 0.5, 1].map((f) => hillAt(x + c * l * f, z - s * l * f))
    if (!TR || max(...hs) < 0.02) {
      line(l / 2, height / 2, 0, l + 0.02, height, width, color)
      if (start) line(0, height / 2, 0, width, height, width, color, disc)
      continue
    }
    const n = Math.ceil(l / 0.5),
      st = l / n
    for (let k = 0; k < n; k++) {
      const y0 = hillAt(x + c * st * k, z - s * st * k),
        y1 = hillAt(x + c * st * (k + 1), z - s * st * (k + 1))
      line(st * (k + 0.5), (y0 + y1) / 2 + height / 2 - 0.02 * LV, 0, st + 0.04, height + 0.04 * LV, width, color, cube, 0, 0, atan2(y1 - y0, st))
    }
    if (start) line(0, hs[0] + height / 2, 0, width, height, width, color, disc)
  }
}
for (const [ri, river] of rivers.entries()) {
  const [w0, w1, w2] = riverW(ri)
  strip(river, w0, 0.045 * LV, 0xdcb07c)
  strip(river, w1, 0.065 * LV, 0x50bcac)
  strip(river, w2, 0.083 * LV, 0x129b99)
  for (let i = 0; i < river.length * w2 * (REAL ? 0.3 : 0.8); i++) {
    const b = frame(...river.at(random() * river.length, (random() - 0.5) * w2 * 0.9))
    b(
      0,
      0.091 * LV,
      0,
      (0.08 + random() * 0.48) * min(1, S * 1.6) * (REAL ? 0.5 : 1),
      0.009,
      0.025 + random() * 0.04,
      pick([0x91e8cf, 0x49bcad, 0x5dd8cf]),
    )
  }
}
for (const p of ponds) {
  const [x, z] = p.at
  frame(x, z)(0, 0.045 / 2, 0, p.r[0] * 2 + 0.7, 0.045, p.r[1] * 2 + 0.7, 0xdcb07c, disc)
  frame(x, z)(0, 0.065 / 2, 0, p.r[0] * 2 + 0.35, 0.065, p.r[1] * 2 + 0.35, 0x50bcac, disc)
  frame(x, z)(0, 0.083 / 2, 0, p.r[0] * 2, 0.083, p.r[1] * 2, 0x129b99, disc)
}
// lakes, ponds, reservoirs and river banks mapped as areas
const pools = (town.waterAreas || []).map(({ points }) => {
  const ys = points.map(([x, z]) => hillAt(x, z))
  const y = min(...ys) + 0.08 * LV
  const shape = new T.Shape(points.map(([x, z]) => new T.Vector2(x, -z)))
  const geo = new T.ShapeGeometry(shape)
  geo.rotateX(-PI / 2)
  const mesh = new T.Mesh(geo, new T.MeshLambertMaterial({ color: 0x129b99 }))
  mesh.position.y = y
  mesh.receiveShadow = true
  mesh.userData.flat = 0.08 * LV
  scene.add(mesh)
  const edge = path([...points, points[0]])
  edge.parts.forEach((p) => (p.hw = 0.1))
  strip(edge, REAL ? 0.1 : 0.22, 0.06 * LV, 0xdcb07c)
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity
  for (const [x, z] of points) [x0, x1, z0, z1] = [min(x0, x), max(x1, x), min(z0, z), max(z1, z)]
  return { points, edge, box: [x0, x1, z0, z1] }
})
water.push(...pools.flatMap((p) => p.edge.parts))
function inPool(x, z, pad = 0) {
  return pools.some(({ points, box }) => {
    if (x < box[0] - pad || x > box[1] + pad || z < box[2] - pad || z > box[3] + pad) return false
    let inside = false
    for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
      const [xi, zi] = points[i],
        [xj, zj] = points[j]
      if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside
    }
    return inside
  })
}
// what of a road lies on the ground: all of it, or the ends of one that runs up on a bridge
function grounded(ri) {
  const sp = deckOf.get(ri),
    road = roads[ri]
  if (!sp) return [road]
  let a = sp.n0,
    b = sp.n1
  while (sp.up(a) < 0.03) a += 0.05
  while (sp.up(b) < 0.03) b -= 0.05
  const cut = (from, to) => path([road.at(from), ...road.parts.filter((p) => p.start > from + 0.01 && p.start < to - 0.01).map((p) => [p.x, p.z]), road.at(to)].map(([x, z]) => [x, z]))
  return [cut(0, a), cut(b, road.length)]
}
// the lanes of a one-way road, or the two sides of a street: the middle of the lane on the left (side -1) or
// the right (+1), as a distance to the right of the road's own middle. The two carriageways of a divided road
// are drawn wider than life: where they run close together the lanes move over, so that oncoming cars do not
// brush each other; on a bridge the lanes follow the narrower deck
const laneOf = roads.map((road, ri) => {
  const w = roadW(ri)[1] / 4,
    sp = deckOf.get(ri),
    divided = REAL && town.roadOneway?.[ri] === 2
  if (!sp && !divided) return (side) => side * w
  const right = divided
    ? table(0, road.length, 0.25, (n) => {
        const [x, z, a] = road.at(n)
        let gap = Infinity
        for (const p of gridOf(streets).get(cellKey(Math.floor(x / CELL), Math.floor(z / CELL))) || []) {
          if (p.ri === ri || town.roadOneway[p.ri] !== 2 || cos(p.a - a) > -0.5) continue
          const dx = p.x - x,
            dz = p.z - z,
            u = clamp(-(dx * p.c - dz * p.s), 0, p.l),
            ex = dx + p.c * u,
            ez = dz - p.s * u
          if (ex * sin(a) + ez * cos(a) > 0) gap = min(gap, hypot(ex, ez))
        }
        return clamp(gap / 2 - 0.044, 0.018, w)
      })
    : () => w
  const at = (side, n) => {
    const r = right(n)
    return side > 0 ? r : max(min(-w, r - 0.09), 0.04 - 2 * w)
  }
  if (!sp) return at
  return (side, n) => (n <= sp.n0 || n >= sp.n1 ? at(side, n) : clamp(at(side, n), 0.044 - sp.left(n), sp.right(n) - 0.044))
})
for (const [ri, road] of roads.entries()) {
  const [kerb, asphalt] = roadW(ri),
    cls = town.roadClass?.[ri] || 'major',
    minor = cls === 'minor',
    deck = deckOf.get(ri)
  // a divided carriageway keeps its kerb on the outer (left) side only, so the median between the two
  // carriageways and the islands at roundabout entries stay green
  for (const part of grounded(ri)) {
    strip(part, kerb, 0.127 * LV, REAL ? 0xd9cdb5 : 0xe6cd9f, REAL && town.roadOneway?.[ri] === 2 ? asphalt / 2 : undefined)
    strip(part, asphalt, (minor ? 0.144 : cls === 'mid' ? 0.147 : 0.15) * LV, minor ? 0x837a70 : 0x726960)
  }
  const DK = REAL ? 0.3 : S < 1 ? 0.6 : 1
  // centre line (lane line on one-way carriageways), left out inside junctions so crossings stay clean
  const one = REAL && town.roadOneway?.[ri]
  if (!minor)
    for (let n = 0.7 * DK; n < road.length - 0.4 * DK; n += 1.4 * DK) {
      const up = lift[ri](n),
        [x, z, a] = road.at(n, REAL && one ? (laneOf[ri](-1, n) + laneOf[ri](1, n)) / 2 : 0)
      if (REAL && up < 0.02 && nearOther(x, z, ri, 0.04)) continue
      frame(x, z, a, roadY(x, z) + (deck ? up : 0), DK)(
        0, (0.155 * LV) / DK, 0, 0.54, 0.009, one ? 0.03 : 0.047, one ? 0xf4f1ea : 0xffebc2, cube, 0, 0, deck ? atan2(lift[ri](n + 0.1) - lift[ri](n - 0.1), 0.2) : 0,
      )
    }
  for (let n = 0.25; n < road.length; n += 0.5) {
    const [x, z, a] = road.at(n)
    if (!near(x, z, water, -0.2)) continue
    const b = frame(x, z, a, hillAt(x, z))
    for (const side of [-1, 1]) {
      b(0, 0.32 * BS, side * (kerb / 2 - 0.04 * BS), 0.075 * BS, 0.4 * BS, 0.075 * BS, 0xffefd5)
      b(0, 0.52 * BS, side * (kerb / 2 - 0.04 * BS), 0.53, 0.07 * BS, 0.082 * BS, 0xa44c29)
    }
  }
}
// piers and other posts a car can run into: outlines like the buildings', with the height they reach (.top)
const posts = []
for (const sp of deckOf.values()) {
  // the deck in one smooth piece: the roadway, a parapet on the open sides, and under it either a solid ramp
  // (low down) or the thickness of the deck
  const road = roads[sp.road],
    twin = sp.pair !== undefined,
    STEP = 0.1,
    WALL = 0.008, // parapet: 0.3 m thick, 0.9 m high
    HIGH = 0.022,
    THICK = 0.03,
    // the roadway is a mesh of its own that throws no shadow: from high above, where one dot of the shadow map is
    // as wide as a car, a slope would otherwise draw stripes of shadow on itself. The walls and the underside do
    top = { pos: [], col: [] },
    rest = { pos: [], col: [] },
    colour = Object.fromEntries(Object.entries({ road: 0x726960, wall: 0xcfc6b8, rail: 0xe9e1d2, under: 0x9d968a }).map(([k, c]) => [k, new T.Color(c)]))
  const quad = (a, b, c, d, k) => {
    const to = k === 'road' ? top : rest
    for (const q of [a, b, c, a, c, d]) {
      to.pos.push(...q)
      to.col.push(colour[k].r, colour[k].g, colour[k].b)
    }
  }
  // across the deck at n: [bottom left, parapet, ..., bottom right] as points in space
  const row = (n, solid) => {
    const y = 0.15 * LV + sp.up(n),
      ph = HIGH * smoothstep(clamp((sp.up(n) - 0.006) / 0.02, 0, 1)),
      l = -sp.left(n),
      r = sp.right(n),
      lo = solid ? -0.02 : y - THICK
    const at = (off, h) => {
      const [x, z] = road.at(n, off)
      return [x, roadY(x, z) + h, z]
    }
    const pts = [at(l - WALL, lo), at(l - WALL, y + ph), at(l, y + ph), at(l, y), at(r, y)]
    if (twin) pts.push(at(r, lo))
    else pts.push(at(r, y + ph), at(r + WALL, y + ph), at(r + WALL, lo))
    return pts
  }
  const KIND = twin ? ['wall', 'rail', 'rail', 'road', 'wall'] : ['wall', 'rail', 'rail', 'road', 'rail', 'rail', 'wall'],
    count = Math.ceil((sp.n1 - sp.n0) / STEP)
  let before = null,
    wasSolid = true
  for (let i = 0; i <= count; i++) {
    const n = min(sp.n1, sp.n0 + i * STEP),
      solid = sp.up(n) < CLEAR,
      here = row(n, wasSolid)
    if (before) {
      KIND.forEach((k, j) => quad(before[j], here[j], here[j + 1], before[j + 1], k))
      if (!wasSolid) quad(before[0], before.at(-1), here.at(-1), here[0], 'under')
    }
    before = here
    if (solid !== wasSolid) {
      // the abutment: the end wall of the solid ramp
      before = row(n, solid)
      const [s0, s1] = solid ? [before, here] : [here, before]
      quad(s0[0], s1[0], s1.at(-1), s0.at(-1), 'wall')
    }
    wasSolid = solid
  }
  const deckMat = detail(new T.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: T.DoubleSide }), 0.12)
  for (const part of [top, rest]) {
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(part.pos, 3))
    geo.setAttribute('color', new T.Float32BufferAttribute(part.col, 3))
    geo.computeVertexNormals()
    const mesh = new T.Mesh(geo, deckMat)
    mesh.castShadow = part === rest
    mesh.receiveShadow = true
    scene.add(mesh)
  }
  if (twin && sp.pair < sp.road) continue
  // a low kerb down the middle between the two carriageways, and the piers under both
  if (twin)
    for (let n = sp.n0 + 0.8; n < sp.n1 - 0.8; n += 0.2) {
      const [x, z, a] = road.at(n, sp.right(n) - 0.001)
      frame(x, z, a)(0, roadY(x, z) + sp.up(n) + 0.15 * LV + 0.003, 0, 0.2, 0.007, 0.008, 0xe9e1d2, cube, 0, 0, atan2(sp.up(n + 0.1) - sp.up(n - 0.1), 0.2))
    }
  // the far edge of the whole deck, as seen from this carriageway
  const farEdge = (n) => {
    if (!twin) return sp.right(n)
    const [m] = sp.across(n),
      [x, z] = roads[sp.pair].at(m, -deckOf.get(sp.pair).left(m))
    return locate(road, x, z)[1]
  }
  for (let n = sp.n0; n < sp.n1; n += 0.64) {
    if (sp.up(n) < CLEAR + 0.02) continue
    const [x, z, a] = road.at(n),
      l = -sp.left(n),
      r = farEdge(n),
      top = roadY(x, z) + sp.up(n) + 0.15 * LV - THICK,
      free = (off) => {
        const [px, pz] = road.at(n, off)
        return !nearStreet(px, pz, 0.035) && !near(px, pz, tracks, 0.03)
      },
      place = [[(l + r) / 2], [l + 0.03, r - 0.03], [l - 0.03, r + 0.03]].find((offs) => offs.every(free))
    if (!place) continue
    const b = frame(x, z, a, top),
      w0 = min(l, place[0] - 0.024),
      w1 = max(r, place.at(-1) + 0.024)
    b(0, -0.01, (w0 + w1) / 2, 0.05, 0.022, w1 - w0, 0xb9b1a5)
    for (const off of place) {
      b(0, -top / 2 - 0.01, off, 0.04, top, 0.04, 0xb9b1a5)
      const [px, pz] = road.at(n, off),
        c = cos(a) * 0.02,
        q = sin(a) * 0.02
      posts.push(Object.assign([[px + c + q, pz - q + c], [px + c - q, pz - q - c], [px - c - q, pz + q - c], [px - c + q, pz + q + c]], { top }))
    }
  }
}
for (const sp of REAL ? [] : spans) {
  const road = roads[sp.road],
    up = lift[sp.road],
    [kerb, asphalt] = roadW(sp.road),
    step = 0.5
  for (let n = sp.n0; n < sp.n1; n += step) {
    const y0 = up(n),
      y1 = up(n + step),
      y = (y0 + y1) / 2
    if (y < 0.05 * Q) continue
    const [x, z, a] = road.at(n + step / 2)
    const b = frame(x, z, a),
      pitch = atan2(y1 - y0, step)
    b(0, y + 0.02 * Q, 0, step + 0.04, 0.3 * Q, kerb + 0.25 * Q, 0xcfc6b8, cube, 0, 0, pitch)
    b(0, y + 0.19 * Q, 0, step + 0.04, 0.05 * Q, asphalt + 0.08 * Q, 0x6a625a, cube, 0, 0, pitch)
    for (const side of [-1, 1])
      b(0, y + (0.3 + 0.12 * RS) * Q, side * (kerb / 2 + 0.06 * Q), step + 0.04, 0.28 * RS * Q, 0.12 * Q, 0xe9e1d2, cube, 0, 0, pitch)
    const k = Math.round((n - sp.n0) / step)
    if (k % (REAL ? 3 : 6) === (REAL ? 1 : 3) && y > 0.6 * Q && !near(x, z, tracks, 0.35 * Q))
      b(0, (y - 0.14 * Q) / 2, 0, 0.45 * Q, y - 0.14 * Q, kerb * 0.67, 0xb9b1a5)
    if (k % 2 === 0 && y > 0.4 * Q) b(0, y + 0.215 * Q, 0, 0.5 * Q, 0.01, 0.05 * Q, 0xffebc2)
  }
}
for (const rail of rails) {
  // black steel truss where the railway crosses water (สะพานดำ)
  for (let n = 0.25 * RS, k = 0; n < rail.length; n += 0.5 * RS, k++) {
    const [x, z, a] = rail.at(n)
    if (!near(x, z, water, 0.25)) continue
    const b = frame(x, z, a, 0, RS),
      black = 0x24262b
    for (const s of [-1, 1]) {
      b(0, 1.62, s * 1.02, 0.54, 0.12, 0.12, black)
      b(0, 0.3, s * 1.02, 0.54, 0.14, 0.14, black)
      if (k % 2 === 0) b(0, 0.96, s * 1.02, 0.09, 1.3, 0.09, black)
      else b(0, 0.96, s * 1.02, 0.09, 1.5, 0.09, black, cube, 0, 0, 0.42 * (k % 4 === 1 ? 1 : -1))
    }
    if (k % 2 === 0) b(0, 1.66, 0, 0.09, 0.09, 2.1, black)
    b(0, 0.24, 0, 0.54, 0.1, 2.2, 0x3a3c40)
  }
  strip(rail, 2.1 * RS, 0.1 * LV, 0xa39788)
  strip(rail, 1.7 * RS, 0.115 * LV, 0x8a7f74)
  for (let n = 0.2 * RS; n < rail.length; n += 0.42 * RS) frame(...rail.at(n))(0, 0.13 * LV, 0, 0.16 * RS, 0.05 * LV, 1.45 * RS, 0x6b4f3a)
  for (const { x, z, l, a } of rail.parts)
    for (const side of [-0.48, 0.48]) frame(x, z, a)(l / 2, 0.19 * LV, side * RS, l + 0.04, 0.07 * LV, 0.07 * RS, 0x9aa0a6)
}
// level-crossing signs where roads meet the railway
const noCrossing = town.noCrossing || []
for (const [ri, road] of roads.entries())
  for (let n = 0.25; n < road.length; n += 0.5) {
    const [x, z, a] = road.at(n)
    if (!near(x, z, tracks, -0.05) || lift[ri](n) > (REAL ? 0.05 : 0.3)) continue
    if (noCrossing.some(({ at: [u, v] }) => hypot(x - u, z - v) < 3)) continue
    for (const side of [-1, 1]) {
      const [px, pz] = road.at(n - side * (1.05 * RS + (REAL ? 0.12 : 0.9 * max(S, 0.5))), side * (roadW(ri)[0] / 2 + 0.2 * BS))
      const b = frame(px, pz, a, 0, BS)
      b(0, 0.6, 0, 0.07, 1.2, 0.07, 0xffffff)
      for (const t of [-1, 1]) b(0, 1.12, 0, 0.5, 0.07, 0.05, t > 0 ? 0xd62b2b : 0xffffff, cube, 0, 0, t * 0.7)
    }
    n += 6
  }
// building lots live in a coarse grid so clear() stays fast on a large board
const lotGrid = new Map(),
  LOT = 4,
  rects = []
function addLot(x, z, r) {
  const k = cellKey(Math.floor(x / LOT), Math.floor(z / LOT))
  if (!lotGrid.has(k)) lotGrid.set(k, [])
  lotGrid.get(k).push([x, z, r])
}
const lots = { push: ([x, z, r]) => addLot(x, z, r) }
function lotFree(x, z, r) {
  const i = Math.floor(x / LOT),
    j = Math.floor(z / LOT)
  for (let a = i - 1; a <= i + 1; a++)
    for (let b = j - 1; b <= j + 1; b++)
      for (const [u, v, q] of lotGrid.get(cellKey(a, b)) || []) if ((x - u) ** 2 + (z - v) ** 2 < (r + q) ** 2) return false
  return true
}
for (const p of ponds) rects.push({ x: p.at[0], z: p.at[1], c: 1, s: 0, hw: p.r[0] + 0.6, hd: p.r[1] + 0.6, ou: 0, ow: 0 })
function clear(x, z, r, allowHill) {
  return (
    (allowHill || hillAt(x, z) < (TR ? 1.2 : 0.03)) &&
    !inPool(x, z) &&
    Math.abs(x) + r < W / 2 &&
    Math.abs(z) + r < D / 2 &&
    !near(x, z, water, (S < 1 ? 0.25 : -0.05) + r) &&
    !near(x, z, streets, 0.03 + r) &&
    !near(x, z, tracks, 0.25 + r) &&
    lotFree(x, z, r) &&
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
function police(b) {
  const wall = 0xf1e3c4
  b(0, 1.3, -0.9, 6.2, 2.6, 3, wall)
  b(0, 0.12, -0.9, 6.4, 0.24, 3.1, 0x8a6a52)
  roof(b, 2.6, 6.4, 3.3, 0.75, 0x7a3b2a)
  for (let i = -2; i <= 2; i++) {
    for (const y of [0.85, 1.85]) if (i || y > 1) b(i * 1.15, y, 0.62, 0.55, 0.6, 0.06, 'glass')
    b(i * 1.15 + 0.57, 1.3, 0.64, 0.12, 2.6, 0.08, ivory)
  }
  b(0, 0.65, 0.62, 0.9, 1.3, 0.07, 0x5a3a26)
  b(0, 1.42, 1.15, 2.4, 0.1, 1.1, 0x7a3b2a)
  for (const s of [-1, 1]) b(s * 1.1, 0.7, 1.62, 0.1, 1.4, 0.1, ivory)
  b(0, 2.32, 0.66, 2.8, 0.34, 0.08, 0x3b2a20)
  b(0, 2.32, 0.71, 2.4, 0.1, 0.03, gold)
  b(0, 2.55, 0.67, 0.42, 0.42, 0.06, gold, disc, PI / 2)
  b(-2.6, 1.7, 2.3, 0.06, 3.4, 0.06, 0xdddddd)
  ;[0xa51931, 0xf4f5f8, 0x2d2a4a, 0x2d2a4a, 0xf4f5f8, 0xa51931].forEach((c, i) =>
    b(-2.16, 3.25 - i * 0.1, 2.3, 0.86, 0.1, 0.03, c),
  )
  for (const x of [0.9, 2.3]) {
    b(x, 0.24, 2.35, 0.5, 0.26, 1.02, 0xf4f4f4)
    b(x, 0.27, 2.35, 0.51, 0.1, 1.03, 0x5a3a26)
    b(x, 0.43, 2.3, 0.46, 0.2, 0.6, 0x294658)
    b(x - 0.1, 0.57, 2.3, 0.12, 0.07, 0.2, 0xd62b2b)
    b(x + 0.1, 0.57, 2.3, 0.12, 0.07, 0.2, 0x2b5cd6)
  }
}
// Wat Chue Chang (Chinese Mahayana temple): a white hall faced with ceramic tiles under tiers of red curved
// roofs, a small pavilion on top, a green-roofed gate in front and a small white pagoda with green eaves.
// Model units are metres; the front (gate side) is +z.
let ccDims = [30, 37]
function chuechang(b) {
  const [W, D] = ccDims,
    white = 0xf5f2ec,
    red = 0xb8442c,
    redD = 0x8e3324,
    green = 0x2a9a5c,
    tile = 0xd9d2c8,
    z0 = -2.5,
    BD = D - 6
  b(0, 0.6, 0, W, 1.2, D, 0xe3ddd2)
  // ground hall, two storeys, with tile panels, arched doors and red porch columns
  b(0, 5.7, z0, W - 2, 9, BD, white)
  for (const side of [-1, 1]) {
    for (let x = -W / 2 + 4; x <= W / 2 - 4; x += 4) {
      b(x, 4, z0 + side * (BD / 2 + 0.05), 1.8, 2.6, 0.1, redD)
      b(x, 8, z0 + side * (BD / 2 + 0.05), 1.4, 1.4, 0.1, tile)
    }
    for (let z = z0 - BD / 2 + 4; z <= z0 + BD / 2 - 4; z += 4) {
      b(side * ((W - 2) / 2 + 0.05), 4, z, 0.1, 2.6, 1.8, redD)
      b(side * ((W - 2) / 2 + 0.05), 8, z, 0.1, 1.4, 1.4, tile)
    }
  }
  for (let x = -W / 2 + 2; x <= W / 2 - 2; x += 4) b(x, 5.7, z0 + BD / 2 + 1.2, 0.7, 9, 0.7, red)
  // first roof: a wide red eave with upturned corners
  b(0, 10.5, z0, W + 3, 0.5, BD + 3, red)
  b(0, 11.1, z0, W + 1, 0.7, BD + 1, red)
  for (const s of [-1, 1]) for (const t of [-1, 1]) b(s * (W / 2 + 1.4), 11.2, z0 + t * (BD / 2 + 1.4), 1, 1.3, 1, red, cube, 0, PI / 4)
  b(0, 11.6, z0, W - 1, 0.4, BD - 1, 0xe9e4da)
  // upper hall and its hipped roof with a green and gold ridge
  b(0, 15.4, z0, W - 8, 7.2, BD - 8, white)
  for (let x = -(W - 8) / 2 + 3; x <= (W - 8) / 2 - 3; x += 3.5) b(x, 15.5, z0 + (BD - 8) / 2 + 0.05, 1.3, 2.4, 0.1, redD)
  b(0, 19.2, z0, W - 4, 0.5, BD - 4, red)
  b(0, 21.8, z0, W - 5, 4.6, BD - 5, red, cone)
  b(0, 23.6, z0, 6, 0.5, 0.6, green)
  for (const s of [-1, 1]) b(s * 3.4, 23.9, z0, 1.4, 1, 0.6, gold)
  // the top pavilion
  b(0, 25.6, z0, 6, 4, 6, white)
  b(0, 27.8, z0, 8.4, 0.4, 8.4, red)
  b(0, 29.4, z0, 7.6, 3, 7.6, red, cone)
  b(0, 31.4, z0, 0.6, 1.6, 0.6, gold)
  // front courtyard wall and the green gate
  for (const s of [-1, 1]) b(s * (W / 4 + 3), 1.9, D / 2 - 0.4, W / 2 - 6, 1.4, 0.4, 0xe8e2d6)
  for (const s of [-1, 1]) b(s * 3.4, 3, D / 2 - 0.6, 0.9, 4.2, 0.9, 0xe8e2d6)
  b(0, 5.2, D / 2 - 0.6, 9.6, 0.5, 2.6, green)
  b(0, 5.8, D / 2 - 0.6, 7.6, 0.7, 2, green)
  b(0, 6.35, D / 2 - 0.6, 6.4, 0.35, 0.5, 0xd93a2b)
  for (const s of [-1, 1]) b(s * 3.2, 6.6, D / 2 - 0.6, 0.8, 0.6, 0.5, gold)
  // small white pagoda with green eaves in the courtyard
  const px = W / 2 - 4,
    pz = D / 2 - 3.5
  for (let i = 0; i < 6; i++) {
    const r = 2.6 - i * 0.28,
      y = 1.2 + i * 1.5
    b(px, y + 0.65, pz, r, 1.3, r, white, disc)
    b(px, y + 1.38, pz, r + 1, 0.22, r + 1, green, disc)
  }
  b(px, 11, pz, 0.3, 1.6, 0.3, gold)
}
function clocktower(b) {
  const cream = 0xf5ecd8
  b(0, 0.25, 0, 2.2, 0.5, 2.2, 0xdcd3c4)
  b(0, 3.2, 0, 1.2, 5.4, 1.2, cream)
  for (const s of [-1, 1]) for (const t of [-1, 1]) b(s * 0.62, 3.2, t * 0.62, 0.18, 5.4, 0.18, gold)
  for (let y = 1.4; y < 5.5; y += 1.2) for (const s of [-1, 1]) b(0, y, s * 0.61, 0.3, 0.6, 0.04, 'glass')
  b(0, 6.4, 0, 1.6, 1.5, 1.6, cream)
  for (const s of [-1, 1]) {
    b(0, 6.4, s * 0.82, 1.15, 0.06, 1.15, ivory, disc, PI / 2)
    b(s * 0.82, 6.4, 0, 1.15, 0.06, 1.15, ivory, disc, PI / 2, PI / 2)
    b(0, 6.55, s * 0.86, 0.06, 0.4, 0.03, 0x22313f)
    b(s * 0.86, 6.55, 0, 0.03, 0.4, 0.06, 0x22313f)
    b(0.12, 6.4, s * 0.86, 0.3, 0.06, 0.03, 0x22313f)
  }
  b(0, 7.25, 0, 1.9, 0.2, 1.9, gold)
  b(0, 8.2, 0, 1.4, 1.7, 1.4, 0xc8102e, cone)
  b(0, 9.2, 0, 0.12, 0.5, 0.12, gold)
}
function fountain(b) {
  b(0, 0.076, 0, 7.6, 0.152, 7.6, 0x726960, disc)
  b(0, 0.17, 0, 5.2, 0.2, 5.2, 0xe6cd9f, disc)
  b(0, 0.2, 0, 4.8, 0.22, 4.8, 0x7fb85a, disc)
  for (let i = 0; i < 12; i++) {
    const t = (i / 12) * 2 * PI
    b(cos(t) * 2.05, 0.42, sin(t) * 2.05, 0.32, 0.3, 0.32, pick([0xe85324, 0xffae15, 0xd8433a, 0xf7e3c7]), leaf)
  }
  b(0, 0.38, 0, 3.0, 0.32, 3.0, 0xdcd3c4, disc)
  b(0, 0.5, 0, 2.6, 0.06, 2.6, 0x5dd8cf, disc)
  b(0, 0.95, 0, 0.36, 1.0, 0.36, ivory, disc)
  b(0, 1.48, 0, 1.3, 0.12, 1.3, ivory, disc)
  b(0, 1.53, 0, 1.1, 0.04, 1.1, 0x5dd8cf, disc)
}
function reclining(b) {
  b(0, 0.3, 0, 8.6, 0.6, 4.6, ivory)
  b(0, 0.62, 0, 8.2, 0.06, 4.2, 0xc8b48a)
  // the reclining Buddha, head to the west
  b(-2.9, 1.0, 0.2, 1.1, 0.7, 1.4, 0xc8102e)
  b(-2.9, 1.35, 0.0, 0.42, 1.0, 0.42, gold)
  b(-2.9, 1.95, 0.25, 1.1, 1.2, 1.1, gold, leaf)
  b(-2.9, 2.65, 0.25, 0.45, 0.6, 0.45, gold, cone)
  b(0.3, 1.25, 0.3, 5.6, 1.15, 1.5, gold)
  b(0.3, 1.82, 0.3, 5.4, 0.12, 1.2, 0xe0912a)
  b(3.3, 1.05, 0.3, 0.6, 0.85, 1.3, gold)
  for (const s of [-1, 1]) for (const t of [-1, 1]) b(s * 3.9, 1.85, t * 2.0, 0.22, 2.5, 0.22, ivory)
  roof(b, 3.1, 8.8, 4.8, 1.25, 0xcb3d1e)
  roof(b, 3.9, 6.6, 3.4, 1.0, 0x17815d)
  for (const s of [-1, 1]) b(s * 4.4, 4.5, 0, 0.26, 0.9, 0.24, gold, cone)
}
function airport(b) {
  b(0, 0.11, 4.2, 26.5, 0.06, 2.4, 0x55595e)
  for (let u = -12; u <= 12; u += 1.6) b(u, 0.145, 4.2, 0.8, 0.01, 0.1, 0xffffff)
  for (const e of [-1, 1]) for (let w = -0.9; w <= 0.9; w += 0.3) b(e * 12.6, 0.145, 4.2 + w, 0.6, 0.01, 0.12, 0xffffff)
  b(-9, 0.1, 2.2, 1.2, 0.05, 3.2, 0x6a6e73)
  b(9, 0.1, 2.2, 1.2, 0.05, 3.2, 0x6a6e73)
  b(0, 0.1, 0.9, 19.2, 0.05, 1.2, 0x6a6e73)
  for (let u = -9; u <= 9; u += 1) b(u, 0.13, 0.9, 0.5, 0.01, 0.06, 0xf2c14e)
  b(0, 0.1, -1.9, 15, 0.05, 3.6, 0x8a8f94)
  b(0, 1.0, -5.3, 12.5, 2.0, 3.0, 0xe8eef2)
  b(0, 1.0, -6.82, 12, 1.4, 0.06, 'glass')
  b(0, 1.0, -3.78, 12, 1.2, 0.06, 'glass')
  b(0, 2.12, -5.3, 13.2, 0.24, 3.8, 0x9fb6c8)
  for (let u = -4.5; u <= 4.5; u += 3) b(u, 0.95, -3.2, 0.45, 0.45, 1.3, 0xd8dde2)
  b(0, 2.5, -6.75, 4.4, 0.45, 0.1, 0x2f5d8a)
  b(0, 2.5, -6.8, 3.8, 0.15, 0.04, 0xffffff)
  b(8.6, 2.5, -5.8, 0.9, 5.0, 0.9, 0xe8eef2)
  b(8.6, 5.3, -5.8, 1.5, 0.8, 1.5, 'glass')
  b(8.6, 5.8, -5.8, 1.7, 0.15, 1.7, 0x5c6b73)
  b(-8.6, 0.6, -5.4, 2.4, 1.2, 2.2, 0xcfd6dc)
  for (let u = -11; u <= 11; u += 2.2) b(u, 0.3, -7.6, 0.07, 0.6, 0.07, 0xb8bcc0)
}
function central(b) {
  const red = 0xd7262f
  b(0, 1.25, -0.6, 10, 2.5, 5.6, 0xf4f1ea)
  b(0, 1.0, 2.21, 9.2, 1.3, 0.06, 'glass')
  for (const s of [-1, 1]) b(s * 5.01, 1.0, -0.6, 0.06, 1.3, 5, 'glass')
  b(0, 2.3, 2.25, 10.2, 0.36, 0.1, red)
  b(0, 2.9, 2.2, 3.6, 0.7, 0.14, red)
  b(0, 2.9, 2.28, 3.1, 0.24, 0.05, 0xffffff)
  b(0, 1.3, 2.75, 3.2, 0.1, 1.0, 0x5c6b73)
  b(-3.2, 2.85, -1.6, 3.4, 0.7, 3.4, 0xd8d3c8)
  for (let i = 0; i < 6; i++) b(-4.4 + (i % 3) * 1.1, 3.35, -2.4 + Math.floor(i / 3) * 1.6, 0.5, 0.26, 0.9, pick(paintCars))
  for (let i = 0; i < 10; i++)
    b(-4.2 + (i % 5) * 1.6, 0.24, 3.5 + Math.floor(i / 5) * 1.1, 0.9, 0.28, 0.45, pick(paintCars))
}
function university(b) {
  const wall = 0xf3efe6,
    navy = 0x1f3f7a
  b(-0.6, 1.5, -1.6, 8.4, 3, 2.2, wall)
  for (let i = -3; i <= 3; i++) for (const y of [0.7, 1.6, 2.5]) b(-0.6 + i * 1.1, y, -0.47, 0.7, 0.5, 0.06, 'glass')
  roof(b, 3, 8.6, 2.5, 0.6, 0x3b5f8a)
  b(3.6, 2.6, -1.6, 1.3, 5.2, 1.3, wall)
  b(3.6, 4.6, -0.93, 0.8, 0.8, 0.05, ivory, disc, PI / 2)
  b(3.6, 5.4, -1.6, 1.5, 0.3, 1.5, navy)
  b(-2.5, 0.9, 1.4, 3.2, 1.8, 1.6, wall)
  roof(b, 1.8, 3.4, 1.8, 0.45, 0x3b5f8a)
  b(1.2, 0.08, 1.3, 4.2, 0.05, 2.6, 0x77b356)
  for (const s of [-1, 1]) b(1.2 + s * 2.4, 0.7, 3.6, 0.35, 1.4, 0.35, navy)
  b(1.2, 1.35, 3.6, 5.2, 0.35, 0.3, navy)
  b(1.2, 1.35, 3.76, 1.6, 0.18, 0.03, 0xffffff)
}
function buddha(b) {
  b(0, 0.6, 0, 4.4, 1.2, 3.4, ivory)
  b(0, 1.35, 0, 3.8, 0.4, 2.9, 0xe7b04a, disc)
  b(0, 1.9, 0.25, 3.5, 0.75, 2.1, gold, leaf)
  b(0, 3.2, -0.15, 1.9, 2.3, 1.15, gold)
  for (const s of [-1, 1]) b(s * 1.05, 2.9, 0.05, 0.5, 1.7, 0.75, gold)
  b(0, 2.35, 0.7, 1.1, 0.3, 0.55, gold)
  b(0.3, 3.3, 0.45, 0.45, 2.1, 0.06, 0xe0912a, cube, 0, 0, 0.32)
  b(0, 4.75, -0.1, 1.05, 1.2, 1.0, gold, leaf)
  b(0, 5.5, -0.1, 0.42, 0.75, 0.42, gold, cone)
  for (const s of [-1, 1]) b(s * 0.55, 4.55, -0.1, 0.12, 0.6, 0.18, gold)
  // steps down the hill toward the city
  for (let i = 0; i < 4; i++) b(0, -0.2 - i * 0.35, 2.4 + i * 0.6, 1.6, 0.35, 0.6, 0xdcd3c4)
}
function floating(b) {
  b(0, 0.22, 2.9, 9.2, 0.14, 1.6, wood)
  for (let u = -4.4; u <= 4.4; u += 1.1) b(u, 0.05, 3.6, 0.12, 0.5, 0.12, 0x5e3524)
  for (let i = -2; i <= 2; i++) {
    const u = i * 1.8
    b(u, 0.55, 0.6, 0.08, 1.1, 0.08, wood)
    b(u, 1.3, 0.6, 1.6, 0.45, 1.6, [0xf46934, 0x2b978e, 0xffbc26, 0xd8433a, 0x2b978e][i + 2], cone)
    b(u, 0.38, 1.05, 1.3, 0.5, 0.5, wood)
    for (let j = 0; j < 5; j++) b(u - 0.45 + j * 0.22, 0.7, 1.05, 0.22, 0.2, 0.22, pick([0xe85324, 0xffae15, 0xabc747]), leaf)
  }
  b(0, 1.2, -1.9, 7, 2.4, 1.6, 0xd9b48a)
  roof(b, 2.4, 7.2, 1.9, 0.6, 0x8e3b2c)
  for (let i = -1; i <= 1; i++) {
    const u = i * 2.9
    b(u, 0.13, 5.0, 2.0, 0.24, 0.6, wood)
    b(u, 0.25, 5.0, 1.8, 0.1, 0.5, ivory)
    for (let j = 0; j < 4; j++) b(u - 0.6 + j * 0.4, 0.38, 5.0, 0.26, 0.22, 0.26, pick([0xe85324, 0xffae15, 0xabc747, 0x7b3f8c]), leaf)
    b(u + 0.7, 0.45, 5.0, 0.2, 0.32, 0.22, pick(paintCars))
    b(u + 0.7, 0.66, 5.0, 0.36, 0.1, 0.36, 0xe8c27a, cone)
  }
}
function stadium(b) {
  b(0, 0.09, 0, 9.4, 0.08, 6.2, 0xc0583a, disc)
  b(0, 0.12, 0, 7.2, 0.06, 4.2, 0x5fa64a)
  b(0, 0.155, 0, 0.06, 0.01, 4.0, 0xffffff)
  b(0, 0.155, 0, 1.2, 0.01, 1.2, 0xffffff, disc)
  for (const s of [-1, 1]) {
    b(s * 3.4, 0.4, 0, 0.06, 0.55, 1.2, 0xffffff)
    for (let k = 0; k < 3; k++) b(0, 0.25 + k * 0.35, s * (3.55 + k * 0.38), 8.2, 0.5 + k * 0.35, 0.4, [0xd8d3c8, 0x2f5d8a, 0xc8b48a][k])
    b(0, 1.75, s * 4.1, 8.4, 0.1, 1.4, 0xe9eef2)
    for (const t of [-1, 1]) {
      b(t * 5.0, 2.2, s * 3.3, 0.12, 4.4, 0.12, 0x9aa0a6)
      b(t * 5.0, 4.45, s * 3.3, 0.7, 0.35, 0.2, 'lamp')
    }
  }
}
function hospital(b) {
  const white = 0xf7f7f4,
    teal = 0x2a8c8c,
    red = 0xd62b2b
  b(-0.6, 1.9, -1.2, 7.4, 3.8, 3.2, white)
  for (let y = 0.7; y < 3.8; y += 0.85) {
    b(-0.6, y, 0.41, 7.0, 0.42, 0.06, 'glass')
    b(-0.6, y + 0.32, 0.43, 7.4, 0.08, 0.1, teal)
  }
  b(-0.6, 3.92, -1.2, 7.6, 0.24, 3.4, teal)
  // tower wing
  b(2.4, 3.4, -1.6, 2.4, 6.8, 2.4, white)
  for (let y = 1; y < 6.6; y += 0.75) for (const s of [-1, 1]) b(2.4, y, -1.6 + s * 1.21, 2.0, 0.36, 0.05, 'glass')
  b(2.4, 6.9, -1.6, 2.6, 0.2, 2.6, teal)
  // red cross signs
  for (const [x, y, z] of [[-0.6, 4.55, 0.45], [2.4, 7.5, -0.39]]) {
    b(x, y, z - 0.1, 1.1, 1.1, 0.12, white)
    b(x, y, z, 0.8, 0.24, 0.06, red)
    b(x, y, z, 0.24, 0.8, 0.06, red)
  }
  b(-0.6, 4.55, 0.4, 0.06, 1.1, 0.06, 0x9aa0a6)
  // emergency canopy and ambulance
  b(-3.0, 1.3, 1.3, 2.4, 0.12, 1.8, red)
  for (const s of [-1, 1]) b(-3.0 + s * 1.05, 0.65, 2.1, 0.1, 1.3, 0.1, white)
  b(-3.0, 0.42, 1.9, 1.15, 0.6, 0.55, white)
  b(-3.0, 0.48, 1.9, 1.17, 0.1, 0.57, red)
  b(-2.55, 0.55, 1.9, 0.22, 0.25, 0.5, 0x294658)
  b(-3.0, 0.76, 1.9, 0.2, 0.08, 0.2, 'lamp')
  b(-0.6, 0.06, 2.2, 3.6, 0.03, 1.6, 0x7fb85a)
  for (let i = 0; i < 5; i++) b(-2 + i * 0.7, 0.24, 3.3, 0.5, 0.26, 0.9, pick(paintCars))
}
function bus(b) {
  const cream = 0xf2ead8,
    roofc = 0x3d6f86
  b(-3.2, 1.0, -2.2, 3.8, 2.0, 2.6, cream)
  for (let i = -1; i <= 1; i++) b(-3.2 + i * 1.1, 1.0, -0.88, 0.7, 1.0, 0.06, 'glass')
  b(-3.2, 2.2, -0.82, 3.0, 0.45, 0.08, roofc)
  b(-3.2, 2.2, -0.77, 2.4, 0.14, 0.04, 0xffffff)
  roof(b, 2.0, 4.0, 2.8, 0.5, roofc)
  // long platform shelter with bus bays
  b(2.0, 0.12, -1.6, 7.4, 0.24, 1.6, 0xd9cdb8)
  for (let u = -1.4; u <= 5.4; u += 1.7) b(u, 0.85, -1.9, 0.12, 1.3, 0.12, 0x9aa0a6)
  b(2.0, 1.58, -1.6, 7.8, 0.12, 2.2, roofc, cube, -0.08)
  for (let i = 0; i < 4; i++) {
    const u = -0.6 + i * 1.75,
      c = [0x1e84a6, 0xe8732a, 0x178a68, 0xc83824][i]
    b(u, 0.62, 0.35, 0.78, 0.95, 2.4, c)
    b(u, 0.82, 0.35, 0.8, 0.28, 2.2, 'glass')
    b(u, 1.12, 0.35, 0.8, 0.06, 2.42, 0xf4f4f4)
    for (const s of [-1, 1]) for (const t of [-1, 1]) b(u + s * 0.4, 0.14, 0.35 + t * 0.75, 0.08, 0.26, 0.26, 0x302e31)
  }
  for (let u = -1.4; u <= 5.4; u += 1.75) b(u + 0.87, 0.135, 0.35, 0.06, 0.01, 2.6, 0xffffff)
}
const KINDS = {
  hospital: { draw: hospital, plaza: [9, 7.6, 0.3] },
  bus: { draw: bus, plaza: [11.4, 7.4, 0.2] },
  police: { draw: police, plaza: [8, 6.6, 0.3] },
  clocktower: { draw: clocktower, plaza: [4.4, 4.4, 0] },
  chuechang: { draw: chuechang, plaza: [30, 37, 0], bare: true },
  fountain: { draw: fountain, plaza: [7.6, 7.6, 0], bare: true },
  reclining: { draw: reclining, plaza: [9.6, 6, 0] },
  airport: { draw: airport, plaza: [28, 17, 0], color: 0xa5c870 },
  central: { draw: central, plaza: [11, 9, 0.6] },
  university: { draw: university, plaza: [10, 8.4, 0.4] },
  buddha: { draw: buddha, plaza: [7, 7.4, 0.6] },
  floating: { draw: floating, plaza: [9.6, 6.2, -0.3] },
  stadium: { draw: stadium, plaza: [11, 9.6, 0] },
  temple: { draw: temple, plaza: [5.9, 5.4, 0] },
  church: { draw: church, plaza: [5.9, 5.4, 0] },
  market: { draw: market, plaza: [8.4, 7, 0] },
  mall: { draw: mall, plaza: [9, 7.8, 0.4] },
  station: { draw: station, plaza: [9.8, 6.8, -1.1] },
  school: { draw: school, plaza: [10.2, 8, 0.4] },
}
// true-scale plans keep each landmark at its surveyed point, then nudge (≤ 2.5 units)
// and shrink it until its plaza clears roads, canals, tracks and other landmarks
const majorStreets = roads.flatMap((r, i) => (town.roadClass?.[i] === 'minor' ? [] : r.parts))
function fits(x, z, a, k, K, wet, overMinor) {
  const [pw, pd, po] = K.plaza,
    c = cos(a),
    s = sin(a),
    hw = (pw * k) / 2,
    hd = (pd * k) / 2,
    nu = Math.ceil(hw / 0.3),
    nw = Math.ceil(hd / 0.3)
  for (let i = -nu; i <= nu; i++)
    for (let j = -nw; j <= nw; j++) {
      const u = (i / nu) * hw,
        w = (j / nw) * hd + po * k,
        px = x + c * u + s * w,
        pz = z - s * u + c * w
      if (Math.abs(px) > W / 2 - 0.3 || Math.abs(pz) > D / 2 - 0.3) return false
      if (near(px, pz, overMinor ? majorStreets : streets, 0.05) || near(px, pz, tracks, 0.1)) return false
      if (!wet && near(px, pz, water, 0.05)) return false
      for (const r of rects) {
        const dx = px - r.x,
          dz = pz - r.z
        if (Math.abs(r.c * dx - r.s * dz - r.ou) < r.hw && Math.abs(r.s * dx + r.c * dz - r.ow) < r.hd) return false
      }
    }
  return true
}
const facing = (x, z, segments, away) => {
  const q = segments.length && closest(x, z, segments)
  if (!q) return 0
  const a = atan2(q[0] - x, q[1] - z)
  return away ? a + PI : a
}
// a nudge must not hop over a road, track or canal: that would put a place on the wrong side
function hops(x0, z0, x1, z1, overMinor) {
  const d = (ax, az, bx, bz, cx, cz) => (bx - ax) * (cz - az) - (bz - az) * (cx - ax)
  return [...(overMinor ? majorStreets : streets), ...tracks, ...water].some((p) => {
    const ex = p.x + p.l * p.c,
      ez = p.z - p.l * p.s
    // segments the surveyed point already sits on do not count
    const u = clamp((x0 - p.x) * p.c - (z0 - p.z) * p.s, 0, p.l)
    if (hypot(x0 - p.x - p.c * u, z0 - p.z + p.s * u) < (p.hw || 0)) return false
    return (
      d(x0, z0, x1, z1, p.x, p.z) * d(x0, z0, x1, z1, ex, ez) < 0 &&
      d(p.x, p.z, ex, ez, x0, z0) * d(p.x, p.z, ex, ez, x1, z1) < 0
    )
  })
}
const fitLog = []
// on a true-scale plan most landmarks are their real OSM buildings (styled in the plan);
// only these keep a hand-built model, drawn at real size
const MODELS = new Set(['clocktower', 'fountain', 'buddha', 'reclining', 'floating', 'stadium', 'airport', 'chuechang'])
for (const l of town.landmarks) {
  const K = KINDS[l.kind]
  if (REAL && !MODELS.has(l.kind)) {
    l._y = hillAt(...l.at)
    l._k = 1
    continue
  }
  l._model = true
  let [x, z] = l.at,
    k = l.scale ?? S,
    a = ((l.yaw || 0) * PI) / 180
  const fixed = K.bare || l.inset || l.kind === 'buddha' || S >= 1 || REAL
  let placed = false
  if (!fixed && l.kind === 'station' && tracks.length) {
    // the junction building keeps its platform against the main line: slide along the track only
    const [qx, qz, d] = closest(x, z, tracks)
    const nx = d > 0.01 ? (x - qx) / d : 0,
      nz = d > 0.01 ? (z - qz) / d : 1
    search: for (const f of [1, 0.85, 0.72, 0.6, 0.5])
      for (const t of [0, 0.6, -0.6, 1.2, -1.2, 1.8, -1.8, 2.4, -2.4, 3, -3]) {
        const gap = 1.05 * RS + (K.plaza[1] / 2 - K.plaza[2]) * k * f + 0.15,
          px = qx - nz * t + nx * gap,
          pz = qz + nx * t + nz * gap,
          ya = atan2(nx, nz)
        if (fits(px, pz, ya, k * f, K)) {
          fitLog.push({ name: l.name, moved: +hypot(px - x, pz - z).toFixed(2), scale: f, track: true })
          ;[x, z, a, k] = [px, pz, ya, k * f]
          placed = true
          break search
        }
      }
  }
  if (!fixed && !placed) {
    const wet = l.kind === 'floating'
    const aim = (px, pz) =>
      l.yaw !== undefined
        ? [a]
        : ((b) => [b, b + PI / 2, b - PI / 2, b + PI])(
            l.kind === 'station' ? facing(px, pz, tracks, true) : wet ? facing(px, pz, water) : facing(px, pz, l.overMinor ? majorStreets : streets),
          )
    let found = null
    // cheapest first: a short nudge beats shrinking, shrinking beats a long nudge
    const tries = []
    for (const f of [1, 0.85, 0.72, 0.6, 0.5, 0.42, 0.35])
      for (let rad = 0; rad <= 4; rad += 0.5) tries.push([rad + (1 - f) * 5, f, rad])
    tries.sort((p, q) => p[0] - q[0])
    search: for (const [, f, rad] of tries)
        for (let t = 0; t < (rad ? 16 : 1); t++) {
          const px = x + rad * cos((t * PI) / 8),
            pz = z + rad * sin((t * PI) / 8)
          if (rad && hops(x, z, px, pz, l.overMinor)) continue
          for (const ya of aim(px, pz))
            if (fits(px, pz, ya, k * f, K, wet, l.overMinor)) {
              found = [px, pz, ya, k * f]
              break search
            }
        }
    if (found) {
      fitLog.push({ name: l.name, moved: +hypot(found[0] - x, found[1] - z).toFixed(2), scale: +(found[3] / k).toFixed(2) })
      ;[x, z, a, k] = found
    } else {
      fitLog.push({ name: l.name, moved: 0, scale: 0.5, overlaps: true })
      k *= 0.5
      if (l.yaw === undefined) a = facing(x, z, streets)
    }
  }
  l._orig = l.at
  l.at = [x, z]
  l.yaw = (a * 180) / PI
  l._k = k
  const [pw, pd, pz] = K.plaza,
    b = frame(x, z, a),
    y0 = l.inset ? 0.5 : l.kind === 'buddha' || TR ? hillAt(x, z) : 0
  l._y = y0
  rects.push({ x, z, c: cos(a), s: sin(a), hw: (pw * k) / 2 + 0.25, hd: (pd * k) / 2 + 0.25, ou: 0, ow: pz * k })
  if (l.inset) {
    // an out-of-scale picture-in-picture card, raised above whatever lies under it
    rects.push({ x, z, c: cos(a), s: sin(a), hw: (pw * k) / 2 + 1.2, hd: (pd * k) / 2 + 1.2, ou: 0, ow: pz * k })
    b(0, 0.26, pz * k, pw * k + 1.4, 0.52, pd * k + 1.4, 0xf4efe4)
    b(0, 0.27, pz * k, pw * k + 1.0, 0.52, pd * k + 1.0, 0x2f5d8a)
    b(0, 0.5, pz * k, pw * k, 0.06, pd * k, K.color || 0xe6cd9e)
  } else if (!K.bare && !REAL) {
    // a plaza laid over small lanes sits just above their asphalt
    const t = l.overMinor ? 0.17 : 0.094
    b(0, (y0 + t) / 2, pz * k, pw * k, y0 + t, pd * k, K.color || 0xe6cd9e)
  }
  if (l.kind === 'chuechang') {
    // turn the model so its gate faces the nearest street (the footprint is 30 x 37 m)
    const [qx, qz] = closest(x, z, streets),
      dx = qx - x,
      dz = qz - z,
      lx = dx * cos(a) - dz * sin(a),
      lz = dx * sin(a) + dz * cos(a)
    if (Math.abs(lz) >= Math.abs(lx)) {
      if (lz < 0) a += PI
      ccDims = [30, 37]
    } else {
      a += lx > 0 ? PI / 2 : -PI / 2
      ccDims = [37, 30]
    }
    l.yaw = (a * 180) / PI
  }
  K.draw(frame(x, z, a, y0, k))
}
window.tinyTownFit = fitLog

// ---- real building footprints (OSM), extruded to their tagged or estimated height ----
const MPU = TR?.metresPerUnit || 1000 / 24
const OCC = 0.2,
  occW = Math.ceil(W / OCC),
  occD = Math.ceil(D / OCC),
  occ = new Uint8Array(REAL ? occW * occD : 0)
function built(x, z, r) {
  if (!REAL) return false
  for (let i = Math.floor((x - r + W / 2) / OCC); i <= Math.floor((x + r + W / 2) / OCC); i++)
    for (let j = Math.floor((z - r + D / 2) / OCC); j <= Math.floor((z + r + D / 2) / OCC); j++)
      if (i >= 0 && j >= 0 && i < occW && j < occD && occ[j * occW + i]) return true
  return false
}
const buildingTops = []
function insidePoly(points, x, z) {
  let inside = false
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const [xi, zi] = points[i],
      [xj, zj] = points[j]
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside
  }
  return inside
}
// building outlines, kept for the drive mode to bump into
const footprints = []
// ---- buildings are real OSM outlines, the streets are drawn wider than life (so that the over-sized cars
// fit): an outline that runs out over a drawn street is cut back to the kerb, and what is left of it on
// either side stays (a long row of shophouses that a soi runs into is cut in two)
function clipHalf(poly, nx, nz, d) {
  // the part of poly with nx*x + nz*z >= d (Sutherland-Hodgman, one line)
  const out = [],
    fresh = []
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i],
      b = poly[(i + 1) % poly.length],
      da = nx * a[0] + nz * a[1] - d,
      db = nx * b[0] + nz * b[1] - d
    if (da >= 0) {
      out.push(a)
      fresh.push(false)
    }
    if (da >= 0 !== db >= 0) {
      const t = da / (da - db)
      out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t])
      fresh.push(true)
    }
  }
  if (out.length < 3) return []
  // a concave outline cut across two of its wings comes out joined by edges running outside it along the
  // cut: split it there into separate pieces
  const n = out.length,
    bridges = []
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n
    if (fresh[i] && fresh[j] && !insidePoly(poly, (out[i][0] + out[j][0]) / 2, (out[i][1] + out[j][1]) / 2)) bridges.push(i)
  }
  if (!bridges.length) return [out]
  const rings = []
  bridges.forEach((b, k) => {
    const to = bridges[(k + 1) % bridges.length],
      ring = []
    for (let i = (b + 1) % n; ; i = (i + 1) % n) {
      ring.push(out[i])
      if (i === to) break
    }
    if (ring.length >= 3) rings.push(ring)
  })
  return rings
}
function polyArea(poly) {
  let a = 0
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) a += poly[j][0] * poly[i][1] - poly[i][0] * poly[j][1]
  return Math.abs(a) / 2
}
function polyPerimeter(poly) {
  let l = 0
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) l += hypot(poly[i][0] - poly[j][0], poly[i][1] - poly[j][1])
  return l
}
// poly minus the strip of a street segment (its kerb-to-kerb width plus a little, the ends grown by the
// half width so the corners of a bend are covered too): the parts beside it and beyond its ends
function cutStreet(poly, p, margin) {
  const w = p.hw + margin,
    e = p.hw,
    V0 = p.x * p.s + p.z * p.c,
    U0 = p.x * p.c - p.z * p.s
  const keep = (list, nx, nz, d) => list.flatMap((q) => clipHalf(q, nx, nz, d))
  const band = keep(keep([poly], -p.s, -p.c, -w - V0), p.s, p.c, -w + V0)
  return [
    ...keep([poly], p.s, p.c, w + V0),
    ...keep([poly], -p.s, -p.c, w - V0),
    ...keep(band, -p.c, p.s, e - U0),
    ...keep(band, p.c, -p.s, p.l + e + U0),
  ]
}
function overStreet(poly, p, margin) {
  const w = p.hw + margin,
    e = p.hw,
    V0 = p.x * p.s + p.z * p.c,
    U0 = p.x * p.c - p.z * p.s
  let q = [poly]
  for (const [nx, nz, d] of [
    [-p.s, -p.c, -w - V0],
    [p.s, p.c, -w + V0],
    [p.c, -p.s, -e + U0],
    [-p.c, p.s, -p.l - e - U0],
  ])
    q = q.flatMap((r) => clipHalf(r, nx, nz, d))
  return q.reduce((a, r) => a + polyArea(r), 0) > 2e-5
}
function clearOfStreets(pts, top) {
  const grid = gridOf(streets)
  let x0 = Infinity,
    x1 = -Infinity,
    z0 = Infinity,
    z1 = -Infinity
  for (const [x, z] of pts) [x0, x1, z0, z1] = [min(x0, x), max(x1, x), min(z0, z), max(z1, z)]
  const cx = (x0 + x1) / 2,
    cz = (z0 + z1) / 2,
    rad = hypot(x1 - x0, z1 - z0) / 2,
    seen = new Set()
  let pieces = [pts]
  for (let i = Math.floor(x0 / CELL); i <= Math.floor(x1 / CELL); i++)
    for (let j = Math.floor(z0 / CELL); j <= Math.floor(z1 / CELL); j++)
      for (const p of grid.get(cellKey(i, j)) || []) {
        if (seen.has(p)) continue
        seen.add(p)
        const dx = cx - p.x,
          dz = cz - p.z,
          u = clamp(dx * p.c - dz * p.s, 0, p.l)
        // a low house under a bridge stays where it is
        if (overhead(p, u) && lift[p.ri](p.start + u) - 0.03 > top) continue
        if (hypot(dx - p.c * u, dz + p.s * u) > p.hw + rad + 0.01) continue
        const next = []
        for (const q of pieces) {
          if (!overStreet(q, p, 0.008)) next.push(q)
          else next.push(...cutStreet(q, p, 0.008))
          if (next.length > 12) return pieces
        }
        pieces = next
      }
  if (pieces.length === 1 && pieces[0] === pts) return pieces
  // what is left must still look like a building: no slivers or crumbs
  return pieces.filter((q) => {
    const a = polyArea(q)
    return a > 0.0006 && a / polyPerimeter(q) > 0.011
  })
}
if (REAL && town.buildings?.length) {
  const styles = (town.buildingStyles || []).map((st) => ({
    ...st,
    walls: (st.walls || ['#eeeeee']).map((c) => new T.Color(c)),
    roofs: (st.roofs || ['#999999']).map((c) => new T.Color(c)),
  }))
  const HS = town.buildingHeightScale || 1
  // outlines, cut back from the streets
  const blds = []
  let trimmed = 0,
    dropped = 0
  town.buildings.forEach((b, k) => {
    const pts = [[b[2] / 100, b[3] / 100]]
    for (let i = 4; i < b.length; i += 2) {
      const [px, pz] = pts.at(-1)
      pts.push([px + b[i] / 100, pz + b[i + 1] / 100])
    }
    const pieces = clearOfStreets(pts, hillAt(...pts[0]) + ((b[1] / 10) * HS) / MPU)
    if (pieces.length !== 1 || pieces[0] !== pts) pieces.length ? trimmed++ : dropped++
    for (const q of pieces) blds.push({ b, k, pts: q })
  })
  let nv = 0,
    ni = 0
  for (const { pts } of blds) {
    const n = pts.length
    nv += 5 * n + 6
    ni += 12 * n + 3 * n + 12
  }
  const pos = new Float32Array(nv * 3),
    col = new Uint8Array(nv * 3),
    wb = new Float32Array(nv),
    wk = new Uint8Array(nv),
    wu = new Float32Array(nv),
    idx = new Uint32Array(ni)
  // wb: the building's ground level on wall vertices (windows are drawn from there), NO_WIN on roofs and sign bands
  const NO_WIN = -1000
  let wbase = NO_WIN,
    wkind = 0,
    wuv = 0
  let v = 0,
    f = 0
  const put = (x, y, z, c) => {
    pos.set([x, y, z], v * 3)
    wb[v] = wbase
    wk[v] = wkind
    wu[v] = wuv
    col[v * 3] = c.r * 255
    col[v * 3 + 1] = c.g * 255
    col[v * 3 + 2] = c.b * 255
    return v++
  }
  const tri = (a, b, c) => {
    idx[f++] = a
    idx[f++] = b
    idx[f++] = c
  }
  const shade = new T.Color()
  blds.forEach(({ b, k, pts }) => {
    const st = styles[b[0]] || styles[1],
      h = ((b[1] / 10) * HS) / MPU
    footprints.push(pts)
    const n = pts.length
    let cx = 0,
      cz = 0,
      g0 = Infinity
    for (const [x, z] of pts) {
      cx += x / n
      cz += z / n
      g0 = min(g0, hillAt(x, z))
      if (REAL) {
        const i = Math.floor((x + W / 2) / OCC),
          j = Math.floor((z + D / 2) / OCC)
        if (i >= 0 && j >= 0 && i < occW && j < occD) occ[j * occW + i] = 1
      }
    }
    // fill the occupancy grid: small footprints by their box, large ones cell by cell
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity
    for (const [x, z] of pts) [x0, x1, z0, z1] = [min(x0, x), max(x1, x), min(z0, z), max(z1, z)]
    const small = (x1 - x0) * (z1 - z0) < 0.5
    for (let i = Math.floor((x0 + W / 2) / OCC); i <= Math.floor((x1 + W / 2) / OCC); i++)
      for (let j = Math.floor((z0 + D / 2) / OCC); j <= Math.floor((z1 + D / 2) / OCC); j++)
        if (i >= 0 && j >= 0 && i < occW && j < occD && (small || insidePoly(pts, (i + 0.5) * OCC - W / 2, (j + 0.5) * OCC - D / 2)))
          occ[j * occW + i] = 1
    const base = g0 - 0.01,
      top = hillAt(cx, cz) + h
    // roof height, for the drive camera (it is pulled in front of a building rather than into it)
    pts.top = top
    buildingTops.push([cx, cz, top])
    const hash = (Math.imul(k + 1, 2654435761) >>> 0) / 4294967296
    const wall = st.walls[Math.floor(hash * st.walls.length)],
      roofC = st.roofs[Math.floor(((hash * 7919) % 1) * st.roofs.length)]
    wbase = base
    // 1: shophouse (shop fronts and awnings on the ground floor), 0: everything else
    wkind = b[0] === 1 ? 1 : 0
    // walls: the ring of corners closed by repeating the first one, each corner carrying its distance along
    // the walls (wu), so window bays are laid out from the vertices (exact, no per-pixel guessing of the wall
    // direction, which wobbled into speckles up close) and run on round the corners
    const around = [...pts, pts[0]],
      dist = [0]
    for (let i = 1; i <= n; i++) dist.push(dist[i - 1] + hypot(around[i][0] - around[i - 1][0], around[i][1] - around[i - 1][1]))
    const corners = (y, c) => around.map(([x, z], i) => ((wuv = dist[i]), put(x, y, z, c)))
    const bot = corners(base, shade.copy(wall).multiplyScalar(0.86))
    const ring = (lo, hi, c0, c1) => {
      const a = lo === bot ? bot : corners(lo, c0),
        b2 = corners(hi, c1)
      for (let i = 0; i < n; i++) {
        tri(a[i], a[i + 1], b2[i + 1])
        tri(a[i], b2[i + 1], b2[i])
      }
    }
    if (st.band) {
      // a coloured sign band under the roof line (malls)
      const bandC = new T.Color(st.band),
        yb = top - min(h * 0.22, 0.12)
      ring(bot, yb, null, wall)
      wbase = NO_WIN
      ring(yb, top, bandC, bandC)
    } else ring(bot, top, null, wall)
    wbase = NO_WIN
    const rf = pts.map(([x, z]) => put(x, top, z, roofC))
    if (REAL && (b[0] === 1 || b[0] === 2) && !(st.hip && n === 4) && (x1 - x0) * (z1 - z0) > 0.004 && hash > 0.3) {
      const tx = cx + ((hash * 13) % 1 - 0.5) * (x1 - x0) * 0.4,
        tz = cz + ((hash * 29) % 1 - 0.5) * (z1 - z0) * 0.4
      frame(tx, tz, 0, top, 1)(0, 0.024, 0, 0.03, 0.036, 0.03, hash > 0.62 ? 0x2f6fa8 : 0xc9cdd1, disc)
    }
    const len = (a, b) => hypot(pts[a][0] - pts[b][0], pts[a][1] - pts[b][1])
    if (st.hip && n === 4 && (x1 - x0) * (z1 - z0) < 0.5 && b[1] < 140) {
      // hipped roof: a ridge along the long side, the typical Thai house and temple roof
      let [A, B, C, Dd] = len(0, 1) + len(2, 3) >= len(1, 2) + len(3, 0) ? [0, 1, 2, 3] : [1, 2, 3, 0]
      const mBC = [(pts[B][0] + pts[C][0]) / 2, (pts[B][1] + pts[C][1]) / 2],
        mDA = [(pts[Dd][0] + pts[A][0]) / 2, (pts[Dd][1] + pts[A][1]) / 2]
      const L = hypot(mBC[0] - mDA[0], mBC[1] - mDA[1]) || 1e-6,
        ux = (mBC[0] - mDA[0]) / L,
        uz = (mBC[1] - mDA[1]) / L,
        short = (len(B, C) + len(Dd, A)) / 2,
        hs = min(short / 2, L / 2),
        rh = short * 0.34
      const rC = put(mBC[0] - ux * hs, top + rh, mBC[1] - uz * hs, roofC),
        rA = put(mDA[0] + ux * hs, top + rh, mDA[1] + uz * hs, roofC)
      tri(rf[A], rf[B], rC)
      tri(rf[A], rC, rA)
      tri(rf[B], rf[C], rC)
      tri(rf[C], rf[Dd], rA)
      tri(rf[C], rA, rC)
      tri(rf[Dd], rf[A], rA)
    } else {
      const faces = T.ShapeUtils.triangulateShape(pts.map(([x, z]) => new T.Vector2(x, z)), [])
      for (const [a, b2, c] of faces) tri(rf[a], rf[b2], rf[c])
    }
  })
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.BufferAttribute(pos.subarray(0, v * 3), 3))
  geo.setAttribute('color', new T.BufferAttribute(col.subarray(0, v * 3), 3, true))
  geo.setAttribute('wb', new T.BufferAttribute(wb.subarray(0, v), 1))
  geo.setAttribute('wk', new T.BufferAttribute(wk.subarray(0, v), 1))
  geo.setAttribute('wu', new T.BufferAttribute(wu.subarray(0, v), 1))
  geo.setIndex(new T.BufferAttribute(idx.subarray(0, f), 1))
  geo.computeBoundingSphere()
  const mat = new T.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: T.DoubleSide })
  // windows: a floor-by-floor pattern on every wall (dark glass by day, a random share lit at dusk).
  // Floors are 3.3 m and window bays 3.2 m at true scale; far away the pattern fades to its average.
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uDusk = windowGlow
    sh.uniforms.uFloor = { value: 3.3 / MPU }
    sh.uniforms.uBay = { value: 3.2 / MPU }
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float wb, wk;\nattribute float wu;\nvarying float vWb, vWk, vWu;\nvarying vec3 vWP;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvWb = wb;\nvWk = wk;\nvWu = wu;\nvWP = (modelMatrix * vec4(transformed, 1.0)).xyz;')
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uDusk, uFloor, uBay;\nvarying float vWb, vWk, vWu;\nvarying vec3 vWP;')
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        if (vWb > -100.0) {
          vec3 wn = normalize(cross(dFdx(vWP), dFdy(vWP)));
          if (abs(wn.y) < 0.5) {
            float u = vWu / uBay, fl = (vWP.y - vWb) / uFloor;
            float fu = fract(u), fv = fract(fl);
            float win = step(0.2, fu) * step(fu, 0.8) * step(0.36, fv) * step(fv, 0.84);
            float aa = 1.0 - smoothstep(0.3, 0.7, max(fwidth(u), fwidth(fl)));
            float id = fract(sin(dot(vec3(floor(u), floor(fl), floor(vWb * 97.0)), vec3(12.9898, 78.233, 37.719))) * 43758.5453);
            float lit = step(0.45, id) * win;
            float shadeW = mix(0.29, win, aa);
            if (vWk > 0.5 && fl < 1.0) {
              // shophouse ground floor: a roller-shutter shop front under a coloured awning, one per 4 m bay
              float bay = floor(u * 0.8);
              float h1 = fract(sin(bay * 91.7 + floor(vWb * 131.0)) * 43758.5453);
              vec3 aw = h1 < 0.2 ? vec3(0.78, 0.2, 0.16) : h1 < 0.4 ? vec3(0.13, 0.52, 0.4) : h1 < 0.6 ? vec3(0.16, 0.4, 0.66) : h1 < 0.8 ? vec3(0.93, 0.62, 0.15) : vec3(0.92, 0.9, 0.84);
              float stripe = step(0.5, fract(u * 4.0)) * (1.0 - smoothstep(0.25, 0.6, fwidth(u * 4.0))) + 0.5 * smoothstep(0.25, 0.6, fwidth(u * 4.0));
              aw = mix(aw, vec3(0.96, 0.94, 0.9), stripe * step(0.5, h1) * 0.55);
              float slat = mix(step(0.5, fract(u * 14.4)), 0.5, smoothstep(0.25, 0.6, fwidth(u * 14.4)));
              vec3 front = mix(vec3(0.34, 0.3, 0.27), vec3(0.62, 0.6, 0.56), slat * 0.35);
              float isAw = step(0.7, fv) * step(fv, 0.9);
              vec3 c = mix(front, aw, isAw);
              diffuseColor.rgb = mix(diffuseColor.rgb, c, aa * step(fv, 0.9));
              totalEmissiveRadiance += uDusk * vec3(1.0, 0.78, 0.45) * step(0.6, h1) * step(fv, 0.7) * aa * 0.9;
            } else {
              diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 0.42 + vec3(0.05, 0.08, 0.11), shadeW * 0.75);
              totalEmissiveRadiance += uDusk * vec3(1.0, 0.72, 0.36) * mix(0.16, lit * 1.1, aa);
            }
          }
        }`,
      )
  }
  const mesh = new T.Mesh(geo, mat)
  mesh.castShadow = mesh.receiveShadow = true
  scene.add(mesh)
  window.tinyTownBuildings = { count: town.buildings.length, pieces: blds.length, trimmed, dropped, vertices: v, triangles: f / 3 }
}
// a footprint landmark's label sits on its tallest building
for (const l of town.landmarks)
  if (REAL && !l._model) {
    let top = l._y + 0.12
    for (const [x, z, t] of buildingTops) if (hypot(x - l.at[0], z - l.at[1]) < 0.9) top = max(top, t)
    l._top = top
  }
// sports grounds and parks: flat coloured areas
const groundShapes = []
for (const g of town.grounds || []) {
  const color = { pitch: 0x6fae4f, track: 0xc0583a, park: 0x8cc063, stadium: 0x7fb85a }[g.kind] || 0x8cc063
  const shape = new T.Shape(g.points.map(([x, z]) => new T.Vector2(x, -z)))
  const geo = new T.ShapeGeometry(shape)
  geo.rotateX(-PI / 2)
  const mesh = new T.Mesh(geo, new T.MeshLambertMaterial({ color }))
  mesh.userData.flat = g.kind === 'track' ? 0.004 : g.kind === 'pitch' ? 0.005 : 0.002
  mesh.position.y = hillAt(...g.points[0]) + mesh.userData.flat
  mesh.receiveShadow = true
  scene.add(mesh)
  groundShapes.push(g.points)
}
function inGround(x, z) {
  return groundShapes.some((points) => {
    let inside = false
    for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
      const [xi, zi] = points[i],
        [xj, zj] = points[j]
      if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside
    }
    return inside
  })
}
// traffic lights at their OSM nodes: a pole at the kerb with a three-lamp head over the road
const signalPoles = []
{
  // OSM marks a signalled junction with one node, or with one per approach and per carriageway: the nodes
  // within ~50 m are one junction. Each road arm that brings traffic into it gets exactly one pole, on the
  // left kerb (traffic keeps left in Thailand) just short of the crossing, its heads facing that traffic only.
  // (Before, every node got a pole beside it, which put doubles side by side and poles out in the roadway.)
  const busyRoad = (ri) => town.roadClass?.[ri] !== 'minor'
  const clusters = []
  for (const [sx, sz] of town.signals || []) {
    if (!near(sx, sz, streets, 0.6)) continue
    let cl = clusters.find((c) => hypot(c.sx / c.n - sx, c.sz / c.n - sz) < 1.2)
    if (!cl) clusters.push((cl = { sx: 0, sz: 0, n: 0, shift: random() * 16 }))
    cl.sx += sx
    cl.sz += sz
    cl.n++
  }
  const inStreet = (x, z) => near(x, z, streets, 0.02)
  for (const cl of clusters) {
    let cx = cl.sx / cl.n,
      cz = cl.sz / cl.n
    const through = []
    for (const [ri, road] of roads.entries()) if (busyRoad(ri) && road.length > 0.5 && closest(cx, cz, road.parts)[2] < 0.45) through.push(ri)
    if (!through.length) continue
    // the junction itself: where two of the roads cross, nearest the nodes' middle
    let best = null
    for (const ri of through)
      for (const rj of through) {
        if (rj <= ri) continue
        for (const p of roads[ri].parts)
          for (const q of roads[rj].parts) {
            const den = p.c * -q.s - -p.s * q.c
            if (Math.abs(den) < 0.2) continue
            const dx = q.x - p.x,
              dz = q.z - p.z,
              t = (dx * -q.s - dz * q.c) / den,
              u = (dx * -p.s - dz * p.c) / den
            if (t < -0.05 || t > p.l + 0.05 || u < -0.05 || u > q.l + 0.05) continue
            const x = p.x + p.c * t,
              z = p.z - p.s * t,
              d = hypot(x - cx, z - cz)
            if (d < 0.7 && (!best || d < best.d)) best = { x, z, d }
          }
      }
    if (best) [cx, cz] = [best.x, best.z]
    else [cx, cz] = closest(cx, cz, roads[through[0]].parts)
    Object.assign(cl, { x: cx, z: cz })
    // every way traffic can come in
    const arms = []
    for (const ri of through) {
      const road = roads[ri],
        L = road.length,
        n0 = nearest(road, [cx, cz]),
        oneWay = !!town.roadOneway?.[ri]
      if (n0 > 0.3) arms.push({ ri, road, n0, dir: 1, h: road.at(max(0, n0 - 0.25))[2] })
      if (n0 < L - 0.3 && !oneWay) arms.push({ ri, road, n0, dir: -1, h: road.at(min(L, n0 + 0.25))[2] + PI })
    }
    cl.a0 = arms[0]?.h ?? 0
    const placed = []
    for (const arm of arms) {
      const [kerbW, asphalt] = roadW(arm.ri),
        oneWay = !!town.roadOneway?.[arm.ri]
      // stop short of the widest road crossing this one (or of a crosswalk, at a signal mid-street)
      let cross = 0.1
      for (const rj of through) {
        if (rj === arm.ri) continue
        const q = closest(cx, cz, roads[rj].parts)
        const [, , aj] = roads[rj].at(nearest(roads[rj], [q[0], q[1]]))
        if (Math.abs(sin(aj - arm.h)) > 0.5) cross = max(cross, roadW(rj)[0] / 2)
      }
      const L = arm.road.length,
        lx = -sin(arm.h),
        lz = -cos(arm.h)
      let pos = null
      for (let back = cross + 0.07; back < cross + 0.6 && !pos; back += 0.06) {
        const m = clamp(arm.n0 - arm.dir * back, 0, L),
          [x, z] = arm.road.at(m),
          px = x + lx * (kerbW / 2 + 0.035),
          pz = z + lz * (kerbW / 2 + 0.035)
        if (!inStreet(px, pz)) pos = [px, pz]
      }
      if (!pos) continue
      // a second carriageway or the next piece of the same road: one pole per way in
      if (placed.some((q) => Math.abs(sin((q.h - arm.h) / 2)) < 0.26 && hypot(q.x - pos[0], q.z - pos[1]) < 0.5)) continue
      const [x, z] = pos,
        a = arm.h + PI
      const pole = {
        x,
        z,
        a,
        h: arm.h,
        phase: Math.abs(cos(arm.h - cl.a0)) > 0.707 ? 0 : 1,
        cl,
        y: hillAt(x, z),
        // the mast arm reaches out over the lanes coming in (all of them on a one-way road)
        reach: min(0.3, kerbW / 2 + 0.035 - (oneWay ? 0 : asphalt * 0.25)),
        heads: [],
      }
      placed.push(pole)
      signalPoles.push(pole)
      // a Thai signal: a 6.5 m pole with a mast arm and one black three-lamp head on a yellow backboard over
      // the lanes, so a driver sees one light per way in. Drawn about twice real size to read on the board.
      const b = frame(x, z, a, pole.y)
      b(0, 0.085, 0, 0.012, 0.17, 0.012, 0x59616b)
      b(0, 0.165, -pole.reach / 2, 0.007, 0.007, pole.reach, 0x59616b)
      const w = -pole.reach,
        yc = 0.13
      b(-0.002, yc, w, 0.004, 0.074, 0.03, 0xf2c230)
      b(0.006, yc, w, 0.016, 0.062, 0.021, 0x1b1d20)
      b(0, yc + 0.022, w, 0.004, 0.012, 0.006, 0x59616b)
      pole.heads.push([w, yc])
    }
  }
}

// rice fields
for (const f of town.fields || []) {
  const [x, z] = f.at,
    [fw, fd] = f.size,
    a = ((f.yaw || 0) * PI) / 180,
    b = frame(x, z, a)
  rects.push({ x, z, c: cos(a), s: sin(a), hw: fw / 2, hd: fd / 2, ou: 0, ow: 0 })
  b(0, 0.05, 0, fw, 0.1, fd, 0x6e9b45)
  for (let u = -fw / 2 + 0.35; u < fw / 2; u += 0.7) b(u, 0.12, 0, 0.42, 0.06, fd - 0.3, pick([0xa8d05a, 0x9cc74f, 0xb7d866]))
  for (const s of [-1, 1]) b(0, 0.13, (s * fd) / 2, fw, 0.08, 0.18, 0x8b6b45)
}
// cable car to the hilltop Buddha
const cables = []
for (const l of town.landmarks)
  if (l.kind === 'buddha' && l.cable) {
    const a = ((l.yaw || 0) * PI) / 180,
      [x, z] = l.at
    const kk = l._k || 1,
      top = [x + (cos(a) * 2.6 + sin(a) * -2.4) * kk, z + (-sin(a) * 2.6 + cos(a) * -2.4) * kk]
    const base = l.cable
    const yb = hillAt(...base),
      yt = l._y
    const CH = REAL ? 0.3 : 1.6
    const c = { from: [base[0], yb + CH, base[1]], to: [top[0], yt + CH, top[1]] }
    cables.push(c)
    const bb = frame(base[0], base[1], atan2(base[1] - top[1], top[0] - base[0]), yb, REAL ? 0.15 : max(S, 0.6))
    bb(0, 0.7, 0, 1.6, 1.4, 1.4, 0xe9eef2)
    roof(bb, 1.4, 1.8, 1.6, 0.4, 0x2f5d8a)
    const tb = frame(top[0], top[1], 0, yt, REAL ? 0.15 : max(S, 0.6))
    tb(0, 0.8, 0, 1.2, 1.6, 1.2, 0xe9eef2)
    const len = hypot(c.to[0] - c.from[0], c.to[2] - c.from[2]),
      ang = atan2(c.from[2] - c.to[2], c.to[0] - c.from[0])
    const rise = atan2(c.to[1] - c.from[1], len)
    for (const off of [-0.18, 0.18]) {
      const mid = frame((c.from[0] + c.to[0]) / 2, (c.from[2] + c.to[2]) / 2, ang, (c.from[1] + c.to[1]) / 2 + 0.25 * Q)
      mid(0, 0, off * (REAL ? 0.2 : 1), hypot(len, c.to[1] - c.from[1]), 0.03 * Q, 0.03 * Q, 0x30343a, cube, 0, 0, rise)
    }
    for (let i = 1; i < 3; i++) {
      const f = i / 3,
        px = mix(c.from[0], c.to[0], f),
        pz = mix(c.from[2], c.to[2], f),
        py = mix(c.from[1], c.to[1], f) + 0.25 * Q,
        g = hillAt(px, pz)
      frame(px, pz, ang, g)(0, (py - g) / 2, 0, 0.18 * Q, py - g, 0.18 * Q, 0x9aa0a6)
      frame(px, pz, ang, g)(0, py - g, 0, 0.12 * Q, 0.08 * Q, 0.8 * Q, 0x9aa0a6)
    }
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
// compact house for true-scale plans: about ten boxes instead of sixty
function cottage(b, core) {
  const wall = pick(town.walls || [0xffefcc, 0xefbc8c, 0x9ed4bc]),
    tile = pick(town.roofs || [0xbc4224, 0xdc6032, 0x35716a])
  const h = core ? pick([2.2, 2.6, 3.0, 3.4]) : pick([1.5, 1.9, 2.3]),
    w = 1.78 + random() * 0.2
  b(0, h / 2, 0, w, h, 1.7, wall)
  b(0, 0.55, 0.86, 0.6, 1.1, 0.06, core ? 0x5c6b73 : wood)
  for (let y = 1.6; y < h - 0.2; y += 0.8) b(0, y, 0.86, w - 0.5, 0.42, 0.06, 'glass')
  if (core && random() < 0.7) b(0, 1.2, 1.08, w, 0.08, 0.5, pick([0x168677, 0xe56845, 0xe5a138]), cube, 0.26)
  if (core && random() < 0.55) b(0, h + 0.08, 0, w + 0.05, 0.16, 1.75, 0xd9d4ca)
  else roof(b, h, w + 0.2, 1.95, 0.55, tile)
}
function tower(b) {
  const h = 5 + random() * 5,
    w = 2.6 + random() * 1.2,
    d = 2.4 + random() * 0.8
  b(0, h / 2, 0, w, h, d, pick([0xf6f3ec, 0xe8e2d4, 0xdfe7ea, 0xf3dfc4]))
  for (let y = 1.2; y < h - 0.4; y += 0.75) b(0, y, 0, w + 0.04, 0.24, d + 0.04, 'glass')
  b(0, h + 0.12, 0, w * 0.6, 0.24, d * 0.6, 0xb8bcc0)
  b(0, h + 0.4, 0, 0.12, 0.6, 0.12, 0x9aa0a6)
}
let houses = 0
const MAXH = REAL ? 0 : S < 1 ? 9000 : Infinity
const core = (x, z) => hypot(x - CX, z - CZ) < (town.cityRadius || 1e9) * 0.75
function build(x, z, a, r) {
  houses++
  lots.push([x, z, r])
  if (S >= 1) return house(frame(x, z, a))
  cottage(frame(x, z, a, hillAt(x, z) - 0.03, S), core(x, z))
}
for (const [ri, road] of REAL ? [] : roads.entries())
  for (const side of [-1, 1]) {
    const step = S < 1 ? 2.0 * S : 2.88,
      off = S < 1 ? roadW(ri)[0] / 2 + 0.85 * S + 0.06 : 2.79,
      r = S < 1 ? step * 0.48 : 1.38
    for (let n = step * 0.6; n < road.length; n += step) {
      const [x, z, a] = road.at(n, side * off)
      if (houses < MAXH && clear(x, z, r) && random() < 0.94 * min(1, 1.6 * urban(x, z))) {
        build(x, z, a + (side > 0 ? PI : 0), r)
        if (S < 1) lots.push([...road.at(n, side * (off + r)).slice(0, 2), r * 0.9])
      }
    }
  }
const LS = REAL ? 0.14 : FULL ? 0.5 : S < 1 ? 0.7 : 1
for (const [ri, road] of roads.entries())
  for (const side of [-1, 1])
    for (let n = 2.2 * LS; n < road.length - 1; n += 5.6 * LS) {
      if (town.roadClass?.[ri] === 'minor') {
        // lanes and sois: no pole models (too many to draw), only their lamp light at dusk, every ~40 m
        if (REAL && side > 0 && n % (2 * 5.6 * LS) < 5.6 * LS) {
          const [x, z] = road.at(n, roadW(ri)[0] / 2 - 0.02)
          if (!built(x, z, 0.0)) lampGlows.push(x, hillAt(x, z) + 1.3 * LS, z)
        }
        continue
      }
      // at true scale the poles stand on the pavement edge, inside the kerb strip, so shophouse fronts do not hide them
      const m = n + (side > 0 ? 2.8 * LS : 0),
        deck = deckOf.get(ri),
        [x, z, a] = road.at(m, side * (roadW(ri)[0] / 2 + (REAL ? -0.03 : 0.22 * LS)))
      if (deck && deck.up(m) > 0.01 && m > deck.n0 && m < deck.n1) {
        if (side > 0 && deck.pair !== undefined) continue
        // on a bridge they stand on the parapet
        const [px, pz] = road.at(m, side > 0 ? deck.right(m) + 0.004 : -deck.left(m) - 0.004),
          y = roadY(px, pz) + deck.up(m) + 0.15 * LV
        lampGlows.push(px, y + 1.42 * LS, pz)
        const b = frame(px, pz, a, y, LS)
        b(0, 0.75, 0, 0.06, 1.5, 0.06, 0x3a4550)
        b(0, 1.48, -side * 0.18, 0.06, 0.05, 0.4, 0x3a4550)
        b(0, 1.42, -side * 0.34, 0.2, 0.1, 0.16, 'lamp')
        continue
      }
      if (lift[ri](m) > 0.05 || deckAt(x, z)) continue
      if (
        Math.abs(x) > W / 2 - 0.4 ||
        Math.abs(z) > D / 2 - 0.4 ||
        near(x, z, water, 0.15) ||
        near(x, z, tracks, 0.5) ||
        (REAL ? nearOther(x, z, ri, 0.07) : near(x, z, streets, 0.07)) ||
        !rects.every(({ x: cx, z: cz, c, s, hw, hd, ow }) => {
          const u = c * (x - cx) - s * (z - cz),
            w = s * (x - cx) + c * (z - cz) - ow
          return Math.abs(u) > hw + 0.2 || Math.abs(w) > hd + 0.2
        })
      )
        continue
      if (REAL && built(x, z, 0.0)) continue
      lots.push([x, z, 0.2 * LS])
      lampGlows.push(x, hillAt(x, z) + 1.42 * LS, z)
      const b = frame(x, z, a, hillAt(x, z), LS)
      b(0, 0.75, 0, 0.06, 1.5, 0.06, 0x3a4550)
      b(0, 1.48, -side * 0.18, 0.06, 0.05, 0.4, 0x3a4550)
      b(0, 1.42, -side * 0.34, 0.2, 0.1, 0.16, 'lamp')
    }
function urban(x, z) {
  const R = town.cityRadius
  if (!R) return 1
  const d = hypot(x - CX, z - CZ)
  return d < R ? 1 : max(0.06, 1 - (d - R) / (S < 1 ? 40 : 28))
}
// a few hotel and condo towers rise from the dense core
if (S < 1 && !REAL)
  for (let i = 0, made = 0; i < 4000 && made < 14; i++) {
    const x = CX + (random() - 0.5) * (town.cityRadius || 30) * 1.4,
      z = CZ + (random() - 0.5) * (town.cityRadius || 30) * 1.4
    const r = 1.75 * S
    if (!core(x, z) || !clear(x, z, r)) continue
    made++
    lots.push([x, z, r])
    tower(frame(x, z, facing(x, z, streets), hillAt(x, z), S))
  }
for (let i = 0; i < (W * D * 0.32) / S; i++) {
  const x = (random() - 0.5) * W,
    z = (random() - 0.5) * D,
    r = 1.49 * S
  if (houses < MAXH && random() < urban(x, z) && clear(x, z, r)) build(x, z, pick([0, PI, PI / 2, -PI / 2]) + 0.25 * random(), r)
}
// downtown blocks are packed with shophouses
if (S < 1)
  for (let i = 0; i < 30000 && houses < MAXH; i++) {
    const R0 = town.cityRadius || 30,
      x = CX + (random() - 0.5) * R0 * 2.2,
      z = CZ + (random() - 0.5) * R0 * 2.2,
      r = 0.92 * S
    if (random() < urban(x, z) ** 2 && clear(x, z, r)) build(x, z, facing(x, z, streets), r)
  }
let trees = 0
const TS = REAL ? 0.15 : S
for (let i = 0; i < W * D * (REAL ? 3 : 1.13) && trees < (REAL ? 22000 : S < 1 ? 9000 : Infinity); i++) {
  const x = (random() - 0.5) * W,
    z = (random() - 0.5) * D,
    r = (random() * 0.86 + 0.53) * TS
  if (REAL && (built(x, z, r * 0.5) || inGround(x, z) || (hillAt(x, z) < 0.3 && random() < 0.55))) continue
  if (!clear(x, z, r * 0.76, true) || (hillAt(x, z) > 0.4 && random() < (S < 1 ? 0.2 : 0.55))) continue
  trees++
  const b = frame(x, z, 0, hillAt(x, z)),
    h = r * (1.5 + random() * 0.89)
  lots.push([x, z, r * 0.76])
  b(0, h * 0.48, 0, 0.22 * TS, h, 0.22 * TS, wood)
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
flushRibbons()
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
window.tinyTownStats = { houses, trees, signals: signalPoles.length, instances: [...batches.values()].reduce((n, l) => n + l.length, 0), meshes: batches.size }
batches.clear()
