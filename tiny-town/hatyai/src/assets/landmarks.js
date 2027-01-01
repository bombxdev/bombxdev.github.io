// ---- the well-known places, modelled after photographs of the real ones (which: README) ----
// A carving is one mesh whose triangles each carry their own colour, put together in metres; frame() then sets it in
// the town like any box. x runs to the right as you face the front, y up, z out of the front towards you.
const painted = new T.MeshLambertMaterial({ flatShading: true, vertexColors: true })
// every corner of a shape once: two are one where their place (to a ten-thousandth), their colour and the way they look
// agree. own: a colour for every corner of p, round: a direction for every corner of every triangle. -> { v: the corners,
// i: the triangles, c, n }. (Hundreds of shapes, one after the other, share the room it needs)
function welder() {
  let most = 0,
    table = null, // where a corner like this one was put down
    at = null, // its place, colour and direction in whole numbers
    first = null // and the corner it was first seen in: of p, of the triangles
  return (p, idx, own = null, round = null) => {
    const N = idx ? idx.length : p.length / 3
    if (N > most) {
      most = Math.ceil(N * 1.2)
      table = new Int32Array(1 << (33 - Math.clz32(most)))
      at = new Int32Array(most * 9)
      first = new Int32Array(most * 2)
    }
    const mask = (1 << (33 - Math.clz32(N))) - 1,
      bits = own && new Int32Array(own.buffer, own.byteOffset, own.length),
      list = new Uint32Array(N)
    table.fill(-1, 0, mask + 1)
    let m = 0
    for (let j = 0; j < N; j++) {
      const i = (idx ? idx[j] : j) * 3,
        e = m * 9
      at[e] = Math.round(p[i] * 1e4)
      at[e + 1] = Math.round(p[i + 1] * 1e4)
      at[e + 2] = Math.round(p[i + 2] * 1e4)
      for (let k = 0; k < 3; k++) {
        at[e + 3 + k] = bits ? bits[i + k] : 0
        at[e + 6 + k] = round ? Math.round(round[j * 3 + k] * 40) : 0
      }
      let h = 7
      for (let k = e; k < e + 9; k++) h = Math.imul(h ^ at[k], 0x5bd1e995) ^ (h >>> 13)
      h ^= h >>> 15
      for (h &= mask; ; h = (h + 1) & mask) {
        const q = table[h]
        if (q < 0) {
          table[h] = m
          first[m * 2] = i
          first[m * 2 + 1] = j * 3
          list[j] = m++
          break
        }
        let same = true
        for (let k = 0; k < 9 && same; k++) same = at[q * 9 + k] === at[e + k]
        if (same) {
          list[j] = q
          break
        }
      }
    }
    const v = new Float32Array(m * 3),
      c = own && new Float32Array(m * 3),
      n = round && new Float32Array(m * 3)
    for (let q = 0; q < m; q++)
      for (let k = 0; k < 3; k++) {
        v[q * 3 + k] = p[first[q * 2] + k]
        if (c) c[q * 3 + k] = own[first[q * 2] + k]
        if (n) n[q * 3 + k] = round[first[q * 2 + 1] + k]
      }
    // (and no triangle that has become a line)
    let e = 0
    for (let j = 0; j < N; j += 3) {
      const [a, b, d] = [list[j], list[j + 1], list[j + 2]]
      if (a === b || b === d || a === d) continue
      list[e++] = a
      list[e++] = b
      list[e++] = d
    }
    return { v, i: (m > 65535 ? Uint32Array : Uint16Array).from(list.subarray(0, e)), c, n }
  }
}
function carving() {
  const pos = [],
    col = [],
    tint = new T.Color()
  let ox = 0,
    oy = 0,
    oz = 0,
    k = 1,
    tc = 1,
    ts = 0
  const g = {
    // from here on everything stands at x, y, z, k times as large and turned by t
    at(x = 0, y = 0, z = 0, size = 1, t = 0) {
      ;[ox, oy, oz, k, tc, ts] = [x, y, z, size, cos(t), sin(t)]
      return g
    },
    // corners go anticlockwise as you look at the face
    tri(p, q, r, color) {
      tint.set(color)
      for (const [x, y, z] of [p, q, r]) {
        pos.push(ox + (tc * x + ts * z) * k, oy + y * k, oz + (tc * z - ts * x) * k)
        col.push(tint.r, tint.g, tint.b)
      }
    },
    quad(p, q, r, s, color) {
      g.tri(p, q, r, color)
      g.tri(p, r, s, color)
    },
    // a box round x, y, z, turned by t
    box(x, y, z, w, h, d, color, t = 0) {
      const c = cos(t),
        s = sin(t),
        at = (i, j, l) => [x + (c * i * w + s * l * d) / 2, y + (j * h) / 2, z + (c * l * d - s * i * w) / 2]
      for (const [a, b, e, f] of BOX_SIDES) g.quad(at(...a), at(...b), at(...e), at(...f), color)
    },
    // a skin over rings of equally many points, each ring anticlockwise as seen from the far end, with lids
    skin(rings, color, lids = true) {
      const n = rings[0].length
      for (let j = 0; j + 1 < rings.length; j++)
        for (let i = 0; i < n; i++) {
          const m = (i + 1) % n
          g.quad(rings[j][i], rings[j][m], rings[j + 1][m], rings[j + 1][i], color)
        }
      if (!lids) return
      for (let i = 1; i + 1 < n; i++) {
        g.tri(rings[0][0], rings[0][i + 1], rings[0][i], color)
        g.tri(rings.at(-1)[0], rings.at(-1)[i], rings.at(-1)[i + 1], color)
      }
    },
    // something round that stands upright: [height, half width, half depth, x, z] from the bottom up
    turned(list, color, n = 16, wave) {
      g.skin(
        list.map(([y, rx, rz = rx, x = 0, z = 0]) =>
          Array.from({ length: n }, (_, i) => {
            const t = ((i + 0.5) / n) * 2 * PI,
              r = wave ? wave(t, y) : 1
            return [x + rx * r * cos(t), y, z - rz * r * sin(t)]
          }),
        ),
        color,
      )
    },
    // a rod or limb through [x, y, z, radius, …]; flat < 1 makes it thinner across
    limb(path, color, n = 8, flat = 1) {
      const e = new T.Vector3(),
        a = new T.Vector3(),
        c = new T.Vector3()
      g.skin(
        path.map(([x, y, z, r], i) => {
          const p = path[max(0, i - 1)],
            q = path[min(path.length - 1, i + 1)]
          e.set(q[0] - p[0], q[1] - p[1], q[2] - p[2]).normalize()
          a.set(1, 0, 0)
          if (Math.abs(e.x) > 0.9) a.set(0, 0, 1)
          a.addScaledVector(e, -a.dot(e)).normalize()
          c.crossVectors(e, a)
          return Array.from({ length: n }, (_, m) => {
            const t = ((m + 0.5) / n) * 2 * PI,
              u = r * cos(t),
              v = r * flat * sin(t)
            return [x + a.x * u + c.x * v, y + a.y * u + c.y * v, z + a.z * u + c.z * v]
          })
        }),
        color,
      )
    },
    // a round plate on the front
    plate(x, y, z, r, thick, color, n = 18) {
      g.limb([[x, y, z, r], [x, y, z + thick, r]], color, n)
    },
    // a railing from p to q: posts, rails and bars; it may climb
    railing(p, q, color, { h = 1, post = 2.2, bars = 0.55, thick = 0.16 } = {}) {
      const dx = q[0] - p[0],
        dy = q[1] - p[1],
        dz = q[2] - p[2],
        l = hypot(dx, dz),
        t = atan2(-dz, dx),
        n = max(1, Math.round(l / post)),
        at = (f, up) => [p[0] + dx * f, p[1] + dy * f + up, p[2] + dz * f]
      for (const [up, w] of [[h * 0.94, thick * 1.3], [h * 0.12, thick]]) {
        const s = (w * 0.9) / 2,
          nx = (-dz / l) * -s,
          nz = (dx / l) * -s,
          a = at(0, up),
          b = at(1, up),
          ring = ([x, y, z]) => [[x + nx, y - s, z + nz], [x - nx, y - s, z - nz], [x - nx, y + s, z - nz], [x + nx, y + s, z + nz]]
        g.skin([ring(a), ring(b)].map((r) => r.reverse()), color)
      }
      for (let i = 0; i <= n; i++) {
        const [x, y, z] = at(i / n, 0)
        g.box(x, y + h * 0.55, z, thick * 1.9, h * 1.1, thick * 1.9, color, t)
        g.turned([[y + h * 1.1, thick * 1.2, thick * 1.2, x, z], [y + h * 1.35, 0.01, 0.01, x, z]], color, 4)
      }
      const m = Math.round(l / bars)
      for (let i = 1; i < m; i++) {
        const [x, y, z] = at(i / m, h * 0.53)
        g.box(x, y, z, thick * 0.7, h * 0.76, thick * 0.7, color, t)
      }
    },
    // a hipped roof whose eaves swing up at the corners: from w x d at height y in to w1 x d1, h higher
    eave(y, w, d, w1, d1, h, lift, { tiles = [0xd9812f, 0xc46a22], rim = 0xc9ae8c, under = 0xe9dac4, out = 0.9, x = 0, z = 0, horn = 0.34 } = {}) {
      for (let q = 0; q < 4; q++) {
        const [L, l1, o0, o1] = q % 2 ? [d, d1, w / 2, w1 / 2] : [w, w1, d / 2, d1 / 2],
          n = max(6, 2 * Math.round(L / 2.4)),
          turn = (a, o, up) => (q === 0 ? [x + a, up, z + o] : q === 1 ? [x + o, up, z - a] : q === 2 ? [x - a, up, z - o] : [x - o, up, z + a]),
          spot = (s, row, drop = 0) => {
            const b = Math.abs(s) ** 5,
              a = s * (L / 2 + out * b),
              o = o0 + out * b,
              u = y + lift * b
            if (row === 0) return turn(a, o, u - drop)
            if (row === 2) return turn((s * l1) / 2, o1, y + h - drop)
            return turn((a + (s * l1) / 2) / 2, (o + o1) / 2, (u + y + h) / 2 - h * 0.14 - lift * b * 0.18)
          },
          thick = 0.42
        for (let i = 0; i < n; i++) {
          // closer together towards the corners, where it bends
          const f = (m) => sin(((2 * m) / n - 1) * (PI / 2)),
            s = f(i),
            t = f(i + 1),
            c = tiles[i % tiles.length]
          g.quad(spot(s, 0), spot(t, 0), spot(t, 1), spot(s, 1), c)
          g.quad(spot(s, 1), spot(t, 1), spot(t, 2), spot(s, 2), c)
          g.quad(spot(s, 0, thick), spot(t, 0, thick), spot(t, 0), spot(s, 0), rim)
          g.quad(spot(s, 2, h), spot(t, 2, h), spot(t, 0, thick), spot(s, 0, thick), under)
        }
        if (!horn) continue
        // the horn that curls up from the corner
        const [cx, cy, cz] = spot(1, 0),
          r = Math.SQRT1_2 * (cx - x > 0 ? 1 : -1),
          v = Math.SQRT1_2 * (cz - z > 0 ? 1 : -1),
          m = horn / 0.34
        g.limb([[0, -0.25, 0.4], [0.8, 0.35, 0.4], [1.25, 1.25, 0.38], [1.2, 2.1, 0.32], [0.75, 2.7, 0.2]].map(([o, up, R]) => [cx + r * o * m, cy + up * m, cz + v * o * m, R * m]), rim, 6)
      }
    },
    // a gabled roof along x with its boards and two tiles' colours
    gable(y, w, d, h, tiles, board, { x = 0, z = 0, fill } = {}) {
      const n = max(4, Math.round(w / 1.6))
      for (const s of [-1, 1])
        for (let i = 0; i < n; i++) {
          const a = x + (s * w * (2 * i - n)) / (2 * n),
            b = x + (s * w * (2 * i + 2 - n)) / (2 * n)
          g.quad([a, y, z + (s * d) / 2], [b, y, z + (s * d) / 2], [b, y + h, z], [a, y + h, z], tiles[i % tiles.length])
          g.quad([b, y - 0.02, z + (s * d) / 2], [a, y - 0.02, z + (s * d) / 2], [a, y + h - 0.02, z], [b, y + h - 0.02, z], board)
        }
      for (const s of [-1, 1]) {
        const X = x + (s * w) / 2
        for (const t of [-1, 1]) g.limb([[X, y - 0.15, z + t * (d / 2 + 0.2), 0.28], [X, y + h + 0.1, z, 0.28]], board, 4)
        g.limb([[X, y + h, z, 0.26], [X + s * 0.3, y + h + 1.5, z, 0.05]], board, 4)
        if (fill !== undefined) {
          const E = X - s * 0.7,
            f = [[E, y, z + (s * d) / 2], [E, y, z - (s * d) / 2], [E, y + h, z]]
          g.tri(...f, fill)
        }
      }
    },
    done() {
      const geo = new T.BufferGeometry()
      geo.setAttribute('position', new T.BufferAttribute(Float32Array.from(pos), 3))
      geo.setAttribute('color', new T.BufferAttribute(Float32Array.from(col), 3))
      geo.computeVertexNormals()
      geo.userData.painted = true
      return geo
    },
  }
  return g
}
const BOX_SIDES = [
  [[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]],
  [[1, -1, -1], [-1, -1, -1], [-1, 1, -1], [1, 1, -1]],
  [[1, -1, 1], [1, -1, -1], [1, 1, -1], [1, 1, 1]],
  [[-1, -1, -1], [-1, -1, 1], [-1, 1, 1], [-1, 1, -1]],
  [[-1, 1, 1], [1, 1, 1], [1, 1, -1], [-1, 1, -1]],
  [[-1, -1, -1], [1, -1, -1], [1, -1, 1], [-1, -1, 1]],
]
// what else belongs to a landmark, drawn by nameboards.js: { kind, place }
const staged = []
// Lettering on these places: `place` is where frame() put the model, u, v, w, wide and high are in its own measures
const placeNames = []
function placeName([X, Z, a, Y, k], lines, u, v, w, wide, high, back, ink) {
  const nx = sin(a),
    nz = cos(a)
  placeNames.push({ x: X + (nz * u + nx * w) * k, y: Y + v * k, z: Z + (nz * w - nx * u) * k, nx, nz, w: wide * k, h: high * k, lines, back, ink })
}

