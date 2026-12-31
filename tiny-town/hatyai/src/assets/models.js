// ---- models of everything that moves: cars, songthaews, tuk-tuks, motorcycles, salengs, people ----
// Each kind of thing is one mesh made of flat faces, written down in real metres, and every car or person on the
// board is one instance of it. The graphics card does the rest from a few numbers per instance: wheels that roll and
// steer, a body that leans, legs that walk, lamps, a door, and the dents of a crash (see `dents` below).
// Axes: x forward, y up, z to the right. The driver sits on the right, as in Thailand.
// (of a motorcycle: the bars and all that turns with them, the wheel in the fork, the one behind, and the side stand)
const PART = { body: 0, wheel: 1, front: 2, tailL: 3, tailR: 4, head: 5, back: 6, door: 7, rider: 8, legL: 9, legR: 10, armL: 11, armR: 12, bars: 13, hair: 14, scarf: 15, bag: 16, skirt: 17, cap: 18, forked: 19, hind: 20, stand: 21 }
// what a person wears, as bits (the parts hair .. cap above): the graphics card leaves the others out
const WEAR = { hair: 1, scarf: 2, bag: 4, skirt: 8, cap: 16 }
// what a face is made of (for whoever stands next to it: the light falls differently on paint, glass and rubber)
const MATTER = { dull: 0, paint: 1, glass: 2, chrome: 3, rubber: 4, lamp: 5, tail: 6, black: 7, skin: 8, cloth: 9, plate: 10, alloy: 11, wood: 12 }
const DARK = 0x1b1c20,
  TYRE = 0x17181a,
  CHROME = 0xb9bec4,
  GLASS = 0x18242c
// models are drawn at 0.24 units a metre (then scaled by CS): 1.5 times life size on the board
function sculpt(k = 0.24) {
  const faces = []
  let part = 0,
    hub = [0, 0, 0],
    shine = 0,
    matter
  const s = {
    faces,
    // the faces made in `make` belong to this part, which turns about this point
    as(p, h, make) {
      const before = [part, hub]
      part = p
      hub = h
      make()
      ;[part, hub] = before
      return s
    },
    // painted metal and glass mirror the sky
    glossy(f, make) {
      const before = shine
      shine = f
      make()
      shine = before
      return s
    },
    // made of this (MATTER)
    of(m, make) {
      const before = matter
      matter = m
      make()
      matter = before
      return s
    },
    // mask: how much of the instance's colour a face takes (1: all, the paint; 0.5: its second colour; 0: none)
    face(p, color, mask = 0, gloss = shine) {
      faces.push({ p, color, mask, part, hub, shine: gloss, matter })
      return s
    },
    // top: [scale along, scale across, shift along] of the upper face
    box(x, y, z, w, h, d, color, mask = 0, top = [1, 1, 0]) {
      const [tw, td, tx] = top,
        a = [[-1, -1], [1, -1], [1, 1], [-1, 1]],
        lo = a.map(([u, v]) => [x + (u * w) / 2, y - h / 2, z + (v * d) / 2]),
        hi = a.map(([u, v]) => [x + (u * w * tw) / 2 + tx, y + h / 2, z + (v * d * td) / 2])
      s.face([hi[3], hi[2], hi[1], hi[0]], color, mask)
      s.face(lo, color, mask)
      for (let i = 0; i < 4; i++) {
        const j = (i + 1) % 4
        s.face([lo[j], lo[i], hi[i], hi[j]], color, mask)
      }
      return s
    },
    // a round bar from a to b, r0 thick at a and r1 at b
    bar(a, b, r0, r1, color, mask = 0, n = 6, caps = true) {
      const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
        l = hypot(...d) || 1e-6,
        [x, y, z] = d.map((v) => v / l),
        // two directions square to it
        ux = Math.abs(y) < 0.9 ? [z, 0, -x] : [0, -z, y],
        ul = hypot(...ux),
        u = ux.map((v) => v / ul),
        v = [y * u[2] - z * u[1], z * u[0] - x * u[2], x * u[1] - y * u[0]],
        ring = (p, r) =>
          Array.from({ length: n }, (_, i) => {
            const t = (i / n) * 2 * PI
            return p.map((c, q) => c + (u[q] * cos(t) + v[q] * sin(t)) * r)
          }),
        A = ring(a, r0),
        B = ring(b, r1)
      for (let i = 0; i < n; i++) s.face([A[i], A[(i + 1) % n], B[(i + 1) % n], B[i]], color, mask)
      if (caps) {
        s.face([...A].reverse(), color, mask)
        s.face(B, color, mask)
      }
      return s
    },
    ball(x, y, z, rx, ry, rz, color, mask = 0, n = 8, m = 5, from = 0, to = 1) {
      const at = (i, j) => {
        const a = (i / n) * 2 * PI,
          b = PI * mix(from, to, j / m)
        return [x + rx * sin(b) * cos(a), y + ry * cos(b), z + rz * sin(b) * sin(a)]
      }
      for (let j = 0; j < m; j++)
        for (let i = 0; i < n; i++) {
          const q = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)]
          s.face(j === 0 && !from ? [q[0], q[2], q[3]] : j === m - 1 && to === 1 ? [q[0], q[1], q[2]] : q, color, mask)
        }
      return s
    },
    // the outline `pts` ([x, y]) pushed out across the width from z0 to z1
    slab(pts, z0, z1, color, mask = 0, ends = color) {
      const n = pts.length
      for (let i = 0; i < n; i++) {
        const [a, b] = [pts[i], pts[(i + 1) % n]]
        s.face([[a[0], a[1], z0], [b[0], b[1], z0], [b[0], b[1], z1], [a[0], a[1], z1]], color, mask)
      }
      s.face(pts.map(([x, y]) => [x, y, z1]), ends, mask)
      s.face([...pts].reverse().map(([x, y]) => [x, y, z0]), ends, mask)
      return s
    },
    // sections along x, each a list of [y, z] from the bottom up to the middle of the top, mirrored to the other side.
    // paint(i, j): [colour, mask, gloss] of the strip between sections i, i+1 and points j, j+1 (null: left open)
    loft(sections, paint, caps = [true, true]) {
      const at = (i, j, side) => [sections[i].x, sections[i].p[j][0], sections[i].p[j][1] * side],
        N = sections.length,
        J = sections[0].p.length
      for (let j = 0; j < J - 1; j++) {
        for (let i = 0; i < N - 1; i++) {
          const c = paint(i, j)
          if (!c) continue
          s.face([at(i, j, 1), at(i + 1, j, 1), at(i + 1, j + 1, 1), at(i, j + 1, 1)], ...c)
          s.face([at(i, j + 1, -1), at(i + 1, j + 1, -1), at(i + 1, j, -1), at(i, j, -1)], ...c)
        }
        if (caps[0]) s.face([at(0, j, -1), at(0, j, 1), at(0, j + 1, 1), at(0, j + 1, -1)], ...(paint(-1, j) || [DARK]))
        if (caps[1]) s.face([at(N - 1, j, 1), at(N - 1, j, -1), at(N - 1, j + 1, -1), at(N - 1, j + 1, 1)], ...(paint(N - 1, j) || [DARK]))
      }
      return s
    },
    wheel(x, z, r, w, front = false, rim = CHROME, n = 14) {
      const side = Math.sign(z) || 1
      return s.as(front ? PART.front : PART.wheel, [x, r, z], () => {
        const ring = (rr, zz) => Array.from({ length: n }, (_, i) => [x + rr * cos((i / n) * 2 * PI), r + rr * sin((i / n) * 2 * PI), zz]),
          a = ring(r, z - w / 2),
          b = ring(r, z + w / 2),
          face = z + (side * w) / 2 + side * 0.002,
          c = ring(r * 0.66, face),
          dish = ring(r * 0.2, face - side * w * 0.14)
        const [out, inn] = side > 0 ? [b, a] : [a, b]
        for (let i = 0; i < n; i++) {
          const j = (i + 1) % n
          s.face([a[i], a[j], b[j], b[i]], TYRE, 0, 0)
          s.face(side > 0 ? [out[i], out[j], c[j], c[i]] : [c[i], c[j], out[j], out[i]], TYRE, 0, 0)
          // spokes: every other piece of the rim is a dark gap
          s.face(side > 0 ? [c[i], c[j], dish[j], dish[i]] : [dish[i], dish[j], c[j], c[i]], i % 3 === 1 ? 0x2a2c30 : rim, 0, 0.35)
        }
        s.face(side > 0 ? [...inn].reverse() : inn, TYRE, 0, 0)
        s.face(dish, rim, 0, 0.35)
      })
    },
    // the wheel of a motorcycle, the same from both sides: a round tyre, a rim, and six spokes with daylight between them
    hoop(x, r, w, p, rim = 0xaab0b6, n = 14) {
      return s.as(p, [x, r, 0], () => {
        const round = (rr, z) => Array.from({ length: n }, (_, i) => [x + rr * cos((i / n) * 2 * PI), r + rr * sin((i / n) * 2 * PI), z]),
          strip = (a, b, color, gloss) => {
            for (let i = 0; i < n; i++) s.face([a[i], a[(i + 1) % n], b[(i + 1) % n], b[i]], color, 0, gloss)
          },
          crown = round(r, 0),
          well = round(r * 0.66, 0)
        both((d) => {
          const flank = round(r * 0.9, d * w * 0.5),
            lip = round(r * 0.74, d * w * 0.36)
          strip(crown, flank, TYRE, 0)
          strip(flank, lip, TYRE, 0)
          strip(lip, well, rim, 0.35)
          for (let i = 0; i < 6; i++) {
            const a = (i / 6) * 2 * PI,
              at = (rr, t, z) => [x + rr * cos(a + t), r + rr * sin(a + t), z]
            s.face([at(r * 0.16, -0.5, d * w * 0.5), at(r * 0.7, -0.09, d * w * 0.12), at(r * 0.7, 0.09, d * w * 0.12), at(r * 0.16, 0.5, d * w * 0.5)], rim, 0, 0.35)
          }
        })
        s.bar([x, r, -w * 0.62], [x, r, w * 0.62], r * 0.2, r * 0.2, 0x5b6067, 0, 7)
      })
    },
    shift(x, y, z) {
      const by = [x, y, z]
      for (const f of faces) {
        f.p = f.p.map((p) => p.map((v, i) => v + by[i]))
        f.hub = f.hub.map((v, i) => v + by[i])
      }
      return s
    },
    // corners that meet at a gentle angle are shaded as one curved surface
    geometry(crease = 0.62) {
      const V = new Map(),
        key = (p) => `${Math.round(p[0] * 2000)},${Math.round(p[1] * 2000)},${Math.round(p[2] * 2000)}`,
        normals = []
      faces.forEach((f, i) => {
        // Newell's normal: right for any flat outline
        let nx = 0,
          ny = 0,
          nz = 0
        for (let a = 0; a < f.p.length; a++) {
          const p = f.p[a],
            q = f.p[(a + 1) % f.p.length]
          nx += (p[1] - q[1]) * (p[2] + q[2])
          ny += (p[2] - q[2]) * (p[0] + q[0])
          nz += (p[0] - q[0]) * (p[1] + q[1])
        }
        const l = hypot(nx, ny, nz) || 1
        normals.push([nx / l, ny / l, nz / l, l])
        for (const p of f.p) {
          const k = key(p)
          if (!V.has(k)) V.set(k, [])
          V.get(k).push(i)
        }
      })
      const pos = [],
        nor = [],
        col = [],
        piv = [],
        idx = [],
        seen = new Map(),
        ink = new T.Color(),
        root = (v) => Math.round(Math.sqrt(clamp(v, 0, 1)) * 255)
      faces.forEach((f, i) => {
        const n = normals[i],
          // (where nobody said it: by its colour)
          made = f.matter ?? (f.color === GLASS && !f.mask ? MATTER.glass : f.color === TYRE ? MATTER.rubber : f.color === CHROME ? MATTER.chrome : f.part === PART.head ? MATTER.lamp : f.part === PART.tailL || f.part === PART.tailR ? MATTER.tail : f.mask && f.shine > 0.5 ? MATTER.paint : MATTER.dull),
          ids = f.p.map((p) => {
            let x = 0,
              y = 0,
              z = 0
            for (const q of V.get(key(p))) {
              const m = normals[q]
              if (faces[q].part !== f.part || m[0] * n[0] + m[1] * n[1] + m[2] * n[2] < crease) continue
              x += m[0] * m[3]
              y += m[1] * m[3]
              z += m[2] * m[3]
            }
            const l = hypot(x, y, z) || 1,
              q = [x / l, y / l, z / l].map((v) => Math.round(v * 127)),
              id = `${key(p)}|${q}|${f.color}|${f.mask}|${f.part}|${f.shine}|${f.hub}|${made}`
            if (!seen.has(id)) {
              seen.set(id, pos.length / 3)
              pos.push(p[0] * k, p[1] * k, p[2] * k)
              nor.push(...q, 0)
              ink.set(f.color)
              // (the fourth byte: whose colour it takes, and what it is made of)
              col.push(root(ink.r), root(ink.g), root(ink.b), (f.mask > 0.75 ? 192 : f.mask > 0.25 ? 64 : 0) + made * 4 + 2)
              piv.push(f.hub[0] * k, f.hub[1] * k, f.hub[2] * k, f.part + min(0.98, f.shine) * 0.5)
            }
            return seen.get(id)
          })
        for (let a = 1; a < ids.length - 1; a++) idx.push(ids[0], ids[a], ids[a + 1])
      })
      const g = new T.BufferGeometry()
      g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
      g.setAttribute('normal', new T.BufferAttribute(new Int8Array(nor), 4, true))
      g.setAttribute('aCol', new T.BufferAttribute(new Uint8Array(col), 4, true))
      g.setAttribute('aHub', new T.Float32BufferAttribute(piv, 4))
      g.setIndex(idx)
      g.computeBoundingSphere()
      return g
    },
  }
  return s
}
const PAINT = 1,
  TRIM = 0.5
