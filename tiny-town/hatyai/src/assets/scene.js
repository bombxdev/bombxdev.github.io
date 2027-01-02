const $ = (selector) => document.querySelector(selector)
document.title = $('h1').textContent = town.title
$('small').textContent = town.subtitle
$('footer').textContent = town.credit
// (the bar of buttons stays above the credits, however many lines they take: style.css)
new ResizeObserver(([e]) => document.documentElement.style.setProperty('--foot', Math.ceil(e.target.offsetHeight) + 'px')).observe($('footer'))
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
  // (when the browser has taken the graphics memory back and given it again, three.js makes itself a new one of these)
  const ours = () => {
    const { shadowMap } = renderer,
      { render } = shadowMap
    shadowMap.render = function (...a) {
      // (the drive has shadows of its own, shades.js)
      if (street) return mirrors.busy ? undefined : shades.draw((sheets, things) => render.call(this, sheets, things, a[2]))
      drawing = true
      render.apply(this, a)
      drawing = false
    }
  }
  ours()
  renderer.domElement.addEventListener('webglcontextrestored', ours)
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
  trunk = new T.BoxGeometry(), // (of a tree: rounder for the driver, see pack.js)
  hedge = new T.BoxGeometry(),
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
// the posts of the lamps: on one side of a street they are the concrete poles of the power line (frontage.js)
const lampSpots = [],
  lampHeads = [] // where the light itself hangs: [x, y, z, the ground under it, number of its road]
// poles and trunks, for whoever runs into them: { x, z, r: how thick, y: the height of the foot } (see world.js)
const stakes = [],
  // palms that stand at a place of their own: [x, z, size] (planted for the drive: planting.js)
  palmSpots = []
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
  const top = new T.Mesh(cube, town.realScale ? groundMaterial({ color: 0x9eb66b }) : detail(new T.MeshLambertMaterial({ color: 0x9eb66b, flatShading: true }), 0.22))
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
  // for what drives along beside the middle of the route: the same, but without a jump where the route bends. The lines on
  // either side of a bend meet on the line that halves its angle, so it takes a little longer on the outside than inside
  parts.forEach((p, i) => {
    const bend = (q, r) => (q && r ? Math.tan(clamp(atan2(sin(r.a - q.a), cos(r.a - q.a)), -2.2, 2.2) / 2) : 0)
    p.t0 = bend(parts[i - 1], p)
    p.t1 = bend(p, parts[i + 1])
  })
  function ride(n, offset, out) {
    while (last > 0 && parts[last - 1].end >= n) last--
    while (last < parts.length - 1 && parts[last].end < n) last++
    const p = parts[last],
      w = min(0.3, p.l / 2)
    let u = n - p.start,
      a = p.a
    if (p.t0 && u < w) {
      const f = 1 - u / w
      if (u < 0.08) a -= Math.atan(p.t0) * (1 - u / 0.08)
      u -= clamp(offset * p.t0, -0.8 * w, 0.8 * w) * f
    } else if (p.t1 && p.l - u < w) {
      const e = p.l - u
      if (e < 0.08) a += Math.atan(p.t1) * (1 - e / 0.08)
      u += clamp(offset * p.t1, -0.8 * w, 0.8 * w) * (1 - e / w)
    }
    out[0] = p.x + u * p.c + p.s * offset
    out[1] = p.z - u * p.s + p.c * offset
    out[2] = a
    return out
  }
  return { length, parts, at, ride }
}
// S < 1 means a true-scale plan: small houses, narrow roads, thin canals
const S = town.detail ?? 1,
  REAL = !!town.realScale,
  RS = REAL ? 0.2 : S < 1 ? 0.62 : 1,
  // ground-layer heights (roads, water) and small street furniture shrink on a true-scale plan: the asphalt lies
  // 12 cm above the grass
  LV = REAL ? 0.02 : 1,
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
rivers.forEach((r, i) => r.parts.forEach((p) => ((p.hw = riverW(i)[0] / 2), (p.wi = i))))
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
// streets that go down under the railway, and the railway on its banks and bridges (underpass.js). Half widths: of the top of
// a bank, of the broken stone on it, of a bridge; and how thick a bridge is
const TRACK = { top: 0.115, bed: 0.1, deck: 0.128, thick: 0.022 },
  dips = (town.underpasses || []).map(dipFrom),
  mounds = (town.railway || []).map(moundFrom)
// terrain: real elevation grid (metres) when the plan has one, otherwise drawn hills
const hills = town.hills || []
const TR = town.terrain
const terrainY = TR
  ? TR.metres.map((m) => max(0, m - TR.base) / TR.metresPerUnit)
  : null
