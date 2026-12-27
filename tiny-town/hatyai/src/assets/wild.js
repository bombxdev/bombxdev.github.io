// ---- life at the water: water hyacinth, lotus and reeds, egrets, ducks, water monitors, fish that leap, and people who
// fish from the bank ----
// Only in the drive, and only around you. Plants and animals are instances of a few small shapes; the plants sway in
// the shader, so that nothing has to be written for them until you have moved on or a boat pushes through them.
const WILD = { near: 1.5, far: 5, most: 150, many: 520 }
const wildThings = new T.Group()
wildThings.visible = false
scene.add(wildThings)

// ---- small shapes, in metres ----
function wildShape(draw, k = MAN) {
  const pos = [],
    nor = [],
    col = [],
    idx = [],
    ink = new T.Color(),
    put = (x, y, z, nx, ny, nz, c, light = 1) => {
      const l = hypot(nx, ny, nz) || 1
      pos.push(x * k, y * k, z * k)
      nor.push(nx / l, ny / l, nz / l)
      ink.set(c)
      col.push(ink.r * light, ink.g * light, ink.b * light)
      return pos.length / 3 - 1
    }
  draw({
    // a flat thing, corner by corner; n: how it is lit
    leaf(pts, c, n = [0, 1, 0], light = 1) {
      const a = pts.map((p) => put(...p, ...n, c, light))
      for (let i = 2; i < a.length; i++) idx.push(a[0], a[i - 1], a[i])
    },
    // an egg, below in another colour; up: how far its front is raised (radians)
    egg(x, y, z, rx, ry, rz, c, below = c, up = 0, n = 8, m = 5) {
      const s = sin(up),
        e = cos(up),
        first = pos.length / 3
      for (let j = 0; j <= m; j++) {
        const t = (j / m) * PI,
          r = sin(t),
          a = -cos(t)
        for (let i = 0; i < n; i++) {
          const q = (i / n) * 2 * PI,
            u = a * rx,
            v = r * cos(q) * ry,
            nu = a / rx,
            nv = (r * cos(q)) / ry
          put(x + u * e - v * s, y + u * s + v * e, z + r * sin(q) * rz, nu * e - nv * s, nu * s + nv * e, (r * sin(q)) / rz, cos(q) < -0.2 ? below : c)
          if (j) {
            const o = first + (j - 1) * n,
              i1 = (i + 1) % n
            idx.push(o + i, o + n + i, o + n + i1, o + i, o + n + i1, o + i1)
          }
        }
      }
    },
    // a stalk, a neck, a leg: points [x, y, z, radius]
    tube(pts, c, n = 5) {
      const first = pos.length / 3
      pts.forEach(([x, y, z, r], j) => {
        const [ax, ay, az] = pts[max(0, j - 1)],
          [bx, by, bz] = pts[min(pts.length - 1, j + 1)],
          l = hypot(bx - ax, by - ay, bz - az) || 1,
          d = [(bx - ax) / l, (by - ay) / l, (bz - az) / l],
          // two directions across it
          p = Math.abs(d[1]) < 0.9 ? [d[2], 0, -d[0]] : [1, 0, 0],
          pl = hypot(...p) || 1,
          q = [p[0] / pl, p[1] / pl, p[2] / pl],
          s = [d[1] * q[2] - d[2] * q[1], d[2] * q[0] - d[0] * q[2], d[0] * q[1] - d[1] * q[0]]
        for (let i = 0; i < n; i++) {
          const a = (i / n) * 2 * PI,
            u = cos(a),
            v = sin(a),
            nx = q[0] * u + s[0] * v,
            ny = q[1] * u + s[1] * v,
            nz = q[2] * u + s[2] * v
          put(x + nx * r, y + ny * r, z + nz * r, nx, ny, nz, Array.isArray(c) ? c[j] : c)
          if (j) {
            const o = first + (j - 1) * n,
              i1 = (i + 1) % n
            idx.push(o + i, o + n + i, o + n + i1, o + i, o + n + i1, o + i1)
          }
        }
      })
    },
  })
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3))
  g.setAttribute('color', new T.Float32BufferAttribute(col, 3))
  g.setIndex(idx)
  return g
}
// sway: how far the wind moves what stands high, bob: how far it rises and falls with the water
function wildInk(sway = 0, bob = 0) {
  const m = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = waterClock
    sh.uniforms.uMurky = murky
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying float vHigh;\nuniform float uTime;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        #ifdef USE_INSTANCING
          float wildAt = instanceMatrix[3].x * 5.0 + instanceMatrix[3].z * 7.0, wildUp = max(position.y, 0.0) * 30.0;
          transformed.x += ${sway.toFixed(5)} * wildUp * wildUp * (sin(uTime * 1.3 + wildAt) + 0.4 * sin(uTime * 3.1 + wildAt * 1.7 + position.z * 120.0));
          transformed.y += ${bob.toFixed(5)} * sin(uTime * 1.15 + wildAt + position.x * 40.0);
        #endif`,
      )
      .replace(
        '#include <project_vertex>',
        `#include <project_vertex>
        vec4 wildP = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          wildP = instanceMatrix * wildP;
        #endif
        vHigh = (modelMatrix * wildP).y;`,
      )
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying float vHigh;${SUNK}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\ndiffuseColor.rgb = mix(diffuseColor.rgb, ${MURK}, sunk(vHigh));`)
      // (a leaf is lit the same on both its sides)
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize(vNormal);')
  }
  m.customProgramCacheKey = () => `wild ${sway} ${bob}`
  return m
}
const wildMats = {}
const wildMat = (sway, bob) => (wildMats[sway + ' ' + bob] ||= wildInk(sway, bob))
function herd(geo, most, mat = wildMat(0, 0), shade = false) {
  const m = new T.InstancedMesh(geo, mat, most)
  m.instanceMatrix.setUsage(T.DynamicDrawUsage)
  m.count = 0
  m.frustumCulled = false
  m.castShadow = shade
  m.receiveShadow = true
  m.userData.moves = true
  wildThings.add(m)
  return m
}
// one more of them: where, which way, how large
function setDown(m, x, y, z, a, k, ky = k) {
  if (m.count >= m.instanceMatrix.count) return -1
  const i = m.count++,
    o = i * 16,
    e = m.instanceMatrix.array,
    c = cos(a) * k,
    s = sin(a) * k
  e[o] = c
  e[o + 1] = 0
  e[o + 2] = -s
  e[o + 3] = 0
  e[o + 4] = 0
  e[o + 5] = ky
  e[o + 6] = 0
  e[o + 7] = 0
  e[o + 8] = s
  e[o + 9] = 0
  e[o + 10] = c
  e[o + 11] = 0
  e[o + 12] = x
  e[o + 13] = y
  e[o + 14] = z
  e[o + 15] = 1
  return i
}
// to the card with them, and none: nothing to do for it at all
function sent(m) {
  m.visible = m.count > 0
  if (!m.count) return
  upload(m.instanceMatrix, m.count * 16)
  if (m.instanceColor) upload(m.instanceColor, m.count * 3)
}
function herdOf(m, matrix) {
  if (m.count < m.instanceMatrix.count) matrix.toArray(m.instanceMatrix.array, m.count++ * 16)
}
// numbers that are always the same for the same place, in waves about `wide` across
const murmur = (x, z, wide, k) => {
  x = x / wide + 500
  z = z / wide + 500
  const i = Math.floor(x),
    j = Math.floor(z),
    f = smoothstep(x - i),
    g = smoothstep(z - j)
  return mix(mix(dice(i, j, k), dice(i + 1, j, k), f), mix(dice(i, j + 1, k), dice(i + 1, j + 1, k), f), g)
}

// ---- the shapes themselves ----
let wild = null
function wildShapes() {
  const TAU = 2 * PI,
    GREENS = [0x4f8a2e, 0x5f9a35, 0x3f7a2a, 0x6da83c]
  // a raft of water hyacinth, 1.3 m across: round glossy leaves on fat stalks, and pale purple flowers
  const hyacinth = (rich) =>
    wildShape((g) => {
      const base = []
      for (let i = 0; i < (rich ? 11 : 6); i++) {
        const a = (i / (rich ? 11 : 6)) * TAU,
          r = 0.56 + 0.1 * sin(i * 5.3)
        base.push([cos(a) * r, 0.012, sin(a) * r])
      }
      g.leaf(base, 0x24481a, [0, 1, 0], 0.75)
      const n = rich ? 40 : 8
      for (let i = 0; i < n; i++) {
        // round leaves that stand up around the heart of each plant, the outer ones leaning out
        const a = i * 2.4,
          r = 0.62 * Math.sqrt((i + 0.4) / n),
          x = cos(a) * r,
          z = sin(a) * r,
          y = 0.12 + 0.16 * dice(i, 3, 5) + 0.07 * (1 - r),
          w = rich ? 0.075 + 0.028 * dice(i, 4, 5) : 0.19,
          up = rich ? 0.45 + 0.75 * dice(i, 5, 5) : 0.35,
          t0 = a + (dice(i, 7, 5) - 0.5) * 2.2,
          c = cos(t0),
          s = sin(t0),
          m = rich ? 7 : 5,
          pts = []
        for (let q = 0; q < m; q++) {
          const t = (q / m) * TAU,
            u = cos(t) * w * 1.08,
            v = sin(t) * w
          pts.push([x + u * cos(up) * c - v * s, y + u * sin(up), z + u * cos(up) * s + v * c])
        }
        g.leaf(pts, GREENS[i % 4], [-c * sin(up) * 0.8, 1, -s * sin(up) * 0.8], 0.72 + 0.4 * dice(i, 6, 5))
        if (rich && i % 3 === 1) g.leaf([[x * 0.85, 0.01, z * 0.85], [x - 0.014 * s, y - 0.03, z + 0.014 * c], [x + 0.014 * s, y - 0.03, z - 0.014 * c]], 0x5a8436, [cos(a), 0.6, sin(a)])
      }
      for (let i = 0; i < (rich ? 3 : 1); i++) {
        const x = 0.26 * cos(i * 2.2 + 0.5),
          z = 0.3 * sin(i * 2.2 + 0.5)
        if (rich) g.tube([[x, 0.1, z, 0.012], [x, 0.36, z, 0.01]], 0x6a9a48, 3)
        g.egg(x, 0.45, z, 0.06, 0.1, 0.06, 0xb79be0, 0x8f74c4, 0, rich ? 6 : 4, rich ? 4 : 2)
      }
    })
  // lotus: big round pads, some on the water and some above it, pink flowers and buds
  const lotus = (rich) =>
    wildShape((g) => {
      const n = rich ? 9 : 5
      for (let i = 0; i < n; i++) {
        const a = i * 2.4 + 0.4,
          r = 0.95 * Math.sqrt((i + 0.3) / n),
          x = cos(a) * r,
          z = sin(a) * r,
          y = i % 3 ? 0.03 + 0.01 * i : 0.3 + 0.3 * dice(i, 1, 6),
          w = 0.24 + 0.1 * dice(i, 2, 6),
          m = rich ? 11 : 6,
          pts = [[x, y - (y > 0.2 ? 0.05 : 0), z]]
        for (let q = 0; q <= m; q++) pts.push([x + cos((q / m) * TAU) * w, y + 0.02 * sin(q * 2), z + sin((q / m) * TAU) * w])
        g.leaf(pts, [0x4d8a52, 0x3f7a48, 0x5b9a5c][i % 3], [0.15 * cos(a), 1, 0.15 * sin(a)], 0.95)
        if (rich && y > 0.2) g.tube([[x, -0.05, z, 0.012], [x, y - 0.05, z, 0.01]], 0x5f8a4a, 3)
      }
      for (let i = 0; i < (rich ? 3 : 1); i++) {
        const x = 0.5 * cos(i * 2.3 + 1),
          z = 0.55 * sin(i * 2.3 + 1),
          y = 0.62 + 0.12 * i
        if (rich) g.tube([[x, -0.05, z, 0.012], [x + 0.02, y, z, 0.01]], 0x5f8a4a, 3)
        if (i === 2) g.egg(x, y + 0.08, z, 0.05, 0.11, 0.05, 0xd9628f, 0xe08aac, 0, 6, 4)
        else if (rich)
          for (let q = 0; q < 12; q++) {
            const t = (q / 12) * TAU,
              o = q % 2 ? 0.19 : 0.12,
              h = q % 2 ? 0.1 : 0.19,
              c = cos(t),
              s = sin(t)
            g.leaf([[x + 0.02 * c, y, z + 0.02 * s], [x + (o * 0.7 * c - 0.05 * s), y + h * 0.55, z + (o * 0.7 * s + 0.05 * c)], [x + o * c, y + h, z + o * s], [x + (o * 0.7 * c + 0.05 * s), y + h * 0.55, z + (o * 0.7 * s - 0.05 * c)]], q % 2 ? 0xf0a3c0 : 0xe681aa, [c * 0.6, 1, s * 0.6])
          }
        else g.egg(x, y + 0.06, z, 0.15, 0.09, 0.15, 0xe88fb2, 0xe88fb2, 0, 5, 3)
      }
    })
  // reeds and cattails, man-high
  const reeds = (rich) =>
    wildShape((g) => {
      const n = rich ? 17 : 6
      for (let i = 0; i < n; i++) {
        const a = i * 2.4,
          r = 0.36 * Math.sqrt((i + 0.5) / n),
          x = cos(a) * r,
          z = sin(a) * r,
          h = 1.15 + 0.85 * dice(i, 1, 7),
          lean = 0.12 + 0.3 * dice(i, 2, 7),
          w = rich ? 0.022 : 0.06,
          c = cos(a + 0.4),
          s = sin(a + 0.4),
          tint = [0x6f8f3a, 0x5f8233, 0x86993f][i % 3],
          at = (t, side) => [x + c * lean * h * t * t - s * w * side * (1 - 0.75 * t), h * (t - 0.12 * t * t * lean), z + s * lean * h * t * t + c * w * side * (1 - 0.75 * t)]
        g.leaf([at(0, 1), at(0, -1), at(0.55, -1), at(0.55, 1)], tint, [c * 0.5, 0.8, s * 0.5], 0.62)
        g.leaf([at(0.55, 1), at(0.55, -1), at(1, 0)], tint, [c * 0.4, 1, s * 0.4])
      }
      for (let i = 0; i < (rich ? 4 : 1); i++) {
        const x = 0.2 * cos(i * 1.9),
          z = 0.2 * sin(i * 1.9),
          h = 1.5 + 0.2 * i
        g.tube([[x, 0, z, 0.012], [x * 1.3, h, z * 1.3, 0.009]], 0x7c8f45, 3)
        g.tube([[x * 1.3, h, z * 1.3, 0.005], [x * 1.32, h + 0.03, z * 1.32, 0.035], [x * 1.34, h + 0.24, z * 1.34, 0.035], [x * 1.36, h + 0.27, z * 1.36, 0.005]], 0x6a4326, rich ? 6 : 3)
      }
    })
  const WHITE = 0xfafaf5,
    egretLegs = 0x23241f
  wild = {
    plants: [
      { rich: herd(hyacinth(true), WILD.most, wildMat(0.0002, 0.0005)), plain: herd(hyacinth(false), WILD.many, wildMat(0.0002, 0.0005)) },
      { rich: herd(lotus(true), 90, wildMat(0.0005, 0.0003)), plain: herd(lotus(false), 260, wildMat(0.0005, 0.0003)) },
      { rich: herd(reeds(true), WILD.most, wildMat(0.0009, 0)), plain: herd(reeds(false), WILD.many, wildMat(0.0009, 0)) },
    ],
    // an egret in pieces: standing, flying, its neck (from the breast), the two halves of a wing (from the shoulder,
    // from its wrist)
    stands: herd(
      wildShape((g) => {
        for (const s of [-1, 1]) {
          g.tube([[-0.01, 0, 0.032 * s, 0.009], [-0.03, 0.17, 0.032 * s, 0.009], [-0.02, 0.34, 0.03 * s, 0.013]], egretLegs, 4)
          g.leaf([[-0.03, 0.004, 0.032 * s], [0.06, 0.004, 0.012 * s], [0.07, 0.004, 0.052 * s]], egretLegs)
          g.egg(-0.07, 0.405, 0.05 * s, 0.17, 0.062, 0.03, 0xeeeee8, 0xd9d9d2, 0.42, 7, 4)
        }
        g.egg(-0.04, 0.4, 0, 0.17, 0.078, 0.068, WHITE, 0xdcdcd6, 0.45)
        g.leaf([[-0.16, 0.35, 0.04], [-0.16, 0.35, -0.04], [-0.31, 0.25, -0.03], [-0.31, 0.25, 0.03]], WHITE)
      }),
      26, undefined, true,
    ),
    flies: herd(
      wildShape((g) => {
        g.egg(0, 0, 0, 0.2, 0.062, 0.066, WHITE, 0xdcdcd6, 0.04)
        for (const s of [-1, 1]) g.tube([[-0.14, -0.02, 0.02 * s, 0.011], [-0.34, -0.035, 0.016 * s, 0.008], [-0.52, -0.03, 0.014 * s, 0.007]], egretLegs, 3)
        g.leaf([[-0.16, 0.01, 0.04], [-0.16, 0.01, -0.04], [-0.33, 0, -0.06], [-0.33, 0, 0.06]], WHITE)
      }),
      14, undefined, true,
    ),
    necks: herd(
      wildShape((g) => {
        g.tube([[-0.02, -0.03, 0, 0.034], [0.055, 0.05, 0, 0.026], [0.075, 0.12, 0, 0.02], [0.03, 0.2, 0, 0.017], [0.02, 0.27, 0, 0.016], [0.05, 0.325, 0, 0.018]], WHITE, 6)
        g.egg(0.07, 0.338, 0, 0.044, 0.023, 0.02, WHITE, WHITE, 0, 7, 4)
        g.tube([[0.1, 0.337, 0, 0.011], [0.215, 0.318, 0, 0.002]], [0xe9b23c, 0xc98a22], 4)
        for (const s of [-1, 1]) g.egg(0.084, 0.345, 0.0185 * s, 0.006, 0.006, 0.003, 0x1c1c18, 0x1c1c18, 0, 4, 2)
      }),
      40, undefined, true,
    ),
    wings: herd(
      wildShape((g) => {
        g.leaf([[0.075, 0.01, 0], [0.105, 0.03, 0.13], [0.09, 0.02, 0.27], [-0.1, 0.005, 0.27], [-0.12, 0, 0.12], [-0.11, 0, 0]], WHITE)
      }),
      28, undefined, true,
    ),
    tips: herd(
      wildShape((g) => {
        g.leaf([[0.09, 0, 0], [0.075, 0.005, 0.12], [0, 0, 0.29], [-0.06, 0, 0.25], [-0.1, 0, 0.12], [-0.1, 0, 0]], 0xf4f4ee)
      }),
      28, undefined, true,
    ),
    ducks: herd(
      wildShape((g) => {
        g.egg(0, 0.05, 0, 0.21, 0.085, 0.105, 0xffffff, 0xd8d8d2, 0.1)
        g.leaf([[-0.15, 0.1, 0.05], [-0.15, 0.1, -0.05], [-0.29, 0.17, -0.02], [-0.29, 0.17, 0.02]], 0xffffff)
        for (const s of [-1, 1]) g.egg(-0.03, 0.085, 0.075 * s, 0.15, 0.05, 0.035, 0xeeeeea, 0xd0d0ca, 0.12, 6, 4)
        g.tube([[0.12, 0.07, 0, 0.05], [0.175, 0.15, 0, 0.032], [0.18, 0.24, 0, 0.032]], 0xffffff, 6)
        g.egg(0.195, 0.265, 0, 0.052, 0.044, 0.038, 0xffffff, 0xf2f2ec, 0, 7, 4)
        g.egg(0.262, 0.255, 0, 0.04, 0.012, 0.022, 0xf0a32c, 0xd98a1e, -0.1, 5, 3)
      }),
      40, undefined, true,
    ),
    leaps: herd(
      wildShape((g) => {
        g.egg(0, 0, 0, 0.17, 0.052, 0.026, 0x8f9c92, 0xe9eee8, 0, 7, 5)
        g.leaf([[-0.15, 0, 0], [-0.24, 0.06, 0], [-0.21, 0, 0], [-0.24, -0.06, 0]], 0x8a9488, [0, 0, 1])
      }),
      6,
    ),
    // what the people at the water hold: a pole (its tip hangs a little), a line, a float; and a bucket
    poles: herd(
      wildShape((g) => {
        const pts = []
        for (let i = 0; i <= 9; i++) {
          const t = i / 9
          pts.push([-0.45 + 4.15 * t, -0.16 * t ** 3, 0, mix(0.017, 0.004, t)])
        }
        g.tube(pts, pts.map((_, i) => (i % 2 ? 0xc79d4c : 0xb08a44)), 4)
      }),
      14, undefined, true,
    ),
    threads: herd(wildShape((g) => g.tube([[0, 0, 0, 0.004], [0, 1, 0, 0.004]], 0xeef3f0, 3), 1), 14, wildMat(0, 0)),
    floats: herd(
      wildShape((g) => {
        g.egg(0, 0.02, 0, 0.045, 0.06, 0.045, 0xd8301c, 0xf1eee2, 0, 6, 4)
        g.tube([[0, 0.07, 0, 0.008], [0, 0.17, 0, 0.007]], 0xffae15, 4)
      }),
      14,
    ),
    pails: herd(
      wildShape((g) => {
        g.tube([[0, 0, 0, 0.13], [0, 0.29, 0, 0.17]], 0x2a6fa8, 10)
        g.tube([[0, 0.29, 0, 0.172], [0, 0.305, 0, 0.18]], 0x62a6d8, 10)
        g.leaf(Array.from({ length: 10 }, (_, i) => [cos((i / 10) * TAU) * 0.15, 0.2, sin((i / 10) * TAU) * 0.15]), 0x4f7f8a)
      }),
      14, undefined, true,
    ),
    lizards: [],
  }
  // (with their colours from the start: a shader that is changed later is built again, in the middle of the drive)
  for (let i = 0; i < wild.ducks.instanceMatrix.count; i++) wild.ducks.setColorAt(i, DUCKS[0])
  // (its body bends as it goes: each of the two that you can see at a time has a shape of its own)
  for (let i = 0; i < 2; i++) {
    const m = new T.Mesh(monitorShape(), wildMat(0, 0))
    m.frustumCulled = false
    m.castShadow = m.receiveShadow = true
    m.visible = false
    m.rest = m.geometry.attributes.position.array.slice()
    wildThings.add(m)
    wild.lizards.push(m)
  }
}
// a water monitor, nearly two metres of it: snout ahead (+x), dark, with rows of small pale spots across its back and a
// ringed tail
function monitorShape() {
  return wildShape((g) => {
    const body = [
        [0.6, 0.075, 0.01, 0.016], [0.565, 0.08, 0.026, 0.032], [0.5, 0.093, 0.038, 0.046], [0.44, 0.1, 0.042, 0.052], [0.38, 0.1, 0.039, 0.044], [0.27, 0.1, 0.046, 0.052], [0.14, 0.1, 0.066, 0.09], [-0.02, 0.098, 0.074, 0.112],
        [-0.18, 0.095, 0.07, 0.1], [-0.3, 0.09, 0.056, 0.07], [-0.46, 0.08, 0.05, 0.042], [-0.7, 0.062, 0.044, 0.03], [-0.95, 0.045, 0.034, 0.02], [-1.18, 0.032, 0.02, 0.012], [-1.36, 0.024, 0.006, 0.004],
      ],
      // (its girth at any place between those)
      girth = (x) => {
        let i = 1
        while (i < body.length - 1 && body[i][0] > x) i++
        const p = body[i - 1],
          q = body[i],
          t = (p[0] - x) / (p[0] - q[0])
        return p.map((v, k) => mix(v, q[k], t))
      },
      rows = [0.6, 0.575, 0.53, 0.47, 0.42, 0.37, 0.31]
    for (let x = 0.255; x > -1.36; x -= x < -0.5 ? 0.075 : 0.045) rows.push(x)
    rows.push(-1.36)
    const n = 10
    for (let i = 1; i < rows.length; i++) {
      const [x0, y0, a0, b0] = girth(rows[i - 1]),
        [x1, y1, a1, b1] = girth(rows[i]),
        tail = x0 < -0.5
      for (let k = 0; k < n; k++) {
        const p = (k / n) * 2 * PI,
          q = ((k + 1) / n) * 2 * PI,
          m = (p + q) / 2,
          spot = x0 < 0.3 && sin(m) > -0.4 && (tail ? i % 3 === 0 : i % 3 === 0 && k % 2 === (i % 2)),
          ink = sin(m) < -0.5 ? 0x7d7658 : spot ? 0x7a7146 : [0x2e2d25, 0x35332a, 0x302f27][(i * 7 + k * 3) % 3]
        g.leaf([[x0, y0 + sin(p) * a0, cos(p) * b0], [x1, y1 + sin(p) * a1, cos(p) * b1], [x1, y1 + sin(q) * a1, cos(q) * b1], [x0, y0 + sin(q) * a0, cos(q) * b0]], ink, [0, sin(m) + 0.25, cos(m)])
      }
    }
    for (const s of [-1, 1]) g.egg(0.52, 0.118, 0.034 * s, 0.009, 0.008, 0.006, 0x14140f, 0x14140f, 0, 5, 3)
    for (const [x, f] of [[0.15, 1], [-0.26, -1]]) for (const s of [-1, 1]) {
      g.tube([[x, 0.09, 0.07 * s, 0.032], [x + 0.03 * f, 0.075, 0.17 * s, 0.024], [x + 0.06, 0.012, 0.22 * s, 0.018]], 0x35332a, 5)
      g.leaf([[x + 0.03, 0.008, 0.2 * s], [x + 0.15, 0.006, 0.2 * s], [x + 0.13, 0.006, 0.27 * s]], 0x2b2a22)
    }
  })
}

// ---- where things stand and live ----
let shoreLife = null
function settleShores() {
  if (shoreLife) return
  const cells = new Map(),
    life = (shoreLife = { cells, perches: [], birds: [], flocks: [], lizards: [], anglers: [], rafts: [], count: [0, 0, 0] }),
    keep = (x, z, list, what) => {
      const k = cellKey(Math.floor(x), Math.floor(z))
      if (!cells.has(k)) cells.set(k, { plants: [], perches: [] })
      cells.get(k)[list].push(what)
    },
    // (piers with their boats, ladders and the market stay free)
    taken = (x, z, r = 0) => {
      for (const p of piers) {
        if (Math.abs(p.x - x) > 0.8 || Math.abs(p.z - z) > 0.8) continue
        const [u, d] = pierLocal(p, x, z),
          { reach, out } = p.shape
        if (p.market ? hypot(p.x - x, p.z - z) < 1.9 : u > reach[0] - 0.1 - r && u < reach[1] + 0.1 + r && d > -0.1 && d < out + 0.12 + r) return true
      }
      return !!ladderNear(x, z, 0.07 + r) || (khlongHae && hypot(khlongHae.x - x, khlongHae.z - z) < 1.8)
    },
    plant = (kind, x, z, size) => {
      const [i, j] = [Math.floor(x * 911), Math.floor(z * 877)]
      keep(x, z, 'plants', { kind, x, z, a: dice(i, j, 1) * 6.28, k: size * (0.75 + 0.5 * dice(i, j, 2)), ox: 0, oz: 0, vx: 0, vz: 0 })
      life.count[kind]++
    }
  let lastAngler = 0
  for (const { row } of shores)
    row.forEach((p, i) => {
      const q = row[(i + 1) % row.length]
      if (!p.l || p.none || Math.abs(p.x) > W / 2 - 0.7 || Math.abs(p.z) > D / 2 - 0.7) return
      const pond = !!p.of?.points,
        steps = max(1, Math.round(p.l / 0.045))
      for (let k = 0; k < steps; k++) {
        const t = (k + 0.5) / steps,
          x = mix(p.x, q.x, t),
          z = mix(p.z, q.z, t),
          // (the water lies along +n)
          at = (d) => [x + p.nx * d, z + p.nz * d],
          own = dice(Math.floor(x * 997), Math.floor(z * 991), 3),
          near_ = at(0.05)
        const weeds = own < 0.62 ? murmur(x, z, 1.7, 11) : 0,
          tall = !p.stone && own < 0.75 && murmur(x, z, 1.1, 12) > 0.5,
          pads = pond && own > 0.5 && murmur(x, z, 2.6, 13) > 0.5,
          green = weeds > (p.stone ? 0.66 : 0.52)
        if (!(tall || pads || green) || onRoad(x, z) || onRoad(...near_) || taken(...near_)) continue
        if (tall) plant(2, ...at(0.054 + 0.02 * dice(k, i, 4)), 0.95)
        if (pads) for (const d of [0.1, 0.17, 0.25]) if (dice(k, i, d * 100) < 0.6 && shoreAt(...at(d)) < -0.07) plant(1, ...at(d), 1.05)
        if (green && shoreAt(...at(0.14)) < -0.05)
          for (let r = 0; r < (weeds > 0.7 ? 2 : 1); r++) {
            const d = (p.stone ? 0.022 : 0.086) + r * 0.036 + 0.012 * dice(i, k, 5)
            if (!pond || d < 0.1) plant(0, ...at(d), 0.9)
          }
      }
      // where an egret likes to stand: in the shallows of a bank, on the edge of a wall
      if (dice(i, row.length, 6) < min(0.8, p.l * 1.1)) {
        const x = (p.x + q.x) / 2,
          z = (p.z + q.z) / 2,
          d = p.stone ? -0.005 : 0.075,
          [a, b] = [x + p.nx * d, z + p.nz * d]
        if (!onRoad(a, b) && !taken(a, b) && !onRoad(x + p.nx * 0.1, z + p.nz * 0.1)) {
          const perch = { x: a, z: b, y: p.stone ? 0.0034 : LEVEL - 0.0042, h: atan2(-p.nz, p.nx), by: null }
          life.perches.push(perch)
          keep(a, b, 'perches', perch)
        }
      }
      // people who fish: on the bank or behind the railing, near a street
      lastAngler += p.l
      if (lastAngler > 4.5 && p.l > 0.1) {
        const x = (p.x + q.x) / 2 - p.nx * (p.stone ? 0.034 : 0.016),
          z = (p.z + q.z) / 2 - p.nz * (p.stone ? 0.034 : 0.016)
        let street = 0
        for (let e = 0.05; e < 0.9 && !street; e += 0.06) if (onRoad(x - p.nx * e, z - p.nz * e)) street = e
        if (!street || taken((p.x + q.x) / 2, (p.z + q.z) / 2, 0.06) || asphaltAt(x, z) || buildingAt(x, z) || solid(x, z, 1, 0.003) || stakeNear(x, z, 0.02) || openWater(x + p.nx * 0.14, z + p.nz * 0.14) < 0.03) return
        lastAngler = dice(i, row.length, 7) < 0.3 ? 4.42 : -dice(i, row.length, 8) * 3
        life.anglers.push({ x, z, h: atan2(-p.nz, p.nx) + (dice(i, 1, 9) - 0.5) * 0.5, u: null, id: life.anglers.length })
      }
    })
  // one egret to three or four places
  for (const [i, p] of life.perches.entries()) if (dice(i, 2, 14) < 0.3) life.birds.push((p.by = newEgret(p, i)))
  // rafts that drift down the middle
  for (const c of courses) for (let n = 1; n < c.L - 1; n += 3 + 7 * dice(Math.floor(n * 10), c.ri, 15)) life.rafts.push({ c, n, off: (dice(Math.floor(n * 10), c.ri, 16) - 0.5) * c.wide * 0.7, v: 0.006 + 0.006 * dice(Math.floor(n * 10), c.ri, 17), k: 0.8 + 0.6 * dice(Math.floor(n * 10), c.ri, 18), a: n * 5, kind: 0, x: 0, z: 0, ox: 0, oz: 0, vx: 0, vz: 0 })
  // ducks: on the ponds, and on quiet water beside a bank
  for (const [i, p] of life.perches.entries()) {
    const at = [p.x + cos(p.h) * 0.12, p.z - sin(p.h) * 0.12],
      deep = openWater(...at)
    if (deep < 0.1 || p.y > -0.02) continue
    const pond = !!shore?.points,
      near_ = life.flocks.some((f) => hypot(f.x - at[0], f.z - at[1]) < (pond ? 3 : 9))
    if (near_ || (!pond && dice(i, 5, 19) < 0.8)) continue
    const n = 3 + Math.floor(dice(i, 6, 20) * 5),
      brown = dice(i, 7, 21)
    life.flocks.push({ x: at[0], z: at[1], x0: at[0], z0: at[1], next: 0, ducks: Array.from({ length: n }, (_, k) => ({ x: at[0] + (dice(k, i, 22) - 0.5) * 0.08, z: at[1] + (dice(k, i, 23) - 0.5) * 0.08, h: dice(k, i, 24) * 6, v: 0, tx: at[0], tz: at[1], again: 0, wet: 0, k: 0.85 + 0.3 * dice(k, i, 25), tint: brown < 0.45 ? 0 : brown < 0.75 ? 1 : dice(k, i, 26) < 0.5 ? 0 : 1 })) })
  }
  // water monitors: on the earth banks, far apart
  for (const [i, p] of life.perches.entries())
    if (p.y < -0.02 && !p.by && !life.lizards.some((l) => hypot(l.x - p.x, l.z - p.z) < 9)) life.lizards.push({ x: p.x - cos(p.h) * 0.026, z: p.z + sin(p.h) * 0.026, y: 0, h: p.h + (dice(i, 3, 27) < 0.5 ? 1 : -1) * 1.2, home: p, state: 'bask', t: dice(i, 4, 28) * 20, v: 0, beat: 0, wet: 0, turn: 0 })
}
dressing.push(settleShores)

// ---- egrets: they stand and stab at the water; come too close and they are off, over the canal to another place ----
function newEgret(p, i) {
  return { i, x: p.x, y: p.y, z: p.z, h: p.h + (dice(i, 1, 29) - 0.5) * 2, at: p, fly: null, k: 0.95 + 0.35 * dice(i, 2, 30), next: dice(i, 3, 31) * 6, stab: 0, look: 0, flap: 0, wing: 0, bank: 0 }
}
// everything within r of a point is startled
function shoo(x, z, r) {
  if (!shoreLife) return
  for (const b of shoreLife.birds) if (!b.fly && !b.off && hypot(b.x - x, b.z - z) < r) b.off = time + Math.random() * 0.35
}
function takeOff(b, from) {
  const { cells } = shoreLife,
    bx = Math.floor(b.x),
    bz = Math.floor(b.z)
  let best = null,
    score = -1e9
  for (let i = bx - 5; i <= bx + 5; i++)
    for (let j = bz - 5; j <= bz + 5; j++)
      for (const p of cells.get(cellKey(i, j))?.perches || []) {
        const d = hypot(p.x - b.x, p.z - b.z),
          away = from ? hypot(p.x - from.x, p.z - from.z) : 9
        if (p.by || d < 0.9 || away < 0.8) continue
        const s = -Math.abs(d - 2.4) + min(away, 3) * 0.5 + Math.random() * 1.2
        if (s <= score) continue
        // not through houses on the way
        let ok = true
        for (let q = 0.15; ok && q < 1; q += 0.17) {
          const o = buildingAt(mix(b.x, p.x, q), mix(b.z, p.z, q))
          if (o && o.top > 0.1) ok = false
        }
        if (ok) {
          best = p
          score = s
        }
      }
  b.off = 0
  if (!best) return void (b.next = time + 2)
  if (b.at) b.at.by = null
  best.by = b
  b.at = best
  const d = hypot(best.x - b.x, best.z - b.z),
    // away from what frightened it at first
    a = from ? atan2(-(b.z - from.z), b.x - from.x) : atan2(-(best.z - b.z), best.x - b.x),
    side = either(0.25) * d,
    ux = (best.x - b.x) / d,
    uz = (best.z - b.z) / d
  b.fly = {
    t: 0,
    s: 0,
    p: [
      [b.x, b.z],
      [b.x + cos(a) * min(0.5, d * 0.35), b.z - sin(a) * min(0.5, d * 0.35)],
      [best.x - ux * d * 0.3 - uz * side, best.z - uz * d * 0.3 + ux * side],
      [best.x, best.z],
    ],
    y0: b.y,
    y1: best.y,
    high: clamp(0.07 + d * 0.06, 0.1, 0.3),
    long: d * 1.12 + 0.1,
    v: 0.05,
  }
  if (hypot(b.x - focus[0], b.z - focus[1]) < 1.2 && b.y < LEVEL + 0.005) ring(b.x, b.z, 0.012, 1.2, 0.35)
}
const birdM = new T.Matrix4(),
  birdN = new T.Matrix4(),
  birdQ = new T.Matrix4(),
  birdE = new T.Euler(0, 0, 0, 'YZX')
function egret(b, dt, bother) {
  const S = wild
  if (b.fly) {
    const f = b.fly,
      { p } = f
    f.t += dt
    const left = 1 - f.s,
      pace = min(0.24, 0.06 + f.t * 0.22, 0.055 + left * f.long * 0.5)
    f.v = f.v + (pace - f.v) * min(1, dt * 4)
    f.s = min(1, f.s + (f.v * dt) / f.long)
    const s = f.s,
      q = 1 - s,
      w = [q * q * q, 3 * q * q * s, 3 * q * s * s, s * s * s],
      x = w[0] * p[0][0] + w[1] * p[1][0] + w[2] * p[2][0] + w[3] * p[3][0],
      z = w[0] * p[0][1] + w[1] * p[1][1] + w[2] * p[2][1] + w[3] * p[3][1],
      rise = smoothstep(clamp(s / 0.3, 0, 1)) * (1 - smoothstep(clamp((s - 0.5) / 0.5, 0, 1))),
      y = mix(f.y0, f.y1, s) + f.high * rise + 0.012 * smoothstep(clamp(f.t / 0.25, 0, 1)) * (1 - smoothstep(clamp((s - 0.93) / 0.07, 0, 1))),
      dx = x - b.x,
      dz = z - b.z,
      climb = y - b.y
    if (hypot(dx, dz) > 1e-6) {
      const to = atan2(-dz, dx),
        turn = wrapped(to - b.h)
      b.h += turn * min(1, dt * 7)
      b.bank += (clamp(-turn * 2.4, -0.7, 0.7) - b.bank) * min(1, dt * 4)
    }
    b.nose = (b.nose || 0) + (clamp(climb / max(1e-5, hypot(dx, dz)), -0.5, 0.8) + (left < 0.12 ? 0.75 : 0) - (b.nose || 0)) * min(1, dt * 6)
    b.x = x
    b.y = y
    b.z = z
    // hard beats at first and at the end, long ones on the way, and a glide now and then
    const hard = f.t < 1.1 || left < 0.16,
      glide = !hard && climb < 0.0002 && sin(time * 0.9 + b.i) > 0.1,
      amp = glide ? 0.1 : hard ? 0.95 : 0.62
    b.amp = (b.amp ?? 0.9) + (amp - (b.amp ?? 0.9)) * min(1, dt * 5)
    b.flap += dt * (hard ? 21 : 13.5)
    const up = 0.16 + b.amp * sin(b.flap),
      bend = -0.12 + b.amp * 0.75 * sin(b.flap - 0.9),
      k = b.k
    birdE.set(b.bank, b.h, b.nose)
    birdM.makeRotationFromEuler(birdE).scale(qa.set(k, k, k)).setPosition(b.x, b.y + 0.012, b.z)
    herdOf(S.flies, birdM)
    // the neck drawn in
    birdN.makeRotationZ(-0.5).scale(qa.set(0.9, 0.52, 1)).setPosition(0.13 * MAN, 0.02 * MAN, 0)
    herdOf(S.necks, birdQ.multiplyMatrices(birdM, birdN))
    for (const s_ of [1, -1]) {
      birdN.makeRotationX(-up * s_).scale(qa.set(1, 1, s_)).setPosition(0.02 * MAN, 0.035 * MAN, 0.045 * s_ * MAN)
      birdQ.multiplyMatrices(birdM, birdN)
      herdOf(S.wings, birdQ)
      birdN.makeRotationX(-bend).setPosition(0, 0.02 * MAN, 0.268 * MAN)
      herdOf(S.tips, birdQ.multiply(birdN))
    }
    if (s >= 1) {
      b.fly = null
      b.next = time + 1 + Math.random() * 4
      b.nose = b.bank = b.amp = 0
      b.y = b.at.y
      if (b.y < LEVEL + 0.005 && hypot(b.x - focus[0], b.z - focus[1]) < 1.5) ring(b.x, b.z, 0.01, 1, 0.35)
    }
    return
  }
  // what comes near: you, a car at speed, a boat
  if (!b.off)
    for (const o of bother) {
      const d = hypot(o.x - b.x, o.z - b.z)
      if (d < o.r) b.off = time + Math.random() * 0.12
    }
  if (b.off && time > b.off) return takeOff(b, bother[0])
  if (time > b.next) {
    b.next = time + 1.6 + Math.random() * 5
    const r = Math.random()
    if (r < 0.45) b.stab = 1
    else if (r < 0.8) b.to = b.h + either(1.1)
    else b.look = either(0.7)
  }
  if (b.to !== undefined) b.h += clamp(wrapped(b.to - b.h), -1.4 * dt, 1.4 * dt)
  // down slowly, a wait, and then very quick
  if (b.stab > 0) b.stab = max(0, b.stab - dt * (b.stab > 0.45 ? 0.5 : b.stab > 0.3 ? 2.4 : 0.8))
  const s = b.stab,
    lean = s <= 0 ? 0 : s > 0.45 ? 0.55 * smoothstep((1 - s) / 0.55) : s > 0.3 ? mix(0.55, 1.75, (0.45 - s) / 0.15) : 1.75 * smoothstep(s / 0.3)
  if (lean > 1.6 && !b.dipped) {
    b.dipped = true
    if (b.y < LEVEL + 0.006) ring(b.x + cos(b.h) * 0.011, b.z - sin(b.h) * 0.011, 0.007, 0.9, 0.4)
  } else if (lean < 0.3) b.dipped = false
  b.look *= Math.exp(-0.25 * dt)
  const k = b.k
  setDown(S.stands, b.x, b.y, b.z, b.h, k)
  birdM.makeRotationY(b.h).scale(qa.set(k, k, k)).setPosition(b.x, b.y, b.z)
  birdE.set(0, b.look, -lean)
  birdN.makeRotationFromEuler(birdE).setPosition(0.09 * MAN, 0.44 * MAN, 0)
  herdOf(S.necks, birdQ.multiplyMatrices(birdM, birdN))
}

// ---- ducks: they keep together, and paddle off when something comes ----
const DUCKS = [new T.Color(0xffffff), new T.Color(0x9a7a58)]
function paddleOn(f, dt, bother) {
  if (time > f.next) {
    f.next = time + 5 + Math.random() * 9
    const a = Math.random() * 6.3,
      r = 0.15 + Math.random() * 0.35,
      x = f.x0 + cos(a) * r,
      z = f.z0 + sin(a) * r
    if (openWater(x, z) > 0.06) {
      f.x = x
      f.z = z
    }
  }
  const [o] = bother
  for (const d of f.ducks) {
    const scared = o && hypot(o.x - d.x, o.z - d.z) < o.r * 1.1
    if (scared) {
      const a = atan2(d.z - o.z, d.x - o.x) + either(0.4)
      d.tx = d.x + cos(a) * 0.2
      d.tz = d.z + sin(a) * 0.2
      d.again = time + 1.4
      d.rush = time + 1.6
    } else if (time > d.again || hypot(d.tx - d.x, d.tz - d.z) < 0.01) {
      d.again = time + 2 + Math.random() * 6
      const still = Math.random() < 0.35
      d.tx = still ? d.x : f.x + either(0.09)
      d.tz = still ? d.z : f.z + either(0.09)
    }
    const far = hypot(d.tx - d.x, d.tz - d.z),
      want = far < 0.012 ? 0 : time < (d.rush || 0) ? 0.055 : 0.013
    d.v += (want - d.v) * min(1, dt * 2.2)
    if (far > 0.006) d.h += clamp(wrapped(atan2(-(d.tz - d.z), d.tx - d.x) - d.h), -2.6 * dt, 2.6 * dt)
    for (const q of f.ducks)
      if (q !== d) {
        const dx = d.x - q.x,
          dz = d.z - q.z,
          l = hypot(dx, dz) || 1
        if (l < 0.014) {
          d.x += (dx / l) * dt * 0.012
          d.z += (dz / l) * dt * 0.012
        }
      }
    const x = d.x + cos(d.h) * d.v * dt,
      z = d.z - sin(d.h) * d.v * dt
    if (openWater(x, z, -1) > 0.012) {
      d.x = x
      d.z = z
    } else {
      d.tx = f.x0
      d.tz = f.z0
      d.again = time + 3
      d.h += 1.6 * dt
    }
    // (the arrow of ripples that a duck draws; rings round it when it only sits there)
    if (d.v > 0.006 && Math.abs(d.x - focus[0]) + Math.abs(d.z - focus[1]) < 1.8) wake(d, d.x, d.z, d.h, d.v, dt, DUCK)
    d.wet -= dt * 0.3
    if (d.wet < 0) {
      d.wet = 1
      if (d.v < 0.006) ring(d.x, d.z, 0.007, 1.2, 0.26)
    }
    const i = setDown(wild.ducks, d.x, LEVEL - 0.0004 + 0.0004 * sin(time * 2.1 + d.k * 40), d.z, d.h + 0.05 * sin(time * 3 + d.k * 90), d.k)
    if (i >= 0) wild.ducks.setColorAt(i, DUCKS[d.tint])
  }
}

// ---- a water monitor: it lies on the bank until you are too close, slides into the water and swims off ----
function monitorLives(l, dt, bother, mesh) {
  const you = bother[0],
    far = you ? hypot(you.x - l.x, you.z - l.z) : 9
  l.t += dt
  let want = 0,
    way = l.h
  const deep = -shoreAt(l.x, l.z)
  if (l.state === 'bask') {
    if (far < (you?.r || 0) * 1.25 || l.t > 70 + 40 * dice(Math.floor(l.x * 100), 1, 32)) {
      l.state = 'go'
      l.t = 0
      l.fast = far < 1
    }
  } else if (l.state === 'go') {
    // down the bank and in
    const [ax, az] = ashoreFrom(l.x, l.z)
    way = atan2(az, -ax)
    want = l.fast ? 0.1 : 0.03
    if (deep > 0.09) {
      l.state = 'swim'
      l.t = 0
      l.turn = either(1.2)
      if (l.fast && far < 3) splash(l.x, l.z, 0.12, 0.012)
      else ring(l.x, l.z, 0.02, 1.4, 0.5)
    }
  } else if (l.state === 'swim') {
    want = l.t < 2.5 && l.fast ? 0.06 : 0.028
    // along the water, turning away from the banks
    way = l.h + 0.25 * sin(time * 0.4 + l.beat * 0.01)
    const ahead = openWater(l.x + cos(l.h) * 0.12, l.z - sin(l.h) * 0.12, -1)
    if (ahead < 0.07) {
      const [ax, az] = ashoreFrom(l.x, l.z)
      way = atan2(az, -ax) + l.turn
    } else if (Math.random() < dt * 0.1) l.turn = -l.turn
    if (l.t > 16 && far > 0.6 && deep < 0.14 && !shore?.stone && shore && !onRoad(l.x, l.z)) {
      l.state = 'land'
      l.t = 0
    }
  } else {
    const [ax, az] = ashoreFrom(l.x, l.z)
    way = atan2(-az, ax)
    want = 0.02
    if (deep < 0.042 || shore?.stone) {
      l.state = shore?.stone ? 'swim' : 'bask'
      l.t = 0
    } else if (l.t > 9 || far < 0.3) {
      l.state = 'swim'
      l.t = 0
    }
  }
  l.v += (want - l.v) * min(1, dt * 4)
  const turn = clamp(wrapped(way - l.h), -2.2 * dt, 2.2 * dt)
  l.h += l.state === 'bask' ? 0 : turn
  const x = l.x + cos(l.h) * l.v * dt,
    z = l.z - sin(l.h) * l.v * dt
  if (shoreAt(x, z) < -0.03) {
    l.x = x
    l.z = z
  } else if (l.state !== 'bask') l.h += 2 * dt * Math.sign(l.turn || 1)
  l.beat += dt * (l.v * 190 + (l.state === 'bask' ? 0.6 : 2))
  l.wet -= dt * (l.v * 40)
  const swims = -shoreAt(l.x, l.z) > 0.068
  if (swims) wake(l, l.x, l.z, l.h, l.v, dt, LIZARD)
  if (!mesh) return
  // drawn: along the slope on land, only its back and head above the water
  const e = 0.011,
    high = (k) => bankY(l.x + cos(l.h) * e * k, l.z - sin(l.h) * e * k) ?? bankAt(shoreAt(l.x + cos(l.h) * e * k, l.z - sin(l.h) * e * k), false),
    y = swims ? LEVEL - 0.003 + 0.0003 * sin(time * 1.7) : max(high(0), (high(1) + high(-1)) / 2),
    lie = swims ? 0 : atan2(high(1) - high(-1), 2 * e)
  l.y = l.y ? l.y + (y - l.y) * min(1, dt * 9) : y
  l.lie = (l.lie || 0) + (lie - (l.lie || 0)) * min(1, dt * 7)
  mesh.rotation.set(0, l.h, l.lie, 'YZX')
  mesh.position.set(l.x, l.y + 0.0004, l.z)
  mesh.visible = true
  const { array } = mesh.geometry.attributes.position,
    { rest } = mesh,
    amp = (l.state === 'bask' ? 0.03 : clamp(l.v * 5, 0.05, 0.24)) * MAN
  for (let i = 0; i < array.length; i += 3) {
    const u = rest[i] / MAN,
      back = max(0, 0.45 - u)
    array[i + 2] = rest[i + 2] + amp * back ** 1.3 * sin(u * 4.6 + l.beat)
  }
  mesh.geometry.attributes.position.needsUpdate = true
}

// ---- people who fish ----
const ANGLERS = 12
let anglerFolk = null,
  anglersAt = -9
// those nearest to you are there
function anglersCome() {
  const far = (q) => hypot(q.x - focus[0], q.z - focus[1]),
    want = shoreLife.anglers.filter((q) => far(q) < 4.6).sort((a, b) => far(a) - far(b)).slice(0, anglerFolk.length)
  for (const s of anglerFolk)
    if (s.q && !want.includes(s.q)) {
      s.u.visible = false
      delete s.u.knock
      s.u.blow = 0
      s.q.by = null
      s.q = null
    }
  for (const q of want) {
    if (q.by) continue
    const s = anglerFolk.find((s) => !s.q)
    if (!s) break
    s.q = q
    q.by = s
    q.e = 0.34
    q.next = time + 4 + Math.random() * 25
    q.up = 0
  }
}
function anglersSit(dt) {
  if (!anglerFolk) {
    anglerFolk = []
    for (let i = 0; i < ANGLERS; i++) {
      const cap = i % 3 === 0,
        woman = i % 4 === 1,
        u = walkers.add(SHIRTS[(i * 5) % SHIRTS.length], TROUSERS[(i * 3) % TROUSERS.length], woman ? WEAR.hair : cap ? WEAR.cap : 0)
      if (!u) break
      u.visible = false
      anglerFolk.push({ u, q: null })
    }
  }
  if (Math.abs(time - anglersAt) > 0.4) {
    anglersAt = time
    anglersCome()
  }
  for (const { u, q } of anglerFolk) {
    if (!q) continue
    const y = (q.y ??= floorAt(q.x, q.z))
    u.visible = true
    u.o.position.set(q.x, y, q.z)
    u.o.rotation.set(0, q.h + 0.05 * sin(time * 0.3 + q.id), 0)
    u.swing = u.lift = u.sit = 0
    if (u.knock) {
      u.blow = 0
      continue
    }
    // now and then the line comes up, is looked at, and goes back in
    if (time > q.next) {
      q.next = time + 14 + Math.random() * 30
      q.up = time + 2.6
    }
    const rise = time < q.up ? smoothstep(clamp((q.up - time) / 0.5, 0, 1)) * smoothstep(clamp((2.6 - (q.up - time)) / 0.45, 0, 1)) : 0
    q.e = 0.34 + 0.03 * sin(time * 0.7 + q.id * 3) + 0.62 * rise
    u.blow = POSES.one + highOf(q.e)
    const h = u.o.rotation.y,
      [a, b, c] = handAt('one', true, highOf(q.e)),
      x = q.x + (cos(h) * a + sin(h) * c) * MAN,
      yy = y + b * MAN,
      z = q.z + (-sin(h) * a + cos(h) * c) * MAN,
      reach = 3.7 * MAN,
      // (the tip hangs a little: the same as in its shape)
      tx = x + cos(h) * (cos(q.e) * reach + sin(q.e) * 0.16 * MAN),
      ty = yy + sin(q.e) * reach - cos(q.e) * 0.16 * MAN,
      tz = z - sin(h) * (cos(q.e) * reach + sin(q.e) * 0.16 * MAN)
    birdE.set(0, h, q.e)
    birdM.makeRotationFromEuler(birdE).setPosition(x, yy, z)
    herdOf(wild.poles, birdM)
    const down = max(LEVEL, ty - 2.9 * MAN * (1 - 0.25 * rise)),
      over = down > LEVEL ? 0.2 * MAN * sin(time * 2.4 + q.id) * rise : 0.35 * MAN,
      fx = tx + cos(h) * over,
      fz = tz - sin(h) * over
    if (down <= LEVEL !== q.wet) {
      q.wet = down <= LEVEL
      if (hypot(q.x - focus[0], q.z - focus[1]) < 2) ring(fx, fz, 0.012, 1.3, 0.45)
    }
    // the thread: from the float up to the tip
    qa.set(tx - fx, ty - down, tz - fz)
    const l = qa.length()
    birdM.makeRotationFromQuaternion(wildQ.setFromUnitVectors(UPWARD, qb.copy(qa).divideScalar(l)))
    birdM.scale(qb.set(MAN, l, MAN)).setPosition(fx, down, fz)
    herdOf(wild.threads, birdM)
    setDown(wild.floats, fx, down + (down <= LEVEL ? 0.0004 * sin(time * 2.6 + q.id) : 0), fz, 0, 1)
    if (q.id % 3) setDown(wild.pails, q.x + (cos(h) * -0.18 - sin(h) * 0.5) * MAN, y, q.z + (sin(h) * 0.18 - cos(h) * 0.5) * MAN, 0, 1)
  }
}
const wildQ = new T.Quaternion()

// ---- fish that leap ----
const leaping = []
let nextLeap = 0
function leapUp(dt) {
  if (time > nextLeap) {
    nextLeap = time + 0.5 + Math.random() * 1.8
    // somewhere ahead of the camera
    const a = camera_.h + either(0.6),
      r = 0.25 + Math.random() * 1.9,
      x = camera_.x + cos(a) * r,
      z = camera_.z - sin(a) * r
    if (openWater(x, z) > 0.05) {
      if (Math.random() < 0.3 && leaping.length < 5) {
        leaping.push({ x, z, h: Math.random() * 6.3, t: 0, long: 0.42 + Math.random() * 0.2, high: 0.012 + Math.random() * 0.014, far: 0.018 + Math.random() * 0.02, k: 0.7 + Math.random() * 0.9 })
        ring(x, z, 0.012, 1.2, 0.5)
        spray(x, z, 0.05, 4)
        plop(0.05, x, z)
      } else ring(x, z, 0.008 + Math.random() * 0.012, 1.6, 0.35)
    }
  }
  for (let i = leaping.length; i--; ) {
    const f = leaping[i]
    f.t += dt
    const g = f.t / f.long,
      x = f.x + cos(f.h) * f.far * g,
      z = f.z - sin(f.h) * f.far * g
    if (g >= 1) {
      leaping.splice(i, 1)
      ring(x, z, 0.016, 1.4, 0.55)
      spray(x, z, 0.06, 6)
      plop(0.08, x, z)
      continue
    }
    birdE.set(0, f.h, 1.1 * cos(PI * g))
    birdM.makeRotationFromEuler(birdE).scale(qa.set(f.k, f.k, f.k)).setPosition(x, LEVEL + f.high * 4 * g * (1 - g), z)
    herdOf(wild.leaps, birdM)
  }
}

// ---- plants around you: which of them are drawn, in full or in short; and what pushes through them ----
const camera_ = { x: 0, z: 0, h: 0 }
let greenAt = { x: 1e9, z: 1e9, t: -9 },
  around_ = []
function plantsNear() {
  const { x, z } = camera_,
    reach = min(WILD.far, chase.far * 0.26),
    r2 = reach * reach,
    n2 = WILD.near * WILD.near
  around_ = []
  const far = []
  for (let i = Math.floor(x - reach); i <= Math.floor(x + reach); i++)
    for (let j = Math.floor(z - reach); j <= Math.floor(z + reach); j++) {
      const c = shoreLife.cells.get(cellKey(i, j))
      if (!c) continue
      for (const p of c.plants) {
        const d = (p.x - x) ** 2 + (p.z - z) ** 2
        if (d < n2) around_.push(p)
        else if (d < r2) far.push(p)
      }
    }
  for (const { rich, plain } of wild.plants) rich.count = plain.count = 0
  for (const p of far) setDown(wild.plants[p.kind].plain, p.x + p.ox, LEVEL - (p.kind === 2 ? 0.004 : 0), p.z + p.oz, p.a, p.k)
  for (const { plain } of wild.plants) sent(plain)
}
function plantsMove(dt, bother) {
  let moved = false
  const push = bother.filter((o) => o.hull)
  for (const p of around_) {
    if (p.kind !== 2)
      for (const o of push) {
        const dx = p.x + p.ox - o.x,
          dz = p.z + p.oz - o.z
        if (Math.abs(dx) > 0.2 || Math.abs(dz) > 0.2) continue
        const c = cos(o.h),
          s = sin(o.h),
          u = dx * c - dz * s,
          w = dx * s + dz * c,
          room = o.wide + 0.016 * p.k
        if (Math.abs(u) > o.long + 0.01 || Math.abs(w) > room) continue
        // aside, and a little along with it
        const side = w >= 0 ? 1 : -1,
          out = (room - Math.abs(w)) * 6
        p.vx += (s * side * out + o.vx * 0.5 - p.vx) * min(1, dt * 8)
        p.vz += (c * side * out + o.vz * 0.5 - p.vz) * min(1, dt * 8)
      }
    if (p.vx || p.vz || p.ox || p.oz) {
      // (it is held by its roots, loosely)
      p.vx += (-p.ox * 0.5 - p.vx * 1.4) * dt
      p.vz += (-p.oz * 0.5 - p.vz * 1.4) * dt
      p.ox += p.vx * dt
      p.oz += p.vz * dt
      if (hypot(p.ox, p.oz) < 0.0004 && hypot(p.vx, p.vz) < 0.0004) p.ox = p.oz = p.vx = p.vz = 0
      moved = true
    }
  }
  return moved
}
// ---- small fish under water, only for whoever dives: a shoal that keeps out of your reach ----
const FRY = 34,
  fry = []
function fryShape() {
  return wildShape((g) => {
    g.egg(0, 0, 0, 0.085, 0.034, 0.014, 0x4f5a44, 0xc9cbb4, 0, 8, 6)
    for (const s of [-1, 1]) {
      g.leaf([[-0.075, 0, 0], [-0.135, 0.038, 0], [-0.118, 0, 0], [-0.135, -0.038, 0]], 0x8a5a3a, [0, 0.4, s])
      g.leaf([[0.02, 0.03, 0], [-0.045, 0.056, 0], [-0.055, 0.02, 0]], 0x6a5a40, [0, 0.4, s])
      g.egg(0.056, 0.008, 0.011 * s, 0.006, 0.006, 0.004, 0x101010, 0x101010, 0, 5, 3)
    }
  })
}
function shoal(dt) {
  const m = (wild.fry ||= herd(fryShape(), FRY)), p = drive.walker
  m.count = 0
  // (one of them, far down, so that the graphics card knows them before the first dive)
  if (!p?.swim?.under) {
    fry.length = 0
    setDown(m, focus[0], -3, focus[1], 0, 1)
    m.instanceMatrix.needsUpdate = true
    return
  }
  while (fry.length < FRY) {
    const school = fry.length % 4, a = school * 1.7 + 0.6 + either(0.25), r = 0.16 + 0.05 * school + either(0.03)
    fry.push({ x: p.x + cos(a) * r, z: p.z + sin(a) * r, y: -0.1 + 0.022 * Math.random(), h: a, v: 0.02, school, k: 0.75 + Math.random() * 0.9, t: Math.random() * 9 })
  }
  for (const f of fry) {
    f.t += dt
    let dx = p.x - f.x, dz = p.z - f.z
    const far = hypot(dx, dz), fright = far < 0.055 ? 1 : 0
    // far behind: it turns up again ahead of you, where it is too dim to see it come
    if (far > 0.62) {
      const a = -p.h + either(1.3)
      f.x = p.x + cos(a) * 0.52
      f.z = p.z + sin(a) * 0.52
      continue
    }
    const lead = fry[f.school],
      to = fright ? atan2(dz, -dx) : f === lead || far > 0.4 ? atan2(-dz, dx) + 1.35 * sin(f.t * 0.23 + f.school) : atan2(-(lead.z - f.z) - 0.02 * sin(f.t), lead.x - f.x)
    f.h += clamp(atan2(sin(to - f.h), cos(to - f.h)), -1, 1) * min(1, dt * (fright ? 9 : 1.6))
    f.v += ((fright ? 0.12 : 0.02 + 0.012 * sin(f.t * 1.3)) - f.v) * min(1, dt * 5)
    const x = f.x + cos(f.h) * f.v * dt, z = f.z - sin(f.h) * f.v * dt
    if (shoreAt(x, z) > -0.03) f.h += dt * 5
    else (f.x = x), (f.z = z)
    setDown(m, f.x, clamp(f.y + 0.004 * sin(f.t * 0.6), BED + 0.008, LEVEL - 0.012), f.z, f.h + 0.16 * sin(f.t * (9 + f.v * 160)), f.k)
  }
  m.instanceMatrix.needsUpdate = true
}
const lane4 = [0, 0, 0]
let wildAt = null
function wildLife(now) {
  const dt = clamp(now - (wildAt ?? now), 0, 0.1)
  wildAt = now
  const on = !!(drive && focus && shoreLife)
  if (wildThings.visible !== on) {
    wildThings.visible = on
    if (!on) {
      for (const s of anglerFolk || []) {
        s.u.visible = false
        if (s.q) s.q.by = null
        s.q = null
      }
      greenAt.t = -9
    }
  }
  if (!on) return
  if (!wild) wildShapes()
  shoal(dt)
  const e = chase.matrixWorld.elements
  camera_.x = chase.position.x
  camera_.z = chase.position.z
  camera_.h = atan2(e[10], -e[8])
  // you, your vehicle and the boats: who frightens and pushes
  const bother = [],
    foot = drive.mode !== 'car',
    you = foot ? drive.walker : drive.body
  if (you) {
    const v = foot ? you.v || 0 : hypot(you.vx, you.vz),
      hull = foot ? !!you.swim : !!(you.sea || you.unit.kind.boat)
    bother.push({ x: you.x, z: you.z, h: you.h, vx: foot ? cos(you.h) * v : you.vx, vz: foot ? -sin(you.h) * v : you.vz, long: foot ? 0.012 : you.long, wide: foot ? 0.008 : you.wide, hull, r: foot ? (fishing ? 0.09 : 0.13 + v * 0.9) : 0.13 + v * 0.35 })
  }
  for (const b of boatsNear(camera_.x, camera_.z, 1.8)) {
    if (b === you) continue
    const vx = b.vx || cos(b.h) * (b.v || 0) * (b.dir || 1),
      vz = b.vz || -sin(b.h) * (b.v || 0) * (b.dir || 1)
    bother.push({ x: b.x, z: b.z, h: b.h, vx, vz, long: b.long, wide: b.wide, hull: hypot(vx, vz) > 0.003, r: 0.05 + hypot(vx, vz) * 0.9 })
  }
  // plants
  const again = time - greenAt.t > 1.2 || time < greenAt.t || hypot(camera_.x - greenAt.x, camera_.z - greenAt.z) > 0.3
  if (again) {
    greenAt = { x: camera_.x, z: camera_.z, t: time }
    plantsNear()
  }
  const drift = shoreLife.rafts.filter((r) => {
    if (!nearFocus(r.c.box, 2)) return false
    r.n += r.v * dt
    if (r.n > r.c.L - 0.6) r.n = 0.6
    r.c.river.ride(r.c.from + r.n, r.off, lane4)
    r.x = lane4[0]
    r.z = lane4[1]
    return Math.abs(r.x - camera_.x) < WILD.near * 1.6 && Math.abs(r.z - camera_.z) < WILD.near * 1.6
  })
  around_.push(...drift)
  const moved = plantsMove(dt, bother)
  around_.length -= drift.length
  if (again || moved || drift.length || wild.drifted) {
    for (const { rich } of wild.plants) rich.count = 0
    for (const p of around_) setDown(wild.plants[p.kind].rich, p.x + p.ox, LEVEL - (p.kind === 2 ? 0.004 : 0), p.z + p.oz, p.a, p.k)
    for (const p of drift) setDown(wild.plants[0].rich, p.x + p.ox, LEVEL, p.z + p.oz, p.a + p.n * 0.7, p.k)
    for (const { rich } of wild.plants) sent(rich)
  }
  wild.drifted = drift.length > 0
  // animals and people
  const beasts = [wild.stands, wild.flies, wild.necks, wild.wings, wild.tips, wild.ducks, wild.leaps, wild.poles, wild.threads, wild.floats, wild.pails]
  for (const m of beasts) m.count = 0
  const R = min(WILD.far, chase.far * 0.26)
  for (const b of shoreLife.birds) if (Math.abs(b.x - camera_.x) < R && Math.abs(b.z - camera_.z) < R) egret(b, dt, bother)
  for (const f of shoreLife.flocks) if (Math.abs(f.x0 - camera_.x) < R * 0.8 && Math.abs(f.z0 - camera_.z) < R * 0.8) paddleOn(f, dt, bother)
  let k = 0
  for (const m of wild.lizards) m.visible = false
  for (const l of shoreLife.lizards) if (Math.abs(l.x - camera_.x) < R && Math.abs(l.z - camera_.z) < R) monitorLives(l, dt, bother, wild.lizards[k++])
  leapUp(dt)
  anglersSit(dt)
  beasts.forEach(sent)
}
movers.push(wildLife)