// ---- car bodies: sections from the tail to the nose ----
// [x, sill, shoulder, half width, crown in the middle, floor of an open load bed]
function hull(s, stations, { sill = 0x22242a, bed = 0x3a3d42 } = {}) {
  const sections = stations.map(([x, b, t, w, c = 0.02, floor]) => ({
    x,
    p: [
      [b, w * 0.86],
      [b + 0.09, w * 0.96],
      [b + (t - b) * 0.52, w],
      [t - 0.07, w * 0.985],
      [t, w * 0.93],
      floor === undefined ? [t + c * 0.65, w * 0.52] : [floor, w * 0.86],
      floor === undefined ? [t + c, 0] : [floor, 0],
    ],
  }))
  const open = (i) => stations[i]?.[5] !== undefined && stations[i + 1]?.[5] !== undefined
  s.glossy(1, () =>
    s.loft(sections, (i, j) => (j === 0 ? [sill, 0, 0] : j >= 4 && open(i) ? [bed, 0, 0] : [0xffffff, PAINT])),
  )
  const [x0, b0, , w0] = stations[0],
    [x1, b1, , w1] = stations.at(-1)
  // the underside
  return s.face([[x0, b0, -w0 * 0.86], [x1, b1, -w1 * 0.86], [x1, b1, w1 * 0.86], [x0, b0, w0 * 0.86]], 0x141416, 0, 0)
}
// glass and roof: stations [x, height, half width at the roof, what is on the sides up to the next one, is it a screen]
function cabin(s, belt, half, stations, { roof = PAINT, pillar = PAINT } = {}) {
  const sections = stations.map(([x, h, w]) => {
    const up = clamp((h - belt) / 0.3, 0, 1),
      rail = h - 0.06 * up
    return { x, p: [[belt - 0.02, half], [rail, mix(half, w + 0.035, up)], [h, mix(half - 0.02, w, up)], [h + 0.018, w * 0.55], [h + 0.026, 0]] }
  })
  const glass = [GLASS, 0, 1]
  s.loft(
    sections,
    (i, j) => {
      if (i < 0 || i >= stations.length - 1) return j < 1 ? null : [0xffffff, roof, 0.9]
      const [, , , side, screen] = stations[i]
      if (j === 0) return side === 'w' ? glass : side === 'd' ? [DARK, 0, 0.4] : [0xffffff, pillar, 0.9]
      if (j === 1) return [0xffffff, pillar, 0.9]
      return screen ? glass : [0xffffff, roof, 0.9]
    },
    [false, false],
  )
  return s
}
const both = (f) => [-1, 1].forEach(f)
// lamps, plates, mirrors, handles and gaps: the same on every car
function trimCar(s, o) {
  const { nose, tail, half, headY, tailY, lampW = 0.32, head = 0.16, tailH = 0.2, tailW = 0.24, mirror, doors = [], sill = 0.42, belt, plate = 0xf4f3ec, plateY, plateBack = plateY } = o
  both((d) => {
    if (head) s.as(PART.head, [0, 0, 0], () => s.glossy(0.6, () => s.box(nose - 0.09, headY, d * (half - lampW / 2 - 0.06), 0.22, head, lampW, 0xe9eef2, 0, [0.7, 0.96, -0.03])))
    s.as(d < 0 ? PART.tailL : PART.tailR, [0, 0, 0], () => s.glossy(0.5, () => s.box(tail + 0.07, tailY, d * (half - tailW / 2 - 0.03), 0.18, tailH, tailW, 0x7d1512, 0)))
    s.as(PART.back, [0, 0, 0], () => s.box(tail + 0.05, tailY - tailH * 0.2, d * (half - tailW - 0.1), 0.12, tailH * 0.5, 0.12, 0xc9ccd0, 0))
    if (mirror) s.glossy(0.8, () => s.box(mirror[0], mirror[1], d * (half + 0.1), 0.12, 0.13, 0.2, 0xffffff, PAINT))
    // gaps of the doors and their handles
    for (const x of doors) s.face([[x, sill, d * (half + 0.004)], [x + 0.018, sill, d * (half + 0.004)], [x + 0.018, belt, d * (half * 0.985 + 0.004)], [x, belt, d * (half * 0.985 + 0.004)]], 0x0c0c0e, 0, 0)
    for (const x of doors.slice(0, -1)) s.box(x + 0.16, belt - 0.12, d * (half + 0.008), 0.17, 0.03, 0.025, 0x9aa0a6, 0)
  })
  // number plates (white: private cars, yellow: songthaews and tuk-tuks)
  s.box(tail - 0.012, plateBack ?? tailY - 0.24, 0, 0.03, 0.14, 0.36, plate, 0)
  s.box(nose + 0.012, (plateY ?? headY - 0.2) - 0.06, 0, 0.03, 0.13, 0.34, plate, 0)
  return s
}
// a headlamp that follows the corner of the bodywork, between a lower and an upper line of points [x, y, z]
const headlamp = (s, lo, hi) =>
  both((d) =>
    s.as(PART.head, [0, 0, 0], () =>
      s.glossy(0.7, () => {
        for (let i = 0; i < lo.length - 1; i++) {
          const q = [lo[i], lo[i + 1], hi[i + 1], hi[i]].map(([x, y, z]) => [x, y, z * d])
          s.face(d > 0 ? q.reverse() : q, 0xe9eef2, 0)
        }
      }),
    ),
  )
const arches = (s, xs, r, half) =>
  both((d) => {
    for (const x of xs) {
      const n = 14,
        ring = Array.from({ length: n + 1 }, (_, i) => [x + r * 1.17 * cos((i / n) * PI), r + r * 1.17 * sin((i / n) * PI), d * (half + 0.006)])
      s.face([[x + r * 1.17, 0.2, d * (half + 0.006)], ...ring, [x - r * 1.17, 0.2, d * (half + 0.006)]], 0x101113, 0, 0)
    }
  })
