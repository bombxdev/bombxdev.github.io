// ---- traffic signs, the Thai ones ----
// The plan lists them (traffic.signs, from src/tools/traffic_signs.py): [what, road, n, way, side, more]: beside which
// street, how far along it, and for the traffic that goes along it (way 1) or against it (-1). Here every one finds the
// spot where it can stand and be read, and is put together from a few flat shapes after the drawings of the Department
// of Highways. Their corners share the mesh of the railings at the water (pack.js), which can be changed later: whoever
// drives into a post fast enough knocks the sign over
const SM = 0.034, // the metre of a sign: as much larger than that of the town as the vehicles are
  SIGN = { red: 0xc41c24, blue: 0x0c4aa2, green: 0x08683a, yellow: 0xf8b90c, white: 0xf4f5f3, black: 0x14161a, back: 0x8b9196, post: 0xa2a8ac }

// ---- flat shapes: corners anticlockwise for whoever reads the sign; x to the right, y up, z towards him, in metres ----
const roundOf = (x, y, r, n = 18, a = 0) => Array.from({ length: n }, (_, i) => [x + r * cos(a + (i * 2 * PI) / n), y + r * sin(a + (i * 2 * PI) / n)])
// a rectangle, its corners cut a little
const plateOf = (x, y, w, h, r = 0) => {
  const [a, b] = [w / 2, h / 2]
  if (!r) return [[x - a, y - b], [x + a, y - b], [x + a, y + b], [x - a, y + b]]
  const q = r * 0.3
  return [[1, -1], [1, 1], [-1, 1], [-1, -1]].flatMap(([u, v]) => {
    const from = [x + u * a - (u * v > 0 ? 0 : u * r), y + v * b - (u * v > 0 ? v * r : 0)],
      to = [x + u * a - (u * v > 0 ? u * r : 0), y + v * b - (u * v > 0 ? 0 : v * r)]
    return [from, [x + u * (a - q), y + v * (b - q)], to]
  })
}
const diamondOf = (x, y, s, r = 0.07) => [[0, -1], [1, 0], [0, 1], [-1, 0]].flatMap(([u, v]) => [-1, 1].map((t) => [x + (u * (s / 2 - r) - t * v * r), y + (v * (s / 2 - r) + t * u * r)]))
// what of an outline lies on one side of a line: nx x + ny y < d
function cutOff(pts, nx, ny, d) {
  const out = []
  pts.forEach((p, i) => {
    const q = pts[(i + 1) % pts.length],
      a = nx * p[0] + ny * p[1] - d,
      b = nx * q[0] + ny * q[1] - d
    if (a <= 0) out.push(p)
    if (a * b < 0) out.push([mix(p[0], q[0], a / (a - b)), mix(p[1], q[1], a / (a - b))])
  })
  return out
}
function plating() {
  const pos = [],
    col = [],
    far = [],
    near = [],
    tint = new T.Color()
  let list = far
  const g = {
    pos, col, far, near,
    // from here on: only drawn close by
    fine(on = true) {
      list = on ? near : far
      return g
    },
    // (the last byte: how much it shines back when lamps shine on it, 255 for not at all)
    dots(pts, z, color, shine = 0.55) {
      const v = pos.length / 3
      tint.set(color)
      for (const [x, y] of pts) {
        pos.push(x, y, z)
        col.push(Math.sqrt(tint.r) * 255, Math.sqrt(tint.g) * 255, Math.sqrt(tint.b) * 255, 255 - shine * 255)
      }
      return v
    },
    // a shape without dents
    flat(pts, z, color, shine) {
      if (pts.length < 3) return
      const v = g.dots(pts, z, color, shine)
      for (let i = 2; i < pts.length; i++) list.push(v, v + i - 1, v + i)
    },
    behind(pts, z) {
      const v = g.dots(pts, z, SIGN.back, 0)
      for (let i = 2; i < pts.length; i++) far.push(v, v + i, v + i - 1)
    },
    // the band between two outlines with as many corners
    band(outer, inner, z, color, shine) {
      const v = g.dots([...outer, ...inner], z, color, shine),
        n = outer.length
      for (let i = 0; i < n; i++) {
        const k = (i + 1) % n
        list.push(v + i, v + k, v + n + k, v + i, v + n + k, v + n + i)
      }
    },
    // a stroke along points, w wide, and an arrow head at its end
    stroke(path, w, z, color, tip = 0) {
      const last = path.length - 1,
        side = path.map((p, i) => {
          const [a, b] = [path[max(0, i - 1)], path[min(last, i + 1)]],
            [ux, uy] = [p[0] - a[0], p[1] - a[1]],
            [vx, vy] = [b[0] - p[0], b[1] - p[1]],
            lu = hypot(ux, uy) || 1,
            lv = hypot(vx, vy) || 1,
            [mx, my] = [i ? ux / lu : vx / lv, i ? uy / lu : vy / lv],
            [kx, ky] = [i < last ? vx / lv : mx, i < last ? vy / lv : my],
            q = 1 / max(0.35, (1 + mx * kx + my * ky) / 2)
          return [(-(my + ky) / 2) * q * (w / 2), ((mx + kx) / 2) * q * (w / 2), kx, ky]
        }),
        v = g.dots([...path.map((p, i) => [p[0] - side[i][0], p[1] - side[i][1]]), ...path.map((p, i) => [p[0] + side[i][0], p[1] + side[i][1]])], z, color)
      for (let i = 0; i < last; i++) list.push(v + i, v + i + 1, v + last + 2 + i, v + i, v + last + 2 + i, v + last + 1 + i)
      if (tip) {
        const [x, y] = path[last],
          [, , c, s] = side[last]
        g.flat([[x + s * tip * 0.62, y - c * tip * 0.62], [x + c * tip, y + s * tip], [x - s * tip * 0.62, y + c * tip * 0.62]], z, color)
      }
    },
    words(text, x, y, high, z, color, { kind = 'loop', wide = Infinity, side = 0 } = {}) {
      const ink = inking()
      ink.words(kind, text, x, y, z, high, color, { wide, side, deep: 0, coarse: -3 })
      const geo = ink.done(),
        at = geo.attributes.position.array,
        v = g.dots(Array.from({ length: at.length / 3 }, (_, i) => [at[i * 3], at[i * 3 + 1]]), z, color)
      for (const i of geo.index.array) near.push(v + i)
    },
    // a bar across, behind the plates
    bar(x0, x1, y, z, thick, color = SIGN.post) {
      const v = pos.length / 3,
        e = thick / 2
      tint.set(color)
      for (const x of [x0, x1])
        for (const [b, c] of [[-e, -e], [-e, e], [e, e], [e, -e]]) {
          pos.push(x, y + b, z + c)
          col.push(Math.sqrt(tint.r) * 255, Math.sqrt(tint.g) * 255, Math.sqrt(tint.b) * 255, 255)
        }
      for (let i = 0; i < 4; i++) {
        const k = (i + 1) % 4
        far.push(v + i, v + 4 + i, v + 4 + k, v + i, v + 4 + k, v + k)
      }
    },
    post(x, z, r, y0, y1, color = SIGN.post) {
      const v = pos.length / 3
      for (const [y, c] of [[y0, 0.7], [y1, 1]]) {
        tint.set(color).multiplyScalar(c)
        for (let i = 0; i < 5; i++) {
          pos.push(x + r * cos((i * 2 * PI) / 5 + 0.3), y, z + r * sin((i * 2 * PI) / 5 + 0.3))
          col.push(Math.sqrt(tint.r) * 255, Math.sqrt(tint.g) * 255, Math.sqrt(tint.b) * 255, 255)
        }
      }
      for (let i = 0; i < 5; i++) {
        const k = (i + 1) % 5
        far.push(v + i, v + 5 + i, v + 5 + k, v + i, v + 5 + k, v + k)
        if (i > 1) far.push(v + 5, v + 5 + i, v + 4 + i)
      }
    },
  }
  return g
}

