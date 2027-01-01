// ---- what is sold in the street ----
// The stalls of the markets (where they stand: bazaar.js): a canopy, a name on it and under it a counter with its goods, in
// the same metres as the things before the shops (goods.js), and built, lit and run over like those. The back is at z = 0,
// where whoever sells stands; who buys comes up to it at z = 1.5
const STALLS = (() => {
  const { mixed, legs, can, heap, ball, wheel, glassBox, table } = goods.tools,
    STEEL = 0xc6cdd0,
    PALE = 0xe9ecec,
    DARK = 0x2b2e30,
    LEAF = 0x4f8a3a,
    TOP = 0.82 // (how high a counter is)
  // ---- the counter itself: a cart on wheels, or a table under a cloth; the board on its front has the colour of the name
  const counter = (g, t, cloth, w = 1.7) => {
    if (cloth === undefined) {
      g.box(0, 0.51, 1.07, w - 0.08, 0.54, 0.6, STEEL)
      g.box(0, 0.8, 1.07, w, 0.04, 0.7, PALE)
      for (const x of [-0.58, 0.58]) wheel(g, x, 0.17, 1.38, 0.17)
      g.box(0, 0.2, 1.07, w - 0.3, 0.05, 0.5, 0x7d8486)
    } else {
      g.box(0, 0.4, 1.07, w - 0.03, 0.78, 0.65, cloth)
      g.box(0, 0.8, 1.07, w + 0.02, 0.035, 0.7, mixed(cloth, 0xffffff, 0.35))
    }
    t.box(0, 0.5, 1.409, 1.58, 0.31, 0.014, 0xffffff)
  }
  // a tray with a heap of something in three shades of its colour
  const tray = (g, x, y, z, w, d, h, c, rim = PALE, n = 4, m = 3) => {
    g.box(x, y + 0.02, z, w, 0.045, d, rim)
    heap(g, x, y + 0.035, z, w * 0.9, d * 0.88, h, Array.isArray(c) ? c : [c, mixed(c, 0xffffff, 0.22), mixed(c, 0x000000, 0.2)], n, m)
  }
  // charcoal in a long iron box, glowing
  const coals = (g, s, x, z, w, d) => {
    g.box(x, TOP + 0.09, z, w, 0.14, d, DARK)
    s.box(x, TOP + 0.158, z, w * 0.9, 0.008, d * 0.72, 0xc23a12)
    for (let i = 0; i < 3; i++) g.box(x, TOP + 0.172, z + (i - 1) * d * 0.36, w, 0.008, 0.01, 0x8d9496)
  }
  const skewers = (g, x0, n, gap, z, c, y = TOP + 0.19) => {
    for (let i = 0; i < n; i++) {
      g.box(x0 + i * gap, y, z + 0.1, 0.01, 0.01, 0.4, 0xd9b98a)
      g.box(x0 + i * gap, y + 0.004, z - 0.02, gap * 0.55, 0.032, 0.25, c[i % c.length])
    }
  }
  const prawn = (g, x, y, z, k, c, claw) => {
    g.limb([[x - 0.11 * k, y, z - 0.02, 0.008], [x - 0.06 * k, y + 0.02, z, 0.026], [x, y + 0.03, z + 0.012, 0.032], [x + 0.06 * k, y + 0.02, z, 0.022], [x + 0.11 * k, y + 0.005, z - 0.04, 0.01]], c, 5)
    for (const e of [-0.03, 0.03]) g.tri([x - 0.1 * k, y + 0.01, z + e], [x - 0.2 * k, y + 0.03, z + e * 2.4], [x - 0.1 * k, y + 0.03, z + e * 1.4], claw)
  }
  const tag = (g, x, y, z) => g.box(x, y, z, 0.13, 0.09, 0.008, 0xfff3a8)
  // what hangs on a wire grid at the back
  const grid = (g, top = 1.86) => {
    for (const x of [-0.94, 0, 0.94]) g.box(x, top / 2, 0.05, 0.025, top, 0.025, 0xb5bbbd)
    for (let i = 0; i < 4; i++) g.box(0, top - i * 0.36, 0.05, 1.9, 0.016, 0.016, 0xb5bbbd)
  }
  const shirt = (g, x, y, z, c, print, k = 1) => {
    const p = (i, j, o = 0) => [x + i * k, y + j * k, z + o]
    g.quad(p(-0.16, -0.5), p(0.16, -0.5), p(0.15, 0), p(-0.15, 0), c)
    g.quad(p(-0.15, 0), p(-0.15, -0.14), p(-0.27, -0.2), p(-0.29, -0.1), mixed(c, 0x000000, 0.12))
    g.quad(p(0.15, -0.14), p(0.15, 0), p(0.29, -0.1), p(0.27, -0.2), mixed(c, 0x000000, 0.12))
    g.quad(p(-0.09, -0.3, 0.006), p(0.09, -0.3, 0.006), p(0.09, -0.15, 0.006), p(-0.09, -0.15, 0.006), print)
  }
  const bag = (g, x, y, z, c, k = 1) => {
    g.box(x, y, z, 0.27 * k, 0.21 * k, 0.09, c)
    g.box(x, y + 0.03 * k, z + 0.048, 0.27 * k, 0.08 * k, 0.008, mixed(c, 0x000000, 0.25))
    for (const e of [-0.09, 0.09]) g.box(x + e * k, y + 0.17 * k, z, 0.014, 0.15 * k, 0.014, mixed(c, 0x000000, 0.35))
    g.box(x, y + 0.245 * k, z, 0.19 * k, 0.014, 0.014, mixed(c, 0x000000, 0.35))
  }
  const bottle = (g, x, z, c, y = TOP) => {
    can(g, x, z, 0.036, y, y + 0.17, c, 5)
    g.box(x, y + 0.195, z, 0.035, 0.05, 0.035, 0xf4f2ea)
  }
  const CLOTH = [0xe0342a, 0xf4f0e2, 0x2f7fc0, 0x22262a, 0xf2c22e, 0x3f8a5a, 0xf5b8c8, 0x8a4ab0, 0xf08a24, 0x5fb0b8]

  const MAKE = {
    // ---- what keeps the sun and the rain off, in its own colour (t); bulbs hang in it
    tent(g, t, s, v) {
      const [X, A, B, Y, TOP_] = [1.0, -0.1, 1.72, 2.26, 2.84],
        mid = [0, TOP_, (A + B) / 2],
        c = [[-X, Y, B], [X, Y, B], [X, Y, A], [-X, Y, A]]
      for (const x of [-0.97, 0.97]) for (const z of [-0.06, 1.68]) g.box(x, 1.13, z, 0.035, 2.26, 0.035, 0xdfe2e2)
      for (let i = 0; i < 4; i++) {
        const [p, q] = [c[i], c[(i + 1) % 4]]
        t.tri(p, q, mid, i % 2 ? 0xe2e2e2 : 0xffffff)
        // the cloth that hangs down all round, with a white hem
        t.quad([p[0], Y - 0.24, p[2]], [q[0], Y - 0.24, q[2]], q, p, i % 2 ? 0xdcdcdc : 0xf6f6f6)
        g.quad([p[0], Y - 0.27, p[2]], [q[0], Y - 0.27, q[2]], [q[0], Y - 0.24, q[2]], [p[0], Y - 0.24, p[2]], 0xf7f5ee)
      }
      bulbs(g, s, Y - 0.02)
    },
    awning(g, t, s, v) {
      // stripes, and a scalloped edge to the front and to the back
      for (const x of [-0.84, 0.84]) for (const z of [0.76, 1.38]) g.box(x, 1.52, z, 0.03, 1.42, 0.03, 0xc6cdd0)
      for (const x of [-0.84, 0.84]) g.limb([[x, 2.2, 1.38, 0.014], [x, 2.2, 0.0, 0.014]], 0xc6cdd0, 4)
      const n = 9,
        [A, B] = [-0.12, 1.74]
      for (let i = 0; i < n; i++) {
        const [a, b] = [-1 + (2 * i) / n, -1 + (2 * (i + 1)) / n],
          k = i % 2 ? g : t,
          c = i % 2 ? [0xf7f4ea, 0xf7e9b8, 0xf7f4ea][v] : 0xffffff,
          [Y0, Y1] = [2.3, 2.22]
        k.quad([a, 2.42, 0.8], [b, 2.42, 0.8], [b, Y0, A], [a, Y0, A], c)
        k.quad([a, Y1, B], [b, Y1, B], [b, 2.42, 0.8], [a, 2.42, 0.8], c)
        for (const [z, y] of [[A, Y0], [B, Y1]]) {
          k.quad([a, y - 0.11, z], [b, y - 0.11, z], [b, y, z], [a, y, z], c)
          k.tri([a, y - 0.11, z], [(a + b) / 2, y - 0.17, z], [b, y - 0.11, z], c)
        }
      }
      bulbs(g, s, 2.26)
    },
    umbrella(g, t, s, v) {
      const n = 8,
        Z = 0.82,
        R = 1.16,
        at = (i, r, y) => {
          const a = ((i + 0.5) / n) * 2 * PI
          return [r * cos(a), y, Z - r * sin(a)]
        }
      g.turned([[0, 0.2, 0.2, 0, Z - 0.16], [0.09, 0.18, 0.18, 0, Z - 0.16]], 0x9a9d9a, 8)
      g.limb([[0, 0.05, Z - 0.16, 0.02], [0, 2.72, Z, 0.018]], 0xd5dadb, 5)
      for (let i = 0; i < n; i++) {
        const k = v < 2 && i % 2 ? g : t,
          c = k === g ? [0xf7f4ea, 0xffd34d][v] : 0xffffff
        k.tri(at(i, R, 2.16), at(i + 1, R, 2.16), [0, 2.68, Z], c)
        k.quad(at(i, R, 2.02), at(i + 1, R, 2.02), at(i + 1, R, 2.16), at(i, R, 2.16), c)
      }
      bulbs(g, s, 2.3, 0.3)
    },
    // the name, along both edges of a canopy
    banner(g, t) {
      for (const z of [-0.128, 1.752]) t.box(0, 2.13, z, 1.72, 0.34, 0.016, 0xffffff)
    },
    // a red lantern (1: a yellow one) on the line across the street
    globe(g, t, s, v) {
      const c = [0xd6281b, 0xf0a522, 0xd6281b][v]
      g.box(0, -0.06, 0, 0.012, 0.12, 0.012, 0x3a2a1c)
      g.turned([[-0.15, 0.075, 0.075], [-0.11, 0.075, 0.075]], 0xd8a63a, 7)
      s.turned([[-0.47, 0.09, 0.09], [-0.42, 0.18, 0.18], [-0.31, 0.225, 0.225], [-0.2, 0.18, 0.18], [-0.15, 0.09, 0.09]], c, 9)
      g.turned([[-0.51, 0.075, 0.075], [-0.47, 0.075, 0.075]], 0xd8a63a, 7)
      g.turned([[-0.76, 0.012, 0.012], [-0.66, 0.03, 0.03], [-0.51, 0.025, 0.025]], v === 1 ? 0xc22a1c : 0xe0b23a, 5)
    },

    // ---- to eat and to drink
    mango(g, t, s, v) {
      counter(g, t, [0xf4f1e6, 0xfbe7a2, 0x2f7a4a][v])
      const ripe = [0xf2b62e, 0xf7cc52, 0xe9a423]
      g.box(-0.42, TOP + 0.03, 1.12, 0.82, 0.05, 0.52, 0x8a5a34)
      for (let j = 0; j < 4; j++) for (let i = 0; i < 6 - j; i++) ball(g, -0.42 + (i - (5 - j) / 2) * 0.13, TOP + 0.11 + j * 0.085, 1.27 - j * 0.1, 0.07, ripe[(i + j * 2 + v) % 3], ripe[(i * 2 + j) % 3])
      glassBox(g, 0.44, 1.02, 0.7, 0.42, TOP, TOP + 0.42)
      tray(g, 0.28, TOP, 1.02, 0.3, 0.34, 0.13, [0xfbf8ee, 0xf1ecdc, 0xffffff])
      tray(g, 0.6, TOP, 1.02, 0.3, 0.34, 0.12, [0xb8d68a, 0xa5c877, 0x8a5a9a])
      for (let i = 0; i < 3; i++) {
        const x = 0.2 + i * 0.24
        g.box(x, TOP + 0.02, 1.33, 0.2, 0.035, 0.13, 0xf7f7f3)
        g.box(x - 0.04, TOP + 0.05, 1.33, 0.09, 0.04, 0.1, 0xf7cc52)
        g.box(x + 0.05, TOP + 0.05, 1.33, 0.07, 0.045, 0.09, 0xfbf8ee)
      }
      tag(g, 0.0, TOP + 0.3, 1.36)
    },
    chicken(g, t, s, v) {
      counter(g, t)
      const gold = [0xd9912f, 0xb8691f, 0xe8b04a, 0xc77c26]
      // oil on the fire
      g.turned([[TOP, 0.12, 0.12, -0.56, 1.06], [TOP + 0.09, 0.25, 0.25, -0.56, 1.06], [TOP + 0.13, 0.29, 0.29, -0.56, 1.06]], 0x3a3f42, 11)
      g.turned([[TOP + 0.134, 0.27, 0.27, -0.56, 1.06], [TOP + 0.136, 0.27, 0.27, -0.56, 1.06]], 0x9a5f1c, 11)
      heap(g, -0.56, TOP + 0.13, 1.06, 0.34, 0.28, 0.06, gold, 3, 2)
      g.limb([[-0.34, TOP + 0.16, 1.16, 0.012], [-0.1, TOP + 0.34, 1.26, 0.012]], 0x8a5a34, 4)
      glassBox(g, 0.28, 1.05, 1.02, 0.5, TOP, TOP + 0.5)
      for (const x of [0.03, 0.53]) tray(g, x, TOP, 1.05, 0.47, 0.46, 0.2, gold, PALE, 5, 4)
      s.box(0.28, TOP + 0.475, 0.9, 0.9, 0.02, 0.05, 0xffe2a8)
      // fried shallots, in bags
      for (let i = 0; i < 4; i++) g.box(-0.05 + i * 0.22, TOP + 0.57, 1.05, 0.17, 0.11, 0.16, [0xc98a3a, 0xb5742c][i % 2])
    },
    prawns(g, t, s, v) {
      counter(g, t, [0x2f6fb0, 0xf4f1e6, 0x1f5f7a][v])
      // on crushed ice that slopes to the front
      g.quad([-0.84, TOP + 0.03, 1.4], [0.24, TOP + 0.03, 1.4], [0.24, TOP + 0.24, 0.8], [-0.84, TOP + 0.24, 0.8], 0xf4f9fb)
      for (const x of [-0.84, 0.24]) g.tri([x, TOP, 1.4], [x, TOP, 0.8], [x, TOP + 0.24, 0.8], PALE)
      heap(g, -0.3, TOP + 0.13, 1.1, 1.02, 0.5, 0.03, [0xf7fbfd, 0xe3eef3, 0xeef6f9], 5, 2)
      for (let j = 0; j < 2; j++) {
        g.box(-0.3, TOP + 0.13 + j * 0.1, 1.25 - j * 0.28, 1.0, 0.025, 0.22, 0xf7f7f3)
        for (let i = 0; i < 5; i++) prawn(g, -0.7 + i * 0.2, TOP + 0.15 + j * 0.1, 1.25 - j * 0.28 + 0.03 * (i % 2), 0.95, [0x6f8790, 0x8a7f72, 0x5f7a88][(i + v) % 3], [0xe8833a, 0x3a6fc0][(i + j) % 2])
      }
      coals(g, s, 0.56, 1.06, 0.52, 0.5)
      for (let i = 0; i < 4; i++) prawn(g, 0.54, TOP + 0.18, 0.9 + i * 0.11, 1, [0xe8743a, 0xd9562a][i % 2], 0xe8743a)
    },
    grill(g, t, s, v) {
      counter(g, t, v === 1 ? 0x8e2a22 : undefined)
      coals(g, s, 0.2, 1.06, 1.16, 0.36)
      skewers(g, -0.3, 12, 0.092, 1.06, [[0xb5622a, 0xa3481f, 0xc9782f], [0x8a5a34, 0xc98a5a, 0xa3481f], [0xc9562a, 0xe0a050, 0xb5452f]][v])
      tray(g, -0.62, TOP, 1.1, 0.4, 0.5, 0.11, [0xa3481f, 0xc9782f, 0x8a3a1c], LEAF)
      for (let i = 0; i < 3; i++) can(g, 0.0 + i * 0.13, 1.34, 0.045, TOP, TOP + 0.12, [0xc22a22, 0x3a2418, 0xe9b93a][i], 6)
    },
    satay(g, t, s, v) {
      counter(g, t, v ? undefined : 0xc9702c)
      coals(g, s, -0.22, 1.06, 1.1, 0.34)
      skewers(g, -0.7, 15, 0.07, 1.06, [0xe0a63a, 0xd08f2a, 0xc27a24])
      tray(g, 0.58, TOP, 1.0, 0.42, 0.36, 0.1, [0xe0a63a, 0xedc060, 0xc98a2a], LEAF)
      for (let i = 0; i < 4; i++) can(g, 0.42 + i * 0.11, 1.32, 0.045, TOP, TOP + 0.06, [0xb5742c, 0xdfe8c8][i % 2], 6)
    },
    squid(g, t, s, v) {
      counter(g, t, [0x2f7f86, 0xf4f1e6, 0x2a5f9f][v])
      tray(g, -0.5, TOP, 1.08, 0.7, 0.54, 0.05, [0xf4f9fb, 0xe3eef3], 0x8d9496)
      for (let i = 0; i < 7; i++) g.limb([[-0.77 + i * 0.09, TOP + 0.11, 1.28, 0.006], [-0.77 + i * 0.09, TOP + 0.12, 1.16, 0.036], [-0.77 + i * 0.09, TOP + 0.13, 0.98, 0.04], [-0.77 + i * 0.09, TOP + 0.13, 0.86, 0.012]], [0xe8c4bc, 0xd9a29a, 0xf1d9d2][i % 3], 5, 0.6)
      coals(g, s, 0.38, 1.06, 0.8, 0.36)
      for (let i = 0; i < 6; i++) {
        g.box(0.08 + i * 0.12, TOP + 0.19, 1.16, 0.01, 0.01, 0.44, 0xd9b98a)
        g.limb([[0.08 + i * 0.12, TOP + 0.2, 1.2, 0.02], [0.08 + i * 0.12, TOP + 0.2, 1.04, 0.038], [0.08 + i * 0.12, TOP + 0.2, 0.92, 0.015]], [0xc9743a, 0xe0a07a][i % 2], 5, 0.5)
      }
    },
    roti(g, t, s, v) {
      counter(g, t)
      g.turned([[TOP, 0.3, 0.3, -0.42, 1.06], [TOP + 0.05, 0.33, 0.33, -0.42, 1.06], [TOP + 0.056, 0.2, 0.2, -0.42, 1.06]], DARK, 14)
      g.turned([[TOP + 0.058, 0.19, 0.19, -0.44, 1.08], [TOP + 0.068, 0.17, 0.17, -0.44, 1.08]], 0xe6c078, 10)
      for (let i = 0; i < 6; i++) ball(g, 0.1 + (i % 3) * 0.12, TOP + 0.05, 0.9 + Math.floor(i / 3) * 0.12, 0.055, 0xf7f1dc, 0xe9dfc2)
      // a hand of bananas, eggs, tins of sweet milk
      for (let i = 0; i < 5; i++) g.limb([[0.56 + i * 0.045, TOP + 0.16, 0.86, 0.012], [0.53 + i * 0.05, TOP + 0.08, 0.97, 0.028], [0.53 + i * 0.05, TOP + 0.04, 1.1, 0.012]], [0xf2c22e, 0xe9b52a][i % 2], 5)
      tray(g, 0.2, TOP, 1.27, 0.36, 0.2, 0.05, [0xe9c4a0, 0xdcae86, 0xf1dcc4], 0x9a8a70, 5, 2)
      for (let i = 0; i < 4; i++) {
        can(g, 0.5 + i * 0.1, 1.3, 0.042, TOP, TOP + 0.11, i % 2 ? 0x2f5fa0 : 0xf4f0e2, 7)
        can(g, 0.5 + i * 0.1, 1.3, 0.043, TOP + 0.03, TOP + 0.08, 0xc22a22, 7)
      }
    },
    chestnut(g, t, s, v) {
      counter(g, t, 0xa3241c)
      g.turned([[TOP, 0.34, 0.34, -0.38, 1.05], [TOP + 0.17, 0.42, 0.42, -0.38, 1.05], [TOP + 0.2, 0.42, 0.42, -0.38, 1.05], [TOP + 0.15, 0.37, 0.37, -0.38, 1.05]], 0x8d9496, 14)
      heap(g, -0.38, TOP + 0.13, 1.05, 0.64, 0.62, 0.15, [0x3a2418, 0x6b3a1c, 0x4a2a18, 0x8a4f28, 0x221a16], 7, 6)
      g.limb([[-0.3, TOP + 0.24, 1.12, 0.014], [-0.02, TOP + 0.66, 0.84, 0.014]], 0x8a5a34, 5)
      tray(g, 0.36, TOP, 1.02, 0.5, 0.44, 0.14, [0x7a4322, 0x93562c, 0x5f3219], 0xc9a066, 5, 4)
      for (let i = 0; i < 4; i++) g.box(0.12 + i * 0.17, TOP + 0.1, 1.34, 0.12, 0.19, 0.07, i % 2 ? 0xe9d9b8 : 0xd2322a)
      g.box(0.72, TOP + 0.13, 1.0, 0.18, 0.26, 0.2, 0xd2322a)
      tag(g, 0.36, TOP + 0.24, 0.9)
    },
    juice(g, t, s, v) {
      counter(g, t, [0x2f8a5a, 0xd9562a, 0xf4f1e6][v])
      const inks = [0xb5122e, 0xf08a24, 0xf2c22e, 0x5f9a3a, 0xe0455a, 0x6a2a5a]
      g.box(-0.3, TOP + 0.05, 1.22, 0.98, 0.1, 0.34, 0xdfe9ee)
      for (let j = 0; j < 2; j++) for (let i = 0; i < 8; i++) bottle(g, -0.72 + i * 0.12, 1.14 + j * 0.15, inks[(Math.floor(i / 2) + v * 2) % 6], TOP + 0.06 - j * 0.03)
      const [a, b] = [[0xb5263a, 0xd2485a], [0xf08a24, 0xf7a94a], [0x6aa03a, 0x8fbf52]][v]
      for (let j = 0; j < 3; j++) for (let i = 0; i < 4 - j; i++) ball(g, 0.5 + (i - (3 - j) / 2) * 0.13, TOP + 0.07 + j * 0.09, 1.24 - j * 0.08, 0.068, (i + j) % 2 ? a : b, a)
      can(g, 0.24, 0.92, 0.07, TOP, TOP + 0.3, STEEL, 8)
      g.limb([[0.24, TOP + 0.3, 0.92, 0.014], [0.24, TOP + 0.52, 0.98, 0.014], [0.4, TOP + 0.5, 1.04, 0.014]], 0x8d9496, 4)
      for (let i = 0; i < 2; i++) can(g, -0.1 - i * 0.16, 0.88, 0.055, TOP, TOP + 0.3, inks[(i + v) % 6], 7)
    },
    tea(g, t, s, v) {
      counter(g, t)
      const drinks = [0xd9793a, 0x9ac07a, 0x6b4026, 0xe89ab0, 0xd9793a, 0xf0e4d0]
      for (let i = 0; i < 8; i++) {
        can(g, -0.72 + i * 0.13, 1.28, 0.042, TOP, TOP + 0.17, drinks[(i + v) % 6], 6)
        g.box(-0.72 + i * 0.13, TOP + 0.185, 1.28, 0.07, 0.03, 0.07, 0xf7f7f3)
      }
      for (let i = 0; i < 3; i++) {
        can(g, -0.6 + i * 0.3, 0.96, 0.1, TOP, TOP + 0.26, STEEL, 9)
        can(g, -0.6 + i * 0.3, 0.96, 0.103, TOP + 0.26, TOP + 0.29, 0x8d9496, 9)
      }
      g.box(0.55, TOP + 0.24, 0.98, 0.5, 0.48, 0.26, 0xd9562a)
      g.box(0.55, TOP + 0.24, 1.115, 0.4, 0.36, 0.008, 0xf7e3b0)
      for (let i = 0; i < 4; i++) can(g, 0.38 + i * 0.12, 1.28, 0.045, TOP, TOP + 0.13, [0xc22a22, 0xf2c22e, 0x2f6fb0, 0x3f8a4a][i], 7)
    },
    noodles(g, t, s, v) {
      counter(g, t)
      g.turned([[TOP, 0.34, 0.3, -0.36, 1.06], [TOP + 0.03, 0.4, 0.34, -0.36, 1.06], [TOP + 0.06, 0.41, 0.35, -0.36, 1.06], [TOP + 0.035, 0.37, 0.31, -0.36, 1.06]], DARK, 14)
      heap(g, -0.36, TOP + 0.03, 1.06, 0.58, 0.46, 0.11, [[0xd9853a, 0xc26a28, 0xe8a556], [0xe9c46a, 0xd9a848, 0xf3dfa0], [0xb5622a, 0xd98a4a, 0x9a4a22]][v], 6, 4)
      tray(g, 0.26, TOP, 1.26, 0.28, 0.24, 0.1, [0xf4f4e2, 0xe3ecc4, 0xffffff])
      tray(g, 0.58, TOP, 1.26, 0.28, 0.24, 0.07, [0x5a9a3f, 0x86b85a, 0x3f7a34])
      tray(g, 0.44, TOP, 0.94, 0.6, 0.28, 0.06, [0xe9c4a0, 0xdcae86, 0xf1dcc4], 0x9a8a70, 7, 3)
      for (let i = 0; i < 3; i++) can(g, 0.82 - i * 0.001, 0.86 + i * 0.1, 0.034, TOP, TOP + 0.2, [0xc22a22, 0x3a2418, 0xe9b93a][i], 6)
    },
    sushi(g, t, s, v) {
      counter(g, t, 0x22262a)
      const fish = [0xf0743a, 0xf7f0e4, 0xd2322a, 0xf2c22e, 0xf6b8a0, 0x3f8a4a, 0x22262a]
      for (let j = 0; j < 2; j++) for (let i = 0; i < 4; i++) {
        const [x, z] = [-0.62 + i * 0.41, 0.94 + j * 0.27]
        g.box(x, TOP + 0.02, z, 0.38, 0.03, 0.24, 0x15171a)
        for (let k = 0; k < 8; k++) g.box(x - 0.13 + (k % 4) * 0.087, TOP + 0.055, z - 0.055 + Math.floor(k / 4) * 0.11, 0.058, 0.045, 0.085, fish[(i * 3 + j * 2 + v + (k >> 2)) % 7])
      }
      g.box(0, TOP + 0.17, 0.78, 1.5, 0.3, 0.02, 0xdfeaec)
    },
    dimsum(g, t, s, v) {
      counter(g, t)
      for (const [x, z, n] of [[-0.62, 1.0, 4], [-0.16, 1.0, 3 + (v % 2)]]) {
        for (let i = 0; i < n; i++) {
          const y = TOP + i * 0.11
          can(g, x, z, 0.215, y, y + 0.08, i % 2 ? 0xd2ab6e : 0xc79c5c, 10)
          can(g, x, z, 0.222, y + 0.08, y + 0.105, 0x9a7038, 10)
        }
        const y = TOP + n * 0.11
        for (let i = 0; i < 5; i++) ball(g, x + (i < 4 ? 0.1 * cos(i * 1.57) : 0), y + 0.01, z + (i < 4 ? 0.1 * sin(i * 1.57) : 0), 0.062, [0xf7f4ea, 0xf0d27a][(i + v) % 2], 0xe9dfc2)
      }
      tray(g, 0.46, TOP, 0.98, 0.56, 0.36, 0.09, [0xf0d27a, 0xe8c05a, 0xf7f4ea], 0xd2ab6e, 6, 3)
      for (let i = 0; i < 4; i++) can(g, 0.26 + i * 0.13, 1.3, 0.05, TOP, TOP + 0.05, [0x3a2418, 0xc22a22][i % 2], 6)
    },
    sweets(g, t, s, v) {
      counter(g, t, [0xe89ab0, 0xf4f1e6, 0x7a4f9a][v])
      // little cakes of rice flour and coconut in their hot pan
      g.turned([[TOP, 0.27, 0.27, -0.5, 1.08], [TOP + 0.07, 0.3, 0.3, -0.5, 1.08]], DARK, 12)
      for (let i = 0; i < 12; i++) {
        const [r, a] = i < 4 ? [0.09, i * 1.571 + 0.4] : [0.2, i * 0.785]
        can(g, -0.5 + r * cos(a), 1.08 + r * sin(a), 0.045, TOP + 0.068, TOP + 0.08, 0xf7f1dc, 6)
      }
      const c = [0xf2c22e, 0x5f9a3a, 0xe85a7a, 0xf7f4ea, 0x6a3a8a, 0xe8833a, 0x8a4a22, 0xf5b8c8]
      for (let j = 0; j < 2; j++) for (let i = 0; i < 3; i++) {
        const [x, z] = [0.06 + i * 0.3, 0.95 + j * 0.27]
        g.box(x, TOP + 0.02, z, 0.28, 0.03, 0.24, 0xd9b23a)
        for (let k = 0; k < 6; k++) g.box(x - 0.08 + (k % 3) * 0.08, TOP + 0.055, z - 0.05 + (k > 2) * 0.1, 0.06, 0.05, 0.075, c[(i * 2 + j * 3 + v) % 8])
      }
    },
    icecream(g, t, s, v) {
      counter(g, t)
      g.turned([[TOP - 0.1, 0.24, 0.24, -0.44, 1.05], [TOP + 0.28, 0.24, 0.24, -0.44, 1.05], [TOP + 0.3, 0.25, 0.25, -0.44, 1.05], [TOP + 0.34, 0.2, 0.2, -0.44, 1.05]], 0xd5dadb, 12)
      for (let i = 0; i < 4; i++) {
        const x = 0.02 + i * 0.22
        g.turned([[TOP, 0.04, 0.04, x, 1.27], [TOP + 0.07, 0.085, 0.085, x, 1.27], [TOP + 0.09, 0.08, 0.08, x, 1.27]], 0x6b4a2c, 8)
        for (const e of [-0.03, 0.035]) ball(g, x + e, TOP + 0.12, 1.27, 0.045, 0xfbf8ee, [0xf1ecdc, 0xd9b0e0, 0xb8d68a][v])
      }
      for (let i = 0; i < 5; i++) can(g, 0.0 + i * 0.17, 0.96, 0.06, TOP, TOP + 0.16, [0xe0342a, 0x5f9a3a, 0xf2c22e, 0x8a5a34, 0xf7f4ea][i], 7)
      g.turned([[TOP + 0.34, 0.03, 0.03, -0.44, 1.05], [TOP + 0.7, 0.05, 0.05, -0.44, 1.05]], 0xe0b070, 7)
    },
    corn(g, t, s, v) {
      counter(g, t)
      g.box(-0.4, TOP + 0.13, 1.05, 0.7, 0.24, 0.5, STEEL)
      for (let i = 0; i < 8; i++) g.limb([[-0.68 + i * 0.08, TOP + 0.27, 0.86, 0.012], [-0.68 + i * 0.08, TOP + 0.29, 0.94, 0.038], [-0.68 + i * 0.08, TOP + 0.29, 1.14, 0.036], [-0.68 + i * 0.08, TOP + 0.27, 1.26, 0.01]], [0xf2c22e, 0xf7d65a][i % 2], 6)
      for (let i = 0; i < 6; i++) {
        can(g, 0.16 + (i % 3) * 0.16, 1.02 + (i > 2) * 0.2, 0.055, TOP, TOP + 0.12, 0xd2322a, 7)
        heap(g, 0.16 + (i % 3) * 0.16, TOP + 0.11, 1.02 + (i > 2) * 0.2, 0.1, 0.1, 0.04, [0xf7d65a, 0xf2c22e], 2, 2)
      }
      can(g, 0.72, 1.05, 0.1, TOP, TOP + 0.2, 0xf4f0e2, 8)
    },
    fruit(g, t, s, v) {
      counter(g, t, [0x2f7a4a, 0x8a5a34, 0x2f6fb0][v])
      const ripe = [[0xf08a24, 0xf6a53a], [0xc2281f, 0xdb4530], [0x5a2440, 0x74355a], [0xb98a4a, 0xd0a565], [0xe0457a, 0xf06a96], [0x7fae3a, 0x99c454], [0xf2c22e, 0xf7d65a], [0x9a1c18, 0xc2382f]]
      for (let j = 0; j < 2; j++) for (let i = 0; i < 4; i++) {
        const [x, y, z] = [-0.62 + i * 0.415, TOP + 0.16 - j * 0.14, 0.92 + j * 0.31],
          c = ripe[(i * 3 + j * 5 + v * 2) % 8]
        g.box(x, (TOP + y) / 2 + 0.02, z, 0.4, y - TOP + 0.08, 0.3, [0xc9a066, 0x7a5232][(i + j) % 2])
        for (let k = 0; k < 9; k++) ball(g, x - 0.135 + (k % 5) * 0.0675 + (k > 4) * 0.034, y + 0.085 + (k > 4) * 0.055, z + (k > 4 ? -0.02 : 0.06), 0.06, c[k % 2], c[0])
        if ((i + j) % 2) tag(g, x, y + 0.24, z)
      }
      // durians on the ground beside it
      if (v === 1) for (let i = 0; i < 4; i++) g.turned([[0, 0.05, 0.05, -0.62 + i * 0.4, 1.6], [0.06, 0.13, 0.13, -0.62 + i * 0.4, 1.6], [0.18, 0.14, 0.14, -0.62 + i * 0.4, 1.6], [0.28, 0.05, 0.05, -0.62 + i * 0.4, 1.6]], [0x8a9a3a, 0x9aa548][i % 2], 9, (a, y) => 1 + 0.16 * cos(a * 9 + y * 30))
    },
    nuts(g, t, s, v) {
      counter(g, t, [0x8a5a34, 0xf4f1e6, 0xa3241c][v])
      const c = [0xe9cf9a, 0xa8b06a, 0x5a2e22, 0xd9853a, 0x8a4f28, 0xf1e6c8, 0xc22a3a, 0x6b4a2c]
      for (let j = 0; j < 3; j++) for (let i = 0; i < 5; i++) tray(g, -0.68 + i * 0.34, TOP + 0.14 - j * 0.07, 0.86 + j * 0.2, 0.32, 0.19, 0.09, c[(i * 3 + j * 2 + v) % 8], 0xc9a066, 3, 2)
      for (let i = 0; i < 6; i++) {
        can(g, -0.7 + i * 0.28, 0.72, 0.085, TOP, TOP + 0.3, c[(i * 2 + v + 1) % 8], 7)
        can(g, -0.7 + i * 0.28, 0.72, 0.088, TOP + 0.3, TOP + 0.34, 0xc22a22, 7)
      }
    },
    dried(g, t, s, v) {
      counter(g, t, [0xa3241c, 0x2f6fb0, 0xe0a52a][v])
      // packets stood in rows, and squid that hangs from a line
      const packs = [0xe0342a, 0xf2c22e, 0xf4f0e2, 0x3f9a4a, 0xf08a24, 0x8e1f1a]
      for (let j = 0; j < 3; j++) for (let i = 0; i < 8; i++) g.box(-0.72 + i * 0.205, TOP + 0.23 - j * 0.06, 0.84 + j * 0.2, 0.18, 0.24 - j * 0.03, 0.08, packs[(Math.floor(i / 2) + j * 2 + v) % 6])
      g.limb([[-0.94, 1.9, 0.62, 0.006], [0.94, 1.9, 0.62, 0.006]], 0x8d9496, 3)
      for (let i = 0; i < 9; i++) {
        const x = -0.76 + i * 0.19
        g.quad([x - 0.05, 1.52, 0.62], [x + 0.05, 1.52, 0.62], [x + 0.065, 1.74, 0.62], [x - 0.065, 1.74, 0.62], [0xd9a87a, 0xe3bd92][i % 2])
        g.tri([x - 0.085, 1.74, 0.62], [x + 0.085, 1.74, 0.62], [x, 1.88, 0.62], [0xc9956a, 0xd9a87a][i % 2])
      }
    },

    // ---- to wear and to take home
    shirts(g, t, s, v) {
      counter(g, t, [0x24344f, 0xf4f1e6, 0x8a8f94][v])
      for (let j = 0; j < 2; j++) for (let i = 0; i < 5; i++) for (let k = 0; k < 2; k++) g.box(-0.66 + i * 0.33, TOP + 0.05 + k * 0.065, 0.92 + j * 0.3, 0.28 - k * 0.02, 0.055, 0.25, CLOTH[(i * 3 + j * 5 + k * 2 + v) % 10])
      grid(g)
      for (let i = 0; i < 4; i++) shirt(g, -0.69 + i * 0.46, 1.82, 0.09, CLOTH[(i * 3 + v + 1) % 10], [0xf4f0e2, 0xe0342a, 0xf2c22e, 0x22262a][(i + v) % 4], 0.86)
    },
    dresses(g, t, s, v) {
      counter(g, t, [0xe89ab0, 0x22262a, 0xf4f1e6][v])
      heap(g, 0, TOP, 1.07, 1.6, 0.6, 0.16, [0xf5b8c8, 0x8fcbe0, 0xffe08a, 0xa8d8a0, 0xf4f0e2, 0xc98ad0], 8, 4)
      grid(g)
      for (let i = 0; i < 5; i++) {
        const x = -0.76 + i * 0.38,
          c = CLOTH[(i * 4 + v * 3 + 2) % 10]
        g.quad([x - 0.2, 0.98, 0.09], [x + 0.2, 0.98, 0.09], [x + 0.08, 1.52, 0.1], [x - 0.08, 1.52, 0.1], c)
        g.quad([x - 0.08, 1.52, 0.1], [x + 0.08, 1.52, 0.1], [x + 0.11, 1.8, 0.1], [x - 0.11, 1.8, 0.1], mixed(c, 0xffffff, 0.18))
      }
    },
    pants(g, t, s, v) {
      counter(g, t, [0x8a4ab0, 0x2f7f86, 0xf4f1e6][v])
      for (let i = 0; i < 6; i++) for (let k = 0; k < 3; k++) g.box(-0.7 + i * 0.28, TOP + 0.045 + k * 0.055, 1.1, 0.24, 0.05, 0.42, CLOTH[(i * 3 + k * 4 + v) % 10])
      grid(g)
      // wide trousers with elephants on them
      for (let i = 0; i < 5; i++) {
        const x = -0.76 + i * 0.38,
          c = [0x22262a, 0x24508a, 0x8e1f1a, 0x1f5f4a, 0x6a2a7a][(i + v) % 5]
        for (const e of [-1, 1]) {
          const [a, b] = e < 0 ? [x - 0.16, x - 0.01] : [x + 0.01, x + 0.16]
          g.quad([a, 1.02, 0.09], [b, 1.02, 0.09], [b, 1.58, 0.09], [a, 1.58, 0.09], c)
          for (const y of [1.12, 1.27, 1.42]) g.quad([a + 0.02, y, 0.096], [b - 0.02, y, 0.096], [b - 0.02, y + 0.06, 0.096], [a + 0.02, y + 0.06, 0.096], 0xf1e6c8)
        }
        g.quad([x - 0.16, 1.58, 0.09], [x + 0.16, 1.58, 0.09], [x + 0.11, 1.82, 0.09], [x - 0.11, 1.82, 0.09], c)
      }
    },
    bags(g, t, s, v) {
      counter(g, t, [0x22262a, 0xc9a066, 0xf4f1e6][v])
      const c = [0x8a5a34, 0x22262a, 0xc2382f, 0xe9d2b0, 0x2f5f7a, 0xe0a52a, 0xd98aa0, 0x4f6a4a]
      for (let i = 0; i < 5; i++) bag(g, -0.66 + i * 0.33, TOP + 0.13, 1.08 + 0.05 * (i % 2), c[(i * 3 + v) % 8], 1.06)
      grid(g)
      for (let j = 0; j < 2; j++) for (let i = 0; i < 5; i++) bag(g, -0.74 + i * 0.37, 1.56 - j * 0.42, 0.11, c[(i * 2 + j * 3 + v * 2 + 1) % 8], 0.95)
    },
    caps(g, t, s, v) {
      counter(g, t, [0xf4f1e6, 0x24344f, 0x2f8a5a][v])
      g.box(0, TOP + 0.03, 1.1, 1.58, 0.04, 0.5, 0x22262a)
      for (let j = 0; j < 3; j++) for (let i = 0; i < 9; i++) g.box(-0.68 + i * 0.17, TOP + 0.066, 0.94 + j * 0.16, 0.12, 0.035, 0.03, [0x15171a, 0x8a3a1c, 0x2f5fa0, 0xe8743a][(i + j * 2) % 4])
      grid(g)
      for (let j = 0; j < 2; j++) for (let i = 0; i < 6; i++) {
        const [x, y, c] = [-0.77 + i * 0.31, 1.6 - j * 0.38, CLOTH[(i * 3 + j * 4 + v) % 10]]
        g.turned([[y - 0.07, 0.1, 0.09, x, 0.14], [y, 0.095, 0.085, x, 0.14], [y + 0.055, 0.045, 0.04, x, 0.14]], c, 7)
        g.box(x, y - 0.07, 0.265, 0.14, 0.014, 0.1, mixed(c, 0x000000, 0.2))
      }
    },
    shoes(g, t, s, v) {
      counter(g, t, [0x2b2e33, 0xf4f1e6, 0x8e2a22][v])
      for (let j = 0; j < 3; j++) {
        const [y, z] = [TOP + 0.24 - j * 0.11, 0.85 + j * 0.21]
        g.box(0, (TOP + y) / 2, z, 1.62, y - TOP + 0.02, 0.2, 0xd9dcd8)
        for (let i = 0; i < 6; i++) for (const e of [-0.05, 0.05]) {
          const c = [0xf4f4f0, 0x22262a, 0xe0342a, 0x2f6fb0, 0xf2a83a, 0xe89ab0, 0x8a5a34][(i * 2 + j * 3 + v) % 7]
          g.box(-0.67 + i * 0.268 + e, y + 0.035, z, 0.07, 0.05, 0.19, c)
          g.box(-0.67 + i * 0.268 + e, y + 0.075, z - 0.05, 0.062, 0.05, 0.08, mixed(c, 0x000000, 0.25))
        }
      }
    },
    toys(g, t, s, v) {
      counter(g, t, [0xf2c22e, 0xe89ab0, 0x7fc4dc][v])
      const c = [0x8a5a34, 0xf5b8c8, 0xf4f0e2, 0xf2c22e, 0x7fc4dc, 0x9a9da0, 0xb98ad8]
      for (let j = 0; j < 2; j++) for (let i = 0; i < 5 - j; i++) {
        const [x, y, z, q] = [-0.66 + i * 0.33 + j * 0.16, TOP + 0.12 + j * 0.02, 1.22 - j * 0.28, c[(i * 2 + j * 3 + v) % 7]]
        // a bear: body, head, two ears
        ball(g, x, y, z, 0.13, q, mixed(q, 0x000000, 0.12))
        ball(g, x, y + 0.19, z + 0.02, 0.1, mixed(q, 0xffffff, 0.15), q)
        for (const e of [-0.075, 0.075]) ball(g, x + e, y + 0.28, z + 0.01, 0.04, q)
      }
      // balloons
      for (let i = 0; i < 6; i++) {
        const [x, y, z] = [-0.78 + 0.13 * (i % 3), 1.5 + 0.17 * Math.floor(i / 3) + 0.06 * (i % 2), 0.5 + 0.09 * (i % 2)]
        g.turned([[y - 0.1, 0.02, 0.02, x, z], [y - 0.03, 0.08, 0.08, x, z], [y + 0.05, 0.08, 0.08, x, z], [y + 0.11, 0.03, 0.03, x, z]], CLOTH[(i * 3 + v) % 10], 7)
        g.limb([[x, y - 0.1, z, 0.003], [-0.65, TOP + 0.2, 0.78, 0.003]], 0xf4f0e2, 3)
      }
    },
    phones(g, t, s, v) {
      counter(g, t, [0x2f6fb0, 0x22262a, 0xe0342a][v])
      glassBox(g, 0, 1.1, 1.56, 0.5, TOP, TOP + 0.24)
      for (let j = 0; j < 2; j++) for (let i = 0; i < 9; i++) g.box(-0.68 + i * 0.17, TOP + 0.03, 0.98 + j * 0.2, 0.1, 0.03, 0.15, [0x22262a, 0xf4f0e2, 0x8a8f94, 0x2f4f7a][(i + j) % 4])
      s.box(0, TOP + 0.225, 0.9, 1.4, 0.015, 0.03, 0xf4f8ff)
      grid(g)
      for (let j = 0; j < 4; j++) for (let i = 0; i < 10; i++) {
        const [x, y, c] = [-0.83 + i * 0.184, 1.66 - j * 0.24, CLOTH[(i * 3 + j * 7 + v) % 10]]
        g.quad([x - 0.055, y - 0.1, 0.08], [x + 0.055, y - 0.1, 0.08], [x + 0.055, y + 0.1, 0.08], [x - 0.055, y + 0.1, 0.08], c)
      }
    },
    gifts(g, t, s, v) {
      counter(g, t, [0xa3241c, 0x2f7f86, 0xf4f1e6][v])
      // elephants of wood and brass
      for (let i = 0; i < 6; i++) {
        const [x, z, k, c] = [-0.68 + i * 0.27, 1.26 - 0.1 * (i % 2), 0.8 + 0.3 * ((i * 2) % 3) * 0.5, [0x8a5a34, 0xd8a63a, 0x3a3f42, 0xe9e2d0][(i + v) % 4]]
        g.box(x, TOP + 0.1 * k, z, 0.17 * k, 0.1 * k, 0.1 * k, c)
        for (const e of [-0.055, 0.055]) g.box(x + e * k, TOP + 0.03 * k, z, 0.035 * k, 0.06 * k, 0.09 * k, mixed(c, 0x000000, 0.15))
        g.box(x + 0.115 * k, TOP + 0.13 * k, z, 0.07 * k, 0.09 * k, 0.08 * k, c)
        g.box(x + 0.16 * k, TOP + 0.07 * k, z, 0.02, 0.12 * k, 0.025, c)
      }
      // magnets on a board that leans back, rings for keys
      g.quad([-0.8, TOP + 0.06, 1.0], [0.8, TOP + 0.06, 1.0], [0.8, TOP + 0.5, 0.84], [-0.8, TOP + 0.5, 0.84], 0xf4f0e2)
      g.quad([0.8, TOP + 0.06, 0.99], [-0.8, TOP + 0.06, 0.99], [-0.8, TOP + 0.5, 0.83], [0.8, TOP + 0.5, 0.83], 0x8a5a34)
      for (let j = 0; j < 4; j++) for (let i = 0; i < 12; i++) {
        const [x, y] = [-0.73 + i * 0.133, TOP + 0.1 + j * 0.1],
          z = (q) => 1.006 - ((q - TOP - 0.06) * 0.16) / 0.44
        g.quad([x - 0.045, y, z(y)], [x + 0.045, y, z(y)], [x + 0.045, y + 0.07, z(y + 0.07)], [x - 0.045, y + 0.07, z(y + 0.07)], CLOTH[(i * 7 + j * 3 + v) % 10])
      }
    },
  }
  function bulbs(g, s, y, x = 0.5) {
    for (const e of [-x, x]) {
      g.limb([[e, y, 0.98, 0.005], [e, y - 0.16, 0.98, 0.005]], DARK, 3)
      s.turned([[y - 0.28, 0.02, 0.02, e, 0.98], [y - 0.24, 0.05, 0.05, e, 0.98], [y - 0.19, 0.045, 0.045, e, 0.98], [y - 0.16, 0.02, 0.02, e, 0.98]], 0xfff3d0, 6)
    }
  }
  Object.assign(goods.MAKE, MAKE)
  // what is painted on them: [the name, a small line]; the trade whose colours, hand and picture they have (trades.js)
  const NAMES = {
    mango: ['fruit', ['ข้าวเหนียวมะม่วง', 'MANGO STICKY RICE'], ['ข้าวเหนียวมะม่วง', 'น้ำดอกไม้ หวานฉ่ำ'], ['มะม่วงน้ำดอกไม้', 'SWEET MANGO']],
    chicken: ['fried', ['ไก่ทอดหาดใหญ่', 'HAT YAI FRIED CHICKEN'], ['ไก่ทอดหอมเจียว', 'ข้าวเหนียวร้อนๆ'], ['ไก่ทอดหาดใหญ่', 'สูตรดั้งเดิม']],
    prawns: ['seafood', ['กุ้งแม่น้ำเผา', 'GRILLED RIVER PRAWNS'], ['กุ้งเผา ปลาเผา', 'GRILLED SEAFOOD'], ['กุ้งแม่น้ำเผา', 'น้ำจิ้มรสเด็ด']],
    grill: ['grill', ['หมูปิ้งนมสด', 'GRILLED PORK'], ['ลูกชิ้นปิ้ง', 'MEATBALLS'], ['ไส้กรอกอีสาน', 'E-SAN SAUSAGE']],
    satay: ['grill', ['หมูสะเต๊ะ', 'PORK SATAY'], ['ไก่สะเต๊ะ', 'CHICKEN SATAY'], ['สะเต๊ะ', 'SATAY']],
    squid: ['seafood', ['ปลาหมึกย่าง', 'GRILLED SQUID'], ['หมึกย่าง', 'น้ำจิ้มซีฟู้ด'], ['ปลาหมึกย่าง', 'สดจากทะเลสงขลา']],
    roti: ['roti', ['โรตีกล้วยไข่', 'BANANA ROTI'], ['โรตี', 'ROTI'], ['โรตี มะตะบะ', 'ROTI · MATABA']],
    chestnut: ['china', ['เกาลัดคั่ว', 'ROASTED CHESTNUTS'], ['เกาลัดคั่วสด', 'คั่วใหม่ทุกวัน'], ['เกาลัดคั่ว', 'CHESTNUTS']],
    juice: ['juice', ['น้ำทับทิมคั้นสด', 'POMEGRANATE JUICE'], ['น้ำส้มคั้นสด', 'FRESH ORANGE JUICE'], ['น้ำผลไม้ปั่น', 'FRUIT SMOOTHIES']],
    tea: ['tea', ['ชาไทย ชาเขียว', 'THAI TEA'], ['ชาชัก', 'PULLED TEA'], ['ชานมเย็น', 'ICED MILK TEA']],
    noodles: ['noodle', ['ผัดไทย หอยทอด', 'PAD THAI · OYSTER'], ['หอยทอด', 'CRISPY OYSTER'], ['ผัดไทยกุ้งสด', 'PAD THAI']],
    sushi: ['japan', ['ซูชิ', 'SUSHI'], ['ซูชิคำโต', 'SUSHI'], ['ซูชิ', 'เริ่มต้น 10 บาท']],
    dimsum: ['dimsum', ['ขนมจีบ ซาลาเปา', 'DIM SUM'], ['ติ่มซำ', 'DIM SUM'], ['ซาลาเปา', 'ร้อนๆ']],
    sweets: ['dessert', ['ขนมครก', 'COCONUT CAKES'], ['ขนมไทย', 'THAI SWEETS'], ['ขนมเบื้อง', 'THAI CREPES']],
    icecream: ['ice', ['ไอศกรีมกะทิ', 'COCONUT ICE CREAM'], ['ไอติมกะทิสด', 'COCONUT ICE CREAM'], ['ไอศกรีมกะทิ', 'ใส่ขนมปัง']],
    corn: ['juice', ['ข้าวโพดอบเนย', 'BUTTER CORN'], ['ข้าวโพดหวาน', 'SWEET CORN'], ['ข้าวโพดต้ม', 'SWEET CORN']],
    fruit: ['fruit', ['ผลไม้สด', 'FRESH FRUIT'], ['ทุเรียน มังคุด', 'DURIAN · MANGOSTEEN'], ['เงาะ ลองกอง', 'FRESH FRUIT']],
    nuts: ['farm', ['เม็ดมะม่วงหิมพานต์', 'CASHEW NUTS'], ['ถั่ว ลูกเกด อินทผลัม', 'NUTS · DRIED FRUIT'], ['พิสตาชิโอ อัลมอนด์', 'NUTS']],
    dried: ['souvenir', ['ของฝากหาดใหญ่', 'SOUVENIRS'], ['กุ้งแห้ง ปลาหมึกแห้ง', 'DRIED SEAFOOD'], ['หมูแผ่น หมูหยอง', 'ของฝาก']],
    shirts: ['clothes', ['เสื้อยืดหาดใหญ่', 'T-SHIRTS'], ['เสื้อยืด', 'T-SHIRTS'], ['เสื้อยืดสกรีน', 'T-SHIRTS']],
    dresses: ['clothes', ['เสื้อผ้าแฟชั่น', 'FASHION'], ['ชุดเดรส', 'DRESSES'], ['เสื้อผ้าแฟชั่น', 'ราคาส่ง']],
    pants: ['clothes', ['กางเกงช้าง', 'ELEPHANT PANTS'], ['กางเกงช้าง', 'ผ้าพื้นเมือง'], ['กางเกงช้าง', 'ELEPHANT PANTS']],
    bags: ['bags', ['กระเป๋าแฟชั่น', 'BAGS'], ['กระเป๋า', 'BAGS'], ['กระเป๋าเดินทาง', 'BAGS · LUGGAGE']],
    caps: ['sport', ['หมวก แว่นตา', 'CAPS · SUNGLASSES'], ['หมวกแฟชั่น', 'CAPS'], ['แว่นตา หมวก', 'SUNGLASSES']],
    shoes: ['shoes', ['รองเท้าผ้าใบ', 'SNEAKERS'], ['รองเท้าแฟชั่น', 'SHOES'], ['รองเท้า', 'SHOES']],
    toys: ['toy', ['ตุ๊กตา ของเล่น', 'TOYS'], ['ตุ๊กตาน่ารัก', 'DOLLS'], ['ของเล่นเด็ก', 'TOYS']],
    phones: ['phone', ['เคสมือถือ', 'PHONE CASES'], ['เคส ฟิล์มกระจก', 'PHONE CASES'], ['อุปกรณ์มือถือ', 'MOBILE']],
    gifts: ['souvenir', ['ของที่ระลึก', 'SOUVENIRS'], ['พวงกุญแจ แม่เหล็ก', 'KEY RINGS · MAGNETS'], ['ของฝาก', 'SOUVENIRS']],
  }
  // where it steams or smokes: how far right of the middle, how high, how far from the back
  Object.assign(goods.FUMES, {
    chicken: [-0.56, 1.0, 1.06, 'steam'], prawns: [0.56, 1.0, 1.06, 'grill'], grill: [0.2, 1.02, 1.06, 'grill'], satay: [-0.22, 1.02, 1.06, 'grill'], squid: [0.38, 1.02, 1.06, 'grill'],
    noodles: [-0.36, 0.98, 1.06, 'steam'], dimsum: [-0.62, 1.36, 1.0, 'steam'], chestnut: [-0.38, 1.1, 1.05, 'steam'], sweets: [-0.5, 0.95, 1.08, 'steam'], corn: [-0.4, 1.15, 1.05, 'steam'],
  })
  const CANOPIES = [0xc8322b, 0x2a62b8, 0x2f8a4c, 0xf0b92c, 0xe07a26, 0xf2f0ea, 0x1f7f8a, 0xa8281f],
    // (something that hangs at the back keeps the rain off best under a tent)
    WALLED = new Set(['shirts', 'dresses', 'pants', 'bags', 'caps', 'phones'])
  for (const q of bazaar.stalls) {
    const [kind, ...names] = NAMES[q.kind],
      [name, small] = names[q.v],
      die = dice(q.n, 1, 150),
      trade = tradeOf(kind),
      look = dice(q.n, 2, 150)
    q.shop = { n: q.n, name, small, kind, trade, x: q.x, z: q.z, house: -1, bays: 1, han: '', paint: boardPaint(name, kind, dice(q.n, 3, 150), q.before ? [q.before] : []), die, high: 1, brand: false }
    q.roof ||= WALLED.has(q.kind) || look < 0.45 ? 'tent' : q.kerb || look < 0.78 ? 'awning' : 'umbrella'
    q.hue = CANOPIES[Math.floor(dice(q.n, 4, 150) * CANOPIES.length)]
    const next = bazaar.stalls[q.i + 1]
    if (next?.row === q.row) {
      next.before = q.shop.paint[0]
      next.beside = q.hue
    }
    if (q.hue === q.beside) q.hue = CANOPIES[(CANOPIES.indexOf(q.hue) + 3) % CANOPIES.length]
  }
  return { NAMES, MAKE }
})()