// a door that opens (the driver's, on the right): the outside skin with its window, hung at its front edge
function door(s, x0, x1, y0, y1, z, top, lean) {
  s.as(PART.door, [x1, y0, z], () => {
    s.glossy(1, () => s.box((x0 + x1) / 2, (y0 + y1) / 2, z + 0.006, x1 - x0, y1 - y0, 0.035, 0xffffff, PAINT))
    s.face([[x0 + 0.06, y1, z + 0.02], [x1 - 0.04, y1, z + 0.02], [x1 - 0.3, top, z - lean + 0.02], [x0 + 0.08, top, z - lean + 0.02]], GLASS, 0, 1)
    s.box(x0 + 0.16, y1 - 0.12, z + 0.032, 0.17, 0.03, 0.025, 0x9aa0a6, 0)
  })
  return s
}
const SALENG_SIDE = 0.4
const MODEL = {
  // the ordinary saloon car
  sedan() {
    const s = sculpt(),
      half = 0.87
    hull(s, [
      // (the tail is tucked up high: from the driver's camera you have to see the back wheels stand on the road)
      [-2.24, 0.54, 0.9, 0.7], [-2.2, 0.46, 0.97, 0.79], [-2.0, 0.43, 1.0, 0.84], [-1.72, 0.38, 1.0, 0.865], [-1.42, 0.3, 0.99, 0.87], [-1.1, 0.24, 0.98, 0.87],
      [-0.7, 0.22, 0.97, half], [-0.25, 0.22, 0.96, half], [0.2, 0.22, 0.95, half], [0.6, 0.22, 0.94, half], [0.95, 0.22, 0.92, 0.865, 0.05], [1.3, 0.22, 0.88, 0.86, 0.06],
      [1.62, 0.25, 0.83, 0.85, 0.06], [1.92, 0.29, 0.75, 0.82, 0.05], [2.13, 0.31, 0.66, 0.75, 0.03], [2.24, 0.36, 0.58, 0.64, 0.01],
    ])
    cabin(s, 0.96, 0.8, [
      [-1.72, 0.99, 0.6, 'p', true], [-1.12, 1.4, 0.57, 'p'], [-1.0, 1.43, 0.57, 'w'], [-0.62, 1.46, 0.57, 'w'], [-0.32, 1.47, 0.57, 'd'], [-0.24, 1.47, 0.57, 'w'], [0.1, 1.45, 0.57, 'w'], [0.24, 1.42, 0.57, 'p', true], [0.98, 0.96, 0.62],
    ])
    trimCar(s, { nose: 2.2, tail: -2.24, half: 0.8, headY: 0.68, head: 0, tailY: 0.84, mirror: [0.62, 1.0], doors: [-1.05, -0.28, 0.62], belt: 0.94, plateY: 0.62, plateBack: 0.72 })
    headlamp(s, [[2.255, 0.47, 0.32], [2.25, 0.47, 0.635], [2.142, 0.5, 0.762], [1.96, 0.59, 0.83]], [[2.25, 0.586, 0.34], [2.243, 0.59, 0.61], [2.135, 0.668, 0.725], [1.96, 0.735, 0.805]])
    s.glossy(0.3, () => s.box(2.22, 0.55, 0, 0.05, 0.12, 0.8, DARK)).box(2.2, 0.36, 0, 0.06, 0.14, 1.1, DARK)
    door(s, -0.28, 0.62, 0.36, 0.95, half, 1.38, 0.25)
    arches(s, [-1.32, 1.32], 0.31, half)
    for (const x of [-1.32, 1.32]) both((d) => s.wheel(x, d * 0.79, 0.31, 0.2, x > 0))
    return s.geometry()
  },
  // a double-cab pickup: the commonest car on Hat Yai's streets after the motorcycle
  pickup() {
    const s = sculpt(),
      half = 0.93
    hull(s, [
      [-2.62, 0.52, 1.08, 0.88, 0, 0.74], [-2.55, 0.46, 1.1, 0.92, 0, 0.74], [-2.1, 0.42, 1.1, half, 0, 0.74], [-1.6, 0.4, 1.1, half, 0, 0.74], [-1.1, 0.4, 1.1, half, 0, 0.74], [-0.98, 0.4, 1.1, half, 0, 0.74],
      [-0.97, 0.4, 1.12, half], [-0.4, 0.4, 1.12, half], [0.2, 0.4, 1.11, half], [0.75, 0.4, 1.1, half, 0.04], [1.15, 0.4, 1.08, half, 0.06], [1.6, 0.4, 1.05, 0.92, 0.07], [2.05, 0.42, 1.0, 0.88, 0.06], [2.4, 0.44, 0.92, 0.82, 0.03], [2.56, 0.5, 0.82, 0.72, 0.01],
    ])
    cabin(s, 1.12, 0.85, [
      [-0.97, 1.13, 0.68, 'p', true], [-0.88, 1.7, 0.64, 'w'], [-0.42, 1.77, 0.64, 'w'], [-0.14, 1.78, 0.64, 'd'], [-0.06, 1.78, 0.64, 'w'], [0.34, 1.76, 0.64, 'w'], [0.46, 1.73, 0.64, 'p', true], [1.1, 1.12, 0.7],
    ])
    trimCar(s, { nose: 2.5, tail: -2.62, half: 0.88, headY: 0.86, tailY: 0.9, tailH: 0.34, tailW: 0.16, mirror: [0.85, 1.22], doors: [-0.9, -0.1, 0.86], belt: 1.09, plateY: 0.66 })
    s.glossy(0.6, () => s.box(2.54, 0.8, 0, 0.06, 0.2, 0.9, 0x8f959b)).box(2.52, 0.52, 0, 0.1, 0.16, 1.4, 0x2a2c30).box(-2.66, 0.52, 0, 0.12, 0.1, 1.5, 0x8b9197)
    door(s, -0.1, 0.86, 0.5, 1.1, half, 1.68, 0.24)
    arches(s, [-1.56, 1.56], 0.38, half)
    for (const x of [-1.56, 1.56]) both((d) => s.wheel(x, d * 0.83, 0.38, 0.25, x > 0))
    return s.geometry()
  },
  // the white van that carries people between the southern towns
  van() {
    const s = sculpt(),
      half = 0.94
    hull(s, [
      [-2.62, 0.4, 1.2, 0.88], [-2.56, 0.32, 1.22, half], [-2.0, 0.28, 1.22, half], [-1.4, 0.28, 1.22, half], [-0.7, 0.28, 1.22, half], [0, 0.28, 1.22, half], [0.7, 0.28, 1.22, half], [1.4, 0.28, 1.21, half], [1.95, 0.28, 1.18, half, 0.04], [2.3, 0.3, 1.05, 0.9, 0.04], [2.5, 0.34, 0.86, 0.84, 0.02], [2.58, 0.42, 0.7, 0.74, 0.01],
    ])
    cabin(s, 1.22, 0.92, [
      [-2.6, 1.24, 0.84, 'p', true], [-2.52, 2.1, 0.78, 'p'], [-2.4, 2.2, 0.78, 'w'], [-1.5, 2.23, 0.78, 'd'], [-1.42, 2.23, 0.78, 'w'], [-0.5, 2.23, 0.78, 'd'], [-0.42, 2.23, 0.78, 'w'], [0.55, 2.22, 0.78, 'd'], [0.63, 2.22, 0.78, 'w'], [1.2, 2.17, 0.78, 'w'], [1.4, 2.1, 0.78, 'p', true], [2.2, 1.12, 0.82],
    ])
    trimCar(s, { nose: 2.5, tail: -2.62, half: 0.88, headY: 0.82, tailY: 1.06, tailH: 0.44, tailW: 0.12, mirror: [1.75, 1.35], doors: [-1.46, -0.46, 0.6, 1.62], belt: 1.2, plateY: 0.62 })
    s.box(2.55, 0.52, 0, 0.08, 0.16, 1.2, 0x2a2c30)
    door(s, 0.62, 1.6, 0.42, 1.2, half, 2.0, 0.13)
    arches(s, [-1.5, 1.5], 0.33, half)
    for (const x of [-1.5, 1.5]) both((d) => s.wheel(x, d * 0.85, 0.33, 0.22, x > 0))
    return s.geometry()
  },
  // the town's songthaew: a one-ton pickup with two benches under a metal canopy with the route painted on it
  songthaew() {
    const s = sculpt(),
      half = 0.88
    hull(s, [
      [-2.55, 0.5, 0.98, 0.84, 0, 0.7], [-2.5, 0.44, 1.0, half, 0, 0.7], [-1.9, 0.4, 1.0, half, 0, 0.7], [-1.2, 0.38, 1.0, half, 0, 0.7], [-0.4, 0.38, 1.0, half, 0, 0.7], [-0.06, 0.38, 1.0, half, 0, 0.7],
      [-0.05, 0.38, 1.02, half], [0.4, 0.38, 1.02, half], [0.95, 0.38, 1.0, half, 0.04], [1.35, 0.38, 0.97, 0.87, 0.06], [1.75, 0.4, 0.92, 0.85, 0.06], [2.1, 0.42, 0.84, 0.8, 0.03], [2.24, 0.48, 0.74, 0.7, 0.01],
    ])
    cabin(s, 1.02, 0.8, [[-0.05, 1.03, 0.66, 'p', true], [0.02, 1.52, 0.62, 'd'], [0.1, 1.6, 0.62, 'w'], [0.52, 1.61, 0.62, 'w'], [0.64, 1.58, 0.62, 'p', true], [1.28, 1.02, 0.68]])
    trimCar(s, { nose: 2.2, tail: -2.55, half: 0.84, headY: 0.78, tailY: 0.84, tailH: 0.3, tailW: 0.14, mirror: [0.98, 1.12], doors: [0.05, 0.98], belt: 0.99, plate: 0xf0a81c, plateY: 0.6 })
    s.box(2.22, 0.66, 0, 0.06, 0.18, 0.8, DARK).box(2.2, 0.46, 0, 0.1, 0.14, 1.3, 0x2a2c30)
    // canopy: posts, waist rail, roof, and the board above the cab
    const c = [0xffffff, TRIM]
    both((d) => {
      for (const x of [-2.42, -1.62, -0.84, -0.12]) s.box(x, 1.5, d * 0.83, 0.06, 1.0, 0.05, ...c)
      s.box(-1.27, 1.06, d * 0.84, 2.42, 0.16, 0.05, ...c)
      s.box(-1.27, 1.42, d * 0.84, 2.42, 0.035, 0.035, CHROME)
      s.box(-1.27, 1.92, d * 0.83, 2.42, 0.2, 0.05, ...c)
      s.box(-1.27, 1.86, d * 0.86, 1.5, 0.12, 0.012, 0xf6f3ea)
      // the benches along the sides
      s.box(-1.27, 1.0, d * 0.62, 2.3, 0.07, 0.36, 0x2b62a8)
      s.box(-1.27, 1.22, d * 0.78, 2.3, 0.24, 0.05, 0x2b62a8)
    })
    s.slab([[-2.6, 2.0], [0.1, 2.0], [0.02, 2.1], [-2.55, 2.13]], -0.87, 0.87, ...c)
    // the board leaning forward over the windscreen, with its white field for the route
    s.slab([[0.0, 1.62], [0.62, 1.66], [0.12, 2.12], [-0.06, 2.12]], -0.85, 0.85, ...c)
    s.face([[0.6, 1.69, -0.6], [0.6, 1.69, 0.6], [0.15, 2.1, 0.6], [0.15, 2.1, -0.6]].map(([x, y, z]) => [x + 0.012, y + 0.012, z]), 0xf6f3ea)
    // step and grab rails at the back
    s.box(-2.72, 0.5, 0, 0.26, 0.05, 1.3, 0x9aa0a6)
    both((d) => s.bar([-2.62, 0.6, d * 0.72], [-2.62, 1.9, d * 0.72], 0.02, 0.02, CHROME, 0, 5))
    door(s, 0.05, 0.98, 0.46, 1.0, half, 1.54, 0.2)
    arches(s, [-1.5, 1.42], 0.34, half)
    for (const x of [-1.5, 1.42]) both((d) => s.wheel(x, d * 0.79, 0.34, 0.22, x > 0))
    return s.geometry()
  },
  // Hat Yai's own tuk-tuk: a small snub-nosed Japanese truck, mostly light blue, with benches and a painted roof
  tuktuk() {
    const s = sculpt(),
      half = 0.66
    hull(s, [
      [-1.62, 0.42, 0.84, 0.62, 0, 0.62], [-1.58, 0.36, 0.86, half, 0, 0.62], [-1.0, 0.32, 0.86, half, 0, 0.62], [-0.3, 0.32, 0.86, half, 0, 0.62], [0.26, 0.32, 0.86, half, 0, 0.62],
      [0.27, 0.32, 0.9, half], [0.8, 0.32, 0.9, half], [1.25, 0.32, 0.9, half], [1.5, 0.34, 0.89, 0.65, 0.01], [1.6, 0.4, 0.84, 0.62, 0],
    ])
    cabin(s, 0.9, 0.63, [[0.27, 0.92, 0.56, 'p', true], [0.32, 1.48, 0.54, 'd'], [0.4, 1.54, 0.54, 'w'], [0.98, 1.55, 0.54, 'w'], [1.1, 1.52, 0.54, 'p', true], [1.52, 0.9, 0.58]])
    trimCar(s, { nose: 1.56, tail: -1.62, half: 0.62, headY: 0.7, tailY: 0.72, tailH: 0.16, tailW: 0.16, head: 0.2, lampW: 0.22, mirror: [1.36, 1.05], doors: [0.36, 1.16], belt: 0.87, sill: 0.4, plate: 0xf0a81c, plateY: 0.5 })
    s.box(1.62, 0.7, 0, 0.03, 0.14, 0.72, DARK).box(1.62, 0.44, 0, 0.12, 0.12, 1.24, 0x202226)
    const post = 0x3a6ea8
    both((d) => {
      for (const x of [-1.52, -0.7, 0.16]) s.box(x, 1.24, d * 0.6, 0.045, 0.78, 0.04, post)
      s.box(-0.68, 1.06, d * 0.62, 1.7, 0.14, 0.03, 0xb8342a)
      s.box(-0.68, 1.24, d * 0.62, 1.7, 0.03, 0.03, CHROME)
      s.box(-0.68, 0.84, d * 0.45, 1.66, 0.06, 0.3, 0x2f9aa0)
      s.box(-0.68, 1.02, d * 0.57, 1.66, 0.2, 0.04, 0x2f9aa0)
      // the painted edge of the roof
      s.box(-0.25, 1.66, d * 0.665, 2.9, 0.1, 0.02, 0xf4f1e6)
      s.box(-0.25, 1.6, d * 0.668, 2.9, 0.03, 0.02, 0xc83824)
    })
    // an arched roof from the back to over the windscreen
    s.loft(
      [-1.68, -0.6, 0.5, 1.2, 1.5].map((x, i) => ({ x, p: [[1.6 - (i === 4 ? 0.08 : 0), 0.66], [1.7 - (i === 4 ? 0.06 : 0), 0.64], [1.79 - (i === 4 ? 0.05 : 0), 0.38], [1.82 - (i === 4 ? 0.05 : 0), 0]] })),
      (i) => [i === 3 || i === 4 ? 0x23262b : 0xffffff, i === 3 || i === 4 ? 0 : TRIM],
    )
    s.box(-1.72, 0.4, 0, 0.2, 0.05, 1.1, 0xb8bec4)
    door(s, 0.36, 1.16, 0.4, 0.88, half, 1.48, 0.1)
    arches(s, [-0.95, 0.98], 0.27, half)
    for (const x of [-0.95, 0.98]) both((d) => s.wheel(x, d * 0.57, 0.27, 0.17, x > 0))
    return s.geometry()
  },
  // the city bus and the lorry stay simple: long boxes with the right outline
  truck() {
    const s = sculpt(),
      half = 1.05
    s.glossy(0.9, () => {
      s.slab([[1.5, 0.55], [2.95, 0.55], [3.0, 1.2], [2.78, 2.3], [1.5, 2.35]], -half, half, 0xffffff, PAINT)
    })
    s.face([[3.0 + 0.01, 1.26, -0.9], [3.0 + 0.01, 1.26, 0.9], [2.8, 2.18, 0.9], [2.8, 2.18, -0.9]], GLASS, 0, 1)
    both((d) => s.face([[1.9, 1.3, d * (half + 0.01)], [2.86, 1.3, d * (half + 0.01)], [2.7, 2.1, d * (half + 0.01)], [1.9, 2.1, d * (half + 0.01)]], GLASS, 0, 1))
    s.box(-0.95, 1.75, 0, 4.6, 2.0, 2.2, 0xffffff, TRIM).box(-0.9, 0.64, 0, 4.7, 0.18, 1.5, 0x202226)
    trimCar(s, { nose: 2.98, tail: -3.24, half: 1.0, headY: 0.82, tailY: 0.68, mirror: [2.8, 1.6], doors: [], belt: 1.3, plateY: 0.62 })
    s.box(2.98, 0.5, 0, 0.12, 0.2, 2.0, 0x34373c)
    arches(s, [2.2], 0.42, half)
    s.wheel(2.2, 0.9, 0.42, 0.26, true).wheel(2.2, -0.9, 0.42, 0.26, true)
    both((d) => s.wheel(-1.9, d * 0.86, 0.42, 0.4))
    return s.geometry()
  },
  bike: () => motorbike(sculpt()).geometry(),
  // a motorcycle with a cart bolted to its left side: what sells noodles and collects scrap all over town
  // (drawn around the middle of its width, not around the motorcycle)
  saleng: () => saleng(motorbike(sculpt(), { basket: true })).shift(0, 0, SALENG_SIDE).geometry(),
  longtail: () => longtail(sculpt()).geometry(),
  sampan: () => sampan(sculpt()).geometry(),
}
// ---- boats ---- (y 0 is the bottom of the hull, the water stands `draught` over it: see boats.js)
// what is aboard, as bits (the parts hair .. bag): a roof, people, goods
const ABOARD = { roof: 1, people: 2, goods: 4 }
// the hull: rows from the stern to the bow, [x, keel, gunwale, half its width at the bottom and at the gunwale].
// floor: how high the boards inside lie (over the water outside, or it would be seen standing in the boat)
function planking(s, rows, floor, wood, inner, rim) {
  const at = rows.map(([x, k, g, b, w]) => {
    const t = min(0.05, w * 0.5),
      f = min(max(k + 0.05, floor), g - 0.05),
      q = (f - k) / (g - k)
    return { x, p: [[k, 0], [k, b], [mix(k, g, 0.52), mix(b, w, 0.62)], [g, w], [g + 0.012, w - t], [f, max(0, mix(b, w, min(1, q * 1.15)) - t)], [f, 0]] }
  })
  // (the board across the stern)
  const { x, p } = at[0]
  s.of(MATTER.wood, () =>
    s
      .loft(at, (i, j) => [[wood], [wood], [0xffffff, PAINT], [rim], [inner], [inner]][j], [false, false])
      .face([1, 2, 3].map((j) => [x, p[j][0], -p[j][1]]).concat([3, 2, 1].map((j) => [x, p[j][0], p[j][1]])), wood),
  )
}
// somebody who sits on a bench at (x, y, z) and looks ahead (d: 1) or back (-1). hands: where the left and the right one
// are; sole: how far below the bench the feet stand
function sitter(s, x, y, z, { shirt = [0xffffff, TRIM], legs = 0x2b3a55, skin = 0xb98262, d = 1, hands = [[0.34, 0.1, -0.14], [0.34, 0.1, 0.14]], hat = 0, arms = true, sole = 0.32 } = {}) {
  const P = (u, v, w) => [x + u * d, y + v, z + w * d],
    hair = 0x1a1512,
    // (on a low bench the knees come up and the feet go forward)
    knee = 0.09 + max(0, 0.3 - sole) * 0.5,
    foot = 0.4 + Math.sqrt(max(0, 0.38 ** 2 - (knee + sole - 0.05) ** 2))
  s.loft(
    [[-0.12, 0.13, 0.15], [-0.03, 0.16, 0.19], [0.06, 0.16, 0.19], [0.12, 0.12, 0.14]].map(([u, a, b]) => ({ x: x + u * d, p: [[y, a], [y + 0.26, a * 0.92], [y + 0.5, b], [y + 0.57, b * 0.5], [y + 0.58, 0]] })),
    () => shirt,
  )
  both((e) => {
    s.bar(P(0, 0.05, e * 0.09), P(0.4, knee, e * 0.12), 0.088, 0.066, legs)
    s.bar(P(0.4, knee, e * 0.12), P(foot, 0.06 - sole, e * 0.12), 0.062, 0.045, legs)
    s.box(x + (foot + 0.05) * d, y + 0.035 - sole, z + e * 0.12 * d, 0.24, 0.07, 0.09, 0x3a2a20)
    if (!arms) return
    const h = hands[e < 0 ? 0 : 1],
      elbow = [mix(0, h[0], 0.42), mix(0.5, h[1], 0.5) - 0.07, mix(e * 0.2, h[2], 0.35) + e * 0.05]
    s.bar(P(0, 0.5, e * 0.19), P(...elbow), 0.054, 0.044, ...shirt)
    s.bar(P(...elbow), P(...h), 0.04, 0.034, skin)
  })
  s.bar(P(-0.01, 0.55, 0), P(0, 0.66, 0), 0.05, 0.048, skin)
  s.ball(x + 0.01 * d, y + 0.76, z, 0.1, 0.12, 0.087, skin, 0, 8, 5)
  s.ball(x - 0.012 * d, y + 0.79, z, 0.113, 0.112, 0.1, hair, 0, 8, 4, 0, 0.56)
  // the wide hat of palm leaves that everybody wears who is out on the water all day
  if (hat) s.bar([x, y + 0.79, z], [x, y + 0.98, z], 0.29, 0.03, hat, 0, 12)
}
// far ahead of the boat: the shader bends whoever rides a motorcycle at its bars, and leaves these people as they are
const NO_BARS = [9, 1, 0]
// a long-tail: a slender wooden hull, and on its stern a car's engine on a pivot with the propeller at the end of a long pole
const TILLER = [-3.12, 0.72, 0]
function longtail(s) {
  const wood = 0x74492a,
    inner = 0x9a6a40,
    rim = 0xe8d9b0
  s.glossy(0.25, () =>
    planking(s, [
      [-3.45, 0.1, 0.64, 0.28, 0.4], [-2.5, 0.02, 0.55, 0.37, 0.54], [-0.9, 0, 0.5, 0.43, 0.62], [0.9, 0.02, 0.52, 0.41, 0.6],
      [2.1, 0.13, 0.64, 0.27, 0.45], [2.9, 0.37, 0.85, 0.13, 0.26], [3.4, 0.7, 1.05, 0.05, 0.12], [3.72, 1.02, 1.24, 0.012, 0.03],
    ], 0.29, wood, inner, rim),
  )
  // benches, the deck at the stern, the ribbons at the bow that bring luck
  s.of(MATTER.wood, () => {
    for (const [x, w] of [[1.35, 1.0], [0.45, 1.12], [-0.45, 1.16]]) s.box(x, 0.43, 0, 0.26, 0.05, w, 0xb98a58)
    s.box(-2.75, 0.46, 0, 1.2, 0.05, 0.78, 0xa87848)
  })
  ;[0xd83a3a, 0xf4d03a, 0x3a8f4a].forEach((c, i) => {
    s.bar([3.3 - i * 0.03, 0.72 + i * 0.09, 0], [3.42 - i * 0.03, 1.08 + i * 0.04, 0], 0.1 - i * 0.008, 0.07, c, 0, 8, false)
    s.box(3.48 - i * 0.05, 0.62 + i * 0.05, 0.05 - i * 0.05, 0.03, 0.42, 0.07, c, 0, [1, 0.7, 0.06])
  })
  // the engine, its exhaust, the pole behind it and the tiller before it
  s.as(PART.bars, TILLER, () => {
    s.bar([-3.12, 0.55, 0], [-3.12, 0.84, 0], 0.045, 0.045, 0x3a3d42, 0, 6)
    s.glossy(0.4, () => s.box(-3.08, 1.0, 0, 0.62, 0.3, 0.36, 0x2f6f9f).box(-3.06, 1.19, 0, 0.44, 0.1, 0.24, 0xc9ced3))
    s.bar([-2.94, 1.24, 0.02], [-2.94, 1.33, 0.02], 0.12, 0.12, 0x202226, 0, 9)
    s.box(-2.72, 1.0, 0, 0.06, 0.34, 0.34, 0x8b9197)
    s.bar([-3.1, 1.05, 0.2], [-3.55, 1.22, 0.27], 0.035, 0.045, CHROME, 0, 6)
    s.bar([-3.36, 0.96, 0], [-6.15, 0.09, 0], 0.036, 0.028, 0x9aa0a6, 0, 6)
    s.box(-5.6, 0.2, 0, 0.5, 0.22, 0.02, 0x8b9197)
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * 2 * PI
      s.bar([-6.16, 0.09, 0], [-6.16, 0.09 + 0.16 * cos(a), 0.16 * sin(a)], 0.02, 0.05, 0xb08d3a, 0, 4)
    }
    s.bar([-2.8, 0.98, 0.1], [-1.86, 0.92, 0.27], 0.022, 0.022, 0x8b9197, 0, 5)
    s.bar([-1.98, 0.93, 0.25], [-1.78, 0.915, 0.285], 0.032, 0.032, 0x1b1c20, 0, 6)
  })
  s.as(PART.rider, NO_BARS, () => sitter(s, -2.32, 0.5, 0, { shirt: [0xffffff, TRIM], legs: 0x3a3f4a, hands: [[0.36, 0.12, -0.13], [0.46, 0.42, 0.27]], sole: 0.2 }))
  // a low roof of canvas on six poles: it has to pass under the bridges
  s.as(PART.hair, [0, 0, 0], () => {
    both((d) => {
      for (const x of [-1.5, 0, 1.5]) s.bar([x, 0.5, d * 0.58], [x, 1.2, d * 0.58], 0.018, 0.018, 0xd8d5c8, 0, 4)
      s.box(0, 1.14, d * 0.63, 3.3, 0.1, 0.015, 0xffffff, TRIM)
    })
    s.loft([-1.7, 0, 1.7].map((x) => ({ x, p: [[1.17, 0.64], [1.2, 0.64], [1.32, 0.36], [1.36, 0]] })), (i, j) => (j ? [0xffffff, TRIM] : [0xd9d2bf]))
  })
  // who travels along
  s.as(PART.scarf, [0, 0, 0], () => {
    sitter(s, 0.42, 0.46, -0.22, { shirt: [0xd98a2a], legs: 0x5a4a3a, sole: 0.16 })
    sitter(s, 0.42, 0.46, 0.24, { shirt: [0xf1f1ee], legs: 0x23303f, sole: 0.16 })
    sitter(s, -0.48, 0.46, 0.02, { shirt: [0x8a4a7f], legs: 0x2b2b33, sole: 0.16 })
  })
  // crates, sacks and a water jar
  s.as(PART.bag, [0, 0, 0], () => {
    s.box(1.72, 0.44, -0.08, 0.4, 0.3, 0.42, 0xb8864e).box(1.0, 0.44, 0.24, 0.36, 0.3, 0.34, 0x3f8f5f).box(-0.02, 0.4, 0, 0.54, 0.22, 0.66, 0xc09a62)
    s.ball(0.0, 0.56, -0.14, 0.25, 0.11, 0.18, 0xe4ddc8, 0, 8, 5).ball(0.02, 0.56, 0.17, 0.23, 0.11, 0.16, 0xd9d0b6, 0, 8, 5)
    for (let i = 0; i < 9; i++) s.ball(1.58 + (i % 3) * 0.14, 0.62, -0.21 + Math.floor(i / 3) * 0.13, 0.072, 0.07, 0.072, [0xd8481c, 0xf09a12, 0x7f9c34][i % 3], 0, 10, 6)
  })
  return s
}
// a small flat boat that is paddled from the stern
const PADDLER = [-1.4, 0.98, 0]
function sampan(s) {
  s.glossy(0.12, () =>
    planking(s, [
      [-2.15, 0.3, 0.52, 0.12, 0.2], [-1.7, 0.1, 0.42, 0.24, 0.34], [-0.8, 0, 0.36, 0.3, 0.42], [0.7, 0, 0.36, 0.3, 0.42],
      [1.6, 0.1, 0.42, 0.2, 0.31], [2.05, 0.27, 0.52, 0.08, 0.15], [2.25, 0.42, 0.58, 0.02, 0.04],
    ], 0.18, 0x6d4a30, 0x8f6540, 0xb99a6a),
  )
  s.of(MATTER.wood, () => s.box(-1.62, 0.37, 0, 0.72, 0.04, 0.56, 0x9a7048).box(1.55, 0.36, 0, 0.6, 0.04, 0.5, 0x9a7048).box(0.1, 0.26, 0, 0.18, 0.04, 0.68, 0x9a7048))
  // a second paddle lies in it; this one goes to and fro with the hands on it
  s.bar([-1.02, 0.31, -0.17], [0.42, 0.3, -0.2], 0.016, 0.016, 0xc79a62, 0, 5).box(0.62, 0.305, -0.2, 0.44, 0.022, 0.16, 0xb5854d, 0, [1, 0.7, 0])
  s.as(PART.wheel, PADDLER, () => {
    s.bar([-1.1, 1.12, 0.2], [-0.86, 0.3, 0.52], 0.017, 0.017, 0xc79a62, 0, 5)
    s.box(-0.8, 0.09, 0.6, 0.03, 0.48, 0.17, 0xb5854d, 0, [1, 0.6, 0])
  })
  s.as(PART.rider, NO_BARS, () => sitter(s, -1.45, 0.41, 0, { hat: 0xd9b877, arms: false, legs: 0x4a3f3a, sole: 0.21 }))
  s.as(PART.armR, PADDLER, () => {
    const skin = 0xb98262,
      shirt = [0xffffff, TRIM]
    s.bar([-1.45, 0.91, 0.18], [-1.2, 0.78, 0.33], 0.05, 0.042, ...shirt).bar([-1.2, 0.78, 0.33], [-0.95, 0.63, 0.4], 0.038, 0.032, skin)
    s.bar([-1.45, 0.91, -0.18], [-1.2, 0.9, -0.12], 0.05, 0.042, ...shirt).bar([-1.2, 0.9, -0.12], [-1.08, 1.05, 0.19], 0.038, 0.032, skin)
  })
  // a sunshade, a companion at the bow, and what is sold from boat to boat
  s.as(PART.hair, [0, 0, 0], () => {
    s.bar([0.35, 0.05, 0], [0.35, 1.28, 0], 0.016, 0.016, 0x8b9197, 0, 4)
    for (let i = 0; i < 8; i++) {
      const q = (k) => [0.35 + 0.78 * cos((k / 8) * 2 * PI), 1.08, 0.78 * sin((k / 8) * 2 * PI)]
      s.face([[0.35, 1.3, 0], q(i + 1), q(i)], ...(i % 2 ? [0xf4f1e6] : [0xffffff, PAINT]))
    }
  })
  s.as(PART.scarf, [0, 0, 0], () => sitter(s, 1.45, 0.4, 0, { shirt: [0xc86a8f], legs: 0x5a3a4a, d: -1, hat: 0xd9b877, sole: 0.2 }))
  s.as(PART.bag, [0, 0, 0], () => {
    s.bar([-0.35, 0.1, 0], [-0.35, 0.4, 0], 0.2, 0.25, 0xb8864e, 0, 9).bar([0.72, 0.1, 0], [0.72, 0.4, 0], 0.22, 0.27, 0xb8864e, 0, 9)
    for (let i = 0; i < 7; i++) {
      const a = (i / 6) * 2 * PI,
        r = i < 6 ? 0.14 : 0
      s.ball(0.72 + r * cos(a), i < 6 ? 0.44 : 0.52, r * sin(a), 0.082, 0.078, 0.082, [0xd8481c, 0xf09a12, 0x93ad3a][i % 3], 0, 10, 6)
      s.ball(-0.35 + r * cos(a), i < 6 ? 0.44 : 0.52, r * sin(a), 0.075, 0.072, 0.075, [0x55862f, 0x5a2b50, 0x7ba23e][i % 3], 0, 10, 6)
    }
    s.box(0.14, 0.4, 0, 0.28, 0.24, 0.36, 0x8b9197)
  })
  return s
}
// an underbone motorcycle (the "Wave" that half the town rides) and who is on it
// where its bars turn: a point of the steering axis, which runs from there down to the front axle
const STEER_HEAD = [0.42, 0.9, 0]
function motorbike(s, { basket = false } = {}) {
  const r = 0.29
  s.hoop(-0.62, r, 0.1, PART.hind).hoop(0.62, r, 0.085, PART.forked)
  s.glossy(0.9, () => {
    // body from the tail over the engine to the front shield
    s.slab([[-0.86, 0.74], [-0.5, 0.56], [-0.1, 0.5], [0.12, 0.34], [0.3, 0.42], [0.42, 0.86], [0.5, 0.94], [0.36, 0.98], [0.2, 0.62], [-0.05, 0.62], [-0.45, 0.76], [-0.84, 0.84]], -0.1, 0.1, 0xffffff, PAINT)
    both((d) => s.slab([[0.16, 0.3], [0.34, 0.36], [0.46, 0.9], [0.32, 0.86]], d * 0.12, d * 0.24, 0xffffff, PAINT))
    // over the front wheel, and round the bars
    s.as(PART.bars, STEER_HEAD, () => {
      const guard = (f, d) => [0.62 + 0.345 * cos(PI * f), r + 0.345 * sin(PI * f), d * 0.06]
      for (let i = 0; i < 6; i++) {
        const [a, b] = [0.12 + i * 0.115, 0.235 + i * 0.115]
        s.face([guard(a, -1), guard(b, -1), guard(b, 1), guard(a, 1)], 0xffffff, PAINT)
        both((d) => s.face([guard(a, d), guard(b, d), [0.62 + 0.3 * cos(PI * b), r + 0.3 * sin(PI * b), d * 0.066], [0.62 + 0.3 * cos(PI * a), r + 0.3 * sin(PI * a), d * 0.066]], 0xffffff, PAINT))
      }
      s.slab([[0.34, 0.98], [0.46, 0.94], [0.53, 1.0], [0.4, 1.09]], -0.11, 0.11, 0xffffff, PAINT)
    })
  })
  // seat, engine, exhaust, fork, handlebar, rack, stand
  s.slab([[-0.78, 0.78], [-0.06, 0.66], [-0.02, 0.74], [-0.3, 0.8], [-0.78, 0.86]], -0.13, 0.13, 0x17181b)
  s.box(-0.02, 0.34, 0, 0.4, 0.2, 0.2, 0x55595f).bar([0.02, 0.26, 0.13], [-0.8, 0.34, 0.17], 0.03, 0.05, CHROME, 0, 6)
  both((d) => {
    s.bar([-0.62, r, d * 0.09], [-0.5, 0.68, d * 0.1], 0.025, 0.025, 0x33363b, 0, 5)
    s.as(PART.bars, STEER_HEAD, () => {
      s.bar([0.62, r, d * 0.07], [0.42, 0.9, d * 0.07], 0.022, 0.022, 0x8b9197, 0, 5)
      s.bar([0.38, 1.0, d * 0.04], [0.28, 1.04, d * 0.32], 0.018, 0.022, 0x1d1f22, 0, 5)
      s.bar([0.34, 1.04, d * 0.2], [0.36, 1.2, d * 0.28], 0.008, 0.008, 0x1d1f22, 0, 4)
      s.box(0.36, 1.22, d * 0.29, 0.02, 0.08, 0.12, 0x1d1f22)
    })
  })
  // pegs for the feet, and for those of whoever sits behind
  s.bar([0.06, 0.27, -0.27], [0.06, 0.27, 0.27], 0.017, 0.017, 0x1d1f22, 0, 5)
  s.bar([-0.36, 0.34, -0.22], [-0.36, 0.34, 0.22], 0.014, 0.014, 0x1d1f22, 0, 4)
  // it leans on this when nobody sits on it (to the left)
  if (!basket) s.as(PART.stand, [0, 0, 0], () => s.bar([-0.04, 0.27, -0.12], [-0.12, 0.055, -0.31], 0.016, 0.02, 0x2b2d31, 0, 4))
  s.as(PART.head, STEER_HEAD, () => s.box(0.51, 0.97, 0, 0.1, 0.13, 0.16, 0xe9eef2))
  s.as(PART.tailL, [0, 0, 0], () => s.box(-0.88, 0.8, -0.035, 0.04, 0.07, 0.07, 0x7d1512))
  s.as(PART.tailR, [0, 0, 0], () => s.box(-0.88, 0.8, 0.035, 0.04, 0.07, 0.07, 0x7d1512))
  s.box(-0.92, 0.62, 0, 0.02, 0.16, 0.2, 0xf4f3ec)
  if (basket) s.as(PART.bars, STEER_HEAD, () => s.box(0.66, 0.96, 0, 0.24, 0.2, 0.3, 0x8b9197, 0, [1.15, 1.15, 0.02]))
  return aboard(s)
}
// the rider as one sees them from afar: hips on the seat, hands on the bar, feet on the pegs, a helmet
function aboard(s) {
  s.as(PART.rider, STEER_HEAD, () => {
    const shirt = [0xffffff, TRIM],
      jeans = 0x2b3a55,
      skin = 0xb98262
    s.slab([[-0.38, 0.78], [-0.12, 0.76], [-0.02, 1.02], [0.02, 1.36], [-0.18, 1.42], [-0.32, 1.1]], -0.17, 0.17, ...shirt)
    both((d) => {
      s.bar([-0.24, 0.84, d * 0.12], [0.18, 0.78, d * 0.2], 0.095, 0.075, jeans)
      s.bar([0.18, 0.78, d * 0.2], [0.04, 0.36, d * 0.2], 0.07, 0.05, jeans)
      s.box(0.1, 0.32, d * 0.2, 0.26, 0.08, 0.1, 0x3a2a20)
      s.bar([-0.1, 1.34, d * 0.2], [0.02, 1.06, d * 0.3], 0.06, 0.048, ...shirt)
      s.bar([0.02, 1.06, d * 0.3], [0.28, 1.06, d * 0.27], 0.042, 0.035, skin)
    })
    s.bar([-0.08, 1.38, 0], [-0.05, 1.48, 0], 0.05, 0.05, skin)
    s.ball(-0.03, 1.58, 0, 0.12, 0.14, 0.11, skin, 0, 8, 5)
    s.glossy(0.8, () => s.ball(-0.05, 1.62, 0, 0.16, 0.16, 0.15, 0xffffff, PAINT, 9, 4, 0, 0.62))
  })
  return s
}
function saleng(s) {
  // the frame and its own wheel, on the left
  const z = -0.72
  s.wheel(-0.2, z - 0.42, 0.26, 0.08, false, 0xaab0b6, 12)
  s.box(-0.1, 0.42, z, 1.5, 0.05, 0.76, 0x6d4a30)
  for (const x of [-0.7, 0.5]) s.bar([x, 0.42, -0.06], [x, 0.42, z + 0.3], 0.02, 0.02, 0x8b9197, 0, 5)
  // low rails, a counter with goods, and a striped awning on four poles
  for (const [x0, z0, x1, z1] of [[-0.85, z - 0.38, 0.65, z - 0.38], [-0.85, z + 0.38, 0.65, z + 0.38], [-0.85, z - 0.38, -0.85, z + 0.38], [0.65, z - 0.38, 0.65, z + 0.38]]) {
    s.bar([x0, 0.72, z0], [x1, 0.72, z1], 0.014, 0.014, 0x9aa0a6, 0, 4)
    s.bar([x0, 0.56, z0], [x1, 0.56, z1], 0.012, 0.012, 0x9aa0a6, 0, 4)
  }
  s.glossy(0.4, () => s.box(-0.1, 0.72, z, 1.3, 0.55, 0.62, 0xc9ced3))
  s.box(0.2, 1.1, z, 0.5, 0.22, 0.5, 0xffffff, TRIM).box(-0.42, 1.08, z, 0.46, 0.18, 0.46, 0xd9a441)
  for (let i = 0; i < 6; i++) s.ball(-0.6 + (i % 3) * 0.17, 1.2, z - 0.12 + Math.floor(i / 3) * 0.24, 0.07, 0.07, 0.07, [0xe85324, 0xffae15, 0xa8c447][i % 3], 0, 6, 4)
  for (const x of [-0.8, 0.6]) both((d) => s.bar([x, 0.45, z + d * 0.36], [x, 1.86, z + d * 0.36], 0.016, 0.016, 0x9aa0a6, 0, 4))
  for (let i = 0; i < 8; i++) {
    const x0 = -0.98 + i * 0.22,
      c = i % 2 ? [0xf4f1e6, 0] : [0xffffff, TRIM]
    s.face([[x0, 1.98, z], [x0 + 0.22, 1.98, z], [x0 + 0.22, 1.82, z + 0.52], [x0, 1.82, z + 0.52]], ...c)
    s.face([[x0, 1.82, z - 0.52], [x0 + 0.22, 1.82, z - 0.52], [x0 + 0.22, 1.98, z], [x0, 1.98, z]], ...c)
  }
  return s
}
// ---- people ---- (1.72 m tall is 0.66 units, as before)
// one model for everybody: hair, headscarf, bag, skirt and cap are there or not (WEAR)
const SKIN = 0xc08d6c
function limbs(s, n = 6, { sleeve = 1.14, shoe = 0x26221f, bare = 0, glove = SKIN } = {}) {
  const shirt = [0xffffff, PAINT],
    legs = [0xffffff, TRIM]
  both((d) => {
    const L = d < 0 ? 'legL' : 'legR',
      A = d < 0 ? 'armL' : 'armR'
    s.as(PART[L], [0, 0.88, d * 0.09], () => {
      s.bar([0, 0.92, d * 0.09], [0.01, 0.48, d * 0.09], 0.088, 0.062, ...legs, n)
      if (bare) s.bar([0.01, 0.48, d * 0.09], [-0.01, 0.08, d * 0.09], 0.054, 0.038, SKIN, 0, n)
      else s.bar([0.01, 0.48, d * 0.09], [-0.01, 0.08, d * 0.09], 0.058, 0.042, ...legs, n)
      s.box(0.04, 0.045, d * 0.09, 0.25, 0.09, 0.1, shoe, 0, [0.8, 0.9, -0.01])
    })
    s.as(PART[A], [0, 1.4, d * 0.21], () => {
      s.bar([0, 1.41, d * 0.2], [-0.01, 1.14, d * 0.245], 0.056, 0.046, ...shirt, n)
      if (sleeve < 1.14) s.bar([-0.01, 1.14, d * 0.245], [0.03, sleeve, d * 0.245], 0.045, 0.04, ...shirt, n)
      s.bar([-0.01, 1.14, d * 0.245], [0.05, 0.88, d * 0.245], 0.04, 0.033, SKIN, 0, n)
      s.ball(0.06, 0.83, d * 0.245, 0.04, 0.055, 0.03, glove, 0, 6, 4)
    })
  })
  // hips, chest, neck
  s.loft(
    [
      { x: -0.115, p: [[0.88, 0.12], [1.04, 0.11], [1.24, 0.13], [1.4, 0.15], [1.46, 0.07], [1.47, 0]] },
      { x: -0.05, p: [[0.86, 0.155], [1.04, 0.14], [1.24, 0.165], [1.42, 0.19], [1.49, 0.08], [1.5, 0]] },
      { x: 0.05, p: [[0.86, 0.155], [1.04, 0.14], [1.24, 0.17], [1.42, 0.19], [1.48, 0.08], [1.49, 0]] },
      { x: 0.115, p: [[0.88, 0.12], [1.04, 0.115], [1.24, 0.14], [1.4, 0.14], [1.45, 0.06], [1.46, 0]] },
    ],
    (i, j) => (j === 0 ? legs : shirt),
  )
  return s.bar([-0.01, 1.46, 0], [0, 1.56, 0], 0.052, 0.048, SKIN)
}
function anybody() {
  const s = sculpt(0.384),
    hair = 0x1a1512,
    second = [0xffffff, TRIM]
  limbs(s)
  s.ball(0.01, 1.63, 0, 0.098, 0.12, 0.085, SKIN, 0, 8, 6)
  s.ball(-0.012, 1.66, 0, 0.112, 0.112, 0.098, hair, 0, 9, 4, 0, 0.56)
  s.as(PART.hair, [0, 0, 0], () => s.box(-0.085, 1.53, 0, 0.06, 0.26, 0.17, hair, 0, [1, 0.9, 0.01]))
  // a headscarf over head and shoulders, in the colour of the skirt or trousers
  s.as(PART.scarf, [0, 0, 0], () => {
    s.ball(-0.018, 1.645, 0, 0.122, 0.135, 0.112, ...second, 9, 5, 0, 0.72)
    s.loft([-0.14, -0.05, 0.05, 0.13].map((x) => ({ x, p: [[1.26, Math.abs(x) > 0.1 ? 0.12 : 0.2], [1.42, Math.abs(x) > 0.1 ? 0.13 : 0.2], [1.56, 0.085], [1.57, 0]] })), () => second)
  })
  s.as(PART.skirt, [0, 0, 0], () => s.loft([-0.2, -0.08, 0.08, 0.2].map((x) => ({ x, p: [[0.42, Math.abs(x) > 0.1 ? 0.13 : 0.21], [1.02, Math.abs(x) > 0.1 ? 0.09 : 0.15], [1.03, 0]] })), () => second))
  s.as(PART.bag, [0, 0, 0], () => s.box(0.05, 0.72, 0.29, 0.26, 0.3, 0.09, 0xf0ede4).bar([0.05, 0.86, 0.29], [0.05, 0.98, 0.26], 0.01, 0.01, 0x888888, 0, 4))
  s.as(PART.cap, [0, 0, 0], () => {
    s.ball(-0.01, 1.665, 0, 0.12, 0.118, 0.105, ...second, 9, 4, 0, 0.52)
    s.box(0.13, 1.67, 0, 0.12, 0.015, 0.14, ...second)
  })
  return s.geometry(0.45)
}
// you: the same build, drawn finer, with a face, trainers, a watch and a rucksack
function hero() {
  const s = sculpt(0.384),
    hair = 0x15110f
  limbs(s, 10, { shoe: 0xe9e6df, glove: SKIN })
  both((d) => {
    const L = d < 0 ? 'legL' : 'legR'
    s.as(PART[L], [0, 0.88, d * 0.09], () => {
      // trainers: a dark sole under a pale upper, and a turned-up trouser leg
      s.box(0.045, 0.012, d * 0.09, 0.27, 0.024, 0.108, 0x2a2b2e)
      s.bar([-0.006, 0.12, d * 0.09], [-0.01, 0.08, d * 0.09], 0.052, 0.054, 0xffffff, TRIM, 10)
    })
    // ears
    s.ball(0.0, 1.63, d * 0.088, 0.018, 0.03, 0.012, SKIN, 0, 6, 4)
    // eyes and brows
    s.box(0.102, 1.645, d * 0.034, 0.012, 0.012, 0.024, 0x16100d)
    s.box(0.1, 1.668, d * 0.034, 0.014, 0.007, 0.032, hair)
    // the straps of the rucksack
    s.bar([0.11, 1.4, d * 0.1], [0.12, 1.12, d * 0.11], 0.016, 0.016, 0x33363b, 0, 4)
    s.bar([-0.08, 1.47, d * 0.1], [0.11, 1.4, d * 0.1], 0.016, 0.016, 0x33363b, 0, 4)
  })
  s.as(PART.armL, [0, 1.4, -0.21], () => s.bar([0.034, 0.95, -0.245], [0.04, 0.92, -0.245], 0.042, 0.042, 0x15171a, 0, 8))
  s.ball(0.01, 1.63, 0, 0.098, 0.12, 0.086, SKIN, 0, 14, 10)
  s.box(0.108, 1.625, 0, 0.022, 0.034, 0.02, SKIN, 0, [0.6, 0.6, -0.004])
  s.box(0.099, 1.583, 0, 0.012, 0.008, 0.04, 0x8f5a4c)
  // hair: cropped at the sides, fuller on top
  s.ball(-0.014, 1.655, 0, 0.108, 0.112, 0.096, hair, 0, 14, 7, 0, 0.6)
  s.ball(0.0, 1.715, 0, 0.1, 0.058, 0.084, hair, 0, 12, 5, 0, 0.62)
  // belt and rucksack
  s.loft([-0.12, -0.05, 0.05, 0.12].map((x) => ({ x, p: [[0.985, Math.abs(x) > 0.1 ? 0.117 : 0.148], [1.02, Math.abs(x) > 0.1 ? 0.116 : 0.146], [1.021, 0]] })), () => [0x2b2019])
  s.box(-0.19, 1.22, 0, 0.15, 0.4, 0.27, 0x3b4148, 0, [0.72, 0.86, 0.015])
  s.box(-0.275, 1.13, 0, 0.05, 0.19, 0.21, 0x2f343a, 0, [0.7, 0.9, 0.008])
  s.box(-0.2, 1.43, 0, 0.1, 0.02, 0.2, 0xd9772c)
  return s.geometry(0.5)
}
// an old list of boxes ([x, y, z, sx, sy, sz, colour, shape, swing]) as one geometry of the new sort: what the map view
// shows of a car or a person that is a few pixels tall, and the boats. `paint`: which boxes take the colours
function fromBoxes(parts, paint = [0], trim = [], hubY = 0.2) {
  const s = sculpt(1)
  parts.forEach(([x, y, z, w, h, d, color, shape, swing], j) => {
    const mask = paint.includes(j) ? PAINT : trim.includes(j) ? TRIM : 0,
      make = () => (shape === leaf ? s.ball(x, y, z, w / 2, h / 2, d / 2, color, mask, 6, 4) : s.box(x, y, z, w, h, d, color, mask))
    if (swing) s.as(swing > 0 ? PART.legL : PART.legR, [x, hubY, z], make)
    else make()
  })
  return s.geometry(0.5)
}

