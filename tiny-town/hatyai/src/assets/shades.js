// ---- the sun's shadows while you drive ----
// Three maps, one round the other: a small, sharp one where you are (the shadow of a mirror, of a hand), one for the street
// around, and a wide one for everything the eye still makes out. The first two are drawn in every picture; the wide one
// holds only what never moves, and is drawn anew, a few cells of the town in each picture, when you have come some way:
// into a second map, that takes the place of the first when it is finished. The axes U and V span the maps, L points at
// the sun; every map lies on whole dots of its own, so that no edge crawls while you move.
const shades = (() => {
  const L = SUN_WAY,
    U = new T.Vector3(L.z, 0, -L.x).normalize(),
    V = L.clone().cross(U),
    axes = new T.Matrix4().makeBasis(U, V, L),
    DEEP = 32, // so far they reach towards the sun, and away from it
    m4 = new T.Matrix4()
  // half: how far it reaches to either side (on the ground, towards the sun and away from it, that takes less of the map)
  function sheet(half, type) {
    const { shadow } = new T.DirectionalLight(),
      cam = shadow.camera
    shadow.updateMatrices = () => {} // (place() does that)
    cam.matrixAutoUpdate = cam.matrixWorldAutoUpdate = false
    return { shadow, cam, type, half, ru: half, rv: half * L.y * 1.08, n: 0, u: 0, v: 0, w: 0, x: 1e9, z: 1e9 }
  }
  const near = sheet(0.9, T.UnsignedIntType),
    mid = sheet(2.9, T.UnsignedIntType),
    wide = [0, 1].map(() => sheet(10.5, T.UnsignedShortType)),
    all = [near, mid, ...wide]
  function size(s, n) {
    if (s.n === n) return false
    s.shadow.map?.dispose()
    s.n = n
    s.shadow.mapSize.set(n, n)
    const map = new T.WebGLRenderTarget(n, n, { format: T.RedFormat, minFilter: T.NearestFilter, magFilter: T.NearestFilter, generateMipmaps: false }),
      depth = (map.depthTexture = new T.DepthTexture(n, n, s.type))
    // (the graphics card compares and smooths by itself)
    depth.compareFunction = T.LessEqualCompare
    depth.minFilter = depth.magFilter = T.LinearFilter
    s.shadow.map = map
    s.drawn = false
    s.x = 1e9
    return true
  }
  // lay a map round a place
  function place(s, x, y, z) {
    const tu = (2 * s.ru) / s.n,
      tv = (2 * s.rv) / s.n,
      { cam, shadow } = s
    s.x = x
    s.z = z
    s.u = Math.round((x * U.x + z * U.z) / tu) * tu
    s.v = Math.round((x * V.x + y * V.y + z * V.z) / tv) * tv
    s.w = x * L.x + y * L.y + z * L.z
    Object.assign(cam, { left: -s.ru, right: s.ru, top: s.rv, bottom: -s.rv, near: 0, far: 2 * DEEP })
    cam.updateProjectionMatrix()
    cam.matrixWorld.copy(axes)
    cam.matrixWorld.setPosition(U.x * s.u + V.x * s.v + L.x * (s.w + DEEP), V.y * s.v + L.y * (s.w + DEEP), U.z * s.u + V.z * s.v + L.z * (s.w + DEEP))
    cam.matrixWorldInverse.copy(cam.matrixWorld).invert()
    shadow.getFrustum().setFromProjectionMatrix(m4.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse))
  }
  const p = {
    pass: 0, // which of them is being drawn: 0 near, 1 the street around, 2 the wide one
    maps: [near, mid],
    // could what stands at (x, z) throw one into the sharp map? (more: how far it reaches itself)
    by: (x, z, more) => hypot(x - near.x, z - near.z) < near.half * 1.5 + more,
    // does the shadow of a thing at (x, y, z), r wide to every side and so tall, fall into this one (0 near, 1 the street)?
    on(i, x, y, z, r, tall) {
      const s = i ? mid : near
      if (Math.abs(x * U.x + z * U.z - s.u) > s.ru + r) return false
      const v = x * V.x + y * V.y + z * V.z - s.v
      return v - r < s.rv && v + tall * V.y + r > -s.rv
    },
    // could a thing with these ends (x0, x1, y0, y1, z0, z1 from `o` on) throw a shadow into the map?
    holds(s, a, o) {
      const u0 = (U.x > 0 ? a[o] : a[o + 1]) * U.x + (U.z > 0 ? a[o + 4] : a[o + 5]) * U.z,
        u1 = (U.x > 0 ? a[o + 1] : a[o]) * U.x + (U.z > 0 ? a[o + 5] : a[o + 4]) * U.z
      if (u0 > s.u + s.ru || u1 < s.u - s.ru) return false
      const v0 = (V.x > 0 ? a[o] : a[o + 1]) * V.x + a[o + 2] * V.y + (V.z > 0 ? a[o + 4] : a[o + 5]) * V.z,
        v1 = (V.x > 0 ? a[o + 1] : a[o]) * V.x + a[o + 3] * V.y + (V.z > 0 ? a[o + 5] : a[o + 4]) * V.z
      return v0 <= s.v + s.rv && v1 >= s.v - s.rv
    },
  }
  let list = null, // the cells of the town the wide map still has to take in
    done = 0,
    lit = false, // (it is finished, and the light round about is being worked out with it)
    want = [0, 0],
    fresh = true // (nothing to be seen on it yet)
  // which levels of the pacer have what
  p.quality = (level) => {
    const small = matchMedia('(pointer: coarse)').matches,
      n = level > 4 ? 1024 : small || level > 2 ? 1536 : 2048
    size(near, n)
    size(mid, n)
    const wider = wide.map((s) => size(s, small || level > 4 ? 1024 : 2048))
    if (bounce.size(small || level > 4 ? 128 : 256) || wider.includes(true)) p.anew()
    optic.uShadeSoft.value = level < 4 ? 1 : 0
  }
  // you are at (x, y, z) and look towards (dx, dz): where the maps lie in this picture
  p.follow = (x, y, z, dx, dz, foot, eye) => {
    const half = foot ? 0.5 : 0.9,
      l = hypot(dx, dz) || 1
    dx /= l
    dz /= l
    if (near.half !== half) Object.assign(near, { half, ru: half, rv: half * L.y * 1.08 })
    place(near, x + dx * half * 0.62, y, z + dz * half * 0.62)
    place(mid, x + dx * 1.9, y, z + dz * 1.9)
    want = [x + dx * 3, z + dz * 3, y]
    p.seen(eye)
  }
  // and where they lie as seen from there
  p.seen = (eye) => {
    const { uShadeAt, uShadeBy } = optic,
      show = (k, s) => {
        uShadeAt.value[k].set(s.u - (eye.x * U.x + eye.z * U.z), s.v - (eye.x * V.x + eye.y * V.y + eye.z * V.z), s.w - (eye.x * L.x + eye.y * L.y + eye.z * L.z))
        uShadeBy.value[k].set(1 / s.ru, 1 / s.rv, (2 * s.ru) / s.n)
      }
    show(0, near)
    show(1, mid)
    show(2, wide[0])
  }
  // called by the renderer in place of its own shadows: draw(sun, things) draws all things that throw one
  p.draw = (render) => {
    // (in the evening there is no sun, and nothing reads the first two)
    const night = dusk && near.drawn && mid.drawn,
      { color } = renderer.state.buffers
    color.setMask(false)
    color.setLocked(true)
    if (!night) {
      for (const [i, s] of [near, mid].entries()) {
        p.pass = i
        for (const dress of CASTS) dress(i)
        render([s], scene)
      }
      for (const dress of CASTS) dress(-1)
    }
    near.drawn = mid.drawn = true
    p.pass = 2
    const [front, back] = wide
    if (!fresh && hypot(front.x - want[0], front.z - want[1]) > 10) p.anew() // (somewhere else all of a sudden)
    if (!list && (fresh || hypot(front.x - want[0], front.z - want[1]) > 2.4)) {
      place(back, want[0], want[2], want[1])
      list = pack.under(back)
      done = 0
      lit = false
    }
    if (list && done < list.length) {
      // (all at once when there is nothing yet)
      const n = fresh ? list.length : Math.ceil(list.length / 14),
        { clear } = renderer
      pack.shadow(list, done, done + n)
      if (done) renderer.clear = () => {}
      render([back], pack.still)
      renderer.clear = clear
      done += n
    }
    color.setLocked(false)
    color.setMask(true)
    // and the light that comes from all around (bounce.js), which needs to know where the sun shines
    if (list && done >= list.length) {
      const film = renderer.getRenderTarget()
      let ready = false
      if (!lit) {
        pack.shadow(list, 0, list.length, true)
        bounce.start(back.x, back.z)
        lit = true
      }
      if (fresh || done++ > list.length) ready = bounce.step(fresh ? 1 : 1 / 16, back.shadow.map.depthTexture, back)
      renderer.setRenderTarget(film)
      if (ready) {
        wide.reverse()
        list = null
        fresh = false
        optic.uShadeWide.value = back.shadow.map.depthTexture
      }
    }
    p.pass = 0
    optic.uShadeNear.value = near.shadow.map.depthTexture
    optic.uShadeMid.value = mid.shadow.map.depthTexture
  }
  // what the wide one shows is of no use any more; and when the drive is over
  p.anew = () => {
    list = null
    fresh = true
  }
  p.rest = () => {
    p.anew()
    for (const s of all) s.shadow.map?.dispose()
    bounce.rest()
  }
  renderer.domElement.addEventListener('webglcontextrestored', () => {
    near.drawn = mid.drawn = false
    p.anew()
  })
  optic.uSunU.value.copy(U)
  optic.uSunV.value.copy(V)
  return p
})()