// ---- พระพุทธมงคลมหาราช on เขาคอหงส์: 19.9 m of gilded brass, standing, the right hand raised ----
function standing(g, gilt, shade, bright, dark) {
  // feet and the hem of the robe
  for (const s of [-1, 1]) {
    g.turned([[0, 0.72, 1.05, s * 0.95, 0.35], [0.35, 0.72, 1.05, s * 0.95, 0.35], [0.7, 0.55, 0.62, s * 0.95, 0], [1.7, 0.56, 0.62, s * 0.9, 0]], gilt, 10)
    g.box(s * 0.95, 0.3, 1.35, 1.2, 0.34, 0.5, bright)
  }
  // the cloak behind, wide at the hem
  g.turned([[1.05, 2.75, 0.3, 0, -0.75], [1.5, 2.7, 0.34, 0, -0.8], [4, 2.4, 0.4, 0, -0.85], [7.5, 2.35, 0.45, 0, -0.75], [11, 2.45, 0.5, 0, -0.5], [13.4, 2.2, 0.5, 0, -0.3]], shade, 18)
  for (const s of [-1, 1]) g.limb([[s * 2.75, 1.15, -0.45, 0.16], [s * 2.35, 4.2, -0.4, 0.16], [s * 2.2, 8, -0.2, 0.14]], bright, 5)
  // the body in its robe
  g.turned(
    [
      [1.25, 1.62, 1.02], [1.55, 1.7, 1.1], [1.75, 1.6, 1.05], [4, 1.72, 1.14], [6.6, 1.93, 1.27], [8.4, 2, 1.3], [9.5, 1.84, 1.17], [9.85, 1.86, 1.2], [10.02, 1.66, 1.05],
      [10.5, 1.54, 1], [11.4, 1.62, 1.08], [12.4, 1.95, 1.2], [13.2, 2.2, 1.17], [13.8, 2.3, 1], [14.25, 1.85, 0.82], [14.5, 1.05, 0.72], [14.8, 0.82, 0.72], [15.3, 0.8, 0.72, 0, 0.05],
    ],
    gilt,
    24,
  )
  g.box(0, 5.4, 1.2, 0.5, 7.4, 0.3, bright)
  for (const s of [-1, 1]) g.box(s * 0.42, 5.4, 1.17, 0.1, 7.5, 0.28, shade)
  g.turned([[9.55, 1.93, 1.25], [9.9, 1.93, 1.27]], bright, 24)
  g.limb([[1.5, 13.95, 0.55, 0.13], [0.75, 12.2, 1.16, 0.13], [0.2, 10.4, 1.05, 0.13]], shade, 5)
  // his left arm hangs down, the right one is raised, palm outwards
  g.limb([[2.05, 13.75, 0, 0.55], [2.5, 12.9, 0, 0.66], [2.72, 11.5, 0, 0.58], [2.78, 10.3, 0.08, 0.5], [2.86, 9.1, 0.2, 0.46], [2.96, 7.7, 0.32, 0.31]], gilt, 10)
  g.limb([[2.96, 7.8, 0.32, 0.3], [3, 7.2, 0.36, 0.42], [3.02, 6.6, 0.36, 0.38], [3.04, 5.7, 0.3, 0.12]], gilt, 8, 0.5)
  g.limb([[-2.05, 13.75, 0, 0.55], [-2.5, 12.9, 0, 0.66], [-2.72, 11.6, 0.1, 0.58], [-2.72, 10.5, 0.4, 0.55], [-2.6, 11, 0.95, 0.46], [-2.42, 12.1, 1.3, 0.34]], gilt, 10)
  g.limb([[-2.42, 12.05, 1.3, 0.33], [-2.4, 12.6, 1.36, 0.5], [-2.4, 13.15, 1.36, 0.5]], gilt, 8, 0.4)
  for (let i = 0; i < 4; i++) g.limb([[-2.74 + i * 0.225, 13.05, 1.36, 0.12], [-2.76 + i * 0.235, 14.05 + [0.05, 0.22, 0.2, 0][i], 1.33, 0.08]], gilt, 6)
  g.limb([[-1.98, 12.5, 1.36, 0.14], [-1.78, 13.15, 1.4, 0.09]], gilt, 6)
  // head: the face looks a little down, tight curls, a flame on the crown
  g.turned([[14.95, 0.45, 0.4, 0, 0.45], [15.15, 0.78, 0.8, 0, 0.28], [15.6, 1, 1.05, 0, 0.18], [16.3, 1.1, 1.16, 0, 0.12], [17.1, 1.1, 1.16, 0, 0.1], [17.6, 0.98, 1.02, 0, 0.08]], gilt, 20)
  g.turned([[15.55, 0.9, 0.62, 0, -0.35], [16.1, 1.17, 0.92, 0, -0.27], [16.9, 1.22, 1.06, 0, -0.16], [17.35, 1.22, 1.24, 0, -0.02], [17.8, 1.06, 1.1, 0, 0], [18.15, 0.74, 0.76, 0, 0], [18.3, 0.56, 0.58, 0, 0], [18.62, 0.48, 0.5, 0, 0], [18.8, 0.3, 0.32, 0, 0]], shade, 20)
  g.turned([[18.75, 0.18, 0.18], [19, 0.27, 0.16], [19.35, 0.17, 0.12], [19.9, 0.01, 0.01]], bright, 8)
  for (const s of [-1, 1]) {
    g.limb([[s * 1.16, 16.9, 0.05, 0.12], [s * 1.26, 16.4, 0.05, 0.24], [s * 1.2, 15.5, 0.08, 0.16], [s * 1.12, 14.85, 0.12, 0.13]], gilt, 6)
    // brow, eye
    g.limb([[s * 0.14, 16.72, 1.26, 0.05], [s * 0.48, 16.92, 1.14, 0.06], [s * 0.86, 16.74, 0.82, 0.04]], dark, 5)
    g.limb([[s * 0.2, 16.42, 1.23, 0.04], [s * 0.5, 16.38, 1.13, 0.07], [s * 0.82, 16.45, 0.86, 0.04]], dark, 5)
  }
  g.limb([[0, 16.8, 1.22, 0.07], [0, 16.2, 1.36, 0.12], [0, 15.95, 1.36, 0.16]], bright, 6)
  g.limb([[-0.34, 15.66, 1.12, 0.03], [0, 15.6, 1.22, 0.08], [0.34, 15.66, 1.12, 0.03]], dark, 5)
}
// a golden urn with an onion top, as on the corners of the terrace
// what smokes in the town (smoke.js): where, and what it is: joss sticks, a pot, a grill
const fumes = []
// a place of a landmark (its own metres, before it is turned and scaled) in the town
const inTown = ([x, z, a, y, k], u, v, w) => [x + (Math.cos(a) * u + Math.sin(a) * w) * k, y + v * k, z + (Math.cos(a) * w - Math.sin(a) * u) * k]
function joss(place, u, v, w) {
  const [x, y, z] = inTown(place, u, v, w)
  fumes.push({ x, y, z, a: place[2], what: 'incense' })
}
function urn(g, x, y, z, k, color, band) {
  g.turned([[0, 0.95], [0.3, 1], [0.55, 0.6], [0.9, 0.62], [1.1, 0.95], [1.3, 0.8]].map(([h, r]) => [y + h * k, r * k, r * k, x, z]), band, 14)
  g.turned([[1.3, 0.85], [1.9, 1.35], [2.5, 1.5], [3.1, 1.32], [3.7, 0.85], [4.2, 0.45], [4.7, 0.22], [5.9, 0.03]].map(([h, r]) => [y + h * k, r * k, r * k, x, z]), color, 14)
}
function buddha(b, place, deep) {
  const g = carving(),
    gilt = 0xeaae2e,
    shade = 0xc98a1e,
    bright = 0xf7cb52,
    dark = 0x5a3a12,
    marble = 0xf4f0ea,
    granite = 0x8b8c8d,
    slate = 0x6f7173
  // the forecourt, two terraces of grey granite with white balustrades, and the plinth
  g.box(0, 0.1 - deep / 2, 6, 40, deep, 44, 0xa9a29a)
  g.box(0, 0.12, 21, 26, 0.04, 12, 0xa8665a)
  g.box(0, 1.6, 0, 26, 3.2, 26, granite)
  g.box(0, 3.1, 0, 26.6, 0.3, 26.6, slate)
  g.box(0, 4, 0, 18, 1.8, 18, granite)
  g.box(0, 4.8, 0, 18.5, 0.25, 18.5, slate)
  g.box(0, 5.6, 0, 9.4, 1.8, 9.4, granite)
  g.box(0, 6.45, 0, 9.9, 0.3, 9.9, slate)
  g.box(0, 6.95, 0, 7.4, 0.9, 7.4, granite)
  const round = (half, y, gap) => {
    for (const s of [-1, 1]) {
      g.railing([s * half, y, -half], [s * half, y, half], marble)
      g.railing([-half, y, s * half], [s > 0 ? -gap : half, y, s * half], marble)
    }
    g.railing([gap, y, half], [half, y, half], marble)
  }
  round(12.9, 3.25, 4.2)
  round(8.8, 4.92, 1.8)
  // the edge of the forecourt where the hill falls away: open to the cars' way up (nameboards.js) and to the cable car (sights.js)
  g.railing([-19.7, 0.1, -15.7], [-19.7, 0.1, 18], marble)
  g.railing([19.7, 0.1, -15.7], [19.7, 0.1, -5.6], marble)
  for (const [p, q] of town.cable ? [[-19.7, -8.4], [6.6, 19.7]] : [[-19.7, 19.7]]) g.railing([p, 0.1, -15.7], [q, 0.1, -15.7], marble)
  // the landing in front, stairs going down to both sides, and up to the statue
  g.box(0, 1.6, 15.2, 8.4, 3.2, 4.4, granite)
  g.railing([-4.1, 3.2, 17.2], [4.1, 3.2, 17.2], marble)
  for (const s of [-1, 1]) {
    const steps = 12
    for (let i = 0; i < steps; i++) {
      const h = (3.2 * (steps - i)) / (steps + 1)
      g.box(s * (4.2 + (i + 0.5) * 0.62), h / 2, 16, 0.62, h, 2.4, i % 2 ? 0x9a9b9c : granite)
    }
    g.railing([s * 4.2, 3.2, 17.2], [s * 11.6, 0.3, 17.2], marble)
    urn(g, s * 7.4, 4.9, 7.4, 0.95, 0xe2a92f, shade)
    urn(g, s * 7.4, 4.9, -7.4, 0.95, 0xe2a92f, shade)
    // black tablets, vases and lamps by the altar
    g.box(s * 3, 1.75, 17.6, 1.9, 2.3, 0.16, 0x1d2023)
    g.box(s * 3, 1.75, 17.7, 1.6, 2, 0.05, 0x2b2f33)
    g.box(s * 3, 2.4, 17.74, 0.5, 0.45, 0.04, 0xd9a637)
    g.turned([[0, 0.3], [0.5, 0.42], [1.1, 0.3], [1.35, 0.36]].map(([y, r]) => [y, r, r, s * 1.9, 18.7]), 0xb5774a, 10)
    g.turned([[1.35, 0.35], [1.8, 0.55], [2.2, 0.3]].map(([y, r]) => [y, r, r, s * 1.9, 18.7]), s > 0 ? 0xc7355a : 0xe08a2a, 7)
    // flags
    g.limb([[s * 5.6, 4.9, 9.3, 0.06], [s * 5.6, 11, 9.3, 0.05]], 0xd8d8d4, 6)
    if (s < 0) for (const [i, c] of [0xc8242c, 0xffffff, 0x2a2f78, 0xffffff, 0xc8242c].entries()) g.box(-4.5, 10.75 - [0, 0.27, 0.6, 0.93, 1.2][i], 9.3, 2.1, [0.27, 0.27, 0.42, 0.27, 0.27][i], 0.05, c)
    else g.box(6.7, 10.15, 9.3, 2.1, 1.4, 0.05, 0xf2bf1f)
  }
  for (let i = 0; i < 7; i++) g.box(0, 3.35 + i * 0.27, 11.3 - i * 0.42, 3.4, 0.3, 0.5, i % 2 ? 0x9a9b9c : granite)
  for (let i = 0; i < 6; i++) g.box(0, 5 + i * 0.27, 6.6 - i * 0.36, 2.8, 0.3, 0.45, i % 2 ? 0x9a9b9c : granite)
  joss(place, 0, 1.75, 20.1)
  g.box(0, 0.5, 18.9, 2.6, 1, 0.9, 0xb3201c)
  g.box(0, 1.05, 18.9, 2.8, 0.12, 1.05, 0xe0a62f)
  // the inscription, the lotus and the statue
  g.box(0, 7.55, 0, 6.2, 0.7, 6.2, shade)
  g.turned([[7.6, 2.3], [7.95, 2.85], [8.35, 2.95], [8.75, 2.62], [8.9, 2.25]], gilt, 48, (t) => 1 + 0.045 * Math.abs(sin(t * 8)))
  g.turned([[8.85, 2.3], [9.15, 2.68], [9.4, 2.62], [9.42, 0.5]], bright, 48, (t) => 1 + 0.03 * Math.abs(cos(t * 8)))
  g.at(0, 9.4, 0)
  standing(g, gilt, shade, bright, dark)
  g.at(0, 1.1, 19, 0.13)
  standing(g, gilt, shade, bright, dark)
  g.at()
  const geo = g.done()
  // (nobody climbs onto the statue or the small one before it: solids.js)
  geo.userData.holy = (x, y, z) => (y > 7.45 && Math.abs(x) < 3.2 && Math.abs(z) < 3.2) || (y > 1.12 && Math.abs(x) < 0.6 && Math.abs(z - 19) < 0.45)
  b(0, 0, 0, 1, 1, 1, 0xffffff, geo)
  staged.push({ kind: 'mongkol', place })
}