// ---- the same things from afar and on the map: a dozen boxes each, in the same places ----
const FAR = (() => {
  const W = [0xffffff, PAINT],
    T2 = [0xffffff, TRIM]
  function lights(s, tail, nose, half, tailY, headY) {
    both((d) => s.as(d < 0 ? PART.tailL : PART.tailR, [0, 0, 0], () => s.box(tail, tailY, d * (half - 0.16), 0.06, 0.2, 0.26, 0x7d1512)))
    return s.as(PART.head, [0, 0, 0], () => both((d) => s.box(nose, headY, d * (half - 0.2), 0.06, 0.16, 0.3, 0xe9eef2)))
  }
  const wheels = (s, xs, r, w) => (xs.forEach((x) => s.box(x, r, 0, r * 1.9, r * 1.9, w, TYRE)), s)
  const rider = (s) =>
    s.as(PART.rider, [0, 0, 0], () => s.box(-0.14, 1.1, 0, 0.3, 0.64, 0.42, ...T2).box(0.02, 0.62, 0, 0.42, 0.4, 0.46, 0x2b3a55).box(-0.04, 1.6, 0, 0.3, 0.32, 0.28, ...W))
  const bike = (s) => wheels(s, [-0.62, 0.62], 0.28, 0.09).box(-0.08, 0.6, 0, 1.3, 0.4, 0.26, ...W, [0.8, 0.7, -0.1]).box(0.36, 0.98, 0, 0.1, 0.14, 0.62, 0x1d1f22)
  const geo = {
    sedan: () => {
      const s = sculpt()
      s.box(0, 0.6, 0, 4.46, 0.74, 1.74, ...W, [0.96, 0.9, 0]).box(-0.36, 1.2, 0, 2.76, 0.48, 1.56, GLASS, 0, [0.5, 0.76, -0.25]).box(-0.61, 1.45, 0, 1.34, 0.05, 1.2, ...W)
      return lights(wheels(s, [-1.32, 1.32], 0.31, 1.76), -2.2, 2.2, 0.82, 0.82, 0.68)
    },
    pickup: () => {
      const s = sculpt()
      s.box(0, 0.76, 0, 5.14, 0.7, 1.86, ...W, [0.97, 0.95, 0]).box(-1.76, 1.12, 0, 1.56, 0.02, 1.62, 0x3a3d42).box(0.08, 1.42, 0, 2.14, 0.64, 1.64, GLASS, 0, [0.62, 0.82, -0.14]).box(-0.06, 1.76, 0, 1.3, 0.05, 1.32, ...W)
      return lights(wheels(s, [-1.56, 1.56], 0.38, 1.88), -2.58, 2.5, 0.9, 0.9, 0.86)
    },
    van: () => {
      const s = sculpt()
      s.box(0, 0.76, 0, 5.18, 0.94, 1.88, ...W, [0.98, 0.98, 0]).box(-0.28, 1.68, 0, 4.7, 0.9, 1.84, GLASS, 0, [0.82, 0.86, -0.4]).box(-0.6, 2.17, 0, 3.9, 0.1, 1.6, ...W)
      return lights(wheels(s, [-1.5, 1.5], 0.33, 1.9), -2.58, 2.54, 0.9, 1.06, 0.82)
    },
    songthaew: () => {
      const s = sculpt()
      s.box(-0.15, 0.7, 0, 4.72, 0.6, 1.76, ...W, [0.97, 0.96, 0]).box(0.6, 1.3, 0, 1.34, 0.58, 1.56, GLASS, 0, [0.5, 0.8, -0.18])
      s.box(-1.27, 1.12, 0, 2.3, 0.28, 1.5, 0x2b62a8).box(-1.27, 1.93, 0, 2.5, 0.22, 1.72, ...T2).box(-1.25, 2.07, 0, 2.7, 0.08, 1.76, ...T2).box(0.24, 1.86, 0, 0.72, 0.46, 1.7, ...T2, [0.3, 1, -0.2])
      both((d) => s.box(-2.42, 1.5, d * 0.83, 0.07, 0.9, 0.06, ...T2).box(-1.27, 1.5, d * 0.83, 0.07, 0.9, 0.06, ...T2))
      return lights(wheels(s, [-1.5, 1.42], 0.34, 1.76), -2.52, 2.18, 0.86, 0.84, 0.78)
    },
    tuktuk: () => {
      const s = sculpt()
      s.box(-0.02, 0.62, 0, 3.16, 0.56, 1.32, ...W, [0.98, 0.96, 0]).box(0.86, 1.2, 0, 1.2, 0.6, 1.2, GLASS, 0, [0.62, 0.84, -0.14])
      s.box(-0.68, 1.0, 0, 1.7, 0.2, 1.24, 0xb8342a).box(-0.15, 1.72, 0, 3.1, 0.18, 1.34, ...T2, [0.98, 0.7, 0]).box(-0.15, 1.62, 0, 3.0, 0.08, 1.36, 0xf4f1e6)
      both((d) => s.box(-1.52, 1.3, d * 0.6, 0.06, 0.7, 0.05, 0x3a6ea8).box(-0.6, 1.3, d * 0.6, 0.06, 0.7, 0.05, 0x3a6ea8))
      return lights(wheels(s, [-0.95, 0.98], 0.27, 1.32), -1.6, 1.58, 0.64, 0.72, 0.7)
    },
    truck: () => {
      const s = sculpt()
      s.box(2.24, 1.42, 0, 1.46, 1.76, 2.1, ...W, [0.86, 0.96, -0.1]).box(2.6, 1.74, 0, 0.74, 0.8, 2.12, GLASS, 0, [0.7, 0.96, -0.1]).box(-0.95, 1.75, 0, 4.6, 2.0, 2.2, ...T2).box(-0.4, 0.62, 0, 5.5, 0.2, 1.5, 0x202226)
      return lights(wheels(s, [-1.9, 2.2], 0.42, 2.06), -3.24, 2.98, 1.0, 0.68, 0.82)
    },
    bike: () => rider(bike(sculpt())),
    saleng: () => {
      const s = rider(bike(sculpt()))
      s.box(-0.1, 0.72, -0.72, 1.36, 0.6, 0.66, 0xc9ced3).box(-0.1, 1.1, -0.72, 1.1, 0.24, 0.5, ...T2).box(-0.2, 0.26, -1.14, 0.5, 0.5, 0.08, TYRE).box(-0.1, 1.88, -0.72, 1.76, 0.12, 1.0, ...T2, [0.98, 0.3, 0])
      return s.shift(0, 0, SALENG_SIDE)
    },
    longtail: () => {
      const s = sculpt()
      s.box(-0.3, 0.27, 0, 6.2, 0.46, 0.98, ...W, [1.02, 1.2, 0]).box(3.05, 0.66, 0, 1.1, 0.56, 0.34, ...W, [0.9, 0.7, 0.24]).box(-0.3, 0.505, 0, 5.6, 0.02, 0.98, 0x8f6540)
      s.box(-3.05, 0.95, 0, 0.6, 0.44, 0.36, 0x2f6f9f).bar([-3.3, 0.95, 0], [-6.1, 0.1, 0], 0.05, 0.04, 0x8b9197, 0, 4)
      s.as(PART.rider, NO_BARS, () => s.box(-2.2, 0.88, 0, 0.4, 0.62, 0.4, ...T2).box(-2.25, 1.3, 0, 0.22, 0.24, 0.2, 0x3a2a20))
      s.as(PART.hair, [0, 0, 0], () => s.box(0, 1.27, 0, 3.4, 0.14, 1.28, ...T2, [1, 0.5, 0]))
      s.as(PART.scarf, [0, 0, 0], () => s.box(0.42, 0.78, 0, 0.3, 0.6, 0.8, 0xd98a2a).box(-0.48, 0.78, 0, 0.3, 0.6, 0.4, 0x8a4a7f))
      return s.as(PART.bag, [0, 0, 0], () => s.box(0.5, 0.42, 0, 1.5, 0.4, 0.7, 0xc09a62))
    },
    sampan: () => {
      const s = sculpt()
      s.box(0, 0.2, 0, 3.7, 0.34, 0.66, 0x7a5434, 0, [1.12, 1.2, 0]).box(0, 0.375, 0, 3.4, 0.02, 0.62, 0x8f6540)
      s.as(PART.rider, NO_BARS, () => s.box(-1.42, 0.7, 0, 0.36, 0.56, 0.38, ...T2).box(-1.45, 1.2, 0, 0.5, 0.2, 0.5, 0xd9b877, 0, [0.3, 0.3, 0]))
      s.as(PART.hair, [0, 0, 0], () => s.box(0.35, 1.18, 0, 1.3, 0.22, 1.3, ...W, [0.2, 0.2, 0]))
      s.as(PART.scarf, [0, 0, 0], () => s.box(1.2, 0.7, 0, 0.36, 0.56, 0.38, 0xc86a8f).box(1.2, 1.2, 0, 0.5, 0.2, 0.5, 0xd9b877, 0, [0.3, 0.3, 0]))
      return s.as(PART.bag, [0, 0, 0], () => s.box(-0.35, 0.4, 0, 0.46, 0.24, 0.46, 0x6f9a3a).box(0.72, 0.4, 0, 0.5, 0.24, 0.5, 0xe8902a))
    },
    person: () => {
      const s = sculpt(0.384)
      both((d) => s.as(d < 0 ? PART.legL : PART.legR, [0, 0.88, d * 0.09], () => s.box(0, 0.46, d * 0.09, 0.15, 0.9, 0.14, ...T2)))
      s.box(0, 1.17, 0, 0.24, 0.62, 0.42, ...W, [0.9, 0.95, 0]).box(0.01, 1.62, 0, 0.19, 0.24, 0.17, SKIN).box(-0.02, 1.7, 0, 0.21, 0.13, 0.19, 0x1a1512)
      s.as(PART.scarf, [0, 0, 0], () => s.box(-0.02, 1.6, 0, 0.23, 0.34, 0.22, ...T2))
      return s.as(PART.skirt, [0, 0, 0], () => s.box(0, 0.72, 0, 0.34, 0.6, 0.38, ...T2, [0.6, 0.75, 0]))
    },
  }
  return Object.fromEntries(Object.entries(geo).map(([k, f]) => [k, () => f().geometry(0.7)]))
})()
// ---- dents: every crashed car has a row in a small table that the graphics card reads: where it was hit, how wide
// and how deep. The corners of its body are pushed in there. Written only when something is hit ----
const DENT_ROWS = 48,
  DENTS = 12
