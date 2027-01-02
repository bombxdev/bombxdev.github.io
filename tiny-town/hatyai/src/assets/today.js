// ---- what Hat Yai looks like since the rebuilding of 2024 to 2026: the clock tower in its coat of cut steel, the fountain
// with pools to sit by, the gate of Chinatown, the houses that are new. After published pictures that were only looked at
// (README). In metres like all of PLACES: x to the right as you face them, y up, z out to the front ----
Object.assign(AHEAD, { bed: 0, grove: 0, nora: 0, eat: 0, slab: 0, festoon: 0, dohome: 0 })
Object.assign(PLACES, (() => {
  // a piece of a ring, flat or sloping: from radius r0 (height y0) to r1 (y1), from angle a to b; down to h on both sides
  const arc = (q, r0, r1, y0, y1, a, b, n, color, h = 0, ends = true) => {
    const p = (r, y, t) => [r * cos(t), y, r * sin(t)]
    for (let i = 0; i < n; i++) {
      const [t, u] = [mix(a, b, i / n), mix(a, b, (i + 1) / n)],
        c = typeof color === 'function' ? color(i) : color
      q.quad(p(r1, y1, u), p(r1, y1, t), p(r0, y0, t), p(r0, y0, u), c)
      if (y1 > h) q.quad(p(r1, h, u), p(r1, h, t), p(r1, y1, t), p(r1, y1, u), c)
      if (y0 > h) q.quad(p(r0, h, t), p(r0, h, u), p(r0, y0, u), p(r0, y0, t), c)
    }
    if (!ends || b - a > 6.2) return
    const c = typeof color === 'function' ? color(0) : color
    q.quad(p(r0, h, a), p(r0, y0, a), p(r1, y1, a), p(r1, h, a), c)
    q.quad(p(r1, h, b), p(r1, y1, b), p(r0, y0, b), p(r0, h, b), c)
  }
  // a flat sheet at z with holes in it, seen from the front
  const cut = (q, outline, holes, z, color) => {
    const v = (list) => list.map(([x, y]) => new T.Vector2(x, y)),
      all = outline.concat(...holes)
    for (const [a, b, c] of T.ShapeUtils.triangulateShape(v(outline), holes.map(v))) {
      const [p, r, s] = [all[a], all[b], all[c]],
        left = (r[0] - p[0]) * (s[1] - p[1]) - (r[1] - p[1]) * (s[0] - p[0]) > 0
      q.tri([...p, z], [...(left ? r : s), z], [...(left ? s : r), z], color)
    }
  }
  // flowers, leaves, rounds, moons, waves and drops, as they are cut out of the steel of the clock tower
  const turnBy = (pts, x, y, r, t) => pts.map(([u, v]) => [x + r * (u * cos(t) - v * sin(t)), y + r * (u * sin(t) + v * cos(t))]),
    around = (n, f) => Array.from({ length: n }, (_, i) => f((i / n) * 2 * PI, i)),
    // (made when they are first asked for: sin, cos and PI come with scene.js)
    figures = () => [
      around(10, (t, i) => [(i % 2 ? 0.5 : 1) * cos(t), (i % 2 ? 0.5 : 1) * sin(t)]), // a flower
      around(8, (t) => [cos(t), 0.42 * sin(t) * (1 - 0.3 * cos(t))]), // a leaf
      around(8, (t) => [cos(t), sin(t)]),
      [...Array.from({ length: 6 }, (_, i) => [cos((i / 5) * PI), sin((i / 5) * PI)])], // half a round
      [...Array.from({ length: 6 }, (_, i) => [cos(-0.5 + (i / 5) * 4.1), sin(-0.5 + (i / 5) * 4.1)]), ...Array.from({ length: 5 }, (_, i) => [0.2 + 0.72 * cos(3.3 - (i / 4) * 3.4), 0.12 + 0.72 * sin(3.3 - (i / 4) * 3.4)])], // a moon
      [...Array.from({ length: 6 }, (_, i) => [-1 + i * 0.4, 0.16 + 0.34 * sin(i * 1.25)]), ...Array.from({ length: 6 }, (_, i) => [1 - i * 0.4, -0.16 + 0.34 * sin((5 - i) * 1.25)])], // a wave
      [[0, 1], [-0.45, 0.1], [-0.5, -0.4], [0, -0.85], [0.5, -0.4], [0.45, 0.1]], // a drop
      [[-0.9, -0.5], [0.9, -0.5], [0, 0.95]],
    ]
  // as many of them as fit under an arch of half width w from y0 up to its crown at y1
  let FIGURES
  const pattern = (seed, w, y0, y1, most) => {
    FIGURES ||= figures()
    const out = [],
      used = [],
      ya = y1 - w
    for (let i = 0; i < 620 && out.length < most; i++) {
      const r = mix(0.46, 0.13, min(1, i / 420)),
        x = (dice(seed, i, 1) * 2 - 1) * (w - r - 0.1),
        y = mix(y0 + r + 0.1, y1 - r - 0.1, dice(seed, i, 2))
      if (y > ya && hypot(x, y - ya) > w - r - 0.1) continue
      if (used.some(([a, b, c]) => hypot(a - x, b - y) < (c + r) * 0.98 + 0.03)) continue
      used.push([x, y, r])
      out.push(turnBy(FIGURES[Math.floor(dice(seed, i, 3) * FIGURES.length)], x, y, r, dice(seed, i, 4) * 2 * PI))
    }
    return out
  }
  // what carries a Chinese roof: blocks that reach out farther the higher they are
  const bracket = (q, x, y0, y1, w, d, light, dark) => {
    for (let i = 0; i < 4; i++) {
      const h = (y1 - y0) / 4,
        k = 0.42 + i * 0.19
      q.box(x, y0 + (i + 0.5) * h, 0, w * k, h * 0.86, d * k, i % 2 ? light : dark)
    }
  }
  // a tree at (x, z), r: how wide its crown is, half of it, in metres
  const grow = (b, spot, level, x, z, r, n, up = 0) => {
    const y = level(x, z) + up,
      h = r * (1.25 + 0.5 * dice(n, 1, 150)) + 1.2,
      t = min(0.9, 0.14 * r + 0.12),
      [u, w] = spot(x, z),
      one = (list, k) => list[Math.floor(dice(n, k, 150) * list.length)]
    b(x, y + h * 0.48, z, t, h, t, 0x7f6047, trunk)
    b(x, y + h, z, r * 1.94, r * 2.1, r * 1.91, one([0x347351, 0x448742, 0x649632, 0x3a7a48], 2), leaf, 0, dice(n, 3, 150) * 6)
    b(x + 0.29 * r, y + h + 0.5 * r, z - 0.28 * r, r * 1.35, r * 1.5, r * 1.37, one([0x8bb840, 0x6aab43, 0x7fa83c], 4), leaf, 0, dice(n, 5, 150) * 6)
    stakes.push({ x: u, z: w, r: t / 2 / MPU, y: hillAt(u, w), h: (h * 0.9) / MPU })
    lots.push([u, w, (r * 0.76) / MPU])
  }
  return {
    // หอนาฬิกาหาดใหญ่ since October 2026: the old cream tower stands inside a cage of brown steel, four tall arched sheets
    // with flowers and leaves cut out of them; white dials above, and arches of steel tube over those
    clocktower(g, ink, b, s, { hull, lit, hold }) {
      const BROWN = 0x6a4434,
        DARK = 0x3a2a26,
        STONE = 0x24262a,
        GOLD = 0xd9a93c
      hull.skin([[0, 3.6], [0.1, 3.6], [0.36, 2.95]].map(([y, r]) => [[-r, y, r], [r, y, r], [r, y, -r], [-r, y, -r]]), STONE)
      // the old tower, lit in the evening
      block(lit, -0.8, 0.8, 0.36, 12.5, -0.8, 0.8, 0xf0dcae)
      for (const y of [3.2, 6.1, 9, 12.3]) block(lit, -0.92, 0.92, y, y + 0.2, -0.92, 0.92, GOLD)
      for (const p of [-1, 1]) for (const q of [-1, 1]) block(hull, p * 2.17 - 0.13, p * 2.17 + 0.13, 0.3, 16.2, q * 2.17 - 0.13, q * 2.17 + 0.13, DARK)
      const arch = [[-1.3, 0.5], [1.3, 0.5], ...Array.from({ length: 9 }, (_, i) => [1.3 * cos((i / 8) * PI), 11.8 + 1.3 * sin((i / 8) * PI)])],
        tube = (q, r, y0, z, k) => q.limb([[-r, y0, z, k], ...Array.from({ length: 9 }, (_, i) => [-r * cos((i / 8) * PI), 17.55 + r * sin((i / 8) * PI), z, k]), [r, y0, z, k]], DARK, 4)
      for (let k = 0; k < 4; k++) {
        for (const q of [g, hull, lit, ink]) q.at(0, 0, 0, 1, (k * PI) / 2)
        cut(hull, arch, pattern(k + 3, 1.3, 0.5, 13.1, 62), 1.78, BROWN)
        hull.limb([...arch, arch[0]].map(([x, y]) => [x, y, 1.78, 0.075]), DARK, 4)
        // the tubes on both sides of it, joined high over the dial
        tube(hull, 1.5, 0.4, 1.84, 0.1)
        tube(hull, 1.12, 15.7, 1.84, 0.075)
        for (const y of [2.6, 5.2, 7.8, 10.4, 13.2, 15.9]) for (const p of [-1, 1]) block(hull, p * 1.5, p * 2.17, y, y + 0.16, 1.72, 1.9, DARK)
        for (const y of [13.35, 15.95, 17.2]) block(hull, -1.5, 1.5, y, y + 0.15, 1.74, 1.9, DARK)
        // the dial
        lit.plate(0, 14.62, 1.9, 1.08, 0.1, 0xf7f6f0, 24)
        const rim = around(25, (t) => [1.11 * cos(t), 14.62 + 1.11 * sin(t), 1.96, 0.06])
        hull.limb([...rim, rim[0]], DARK, 4)
        for (let i = 1; i < 13; i++) {
          const t = (i / 12) * 2 * PI
          ink.words('heavy', String(i), 0.8 * sin(t), 14.62 + 0.8 * cos(t) - 0.115, 2.03, 0.23, 0x1f2124, { deep: 0, coarse: 6 })
          beam(g, [0.98 * sin(t), 14.62 + 0.98 * cos(t)], [1.04 * sin(t), 14.62 + 1.04 * cos(t)], 2.01, 0.05, 0.02, 0x1f2124)
        }
        beam(hull, [-0.1, 14.52], [0.42, 14.98], 2.05, 0.1, 0.03, 0x17191b)
        beam(hull, [0.05, 14.5], [-0.3, 15.42], 2.07, 0.07, 0.03, 0x17191b)
      }
      for (const q of [g, hull, lit, ink]) q.at()
      // what drives it, and its bell
      block(hull, -0.55, 0.55, 13.6, 14.5, -0.55, 0.55, 0x4a4d50)
      hull.turned([[15.1, 0.5], [15.2, 0.46], [15.6, 0.32], [15.95, 0.24], [16.1, 0.05]].map(([y, r]) => [y, r, r]), 0xc79a3a, 10)
      hold(-3, 3, -3, 3, 6)
    },
    // the market tent between the clock tower and the Plaza: two long white vaults side by side over rows of stalls; on the
    // side of the street a strip of sheet metal and a low cream wall with red benches before it, small tents at both ends
    marquee(g, ink, b, { wide: W, deep: D }, { hull, lit, hold, shut }) {
      const n = Math.round(W / 4.8),
        [X, Z, half] = [W / 2, D / 2, D / 4],
        FRONT = Z + 2.3,
        STEEL = 0xcfd3d4,
        CREAM = 0xe5d4a8,
        RED = 0xc8242c,
        at = (i) => -X + (i * W) / n,
        post = (x, z, y, r = 0.07) => {
          hull.box(x, y / 2, z, r * 2, y, r * 2, STEEL)
          shut([[x - 0.1, z - 0.1], [x + 0.1, z - 0.1], [x + 0.1, z + 0.1], [x - 0.1, z + 0.1]], 3)
        }
      for (const mid of [-half, half]) {
        const bow = Array.from({ length: 9 }, (_, i) => [mid - half * cos((i / 8) * PI), 3.3 + 2.7 * sin((i / 8) * PI)])
        for (let i = 0; i < n; i++)
          for (let j = 0; j < 8; j++) {
            const [[z, y], [w, v]] = [bow[j], bow[j + 1]]
            hull.quad([at(i), y, z], [at(i), v, w], [at(i + 1), v, w], [at(i + 1), y, z], i % 2 ? 0xf6f7f5 : 0xeceeec)
            hull.quad([at(i), y - 0.03, z], [at(i + 1), y - 0.03, z], [at(i + 1), v - 0.03, w], [at(i), v - 0.03, w], 0xdfe3e4)
          }
        for (let i = 0; i <= n; i++) g.limb(bow.map(([z, y]) => [at(i), y - 0.06, z, 0.04]), STEEL, 4)
        // the canvas over both ends
        for (const x of [-X, X])
          for (let j = 1; j < 7; j++) {
            const [p, q, r] = [[x, bow[0][1], bow[0][0]], [x, bow[j][1], bow[j][0]], [x, bow[j + 1][1], bow[j + 1][0]]]
            hull.tri(p, q, r, 0xe6e9e9)
            hull.tri(p, r, q, 0xe6e9e9)
          }
      }
      for (let i = 0; i <= n; i++) for (const z of [-Z, 0, Z]) post(at(i), z, 3.3)
      // the strip along the street, and what stands under its edge
      const m = Math.round(W / 1.2)
      for (let i = 0; i < m; i++) {
        const [u, v] = [-X + (i * W) / m, -X + ((i + 1) * W) / m]
        hull.quad([u, 2.95, FRONT + 0.4], [v, 2.95, FRONT + 0.4], [v, 3.36, Z - 0.1], [u, 3.36, Z - 0.1], i % 2 ? 0xd3d8da : 0xc2c8cb)
        hull.quad([u, 3.32, Z - 0.1], [v, 3.32, Z - 0.1], [v, 2.91, FRONT + 0.4], [u, 2.91, FRONT + 0.4], 0xa9afb2)
      }
      rowOf(n + 1, -X, X, (x) => post(x, FRONT, 3, 0.04))
      for (const [u, v] of [[-X, -16.4], [-12, 3], [7.6, X]]) {
        block(hull, u, v, 0, 1.1, FRONT - 0.14, FRONT + 0.14, CREAM)
        block(hull, u, v, 1.1, 1.16, FRONT - 0.18, FRONT + 0.18, 0xf0e5c6)
        hold(u, v, FRONT - 0.2, FRONT + 0.2, 1.1)
      }
      // benches with three red boards at their backs, and banners over them
      for (const x of [-18.8, -7.6, -1.2, 11.4, 17.6]) {
        g.box(x, 0.44, FRONT + 0.62, 2.7, 0.05, 0.42, RED)
        for (const p of [-1.25, -0.42, 0.42, 1.25]) g.box(x + p, 0.22, FRONT + 0.62, 0.05, 0.44, 0.36, 0x8d1a20)
        for (const p of [-0.88, 0, 0.88]) {
          g.box(x + p, 0.86, FRONT + 0.4, 0.84, 0.56, 0.04, RED)
          g.box(x + p, 0.94, FRONT + 0.425, 0.2, 0.2, 0.01, 0xf4f1ea)
          g.box(x + p, 0.72, FRONT + 0.425, 0.6, 0.07, 0.01, 0xf4f1ea)
        }
        block(hull, x + 1.6, x + 3.6, 1.9, 2.85, FRONT + 0.05, FRONT + 0.08, 0xb3202a)
      }
      // the stalls: seven rows, lanes to walk between them, and two that lead right through from the openings towards the street
      for (const [r, z] of [-12.4, -8.3, -4, 0, 4, 8.3, 12.4].entries()) {
        const d = Math.abs(z) > 12 || !z ? 1.1 : 1.9
        for (let i = 0; i < n; i++) {
          if (i === 1 || i === 5 || dice(r, i, 61) < 0.1) continue
          const [u, v] = [at(i) + 0.6, at(i + 1) - 0.6],
            rail = d > 1.5 && dice(r, i, 81) < 0.5,
            // folded shirts in piles, things in boxes, bags that stand
            sort = Math.floor(dice(r, i, 82) * 3),
            [m, high, tones] = [
              [7, [0.06, 0.24], CLOTHES],
              [9, [0.05, 0.1], GOODS],
              [6, [0.2, 0.34], CLOTHES],
            ][sort],
            w = (v - u) / m
          block(g, u, v, 0, 0.74, z - d / 2 + 0.04, z + d / 2 - 0.04, [0x3b5f86, 0x8a2f35, 0x5d6468, 0x2f6b57, 0xd8d2c2][Math.floor(dice(r, i, 62) * 5)])
          block(g, u - 0.04, v + 0.04, 0.74, 0.78, z - d / 2, z + d / 2, 0xe4dfd2)
          for (const e of d > 1.5 ? [-1, 1] : [0])
            for (let k = 0; k < m; k++) {
              const q = k + (e + 1) * 20,
                h = mix(...high, dice(r * 9 + i, q, 63)),
                c = z + (e * d) / 4,
                half = (sort === 2 ? 0.1 : 0.17) * (d > 1.5 ? 1 : 1.5)
              if (dice(r * 9 + i, q, 65) > 0.06) block(g, u + k * w + w * 0.08, u + (k + 1) * w - w * 0.08, 0.78, 0.78 + h, c - half, c + half, tones[Math.floor(dice(r * 9 + i, q, 64) * tones.length)])
            }
          if (rail) rack(g, (u + v) / 2, z, v - u - 0.4, r * 20 + i)
        }
        for (const [p, q] of [[0, 1], [2, 5], [6, n]]) hold(at(p) + 0.5, at(q) - 0.5, z - d / 2, z + d / 2, 0.9)
      }
      for (const z of [-10.4, -6.1, -2, 2, 6.1, 10.4]) for (let i = 0; i < n; i += 2) block(lit, at(i) + 1.6, at(i) + 3, 3.02, 3.08, z - 0.05, z + 0.05, 0xf4f7ff)
      // square tents before both ends
      const tent = (x, z, w, d) => {
        const c = [[-1, 1], [1, 1], [1, -1], [-1, -1]].map(([p, q]) => [x + (p * w) / 2, z + (q * d) / 2])
        c.forEach(([u, v], i) => {
          const [p, q] = c[(i + 1) % 4]
          hull.tri([u, 2.5, v], [p, 2.5, q], [x, 3.9, z], i % 2 ? 0xf3f4f2 : 0xe7eaea)
          hull.tri([p, 2.48, q], [u, 2.48, v], [x, 3.88, z], 0xd9dddd)
          hull.quad([u, 2.25, v], [p, 2.25, q], [p, 2.5, q], [u, 2.5, v], 0xf6f7f5)
          post(u, v, 2.5, 0.04)
        })
      }
      for (const z of [-4.8, 0, 4.8]) tent(X + 2.7, z, 4, 4.6)
      for (const z of [-2.5, 2.5]) tent(-X - 2.9, z, 4.6, 4.8)
    },
    // วงเวียนน้ำพุ since 2025: paved in rings, six curved pools of dark blue tiles to sit by, a round one within, and the old
    // scalloped basin in the middle
    fountain(g, ink, b, s, { hull, lit, round }) {
      const STONE = 0x2b2d30,
        TILE = 0x24466e,
        WATER = 0x3f9fb4,
        full = 2 * PI
      arc(hull, 15.45, 15.9, 0.3, 0.27, 0, full, 80, (i) => (i % 2 ? 0xf2f1ec : 0x25272a))
      for (const [r0, r1, c] of [[13.9, 15.45, 0xbfae95], [12.9, 13.9, 0x9c7f63], [11.9, 12.9, 0xcfc2ac], [9.9, 11.9, 0xcfc2ac], [8.9, 9.9, 0xbfae95], [7.5, 8.9, 0xcfc2ac]])
        arc(hull, r0, r1, 0.3, 0.3, 0, full, 48, (i) => (i % 2 ? c : new T.Color(c).multiplyScalar(0.965)), 0.25)
      // half rounds of other blocks in the ring that one walks on
      for (let i = 0; i < 18; i++) {
        const t = (i / 18) * full
        for (let j = 0; j < 5; j++) {
          const at = (k, r) => {
            const u = t + ((k - 2.5) / 2.5) * 0.15 * (r ? 1 : 0),
              v = 12 + (r ? 1.55 * Math.sqrt(max(0, 1 - ((k - 2.5) / 2.5) ** 2)) : 0)
            return [v * cos(u), 0.315, v * sin(u)]
          }
          g.tri(at(0, 0), at(j + 1, 1), at(j, 1), 0xa98a6c)
        }
      }
      // the six pools, each with the way in beside it
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * full + 0.1,
          e = ((i + 1) / 6) * full - 0.1
        arc(hull, 11.62, 11.9, 0.78, 0.78, a, e, 12, TILE, 0.25)
        arc(hull, 9.9, 10.18, 0.78, 0.78, a, e, 12, TILE, 0.25)
        for (const t of [a, e - 0.025]) arc(hull, 10.18, 11.62, 0.78, 0.78, t, t + 0.025, 1, TILE, 0.25)
        for (const [r0, r1] of [[11.55, 12], [9.8, 10.25]]) arc(hull, r0, r1, 0.84, 0.84, a - 0.006, e + 0.006, 12, STONE, 0.76)
        arc(hull, 10.18, 11.62, 0.6, 0.6, a, e, 10, WATER, 0.6, false)
        for (let j = 0; j < 22; j++) {
          // (the white joints between the tiles)
          const t = mix(a + 0.02, e - 0.02, j / 21)
          for (const [r, q] of [[11.91, 1], [9.89, -1]]) {
            const p = (u, y) => [r * cos(u), y, r * sin(u)]
            q > 0 ? g.quad(p(t + 0.003, 0.3), p(t, 0.3), p(t, 0.76), p(t + 0.003, 0.76), 0xb9c6d2) : g.quad(p(t, 0.3), p(t + 0.003, 0.3), p(t + 0.003, 0.76), p(t, 0.76), 0xb9c6d2)
          }
        }
      }
      // the low round pool, the high one, their rims of black stone with a line of light
      arc(hull, 7.15, 7.5, 0.76, 0.76, 0, full, 32, TILE, 0.25)
      arc(hull, 7.05, 7.6, 0.83, 0.83, 0, full, 32, STONE, 0.75)
      arc(hull, 5.7, 7.1, 0.62, 0.62, 0, full, 32, WATER, 0.62)
      arc(hull, 5.4, 5.75, 1.28, 1.28, 0, full, 28, TILE, 0.25)
      arc(hull, 5.3, 5.85, 1.36, 1.36, 0, full, 28, STONE, 1.27)
      arc(lit, 5.84, 5.88, 1.26, 1.26, 0, full, 28, 0x7fe08a, 1.18)
      arc(hull, 2.2, 5.4, 1.12, 1.12, 0, full, 28, WATER, 1.12)
      for (let i = 0; i < 12; i++) lit.plate(6.4 * cos((i / 12) * full), 0.64, 6.4 * sin((i / 12) * full), 0.12, 0.02, 0xffdf8a, 6)
      // the old basin: fluted, of beige stone, with its bowl
      const flute = (t) => 1 + 0.05 * Math.abs(sin(t * 8)),
        beige = 0xdcc8a6
      hull.turned([[0.3, 1.7], [1.1, 1.75], [1.35, 1.5], [1.7, 1.9], [2.25, 2.5], [2.5, 2.62], [2.62, 2.5]], beige, 32, flute)
      hull.turned([[2.5, 2.3], [2.52, 0.1]], WATER, 24)
      hull.turned([[2.4, 0.42], [3, 0.32], [3.35, 0.5], [3.7, 1.05], [3.85, 1.12], [3.9, 1]], beige, 20, flute)
      hull.turned([[3.84, 0.95], [3.86, 0.05]], WATER, 14)
      round(15.9, 1, true)
    },
    // ซุ้มประตูไชน่าทาวน์ over ถนนศุภสารรังสรรค์: one span on two columns, a painted beam in blue, a red board with 中國城 (from
    // right to left) between 風調 and 雨順, and seven roofs. (half: how far the columns stand from the middle of the road)
    chinagate(g, ink, b, { half: X, couplet }, { hull, lit, big, hold }) {
      const RED = 0xa8251f,
        BLUE = 0x2456a8,
        NAVY = 0x1c3b7c,
        SKY = 0x7fb6e0,
        PINK = 0xe59a9a,
        GOLD = 0xf0b93c,
        TILES = [0x33423f, 0x2b3937],
        D = 0.48 // half as deep as the beam
      const sides = (make) => {
        for (const t of [0, PI]) {
          for (const q of [g, hull, lit, ink, big]) q.at(0, 0, 0, 1, t)
          make(t ? -1 : 1)
        }
        for (const q of [g, hull, lit, ink, big]) q.at()
      }
      for (const p of [-1, 1]) {
        block(hull, p * X - 0.72, p * X + 0.72, 0, 0.55, -0.72, 0.72, 0xc9c4ba)
        block(hull, p * X - 0.6, p * X + 0.6, 0.55, 0.8, -0.6, 0.6, 0xb4aea2)
        block(hull, p * X - 0.48, p * X + 0.48, 0.8, 5.25, -0.48, 0.48, RED)
        hold(p * X - 0.75, p * X + 0.75, -0.75, 0.75, 5)
        // the carved piece in the corner under the beam
        const w = [[p * (X - 0.45), 5.2], [p * (X - 0.45), 4.55], [p * (X - 0.9), 4.72], [p * (X - 1.35), 5], [p * (X - 2.2), 5.2]]
        sheet(hull, p > 0 ? w.slice().reverse() : w, -0.16, 0.16, NAVY)
        // the lower beam, which ends in a curve
        const e = [[p * (X + 1.15), 5.2], [p * (X + 1.15), 5.86], [p * (X - 3.9), 5.86], [p * (X - 3.4), 5.66], [p * (X - 2.9), 5.34], [p * (X - 2.5), 5.2]]
        sheet(lit, p > 0 ? e : e.slice().reverse(), -D, D, BLUE)
      }
      block(hull, -X - 1.7, X + 1.7, 5.84, 5.98, -D - 0.08, D + 0.08, RED)
      block(lit, -X - 1.6, X + 1.6, 5.98, 7.0, -D, D, BLUE)
      block(hull, -X - 1.75, X + 1.75, 7.0, 7.16, -D - 0.1, D + 0.1, RED)
      // ---- the storey above: frames, boards, lattices ----
      for (const p of [-1, 1]) {
        block(hull, p * 1.9 - 0.19, p * 1.9 + 0.19, 7.16, 10.4, -D, D, 0x8c6a3a)
        block(lit, p * 2.1, p * 3.7, 7.16, 8.35, -D * 0.6, D * 0.6, BLUE)
        block(lit, p * 3.7, p * 6.5, 7.16, 9.5, -D * 0.9, D * 0.9, BLUE)
        for (const x of [3.7, 6.5]) block(hull, p * x - 0.12, p * x + 0.12, 7.16, 9.6, -D, D, NAVY)
        block(hull, p * 6.5, p * (X + 1.1), 7.16, 7.5, -D * 0.6, D * 0.6, RED)
      }
      block(hull, -1.75, 1.75, 7.16, 10.3, -D * 0.8, D * 0.8, 0xc0662a)
      block(hull, -2.15, 2.15, 10.3, 10.46, -D - 0.06, D + 0.06, RED)
      // ---- the roofs: [middle, half width of the eaves, height of the eaves, of the ridge, half depth, where the brackets begin, how many, light, dark] ----
      const roofs = [[0, 3.75, 11.35, 12.5, 1.75, 10.46, 6, GOLD, 0xc98a22]]
      for (const p of [-1, 1]) roofs.push([p * 5.1, 2.85, 10.4, 11.4, 1.6, 9.5, 6, 0xe98f8a, 0xb5433f], [p * 2.9, 0.98, 9.1, 9.65, 1.15, 8.35, 2, 0xe98f8a, 0xb5433f], [p * (X + 0.25), 1.75, 8.3, 9.1, 1.35, 7.5, 3, 0xe98f8a, 0xb5433f])
      for (const [x, w, y0, y1, d, f, n, light, dark] of roofs) {
        rowOf(n, x - w * 0.78, x + w * 0.78, (u) => bracket(g, u, f, y0 - 0.16, min(1, (w * 1.45) / n), d * 1.7, light, dark))
        // (from afar one beam in their colour)
        hull.skin([[f, 0.72, 0.3], [y0 - 0.16, 0.9, 0.82]].map(([y, p, q]) => [[x - w * p, y, d * q], [x + w * p, y, d * q], [x + w * p, y, -d * q], [x - w * p, y, -d * q]]), dark)
        block(hull, x - w * 0.95, x + w * 0.95, y0 - 0.18, y0 + 0.02, -d * 0.92, d * 0.92, light)
        hull.eave(y0, w * 2, d * 2, w * 1.5, 0.3, y1 - y0, 0.5, { tiles: TILES, rim: 0xb9382c, under: 0x2f63b4, out: 0.22, x, horn: 0.1 })
        block(hull, x - w * 0.78, x + w * 0.78, y1 - 0.05, y1 + 0.22, -0.15, 0.15, 0x22302e)
        for (const p of [-1, 1]) hull.limb([[x + p * w * 0.7, y1 + 0.1, 0, 0.13], [x + p * w * 0.8, y1 + 0.42, 0, 0.14], [x + p * w * 0.86, y1 + 0.75, 0, 0.09], [x + p * w * 0.8, y1 + 1.0, 0, 0.02]], w > 3 ? 0xc78a2c : 0x3a4c48, 5)
      }
      // the coloured band on the highest ridge, with the flaming pearl
      for (let i = 0; i < 15; i++) g.turned([[12.68, 0.11], [12.82, 0.15], [12.98 + 0.12 * sin((i / 14) * PI), 0.03]].map(([y, r]) => [y, r, r, -1.4 + i * 0.2, 0]), [0xe7c04a, 0x3f8f5a, 0xe8848c, 0x3f78c4, 0xf2f0e6][i % 5], 6)
      hull.turned([[12.7, 0.1], [12.95, 0.22], [13.15, 0.32], [13.42, 0.32], [13.6, 0.12]].map(([y, r]) => [y, r, r]), 0xe0481f, 9)
      for (let i = 0; i < 7; i++) {
        const t = ((i - 3) / 3) * 1.25
        g.limb([[0.26 * sin(t), 13.35 + 0.2 * cos(t), 0, 0.08], [0.5 * sin(t), 13.45 + 0.52 * cos(t), 0, 0.01]], 0xe0341a, 4)
      }
      sides((f) => {
        // ---- what is painted on the beam: round clouds in the middle, flowers in squares, waves ----
        const z = D + 0.03,
          frame4 = (x0, x1, y0, y1, c, t = 0.05) => {
            for (const [a, c0, d, e] of [[x0, x1, y0, y0 + t], [x0, x1, y1 - t, y1], [x0, x0 + t, y0, y1], [x1 - t, x1, y0, y1]]) g.quad([a, d, z], [c0, d, z], [c0, e, z], [a, e, z], c)
          },
          flower = (x, y, r, c = PINK) => {
            for (let i = 0; i < 4; i++) g.plate(x + r * 0.5 * cos((i * PI) / 2), y + r * 0.5 * sin((i * PI) / 2), z - 0.02, r * 0.45, 0.03, c, 7)
            g.plate(x, y, z - 0.01, r * 0.26, 0.04, GOLD, 6)
          },
          cloud = (x, y, r) => {
            g.plate(x, y, z - 0.02, r, 0.03, 0xd8414a, 14)
            g.plate(x, y, z, r * 0.86, 0.03, 0xf3e9e6, 14)
            for (let i = 0; i < 3; i++) scroll(g, x + r * 0.34 * cos((i / 3) * 2 * PI + 0.5), y + r * 0.34 * sin((i / 3) * 2 * PI + 0.5), z + 0.03, r * 0.3, i % 2 ? 1 : -1, 0xcf6a70, i)
          },
          wave = (x0, x1, y0, y1, dir) => {
            for (let i = 0; i < 3; i++) {
              const m = mix(x0, x1, (i + 0.5) / 3),
                h = (x1 - x0) / 6
              for (const [v0, v1] of [[y0 + 0.1, (y0 + y1) / 2], [(y0 + y1) / 2, y1 - 0.1]]) {
                const up = v0 === y0 + 0.1 ? 1 : -1
                beam(g, [m - dir * h * up * 0.9, v0], [m + dir * h * up * 0.9, v1], z, 0.09, 0.02, i % 2 ? SKY : 0xdfeaf2)
              }
            }
          }
        for (let i = -2; i < 3; i++) cloud(i * 0.84, 6.49, 0.4)
        for (const p of [-1, 1]) {
          wave(...(p > 0 ? [2.15, 3.3] : [-3.3, -2.15]), 5.98, 7, p)
          frame4(...(p > 0 ? [3.4, 4.3] : [-4.3, -3.4]), 6.04, 6.94, SKY)
          flower(p * 3.85, 6.49, 0.34)
          cloud(p * 5.1, 6.49, 0.36)
          frame4(...(p > 0 ? [4.6, 5.6] : [-5.6, -4.6]), 6.04, 6.94, PINK)
          for (let i = 0; i < 3; i++) {
            const a = 5.75 + i * 1.12
            frame4(...(p > 0 ? [a, a + 1.02] : [-a - 1.02, -a]), 6.04, 6.94, i % 2 ? PINK : SKY)
            flower(p * (a + 0.51), 6.49, 0.3, i % 2 ? SKY : PINK)
          }
          // the lower beam
          for (let i = 0; i < 4; i++) {
            const a = X - 2.05 + i * 0.78
            frame4(...(p > 0 ? [a, a + 0.72] : [-a - 0.72, -a]), 5.24, 5.82, i % 2 ? SKY : PINK, 0.04)
            i === 1 ? g.plate(p * (a + 0.36), 5.53, z - 0.02, 0.23, 0.04, 0xf0dcd8, 10) : flower(p * (a + 0.36), 5.53, 0.2, i % 2 ? PINK : SKY)
          }
          // the frames round the boards, the lattices beside them
          const y = D * 0.9 - z
          block(g, p * 3.9, p * 6.3, 9.05, 9.4, D * 0.85, D * 0.9 + 0.03, 0x3d74c6)
          block(g, p * 4.5, p * 5.7, 9.12, 9.32, D * 0.9 + 0.02, D * 0.9 + 0.05, NAVY)
          for (const a of [3.84, 6.14]) for (let i = 0; i < 4; i++) block(g, p * a, p * (a + 0.24), 7.3 + i * 0.44, 7.62 + i * 0.44, D * 0.85, D * 0.9 + 0.03, i % 2 ? SKY : 0x3d74c6)
          for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) g.box(p * (2.35 + i * 0.28), 7.36 + j * 0.26, D * 0.6 + 0.02 + y * 0, 0.17, 0.17, 0.03, (i + j) % 2 ? SKY : 0x3d74c6, 0)
          block(g, p * 2.2, p * 3.6, 8.08, 8.3, D * 0.58, D * 0.6 + 0.03, 0xc8503c)
        }
        block(lit, -1.55, 1.55, 8.42, 9.86, D * 0.8, D + 0.02, GOLD)
        block(lit, -1.46, 1.46, 8.5, 9.78, D, D + 0.05, 0xc4231c)
        block(lit, -1.6, 1.6, 7.2, 7.78, D * 0.78, D * 0.8 + 0.03, 0x1f9aa0)
        for (let i = 0; i < 13; i++) for (const y of [7.36, 7.6]) g.plate(-1.38 + i * 0.23, y, D * 0.8 + 0.03, 0.08, 0.02, GOLD, 6)
        block(g, -1.6, 1.6, 7.86, 8.34, D * 0.78, D * 0.8 + 0.03, 0xd9843c)
        block(g, -0.85, 0.85, 7.94, 8.26, D * 0.8 + 0.02, D * 0.8 + 0.06, 0x2a5cae)
        block(g, -1.7, 1.7, 9.92, 10.24, D * 0.78, D + 0.01, 0xe09a4a)
        for (let i = 0; i < 9; i++) scroll(g, -1.4 + i * 0.35, 10.08, D + 0.03, 0.12, i % 2 ? 1 : -1, 0xf6d9a2, i)
        // the names, from right to left: 中國城, 風調, 雨順
        for (const [i, t] of ['中', '國', '城'].entries()) big.words('brush', t, 0.94 - i * 0.94, 8.76, D + 0.06, 0.76, 0xf6c648, { deep: 0.03, coarse: 2 })
        for (const [p, name] of [[1, '風調'], [-1, '雨順']]) {
          block(lit, p * 5.1 - 0.92, p * 5.1 + 0.92, 7.32, 8.96, D * 0.8, D * 0.9 + 0.05, 0xbf1f3a)
          for (const [i, t] of [...name].entries()) big.words('brush', t, p * 5.1 + 0.4 - i * 0.8, 7.82, D * 0.9 + 0.06, 0.62, 0x26232b, { deep: 0.02, coarse: 2 })
        }
        // the pale strips down the columns; what the one on the right says could be read in the picture
        for (const p of [-1, 1]) {
          block(g, p * X - 0.3, p * X + 0.3, 1, 5, 0.46, 0.5, 0xb98a3a)
          block(g, p * X - 0.26, p * X + 0.26, 1.04, 4.96, 0.48, 0.52, 0xe9e2d2)
          if (p > 0) [...couplet].forEach((t, i) => ink.words('brush', t, p * X, 4.68 - i * 0.268, 0.525, 0.2, 0x8c2a22, { deep: 0, coarse: 5 }))
        }
      })
    },
    // เสามังกร of the foundation ท่งเซียเซี่ยงตึ๊ง, hallowed on 20 February 2026: a dragon of grey granite winds round 24 metres of
    // stone, with a little pagoda on top
    dragonpillar(g, ink, b, s, { hull, round }) {
      const STONE = 0xb9b9b4,
        PALE = 0xcfcfc9,
        DARK = 0x4a4d52
      for (const [r, y0, y1, c] of [[3, 0, 0.35, PALE], [2.6, 0.35, 0.75, STONE], [2.1, 0.75, 2.3, PALE], [2.35, 2.3, 2.6, STONE]]) hull.turned([[y0, r], [y1, r]], c, 8)
      hull.turned([[2.6, 1.15], [3.1, 0.98], [19.6, 0.86], [20, 1.15]], STONE, 12)
      // clouds on the shaft
      for (let i = 0; i < 46; i++) {
        const t = dice(i, 1, 61) * 2 * PI,
          y = 3.2 + 16 * dice(i, 2, 61)
        g.turned([[-0.18, 0.05], [0, 0.26], [0.2, 0.05]].map(([v, r]) => [y + v, r, r, 0.86 * cos(t), 0.86 * sin(t)]), PALE, 5)
      }
      // the dragon, four times round
      const turn = (f) => {
        const t = f * 4 * 2 * PI,
          r = 1.12 + 0.12 * sin(f * 30)
        return [r * cos(t), 3.1 + f * 15.2, r * sin(t)]
      }
      hull.limb(Array.from({ length: 73 }, (_, i) => [...turn(i / 72), 0.1 + 0.26 * Math.sqrt(sin(min(1, 0.03 + (i / 72) * 0.94) * PI))]), PALE, 6)
      for (let i = 2; i < 70; i++) {
        const [x, y, z] = turn(i / 72),
          k = 1.32 / hypot(x, z)
        g.tri([x * k, y + 0.02, z * k], [x * k * 1.0, y + 0.2, z * k], [x * (k + 0.18), y + 0.16, z * (k + 0.18)], STONE)
        g.tri([x * k, y + 0.02, z * k], [x * (k + 0.18), y + 0.16, z * (k + 0.18)], [x * k * 1.0, y + 0.2, z * k], STONE)
      }
      const [hx, hy, hz] = turn(1),
        q = 1.3 / hypot(hx, hz)
      hull.limb([[hx, hy, hz, 0.3], [hx * (q + 0.1), hy + 0.35, hz * (q + 0.1), 0.42], [hx * (q + 0.55), hy + 0.3, hz * (q + 0.55), 0.3], [hx * (q + 0.95), hy + 0.15, hz * (q + 0.95), 0.16]], PALE, 7)
      for (const p of [-1, 1]) g.limb([[hx * q - p * hz * 0.15, hy + 0.55, hz * q + p * hx * 0.15, 0.09], [hx * q * 0.8 - p * hz * 0.3, hy + 1.0, hz * q * 0.8 + p * hx * 0.3, 0.06], [hx * q * 0.6 - p * hz * 0.3, hy + 1.35, hz * q * 0.6 + p * hx * 0.3, 0.02]], STONE, 4)
      // the pagoda
      for (const [y, r] of [[20, 1.5], [21.3, 1.25], [22.5, 1]]) {
        hull.turned([[y, r * 0.62], [y + 0.85, r * 0.62]], DARK, 6)
        hull.turned([[y + 0.8, r * 1.1], [y + 0.9, r * 1.12], [y + 1.3, r * 0.5]], 0x35383d, 6)
      }
      hull.turned([[23.7, 0.3], [23.95, 0.2], [24.3, 0.24], [24.9, 0.02]], 0xc9a24a, 6)
      round(3, 3)
    },
    // ---- ท่งเซียเซี่ยงตึ๊ง 同聲善堂 (มูลนิธิมิตรภาพสามัคคี), ถนนศุภสารรังสรรค์: the place as it lies in the picture from space of 30 November
    // 2025, its looks after photographs of the vegetarian festival of October 2026 ----
    // the shrine, its front to the east: two halls one behind the other under yellow glazed tiles, dragons on their ridges, a
    // wing at each side; on the southern one a relief in dark stone. (place: the middle of the front)
    tongsia(g, ink, b, s, { hull, lit, big, hold }) {
      const TILES = [0xf0a51f, 0xe39112],
        RIM = 0x9c3a22,
        RED = 0x8f2019,
        CREAM = 0xe6dcc6,
        STONE = 0xbdb7aa,
        GOLD = 0xe2b03a,
        L = 7.3
      // a dragon on a ridge: its body in loops, the head up, in the colours of broken china
      const dragon = (x0, x1, y, z, k = 1) => {
        const n = 16,
          at = (t) => [mix(x0, x1, t), y + k * (0.45 + 0.34 * sin(t * 11) + 0.5 * t * t), z]
        hull.limb(Array.from({ length: n + 1 }, (_, i) => [...at(i / n), k * (0.08 + 0.17 * sin(min(1, 0.06 + (i / n) * 0.9) * PI))]), 0x3f8f62, 6)
        for (let i = 1; i < n; i++) {
          const [x, v] = at(i / n)
          g.limb([[x, v + 0.14 * k, z, 0.07 * k], [x - Math.sign(x1 - x0) * 0.1 * k, v + 0.42 * k, z, 0.01]], i % 2 ? 0xd8452c : GOLD, 4)
        }
        const [x, v] = at(1),
          d = Math.sign(x1 - x0)
        hull.limb([[x, v, z, 0.16 * k], [x + d * 0.3 * k, v + 0.18 * k, z, 0.22 * k], [x + d * 0.66 * k, v + 0.08 * k, z, 0.12 * k]], 0xd8452c, 6)
        for (const e of [-1, 1]) g.limb([[x + d * 0.2 * k, v + 0.3 * k, z + e * 0.1 * k, 0.05 * k], [x - d * 0.1 * k, v + 0.75 * k, z + e * 0.2 * k, 0.01]], GOLD, 4)
      }
      const ridge = (x0, x1, y, z) => {
        block(hull, x0, x1, y, y + 0.85, z - 0.16, z + 0.16, 0xe9e2d0)
        block(hull, x0 - 0.1, x1 + 0.1, y + 0.85, y + 1, z - 0.2, z + 0.2, 0x3a7f74)
        rowOf(Math.round((x1 - x0) / 1.25), x0 + 0.7, x1 - 0.7, (x, i) => {
          for (const e of [-1, 1]) g.box(x, y + 0.45, z + e * 0.17, 0.95, 0.5, 0.03, [0x7fb0c4, 0xd98a7a, 0x8fb58a][i % 3])
        })
        for (const d of [-1, 1]) hull.limb([[d > 0 ? x1 - 0.2 : x0 + 0.2, y + 0.5, z, 0.3], [(d > 0 ? x1 : x0) + d * 0.5, y + 1.15, z, 0.26], [(d > 0 ? x1 : x0) + d * 0.75, y + 1.9, z, 0.05]], 0xd8452c, 5)
      }
      // the floor, steps to the lane
      block(hull, -L - 0.3, L + 0.3, 0, 0.45, -22.4, 0, STONE)
      steps(g, -4.6, 4.6, 0, 0.45, 3, 0.32, 0xc9c3b6, 0x9a9488)
      // the back hall
      block(hull, -L, L, 0.45, 7, -22, -10.6, CREAM)
      for (const e of [-1, 1]) block(hull, e * (L + 0.02), e * (L + 0.1), 1.2, 5.6, -20, -12.4, RED)
      longRoof(hull, -L - 0.5, L + 0.5, 6.6, 10.6, 7, TILES, RIM, { z: -16.2, n: 14, horns: 0.9 })
      ridge(-L + 0.3, L - 0.3, 10.7, -16.2)
      dragon(-6, -0.9, 11.7, -16.2, 1.25)
      dragon(6, 0.9, 11.7, -16.2, 1.25)
      // the court between them, with a roof at each side
      for (const e of [-1, 1]) {
        block(hull, e * (L - 3.2), e * L, 0.45, 5.6, -10.6, -6, CREAM)
        hull.quad(...(e > 0 ? [[L, 5.5, -6], [L, 5.5, -10.8], [L - 3.6, 6.3, -10.8], [L - 3.6, 6.3, -6]] : [[-L, 5.5, -10.8], [-L, 5.5, -6], [-L + 3.6, 6.3, -6], [-L + 3.6, 6.3, -10.8]]), TILES[0])
      }
      // the front hall: its middle higher than its sides
      block(hull, -L, L, 0.45, 5.2, -6.4, -3.1, RED)
      for (const e of [-1, 1]) block(hull, e * (L - 0.6), e * L, 0.45, 5.2, -3.1, -0.4, CREAM)
      for (const [x0, x1, y0, y1] of [[-L - 0.5, -2.7, 4.9, 7.1], [2.7, L + 0.5, 4.9, 7.1], [-3, 3, 5.7, 8.2]]) {
        longRoof(hull, x0, x1, y0, y1, 4.4, TILES, RIM, { z: -2.9, n: 6, horns: 0.6 })
        ridge(x0 + 0.5, x1 - 0.5, y1 + 0.1, -2.9)
      }
      dragon(-2.5, -0.5, 9.3, -2.9, 0.9)
      dragon(2.5, 0.5, 9.3, -2.9, 0.9)
      hull.turned([[9.3, 0.1], [9.5, 0.26], [9.8, 0.26], [10.05, 0.04]].map(([y, r]) => [y, r, r, 0, -2.9]), 0xe0481f, 8)
      for (const e of [-1, 1]) dragon(e * (L - 0.6), e * 3.6, 8.1, -2.9, 0.8)
      // four columns with dragons, the beam over them, lanterns
      for (const x of [-L + 0.9, -2.7, 2.7, L - 0.9]) {
        hull.turned([[0.45, 0.5], [0.8, 0.5], [0.85, 0.34], [5.2, 0.3]].map(([y, r]) => [y, r, r, x, -0.55]), 0xd9d2c2, 9)
        g.limb(Array.from({ length: 22 }, (_, i) => [x + 0.38 * cos(i * 0.95), 1 + i * 0.18, -0.55 + 0.38 * sin(i * 0.95), 0.1]), 0xb8862f, 5)
        hold(x - 0.5, x + 0.5, -1.05, -0.05, 5)
      }
      for (const [y, h, c] of [[4.55, 0.5, 0x2f6f9a], [4.1, 0.4, 0xb8862f]]) block(hull, -L + 0.5, L - 0.5, y, y + h, -0.72, -0.38, c)
      rowOf(13, -L + 1, L - 1, (x, i) => g.plate(x, 4.8, -0.38, 0.17, 0.04, [0xe9c04a, 0xd8452c, 0x8fc0b0][i % 3], 7))
      for (const x of [-4.8, -1.4, 1.4, 4.8]) {
        g.turned([[3.05, 0.12], [3.16, 0.34], [3.45, 0.42], [3.74, 0.34], [3.85, 0.12]].map(([y, r]) => [y, r, r, x, -0.1]), 0xd02a1e, 9)
        g.limb([[x, 3.85, -0.1, 0.02], [x, 4.3, -0.35, 0.02]], 0x6a4a2c, 4)
      }
      // the doors, gods of the gate on them; the name from right to left over the middle one
      for (const [x, w] of [[0, 1.5], [-4.6, 1.05], [4.6, 1.05]]) {
        block(g, x - w - 0.25, x + w + 0.25, 0.45, 3.75, -3.1, -2.98, 0xb8862f)
        block(lit, x - w, x + w, 0.5, 3.5, -3, -2.94, x ? 0x5e1712 : 0xb5552a)
        for (const e of [-1, 1]) if (!x) block(g, e * 0.15, e * 1.4, 0.55, 3.4, -2.95, -2.9, 0x7a1b15)
      }
      block(g, -1.95, 1.95, 3.78, 4.75, -3.05, -2.86, GOLD)
      block(lit, -1.85, 1.85, 3.86, 4.67, -2.88, -2.84, 0x26231f)
      for (const [i, t] of ['堂', '善', '聲', '同'].entries()) ink.words('brush', t, -1.32 + i * 0.88, 3.98, -2.83, 0.6, GOLD, { deep: 0.03 })
      // the northern wing: white, a flat roof, a strip of tiles over its door
      block(hull, L + 0.5, 14.6, 0, 5.9, -22, -0.6, 0xe8e2d4)
      block(hull, L + 0.4, 14.8, 5.9, 6.3, -22.1, -0.4, 0xd8d0be)
      hull.quad([L + 0.6, 3.9, 1.6], [14.8, 3.9, 1.6], [14.8, 5.3, -0.55], [L + 0.6, 5.3, -0.55], TILES[0])
      block(hull, L + 0.6, 14.8, 3.72, 3.9, 1.5, 1.62, RIM)
      block(g, 9.2, 13.4, 0.1, 3.2, -0.6, -0.5, 0x6d7a80)
      // the southern one: the relief between two roofs of tiles, a curved gable over it
      block(hull, -13.6, -L - 0.5, 0, 6.6, -22, -0.6, 0xe8e2d4)
      block(hull, -13.2, -L - 0.9, 2.1, 5, -0.6, -0.32, 0xb8862f)
      block(hull, -12.95, -L - 1.15, 2.3, 4.8, -0.34, -0.24, 0x565d60)
      // (a dragon among clouds, over two rows of waves)
      g.limb(Array.from({ length: 19 }, (_, i) => [-12.5 + i * 0.175, 3.6 + 0.6 * sin(i * 0.78) * (1 - i * 0.012), -0.23, 0.05 + 0.1 * sin(min(1, 0.12 + i / 20) * PI)]), 0x939b9e, 5)
      g.limb([[-9.35, 4.07, -0.22, 0.1], [-9.05, 4.18, -0.2, 0.18], [-8.72, 4.02, -0.21, 0.09]], 0x9da5a8, 6)
      for (const e of [0, 1]) g.limb([[-9.1, 4.3, -0.2, 0.05], [-9.45 - e * 0.15, 4.5 + e * 0.1, -0.2, 0.015]], 0x9da5a8, 4)
      for (const [x, y, r, d] of [[-11.9, 4.45, 0.2, 1], [-10.7, 4.5, 0.24, -1], [-10.1, 2.95, 0.2, 1], [-11.5, 2.95, 0.17, -1]]) scroll(g, x, y, -0.2, r, d, 0x7d8588)
      for (const [y, c] of [[2.66, 0x747c7f], [2.45, 0x868e91]]) g.limb(Array.from({ length: 27 }, (_, i) => [-12.8 + i * 0.163, y + 0.1 * Math.abs(sin(i * 0.9 + y)), -0.23, 0.045]), c, 4)
      for (const [y0, y1, z] of [[5.1, 6.3, 1.4], [1.15, 2, 0.9]]) {
        for (let i = 0; i < 8; i++) {
          const [a, c] = [-13.9 + i * 0.82, -13.9 + (i + 1) * 0.82]
          hull.quad([a, y0, z], [c, y0, z], [c, y1, -0.55], [a, y1, -0.55], TILES[i % 2])
        }
        block(hull, -13.9, -7.34, y0 - 0.16, y0, z - 0.12, z + 0.02, RIM)
      }
      const hump = [[-9.9, 6.55], [-10.2, 7.5], [-10.6, 8.2], [-10.9, 8.35], [-11.2, 8.2], [-11.6, 7.5], [-11.9, 6.55]]
      sheet(hull, [hump[6], ...hump.slice(0, 6)], -0.55, -0.15, 0xe8e2d4)
      sheet(hull, [[-13.7, 7.35], [-13.6, 6.55], [-11.7, 6.55], [-11.7, 7.2]], -0.5, -0.2, 0xe8e2d4)
      sheet(hull, [[-10.1, 7.2], [-10.1, 6.55], [-8.2, 6.55], [-8.1, 7.35]], -0.5, -0.2, 0xe8e2d4)
      hull.limb([[-8.1, 7.38], [-10.15, 7.22], ...hump.slice(1, 6), [-11.65, 7.22], [-13.7, 7.38]].map(([x, y]) => [x, y, -0.3, 0.1]), 0x3a7f74, 5)
      for (const e of [-1, 1]) scroll(g, -10.9 + e * 1.5, 6.85, 0.02, 0.42, e, GOLD, 0.6)
    },
    // the hall beside it: an arch of silver sheet on thin columns, open to the east, the cars of the rescue team in it.
    // (place: the middle of its open front)
    barrel(g, ink, b, { wide: W, deep: D, high: H, eaves: E = 6 }, { hull, hold, park }) {
      const n = 14,
        SILVER = [0xc6ccd0, 0xbcc3c8],
        p = (i, r = 0) => [(W / 2 - r) * cos(PI * (1 - i / n)), E + (H - E - r) * sin(PI * (i / n))]
      for (let i = 0; i < n; i++) {
        const [a, c] = [p(i), p(i + 1)],
          [d, e] = [p(i, 0.35), p(i + 1, 0.35)],
          m = 5
        for (let j = 0; j < m; j++) {
          const [z0, z1] = [-(D * (j + 1)) / m, (-D * j) / m]
          hull.quad([a[0], a[1], z0], [a[0], a[1], z1], [c[0], c[1], z1], [c[0], c[1], z0], SILVER[j % 2])
          hull.quad([e[0], e[1], z0], [e[0], e[1], z1], [d[0], d[1], z1], [d[0], d[1], z0], j % 2 ? 0x3b4146 : 0x42494e)
        }
        hull.quad([d[0], d[1], 0], [e[0], e[1], 0], [c[0], c[1], 0], [a[0], a[1], 0], 0xaab2b7)
      }
      for (const s of [-1, 1]) {
        for (let j = 0; j <= 5; j++) {
          block(hull, s * (W / 2 - 0.25) - 0.16, s * (W / 2 - 0.25) + 0.16, 0, E + 0.3, (-D * j) / 5 - 0.16, (-D * j) / 5 + 0.16, 0x8b9297)
          hold(s * (W / 2 - 0.25) - 0.25, s * (W / 2 - 0.25) + 0.25, (-D * j) / 5 - 0.25, (-D * j) / 5 + 0.25, E)
        }
        block(hull, s * (W / 2 - 0.25) - 0.14, s * (W / 2 - 0.25) + 0.14, E - 0.1, E + 0.25, -D, 0, 0x8b9297)
      }
      // the wall at its end, with a balcony
      block(hull, -W / 2 + 0.4, W / 2 - 0.4, 0, E + 0.6, -D - 0.2, -D, 0x9a9e9a)
      block(hull, -W / 2 + 1, W / 2 - 1, 3.1, 3.4, -D, -D + 1.5, 0xb9bbb4)
      g.railing([-W / 2 + 1, 3.4, -D + 1.45], [W / 2 - 1, 3.4, -D + 1.45], 0xd0d2cc, { h: 1, post: 3, bars: 0.5, thick: 0.05 })
      rowOf(6, -W / 2 + 4, W / 2 - 4, (x, i) => block(g, x - 1, x + 1, i % 2 ? 0.1 : 0.9, 2.4, -D, -D + 0.05, 0x4a5358))
      block(g, -W / 2, W / 2, 0.005, 0.03, -D, 0.6, 0xb4b1a8)
      for (let i = 0; i < 8; i++) if (i % 4 !== 3) park(-W / 2 + 4.2 + i * 3.5, -D + 5.2, i % 2 ? 1 : -1)
      for (let i = 0; i < 3; i++) park(-W / 2 + 6 + i * 3.4, -5, 1)
    },
    // a small open pavilion with two roofs of yellow tiles, one over the other, dragons on top
    tilepavilion(g, ink, b, { wide: W, deep: D, high: H = 5.6 }, { hull, hold }) {
      const TILES = [0xf0a51f, 0xe39112],
        o = { tiles: TILES, rim: 0x2f7a5a, under: 0x8f2f22, out: 0.3, horn: 0.07 }
      block(hull, -W / 2, W / 2, 0, 0.3, -D / 2, D / 2, 0xc9c3b6)
      for (const x of [-1, 1]) for (const z of [-1, 1]) {
        hull.turned([[0.3, 0.32], [0.6, 0.32], [0.64, 0.2], [H - 2.1, 0.18]].map(([y, r]) => [y, r, r, x * (W / 2 - 0.8), z * (D / 2 - 0.7)]), 0xa8281f, 8)
        hold(x * (W / 2 - 0.8) - 0.3, x * (W / 2 - 0.8) + 0.3, z * (D / 2 - 0.7) - 0.3, z * (D / 2 - 0.7) + 0.3, 3)
      }
      block(hull, -W / 2 + 0.5, W / 2 - 0.5, H - 2.3, H - 1.9, -D / 2 + 0.4, D / 2 - 0.4, 0x2f6f9a)
      hull.eave(H - 1.95, W + 0.6, D + 0.6, W * 0.62, D * 0.5, 0.85, 0.35, o)
      block(hull, -W * 0.3, W * 0.3, H - 1.15, H - 0.6, -D * 0.22, D * 0.22, 0xa8281f)
      hull.eave(H - 0.65, W * 0.78, D * 0.72, W * 0.5, 0.2, 0.9, 0.32, o)
      block(hull, -W * 0.26, W * 0.26, H + 0.2, H + 0.45, -0.12, 0.12, 0x3a7f74)
      for (const d of [-1, 1]) hull.limb(Array.from({ length: 8 }, (_, i) => [d * W * (0.24 - i * 0.026), H + 0.62 + 0.16 * sin(i * 1.3) + i * 0.03, 0, 0.1]), d > 0 ? 0x3f8f62 : 0xd8452c, 5)
      g.turned([[H + 0.45, 0.06], [H + 0.65, 0.18], [H + 0.85, 0.16], [H + 1, 0.02]], 0xe0481f, 7)
      // joss sticks in a bowl under it
      g.turned([[0.3, 0.3], [0.7, 0.2], [1.1, 0.42], [1.3, 0.46], [1.3, 0.3]], 0xb8862f, 9)
    },
    // the gate over the lane beside the shrine: four red posts, the name from right to left
    tonggate(g, ink, b, { half: X }, { hull, lit, hold }) {
      for (const s of [-1, 1]) {
        block(hull, s * X - 0.45, s * X + 0.45, 0, 0.7, -0.45, 0.45, 0xc9c3b6)
        block(hull, s * X - 0.3, s * X + 0.3, 0.7, 5.6, -0.3, 0.3, 0xa8281f)
        hold(s * X - 0.5, s * X + 0.5, -0.5, 0.5, 5)
      }
      block(hull, -X - 0.5, X + 0.5, 4.75, 5.05, -0.26, 0.26, 0x2f6f9a)
      block(hull, -X - 0.5, X + 0.5, 5.05, 5.75, -0.18, 0.18, 0xe6dcc6)
      hull.eave(5.8, 2 * X + 1.3, 2.8, 2 * X - 0.2, 0.3, 1.15, 0.5, { tiles: [0xf0a51f, 0xe39112], rim: 0x2f7a5a, under: 0x8f2f22, out: 0.35, horn: 0.1 })
      block(hull, -X, X, 6.9, 7.2, -0.14, 0.14, 0x3a7f74)
      for (const t of [0, PI]) {
        for (const q of [g, lit, ink]) q.at(0, 0, 0, 1, t)
        block(lit, -2.4, 2.4, 4.55, 5.72, 0.2, 0.34, 0xa31d18)
        for (const [i, c] of ['堂', '善', '聲', '同'].entries()) ink.words('brush', c, -1.65 + i * 1.1, 4.75, 0.35, 0.76, 0xf0c04a, { deep: 0.04 })
        for (const s of [-1, 1]) rowOf(4, s * 3, s * (X - 0.8), (x, i) => g.plate(x, 5.4, 0.18, 0.24, 0.04, [0xd8452c, 0x3f8f62, 0xe2b03a][i % 3], 8))
      }
      for (const q of [g, lit, ink]) q.at()
    },
    // the terrace of white marble at the corner: a shrine of black mirrors and gold, a smaller one, a golden fence hung with
    // marigolds. (pts: its outline in metres)
    tongterrace(g, ink, b, { pts, shrine, small }, { hull, lit, shut, hold }) {
      const GOLD = 0xe3ab2c,
        BLACK = 0x23262c,
        WHITE = 0xeceae4,
        T = 0.75
      hull.skin([[0, 1], [T, 1], [T, 0.985]].map(([y, k]) => pts.map(([x, z]) => [x * k, y, z * k])), WHITE)
      hull.skin([[0, 1.035], [0.3, 1.035]].map(([y, k]) => pts.map(([x, z]) => [x * k, y, z * k])), 0xd7d4cc)
      shut(pts, T, false)
      pts.forEach(([x, z], i) => {
        const [u, w] = pts[(i + 1) % pts.length]
        if (i % 4 !== 1) g.railing([x * 0.97, T, z * 0.97], [u * 0.97, T, w * 0.97], 0xc4c9cc, { h: 0.9, post: 2, bars: 0.5, thick: 0.05 })
      })
      // four columns of mirrors, a pointed arch in gold on every side, spires
      const house = (x, z, k, seat) => {
        for (const q of [g, hull, lit]) q.at(x, T, z, k)
        block(hull, -1.7, 1.7, 0, 0.5, -1.7, 1.7, WHITE)
        for (const u of [-1, 1]) for (const w of [-1, 1]) {
          block(hull, u * 1.35 - 0.2, u * 1.35 + 0.2, 0.5, 3.5, w * 1.35 - 0.2, w * 1.35 + 0.2, BLACK)
          for (const y of [0.55, 1.9, 3.3]) block(hull, u * 1.35 - 0.26, u * 1.35 + 0.26, y, y + 0.22, w * 1.35 - 0.26, w * 1.35 + 0.26, GOLD)
          hull.limb([[u * 1.5, 3.7, w * 1.5, 0.18], [u * 1.6, 4.5, w * 1.6, 0.1], [u * 1.75, 5.2, w * 1.75, 0.01]], GOLD, 5)
        }
        block(hull, -1.65, 1.65, 3.5, 3.8, -1.65, 1.65, BLACK)
        for (let i = 0; i < 4; i++) {
          for (const q of [g, hull]) q.at(x, T, z, k, (i * PI) / 2)
          pediment(hull, 0, 1.55, 3.7, 5.5, 1.5, 0.2, { field: BLACK, edge: GOLD, n: 5, rim: 0.2, tip: 0.8, teeth: 1, size: 0.3 })
        }
        for (const q of [g, hull]) q.at(x, T, z, k)
        hull.turned([[3.8, 1.3], [4.7, 0.95], [5.6, 0.5], [6.1, 0.32], [6.2, 0.4], [6.9, 0.12], [7.7, 0.02]], GOLD, 8)
        // the golden god on his seat, garlands before him
        hull.turned([[0.5, 0.8], [1.1, 0.7], [1.15, 0.5], [1.5, 0.62], [1.75, 0.34], [2.2, 0.36], [2.35, 0.14], [2.5, 0.22], [2.75, 0.2], [3.1, 0.04]], seat, 9)
        for (const u of [-1, 1]) for (const w of [-1, 1]) hull.limb([[u * 0.3, 2.1, w * 0.2, 0.09], [u * 0.62, 1.95, w * 0.35, 0.07], [u * 0.66, 2.35, w * 0.4, 0.05]], seat, 5)
        for (let i = 0; i < 12; i++) g.turned([[0.6, 0.06], [0.72, 0.16], [0.86, 0.06]].map(([y, r]) => [y, r, r, -1.1 + (i % 6) * 0.44, i < 6 ? 1.45 : -1.45]), i % 3 ? 0xf08a1c : 0xf4c430, 6)
        for (const q of [g, hull, lit]) q.at()
        hold(x - 1.9 * k, x + 1.9 * k, z - 1.9 * k, z + 1.9 * k, 4)
      }
      house(...shrine, 1, GOLD)
      house(...small, 0.72, GOLD)
      // the golden fence round the larger one, two elephants before it
      const [cx, cz] = shrine
      for (const [x0, z0, x1, z1] of [[-3.2, 3.2, -1, 3.2], [1, 3.2, 3.2, 3.2], [-3.2, -3.2, 3.2, -3.2], [-3.2, -3.2, -3.2, 3.2], [3.2, -3.2, 3.2, 3.2]]) {
        g.railing([cx + x0, T, cz + z0], [cx + x1, T, cz + z1], GOLD, { h: 0.8, post: 1.1, bars: 0.22, thick: 0.05 })
        for (let i = 1; i < 6; i++) g.turned([[1.2, 0.03], [1.3, 0.12], [1.5, 0.12], [1.6, 0.03]].map(([y, r]) => [y, r, r, cx + mix(x0, x1, i / 6), cz + mix(z0, z1, i / 6)]), 0xf08a1c, 6)
      }
      for (const s of [-1, 1]) {
        const x = cx + s * 1.5,
          z = cz + 2.6
        hull.turned([[T, 0.3], [T + 0.35, 0.3], [T + 0.5, 0.42], [T + 0.9, 0.44], [T + 1.15, 0.2]].map(([y, r]) => [y, r * 0.8, r * 1.15, x, z]), GOLD, 8)
        hull.turned([[T + 0.75, 0.1], [T + 0.9, 0.26], [T + 1.15, 0.26], [T + 1.3, 0.08]].map(([y, r]) => [y, r, r, x, z + 0.5]), GOLD, 8)
        hull.limb([[x, T + 0.95, z + 0.7, 0.1], [x, T + 0.7, z + 0.92, 0.07], [x, T + 1.1, z + 1.12, 0.05], [x, T + 1.5, z + 1, 0.03]], GOLD, 5)
      }
    },
    // the boards on the rescue centre: blue lattice on the roof, a grey one under its edge. (place: the middle of its southern
    // wall, high: the edge of the roof)
    rescue(g, ink, b, { high: H, wide: W }, { hull, big }) {
      hoarding(hull, -4.6, 4.6, H + 0.9, H + 4, -1.6, 0x3f6fb5, { back: 0x8a9298 })
      big.words('loop', 'ศูนย์วิทยุกู้ภัยจังหวัดสงขลา', 0, H + 2.6, -1.52, 0.72, 0xffffff, { deep: 0.03, wide: 8.4, coarse: 3 })
      big.words('loop', 'มูลนิธิมิตรภาพสามัคคี', 0, H + 1.35, -1.52, 0.62, 0xffffff, { deep: 0.03, wide: 7, coarse: 3 })
      const w = min(W - 1, 11)
      block(hull, -w / 2, w / 2, H - 2.6, H - 0.3, 0.02, 0.16, 0x7b838a)
      ink.words('loop', 'หน่วยกู้ภัยมูลนิธิมิตรภาพสามัคคี (ท่งเซียเซี่ยงตึ๊ง)', 0, H - 1.15, 0.17, 0.42, 0xffffff, { deep: 0.02, wide: w - 0.8 })
      for (const [i, c] of ['同', '聲', '善', '堂', '救', '護', '隊'].entries()) ink.words('brush', c, -w / 2 + 1 + i * 0.66, H - 2.25, 0.17, 0.56, 0x16324f, { deep: 0.02 })
      ink.words('heavy', 'RESCUE DIVISION', w / 2 - 2.9, H - 2.2, 0.17, 0.42, 0x16324f, { deep: 0.02, wide: 4.6 })
    },
    // a bed in the park along ถนนธรรมนูญวิถี: a low wall of white tiles with a violet rim, a hedge and trees in it, a rail towards the
    // street (-z). trees: [x, z, half as wide as the crown]; tall: palms, [x, z, size]
    bed(g, ink, b, { wide: W, deep: D, trees = [], tall = [] }, { hull, hold, spot, level }) {
      const X = W / 2,
        Z = D / 2,
        T_ = 0.34,
        h = 0.5
      const ring = (q, y0, y1, o, c) => {
        block(q, -X - o, X + o, y0, y1, Z - T_, Z + o, c)
        block(q, -X - o, X + o, y0, y1, -Z - o, -Z + T_, c)
        block(q, -X - o, -X + T_, y0, y1, -Z + T_, Z - T_, c)
        block(q, X - T_, X + o, y0, y1, -Z + T_, Z - T_, c)
      }
      ring(hull, -0.5, h, 0, 0xe8e7e1)
      ring(hull, h, h + 0.08, 0.04, 0x5d55a6)
      // (the joints between the tiles)
      for (const y of [0.13, 0.26, 0.39]) ring(g, y - 0.008, y + 0.008, 0.006, 0xbdbcb6)
      block(hull, -X + T_, X - T_, -0.5, h - 0.08, -Z + T_, Z - T_, 0x64783f)
      hold(-X, X, -Z, Z, h)
      const n = Math.round((W - 1.4) / 3.9),
        l = (W - 1.4) / n
      rowOf(n, -X + 0.7 + l / 2, X - 0.7 - l / 2, (x, i) => b(x, h + 0.3 + 0.1 * dice(n, i, 151), -D * 0.14, l, 0.9, D * 0.42, [0x4d7d37, 0x5a8a3b, 0x466f35][i % 3], hedge))
      g.railing([-X, 0, -Z - 0.5], [X, 0, -Z - 0.5], 0xa5c9ae, { h: 0.95, post: 2.4, bars: 0.6, thick: 0.07 })
      trees.forEach(([x, z, r], i) => grow(b, spot, level, x, z, r, i + W * 10, h - 0.1))
      for (const [x, z, size] of tall) palmSpots.push([...spot(x, z), size])
    },
    // trees and palms where the picture from space has them
    grove(g, ink, b, { trees = [], tall = [] }, { spot, level }) {
      trees.forEach(([x, z, r], i) => grow(b, spot, level, x, z, r, i))
      for (const [x, z, size] of tall) palmSpots.push([...spot(x, z), size])
    },
    // the kitchen of โนรา ไนท์มาร์เก็ต (the market is there since 4 July 2026): a long canopy with painted boards all round, where a plate of
    // rice with two curries is 20 baht. Its name stands on the side of the street
    nora(g, ink, b, { wide: W, deep: D }, { hull, lit, big, hold }) {
      const BLUE = 0x2d55ad,
        TEAL = 0x1b9a94,
        PLUM = 0xad1d68,
        GOLD = 0xf6c53d,
        X = W / 2,
        Z = D / 2,
        y0 = 2.6,
        y1 = 3.6
      for (const z of [-Z + 0.1, Z - 0.1])
        for (const x of [-X + 0.1, 0, X - 0.1]) {
          block(hull, x - 0.09, x + 0.09, 0, y0, z - 0.09, z + 0.09, x ? 0xdfe3e6 : TEAL)
          if (!x) {
            block(g, -0.14, 0.14, 0, 1.1, z - 0.14, z + 0.14, BLUE)
            for (let i = 0; i < 4; i++) for (const p of [-1, 1]) g.plate(0, 0.2 + i * 0.24, z + p * 0.15, 0.09, 0.02, GOLD, 4)
          }
          hold(x - 0.12, x + 0.12, z - 0.12, z + 0.12, y0)
        }
      // two tents of dark canvas side by side
      for (const [x0, x1] of [[-X, 0], [0, X]]) {
        const m = (x0 + x1) / 2
        hull.skin([[[x0, y1 - 0.12, Z], [x1, y1 - 0.12, Z], [x1, y1 - 0.12, -Z], [x0, y1 - 0.12, -Z]], [[m - 0.6, y1 + 1.15, 0.2], [m + 0.6, y1 + 1.15, 0.2], [m + 0.6, y1 + 1.15, -0.2], [m - 0.6, y1 + 1.15, -0.2]]], 0x2b2f36)
      }
      // the boards all round
      for (const [x0, x1, z0, z1] of [[-X, X, Z - 0.05, Z + 0.05], [-X, X, -Z - 0.05, -Z + 0.05], [-X - 0.05, -X + 0.05, -Z, Z], [X - 0.05, X + 0.05, -Z, Z]]) {
        block(lit, x0, x1, y0 + 0.3, y1, z0, z1, BLUE)
        block(lit, x0, x1, y0, y0 + 0.3, z0, z1, TEAL)
      }
      for (const q of [g, big]) q.at(0, 0, 0, 1, PI)
      title(big, 'bold', ['NORA NIGHT MARKET'], 0, y0 + 0.12, y1 - 0.04, Z + 0.06, W * 0.8, 0xffffff, { most: 0.66 })
      for (const p of [-1, 1]) g.plate(p * W * 0.45, (y0 + y1) / 2 + 0.05, Z + 0.07, 0.34, 0.03, GOLD, 8)
      for (const q of [g, big]) q.at()
      title(big, 'bold', ['ครัวแบ่งปัน'], -W * 0.2, y0 + 0.12, y1 - 0.04, Z + 0.06, W * 0.34, GOLD, { most: 0.66 })
      title(big, 'bold', ['ข้าวราดแกง 2 อย่าง 20 บาท'], W * 0.22, y0 + 0.16, y1 - 0.06, Z + 0.06, W * 0.46, 0xffffff, { most: 0.5 })
      // the counters in their purple cloths, the trays on them
      const FOOD = [0xc9762b, 0x3f6b2a, 0xb8442a, 0xd9a02f, 0x7d3a22, 0xe3c46a, 0x556b2f, 0xa65a2c]
      for (const [z0, z1] of [[Z - 1.75, Z - 0.95], [-Z + 0.95, -Z + 1.75]]) {
        block(hull, -X + 0.9, X - 0.9, 0, 0.8, z0, z1, PLUM)
        block(g, -X + 0.88, X - 0.88, 0.1, 0.26, z0 - 0.015, z1 + 0.015, 0x2aa9a6)
        block(g, -X + 0.86, X - 0.86, 0.8, 0.84, z0 - 0.03, z1 + 0.03, 0xf2f0ea)
        rowOf(Math.round((W - 2) / 0.74), -X + 1, X - 1, (x, i) => {
          block(g, x - 0.3, x + 0.3, 0.84, 0.9, z0 + 0.1, z1 - 0.1, 0xc9ced2)
          block(g, x - 0.26, x + 0.26, 0.88, 0.915, z0 + 0.14, z1 - 0.14, FOOD[(i * 3 + (z0 > 0 ? 0 : 4)) % 8])
        })
        hold(-X + 0.9, X - 0.9, z0, z1, 0.85)
      }
    },
    // folding tables with stools of coloured plastic
    eat(g, ink, b, { across: N, along: M }, { hull, hold }) {
      const TONES = [0x9acb2f, 0xd23a32, 0x2f74c0, 0xe9b62c]
      for (let i = 0; i < N; i++)
        for (let j = 0; j < M; j++) {
          const x = (i - (N - 1) / 2) * 2.7,
            z = (j - (M - 1) / 2) * 2.4,
            t = TONES[(i * 3 + j) % 4]
          block(hull, x - 0.6, x + 0.6, 0.7, 0.745, z - 0.32, z + 0.32, (i + j) % 3 ? 0xf1efe9 : 0xc2352e)
          for (const u of [-0.5, 0.5]) for (const w of [-0.25, 0.25]) block(g, x + u - 0.02, x + u + 0.02, 0, 0.7, z + w - 0.02, z + w + 0.02, 0x8b9196)
          for (const u of [-0.32, 0.32]) for (const w of [-0.62, 0.62]) hull.skin([[0, 0.17], [0.45, 0.13]].map(([y, r]) => [[x + u - r, y, z + w + r], [x + u + r, y, z + w + r], [x + u + r, y, z + w - r], [x + u - r, y, z + w - r]]), t)
          hold(x - 0.6, x + 0.6, z - 0.75, z + 0.75, 0.8)
        }
    },
    // a slab of concrete in that park, painted in February 2026 with dishes of the town that have a face, arms and legs; a round bench of
    // concrete behind it, and with `arbor` bars of green steel over the bench
    slab(g, ink, b, { look = 0, arbor }, { hull, hold, shut }) {
      const W = 1.15,
        H = 3.1,
        D = 0.17,
        MINT = 0x8ccfae,
        WHITE = 0xf6f4ec,
        DARK = 0x23262d,
        [SKY, FLOOR, BODY, TRIM] = [[0x2459b8, 0xd2303a, 0xf4d23c, 0xc98f1e], [0x2a4fa8, 0x1f3c85, 0xc5c9cf, 0xd2303a], [0xf1c52b, 0xe08a25, 0xe4572e, 0xf6f4ec], [0x8f97a3, 0xf1c52b, 0xd2303a, 0xf6f4ec]][look % 4]
      // (its top slants)
      sheet(hull, [[-W - 0.12, 0], [W + 0.12, 0], [W + 0.12, H + 0.55], [-W - 0.12, H + 0.05]], -D, D, MINT)
      hold(-W - 0.12, W + 0.12, -D, D, H)
      for (const t of [0, PI]) {
        for (const q of [g, hull]) q.at(0, 0, 0, 1, t)
        block(hull, -W, W, 0.12, 1.1, D, D + 0.02, FLOOR)
        block(hull, -W, W, 1.1, H - 0.1, D, D + 0.02, SKY)
        const z = D + 0.03,
          y = 1.62,
          bar = (p, q, w, c) => beam(g, p, q, z, w, 0.03, c)
        for (const p of [-1, 1]) {
          bar([p * 0.2, y - 0.45], [p * 0.3, 0.62], 0.1, DARK)
          bar([p * 0.3, 0.6], [p * 0.56, 0.58], 0.15, WHITE)
          bar([p * 0.45, y], [p * 0.82, y + (p * (look % 2 ? 1 : -1) > 0 ? 0.42 : -0.3)], 0.09, DARK)
          g.plate(p * 0.86, y + (p * (look % 2 ? 1 : -1) > 0 ? 0.48 : -0.36), z, 0.13, 0.04, WHITE, 8)
        }
        if (look % 4 === 0) for (let i = 0; i < 3; i++) for (const [x, h, c] of [[0.56, 0.3, BODY], [0.6, 0.07, TRIM]]) block(hull, -x, x, y - 0.5 + i * 0.34, y - 0.5 + i * 0.34 + h, D + 0.02, D + 0.06, c)
        else if (look % 4 === 1) hull.plate(0, y + 0.02, D + 0.02, 0.58, 0.05, BODY, 18)
        else if (look % 4 === 2) {
          sheet(hull, [...Array.from({ length: 9 }, (_, i) => [0.66 * cos(PI + (i / 8) * PI), y + 0.2 + 0.66 * sin(PI + (i / 8) * PI)])], D + 0.02, D + 0.06, BODY)
          for (let i = 0; i < 5; i++) g.plate(-0.44 + i * 0.22, y + 0.26, D + 0.02, 0.17, 0.05, 0xf7e3a0, 8)
        } else {
          hull.plate(0, y - 0.08, D + 0.02, 0.52, 0.05, BODY, 16)
          for (let i = 0; i < 5; i++) bar([0, y + 0.42], [(i - 2) * 0.17, y + 0.72 - Math.abs(i - 2) * 0.07], 0.07, 0x3f8f4a)
        }
        // the face
        const f = look % 4 === 2 ? y - 0.1 : y + 0.08
        for (const p of [-1, 1]) {
          g.plate(p * 0.17, f, D + 0.07, 0.13, 0.02, WHITE, 10)
          g.plate(p * 0.15, f - 0.02, D + 0.09, 0.06, 0.02, DARK, 8)
          beam(g, [p * 0.17, f - 0.2], [0, f - 0.27], D + 0.07, 0.045, 0.02, DARK)
        }
        for (const [i, [u, v]] of [[-0.85, 2.72], [0.3, 2.78], [0.88, 2.5], [-0.35, 2.55], [-0.95, 1.5]].entries()) g.plate(u, v, D + 0.02, i % 2 ? 0.07 : 0.1, 0.02, 0xf7d23a, 5)
      }
      for (const q of [g, hull]) q.at()
      // the bench: a low wall in a bow, white tiles with a violet seat
      const [a0, a1] = [PI * 1.06, PI * 1.94]
      arc(hull, 3.6, 4.1, 0.42, 0.42, a0, a1, 14, 0xe4e2da)
      arc(hull, 3.55, 4.15, 0.5, 0.5, a0, a1, 14, 0x5d55a6, 0.42)
      for (let i = 0; i < 6; i++) {
        const p = (r, k) => [r * cos(mix(a0, a1, (i + k) / 6)), r * sin(mix(a0, a1, (i + k) / 6))]
        shut([p(4.1, 0), p(4.1, 1), p(3.6, 1), p(3.6, 0)], 0.5)
      }
      if (!arbor) return
      const GREEN = 0x2f8a78,
        n = 12,
        on = (r, i, y) => [r * cos(mix(a0, a1, i / n)), y, r * sin(mix(a0, a1, i / n))]
      for (let i = 0; i <= n; i++) {
        hull.limb([[...on(3.0, i, 2.75), 0.03], [...on(4.9, i, 2.75), 0.03]], GREEN, 4)
        if (i < n) for (const r of [3.3, 3.95, 4.6]) hull.limb([[...on(r, i, 2.7), 0.035], [...on(r, i + 1, 2.7), 0.035]], GREEN, 4)
        if (i % 4 === 0) hull.limb([[...on(4.35, i, 0), 0.06], [...on(4.35, i, 2.7), 0.05]], GREEN, 6)
      }
    },
    // strings of bulbs from a pole to others round it: ends: [x, z]
    festoon(g, ink, b, { ends, high: H = 4.6 }, { hull, lit, hold, level }) {
      const pole = (x, z) => {
        hull.limb([[x, level(x, z), z, 0.05], [x, level(x, z) + H + 0.1, z, 0.035]], 0x3c4147, 5)
        hold(x - 0.06, x + 0.06, z - 0.06, z + 0.06, H)
        return [x, level(x, z) + H, z]
      }
      const p = pole(0, 0)
      for (const [x, z] of ends) {
        const q = pole(x, z),
          l = hypot(x, z),
          n = Math.round(l / 0.9),
          at = (t) => [0, 1, 2].map((k) => mix(p[k], q[k], t) - (k === 1 ? 0.24 * l * t * (1 - t) : 0))
        for (let i = 0; i < n; i++) {
          if (i) {
            const [u, v, w] = at(i / n)
            lit.turned([[v - 0.17, 0.01], [v - 0.09, 0.07], [v, 0.02]].map(([y, r]) => [y, r, r, u, w]), 0xffe3a0, 4)
          }
          if (i % 2 === 0) g.limb([[...at(i / n), 0.012], [...at(min(1, (i + 2) / n)), 0.012]], 0x22262a, 3)
        }
      }
    },
    // พลัส เพชรเกษม beside Big C Extra, the tallest house of this end of the town: thirty storeys in two wings at a right
    // angle, 75 and 49 m long, white, greys and brown in steps; cars behind upright slats in the five lowest, rooms of glass,
    // a pool and a garden at the top. After the plans of its floors and the pictures its builder took of it in December 2026.
    // (The middle is that of the long wing: x runs along it to the east, z to the street)
    plus(g, ink, b, s, { hull, big, lit, hold }) {
      const PAINT = { w: 0xe8e6e1, g: 0x8c8f94, d: 0x595c62, n: 0x7b6050, t: 0xb18860 },
        PALE = 0xefede8,
        DARK = 0x33373c,
        TEAL = 0x3f7f8c,
        [W0, W1, N, S] = [-37.5, 37.9, -7, 6.9], // the long wing
        [X0, Z1] = [23.9, 41.9], // the short one: its wall to the west, its end at the street
        F = 16,
        up = (j) => F + j * 2.95, // the floor of the flats of storey j + 6
        both = (x, z, turn) => [g, hull, lit].forEach((q) => q.at(x, 0, z, 1, turn)),
        flat = (l, r, y0, y1, z, color, q = hull) => q.quad([l, y0, z], [r, y0, z], [r, y1, z], [l, y1, z], color)
      // A wall n storeys high that looks the way of `turn`; its left end is at x, z. Every piece of it: from, to, what it is and
      // how it is painted. w: a window in each storey, b: a balcony, s: the small window of a passage; the paint from the top
      // down, so many storeys of each colour. Without any: fields with slanting edges, [colour, where it ends at the left, at
      // the right], of the height one
      const wall = (x, z, turn, n, pieces, top = up(n)) => {
        both(x, z, turn)
        for (const [l, r, what, paint] of pieces) {
          if (!what) {
            let [p, q] = [top, top]
            for (const [c, a, e] of paint) {
              const [u, v] = [mix(F, top, a), mix(F, top, e)]
              hull.quad([l, u, 0.12], [r, v, 0.12], [r, q, 0.12], [l, p, 0.12], PAINT[c])
              ;[p, q] = [u, v]
            }
            continue
          }
          if (what === 'b') {
            flat(l, r, F, top, 0.05, DARK)
            for (let j = 0; j < n; j++) {
              flat(l, r, up(j) - 0.26, up(j) + 0.06, 0.3, PALE)
              flat(l, r, up(j) + 0.06, up(j) + 1, 0.26, dice(j, l, 3) < 0.5 ? 0x8193a0 : 0x74869a)
              if (dice(j, l, 7) < 0.5) flat(mix(l, r, 0.12), mix(l, r, 0.6), up(j) + 1, up(j) + 2.2, 0.08, 0x5d6c79, g)
            }
            for (const u of [l, r]) block(hull, u - 0.09, u + 0.09, F, top, 0, 0.42, PALE)
            continue
          }
          let j = n
          for (const [, c, k] of paint.matchAll(/([a-z])(\d+)/g)) {
            const from = max(0, j - k)
            flat(l, r, up(from), j === n ? top : up(j), 0.12, PAINT[c])
            j = from
          }
          const [m, w] = [(l + r) / 2, what === 'w' ? 0.78 : 0.42]
          for (let i = 0; i < n; i++) {
            flat(m - w, m + w, up(i) + 0.9, up(i) + 2.25, 0.17, dice(i, l, 5) < 0.3 ? 0x6c7f8f : 0x47545f)
            flat(m - w - 0.07, m + w + 0.07, up(i) + 0.8, up(i) + 0.9, 0.2, PALE, g)
            if (what === 'w') flat(m + w * 0.3, m + w * 0.3 + 0.06, up(i) + 0.9, up(i) + 2.25, 0.19, 0xdfe0de, g)
          }
        }
      }
      // flats side by side from x on, each with its window and its balcony; of every two the balconies lie together
      const flats = (x, list, first = 0) =>
        list.flatMap((paint, i) => {
          const l = x + i * 5.25
          return (i + first) % 2 ? [[l, l + 2.5, 'b'], [l + 2.5, l + 5.25, 'w', paint]] : [[l, l + 2.75, 'w', paint], [l + 2.75, l + 5.25, 'b']]
        })
      // ---- the long wing: to the street, its end, to the back ----
      wall(W0, S, 0, 24, [
        ...flats(0.3, ['d5g9w6g4', 'g3w12g9'], 1),
        [10.8, 14, 's', 'g6w18'],
        ...flats(14, ['w9g7w8', 'd7w9g8', 'g11w8d5', 'w6g10w8', 'd8w10g6', 'g5w11g8', 'w10d6g8'], 1),
        [50.75, 54.4, 'w', 'g8w16'],
        [54.4, 58, 'w', 'w12g12'],
        [58, 61.4, 's', 'n24'],
      ])
      wall(W0, N, -PI / 2, 24, [
        [0, 5.5, '', [['d', 0.84, 0.9], ['g', 0.66, 0.72], ['w', 0.16, 0.22], ['d', 0, 0]]],
        [5.5, 7.3, 's', 'd24'],
        [7.3, 9.3, '', [['d', 0.78, 0.82], ['n', 0.66, 0.68], ['w', 0.3, 0.35], ['n', 0.06, 0.1], ['g', 0, 0]]],
        [9.3, 13.9, '', [['d', 0.88, 1], ['w', 0.36, 0.46], ['n', 0.12, 0.22], ['t', 0.04, 0.1], ['g', 0, 0]]],
      ])
      for (const j of [22, 23]) block(hull, 0, 13.9, up(j) - 0.25, up(j) + 0.15, 0.1, 0.5, PALE)
      const LIFTS = F + 77.6 // (so high are the walls round the lifts)
      wall(W1, N, PI, 24, [[12.4, 12.7, '', [['w', 0, 0]]], ...flats(12.7, ['w8g9w7', 'd6w11g7', 'g9w7d8', 'w12g6w6', 'g5d7w12', 'w7g12w5', 'd9w8g7', 'g8w9g7', 'w10g5d9', 'g7w13g4', 'w6d8w10', 'g10w8g6'], 1)])
      wall(W1, N, PI, 24, [
        [0, 1.8, 's', 'w24'],
        [1.8, 7.2, '', [['d', 0.86, 0.82], ['g', 0.66, 0.6], ['w', 0.34, 0.3], ['n', 0.12, 0.06], ['g', 0, 0]]],
        [7.2, 12.4, '', [['g', 0.8, 0.76], ['w', 0.52, 0.44], ['t', 0.4, 0.34], ['w', 0, 0]]],
      ], LIFTS)
      // ---- the short wing: to the long one's street side, its end, to the east ----
      wall(X0, S, -PI / 2, 22, [
        [0, 1.5, 's', 'n22'],
        [1.5, 4.3, 'w', 'w15g7'],
        [4.3, 6.9, 'b'],
        [6.9, 9.8, 'w', 'g6w10g6'],
        [9.8, 13.3, 'b'],
        [13.3, 15.8, 'b'],
        [15.8, 18.6, 'w', 'g11w11'],
        [18.6, 20.3, 's', 'd6g5w6n5'],
        [20.3, 22.5, '', [['d', 0.9, 0.97], ['w', 0.6, 0.67], ['n', 0.32, 0.4], ['g', 0.12, 0.17], ['n', 0, 0]]],
        ...flats(22.5, ['d7g8w7', 'w7d5g7w3'], 1),
        [33, 35, 's', 'g22'],
      ])
      wall(X0, Z1, 0, 22, [
        [0, 5.3, '', [['g', 0.7, 0.76], ['w', 0.46, 0.52], ['n', 0.3, 0.36], ['w', 0.1, 0.14], ['g', 0, 0]]],
        [5.3, 7.3, 's', 'd22'],
        [7.3, 14, '', [['w', 0.84, 0.76], ['d', 0.62, 0.54], ['g', 0.42, 0.34], ['w', 0.2, 0.12], ['n', 0, 0]]],
      ])
      wall(W1, Z1, PI / 2, 22, [
        ...flats(0, ['w7g4d11', 'g6w10d6', 'd6g9w7', 'd4w9g9', 'w11g8w3', 'g9d6w7', 'g9w8g5', 'w11g4d7']),
      ])
      wall(W1, Z1, PI / 2, 24, [
        [42, 47.1, '', [['d', 0.78, 0.8], ['g', 0.6, 0.63], ['w', 0.24, 0.27], ['n', 0, 0]]],
        [47.1, 48.9, 's', 'w24'],
      ], LIFTS)
      // ---- the top of the short wing: three storeys of glass between white slabs that swing in and out, a terrace with the pool ----
      const TOP = up(22), // (here the flats end)
        LONG = up(24)
      for (const [x, z, turn, l, r, n, out] of [
        [X0, S, -PI / 2, 1.5, 18.6, 12, (t, k) => 0.55 + 1.15 * (0.5 + 0.5 * sin(2 * PI * t * 1.25 + k * 1.9))],
        [W1, Z1, PI / 2, 31.5, 42, 1, () => 0.35],
      ]) {
        both(x, z, turn)
        for (let k = 0; k < 4; k++) {
          const y = TOP + k * 2.95,
            [y0, y1] = [y - 0.2, y + (k ? 0.5 : 0.25)]
          for (let i = 0; i < n; i++) {
            const [p, q] = [i / n, (i + 1) / n],
              [u, v, a, e] = [mix(l, r, p), mix(l, r, q), out(p, k), out(q, k)]
            hull.quad([u, y0, a], [v, y0, e], [v, y1, e], [u, y1, a], PALE)
            hull.quad([u, y0, -0.1], [v, y0, -0.1], [v, y0, e], [u, y0, a], 0xd3d1cb)
            hull.quad([u, y1, a], [v, y1, e], [v, y1, -0.1], [u, y1, -0.1], PALE)
          }
          if (k === 3) continue
          flat(l, r, y1, y + 2.75, 0.2, k ? TEAL : 0x6a9aa0)
          flat(l, r, y + 2.55, y + 2.72, 0.22, 0xffe2b0, lit)
          for (let i = 0; i <= 11; i++) flat(mix(l, r, i / 11) - 0.05, mix(l, r, i / 11) + 0.05, y1, y + 2.75, 0.24, 0xc9d3d6, g)
        }
      }
      both(0, 0, 0)
      const DECK = TOP + 2.9
      block(hull, X0, W1, DECK - 0.2, DECK, S - 0.5, Z1, 0xcbc6bb)
      // (round the terrace a white wall one storey high, and glass on it)
      for (const [x0, x1, z0, z1] of [[W1 - 0.3, W1 + 0.4, 11, Z1 + 0.4], [X0 - 0.4, W1 + 0.4, Z1 - 0.3, Z1 + 0.4], [X0 - 0.4, X0 + 0.3, S + 22.5, Z1 + 0.4]]) {
        block(hull, x0, x1, TOP, DECK + 0.9, z0, z1, PALE)
        if (x1 - x0 > z1 - z0) for (const e of [1, -1]) flat(e > 0 ? x0 : x1, e > 0 ? x1 : x0, DECK + 0.9, DECK + 1.9, e > 0 ? z1 - 0.1 : z1 - 0.14, 0xa6bcc4)
      }
      sheetAcross(hull, [[22, 32.6], [22.4, 36], [24, 39.4], [27.5, 41.6], [31.5, 43.1], [35, 43]].map(([x, z]) => [x, z]), DECK + 0.35, DECK + 0.95, PALE)
      for (const [x0, x1, z0, z1] of [[31.8, 37.2, 12, 41], [24.8, 31.8, 33, 39]]) hull.quad([x0, DECK + 0.05, z1], [x1, DECK + 0.05, z1], [x1, DECK + 0.05, z0], [x0, DECK + 0.05, z0], 0x4fb3cd)
      // the gymnasium behind it, the stairs, and a deck that hangs out from them
      block(hull, X0 + 0.2, 31.4, DECK, TOP + 8.7, S - 2, 25.4, TEAL)
      block(hull, X0 - 0.5, 32.5, TOP + 8.85, TOP + 9.6, S - 3, 26.2, PALE)
      rowOf(8, S, 25, (z) => block(g, 31.38, 31.5, DECK, TOP + 8.8, z - 0.05, z + 0.05, 0xc9d3d6))
      block(hull, X0 - 0.15, 30, TOP, TOP + 13, S + 18.6, S + 22.5, PAINT.d)
      block(hull, X0 - 0.2, 30.1, TOP + 13, TOP + 13.4, S + 18.5, S + 22.6, PALE)
      block(hull, 24.6, 30.4, TOP + 8.9, TOP + 9.6, S + 22.5, S + 28.6, 0x3a3e43)
      for (const [x0, x1, z0, z1] of [[24.6, 30.4, S + 28.5, S + 28.58], [24.6, 24.7, S + 22.5, S + 28.6], [30.3, 30.4, S + 22.5, S + 28.6]]) block(hull, x0, x1, TOP + 9.6, TOP + 10.6, z0, z1, 0x9fb6bf)
      // ---- round the lifts, and the long drum on top ----
      block(hull, 25.5, W1 - 0.05, LONG, LIFTS, N + 0.05, 1.5, PAINT.d)
      const ring = (k) => {
        const [c, z] = [(25.5 + W1) / 2, 7.5],
          r = (W1 - 25.5) / 2 + k
        return [[c + r, N - k], [c - r, N - k], ...Array.from({ length: 9 }, (_, i) => [c - r * cos((i / 8) * PI), z + r * sin((i / 8) * PI)])]
      }
      for (const [k, y0, y1, color] of [[0.35, LIFTS - 0.4, LIFTS + 0.3, PALE], [0, LIFTS + 0.3, LIFTS + 6, 0x74777d], [0.3, LIFTS + 6, LIFTS + 6.5, PALE]]) hull.skin([y0, y1].map((y) => ring(k).map(([x, z]) => [x, y, z])), color)
      for (const [x, z] of [...ring(0.12).slice(2, 11), [W1 + 0.1, 2], [W1 + 0.1, -3], [25.4, 2], [25.4, -3], [29.6, N - 0.1], [33.8, N - 0.1]]) hull.box(x, LIFTS + 3.1, z, 0.4, 5.9, 0.4, PALE)
      for (const [x, z] of [[26.4, 4], [26.9, 9.5], [31.7, 12.6], [36.5, 9.5], [37, 4]]) block(hull, x - 0.35, x + 0.35, LONG, LIFTS, z - 0.35, z + 0.35, PALE)
      // ---- the garden on the long wing: lawn, a path, trees, a round room with a terrace on it, and a white frame along the street side ----
      hull.quad([W0, LONG, S], [25.6, LONG, S], [25.6, LONG, N], [W0, LONG, N], 0x6f9a4f)
      for (const [x0, x1, z0, z1] of [[W0, 25.5, S - 0.1, S + 0.4], [W0, 25.5, N - 0.4, N + 0.1], [W0 - 0.4, W0 + 0.1, N - 0.4, S + 0.4]]) block(hull, x0, x1, LONG - 0.3, LONG + 1, z0, z1, PALE)
      for (const [x0, x1, z] of [[-33, 21, -3.6], [-14, 21, 2.6]]) hull.quad([x0, LONG + 0.04, z + 0.9], [x1, LONG + 0.04, z + 0.9], [x1, LONG + 0.04, z - 0.9], [x0, LONG + 0.04, z - 0.9], 0xd9d4c8)
      for (let i = 0; i < 9; i++) {
        const [x, z, k] = [-31 + i * 6.1 + 2 * dice(i, 3, 1), (i % 2 ? -5.2 : 0.2) + 1.2 * dice(i, 3, 2), 0.8 + 0.5 * dice(i, 3, 3)]
        block(hull, x - 0.1, x + 0.1, LONG, LONG + 2 * k, z - 0.1, z + 0.1, 0x6a5238)
        hull.turned([[LONG + 1.5 * k, 0.5 * k, 0.5 * k, x, z], [LONG + 2.5 * k, 1.6 * k, 1.5 * k, x, z], [LONG + 3.6 * k, 1.1 * k, 1.2 * k, x, z], [LONG + 4.2 * k, 0.2, 0.2, x, z]], i % 3 ? 0x4f7d3a : 0x62903f, 6)
      }
      hull.turned([[LONG, 6.1, 3.5, -22, 3.2], [LONG + 3.5, 6.3, 3.7, -22, 3.2]], 0x666a70, 12)
      hull.turned([[LONG + 3.5, 6.7, 4, -22, 3.2], [LONG + 4.1, 6.7, 4, -22, 3.2]], PALE, 12)
      for (let i = 0; i < 7; i++) block(hull, -17.9 + i * 5.3, -17.3 + i * 5.3, LONG, LONG + 4.7, S - 0.2, S + 0.35, PALE)
      block(hull, -17.9, 14.6, LONG + 4.5, LONG + 5.2, S - 0.25, S + 0.4, PALE)
      // ---- the five lowest storeys: a dark hall for cars that stands out a little, upright slats before it; a garden on the part
      // that fills the corner between the wings ----
      const [P0, P1, PN, PS, Q0, QZ, QS] = [-38.4, 39.3, -7.9, 7.8, 22.7, 42.3, 20.5]
      for (const [x0, x1, z0, z1] of [[P0, P1, PN, PS], [Q0, P1, PS - 0.1, QZ], [13.6, Q0 + 0.1, PS - 0.1, QS]]) {
        block(hull, x0, x1, 4.9, F, z0, z1, DARK)
        block(hull, x0 - 0.15, x1 + 0.15, F - 0.1, F + 0.35, z0 - 0.15, z1 + 0.15, PALE)
        hold(x0, x1, z0, z1, F)
      }
      hull.quad([14, F + 0.4, QS - 0.4], [Q0 + 1, F + 0.4, QS - 0.4], [Q0 + 1, F + 0.4, PS], [14, F + 0.4, PS], 0x6f9a4f)
      for (const [x, z] of [[15.5, 18.6], [18.8, 19], [22, 18.4]]) {
        block(hull, x - 0.1, x + 0.1, F, F + 2, z - 0.1, z + 0.1, 0x6a5238)
        hull.turned([[F + 1.4, 0.5, 0.5, x, z], [F + 2.4, 1.5, 1.4, x, z], [F + 3.6, 1, 1, x, z], [F + 4.1, 0.2, 0.2, x, z]], 0x4f7d3a, 6)
      }
      for (const [x, z, turn, long, color] of [
        [P0, PS, 0, 52, (i) => (i % 9 < 7 ? 0x8b7262 : 0xbfb6aa)],
        [P0, PN, -PI / 2, 15.7, (i) => (i % 5 < 3 ? 0xd9d6cf : 0x8b7262)],
        [P1, PN, PI, 77.7, (i) => (i % 13 < 9 ? 0xd9d6cf : 0x8b7262)],
        [P1, QZ, PI / 2, 50.2, (i) => (i % 11 < 6 ? 0x8b7262 : 0xd9d6cf)],
        [Q0, QZ, 0, 16.6, () => 0x8b7262],
        [Q0, QS, -PI / 2, 21.8, (i) => (i < 7 ? 0xd9d6cf : 0x8b7262)],
        [13.6, PS, -PI / 2, 12.7, () => 0xdcdad4],
        [13.6, QS, 0, 9.1, () => 0xdcdad4],
      ]) {
        both(x, z, turn)
        const n = Math.floor(long / 1.15)
        for (let i = 0; i < n; i++) {
          const l = ((i + 0.16) * long) / n,
            r = ((i + 0.84) * long) / n,
            cut = 6.6 + 7 * dice(i, long * 10, 2)
          flat(l, r, 5, cut, 0.14, color(i))
          flat(l, r, cut + 0.9, F - 0.1, 0.14, color(i))
        }
      }
      both(0, 0, 0)
      // on the ground: cars stand between thick piers; the hall at the street is of glass
      block(hull, W0 - 0.05, X0, 0, 4.95, N - 0.05, S + 0.05, 0x45484b)
      block(hull, 14.4, X0, 0, 4.95, S, QS - 0.8, 0x45484b)
      for (let i = 0; i < 10; i++) for (const [z, d] of [[PS - 0.55, 1], [PN + 0.55, 1]]) if (z < 0 || i < 7) block(hull, P0 + 0.3 + i * 8.05, P0 + 1.5 + i * 8.05, 0, 4.95, z - d / 2, z + d / 2, 0xc9c8c4)
      for (const z of [PS + 2, QS - 1.2]) block(hull, 13.7, 14.9, 0, 4.95, z - 0.5, z + 0.5, 0xc9c8c4)
      block(hull, X0 - 0.06, W1 + 0.06, 0, 4.95, S, Z1 + 0.06, TEAL)
      for (const [x, z, turn, long] of [[X0 - 0.06, Z1 + 0.06, 0, 14.1], [W1 + 0.06, Z1 + 0.06, PI / 2, 35], [X0 - 0.06, QS, -PI / 2, 21.4]]) {
        both(x, z, turn)
        flat(0, long, 4.2, 4.6, 0.05, 0xffe2b0, lit)
        flat(0, long, 0, 0.35, 0.04, 0x2f3337)
        rowOf(Math.round(long / 1.75), 0, long, (x) => flat(x - 0.05, x + 0.05, 0.3, 4.9, 0.07, 0xd6dcdd, g))
      }
      both(0, 0, 0)
      // the name over the hall
      block(hull, 26.6, 35.4, 10.6, 14.9, QZ, QZ + 0.35, 0xf4f3ef)
      big.words('bold', 'พลัส', 31, 12.55, QZ + 0.36, 1.25, 0x152642, { deep: 0.1, coarse: 2 })
      for (let i = 0; i < 8; i++) hull.quad([27.6 + i * 0.85, 12.1 + 0.16 * sin(i), QZ + 0.38], [28.45 + i * 0.85, 12.1 + 0.16 * sin(i + 1), QZ + 0.38], [28.45 + i * 0.85, 12.26 + 0.16 * sin(i + 1), QZ + 0.38], [27.6 + i * 0.85, 12.26 + 0.16 * sin(i), QZ + 0.38], 0x19a7b0)
      big.words('bold', 'เพชรเกษม', 31, 11.1, QZ + 0.36, 0.62, 0xef8a22, { deep: 0.08, coarse: 2 })
    },
    // the large board on a steel frame beside its plot: a picture of the tower and its name
    billboard(g, ink, b, { wide: W, high: H }, { hull, big, hold }) {
      const X = W / 2,
        y = 2.6,
        at = (u) => -X + W * u,
        up = (v) => y + H * v
      hoarding(g, -X, X, y, y + H, 0, 0x1f63b5)
      for (const [v0, v1, c] of [[0, 0.3, 0x7fb0da], [0.3, 0.6, 0x3f7fc4], [0.6, 1, 0x1f63b5]]) hull.quad([-X, up(v0), 0.05], [X, up(v0), 0.05], [X, up(v1), 0.05], [-X, up(v1), 0.05], c)
      hull.quad([X, y, -0.13], [-X, y, -0.13], [-X, y + H, -0.13], [X, y + H, -0.13], 0x5d6266)
      // (its two wings, lighter and darker bays by turns)
      for (const [u0, u1, n, f] of [[0.22, 0.44, 6, (t) => 0.72 + 0.24 * sin(min(1, t * 1.9) * 1.57) - 0.06 * t], [0.46, 0.74, 7, (t) => 0.58 + 0.16 * t]])
        for (let i = 0; i < n; i++) {
          const [l, r] = [mix(u0, u1, i / n), mix(u0, u1, (i + 0.92) / n)]
          hull.quad([at(l), up(0.02), 0.07], [at(r), up(0.02), 0.07], [at(r), up(f((i + 1) / n)), 0.07], [at(l), up(f(i / n)), 0.07], i % 2 ? 0xa9cbe2 : 0x5f93bd)
        }
      big.words('bold', 'พลัส', at(0.87), up(0.78), 0.08, H * 0.1, 0xffffff, { deep: 0.05, coarse: 2 })
      hull.quad([at(0.79), up(0.735), 0.07], [at(0.95), up(0.735), 0.07], [at(0.95), up(0.75), 0.07], [at(0.79), up(0.75), 0.07], 0x35c0c8)
      big.words('bold', 'เพชรเกษม', at(0.87), up(0.66), 0.08, H * 0.05, 0xf0803a, { deep: 0.05, coarse: 2 })
      for (const x of [-X * 0.8, 0, X * 0.8]) {
        block(hull, x - 0.18, x + 0.18, 0, y + H * 0.8, -0.9, -0.55, 0x6d7276)
        hold(x - 0.3, x + 0.3, -1, 0.2, 3)
      }
    },
    // โอ๊ควูด เซ็นทรัล หาดใหญ่, which opens at the beginning of 2027: a slim slab beside Central, black between pale fins, a wall
    // of cream panels to the south-east, copper at its foot and on its roof
    oakwood(g, ink, b, { wide: W, deep: D, high: H }, { hull, big, lit }) {
      const BLACK = 0x23262b,
        CREAM = 0xf0e6cd,
        FIN = 0xdcd2c3,
        WHITE = 0xe9e6df,
        COPPER = 0xb06f3d,
        GLASS = 0x46535e,
        SHINE = 0x5f6d78,
        F = 14, // (here the tower begins, on a foot of its own)
        up = (j) => F + 0.55 + j * 3.15
      for (const s of [1, -1]) {
        for (const q of [g, hull, lit, big]) q.at(0, 0, 0, 1, s > 0 ? 0 : PI)
        const z = D / 2,
          // (x runs from the south-eastern end on the front, and the other way round at the back)
          at = (x) => s * (x - W / 2),
          pane = (x0, x1, j, q = 0) => {
            const [l, r] = [at(x0), at(x1)].sort((m, n) => m - n)
            hull.quad([l, up(j) + 0.25, z + 0.16], [r, up(j) + 0.25, z + 0.16], [r, up(j) + 2.35, z + 0.16], [l, up(j) + 2.35, z + 0.16], dice(q, j, s + 5) < 0.3 ? SHINE : GLASS)
          }
        block(hull, -W / 2 - 0.1, W / 2 + 0.1, F, H, z, z + 0.12, BLACK)
        // pale strips from top to bottom, a column of windows between every two, and a corner of two windows at the near end
        for (let i = 0; i < 9; i++) {
          block(hull, at(4.6 + i * 4.25), at(6.65 + i * 4.25), F, H - 0.1, z + 0.1, z + 0.5, FIN)
          g.quad([at(5.62 + i * 4.25) - 0.03, F, z + 0.51], [at(5.62 + i * 4.25) + 0.03, F, z + 0.51], [at(5.62 + i * 4.25) + 0.03, H, z + 0.51], [at(5.62 + i * 4.25) - 0.03, H, z + 0.51], 0xbfb5a6)
        }
        for (let j = 0; j < 13; j++) {
          for (let i = 0; i < 8; i++) pane(6.8 + i * 4.25, 8.7 + i * 4.25, j, i)
          pane(0.1, 2.3, j, 9)
          pane(2.7, 4.3, j, 10)
          // (balconies at the far one)
          block(hull, at(W - 3.5), at(W + 0.1), up(j) - 0.25, up(j) + 0.12, z + 0.1, z + 0.75, BLACK)
          pane(W - 3.3, W - 0.3, j, 11)
          block(g, at(W - 3.5), at(W + 0.1), up(j) + 0.12, up(j) + 1.05, z + 0.68, z + 0.74, 0x6d7a84)
        }
        // the edge of the roof, glass on it
        block(hull, -W / 2 - 0.2, W / 2 + 0.2, H - 0.1, H + 0.35, z - 0.5, z + 0.55, WHITE)
        for (const d of [0, 0.08]) {
          const p = [[-W / 2, H + 0.35, z + 0.3 - d], [W / 2, H + 0.35, z + 0.3 - d], [W / 2, H + 1.45, z + 0.3 - d], [-W / 2, H + 1.45, z + 0.3 - d]]
          hull.quad(...(d ? [p[1], p[0], p[3], p[2]] : p), 0xa9bcc6)
        }
        // the foot: a glass hall, and over it three storeys of copper panels with dark strips between them
        block(hull, -W / 2 - 0.9, W / 2 + 0.9, 4.3, 14, z, z + 0.3, 0x2b2622)
        for (let i = 0, n = 12, w = (W + 1.8) / n; i < n; i++) {
          const x = -W / 2 - 0.9 + i * w,
            far = s * (x + w / 2) > 2 ? 0.55 : 0
          block(hull, x + 0.55, x + w - 0.55, 4.35, 13.85, z + 0.1, z + 0.7 + far, i % 3 ? COPPER : 0xc07a44)
          for (const u of [0.33, 0.67]) block(g, x + 0.55 + (w - 1.1) * u - 0.03, x + 0.55 + (w - 1.1) * u + 0.03, 4.4, 13.8, z + 0.7 + far, z + 0.72 + far, 0x8a5630)
          g.quad([x + w - 0.4, 4.7, z + 0.34], [x + w + 0.4, 4.7, z + 0.34], [x + w + 0.4, 7.5, z + 0.34], [x + w - 0.4, 7.5, z + 0.34], 0x8d999e)
        }
        for (const y of [4.05, 13.85]) block(hull, -W / 2 - 1, W / 2 + 1, y, y + 0.3, z, z + 0.95, 0x2b2622)
        block(hull, -W / 2, W / 2, 0.2, 4.1, z, z + 0.1, 0x3b464c)
        block(lit, -W / 2, W / 2, 3.5, 3.85, z + 0.1, z + 0.14, 0xe6c88e)
        rowOf(15, -W / 2, W / 2, (x) => block(g, x - 0.1, x + 0.1, 0, 4.1, z + 0.08, z + 0.3, BLACK))
        if (s > 0) {
          block(hull, -4, 9, 4.0, 4.3, z, z + 3.6, 0x3a3029)
          for (const x of [-3.6, 8.6]) block(g, x - 0.15, x + 0.15, 0, 4, z + 3.1, z + 3.4, BLACK)
        }
      }
      for (const q of [g, hull, lit, big]) q.at()
      // ---- the copper box over the back half of the roof, its name on both long sides; a glass room before it ----
      const [c0, c1, d0, d1, Y] = [-W / 2 - 0.9, W / 2 - 7.5, -D / 2 - 0.5, 0.6, H + 2.1]
      block(hull, c0 + 1.6, c1 - 1, H, Y, d0 + 1, d1 - 1, BLACK)
      block(hull, c0, c1, Y, Y + 4.9, d0, d1, COPPER)
      rowOf(17, c0 + 2, c1 - 2, (x) => {
        for (const [q, e] of [[d1, 1], [d0, -1]]) block(g, x - 0.05, x + 0.05, Y, Y + 4.9, q, q + e * 0.05, 0x8f5930)
      })
      rowOf(3, d0 + 2.2, d1 - 2.2, (x) => block(g, c0 - 0.05, c0, Y, Y + 4.9, x - 0.05, x + 0.05, 0x8f5930))
      big.words('hand', 'Oakwood', c0 + 9, Y + 1.35, d1 + 0.1, 2.9, 0xfdfaf2, { deep: 0.2, coarse: 2 })
      big.at(0, 0, 0, 1, PI)
      big.words('hand', 'Oakwood', -c0 - 9, Y + 1.35, -d0 + 0.1, 2.9, 0xfdfaf2, { deep: 0.2, coarse: 2 })
      big.at()
      block(hull, W * 0.14, W * 0.42, H, H + 3.1, 0.7, D / 2 - 1.4, 0x6f818d)
      block(hull, W * 0.13, W * 0.43, H + 3.1, H + 3.6, 0.6, D / 2 - 0.9, BLACK)
      rowOf(8, W * 0.145, W * 0.415, (x) => block(g, x - 0.06, x + 0.06, H, H + 3.1, D / 2 - 1.42, D / 2 - 1.34, WHITE))
      // the two ends
      for (const s of [-1, 1]) {
        for (const q of [g, hull, lit, big]) q.at(0, 0, 0, 1, (s * PI) / 2)
        const z = W / 2
        // one of cream panels, three side by side, and the corner windows towards the road; the other one black
        const e = s < 0 ? D / 2 - 3.7 : -D / 2
        block(hull, -D / 2, D / 2, F, H, z, z + 0.12, BLACK)
        if (s < 0) block(hull, -D / 2, e, F, H, z + 0.1, z + 0.34, CREAM)
        for (let j = 0; j < 13; j++) {
          if (s < 0) block(g, -D / 2, e, up(j) - 0.1, up(j) - 0.02, z + 0.33, z + 0.36, 0xb9ae98)
          hull.quad([e + 0.5, up(j) + 0.25, z + 0.16], [e + 3.6, up(j) + 0.25, z + 0.16], [e + 3.6, up(j) + 2.35, z + 0.16], [e + 0.5, up(j) + 2.35, z + 0.16], dice(j, s + 2, 5) < 0.4 ? SHINE : GLASS)
          if (s > 0) hull.quad([1.5, up(j) + 0.25, z + 0.16], [3.4, up(j) + 0.25, z + 0.16], [3.4, up(j) + 2.35, z + 0.16], [1.5, up(j) + 2.35, z + 0.16], GLASS)
        }
        if (s < 0) for (const k of [1, 2]) block(g, mix(-D / 2, e, k / 3) - 0.04, mix(-D / 2, e, k / 3) + 0.04, F, H, z + 0.33, z + 0.36, 0xb9ae98)
        block(hull, -D / 2 - 0.2, D / 2 + 0.2, H - 0.1, H + 0.35, z - 0.5, z + 0.55, WHITE)
        block(hull, -D / 2 - 0.9, D / 2 + 0.9, 4.3, 14, z, z + 0.3, 0x2b2622)
        // copper all over but for the corner, its name on a dark board
        const [c0, c1] = s < 0 ? [-D / 2 - 0.9, D / 2 - 2.4] : [-D / 2 + 2.4, D / 2 + 0.9]
        block(hull, c0, c1, 4.35, 13.85, z + 0.1, z + 0.7, COPPER)
        rowOf(8, c0 + 1.2, c1 - 1.2, (x) => block(g, x - 0.03, x + 0.03, 4.4, 13.8, z + 0.7, z + 0.72, 0x8a5630))
        if (s < 0) {
          block(hull, c0 + 1, c0 + 9.4, 10.9, 13.1, z + 0.7, z + 0.82, 0x2b2622)
          big.words('hand', 'Oakwood', c0 + 5.2, 11.35, z + 0.84, 1.15, 0xfaf6ee, { deep: 0.1, coarse: 3 })
        }
        block(hull, -D / 2, D / 2, 0.2, 4.1, z, z + 0.1, 0x3b464c)
        block(lit, -D / 2, D / 2, 3.5, 3.85, z + 0.1, z + 0.14, 0xe6c88e)
      }
      for (const q of [g, hull, lit, big]) q.at()
      // the name once more, standing on the ground at the corner
      block(hull, -W / 2 - 0.6, -W / 2 + 6.4, 0, 0.45, D / 2 + 2.6, D / 2 + 3.3, 0x3a3029)
      ink.words('hand', 'Oakwood', -W / 2 + 2.9, 0.55, D / 2 + 3, 1.15, 0xf6f2e8, { deep: 0.16 })
    },
    // the new parking block of the hospital, as the picture from space of 30 November 2025 shows it: decks behind white
    // parapets, two yellow sails in front, purple glass under a yellow roof that is vaulted like a wave, and in the roof an
    // open pitch. What the walls look like near the ground is not known. (at: the middle of the house; the front: south)
    decks(g, ink, b, { wide: W, deep: D }, { hull }) {
      const YELLOW = [0xdfae55, 0xd8a64c],
        PURPLE = 0x5a4a9c,
        WHITE = 0xe6e6e2,
        DARK = 0x3c444c,
        L = W / 2,
        Z = D / 2,
        vault = (x) => {
          const q = (t) => Math.sqrt(max(0, 1 - t * t))
          return x < -26 ? 27 + 9 * q((x + 26) / (L + 1.6 - 26)) : x < 7 ? 36 : x < 20 ? 36 + 5 * q((x - 20) / 13) : 25.5 + 15.5 * q((x - 20) / (L + 1.6 - 20))
        },
        edges = [...Array.from({ length: 7 }, (_, i) => -L - 1.6 + (L + 1.6 - 26) * (1 - cos((i / 6) * (PI / 2)))), -24, -3, 7, ...Array.from({ length: 6 }, (_, i) => 20 - 13 * cos(((i + 1) / 6) * (PI / 2))), ...Array.from({ length: 9 }, (_, i) => 20 + (L + 1.6 - 20) * sin(((i + 1) / 9) * (PI / 2)))],
        [p0, p1] = [-12.5, 12.5] // (the pitch lies between x -24 and -3)
      for (let i = 0; i + 1 < edges.length; i++) {
        const [u, v] = [edges[i], edges[i + 1]],
          [y0, y1] = [vault(u), vault(v)],
          c = YELLOW[i % 2],
          strip = (z0, z1) => {
            hull.quad([u, y0, z1], [v, y1, z1], [v, y1, z0], [u, y0, z0], c)
            hull.quad([u, y0 - 0.6, z0], [v, y1 - 0.6, z0], [v, y1 - 0.6, z1], [u, y0 - 0.6, z1], 0xb9b3a4)
          }
        if (u === -24) {
          strip(-Z - 1.2, p0)
          strip(p1, Z + 1.2)
        } else strip(-Z - 1.2, Z + 1.2)
        for (const s of [-1, 1]) {
          const z = s * (Z + 1.2),
            f = [[u, y0 - 0.6, z], [v, y1 - 0.6, z], [v, y1, z], [u, y0, z]]
          hull.quad(...(s > 0 ? f : [f[1], f[0], f[3], f[2]]), 0xe8c176)
          // the glass below it
          const w = s * (Z + 0.5),
            d = [[u, 22.6, w], [v, 22.6, w], [v, max(22.7, y1 - 0.6), w], [u, max(22.7, y0 - 0.6), w]]
          hull.quad(...(s > 0 ? d : [d[1], d[0], d[3], d[2]]), i % 3 === 1 ? 0x7d78b0 : PURPLE)
        }
      }
      // the pitch, a low wall and a fence round it
      const flat = (x0, x1, z0, z1, y, c) => hull.quad([x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0], c)
      flat(-24, -3, p0, p1, 34.6, 0x2c6650)
      flat(-24, -18.6, p0, p1, 34.64, 0x9a3c3a)
      for (const [x0, x1, z0, z1] of [[-18.5, -18.3, p0, p1], [-3.5, -3.3, p0, p1], [-18.4, -3.4, -0.1, 0.1], [-18.4, -3.4, p0 + 0.3, p0 + 0.5], [-18.4, -3.4, p1 - 0.5, p1 - 0.3]]) flat(x0, x1, z0, z1, 34.68, 0xe9ece6)
      for (let i = 0; i < 20; i++) {
        const [a, c] = [(i / 20) * 2 * PI, ((i + 1) / 20) * 2 * PI],
          at = (t, r) => [-10.9 + r * cos(t), 34.68, r * sin(t)]
        hull.quad(at(c, 2.9), at(c, 3.1), at(a, 3.1), at(a, 2.9), 0xe9ece6)
      }
      for (const [x0, x1, z0, z1] of [[-24.3, -24, p0, p1], [-3, -2.7, p0, p1], [-24.3, -2.7, p0 - 0.3, p0], [-24.3, -2.7, p1, p1 + 0.3]]) block(hull, x0, x1, 34.5, 37.2, z0, z1, WHITE)
      rowOf(11, p0, p1, (z) => block(hull, -24.5, -24.2, 37.2, 39, z - 0.1, z + 0.1, WHITE))
      // the decks: nine white parapets, dark between them
      for (let k = 0; k < 4; k++) {
        const [l, z] = k % 2 ? [Z, L] : [L, Z]
        hull.at(0, 0, 0, 1, (k * PI) / 2)
        g.at(0, 0, 0, 1, (k * PI) / 2)
        hull.quad([-l, 0, z + 0.06], [l, 0, z + 0.06], [l, 25.4, z + 0.06], [-l, 25.4, z + 0.06], DARK)
        for (let i = 0; i < (k % 2 ? 10 : 9); i++) block(hull, -l - 0.3, l + 0.3, 2.9 + i * 2.35, 4.05 + i * 2.35, z, z + 0.5, WHITE)
        rowOf(Math.round(l / 4) + 1, -l, l, (x) => block(hull, x - 0.35, x + 0.35, 0, 24, z, z + 0.35, 0xcfd0cc))
        rowOf(Math.round(l / 2) + 1, -l + 1, l - 1, (x) => block(g, x - 0.05, x + 0.05, 0, 2.9, z + 0.06, z + 0.2, 0x8b9297))
        if (k === 1) block(hull, -3.2, 3, 4, 25.4, z + 0.4, z + 0.8, PURPLE)
        if (k) continue
        // the sails
        for (const x of [-15.5, 16.8]) {
          const right = Array.from({ length: 9 }, (_, i) => [x + 3.4 + 2.6 * (1 - i / 8) ** 2, 1 + (i / 8) * 21.8])
          sheet(hull, [...right, [x - 4.2, 22.8], [x - 4.2, 1]], z + 0.5, z + 0.8, YELLOW[0])
          hull.limb(right.map(([u, v]) => [u, v, z + 0.66, 0.24]), PURPLE, 5)
        }
      }
      for (const q of [g, hull]) q.at()
      // two towers of stairs on the eastern side
      for (const [x, z, w, d] of [[L + 4, -2.3, 8, 8], [L + 3.2, 16, 6.6, 6.4]]) {
        block(hull, x - w / 2, x + w / 2, 0, 9.6, z - d / 2, z + d / 2, WHITE)
        block(hull, x - w / 2 - 0.5, x + w / 2 + 0.5, 9.6, 10.1, z - d / 2 - 0.5, z + d / 2 + 0.5, YELLOW[0])
        for (const y of [1, 4, 7]) block(hull, x - w / 2 + 0.8, x + w / 2 - 0.8, y, y + 1.7, z + d / 2, z + d / 2 + 0.06, DARK)
      }
    },
    // a roof of sheet metal on posts over the bays of a car park, its ridge along x. (cars: how many of the bays are taken)
    // It follows the ground
    carport(g, ink, b, { wide: W, deep: D, high: H = 3, cars = 0.5 }, { place, hull, hold, park, level }) {
      const BAY = 3.75,
        n = max(1, Math.round(W / (BAY * 2))),
        [X, Z, TOP] = [W / 2, D / 2, H + 0.7],
        own = Math.floor(Math.abs(place[0] * 37 + place[1] * 59)),
        at = (i) => -X + (i * W) / n,
        lie = Array.from({ length: n + 1 }, (_, i) => level(at(i), 0))
      for (const s of [-1, 1]) {
        for (let i = 0; i < n; i++) {
          const [u, v] = [at(i), at(i + 1)],
            [p, q] = [lie[i], lie[i + 1]],
            face = (y) => [[u, H + p + y, s * Z], [v, H + q + y, s * Z], [v, TOP + q + y, 0], [u, TOP + p + y, 0]]
          hull.quad(...(s > 0 ? face(0) : face(0).reverse()), i % 2 ? 0xc3c9cc : 0xb7bec2)
          hull.quad(...(s > 0 ? face(-0.07).reverse() : face(-0.07)), 0x9ba2a6)
          for (const e of [0, 1]) hull.quad(...[[u, H + p - 0.17, s * Z], [v, H + q - 0.17, s * Z], [v, H + q + 0.02, s * Z], [u, H + p + 0.02, s * Z]].map(([x, y, z]) => [x, y, z + s * (e ? -0.05 : 0.05)])[s > 0 === !e ? 'slice' : 'reverse'](), 0x5b7f97)
        }
        for (let i = 0; i <= n; i++) {
          const [x, z] = [at(i) + (i ? (i < n ? 0 : -0.1) : 0.1), s * (Z - 0.4)],
            foot = level(x, z) - 0.15
          hull.box(x, (foot + H + lie[i]) / 2, z, 0.17, H + lie[i] - foot, 0.17, 0x8d959a)
          hold(x - 0.14, x + 0.14, z - 0.14, z + 0.14, H + lie[i])
          g.limb([[x, H + lie[i] - 0.1, s * Z, 0.06], [x, TOP + lie[i] - 0.13, 0, 0.06]], 0x7d858a, 4)
        }
      }
      if (!cars) return
      const m = Math.floor(W / BAY),
        x0 = (-m * BAY) / 2
      for (let k = 0; k <= m; k++) g.quad(...[[-0.07, 3.4], [0.07, 3.4], [0.07, -3.4], [-0.07, -3.4]].map(([q, z]) => [x0 + k * BAY + q, level(x0 + k * BAY + q, z) + 0.04, z]), 0xe4e5e0)
      for (let k = 0; k < m; k++) if (dice(own, k, 91) < cars) park(x0 + BAY * (k + 0.5), 0, dice(own, k, 92) < 0.6 ? 1 : -1)
    },
    // the white roof over the courts of โรงเรียนแสงทองวิทยา: canvas over nine arches from side to side, drawn down between
    // them, and a pointed gable at the northern end (after the picture from space; what its masts are like is not known)
    membrane(g, ink, b, { wide: W, deep: D }, { hull, round, shut }) {
      const [X, Z] = [W / 2, D / 2],
        FIRST = -Z + 8,
        n = 8,
        m = 10,
        step = (Z - FIRST) / n,
        WHITE = [0xf7f6f2, 0xeeede9],
        UNDER = 0xeeeeea,
        STEEL = 0xe3e5e4,
        // across (-1 … 1) and how far from one arch to the next (0 … 1)
        at = (i, u, f) => {
          const s = sin(PI * f),
            q = 1 - u * u
          return [u * X * (1 - 0.05 * s), mix(5.6 + 5.4 * q, 4.5 + 3.8 * q, s), FIRST + (i + f) * step]
        },
        both = (p, q, r, t, c) => {
          const low = ([x, y, z]) => [x, y - 0.05, z]
          hull.quad(p, q, r, t, c)
          hull.quad(low(p), low(t), low(r), low(q), UNDER)
        }
      for (let i = 0; i < n; i++)
        for (let k = 0; k < 4; k++)
          for (let j = 0; j < m; j++) {
            const [u, v] = [(j / m) * 2 - 1, ((j + 1) / m) * 2 - 1]
            both(at(i, u, (k + 1) / 4), at(i, v, (k + 1) / 4), at(i, v, k / 4), at(i, u, k / 4), WHITE[k % 2])
          }
      // the gable
      const edge = (u) => [u * X, 5.2 + 6.4 * (1 - Math.abs(u)), -Z + 5.5 * Math.abs(u)]
      for (let j = 0; j < m; j++) {
        const [u, v] = [(j / m) * 2 - 1, ((j + 1) / m) * 2 - 1]
        both(at(0, u, 0), at(0, v, 0), edge(v), edge(u), WHITE[j % 2])
      }
      hull.limb([-1, 0, 1].map((u) => [...edge(u), 0.1]), STEEL, 5)
      for (let i = 0; i <= n; i++) {
        hull.limb(Array.from({ length: m + 1 }, (_, j) => at(i, (j / m) * 2 - 1, 0)).map(([x, y, z]) => [x, y - 0.2, z, 0.12]), STEEL, 4)
        for (const p of [-1, 1]) {
          const z = FIRST + i * step
          hull.limb([[p * (X + 0.9), 0, z, 0.17], [p * X, 5.5, z, 0.13]], STEEL, 6)
          g.limb([[p * (X + 2.6), 0, z, 0.03], [p * X, 5.5, z, 0.03]], 0x9aa0a3, 3)
          shut([[-0.25, -0.25], [0.25, -0.25], [0.25, 0.25], [-0.25, 0.25]].map(([u, w]) => [p * (X + 0.8) + u, z + w]), 5)
        }
      }
      // three courts across, and the painted end that lies in the open
      const flat = (q, x0, x1, z0, z1, y, c) => q.quad([x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0], c),
        F = X - 2,
        C = [-Z + 7, -Z + 25.5, -Z + 44, Z + 0.5]
      for (let k = 0; k < 3; k++) {
        const [z0, z1] = [C[k] + 1.4, C[k + 1] - 1.4],
          [x0, x1] = [-F + 1.6, F - 1.6],
          zm = (z0 + z1) / 2
        for (const [a0, a1, b0, b1] of [[-F, F, C[k], z0], [-F, F, z1, C[k + 1]], [-F, x0, z0, z1], [x1, F, z0, z1]]) flat(hull, a0, a1, b0, b1, 0.05, 0x4c8a6b)
        flat(hull, x0, x1, z0, z1, 0.05, 0x3f66ab)
        for (const [a0, a1, b0, b1] of [[x0, x1, z0, z0 + 0.1], [x0, x1, z1 - 0.1, z1], [x0, x0 + 0.1, z0, z1], [x1 - 0.1, x1, z0, z1], [-0.05, 0.05, z0, z1]]) flat(g, a0, a1, b0, b1, 0.1, 0xf1f3f0)
        for (const p of [-1, 1]) {
          flat(g, p < 0 ? x0 : x1 - 5.8, p < 0 ? x0 + 5.8 : x1, zm - 2.45, zm + 2.45, 0.08, 0xb0483f)
          // the baskets
          g.box(p * (x1 + 0.6), 1.9, zm, 0.16, 3.8, 0.16, 0x8f9699)
          beam(g, [p * (x1 + 0.6), 3.5], [p * (x1 - 0.5), 3.5], zm, 0.12, 0.12, 0x8f9699)
          g.box(p * (x1 - 0.6), 3.5, zm, 0.05, 1.05, 1.8, 0xf4f4f0)
          g.box(p * (x1 - 0.64), 3.3, zm, 0.02, 0.45, 0.6, 0xc8402f)
          g.plate(p * (x1 - 0.9), 3.05, zm, 0.23, 0.03, 0xe0622b, 12)
        }
      }
      for (const [i, c] of [0x6aa55c, 0x4a6fb5, 0x8f86c4, 0xc98a9a].entries()) flat(hull, -F + (i * F) / 2, -F + ((i + 1) * F) / 2, Z + 0.5, Z + 9, 0.05, c)
    },
    // ตลาดพลาซ่า 2, built anew from 2024 to 2026 between ถนนมนตรี 1 and 2 (not open yet at the end of 2026): a white block of three
    // floors behind upright fins, and over it a roof whose edge runs in waves, with a garden on it: round terraces, oval canopies,
    // four lift towers, a slot of light across the middle. After the picture from space of 30 November 2025; what the walls look
    // like close by is not known, so they are kept plain. (at: the middle of the house)
    plaza2(g, ink, b, { wide: W, deep: D, high: H, text }, { hull, lit, big }) {
      const WHITE = 0xe9e7e1,
        PALE = 0xd9d6ce,
        GLASS = 0x46535c,
        SHEET = 0xe3e0e6,
        GREEN = 0x5f7d4b,
        floors = [0, 5, 10],
        fin = (q, x, y0, y1, z, w, d, c) => {
          const [l, r] = [x - w / 2, x + w / 2]
          q.quad([l, y0, z + d], [r, y0, z + d], [r, y1, z + d], [l, y1, z + d], c)
          q.quad([l, y0, z], [l, y0, z + d], [l, y1, z + d], [l, y1, z], c)
          q.quad([r, y0, z + d], [r, y0, z], [r, y1, z], [r, y1, z + d], c)
        }
      for (let k = 0; k < 4; k++) {
        const [l, z] = k % 2 ? [D / 2, W / 2] : [W / 2, D / 2],
          door = k % 2 ? 0 : 7.2 // (half of the way in, in the middle of the long sides)
        for (const q of [g, hull, lit, ink, big]) q.at(0, 0, 0, 1, (k * PI) / 2)
        hull.quad([-l, 0, z + 0.05], [l, 0, z + 0.05], [l, H, z + 0.05], [-l, H, z + 0.05], GLASS)
        for (const y of floors.slice(1)) block(hull, -l - 0.5, l + 0.5, y - 0.45, y + 0.3, z, z + 0.62, WHITE)
        for (let j = 0, n = Math.round((2 * l) / 1.55); j <= n; j++) {
          const x = mix(-l, l, j / n)
          if (Math.abs(x) > door) fin(hull, x, 5.3, H, z + 0.05, 0.16, 0.4, WHITE)
        }
        for (let j = 0, n = Math.round((2 * l) / 4.2); j <= n; j++) {
          const x = mix(-l, l, j / n)
          if (Math.abs(x) < door) continue
          fin(hull, x, 0, 4.6, z + 0.05, 0.7, 0.5, WHITE)
          // doors of sheet metal, rolled down, and glass
          if (j < n && Math.abs(x + (2.1 * l) / n) > door) {
            const [x0, x1] = [x + 0.5, x + (2 * l) / n - 0.5]
            g.quad([x0, 0.1, z + 0.12], [x1, 0.1, z + 0.12], [x1, 3.7, z + 0.12], [x0, 3.7, z + 0.12], dice(j, k, 31) < 0.6 ? 0xb9bfc1 : 0x56646d)
            for (let i = 1; i < 6; i++) block(g, x0, x1, i * 0.62, i * 0.62 + 0.05, z + 0.12, z + 0.15, 0x9aa1a4)
          }
        }
        if (!door) continue
        // the way in: a frame two floors high, steps, light inside
        for (const s of [-1, 1]) block(hull, s * door, s * (door + 1), 0, 10.4, z, z + 1.5, WHITE)
        block(hull, -door - 1, door + 1, 9.5, 10.6, z, z + 1.7, WHITE)
        for (const y of [4.3, 8.9]) rowOf(4, -5, 5, (x) => block(lit, x - 0.7, x + 0.7, y, y + 0.1, z + 0.06, z + 0.2, 0xf4efdc))
        rowOf(7, -door + 1, door - 1, (x) => block(g, x - 0.05, x + 0.05, 0, 4.6, z + 0.06, z + 0.16, 0x2b3136))
        steps(g, -door, door, z + 1.5, 0.3, 2, 0.35, PALE, 0xb7b2a6)
        if (text) title(big, 'heavy', text, 0, 5.15, 8.7, z + 0.1, 12, 0xf7f5ef, { most: 1.9, sizes: [1, 0.5], gap: 0.4 })
      }
      for (const q of [g, hull, lit, ink, big]) q.at()
      // ---- the roof: once round its edge, five waves on each long side ----
      const edge = [],
        X = W / 2 - 2.5,
        zs = (x) => D / 2 + 1.5 + 2 * cos(((x + 58) / 23.2) * 2 * PI),
        xs = (z) => W / 2 + 1.1 + 0.7 * cos((z / 19) * 2 * PI),
        bow = (p, c, q) => {
          for (let i = 1; i < 5; i++) {
            const t = i / 5
            edge.push([0, 1].map((m) => (1 - t) * (1 - t) * p[m] + 2 * t * (1 - t) * c[m] + t * t * q[m]))
          }
        },
        Z = D / 2 - 5,
        C = [W / 2 + 1.7, D / 2 + 3.4]
      for (let i = 0; i <= 50; i++) edge.push([mix(-X, X, i / 50), zs(mix(-X, X, i / 50))])
      bow([X, zs(X)], C, [xs(Z), Z])
      for (let i = 0; i <= 12; i++) edge.push([xs(mix(Z, -Z, i / 12)), mix(Z, -Z, i / 12)])
      bow([xs(Z), -Z], [C[0], -C[1]], [X, -zs(X)])
      for (let i = 0; i <= 50; i++) edge.push([mix(X, -X, i / 50), -zs(mix(X, -X, i / 50))])
      bow([-X, -zs(X)], [-C[0], -C[1]], [-xs(Z), -Z])
      for (let i = 0; i <= 12; i++) edge.push([-xs(mix(-Z, Z, i / 12)), mix(-Z, Z, i / 12)])
      bow([-xs(Z), Z], [-C[0], C[1]], [-X, zs(X)])
      const to = ([x, z], m) => [max(-W / 2 + m, min(W / 2 - m, x)), max(-D / 2 + m, min(D / 2 - m, z))],
        Y = H + 0.9
      edge.forEach((p, i) => {
        const q = edge[(i + 1) % edge.length],
          [a, c] = [to(p, 3), to(q, 3)],
          [d, e] = [to(p, 0), to(q, 0)]
        hull.quad([p[0], H - 0.1, p[1]], [q[0], H - 0.1, q[1]], [q[0], Y, q[1]], [p[0], Y, p[1]], WHITE)
        hull.quad([p[0], Y, p[1]], [q[0], Y, q[1]], [c[0], Y, c[1]], [a[0], Y, a[1]], PALE)
        hull.quad([q[0], H - 0.1, q[1]], [p[0], H - 0.1, p[1]], [d[0], H - 0.1, d[1]], [e[0], H - 0.1, e[1]], 0xd2cfc8)
        // the glass along the edge, a rail on it
        for (const [u, v] of [[p, q], [q, p]]) hull.quad([u[0] * 0.997, Y, u[1] * 0.994], [v[0] * 0.997, Y, v[1] * 0.994], [v[0] * 0.997, Y + 1, v[1] * 0.994], [u[0] * 0.997, Y + 1, u[1] * 0.994], 0xa9bcc2)
        g.quad([p[0] * 0.999, Y + 1, p[1] * 0.998], [q[0] * 0.999, Y + 1, q[1] * 0.998], [q[0] * 0.995, Y + 1, q[1] * 0.991], [p[0] * 0.995, Y + 1, p[1] * 0.991], WHITE)
      })
      const flat = (x0, x1, z0, z1, y, c) => hull.quad([x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0], c)
      flat(-W / 2 + 3, W / 2 - 3, -D / 2 + 3, D / 2 - 3, Y, 0xd6cdbb)
      // the slot along the middle and the one across it, kerbs at their sides
      for (const [x0, x1, z0, z1] of [[-52, -11, -2.6, 1.6], [11, 54, -2.6, 1.6], [-3.8, 3.8, -24, -9], [-3.8, 3.8, 8, 22]]) {
        flat(x0, x1, z0, z1, Y + 0.05, 0x2d353b)
        for (const [a, c, d, e] of x1 - x0 > 20 ? [[x0, x1, z0 - 0.4, z0], [x0, x1, z1, z1 + 0.4]] : [[x0 - 0.4, x0, z0, z1], [x1, x1 + 0.4, z0, z1]]) block(hull, a, c, Y, Y + 1, d, e, WHITE)
      }
      // the round well where they meet
      arc(hull, 6.4, 9.2, Y + 1.5, Y + 1.5, 0, 2 * PI, 24, WHITE, Y, false)
      hull.turned([[Y + 0.02, 6.4], [Y + 0.08, 6.4]], 0x6d6354, 20)
      // lift towers with an oval of glass on them, and the rooms between
      for (const [x, z] of [[-10.4, -23.3], [7.8, -23.3], [-12, 20.6], [7.2, 20.6]]) {
        block(hull, x - 3.6, x + 3.6, Y, Y + 3.8, z - 4.4, z + 4.4, WHITE)
        hull.turned([[Y + 3.8, 1.3, 3.3, x, z], [Y + 4.1, 1.2, 3.2, x, z]], 0x2f4a63, 14)
      }
      for (const [x, z, w, d] of [[-20.6, -13.6, 13.4, 17], [18.2, -13.2, 13.4, 18], [-21.5, 11, 13, 14.6], [17.5, 11.2, 13, 15.6]]) {
        block(hull, x - w / 2, x + w / 2, Y, Y + 3.3, z - d / 2, z + d / 2, 0xefece5)
        block(hull, x - w / 2 - 0.6, x + w / 2 + 0.6, Y + 3.3, Y + 3.6, z - d / 2 - 0.6, z + d / 2 + 0.6, WHITE)
        for (const s of [-1, 1]) block(g, x + s * (w / 2 + 0.03), x + s * (w / 2 + 0.05), Y + 0.3, Y + 2.7, z - d / 2 + 1, z + d / 2 - 1, GLASS)
      }
      // oval canopies, three and three, on thin columns
      for (const [x, z, rx, rz, y] of [[36, -20.4, 6.4, 4.2, 4.4], [49.6, -20.6, 7.6, 5, 4.9], [43.4, -12.6, 6.4, 4, 4], [-46.6, 10.4, 6, 4.4, 4.9], [-53.6, 18.6, 7, 4.8, 4.4], [-41.2, 18.4, 6.9, 4.3, 4]]) {
        hull.turned([[Y + y, rx, rz, x, z], [Y + y + 0.3, rx, rz, x, z]], SHEET, 20)
        for (const [u, w] of [[-0.5, 0.35], [0.5, 0.35], [0, -0.55]]) hull.limb([[x + u * rx, Y, z + w * rz, 0.14], [x + u * rx, Y + y, z + w * rz, 0.12]], PALE, 6)
      }
      // the two round terraces, one open to the south, one to the north
      for (const [x, z, a, c] of [[-42.6, -12.4, PI * 0.95, PI * 2.05], [42.6, 13.6, -0.05 * PI, 1.05 * PI]]) {
        hull.at(x, 0, z)
        for (let i = 0; i < 3; i++) arc(hull, 7.4 + i * 1.45, 8.85 + i * 1.45, Y + 0.45 * (i + 1), Y + 0.45 * (i + 1), a, c, 16, i % 2 ? PALE : 0xf0ede6, Y)
        hull.turned([[Y + 0.02, 6.6], [Y + 0.1, 6.6]], 0xc2a98a, 18)
        hull.at()
      }
      // beds with bushes along the slot and in the bays of the edge
      const bed = (x, z, w, d) => {
        block(hull, x - w / 2, x + w / 2, Y, Y + 0.6, z - d / 2, z + d / 2, WHITE)
        flat(x - w / 2 + 0.2, x + w / 2 - 0.2, z - d / 2 + 0.2, z + d / 2 - 0.2, Y + 0.64, GREEN)
        for (let i = 0, n = Math.round(w / 1.5); i < n; i++) {
          const r = 0.55 + 0.4 * dice(x + 99, i, 7)
          hull.turned([[Y + 0.6, r * 0.5], [Y + 0.6 + r * 0.7, r], [Y + 0.6 + r * 1.5, r * 0.7], [Y + 0.6 + r * 1.9, 0.1]].map(([y, q]) => [y, q, q, x - w / 2 + 0.9 + ((w - 1.8) * i) / max(1, n - 1), z + (dice(i, 3, 9) - 0.5) * d * 0.4]), [GREEN, 0x6f8f55, 0x4f6f42][i % 3], 7)
        }
      }
      for (const [x, z] of [[-54, -5.4], [-30, -5.4], [30, -5.4], [52, -5.4], [-54, 4.4], [-30, 4.4], [31, 4.4], [52, 4.4]]) bed(x, z, 7.4, 3.2)
      for (const s of [-1, 1]) for (let i = 0; i < 5; i++) bed(-46.4 + i * 23.2, s * (D / 2 - 1.9), 7, 2)
    },
    // จี แกเธอร์ beside the night market Greenway: two storeys of glass in a grey frame, a band of sheet metal whose lower edge
    // runs in a wave, on the market's side a balcony with lit shops
    ggather(g, ink, b, { wide: W, high: H, market }, { hull, big, lit }) {
      const BAND = 0xc6cac9,
        FRAME = 0x4d4a47,
        n = max(3, Math.round(W / 3.2)),
        low = (x) => H - 3.1 + 1.15 * sin((x / W) * 5.2 + 0.6)
      block(hull, -W / 2, W / 2, 3.95, H - 1.6, 0.02, 0.1, market ? 0x6a5f4e : 0x4d5d62)
      if (market) block(lit, -W / 2 + 0.3, W / 2 - 0.3, H - 2.6, H - 2.35, 0.1, 0.14, 0xf3d38f)
      block(hull, -W / 2, W / 2, 3.45, 3.95, 0.02, 0.3, FRAME)
      for (let i = 0; i <= n; i++) {
        const x = mix(-W / 2, W / 2, i / n)
        block(hull, x - (i % 2 ? 0.06 : 0.16), x + (i % 2 ? 0.06 : 0.16), i % 2 ? 3.95 : 0, H - 1.5, 0.05, i % 2 ? 0.16 : 0.34, FRAME)
      }
      // the band: strips from the wave up to the top, the slats of the canopy along it
      const m = Math.round(W / 1.6)
      for (let i = 0; i < m; i++) {
        const [a, c] = [mix(-W / 2 - 0.3, W / 2 + 0.3, i / m), mix(-W / 2 - 0.3, W / 2 + 0.3, (i + 1) / m)]
        hull.quad([a, low(a), 0.42], [c, low(c), 0.42], [c, H + 0.5, 0.42], [a, H + 0.5, 0.42], i % 2 ? BAND : 0xbdc2c1)
        hull.quad([a, H + 0.5, 0.42], [c, H + 0.5, 0.42], [c, H + 0.5, -0.3], [a, H + 0.5, -0.3], BAND)
        g.quad([a, low(a) - 0.5, 2.1], [a + 0.5, low(a + 0.5) - 0.5, 2.1], [a + 0.5, low(a + 0.5), 0.4], [a, low(a), 0.4], market ? 0xd8a45c : 0x2f3234)
        g.quad([a + 0.5, low(a + 0.5) - 0.52, 2.1], [a, low(a) - 0.52, 2.1], [a, low(a) - 0.02, 0.4], [a + 0.5, low(a + 0.5) - 0.02, 0.4], market ? 0xf0c57e : 0x24272a)
      }
      const at = market ? W * 0.18 : -W / 2 + 4.6
      block(lit, at - 2.9, at + 2.9, H - 1.55, H + 0.35, 0.42, 0.62, 0xc9e832)
      big.words('bold', 'g gather', at, H - 1.12, 0.64, 0.95, 0x0f5a3a, { deep: 0.06, coarse: 3 })
      if (market) {
        block(hull, -W / 2, W / 2, 3.45, 3.75, 0.3, 1.9, 0x8d8a85)
        g.railing([-W / 2, 3.75, 1.85], [W / 2, 3.75, 1.85], 0x2f3234, { h: 1, post: 3, bars: 0.4, thick: 0.05 })
        return
      }
      // (the door in its frame of grey steel)
      block(hull, -2.1, 2.1, 0, 3.5, 0.1, 1.2, 0x7f8a88)
      block(lit, -1.7, 1.7, 0, 3.1, 1.15, 1.24, 0xbfa776)
      for (const x of [-0.05, -1.7, 1.6]) block(g, x, x + 0.1, 0, 3.1, 1.24, 1.3, 0x2a2d2f)
    },
    // ท็อปส์ ground floor of Robinson, painted coral red in 2026
    tops(g, ink, b, { wide: W }, { hull, lit, big }) {
      const RED = 0xe4543e
      block(hull, -W / 2, W / 2, 0.1, 3.3, 0, 0.1, 0x3a4246)
      rowOf(9, -W / 2 + 0.1, W / 2 - 0.1, (x) => block(g, x - 0.06, x + 0.06, 0, 3.3, 0.08, 0.2, 0x1f2326))
      for (const [x0, x1] of [[-W / 2, -W / 2 + 3], [W / 2 - 3.6, W / 2]]) block(lit, x0, x1, 0.15, 4, 0.1, 0.22, RED)
      block(lit, -3.1, 3.1, 2.75, 4.35, 0.1, 0.5, RED)
      big.words('bold', 'Tops', 0, 3.1, 0.52, 0.86, 0xffffff, { deep: 0.06, coarse: 2 })
      ink.words('bold', 'Tops', W / 2 - 1.8, 2.9, 0.24, 0.6, 0xffffff, { deep: 0.02, coarse: 3 })
      ink.words('loop', 'เปิดบริการทุกวัน', W / 2 - 1.8, 2.35, 0.24, 0.22, 0xffffff, { deep: 0 })
      for (const x of [-W / 2 + 1.1, -W / 2 + 1.9]) for (const [r, c, o] of [[0.33, 0xffffff, 0], [0.17, 0x17191b, 0.02]]) g.plate(x, 2.6, 0.22 + o, r, 0.03, c, 14)
      g.limb([[-W / 2 + 0.9, 2, 0.24, 0.05], [-W / 2 + 1.5, 1.72, 0.24, 0.06], [-W / 2 + 2.1, 2, 0.24, 0.05]], 0x17191b, 5)
    },
    // the golden letters between canopy and name on the blue front of the station: the hotel on its upper floors. (place: that
    // of the station's front)
    trainhotel(g, ink, b, { wide: W }, { big }) {
      big.words('bold', 'THE TRAIN HOTEL', 0, 4.36, 0.46, 0.84, 0xe3b04a, { deep: 0.16, wide: W * 0.56, coarse: 3 })
    },
    // ดูโฮม on ถนนกาญจนวณิชย์, one hall of 190 by 137 metres. What the picture from space of 30 November 2025 shows of it: a wall of
    // orange sheet metal that hangs eight metres high over the cars, pale posters in the middle of it, lamps on arms over its
    // northern end, a grey field with white letters at the southern one; the gate over the lane, a board four storeys high whose
    // edge comes down to the hedge like a quarter of an arch; the pale roof with its ridges and its fields of solar panels.
    // (s.roof: the corners of the roof, s.sun: the field of panels, s.hedges: each from, to, all in metres from the middle of the
    // front. Of the wall below and its doors nothing can be seen from above: they are kept plain)
    dohome(g, ink, b, s, { hull, big, hold, shut, park }) {
      const H = s.high,
        W = s.on / 2,
        [LOW, TOP, OUT] = [8.2, H + 0.7, 6],
        ORANGE = 0xe5562d,
        PALE = 0xf0eeea,
        GREY = 0x6d6a79
      // ---- the wall that hangs over the cars, and the ceiling behind it ----
      block(hull, -W, W, LOW, TOP, OUT - 0.35, OUT, ORANGE)
      block(hull, -W, W, TOP, TOP + 0.14, OUT - 1.5, OUT + 0.06, PALE)
      block(hull, -W, W, LOW + 0.02, H + 0.3, 0, OUT - 0.35, 0xd9d8d4)
      rowOf(24, -W + 3, W - 3, (x) => block(g, x - 0.035, x + 0.035, LOW, TOP, OUT, OUT + 0.03, 0xcb4622))
      // (posters: a picture over a broad band, without a word)
      for (const [l, r, paper, picture, band] of [[38.1, 42.4, 0xf6f0ea, 0xcfd6da, 0x3c4b63], [30.6, 37.2, 0xf2b8a8, 0xf6e3da, 0xc23d2b], [23.8, 29.8, 0xf0c5b8, 0xdfe6e2, 0xc23d2b], [17.4, 23, 0xf7e6c9, 0xd8c39a, 0x2f6a4b], [12, 16.6, 0xddcfe2, 0xf3eef5, 0x6a5a9a]]) {
        const [y0, y1] = [LOW + 0.6, TOP - 0.5]
        block(hull, l, r, y0, y1, OUT, OUT + 0.06, paper)
        block(g, l + 0.35, r - 0.35, y0 + 2, y1 - 0.35, OUT + 0.06, OUT + 0.09, picture)
        block(g, l + 0.35, r - 0.35, y0 + 0.5, y0 + 1.6, OUT + 0.06, OUT + 0.09, band)
      }
      block(hull, -W, -W + 15.3, LOW, TOP, OUT, OUT + 0.08, GREY)
      block(hull, -W + 0.4, -W + 3.6, LOW + 0.6, TOP - 0.5, OUT + 0.08, OUT + 0.13, 0xf3dcd8)
      big.words('heavy', 'DoHome', -W + 8.9, LOW + 2.3, OUT + 0.09, 2.1, 0xffffff, { deep: 0.1, wide: 9.4 })
      rowOf(7, W - 15.6, W - 1, (x) => {
        block(g, x - 0.03, x + 0.03, TOP + 0.3, TOP + 0.36, OUT - 0.5, OUT + 1.3, 0x4a4d52)
        block(g, x - 0.2, x + 0.2, TOP + 0.2, TOP + 0.34, OUT + 1.1, OUT + 1.45, 0x33363a)
      })
      // ---- the wall below ----
      block(hull, -W, W, 0, LOW, 0, 0.1, 0xe2e1dc)
      block(hull, -W, W, 0, 0.8, 0.1, 0.14, 0x94918d)
      for (const x of [-37, -25.5]) {
        block(hull, x - 3.4, x + 3.4, 0, 5, 0.1, 0.16, 0x9aa0a4)
        for (let y = 0.5; y < 5; y += 0.5) block(g, x - 3.4, x + 3.4, y, y + 0.05, 0.16, 0.19, 0x7e8488)
      }
      const [D0, D1] = [22, 40]
      block(hull, D0 - 0.5, D1 + 0.5, 4.2, 5.3, 0.1, 0.6, ORANGE)
      for (const x of [D0 - 0.25, D1 + 0.25]) block(hull, x - 0.25, x + 0.25, 0, 4.2, 0.1, 0.6, ORANGE)
      b((D0 + D1) / 2, 2.1, 0.14, D1 - D0, 4.2, 0.24, 'glass')
      rowOf(10, D0 + 0.05, D1 - 0.05, (x) => block(g, x - 0.05, x + 0.05, 0, 4.2, 0.26, 0.36, 0xe4e7e6))
      for (const q of [D0 - 4.2, D1 + 1.2]) {
        for (let i = 0; i < 8; i++) {
          block(g, q + i * 0.34, q + i * 0.34 + 0.84, 0.6, 1.1, 0.7, 1.32, i % 4 === 2 ? ORANGE : 0xb4babd)
          if (i % 3 === 0) block(g, q + i * 0.34 + 0.06, q + i * 0.34 + 0.78, 0.1, 0.2, 0.75, 1.27, 0x6d7276)
        }
      }
      rowOf(9, -W + 0.5, W - 0.5, (x) => {
        block(hull, x - 0.24, x + 0.24, 0, LOW + 0.02, 4.1, 4.58, 0xd5d4d0)
        block(g, x - 0.28, x + 0.28, 0, 1.1, 4.06, 4.62, 0xe0b32e)
        hold(x - 0.28, x + 0.28, 4.06, 4.62, LOW)
      })
      // ---- the gate over the lane ----
      const X = s.gate,
        [R, DEEP, T1] = [10.5, 1.4, H + 3.8],
        curve = Array.from({ length: 15 }, (_, i) => {
          const t = (i / 14) * (PI / 2)
          return [OUT + R * sin(t), 3 + (T1 - 3) * cos(t)]
        }),
        under = [[OUT, 5.6], [OUT + 7.6, 5.6], [OUT + 8.5, 5.25], [OUT + 9.1, 4.4], [OUT + 9.2, 3.4], [OUT + 9.2, 0]],
        edge = [...curve, [OUT + R, 0]],
        m = OUT + R / 2
      for (const side of [-1, 1]) {
        // (a face: what lies farther out from the front is on its right as seen from the south, on its left from the north)
        const face = (list) => list.map(([z, y]) => [-side * (z - m), y])
        hull.at(X + side * DEEP, 0, m, 1, (side * PI) / 2)
        cut(hull, face([...edge, ...[...under].reverse()]), [], 0, 0xeeece8)
        // the orange rim, and the pale blue of its inner half
        const rim = edge.map(([z, y], i) => {
          const [p, q] = [edge[max(0, i - 1)], edge[min(edge.length - 1, i + 1)]],
            l = hypot(q[0] - p[0], q[1] - p[1])
          return [z + ((q[1] - p[1]) / l) * 0.75, y - ((q[0] - p[0]) / l) * 0.75]
        })
        cut(hull, face([...edge, ...rim.reverse()]), [], 0.1, ORANGE)
        cut(hull, face([[OUT, 6.2], [OUT + 5.4, 6.2], [OUT + 3.4, 8.6], [OUT, 9.6]]), [], 0.05, 0xc9dbe6)
        big.at(X + side * DEEP, 0, m, 1, (side * PI) / 2)
        big.words('heavy', 'ดูโฮม', -side * -1.1, 11.1, 0.06, 2.6, ORANGE, { deep: 0.12, wide: 6.8 })
        big.words('heavy', 'DoHome', -side * -0.5, 7.6, 0.06, 1.9, 0x3a4a63, { deep: 0.12, wide: 7.6 })
      }
      hull.at()
      big.at()
      const [XL, XR] = [X - DEEP, X + DEEP]
      for (let i = 0; i + 1 < edge.length; i++) {
        const [[z, y], [q, v]] = [edge[i], edge[i + 1]]
        hull.quad([XL, y, z], [XL, v, q], [XR, v, q], [XR, y, z], ORANGE)
      }
      for (let i = 0; i + 1 < under.length; i++) {
        const [[z, y], [q, v]] = [under[i], under[i + 1]]
        hull.quad([XR, y, z], [XR, v, q], [XL, v, q], [XL, y, z], 0xd8d5d0)
      }
      hull.quad([XR, H, OUT], [XL, H, OUT], [XL, T1, OUT], [XR, T1, OUT], 0xd8d5d0)
      hold(XL, XR, OUT + 9.2, OUT + R, 4)
      // ---- the roof: its ridges, its fields of solar panels ----
      const [[x1, z1], [x0, z0]] = s.roof, // (the corners at the back: the northern one, the southern one)
        y = H + 0.3,
        north = (z) => mix(W, x1, z / z1),
        south = (z) => mix(-W, x0, z / z0),
        flat = (l, r, z, d, h, color) => hull.quad([l, h, z], [r, h, z], [r, h, z - d], [l, h, z - d], color)
      hull.quad([-W, y, 0], [W, y, 0], [x1, y, z1], [x0, y, z0], 0xdddbd8)
      for (const [p, q] of [[[W, 0], [x1, z1]], [[x1, z1], [x0, z0]], [[x0, z0], [-W, 0]]]) hull.quad([p[0], H - 0.1, p[1]], [q[0], H - 0.1, q[1]], [q[0], y, q[1]], [p[0], y, p[1]], 0xc9c7c3)
      for (const z of [-7, -14, -27, -40, -58, -77, -95, -114, -132, -151, -169]) flat(south(z) + 0.4, north(z) - 0.4, z, 0.8, y + 0.1, 0xf4f2ef)
      const [l, r, z2, z3] = s.sun,
        n = Math.round((z2 - z3) / 5.42),
        gap = (l + r) / 2
      for (let i = 0; i < n; i++) for (const [p, q] of [[l, gap - 1], [gap + 1, r]]) flat(p, q, z2 - (i * (z2 - z3)) / n, 3.9, y + 0.25, 0x262b3d)
      // ---- cars along the front and along the hedge, and the hedge ----
      for (const [x, to] of [[61, 0], [12.5, 0], [3.5, 2], [-9.4, 0], [-17.5, 0], [-44.9, 2], [-53.5, 0], [-62.5, 0]]) park(x, 2.15, to)
      for (const [p, q, c, d] of s.hedges) {
        const at = (x) => mix(q, d, (x - p) / (c - p)),
          k = Math.round((p - c) / 6),
          l = (p - c) / k
        rowOf(k, p - l / 2, c + l / 2, (x, i) => b(x, 0.55 + 0.06 * dice(i, k, 171), at(x), l + 0.05, 1.1, 1.15, [0x4d7d37, 0x5a8a3b, 0x466f35][i % 3], hedge))
        shut([[p, q - 0.5], [c, d - 0.5], [c, d + 0.5], [p, q + 0.5]], 1.1)
        for (const x of [19.6, 10.8, 2, -6.8, -15.6, -24]) if (x < p - 14 && x > c + 2) park(x, at(x) - 2.7, x % 2 ? 0 : 2)
      }
    },
    // the little tank engine No. 32 in its garden before the station: black tanks along a green boiler, two domes, a chimney
    // like a funnel, a square cab
    engine32(g, ink, b, s, { hull, hold }) {
      const BLACK = 0x1c222b,
        GREEN = 0x2b6a46,
        BRASS = 0xcaa24a,
        RED = 0xa92a22,
        GLASSY = 0x59646c
      block(hull, -5, 5, 0, 0.62, -2.3, 2.3, 0x8d877c)
      block(g, -4.8, 4.8, 0.62, 0.7, -2.1, 2.1, 0x9b9084)
      g.at(0, 0.7, 0)
      hull.at(0, 0.7, 0)
      for (let i = 0; i < 13; i++) g.box(-4.5 + i * 0.75, 0.05, 0, 0.24, 0.1, 1.9, 0x6b5138)
      for (const z of [-0.5, 0.5]) hull.box(0, 0.16, z, 9.4, 0.13, 0.08, 0x8a7f78)
      // wheels, rods, cylinders
      for (const x of [1.35, 0, -1.35])
        for (const q of [-1, 1]) {
          hull.limb([[x, 0.64, q * 0.5, 0.42], [x, 0.64, q * 0.62, 0.42]], BLACK, 14)
          g.limb([[x, 0.64, q * 0.62, 0.3], [x, 0.64, q * 0.64, 0.3]], RED, 12)
          g.limb([[x, 0.64, q * 0.64, 0.1], [x, 0.64, q * 0.74, 0.1]], 0xc3c8ca, 8)
        }
      for (const q of [-1, 1]) {
        block(g, -1.5, 1.5, 0.52, 0.62, q * 0.68, q * 0.74, RED)
        hull.limb([[2.2, 0.72, q * 0.82, 0.3], [3, 0.72, q * 0.82, 0.3]], GREEN, 12)
        block(g, 1.3, 2.3, 0.66, 0.76, q * 0.76, q * 0.84, 0xc3c8ca)
      }
      // the frame with its white edge, smoke box, boiler with a white ring
      block(hull, -3.35, 3.15, 0.86, 1.02, -1.1, 1.1, BLACK)
      for (const q of [-1, 1]) block(g, -3.35, 3.15, 0.99, 1.04, q * 1.1, q * 1.13, 0xe8e6de)
      block(hull, 3.1, 3.3, 0.62, 1.02, -1.05, 1.05, RED)
      for (const q of [-1, 1]) g.limb([[3.28, 0.82, q * 0.72, 0.13], [3.52, 0.82, q * 0.72, 0.13], [3.53, 0.82, q * 0.72, 0.24], [3.6, 0.82, q * 0.72, 0.24]], BLACK, 10)
      hull.limb([[-0.6, 1.9, 0, 0.84], [2.6, 1.9, 0, 0.84]], GREEN, 16)
      hull.limb([[2.6, 1.9, 0, 0.87], [3.28, 1.9, 0, 0.87], [3.4, 1.9, 0, 0.66]], BLACK, 16)
      g.limb([[2.38, 1.9, 0, 0.87], [2.52, 1.9, 0, 0.87]], 0xe8e6de, 16)
      for (const q of [-1, 1]) g.limb([[2.9, 2.2, q * 0.78, 0.07], [3, 1.9, q * 0.95, 0.07], [2.9, 1.5, q * 1, 0.07], [2.7, 1.05, q * 1, 0.07]], GREEN, 6)
      // chimney, domes, valve
      hull.turned([[2.66, 0.3], [2.84, 0.24], [3.0, 0.24], [3.5, 0.62], [3.6, 0.68], [4.02, 0.68], [4.14, 0.56]].map(([y, r]) => [y, r, r, 2.78, 0]), BLACK, 16)
      for (const x of [1.66, 0.42]) hull.turned([[2.6, 0.4], [3.05, 0.4], [3.2, 0.3], [3.24, 0.05]].map(([y, r]) => [y, r, r, x, 0]), GREEN, 12)
      g.turned([[2.65, 0.14], [2.95, 0.14], [3.02, 0.2], [3.1, 0.14], [3.25, 0.05]].map(([y, r]) => [y, r, r, 1.02, 0]), RED, 8)
      // the side tanks with their slanting front edge, the cab
      for (const q of [-1, 1]) {
        const side = [[2.4, 1.02], [-0.55, 1.02], [-0.55, 2.58], [1.55, 2.58]],
          ring = (z) => (q > 0 ? side.slice().reverse() : side).map(([x, y]) => [x, y, z])
        hull.skin([ring(q * 0.66), ring(q * 1.08)], BLACK)
        g.at(0, 0.7, 0, 1, q > 0 ? 0 : PI)
        ink.at(0, 0.7, 0, 1, q > 0 ? 0 : PI)
        ink.words('heavy', '32', q * -0.1, 1.45, 1.1, 0.62, BRASS, { deep: 0.02, coarse: 3 })
        block(g, q * 1.1 - 0.46, q * 1.1 + 0.46, 2.04, 2.46, 1.08, 1.1, 0x6a5426)
        for (const x of [-1.36, -2.4]) g.limb([[q * x, 1.5, 1.2, 0.03], [q * x, 2.55, 1.2, 0.03]], BRASS, 5)
      }
      g.at(0, 0.7, 0)
      ink.at()
      const wall = (x0, x1, y0, y1, z) => block(hull, x0, x1, y0, y1, z - 0.03, z + 0.03, BLACK)
      for (const z of [-1.1, 1.1]) {
        wall(-3.35, -0.5, 1.02, 2.66, z)
        wall(-3.35, -2.5, 2.66, 3.96, z)
        wall(-0.8, -0.5, 2.66, 3.96, z)
        wall(-2.5, -0.8, 3.8, 3.96, z)
        for (const [x0, x1, y0, y1] of [[-2.52, -0.78, 2.63, 2.69], [-2.52, -0.78, 3.77, 3.83], [-2.53, -2.47, 2.66, 3.8], [-0.83, -0.77, 2.66, 3.8]]) block(g, x0, x1, y0, y1, z - 0.06, z + 0.06, BRASS)
      }
      for (const x of [-3.35, -0.5]) {
        block(hull, x - 0.03, x + 0.03, 1.02, 2.66, -1.1, 1.1, BLACK)
        for (const [z0, z1] of [[-1.1, -0.85], [-0.2, 0.2], [0.85, 1.1]]) block(hull, x - 0.03, x + 0.03, 2.66, 3.96, z0, z1, BLACK)
        block(hull, x - 0.03, x + 0.03, 3.75, 3.96, -1.1, 1.1, BLACK)
      }
      hull.skin([[-3.62], [-0.34]].map(([x]) => [[x, 3.96, 1.22], [x, 4.04, 1.22], [x, 4.16, 0], [x, 4.04, -1.22], [x, 3.96, -1.22]].reverse()), 0x6b7075)
      block(g, -1.2, -0.56, 1.02, 2.5, -0.7, 0.7, GLASSY)
      g.at()
      hull.at()
      // the garden round it: a low wall with an iron fence of red-brown, hedges, green posts with golden tips and chains
      for (const [p, q] of [[[-5, 2.3], [5, 2.3]], [[5, -2.3], [-5, -2.3]], [[5, 2.3], [5, -2.3]], [[-5, -2.3], [-5, 2.3]]]) {
        g.railing([p[0], 0.6, p[1]], [q[0], 0.6, q[1]], 0x7c2f22, { h: 0.95, post: 2.5, bars: 0.42, thick: 0.05 })
        const n = Math.round(hypot(q[0] - p[0], q[1] - p[1]) / 1.15)
        for (let i = 0; i < n; i++) {
          const t = (i + 0.5) / n,
            r = 0.5 + dice(i, p[0], p[1]) * 0.14
          g.turned([[0.66, r * 0.7], [0.98, r], [1.28, r * 0.82], [1.44, r * 0.3]].map(([y, u]) => [y, u, u * 0.8, mix(p[0], q[0], t) * 0.93, mix(p[1], q[1], t) * 0.84]), i % 2 ? 0x5f9a35 : 0x4f8a33, 7)
        }
      }
      for (const x of [-4.1, -1.4, 1.4, 4.1]) for (const z of [-1.5, 1.5]) g.turned([[0.7, 0.06], [1.75, 0.06], [1.8, 0.1], [1.9, 0.02]].map(([y, r]) => [y, r, r, x, z]), 0x1f5a3c, 6)
      hold(-5, 5, -2.3, 2.3, 2)
    },
    // น้องนกคุ่ม of the floating market Khlong Hae, since May 2026: a quail of brown and golden facets with a wide hat in a wooden
    // boat, on a blue stage
    quail(g, ink, b, s, { hull, hold }) {
      const ring = (y, r, k = 1, x = 0, z = 0, t = 0) => around(9, (v) => [x + r * k * cos(v + t), y, z - r * sin(v + t)]),
        WOOD = 0x8a4f26
      block(hull, -4.3, 4.3, 0, 0.45, -1.9, 1.9, 0x2f86cf)
      // the boat
      const rib = (x, w, y0, y1) => [[x, y0, w * 0.45], [x, y1, w], [x, y1, -w], [x, y0, -w * 0.45]],
        ribs = [rib(-3.9, 0.12, 1.25, 1.5), rib(-2.6, 0.75, 0.75, 1.3), rib(-0.9, 1.1, 0.5, 1.15), rib(0.9, 1.1, 0.5, 1.15), rib(2.6, 0.75, 0.75, 1.3), rib(3.9, 0.12, 1.25, 1.5)]
      hull.skin(ribs.map((r) => r.slice().reverse()), WOOD)
      for (let i = 0; i + 1 < ribs.length; i++) {
        const [p, q] = [ribs[i], ribs[i + 1]]
        hull.quad([p[1][0], p[1][1] + 0.02, p[1][2]], [q[1][0], q[1][1] + 0.02, q[1][2]], [q[2][0], q[2][1] + 0.02, q[2][2]], [p[2][0], p[2][1] + 0.02, p[2][2]], i % 2 ? 0xd9a04a : 0xcf9440)
        for (const k of [1, 2]) g.limb([[...p[k].slice(0, 1), p[k][1] + 0.06, p[k][2], 0.07], [...q[k].slice(0, 1), q[k][1] + 0.06, q[k][2], 0.07]], 0x6b3a1c, 4)
      }
      // feet, body, wings, head
      const X = 1.2
      for (const p of [-0.35, 0.35]) {
        hull.limb([[X + p, 1.2, 0.1, 0.11], [X + p, 1.75, 0.05, 0.13]], 0x7a4a2a, 5)
        for (const u of [-0.18, 0, 0.18]) g.limb([[X + p, 1.24, 0.1, 0.08], [X + p + u, 1.2, 0.48, 0.04]], 0x7a4a2a, 4)
      }
      hull.skin([ring(1.65, 0.35, 1, X), ring(2, 0.95, 1.05, X, 0, 0.3), ring(2.6, 1.15, 1.05, X), ring(3.15, 1, 1, X, 0, 0.3), ring(3.5, 0.72, 1, X)], 0xd19a4c)
      hull.skin([ring(1.8, 0.3, 1, X, 0.5), ring(2.15, 0.78, 1, X, 0.52, 0.3), ring(2.7, 0.9, 1, X, 0.5), ring(3.2, 0.66, 1, X, 0.42, 0.3)], 0xf0cf8e)
      for (const p of [-1, 1]) hull.skin([ring(1.95, 0.12, 0.5, X + p * 1.12, -0.25), ring(2.45, 0.55, 0.4, X + p * 1.2, -0.1, 0.3), ring(3, 0.48, 0.4, X + p * 1.12, 0), ring(3.25, 0.15, 0.5, X + p * 0.95, 0)], 0x8f5a2c)
      hull.skin([ring(3.35, 0.5, 1, X), ring(3.65, 0.82, 1.05, X, 0.05, 0.3), ring(4.15, 0.86, 1.05, X, 0.05), ring(4.6, 0.6, 1, X, 0, 0.3)], 0xc98d42)
      for (const p of [-1, 1]) {
        for (const [r, c, o] of [[0.25, 0xfaf6ee, 0], [0.18, 0x3a2414, 0.04], [0.06, 0xffffff, 0.08]]) g.plate(X + p * 0.36 + (o > 0.05 ? 0.06 : 0), 4.05 + (o > 0.05 ? 0.07 : 0), 0.78 + o, r, 0.05, c, 10)
        g.limb([[X + p * 0.55, 4.42, 0.74, 0.05], [X + p * 0.3, 4.46, 0.82, 0.05]], 0x5a3a20, 4)
      }
      hull.limb([[X, 3.85, 0.8, 0.2], [X, 3.78, 1.02, 0.13], [X, 3.68, 1.2, 0.02]], 0x2c2a2a, 6)
      // the hat of palm leaf
      hull.skin([ring(4.32, 1.75, 1, X, -0.05), ring(4.4, 1.72, 1, X, -0.05), ring(4.85, 0.95, 1, X, -0.05, 0.1), ring(5.3, 0.18, 1, X, -0.05)], 0xb97a34)
      // the oar in its wing
      hull.limb([[X + 1.15, 3.0, 0.75, 0.06], [X + 1.75, 1.2, 1.5, 0.06]], 0x9a5a2a, 6)
      hull.limb([[X + 1.75, 1.2, 1.5, 0.07], [X + 1.95, 0.65, 1.72, 0.2], [X + 2.05, 0.35, 1.85, 0.12]], 0xb06a32, 6, 0.3)
      // the board of the market behind it, on two posts
      for (const x of [-3.4, 0.2]) hull.limb([[x, 0.3, -1.6, 0.07], [x, 5.2, -1.6, 0.07]], 0x3a3d3f, 6)
      block(hull, -3.9, 0.7, 3.6, 4.35, -1.55, -1.42, 0x2f6f4a)
      block(hull, -3.3, 0.1, 4.4, 5.9, -1.55, -1.42, 0xf3ead2)
      ink.words('heavy', 'ตลาดน้ำ', -1.6, 5.25, -1.4, 0.42, 0xd98a1a, { deep: 0.05 })
      ink.words('heavy', 'คลองแห', -1.6, 4.58, -1.4, 0.46, 0xc8242c, { deep: 0.05 })
      ink.words('heavy', 'KHLONGHAE FLOATING MARKET', -1.6, 3.85, -1.4, 0.28, 0xffffff, { deep: 0.03, wide: 4.3 })
      hold(-4.3, 4.3, -1.9, 1.9, 3)
    },
  }
})())