// ---- the faces: round (x, y), s metres large. Each: how high and how wide it is, times s, and how it is drawn ----
const UP = 0.016, // what is painted on a plate, so far before it
  arcOf = (x, y, r, a, b, n = 6) => Array.from({ length: n + 1 }, (_, i) => [x + r * cos(mix(a, b, i / n)), y + r * sin(mix(a, b, i / n))])
// a round plate with a rim
function discFace(g, x, y, s, rim, inner, wide = 0.085) {
  const out = roundOf(x, y, s / 2)
  g.fine(false).band(out, roundOf(x, y, s * (0.5 - wide)), 0, rim)
  g.flat(roundOf(x, y, s * (0.5 - wide)), 0, inner)
  g.behind(out, -0.006)
  g.fine()
}
function boardFace(g, x, y, w, h, rim, inner, wide = 0.035, r = 0.05) {
  const out = plateOf(x, y, w, h, r),
    inside = plateOf(x, y, w - 2 * wide, h - 2 * wide, max(0.005, r - wide * 0.6))
  g.fine(false).band(out, inside, 0, rim)
  g.flat(inside, 0, inner)
  g.behind(out, -0.006)
  g.fine()
}
function warnFace(g, x, y, s) {
  const out = diamondOf(x, y, s),
    a = diamondOf(x, y, s * 0.945, 0.06),
    b = diamondOf(x, y, s * 0.885, 0.055)
  g.fine(false).band(out, a, 0, SIGN.yellow)
  g.band(a, b, 0, SIGN.black, 0)
  g.flat(b, 0, SIGN.yellow)
  g.behind(out, -0.006)
  g.fine()
}
// a red stroke from the upper left to the lower right (or the other way)
const slash = (g, x, y, s, way = 1) => g.stroke([[x - way * s * 0.31, y + s * 0.31], [x + way * s * 0.31, y - s * 0.31]], s * 0.085, UP * 1.7, SIGN.red)
// somebody who walks, k high, the feet at (x, y)
function walker(g, x, y, k, z, color, dir = 1) {
  const at = (list) => list.map(([u, v]) => [x + dir * u * k, y + v * k]),
    line = (list, w) => g.stroke(at(list), w * k, z, color)
  g.flat(roundOf(x + dir * 0.03 * k, y + 0.9 * k, 0.095 * k, 8), z, color)
  line([[0.01, 0.8], [-0.01, 0.42]], 0.2)
  line([[0, 0.45], [0.13, 0.24], [0.17, 0]], 0.105)
  line([[-0.01, 0.45], [-0.09, 0.22], [-0.25, 0.04]], 0.105)
  line([[0.02, 0.74], [0.17, 0.56], [0.29, 0.6]], 0.07)
  line([[0, 0.74], [-0.15, 0.58], [-0.19, 0.42]], 0.07)
}
const ARROWS = {
  ahead: [[[0, -0.31], [0, 0.07]]],
  left: [[[0.31, 0], [-0.07, 0]]],
  right: [[[-0.31, 0], [0.07, 0]]],
  // round the corner
  turnleft: [[[0.13, -0.3], [0.13, -0.02], [0.095, 0.075], [0, 0.11], [-0.09, 0.11]]],
  turnright: [[[-0.13, -0.3], [-0.13, -0.02], [-0.095, 0.075], [0, 0.11], [0.09, 0.11]]],
  downleft: [[[0.2, 0.2], [-0.07, -0.07]]],
  back: [[[-0.15, -0.28], [-0.15, 0.06], [-0.115, 0.15], [0, 0.2], [0.105, 0.15], [0.14, 0.06], [0.14, -0.04]]],
}
const arrow = (g, kind, x, y, s, color, w = 0.115, tip = 0.25, z = UP) => ARROWS[kind].forEach((path) => g.stroke(path.map(([u, v]) => [x + u * s, y + v * s]), w * s, z, color, tip * s))
const told = (kind) => ({ draw: (g, x, y, s) => (discFace(g, x, y, s, SIGN.white, SIGN.blue, 0.035), arrow(g, kind, x, y, s, SIGN.white)) }),
  banned = (kind) => ({ draw: (g, x, y, s) => (discFace(g, x, y, s, SIGN.red, SIGN.white), arrow(g, kind, x, y, s * 0.92, SIGN.black, 0.1, 0.22), slash(g, x, y, s)) }),
  warned = (draw) => ({ high: 1.16, wide: 1.16, draw: (g, x, y, s) => (warnFace(g, x, y, s * 1.16), draw(g, x, y, s)) }),
  // a plate with words, one line or more
  said = (lines, { back = SIGN.white, ink = SIGN.black, rim = ink, high = 0.17, kind = 'loop', wide = 1.5 } = {}) => {
    const w = min(wide, max(...lines.map((t) => widthOf(kind, t, high))) + 0.2),
      pitch = high * 2.05
    return {
      own: true, w, h: pitch * lines.length + high * 0.55,
      draw(g, x, y) {
        boardFace(g, x, y, w, this.h, rim, back, 0.025, 0.04)
        lines.forEach((t, i) => g.words(t, x, y + (lines.length / 2 - i - 1) * pitch + high * 0.56, high, UP, ink, { kind, wide: w - 0.12 }))
      },
    }
  }