const dentTable = new T.DataTexture(new Float32Array(DENT_ROWS * DENTS * 2 * 4), DENTS * 2, DENT_ROWS, T.RGBAFormat, T.FloatType)
dentTable.minFilter = dentTable.magFilter = T.NearestFilter
dentTable.needsUpdate = true
const dentOwners = new Array(DENT_ROWS).fill(null)
// a row for this unit; the car that was hit longest ago gives up its own when all are taken
function dentRow(u) {
  if (u.dentRow >= 0) return u.dentRow
  let best = dentOwners.indexOf(null)
  if (best < 0) {
    best = 0
    for (let i = 1; i < DENT_ROWS; i++) if (!dentOwners[i].keepDents && (dentOwners[best].keepDents || dentOwners[i].dentAt < dentOwners[best].dentAt)) best = i
    clearDents(dentOwners[best])
  }
  dentOwners[best] = u
  u.dentRow = best
  u.dents = 0
  return best
}
function clearDents(u) {
  if (!(u.dentRow >= 0)) return
  dentOwners[u.dentRow] = null
  u.dentRow = -1
  u.dents = 0
  u.damage = 0
}
// a dent at (x, y, z) in model units, pushing along (dx, dy, dz), `r` wide and `deep` deep. A knock near an old dent makes
// that one deeper
function addDent(u, x, y, z, dx, dy, dz, r, deep) {
  const row = dentRow(u),
    a = dentTable.image.data
  u.dentAt = time
  let at = -1
  for (let i = 0; i < u.dents; i++) {
    const o = (row * DENTS * 2 + i * 2) * 4
    if (hypot(a[o] - x, a[o + 1] - y, a[o + 2] - z) < r * 0.45) at = i
  }
  const more = at >= 0
  if (!more) at = u.dents < DENTS ? u.dents++ : Math.floor(Math.random() * DENTS)
  const o = (row * DENTS * 2 + at * 2) * 4
  if (more) {
    const old = a[o + 7]
    a[o + 3] = min(0.36, max(a[o + 3], r) + 0.015)
    a[o + 7] = min(0.17, hypot(old, deep) + 0.004)
  } else {
    a.set([x, y, z, r], o)
    a.set([dx, dy, dz, deep], o + 4)
  }
  dentTable.needsUpdate = true
}
// how far the metal under your feet has been trodden in, in units of the board (the shader below does the same sum)
function troddenAt(u, x, z) {
  if (!(u.dentRow >= 0)) return 0
  const a = dentTable.image.data,
    k = 1 / u.kind.scale
  let deep = 0
  for (let i = 0; i < u.dents; i++) {
    const o = (u.dentRow * DENTS * 2 + i * 2) * 4
    if (a[o + 5] > -0.9) continue // (only those from above)
    const f = min(1, hypot(a[o] - x * k, a[o + 2] - z * k) / a[o + 3])
    deep += a[o + 7] * (1 - f * f * (3 - 2 * f))
  }
  return deep * u.kind.scale
}
// ---- the one material of everything that moves ----
const LAMP = { brake: 1, left: 2, right: 4, back: 8, dusk: 16, dead: 32, nobody: 64 }
const movingVertex = `
  attribute vec4 aHub;
  #ifdef USE_INSTANCING
    attribute vec4 iA, iB;
  #else
    uniform vec4 iA, iB;
    uniform vec3 uPaint;
  #endif
  uniform highp sampler2D uDents;
  float hash3(vec3 p) { return fract(sin(dot(floor(p * 90.0 + 0.5), vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
  void swing(inout vec2 p, float a) { float c = cos(a), s = sin(a); p = vec2(p.x * c - p.y * s, p.x * s + p.y * c); }
  // round the steering axis of a motorcycle, which leans back
  void fork(inout vec3 p, float a) { swing(p.xy, -0.3168); swing(p.xz, -a); swing(p.xy, 0.3168); }`
