// ---- what mirrors the street ----
// Paint, glass and water show what is around them. For that a small camera stands where you are and takes six little pictures,
// one to each side: the houses, the trees and the ground, no sky (that is worked out where it is needed, see optics.js).
// One of the six is taken anew in each picture, so that a whole round is as old as six pictures at most
const mirrors = (() => {
  const WAYS = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]],
    UPS = [[0, -1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1], [0, -1, 0], [0, -1, 0]],
    eyes = WAYS.map((d, i) => {
      const c = new T.PerspectiveCamera(90, 1, 0.012, 13)
      c.up.set(...UPS[i])
      c.lookAt(...d)
      return c
    }),
    at = optic.uMirrorAt.value,
    spot = new T.Vector3()
  // (nothing in it: what is seen while they are being taken, and where there are none)
  const blank = new T.CubeTexture(WAYS.map(() => new T.DataTexture(new Uint8Array(4), 1, 1)))
  blank.minFilter = blank.magFilter = T.NearestFilter
  blank.generateMipmaps = false
  blank.needsUpdate = true
  optic.uMirror.value = blank
  let target = null,
    size = 256,
    turn = 0,
    turn_ = 0,
    every = 1, // (a new one in every picture, or in every second one)
    count = 0
  function side(i) {
    const eye = eyes[i]
    eye.position.copy(spot)
    eye.updateMatrixWorld()
    eye.matrixWorldInverse.copy(eye.matrixWorld).invert()
    take(eye, target, i, size, size, pack.mirrored(eye))
    at.set(spot.x, spot.y, spot.z, 1)
  }
  // ---- and the water ----
  // The banks, the houses and the boats once more, seen from as far below the water as you are above it, and nothing of what
  // lies under it: that is what a pond shows, upside down. The picture is laid over the water as it was taken (uPondM), so it
  // may be a moment old
  const deep = new T.PerspectiveCamera(),
    cut = new T.Plane(),
    corner = new T.Vector4(),
    plane = new T.Vector4()
  let pool = null,
    seen = 0 // (how much of it the water shows)
  deep.matrixAutoUpdate = deep.matrixWorldAutoUpdate = false
  function pond(cam) {
    const w = max(2, Math.round(lens.film.width * m.fine)),
      h = max(2, Math.round(lens.film.height * m.fine)),
      e = cam.matrixWorld.elements
    if (!pool || pool.width !== w || pool.height !== h) {
      pool?.dispose()
      pool = new T.WebGLRenderTarget(w, h, { type: T.UnsignedByteType, minFilter: T.LinearFilter, magFilter: T.LinearFilter, generateMipmaps: false, stencilBuffer: true })
    }
    Object.assign(deep, { fov: cam.fov, aspect: cam.aspect, near: cam.near, far: 9 })
    deep.updateProjectionMatrix()
    deep.position.set(e[12], 2 * LEVEL - e[13], e[14])
    deep.matrixWorld.set(-e[0], e[4], e[8], e[12], e[1], -e[5], -e[9], 2 * LEVEL - e[13], -e[2], e[6], e[10], e[14], 0, 0, 0, 1)
    deep.matrixWorldInverse.copy(deep.matrixWorld).invert()
    const list = pack.above(deep)
    // (the near plane of that camera is the water itself; after Eric Lengyel)
    const p = deep.projectionMatrix.elements
    cut.normal.set(0, 1, 0)
    cut.constant = -LEVEL + 0.0015
    cut.applyMatrix4(deep.matrixWorldInverse)
    plane.set(cut.normal.x, cut.normal.y, cut.normal.z, cut.constant)
    corner.set((Math.sign(plane.x) + p[8]) / p[0], (Math.sign(plane.y) + p[9]) / p[5], -1, (1 + p[10]) / p[14])
    plane.multiplyScalar(2 / plane.dot(corner))
    p[2] = plane.x
    p[6] = plane.y
    p[10] = plane.z + 1
    p[14] = plane.w
    deep.projectionMatrixInverse.copy(deep.projectionMatrix).invert()
    flares.material.size *= m.fine
    take(deep, pool, 0, w, h, list)
    flares.material.size /= m.fine
    optic.uPondM.value.multiplyMatrices(deep.projectionMatrix, deep.matrixWorldInverse)
    optic.uPond.value = pool.texture
  }
  // one picture of these things, without shadows of its own
  function take(eye, to, face, w, h, list) {
    const { children, onAfterRender } = scene,
      { info } = renderer
    lens.aim(eye, w, h)
    shades.seen(eye.position)
    m.busy = true
    optic.uMirror.value = blank
    scene.children = list.concat(lamps_)
    scene.onAfterRender = () => {}
    scene.matrixWorldAutoUpdate = false // (the picture before this one has done that)
    info.autoReset = false
    renderer.setClearAlpha(0)
    renderer.setRenderTarget(to, face)
    renderer.render(scene, eye)
    renderer.setClearAlpha(1)
    renderer.setRenderTarget(null)
    info.autoReset = true
    scene.children = children
    scene.matrixWorldAutoUpdate = true
    scene.onAfterRender = onAfterRender
    m.busy = false
    optic.uMirror.value = target.texture
  }
  let lamps_ = [] // the lights of the scene: they have to be the same ones, or every program would be looked up anew
  const m = {
    busy: false,
    stale: false, // (all six are to be taken again)
    fine: 0.5, // the picture for the water: so much of the film's size (0: none)
    size(n, pace = 1) {
      every = pace
      if (n === size) return
      size = n
      if (!target) return
      target.dispose()
      target = null
      m.start()
    },
    // (before the programs of the drive are made)
    start() {
      if (target) return
      target = new T.WebGLCubeRenderTarget(size, { type: T.UnsignedByteType, minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter, generateMipmaps: true, depthBuffer: true, stencilBuffer: true })
      optic.uMirror.value = target.texture
      at.w = 0
      turn = 0
    },
    // you are here
    stand(x, y, z) {
      if (hypot(x - spot.x, z - spot.z) > 1) at.w = turn = 0 // (somewhere else all of a sudden)
      spot.set(x, y, z)
    },
    // the next one, or all of them. Called when the picture itself is done
    next(all) {
      if (!target) m.start()
      lamps_ = scene.children.filter((l) => l.isLight)
      // (is there water before you, and are you close to it? Then its picture and those of the surroundings take turns)
      const wet = m.fine && pack.meshes.surface.view.n && chase.position.y > LEVEL + 0.004 && shoreAt(chase.position.x, chase.position.z) < 1.8
      seen = wet ? min(1, seen + 0.12) : 0
      if (all) seen = 1
      optic.uPondOn.value = seen
      if (all || wet) {
        if (all || seen < 0.2 || (turn_ ^= 1)) {
          pond(chase)
          if (!all && at.w && !m.stale) return
        }
      }
      if (!all && !m.stale && at.w && count++ % every) return
      if (all || !at.w || m.stale) for (let i = 0; i < 6; i++) side(i)
      else side((turn = (turn + 1) % 6))
      m.stale = false
    },
    anew() {
      at.w = 0
    },
    rest() {
      target?.dispose()
      pool?.dispose()
      target = pool = null
      at.w = seen = optic.uPondOn.value = 0
      optic.uMirror.value = blank
      optic.uPond.value = null
    },
  }
  renderer.domElement.addEventListener('webglcontextrestored', m.anew)
  return m
})()