const PLATES = {
  stop: {
    draw(g, x, y, s) {
      const out = roundOf(x, y, s * 0.54, 8, PI / 8),
        inside = roundOf(x, y, s * 0.492, 8, PI / 8)
      g.fine(false).band(out, inside, 0, SIGN.white)
      g.flat(inside, 0, SIGN.red)
      g.behind(out, -0.006)
      g.words('หยุด', x, y - s * 0.1, s * 0.27, UP, SIGN.white, { kind: 'heavy', wide: s * 0.8 })
    },
  },
  yield: {
    high: 0.95, wide: 1.1,
    draw(g, x, y, s) {
      const tri = (k) => [[-0.52, 0.42], [-0.55, 0.36], [-0.03, -0.53], [0.03, -0.53], [0.55, 0.36], [0.52, 0.42]].map(([u, v]) => [x + u * s * k, y + s * (0.063 + (v - 0.063) * k)])
      g.fine(false).band(tri(1), tri(0.66), 0, SIGN.red)
      g.flat(tri(0.66), 0, SIGN.white)
      g.behind(tri(1), -0.006)
      g.words('ให้ทาง', x, y + s * 0.1, s * 0.115, UP, SIGN.black, { kind: 'heavy', wide: s * 0.52 })
    },
  },
  noentry: { draw: (g, x, y, s) => (discFace(g, x, y, s, SIGN.white, SIGN.red, 0.03), g.fine(false).flat(plateOf(x, y, s * 0.7, s * 0.18), UP, SIGN.white)) },
  ahead: told('ahead'),
  left: told('left'),
  right: told('right'),
  turnleft: told('turnleft'),
  keepleft: told('downleft'),
  noleft: banned('turnleft'),
  noright: banned('turnright'),
  noahead: banned('ahead'),
  nouturn: banned('back'),
  round: {
    draw(g, x, y, s) {
      discFace(g, x, y, s, SIGN.white, SIGN.blue, 0.035)
      // (clockwise, as everybody goes round here)
      for (let i = 0; i < 3; i++) g.stroke(arcOf(x, y, s * 0.24, PI * (0.42 - i * 0.667), PI * (0.02 - i * 0.667), 5), s * 0.09, UP, SIGN.white, s * 0.19)
    },
  },
  nopark: { draw: (g, x, y, s) => (discFace(g, x, y, s, SIGN.red, SIGN.blue), slash(g, x, y, s)) },
  nostop: { draw: (g, x, y, s) => (discFace(g, x, y, s, SIGN.red, SIGN.blue), slash(g, x, y, s), slash(g, x, y, s, -1)) },
  speed: { draw: (g, x, y, s, v) => (discFace(g, x, y, s, SIGN.red, SIGN.white, 0.1), g.words(String(v), x, y - s * 0.17, s * 0.34, UP, SIGN.black, { kind: 'heavy', wide: s * 0.66 })) },
  height: {
    draw(g, x, y, s, v) {
      discFace(g, x, y, s, SIGN.red, SIGN.white, 0.09)
      g.words(v.toFixed(1) + ' ม.', x, y - s * 0.085, s * 0.17, UP, SIGN.black, { kind: 'heavy', wide: s * 0.7 })
      for (const k of [-1, 1]) g.flat([[x - s * 0.11 * k, y + s * 0.33 * k], [x, y + s * 0.2 * k], [x + s * 0.11 * k, y + s * 0.33 * k]], UP, SIGN.black)
    },
  },
  crossing: {
    draw(g, x, y, s) {
      boardFace(g, x, y, s, s, SIGN.white, SIGN.blue, 0.03)
      g.fine(false).flat([[x - s * 0.42, y - s * 0.38], [x + s * 0.42, y - s * 0.38], [x, y + s * 0.42]], UP * 0.6, SIGN.white)
      g.fine()
      walker(g, x, y - s * 0.27, s * 0.46, UP * 1.6, SIGN.black, -1)
      for (let i = -2; i <= 2; i++) g.flat(plateOf(x + i * s * 0.13, y - s * 0.325, s * 0.075, s * 0.045), UP * 1.6, SIGN.black)
    },
  },
  uturn: { draw: (g, x, y, s) => (boardFace(g, x, y, s, s, SIGN.white, SIGN.blue, 0.03), arrow(g, 'back', x, y, s, SIGN.white, 0.12, 0.24)) },
  deadend: {
    draw(g, x, y, s) {
      boardFace(g, x, y, s, s, SIGN.white, SIGN.blue, 0.03)
      g.flat(plateOf(x, y - s * 0.1, s * 0.13, s * 0.5), UP, SIGN.white)
      g.flat(plateOf(x, y + s * 0.2, s * 0.56, s * 0.19), UP, SIGN.white)
      g.flat(plateOf(x, y + s * 0.2, s * 0.5, s * 0.13), UP * 1.7, SIGN.red)
    },
  },
  lightsdiamond: warned((g, x, y, s) => {
    g.flat(plateOf(x, y, s * 0.25, s * 0.62, 0.05), UP, SIGN.black, 0)
    ;[SIGN.red, 0xffa800, 0x0f9a4e].forEach((c, i) => g.flat(roundOf(x, y + s * (0.19 - i * 0.19), s * 0.08, 10), UP * 1.7, c))
  }),
  school: warned((g, x, y, s) => (walker(g, x - s * 0.13, y - s * 0.27, s * 0.58, UP, SIGN.black, -1), walker(g, x + s * 0.17, y - s * 0.27, s * 0.46, UP, SIGN.black, -1))),
  rail: warned((g, x, y, s) => {
    const at = (u, v, w, h) => g.flat(plateOf(x + u * s, y + v * s, w * s, h * s), UP, SIGN.black)
    at(-0.06, 0.04, 0.32, 0.17)
    at(0.17, 0.1, 0.17, 0.29)
    at(0.17, 0.265, 0.24, 0.045)
    at(-0.15, 0.18, 0.07, 0.13)
    at(-0.15, 0.255, 0.11, 0.04)
    at(-0.02, 0.145, 0.07, 0.06)
    at(0.02, -0.065, 0.52, 0.05)
    g.flat([[x - s * 0.33, y - s * 0.21], [x - s * 0.2, y - s * 0.21], [x - s * 0.2, y - s * 0.06]], UP, SIGN.black)
    for (const u of [-0.12, 0.03, 0.18]) g.flat(roundOf(x + u * s, y - s * 0.14, s * 0.07, 9), UP, SIGN.black)
    at(0, -0.245, 0.62, 0.035)
  }),
  hump: warned((g, x, y, s) => {
    g.flat(plateOf(x, y - s * 0.12, s * 0.68, s * 0.07), UP, SIGN.black)
    for (const u of [-0.14, 0.14]) g.flat(arcOf(x + u * s, y - s * 0.1, s * 0.13, 0, PI, 8), UP, SIGN.black)
  }),
  bendleft: warned((g, x, y, s) => g.stroke([[0.1, -0.33], [0.1, -0.1], [0.05, 0.04], [-0.07, 0.14]].map(([u, v]) => [x + u * s, y + v * s]), s * 0.12, UP, SIGN.black, s * 0.24)),
  bendright: warned((g, x, y, s) => g.stroke([[-0.1, -0.33], [-0.1, -0.1], [-0.05, 0.04], [0.07, 0.14]].map(([u, v]) => [x + u * s, y + v * s]), s * 0.12, UP, SIGN.black, s * 0.24)),
  up: warned((g, x, y, s) => steep(g, x, y, s, 1)),
  down: warned((g, x, y, s) => steep(g, x, y, s, -1)),
  nohorn: {
    draw(g, x, y, s) {
      discFace(g, x, y, s, SIGN.red, SIGN.white)
      const at = (list) => g.flat(list.map(([u, v]) => [x + u * s, y + v * s]), UP, SIGN.black)
      g.flat(roundOf(x + s * 0.21, y, s * 0.075, 9), UP, SIGN.black)
      at([[-0.12, -0.05], [0.2, -0.03], [0.2, 0.03], [-0.12, 0.05]])
      at([[-0.28, -0.15], [-0.11, -0.05], [-0.11, 0.05], [-0.28, 0.15]])
      slash(g, x, y, s)
    },
  },
  // black and yellow, falling to the side on which one passes
  stripes: {
    high: 0.62, wide: 0.62,
    draw(g, x, y, s) {
      const out = plateOf(x, y, s * 0.62, s * 0.62)
      g.fine(false).flat(out, 0, SIGN.yellow)
      g.behind(out, -0.006)
      for (let k = -2; k <= 2; k++) {
        const c = (y - x) * 0.7071 + k * s * 0.19
        g.flat(cutOff(cutOff(out, -0.7071, 0.7071, c + s * 0.048), 0.7071, -0.7071, -(c - s * 0.048)), UP * 0.7, SIGN.black, 0)
      }
      g.fine()
    },
  },
  // the number of a highway, below the Garuda
  route: {
    high: 1.15, wide: 0.95,
    draw(g, x, y, s, v) {
      boardFace(g, x, y, s * 0.95, s * 1.15, SIGN.black, SIGN.white, 0.028)
      g.words(String(v), x, y - s * 0.43, s * 0.36, UP, SIGN.black, { kind: 'heavy', wide: s * 0.8 })
      const cy = y + s * 0.26
      for (const k of [-1, 1]) {
        const wing = [[0.02, -0.12], [0.24, -0.03], [0.3, 0.17], [0.16, 0.12], [0.03, 0.06]].map(([u, v]) => [x + k * u * s, cy + v * s])
        g.flat(k > 0 ? wing : wing.reverse(), UP, SIGN.black)
        const leg = [[0.01, -0.1], [0.11, -0.2], [0.05, -0.2], [0, -0.14]].map(([u, v]) => [x + k * u * s, cy + v * s])
        g.flat(k > 0 ? leg.reverse() : leg, UP, SIGN.black)
      }
      g.flat(plateOf(x, cy - s * 0.02, s * 0.1, s * 0.22), UP, SIGN.black)
      g.flat(roundOf(x, cy + s * 0.13, s * 0.05, 7), UP, SIGN.black)
      g.flat([[x - s * 0.03, cy + s * 0.17], [x + s * 0.03, cy + s * 0.17], [x, cy + s * 0.25]], UP, SIGN.black)
    },
  },
}
function steep(g, x, y, s, way) {
  const at = (list) => g.flat(way > 0 ? list.map(([u, v]) => [x + u * s, y + v * s]) : list.map(([u, v]) => [x - u * s, y + v * s]).reverse(), UP, SIGN.black)
  at([[-0.32, -0.2], [0.32, -0.2], [0.32, 0.06]])
  // a car on it
  const [c, q] = [cos(0.386), sin(0.386)],
    on = (u, v) => [u * c - v * q - 0.02, u * q + v * c + 0.0]
  at([on(-0.17, 0.03), on(0.17, 0.03), on(0.16, 0.1), on(-0.17, 0.1)])
  at([on(-0.13, 0.1), on(0.07, 0.1), on(0.02, 0.18), on(-0.12, 0.18)])
  for (const u of [-0.1, 0.1]) at(roundOf(...on(u, 0.025), 0.042, 8))
}
const BLUEINK = { back: SIGN.blue, ink: SIGN.white },
  GREENINK = { back: SIGN.green, ink: SIGN.white }