// ---- วัดหาดใหญ่ใน, พระพุทธมหัตตมงคล: the reclining Buddha, 35 m, pale skin, black curls, a golden robe ----
function reclining(b, place) {
  const g = carving(),
    skin = 0xeedbbd,
    robe = 0xe0a02c,
    fold = 0xc98a20,
    curls = 0x23211f
  // (on a pedestal in its hall: nameboards.js)
  const lie = 3
  g.at(0, lie, -1)
  // he lies on his right side, facing you, the head to your left
  const body = [
    [17, 2.1, 1.75, 1.15], [16.4, 2.2, 1.95, 1.3], [15, 1.95, 1.6, 1.25], [12, 2.05, 1.75, 1.45], [7, 2.4, 2.15, 1.8], [2.5, 2.95, 2.75, 2.2], [-1, 2.95, 2.65, 2.1], [-4, 2.8, 2.25, 1.9], [-7, 3.35, 2.75, 1.95],
    [-9, 3.95, 2.95, 1.8], [-10.3, 4.6, 2.1, 1.4], [-11, 5.3, 1.15, 1.05],
  ]
  const ring = ([x, y, ry, rz]) =>
    Array.from({ length: 18 }, (_, i) => {
      const t = ((i + 0.5) / 18) * 2 * PI
      return [x, max(0, y + ry * sin(t)), rz * cos(t)]
    })
  g.skin(body.slice(0, 3).map(ring), skin)
  g.skin(body.slice(2, 10).map(ring), robe)
  g.skin(body.slice(9).map(ring), skin)
  // the chest is bare on his right; folds of the robe
  g.limb([[-9.2, 6.6, 0.9, 0.3], [-8.4, 4.6, 1.85, 0.28], [-7.2, 2.2, 1.9, 0.25]], fold, 6)
  for (const x of [13.6, 10.4, 6.4]) g.skin([[x + 0.12, 0.05], [x - 0.12, 0.05]].map(([X, more]) => { const j = body.findIndex((q, i) => i && q[0] <= X), p = body[j - 1], q = body[j], f = (X - p[0]) / (q[0] - p[0]); return ring([X, p[1] + (q[1] - p[1]) * f, p[2] + (q[2] - p[2]) * f + more, p[3] + (q[3] - p[3]) * f + more]) }), fold)
  g.limb([[-8.6, 6.5, 0.8, 0.95], [-6.6, 6, 1.3, 0.92], [-3.4, 5.4, 1.5, 0.8], [0.5, 5.5, 1.5, 0.66], [2.6, 5.6, 1.4, 0.5]], robe, 10)
  g.limb([[2.4, 5.6, 1.4, 0.5], [4, 5.4, 1.4, 0.55], [5.6, 4.9, 1.35, 0.2]], skin, 8, 0.55)
  // the right arm props up the head
  g.limb([[-8.8, 2, 1.2, 0.95], [-11.4, 0.95, 1.5, 0.85], [-13.6, 0.95, 1.4, 0.8], [-13.7, 2.6, 1.2, 0.62], [-13.2, 4.4, 1, 0.5], [-13, 5.6, 0.95, 0.6], [-13.4, 6.8, 0.9, 0.3]], skin, 10)
  // head, tilted, with the curls and the flame
  const tilt = 0.72,
    along = (u, v) => [-11 - u * cos(tilt) - v * sin(tilt), 5.4 + u * sin(tilt) - v * cos(tilt)]
  const lathe = (list, color, dz = 0) =>
    g.skin(
      list.map(([u, r, rz = r, v = 0]) =>
        Array.from({ length: 16 }, (_, i) => {
          const t = ((i + 0.5) / 16) * 2 * PI,
            [x, y] = along(u, v + r * cos(t))
          return [x, y, dz + rz * sin(t)]
        }),
      ),
      color,
    )
  lathe([[-0.2, 0.9, 0.85], [0.5, 1.35, 1.3], [1.4, 1.7, 1.75], [2.6, 1.8, 1.9], [3.6, 1.62, 1.7]], skin, 0.25)
  lathe([[1.3, 1.5, 1.2], [2.4, 1.95, 1.55], [3.3, 2, 1.85], [4.1, 1.75, 1.75], [4.8, 1.2, 1.25], [5.1, 0.85, 0.85], [5.6, 0.7, 0.7], [6, 0.35, 0.35], [7.4, 0.03, 0.03]], curls, -0.1)
  const face = (u, v, z, r) => [...along(u, v), z, r]
  for (const s of [-1, 1]) {
    g.limb([face(2.62, s * 0.25, 2.12, 0.06), face(2.85, s * 0.75, 1.98, 0.08), face(2.7, s * 1.25, 1.6, 0.05)], curls, 5)
    g.limb([face(2.2, s * 0.35, 2.12, 0.06), face(2.18, s * 0.8, 1.95, 0.11), face(2.25, s * 1.25, 1.6, 0.05)], curls, 5)
    g.limb([face(3, s * 1.75, 0.1, 0.15), face(2.3, s * 1.95, 0.1, 0.32), face(0.9, s * 1.8, 0.2, 0.2), face(0, s * 1.6, 0.3, 0.16)], skin, 6)
  }
  g.limb([face(2.7, 0, 2.1, 0.1), face(1.9, 0, 2.35, 0.2), face(1.55, 0, 2.3, 0.26)], skin, 6)
  g.limb([face(1, -0.55, 1.85, 0.05), face(0.95, 0, 2.05, 0.13), face(1, 0.55, 1.85, 0.05)], 0xc98d72, 5)
  // the soles of the feet and the toes
  for (let i = 0; i < 5; i++) g.box(17.1, 0.7 + i * 0.7, 0.4, 0.5, 0.55, 1.1, skin)
  g.at()
  const geo = g.done()
  geo.userData.holy = () => true
  b(0, 0, 0, 1, 1, 1, 0xffffff, geo)
  staged.push({ kind: 'naihall', place })
}

