// The pictures of the things that are hidden in hide and seek, taken from their shapes in the game (assets/treasures.js):
//   node tools/thing_pictures.cjs three.module.min.js [size]
// writes assets/things/<name>.webp. It needs Playwright with a Chromium.
const { chromium } = require('playwright'),
  { readFileSync, writeFileSync, mkdirSync } = require('fs'),
  path = require('path'),
  here = path.join(__dirname, '../assets')
;(async () => {
  const [three, size = 168] = process.argv.slice(2),
    b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }),
    p = await b.newPage()
  p.on('pageerror', (e) => console.log(e.message))
  const pics = await p.evaluate(
    async ([three, source, size]) => {
      const T = await import('data:text/javascript;base64,' + three),
        { sin, cos, PI, atan2, max, min } = Math,
        clamp = (v, a, b) => max(a, min(b, v)),
        treasures = new Function('T', 'sin', 'cos', 'PI', 'atan2', 'clamp', source + '\nreturn treasures')(T, sin, cos, PI, atan2, clamp),
        out = {},
        el = document.createElement('canvas'),
        r = new T.WebGLRenderer({ canvas: el, antialias: true, alpha: true, preserveDrawingBuffer: true })
      r.setPixelRatio(1)
      r.setSize(size * 3, size * 3)
      for (const [kind, turn, up] of [['key', 0.35, 0.15], ['mama', 0.42, 0.18], ['durian', 0.3, 0.3], ['chest', 0.5, 0.42], ['chicken', 0.4, 0.75]]) {
        const scene = new T.Scene(),
          cam = new T.PerspectiveCamera(24, 1, 0.1, 20),
          mesh = new T.Mesh(treasures.shapeOf(kind), new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })),
          sun = new T.DirectionalLight(0xfff4e0, 2.6)
        sun.position.set(-1.4, 2.4, 2.2)
        scene.add(new T.HemisphereLight(0xffffff, 0xd8c8b0, 2), sun, mesh)
        const box = new T.Box3().setFromObject(mesh).getBoundingSphere(new T.Sphere()),
          far = (box.radius * 1.02) / sin((12 * PI) / 180)
        cam.position.set(box.center.x + sin(turn) * cos(up) * far, box.center.y + sin(up) * far, box.center.z + cos(turn) * cos(up) * far)
        cam.lookAt(box.center)
        r.render(scene, cam)
        const small = document.createElement('canvas'),
          g = small.getContext('2d')
        small.width = small.height = size
        g.imageSmoothingQuality = 'high'
        g.drawImage(el, 0, 0, size, size)
        out[kind] = small.toDataURL('image/webp', 0.86)
      }
      return out
    },
    [readFileSync(three).toString('base64'), readFileSync(path.join(here, 'treasures.js'), 'utf8'), +size],
  )
  mkdirSync(path.join(here, 'things'), { recursive: true })
  for (const [k, url] of Object.entries(pics)) {
    const data = Buffer.from(url.split(',')[1], 'base64')
    writeFileSync(path.join(here, 'things', k + '.webp'), data)
    console.log(k, data.length, 'bytes')
  }
  await b.close()
})()