// what hangs on one post, from the top down
function stackOf(kind, more) {
  const list = Array.isArray(more) ? more : []
  if (kind === 'oneway') return [['ahead'], [said(['เดินรถทางเดียว'], { ...BLUEINK, high: 0.15, wide: 1.25 })]]
  if (kind === 'onewayleft') return [['left']]
  if (kind === 'onewayright') return [['right']]
  if (kind === 'onlyleft') return [['turnleft']]
  if (kind === 'freeleft') return [['turnleft'], [said(['เลี้ยวซ้าย', 'ผ่านตลอด'], { ...GREENINK, high: 0.19, wide: 1.2 })]]
  if (kind === 'waitleft') return [['turnleft'], [said(['เลี้ยวซ้าย', 'รอสัญญาณไฟ'], { ink: SIGN.red, high: 0.17, wide: 1.25 })]]
  if (kind === 'keepleft') return [['keepleft'], ['stripes']]
  if (kind === 'lights') return [[said(['สัญญาณไฟ', 'ข้างหน้า'], { back: SIGN.yellow, high: 0.25, wide: 1.9 })]]
  if (kind === 'slowleft') return [[said(['รถช้า', 'ชิดซ้าย'], { ...BLUEINK, high: 0.25, wide: 1.6 })]]
  if (kind === 'school') return [['school'], [said(['โรงเรียน'], { back: SIGN.yellow, high: 0.18 })]]
  if (kind === 'nohorn') return [['nohorn'], [said(['โรงพยาบาล'], { high: 0.17 })]]
  if (kind === 'nopark' || kind === 'nostop') return [[kind], ...(more === 1 ? [[said(['06.00-20.00 น.'], { high: 0.13, wide: 1.1 })]] : more === 2 ? [[said(['ตลอดแนว'], { high: 0.16 })]] : [])]
  if (kind === 'uturn') return [['uturn'], [said(['กลับรถ'], { ...BLUEINK, high: 0.18 })]]
  if (kind === 'crossing') return [['crossing']]
  if (kind === 'deadend') return [['deadend'], [said(['ทางตัน'], { ...BLUEINK, high: 0.18 })]]
  return [[kind, more], ...list.flatMap((k) => stackOf(k))]
}