// ---- วัดฉื่อฉาง: white tiled halls, orange roofs whose corners swing up, a pavilion on top, green gates in front ----
const CC_UP = 0.7
let ccDims = [30, 37] // chuechang plan width × depth in metres (its local x × z)
function chuechang(b, place) {
  const g = carving(),
    [W, D] = ccDims,
    white = 0xf6f4ee,
    cream = 0xe4d8c6,
    carved = 0x9c7450,
    brown = 0x7d3b2a,
    dark = 0x33231d,
    red = 0xc22a20,
    green = [0x3f9a6c, 0x2f8458],
    f1 = D / 2 - 7, // the front of the front hall, and of the hall behind
    f2 = f1 - 9,
    wf = W - 7,
    wb = W - 1
  // (the halls stand on a terrace: 0.8 of it here, the rest because all of it is lifted)
  const up = CC_UP
  g.box(0, 0.02, 0, W, 0.08, D, 0xb9b2a4)
  g.at(0, up, 0)
  g.box(0, (0.8 - up) / 2, (f1 + 1.5 - D / 2) / 2, W - 1, 0.8 + up, f1 + 1.5 + D / 2, 0xd5ccbf)
  // ---- the front hall: a porch with carved columns, a white storey with round windows
  g.box(0, 3.4, f1 - 6, wf - 1, 5.2, 6, cream)
  g.box(0, 3, f1 - 2.95, wf - 4, 4.2, 0.12, dark)
  for (const s of [-1, 1]) g.box(s * wf * 0.2, 1.7, f1 - 2.5, wf * 0.24, 1.7, 0.4, red)
  const cols = 6
  for (let i = 0; i < cols; i++) {
    const x = (i / (cols - 1) - 0.5) * (wf - 0.8)
    for (const [y0, y1, r, c] of [[0.8, 1.5, 0.62, cream], [1.5, 5.2, 0.42, 0xe9dfcf], [5.2, 6.2, 0.6, carved]]) g.limb([[x, y0, f1, r], [x, y1, f1, r * 0.92]], c, 10)
    if (i < cols - 1) g.turned([[4.3, 0.12], [4.45, 0.42], [4.85, 0.52], [5.25, 0.42], [5.4, 0.12]].map(([y, r]) => [y, r, r, x + (wf - 0.8) / (cols - 1) / 2, f1 - 0.4]), red, 10)
  }
  for (const s of [-1, 1]) for (let i = 1; i < 3; i++) g.limb([[s * (wf - 0.8) * 0.5, 0.8, f1 - i * 3.6, 0.45], [s * (wf - 0.8) * 0.5, 6.2, f1 - i * 3.6, 0.42]], cream, 8)
  g.eave(5.9, wf + 3, 13, wf - 0.6, 9, 1.7, 2.6, { z: f1 - 4.5 })
  g.box(0, 9.6, f1 - 4.5, wf - 0.6, 5.6, 8.8, white)
  const face = f1 - 0.1
  for (let i = 0; i <= 6; i++) {
    const x = (i / 6 - 0.5) * (wf - 1)
    if (i !== 3) g.box(x, 9.7, face + 0.12, 0.72, 4.8, 0.3, carved)
    if (i !== 3) g.box(x, 11.9, face + 0.3, 1.1, 0.7, 0.6, brown)
  }
  const bay = (wf - 1) / 6
  for (const x of [-2.5 * bay, -1.5 * bay, 1.5 * bay, 2.5 * bay]) {
    g.plate(x, 9.5, face, 1.02, 0.12, 0x8d6a32)
    g.plate(x, 9.5, face + 0.1, 0.78, 0.08, 0xe3cf9d)
    g.plate(x, 9.5, face + 0.16, 0.5, 0.06, 0x54351f)
    // small blue flowers on the tiles
    for (let i = 0; i < 4; i++) for (const y of [7.5, 8.2, 10.8, 11.4]) g.box(x + (i - 1.5) * 0.72, y, face + 0.02, 0.17, 0.22, 0.05, 0x6f8fb0)
  }
  for (let q = 0; q < 2; q++) for (const s of [-1, 1]) for (let i = 0; i < 3; i++) g.box(s * (wf / 2 - 0.28), 9.7, f1 - 1.6 - i * 2.9, 0.12, 4.8, 0.7, carved)
  // the door in the middle with its painted panels, and the name over it
  g.box(0, 9.4, face + 0.05, bay * 1.72, 4.6, 0.16, 0xdfe5ea)
  for (const s of [-1, 1]) for (const [y, c] of [[8, 0xc58a3a], [9.3, 0x4f7f9f], [10.5, 0x4f8a63]]) g.box(s * bay * 0.66, y, face + 0.15, 0.95, 0.85, 0.08, c)
  g.box(0, 8.6, face + 0.2, 2.5, 3, 0.14, 0x8c3a2e)
  g.plate(0, 10.05, face + 0.13, 1.25, 0.14, 0x8c3a2e, 20)
  g.box(0, 8.6, face + 0.3, 0.07, 3, 0.05, dark)
  g.box(0, 11.75, face + 0.16, bay * 1.7, 0.8, 0.12, 0xf2e6cf)
  g.eave(12.1, wf + 3.4, 13.2, wf - 0.4, 9, 1.7, 2.8, { z: f1 - 4.5 })
  g.box(0, 13.6, f1 - 4.5, wf - 1.2, 0.6, 8.4, cream)
  g.railing([-wf / 2 + 0.4, 13.8, f1 - 0.6], [wf / 2 - 0.4, 13.8, f1 - 0.6], cream, { h: 1.05 })
  // the white stairs up to the terrace
  for (let i = 0; i < 9; i++) g.box(0, 14 + i * 0.32, f1 - 2.6 - i * 0.6, 9.6 - i * 0.62, 0.34 + 0, 0.9, i % 2 ? 0xeeeae2 : white)
  for (const s of [-1, 1]) g.railing([s * 5.1, 13.9, f1 - 2.2], [s * 2.6, 16.8, f1 - 7.4], cream, { h: 0.9, post: 1.4 })
  // ---- the wider hall behind it, two eaves high, with a terrace on its roof
  const z2 = (f2 - D / 2 + 1) / 2,
    d2 = f2 + D / 2 - 1
  g.box(0, 8, z2, wb - 2, 15, d2 - 1, white)
  for (const s of [-1, 1]) {
    for (let i = 0; i < 5; i++) {
      const z = z2 + (i / 4 - 0.5) * (d2 - 2.4)
      g.limb([[s * (wb / 2 - 0.4), 0.8, z, 0.42], [s * (wb / 2 - 0.4), 15, z, 0.4]], cream, 8)
      if (i < 4) for (const y of [4.2, 11.4]) g.box(s * (wb / 2 - 0.96), y, z + (d2 - 2.4) / 8, 0.12, 2.4, 1.7, brown)
    }
    for (const y of [3.6, 11.2]) g.box(s * (wf / 2 + 1.6), y, f2 - 0.4, 1.8, 3, 0.2, dark)
  }
  // the back looks at the houses behind: columns and red windows too
  for (let i = 0; i < 6; i++) {
    const x = (i / 5 - 0.5) * (wb - 2),
      z = -D / 2 + 1.2
    g.limb([[x, 0.8, z, 0.42], [x, 15, z, 0.4]], cream, 8)
    if (i < 5) for (const y of [4.2, 11.4]) g.box(x + (wb - 2) / 10, y, z + 0.28, 2.6, 2.4, 0.12, brown)
  }
  g.eave(8.8, wb + 4, d2 + 4, wb - 2, d2 - 1.2, 1.9, 2.8, { z: z2 })
  g.eave(14.6, wb + 4, d2 + 4, wb - 2.4, d2 - 1.4, 1.9, 3, { z: z2 })
  g.box(0, 16.2, z2, wb - 2.6, 0.7, d2 - 1.6, cream)
  const r = wb / 2 - 1.7,
    zf = z2 + d2 / 2 - 1.2,
    zb = z2 - d2 / 2 + 1.2
  for (const s of [-1, 1]) {
    g.railing([s * r, 16.5, zb], [s * r, 16.5, zf], cream, { h: 1.05 })
    g.railing([s < 0 ? -r : 2.6, 16.5, zf], [s < 0 ? -2.6 : r, 16.5, zf], cream, { h: 1.05 })
    // little pavilions with green roofs on the corners
    const px = s * (r - 2),
      pz = zf - 1.9
    for (let i = 0; i < 6; i++) g.limb([[px + cos((i * PI) / 3), 16.5, pz + sin((i * PI) / 3), 0.13], [px + cos((i * PI) / 3), 18.6, pz + sin((i * PI) / 3), 0.13]], cream, 5)
    g.turned([[18.5, 1.95], [18.75, 1.7], [19.5, 0.7], [19.6, 1.15], [20.4, 0.25], [20.8, 0.12]].map(([y, q]) => [y, q, q, px, pz]), green[0], 8, (t) => 1 + 0.1 * cos(t * 6))
    g.turned([[20.7, 0.1], [20.95, 0.27], [21.2, 0.27], [21.45, 0.05]].map(([y, q]) => [y, q, q, px, pz]), 0x2f9a5e, 8)
  }
  // ---- the pavilion on top
  const zp = z2 + 1
  g.box(0, 18.4, zp, 8.6, 4, 8.6, 0x6b5a4c)
  for (const s of [-1, 1])
    for (const t of [-1, -0.36, 0.36, 1]) {
      g.limb([[t * 5.2, 16.5, zp + s * 5.2, 0.34], [t * 5.2, 21.4, zp + s * 5.2, 0.32]], cream, 8)
      g.limb([[s * 5.2, 16.5, zp + t * 5.2, 0.34], [s * 5.2, 21.4, zp + t * 5.2, 0.32]], cream, 8)
      g.box(t * 5.2, 20.6, zp + s * 5.2, 1.5, 0.5, 0.36, carved)
      g.box(s * 5.2, 20.6, zp + t * 5.2, 0.36, 0.5, 1.5, carved)
    }
  for (const s of [-1, 1]) {
    g.box(0, 21.1, zp + s * 5.2, 10.8, 0.9, 0.5, carved)
    g.box(s * 5.2, 21.1, zp, 0.5, 0.9, 10.8, carved)
  }
  g.eave(21.5, 13, 13, 7, 7, 1.7, 2.3, { z: zp })
  g.box(0, 23.6, zp, 6.2, 1.5, 6.2, brown)
  g.eave(24.1, 8, 8, 1.6, 1.6, 1.9, 1.9, { z: zp, horn: 0.28 })
  g.box(0, 26, zp, 3.2, 0.5, 0.6, cream)
  g.turned([[26, 0.4], [26.5, 0.34], [26.7, 0.42], [27.9, 0.03]].map(([y, q]) => [y, q, q, 0, zp]), 0xe2a92f, 8)
  for (const s of [-1, 1]) g.limb([[s * 0.9, 26.1, zp, 0.25], [s * 1.7, 26.5, zp, 0.27], [s * 2.3, 26.2, zp, 0.24], [s * 2.8, 27, zp, 0.12]], 0x3f9a6c, 6)
  // ---- the wall towards the street (the gates: nameboards.js)
  g.at()
  const gz = D / 2 - 1
  for (const s of [-1, 1]) {
    g.box(s * (W / 2 - 9.1), 1.6, gz, 3.6, 2.4, 0.4, white)
    g.box(s * (W / 2 - 9.1), 1.6, gz + 0.22, 2, 1.3, 0.05, 0x9fc0b0)
    g.box(s * (W / 2 - 9.1), 0.3, gz, 3.6, 0.5, 0.5, 0xb9b2a4)
    g.eave(2.9, 4.6, 1.8, 3.4, 0.4, 0.8, 0.5, { x: s * (W / 2 - 9.1), z: gz, tiles: green, rim: 0xe6ebe6, under: 0x2f7a55, out: 0.3, horn: 0.14 })
  }
  for (const s of [-1, 1]) for (const t of [-1, 1]) g.box(s * 2.5, 2.05, gz - 1.4 + t, 0.4, 4, 0.4, white)
  g.eave(4, 7.6, 4.2, 3.6, 0.6, 1.5, 1, { z: gz - 1.4, tiles: green, rim: 0xe6ebe6, under: 0x2f7a55, out: 0.5, horn: 0.2 })
  g.limb([[-1.8, 5.6, gz - 1.4, 0.2], [-0.9, 6.1, gz - 1.4, 0.24], [0, 5.7, gz - 1.4, 0.2], [0.9, 6.1, gz - 1.4, 0.24], [1.8, 5.6, gz - 1.4, 0.2]], 0xd9882c, 6)
  b(0, 0, 0, 1, 1, 1, 0xffffff, g.done())
  staged.push({ kind: 'chuechang', place, wide: W, deep: D, front: f1, up, gate: gz })
  joss(place, 0, 1.55, f1 + (gz - f1) * 0.42)
}

