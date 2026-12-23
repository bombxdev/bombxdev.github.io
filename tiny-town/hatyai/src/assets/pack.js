// ---- the standing city, packed for driving ----
// From the driver's seat only a small part of the town is in view. So everything that never moves is copied once
// (at the first drive) into four meshes whose triangle lists are sorted by 4-unit cells: buildings, details
// (trees, lamps, markings, landmark models), the carpet (roads, water, parks: flat layers) and the ground. A frame
// then draws the cells in view, nearest first, as stretches of those four lists: a handful of draw calls instead
// of hundreds, with nothing to copy or upload while you drive.
// Every pixel of road is painted once: the layers go from the top one (asphalt) down, each marks its pixels in
// the stencil, and what lies below (kerb, water bank, grass) skips the marked ones.
const PACK = 4
let pack = null
// ---- and everything that moves ----
// Each box and each ball of every car, person and boat near you goes into one of four shared lists: a handful of
// draw calls for the lot, instead of two for every part of every kind. Close to you they are complete and throw
// shadows; further off they are drawn with their main parts only, and only inside the view
const crowdMeshes = new Set()
{
  const MOST = 5000,
    CLOSE = 4.6
  const pool = (geo, shadow) => {
    const m = new T.InstancedMesh(geo, standard, MOST)
    m.setColorAt(0, new T.Color())
    m.instanceMatrix.setUsage(T.DynamicDrawUsage)
    m.instanceColor.setUsage(T.DynamicDrawUsage)
    m.count = 0
    m.castShadow = shadow
    m.frustumCulled = m.visible = false
    scene.add(m)
    crowdMeshes.add(m)
    return { m, at: m.instanceMatrix.array, col: m.instanceColor.array, n: 0 }
  }
  const close = { ball: pool(leaf, true), box: pool(cube, true) },
    away = { ball: pool(leaf, false), box: pool(cube, false) },
    pools = [close.ball, close.box, away.ball, away.box]
  // what is left out at a distance: wheels, lamps, legs
  for (const f of [sedans, songthaews]) {
    f.tail = f.parts.length - 2
    f.main = f === sedans ? [0, 1, 2] : [0, 1, 3, 4]
  }
  for (const f of [walkers, shoppers]) {
    f.main = [0, 1]
    f.reach = 13
  }
  const LAMPS_ON = [2.6, 0.22, 0.12],
    LAMPS_DUSK = [0.75, 0.06, 0.05],
    BLINK = [2.4, 0.95, 0.1]
  crowd = {
    count: 0,
    use(on) {
      for (const p of pools) p.m.visible = on
      for (const f of fleets) for (const m of f.meshes) on ? scene.remove(m) : scene.add(m)
    },
    flush() {
      const [x, z, r] = focus,
        e = chase.matrixWorld.elements,
        l = hypot(e[8], e[10]) || 1,
        // the view from above: a wedge from the camera
        ux = -e[8] / l,
        uz = -e[10] / l,
        cx = e[12],
        cz = e[14],
        slope = Math.tan((chase.fov * PI) / 360) * chase.aspect * 1.08,
        blink = time % 0.7 < 0.38,
        back = hypot(x - cx, z - cz) // from the camera to you
      for (const p of pools) p.n = 0
      crowd.count = 0
      for (const f of fleets) {
        const reach = min(r, f.reach || r)
        for (const u of f.units) {
          const o = u.o,
            p = o.position
          if (!u.visible || Math.abs(p.x - x) > reach || Math.abs(p.z - z) > reach) continue
          const by = Math.abs(p.x - x) < CLOSE && Math.abs(p.z - z) < CLOSE,
            dx = p.x - cx,
            dz = p.z - cz,
            along = dx * ux + dz * uz
          if (!by && (along < 0 || Math.abs(dx * uz - dz * ux) > along * slope + 0.3)) continue
          // a car waiting right behind you stands where the camera is, and would fill the whole picture: left out
          if (f.tail && along > -0.1 && along < back - 0.1 && Math.abs(dx * uz - dz * ux) < 0.08 && Math.abs(p.y - e[13]) < 0.2) continue
          if (u.knock) knockPose(u)
          o.updateMatrix()
          crowd.count++
          const M = o.matrix.elements,
            list = by || !f.main ? null : f.main,
            set = by ? close : away
          for (let q = 0, n = list ? list.length : f.parts.length; q < n; q++) {
            const j = list ? list[q] : q,
              t = f.meshes[j].geometry === leaf ? set.ball : set.box
            if (t.n >= MOST) continue
            const pos = f.base[j][0],
              size = f.base[j][1],
              sw = f.parts[j][8] ? f.parts[j][8] * u.swing : 0,
              c = sw ? cos(sw) : 1,
              s = sw ? sin(sw) : 0,
              a = t.at,
              i = t.n * 16,
              k = t.n * 3
            t.n++
            // unit matrix x (move, swing, size) of the part
            for (let v = 0; v < 3; v++) {
              const m0 = M[v],
                m1 = M[4 + v],
                m2 = M[8 + v]
              a[i + v] = (m0 * c + m1 * s) * size.x
              a[i + 4 + v] = (m1 * c - m0 * s) * size.y
              a[i + 8 + v] = m2 * size.z
              a[i + 12 + v] = m0 * pos.x + m1 * pos.y + m2 * pos.z + M[12 + v]
            }
            a[i + 3] = a[i + 7] = a[i + 11] = 0
            a[i + 15] = 1
            let on = null
            if (f.tail && j >= f.tail) {
              const turn = j === f.tail ? -1 : 1
              on = u.signal === turn ? (blink ? BLINK : null) : u.brake ? LAMPS_ON : dusk ? LAMPS_DUSK : null
            }
            if (on) {
              t.col[k] = on[0]
              t.col[k + 1] = on[1]
              t.col[k + 2] = on[2]
            } else {
              const w = u.colors[j]
              t.col[k] = w.r
              t.col[k + 1] = w.g
              t.col[k + 2] = w.b
            }
          }
        }
      }
      for (const { m, n } of pools) {
        m.count = n
        if (!n) continue
        upload(m.instanceMatrix, n * 16)
        upload(m.instanceColor, n * 3)
      }
    },
  }
}
function packCity() {
  const COLS = Math.ceil(W / PACK),
    ROWS = Math.ceil(D / PACK),
    N = COLS * ROWS
  const cellAt = (x, z) => clamp(Math.floor((z + D / 2) / PACK), 0, ROWS - 1) * COLS + clamp(Math.floor((x + W / 2) / PACK), 0, COLS - 1)
  // what each cell really holds: x0, x1, y0, y1, z0, z1
  const box = new Float32Array(N * 6)
  for (let i = 0; i < N * 6; i++) box[i] = i % 2 ? -Infinity : Infinity
  const grow = (c, x, y, z) => {
    const o = c * 6
    if (x < box[o]) box[o] = x
    if (x > box[o + 1]) box[o + 1] = x
    if (y < box[o + 2]) box[o + 2] = y
    if (y > box[o + 3]) box[o + 3] = y
    if (z < box[o + 4]) box[o + 4] = z
    if (z > box[o + 5]) box[o + 5] = z
  }
  // copy the triangles `idx` (corners in `pos`) into `out` from `at` on, in cell order; returns where each cell starts
  function byCell(idx, pos, out, at, shift = 0) {
    const n = idx.length / 3,
      cell = new Uint16Array(n),
      start = new Uint32Array(N + 1)
    for (let t = 0; t < n; t++) {
      const a = idx[t * 3] * 3,
        c = (cell[t] = cellAt(pos[a], pos[a + 2]))
      start[c + 1] += 3
      for (let k = 0; k < 3; k++) {
        const v = idx[t * 3 + k] * 3
        grow(c, pos[v], pos[v + 1], pos[v + 2])
      }
    }
    for (let c = 0; c < N; c++) start[c + 1] += start[c]
    const next = start.slice()
    for (let t = 0; t < n; t++) {
      const o = at + next[cell[t]]
      next[cell[t]] += 3
      out[o] = idx[t * 3] + shift
      out[o + 1] = idx[t * 3 + 1] + shift
      out[o + 2] = idx[t * 3 + 2] + shift
    }
    for (let c = 0; c <= N; c++) start[c] += at
    return start
  }
  const gl = renderer.getContext(),
    multi = gl.getExtension('WEBGL_multi_draw'),
    still = new T.Group(),
    free = function () {
      this.array = null
    }
  // a mesh drawn as a list of index stretches: three.js draws the first one and sets everything up, the others
  // follow in one call. `view` is what the camera sees, `cast` what throws shadows
  function stretches(geo, mat, order) {
    const mesh = new T.Mesh(geo, mat),
      list = () => ({ n: 0, from: new Int32Array(4096), count: new Int32Array(4096) })
    mesh.view = list()
    mesh.cast = list()
    const first = (r) => geo.setDrawRange(r.n ? r.from[0] / 4 : 0, r.n ? r.count[0] : 0)
    const rest = (r) => {
      if (r.n < 2) return
      if (multi) multi.multiDrawElementsWEBGL(gl.TRIANGLES, r.count, 1, gl.UNSIGNED_INT, r.from, 1, r.n - 1)
      else for (let i = 1; i < r.n; i++) gl.drawElements(gl.TRIANGLES, r.count[i], gl.UNSIGNED_INT, r.from[i])
    }
    mesh.onBeforeRender = () => first(mesh.view)
    mesh.onAfterRender = () => rest(mesh.view)
    mesh.onBeforeShadow = () => first(mesh.cast)
    mesh.onAfterShadow = () => rest(mesh.cast)
    mesh.frustumCulled = false
    mesh.renderOrder = order
    mesh.receiveShadow = true
    geo.boundingSphere = new T.Sphere()
    still.add(mesh)
    return mesh
  }
  const push = (r, from, to) => {
    if (to <= from) return
    // stretches that follow each other are one
    if (r.n && r.from[r.n - 1] + r.count[r.n - 1] * 4 === from * 4) r.count[r.n - 1] += to - from
    else if (r.n < 4096) {
      r.from[r.n] = from * 4
      r.count[r.n++] = to - from
    }
  }
  const geometry = (attrs, index) => {
    const g = new T.BufferGeometry()
    for (const [k, a] of Object.entries(attrs)) g.setAttribute(k, a)
    g.setIndex(new T.BufferAttribute(index, 1).onUpload(free))
    return g
  }
  // position and colour only: the shading is flat (worked out per pixel), the colour is stored as its square root
  // in 4 bytes, the fourth one saying how much the thing glows at dusk (lamps, lit glass)
  const attributes = (pos, col) => ({
    position: new T.BufferAttribute(pos, 3).onUpload(free),
    color: new T.BufferAttribute(col, 4, true).onUpload(free),
  })
  function material(o, key, base, squared = true) {
    const m = new T.MeshLambertMaterial({ vertexColors: true, flatShading: true, ...o }),
      before = base || m.onBeforeCompile
    m.onBeforeCompile = (sh, r) => {
      before.call(m, sh, r)
      sh.vertexShader = sh.vertexShader.replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(0.0, 1.0, 0.0);')
      if (squared) sh.vertexShader = sh.vertexShader.replace('#include <color_vertex>', '#include <color_vertex>\nvColor.rgb *= vColor.rgb;')
      if (key === 'details') {
        sh.uniforms.uDusk = windowGlow
        sh.fragmentShader = sh.fragmentShader
          .replace('#include <common>', '#include <common>\nuniform float uDusk;')
          .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += uDusk * (1.0 - vColor.a) * vec3(1.0, 0.58, 0.16);')
      }
    }
    m.customProgramCacheKey = () => 'pack-' + key
    return m
  }
  const root = (v) => Math.round(Math.sqrt(clamp(v, 0, 1)) * 255)
  const packed = [floor] // what it stands in for

  // buildings: the same corners, a list of their own
  const src = scene.children.find((m) => m.geometry?.attributes.wb),
    hIdx = new Uint32Array(src.geometry.index.count),
    hAt = byCell(src.geometry.index.array, src.geometry.attributes.position.array, hIdx, 0)
  packed.push(src)
  const houses = stretches(geometry(src.geometry.attributes, hIdx), material({ side: T.DoubleSide }, 'houses', src.material.onBeforeCompile, false), 0)
  houses.castShadow = true

  // the carpet: every flat layer, the top one first, each in cell order
  const flats = scene.children.filter((m) => m.isMesh && m.userData.flat !== undefined).sort((a, b) => b.userData.flat - a.userData.flat)
  const cv = flats.reduce((n, m) => n + m.geometry.attributes.position.count, 0),
    ci = flats.reduce((n, m) => n + m.geometry.index.count, 0),
    cPos = new Float32Array(cv * 3),
    cCol = new Uint8Array(cv * 4),
    cIdx = new Uint32Array(ci),
    layers = []
  let v0 = 0,
    i0 = 0
  for (const m of flats) {
    const p = m.geometry.attributes.position.array,
      c = m.geometry.attributes.color?.array,
      n = p.length / 3,
      own = m.material.color
    for (let i = 0; i < n; i++) {
      const o = (v0 + i) * 3
      cPos[o] = p[i * 3]
      cPos[o + 1] = p[i * 3 + 1] + m.position.y
      cPos[o + 2] = p[i * 3 + 2]
      cCol[(v0 + i) * 4] = root(c ? c[i * 3] : own.r)
      cCol[(v0 + i) * 4 + 1] = root(c ? c[i * 3 + 1] : own.g)
      cCol[(v0 + i) * 4 + 2] = root(c ? c[i * 3 + 2] : own.b)
      cCol[(v0 + i) * 4 + 3] = 255
    }
    layers.push(byCell(m.geometry.index.array, cPos.subarray(v0 * 3, (v0 + n) * 3), cIdx, i0, v0))
    v0 += n
    i0 += m.geometry.index.count
    packed.push(m)
  }
  const mark = { stencilWrite: true, stencilRef: 1, stencilFunc: T.NotEqualStencilFunc }
  const carpet = stretches(
    geometry(attributes(cPos, cCol), cIdx),
    material({ side: T.DoubleSide, depthWrite: false, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 2, stencilZPass: T.ReplaceStencilOp, ...mark }, 'carpet', detail(new T.MeshLambertMaterial(), 0.12).onBeforeCompile),
    2,
  )

  // the ground: the hills' own triangles, and one flat square of grass per cell
  const hills = scene.children.find((m) => m.userData.hills),
    board = scene.children.find((m) => m.userData.board),
    hp = hills ? hills.geometry.attributes.position.array : new Float32Array(0),
    hc = hills ? hills.geometry.attributes.color.array : hp,
    hn = hp.length / 3,
    all = hills ? hills.geometry.index.array : [],
    up = []
  for (let t = 0; t < all.length; t += 3) if (max(hp[all[t] * 3 + 1], hp[all[t + 1] * 3 + 1], hp[all[t + 2] * 3 + 1]) > 0) up.push(all[t], all[t + 1], all[t + 2])
  const gPos = new Float32Array((hn + N * 4) * 3),
    gCol = new Uint8Array((hn + N * 4) * 4).fill(255),
    gIdx = new Uint32Array(up.length + N * 6),
    grass = board.material.color
  gPos.set(hp)
  for (let i = 0; i < hn * 3; i++) gCol[Math.floor(i / 3) * 4 + (i % 3)] = root(hc[i])
  const rise = byCell(up, gPos, gIdx, 0)
  for (let c = 0; c < N; c++) {
    const x = -W / 2 + (c % COLS) * PACK,
      z = -D / 2 + Math.floor(c / COLS) * PACK,
      x1 = min(W / 2, x + PACK),
      z1 = min(D / 2, z + PACK),
      v = hn + c * 4
    ;[[x, z], [x, z1], [x1, z1], [x1, z]].forEach(([a, b], k) => {
      gPos.set([a, 0, b], (v + k) * 3)
      gCol.set([root(grass.r), root(grass.g), root(grass.b)], (v + k) * 4)
      grow(c, a, 0, b)
    })
    gIdx.set([v, v + 1, v + 2, v, v + 2, v + 3], up.length + c * 6)
  }
  const gGeo = geometry(attributes(gPos, gCol), gIdx)
  // the hills' depth goes in first, so that a road behind a hill stays hidden; their colour comes after the roads
  const ridge = stretches(gGeo, new T.MeshBasicMaterial({ colorWrite: false, polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 8 }), 1)
  const ground = stretches(gGeo, material(mark, 'ground', detail(new T.MeshLambertMaterial(), 0.22).onBeforeCompile), 3)
  ground.castShadow = true
  packed.push(board)
  if (hills) packed.push(hills)

  // details: every box, tree and post baked at its place, big things first in each cell, so that a far cell can
  // leave out what would be smaller than a couple of pixels
  const moving = new Set([...fleets.flatMap((f) => f.meshes), lampMesh])
  const sources = scene.children.filter((m) => m.isInstancedMesh && !moving.has(m) && !crowdMeshes.has(m))
  packed.push(...sources)
  const shapes = new Map()
  // the corners of a shape without the duplicates that carry texture and normals
  function corners(geo) {
    if (shapes.has(geo)) return shapes.get(geo)
    const p = geo.attributes.position.array,
      idx = geo.index ? geo.index.array : [...Array(p.length / 3).keys()],
      seen = new Map(),
      v = [],
      list = []
    for (const i of idx) {
      const key = [0, 1, 2].map((k) => Math.round(p[i * 3 + k] * 1e4)).join()
      if (!seen.has(key)) {
        seen.set(key, v.length / 3)
        v.push(p[i * 3], p[i * 3 + 1], p[i * 3 + 2])
      }
      list.push(seen.get(key))
    }
    const tris = []
    for (let i = 0; i < list.length; i += 3) if (list[i] !== list[i + 1] && list[i + 1] !== list[i + 2] && list[i] !== list[i + 2]) tris.push(list[i], list[i + 1], list[i + 2])
    const s = { v: Float32Array.from(v), i: Uint16Array.from(tris) }
    shapes.set(geo, s)
    return s
  }
  const small = new T.CylinderGeometry(0.5, 0.5, 1, 10)
  const CLASSES = 3,
    things = []
  const vAt = new Uint32Array(N * CLASSES + 1),
    iAt = new Uint32Array(N * CLASSES + 1)
  for (const m of sources) {
    const a = m.instanceMatrix.array
    for (let i = 0; i < m.count; i++) {
      const o = i * 16,
        size = [hypot(a[o], a[o + 1], a[o + 2]), hypot(a[o + 4], a[o + 5], a[o + 6]), hypot(a[o + 8], a[o + 9], a[o + 10])],
        half = (Math.abs(a[o + 1]) + Math.abs(a[o + 5]) + Math.abs(a[o + 9])) / 2
      if (a[o + 13] + half < -0.02) continue // the underside of the board
      const shape = corners(m.geometry === disc && max(size[0], size[2]) < 0.12 ? small : m.geometry),
        [s0, s1] = size.sort((p, q) => q - p),
        seen = Math.sqrt(s0 * s1),
        k = cellAt(a[o + 12], a[o + 14]) * CLASSES + (seen > 0.05 ? 0 : seen > 0.02 ? 1 : 2)
      vAt[k + 1] += shape.v.length / 3
      iAt[k + 1] += shape.i.length
      things.push([m, i, k, shape])
    }
  }
  for (let k = 0; k < N * CLASSES; k++) {
    vAt[k + 1] += vAt[k]
    iAt[k + 1] += iAt[k]
  }
  const dPos = new Float32Array(vAt[N * CLASSES] * 3),
    dCol = new Uint8Array(vAt[N * CLASSES] * 4),
    dIdx = new Uint32Array(iAt[N * CLASSES]),
    vNext = vAt.slice(),
    iNext = iAt.slice(),
    glow = new Map([[lamp, 0], [glass, 110]])
  for (const [m, i, k, shape] of things) {
    const a = m.instanceMatrix.array,
      c = m.instanceColor.array,
      o = i * 16,
      cell = Math.floor(k / CLASSES),
      v = vNext[k],
      n = shape.v.length / 3,
      tint = m.material.color,
      r = root(c[i * 3] * tint.r),
      g = root(c[i * 3 + 1] * tint.g),
      b = root(c[i * 3 + 2] * tint.b),
      e = glow.get(m.material) ?? 255
    for (let q = 0; q < n; q++) {
      const x = shape.v[q * 3],
        y = shape.v[q * 3 + 1],
        z = shape.v[q * 3 + 2],
        X = a[o] * x + a[o + 4] * y + a[o + 8] * z + a[o + 12],
        Y = a[o + 1] * x + a[o + 5] * y + a[o + 9] * z + a[o + 13],
        Z = a[o + 2] * x + a[o + 6] * y + a[o + 10] * z + a[o + 14],
        w = v + q
      dPos[w * 3] = X
      dPos[w * 3 + 1] = Y
      dPos[w * 3 + 2] = Z
      dCol[w * 4] = r
      dCol[w * 4 + 1] = g
      dCol[w * 4 + 2] = b
      dCol[w * 4 + 3] = e
      grow(cell, X, Y, Z)
    }
    vNext[k] += n
    const at = iNext[k]
    for (let q = 0; q < shape.i.length; q++) dIdx[at + q] = v + shape.i[q]
    iNext[k] += shape.i.length
  }
  const details = stretches(geometry(attributes(dPos, dCol), dIdx), material({}, 'details'), 0)
  details.castShadow = true

  scene.add(still)
  still.visible = false
  still.updateMatrixWorld(true)
  still.matrixWorldAutoUpdate = false

  // the cells in view: inside the camera's pyramid and nearer than the end of the fog, sorted from near to far
  const pyramid = new T.Frustum(),
    m4 = new T.Matrix4(),
    cells = [],
    dist = new Float32Array(N)
  function look(cam, sx, sz, reach, fine = 1) {
    m4.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)
    pyramid.setFromProjectionMatrix(m4)
    const { x, z } = cam.position,
      far = cam.far,
      cl = (v, n) => clamp(Math.floor(v / PACK), 0, n - 1)
    cells.length = 0
    for (const m of [houses, carpet, ridge, ground, details]) m.view.n = m.cast.n = 0
    // things reach over the edge of their cell: look one cell further than the distance itself
    for (let j = cl(z - far + D / 2 - PACK, ROWS); j <= cl(z + far + D / 2 + PACK, ROWS); j++)
      for (let i = cl(x - far + W / 2 - PACK, COLS); i <= cl(x + far + W / 2 + PACK, COLS); i++) {
        const c = j * COLS + i,
          o = c * 6,
          dx = max(box[o] - x, 0, x - box[o + 1]),
          dz = max(box[o + 4] - z, 0, z - box[o + 5]),
          d = hypot(dx, dz)
        if (d > far) continue
        // the sun's shadow box: what stands in it or towards the sun from it
        if (box[o] < sx + reach && box[o + 1] > sx - reach && box[o + 4] < sz + reach && box[o + 5] > sz - reach) {
          push(houses.cast, hAt[c], hAt[c + 1])
          push(details.cast, iAt[c * CLASSES], iAt[c * CLASSES + 3])
          push(ground.cast, rise[c], rise[c + 1])
        }
        let inside = true
        for (const { normal: n, constant } of pyramid.planes)
          if ((n.x > 0 ? box[o + 1] : box[o]) * n.x + (n.y > 0 ? box[o + 3] : box[o + 2]) * n.y + (n.z > 0 ? box[o + 5] : box[o + 4]) * n.z + constant < 0) {
            inside = false
            break
          }
        if (!inside) continue
        dist[c] = d
        cells.push(c)
      }
    // the flat layers do not hide each other: in the order they are stored, so that neighbours join up
    for (const at of layers) for (const c of cells) push(carpet.view, at[c], at[c + 1])
    for (const c of cells) push(ridge.view, rise[c], rise[c + 1])
    for (const c of cells) push(ground.view, up.length + c * 6, up.length + c * 6 + 6)
    for (const c of cells) push(ground.view, rise[c], rise[c + 1])
    cells.sort((p, q) => dist[p] - dist[q])
    for (const c of cells) {
      push(houses.view, hAt[c], hAt[c + 1])
      push(details.view, iAt[c * CLASSES], iAt[c * CLASSES + (dist[c] < 8 * fine ? 3 : dist[c] < 15 * fine ? 2 : 1)])
    }
    ridge.visible = ridge.view.n > 0
    return cells.length
  }
  pack = {
    still,
    look,
    // the meshes it stands in for leave the scene, so that nothing walks through them every frame either
    use(on) {
      for (const m of packed) on ? scene.remove(m) : scene.add(m)
      still.visible = on
    },
    drop() {
      scene.remove(still)
      for (const m of still.children) m.geometry.dispose()
    },
    meshes: { houses, details, carpet, ridge, ground },
    cells: () => cells.length,
  }
}