// ---- the boards that show the way: rows of [arrow, Thai, English, how far] ----
const GUIDE = { thai: 0.25, english: 0.15, row: 0.86, most: { blue: 2.35, green: 3.1 } }
function guideSize(rows, kind) {
  const k = kind === 'green' ? 1.12 : 1,
    text = min(GUIDE.most[kind], max(...rows.map((r) => max(widthOf('loop', r[1], GUIDE.thai), widthOf('loop', r[2], GUIDE.english)))) + 0.05),
    far = max(0, ...rows.map((r) => (r[3] ? widthOf('loop', r[3], GUIDE.thai * 0.8) + 0.15 : 0))),
    left = rows.some((r) => r[0] !== 'r') ? 0.62 : 0.16,
    right = rows.some((r) => r[0] === 'r') ? 0.62 : 0.16
  return { k, text, far, left, right, w: (left + text + far + right) * k, h: (rows.length * GUIDE.row + 0.14) * k }
}
function guideFace(g, x, y, rows, kind, { k, text, far, left, right, w, h }) {
  const back = SIGN[kind],
    x0 = x - w / 2 + left * k
  boardFace(g, x, y, w, h, SIGN.white, back, 0.04, 0.1)
  rows.forEach(([way, thai, english, km], i) => {
    const top = y + h / 2 - (0.07 + i * GUIDE.row) * k,
      s = 0.62 * k,
      ax = way === 'r' ? x + w / 2 - 0.35 * k : x - w / 2 + 0.35 * k,
      ay = top - GUIDE.row * 0.5 * k
    if (i) g.flat(plateOf(x, top, w - 0.16, 0.022), UP, SIGN.white)
    arrow(g, { l: 'left', r: 'right', u: 'ahead', b: 'back' }[way], ax, way === 'u' ? ay - 0.02 : ay, s, SIGN.white, 0.15, 0.32)
    // (a wording is squeezed rather than cut)
    g.words(thai, x0, top - 0.5 * k, GUIDE.thai * k, UP, SIGN.white, { side: -1, wide: text * k })
    g.words(english, x0, top - 0.76 * k, GUIDE.english * k, UP, SIGN.white, { side: -1, wide: text * k })
    if (km) g.words(km, x0 + (text + far) * k - 0.02, top - 0.52 * k, GUIDE.thai * 0.8 * k, UP, SIGN.white, { side: 1 })
  })
}