// ---- สถานีรถไฟหาดใหญ่, from the end of ถนนธรรมนูญวิถี: three white pointed gables over orange and blue ----
function stationFront(b, place, W, D) {
  const g = carving(),
    orange = 0xe2704a,
    white = 0xf5f5f2,
    blue = 0x24489a,
    dark = 0x2b2d30,
    steel = 0x9aa0a4,
    top = 15
  // the block itself, a little larger than the walls it covers
  g.box(0, top / 2, -D / 2, W, top, D, orange)
  for (const s of [-1, 1]) {
    g.box(s * W * 0.28, 9.3, 0.12, W * 0.16, 11.4, 0.5, white)
    g.box(s * W * 0.185, 9.3, 0.05, W * 0.045, 11.4, 0.3, dark)
    g.box(s * W * 0.485, 7.6, 0.25, W * 0.04, 14.8, 0.6, orange)
  }
  g.box(0, 9.3, 0.18, W * 0.31, 11.4, 0.5, blue)
  const lattice = (x, y, w, h, z = 0.06) => {
    g.box(x, y, z, w, h, 0.16, dark)
    const n = Math.round(w / 0.46),
      m = Math.round(h / 0.6)
    for (let i = 0; i < n; i++)
      for (let j = 0; j < m; j++) {
        const cx = x + ((i + 0.5) / n - 0.5) * w,
          cy = y + ((j + 0.5) / m - 0.5) * h,
          a = w / n / 2,
          e = h / m / 2,
          t = 0.055
        // a diamond, as four thin bars
        for (const [p, q] of [[1, 1], [-1, 1], [-1, -1], [1, -1]]) {
          const A = [cx + p * a, cy, z + 0.1],
            B = [cx, cy + q * e, z + 0.1]
          g.quad(...(p * q > 0 ? [A, [A[0], A[1] + q * t * 2, A[2]], [B[0], B[1], B[2]], [B[0], B[1] - q * t * 2, B[2]]] : [A, [A[0], A[1] - -q * t * -2, A[2]], [B[0], B[1], B[2]], [B[0], B[1] - q * t * 2, B[2]]]), 0xb9bdbf)
        }
      }
  }
  for (const s of [-1, 1]) for (const [y, h] of [[13.8, 1.8], [10.1, 2], [6.3, 2]]) {
    lattice(s * W * 0.405, y, W * 0.105, h, 0.12)
    lattice(s * W * 0.305, y, W * 0.085, h, 0.34)
  }
  // the gables
  for (const i of [-1, 0, 1]) {
    const x = (i * W) / 3,
      w = W / 6 - 0.1,
      A = [[-w, 14.9], [w, 14.9], [w, 16.1], [0, 20], [-w, 16.1]],
      n = w * 0.6,
      B = [[-n, 15.1], [n, 15.1], [n, 16.3], [0, 18.5], [-n, 16.3]]
    for (const [P, z0, z1, c] of [[A, -1.6, 0.75, white], [B, 0.7, 0.8, dark]]) g.skin([z0, z1].map((z) => P.map(([u, v]) => [x + u, v, z])), c)
    for (let j = 0; j < 7; j++) for (const s of [-1, 1]) g.box(x + (s * n * (j % 2 ? 0.25 : 0.72)) , 15.35 + j * 0.42, 0.83, 0.16, 0.16, 0.05, j < 3 || j % 2 ? 0xc9cdcf : dark)
  }
  // the clock, and the name on its scroll
  g.limb([[0, 8.7, 0.4, 0.98], [0, 8.7, 0.62, 0.98]], white, 6)
  g.limb([[0, 8.7, 0.6, 0.82], [0, 8.7, 0.66, 0.82]], 0xdfe6ea, 6)
  g.box(0, 9, 0.7, 0.09, 0.62, 0.05, dark)
  g.box(0.22, 8.72, 0.7, 0.46, 0.08, 0.05, dark)
  g.box(0, 6.4, 0.72, W * 0.7, 1.75, 0.35, white)
  for (const s of [-1, 1]) g.limb([[s * W * 0.35, 6.4, 0.55, 0.62], [s * W * 0.35, 6.4, 0.9, 0.62]], white, 10)
  // the canopy, white marble below with slanting stripes, steps, planters
  g.box(0, 3.75, 1.5, W + 0.6, 0.55, 3.6, steel)
  g.box(0, 1.8, 0.35, W, 3.6, 0.2, 0xe9ebec)
  for (const x of [-0.42, -0.2, 0.2, 0.42]) {
    g.box(x * W, 1.8, 2.9, 0.45, 3.5, 0.45, white)
    for (let j = 0; j < 4; j++) g.box(x * W, 0.7 + j * 0.8, 3.14, 0.45, 0.28, 0.04, dark)
  }
  g.box(0, 1.3, 0.5, 2.6, 2.6, 0.1, 0x3a4248)
  for (const s of [-1, 1]) {
    g.box(s * W * 0.33, 0.45, 5, W * 0.3, 0.9, 1.5, 0xb9b3a8)
    for (let i = 0; i < 5; i++) g.turned([[0.85, 0.35], [1.25, 0.6], [1.75, 0.45], [2, 0.1]].map(([y, r]) => [y, r, r, s * W * (0.21 + i * 0.06), 5]), i % 2 ? 0x4d8a3c : 0x3f7a38, 7)
  }
  for (let i = 0; i < 3; i++) g.box(0, 0.12 + i * 0.16, 4.6 - i * 0.4, 4.4, 0.18, 1.2, 0xc7c2b8)
  // flags
  g.limb([[0, 0, 7.2, 0.07], [0, 12.4, 7.2, 0.05]], 0xe4e4e0, 6)
  for (const [i, c] of [0xc8242c, 0xffffff, 0x2a2f78, 0xffffff, 0xc8242c].entries()) g.box(1.25, 12 - [0, 0.3, 0.68, 1.06, 1.36][i], 7.2, 2.4, [0.3, 0.3, 0.46, 0.3, 0.3][i], 0.05, c)
  b(0, 0, 0, 1, 1, 1, 0xffffff, g.done())
  staged.push({ kind: 'trainhotel', place, wide: W })
  placeName(place, [{ text: 'สถานีรถไฟหาดใหญ่', size: 62, y: 62, weight: 800 }, { text: 'HAADYAI STATION', size: 46, y: 114, weight: 800 }], 0, 6.42, 0.93, W * 0.5, 1.62, '#f7f7f4', '#c0901a')
}