const movingShape = `
  vec3 objectNormal = normal;
  vec3 P = position;
  int part = int(aHub.w), bits = int(iB.x + 0.5);
  float hurt = 0.0;
  // (iB.y: the dents of a vehicle; below zero, the blow somebody strikes, see below)
  float bent = max(iB.y, 0.0), code = floor(bent / 16.0 + 0.001);
  int hurts = int(bent - code * 16.0 + 0.5);
  // a punch with the right (1) or the left fist (2), a kick (3): how far drawn back, how far out, and the other arm up;
  // climbing (4): how high the arms are raised
  int blow = int(max(-iB.y, 0.0));
  // in the water: the crawl (5), treading water (6); on a ladder (7); in a boat: at the tiller (8), with a paddle (9)
  // with a fishing pole in the right hand (at: how high it is held), and the left one hanging (10), holding the bait (11),
  // or on the pole as well (12). (fishing.js works with the same angles)
  bool grip = blow == 4;
  int wade = blow > 4 ? blow - 4 : 0;
  if (grip || wade > 0) blow = 0;
  float at = fract(max(-iB.y, 0.0)),
    back = blow == 0 ? 0.0 : smoothstep(0.0, 0.2, at) - smoothstep(0.26, 0.4, at),
    out_ = blow == 0 ? 0.0 : smoothstep(0.26, 0.4, at) - smoothstep(0.56, 0.98, at),
    guard = blow == 0 ? 0.0 : smoothstep(0.0, 0.2, at) - smoothstep(0.7, 0.98, at);
  if (part == 1 || part == 2 || part == 19 || part == 20) {
    vec3 q = position - aHub.xyz;
    swing(q.xy, iA.x);
    swing(objectNormal.xy, iA.x);
    if (part == 2) { swing(q.xz, -iA.y); swing(objectNormal.xz, -iA.y); }
    if (part == 19) { fork(q, iA.y); fork(objectNormal, iA.y); }
    P = aHub.xyz + q;
    // (a paddle that nobody holds this way: another one lies in the boat)
    if (part == 1 && iB.w < -1.5) P = vec3(0.0);
    if (part > 2) {
      // a motorcycle leans with its wheels
      swing(P.yz, iA.w);
      swing(objectNormal.yz, iA.w);
      P.y += 0.024 * smoothstep(1.0, 1.38, abs(iA.w));
    }
  } else {
    // bent metal: pushed in most where it was hit, and crumpled
    for (int i = 0; i < hurts; i++) {
      vec4 a = texelFetch(uDents, ivec2(i * 2, int(code)), 0), b = texelFetch(uDents, ivec2(i * 2 + 1, int(code)), 0);
      float w = 1.0 - smoothstep(0.0, a.w, distance(position, a.xyz));
      if (w <= 0.0) continue;
      float n = hash3(position + float(i) * 0.01);
      P += b.xyz * b.w * w * (0.62 + 0.76 * n);
      P.y -= b.w * w * (n - 0.35) * 0.45;
      hurt += b.w * w * 9.0;
    }
    if (part == 13 || (part == 5 && aHub.y > 0.0)) {
      vec3 q = P - aHub.xyz;
      fork(q, iA.y);
      fork(objectNormal, iA.y);
      P = aHub.xyz + q;
    } else if (part == 8 && iB.w > -0.5) {
      // whoever rides it (in metres from the steering head): the hands go where the bars go ...
      vec3 q = (P - aHub.xyz) / 0.24, r = q;
      fork(r, iA.y);
      r = mix(q, r, smoothstep(-0.38, -0.16, q.x) * step(0.05, q.y));
      // ... the back bends less than the machine, the head stays nearly level, and the knee inside the bend comes out
      if (q.y > 0.5) {
        vec2 n = vec2(r.y - 0.52, r.z);
        swing(n, -iA.w * 0.4);
        swing(objectNormal.yz, -iA.w * 0.4);
        r.yz = vec2(0.52 + n.x, n.y);
      }
      float high = smoothstep(0.0, 0.75, q.y);
      vec2 b = vec2(r.y + 0.05, r.z);
      swing(b, -iA.w * 0.28 * high);
      swing(objectNormal.yz, -iA.w * 0.28 * high);
      r.yz = vec2(b.x - 0.05, b.y);
      if (q.z * iA.w > 0.0) r.z += sign(q.z) * 0.17 * smoothstep(0.22, 0.7, abs(iA.w)) * smoothstep(-0.5, -0.24, q.x) * smoothstep(-0.5, -0.15, q.y) * (1.0 - smoothstep(-0.05, 0.1, q.y));
      // waiting at the lights: the left foot is on the ground
      if (iB.w > 0.0 && q.z < -0.02 && q.y < 0.04) {
        float shin = clamp((-0.12 - q.y) / 0.42, 0.0, 1.0);
        r += iB.w * mix(vec3(-0.06, -0.14, -0.12) * smoothstep(-0.62, -0.26, q.x), vec3(-0.07, -0.25, -0.16), shin);
      }
      P = aHub.xyz + r * 0.24;
    } else if (part == 21 && (iB.w > -0.5 || iB.w < -1.5)) P = vec3(0.0);
    else if (part == 7 && abs(iB.w) > 0.001) {
      vec3 q = P - aHub.xyz;
      swing(q.xz, iB.w);
      swing(objectNormal.xz, iB.w);
      P = aHub.xyz + q;
    } else if (part == 8 && iB.w < -0.5) P = vec3(0.0);
    else if (part >= 9 && part <= 12) {
      // legs and arms of someone walking: the knee and the elbow bend as they come forward
      // (iB.w: sitting down)
      float side = part == 9 || part == 12 ? 1.0 : -1.0, a = iA.x * side, lift = iA.y * side, stride = dot(iA.xy, iA.xy);
      bool leg = part < 11;
      vec3 q = P - aHub.xyz;
      float half_ = leg ? -0.17 : -0.105,
        bend = leg ? -max(0.0, lift) * 1.35 - 0.05 - iB.w * 1.45 : 0.16 + stride * 1.5 + iB.w * 0.3;
      a = a * (leg ? 1.0 : 0.8) + iB.w * (leg ? 1.5 : 0.85);
      if (grip && !leg) { a = at * 3.1416; bend = 0.3; }
      float spread = 0.0;
      if (wade > 0) {
        float w = at * 6.2832;
        if (wade == 1) {
          // face down: one arm after the other goes round, the legs beat
          float f = fract(at + (part == 12 ? 0.5 : 0.0)), kick = sin(w * 3.0) * side;
          a = leg ? 0.2 * kick : 3.1416 * (1.0 - 2.0 * f);
          bend = leg ? -0.14 - 0.12 * kick : f > 0.5 ? 1.25 * sin((f - 0.5) * 6.2832) : 0.2;
          if (!leg) spread = 0.12;
        } else if (wade == 2) {
          // the hands go to and fro under the surface, the feet pedal
          a = leg ? 0.5 + 0.42 * sin(w) * side : 0.95 + 0.2 * sin(w * 2.0);
          bend = leg ? -0.95 + 0.4 * cos(w) * side : 0.55;
          spread = leg ? 0.12 : 0.62 + 0.38 * cos(w * 2.0);
        } else if (wade == 3) {
          a = leg ? 0.8 + 0.42 * sin(w) * side : 2.3 - 0.4 * sin(w) * side;
          bend = leg ? -1.35 - 0.4 * sin(w) * side : 0.55;
        } else if (!leg && wade == 4) {
          // at the tiller of a long-tail: the right hand on it, the left one on the knee
          a = part == 12 ? 1.12 : 0.62;
          bend = part == 12 ? 0.42 : 0.6;
          spread = part == 12 ? 0.26 + (at - 0.5) * 1.1 : -0.06;
        } else if (!leg && wade == 5) {
          // both hands on the paddle, which dips in at the right
          a = (part == 12 ? 0.72 : 1.25) + 0.42 * sin(w);
          bend = part == 12 ? 0.45 : 0.75;
          spread = part == 12 ? 0.25 : -0.5;
        } else if (!leg) {
          float f = at * at * at * at;
          a = part == 12 ? 0.02 + 0.85 * f : wade == 6 ? 0.06 : wade == 7 ? 0.32 : 0.12 + 0.7 * f;
          bend = part == 12 ? 0.84 + 1.72 * at : wade == 6 ? 0.25 : wade == 7 ? 1.25 : 0.95 + 1.5 * at;
          spread = part == 12 ? -0.3 : wade == 6 ? 0.04 : wade == 7 ? -0.2 : -0.62;
        }
      }
      if (blow > 0) {
        // the limb that strikes: drawn back, out, and home again; the others keep the balance
        float on = min(1.0, back + out_);
        if (blow == 3 ? part == 10 : part == (blow == 1 ? 12 : 11)) {
          a = mix(a, blow == 3 ? 1.5 * out_ - 0.75 * back : 1.55 * out_ - 0.8 * back, on);
          bend = mix(bend, blow == 3 ? -1.75 * back : 2.0 * back, on);
        } else if (leg) {
          if (blow == 3) { a = mix(a, -0.12, on); bend = mix(bend, -0.16, on); }
        } else {
          a = mix(a, blow == 3 ? (part == 11 ? 0.95 : -0.75) : 0.8, guard);
          bend = mix(bend, blow == 3 ? 1.0 : 2.05, guard);
        }
      }
      if (q.y < half_) {
        q.y -= half_;
        swing(q.xy, bend);
        swing(objectNormal.xy, bend);
        q.y += half_;
      }
      swing(q.xy, a);
      swing(objectNormal.xy, a);
      if (spread != 0.0) {
        float o = part == 10 || part == 12 ? -spread : spread;
        swing(q.yz, o);
        swing(objectNormal.yz, o);
      }
      // (the arms of a paddler who is not there)
      P = iB.w < -0.5 ? vec3(0.0) : aHub.xyz + q;
    }
    // a bag, a cap: only on those who have one
    if (part > 13 && part < 19 && (bits & (1 << (part - 14))) == 0) P = vec3(0.0);
    if (blow > 0 && part != 9 && part != 10) {
      // the shoulders turn into it
      float turn = (blow == 1 ? -0.62 : blow == 2 ? 0.62 : 0.3) * (out_ - 0.45 * back);
      swing(P.xz, turn);
      swing(objectNormal.xz, turn);
    }
    if (part < 9 || part > 12) {
      swing(P.xy, iA.z);
      swing(objectNormal.xy, iA.z);
      swing(P.yz, iA.w);
      swing(objectNormal.yz, iA.w);
      // (one that lies on its side lies on its bars and its pegs)
      P.y += 0.024 * smoothstep(1.0, 1.38, abs(iA.w));
    }
  }
`
const movingPaint = `
  vShine = fract(aHub.w) * 2.04;
  #ifdef STREET
    vMade = float((int(aCol.a * 255.0 + 0.5) & 63) >> 2);
    vNobody = (bits & 64) != 0 ? 1.0 : 0.0;
    {
      // where the eye is, as the vehicle itself has it, and where its front seats are: for the look through its windows
      #ifdef USE_INSTANCING
        mat4 here = modelMatrix * instanceMatrix;
      #else
        mat4 here = modelMatrix;
      #endif
      vEye = (cameraPosition - here[3].xyz) * mat3(here) / dot(here[0].xyz, here[0].xyz);
      vCab = part == 7 ? aHub.xyz + vec3(-0.12, 0.108, -0.0288) : aHub.xyz;
    }
  #endif
  vAt = position;
  vHurt = hurt;
  vGlow = vec3(0.0);
  // colours: the paint, or the second colour, times the face's own
  vec3 second = vec3(floor(iB.z / 65536.0), mod(floor(iB.z / 256.0), 256.0), mod(iB.z, 256.0)) / 255.0;
  #ifdef USE_INSTANCING
    vec3 paint = instanceColor;
  #else
    vec3 paint = uPaint;
  #endif
  vTint = aCol.rgb * aCol.rgb * (aCol.a > 0.75 ? paint : aCol.a > 0.25 ? second * second : vec3(1.0));
  // bare legs under a skirt
  if ((part == 9 || part == 10) && (bits & 8) != 0 && aCol.a > 0.25 && position.y < 0.19) vTint = vec3(0.5, 0.26, 0.15);
  if (part >= 3 && part <= 6) {
    int lamps = bits;
    bool whole = vHurt < 0.35 && (lamps & 32) == 0;
    bool dusk_ = (lamps & 16) != 0;
    if (!whole) vTint *= 0.25;
    // (dark ones are the windows of a train)
    else if (part == 5) vGlow = !dusk_ ? vec3(0.0) : aCol.r < 0.4 ? vec3(0.66, 0.54, 0.33) : vec3(1.5, 1.42, 1.2);
    else if (part == 6) vGlow = (lamps & 8) != 0 ? vec3(1.0) : vec3(0.0);
    else if ((lamps & (part == 3 ? 2 : 4)) != 0) vGlow = vec3(2.2, 0.75, 0.05);
    else if ((lamps & 1) != 0) vGlow = vec3(2.2, 0.08, 0.04);
    else if (dusk_) vGlow = vec3(0.6, 0.02, 0.01);
  }`