// ---- put together once for every kind, in units of the town, the foot of the post at 0 ----
const LOW = 2.15 // the lower edge of the lowest plate: over people's heads
const sheets = new Map()
function sheetOf(key, draw) {
  if (sheets.has(key)) return sheets.get(key)
  const g = plating(),
    { half, low, high, reach = 0 } = draw(g),
    q = { pos: Float32Array.from(g.pos, (v) => v * SM), col: Uint8Array.from(g.col), far: Uint32Array.from(g.far), near: Uint32Array.from(g.near), half: half * SM, low: low * SM, high: high * SM, reach: reach * SM }
  sheets.set(key, q)
  return q
}
// big: on the main streets. bare: without a post of its own. low: how high above the ground they begin
function smallSign(kind, more, big, bare = false, low = LOW) {
  return sheetOf([kind, JSON.stringify(more ?? 0), big, bare, low].join(), (g) => {
    const s = big ? 1.14 : 0.95,
      stack = stackOf(kind, more).map(([face, m]) => {
        const f = typeof face === 'string' ? PLATES[face] : face
        return { f, m, h: f.own ? f.h : (f.high || 1) * s, w: f.own ? f.w : (f.wide || 1) * s }
      }),
      high = low + stack.reduce((n, q) => n + q.h + 0.06, -0.06)
    let top = high
    for (const { f, m, h } of stack) {
      f.draw(g, 0, top - h / 2, s, m)
      top -= h + 0.06
    }
    if (!bare) g.post(0, -0.065, 0.05, 0, high - stack[0].h * 0.25)
    return { half: max(...stack.map((q) => q.w)) / 2, low, high }
  })
}
// the small island such a post stands on where a divided road has no median but a yellow line: a low kerb with its ends
// cut, black and white
const smallIsland = () =>
  sheetOf('island', (g) => {
    const HIGH = 0.17,
      [a, b, e] = [0.21, 1.25, 0.12],
      rim = [[a, -b + e], [a, -b * 0.36], [a, b * 0.36], [a, b - e], [a - e, b], [e - a, b], [-a, b - e], [-a, b * 0.36], [-a, -b * 0.36], [-a, -b + e], [e - a, -b], [a - e, -b]],
      put = (list, color) => {
        const v = g.pos.length / 3,
          c = new T.Color(color)
        for (const p of list) {
          g.pos.push(...p)
          g.col.push(Math.sqrt(c.r) * 255, Math.sqrt(c.g) * 255, Math.sqrt(c.b) * 255, 255)
        }
        for (let i = 2; i < list.length; i++) g.far.push(v, v + i - 1, v + i)
      }
    rim.forEach(([x, z], i) => {
      const [u, w] = rim[(i + 1) % rim.length]
      put([[x, -0.1, z], [u, -0.1, w], [u, HIGH, w], [x, HIGH, z]].reverse(), i % 2 ? 0x1c1d1e : 0xe9e7df)
    })
    put(rim.map(([x, z]) => [x, HIGH, z]).reverse(), 0xb3aea2)
    return { half: a, low: 0, high: HIGH }
  })
// how: on two posts beside the road, 'over' the lane on the arm of a mast (side: where the road is, 1 right, -1 left of it),
// or high up on one post in the 'middle' of a median
function guideSign(kind, rows, how, side) {
  return sheetOf([kind, JSON.stringify(rows), how, side].join(), (g) => {
    const size = guideSize(rows, kind),
      { w, h } = size,
      two = how === 'two',
      y0 = two ? LOW + 0.05 : 4.6,
      cx = how === 'over' ? side * (w / 2 + 0.3) : 0
    guideFace(g, cx, y0 + h / 2, rows, kind, size)
    if (two) for (const t of [-1, 1]) g.post(t * w * 0.34, -0.075, 0.06, 0, y0 + h * 0.96, 0xe4e6e4)
    else {
      g.post(0, -0.2, 0.12, 0, y0 + h * (how === 'over' ? 0.86 : 0.94))
      for (const t of [0.2, 0.76]) g.bar(how === 'over' ? 0 : -w * 0.4, how === 'over' ? cx + side * w * 0.36 : w * 0.4, y0 + h * t, -0.09, 0.09)
    }
    return { half: w / 2, low: y0, high: y0 + h, reach: cx }
  })
}