// ---- เซ็นทรัล หาดใหญ่: silver and copper panels folded like paper, a prism of glass at the corner ----
// `walls`: the sides towards the street as [x0, z0, x1, z1, bottom, top, what], in units; m is a metre
function centralFront(walls, y, m) {
  const g = carving()
  let seed = 7
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647,
    silver = [0xc6cbcf, 0xb7bdc2, 0xd6dadc, 0xaab1b6, 0xcdd2d5],
    copper = [0xd08444, 0xbf7237, 0xdc9453, 0xb3672f],
    glassy = [0x7fa0a8, 0x8fb0b6, 0x6d8f98, 0xa3bfc3]
  for (const [x0, z0, x1, z1, lo, hi, what] of walls) {
    const L = hypot(x1 - x0, z1 - z0) / m,
      ux = (x1 - x0) / L / m,
      uz = (z1 - z0) / L / m,
      // out of the wall: the outline goes round with the building on its left
      nx = -uz,
      nz = ux,
      p = (s, h, o) => [x0 + (ux * s + nx * o) * m, y + h * m, z0 + (uz * s + nz * o) * m],
      face = (a, b, c, color) => {
        // seen from outside, whichever way round the corners came
        const e = [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
          f = [c[0] - a[0], c[1] - a[1], c[2] - a[2]],
          out = (e[1] * f[2] - e[2] * f[1]) * nx + (e[0] * f[1] - e[1] * f[0]) * nz
        out > 0 ? g.tri(a, b, c, color) : g.tri(a, c, b, color)
      },
      cols = max(2, Math.round(L / (what === 'glass' ? 3.4 : 8))),
      rows = what === 'glass' ? 6 : 3,
      topAt = (s) => (what === 'lattice' ? hi + clamp((s / L - 0.52) / 0.48, 0, 1) * 9 : what === 'silver' ? hi - (s / L) * 3 : hi),
      pts = []
    for (let i = 0; i <= cols; i++) {
      pts.push([])
      for (let j = 0; j <= rows; j++) {
        const edge = i === 0 || i === cols,
          rim = j === 0 || j === rows,
          loose = what === 'glass' ? 0 : 1,
          s = (i / cols) * L + (edge ? 0 : loose * (rnd() - 0.5) * (L / cols) * 0.8),
          t = j / rows + (rim ? 0 : loose * (rnd() - 0.5) * 0.24),
          h = lo + (topAt(s) - lo) * t
        pts[i].push([s, h, what === 'glass' ? 1.4 * sin((i / cols) * PI) : edge ? 0.5 : 0.5 + rnd() * 1.7])
      }
    }
    // the dark wall behind the joints
    face(p(0, lo, 0.3), p(L, lo, 0.3), p(L, topAt(L), 0.3), 0x34383b)
    face(p(0, lo, 0.3), p(L, topAt(L), 0.3), p(0, topAt(0), 0.3), 0x34383b)
    for (let i = 0; i < cols; i++)
      for (let j = 0; j < rows; j++) {
        const [a, b, c, d] = [pts[i][j], pts[i + 1][j], pts[i + 1][j + 1], pts[i][j + 1]],
          halves = (what === 'glass' ? (i + j) % 2 : rnd() < 0.5) ? [[a, b, c], [a, c, d]] : [[a, b, d], [b, c, d]]
        for (const half of halves) {
          const mid = [0, 1, 2].map((k) => (half[0][k] + half[1][k] + half[2][k]) / 3),
            up = (mid[1] - lo) / (topAt(mid[0]) - lo),
            open = what === 'lattice' && mid[0] / L > 0.55 && up > 0.36,
            color = what === 'glass' ? glassy[Math.floor(rnd() * 4)] : up < 0.2 + rnd() * 0.32 || (what === 'copper' && up < 0.95) ? copper[Math.floor(rnd() * 4)] : silver[Math.floor(rnd() * 5)],
            gap = what === 'glass' ? 0.94 : open ? 0.72 : 0.965,
            [q, r, s] = half.map((v) => p(...[0, 1, 2].map((k) => mid[k] + (v[k] - mid[k]) * gap)))
          if (open) {
            // steel tubes with small panels between them, red behind
            face(q, r, s, rnd() < 0.3 ? 0xa3352c : 0xdadedf)
            const o = half.map((v) => p(v[0], v[1], v[2] + 0.7))
            for (let k = 0; k < 3; k++) {
              const A = o[k],
                B = o[(k + 1) % 3]
              g.limb([[...A, 0.13 * m], [...B, 0.13 * m]], 0x8d959a, 4)
            }
          } else face(q, r, s, color)
        }
      }
    // shop windows and posters under the canopy, behind white mullions
    const panes = Math.round(L / 3.2)
    for (let i = 0; i < panes; i++) {
      const a = (i / panes) * L + 0.12,
        e = ((i + 1) / panes) * L - 0.12,
        c = rnd() < 0.2 ? [0xb3202a, 0xe9e6df, 0xd98a2f, 0x2f5f8f][Math.floor(rnd() * 4)] : [0x22333b, 0x2b4048, 0x1c2a31][i % 3],
        [q, r, s, t] = [p(a, 0.35, 0.2), p(e, 0.35, 0.2), p(e, lo - 1.4, 0.2), p(a, lo - 1.4, 0.2)]
      face(q, r, s, c)
      face(q, s, t, c)
    }
    face(p(0, 0, 0.12), p(L, 0, 0.12), p(L, lo, 0.12), 0xdcdedd)
    face(p(0, 0, 0.12), p(L, lo, 0.12), p(0, lo, 0.12), 0xdcdedd)
    // the long copper canopy over the pavement
    if (lo > 4) {
      const out = what === 'glass' ? 9 : 5,
        a = [p(0, lo + 0.3, 0), p(L, lo + 0.3, 0), p(L, lo - 0.5, out), p(0, lo - 0.5, out)],
        low = a.map(([x, h, z], i) => [x, h - (i > 1 ? 0.35 : 1) * m, z])
      face(a[0], a[1], a[2], copper[1])
      face(a[0], a[2], a[3], copper[1])
      g.quad(...(ux * nz - uz * nx > 0 ? [low[3], low[2], a[2], a[3]] : [a[3], a[2], low[2], low[3]]), 0x8a4a22)
      for (const v of [low]) {
        g.tri(v[0], v[1], v[2], 0x7a4422)
        g.tri(v[0], v[2], v[3], 0x7a4422)
        g.tri(v[2], v[1], v[0], 0x7a4422)
        g.tri(v[3], v[2], v[0], 0x7a4422)
      }
    }
  }
  return g
}

// The station and the mall stand on their surveyed outlines; these are their faces towards the street
function dressPlaces(m) {
  const outline = (b) => {
    const pts = [[b[2] / 100, b[3] / 100]]
    for (let i = 4; i < b.length; i += 2) pts.push([pts.at(-1)[0] + b[i] / 100, pts.at(-1)[1] + b[i + 1] / 100])
    return pts
  }
  // the sides of an outline, each going round so that (-uz, ux) points out of the building
  const sides = (pts) => {
    let area = 0
    pts.forEach(([x, z], i) => {
      const [X, Z] = pts[(i + 1) % pts.length]
      area += x * Z - X * z
    })
    const list = pts.map((p, i) => [p, pts[(i + 1) % pts.length]])
    return area > 0 ? list.map(([p, q]) => [q, p]) : list
  }
  const of = (style) => town.buildings.filter((b) => b[0] === style).map(outline)
  // the station's front block: the little square outline by the forecourt
  const block = of(12).sort((p, q) => p.length - q.length)[0]
  if (block && block.length === 4) {
    const [p, q] = sides(block).sort((a, b) => closest((a[0][0] + a[1][0]) / 2, (a[0][1] + a[1][1]) / 2, streets)[2] - closest((b[0][0] + b[1][0]) / 2, (b[0][1] + b[1][1]) / 2, streets)[2])[0],
      l = hypot(q[0] - p[0], q[1] - p[1]),
      nx = -(q[1] - p[1]) / l,
      nz = (q[0] - p[0]) / l,
      x = (p[0] + q[0]) / 2 + nx * 0.008,
      z = (p[1] + q[1]) / 2 + nz * 0.008,
      place = [x, z, atan2(nx, nz), hillAt(x, z), m],
      far = max(...block.map(([a, b]) => -((a - x) * nx + (b - z) * nz)))
    stationFront(frame(...place), place, l / m + 0.5, far / m + 0.3)
  }
  // the mall: every side that looks at a major road, the shortest slanting one is the corner with the glass
  const mall = of(14)[0]
  if (mall) {
    const all = sides(mall).map(([p, q]) => ({ p, q, l: hypot(q[0] - p[0], q[1] - p[1]), d: closest((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, majorStreets)[2] })),
      walls = [],
      // the long side along the road carries the lattice
      long = all.filter((s) => s.l / m > 60 && s.d < 1.6).sort((a, b) => a.d - b.d)[0]
    all.forEach((s) => {
      if (s.d > 1.6) return
      const { p, q } = s,
        kind = s === long ? 'lattice' : s.l / m > 60 ? 'silver' : s.l / m > 25 ? 'glass' : 'copper'
      s.kind = kind
      walls.push([p[0], p[1], q[0], q[1], 7.5, 27, kind])
    })
    // (measured from a corner of its own, so that the packed town finds it where it stands)
    // (and standing on the pavement in front, not on the slope at the back)
    const [X, Z] = walls[0],
      y = walls.map(([x, z]) => hillAt(x, z)).sort((p, q) => p - q)[walls.length >> 1]
    for (const w of walls) for (let i = 0; i < 4; i++) w[i] -= i % 2 ? Z : X
    const g = centralFront(walls, y, m)
    // the white pylon by the road, its point up, with a screen; it faces the traffic both ways
    if (long) {
      const corner = all.find((s) => s.kind === 'glass') || long,
        [ex, ez] = [long.p, long.q].sort((a, b) => hypot(b[0] - corner.p[0], b[1] - corner.p[1]) - hypot(a[0] - corner.p[0], a[1] - corner.p[1]))[0],
        [qx, qz] = closest(ex, ez, majorStreets),
        l = hypot(qx - ex, qz - ez),
        x = qx + ((ex - qx) / l) * min(l * 0.7, 0.52),
        z = qz + ((ez - qz) / l) * min(l * 0.7, 0.52),
        a = atan2(-(qz - z), qx - x), // (its width points at the road)
        place = [x, z, a, y, m]
      g.at(x - X, y, z - Z, m, a)
      for (const s of [-1, 1]) g.box(s * 2.4, 5, 0, 0.7, 10, 0.7, 0xa9afb4)
      g.box(0, 12, 0, 8.4, 6, 1.1, 0x2b2f36)
      g.box(0, 17.6, 0, 8.4, 5, 1.1, 0xe9ebec)
      g.skin([-0.6, 0.6].map((q) => [[-5, 20.2, q], [4.4, 20.2, q], [5.6, 28.4, q], [-4.2, 26.4, q]]), 0xf4f5f5)
      for (const s of [-1, 1]) {
        g.box(0, 12, s * 0.58, 7.8, 5.4, 0.06, 0x5a3f9a)
        g.box(-1.6, 11.6, s * 0.62, 3, 3, 0.05, 0xd4479a)
        for (let i = 0; i < 6; i++) g.box(((i % 3) - 1) * 2.7, 18.7 - Math.floor(i / 3) * 2.2, s * 0.58, 2.3, 1.8, 0.06, [0xc4272f, 0x2f8f6a, 0xe8b23a, 0x2f5f9f, 0xe07a2f, 0x6b3f8f][i])
        placeName([x, z, a + (s < 0 ? PI : 0), y, m], [{ text: 'CENTRAL', size: 66, y: 60, weight: 800 }, { text: 'HATYAI', size: 66, y: 120, weight: 800 }], s * 0.1, 23.5, 0.66, 8, 2.9, '#f4f5f5', '#3f454b')
      }
      g.at()
    }
    frame(X, Z)(0, 0, 0, 1, 1, 1, 0xffffff, g.done())
    for (const s of all) {
      if (!s.kind || s.kind === 'copper') continue
      const ux = (s.q[0] - s.p[0]) / s.l,
        uz = (s.q[1] - s.p[1]) / s.l,
        at = s.kind === 'glass' ? 0.5 : 0.24,
        place = [s.p[0] + ux * s.l * at, s.p[1] + uz * s.l * at, atan2(-uz, ux), y, m]
      if (s.kind === 'glass') placeName(place, [{ text: 'CENTRAL', size: 66, y: 60, weight: 800 }, { text: 'HATYAI', size: 66, y: 120, weight: 800 }], 0, 6.4, 9.15, 7.5, 2.6, '#8a4a22', '#ffffff')
      else placeName(place, [{ text: 'CENTRAL', size: 66, y: 60, weight: 800 }, { text: 'HATYAI', size: 66, y: 120, weight: 800 }], 0, 20, 2.6, 15, 5, '#c3c9cd', '#3a4046')
    }
  }
}

// on the map their lettering is one picture; for the driver the names are faces like those of the street signs
function drawPlaceNames() {
  if (!placeNames.length) return
  const w = 384,
    h = 128,
    n = placeNames.length,
    canvas = document.createElement('canvas'),
    pos = [],
    uv = [],
    idx = []
  canvas.width = w
  canvas.height = h * n
  const pen = canvas.getContext('2d')
  pen.textAlign = 'center'
  placeNames.forEach((f, i) => {
    pen.fillStyle = f.back
    pen.fillRect(0, i * h, w, h)
    pen.fillStyle = f.ink
    for (const { text, size, y, weight = 700 } of f.lines) {
      pen.font = `${weight} ${size}px ${SIGN_FONT}`
      const k = min(1, (w - 20) / max(1, pen.measureText(text).width))
      pen.setTransform(k, 0, 0, 1, w / 2, i * h + y)
      pen.fillText(text, 0, 0)
      pen.setTransform(1, 0, 0, 1, 0, 0)
    }
    for (const [s, t] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      pos.push(f.x + (f.nz * f.w * s) / 2, f.y + (f.h * t) / 2, f.z - (f.nx * f.w * s) / 2)
      uv.push((s + 1) / 2, 1 - (i + (1 - t) / 2) / n)
    }
    idx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3)
  })
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geo.setIndex(idx)
  geo.computeVertexNormals()
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  const mesh = new T.Mesh(geo, new T.MeshLambertMaterial({ map, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }))
  mesh.receiveShadow = true
  mesh.userData.mapOnly = true
  scene.add(mesh)
}