// how paint, glass, metal and rubber take the light (for the driver, see optics.js)
const SEEN_IN = `
  #ifdef STREET
    varying vec3 vEye, vCab;
    varying float vMade, vNobody;
  #endif
`
const MADE_OF = `
        #ifdef STREET
        vec3 behind = vec3(0.0);
        {
          int made = int(vMade + 0.5);
          vec3 at = vAt / 0.24; // (in metres)
          // little light comes in from below, and the road's dust sticks to what is low
          cave = 0.35 + 0.65 * smoothstep(0.05, 0.6, at.y);
          float dust = 0.35 * (1.0 - smoothstep(0.2, 0.62, at.y));
          // (which way this face looks, and on what plank of a boat it lies)
          vec3 faces = abs(cross(dFdx(vAt), dFdy(vAt)));
          vec2 board = vec2(at.x, (faces.y > max(faces.x, faces.z) ? at.z : at.y) / 0.15);
          vec4 close = texture(uStuff, made == ${MATTER.wood} ? vec3(board.y * 0.12 + floor(board.y) * 0.37, board.x * 0.35 + floor(board.y) * 0.61, ${STUFF.bark}.0) : vec3((vAt.xy + vAt.z * vec2(0.7, 0.3)) * 5.0, ${STUFF.concrete}.0));
          gloss = 0.24;
          if (made == ${MATTER.paint}) {
            gloss = 0.985;
            sheen = 0.045;
          } else if (made == ${MATTER.glass}) {
            // The panes are tinted, as nearly all are in this sun: one sees the light of the windows on the far side through
            // them, and before it the backs of the seats and whoever drives
            dust = 0.0;
            gloss = 0.99;
            sheen = 0.05;
            diffuseColor.rgb = vec3(0.004);
            if (vCab.z > 0.0) {
              vec3 seat = vCab / 0.24, way = normalize(vAt - vEye), lo = vec3(min(seat.x - 1.8, at.x - 0.5), seat.y - 0.35, -seat.z), hi = vec3(seat.x + 0.95, seat.y + 0.46, seat.z);
              way = mix(way, sign(way) * 1e-4, step(abs(way), vec3(1e-4)));
              vec3 ends = max((lo - at) / way, (hi - at) / way);
              float t = min(ends.x, min(ends.y, ends.z));
              vec3 e = at + way * t;
              bool open = ends.y > t && e.y > seat.y + 0.03 && e.y < seat.y + 0.4 && (ends.x <= t || (abs(e.x - seat.x + 0.45) > 0.06 && e.x > seat.x - 1.45 && e.x < seat.x + 0.62));
              vec3 look = normalize(-vViewPosition) * mat3(viewMatrix), inner = uSkyInk * 0.1;
              behind = open ? mirrorAt(cameraPosition - vViewPosition * mat3(viewMatrix), look, 0.12) * 0.34 : inner * 0.12;
              for (int i = 0; i < 2; i++) {
                // (the backs of the seats, one row behind the other)
                float to = (seat.x - 0.26 - float(i) * 0.92 - at.x) / way.x;
                vec3 h = at + way * to;
                if (to > 0.0 && to < t) {
                  float off = abs(abs(h.z) - 0.36);
                  float back = length(max(vec2(off, h.y - seat.y + 0.4) - vec2(0.15, 0.4), 0.0)), rest = length(max(vec2(off, abs(h.y - seat.y - 0.2)) - vec2(0.07, 0.03), 0.0));
                  if (back < 0.1 || rest < 0.055) {
                    behind = inner * 0.3;
                    t = to;
                  }
                }
              }
              if (vNobody < 0.5) {
                vec3 o = at - vec3(seat.x - 0.06, seat.y + 0.17, 0.36);
                float b = dot(o, way), c = dot(o, o) - 0.0121, q = b * b - c;
                if (q > 0.0 && -b - sqrt(q) > 0.0 && -b - sqrt(q) < t) {
                  vec3 n = (o - way * (b + sqrt(q))) / 0.11;
                  behind = inner * (n.y > 0.25 - n.x * 0.5 ? vec3(0.05, 0.04, 0.035) : vec3(0.75, 0.44, 0.3)) * (0.6 + 0.4 * n.y + 0.5 * max(n.x, 0.0));
                }
                o = (at - vec3(seat.x - 0.1, seat.y - 0.16, 0.36)) / vec3(0.15, 0.24, 0.23);
                vec3 w = way / vec3(0.15, 0.24, 0.23);
                float a = dot(w, w);
                b = dot(o, w);
                q = b * b - a * (dot(o, o) - 1.0);
                if (q > 0.0 && (-b - sqrt(q)) / a > 0.0 && (-b - sqrt(q)) / a < t) behind = inner * vec3(0.5, 0.55, 0.62);
              }
              behind *= 0.45;
            }
          } else if (made == ${MATTER.chrome}) {
            diffuseColor.rgb *= 0.35;
            gloss = 0.94;
            sheen = 0.62;
          } else if (made == ${MATTER.alloy}) {
            diffuseColor.rgb *= 0.6;
            gloss = 0.74;
            sheen = 0.3;
          } else if (made == ${MATTER.lamp}) {
            // a clear cover, behind it a bright bowl with ribs
            dust = 0.0;
            diffuseColor.rgb *= 0.74 + 0.26 * smoothstep(0.1, 0.7, abs(fract(at.z * 16.0 + at.y * 3.0) - 0.5) * 2.0);
            gloss = 0.99;
            sheen = 0.1;
          } else if (made == ${MATTER.tail}) {
            dust = 0.0;
            diffuseColor.rgb *= 0.8 + 0.6 * abs(fract(at.y * 18.0) - 0.5) * 2.0;
            behind = diffuseColor.rgb * uSkyInk * 0.18;
            gloss = 0.985;
            sheen = 0.05;
          } else if (made == ${MATTER.black}) {
            gloss = 0.94;
            sheen = 0.04;
          } else if (made == ${MATTER.rubber}) {
            gloss = 0.4;
            cave = 0.75;
            dust *= 0.6;
          } else if (made == ${MATTER.wood}) {
            // planks with the grain along them, dark joints between, damp and green where the water licks
            float wide = fwidth(at.y) + fwidth(at.z), joint = min(fract(board.y), 1.0 - fract(board.y)) * 0.15, damp = 1.0 - smoothstep(0.001, 0.0055, vHigh - ${LEVEL.toFixed(4)});
            dust = 0.0;
            diffuseColor.rgb *= (0.5 + 1.0 * close.z) * (0.88 + 0.24 * fract(floor(board.y) * 0.618)) * mix(1.0, smoothstep(0.0, 0.012 + wide, joint), 0.55 * (1.0 - smoothstep(0.03, 0.08, wide)));
            diffuseColor.rgb *= mix(vec3(1.0), vec3(0.42, 0.46, 0.34), damp);
            gloss = mix(0.38, 0.86, damp);
            cave = 0.8;
          }
          gloss = mix(gloss, 0.2, max(bare, dust * 0.8));
          sheen *= 1.0 - 0.7 * bare;
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.27, 0.225, 0.165), dust * clamp(0.75 + (close.z - 0.52) * 2.4, 0.3, 1.0));
        }
        #endif`
