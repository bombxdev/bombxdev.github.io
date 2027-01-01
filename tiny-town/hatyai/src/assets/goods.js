// ---- what stands before the shops ----
// A noodle cart, steamers, a rail of shirts, tyres: what a shop has outside goes with what it sells (`goods` of its trade,
// trades.js), and the names of the shops are those of the map. For every square of the town near you all of it is put
// together into one mesh when you come there. Whoever walks bumps into it, a vehicle breaks it to pieces. So it is with the
// stalls of the markets, which stand in the street (bazaar.js, stalls.js)
const goods = (() => {
  const CELL_ = 2,
    COLS = Math.ceil(W / CELL_),
    ROWS = Math.ceil(D / CELL_),
    REACH = 2.3, // from how far it is seen
    SIZE_ = MAN * 0.94,
    TINT = 1, // (in the colour of the shop's board)
    GLOW = 2 // (lit in the evening)
  const STEEL = 0xc6cdd0,
    DARK = 0x35393b,
    WOOD = 0x8a5a34,
    PALE = 0xe9ecec,
    REDS = 0xc23a2c,
    BLUES = 0x2f6fb0
  // ---- the models: in metres, their back at z = 0 against the wall, z out into the street. v: 0, 1, 2, another one each time
  // g: plain, t: in the shop's colour, s: shining
  // one colour with some of another in it
  const mixed = (c, to, f) => {
    let n = 0
    for (const s of [16, 8, 0]) n |= Math.round(mix((c >> s) & 255, (to >> s) & 255, f)) << s
    return n
  }
  const legs = (g, x, z, w, d, h, c = 0x8d9496) => {
    for (const i of [-1, 1]) for (const j of [-1, 1]) g.box(x + i * (w / 2 - 0.03), h / 2, z + j * (d / 2 - 0.03), 0.035, h, 0.035, c)
  }
  const table = (g, x, z, w, d, h, c, leg) => {
    g.box(x, h - 0.015, z, w, 0.03, d, c)
    legs(g, x, z, w, d, h - 0.03, leg)
  }
  const stool = (g, x, z, c) => g.turned([[0, 0.15, 0.15, x, z], [0.4, 0.115, 0.115, x, z], [0.42, 0.15, 0.15, x, z], [0.46, 0.14, 0.14, x, z]], c, 6)
  const can = (g, x, z, r, y0, y1, c, n = 8) => g.turned([[y0, r, r, x, z], [y1, r, r, x, z]], c, n)
  // a heap of things on a tray: a bumpy patch of w x d, each bump another of its colours
  const heap = (g, x, y, z, w, d, h, colours, n = 4, m = 3) => {
    const at = (i, j) => {
      const q = sin((i * PI) / n) * sin((j * PI) / m),
        r = i && j && i < n && j < m ? 0.55 + 0.45 * (((i * 7 + j * 11) % 5) / 4) : 0.12
      return [x - w / 2 + (w * i) / n, y + h * max(q * 0.75 + 0.25, 0.3) * r * 1.4, z + d / 2 - (d * j) / m]
    }
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
      const [a, b, c, e] = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)]
      g.tri(a, b, c, colours[(i * 3 + j * 5) % colours.length])
      g.tri(a, c, e, colours[(i * 5 + j * 3 + 1) % colours.length])
    }
  }
  const ball = (g, x, y, z, r, c, c2 = c) => {
    const p = [[r, 0, 0], [0, 0, -r], [-r, 0, 0], [0, 0, r]].map(([i, j, k]) => [x + i * 0.9 + k * 0.4, y, z + k * 0.9 - i * 0.4])
    for (let i = 0; i < 4; i++) {
      g.tri(p[i], p[(i + 1) % 4], [x, y + r, z], i % 2 ? c : c2)
      g.tri(p[(i + 1) % 4], p[i], [x, y - r, z], c2)
    }
  }
  const wheel = (g, x, y, z, r, c = 0x24262a) => {
    g.limb([[x, y, z - 0.025, r], [x, y, z + 0.025, r]], c, 9)
    g.limb([[x, y, z + 0.026, r * 0.55], [x, y, z + 0.03, r * 0.55]], 0xaab0b2, 6)
  }
  // a case of glass: its edges, the panes behind which one sees what is in there, and its lid
  const glassBox = (g, x, z, w, d, y0, y1, frame_ = 0xd5dadb) => {
    for (const i of [-1, 1]) for (const j of [-1, 1]) g.box(x + (i * w) / 2, (y0 + y1) / 2, z + (j * d) / 2, 0.022, y1 - y0, 0.022, frame_)
    g.box(x, y1, z, w + 0.03, 0.025, d + 0.03, frame_)
    for (const j of [-1, 1]) g.box(x, (y0 + y1) / 2, z + (j * d) / 2, w, 0.014, 0.014, frame_)
  }
  const MAKE = {
    cart(g, t, s, v) {
      g.box(0, 0.52, 0.29, 1.26, 0.6, 0.48, STEEL)
      t.box(0, 0.53, 0.54, 1.2, 0.46, 0.012, 0xffffff)
      g.box(0, 0.835, 0.3, 1.36, 0.035, 0.58, PALE)
      glassBox(g, -0.24, 0.32, 0.74, 0.4, 0.85, 1.32)
      g.box(-0.24, 1.09, 0.3, 0.7, 0.012, 0.34, 0xdfe6e6)
      heap(g, -0.42, 0.86, 0.34, 0.3, 0.3, 0.1, [0xf2e2a4, 0xf7f1dc, 0xe9cf86], 3, 2)
      heap(g, -0.08, 0.86, 0.34, 0.3, 0.3, 0.09, [0x5a9a3f, 0x86b85a, 0x3f7a34], 3, 2)
      heap(g, -0.4, 1.1, 0.34, 0.3, 0.28, 0.08, [[0xd9d2c0, 0xc9bfa8], [0xb5452f, 0x8e2f22], [0xe8dcc8, 0xd2a878]][v], 3, 2)
      for (let i = 0; i < 3; i++) g.limb([[-0.14 + i * 0.12, 1.29, 0.33, 0.012], [-0.14 + i * 0.12, 1.2, 0.33, 0.035], [-0.14 + i * 0.12, 1.12, 0.33, 0.02]], [0xa34a28, 0xb8622f, 0x8e2f22][(i + v) % 3], 5)
      s.box(-0.24, 1.44, 0.34, 0.76, 0.2, 0.03, 0xfff4d4)
      t.box(-0.24, 1.44, 0.358, 0.68, 0.12, 0.012, 0xffffff)
      // the pot
      can(g, 0.42, 0.3, 0.2, 0.85, 1.12, 0xb9c0c3, 10)
      g.turned([[1.12, 0.215, 0.215, 0.42, 0.3], [1.14, 0.2, 0.2, 0.42, 0.3], [1.17, 0.04, 0.04, 0.42, 0.3]], 0xd9dede, 10)
      g.limb([[0.5, 1.12, 0.36, 0.012], [0.6, 1.4, 0.4, 0.012]], WOOD, 5)
      wheel(g, -0.42, 0.18, 0.5, 0.18)
      wheel(g, 0.42, 0.18, 0.5, 0.18)
      g.box(0, 0.2, 0.28, 1.1, 0.05, 0.4, 0x7d8486)
    },
    flag(g, t, s, v) {
      for (const k of [g, t]) k.at(-0.16)
      g.turned([[0, 0.17, 0.17, 0, 0.18], [0.09, 0.15, 0.15, 0, 0.18]], 0x9a9d9a, 8)
      g.limb([[-0.02, 0.05, 0.18, 0.012], [-0.02, 2.2, 0.18, 0.01]], PALE, 5)
      g.limb([[-0.03, 2.18, 0.18, 0.009], [0.52, 2.18, 0.24, 0.009]], PALE, 4)
      // the cloth, a little blown about
      const at = (i, y, o = 0) => [i * 0.5, y, 0.18 + i * 0.06 + o + 0.035 * sin(Math.round(i * 4) * 1.3 + v) + i * (y - 1.4) * 0.06]
      const bands = [[2.16, 1.78], [1.78, 0.86], [0.86, 0.5]]
      bands.forEach(([y1, y0], k) => {
        for (let i = 0; i < 4; i++) (k === 1 ? t : g).quad(at(i / 4, y0), at((i + 1) / 4, y0), at((i + 1) / 4, y1), at(i / 4, y1), k === 1 ? 0xffffff : [0xf7f3e6, 0xffd34d, 0xf2f2ee][v])
      })
      for (let k = 0; k < 10; k++) {
        const y = 1.62 - Math.floor(k / 2) * 0.155,
          i = 0.25 + (k % 2) * 0.25
        if ((k * 7 + v) % 9 !== 4) g.quad(at(i, y, 0.009), at(i + 0.25, y, 0.009), at(i + 0.25, y + 0.09, 0.009), at(i, y + 0.09, 0.009), 0xfffbee)
      }
    },
    seats(g, t, s, v) {
      const c = [REDS, BLUES, 0x2f8a5a][v]
      table(g, 0, 0.28, 0.72, 0.44, 0.72, [0xa9ccd8, 0xd9d2c2, 0xc9d0d2][v])
      for (const [x, z] of [[-0.56, 0.3], [0.56, 0.26], [0.1, 0.6]]) stool(g, x, z, c)
      // sauces, chopsticks, a roll of paper
      g.box(-0.18, 0.76, 0.2, 0.2, 0.08, 0.12, [0xc9b48a, 0xd0d4d5, 0x8e2f22][v])
      for (let i = 0; i < 3; i++) can(g, -0.24 + i * 0.06, 0.2, 0.024, 0.8, 0.86, [0xd9b23a, 0xb5412c, 0xf1efe7][i], 5)
      can(g, 0.06, 0.18, 0.04, 0.72, 0.88, 0x3a4a80, 6)
      can(g, 0.2, 0.22, 0.05, 0.72, 0.84, 0xf4f2ea, 7)
    },
    trays(g, t, s, v) {
      table(g, 0, 0.31, 1.4, 0.52, 0.8, STEEL)
      t.box(0, 0.6, 0.575, 1.38, 0.32, 0.012, 0xffffff)
      const food = [0xb5562a, 0x4f8a3a, 0xc9912f, 0xa3341c, 0xe0b45a, 0x6b4a26, 0xd9762f, 0x8fae5a]
      for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) {
        const [x, z] = [-0.51 + i * 0.34, 0.2 + j * 0.24],
          c = food[(i * 2 + j + v * 3) % 8]
        g.box(x, 0.835, z, 0.31, 0.07, 0.21, PALE)
        heap(g, x, 0.86, z, 0.27, 0.17, 0.05, [c, mixed(c, 0xffffff, 0.2), mixed(c, 0x000000, 0.2)], 2, 2)
      }
      for (const x of [-0.68, 0.68]) g.box(x, 1.0, 0.54, 0.02, 0.4, 0.02, 0xd5dadb)
      g.box(0, 1.19, 0.5, 1.4, 0.02, 0.14, 0xdfeaec)
      s.box(0, 1.17, 0.5, 1.2, 0.02, 0.05, 0xfff6dd)
    },
    menu(g, t, s, v) {
      const [w, h] = [0.52, 0.98],
        lean = (y, f) => (f ? 0.34 - 0.13 * (y / h) : 0.04 + 0.13 * (y / h)),
        face = (x0, x1, y0, y1, up, c, k = g) => k.quad([x0, y0, lean(y0, 1) + up], [x1, y0, lean(y0, 1) + up], [x1, y1, lean(y1, 1) + up], [x0, y1, lean(y1, 1) + up], c)
      for (const f of [0, 1]) g.quad(...[[-w / 2, 0], [w / 2, 0], [w / 2, h], [-w / 2, h]].map(([x, y]) => [x, y, lean(y, f)]), [0x6b4526, 0x2b2e33, 0x8a5a34][v])
      for (const x of [-w / 2, w / 2]) g.tri([x, 0, lean(0, 0)], [x, h, lean(h, 1)], [x, 0, lean(0, 1)], 0x3a2a1c)
      face(-0.22, 0.22, 0.16, 0.92, 0.004, [0x23302b, 0xf4efe0, 0x1f2224][v])
      face(-0.17, 0.17, 0.76, 0.86, 0.008, 0xffffff, t)
      face(-0.18, 0.02, 0.46, 0.7, 0.008, [0xc98a45, 0xb5452f, 0x6fa84a][v])
      face(-0.14, -0.02, 0.51, 0.65, 0.011, [0xf0dfb0, 0xe0b45a, 0xf7f1dc][v])
      for (let i = 0; i < 7; i++) face(i < 3 ? 0.05 : -0.18, i < 3 ? 0.18 : 0.12 + 0.06 * ((i * 3) % 2), (i < 3 ? 0.65 - i * 0.07 : 0.4 - (i - 3) * 0.06), (i < 3 ? 0.67 - i * 0.07 : 0.42 - (i - 3) * 0.06), 0.008, v === 1 ? 0x4a3a2c : 0xf1eedf)
    },
    case(g, t, s, v) {
      g.box(0, 0.42, 0.25, 0.92, 0.78, 0.44, STEEL)
      t.box(0, 0.44, 0.476, 0.86, 0.56, 0.012, 0xffffff)
      glassBox(g, 0, 0.26, 0.88, 0.4, 0.82, 1.5)
      g.box(0, 0.86, 0.26, 0.84, 0.05, 0.36, 0xe6ddc6)
      s.box(0, 1.47, 0.16, 0.76, 0.03, 0.08, 0xffe2a8)
      g.box(0, 1.4, 0.27, 0.86, 0.016, 0.016, 0x8d9496)
      // ducks by the neck, a strip of red pork, a piece of crisp belly
      for (let i = 0; i < 3; i++) g.limb([[-0.32 + i * 0.21, 1.38, 0.27, 0.014], [-0.32 + i * 0.21, 1.28, 0.28, 0.03], [-0.32 + i * 0.21, 1.16, 0.28, 0.08], [-0.32 + i * 0.21, 1.04, 0.27, 0.07], [-0.32 + i * 0.21, 0.97, 0.26, 0.02]], [0x9a4a22, 0xb05a28, 0x8a3e1c][(i + v) % 3], 6)
      for (let i = 0; i < 2; i++) g.box(0.28 + i * 0.1, 1.18, 0.27, 0.06, 0.36, 0.05, [0xa3241c, 0xc9742f][(i + v) % 2])
      heap(g, -0.2, 0.88, 0.32, 0.4, 0.2, 0.07, [0xb5622a, 0x8e3a1c, 0xd9a05a], 3, 2)
    },
    fryer(g, t, s, v) {
      table(g, 0, 0.28, 0.95, 0.5, 0.78, STEEL)
      t.box(0, 0.6, 0.53, 0.93, 0.26, 0.012, 0xffffff)
      g.turned([[0.78, 0.12, 0.12, -0.24, 0.28], [0.86, 0.24, 0.24, -0.24, 0.28], [0.9, 0.27, 0.27, -0.24, 0.28]], 0x3a3f42, 11)
      g.turned([[0.905, 0.25, 0.25, -0.24, 0.28], [0.907, 0.25, 0.25, -0.24, 0.28]], 0x8a5a1e, 11)
      heap(g, -0.24, 0.9, 0.28, 0.32, 0.26, 0.05, [0xd99a3a, 0xc2782a, 0xe6b45a], 3, 2)
      g.box(0.22, 0.8, 0.28, 0.42, 0.04, 0.38, PALE)
      heap(g, 0.22, 0.82, 0.28, 0.38, 0.34, 0.15, [[0xd9912f, 0xb8691f, 0xe8b04a], [0xe0a848, 0xc98a32, 0xf0c870], [0xc9782a, 0x9e561c, 0xd99a45]][v], 5, 4)
      can(g, 0.3, 0.24, 0.14, 0.02, 0.5, [0x2f7a4a, 0x2f5fa0, 0xc9702c][v], 10)
      g.turned([[0.5, 0.11, 0.11, 0.3, 0.24], [0.55, 0.04, 0.04, 0.3, 0.24]], 0x9a9d9e, 8)
      s.box(0.05, 1.42, 0.2, 0.5, 0.035, 0.08, 0xfff0c8)
      g.box(-0.2, 1.1, 0.2, 0.02, 0.62, 0.02, 0x9aa1a4)
      g.box(0.3, 1.1, 0.2, 0.02, 0.62, 0.02, 0x9aa1a4)
    },
    steamers(g, t, s, v) {
      g.box(0, 0.4, 0.28, 0.98, 0.76, 0.48, 0xaab3b6)
      t.box(0, 0.44, 0.526, 0.92, 0.5, 0.012, 0xffffff)
      g.box(0, 0.79, 0.29, 1.04, 0.03, 0.54, 0xdfe4e5)
      ;[[-0.27, 4 + (v % 2)], [0.22, 6 - v]].forEach(([x, n], k) => {
        for (let i = 0; i < n; i++) {
          const y = 0.81 + i * 0.105
          can(g, x, 0.29, 0.205, y, y + 0.075, i % 2 ? 0xd2ab6e : 0xc79c5c, 10)
          can(g, x, 0.29, 0.212, y + 0.075, y + 0.1, 0x9a7038, 10)
        }
        const y = 0.81 + n * 0.105
        if (k) g.turned([[y, 0.21, 0.21, x, 0.29], [y + 0.05, 0.19, 0.19, x, 0.29], [y + 0.075, 0.05, 0.05, x, 0.29]], 0xb98d4c, 10)
        else for (let i = 0; i < 5; i++) g.turned([[y - 0.02, 0.06, 0.06, x + (i < 4 ? 0.1 * cos(i * 1.57) : 0), 0.29 + (i < 4 ? 0.1 * sin(i * 1.57) : 0)], [y + 0.03, 0.045, 0.045, x + (i < 4 ? 0.1 * cos(i * 1.57) : 0), 0.29 + (i < 4 ? 0.1 * sin(i * 1.57) : 0)]], [0xfaf6ea, 0xf0d9a0][i % 2], 6)
      })
    },
    lantern(g, t, s, v) {
      g.limb([[0, 2.24, 0, 0.012], [0, 2.24, 0.34, 0.01]], DARK, 4)
      g.limb([[0, 2.24, 0.32, 0.004], [0, 2.12, 0.32, 0.004]], 0x3a2a1c, 3)
      g.turned([[2.08, 0.07, 0.07, 0, 0.32], [2.12, 0.07, 0.07, 0, 0.32]], 0xd8a63a, 8)
      s.turned([[1.8, 0.075, 0.075, 0, 0.32], [1.86, 0.15, 0.15, 0, 0.32], [1.94, 0.178, 0.178, 0, 0.32], [2.02, 0.15, 0.15, 0, 0.32], [2.08, 0.075, 0.075, 0, 0.32]], [0xd92a1c, 0xd92a1c, 0xf3e3c0][v], 10)
      g.turned([[1.76, 0.07, 0.07, 0, 0.32], [1.8, 0.07, 0.07, 0, 0.32]], 0xd8a63a, 8)
      g.turned([[1.56, 0.02, 0.02, 0, 0.32], [1.76, 0.03, 0.03, 0, 0.32]], 0xc22a1c, 5)
    },
    ice(g, t, s, v) {
      // the catch on crushed ice, in a tub that slopes towards the street
      const top = (z) => 0.98 - 0.36 * (z - 0.08)
      g.quad([-0.72, 0, 0.6], [0.72, 0, 0.6], [0.72, top(0.6), 0.6], [-0.72, top(0.6), 0.6], 0xdfe6ea)
      for (const x of [-0.72, 0.72]) g.quad([x, 0, 0.06], [x, 0, 0.6], [x, top(0.6), 0.6], [x, top(0.06), 0.06], 0xcfd8dc)
      t.box(0, 0.42, 0.606, 1.38, 0.4, 0.012, 0xffffff)
      g.quad([-0.7, top(0.58) - 0.01, 0.58], [0.7, top(0.58) - 0.01, 0.58], [0.7, top(0.08) - 0.01, 0.08], [-0.7, top(0.08) - 0.01, 0.08], 0xf4f9fb)
      heap(g, 0, 0.78, 0.33, 1.36, 0.48, 0.06, [0xf7fbfd, 0xe3eef3, 0xeef6f9], 7, 3)
      for (let i = 0; i < 6; i++) {
        const x = -0.58 + i * 0.13,
          y = top(0.36) + 0.035
        g.limb([[x - 0.02, y + 0.07, 0.17, 0.012], [x, y + 0.05, 0.26, 0.045], [x, y + 0.01, 0.38, 0.05], [x + 0.01, y - 0.05, 0.5, 0.018]], [0xb9c4ca, 0xd98a7a, 0x8f9ca6, 0xc9d2d6][(i + v) % 4], 5, 0.6)
      }
      heap(g, 0.36, top(0.4), 0.42, 0.4, 0.24, 0.09, [0xe8743a, 0xf09a62, 0xd2562a], 4, 3)
      heap(g, 0.36, top(0.18), 0.17, 0.4, 0.18, 0.08, [0x4a3f3a, 0x6b4a3a, 0x8a3e24], 4, 2)
      for (const x of [-0.45, 0.1, 0.5]) g.box(x, top(0.56) + 0.09, 0.56, 0.13, 0.1, 0.01, 0xfff3a8)
    },
    griddle(g, t, s, v) {
      g.box(0, 0.42, 0.28, 0.98, 0.72, 0.48, 0xb9c0c3)
      t.box(0, 0.44, 0.526, 0.92, 0.5, 0.012, 0xffffff)
      g.box(0, 0.8, 0.29, 1.06, 0.03, 0.54, 0xdfe4e5)
      g.turned([[0.815, 0.25, 0.25, -0.2, 0.29], [0.84, 0.25, 0.25, -0.2, 0.29], [0.846, 0.15, 0.15, -0.2, 0.29]], 0x2b2d2e, 12)
      g.turned([[0.848, 0.13, 0.13, -0.22, 0.31], [0.855, 0.12, 0.12, -0.22, 0.31]], [0xe6c078, 0xb5622a, 0xd9a85a][v], 9)
      glassBox(g, 0.3, 0.28, 0.36, 0.36, 0.82, 1.2)
      heap(g, 0.3, 0.83, 0.28, 0.32, 0.3, 0.1, [0xe9c98a, 0xd9ae62, 0xf3dfb0], 3, 3)
      for (let i = 0; i < 4; i++) can(g, 0.18 + i * 0.08, 0.28, 0.03, 1.21, 1.31, [0xc22a22, 0x2f6fb0, 0xf2c22e, 0xf4f2ea][i], 6)
      wheel(g, -0.34, 0.12, 0.5, 0.12)
      wheel(g, 0.34, 0.12, 0.5, 0.12)
    },
    bin(g, t, s, v) {
      const c = [0x2f7a4a, 0x2f5fa0, 0xe0a52a][v]
      g.turned([[0, 0.17, 0.17, 0, 0.23], [0.62, 0.21, 0.21, 0, 0.23], [0.64, 0.225, 0.225, 0, 0.23], [0.68, 0.225, 0.225, 0, 0.23], [0.78, 0.13, 0.13, 0, 0.23]], c, 10)
      g.box(0, 0.42, 0.42, 0.2, 0.16, 0.02, 0xf4f2ea)
    },
    fruit(g, t, s, v) {
      // three steps of crates
      const ripe = [[0xf08a24, 0xf6a53a, 0xdb7318], [0x7fae3a, 0x99c454, 0x5f8f2a], [0xc2281f, 0xdb4530, 0x9a1c18], [0xf2c22e, 0xf7d65a, 0xd9a51e], [0x5a2440, 0x74355a, 0x431a30], [0xe89a2a, 0xc2b23a, 0xf0b548], [0xd9d06a, 0xb5ba4a, 0xe8e08a], [0xf5b9a0, 0xe88a6a, 0xf7cfb8]]
      for (let j = 0; j < 3; j++) {
        const y = 0.72 - j * 0.23,
          z = 0.13 + j * 0.2
        g.box(0, y / 2, z, 1.5, y, 0.19, 0x7a5232)
        for (let i = 0; i < 4; i++) {
          const x = -0.555 + i * 0.37
          g.box(x, y + 0.05, z, 0.35, 0.1, 0.19, [0xc9a066, 0x2f6fb0, 0x3f8a4a][(i + j) % 3])
          const c = ripe[(i * 3 + j * 5 + v * 2) % 8]
          g.box(x, y + 0.1, z, 0.32, 0.03, 0.17, c[2])
          for (let k = 0; k < 9; k++) ball(g, x - 0.125 + (k % 5) * 0.0625 + (k > 4) * 0.03, y + 0.125 + (k > 4) * 0.045 + 0.012 * (k % 2), z + (k > 4 ? -0.03 : 0.045), 0.052, c[k % 2], c[2])
          if ((i + j) % 2) g.box(x, y + 0.27, z + 0.02, 0.12, 0.09, 0.008, 0xfff3a8)
        }
      }
    },
    barrel(g, t, s, v) {
      g.turned([[0, 0.22, 0.22, 0, 0.32], [0.28, 0.28, 0.28, 0, 0.32], [0.55, 0.28, 0.28, 0, 0.32], [0.84, 0.22, 0.22, 0, 0.32]], 0x7a4a26, 12)
      for (const y of [0.16, 0.66]) g.turned([[y, 0.272, 0.272, 0, 0.32], [y + 0.05, 0.276, 0.276, 0, 0.32]], 0x4a4d50, 12)
      g.turned([[0.84, 0.3, 0.3, 0, 0.32], [0.88, 0.3, 0.3, 0, 0.32]], 0x9a6a3c, 12)
      can(g, 0.08, 0.36, 0.05, 0.88, 0.92, 0x2b2e33, 7)
      s.turned([[0.88, 0.035, 0.035, -0.1, 0.28], [0.98, 0.03, 0.03, -0.1, 0.28]], 0xffc46a, 7)
    },
    glasscase(g, t, s, v) {
      t.box(0, 0.26, 0.24, 1.06, 0.52, 0.44, 0xffffff)
      g.box(0, 0.54, 0.24, 1.08, 0.03, 0.46, PALE)
      glassBox(g, 0, 0.24, 1.04, 0.42, 0.55, 0.96)
      g.box(0, 0.75, 0.2, 1.0, 0.012, 0.3, 0xe3ecee)
      for (let j = 0; j < 2; j++) for (let i = 0; i < 8; i++) g.box(-0.45 + i * 0.128, 0.6 + j * 0.2, 0.26 + 0.08 * ((i + j) % 2), 0.085, 0.07 + 0.03 * ((i * 3 + j) % 3), 0.06, [0x22262a, 0xf1efe7, 0x2f6fb0, 0xc22a22, 0xd8a02c, 0x8d9496][(i * 5 + j * 2 + v) % 6])
      s.box(0, 0.94, 0.06, 0.96, 0.02, 0.03, 0xf4f8ff)
    },
    kiosk(g, t, s, v) {
      // topping up a phone, or drinking water at one baht a litre
      const c = [0xe8732a, 0x2f7fc0, 0x3f9a5a][v]
      g.box(0, 0.73, 0.22, 0.54, 1.42, 0.4, c)
      g.box(0, 0.05, 0.22, 0.5, 0.1, 0.38, DARK)
      s.box(0, 1.54, 0.22, 0.54, 0.2, 0.36, 0xfff4d4)
      g.box(0, 1.54, 0.402, 0.44, 0.08, 0.01, c)
      s.box(0, 1.16, 0.424, 0.36, 0.24, 0.012, 0x7fb4dc)
      g.box(-0.06, 0.88, 0.424, 0.22, 0.2, 0.012, 0xe9ecec)
      for (let i = 0; i < 9; i++) g.box(-0.12 + (i % 3) * 0.06, 0.94 - Math.floor(i / 3) * 0.06, 0.432, 0.035, 0.035, 0.008, 0x4a5054)
      g.box(0.15, 0.9, 0.424, 0.06, 0.14, 0.014, 0x2b2e33)
      g.box(0, 0.45, 0.424, 0.34, 0.24, 0.012, 0x2b3236)
    },
    crates(g, t, s, v) {
      const c = [[0xc22a22, 0xc22a22, 0x2f7a4a], [0x2f6fb0, 0xe0a52a, 0x2f6fb0], [0xe0a52a, 0xc22a22, 0x3f8a4a]][v]
      for (const [x, n, k] of [[-0.22, 4, 0], [0.24, 3 - (v % 2), 1]]) {
        for (let i = 0; i < n; i++) {
          const y = i * 0.3
          g.box(x, y + 0.14, 0.22, 0.42, 0.27, 0.34, c[(i + k) % 3])
          for (const q of [-0.12, 0.12]) g.box(x + q, y + 0.17, 0.392, 0.15, 0.09, 0.006, mixed(c[(i + k) % 3], 0x000000, 0.45))
        }
        for (let i = 0; i < 12; i++) can(g, x - 0.15 + (i % 4) * 0.1, 0.12 + Math.floor(i / 4) * 0.1, 0.028, n * 0.3 - 0.04, n * 0.3 + 0.05, [0x3a2418, 0x2f5a34, 0xd9dfe2][(k + v) % 3], 5)
      }
    },
    rack(g, t, s, v) {
      for (const x of [-0.36, 0.36]) g.box(x, 0.75, 0.17, 0.02, 1.5, 0.3, 0xb5bbbd)
      t.box(0, 1.55, 0.16, 0.76, 0.14, 0.02, 0xffffff)
      const packs = [0xe0342a, 0xf2c22e, 0x2f7fc0, 0x3f9a4a, 0xf08a24, 0x8a3a8a, 0xf4f0e2, 0xd85a90]
      for (let j = 0; j < 4; j++) {
        const y = 0.14 + j * 0.35
        g.box(0, y, 0.18, 0.72, 0.02, 0.32, 0xc6cdd0)
        for (let i = 0; i < 5; i++) {
          const h = 0.2 + 0.05 * ((i + j * 2) % 3)
          g.box(-0.28 + i * 0.14, y + h / 2 + 0.01, 0.2, 0.125, h, 0.2, packs[(i * 3 + j * 5 + v) % 8])
          g.box(-0.28 + i * 0.14, y + h * 0.55, 0.303, 0.08, h * 0.3, 0.006, packs[(i + j * 3 + v + 2) % 8])
        }
      }
    },
    fridge(g, t, s, v) {
      g.box(0, 0.92, 0.24, 0.66, 1.68, 0.44, 0xf1f2ef)
      t.box(0, 1.84, 0.25, 0.66, 0.2, 0.46, 0xffffff)
      s.box(0, 0.94, 0.464, 0.56, 1.4, 0.008, 0x9fb6c0)
      const drinks = [0xc22a22, 0x3a2418, 0xf08a24, 0x3f9a4a, 0x2f6fb0, 0xf4f0e2, 0xf2c22e, 0x6fc0dc]
      for (let j = 0; j < 5; j++) {
        const y = 0.3 + j * 0.27
        g.box(0, y, 0.47, 0.54, 0.014, 0.01, 0xe9ecec)
        for (let i = 0; i < 7; i++) s.box(-0.225 + i * 0.075, y + 0.1, 0.472, 0.05, 0.17 + 0.03 * ((j + 1) % 2), 0.01, drinks[(Math.floor(i / 2) * 3 + j * 2 + v) % 8])
      }
      for (const x of [-0.29, 0.29]) g.box(x, 0.94, 0.474, 0.03, 1.44, 0.02, 0xc6cdd0)
      g.box(0.25, 1.0, 0.5, 0.02, 0.4, 0.03, DARK)
    },
    water(g) {
      for (const y of [0.05, 0.6]) {
        g.box(0, y, 0.2, 1.0, 0.03, 0.34, 0x8d9496)
        for (let i = 0; i < 3; i++) g.turned([[y + 0.02, 0.13, 0.13, -0.33 + i * 0.33, 0.2], [y + 0.34, 0.135, 0.135, -0.33 + i * 0.33, 0.2], [y + 0.41, 0.06, 0.06, -0.33 + i * 0.33, 0.2], [y + 0.47, 0.035, 0.035, -0.33 + i * 0.33, 0.2]], i % 2 ? 0x9fcfe6 : 0xb5dcee, 9)
      }
      legs(g, 0, 0.2, 1.0, 0.34, 0.66)
    },
    basket(g, t, s, v) {
      g.box(0, 0.3, 0.24, 0.6, 0.52, 0.42, 0xb9c0c3)
      g.box(0, 0.3, 0.455, 0.54, 0.44, 0.006, 0x6d7578)
      for (let i = 0; i < 6; i++) g.box(-0.24 + i * 0.096, 0.3, 0.46, 0.014, 0.48, 0.01, 0xd5dadb)
      heap(g, 0, 0.55, 0.24, 0.58, 0.4, 0.16, [[0xe0342a, 0xf2c22e, 0x2f7fc0, 0xf4f0e2, 0xd85a90], [0xf5b8c8, 0x8fcbe0, 0xffe08a, 0xa8d8a0], [0x4a3f36, 0xc9b48a, 0x8a3a2c, 0x5a6a78]][v], 5, 4)
      g.box(0.16, 0.82, 0.3, 0.02, 0.3, 0.02, 0x9aa1a4)
      g.box(0.16, 0.98, 0.31, 0.26, 0.17, 0.012, 0xfff3a8)
      g.box(0.16, 0.99, 0.318, 0.18, 0.07, 0.006, 0xc22a22)
    },
    flowers(g, t, s, v) {
      const bloom = [[0xd92a3a, 0xf05a6a], [0xffd23a, 0xffe88a], [0xf7f4ea, 0xffe9f0], [0xe85aa0, 0xf7a4c8], [0x8a4ab0, 0xb98ad8], [0xf08a24, 0xffb45a]]
      for (let j = 0; j < 2; j++) for (let i = 0; i < 4 - j; i++) {
        const x = -0.51 + i * 0.34 + j * 0.17,
          z = 0.44 - j * 0.26,
          y = j * 0.26,
          c = bloom[(i * 2 + j * 3 + v) % 6]
        if (j) g.box(x, 0.13, z, 0.33, 0.26, 0.24, 0x7a5232)
        g.turned([[y, 0.1, 0.1, x, z], [y + 0.28, 0.14, 0.14, x, z]], [0x3a4a58, 0x9aa6ac, 0x2f5a44][(i + j) % 3], 8)
        g.turned([[y + 0.27, 0.12, 0.12, x, z], [y + 0.4, 0.17, 0.17, x, z]], 0x3f7a34, 7)
        for (let q = 0; q < 7; q++) {
          const a = q * 2.4,
            r = 0.05 * Math.sqrt(q)
          g.turned([[y + 0.38 + 0.02 * (q % 3), 0.02, 0.02, x + r * cos(a), z + r * sin(a)], [y + 0.45 + 0.03 * (q % 3), 0.055, 0.055, x + r * cos(a), z + r * sin(a)], [y + 0.49 + 0.03 * (q % 3), 0.03, 0.03, x + r * cos(a), z + r * sin(a)]], c[q % 2], 5)
        }
      }
    },
    sacks(g, t, s, v) {
      const grain = [[0xf4f0e2, 0xe6dfc8], [0xc9a05a, 0xb58a45], [0x8a5a34, 0x744a2a], [0xe8c04a, 0xd2a634]]
      for (let i = 0; i < 3; i++) {
        const x = -0.38 + i * 0.38,
          c = grain[(i + v) % 4]
        g.turned([[0, 0.16, 0.16, x, 0.4], [0.2, 0.185, 0.185, x, 0.4], [0.4, 0.165, 0.165, x, 0.4], [0.46, 0.175, 0.175, x, 0.4], [0.43, 0.145, 0.145, x, 0.4]], [0xd9cba6, 0xe9e4d4, 0xcdb98a][i], 9)
        g.turned([[0.42, 0.15, 0.15, x, 0.4], [0.48, 0.05, 0.05, x, 0.4]], c[0], 9)
      }
      for (let j = 0; j < 3; j++) for (let i = 0; i < 2; i++) g.box(-0.27 + i * 0.54 + (j % 2) * 0.03, 0.09 + j * 0.17, 0.12, 0.5, 0.16, 0.22, [0xf1efe7, 0xd9cba6, 0x7fb08a][(i + j + v) % 3])
    },
    buckets(g, t, s, v) {
      // offerings for the monks, wrapped in yellow
      for (let j = 0; j < 2; j++) for (let i = 0; i < 4; i++) {
        const x = -0.48 + i * 0.32,
          z = 0.42 - j * 0.26,
          y = j * 0.3
        if (j) g.box(x, 0.15, z, 0.32, 0.3, 0.26, 0x8e1512)
        g.turned([[y, 0.1, 0.1, x, z], [y + 0.2, 0.135, 0.135, x, z]], [0xf08a24, 0xf2b01e, 0xf5c02e][(i + j + v) % 3], 9)
        g.turned([[y + 0.2, 0.13, 0.13, x, z], [y + 0.32, 0.11, 0.11, x, z], [y + 0.4, 0.03, 0.03, x, z], [y + 0.47, 0.06, 0.06, x, z]], [0xf7e3a0, 0xf3d78a][(i + j) % 2], 7)
        g.turned([[y + 0.385, 0.045, 0.045, x, z], [y + 0.415, 0.045, 0.045, x, z]], 0xc22a22, 6)
      }
    },
    bench(g, t, s, v) {
      const c = [0x9a6a3c, 0xb9c0c3, 0x2f6fb0][v]
      for (let i = 0; i < 3; i++) g.box(0, 0.43, 0.13 + i * 0.12, 1.2, 0.03, 0.1, c)
      for (let i = 0; i < 2; i++) g.box(0, 0.62 + i * 0.14, 0.06, 1.2, 0.1, 0.025, c)
      for (const x of [-0.52, 0.52]) {
        g.box(x, 0.4, 0.05, 0.04, 0.8, 0.04, DARK)
        g.box(x, 0.2, 0.38, 0.04, 0.42, 0.04, DARK)
        g.box(x, 0.4, 0.22, 0.04, 0.03, 0.36, DARK)
      }
    },
    jars(g, t, s, v) {
      for (let j = 0; j < 2; j++) {
        const y = 0.72 - j * 0.3,
          z = 0.13 + j * 0.24
        g.box(0, y / 2, z, 1.0, y, 0.23, 0x6b4526)
        for (let i = 0; i < 5; i++) {
          const x = -0.4 + i * 0.2,
            c = [0x8a5a34, 0xc9a05a, 0x5a7a3a, 0xb5452f, 0x3a2a1c, 0xe0c878][(i * 2 + j * 3 + v) % 6]
          can(g, x, z, 0.075, y, y + 0.17, c, 7)
          can(g, x, z, 0.078, y + 0.17, y + 0.21, 0xc22a22, 7)
        }
      }
    },
    pole(g, t, s) {
      // on the wall beside the door
      const n = 6,
        at = (j, i) => {
          const a = ((i + j * 0.5) / n) * 2 * PI
          return [0.075 * cos(a), 1.42 + j * 0.075, 0.13 - 0.075 * sin(a)]
        }
      for (let j = 0; j < 8; j++) for (let i = 0; i < n; i++) s.quad(at(j, i), at(j, i + 1), at(j + 1, i + 1), at(j + 1, i), [0xf7f7f3, 0xd2222a, 0xf7f7f3, 0x1f4fa0][i % 4])
      for (const [y0, y1] of [[1.32, 1.42], [2.02, 2.12]]) can(g, 0, 0.13, 0.095, y0, y1, 0xc6cdd0, 9)
      g.box(0, 1.37, 0.05, 0.05, 0.05, 0.1, 0x8d9496)
      g.box(0, 2.07, 0.05, 0.05, 0.05, 0.1, 0x8d9496)
    },
    tyres(g, t, s, v) {
      for (const [x, n] of [[-0.31, 5 - (v % 2)], [0.31, 3 + (v % 3)]]) {
        for (let i = 0; i < n; i++) {
          const y = i * 0.19
          g.turned([[y, 0.26, 0.26, x, 0.31], [y + 0.04, 0.3, 0.3, x, 0.31], [y + 0.14, 0.3, 0.3, x, 0.31], [y + 0.18, 0.26, 0.26, x, 0.31]], i % 2 ? 0x2b2d30 : 0x232528, 12)
        }
        g.turned([[n * 0.19 - 0.005, 0.17, 0.17, x, 0.31], [n * 0.19 - 0.003, 0.17, 0.17, x, 0.31]], 0x0d0e0f, 12)
      }
      g.limb([[0, 0.31, 0.1, 0.3], [0, 0.31, 0.02, 0.3]], 0x2b2d30, 12)
    },
    rail(g, t, s, v) {
      for (const x of [-0.66, 0.66]) {
        g.box(x, 0.74, 0.24, 0.025, 1.46, 0.025, 0xc6cdd0)
        g.box(x, 0.03, 0.24, 0.03, 0.03, 0.44, 0x8d9496)
      }
      g.box(0, 1.46, 0.24, 1.36, 0.028, 0.028, 0xd5dadb)
      const wear = [[0xe0342a, 0xf4f0e2, 0x2f7fc0, 0x22262a, 0xf2c22e, 0x3f8a5a], [0xf5b8c8, 0xf4f0e2, 0xd9a0b8, 0x8fb0c8, 0xe9d9b8, 0xb98a9a], [0x3a4a6a, 0x22262a, 0x6a7a8a, 0xd9d2c2, 0x8a3a2c, 0x4a5a48]][v]
      for (let i = 0; i < 11; i++) {
        const x = -0.58 + i * 0.116,
          c = wear[(i * 5 + v) % 6],
          h = 0.62 + 0.16 * ((i * 3) % 4 > 1),
          q = [[0.06, 1.4 - h], [0.42, 1.4 - h], [0.4, 1.28], [0.29, 1.41], [0.19, 1.41], [0.08, 1.28]]
        for (const [e, m] of [[-0.022, -1], [0.022, 1]]) {
          const p = q.map(([z, y]) => [x + e, y, z])
          for (let k = 1; k + 1 < p.length; k++) m < 0 ? g.tri(p[0], p[k], p[k + 1], c) : g.tri(p[0], p[k + 1], p[k], c)
        }
        g.quad([x - 0.022, 1.4 - h, 0.42], [x + 0.022, 1.4 - h, 0.42], [x + 0.022, 1.28, 0.4], [x - 0.022, 1.28, 0.4], mixed(c, 0x000000, 0.12))
      }
    },
    bolts(g, t, s, v) {
      g.box(0, 0.12, 0.22, 0.96, 0.24, 0.38, 0x8a5a34)
      const c = [0xc22a4a, 0xf2d9a0, 0x2f7f86, 0x8a3a8a, 0xf4f0e2, 0x3a5f8a, 0xe0a52a, 0x5a8a4a]
      for (let i = 0; i < 8; i++) g.limb([[-0.4 + i * 0.115, 0.1, 0.3 - 0.08 * (i % 2), 0.055], [-0.41 + i * 0.118, 1.05 + 0.14 * ((i * 3) % 4) * 0.5, 0.15 - 0.05 * (i % 2), 0.055]], c[(i * 3 + v) % 8], 6)
    },
    appliances(g, t, s, v) {
      // a washing machine, a fan, a box with one more of them in it
      g.box(-0.32, 0.45, 0.28, 0.58, 0.86, 0.5, 0xf1f2ef)
      g.plate(-0.32, 0.46, 0.53, 0.2, 0.015, 0x9aa6ac, 14)
      g.plate(-0.32, 0.46, 0.546, 0.15, 0.008, 0x2b3a44, 14)
      g.box(-0.32, 0.81, 0.535, 0.5, 0.09, 0.01, 0xd5dadb)
      g.box(-0.32, 1.02, 0.26, 0.5, 0.26, 0.36, [0xb98d5a, 0xc99c66, 0xa87c4c][v])
      g.turned([[0, 0.18, 0.18, 0.36, 0.3], [0.05, 0.16, 0.16, 0.36, 0.3]], PALE, 10)
      can(g, 0.36, 0.3, 0.02, 0.05, 0.95, 0xd5dadb, 5)
      g.plate(0.36, 1.12, 0.34, 0.24, 0.05, [0x7fb4d8, 0xd9dfe2, 0x9ac0a8][v], 14)
      g.plate(0.36, 1.12, 0.391, 0.06, 0.012, 0x3a5f8a, 8)
    },
    cartons(g, t, s, v) {
      const c = [0xb98d5a, 0xc99c66, 0xa87c4c]
      for (const [x, y, z, w, h, d] of [[-0.22, 0.2, 0.24, 0.46, 0.4, 0.4], [0.26, 0.17, 0.22, 0.42, 0.34, 0.36], [-0.2, 0.57, 0.22, 0.42, 0.32, 0.36], [0.24, 0.5, 0.21, 0.36, 0.3, 0.32], [-0.18, 0.86, 0.2, 0.34, 0.24, 0.3]].slice(0, 5 - (v % 2))) {
        g.box(x, y, z, w, h, d, c[Math.round((x + 1) * 7 + y * 10) % 3])
        g.box(x, y, z + d / 2 + 0.002, w * 0.14, h, 0.004, 0xd9c29a)
        g.box(x + w * 0.26, y + h * 0.18, z + d / 2 + 0.004, w * 0.24, h * 0.3, 0.004, 0xf1efe7)
      }
    },
    tools(g, t, s, v) {
      g.box(0, 0.44, 0.24, 0.66, 0.72, 0.4, [0xb8261e, 0x2f5fa0, 0xb8261e][v])
      for (let i = 0; i < 5; i++) {
        g.box(0, 0.7 - i * 0.135, 0.444, 0.58, 0.11, 0.008, mixed([0xb8261e, 0x2f5fa0, 0xb8261e][v], 0xffffff, 0.12))
        g.box(0, 0.73 - i * 0.135, 0.452, 0.4, 0.018, 0.012, 0xc6cdd0)
      }
      for (const x of [-0.26, 0.26]) wheel(g, x, 0.05, 0.36, 0.05)
      for (let i = 0; i < 4; i++) can(g, -0.2 + i * 0.12, 0.2, 0.035, 0.8, 0.98 + 0.03 * (i % 2), [0xf2c22e, 0x2f7a4a, 0x22262a, 0xc22a22][i], 6)
      g.box(0.22, 0.84, 0.3, 0.16, 0.08, 0.1, 0x8d9496)
    },
    pipes(g, t, s, v) {
      for (let i = 0; i < 9; i++) g.limb([[-0.22 + i * 0.055, 0, 0.28 - 0.05 * (i % 3), 0.024], [-0.21 + i * 0.053, 2.0 + 0.12 * ((i * 5) % 3), 0.07 - 0.015 * (i % 3), 0.024]], i % 4 === 3 ? 0xc9ced0 : [0x2f7fb8, 0x3f8fc8][i % 2], 5)
      g.box(0, 0.9, 0.2, 0.58, 0.04, 0.03, 0x7a5232)
      g.box(0, 0.1, 0.32, 0.58, 0.2, 0.03, 0x7a5232)
    },
    cans(g, t, s, v) {
      const c = [0xc22a22, 0x2f6fb0, 0xf2c22e, 0x3f8a4a, 0xf4f0e2, 0x7a3a8a]
      let q = 0
      for (let j = 0; j < 3; j++) for (let i = 0; i < 4 - j; i++, q++) {
        const x = -0.375 + i * 0.25 + j * 0.125,
          y = j * 0.27
        can(g, x, 0.22, 0.12, y, y + 0.26, 0xd5dadb, 9)
        can(g, x, 0.22, 0.123, y + 0.05, y + 0.2, c[(q * 5 + v) % 6], 9)
      }
    },
    chairs(g, t, s, v) {
      const c = [0x9a5a30, 0xc22a22, 0x7a4a26][v]
      for (const x of [-0.3, 0.3]) {
        g.box(x, 0.44, 0.3, 0.44, 0.05, 0.42, c)
        g.box(x, 0.74, 0.11, 0.44, 0.5, 0.04, c)
        legs(g, x, 0.3, 0.42, 0.4, 0.44, mixed(c, 0x000000, 0.3))
        if (v === 1) for (let i = 1; i < 5; i++) {
          g.box(x, 0.44 + i * 0.09, 0.3, 0.44, 0.03, 0.42, c)
          g.box(x, 0.74 + i * 0.09, 0.11, 0.44, 0.06, 0.04, c)
        }
        else g.box(x, 0.49, 0.31, 0.38, 0.06, 0.36, [0xd9c29a, 0, 0x8fb0a0][v])
      }
    },
  }
  // how much room each takes: its width, how far it stands out, its height; hangs: nothing of it stands on the ground
  const ROOM = {
    cart: [1.4, 0.6, 1.5], flag: [0.62, 0.36, 2.2], seats: [1.42, 0.75, 0.9], trays: [1.44, 0.6, 1.2], menu: [0.54, 0.36, 0.98], case: [0.96, 0.5, 1.5],
    fryer: [1.0, 0.56, 1.0], steamers: [1.06, 0.57, 1.4], lantern: [0.4, 0.5, 2.24, 'hangs'], ice: [1.46, 0.62, 1.0], griddle: [1.08, 0.57, 1.2], bin: [0.48, 0.46, 0.78],
    fruit: [1.54, 0.64, 1.0], barrel: [0.62, 0.62, 0.9], glasscase: [1.1, 0.48, 0.98], kiosk: [0.56, 0.44, 1.64], crates: [0.9, 0.4, 1.2], rack: [0.78, 0.34, 1.6],
    fridge: [0.68, 0.5, 1.94], water: [1.02, 0.38, 1.08], basket: [0.62, 0.47, 1.0], flowers: [1.36, 0.6, 0.8], sacks: [1.12, 0.6, 0.6], buckets: [1.28, 0.58, 0.76],
    bench: [1.24, 0.44, 0.8], jars: [1.02, 0.5, 0.94], pole: [0.2, 0.22, 2.12, 'hangs'], tyres: [1.24, 0.62, 0.95], rail: [1.42, 0.46, 1.48], bolts: [0.98, 0.42, 1.2],
    appliances: [1.2, 0.56, 1.3], cartons: [0.94, 0.46, 1.0], tools: [0.68, 0.46, 0.98], pipes: [0.6, 0.35, 2.2], cans: [1.02, 0.35, 0.8], chairs: [1.06, 0.53, 1.0],
  }
  // the pots of the yards serve here as well
  const PLANTS = ['palm', 'column', 'palm', 'paper']
  // where it steams or smokes: how far right of the middle, how high, how far out
  const FUMES = { cart: [0.42, 1.18, 0.3, 'steam'], steamers: [-0.27, 1.3, 0.29, 'steam'], griddle: [-0.2, 0.86, 0.29, 'grill'], fryer: [-0.24, 0.92, 0.28, 'steam'] }
  const models = new Map()
  // { pos, col (their roots, a byte is enough), role: one for every corner }
  function model(kind, v) {
    const key = kind + v
    let m = models.get(key)
    if (m) return m
    if (kind === 'pot') {
      const { position, color, role } = yards.KINDS[PLANTS[v]].make().attributes
      m = bySize({ pos: position.array, col: color.array, role: role.array })
      // (theirs stand round their middle)
      for (let i = 2; i < m.pos.length; i += 3) m.pos[i] += 0.24
      models.set(key, sized_(m))
      return m
    }
    const parts = [carving(), carving(), carving()],
      pos = [],
      col = [],
      role = []
    MAKE[kind](...parts, v)
    parts.forEach((g, r) => {
      const { position, color } = g.done().attributes
      for (const q of position.array) pos.push(q)
      for (const q of color.array) col.push(Math.round(Math.sqrt(q) * 255))
      for (let i = 0; i < position.count; i++) role.push(r)
    })
    m = bySize({ pos: Float32Array.from(pos), col: Uint8Array.from(col), role: Uint8Array.from(role) })
    models.set(key, sized_(m))
    return m
  }
  // where its middle is, how far it reaches from there (all round, and seen from above), how high it is
  function sized_(m) {
    const lo = [Infinity, Infinity, Infinity],
      hi = [-Infinity, -Infinity, -Infinity],
      { pos } = m
    for (let i = 0; i < pos.length; i++) {
      lo[i % 3] = min(lo[i % 3], pos[i])
      hi[i % 3] = max(hi[i % 3], pos[i])
    }
    m.mid = lo.map((v, k) => (v + hi[k]) / 2)
    m.top = hi[1]
    m.ball = m.side = 0
    for (let i = 0; i < pos.length; i += 3) {
      const u = pos[i] - m.mid[0],
        w = pos[i + 2] - m.mid[2]
      m.side = max(m.side, hypot(u, w))
      m.ball = max(m.ball, hypot(u, pos[i + 1] - m.mid[1], w))
    }
    return m
  }
  // What is large comes first, then the smaller things, then the smallest: cut says where each of the three ends in the list of
  // triangles. From afar, and for the shadows, only the first ones are drawn. Corners in the same place hold a thing together,
  // and those that have the same colour too are kept only once: every face is lit by its own slope, so they can share them
  const LARGE = [0.5, 0.17]
  function bySize({ pos, col, role }) {
    const n = role.length,
      up = Uint32Array.from({ length: n }, (_, i) => i),
      key = (i) => (Math.round(pos[i * 3] * 2000 + 65536) * 131072 + Math.round(pos[i * 3 + 1] * 2000 + 65536)) * 131072 + Math.round(pos[i * 3 + 2] * 2000 + 65536),
      find = (i) => {
        while (up[i] !== i) i = up[i] = up[up[i]]
        return i
      },
      first = new Map(),
      box = new Map()
    for (let i = 0; i < n; i++) {
      const k = key(i)
      if (first.has(k)) up[i] = first.get(k)
      else first.set(k, i)
    }
    for (let i = 0; i < n; i += 3) for (const j of [i + 1, i + 2]) up[find(j)] = find(i)
    for (let i = 0; i < n; i++) {
      const a = find(i),
        b = box.get(a) || [Infinity, -Infinity, Infinity, -Infinity, Infinity, -Infinity]
      for (let k = 0; k < 3; k++) {
        b[k * 2] = min(b[k * 2], pos[i * 3 + k])
        b[k * 2 + 1] = max(b[k * 2 + 1], pos[i * 3 + k])
      }
      box.set(a, b)
    }
    const seen = new Map(
      [...box].map(([a, b]) => {
        const [long, wide] = [b[1] - b[0], b[3] - b[2], b[5] - b[4]].sort((p, q) => q - p)
        return [a, Math.sqrt(long * max(wide, 0.02))]
      }),
    )
    const P = [],
      C = [],
      R = [],
      those = new Map(),
      idx = [[], [], []],
      corner = (i) => {
        const k = key(i),
          here = those.get(k) || []
        for (const j of here) if (C[j * 3] === col[i * 3] && C[j * 3 + 1] === col[i * 3 + 1] && C[j * 3 + 2] === col[i * 3 + 2] && R[j] === role[i]) return j
        const j = R.length
        for (let q = 0; q < 3; q++) {
          P.push(pos[i * 3 + q])
          C.push(col[i * 3 + q])
        }
        R.push(role[i])
        here.push(j)
        those.set(k, here)
        return j
      }
    for (let i = 0; i < n; i += 3) {
      const s = seen.get(find(i))
      idx[s > LARGE[0] ? 0 : s > LARGE[1] ? 1 : 2].push(corner(i), corner(i + 1), corner(i + 2))
    }
    return {
      pos: Float32Array.from(P),
      col: Uint8Array.from(C),
      role: Uint8Array.from(R),
      idx: Uint16Array.from(idx.flat()),
      cut: [idx[0].length, idx[0].length + idx[1].length, n],
    }
  }
  const roomOf = (kind) => ROOM[kind] || [0.52, 0.5, 1.2]

  // ---- which shop stands in which square
  let byCell = null
  function sort_() {
    byCell = new Map()
    for (const f of shopFronts)
      for (const q of f.shops) {
        if (!q.shop.trade.goods) continue
        const u = ((q.a + q.b) / 2 - f.ua) / (f.ub - f.ua),
          c = cellOf(f.x + f.ux * f.l * u, f.z + f.uz * f.l * u)
        byCell.has(c) || byCell.set(c, [])
        byCell.get(c).push([f, q])
      }
  }
  // ---- the stalls: three things each, the canopy, the name along its edges and the counter; and the lanterns overhead
  const street_ = new Map() // square -> those things
  function market_() {
    street_.clear()
    const put = (q) => {
      const c = cellOf(q.x, q.z)
      byCell.has(c) || byCell.set(c, [])
      street_.has(c) || street_.set(c, [])
      street_.get(c).push(q)
      return q
    }
    for (const s of bazaar.stalls) {
      if (s.gone) continue
      if (!bazaar.stands(s)) continue
      const spot = (u, w) => bazaar.spot(s, u, w),
        { kind, v, h, x, y, z } = s,
        [cx, cz] = spot(0, 1.07),
        [nx, nz] = [sin(h), cos(h)],
        [board] = boardTones(s.shop),
        fume = FUMES[kind],
        it = { v, x, y, z, h, cx, cz, solid: null },
        mates = [put({ ...it, kind: s.roof, w: 2, deep: 1.8, high: 2.8, tint: new T.Color(s.hue) })],
        faces = [[0.5, 1.424, 1.58, 0.31, 1]]
      if (s.roof !== 'umbrella') {
        mates.push(put({ ...it, kind: 'banner', w: 1.7, deep: 1.8, high: 2.3, tint: board }))
        faces.push([2.13, 1.77, 1.72, 0.34, 1], [2.13, -0.146, 1.72, 0.34, -1])
      }
      const [px, pz] = fume ? spot(fume[0], fume[2]) : []
      put({
        ...it, kind, w: 1.7, deep: 0.7, high: 1.2, tint: board, mates, stall: s,
        solid: solids.box(cx, cz, h, 0.84 * SIZE_, 0.34 * SIZE_, y, y + 0.84 * SIZE_, { soft: true, yard: true }),
        fume: fume && { x: px, y: y + fume[1] * SIZE_, z: pz, a: h, what: fume[3], much: 0.4 },
        faces: faces.map(([up, w, wide, high, way]) => {
          const [X, Z] = spot(0, w)
          return addFace({ x: X, y: y + up * SIZE_, z: Z, nx: nx * way, nz: nz * way, w: wide * SIZE_ * 0.985, h: high * SIZE_ * 0.97, key: s.shop, shop: s.shop, draw: drawBoard, tones: boardTones(s.shop), glow: 0.55 })
        }),
      })
    }
    for (const r of bazaar.strings) {
      const { a, b, white } = r,
        { at, many } = bazaar.rope(r)
      for (let i = 1; i < many; i++) {
        const [x, y, z] = at(i / many)
        put({ kind: 'globe', v: white ? 1 : 0, x, y, z, h: i * 1.7, cx: x, cz: z, w: 0.45, deep: 0.45, high: 0.8, tint: new T.Color(0xffffff), solid: null })
      }
    }
  }
  const cellOf = (x, z) => clamp(Math.floor((z + D / 2) / CELL_), 0, ROWS - 1) * COLS + clamp(Math.floor((x + W / 2) / CELL_), 0, COLS - 1)
  // may something stand here? People walk along the middle of the pavement, and need the width of their shoulders
  function clear_(x, z) {
    for (const p of cellsR.get(cellKey(Math.floor(x / RCELL), Math.floor(z / RCELL))) || []) {
      const dx = x - p.x,
        dz = z - p.z,
        u = clamp(dx * p.c - dz * p.s, 0, p.l),
        [kerb, asphalt] = roadW(p.ri)
      if (hypot(dx - p.c * u, dz + p.s * u) < (kerb + asphalt) / 4 + 0.0098 && !overhead(p, u)) return false
    }
    return !inYard(x, z)
  }
  // what the shops of a square have outside: { kind, v, x, y, z, h, tint, solid }
  function furnish(c) {
    const list = [...(street_.get(c) || [])]
    for (const [f, { a, b, shop }] of byCell.get(c) || []) {
      const wide = f.l / Math.abs(f.ub - f.ua), // (a bay)
        h = atan2(f.nx, f.nz),
        room = ((b - a) * wide) / SIZE_ - 0.24,
        // (seen from the street the left end is not always where the bays begin to count)
        spot = (m, o) => {
          const u = (((a + b) / 2 - f.ua) / (f.ub - f.ua)) * f.l + m * SIZE_
          return [f.x + f.ux * u + f.nx * o, f.z + f.uz * u + f.nz * o, u]
        },
        want = Object.entries(shop.trade.goods)
          .filter(([kind, share], i) => dice(shop.n, i, 130) < share && (kind === 'pot' || MAKE[kind]))
          .map(([kind], i) => [kind, dice(shop.n, i, 131), roomOf(kind)])
          .sort((p, q) => q[2][0] - p[2][0])
      let ends = [0, 0], // how much is taken at either end
        side = shop.die < 0.5 ? 0 : 1
      const put = (kind, die, m, [w, deep, high, hangs]) => {
        const v = Math.floor(die * 2.999),
          o = 0.0032,
          [x, z, u] = spot(m, o),
          y = hangs ? f.y : floorAt(...spot(m, o + deep * SIZE_ * 0.5).slice(0, 2))
        if (u - (w / 2) * SIZE_ < 0.002 || u + (w / 2) * SIZE_ > f.l - 0.002) return false
        if (hangs) {
          if (covered_(x, z, 0.012, y + high * SIZE_ * 0.7, y + high * SIZE_)) return false
        } else {
          if (Math.abs(y - f.y) > 0.012) return false
          for (const i of [-1, 0, 1]) {
            const [X, Z] = spot(m + (i * w) / 2, o + deep * SIZE_)
            if (!clear_(X, Z) || buildingAt(X, Z) || deckAt(X, Z) || openWater(X, Z) || noGround(X, Z, 0.01)) return false
          }
          const r = min(w, deep) * SIZE_ * 0.5,
            n = Math.ceil(w / deep)
          for (let i = 0; i < n; i++) {
            const [X, Z] = spot(m + (n > 1 ? ((i / (n - 1)) * 2 - 1) * (w - deep) * 0.5 : 0), o + (deep * SIZE_) / 2)
            if (solids.bars(X, Z, y + 0.004, y + min(high, 1.6) * SIZE_, r, true) || stakeNear(X, Z, r + 0.003) || bySign(X, Z, r, { before: true }) || parkedOn(X, Z, r)) return false
          }
        }
        const [cx, cz] = spot(m, o + (deep * SIZE_) / 2),
          [back, ink] = boardTones(shop),
          thin = kind === 'flag',
          fume = FUMES[kind],
          [px, pz] = fume ? spot(m + fume[0] * sideOf(f), o + fume[2] * SIZE_) : []
        list.push({
          // (a white board: what is in its colour takes that of the letters)
          kind, v: kind === 'pot' ? Math.floor(die * 3.999) : v, x, y, z, h, cx, cz, w, deep, high, tint: back.r + back.g + back.b > 1.9 ? ink : back,
          solid: hangs ? null : solids.box(cx, cz, h, (thin ? 0.16 : w / 2) * SIZE_ * 0.92, (thin ? 0.16 : deep / 2) * SIZE_ * 0.92, y, y + high * SIZE_ * 0.96, { soft: true, yard: true }),
          fume: fume && { x: px, y: y + fume[1] * SIZE_, z: pz, a: h, what: fume[3], much: 0.45 },
        })
        return true
      }
      for (const [kind, die, size] of want) {
        const [w, , , hangs] = size
        if (hangs) {
          // on either side of the way in
          for (const i of kind === 'lantern' ? [-1, 1] : [die < 0.5 ? -1 : 1]) put(kind, die, i * (room / 2 - w * 0.5), size)
          continue
        }
        // from the ends inwards, and one must still get in
        for (let i = 0; i < 2; i++) {
          const s = i ? 1 - side : side
          if (ends[0] + ends[1] + w + 0.85 > room) break
          if (!put(kind, die, (s ? 1 : -1) * (room / 2 - ends[s] - w / 2), size)) continue
          ends[s] += w + 0.12
          side = 1 - s
          break
        }
      }
    }
    return list
  }
  // (+x of a model runs to the right of whoever stands before it; along the wall that may be up or down)
  const sideOf = (f) => (f.ux * f.nz - f.uz * f.nx > 0 ? 1 : -1)
  const covered_ = (x, z, r, y0, y1) => bySign(x, z, r, { y0, y1 }) || solids.bars(x, z, y0, y1, r)

  // ---- one mesh for each square
  const mat = new T.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: T.DoubleSide, forceSinglePass: true })
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { uDusk: windowGlow, uEnd: { value: REACH } })
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 root;\nattribute vec4 tone;\nuniform float uEnd;\nvarying float vShines;')
      .replace('#include <color_vertex>', 'vColor = tone.rgb * tone.rgb;\nvShines = tone.a;')
      // (it grows out of the ground as you come nearer)
      .replace('#include <begin_vertex>', 'vec3 transformed = root + (position - root) * (1.0 - smoothstep(0.82, 0.99, distance(root, cameraPosition) / uEnd));')
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uDusk;\nvarying float vShines;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vColor * vShines * (0.12 + 0.95 * uDusk);')
  }
  mat.customProgramCacheKey = () => 'goods'
  // The mesh of a square is put together in steps, one thing at a time, so that no picture has to wait for it (look). What
  // belongs to a thing lies together, the large faces of it first: as much of each is drawn as can be made out from where
  // you are, and nothing of those that are out of sight (pick)
  const gl = renderer.getContext(),
    multi = gl.getExtension('WEBGL_multi_draw')
  function* making(list) {
    let n = 0,
      end = 0
    for (const q of list) {
      const { role, cut } = model(q.kind, q.v)
      q.first = n
      n += q.many = role.length
      q.from = end
      end += cut[2]
      q.cut = cut
    }
    const pos = new Float32Array(n * 3),
      root = new Float32Array(n * 3),
      tone = new Uint8Array(n * 4),
      idx = new (n > 65535 ? Uint32Array : Uint16Array)(end)
    for (const q of list) {
      const m = model(q.kind, q.v),
        c = cos(q.h) * SIZE_,
        s = sin(q.h) * SIZE_,
        t = [q.tint.r, q.tint.g, q.tint.b].map((v) => Math.sqrt(max(v, 0)))
      q.at = [q.x + c * m.mid[0] + s * m.mid[2], q.y + m.mid[1] * SIZE_, q.z - s * m.mid[0] + c * m.mid[2]]
      q.side = m.side * SIZE_
      q.ball = m.ball * SIZE_
      // (the ground its shadow falls on, and how high it is above that)
      q.foot = m.mid[1] < 0 ? floorAt(q.x, q.z) : q.y
      q.tall = max(0, q.y + m.top * SIZE_ - q.foot)
      for (let i = 0, o = q.first; i < q.many; i++, o++) {
        const x = m.pos[i * 3],
          z = m.pos[i * 3 + 2],
          r = m.role[i]
        pos[o * 3] = q.x + c * x + s * z
        pos[o * 3 + 1] = q.y + m.pos[i * 3 + 1] * SIZE_
        pos[o * 3 + 2] = q.z - s * x + c * z
        root[o * 3] = q.x
        root[o * 3 + 1] = q.y
        root[o * 3 + 2] = q.z
        for (let k = 0; k < 3; k++) tone[o * 4 + k] = r === TINT ? m.col[i * 3 + k] * t[k] : m.col[i * 3 + k]
        tone[o * 4 + 3] = r === GLOW ? 255 : 0
      }
      for (let i = 0, o = q.from; i < m.idx.length; i++) idx[o++] = q.first + m.idx[i]
      yield
    }
    const geo = new T.BufferGeometry()
    geo.setIndex(new T.BufferAttribute(idx, 1))
    geo.setAttribute('position', new T.BufferAttribute(pos, 3))
    geo.setAttribute('root', new T.BufferAttribute(root, 3))
    geo.setAttribute('tone', new T.BufferAttribute(tone, 4, true))
    geo.computeBoundingSphere()
    const mesh = new T.Mesh(geo, mat),
      wide = idx.BYTES_PER_ELEMENT,
      type = wide > 2 ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT,
      // stretches of the list of corners: for the picture, for the sharp map of the shadows, for that of the street
      room = () => ({ n: 0, from: new Int32Array(list.length), count: new Int32Array(list.length) }),
      first = (r) => geo.setDrawRange(r.n ? r.from[0] / wide : 0, r.n ? r.count[0] : 0),
      rest = (r) => {
        if (r.n < 2) return
        if (multi) multi.multiDrawElementsWEBGL(gl.TRIANGLES, r.count, 1, type, r.from, 1, r.n - 1)
        else for (let i = 1; i < r.n; i++) gl.drawElements(gl.TRIANGLES, r.count[i], type, r.from[i])
      }
    mesh.name = 'goods'
    mesh.view = room()
    mesh.cast = [room(), room()]
    mesh.wide = wide
    mesh.onBeforeRender = () => first(mesh.view)
    mesh.onAfterRender = () => rest(mesh.view)
    mesh.onBeforeShadow = () => first(mesh.cast[min(shades.pass, 1)])
    mesh.onAfterShadow = () => rest(mesh.cast[min(shades.pass, 1)])
    mesh.castShadow = mesh.receiveShadow = true
    mesh.visible = false
    mesh.userData.moves = true
    mesh.matrixAutoUpdate = false
    scene.add(mesh)
    return mesh
  }
  const add = (r, wide, from, many) => {
    if (r.n && r.from[r.n - 1] + r.count[r.n - 1] * wide === from * wide) r.count[r.n - 1] += many
    else {
      r.from[r.n] = from * wide
      r.count[r.n++] = many
    }
  }
  const finish = (steps) => {
    for (;;) {
      const { done, value } = steps.next()
      if (done) return value
    }
  }
  const build = (list) => finish(making(list))
  // What is drawn of a square. From here on the smallest faces of a thing are left out, and from there on all but the large ones
  const FINE = 0.95,
    FAIR = 1.7
  function pick({ mesh, list }, x, z) {
    const { view, cast, wide } = mesh
    view.n = cast[0].n = cast[1].n = 0
    for (const q of list) {
      if (q.gone) continue
      const { side, ball, tall, foot } = q,
        [mx, my, mz] = q.at,
        far = hypot(mx - x, mz - z) - side
      if (far > REACH) continue
      const seen = sightline.sees(mx, my, mz, ball)
      // (what stands beside the picture may still throw a shadow into it)
      if ((!seen && !sightline.sees(mx, my, mz, ball + hypot(tall, my - foot))) || sightline.hides(mx, mz, side, foot, tall)) continue
      if (seen) add(view, wide, q.from, q.cut[far < FINE ? 2 : far < FAIR ? 1 : 0])
      if (shades.on(0, mx, foot, mz, side, tall)) add(cast[0], wide, q.from, q.cut[far < 0.6 ? 1 : 0])
      if (shades.on(1, mx, foot, mz, side, tall)) add(cast[1], wide, q.from, q.cut[0])
    }
    mesh.visible = view.n > 0
  }
  const cells = new Map() // square -> { list, mesh }
  let began = false
  // when the town is packed (again): what was solid is gone with it
  function start() {
    if (!byCell) sort_()
    market_()
    for (const q of cells.values()) if (q.mesh) drop(q)
    cells.clear()
    work = null
    if (began) return
    began = true
    // (one with nothing in it, so that its program is there from the beginning)
    const none = build([])
    none.visible = none.frustumCulled = false
    // (the list of what the camera sees is ready by the time the shadows are drawn: this shows nothing that is not in it)
    CASTS.push((pass) => {
      for (const { mesh } of cells.values()) if (mesh) mesh.visible = (pass < 0 ? mesh.view : mesh.cast[pass]).n > 0
    })
  }
  const drop = (cell) => {
    scene.remove(cell.mesh)
    cell.mesh.geometry.dispose()
    cell.mesh = null
    const mine = new Set(cell.list.map((q) => q.fume))
    for (let i = fumes.length - 1; i >= 0; i--) if (mine.has(fumes[i])) fumes.splice(i, 1)
  }
  // what a square has outside, whether it is to be seen already or not (yards.js: its pots stand where there is room)
  function lay(c) {
    if (!byCell?.has(c)) return null
    let q = cells.get(c)
    if (!q) cells.set(c, (q = { list: furnish(c), mesh: null }))
    return q
  }
  const last = { x: 1e9, z: 0 },
    // how far it is from there to the next edge of a square
    away = (c, x, z) => hypot(max(0, Math.abs((c % COLS) * CELL_ + 1 - W / 2 - x) - 1), max(0, Math.abs(Math.floor(c / COLS) * CELL_ + 1 - D / 2 - z) - 1))
  // The squares round (x, z). All of them are there when you have just arrived; on the way the next one is put together long
  // before it is seen, a little of it in every picture
  const AHEAD = REACH + 1.3
  let work = null
  const begin = (c) => {
    const cell = lay(c),
      list = cell.list.filter((t) => !t.gone)
    if (list.length) work = { c, cell, list, steps: making(list) }
    else cell.none = true
  }
  const ready_ = (mesh) => {
    const { cell, list } = work
    work = null
    cell.mesh = mesh
    for (const t of list) t.gone ? flat(cell, t) : t.fume && fumes.push(t.fume)
  }
  function look(cam) {
    if (!byCell) return
    const [x, z] = [cam.matrixWorld.elements[12], cam.matrixWorld.elements[14]],
      // the nearest one within r that is still to be made
      wanted = (r) => {
        let best = -1
        for (let j = max(0, Math.floor((z - r + D / 2) / CELL_)); j <= min(ROWS - 1, Math.floor((z + r + D / 2) / CELL_)); j++)
          for (let i = max(0, Math.floor((x - r + W / 2) / CELL_)); i <= min(COLS - 1, Math.floor((x + r + W / 2) / CELL_)); i++) {
            const c = j * COLS + i
            if (!byCell.has(c)) continue
            const known = cells.get(c)
            if (known?.mesh || known?.none) continue
            const d = away(c, x, z)
            if (d >= r) continue
            r = d
            best = c
          }
        return best
      }
    if (Math.abs(x - last.x) + Math.abs(z - last.z) > 3) {
      if (work) ready_(finish(work.steps))
      for (let c; (c = wanted(REACH)) >= 0; ) {
        begin(c)
        if (work) ready_(finish(work.steps))
      }
    } else if (work) {
      const most = performance.now() + (away(work.c, x, z) < REACH * 0.9 ? 4 : 0.7)
      do {
        const { done, value } = work.steps.next()
        if (done) ready_(value)
      } while (work && performance.now() < most)
    } else {
      const c = wanted(AHEAD)
      if (c >= 0) begin(c)
    }
    sightline.look(cam)
    for (const [c, q] of cells) {
      if (!q.mesh) continue
      if (away(c, x, z) < REACH) pick(q, x, z)
      else q.mesh.visible = (q.mesh.view.n = q.mesh.cast[0].n = q.mesh.cast[1].n = 0) > 0
    }
    if (hypot(x - last.x, z - last.z) < 0.5) return
    last.x = x
    last.z = z
    // what is far behind gives its memory back
    for (const [c, q] of cells) if (q.mesh && away(c, x, z) > AHEAD + 1) drop(q)
  }
  // ---- a vehicle runs into it. Returns how hard that was
  const shard_ = new T.Color()
  function crush(b) {
    const v = hypot(b.vx, b.vz)
    if (!began || v < 0.03) return 0
    const { long, wide } = b.unit.kind,
      c = cos(b.h),
      s = sin(b.h),
      reach = long + 0.03
    let hard = 0
    for (let j = Math.floor((b.z - reach + D / 2) / CELL_); j <= Math.floor((b.z + reach + D / 2) / CELL_); j++)
      for (let i = Math.floor((b.x - reach + W / 2) / CELL_); i <= Math.floor((b.x + reach + W / 2) / CELL_); i++) {
        const cell = cells.get(j * COLS + i)
        if (!cell) continue
        for (const q of cell.list) {
          if (q.gone || !q.solid) continue
          const dx = q.cx - b.x,
            dz = q.cz - b.z,
            C = cos(q.h),
            S = sin(q.h)
          if (Math.abs(dx) > reach || Math.abs(dz) > reach || Math.abs(q.y - b.g) > 0.05) continue
          const r = q.deep * SIZE_ * 0.45,
            e = max(0, (q.w - q.deep) * SIZE_ * 0.5),
            // (the point of its length that is nearest)
            t = clamp(-(dx * C - dz * S), -e, e),
            X = dx + C * t,
            Z = dz - S * t
          if (Math.abs(X * c - Z * s) > long + r || Math.abs(X * s + Z * c) > wide + r) continue
          burst(q, b)
          gone(cell, q)
          hard = max(hard, min(1, v * (q.w > 0.8 ? 1.7 : 1)))
        }
      }
    return hard
  }
  const cellBy = (q) => cells.get(cellOf(q.x, q.z))
  function gone(cell, q) {
    q.gone = true
    if (q.solid) q.solid.lo = q.solid.hi = Infinity
    if (q.stall) q.stall.gone = true
    q.faces?.forEach(dropFace)
    for (const m of q.mates || []) if (!m.gone) gone(cellBy(m), m)
    if (q.fume && fumes.includes(q.fume)) fumes.splice(fumes.indexOf(q.fume), 1)
    if (cell?.mesh) flat(cell, q)
  }
  // its corners fall into one point
  function flat(cell, q) {
    const a = cell.mesh.geometry.attributes.position
    for (let i = q.first; i < q.first + q.many; i++) a.array.set([q.x, q.y, q.z], i * 3)
    a.addUpdateRange?.(q.first * 3, q.many * 3)
    a.needsUpdate = true
  }
  function burst(q, b) {
    const m = model(q.kind, q.v),
      n = min(46, 14 + Math.round(q.w * 20))
    for (let i = 0; i < n; i++) {
      const k = Math.floor(Math.random() * m.role.length),
        [r, g, l] = [0, 1, 2].map((j) => (m.col[k * 3 + j] / 255) ** 2)
      shard_.setRGB(r, g, l)
      if (m.role[k] === TINT) shard_.multiply(q.tint)
      const t = either(q.w * SIZE_ * 0.4),
        [x, z] = [q.cx + t * cos(q.h), q.cz - t * sin(q.h)]
      mote(x, q.y + (0.1 + 0.8 * Math.random()) * q.high * SIZE_, z, b.vx * (0.3 + Math.random() * 0.7) + either(0.06), 0.03 + Math.random() * 0.1, b.vz * (0.3 + Math.random() * 0.7) + either(0.06), -(0.0012 + Math.random() * 0.0022), shard_.getHex(), 1 + Math.random() * 1.3, 0.5)
    }
  }
  // a ladder or stairs go up there (ascent.js)
  function giveWay({ x, z, nx, nz, kind }) {
    const [from, to, out] = kind === 'stairs' ? [-0.1, 0.08, 0.085] : [-0.026, 0.026, 0.07]
    for (const cell of cells.values())
      for (const q of cell.list) {
        const dx = q.cx - x,
          dz = q.cz - z
        if (q.gone || !q.solid || Math.abs(dx) > 0.2 || Math.abs(dz) > 0.2) continue
        const u = dx * nz - dz * nx,
          w = dx * nx + dz * nz,
          r = (q.w / 2) * SIZE_
        if (u > from - r && u < to + r && w > -0.02 && w < out + r) gone(cell, q)
      }
  }
  return { start, look, crush, lay, giveWay, build, MAKE, ROOM, FUMES, model, cells, tools: { mixed, legs, table, can, heap, ball, wheel, glassBox } }
})()