// ---- where they stand ----
const posted = [] // { x, y, z, h: the way whoever reads it goes, t: its shapes, stake, from: its first corner in the mesh }
function putUpSigns() {
  const list = town.traffic?.signs || [],
    cells = new Map(),
    RANK = { blue: 0, green: 0, stop: 1, yield: 1, noentry: 1, freeleft: 1, waitleft: 1, crossing: 2, keepleft: 2, speed: 3 },
    // how far it may move along the street: those that belong to one spot only a little, away from the junction
    FIXED = { stop: 1, yield: 1, noentry: 1, keepleft: 1, uturn: 1, crossing: 1, onewayleft: 1, onewayright: 1, noleft: 1, noright: 1, noahead: 1, onlyleft: 1, round: 1 },
    // (what one may not do at the next junction can be said a little earlier, too)
    AHEAD = { uturn: 1, nouturn: 1, noleft: 1, noright: 1, noahead: 1, onlyleft: 1, round: 1 },
    // one turns back to the right here: what is about that stands in the middle of a divided road, on the median or, where
    // there is only a line, on a small island of its own. (At the left kerb it would be about something else)
    MIDDLE = { uturn: 1, nouturn: 1, noright: 1, keepleft: 1 },
    others = (x, z, make) => {
      for (let i = Math.floor(x - 0.4); i <= Math.floor(x + 0.4); i++) for (let j = Math.floor(z - 0.4); j <= Math.floor(z + 0.4); j++) if (cells.get(cellKey(i, j))?.some(make)) return true
      return false
    },
    // does something at q hide what somebody who goes the way h reads at (x, z)? far: how far before it that counts,
    // half: how wide both are together
    before = (q, x, z, h, far, half) => {
      const dx = q.x - x,
        dz = q.z - z,
        f = dz * sin(h) - dx * cos(h)
      return f > -0.004 && f < far && Math.abs(dx * sin(h) + dz * cos(h)) < half
    },
    // may a post stand here, and is there room for its plates (from u0 to u1 beside it)? veil: how far before it there must
    // not be a lamp post either. tar: on the line between the two carriageways
    room = (x, z, h, u0, u1, wide, veil = 0, tar = false) => {
      if ((!tar && tarEdge(x, z) < 0.0055) || buildingAt(x, z) || deckAt(x, z) || wet(x, z) || near(x, z, tracks, 0.03) || railwayAt(x, z, 0.02) || stakeNear(x, z, wide ? 0.008 : 0.014) || bySign(x, z, 0.012) || atPrices(x, z)) return false
      const [ex, ez] = [sin(h), cos(h)],
        half = (u1 - u0) / 2,
        n = wide ? 4 : 1
      for (let i = 0; i <= n; i++) if (buildingAt(x + ex * mix(u0, u1, i / n), z + ez * mix(u0, u1, i / n))) return false
      for (let f = 0.03; f < veil; f += 0.03) if (stakeNear(x - cos(h) * f + ex * f * 0.12, z + sin(h) * f + ez * f * 0.12, half * 0.8)) return false
      // (nor another sign, nor may it stand before that one. The names of the streets can be read from both sides)
      return !others(x, z, (q) => hypot(x - q.x, z - q.z) < (q.t ? 0.055 : 0.09) || before(q, x, z, h, 0.36, half + (q.t?.half ?? 0.055)) || (q.t && before({ x, z }, q.x, q.z, q.h, 0.36, half + q.t.half)))
    },
    // is any other road than a carriageway of a divided one as near as that? (the openings of the median)
    opening = (x, z, far) => {
      for (const p of gridOf(streets).get(cellKey(Math.floor(x / CELL), Math.floor(z / CELL))) || []) {
        if (town.roadOneway?.[p.ri] === 2) continue
        const dx = x - p.x,
          dz = z - p.z,
          u = clamp(dx * p.c - dz * p.s, 0, p.l)
        if (hypot(dx - p.c * u, dz + p.s * u) - roadW(p.ri)[1] / 2 < far) return true
      }
      return false
    },
    // can the driver see it from where he comes?
    seen = (x, z, road, m, way, lane) => {
      const [ax, az, aa] = road.at(clamp(m - way * 0.8, 0, road.length), lane)
      for (let i = 1; i < 6; i++) if (buildingAt(mix(ax, x, i / 6), mix(az, z, i / 6))) return false
      return aa !== null
    },
    keep = (q) => {
      const key = cellKey(Math.floor(q.x), Math.floor(q.z))
      if (!cells.has(key)) cells.set(key, [])
      cells.get(key).push(q)
    },
    put = (x, y, z, h, t, stake) => {
      const q = { x, y, z, h, t, stake, from: 0, down: null },
        c = sin(h),
        s = -cos(h) // (it faces whoever comes)
      keep(q)
      posted.push(q)
      claim({ x, z, c, s, x0: t.reach - t.half - 0.003, x1: t.reach + t.half + 0.003, z0: -0.01, z1: 0.005, y0: y + t.low - 0.004, y1: y + t.high + 0.004, ahead: 0.3, put: true })
      // (and its post)
      for (const p of stake || []) claim({ x: p.x, z: p.z, c, s, x0: -0.004, x1: 0.004, z0: -0.008, z1: 0.003, y0: y - 0.05, y1: y + t.low, ahead: 0.02, put: true })
      for (const p of stake || []) {
        p.sign = q
        stakes.push(p)
      }
      return true
    }
  for (const { x, z } of signPoles) keep({ x, z })
  let left = 0
  for (const sign of [...list].sort((p, q) => (RANK[p[0]] ?? 4) - (RANK[q[0]] ?? 4))) {
    const [kind, ri, n, way, side, more] = sign
    const road = roads[ri]
    if (!road) continue
    const [, asphalt] = roadW(ri),
      big = town.roadClass[ri] === 'major',
      gap = big ? 0.014 : busy(ri) ? 0.0115 : 0.0085,
      twin = between[ri],
      guide = kind === 'blue' || kind === 'green',
      lane = -way * (asphalt / 4)
    // under the lights, where there are any
    if (side === 'p') {
      const [x, z, a] = road.at(n),
        h = a + (way > 0 ? 0 : PI),
        pole = signalPoles.filter((q) => cos(q.h - h) > 0.75 && hypot(q.x - x, q.z - z) < 0.9 && !q.sign).sort((p, q) => hypot(p.x - x, p.z - z) - hypot(q.x - x, q.z - z))[0]
      if (pole) {
        pole.sign = true
        put(pole.x - cos(pole.h) * 0.0095, pole.y, pole.z + sin(pole.h) * 0.0095, pole.h, smallSign(kind, more, big, true), null)
        posted.at(-1).of = sign
        continue
      }
    }
    // the places along the street, nearest first
    const tryAt = (m, s, veil) => {
      if (m < 0.01 || m > road.length - 0.01 || lift[ri](m) > 0.003) return false
      const [cx, cz, a] = road.at(m),
        h = a + (way > 0 ? 0 : PI),
        at = (o) => [cx + sin(h) * o, cz + cos(h) * o] // o to the right of the middle
      let o = s === 'l' ? -(asphalt / 2 + gap) : asphalt / 2 + gap,
        t = small,
        narrow = false
      if (s === 'm') {
        const free = twin ? twin(m) - asphalt : 0
        if (!twin || twin(m) > 1.2) return false
        o = twin(m) / 2
        if ((narrow = free < 0.02)) {
          // (above the roofs of the trucks that pass on both sides)
          if (!MIDDLE[kind] || gapAt(ri, m) < 0.03 || opening(...at(o), 0.05)) return false
          t = smallSign(kind, more, big, false, 3.05)
        }
        if (guide) t = guideSign(kind, more, free > size.w * SM + 0.02 ? 'two' : 'middle', 1)
      } else if (guide) {
        // on two posts if there is room beside the road, or else on a mast over the lane
        const w = size.w * SM,
          e = Math.sign(o),
          c = o + e * (w / 2 - 0.006),
          [x, z] = at(c)
        if (kind === 'blue' && room(x, z, h, -w / 2 - 0.004, w / 2 + 0.004, true, veil) && [-0.34, 0.34].every((k) => room(...at(c + k * w), h, 0, 0, false)) && seen(x, z, road, m, way, lane)) {
          t = guideSign(kind, more, 'two', 1)
          const y = floorAt(x, z),
            posts = [-0.34, 0.34].map((k) => {
              const [u, v] = at(c + k * w)
              return { x: u, z: v, r: 0.0028, y, h: t.high }
            })
          return put(x, y, z, h, t, posts)
        }
        t = guideSign(kind, more, 'over', -e)
      }
      let [x, z] = at(o)
      if (guide ? !room(x, z, h, 0, 0, false) : !room(x, z, h, -t.half, t.half, false, veil, narrow)) return false
      if (!FIXED[kind] && inYard(x, z)) return false // (not in the way into a petrol station)
      if (s === 'm' ? hypot(x - cx, z - cz) > 0.7 : !seen(x, z, road, m, way, lane)) return false
      const y = floorAt(x, z)
      if (narrow) {
        // (back to back with the one for those who come the other way, if that stands there already)
        const isle = posted.find((q) => q.isle && hypot(q.x - x, q.z - z) < 0.1)
        if (isle) [x, z] = [isle.x - cos(h) * 0.009, isle.z + sin(h) * 0.009]
        else posted.push({ x, y, z, h, t: smallIsland(), isle: true, stake: null, from: 0, down: null })
      }
      return put(x, y, z, h, t, [{ x, z, r: guide ? 0.0066 : 0.0026, y, h: t.high }])
    }
    const steps = FIXED[kind] ? [0, 0.04, 0.08, 0.13, 0.19, 0.26, 0.35, ...(AHEAD[kind] ? [0.45, 0.56, 0.68, 0.8] : [])] : guide ? [0, 0.1, -0.1, 0.2, -0.2, 0.32, -0.3, 0.45, 0.6, 0.8] : [0, 0.07, -0.07, 0.15, -0.15, 0.25, -0.25, 0.4, -0.4, 0.6, -0.6, 0.85],
      small = guide ? null : smallSign(kind, more, big),
      size = guide ? guideSize(more, kind) : null
    let done = false
    // (the median if it is meant for that; and the other kerb of a one-way street if this one is full. First where nothing
    // at all hides it, then where a lamp post does for a moment)
    const sides = side === 'm' ? ['m', kind in MIDDLE ? 'r' : 'l', ...(kind === 'noright' ? ['l'] : [])] : town.roadOneway?.[ri] === 1 || kind === 'noentry' ? ['l', 'r'] : ['l']
    for (const veil of [0.34, 0.1]) {
      for (const s of sides) {
        for (const d of steps) if ((done = tryAt(n - way * d, s, veil))) break
        if (done) break
      }
      if (done) break
    }
    if (done) posted.at(-1).of = sign
    else left++
  }
  putUpSigns.left = left
}
dressing.push(putUpSigns)
// ---- all of them as one list of corners, behind those of the railings: far: posts and plates, near: what is on them ----
function bakeSigns(first) {
  let nv = 0,
    nf = 0,
    nn = 0
  for (const { t } of posted) {
    nv += t.pos.length / 3
    nf += t.far.length
    nn += t.near.length
  }
  const pos = new Float32Array(nv * 3),
    col = new Uint8Array(nv * 4),
    far = new Uint32Array(nf),
    near = new Uint32Array(nn)
  nv = nf = nn = 0
  for (const q of posted) {
    const { t } = q,
      c = cos(q.h),
      s = sin(q.h)
    q.from = first + nv
    for (let i = 0; i < t.pos.length; i += 3) {
      const u = t.pos[i],
        w = t.pos[i + 2],
        o = nv * 3 + i
      pos[o] = q.x + u * s - w * c
      pos[o + 1] = q.y + t.pos[i + 1]
      pos[o + 2] = q.z + u * c + w * s
    }
    col.set(t.col, nv * 4)
    for (let i = 0; i < t.far.length; i++) far[nf + i] = q.from + t.far[i]
    for (let i = 0; i < t.near.length; i++) near[nn + i] = q.from + t.near[i]
    nv += t.pos.length / 3
    nf += t.far.length
    nn += t.near.length
  }
  return { pos, col, far, near }
}
// ---- knocked over: it tips the way it was hit, slides on a little, and lies there until you are far away ----
const tipping = new Set()
function knockOver(q, vx, vz) {
  if (q.down) return
  const v = hypot(vx, vz) || 1
  q.down = { x: vx / v, z: vz / v, a: 0, w: 2.5 + min(9, v * 22), s: 0, v: min(0.5, v * 0.55), t: time, still: false, yaw: either(0.5) }
  for (const p of q.stake || []) unstake(p)
  tipping.add(q)
}
function lay(q) {
  const at = fenceSpot?.geometry.attributes.position
  if (!at) return
  const { t, down } = q,
    c = cos(q.h),
    s = sin(q.h),
    n = t.pos.length,
    o = q.from * 3,
    a = at.array
  if (!down) {
    for (let i = 0; i < n; i += 3) {
      a[o + i] = q.x + t.pos[i] * s - t.pos[i + 2] * c
      a[o + i + 1] = q.y + t.pos[i + 1]
      a[o + i + 2] = q.z + t.pos[i] * c + t.pos[i + 2] * s
    }
  } else {
    // round the foot, about the level line across the way it falls; and a little round itself
    const ca = cos(down.a),
      sa = sin(down.a),
      cy = cos(down.yaw * down.a),
      sy = sin(down.yaw * down.a)
    for (let i = 0; i < n; i += 3) {
      const u0 = t.pos[i] * s - t.pos[i + 2] * c,
        w0 = t.pos[i] * c + t.pos[i + 2] * s,
        u = u0 * cy + w0 * sy,
        w = w0 * cy - u0 * sy,
        y = t.pos[i + 1],
        f = u * down.x + w * down.z // how far it reaches the way it falls
      a[o + i] = q.x + u + down.x * (f * (ca - 1) + y * sa + down.s)
      a[o + i + 1] = q.y + max(0.0012, y * ca - f * sa + 0.0016)
      a[o + i + 2] = q.z + w + down.z * (f * (ca - 1) + y * sa + down.s)
    }
  }
  at.addUpdateRange(o, n)
  at.needsUpdate = true
}
const FLAT = PI / 2 - 0.03
function tipSigns(dt) {
  if (!tipping.size) return
  for (const q of tipping) {
    const { down } = q
    if (down.still) {
      // (put up again while nobody looks)
      if (time - down.t > 45 && focus && hypot(q.x - focus[0], q.z - focus[1]) > 9) {
        q.down = null
        tipping.delete(q)
        lay(q)
        stakes.push(...(q.stake || []))
      }
      continue
    }
    for (let left = min(dt, 0.1); left > 0; left -= 0.02) {
      const h = min(left, 0.02)
      down.w += sin(down.a) * 22 * h
      down.a += down.w * h
      down.s += down.v * h
      down.v *= Math.exp(-(down.a > 1.4 ? 9 : 3) * h)
      if (down.a > FLAT) {
        down.a = FLAT
        down.w *= -0.22
        if (Math.abs(down.w) < 0.8) down.w = 0
      }
    }
    if (down.w === 0 && down.v < 0.004 && down.a >= FLAT) down.still = true
    lay(q)
  }
}