function movingMaterial(o = {}) {
  const m = new T.MeshLambertMaterial({ side: T.DoubleSide, ...o })
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { uMurky: murky, uDents: { value: dentTable }, uTop: skyTint.top, uHaze: skyTint.haze, uFloorTint: skyTint.ground, uSunAt: skyTint.sun, uDay: skyTint.day, ...m.userData.uniforms })
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\n  attribute vec4 aCol;\n  varying vec3 vTint, vGlow;\n  varying float vShine, vHurt, vHigh;\n  varying vec3 vAt;\n' + SEEN_IN + DRY + movingVertex)
      .replace('#include <beginnormal_vertex>', movingShape + movingPaint)
      .replace('#include <begin_vertex>', `vec3 transformed = P;
        #ifdef USE_INSTANCING
          vHigh = dry((instanceMatrix * vec4(P, 1.0)).xyz);
        #else
          vHigh = dry((modelMatrix * vec4(P, 1.0)).xyz);
        #endif`)
      .replace('#include <color_vertex>', '')
    sh.fragmentShader = sh.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform vec3 uTop, uHaze, uFloorTint, uSunAt; uniform float uDay;
        varying vec3 vTint, vGlow, vAt; varying float vShine, vHurt, vHigh;${SUNK}${SEEN_IN}`,
      )
      .replace('#include <color_fragment>', `
        diffuseColor.rgb = vTint;
        // where the metal is bent the paint is scratched off
        float bare = smoothstep(0.25, 0.9, vHurt * (0.55 + 0.75 * fract(sin(dot(floor(vAt * 130.0), vec3(12.99, 78.23, 37.72))) * 4375.85)));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.16, 0.155, 0.15), bare * 0.7);
        // what is under water is lost in it (water.js)
        float drowned = sunk(vHigh);
        ${MADE_OF}
        diffuseColor.rgb = mix(diffuseColor.rgb, ${MURK}, drowned);${WET('(cameraPosition - vViewPosition * mat3(viewMatrix))', 'drowned')}`)
      .replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>
        // bent metal shows its creases
        if (vHurt > 0.02) {
          vec3 crease = normalize(cross(dFdx(vViewPosition), dFdy(vViewPosition)));
          normal = normalize(mix(normal, crease, min(1.0, vHurt * 2.5)));
        }
        if (drowned > 0.0) normal = normalize(mix(normal, (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz, drowned));`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vGlow;\n#ifdef STREET\ntotalEmissiveRadiance += behind * (1.0 - drowned);\n#endif')
      .replace('#include <opaque_fragment>', `
        #ifndef STREET
        if (vShine > 0.02 && drowned < 0.5) {
          // the sky, the haze over the horizon and the road, mirrored in paint and glass
          vec3 eye = normalize(vViewPosition), up = (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz, ray = reflect(-eye, normal);
          float h = dot(ray, up), edge = 1.0 - max(dot(eye, normal), 0.0);
          vec3 env = mix(uFloorTint, mix(uHaze, uTop, sqrt(clamp(h * 1.3, 0.0, 1.0))), smoothstep(-0.12, 0.08, h));
          float f = vShine * (0.09 + 0.6 * edge * edge * edge * edge) * (1.0 - bare * 0.8);
          outgoingLight = mix(outgoingLight, env, f);
          outgoingLight += uDay * vShine * pow(max(dot(ray, (viewMatrix * vec4(uSunAt, 0.0)).xyz), 0.0), 90.0) * 0.9 * (1.0 - bare);
        }
        #endif
        #include <opaque_fragment>`)
  }
  m.customProgramCacheKey = () => 'moving'
  return m
}
const moving = movingMaterial()
// the same movements in the shadow
const movingShadow = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, side: T.DoubleSide })
movingShadow.onBeforeCompile = (sh) => {
  sh.uniforms.uDents = { value: dentTable }
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>' + movingVertex).replace('#include <begin_vertex>', movingShape + '\n  vec3 transformed = P;')
}
movingShadow.customProgramCacheKey = () => 'moving-shadow'
