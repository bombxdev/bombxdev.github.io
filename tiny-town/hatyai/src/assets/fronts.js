// ---- fronts of well-known houses, after published pictures that were only looked at (README) ----
// They stand before the plain outline of the house like the boards of nameboards.js, in metres: x to the right as you face
// them, y up, z out of the wall
Object.assign(PLACES, (() => {
  const GOLD = 0xd9a63a,
    CREAM = 0xe4dfd1,
    WHITE = 0xefece4,
    PANE = 0x7fb0a8
  // a window with its frame, its panes and a sill
  const pane = (g, x, y0, y1, z, w, cols = 2, c = PANE) => {
    block(g, x - w / 2 - 0.09, x + w / 2 + 0.09, y0 - 0.09, y1 + 0.09, z - 0.02, z + 0.03, WHITE)
    block(g, x - w / 2, x + w / 2, y0, y1, z + 0.02, z + 0.045, c)
    for (let i = 1; i < cols; i++) block(g, x - w / 2 + (w * i) / cols - 0.035, x - w / 2 + (w * i) / cols + 0.035, y0, y1, z + 0.04, z + 0.07, WHITE)
    block(g, x - w / 2, x + w / 2, y0 + (y1 - y0) * 0.66, y0 + (y1 - y0) * 0.66 + 0.07, z + 0.04, z + 0.07, WHITE)
  }
  const oval = (g, x, y, z, rx, ry, c, n = 24) => {
    const at = (i) => [x + rx * cos((i / n) * 2 * PI), y + ry * sin((i / n) * 2 * PI), z]
    for (let i = 0; i < n; i++) g.tri([x, y, z], at(i), at(i + 1), c)
  }
  // a slab of a roof that rises to the front: from (y0, z0) at the back to (y1, z1)
  const wing = (g, x0, x1, y0, z0, y1, z1, thick, under, edge, top) => {
    g.quad([x0, y1, z1], [x1, y1, z1], [x1, y0, z0], [x0, y0, z0], top)
    g.quad([x1, y1 - thick, z1], [x0, y1 - thick, z1], [x0, y0 - thick, z0], [x1, y0 - thick, z0], under)
    g.quad([x0, y1 - thick, z1], [x1, y1 - thick, z1], [x1, y1, z1], [x0, y1, z1], edge)
    g.quad([x1, y0 - thick, z0], [x0, y0 - thick, z0], [x0, y0, z0], [x1, y0, z0], edge)
    g.quad([x0, y0 - thick, z0], [x0, y1 - thick, z1], [x0, y1, z1], [x0, y0, z0], edge)
    g.quad([x1, y1 - thick, z1], [x1, y0 - thick, z0], [x1, y0, z0], [x1, y1, z1], edge)
  }
  return {
    // จัตุรัสนครหาดใหญ่ behind the clock tower, which everybody calls พลาซ่า: between two long wings the high middle with its
    // screen, over a ground floor of dark red granite; flat roofs that rise to the front, gates of red and gold for the
    // Chinese New Year, lanterns under the canopy
    plaza(g, ink, b, { text }, { hull, big, lit, shut, hold, park }) {
      const GRANITE = 0x5a2a2b,
        EAVE = 0xc2ad85,
        BRONZE = 0x8f7448
      for (const s of [-1, 1]) {
        const at = (p, q) => (s < 0 ? [-q, -p] : [p, q]),
          box = (m, p, q, ...rest) => block(m, ...at(p, q), ...rest),
          piers = [14.3, 18.6, 22.9, 27.0, 30.2]
        // the wing: its wall, its piers, its rows of windows, the open gallery under the roof
        box(hull, 13.4, 30.7, 3.9, 11.7, -3, 0.12, CREAM)
        box(hull, 13.4, 30.7, 3.55, 4.05, 0, 0.3, GRANITE)
        box(g, 13.4, 30.7, 0, 3.6, 0.02, 0.05, 0x211e1f)
        for (const p of piers) {
          box(hull, p - 0.5, p + 0.5, 0, 4.05, 0, 0.75, GRANITE)
          box(hull, p - 0.36, p + 0.36, 4.05, 11.7, 0, 0.5, WHITE)
          // (a little stone of another colour set into it at an angle)
          g.quad([s * p - 0.24, 9.1, 0.52], [s * p, 8.86, 0.52], [s * p + 0.24, 9.1, 0.52], [s * p, 9.34, 0.52], EAVE)
        }
        box(hull, 13.4, 30.7, 4.1, 4.3, 0, 2.1, 0x857867)
        for (const y of [6.75, 9.15, 11.5]) box(hull, 13.4, 30.7, y, y + 0.22, 0, 0.62, WHITE)
        for (let i = 0; i < 3; i++) {
          const x = (s * (piers[i] + piers[i + 1])) / 2
          pane(g, x, 4.75, 6.45, 0.12, 2.7, 3)
          pane(g, x, 7.35, 8.8, 0.12, 3.1, 3)
          block(g, x - 1.55, x + 1.55, 9.9, 11.3, 0.12, 0.15, 0x56676c)
          block(g, x - 1.55, x + 1.55, 9.85, 10.35, 0.18, 0.3, WHITE)
          // what is sold below: clothes on rails, tables
          if (i) rack(g, x - 0.9, 1.0, 1.9, i + 20 * (s + 2))
          stall(g, x + (i ? 1.1 : 0), 1.25, i ? 1.5 : 2.6, 0.9, i + 7 * (s + 2))
          b(x, 3.3, 0.5, 1.4, 0.07, 0.14, 'lamp')
        }
        wing(hull, ...at(13.2, 31.6), 11.9, -4, 13.1, 3.1, 0.34, EAVE, 0xa9a596, 0xb9b5aa)
        // the end of it: a white tower with the sign of the town in gold on black
        box(hull, 27.3, 31.0, 4.05, 11.25, 0, 1.0, WHITE)
        box(hull, 27.15, 31.15, 11.2, 11.5, -0.2, 1.15, WHITE)
        box(g, 27.9, 29.5, 5.0, 10.4, 1.0, 1.04, 0x22272b)
        box(g, 29.9, 30.6, 5.0, 10.4, 1.0, 1.04, 0x39302f)
        const X = s * 28.7
        oval(g, X, 8.0, 1.06, 0.72, 1.3, GOLD)
        oval(g, X, 8.0, 1.075, 0.62, 1.18, 0x22272b)
        figure(g, X, 7.05, 1.16, 1.05, GOLD)
      }
      // the middle: two white towers and between them the screen in a frame of bronze
      block(hull, -13.4, 13.4, 3.9, 15.0, -9, 0.3, CREAM)
      for (const s of [-1, 1]) {
        const [x0, x1] = s < 0 ? [-13.6, -9.0] : [9.0, 13.6]
        block(hull, x0, x1, 4.05, 14.0, 0.2, 2.3, WHITE)
        block(hull, x0 - 0.2, x1 + 0.2, 13.9, 14.3, 0, 2.5, WHITE)
        for (const u of [-1.15, 1.15]) {
          const x = (x0 + x1) / 2 + u
          pane(g, x, 4.7, 5.9, 2.3, 1.5)
          pane(g, x, 6.9, 10.2, 2.3, 1.5)
          pane(g, x, 11.4, 13.1, 2.3, 1.5)
        }
      }
      for (let i = 0; i < 6; i++) pane(g, -7.2 + i * 2.88, 5.5, 6.7, 0.3, 2.3, 2)
      for (const x of [-6, 0, 6]) block(g, x - 1.7, x + 1.7, 14.15, 14.85, 0.3, 0.34, 0x56676c)
      block(hull, -8.8, 8.8, 7.0, 13.7, 0.3, 2.7, BRONZE)
      for (const [y0, y1] of [[7.0, 7.35], [13.35, 13.7]]) block(g, -8.8, 8.8, y0, y1, 2.7, 2.82, 0xa98d5c)
      for (const x of [-8.62, 8.62]) block(g, x - 0.18, x + 0.18, 7.0, 13.7, 2.7, 2.82, 0xa98d5c)
      lit.quad([-7.9, 7.6, 2.84], [7.9, 7.6, 2.84], [7.9, 13.1, 2.84], [-7.9, 13.1, 2.84], 0xc81f2a)
      big.words('book', text[1], 0, 10.5, 2.86, 1.15, 0xffffff, { deep: 0, wide: 14 })
      big.words('book', text[2], 0, 8.75, 2.86, 0.8, 0xffd75a, { deep: 0, wide: 12 })
      g.turned([[13.7, 1.15, 0.2, 0, 1.9], [14.2, 1.05, 0.2, 0, 1.9], [14.7, 0.6, 0.2, 0, 1.9], [14.85, 0.1, 0.1, 0, 1.9]], GOLD, 16)
      wing(hull, -16.4, 16.4, 15.0, -9, 17.3, 5.0, 0.42, EAVE, 0xb3af9f, 0xbcb8ac)
      // the ground floor: granite, the wide glass doors, the small ones on both sides
      block(hull, -13.8, -7.9, 0, 4.1, 0, 2.5, GRANITE)
      block(hull, 7.9, 13.8, 0, 4.1, 0, 2.5, GRANITE)
      block(hull, -7.9, 7.9, 3.7, 5.2, 0, 0.5, GRANITE)
      b(0, 1.85, 0.35, 15.8, 3.7, 0.16, 'glass')
      for (let i = 0; i <= 8; i++) block(g, -7.85 + i * 1.96, -7.77 + i * 1.96, 0, 3.7, 0.4, 0.5, 0xb9bdbc)
      for (const s of [-1, 1]) {
        block(g, s * 11.35 - 0.85, s * 11.35 + 0.85, 0, 2.9, 2.5, 2.54, 0x1d1b1c)
        pane(g, s * 9.0, 1.0, 2.9, 2.5, 1.3, 1, 0x39474b)
      }
      // the canopy with the name on it, lanterns under it
      block(hull, -9.9, 9.9, 4.55, 4.95, 0.4, 5.6, 0x857867)
      block(hull, -10, 10, 4.9, 5.05, 0.4, 5.75, 0xa1937d)
      for (const s of [-1, 1]) g.limb([[s * 8.6, 0, 5.1, 0.17], [s * 8.6, 4.6, 5.1, 0.17]], 0x6a5d50, 10)
      big.words('book', text[0], 0, 5.24, 5.45, 0.92, GOLD, { deep: 0.14, wide: 18.4 })
      for (let i = 0; i < 12; i++) lantern(g, lit, -7.7 + i * 1.4, 4.5, 5.15, 0.3)
      // the gates: red posts with gold, over the small doors a roof with curled ends
      const post = (x, z) => {
        block(hull, x - 0.48, x + 0.48, 0, 3.55, z, z + 0.28, 0xc22c1e)
        for (const e of [-0.42, 0.36]) block(g, x + e, x + e + 0.06, 0.1, 3.45, z + 0.28, z + 0.3, GOLD)
        for (let i = 0; i < 6; i++) {
          const y = 0.5 + i * 0.5
          g.quad([x - 0.22, y, z + 0.3], [x, y - 0.22, z + 0.3], [x + 0.22, y, z + 0.3], [x, y + 0.22, z + 0.3], i % 2 ? 0xf0c95a : GOLD)
        }
      }
      for (const x of [-7.2, -3.7, 3.7, 7.2]) post(x, 2.7)
      for (const s of [-1, 1]) {
        const x = s * 11.35
        for (const e of [-1.35, 1.35]) post(x + e, 2.52)
        block(g, x - 1.7, x + 1.7, 3.55, 3.85, 2.5, 3.0, 0xf0e3c0)
        block(g, x - 1.5, x + 1.5, 3.85, 4.75, 2.55, 2.95, 0xb3172c)
        for (let i = -5; i <= 5; i++) block(g, x + i * 0.27 - 0.03, x + i * 0.27 + 0.03, 3.9, 4.7, 2.95, 2.98, 0x8c0f22)
        block(g, x - 1.75, x + 1.75, 4.75, 4.95, 2.45, 3.05, 0xf0e3c0)
        for (const e of [-1, 1]) horn(g, x + e * 1.7, 4.85, 2.75, 0.75, e, 0, 0xf0e3c0)
      }
      for (const [x0, x1, z] of [[-13.8, -7.9, 2.9], [7.9, 13.8, 2.9]]) shut([[x0, 0], [x1, 0], [x1, z], [x0, z]], 4.5)
      for (const x of [-8.6, 8.6]) hold(x - 0.2, x + 0.2, 4.9, 5.3, 4.5)
      // blocks of stone keep the cars off the square, unless the market in its tent stands there (since May 2026; today.js)
      if (town.signs.some((s) => s.kind === 'marquee')) return
      for (const x of [-20, -15, -9.5, -5, 5, 9.5, 15, 20]) {
        block(g, x - 0.5, x + 0.5, 0, 0.62, 12.6, 13.5, 0xb9b2a4)
        hold(x - 0.5, x + 0.5, 12.6, 13.5, 0.62)
      }
      for (const x of [-19.4, -15.9, 15.9, 19.4]) park(x, 7.4, x < 0 ? 1 : -1)
    },
    // the portal of the Grand Plaza Hotel beside Lee Gardens: a wall of brown-grey granite with a deep opening, its name in gold
    granite(g, ink, b, { text, wide = 8.4, high = 9.4 }, { hull, big, shut, lit }) {
      const STONE = 0x85796d,
        W = wide / 2
      block(hull, -W, W, 5.2, high, 0, 1.5, STONE)
      for (const s of [-1, 1]) {
        const [x0, x1] = s < 0 ? [-W, -W + 1.3] : [W - 1.3, W]
        block(hull, x0, x1, 0, 5.2, 0, 1.5, STONE)
        shut([[x0, 0], [x1, 0], [x1, 1.5], [x0, 1.5]], high)
      }
      // (the joints between the slabs)
      for (let y = 1.3; y < high; y += 1.3) for (const z of [1.505]) {
        if (y > 5.2) block(g, -W, W, y, y + 0.025, z, z + 0.006, 0x6a6058)
        else for (const s of [-1, 1]) block(g, s < 0 ? -W : W - 1.3, s < 0 ? -W + 1.3 : W, y, y + 0.025, z, z + 0.006, 0x6a6058)
      }
      block(g, -W + 1.3, W - 1.3, 0, 5.2, 0.05, 0.09, 0x2a2624)
      b(0, 2.2, 0.16, 2 * W - 3, 4.2, 0.1, 'glass')
      for (let i = 0; i <= 4; i++) block(g, -W + 1.5 + ((2 * W - 3) * i) / 4 - 0.04, -W + 1.5 + ((2 * W - 3) * i) / 4 + 0.04, 0, 4.3, 0.2, 0.28, GOLD)
      for (const x of [-1.2, 1.2]) b(x, 5.12, 0.8, 0.6, 0.06, 0.3, 'lamp')
      for (const s of [-1, 1]) lantern(g, lit, s * (W - 1.9), 4.9, 1.0, 0.34)
      big.words('book', text[0], 0, 7.55, 1.5, 0.62, GOLD, { deep: 0.08, wide: wide - 1 })
      big.words('book', text[1], 0, 6.35, 1.5, 0.78, GOLD, { deep: 0.1, wide: wide - 0.8 })
      for (const [i, x] of [-2.6, 0, 2.6].entries()) flag(g, i === 1 ? 'thai' : 'king', x, high, 0.7, 3.4)
    },
  }
})())
// a red lantern with its gold caps and its tassel, hung up at (x, y, z), r across
function lantern(g, lit, x, y, z, r) {
  g.box(x, y + 0.1, z, 0.02, 0.2, 0.02, 0x3a2a1c)
  g.turned([[y - 0.06, r * 0.4, r * 0.4, x, z], [y, r * 0.4, r * 0.4, x, z]], 0xd8a63a, 7)
  lit.turned([[y - 0.06 - r * 1.7, r * 0.4, r * 0.4, x, z], [y - 0.06 - r * 1.45, r * 0.85, r * 0.85, x, z], [y - 0.06 - r * 0.85, r, r, x, z], [y - 0.06 - r * 0.25, r * 0.85, r * 0.85, x, z], [y - 0.06, r * 0.4, r * 0.4, x, z]], 0xd6281b, 9)
  g.turned([[y - 0.12 - r * 2.6, 0.01, 0.01, x, z], [y - 0.1 - r * 2.2, r * 0.13, r * 0.13, x, z], [y - 0.06 - r * 1.7, r * 0.11, r * 0.11, x, z]], 0xe0b23a, 5)
}
