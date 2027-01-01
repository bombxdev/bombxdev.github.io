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
    // โอ๊ควูด เซ็นทรัล หาดใหญ่, which opens at the beginning of 2027: a slim slab beside Central, black between pale fins, a wall
    // of cream panels to the south, copper at its foot and on its roof
    oakwood(g, ink, b, { wide: W, deep: D, high: H }, { hull, big, lit }) {
      const BLACK = 0x23262b,
        CREAM = 0xe6dccb,
        COPPER = 0xb06f3d,
        GLASS = 0x46535e
      for (const q of [g, hull, lit, big]) q.at(0, 0, 0, 1, 0)
      for (const s of [1, -1]) {
        for (const q of [g, hull, lit, big]) q.at(0, 0, 0, 1, s > 0 ? 0 : PI)
        const z = D / 2
        // (x runs from the south-west end on the front, and the other way round at the back)
        const at = (x) => s * x,
          bays = 10,
          [x0, x1] = [-W / 2 + 2.2, W / 2 - 0.6]
        block(hull, -W / 2 - 0.1, W / 2 + 0.1, 14, H, z, z + 0.12, BLACK)
        for (let i = 0; i <= bays; i++) {
          const x = at(mix(x0, x1, i / bays))
          block(hull, x - 0.42, x + 0.42, 14, H - 0.6, z + 0.1, z + 0.5, CREAM)
        }
        for (let i = 0; i < 13; i++) block(hull, at(x0), at(x1), 14 + i * 3.3, 14.35 + i * 3.3, z + 0.1, z + 0.26, 0x3a3f45)
        for (let i = 0; i < bays; i++)
          for (let j = 0; j < 13; j++) {
            const x = at(mix(x0, x1, (i + 0.5) / bays))
            g.quad([x - 1.25, 14.75 + j * 3.3, z + 0.15], [x + 1.25, 14.75 + j * 3.3, z + 0.15], [x + 1.25, 16.9 + j * 3.3, z + 0.15], [x - 1.25, 16.9 + j * 3.3, z + 0.15], dice(i, j, s + 5) < 0.3 ? 0x5f6d78 : GLASS)
          }
        // the foot: a glass hall, and over it three storeys behind upright fins of copper
        block(hull, -W / 2 - 0.9, W / 2 + 0.9, 4.3, 14, z, z + 0.3, 0x2b2622)
        for (let i = 0; i <= 34; i++) {
          const x = mix(-W / 2 - 0.9, W / 2 + 0.9, i / 34)
          block(hull, x - 0.2, x + 0.2, 4.3, 14, z + 0.3, z + 0.85, i % 4 ? COPPER : 0xc58450)
        }
        for (const y of [4.1, 7.4, 10.7, 13.9]) block(hull, -W / 2 - 1, W / 2 + 1, y, y + 0.25, z, z + 0.9, 0x8f5930)
        block(lit, -W / 2, W / 2, 0.3, 4.1, z, z + 0.1, 0xc9b48a)
        rowOf(12, -W / 2, W / 2, (x) => block(g, x - 0.12, x + 0.12, 0, 4.1, z + 0.08, z + 0.3, BLACK))
        if (s > 0) {
          block(hull, -4, 9, 4.0, 4.3, z, z + 3.6, 0x3a3029)
          for (const x of [-3.6, 8.6]) block(g, x - 0.15, x + 0.15, 0, 4, z + 3.1, z + 3.4, BLACK)
          big.words('hand', 'Oakwood', -W / 2 + 6.2, 11.4, z + 0.88, 1.05, 0xfaf6ee, { deep: 0.1, coarse: 3 })
        }
        // the copper box on the roof, its name on both long sides
        const [c0, c1] = [at(-W / 2 - 0.3), at(W / 2 - 13)]
        block(hull, c0, c1, H + 1.8, H + 8.2, z - 1.4, z + 0.35, COPPER)
        for (let i = 1; i < 9; i++) block(g, mix(c0, c1, i / 9) - 0.06, mix(c0, c1, i / 9) + 0.06, H + 1.8, H + 8.2, z + 0.34, z + 0.4, 0x8f5930)
        big.words('hand', 'Oakwood', at(-W / 2 + 8), H + 3.7, z + 0.42, 2.7, 0xfdfaf2, { deep: 0.16, coarse: 2 })
        block(hull, at(-W / 2), at(W / 2), H, H + 1.8, z - 1.2, z - 0.1, BLACK)
      }
      // the two ends
      for (const s of [-1, 1]) {
        for (const q of [g, hull, lit, big]) q.at(0, 0, 0, 1, (s * PI) / 2)
        const z = W / 2
        block(hull, -D / 2, D / 2, 14, H, z, z + 0.14, s < 0 ? CREAM : BLACK)
        for (let j = 0; j < 13; j++) block(g, -D / 2, D / 2, 14 + j * 3.3, 14.08 + j * 3.3, z + 0.14, z + 0.2, s < 0 ? 0xb9ae9c : 0x3a3f45)
        for (const x of [-3.2, 0.6, 4.4]) block(g, x - 0.05, x + 0.05, 14, H, z + 0.14, z + 0.19, s < 0 ? 0xb9ae9c : 0x3a3f45)
        // (the corner windows towards the road)
        const e = s < 0 ? D / 2 - 2.4 : -D / 2
        block(hull, e, e + 2.4, 14, H, z + 0.1, z + 0.26, BLACK)
        for (let j = 0; j < 13; j++) block(g, e + 0.3, e + 2.1, 14.8 + j * 3.3, 16.9 + j * 3.3, z + 0.26, z + 0.3, GLASS)
        block(hull, -D / 2 - 0.9, D / 2 + 0.9, 4.3, 14, z, z + 0.3, 0x2b2622)
        for (let i = 0; i <= 14; i++) {
          const x = mix(-D / 2 - 0.9, D / 2 + 0.9, i / 14)
          block(hull, x - 0.2, x + 0.2, 4.3, 14, z + 0.3, z + 0.85, i % 4 ? COPPER : 0xc58450)
        }
        block(lit, -D / 2, D / 2, 0.3, 4.1, z, z + 0.1, 0xc9b48a)
        if (s > 0) continue
        block(hull, -D / 2, D / 2, H + 1.8, H + 8.2, z - 0.8, z + 0.35, COPPER)
        big.words('hand', 'Oakwood', 0, H + 3.9, z + 0.42, 2.2, 0xfdfaf2, { deep: 0.16, coarse: 2 })
      }
      for (const q of [g, hull, lit, big]) q.at()
      block(hull, -W / 2, W / 2 - 13, H + 7.9, H + 8.25, -D / 2 - 0.3, D / 2 + 0.3, 0x96602f)
    },
    // ตลาดพลาซ่า 2, built anew from 2024 to 2026: three floors of bare concrete, open to all sides, a market on the roof.
    // (Not open yet at the end of 2026: fences before the ground floor)
    plaza2(g, ink, b, { wide: W, high: H, text }, { hull, lit }) {
      const SLAB = 0xcdc9c0,
        DARK = 0x3f4346,
        floors = [0, 4.7, 9.4],
        n = max(2, Math.round(W / 7.6))
      block(hull, -W / 2, W / 2, 0, H - 1, 0.01, 0.06, DARK)
      for (const y of floors.slice(1)) block(hull, -W / 2 - 0.2, W / 2 + 0.2, y - 0.75, y + 0.15, 0, 0.9, SLAB)
      block(hull, -W / 2 - 0.2, W / 2 + 0.2, H - 1.5, H + 0.2, 0, 0.95, 0xe4e1d9)
      rowOf(n + 1, -W / 2 + 0.4, W / 2 - 0.4, (x) => block(hull, x - 0.35, x + 0.35, 0, H - 1, 0, 0.6, 0xb9b5ab))
      for (let i = 0; i < n; i++) {
        const [x0, x1] = [-W / 2 + 0.75 + (i * (W - 0.8)) / n, -W / 2 + 0.05 + ((i + 1) * (W - 0.8)) / n]
        for (const y of floors.slice(1)) g.railing([x0, y + 0.15, 0.8], [x1, y + 0.15, 0.8], 0x8b9297, { h: 1, post: 2.4, bars: 0.42, thick: 0.05 })
        // what can be seen of the inside: the next row of columns, lamps
        block(g, (x0 + x1) / 2 - 0.25, (x0 + x1) / 2 + 0.25, 0, H - 1.6, 0.07, 0.09, 0x6a6e70)
        for (const y of [3.6, 8.3]) block(lit, x0 + 1, x0 + 2.4, y, y + 0.08, 0.08, 0.14, 0xf4f1e2)
        block(g, x0, x1, 0, 1.9, 0.62, 0.68, i % 2 ? 0x2f7d5b : 0x2f6f9a)
        // the roofs of sheet metal over the market on top
        if (i % 2) {
          for (const x of [x0 + 0.4, x1 - 0.4]) block(hull, x - 0.06, x + 0.06, H + 0.2, H + 3, -1.3, -1.18, 0x8b9297)
          hull.quad([x0, H + 2.9, -0.7], [x1, H + 2.9, -0.7], [x1, H + 3.4, -5], [x0, H + 3.4, -5], 0xdfe3e2)
          hull.quad([x1, H + 2.85, -0.7], [x0, H + 2.85, -0.7], [x0, H + 3.35, -5], [x1, H + 3.35, -5], 0xa9afb0)
        }
      }
      if (!text) return
      const w = min(W * 0.5, 24)
      block(hull, -w / 2, w / 2, H - 2.7, H + 1.5, 0.9, 1.1, 0x1f5f8b)
      title(ink, 'heavy', text, 0, H - 2.5, H + 1.35, 1.12, w * 0.9, 0xffffff, { most: 1.7, sizes: [1, 0.5] })
    },
    // จี แกเธอร์ beside the night market Greenway: two storeys of glass in a grey frame, a band of sheet metal whose lower edge
    // runs in a wave, on the market's side a balcony with lit shops
    ggather(g, ink, b, { wide: W, high: H, market }, { hull, big, lit }) {
      const BAND = 0xc6cac9,
        FRAME = 0x4d4a47,
        n = max(3, Math.round(W / 3.2)),
        low = (x) => H - 3.1 + 1.15 * sin((x / W) * 5.2 + 0.6)
      for (const [y0, y1] of [[0.15, 3.5], [3.95, H - 1.6]]) block(market ? lit : hull, -W / 2, W / 2, y0, y1, 0.02, 0.1, market ? 0xd9b777 : 0x54666c)
      block(hull, -W / 2, W / 2, 3.45, 3.95, 0.02, 0.3, FRAME)
      for (let i = 0; i <= n; i++) {
        const x = mix(-W / 2, W / 2, i / n)
        block(hull, x - (i % 2 ? 0.06 : 0.16), x + (i % 2 ? 0.06 : 0.16), 0, H - 1.5, 0.05, i % 2 ? 0.16 : 0.34, FRAME)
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
    // the golden letters on the blue front of the station: the hotel on its upper floors. (place: that of the station's front)
    trainhotel(g, ink, b, { wide: W }, { big }) {
      big.words('bold', 'THE TRAIN HOTEL', 0, 12.6, 0.46, 1.05, 0xe9b94a, { deep: 0.12, wide: W * 0.28, coarse: 3 })
      ink.words('bold', 'เดอะ เทรน โฮเทล', 0, 11.1, 0.46, 0.7, 0xf4f5f8, { deep: 0.08, wide: W * 0.26, coarse: 4 })
    },
    // the steam engine No. 32 on its piece of track before the station: black, a green boiler, a chimney like a funnel
    engine32(g, ink, b, s, { hull, hold }) {
      const BLACK = 0x1f2224,
        GREEN = 0x2f6b4a,
        BRASS = 0xd0a040,
        RED = 0xa82d24
      block(hull, -8, 8, 0, 0.28, -1.9, 1.9, 0xa59d90)
      for (let i = 0; i < 21; i++) g.box(-7.5 + i * 0.75, 0.33, 0, 0.24, 0.12, 2.1, 0x6b5138)
      for (const z of [-0.5, 0.5]) hull.box(0, 0.46, z, 15.6, 0.14, 0.09, 0x8a7f78)
      const wheelAt = (x, r, c) => {
        for (const q of [-1, 1]) hull.limb([[x, 0.53 + r, q * 0.58, r], [x, 0.53 + r, q * 0.72, r]].map((v) => (q < 0 ? v : v)), c, 14)
        for (const q of [-1, 1]) g.limb([[x, 0.53 + r, q * 0.72, r * 0.72], [x, 0.53 + r, q * 0.745, r * 0.72]], RED, 12)
      }
      for (const x of [-0.6, 0.95, 2.5]) wheelAt(x, 0.62, BLACK)
      wheelAt(4.3, 0.36, BLACK)
      for (const x of [-5.9, -4.6, -3.3]) wheelAt(x, 0.42, BLACK)
      // frame, boiler, smoke box, fire box, cab
      block(hull, -2.4, 5.1, 1.15, 1.45, -1.05, 1.05, BLACK)
      for (const q of [-1, 1]) {
        block(hull, -2.4, 4.9, 1.42, 1.5, q * 0.62, q * 1.28, BLACK)
        block(g, -0.6, 2.5, 0.98, 1.12, q * 0.76, q * 0.84, 0xb4b8ba)
        block(hull, 3.6, 4.7, 0.95, 1.5, q * 0.72, q * 1.2, BLACK)
      }
      hull.limb([[-1, 2.3, 0, 0.72], [3.3, 2.3, 0, 0.72]], GREEN, 16)
      hull.limb([[3.3, 2.3, 0, 0.77], [4.75, 2.3, 0, 0.77], [4.86, 2.3, 0, 0.6]], BLACK, 16)
      for (const x of [-0.9, 0.3, 1.5, 2.7]) g.limb([[x, 2.3, 0, 0.745], [x + 0.08, 2.3, 0, 0.745]], BRASS, 16)
      hull.turned([[2.95, 0.2], [3.5, 0.2], [4.0, 0.44], [4.2, 0.46], [4.3, 0.3]].map(([y, r]) => [y, r, r, 4.1, 0]), BLACK, 12)
      for (const [x, c] of [[1.9, BRASS], [0.6, GREEN]]) hull.turned([[2.9, 0.32], [3.25, 0.32], [3.45, 0.2], [3.5, 0.03]].map(([y, r]) => [y, r, r, x, 0]), c, 10)
      hull.turned([[3.0, 0.16], [3.3, 0.16]].map(([y, r]) => [y, r, r, 4.72, 0]), BRASS, 8)
      block(hull, -2.5, -0.95, 1.45, 2.4, -1.15, 1.15, GREEN)
      for (const x of [-2.45, -1.05]) for (const q of [-1, 1]) block(hull, x - 0.05, x + 0.05, 2.4, 3.55, q * 1.08 - 0.05, q * 1.08 + 0.05, BLACK)
      hull.limb([[-2.75, 3.1, 0, 1.3], [-0.75, 3.1, 0, 1.3]].map(([x, y, z, r]) => [x, y - 0.55, z, r]), BLACK, 12, 1)
      block(hull, -2.7, -0.8, 1.5, 3.2, -1.02, 1.02, 0x2b2f31)
      // the tender, full of fire wood
      block(hull, -6.7, -2.9, 1.1, 1.4, -1.05, 1.05, BLACK)
      block(hull, -6.6, -3, 1.4, 2.55, -1.15, 1.15, GREEN)
      for (let i = 0; i < 12; i++) g.limb([[-6.3 + (i % 6) * 0.55, 2.6 + (i > 5 ? 0.22 : 0), -0.95, 0.13], [-6.3 + (i % 6) * 0.55, 2.6 + (i > 5 ? 0.22 : 0), 0.95, 0.13]], 0x7a5a3c, 6)
      // the buffer beam, the lamp, the number
      block(hull, 5.05, 5.3, 1.05, 1.55, -1.2, 1.2, RED)
      for (const q of [-1, 1]) {
        g.at(0, 0, 0, 1, q > 0 ? 0 : PI)
        ink.at(0, 0, 0, 1, q > 0 ? 0 : PI)
        ink.words('heavy', '32', q * -1.72, 1.72, 1.17, 0.42, BRASS, { deep: 0.03, coarse: 3 })
        ink.words('heavy', '32', q * -4.8, 1.75, 1.17, 0.5, BRASS, { deep: 0.03, coarse: 3 })
      }
      g.at()
      ink.at()
      for (const [x0, z0, x1, z1] of [[-8, 1.9, 8, 1.9], [-8, -1.9, 8, -1.9], [-8, -1.9, -8, 1.9], [8, -1.9, 8, 1.9]]) g.railing([x0, 0.1, z0], [x1, 0.1, z1], 0xd9dcd8, { h: 0.8, post: 2, bars: 9, thick: 0.06 })
      hold(-8.1, 8.1, -2, 2, 2)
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
