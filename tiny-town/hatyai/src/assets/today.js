// ---- what Hat Yai looks like since the rebuilding of 2024 to 2026: the clock tower in its coat of cut steel, the fountain
// with pools to sit by, the gate of Chinatown, the houses that are new. After published pictures that were only looked at
// (README). In metres like all of PLACES: x to the right as you face them, y up, z out to the front ----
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
    // the white tent along the front of the Plaza, with its rows of red chairs
    marquee(g, ink, b, { wide: W, deep: D }, { hull, shut }) {
      const n = Math.round(W / 4.8),
        bow = Array.from({ length: 9 }, (_, i) => [(-D / 2) * cos((i / 8) * PI), 3.1 + 1.9 * sin((i / 8) * PI)])
      for (let i = 0; i < n; i++) {
        const [x0, x1] = [-W / 2 + (i * W) / n, -W / 2 + ((i + 1) * W) / n]
        for (let j = 0; j < 8; j++) {
          const [[z, y], [w, v]] = [bow[j], bow[j + 1]],
            c = i % 2 ? 0xf6f7f5 : 0xeceeec
          hull.quad([x0, y, z], [x0, v, w], [x1, v, w], [x1, y, z], c)
          hull.quad([x0, y - 0.03, z], [x1, y - 0.03, z], [x1, v - 0.03, w], [x0, v - 0.03, w], 0xdfe3e4)
        }
      }
      for (let i = 0; i <= n; i++) {
        const x = -W / 2 + (i * W) / n
        for (const p of [-1, 1]) {
          hull.box(x, 1.55, (p * D) / 2, 0.1, 3.1, 0.1, 0xcfd3d4)
          shut([[x - 0.1, (p * D) / 2 - 0.1], [x + 0.1, (p * D) / 2 - 0.1], [x + 0.1, (p * D) / 2 + 0.1], [x - 0.1, (p * D) / 2 + 0.1]], 3)
        }
        g.limb(bow.map(([z, y]) => [x, y - 0.06, z, 0.04]), 0xcfd3d4, 4)
      }
      for (let x = -W / 2 + 1.4; x < W / 2 - 1; x += 1.15)
        for (const z of [-2.3, -1.35, 1.35, 2.3]) {
          if (dice(Math.round(x * 10), Math.round(z * 10), 5) < 0.12) continue
          g.box(x, 0.45, z, 0.46, 0.05, 0.46, 0xc8242c)
          g.box(x - 0.21, 0.72, z, 0.05, 0.5, 0.44, 0xc8242c)
          for (const [p, q] of [[-1, -1], [1, 1], [-1, 1], [1, -1]]) g.box(x + p * 0.19, 0.22, z + q * 0.19, 0.04, 0.44, 0.04, 0xa81d25)
        }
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
      for (let i = 0; i < 30; i++) {
        const [x, y, r] = [mix(-12.6, -L - 1.5, dice(i, 1, 77)), 2.6 + 1.9 * dice(i, 2, 77), 0.14 + 0.2 * dice(i, 3, 77)]
        g.plate(x, y, -0.25, r, 0.07, [0x6d7578, 0x7d8588, 0x4a5053][i % 3], 7)
      }
      for (const [y0, y1, z] of [[5.1, 6.3, 1.4], [1.15, 2, 0.9]]) {
        for (let i = 0; i < 8; i++) {
          const [a, c] = [-13.9 + i * 0.82, -13.9 + (i + 1) * 0.82]
          hull.quad([a, y0, z], [c, y0, z], [c, y1, -0.55], [a, y1, -0.55], TILES[i % 2])
        }
        block(hull, -13.9, -7.34, y0 - 0.16, y0, z - 0.12, z + 0.02, RIM)
      }
      hull.limb([[-13.6, 6.5, -0.2, 0.2], [-12.4, 7, -0.2, 0.24], [-11.5, 7.1, -0.2, 0.22], [-10.9, 8.1, -0.2, 0.3], [-10.3, 7.1, -0.2, 0.22], [-9.4, 7, -0.2, 0.24], [-8.2, 6.5, -0.2, 0.2]], 0x8fb0b8, 6)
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
        o = { tiles: TILES, rim: 0x2f7a5a, under: 0x8f2f22, out: 0.3, horn: 0.12 }
      block(hull, -W / 2, W / 2, 0, 0.3, -D / 2, D / 2, 0xc9c3b6)
      for (const x of [-1, 1]) for (const z of [-1, 1]) {
        hull.turned([[0.3, 0.32], [0.6, 0.32], [0.64, 0.2], [H - 2.1, 0.18]].map(([y, r]) => [y, r, r, x * (W / 2 - 0.8), z * (D / 2 - 0.7)]), 0xa8281f, 8)
        hold(x * (W / 2 - 0.8) - 0.3, x * (W / 2 - 0.8) + 0.3, z * (D / 2 - 0.7) - 0.3, z * (D / 2 - 0.7) + 0.3, 3)
      }
      block(hull, -W / 2 + 0.5, W / 2 - 0.5, H - 2.3, H - 1.9, -D / 2 + 0.4, D / 2 - 0.4, 0x2f6f9a)
      hull.eave(H - 1.95, W + 0.6, D + 0.6, W * 0.62, D * 0.5, 0.85, 0.5, o)
      block(hull, -W * 0.3, W * 0.3, H - 1.15, H - 0.6, -D * 0.22, D * 0.22, 0xa8281f)
      hull.eave(H - 0.65, W * 0.78, D * 0.72, W * 0.5, 0.2, 0.9, 0.45, o)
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
      hull.eave(5.8, 2 * X + 1.3, 2.8, 2 * X - 0.2, 0.3, 1.15, 0.5, { tiles: [0xf0a51f, 0xe39112], rim: 0x2f7a5a, under: 0x8f2f22, out: 0.35, horn: 0.16 })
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
