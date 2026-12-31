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
    every = 1, // (a new one in every picture, or in every second one)
    count = 0
  function side(i) {
    const eye = eyes[i]
    eye.position.copy(spot)
    eye.updateMatrixWorld()
    eye.matrixWorldInverse.copy(eye.matrixWorld).invert()
    const { children, onAfterRender } = scene,
      { info } = renderer
    lens.aim(eye, size, size)
    shades.seen(eye.position)
    m.busy = true
    optic.uMirror.value = blank
    scene.children = pack.mirrored(eye).concat(lamps_)
    scene.onAfterRender = () => {}
    info.autoReset = false
    renderer.setClearAlpha(0)
    renderer.setRenderTarget(target, i)
    renderer.render(scene, eye)
    renderer.setClearAlpha(1)
    renderer.setRenderTarget(null)
    info.autoReset = true
    scene.children = children
    scene.onAfterRender = onAfterRender
    m.busy = false
    optic.uMirror.value = target.texture
    at.set(spot.x, spot.y, spot.z, 1)
  }
  let lamps_ = [] // the lights of the scene: they have to be the same ones, or every program would be looked up anew
  const m = {
    busy: false,
    stale: false, // (all six are to be taken again)
    size(n, pace = 1) {
      every = pace
      if (n === size && target) return
      size = n
      target?.dispose()
      target = null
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
      if (!all && !m.stale && at.w && count++ % every) return
      lamps_ = scene.children.filter((l) => l.isLight)
      if (all || !at.w || m.stale) for (let i = 0; i < 6; i++) side(i)
      else side((turn = (turn + 1) % 6))
      m.stale = false
    },
    anew() {
      at.w = 0
    },
    rest() {
      target?.dispose()
      target = null
      at.w = 0
      optic.uMirror.value = blank
    },
  }
  renderer.domElement.addEventListener('webglcontextrestored', m.anew)
  return m
})()