// (on a real terrain exactly what is drawn: the triangles of its mesh, or the board where that dips under it)
function hillAt(x, z) {
  if (TR) return max(0, meshAt(x, z))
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
  const mesh = new T.Mesh(geo, REAL ? groundMaterial({ vertexColors: true }) : detail(new T.MeshLambertMaterial({ vertexColors: true, flatShading: true }), 0.22))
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
// on the asphalt of the street itself: where it bends sharply, or comes back beside itself
function inOwnLane(x, z, ri) {
  const list = gridOf(streets).get(cellKey(Math.floor(x / CELL), Math.floor(z / CELL))) || [],
    e = roadW(ri)[1] / 2 + 0.004
  return list.some((p) => {
    if (p.ri !== ri) return false
    const dx = x - p.x,
      dz = z - p.z,
      u = clamp(dx * p.c - dz * p.s, 0, p.l)
    return (dx - p.c * u) ** 2 + (dz + p.s * u) ** 2 < e * e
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
// the terrain mesh's own height (same triangles as the PlaneGeometry)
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
// one layer of a road or canal. o.right: the half width on the right of the way's direction, a number or a function of
// the distance along it (a divided carriageway keeps its kerb on the left, the outer side for left-hand traffic, so the
// median between the two carriageways stays open); o.kind, o.half, o.gap, o.stops: what surface.js draws its lines
// from; o.from: how far along the whole road this piece begins
function ribbon(route, width, height, color, o = {}) {
  const parts = route.parts,
    L = route.length,
    left = width / 2,
    right = typeof o.right === 'function' ? o.right : () => o.right ?? width / 2,
    { kind = KIND.plain, half = 0, gap = () => 9, stops = [], from = 0 } = o
  if (!parts.length) return
  // the points along the middle: every bend, one every unit, and where the lines change
  const kept = [{ n: 0 }]
  for (const p of parts) for (let k = 1, n = max(1, Math.round(p.l)); k <= n; k++) kept.push({ n: k === n ? p.end : p.start + (p.l * k) / n })
  for (const { n, mark } of stops) if (n - from > 0.001 && n - from < L - 0.001) kept.push({ n: n - from, mark, stop: true })
  kept.sort((p, q) => p.n - q.n || (p.stop ? 1 : 0) - (q.stop ? 1 : 0))
  // (stops come in pairs where the marking changes: the first still belongs to the stretch before it)
  let mark = stops.mark ?? 0
  const pts = []
  for (const q of kept) {
    if (q.mark !== undefined) mark = q.mark
    const [x, z] = route.at(q.n)
    pts.push({ x, z, n: q.n, mark })
  }
  const closed = hypot(pts[0].x - pts.at(-1).x, pts[0].z - pts.at(-1).z) < 1e-3 && pts.length > 2
  const nrm = []
  for (let i = 1; i < pts.length; i++) {
    const dx = pts[i].x - pts[i - 1].x,
      dz = pts[i].z - pts[i - 1].z,
      l = hypot(dx, dz)
    nrm.push(l > 1e-6 ? [-dz / l, dx / l] : null)
  }
  // (two points at one place take the direction of their neighbours)
  for (let i = 0; i < nrm.length; i++) nrm[i] ??= nrm[i - 1] ?? nrm.find(Boolean)
  if (!ribbonLayers.has(height)) ribbonLayers.set(height, { pos: [], col: [], rd: [], fans: [], idx: [] })
  const layer = ribbonLayers.get(height),
    { pos, col, rd } = layer,
    c = new T.Color(color),
    flat = [], // the corners before they are laid on the ground: [x, z, across, along, near, what]
    fans = [],
    strips = []
  const put = (...v) => {
    v[5] += half
    return flat.push(v) - 1
  }
  // a round end or join: a circle that spans both edges, without lines on it
  // (of a canal: how far from the middle, so that its wall goes round the bend; the ends are open)
  const canal = kind === KIND.water
  const fan = (x, z, rr, n, open) => {
    const N = rr < 0.13 ? 10 : 16,
      what = canal && open ? kind + KIND.zebra : kind,
      far = canal ? gap(n) : 9,
      c0 = put(x, z, canal ? 0 : 9, canal ? n : 0, far, what)
    for (let t = 0; t <= N; t++) {
      const an = (t / N) * 2 * PI
      put(x + cos(an) * rr, z + sin(an) * rr, canal ? rr : 9, canal ? n : 0, far, what)
      if (t) fans.push(c0, c0 + t + 1, c0 + t)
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
      k = 1 / max(0.9, d),
      { x, z, n, mark } = pts[i],
      r = right(n + from),
      far = gap(n + from)
    if (d < 0.985) joins.push(i)
    // (a carriageway that is cut short by its twin still counts from edge to edge, see surface.js)
    for (const sd of [-1, 1]) {
      const h = sd > 0 ? r : left
      put(x + sd * mx * k * h, z + sd * mz * k * h, sd > 0 && r < half && !canal ? half : sd * h, n + from, far, kind + mark)
    }
    if (i) strips.push(i * 2 - 2, i * 2, i * 2 - 1, i * 2 - 1, i * 2, i * 2 + 1)
  }
  // round joins at bends, and round ends so a road meets the road it joins without a square notch
  const round = (i) => {
    const m = nrm[Math.min(i, nrm.length - 1)],
      r = right(pts[i].n + from),
      shift = (r - left) / 2
    fan(pts[i].x + m[0] * shift, pts[i].z + m[1] * shift, (left + r) / 2, pts[i].n + from, pts[i].mark || i === 0 || i === pts.length - 1)
  }
  for (const i of joins) if (i > 0 && i < pts.length - 1) round(i)
  if (!closed) for (const i of [0, pts.length - 1]) round(i)
  // and all of it down on the ground, corners that belong together only once
  const seen = new Map(),
    corner = (v, y) => {
      if (v.id !== undefined) return v.id
      // (the ones made by a cut come up once for each side of it)
      const key = v.cut && `${Math.round(v[0] * 1e5)},${Math.round(v[1] * 1e5)},${Math.round(v[2] * 1e4)},${Math.round(v[3] * 1e3)},${v[5]}`
      v.id = key ? seen.get(key) : undefined
      if (v.id !== undefined) return v.id
      v.id = pos.length / 3
      if (key) seen.set(key, v.id)
      pos.push(v[0], y + height, v[1])
      col.push(c.r, c.g, c.b)
      rd.push(v[2], v[3], v[4], v[5])
      return v.id
    }
  for (const [list, out] of [[fans, layer.fans], [strips, layer.idx]])
    for (let i = 0; i < list.length; i += 3)
      drape([flat[list[i]], flat[list[i + 1]], flat[list[i + 2]]], (poly, level) => {
        const id = poly.map((v) => corner(v, level(v)))
        for (let k = 2; k < id.length; k++) if (id[0] !== id[k - 1] && id[k - 1] !== id[k] && id[k] !== id[0]) out.push(id[0], id[k - 1], id[k])
      })
}
// the part of a flat piece (corners [x, z, whatever else, which is carried along]) where f is not below 0
function cutPiece(list, f) {
  const part = []
  for (let k = 0; k < list.length; k++) {
    const v = list[k],
      w = list[(k + 1) % list.length],
      fv = f(v),
      fw = f(w)
    if (fv >= 0) part.push(v)
    if ((fv > 0 && fw < 0) || (fv < 0 && fw > 0)) {
      const t = fv / (fv - fw),
        m = v.map((q, n) => q + (w[n] - q) * t)
      m.cut = true
      part.push(m)
    }
  }
  return part
}
// lays such a piece on the terrain: cut along the edges of the triangles it covers, so that it lies on each of them
// exactly. out(corners, the height of one). Where a street goes down under the railway there is nothing to lie on
function drape(poly, out) {
  for (const part of besideDips(poly)) layDown(part, out)
}
function layDown(poly, out) {
  const FLAT = () => 0
  if (!TR) return out(poly, FLAT)
  const X = (v) => (v[0] + W / 2) / TR.step,
    Z = (v) => (v[1] + D / 2) / TR.step,
    span = (f, most) => {
      let a = Infinity,
        b = -Infinity
      for (const v of poly) [a, b] = [min(a, f(v)), max(b, f(v))]
      return [clamp(Math.floor(a + 1e-6), 0, most), clamp(Math.ceil(b - 1e-6) - 1, 0, most)]
    },
    [i0, i1] = span(X, TR.cols - 2),
    [j0, j1] = span(Z, TR.rows - 2),
    up = (i, j) => {
      const y = terrainY[j * TR.cols + i]
      return y > 0.02 ? y : -0.05
    }
  let hilly = false
  for (let j = j0; j <= j1 + 1 && !hilly; j++) for (let i = i0; i <= i1 + 1 && !hilly; i++) hilly = up(i, j) > 0
  if (!hilly) return out(poly, FLAT)
  const cut = cutPiece,
    lay = (list, level) => list.length > 2 && out(list, level)
  for (let i = i0; i <= i1; i++) {
    let column = i > i0 ? cut(poly, (v) => X(v) - i) : poly
    if (i < i1) column = cut(column, (v) => i + 1 - X(v))
    for (let j = j0; j <= j1; j++) {
      let cell = j > j0 ? cut(column, (v) => Z(v) - j) : column
      if (j < j1) cell = cut(cell, (v) => j + 1 - Z(v))
      if (cell.length < 3) continue
      const A = up(i, j),
        B = up(i, j + 1),
        C = up(i + 1, j + 1),
        E = up(i + 1, j)
      if (max(A, B, C, E) <= 0) {
        lay(cell, FLAT)
        continue
      }
      for (const [far, a, b, c, level] of [
        [(v) => i + j + 1 - X(v) - Z(v), A, B, E, (v) => A + (X(v) - i) * (E - A) + (Z(v) - j) * (B - A)],
        [(v) => X(v) + Z(v) - i - j - 1, C, B, E, (v) => C + (i + 1 - X(v)) * (B - C) + (j + 1 - Z(v)) * (E - C)],
      ]) {
        const half = cut(cell, far)
        if (half.length < 3) continue
        if (min(a, b, c) >= 0) lay(half, level)
        else if (max(a, b, c) <= 0) lay(half, FLAT)
        else {
          // the foot of a hill, where the board comes out from under it
          lay(cut(half, level), level)
          lay(cut(half, (v) => -level(v)), FLAT)
        }
      }
    }
  }
}
// what a road lies on at a point (for markings, and for whatever drives and walks there)
const roadY = hillAt
// and how something that stands there, heading h, tilts with the ground: [along, across] (as rotation.z and .x)
function tiltAt(x, z, h, half = 0.05) {
  if (!TR) return [0, 0]
  const c = cos(h),
    s = sin(h),
    rise = (dx, dz) => hillAt(x + dx, z + dz) - hillAt(x - dx, z - dz)
  return [atan2(rise(c * half, -s * half), 2 * half), -atan2(rise(s * 0.02, c * 0.02), 0.04)]
}
function flushRibbons() {
  const heights = [...ribbonLayers.keys()].sort((p, q) => p - q)
  heights.forEach((h, k) => {
    const { pos, col, rd, fans, idx } = ribbonLayers.get(h)
    if (!idx.length) return
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
    geo.setAttribute('color', new T.Float32BufferAttribute(col, 3))
    geo.setAttribute('rd', new T.Float32BufferAttribute(rd, 4))
    // the round joins first, so that the lines of a road run on over them
    geo.setIndex(new T.BufferAttribute(Uint32Array.from([fans, idx].flat()), 1))
    geo.computeVertexNormals()
    // drawn after the ground and buildings, without writing depth: still hidden behind anything that stands
    // in front of it, while a higher layer always covers a lower one
    const mesh = new T.Mesh(geo, surfaceMaterial({ depthWrite: false }))
    mesh.renderOrder = 1 + k
    mesh.receiveShadow = true
    mesh.userData.flat = h
    scene.add(mesh)
  })
  ribbonLayers.clear()
}
function strip(route, width, height, color, o) {
  if (REAL) return ribbon(route, width, height, color, o)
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
for (const p of ponds) {
  const [x, z] = p.at
  frame(x, z)(0, 0.045 / 2, 0, p.r[0] * 2 + 0.7, 0.045, p.r[1] * 2 + 0.7, 0xdcb07c, disc)
  frame(x, z)(0, 0.065 / 2, 0, p.r[0] * 2 + 0.35, 0.065, p.r[1] * 2 + 0.35, 0x50bcac, disc)
  frame(x, z)(0, 0.083 / 2, 0, p.r[0] * 2, 0.083, p.r[1] * 2, 0x129b99, disc)
}
// lakes, ponds, reservoirs and rivers whose banks are mapped, as areas (holes: the islands in them)
const poolMaterial = REAL ? surfaceMaterial() : new T.MeshLambertMaterial({ color: 0x129b99 })
const pools = (town.waterAreas || []).map(({ name = '', points, holes = [] }) => {
  const ys = points.map(([x, z]) => hillAt(x, z))
  const y = min(...ys) + 0.08 * LV
  const outline = (pts) => pts.map(([x, z]) => new T.Vector2(x, -z)),
    shape = new T.Shape(outline(points))
  shape.holes = holes.map((h) => new T.Path(outline(h)))
  const geo = new T.ShapeGeometry(shape)
  geo.rotateX(-PI / 2)
  if (REAL) {
    const n = geo.attributes.position.count,
      { r, g, b } = new T.Color(TONE.water)
    geo.setAttribute('color', new T.Float32BufferAttribute(Array.from({ length: n }, () => [r, g, b]).flat(), 3))
    geo.setAttribute('rd', new T.Float32BufferAttribute(Array.from({ length: n }, () => [0, 0, 9, KIND.water]).flat(), 4))
  }
  const mesh = new T.Mesh(geo, poolMaterial)
  mesh.position.y = y
  mesh.receiveShadow = true
  mesh.userData.flat = 0.08 * LV
  scene.add(mesh)
  const edges = [points, ...holes].map((ring) => {
    const edge = path([...ring, ring[0]])
    edge.parts.forEach((p) => (p.hw = 0.1))
    strip(edge, REAL ? 0.1 : 0.22, 0.06 * LV, REAL ? TONE.bank : 0xdcb07c)
    return edge
  })
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity
  for (const [x, z] of points) [x0, x1, z0, z1] = [min(x0, x), max(x1, x), min(z0, z), max(z1, z)]
  return { name, points, holes, rings: [points, ...holes], edges, y, box: [x0, x1, z0, z1] }
})
water.push(...pools.flatMap((p) => p.edges.flatMap((e) => e.parts)))
// The canals of the town have walls (คลองเตย was rendered with cement against erosion), the streams outside it earth banks
const walled = (ri) => /คลองเตย|สามสิบเมตร|คลอง ร\.|Ror/.test(town.riverNames?.[ri] || '')
// where another water flows in, or a pond begins, there is no wall: the stretches [from, to] of a canal
function openings(ri) {
  const river = rivers[ri],
    half = riverW(ri)[1] / 2,
    list = []
  let from = null
  for (let n = 0; ; n = min(river.length, n + 0.06)) {
    const [x, z, a] = river.at(n),
      open =
        inPool(x, z) ||
        (gridOf(water).get(cellKey(Math.floor(x / CELL), Math.floor(z / CELL))) || []).some((p) => {
          if (p.wi === ri || Math.abs(sin(p.a - a)) < 0.5) return false
          const dx = x - p.x,
            dz = z - p.z,
            u = clamp(dx * p.c - dz * p.s, 0, p.l),
            e = half + p.hw
          return (dx - p.c * u) ** 2 + (dz + p.s * u) ** 2 < e * e
        })
    if (open) from ??= n
    if (from !== null && (!open || n >= river.length)) {
      list.push([from, n])
      from = null
    }
    if (n >= river.length) return list
  }
}
for (const [ri, river] of rivers.entries()) {
  const [w0, w1, w2] = riverW(ri),
    stone = walled(ri),
    look = { kind: KIND.water, half: w1 / 2, gap: () => (stone ? 1 : 2), stops: [] }
  for (const [a, b] of REAL ? openings(ri) : []) {
    if (a > 0) look.stops.push({ n: a })
    else look.stops.mark = KIND.zebra
    look.stops.push({ n: a, mark: KIND.zebra }, { n: b }, { n: b, mark: 0 })
  }
  strip(river, w0, 0.045 * LV, REAL ? (stone ? TONE.coping : TONE.bank) : 0xdcb07c)
  strip(river, w1, 0.065 * LV, REAL ? TONE.shallow : 0x50bcac, look)
  strip(river, w2, 0.083 * LV, REAL ? TONE.water : 0x129b99, look)
  for (let i = 0; !REAL && i < river.length * w2 * 0.8; i++) {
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
function inPool(x, z, pad = 0, list = pools) {
  return list.some(({ rings, box }) => {
    if (x < box[0] - pad || x > box[1] + pad || z < box[2] - pad || z > box[3] + pad) return false
    let inside = false
    for (const points of rings)
      for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
        const [xi, zi] = points[i],
          [xj, zj] = points[j]
        if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside
      }
    return inside
  })
}
// ---- waters that are really deep ----
// On the map a water is a flat picture. For whoever drives, walks, rides a boat or swims, the ones on level ground are dug
// out (water.js): their surface lies at LEVEL, below the street, and their bottom at BED. Those on the slopes stay flat.
// `dug` knows where: the pieces of the canals (r: half the width of the opening) and the outlines of river and ponds
const dug = { parts: [], pools: [], reaches: [], cells: new Map() }
// a stretch of a route as a route of its own
const stretchOf = (route, from, to) =>
  path([route.at(from), ...route.parts.filter((p) => p.start > from + 0.01 && p.start < to - 0.01).map((p) => [p.x, p.z]), route.at(to)].map(([x, z]) => [x, z]))
if (REAL) {
  const level = (x, z) => meshAt(clamp(x, -W / 2, W / 2), clamp(z, -D / 2, D / 2)) <= 0
  for (const [ri, river] of rivers.entries()) {
    const [w0, w1] = riverW(ri),
      stone = walled(ri),
      r = (stone ? w1 : w0) / 2,
      flat = (n) => [-r - 0.1, 0, r + 0.1].every((off) => level(...river.at(n, off))),
      // (a canal that a street was laid over for good is a pipe: no water to be seen)
      roofed = (n) => {
        const [x, z] = river.at(n)
        return nearStreet(x, z, 0)
      }
    const runs = (ok, least) => {
      const list = []
      let from = null
      for (let n = 0; ; n = min(river.length, n + 0.1)) {
        if (ok(n)) from ??= n
        if (from !== null && (!ok(n) || n >= river.length)) {
          if (n - from > least) list.push([from, n])
          from = null
        }
        if (n >= river.length) return list
      }
    }
    const pipes = runs(roofed, 2.6)
    for (const [a, b] of runs((n) => flat(n) && !pipes.some(([p, q]) => n > p + 0.3 && n < q - 0.3), 0.8)) {
      const reach = { ri, from: a, to: b, r, stone }
      dug.reaches.push(reach)
      for (const p of stretchOf(river, a, b).parts) dug.parts.push({ x: p.x, z: p.z, c: p.c, s: p.s, l: p.l, a: p.a, hw: r, r, stone, wi: ri, reach })
    }
  }
  for (const p of pools) if (p.points.every(([x, z]) => level(x, z))) dug.pools.push(Object.assign(p, { deep: true, stone: /คลอง ร\./.test(p.name), r: 0.05 }))
  // what is near each square of 1 x 1
  const cell = (i, j) => {
    const k = cellKey(i, j)
    if (!dug.cells.has(k)) dug.cells.set(k, { parts: [], pools: [] })
    return dug.cells.get(k)
  }
  const EDGE = 0.8
  for (const p of dug.parts) {
    const x1 = p.x + p.l * p.c,
      z1 = p.z - p.l * p.s,
      e = p.r + EDGE
    for (let i = Math.floor(min(p.x, x1) - e); i <= Math.floor(max(p.x, x1) + e); i++)
      for (let j = Math.floor(min(p.z, z1) - e); j <= Math.floor(max(p.z, z1) + e); j++) cell(i, j).parts.push(p)
  }
  for (const pool of dug.pools) {
    const near = new Map()
    for (const ring of pool.rings)
      ring.forEach(([ax, az], q) => {
        const [bx, bz] = ring[(q + 1) % ring.length],
          // (no bank along the edge of the board: the river goes on there)
          rim = (Math.abs(ax) > W / 2 - 0.02 && ax === bx) || (Math.abs(az) > D / 2 - 0.02 && az === bz)
        for (let i = Math.floor(min(ax, bx) - EDGE); i <= Math.floor(max(ax, bx) + EDGE); i++)
          for (let j = Math.floor(min(az, bz) - EDGE); j <= Math.floor(max(az, bz) + EDGE); j++) {
            const k = cellKey(i, j)
            if (!near.has(k)) near.set(k, [])
            near.get(k).push([ax, az, bx, bz, rim])
          }
      })
    const [x0, x1, z0, z1] = pool.box
    for (let i = Math.floor(x0 - EDGE); i <= Math.floor(x1 + EDGE); i++)
      for (let j = Math.floor(z0 - EDGE); j <= Math.floor(z1 + EDGE); j++) {
        // (whether a point lies in the water is told from this one: how many banks there are in between)
        const rx = i + 0.41373,
          rz = j + 0.57319,
          edges = near.get(cellKey(i, j)) || []
        let inside = false
        for (const ring of pool.rings) if (insidePoly(ring, rx, rz)) inside = !inside
        if (edges.length || inside) cell(i, j).pools.push({ pool, edges, rx, rz, inside })
      }
  }
}
// how far it is from a point to the shore of the nearest dug-out water: below 0 over the water (9: there is none).
// `shore` then tells which water that is
let shore = null
function shoreAt(x, z) {
  const near = dug.cells.get(cellKey(Math.floor(x), Math.floor(z)))
  let d = 9
  shore = null
  if (!near) return d
  for (const p of near.parts) {
    const dx = x - p.x,
      dz = z - p.z,
      u = clamp(dx * p.c - dz * p.s, 0, p.l),
      e = hypot(dx - p.c * u, dz + p.s * u) - p.r
    if (e < d) {
      d = e
      shore = p
    }
  }
  for (const { pool, edges, rx, rz, inside } of near.pools) {
    let far = 0.64,
      within = inside
    for (const [ax, az, bx, bz, rim] of edges) {
      const ex = bx - ax,
        ez = bz - az,
        dx = x - ax,
        dz = z - az,
        u = clamp((dx * ex + dz * ez) / (ex * ex + ez * ez), 0, 1)
      if (!rim) far = min(far, (dx - ex * u) ** 2 + (dz - ez * u) ** 2)
      // does the way from the known point cross this piece of the bank?
      const s0 = (rx - ax) * ez - (rz - az) * ex > 0,
        s1 = dx * ez - dz * ex > 0
      if (s0 !== s1) {
        const mx = x - rx,
          mz = z - rz
        if ((ax - rx) * mz - (az - rz) * mx > 0 !== (bx - rx) * mz - (bz - rz) * mx > 0) within = !within
      }
    }
    const e = (within ? -1 : 1) * Math.sqrt(far) - pool.r
    if (e < d) {
      d = e
      shore = pool
    }
  }
  return d
}
// the stretches [from, to] of a route that lie over dug-out water. left, right: how far it reaches to either side at n
function overDug(route, left, right = left) {
  const list = []
  let from = null
  for (let n = 0; ; n = min(route.length, n + 0.05)) {
    const [x, z] = route.at(n),
      over =
        dug.cells.has(cellKey(Math.floor(x), Math.floor(z))) &&
        [-1, -0.5, 0, 0.5, 1].some((k) => {
          const [u, v] = route.at(n, k < 0 ? k * left(n) : k * right(n))
          return shoreAt(u, v) < 0.03
        })
    if (over) from ??= n
    if (from !== null && (!over || n >= route.length)) {
      list.push([max(0, from - 0.05), min(route.length, n + 0.05)])
      from = null
    }
    if (n >= route.length) return list
  }
}
// the shape of a bank: how high the ground lies at the distance d from the shore. A wall goes straight down
const SLOPE = [[0, 0], [0.018, -0.008], [0.05, -0.044], [0.066, -0.063], [0.1, -0.1], [0.15, BED]]
function bankAt(d, stone) {
  if (d >= 0) return 0
  if (stone) return BED
  for (let i = 1; i < SLOPE.length; i++)
    if (-d < SLOPE[i][0]) {
      const [a, y0] = SLOPE[i - 1],
        [b, y1] = SLOPE[i]
      return mix(y0, y1, (-d - a) / (b - a))
    }
  return BED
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
  return [stretchOf(road, 0, a), Object.assign(stretchOf(road, b, road.length), { from: b })]
}
// how far it is from the middle of one carriageway of a divided road to the middle of the other, along the way
const between = roads.map((road, ri) => {
  if (!REAL || town.roadOneway?.[ri] !== 2) return null
  return table(0, road.length, 0.25, (n) => {
    const [x, z, a] = road.at(n)
    let gap = 9
    for (const p of gridOf(streets).get(cellKey(Math.floor(x / CELL), Math.floor(z / CELL))) || []) {
      if (p.ri === ri || town.roadOneway[p.ri] !== 2 || cos(p.a - a) > -0.5) continue
      const dx = p.x - x,
        dz = p.z - z,
        u = clamp(-(dx * p.c - dz * p.s), 0, p.l),
        ex = dx + p.c * u,
        ez = dz - p.s * u
      if (ex * sin(a) + ez * cos(a) > 0) gap = min(gap, hypot(ex, ez))
    }
    return gap
  })
})
// the lanes of a one-way road, or the two sides of a street: the middle of the lane on the left (side -1) or
// the right (+1), as a distance to the right of the road's own middle. The two carriageways of a divided road
// are drawn wider than life: where they run close together the lanes move over, so that oncoming cars do not
// brush each other; on a bridge the lanes follow the narrower deck
const laneOf = roads.map((road, ri) => {
  const w = roadW(ri)[1] / 4,
    sp = deckOf.get(ri),
    apart = between[ri]
  if (!sp && !apart) return (side) => side * w
  const right = apart ? (n) => clamp(apart(n) / 2 - 0.044, 0.018, w) : () => w
  const at = (side, n) => {
    const r = right(n)
    return side > 0 ? r : max(min(-w, r - 0.09), 0.04 - 2 * w)
  }
  if (!sp) return at
  return (side, n) => (n <= sp.n0 || n >= sp.n1 ? at(side, n) : clamp(at(side, n), 0.044 - sp.left(n), sp.right(n) - 0.044))
})
// the stretches of the busier roads that lie inside a crossing, and how far any place on them is from the next one
// (a crossing for people between two of them stands in the list as well, with its ends the wrong way round: there the
// distance never gets to 0, so that its stripes lie right across it)
const mouths = REAL ? findMouths() : roads.map(() => [])
const gapAt = (ri, n) => {
  let far = 9
  for (const [a, b] of mouths[ri]) far = min(far, a > b ? max(a - n, n - b) : n < a ? a - n : n > b ? n - b : -min(n - a, b - n))
  return far
}
// where a divided road crosses dug-out water close beside its twin: the stretches where the deck reaches to the middle
const medianOver = (ri) => overDug(roads[ri], () => roadW(ri)[0] / 2, (n) => min(between[ri](n), 0.9) / 2).filter(([a, b]) => between[ri]((a + b) / 2) < 0.9)
// what the surface of a road is drawn from (see ribbon)
const surfaceOf = roads.map((road, ri) => {
  if (!REAL) return {}
  const [, asphalt] = roadW(ri),
    minor = (town.roadClass?.[ri] || 'major') === 'minor',
    way = town.roadOneway?.[ri],
    kind = minor ? ((ri * 7919) % 100 < 62 || town.bazaar?.walk?.includes(ri) ? KIND.soi : KIND.tar) : way === 2 ? KIND.divided : way ? KIND.oneway : KIND.street,
    stops = [],
    list = mouths[ri],
    // (m[2]: zebra stripes on both sides of it, or -1: only before it, 1: only behind it)
    mark = (m, side) => (m[2] === true || m[2] === side ? KIND.zebra : 0)
  stops.mark = list.length ? mark(list[0], -1) : 0
  list.forEach((m, i) => {
    const mid = (m[0] + m[1]) / 2
    if (i) stops.push({ n: (list[i - 1][1] + m[0]) / 2 }, { n: (list[i - 1][1] + m[0]) / 2, mark: mark(m, -1) })
    stops.push({ n: min(m[0], m[1]) }, { n: mid }, { n: max(m[0], m[1]) })
    if (mark(m, 1) !== mark(m, -1)) stops.push({ n: mid, mark: mark(m, 1) })
  })
  // (cut short where its twin runs close by: each carriageway ends in the middle between the two)
  if (between[ri]) for (let n = 0.25; n < road.length; n += 0.25) stops.push({ n })
  stops.sort((p, q) => p.n - q.n)
  return { kind, half: asphalt / 2, stops, gap: list.length ? (n) => gapAt(ri, n) : undefined, right: between[ri] ? (n) => clamp(between[ri](n) / 2, 0.045, asphalt / 2) : undefined }
})
// railings at the water: on the map they are boxes like everything else (of a shape of their own); for the driver they are
// put together from this list, so that a car can break through them (water.js)
const fences = [],
  fenceBox = cube.clone(),
  // (shapes that only the map shows)
  mapShapes = [fenceBox, leaf.clone(), disc.clone()]
// (a clone shares this object with its original, and what cube, leaf and disc draw is for the driver as well)
for (const g of mapShapes) g.userData = { ...g.userData, map: true }
// where a street crosses a canal: a concrete railing on either side, as long as the water below it
function bridgeRails(ri) {
  const road = roads[ri],
    edge = roadW(ri)[0] / 2 - 0.007,
    deck = deckOf.get(ri),
    STEP = 0.02,
    TALL = 0.034,
    WHITE = 0xd3cec1
  const over = (n, side) => {
    // (not along the median of a divided road, nor on a flyover)
    if ((side > 0 && between[ri]?.(n) < 0.9) || (deck && deck.up(n) > 0.003)) return false
    const [x, z, a] = road.at(n, side * edge)
    if (inPool(x, z)) return true
    return (gridOf(water).get(cellKey(Math.floor(x / CELL), Math.floor(z / CELL))) || []).some((p) => {
      if (p.wi === undefined || Math.abs(sin(p.a - a)) < 0.4) return false
      const dx = x - p.x,
        dz = z - p.z,
        u = clamp(dx * p.c - dz * p.s, 0, p.l)
      return (dx - p.c * u) ** 2 + (dz + p.s * u) ** 2 < (riverW(p.wi)[1] / 2) ** 2
    })
  }
  const rail = (n0, n1, side) => {
    n0 = max(n0, 0.01)
    n1 = min(n1, road.length - 0.01)
    const N = max(1, Math.round((n1 - n0) / 0.1)),
      // (none of it may stand on another street)
      row = Array.from({ length: N + 1 }, (_, i) => {
        const [x, z, a] = road.at(mix(n0, n1, i / N), side * edge)
        return nearOther(x, z, ri, -0.004) ? null : [x, roadY(x, z) + 0.127 * LV, z, a]
      })
    row.forEach((p, i) => {
      const q = row[i + 1]
      if (!p || (!q && !row[i - 1])) return
      const [x, y, z, a] = p,
        end = !(q && row[i - 1]),
        k = end ? 1.6 : 1
      fences.push({ p: p.slice(0, 3), q: q ? q.slice(0, 3) : null, tall: TALL, thick: 0.0055, end, color: WHITE })
      frame(x, z, a, y)(0, TALL / 2, 0, 0.0055 * k, k > 1 ? TALL * 1.12 : TALL, 0.0055 * k, WHITE, fenceBox)
      if (!q) return
      const l = hypot(q[0] - x, q[2] - z),
        b = frame((x + q[0]) / 2, (z + q[2]) / 2, atan2(z - q[2], q[0] - x), (y + q[1]) / 2)
      b(0, TALL - 0.0025, 0, l, 0.0045, 0.0045, WHITE, fenceBox)
      b(0, TALL * 0.55, 0, l, 0.0034, 0.0034, WHITE, fenceBox)
    })
  }
  for (const side of [-1, 1]) {
    let from = null
    for (let n = 0; n <= road.length; n += STEP) {
      const [x, z] = road.at(n)
      if (from === null && !near(x, z, water, 0.4)) {
        n += 0.25
        continue
      }
      const now = n + STEP <= road.length && over(n, side)
      if (now) from ??= n
      else if (from !== null) {
        if (n - from > 0.05) rail(from - 0.05, n + 0.05, side)
        from = null
      }
    }
  }
}
for (const [ri, road] of roads.entries()) {
  const [kerb, asphalt] = roadW(ri),
    cls = town.roadClass?.[ri] || 'major',
    minor = cls === 'minor',
    deck = deckOf.get(ri),
    own = surfaceOf[ri]
  // a divided carriageway keeps its kerb on the outer (left) side only, and a kerb stone along the median between the
  // two; the median and the islands at roundabout entries stay green. Over a canal there is no median: one bridge for both
  const wide = own.right ? medianOver(ri) : []
  for (const part of grounded(ri)) {
    const from = part.from || 0
    strip(part, kerb, 0.127 * LV, !REAL ? 0xe6cd9f : minor ? TONE.gutter : TONE.pave, {
      ...own,
      from,
      kind: minor ? KIND.gutter : own.right ? KIND.median : KIND.pave,
      right: own.right && ((n) => (wide.some(([a, b]) => n >= a && n <= b) ? max(asphalt / 2 + 0.0125, between[ri](n) / 2 + 0.004) : own.right(n) < asphalt / 2 - 0.004 ? own.right(n) : asphalt / 2 + 0.0125)),
      stops: wide.length ? Object.assign([...own.stops, ...wide.flatMap(([a, b]) => [{ n: a - 0.002 }, { n: a }, { n: b }, { n: b + 0.002 }])], { mark: own.stops.mark }) : own.stops,
    })
    strip(part, asphalt, (minor ? 0.144 : cls === 'mid' ? 0.147 : 0.15) * LV, REAL ? (own.kind === KIND.soi ? TONE.concrete : minor ? TONE.tar : TONE.asphalt) : minor ? 0x837a70 : 0x726960, { ...own, from })
  }
  const DK = S < 1 ? 0.6 : 1
  // centre line, left out inside junctions so crossings stay clean (at true scale the lines are part of the surface)
  if (!minor && !REAL)
    for (let n = 0.7 * DK; n < road.length - 0.4 * DK; n += 1.4 * DK) {
      const [x, z, a] = road.at(n)
      frame(x, z, a, roadY(x, z), DK)(0, (0.155 * LV) / DK, 0, 0.54, 0.009, 0.047, 0xffebc2)
    }
  if (REAL) bridgeRails(ri)
  for (let n = 0.25; !REAL && n < road.length; n += 0.5) {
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
    top = { pos: [], col: [], rd: [] },
    rest = { pos: [], col: [] },
    colour = Object.fromEntries(Object.entries({ road: TONE.asphalt, wall: 0xb9b4aa, rail: 0xcdc8be, under: 0x8f8b84 }).map(([k, c]) => [k, new T.Color(c)]))
  // the roadway knows where on the road it lies, like the ribbons on the ground: from edge to edge of the asphalt
  const { kind, half } = surfaceOf[sp.road]
  const quad = (a, b, c, d, k, n0, n1) => {
    const to = k === 'road' ? top : rest
    for (const q of [a, b, c, a, c, d]) {
      to.pos.push(...q)
      to.col.push(colour[k].r, colour[k].g, colour[k].b)
      if (to.rd) to.rd.push(q === a || q === b ? -half : half, q === a || q === d ? n0 : n1, gapAt(sp.road, q === a || q === d ? n0 : n1), kind + half)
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
  const FACES_ = twin ? ['wall', 'rail', 'rail', 'road', 'wall'] : ['wall', 'rail', 'rail', 'road', 'rail', 'rail', 'wall'],
    count = Math.ceil((sp.n1 - sp.n0) / STEP)
  let before = null,
    wasSolid = true
  for (let i = 0; i <= count; i++) {
    const n = min(sp.n1, sp.n0 + i * STEP),
      solid = sp.up(n) < CLEAR,
      here = row(n, wasSolid)
    if (before) {
      FACES_.forEach((k, j) => quad(before[j], here[j], here[j + 1], before[j + 1], k, max(sp.n0, n - STEP), n))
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
  const deckMat = { top: surfaceMaterial({ flatShading: true }), rest: detail(new T.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: T.DoubleSide }), 0.12) }
  for (const part of [top, rest]) {
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(part.pos, 3))
    geo.setAttribute('color', new T.Float32BufferAttribute(part.col, 3))
    if (part.rd) geo.setAttribute('rd', new T.Float32BufferAttribute(part.rd, 4))
    geo.computeVertexNormals()
    const mesh = new T.Mesh(geo, part.rd ? deckMat.top : deckMat.rest)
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
// the railway under which streets pass: its banks and bridges, and those streets
const trackSolids = new Map()
buildUnderpasses(trackSolids)
// the stretches of a rail that lie on the ground
const levelOf = (i) => {
  const list = []
  let from = 0
  for (const m of mounds)
    if (m.rail === i) {
      if (m.from > from + 0.01) list.push([from, m.from])
      from = m.to
    }
  if (from < rails[i].length - 0.01) list.push([from, rails[i].length])
  return list
}
for (const [i, rail] of rails.entries()) {
  // black steel truss where the railway crosses water at the level of the ground
  for (let n = 0.25 * RS, k = 0; n < rail.length; n += 0.5 * RS, k++) {
    const [x, z, a] = rail.at(n)
    if (!near(x, z, water, 0.25) || mounds.some((m) => m.rail === i && n >= m.from && n <= m.to)) continue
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
  if (REAL) {
    // broken stone, on which the driver sees sleepers and rails (surface.js; the rails themselves: underpass.js). The map has
    // some of its own, large enough to be seen from up there
    for (const [a, b] of levelOf(i)) {
      strip(stretchOf(rail, a, b), 2 * TRACK.top, 0.1 * LV, 0xa1957f, { from: a })
      strip(stretchOf(rail, a, b), 2 * TRACK.bed, 0.115 * LV, TONE.ballast, { from: a, kind: KIND.track, half: TRACK.bed })
    }
    for (const { x, z, a, y, l, pitch } of railBits(i, 0.084)) frame(x, z, a, y)(0, 0.13 * LV, 0, 0.03, 0.05 * LV, 0.205, 0x6b4f3a, fenceBox, 0, 0, pitch)
    for (const { x, z, a, y, l, pitch } of railBits(i)) for (const side of [-0.07, 0.07]) frame(x, z, a, y)(0, 0.19 * LV, side, l + 0.006, 0.07 * LV, 0.013, 0x9aa0a6, fenceBox, 0, 0, pitch)
    continue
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
    if (!near(x, z, tracks, -0.05) || lift[ri](n) > (REAL ? 0.05 : 0.3) || noGround(x, z, 0.1)) continue
    if (noCrossing.some(({ at: [u, v] }) => hypot(x - u, z - v) < 3)) continue
    for (const side of [-1, 1]) {
      const [px, pz] = road.at(n - side * (1.05 * RS + (REAL ? 0.12 : 0.9 * max(S, 0.5))), side * (roadW(ri)[0] / 2 + 0.2 * BS))
      const b = frame(px, pz, a, 0, BS)
      b(0, 0.6, 0, 0.07, 1.2, 0.07, 0xffffff)
      for (const t of [-1, 1]) b(0, 1.12, 0, 0.5, 0.07, 0.05, t > 0 ? 0xd62b2b : 0xffffff, cube, 0, 0, t * 0.7)
    }
    n += 6
  }
// speed humps: yellow and black pieces of rubber right across the street
for (const [ri, n] of town.traffic?.humps || []) {
  const wide = roadW(ri)[1] - 0.006,
    k = Math.round(wide / 0.02)
  for (let i = 0; i < k; i++) {
    const [x, z, a] = roads[ri].at(n, ((i + 0.5) / k - 0.5) * wide)
    frame(x, z, a, roadY(x, z))(0, 0.0035, 0, 0.015, 0.003, wide / k, i % 2 ? 0x26282a : 0xf0b81c)
  }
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
    !bySign(x, z, r, { before: true }) &&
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
// (after its photographs: nameboards.js)
function clocktower(b, place) {
  staged.push({ kind: 'clocktower', place })
}
function fountain(b, place) {
  staged.push({ kind: 'fountain', place })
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
// (its stands: nameboards.js)
function stadium() {}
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
  clocktower: { draw: clocktower, plaza: [7.8, 7.8, 0], bare: true },
  chuechang: { draw: chuechang, plaza: [30, 37, 0], bare: true },
  fountain: { draw: fountain, plaza: [32, 32, 0], bare: true },
  reclining: { draw: reclining, plaza: [49, 27, 2.4] },
  airport: { draw: airport, plaza: [28, 17, 0], color: 0xa5c870 },
  central: { draw: central, plaza: [11, 9, 0.6] },
  university: { draw: university, plaza: [10, 8.4, 0.4] },
  buddha: { draw: buddha, plaza: [40, 44, 6] },
  floating: { draw: floating, plaza: [9.6, 6.2, -0.3] },
  stadium: { draw: stadium, plaza: [208, 140, 0] },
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
  if (REAL && l.bank) {
    // the floating market follows its bank (market.js)
    Object.assign(l, { _y: 0, _k: l.scale, _market: placeMarket(l) })
    const m = l._market
    rects.push({ x: m.x, z: m.z, c: cos(m.a), s: sin(m.a), hw: m.half + 0.1, hd: 0.24, ou: 0, ow: -0.08 })
    continue
  }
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
    // the ground under it: on a hillside the highest spot, with a wall down to the lowest
    under = l.kind === 'buddha' ? [-1, -0.5, 0, 0.5, 1].flatMap((i) => [-1, -0.5, 0, 0.5, 1].map((j) => ((u, w) => hillAt(x + cos(a) * u + sin(a) * w, z - sin(a) * u + cos(a) * w))((i * pw * k) / 2, (pz + (j * pd) / 2) * k))) : [hillAt(x, z)],
    y0 = l.inset ? 0.5 : l.kind === 'buddha' || TR ? max(...under) : 0
  l._y = y0
  rects.push({ x, z, c: cos(a), s: sin(a), hw: (pw * k) / 2 + 0.25, hd: (pd * k) / 2 + 0.25, ou: 0, ow: pz * k })
  // nothing grows between the statue and the city it looks over
  if (l.kind === 'buddha') rects.push({ x, z, c: cos(a), s: sin(a), hw: 17 * k, hd: 34 * k, ou: 0, ow: 58 * k })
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
    // turn the model so its gate faces the street it belongs to (the footprint is 30 x 37 m)
    const own = streets.filter((p) => town.roadNames?.[p.ri] === l.front),
      [qx, qz] = closest(x, z, own.length ? own : streets),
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
  K.draw(frame(x, z, a, y0, k), [x, z, a, y0, k], (y0 - min(...under)) / k + 2)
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
// what covers each spot of 2 x 2 m: 1 a soi, 2 a street, 4 a building
const PLOT = 0.05,
  plotW = Math.ceil(W / PLOT),
  plotD = Math.ceil(D / PLOT),
  plot = new Uint8Array(REAL ? plotW * plotD : 0)
const plotAt = (x, z) => {
  const i = Math.floor((x + W / 2) / PLOT),
    j = Math.floor((z + D / 2) / PLOT)
  return i < 0 || j < 0 || i >= plotW || j >= plotD ? 0 : plot[j * plotW + i]
}
if (REAL)
  for (const p of streets) {
    const bit = town.roadClass?.[p.ri] === 'minor' ? 1 : 2,
      x1 = p.x + p.c * p.l,
      z1 = p.z - p.s * p.l,
      e = p.hw,
      cell = (v, half, n) => clamp(Math.floor((v + half) / PLOT), 0, n - 1)
    for (let j = cell(min(p.z, z1) - e, D / 2, plotD); j <= cell(max(p.z, z1) + e, D / 2, plotD); j++)
      for (let i = cell(min(p.x, x1) - e, W / 2, plotW); i <= cell(max(p.x, x1) + e, W / 2, plotW); i++) {
        const dx = (i + 0.5) * PLOT - W / 2 - p.x,
          dz = (j + 0.5) * PLOT - D / 2 - p.z,
          u = clamp(dx * p.c - dz * p.s, 0, p.l)
        if ((dx - p.c * u) ** 2 + (dz + p.s * u) ** 2 < e * e && !overhead(p, u)) plot[j * plotW + i] |= bit
      }
  }
// mark the inside of an outline, row by row
function fillPlot(pts, bit) {
  let z0 = Infinity,
    z1 = -Infinity,
    cx = 0,
    cz = 0
  for (const [x, z] of pts) {
    z0 = min(z0, z)
    z1 = max(z1, z)
    cx += x / pts.length
    cz += z / pts.length
  }
  const set = (i, j) => {
    if (i >= 0 && j >= 0 && i < plotW && j < plotD) plot[j * plotW + i] |= bit
  }
  set(Math.floor((cx + W / 2) / PLOT), Math.floor((cz + D / 2) / PLOT))
  for (let j = Math.floor((z0 + D / 2) / PLOT); j <= Math.floor((z1 + D / 2) / PLOT); j++) {
    const z = (j + 0.5) * PLOT - D / 2,
      cuts = []
    for (let i = 0, k = pts.length - 1; i < pts.length; k = i++) {
      const [xi, zi] = pts[i],
        [xk, zk] = pts[k]
      if (zi > z !== zk > z) cuts.push(((xk - xi) * (z - zi)) / (zk - zi) + xi)
    }
    cuts.sort((p, q) => p - q)
    for (let q = 0; q + 1 < cuts.length; q += 2)
      for (let i = Math.ceil((cuts[q] + W / 2) / PLOT - 0.5); (i + 0.5) * PLOT - W / 2 < cuts[q + 1]; i++) set(i, j)
  }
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
  pieces = pieces.flatMap((q) => ashore(q, x0, x1, z0, z1))
  if (pieces.length === 1 && pieces[0] === pts) return pieces
  // what is left must still look like a building: no slivers or crumbs
  return pieces.filter((q) => {
    const a = polyArea(q)
    return a > 0.0006 && a / polyPerimeter(q) > 0.011
  })
}
// the part of an outline that stands on land: waters are drawn a little wider than life too
function ashore(poly, x0, x1, z0, z1) {
  const banks = new Set()
  let lake = false
  for (let i = Math.floor(x0 - 0.05); i <= Math.floor(x1 + 0.05); i++)
    for (let j = Math.floor(z0 - 0.05); j <= Math.floor(z1 + 0.05); j++) {
      const near = dug.cells.get(cellKey(i, j))
      if (!near) continue
      for (const p of near.parts) banks.add(p)
      for (const { pool, edges } of near.pools) {
        lake = true
        for (const e of edges) {
          const [ax, az, bx, bz] = e,
            l = hypot(bx - ax, bz - az)
          banks.add((e.part ||= { x: ax, z: az, c: (bx - ax) / l, s: -(bz - az) / l, l, hw: pool.r }))
        }
      }
    }
  if (!banks.size && !lake) return [poly]
  let pieces = [poly]
  for (const p of banks) {
    const next = []
    for (const q of pieces) overStreet(q, p, 0.006) ? next.push(...cutStreet(q, p, 0.006)) : next.push(q)
    if (next.length > 12) break
    pieces = next
  }
  return lake ? pieces.filter((q) => shoreAt(q.reduce((n, a) => n + a[0], 0) / q.length, q.reduce((n, a) => n + a[1], 0) / q.length) > 0) : pieces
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
    // (what the map takes for a house and is the roof of a petrol station: stations.js)
    if (goneHouses.has(k)) return
    const pts = [[b[2] / 100, b[3] / 100]]
    for (let i = 4; i < b.length; i += 2) {
      const [px, pz] = pts.at(-1)
      pts.push([px + b[i] / 100, pz + b[i + 1] / 100])
    }
    const pieces = clearOfStreets(pts, hillAt(...pts[0]) + ((b[1] / 10) * HS) / MPU)
    if (pieces.length !== 1 || pieces[0] !== pts) pieces.length ? trimmed++ : dropped++
    for (const q of pieces) blds.push({ b, k, pts: q })
  })
  for (const { pts } of blds) {
    footprints.push(pts)
    fillPlot(pts, 4)
    // the occupancy grid: small footprints by their box, large ones cell by cell
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity
    for (const [x, z] of pts) [x0, x1, z0, z1] = [min(x0, x), max(x1, x), min(z0, z), max(z1, z)]
    const small = (x1 - x0) * (z1 - z0) < 0.5
    for (let i = Math.floor((x0 + W / 2) / OCC); i <= Math.floor((x1 + W / 2) / OCC); i++)
      for (let j = Math.floor((z0 + D / 2) / OCC); j <= Math.floor((z1 + D / 2) / OCC); j++)
        if (i >= 0 && j >= 0 && i < occW && j < occD && (small || insidePoly(pts, (i + 0.5) * OCC - W / 2, (j + 0.5) * OCC - D / 2)))
          occ[j * occW + i] = 1
  }
  // (a forecourt counts as a soi: the houses there turn their fronts to it)
  for (const s of stations) fillPlot(s.yard, 1)
  const { vertices, triangles } = raise(blds, styles, HS)
  dressPlaces(1 / MPU)
  raiseSigns(1 / MPU)
  // (no trees where the stalls of the markets stand, and the vehicles that wait there)
  const { rows = [], ranks = [], racks = [] } = town.bazaar || {}
  for (const [x0, z0, x1, z1] of [...rows.flatMap((r) => (r.line ? [r.line] : [])), ...racks])
    for (let i = 0, n = Math.ceil(hypot(x1 - x0, z1 - z0) / 0.05); i <= n; i++) lots.push([mix(x0, x1, i / n), mix(z0, z1, i / n), 0.07])
  for (const r of ranks) for (const [x, z] of r.spots || []) lots.push([x, z, 0.07])
  drawCityMap()
  window.tinyTownBuildings = { count: town.buildings.length, pieces: blds.length, trimmed, dropped, vertices, triangles }
}
// a footprint landmark's label sits on its tallest building
for (const l of town.landmarks)
  if (REAL && !l._model) {
    let top = l._y + 0.12
    for (const [x, z, t] of buildingTops) if (hypot(x - l.at[0], z - l.at[1]) < 0.9) top = max(top, t)
    l._top = l.high ? l._y + l.high / MPU : top
  }
// sports grounds and parks: flat coloured areas
const groundShapes = []
for (const g of town.grounds || []) {
  const color = { pitch: 0x6fae4f, track: 0xc0583a, park: 0x8cc063, stadium: 0x7fb85a, yard: 0xb4b0a6, brick: 0xa8654f, lot: TONE.asphalt, tar: TONE.asphalt }[g.kind] || 0x8cc063
  const shape = new T.Shape(g.points.map(([x, z]) => new T.Vector2(x, -z)))
  const geo = new T.ShapeGeometry(shape)
  geo.rotateX(-PI / 2)
  const high = (g.kind === 'track' ? 0.03 : g.kind === 'pitch' ? 0.04 : 0.02) * LV,
    { array } = geo.attributes.position,
    at = [],
    list = []
  for (let i = 0; i < geo.index.count; i += 3)
    drape([0, 1, 2].map((k) => [array[geo.index.array[i + k] * 3], array[geo.index.array[i + k] * 3 + 2]]), (poly, level) => {
      const n = at.length / 3
      for (const v of poly) at.push(v[0], level(v) + high, v[1])
      for (let k = 2; k < poly.length; k++) list.push(n, n + k - 1, n + k)
    })
  geo.setAttribute('position', new T.Float32BufferAttribute(at, 3))
  geo.setIndex(at.length > 196605 ? new T.Uint32BufferAttribute(list, 1) : list)
  geo.deleteAttribute('uv')
  // (a yard is laid with slabs of concrete or of red tiles, square to its first side, or is plain tar; a car park has its bays along
  // that side, the first row g.first away from it)
  if (['yard', 'brick', 'tar', 'lot'].includes(g.kind)) {
    const [[x0, z0], [x1, z1]] = g.points,
      l = hypot(x1 - x0, z1 - z0),
      lot = g.kind === 'lot',
      rd = []
    for (let i = 0; i < at.length; i += 3) {
      const dx = at[i] - x0,
        dz = at[i + 2] - z0,
        far = (dx * (z1 - z0) - dz * (x1 - x0)) / l,
        along = (dx * (x1 - x0) + dz * (z1 - z0)) / l
      if (lot) rd.push(-far - (g.first || 0), along, 99, KIND.tar)
      else if (g.kind === 'tar') rd.push(far, along, 9, KIND.tar)
      else rd.push(far - 0.15, along, 9, KIND.soi + 0.9)
    }
    geo.setAttribute('rd', new T.Float32BufferAttribute(rd, 4))
  }
  geo.deleteAttribute('normal')
  geo.computeVertexNormals()
  // (painted one over the other like the layers of a road, and before those)
  const mesh = new T.Mesh(geo, new T.MeshLambertMaterial({ color, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4 }))
  mesh.renderOrder = high / LV
  mesh.userData.flat = high
  mesh.receiveShadow = true
  scene.add(mesh)
  groundShapes.push(g.points)
}
for (const s of stations) groundShapes.push(s.yard)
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
      stakes.push({ x, z, r: 0.006, y: pole.y, h: 0.28 })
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
// the cable car from the hill of the Buddha to that of the Brahma (sights.js)
const cables = []
if (town.cable) cableCar(town.cable, cables)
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
// (streets whose power lines lie in the ground since the rebuilding: lamps on both sides, no concrete poles. Chinatown's are
// red, with a bow of gold and a lantern; those of นิพัทธ์อุทิศ 1 and 2 are slim and blue)
const STREET_LAMPS = roads.map((_, i) => (/^ถนนศุภสารรังสรรค์$/.test(town.roadNames?.[i]) ? 'red' : /^ถนนนิพัทธ์อุทิศ [12]$/.test(town.roadNames?.[i]) ? 'blue' : ''))
for (const [ri, road] of roads.entries())
  for (const side of [-1, 1])
    for (let n = 2.2 * LS; n < road.length - 1; n += 5.6 * LS) {
      if (town.roadClass?.[ri] === 'minor') {
        // lanes and sois: no pole models (too many to draw), only their lamp light at dusk, every ~40 m
        if (REAL && side > 0 && n % (2 * 5.6 * LS) < 5.6 * LS) {
          const [x, z] = road.at(n, roadW(ri)[0] / 2 - 0.02)
          if (!built(x, z, 0.0) && !inYard(x, z)) lampGlows.push(x, hillAt(x, z) + 1.3 * LS, z)
        }
        continue
      }
      // at true scale the poles stand on the pavement edge, inside the kerb strip, so shophouse fronts do not hide them
      const deck = deckOf.get(ri),
        // (at true scale: near the kerb, but never on the asphalt of a narrow street)
        off = REAL ? max(roadW(ri)[0] / 2 - 0.03, roadW(ri)[1] / 2 + 0.0045) : roadW(ri)[0] / 2 + 0.22 * LS,
        m0 = n + (side > 0 ? 2.8 * LS : 0),
        // (a little further on where it would stand before a name board)
        m =
          m0 +
          ([0, 0.14, -0.14, 0.26, -0.26, 0.38].find((d) => {
            const [x, z] = road.at(m0 + d, side * behindWall(road, m0 + d, side, off))
            return !bySign(x, z, 0.004, { before: true }) && !(REAL && atPrices(x, z))
          }) ?? 0),
        beside = behindWall(road, m, side, off),
        [x, z, a] = road.at(m, side * beside)
      if (!beside || railwayAt(x, z, 0.04)) continue
      if (deck && deck.up(m) > 0.01 && m > deck.n0 && m < deck.n1) {
        if (side > 0 && deck.pair !== undefined) continue
        // on a bridge they stand on the parapet
        const [px, pz] = road.at(m, side > 0 ? deck.right(m) + 0.004 : -deck.left(m) - 0.004),
          y = roadY(px, pz) + deck.up(m) + 0.15 * LV
        lampGlows.push(px, y + 1.42 * LS, pz)
        lampHeads.push([px - sin(a) * side * 0.37 * LS, y + 1.44 * LS, pz - cos(a) * side * 0.37 * LS, y, ri])
        lampPost(frame(px, pz, a, y, LS), side, false, STREET_LAMPS[ri])
        continue
      }
      if (lift[ri](m) > 0.05 || deckAt(x, z)) continue
      if (
        Math.abs(x) > W / 2 - 0.4 ||
        Math.abs(z) > D / 2 - 0.4 ||
        near(x, z, water, 0.15) ||
        near(x, z, tracks, 0.5) ||
        (REAL ? nearOther(x, z, ri, 0.07) || inOwnLane(x, z, ri) : near(x, z, streets, 0.07)) ||
        !rects.every(({ x: cx, z: cz, c, s, hw, hd, ow }) => {
          const u = c * (x - cx) - s * (z - cz),
            w = s * (x - cx) + c * (z - cz) - ow
          return Math.abs(u) > hw + 0.2 || Math.abs(w) > hd + 0.2
        })
      )
        continue
      if (REAL && (built(x, z, 0.0) || bySign(x, z, 0.004) || inYard(x, z))) continue
      lots.push([x, z, 0.2 * LS])
      lampGlows.push(x, hillAt(x, z) + 1.42 * LS, z)
      lampHeads.push([x - sin(a) * side * 0.37 * LS, hillAt(x, z) + 1.44 * LS, z - cos(a) * side * 0.37 * LS, hillAt(x, z), ri])
      const pole = REAL && side < 0 && !STREET_LAMPS[ri]
      lampSpots.push({ x, z, y: hillAt(x, z), a, ri, side, m, pole })
      lampPost(frame(x, z, a, hillAt(x, z), LS), side, pole, STREET_LAMPS[ri])
      if (REAL) stakes.push({ x, z, r: pole ? 0.0036 : 0.0024, y: hillAt(x, z), h: 1.45 * LS })
    }
// slim and grey, as they are: a steel mast, or a lamp on an arm of a concrete power pole
function lampPost(b, side, pole = false, sort = '') {
  if (!REAL) {
    b(0, 0.75, 0, 0.06, 1.5, 0.06, 0x3a4550)
    b(0, 1.48, -side * 0.18, 0.06, 0.05, 0.4, 0x3a4550)
    b(0, 1.42, -side * 0.34, 0.2, 0.1, 0.16, 'lamp')
    return
  }
  const paint = sort === 'red' ? 0xa3271f : sort === 'blue' ? 0x2c5f9e : 0x8d9498
  if (pole) b(0, 0.85, 0, 0.046, 1.7, 0.046, 0xb4b0a6)
  else b(0, 0.74, 0, 0.026, 1.48, 0.026, paint)
  if (sort === 'red') {
    // the bow of gold below the arm, a lantern in a red frame
    for (let i = 0; i < 7; i++) {
      const [t, u] = [(i / 7) * PI, ((i + 1) / 7) * PI],
        at = (v) => [1.2 + 0.2 * cos(v), -side * (0.013 + 0.17 * sin(v))],
        [[y, z], [v, w]] = [at(t), at(u)]
      b(0, (y + v) / 2, (z + w) / 2, 0.012, hypot(v - y, w - z) * 1.05, 0.012, 0xc99a3c, cube, atan2(w - z, v - y))
    }
    b(0, 0.72, -side * 0.075, 0.07, 0.12, 0.07, 'lamp')
    for (const y of [0.65, 0.79]) b(0, y, -side * 0.055, 0.086, 0.016, 0.12, paint)
  }
  b(0, 1.47, -side * 0.19, 0.016, 0.016, 0.38, paint)
  b(0, 1.452, -side * 0.37, 0.05, 0.026, 0.12, 'lamp')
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
  if (REAL) stakes.push({ x, z, r: 0.075 * TS, y: hillAt(x, z), h: h * 0.9 })
  b(0, h * 0.48, 0, (REAL ? 0.15 : 0.22) * TS, h, (REAL ? 0.15 : 0.22) * TS, REAL ? 0x7f6047 : wood, trunk)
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
if (REAL) layYards()
flushRibbons()
for (const [key, list] of batches) {
  const isMaterial = key === glass || key === lamp
  const mesh = new T.InstancedMesh(isMaterial ? cube : key, isMaterial ? key : key.userData.painted ? painted : standard, list.length)
  list.forEach(([matrix, color], i) => {
    mesh.setMatrixAt(i, matrix)
    mesh.setColorAt(i, color)
  })
  mesh.castShadow = mesh.receiveShadow = true
  scene.add(mesh)
}
window.tinyTownStats = { houses, trees, signals: signalPoles.length, instances: [...batches.values()].reduce((n, l) => n + l.length, 0), meshes: batches.size }
batches.clear()
