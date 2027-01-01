// ---- how the shops open to the street, and what stands in them ----
// Drawn like the other fronts (paintFronts in facade.js, whose pens and helpers these are): first the openings, then the
// pictures inside the rooms of trades.js. Of each of those the upper part is the wall at the back; the lower part shows, at
// the very places where the counters and shelves stand, their fronts
const shopArt = ({ r, hole, glass, shade, fade, shape, round, line, wall, portal, slats, roller, pane, shelf, rnd, any, grey, PAINT, HOLE, PANE, GOODS }) => {
  const { PI, cos, sin, min } = Math,
    LAMP = '#00f', // shines at night, as bright as it can
    SHINY = '#009'
  // tiles of a quarter of a metre
  const tiles = (x, y, w, h, color, step = 0.25, dark = 0.13) => {
    r(x, y, w, h, color)
    for (let q = x; q < x + w; q += step) shade(q, y, 0.018, h, dark)
    for (let q = y; q < y + h; q += step) shade(x, q, w, 0.018, dark)
  }
  const planks = (x, y, w, h, color, step = 0.25, dark = 0.22) => {
    r(x, y, w, h, color)
    for (let q = x; q < x + w - 0.01; q += step) {
      shade(q, y, 0.02, h, dark)
      if (rnd() < 0.6) shade(q, y, step, h, (rnd() - 0.4) * 0.12)
    }
  }
  // lines of writing, too small to be read
  const lines = (x, y, w, n, color, step = 0.1) => {
    for (let i = 0; i < n; i++) r(x, y - i * step, w * (0.5 + rnd() * 0.5), 0.035, color)
  }
  const arc = (x, y, rx, ry, a, b, w, color, n = 14) => {
    for (let i = 0; i < n; i++) {
      const t = a + ((b - a) * i) / n,
        u = a + ((b - a) * (i + 1)) / n
      line(x + rx * cos(t), y + ry * sin(t), x + rx * cos(u), y + ry * sin(u), w, color)
    }
  }
  const lantern = (x, y, w, c = '#c2261e') => {
    line(x, y + w, x, y + w * 1.9, 0.02, '#2a211c')
    round(x, y, w, w * 0.86, c)
    for (const q of [-0.5, 0, 0.5]) shade(x + q * w - 0.008, y - w * 0.7, 0.016, w * 1.4, 0.22)
    round(x, y + 0.1 * w, w * 0.55, w * 0.5, 'rgba(255,190,110,0.35)', null)
    r(x - w * 0.4, y + w * 0.72, w * 0.8, w * 0.2, '#d8a02c')
    r(x - w * 0.4, y - w * 0.92, w * 0.8, w * 0.2, '#d8a02c')
  }
  const clock = (x, y, q = 0.19) => {
    round(x, y, q, q * 1.06, '#33312d')
    round(x, y, q * 0.86, q * 0.92, '#f4f2ea')
    line(x, y, x + q * 0.1, y + q * 0.62, 0.025, '#22201e')
    line(x, y, x + q * 0.5, y - q * 0.2, 0.025, '#22201e')
  }
  // the shutter, rolled up under the beam, and the rails it runs in
  const rolled = (color = '#a7abab') => {
    slats(0.16, 2.72, 3.68, 0.23, color, 0.075, 0.24)
    r(0.16, 2.67, 3.68, 0.06, '#5d6062')
    for (const x of [0.16, 3.78]) r(x, 0, 0.06, 2.7, '#83888a')
  }
  const cupOf = (x, y, h, c) => {
    shape([[x - h * 0.24, y], [x + h * 0.24, y], [x + h * 0.32, y + h * 0.8], [x - h * 0.32, y + h * 0.8]], c)
    r(x - h * 0.36, y + h * 0.8, h * 0.72, h * 0.1, '#f7f7f3')
    line(x + h * 0.05, y + h * 0.9, x + h * 0.16, y + h * 1.2, h * 0.06, '#e8442f')
  }
  return {
    // ---- the openings
    open: () => (wall(), hole(0.16, 0, 3.68, 2.95), rolled(), portal()),
    gateOpen() {
      // the folding steel gate, pushed aside to both ends
      wall()
      hole(0.16, 0, 3.68, 2.95)
      for (const [x, s] of [[0.18, 1], [3.82, -1]]) {
        for (let i = 0; i < 7; i++) r(x + s * i * 0.065 - 0.0125, 0, 0.026, 2.8, i % 2 ? '#a9a69b' : '#c9c6bb')
        for (let y = 0.1; y < 2.7; y += 0.36) line(x, y, x + s * 0.4, y + 0.3, 0.02, '#8f8c82')
      }
      r(0.16, 2.78, 3.68, 0.1, '#8f8c82')
      r(0.16, 0, 3.68, 0.025, '#77746b')
      portal()
    },
    hang() {
      // shirts, scarves and bags on a rail under the beam
      wall()
      hole(0.16, 0, 3.68, 2.95)
      r(0.16, 2.68, 3.68, 0.03, '#8d8a80')
      for (let x = 0.3; x < 3.6; x += 0.3 + rnd() * 0.16) {
        const w = 0.24 + rnd() * 0.1,
          h = 0.42 + rnd() * 0.3,
          c = any(GOODS)
        shape([[x, 2.62], [x + w, 2.62], [x + w * 1.12, 2.44], [x + w * 0.94, 2.4], [x + w * 0.94, 2.62 - h], [x + w * 0.06, 2.62 - h], [x + w * 0.06, 2.4], [x - w * 0.12, 2.44]], c)
        shade(x + w * 0.45, 2.62 - h, w * 0.1, h, 0.12)
      }
      portal()
    },
    clear() {
      // glass in aluminium: a double door between two panes
      wall()
      r(0.16, 0, 3.68, 2.95, '#c9ccca')
      for (const [x, w, y] of [[0.22, 0.86, 0.14], [1.14, 0.84, 0.07], [2.02, 0.84, 0.07], [2.92, 0.86, 0.14]]) {
        glass(x, y, w, 2.48 - y)
        glass(x, 2.55, w, 0.34)
      }
      for (const x of [1.86, 2.08]) r(x, 0.95, 0.04, 0.65, '#f1f1ee')
      for (const x of [0.22, 2.92]) r(x, 0.98, 0.86, 0.07, 'rgba(255,255,255,0.5)', null)
      // (the opening hours, a price list)
      r(1.24, 1.42, 0.24, 0.3, '#f7f6f0')
      lines(1.27, 1.65, 0.18, 3, '#6a6f72', 0.07)
      r(3.42, 1.25, 0.3, 0.42, '#f7f6f0')
      r(3.42, 1.57, 0.3, 0.1, '#c2261e')
      lines(3.45, 1.5, 0.24, 3, '#6a6f72', 0.075)
      portal()
    },
    white() {
      // clinics, salons: white panels, a wide window with a milky band, a glass door
      wall()
      r(0.16, 0, 3.68, 2.95, '#f0f3f2')
      r(0.26, 0.08, 1.72, 0.7, '#dde5e3')
      glass(0.26, 0.86, 1.72, 1.9)
      r(0.26, 0.86, 1.72, 0.62, 'rgba(235,245,244,0.5)', null)
      r(2.1, 0, 1.06, 2.76, '#dde5e3')
      glass(2.18, 0.08, 0.9, 2.6)
      r(2.18, 1.0, 0.9, 0.42, 'rgba(235,245,244,0.55)', null)
      r(2.24, 0.95, 0.045, 0.75, '#9aa5a5')
      r(3.24, 0, 0.6, 2.95, '#fbfcfb')
      r(3.36, 0, 0.09, 2.95, '#7fc4b4')
      shade(3.24, 0, 0.02, 2.95, 0.25)
      portal()
    },
    dark() {
      // bars: black, a door one cannot see through, and tubes of coloured light
      wall()
      r(0.16, 0, 3.68, 2.95, '#1d1a20')
      glass(0.32, 0.72, 1.5, 1.85)
      r(2.05, 0, 1.12, 2.6, '#2f232a')
      glass(2.16, 1.02, 0.9, 1.4)
      r(2.2, 0.9, 0.05, 0.5, '#c9a24a')
      glass(3.32, 0.72, 0.42, 1.85)
      r(0.3, 2.7, 3.42, 0.055, '#ff5fa2', LAMP)
      r(0.24, 0.1, 0.045, 2.6, '#4fc4e6', LAMP)
      r(3.24, 0.1, 0.03, 2.5, '#4fc4e6', LAMP)
      portal()
    },
    lobby() {
      // hotels: marble, doors of glass with brass handles, a lamp at each side
      wall()
      r(0, 0, 4, 2.95, '#d6ccb8')
      for (let i = 0; i < 9; i++) {
        const x = rnd() * 4,
          y = rnd() * 2.6
        line(x, y, x + 0.3 + rnd() * 0.5, y + 0.2 + rnd() * 0.4, 0.012, 'rgba(120,100,80,0.45)', null)
      }
      for (const x of [0.62, 3.36]) shade(x, 0, 0.02, 2.95, 0.3)
      r(0.7, 0, 2.6, 2.72, '#a88a3f')
      for (const x of [0.76, 1.4, 2.03, 2.67]) glass(x, 0.05, 0.57, 2.6)
      for (const x of [1.9, 2.07]) r(x, 0.85, 0.045, 0.9, '#e0bd62')
      r(0, 2.72, 4, 0.23, '#c9a24a')
      shade(0, 2.72, 4, 0.03, 0.3)
      for (const x of [0.32, 3.68]) {
        round(x, 2.05, 0.1, 0.2, '#ffe9b8', LAMP)
        r(x - 0.05, 1.82, 0.1, 0.05, '#a88a3f')
      }
      r(0.8, 0, 2.4, 0.04, '#7c1f1c')
      r(0, 2.95, 4, 0.45, grey(1), PAINT)
    },
    counter() {
      // one buys over a counter: planks below, light boxes with pictures above
      wall()
      hole(0.16, 1.1, 3.68, 1.3)
      planks(0.16, 0, 3.68, 1.08, '#cdb287', 0.2)
      r(0.1, 1.04, 3.8, 0.1, '#f3f1ea')
      shade(0.1, 1.0, 3.8, 0.04, 0.35)
      r(0.16, 2.36, 3.68, 0.59, '#fbf6e6', '#00c')
      for (let i = 0; i < 7; i++) {
        cupOf(0.42 + i * 0.52, 2.5, 0.27, any(['#c98a45', '#e9b9c4', '#9fc98a', '#e8842a', '#7a4a2c', '#f2d27a', '#8a4f7d']))
        r(0.32 + i * 0.52, 2.41, 0.22, 0.04, '#8a8378')
      }
      portal()
    },
    tiled() {
      // old eating houses and barbers: a tiled sill, windows over it, the door open
      wall()
      r(0.16, 0, 3.68, 2.95, '#cdd1cc')
      tiles(0.16, 0, 2.36, 0.95, '#8fb3a6', 0.16)
      for (const x of [0.24, 1.4]) {
        glass(x, 1.02, 1.06, 1.45)
        glass(x, 2.54, 1.06, 0.34)
      }
      hole(2.62, 0, 1.14, 2.47)
      glass(2.62, 2.54, 1.14, 0.34)
      portal()
    },
    red() {
      // Chinese eating houses: red lacquer and gold
      wall()
      r(0, 0, 4, 2.95, '#8e1512')
      hole(0.56, 0, 2.88, 2.4)
      r(0.5, 0, 0.06, 2.46, '#d8a02c')
      r(3.44, 0, 0.06, 2.46, '#d8a02c')
      r(0.5, 2.4, 3.0, 0.06, '#d8a02c')
      for (let x = 0.62; x < 3.4; x += 0.28) {
        r(x, 2.52, 0.2, 0.3, '#d8a02c')
        r(x + 0.03, 2.55, 0.14, 0.24, '#8e1512')
        r(x + 0.085, 2.52, 0.03, 0.3, '#d8a02c')
      }
      for (const x of [0.12, 3.62]) {
        r(x, 0.45, 0.26, 1.85, '#1e1512')
        for (let y = 0.6; y < 2.15; y += 0.36) {
          r(x + 0.06, y + 0.12, 0.14, 0.03, '#e0b23a')
          r(x + 0.115, y, 0.03, 0.24, '#e0b23a')
          line(x + 0.06, y, x + 0.2, y + 0.08, 0.025, '#e0b23a')
        }
      }
      r(0, 2.95, 4, 0.45, grey(1), PAINT)
    },
    wood() {
      // dark planks, panes with a lattice, a sliding door
      wall()
      planks(0.16, 0, 3.68, 2.95, '#5a4030', 0.18)
      glass(0.3, 0.62, 1.7, 2.05)
      r(2.14, 0, 1.56, 2.72, '#7d5c3f')
      glass(2.22, 0.3, 0.66, 2.34)
      glass(2.96, 0.3, 0.66, 2.34)
      for (let x = 0.3; x < 2.0; x += 0.34) r(x - 0.012, 0.62, 0.024, 2.05, '#3f2c20')
      for (const y of [1.3, 1.98]) r(0.3, y, 1.7, 0.024, '#3f2c20')
      for (const x of [2.54, 3.28]) r(x, 0.3, 0.024, 2.34, '#4a3425')
      for (const y of [0.88, 1.46, 2.05]) r(2.22, y, 1.4, 0.024, '#4a3425')
      r(2.84, 1.05, 0.05, 0.3, '#2a1d14')
      portal()
    },
    grille() {
      // pawn shops: a counter behind brass bars
      wall()
      r(0.16, 0, 3.68, 2.95, '#c9ccca')
      planks(0.16, 0, 2.5, 0.92, '#7a5334', 0.3)
      hole(0.24, 1.0, 2.34, 1.8)
      for (let x = 0.3; x < 2.56; x += 0.15) r(x, 1.0, 0.024, 1.8, '#c9b26a')
      for (const y of [1.45, 2.2]) r(0.24, y, 2.34, 0.03, '#c9b26a')
      glass(2.8, 0.08, 0.96, 2.72)
      r(2.88, 0.95, 0.045, 0.6, '#e6e3d8')
      portal()
    },
    // ---- where nobody has put down what is behind it: shut
    rollGreen: () => (wall(), roller('#8fae9b'), portal()),
    rollRust() {
      wall()
      roller('#a39b8d')
      for (let i = 0; i < 16; i++) fade(0.16 + rnd() * 3.4, rnd() * 1.2, 0.08 + rnd() * 0.5, 0.4 + rnd() * 1.6, 0.22, '120,62,24')
      shade(1.0, 0.9, 1.1, 0.5, 0.06)
      portal()
    },
    rollSlit() {
      // (one can look in through a band of slots)
      wall()
      roller('#b3b6b2')
      for (let y = 1.35; y < 2.15; y += 0.105) for (let x = 0.32; x < 3.6; x += 0.3) r(x, y + 0.03, 0.22, 0.045, '#23282a')
      portal()
    },
    leaves() {
      // eight tall leaves of wood that fold away, from the days before shutters
      wall()
      for (let i = 0; i < 8; i++) {
        const x = 0.16 + i * 0.46
        r(x, 0, 0.46, 2.95, i % 2 ? '#7d583c' : '#87603f')
        shade(x, 0, 0.022, 2.95, 0.45)
        for (const [y, h] of [[0.14, 0.95], [1.22, 0.9], [2.25, 0.55]]) {
          r(x + 0.07, y, 0.32, h, '#6d4a31')
          shade(x + 0.07, y + h - 0.03, 0.32, 0.03, 0.35)
          shade(x + 0.07, y, 0.32, 0.02, -0.14)
        }
        slats(x + 0.09, 2.29, 0.28, 0.46, '#5b3d28', 0.075, 0.3)
      }
      r(0.16, 0, 3.68, 0.05, '#4a3323')
      r(1.92, 1.12, 0.16, 0.06, '#a9a18c')
      portal()
    },
    slideDoor() {
      // four sliding doors with the curtains drawn
      wall()
      r(0.16, 0, 3.68, 2.95, '#cfd2cf')
      for (let i = 0; i < 4; i++) {
        const x = 0.22 + i * 0.91
        pane(x, 0.12, 0.85, 2.36, '#93a4aa', '#4a565b')
        const c = any(['#d8cdb4', '#b9c4bd', '#c9b49a', '#dcd6c8'])
        r(x, 0.12, 0.85, 2.36, c, null)
        for (let q = 0; q < 0.82; q += 0.085) shade(x + q, 0.12, 0.035, 2.36, 0.16)
        shade(x, 0.12, 0.85, 2.36, 0.24)
        pane(x, 2.55, 0.85, 0.34)
      }
      for (const x of [1.0, 2.82]) r(x, 1.1, 0.04, 0.3, '#8f9494')
      portal()
    },
    // ---- the board over a shop as one sees it from so far that nobody could read it: red is where its letters are, green how
    // light the board is, blue where the small line is. Three to a layer
    plate() {
      const B = 3.4 / 3,
        LIT = '#00b'
      // (what might be Thai letters: posts, loops, and something over every third of them)
      const word = (x, y, w, h, c) => {
        const step = h * 0.52,
          t = h * 0.13
        for (let q = x; q < x + w - step * 0.7; q += step * (rnd() < 0.12 ? 1.9 : 1)) {
          const k = rnd(),
            b = step * 0.72
          r(q, y, t, h, c, LIT)
          if (k < 0.75) r(q + b - t, y, t, h * (k < 0.3 ? 0.7 : 1), c, LIT)
          if (k < 0.45) r(q, y + h - t, b, t, c, LIT)
          else if (k < 0.8) r(q, y, b, t, c, LIT)
          else r(q, y + h * 0.45, b * 0.8, t, c, LIT)
          if (rnd() < 0.36) r(q + b * 0.2, y + h * 1.14, b * 0.8, t, c, LIT)
        }
      }
      for (let k = 0; k < 3; k++) {
        const y = k * B
        r(0, y, 4, B, '#00f000', LIT)
        fade(0, y, 4, B, 0.12)
        for (const q of [[0, y, 4, 0.035], [0, y + B - 0.035, 4, 0.035]]) r(...q, '#00a800', LIT)
      }
      word(0.45, 0.36, 3.1, 0.44, '#ff0000')
      word(0.45, B + 0.46, 3.1, 0.4, '#ff0000')
      word(0.8, B + 0.14, 2.4, 0.17, '#0000ff')
      round(0.55, 2 * B + B / 2, 0.36, 0.36, '#ff0000', LIT)
      word(1.12, 2 * B + 0.44, 2.6, 0.4, '#ff0000')
      word(1.2, 2 * B + 0.14, 2.2, 0.16, '#0000ff')
    },
    // cloth and plastic for the awnings, in whatever colour the shop has: plain, broad stripes, narrow ones
    cloth() {
      const B = 3.4 / 3
      for (let k = 0; k < 3; k++) {
        const y = k * B,
          n = [0, 8, 16][k]
        r(0, y, 4, B, grey(1), PAINT)
        for (let i = 0; i < n; i += 2) r((i * 4) / n, y, 4 / n + 0.005, B, '#e9e6dc')
        for (let i = 0; i < 9; i++) fade(rnd() * 4, y, 0.1 + rnd() * 0.5, B * (0.5 + rnd() * 0.5), 0.13)
        for (let x = 0; x < 4; x += 1) shade(x, y + B * 0.25, 0.03, B * 0.75, 0.16)
        shade(0, y, 4, B * 0.25, 0.16)
        shade(0, y + B * 0.24, 4, 0.03, 0.35)
      }
    },
    // ---- the rooms
    wNoodle() {
      r(0, 0, 4, 3.4, '#efe7d3')
      tiles(0, 0, 4, 2.0, '#d5dfd4')
      r(0, 1.96, 4, 0.05, '#7f9a84')
      r(1.95, 2.08, 1.85, 0.85, '#a81c17')
      r(2.0, 2.12, 1.75, 0.62, '#fff3d0')
      for (let i = 0; i < 4; i++) {
        round(2.22 + i * 0.44, 2.46, 0.17, 0.13, '#e9e6dc')
        round(2.22 + i * 0.44, 2.47, 0.135, 0.09, any(['#c98a45', '#a8582a', '#e0b45a']))
        round(2.18 + i * 0.44, 2.49, 0.05, 0.03, '#4f8a3a')
        round(2.28 + i * 0.44, 2.47, 0.045, 0.03, '#a3341c')
        r(2.1 + i * 0.44, 2.2, 0.26, 0.04, '#8a3a2a')
      }
      clock(1.5, 2.6)
      r(0.4, 2.1, 0.5, 0.68, '#f7f5ee')
      r(0.4, 2.6, 0.5, 0.18, '#c2261e')
      for (let i = 0; i < 12; i++) r(0.44 + (i % 4) * 0.115, 2.16 + Math.floor(i / 4) * 0.14, 0.08, 0.09, '#8f979a')
      // the stove with its pots, noodles and greens behind glass
      r(0.2, 0, 1.55, 0.7, '#aab3b6')
      for (const x of [0.2, 0.72, 1.24]) shade(x, 0, 0.02, 0.7, 0.3)
      r(0.2, 0.02, 1.55, 0.1, '#5f6669')
      r(0.2, 0.68, 1.55, 0.06, '#e6ecec')
      r(0.2, 0.74, 1.1, 0.54, '#5f5a4c')
      for (let i = 0; i < 6; i++) round(0.32 + i * 0.17, 0.82, 0.08, 0.06, any(['#f3e6b0', '#f7f2e2', '#e9d48a']))
      for (let i = 0; i < 4; i++) r(0.34 + i * 0.11, 0.98, 0.065, 0.24, any(['#a3341c', '#8a2a16', '#c2582a']))
      for (let i = 0; i < 6; i++) round(0.86 + rnd() * 0.36, 0.95 + rnd() * 0.12, 0.08, 0.06, any(['#4f8a3a', '#6fa84a']))
      for (const x of [0.2, 0.74, 1.28]) r(x, 0.74, 0.025, 0.54, '#e9eeee')
      r(0.2, 1.25, 1.1, 0.05, '#e9eeee')
      for (const [x, h] of [[1.34, 0.3], [1.55, 0.22]]) {
        r(x, 0.74, 0.2, h, '#c5cdd0')
        shade(x + 0.02, 0.74, 0.04, h, -0.3)
        r(x - 0.01, 0.74 + h, 0.22, 0.03, '#e6ecec')
      }
    },
    wCurry() {
      r(0, 0, 4, 3.4, '#f3ead2')
      tiles(0, 0, 4, 1.7, '#dfe4da', 0.2)
      for (let i = 0; i < 10; i++) {
        const x = 0.3 + (i % 5) * 0.5,
          y = i < 5 ? 2.4 : 1.86
        r(x, y, 0.4, 0.44, any(['#ffd6d6', '#fff3a8', '#d6f0d0', '#d0e4f7', '#ffffff']))
        lines(x + 0.05, y + 0.35, 0.3, 4, any(['#3a3a3a', '#a81c17', '#1d3f7a']), 0.09)
      }
      // a fridge full of bottles
      r(3.0, 0, 0.88, 2.1, '#c22a22')
      r(3.0, 1.86, 0.88, 0.24, '#f7f7f3')
      r(3.07, 0.2, 0.74, 1.6, '#1d282c')
      for (let k = 0; k < 4; k++) {
        r(3.07, 0.22 + k * 0.4, 0.74, 0.025, '#8f9a9d')
        for (let q = 0; q < 7; q++) r(3.1 + q * 0.1, 0.25 + k * 0.4, 0.07, 0.27, any(['#e8842a', '#2f7f3a', '#1f1512', '#dfe8ea', '#c2261e', '#f2d27a']))
      }
      // trays of curry under glass
      r(0.2, 0, 2.05, 0.74, '#ebe6d8')
      r(0.2, 0.5, 2.05, 0.1, '#c2261e')
      r(0.2, 0.74, 2.05, 0.05, '#c9d0d2')
      for (let i = 0; i < 7; i++) {
        r(0.23 + i * 0.288, 0.79, 0.27, 0.2, '#cfd6d8')
        r(0.25 + i * 0.288, 0.81, 0.23, 0.15, ['#b5521e', '#6b8a2f', '#d9a02c', '#7a3a1c', '#c23a22', '#e9d9a0', '#8a5a2a'][i])
        for (let k = 0; k < 4; k++) round(0.29 + i * 0.288 + rnd() * 0.15, 0.85 + rnd() * 0.08, 0.03, 0.025, any(['#f3e6b0', '#4f8a3a', '#8a2a16', '#e0b45a']))
      }
      r(0.2, 1.0, 2.05, 0.2, '#9fb3b3')
      r(0.2, 1.16, 2.05, 0.04, '#eef2f2')
    },
    wDuck() {
      r(0, 0, 4, 3.4, '#f0e6cc')
      tiles(0, 0, 4, 2.0, '#e6e9e2')
      r(2.0, 2.1, 1.8, 0.8, '#c2261e')
      for (let i = 0; i < 3; i++) {
        r(2.06 + i * 0.58, 2.16, 0.52, 0.52, '#fff3d0')
        round(2.32 + i * 0.58, 2.42, 0.19, 0.13, '#f4f1e8')
        round(2.32 + i * 0.58, 2.44, 0.14, 0.08, any(['#e9d9b0', '#b5521e', '#a3341c']))
        r(2.14 + i * 0.58, 2.2, 0.36, 0.04, '#8a3a2a')
      }
      clock(1.4, 2.55)
      // birds on hooks behind glass, under a warm lamp
      r(0.2, 0, 1.75, 0.82, '#c5ccce')
      r(0.2, 0.42, 1.75, 0.14, '#c2261e')
      r(0.2, 0.82, 1.75, 0.93, '#5a3a20', SHINY)
      r(0.2, 1.62, 1.75, 0.05, '#ffe2a0', LAMP)
      r(0.2, 1.52, 1.75, 0.025, '#b9c0c2')
      for (let i = 0; i < 6; i++) {
        const x = 0.36 + i * 0.27,
          c = i > 3 ? '#dfb055' : any(['#8a3414', '#9a4018'])
        line(x, 1.53, x, 1.4, 0.03, c)
        round(x, 1.18, 0.1, 0.22, c)
        round(x - 0.03, 1.22, 0.03, 0.13, i > 3 ? '#f3d58a' : '#c9702a')
      }
      for (const x of [0.2, 1.06, 1.92]) r(x, 0.82, 0.03, 0.93, '#e3e8e8')
      r(0.2, 1.71, 1.75, 0.05, '#e3e8e8')
    },
    wFried() {
      r(0, 0, 4, 3.4, '#fbe7b8')
      tiles(0, 0, 4, 1.6, '#f3efe4', 0.2)
      r(0.2, 1.75, 2.5, 0.42, '#b5bdc0')
      shade(0.2, 1.75, 2.5, 0.06, 0.4)
      r(0, 2.35, 4, 0.7, '#d2451e', SHINY)
      for (let i = 0; i < 4; i++) {
        const x = 0.5 + i
        round(x, 2.7, 0.34, 0.27, '#fff3d0')
        for (let k = 0; k < 5; k++) round(x - 0.17 + rnd() * 0.34, 2.62 + rnd() * 0.18, 0.1, 0.07, any(['#c77a2a', '#d9953a', '#a85f1e']))
      }
      // golden pieces on trays, a lamp keeps them warm
      r(0.2, 0, 2.35, 0.72, '#e8611e')
      for (let x = 0.2; x < 2.5; x += 0.47) r(x, 0, 0.235, 0.72, '#fbf4e4')
      r(0.2, 0.7, 2.35, 0.05, '#dfe5e6')
      r(0.2, 0.75, 2.35, 0.32, '#6b4422')
      for (let i = 0; i < 60; i++) round(0.27 + rnd() * 2.2, 0.79 + rnd() * 0.2, 0.05 + rnd() * 0.05, 0.035 + rnd() * 0.03, any(['#c77a2a', '#dd9a3e', '#a85f1e', '#e8b25a']))
      r(0.2, 1.08, 2.35, 0.06, '#ffe2a0', LAMP)
    },
    wDim() {
      r(0, 0, 4, 3.4, '#f3e3bd')
      planks(0, 0, 4, 1.05, '#7f3a22', 0.4)
      r(2.15, 1.25, 1.65, 1.5, '#a3241c')
      for (let i = 0; i < 4; i++) for (let k = 0; k < 3; k++) {
        r(2.23 + i * 0.39, 1.33 + k * 0.46, 0.33, 0.4, '#f6e6c0')
        r(2.23 + i * 0.39 + 0.15, 1.33 + k * 0.46, 0.03, 0.4, '#a3241c')
        r(2.23 + i * 0.39, 1.33 + k * 0.46 + 0.185, 0.33, 0.03, '#a3241c')
      }
      lantern(0.6, 2.55, 0.26)
      lantern(1.5, 2.55, 0.26)
      // towers of bamboo steamers on the stove
      r(0.2, 0, 1.62, 0.64, '#b0b8ba')
      r(0.2, 0.62, 1.62, 0.06, '#e3e8e8')
      for (let k = 0; k < 4; k++) {
        const x = 0.23 + k * 0.4,
          n = 4 + (k % 2)
        for (let j = 0; j < n; j++) {
          r(x, 0.69 + j * 0.19, 0.36, 0.17, any(['#cda063', '#dcb57a', '#c4935a']))
          r(x, 0.69 + j * 0.19, 0.36, 0.035, '#9a6f3c')
          shade(x + 0.29, 0.69 + j * 0.19, 0.07, 0.17, 0.18)
        }
        round(x + 0.18, 0.7 + n * 0.19, 0.17, 0.05, '#e6c990')
      }
    },
    wChina() {
      r(0, 0, 4, 3.4, '#a3211a')
      for (let y = 1.2; y < 3.2; y += 0.5) for (let x = (y * 10) % 10 > 4 ? 0.25 : 0; x < 4; x += 0.5) arc(x, y, 0.15, 0.15, 0, 2 * PI, 0.018, 'rgba(224,170,60,0.45)', 10)
      planks(0, 0, 4, 1.05, '#3a1a12', 0.4)
      r(0, 1.03, 4, 0.05, '#d8a02c')
      round(2.85, 2.05, 0.62, 0.62, '#d8a02c')
      round(2.85, 2.05, 0.54, 0.54, '#7c130f')
      for (const q of [0.4, 0.22]) arc(2.85, 2.05, q, q, 0, 2 * PI, 0.04, '#e0b23a')
      for (let i = 0; i < 8; i++) line(2.85 + 0.22 * cos((i * PI) / 4), 2.05 + 0.22 * sin((i * PI) / 4), 2.85 + 0.4 * cos((i * PI) / 4), 2.05 + 0.4 * sin((i * PI) / 4), 0.035, '#e0b23a')
      lantern(0.6, 2.5, 0.28)
      lantern(1.6, 2.5, 0.28)
      // a tank with live fish
      r(0.2, 0, 1.52, 0.56, '#2a1c16')
      r(0.2, 0.56, 1.52, 0.8, '#2b8a9c', '#007')
      fade(0.2, 0.9, 1.52, 0.46, 0.3, '190,240,245')
      for (let i = 0; i < 8; i++) {
        const x = 0.36 + rnd() * 1.15,
          y = 0.66 + rnd() * 0.55,
          c = any(['#e0a43a', '#c9d6da', '#8f9aa0', '#d2612a'])
        round(x, y, 0.1, 0.045, c)
        shape([[x + 0.08, y], [x + 0.16, y + 0.05], [x + 0.16, y - 0.05]], c)
      }
      for (let i = 0; i < 14; i++) round(0.3 + rnd() * 1.3, 0.65 + rnd() * 0.6, 0.014, 0.014, '#dff6f8')
      r(0.2, 1.36, 1.52, 0.14, '#2a1c16')
      for (const x of [0.2, 1.69]) r(x, 0.56, 0.03, 0.8, '#9fb0b3')
    },
    wGrill() {
      r(0, 0, 4, 3.4, '#8f5a40')
      for (let k = 0; k < 24; k++) {
        const y = k * 0.145
        shade(0, y, 4, 0.018, -0.18)
        for (let x = k % 2 ? 0.17 : 0; x < 4; x += 0.34) {
          shade(x, y, 0.016, 0.145, -0.16)
          if (rnd() < 0.35) shade(x, y, 0.34, 0.14, rnd() * 0.2)
        }
      }
      r(0.4, 1.85, 1.5, 0.95, '#5a3a22')
      r(0.45, 1.9, 1.4, 0.85, '#1f2422')
      lines(0.55, 2.62, 1.1, 7, '#e8e4d8', 0.1)
      // pictures of meat on plates
      for (let i = 0; i < 3; i++) {
        r(2.15 + i * 0.58, 1.95, 0.52, 0.6, '#1f1a18')
        round(2.41 + i * 0.58, 2.26, 0.2, 0.16, '#f1eee6')
        for (let k = 0; k < 4; k++) round(2.31 + i * 0.58 + k * 0.066, 2.26, 0.05, 0.09, any(['#b3402f', '#c9604a', '#8a2a1c']))
      }
      // sauces, greens, trays
      planks(0.2, 0, 1.45, 0.86, '#6b4a33', 0.24)
      r(0.2, 0.84, 1.45, 0.05, '#c9cfd0')
      for (let i = 0; i < 6; i++) {
        round(0.33 + i * 0.24, 0.98, 0.1, 0.085, '#e6e3da')
        round(0.33 + i * 0.24, 0.99, 0.075, 0.055, any(['#b3261e', '#6fa03c', '#d9a02c', '#e9e0c0', '#8a4a22']))
      }
    },
    wAsia() {
      planks(0, 0, 4, 3.4, '#c4a273', 0.14, 0.16)
      r(0, 2.62, 4, 0.12, '#46301f')
      for (let i = 0; i < 4; i++) {
        const x = 0.08 + i
        r(x, 1.3, 0.84, 1.26, '#4a3323')
        for (let a = 0; a < 3; a++) for (let b = 0; b < 4; b++) r(x + 0.04 + a * 0.26, 1.34 + b * 0.3, 0.24, 0.28, '#f1e8d2', '#003')
      }
      for (let i = 0; i < 5; i++) lantern(0.45 + i * 0.78, 2.98, 0.16, i % 2 ? '#f1e4cc' : '#c2261e')
      for (let i = 0; i < 6; i++) {
        r(0.6 + i * 0.52, 1.5, 0.12, 0.7, '#f7f3e6')
        for (let k = 0; k < 4; k++) r(0.63 + i * 0.52, 1.58 + k * 0.15, 0.06, 0.09, i % 2 ? '#1e1c1b' : '#a81c17')
      }
      planks(0.3, 0, 2.85, 1.08, '#82593a', 0.12, 0.26)
      r(0.3, 1.06, 2.85, 0.09, '#dcbd8e')
    },
    wWest() {
      r(0, 0, 4, 3.4, '#2f2a27')
      tiles(0, 1.25, 4, 0.72, '#ece9e2', 0.2, 0.16)
      for (let i = 0; i < 3; i++) {
        const x = 0.25 + i * 1.22
        r(x, 2.06, 1.1, 0.74, '#fff3d8', '#00c')
        r(x, 2.62, 1.1, 0.18, any(['#c2261e', '#d8781e', '#2f4a34']), '#00a')
        // (a bun, a slice of pizza, a steak)
        if (i % 3 === 0) {
          round(x + 0.3, 2.4, 0.2, 0.1, '#d9953a', '#00a')
          r(x + 0.1, 2.29, 0.4, 0.05, '#4f8a3a', '#00a')
          r(x + 0.1, 2.23, 0.4, 0.06, '#7a3a1c', '#00a')
          r(x + 0.12, 2.17, 0.36, 0.06, '#d9953a', '#00a')
        } else if (i % 3 === 1) shape([[x + 0.12, 2.5], [x + 0.5, 2.5], [x + 0.3, 2.14]], '#e0a43a', '#00a')
        else round(x + 0.3, 2.32, 0.21, 0.13, '#8a4422', '#00a')
        lines(x + 0.6, 2.5, 0.42, 4, '#5a4a3a', 0.095)
      }
      r(0.88, 0, 3.0, 1.16, '#c2261e')
      r(0.88, 0.42, 3.0, 0.16, '#f5efe2')
      r(0.88, 1.14, 3.0, 0.11, '#dcd6cb')
      r(2.9, 1.1, 0.34, 0.14, '#1f2224')
    },
    wCake() {
      r(0, 0, 4, 3.4, '#f1e4cc')
      planks(0, 1.4, 4, 1.35, '#d9bf96', 0.5, 0.1)
      for (let k = 0; k < 3; k++) {
        const y = 1.45 + k * 0.45
        r(0.1, y, 3.8, 0.05, '#a87a4a')
        for (let x = 0.2; x < 3.75; x += 0.24 + rnd() * 0.08) {
          const c = any(['#c98a45', '#d9a35e', '#b5722f', '#e6bd80'])
          if (rnd() < 0.3) round(x + 0.09, y + 0.15, 0.07, 0.12, c)
          else round(x + 0.09, y + 0.115, 0.12, 0.07, c)
          round(x + 0.07, y + 0.15, 0.05, 0.025, '#f0cf9a')
        }
      }
      // cakes behind glass
      r(0.28, 0, 2.46, 0.5, '#f7f3ea')
      r(0.28, 0.16, 2.46, 0.03, '#d8a07a')
      r(0.28, 0.5, 2.46, 0.8, '#e6ece8', SHINY)
      for (const y of [0.55, 0.92]) {
        r(0.28, y - 0.03, 2.46, 0.03, '#b9c4c4')
        for (let x = 0.36; x < 2.55; x += 0.29) {
          const c = any(['#f3c4d0', '#7a4a2c', '#fff6ea', '#c2451e', '#9fc98a', '#f2d98a', '#5a3322'])
          r(x, y, 0.21, 0.14, c)
          r(x, y + 0.055, 0.21, 0.025, 'rgba(255,250,240,0.8)')
          r(x, y + 0.14, 0.21, 0.03, '#fff8ee')
          round(x + 0.1, y + 0.2, 0.04, 0.04, any(['#c2261e', '#5a2a4a', '#e8842a']))
        }
      }
      r(0.28, 1.28, 2.46, 0.07, '#cfd6d6')
    },
    wTea() {
      r(0, 0, 4, 3.4, '#dcefe8')
      tiles(0, 1.1, 4, 0.85, '#f4f6f2', 0.14, 0.12)
      for (let i = 0; i < 3; i++) {
        const x = 0.2 + i * 1.23
        r(x, 2.02, 1.14, 0.82, '#fffbee', '#00c')
        for (let k = 0; k < 4; k++) {
          cupOf(x + 0.16 + k * 0.27, 2.36, 0.3, any(['#c98a45', '#e9a9b8', '#8fbf7a', '#e8842a', '#7a4a2c', '#f2cf6a', '#8a6fb0']))
          r(x + 0.07 + k * 0.27, 2.22, 0.18, 0.035, '#8a8378')
        }
        r(x + 0.1, 2.1, 0.9, 0.05, '#d2451e')
      }
      r(0.1, 1.38, 3.8, 0.04, '#a87a4a')
      for (let x = 0.2; x < 3.8; x += 0.16) {
        const h = 0.2 + rnd() * 0.12,
          c = any(['#c2261e', '#8a4a22', '#e8a02c', '#4f8a3a', '#e9b9c4', '#f7f4ea'])
        r(x, 1.42, 0.1, h, c)
        r(x + 0.03, 1.42 + h, 0.04, 0.07, '#e9e6dc')
      }
      r(0, 0, 4, 0.98, '#f7f5ee')
      for (let i = 0; i < 8; i++) round(0.25 + i * 0.5, 0.42, 0.27, 0.18, '#3aa89a')
      r(0, 0, 4, 0.42, '#3aa89a')
      r(0, 0.94, 4, 0.06, '#e6e2d6')
      for (let i = 0; i < 5; i++) for (let k = 0; k < 2; k++) shape([[0.4 + i * 0.13 + k * 2.2, 1.0], [0.48 + i * 0.13 + k * 2.2, 1.0], [0.5 + i * 0.13 + k * 2.2, 1.1], [0.38 + i * 0.13 + k * 2.2, 1.1]], '#ffffff')
    },
    wBar() {
      r(0, 0, 4, 3.4, '#1c1622')
      for (let i = 0; i < 4; i++) {
        r(0.12 + i * 0.97, 1.3, 0.86, 1.4, i % 2 ? '#6b2f7a' : '#a3541c', '#007')
        fade(0.12 + i * 0.97, 1.3, 0.86, 1.4, 0.5)
      }
      for (const y of [1.36, 1.82, 2.26]) {
        r(0.1, y - 0.04, 3.8, 0.04, '#e9c07a', '#008')
        for (let x = 0.18; x < 3.82; x += 0.115) {
          const h = 0.2 + rnd() * 0.12
          r(x, y, 0.07, h, any(['#2a1a10', '#4a7a3a', '#8a4a1c', '#dfe6e2', '#3a2a5a', '#b3261e']))
          r(x + 0.02, y + h, 0.03, 0.09, '#d9cfae')
        }
      }
      planks(0, 0, 4, 1.12, '#3f281a', 0.3)
      r(0, 1.12, 4, 0.08, '#7a5232')
      r(0, 0.96, 4, 0.05, '#ff8a3a', LAMP)
    },
    wLobby() {
      planks(0, 0, 4, 3.4, '#8f6845', 0.5, 0.3)
      r(0, 2.78, 4, 0.05, '#c9a24a')
      r(0.35, 1.45, 1.35, 1.0, '#c9a24a')
      r(0.4, 1.5, 1.25, 0.9, '#9fc6dc')
      r(0.4, 1.5, 1.25, 0.34, '#3f8fa8')
      shape([[0.4, 1.84], [0.85, 2.18], [1.2, 1.84]], '#4f7a4a')
      shape([[1.0, 1.84], [1.4, 2.06], [1.65, 1.84]], '#3f6a44')
      r(0.4, 1.5, 1.25, 0.08, '#e9d9a8')
      for (let i = 0; i < 4; i++) clock(2.05 + i * 0.46, 2.52, 0.16)
      r(2.0, 1.42, 1.65, 0.76, '#5a3a22')
      for (let i = 0; i < 8; i++) for (let k = 0; k < 3; k++) {
        r(2.04 + i * 0.2, 1.46 + k * 0.24, 0.17, 0.2, '#2f1e12')
        if (rnd() < 0.7) r(2.09 + i * 0.2, 1.49 + k * 0.24, 0.05, 0.1, '#d8b45a')
      }
      r(0.88, 0, 2.45, 1.12, '#cbbda2')
      for (let i = 0; i < 7; i++) line(0.95 + rnd() * 2.1, rnd() * 0.8, 1.2 + rnd() * 2.1, 0.2 + rnd() * 0.8, 0.012, 'rgba(110,90,70,0.4)', null)
      r(0.88, 0.62, 2.45, 0.05, '#c9a24a')
      r(0.88, 1.1, 2.45, 0.1, '#3a2a20')
    },
    wHall() {
      r(0, 0, 4, 3.4, '#e6dfcd')
      r(0, 0, 4, 0.9, '#b9c4b4')
      // stairs to the rooms, letter boxes, a notice board
      for (let i = 0; i < 9; i++) {
        r(2.1 + i * 0.21, 0, 0.22, 0.2 + i * 0.27, '#c5bfb0')
        shade(2.1 + i * 0.21, 0.2 + i * 0.27 - 0.03, 0.22, 0.03, -0.3)
        shade(2.1 + i * 0.21, 0, 0.015, 0.2 + i * 0.27, 0.3)
        line(2.2 + i * 0.21, 0.2 + i * 0.27, 2.2 + i * 0.21, 0.95 + i * 0.27, 0.02, '#5a4a3a')
      }
      line(2.1, 0.92, 4, 3.36, 0.06, '#7a5334')
      r(0.35, 1.25, 1.35, 0.85, '#8f999c')
      for (let i = 0; i < 6; i++) for (let k = 0; k < 4; k++) {
        r(0.38 + i * 0.22, 1.28 + k * 0.205, 0.2, 0.185, '#b5bec0')
        r(0.42 + i * 0.22, 1.4 + k * 0.205, 0.12, 0.025, '#2f3638')
      }
      r(0.5, 2.3, 1.0, 0.6, '#8a6240')
      r(0.54, 2.34, 0.92, 0.52, '#4f7a5a')
      for (let i = 0; i < 4; i++) r(0.6 + i * 0.21, 2.42 + rnd() * 0.1, 0.16, 0.26, any(['#ffffff', '#fff3a8', '#d0e4f7']))
    },
    wPills() {
      r(0, 0, 4, 3.4, '#f7f9f8')
      const tones = ['#ffffff', '#e3edf4', '#7fb7e0', '#5fae8a', '#e88a8a', '#f2d27a', '#c9d6dd', '#3f7fb0', '#f3f0e6', '#a8d8c4']
      for (let k = 0; k < 7; k++) {
        const y = 0.12 + k * 0.345
        r(0, y - 0.04, 4, 0.04, '#cfd8d6')
        for (let x = 0.03; x < 3.94; ) {
          const w = 0.07 + rnd() * 0.1,
            h = 0.12 + rnd() * 0.15,
            c = any(tones)
          r(x, y, w, h, c)
          r(x, y + h * 0.35, w, h * 0.22, any(['#1d56a5', '#c2261e', '#14805a', '#e8842a', '#8f9aa0']))
          x += w + 0.014
        }
      }
      for (let x = 0; x < 4; x += 1) r(x - 0.02, 0, 0.04, 2.52, '#e3e9e7')
      r(0, 2.54, 4, 0.36, '#14805a', '#00a')
      for (let i = 0; i < 4; i++) {
        r(0.42 + i, 2.67, 0.22, 0.08, '#ffffff', '#00c')
        r(0.49 + i, 2.6, 0.08, 0.22, '#ffffff', '#00c')
      }
    },
    wClinic() {
      r(0, 0, 4, 3.4, '#f2f5f4')
      r(0, 1.22, 4, 0.12, '#7fc4b4')
      for (const [x, c, d] of [[0.35, '#d7e8f4', '#3f7fb0'], [1.25, '#fbe6ea', '#c06a86'], [2.1, '#fff6dc', '#d8902c']]) {
        r(x, 1.55, 0.68, 0.95, c)
        r(x, 2.34, 0.68, 0.16, d)
        round(x + 0.24, 1.98, 0.14, 0.2, any(['#f0cdb0', '#ffffff', '#e8b8a0']))
        lines(x + 0.42, 2.2, 0.2, 5, '#7a8488', 0.09)
      }
      r(2.95, 0, 0.92, 2.25, '#d8c49a')
      r(3.02, 0, 0.78, 2.18, '#cbb485')
      r(3.1, 1.35, 0.3, 0.6, '#b9d0d4')
      r(3.68, 0.98, 0.05, 0.14, '#8f9494')
      r(2.95, 2.38, 0.92, 0.26, '#2f8fa0', '#00b')
      clock(2.5, 2.7, 0.17)
      r(0.58, 0, 1.86, 1.05, '#ffffff')
      r(0.58, 0.5, 1.86, 0.12, '#1f7fb5')
      r(0.58, 1.04, 1.86, 0.11, '#c9d6d6')
      r(1.4, 0.7, 0.24, 0.08, '#d2261e')
      r(1.48, 0.62, 0.08, 0.24, '#d2261e')
    },
    wHerb() {
      r(0, 0, 4, 3.4, '#6b4022')
      for (let k = 0; k < 7; k++) for (let i = 0; i < 12; i++) {
        const x = 0.02 + i * 0.332,
          y = 0.04 + k * 0.302
        r(x, y, 0.3, 0.27, i % 3 ? '#8a5a30' : '#7f5229')
        shade(x, y, 0.3, 0.025, 0.35)
        round(x + 0.15, y + 0.12, 0.03, 0.03, '#d8b45a')
        r(x + 0.09, y + 0.18, 0.12, 0.05, '#efe3c0')
      }
      r(0, 2.16, 4, 0.05, '#4a2a16')
      for (let x = 0.08; x < 3.8; x += 0.29) {
        r(x, 2.22, 0.23, 0.42, '#c9d3cb')
        r(x + 0.02, 2.24, 0.19, 0.18 + rnd() * 0.16, any(['#a8763a', '#c9a25a', '#6b4a2a', '#d8cfa0', '#8a3a22', '#e6d9b0']))
        r(x - 0.01, 2.64, 0.25, 0.07, '#a81c17')
      }
      r(1.15, 2.8, 1.7, 0.5, '#1e1a18')
      for (let i = 0; i < 4; i++) {
        const x = 1.32 + i * 0.4
        r(x, 3.03, 0.26, 0.035, '#e0b23a')
        r(x + 0.11, 2.88, 0.035, 0.34, '#e0b23a')
        line(x, 2.9, x + 0.12, 3.02, 0.03, '#e0b23a')
        line(x + 0.26, 2.9, x + 0.14, 3.02, 0.03, '#e0b23a')
      }
    },
    wSpecs() {
      r(0, 0, 4, 3.4, '#f4f5f3')
      for (let k = 0; k < 6; k++) {
        const y = 0.16 + k * 0.42
        r(0, y - 0.03, 4, 0.03, '#b9c2c4')
        r(0, y + 0.345, 4, 0.03, '#ffffff', '#00c')
        for (let x = 0.12; x < 3.9; x += 0.3) {
          const c = any(['#1f1f1f', '#6b3f22', '#8a1f1c', '#2f4f7a', '#c9a24a', '#3a3f44'])
          for (const q of [0, 0.115]) {
            round(x + q, y + 0.13, 0.055, 0.045, c)
            round(x + q, y + 0.13, 0.036, 0.028, '#a9bac0')
          }
          line(x - 0.05, y + 0.14, x - 0.075, y + 0.08, 0.015, c)
          line(x + 0.165, y + 0.14, x + 0.19, y + 0.08, 0.015, c)
        }
      }
      r(0, 2.74, 4, 0.34, '#1d56a5', '#00a')
      for (const x of [0, 1.33, 2.66]) r(x, 0, 0.05, 2.74, '#dfe4e4')
    },
    wHair() {
      r(0, 0, 4, 3.4, '#efe2d6')
      r(0, 0, 4, 0.84, '#d4beac')
      for (let i = 0; i < 3; i++) {
        const x = 0.25 + i * 1.28
        r(x - 0.05, 0.98, 1.0, 1.52, i % 2 ? '#2a2d30' : '#c9a24a')
        const f = ['#c4d3d8', '#8ea1a9']
        r(x, 1.03, 0.9, 1.42, f[1])
        fade(x, 1.03, 0.9, 1.42, 0.55, '205,220,226')
        // (in the mirror: the lamps and the window behind you)
        r(x + 0.5, 1.5, 0.3, 0.6, 'rgba(255,255,255,0.35)', null)
        for (let k = 0; k < 4; k++) for (const q of [-0.025, 0.9]) round(x + q, 1.2 + k * 0.36, 0.045, 0.045, '#fff3d0', LAMP)
        r(x - 0.05, 0.84, 1.0, 0.06, '#f7f4ee')
        for (let k = 0; k < 7; k++) r(x + k * 0.13, 0.9, 0.07, 0.1 + rnd() * 0.16, any(['#d95a8a', '#1f1f1f', '#f7f7f3', '#6b2f5e', '#c9a24a', '#3aa89a']))
      }
      for (let i = 0; i < 6; i++) {
        r(0.2 + i * 0.64, 2.66, 0.46, 0.56, '#3a3330')
        round(0.43 + i * 0.64, 2.9, 0.12, 0.16, '#e8c2a4')
        shape([[0.29 + i * 0.64, 2.8], [0.31 + i * 0.64, 3.1], [0.43 + i * 0.64, 3.17], [0.56 + i * 0.64, 3.08], [0.55 + i * 0.64, 2.82], [0.5 + i * 0.64, 2.98], [0.36 + i * 0.64, 3.0]], any(['#2a1a12', '#7a3f1e', '#b5762f', '#1a1414']))
      }
    },
    wMass() {
      r(0, 0, 4, 3.4, '#b07a48')
      for (let x = 0; x < 4; x += 0.17) {
        shade(x, 0, 0.05, 3.4, 0.2)
        shade(x + 0.08, 0, 0.04, 3.4, -0.14)
      }
      planks(0, 0, 4, 0.95, '#6b3f24', 0.4)
      r(0, 0.95, 4, 0.07, '#d8a83a')
      r(0, 2.7, 4, 0.16, '#7c2a2f')
      r(0, 2.68, 4, 0.03, '#d8a83a')
      for (const x of [0.45, 2.45]) {
        r(x, 1.35, 1.1, 0.95, '#4a2616')
        r(x + 0.05, 1.4, 1.0, 0.85, '#d8b45a')
        r(x + 0.1, 1.45, 0.9, 0.75, '#6b2f2a')
        for (let i = -2; i <= 2; i++) shape([[x + 0.55, 1.55], [x + 0.55 + i * 0.13 - 0.06, 1.78], [x + 0.55 + i * 0.16, 2.02 - Math.abs(i) * 0.09], [x + 0.55 + i * 0.13 + 0.06, 1.78]], '#e6c36a')
      }
      for (const x of [0.2, 2.0, 3.8]) {
        round(x, 1.75, 0.1, 0.17, '#ffdf9a', LAMP)
        r(x - 0.04, 1.54, 0.08, 0.05, '#4a2616')
      }
      for (let i = 0; i < 5; i++) round(1.68 + (i % 3) * 0.17 + (i > 2 ? 0.08 : 0), 1.1 + (i > 2 ? 0.14 : 0), 0.08, 0.07, '#f4efe4')
    },
    wWash() {
      r(0, 0, 4, 3.4, '#e8f1f5')
      for (let k = 0; k < 2; k++) for (let i = 0; i < 5; i++) {
        const x = 0.02 + i * 0.8,
          y = 0.02 + k * 1.0
        r(x, y, 0.76, 0.96, '#f8fafb')
        shade(x, y, 0.76, 0.02, 0.3)
        shade(x + 0.74, y, 0.02, 0.96, 0.2)
        r(x + 0.04, y + 0.76, 0.68, 0.15, k ? '#ffb52a' : '#c5d0d5')
        r(x + 0.42, y + 0.79, 0.24, 0.09, '#12263a')
        r(x + 0.46, y + 0.81, 0.1, 0.05, '#5fe0b0', '#00c')
        round(x + 0.38, y + 0.4, 0.29, 0.29, '#aab4ba')
        round(x + 0.38, y + 0.4, 0.225, 0.225, '#26343c')
        round(x + 0.3, y + 0.48, 0.08, 0.06, 'rgba(230,245,250,0.5)', null)
        for (let q = 0; q < 4; q++) round(x + 0.27 + rnd() * 0.2, y + 0.29 + rnd() * 0.1, 0.06, 0.045, any(['#c2261e', '#f4f2ea', '#3f7fb0', '#e0b45a']))
      }
      r(0, 2.08, 4, 0.76, '#1f7fc0', '#00a')
      for (let i = 0; i < 22; i++) {
        const q = 0.04 + rnd() * 0.1
        arc(rnd() * 4, 2.15 + rnd() * 0.6, q, q, 0, 2 * PI, 0.018, '#dff1fa', 9)
      }
      r(0, 2.06, 4, 0.05, '#ffb52a')
    },
    wClothes() {
      r(0, 0, 4, 3.4, '#f0ece3')
      const shirt = (x, y, w, h, c) => {
        shape([[x + w * 0.3, y + h], [x + w * 0.7, y + h], [x + w * 1.08, y + h * 0.78], [x + w * 0.94, y + h * 0.66], [x + w * 0.86, y + h * 0.72], [x + w * 0.86, y], [x + w * 0.14, y], [x + w * 0.14, y + h * 0.72], [x + w * 0.06, y + h * 0.66], [x - w * 0.08, y + h * 0.78]], c)
        shade(x + w * 0.42, y, w * 0.05, h * 0.9, 0.14)
        line(x + w * 0.5, y + h, x + w * 0.5, y + h + 0.09, 0.018, '#8f9494')
      }
      for (const [y, h] of [[1.95, 0.72], [1.02, 0.62]]) {
        r(0, y + h + 0.08, 4, 0.03, '#9aa0a1')
        for (let x = 0.05; x < 3.8; x += 0.31) shirt(x, y + rnd() * 0.05, 0.3, h, any([...GOODS, '#22262a', '#ffffff', '#e9b9c4', '#5a6f4a']))
      }
      // folded piles on a table, and the end of a rack
      r(0, 0, 4, 1.0, '#d8cdb8')
      for (let x = 2.12; x < 3.55; x += 0.3) for (let k = 0; k < 5; k++) {
        r(x, 0.5 + k * 0.09, 0.25, 0.08, any(GOODS))
        shade(x, 0.5 + k * 0.09, 0.25, 0.018, 0.3)
      }
      r(2.1, 0.42, 1.5, 0.07, '#a87a4a')
      shirt(0.52, 0.55, 0.4, 0.95, '#3f6f9a')
      r(0.5, 0, 0.45, 0.5, '#c9bda4')
    },
    wGowns() {
      r(0, 0, 4, 3.4, '#ead9d2')
      for (let x = 0; x < 4; x += 0.2) shade(x, 0, 0.06, 3.4, 0.06)
      arc(2.0, 1.4, 1.35, 1.35, 0, PI, 0.06, '#d8b45a', 24)
      for (let i = 0; i < 26; i++) {
        const t = 0.1 + rnd() * 2.9
        round(2 + 1.35 * cos(t), 1.4 + 1.35 * sin(t), 0.09, 0.08, any(['#f7f2ea', '#f0c4cc', '#dbe6d0']))
      }
      for (const [x, c, d] of [[0.6, '#f3cdd0', '#e0a9b0'], [1.55, '#fdfaf4', '#e6dfd2'], [2.5, '#fdfaf4', '#e2dace'], [3.4, '#ead2a8', '#d2b27a']]) {
        shape([[x - 0.42, 0.12], [x + 0.42, 0.12], [x + 0.2, 0.95], [x + 0.12, 1.35], [x - 0.12, 1.35], [x - 0.2, 0.95]], c)
        shape([[x - 0.13, 1.35], [x + 0.13, 1.35], [x + 0.17, 1.72], [x + 0.06, 1.64], [x - 0.06, 1.64], [x - 0.17, 1.72]], c)
        for (const q of [-0.2, -0.06, 0.1, 0.24]) line(x + q * 0.5, 1.2, x + q * 1.4, 0.14, 0.02, d)
        r(x - 0.03, 1.66, 0.06, 0.16, '#d9b9a0')
      }
      for (let i = 0; i < 4; i++) round(0.5 + i, 3.1, 0.12, 0.06, '#fff3d0', LAMP)
    },
    wRolls() {
      r(0, 0, 4, 3.4, '#d8d0bd')
      const tones = [...GOODS, '#6b2f5e', '#c9a24a', '#2f6b5a', '#e6d9c0', '#8a3a4a', '#4a6f9a']
      for (let k = 0; k < 8; k++) {
        const y = 0.08 + k * 0.335
        if (k % 2 === 0) r(0, y - 0.05, 4, 0.05, '#8a6a48')
        for (let x = 0.03; x < 3.9; x += 0.33) {
          const c = any(tones)
          round(x + 0.16, y + 0.155, 0.158, 0.158, c)
          round(x + 0.16, y + 0.155, 0.1, 0.1, 'rgba(0,0,0,0.12)', null)
          round(x + 0.16, y + 0.155, 0.045, 0.045, '#efe8d8')
        }
      }
      for (const x of [0, 1.98, 3.94]) r(x, 0, 0.05, 2.75, '#7a5c3e')
    },
    wDrape() {
      r(0, 0, 4, 3.4, '#efe8da')
      const tones = ['#7a3f4a', '#c9b48a', '#3f5f7a', '#8a9a7a', '#d9c9b0']
      tones.forEach((c, i) => {
        const x = 0.02 + i * 0.8
        r(x, 0.05, 0.74, 2.65, c)
        for (let q = 0; q < 0.72; q += 0.12) {
          shade(x + q, 0.05, 0.05, 2.65, 0.24)
          shade(x + q + 0.06, 0.05, 0.03, 2.65, -0.16)
        }
        // (tied back in the middle)
        if (i % 2) {
          shape([[x + 0.36, 1.05], [x + 0.74, 0.5], [x + 0.74, 1.6]], '#f7f3ea')
          r(x + 0.02, 1.02, 0.4, 0.06, '#d8b45a')
        }
        for (let q = 0; q < 3; q++) round(x + 0.13 + q * 0.245, 2.6, 0.13, 0.14, c)
      })
      r(0, 2.68, 4, 0.07, '#a88a3f')
      for (const x of [0.05, 3.95]) round(x, 2.72, 0.07, 0.07, '#c9a24a')
    },
    wShoes() {
      r(0, 0, 4, 3.4, '#f2efe8')
      for (let k = 0; k < 5; k++) {
        const y = 0.1 + k * 0.29
        r(0, y - 0.04, 4, 0.04, '#b99a6b')
        for (let x = 0.06; x < 3.85; x += 0.3) {
          const c = any(['#1f1f1f', '#f4f4f0', '#8a4a22', '#c2261e', '#3f6f9a', '#e9b9c4', '#5a5f63'])
          for (const q of [0, 0.13]) {
            shape([[x + q, y], [x + q + 0.12, y], [x + q + 0.12, y + 0.05], [x + q + 0.05, y + 0.08], [x + q + 0.02, y + 0.13], [x + q, y + 0.13]], c)
            r(x + q, y, 0.12, 0.018, '#dcd8cc')
          }
        }
      }
      for (let k = 0; k < 2; k++) {
        const y = 1.62 + k * 0.62
        r(0, y - 0.05, 4, 0.05, '#b99a6b')
        r(0, y + 0.52, 4, 0.025, '#ffffff', '#00b')
        for (let x = 0.12; x < 3.7; x += 0.5) {
          const c = any(['#7a3f1e', '#1f1f1f', '#c9a27a', '#a3241c', '#e6ddcc', '#3a5f5a', '#c98aa0'])
          r(x, y, 0.38, 0.27, c)
          shade(x, y + 0.17, 0.38, 0.02, 0.35)
          round(x + 0.19, y + 0.16, 0.025, 0.025, '#e0bd62')
          arc(x + 0.19, y + 0.26, 0.12, 0.14, 0, PI, 0.025, c, 8)
        }
      }
    },
    wPhones() {
      r(0, 0, 4, 3.4, '#f4f6f6')
      for (const [x, c, d] of [[0.15, '#1d56a5', '#ffd34d'], [1.28, '#e8611e', '#ffffff']]) {
        r(x, 1.3, 1.02, 1.4, c, SHINY)
        r(x + 0.52, 1.45, 0.38, 0.8, '#14171a', SHINY)
        r(x + 0.55, 1.5, 0.32, 0.7, any(['#7fc4e6', '#e9a9c4', '#a8d89a']), '#00b')
        lines(x + 0.08, 2.5, 0.8, 1, d)
        r(x + 0.08, 2.3, 0.6, 0.1, d)
        lines(x + 0.08, 2.05, 0.38, 4, '#ffffff', 0.13)
      }
      // cases and cables on hooks
      r(2.42, 1.15, 1.5, 1.6, '#dfe3e3')
      for (let k = 0; k < 6; k++) for (let i = 0; i < 9; i++) {
        const c = any([...GOODS, '#1f1f1f', '#e9a9c4', '#7fd0c4'])
        r(2.46 + i * 0.163, 1.2 + k * 0.258, 0.125, 0.21, '#ffffff')
        r(2.475 + i * 0.163, 1.21 + k * 0.258, 0.095, 0.17, c)
      }
      r(0, 2.76, 4, 0.05, '#c9d0d0')
      r(0.28, 0, 2.76, 0.3, '#e9ecec')
      r(0.28, 0.3, 2.76, 0.66, '#cfd9dc', SHINY)
      for (const y of [0.36, 0.67]) {
        r(0.28, y - 0.03, 2.76, 0.025, '#aab4b6')
        for (let x = 0.36; x < 2.95; x += 0.165) {
          r(x, y, 0.105, 0.2, '#17191b')
          r(x + 0.012, y + 0.015, 0.081, 0.165, any(['#3f7fb0', '#1f2a30', '#8a5fa0', '#3f8f7a', '#e0a43a']))
        }
      }
      r(0.28, 0.96, 2.76, 0.09, '#eef1f1')
    },
    wTech() {
      r(0, 0, 4, 3.4, '#e4e6e4')
      for (let k = 0; k < 3; k++) {
        const y = 1.2 + k * 0.56
        r(0, y - 0.05, 4, 0.05, '#8f979a')
        for (let x = 0.1; x < 3.6; ) {
          if (rnd() < 0.55) {
            r(x, y + 0.06, 0.58, 0.36, '#14171a')
            r(x + 0.03, y + 0.09, 0.52, 0.3, any(['#2f6fa8', '#3f8f9a', '#5a4a9a', '#1f3a5a']), '#00a')
            r(x + 0.24, y, 0.1, 0.07, '#3a3f42')
            x += 0.66
          } else {
            const w = 0.3 + rnd() * 0.15
            r(x, y, w, 0.3 + rnd() * 0.12, any(['#ffffff', '#c2261e', '#1d56a5', '#2a2d30', '#c9a06a']))
            r(x + 0.05, y + 0.12, w - 0.1, 0.08, '#dfe3e3')
            x += w + 0.05
          }
        }
      }
      r(0, 0, 4, 1.05, '#c9b48f')
      for (let x = 0.32; x < 3.7; x += 0.98) {
        r(x, 0.05, 0.24, 0.55, '#1f2224')
        r(x + 0.05, 0.42, 0.14, 0.03, '#5fe0b0', '#00c')
        r(x + 0.3, 0.64, 0.5, 0.34, '#14171a')
        r(x + 0.33, 0.67, 0.44, 0.28, '#3f7fb0', '#00a')
      }
      r(0, 0.6, 4, 0.05, '#8a6a48')
    },
    wAppl() {
      r(0, 0, 4, 3.4, '#e6e4db')
      for (let i = 0; i < 4; i++) {
        r(0.08 + i, 2.38, 0.84, 0.3, '#f9fbfb')
        shade(0.12 + i, 2.42, 0.76, 0.035, 0.5)
        r(0.74 + i, 2.52, 0.12, 0.05, '#5fe0b0')
        shade(0.08 + i, 2.32, 0.84, 0.06, 0.25)
      }
      for (let i = 0; i < 3; i++) {
        r(0.12 + i * 1.28, 1.86 - 0.02, 1.16, 0.46, '#101315')
        r(0.15 + i * 1.28, 1.87, 1.1, 0.4, any(['#2f7fb5', '#3f9a6a', '#c2742a']), '#00a')
        round(0.6 + i * 1.28, 2.05, 0.2, 0.09, 'rgba(255,255,255,0.4)', null)
      }
      // refrigerators, washing machines, fans
      const fridge = (x, w, h, c) => {
        r(x, 0.02, w, h, c)
        shade(x, h * 0.62, w, 0.03, 0.5)
        r(x + 0.05, h * 0.68, 0.035, h * 0.2, '#7a8488')
        r(x + 0.05, h * 0.34, 0.035, h * 0.22, '#7a8488')
        shade(x + w - 0.05, 0.02, 0.05, h, 0.16)
        shade(x + w * 0.4, 0.02, w * 0.18, h, -0.14)
        r(x + w * 0.62, h * 0.86, 0.16, 0.12, '#f2c22e')
      }
      fridge(0.29, 0.72, 1.76, '#c9d0d3')
      r(1.09, 0.02, 0.72, 0.98, '#f7f9f9')
      r(1.13, 0.8, 0.64, 0.14, '#c5d0d5')
      round(1.45, 0.42, 0.25, 0.25, '#9aa4aa')
      round(1.45, 0.42, 0.19, 0.19, '#26343c')
      fridge(2.0, 0.7, 1.4, '#a3241c')
      fridge(2.79, 0.92, 1.76, '#3a4044')
    },
    wBikes() {
      r(0, 0, 4, 3.4, '#ecebe6')
      r(0, 2.5, 4, 0.45, '#c2261e', '#008')
      r(0.2, 2.6, 1.3, 0.22, '#ffffff', '#00a')
      r(2.4, 2.6, 0.9, 0.22, '#ffffff', '#00a')
      r(0, 1.5, 4, 0.05, '#8f979a')
      for (let i = 0; i < 9; i++) {
        const c = any(['#1f1f1f', '#c2261e', '#f4f4f0', '#1d56a5', '#ffb52a', '#8f979a'])
        round(0.26 + i * 0.44, 1.72, 0.16, 0.17, c)
        round(0.26 + i * 0.44, 1.69, 0.115, 0.08, '#2a3438')
        round(0.21 + i * 0.44, 1.81, 0.04, 0.03, 'rgba(255,255,255,0.5)', null)
      }
      r(0, 0, 4, 0.06, '#a9a69d')
      // (their noses to the street)
      for (let i = 0; i < 4; i++) {
        const x = 0.5 + i,
          c = ['#c2261e', '#f4f4f0', '#1d3f7a', '#22262a'][i]
        r(x - 0.055, 0.03, 0.11, 0.46, '#17181a')
        shape([[x - 0.09, 0.42], [x + 0.09, 0.42], [x + 0.1, 0.56], [x - 0.1, 0.56]], c)
        shape([[x - 0.14, 0.4], [x - 0.3, 0.62], [x - 0.27, 0.92], [x - 0.12, 1.02], [x + 0.12, 1.02], [x + 0.27, 0.92], [x + 0.3, 0.62], [x + 0.14, 0.4], [x + 0.1, 0.6], [x - 0.1, 0.6]], c)
        round(x, 0.88, 0.13, 0.075, '#f1f5f6')
        for (const s of [-1, 1]) {
          round(x + s * 0.2, 0.76, 0.05, 0.03, '#f2a02c')
          line(x + s * 0.1, 1.04, x + s * 0.36, 1.09, 0.045, '#1f2022')
          line(x + s * 0.26, 1.07, x + s * 0.32, 1.27, 0.02, '#1f2022')
          round(x + s * 0.33, 1.3, 0.07, 0.045, '#1f2022')
        }
        r(x - 0.16, 1.04, 0.32, 0.16, 'rgba(150,170,180,0.5)')
      }
    },
    wTyres() {
      r(0, 0, 4, 3.4, '#a9a59b')
      for (let k = 0; k < 3; k++) {
        const y = 1.2 + k * 0.62
        r(0, y - 0.33, 4, 0.05, '#c2451e')
        for (let i = 0; i < 7; i++) {
          const x = 0.29 + i * 0.57
          round(x, y, 0.275, 0.28, '#1c1d1e')
          round(x, y, 0.235, 0.24, '#2b2c2e')
          round(x, y, 0.155, 0.16, i % 3 === k ? '#c5ccd0' : '#6f7678')
          for (let q = 0; q < 5; q++) line(x, y, x + 0.15 * cos((q * 2 * PI) / 5), y + 0.155 * sin((q * 2 * PI) / 5), 0.03, i % 3 === k ? '#8f979b' : '#4a5052')
          round(x, y, 0.035, 0.035, '#22262a')
        }
      }
      r(0, 2.78, 4, 0.4, '#1d3f7a', '#008')
      r(0.4, 2.88, 1.6, 0.2, '#ffd34d', '#00a')
      for (let k = 0; k < 4; k++) {
        const y = 0.01 + k * 0.21
        r(0, y, 4, 0.2, '#1d1e1f')
        for (let x = 0; x < 4; x += 0.07) r(x, y + 0.03, 0.03, 0.14, '#303234')
        shade(0, y + 0.09, 4, 0.02, 0.5)
      }
    },
    wGarage() {
      r(0, 0, 4, 3.4, '#9b978c')
      for (let i = 0; i < 12; i++) fade(rnd() * 4, 0.4 + rnd() * 1.6, 0.1 + rnd() * 0.4, 0.6 + rnd() * 1.2, 0.14)
      // tools on a board, oil on a shelf, a calendar
      r(0.2, 1.65, 1.7, 1.1, '#c9b48a')
      for (let i = 0; i < 8; i++) {
        const x = 0.32 + i * 0.2,
          h = 0.3 + rnd() * 0.4
        r(x, 2.6 - h, 0.05, h, '#4a4f52')
        r(x - 0.03, 2.56, 0.11, 0.09, i % 3 ? '#7a8286' : '#b3261e')
      }
      r(2.1, 2.0, 1.75, 0.05, '#6b5a44')
      for (let i = 0; i < 9; i++) {
        const c = any(['#ffb52a', '#c2261e', '#1d56a5', '#22262a', '#2f7a3a'])
        r(2.14 + i * 0.19, 2.05, 0.14, 0.26, c)
        r(2.17 + i * 0.19, 2.11, 0.08, 0.1, '#f4f1e6')
        r(2.18 + i * 0.19, 2.31, 0.05, 0.05, '#22262a')
      }
      // the tail of a car that is being seen to
      r(0.98, 0, 1.76, 0.3, '#17181a')
      for (const x of [1.06, 2.36]) r(x, 0, 0.28, 0.34, '#101112')
      r(0.98, 0.28, 1.76, 0.66, '#b5c0c8')
      shape([[1.1, 0.92], [2.62, 0.92], [2.4, 1.44], [1.32, 1.44]], '#b5c0c8')
      shape([[1.24, 0.95], [2.48, 0.95], [2.31, 1.36], [1.41, 1.36]], '#1f2b31')
      for (const x of [1.0, 2.42]) r(x, 0.66, 0.3, 0.17, '#b3201b')
      r(1.6, 0.52, 0.52, 0.16, '#f4f4ee')
      lines(1.66, 0.6, 0.4, 1, '#22262a')
      r(0.98, 0.3, 1.76, 0.13, '#8a949b')
      shade(0.98, 0.86, 1.76, 0.03, 0.4)
    },
    wTools() {
      r(0, 0, 4, 3.4, '#d5bd90')
      for (let y = 1.15; y < 2.9; y += 0.12) for (let x = 0.06; x < 4; x += 0.12) r(x, y, 0.018, 0.018, 'rgba(60,40,20,0.35)', null)
      for (let i = 0; i < 9; i++) {
        const x = 0.2 + i * 0.44,
          k = i % 5
        if (k === 0) {
          r(x, 1.6, 0.05, 0.6, '#a3341c')
          r(x - 0.09, 2.16, 0.24, 0.1, '#4a4f52')
        } else if (k === 1) shape([[x, 2.5], [x + 0.1, 2.5], [x + 0.26, 1.6], [x + 0.02, 1.6]], '#b9c2c5')
        else if (k === 2) {
          arc(x + 0.1, 2.1, 0.17, 0.17, 0, 2 * PI, 0.05, '#e8842a')
          arc(x + 0.1, 2.1, 0.1, 0.1, 0, 2 * PI, 0.04, '#d2701e')
        } else if (k === 3) {
          line(x, 1.5, x + 0.12, 2.4, 0.05, '#7a8286')
          line(x + 0.14, 1.5, x + 0.04, 2.4, 0.05, '#7a8286')
          line(x, 1.5, x + 0.05, 1.86, 0.07, '#1d56a5')
          line(x + 0.14, 1.5, x + 0.09, 1.86, 0.07, '#1d56a5')
        } else arc(x + 0.1, 2.0, 0.19, 0.19, 0, 2 * PI, 0.045, '#2f7fb5')
      }
      shelf(0, 2.62, 4, 0.5, 1)
      for (let k = 0; k < 3; k++) {
        const y = 0.04 + k * 0.35
        r(0, y - 0.04, 4, 0.04, '#6b5a44')
        for (let x = 0.04; x < 3.9; x += 0.27) {
          r(x, y, 0.23, 0.27, '#e6e9e8')
          r(x, y + 0.07, 0.23, 0.13, any(['#c2261e', '#1d56a5', '#2f8f5f', '#f2b01e', '#e8611e', '#6b2f5e']))
          r(x - 0.005, y + 0.27, 0.24, 0.03, '#b9c2c5')
        }
      }
    },
    wGym() {
      r(0, 0, 4, 3.4, '#33373a')
      r(0, 0.95, 4, 1.7, '#8fa0a8')
      fade(0, 0.95, 4, 1.7, 0.4, '196,208,214')
      for (const x of [1.33, 2.66]) shade(x, 0.95, 0.02, 1.7, 0.4)
      for (let i = 0; i < 6; i++) r(0.2 + i * 0.65, 1.25, 0.24, 0.8, 'rgba(38,42,46,0.5)')
      r(0, 2.65, 4, 0.12, '#ffb52a', '#00a')
      for (let k = 0; k < 2; k++) {
        const y = 0.14 + k * 0.38
        r(0, y - 0.05, 4, 0.05, '#5a6064')
        for (let x = 0.08; x < 3.85; x += 0.36) {
          r(x, y, 0.09, 0.2, '#17181a')
          r(x + 0.17, y, 0.09, 0.2, '#17181a')
          r(x + 0.09, y + 0.08, 0.08, 0.045, '#c5ccd0')
        }
      }
      for (let i = 0; i < 4; i++) r(0.2 + i, 3.1, 0.6, 0.05, '#f4faff', LAMP)
    },
    wSport() {
      r(0, 0, 4, 3.4, '#ece8de')
      // two bicycles on the wall, rackets, shirts, balls
      for (const x of [0.35, 1.75]) {
        for (const q of [0, 0.78]) {
          arc(x + q, 2.25, 0.3, 0.3, 0, 2 * PI, 0.045, '#22262a', 18)
          arc(x + q, 2.25, 0.1, 0.1, 0, 2 * PI, 0.03, '#8f979a', 8)
        }
        const c = x < 1 ? '#c2261e' : '#1d56a5'
        for (const [a, b, e, f] of [[0, 2.25, 0.26, 2.62], [0.26, 2.62, 0.66, 2.66], [0.66, 2.66, 0.38, 2.22], [0.38, 2.22, 0, 2.25], [0.26, 2.62, 0.38, 2.22], [0.78, 2.25, 0.64, 2.74]]) line(x + a, b, x + e, f, 0.045, c)
        r(x + 0.16, 2.7, 0.2, 0.05, '#22262a')
        line(x + 0.56, 2.76, x + 0.72, 2.76, 0.04, '#22262a')
      }
      for (let i = 0; i < 4; i++) {
        const x = 2.95 + i * 0.27
        arc(x, 2.55, 0.1, 0.14, 0, 2 * PI, 0.03, any(['#c2261e', '#1d56a5', '#2f8f5f', '#e8842a']), 12)
        r(x - 0.015, 1.95, 0.03, 0.46, '#22262a')
      }
      for (let i = 0; i < 9; i++) {
        const x = 0.1 + i * 0.44
        shape([[x + 0.1, 1.72], [x + 0.24, 1.72], [x + 0.36, 1.62], [x + 0.3, 1.52], [x + 0.28, 1.55], [x + 0.28, 1.15], [x + 0.06, 1.15], [x + 0.06, 1.55], [x + 0.04, 1.52], [x - 0.02, 1.62]], any(['#c2261e', '#1d56a5', '#ffd34d', '#ffffff', '#2f8f5f', '#22262a']))
        r(x + 0.13, 1.32, 0.08, 0.14, '#ffffff')
      }
      for (let k = 0; k < 3; k++) {
        const y = 0.06 + k * 0.34
        r(0, y - 0.04, 4, 0.04, '#8f979a')
        for (let x = 0.16; x < 3.95; x += 0.29) {
          const c = any(['#e8611e', '#f4f4f0', '#ffd34d', '#c2261e', '#3f8fb5'])
          round(x, y + 0.13, 0.125, 0.13, c)
          arc(x, y + 0.13, 0.06, 0.12, 0, 2 * PI, 0.014, 'rgba(20,20,20,0.6)', 10)
          line(x - 0.12, y + 0.13, x + 0.12, y + 0.13, 0.014, 'rgba(20,20,20,0.6)')
        }
      }
    },
    wBooks() {
      r(0, 0, 4, 3.4, '#a98458')
      const tones = [...GOODS, '#22405f', '#6b2f2a', '#efe6d0', '#3f6f5a', '#d8b45a']
      for (let k = 0; k < 8; k++) {
        const y = 0.07 + k * 0.36
        r(0, y - 0.05, 4, 0.05, '#8a6640')
        r(0, y, 4, 0.31, '#3f2f20')
        for (let x = 0.03; x < 3.94; ) {
          const w = 0.035 + rnd() * 0.05,
            h = 0.2 + rnd() * 0.1
          if (rnd() < 0.06) {
            x += 0.12
            continue
          }
          const c = any(tones)
          r(x, y, w, h, c)
          r(x, y + h * 0.7, w, 0.02, 'rgba(255,255,255,0.55)', null)
          x += w + 0.006
        }
      }
      for (const x of [0, 1.32, 2.65, 3.95]) r(x, 0, 0.06, 2.95, '#8a6640')
    },
    wSchool() {
      r(0, 0, 4, 3.4, '#f5f1e2')
      r(0, 0, 4, 1.0, '#9fcbd6')
      r(0.42, 1.18, 3.15, 1.3, '#9aa3a6')
      r(0.48, 1.24, 3.03, 1.18, '#fdfdfb')
      for (const [x, y, c] of [[0.6, 2.25, '#1d56a5'], [0.6, 1.95, '#1d56a5'], [0.6, 1.65, '#c2261e'], [2.1, 2.25, '#22262a'], [2.1, 1.6, '#1d56a5']]) for (let i = 0; i < 6; i++) {
        const q = x + i * 0.2
        if (rnd() < 0.5) arc(q + 0.05, y, 0.05, 0.06, 0, 2 * PI, 0.022, c, 8)
        else line(q, y - 0.06, q + 0.09, y + 0.07, 0.024, c)
      }
      shape([[2.3, 1.8], [2.9, 1.8], [2.3, 2.1]], '#ffffff')
      for (const [a, b, e, f] of [[2.3, 1.8, 2.9, 1.8], [2.9, 1.8, 2.3, 2.1], [2.3, 2.1, 2.3, 1.8]]) line(a, b, e, f, 0.024, '#2f8f5f')
      for (let i = 0; i < 13; i++) shape([[i * 0.31, 2.92], [i * 0.31 + 0.27, 2.92], [i * 0.31 + 0.135, 2.66]], ['#c2261e', '#ffd34d', '#1d56a5', '#2f8f5f', '#e8842a'][i % 5])
      line(0, 2.93, 4, 2.93, 0.02, '#6a6f72')
    },
    wMusic() {
      r(0, 0, 4, 3.4, '#cbb594')
      planks(0, 0, 4, 0.95, '#6b4a30', 0.3)
      for (let i = 0; i < 6; i++) {
        const x = 0.38 + i * 0.65,
          c = ['#b5692a', '#8a2a1c', '#1f1f1f', '#d9a04a', '#c2261e', '#e9e2d0'][i]
        round(x, 1.42, 0.2, 0.19, c)
        round(x, 1.68, 0.145, 0.15, c)
        round(x, 1.56, 0.055, 0.055, '#17120e')
        r(x - 0.022, 1.6, 0.044, 0.85, '#4a2f1c')
        r(x - 0.045, 2.45, 0.09, 0.17, '#2a1a10')
        r(x - 0.06, 1.33, 0.12, 0.025, '#17120e')
      }
      r(0.2, 2.72, 3.6, 0.05, '#4a3323')
      for (let x = 0.3; x < 3.7; x += 0.4) r(x, 2.78, 0.3, 0.24, any(GOODS))
      r(0.38, 0.62, 1.86, 0.3, '#1f1d1c')
      for (let x = 0.42; x < 2.2; x += 0.055) r(x, 0.78, 0.045, 0.12, '#f7f6f0')
    },
    wTour() {
      r(0, 0, 4, 3.4, '#eef0ec')
      // the sea, a golden chedi, hills in the mist
      const frame_ = (x, w, f) => {
        r(x, 1.28, w, 1.2, '#ffffff')
        r(x + 0.03, 1.31, w - 0.06, 1.14, '#8fcbe6', SHINY)
        f(x + 0.03, w - 0.06)
      }
      frame_(0.15, 1.2, (x, w) => {
        r(x, 1.31, w, 0.55, '#1f8fa8')
        r(x, 1.31, w, 0.18, '#f0deb0')
        shape([[x + 0.2, 1.86], [x + 0.42, 2.2], [x + 0.62, 1.86]], '#4f7a4a')
        line(x + 0.92, 1.4, x + 0.86, 2.1, 0.04, '#6b4a2a')
        for (let i = 0; i < 5; i++) line(x + 0.86, 2.1, x + 0.86 + 0.26 * cos(i * 1.2), 2.12 + 0.2 * sin(i * 1.2), 0.05, '#2f6a3a')
      })
      frame_(1.45, 1.05, (x, w) => {
        r(x, 1.31, w, 0.2, '#c9a06a')
        shape([[x + 0.2, 1.5], [x + 0.8, 1.5], [x + 0.62, 1.8], [x + 0.54, 2.1], [x + 0.5, 2.4], [x + 0.46, 2.1], [x + 0.38, 1.8]], '#e0b23a')
        shade(x + 0.52, 1.5, 0.2, 0.4, 0.15)
      })
      frame_(2.6, 1.25, (x, w) => {
        shape([[x, 1.31], [x, 1.8], [x + 0.35, 2.1], [x + 0.7, 1.75], [x + 1.0, 1.95], [x + w, 1.7], [x + w, 1.31]], '#4f7f5a')
        shape([[x, 1.31], [x, 1.55], [x + 0.4, 1.72], [x + 0.8, 1.5], [x + w, 1.6], [x + w, 1.31]], '#2f5f42')
        r(x, 1.68, w, 0.08, 'rgba(255,255,255,0.5)', null)
      })
      for (let i = 0; i < 4; i++) clock(0.6 + i * 0.9, 2.74, 0.15)
      r(3.35, 0.1, 0.55, 1.1, '#c9ccca')
      for (let k = 0; k < 4; k++) for (let i = 0; i < 3; i++) r(3.38 + i * 0.17, 0.16 + k * 0.26, 0.14, 0.2, any(['#1d56a5', '#e8842a', '#2f8f5f', '#c2261e', '#ffd34d']))
      r(0.48, 0, 2.76, 1.02, '#1d56a5')
      r(0.48, 0.52, 2.76, 0.1, '#ffffff')
      r(0.48, 1.0, 2.76, 0.1, '#e6e2d6')
      round(1.0, 0.78, 0.13, 0.11, '#ffd34d')
    },
    wRates() {
      r(0, 0, 4, 3.4, '#f4f3ec')
      r(0.35, 1.32, 3.3, 1.42, '#14171a')
      r(0.35, 2.56, 3.3, 0.18, '#1d3f7a', '#00a')
      const flags = [['#b3201b', '#f4f4f0', '#1d3f7a'], ['#1d3f7a', '#ffd34d', '#b3201b'], ['#b3201b', '#f4f4f0', '#b3201b'], ['#b3201b', '#ffd34d', '#b3201b'], ['#1d3f7a', '#f4f4f0', '#1d3f7a'], ['#1d56a5', '#ffd34d', '#1d56a5'], ['#22262a', '#b3201b', '#ffd34d']]
      flags.forEach((f, i) => {
        const y = 2.36 - i * 0.155
        f.forEach((c, k) => r(0.45, y + 0.035 * k, 0.2, 0.036, c, '#008'))
        r(0.75, y + 0.03, 0.4, 0.05, '#e6e6de', '#008')
        for (const x of [1.6, 2.6]) for (let k = 0; k < 4; k++) if (k !== 2) {
          r(x + k * 0.15, y, 0.022, 0.11, '#ff4a2a', LAMP)
          r(x + 0.07 + k * 0.15, y, 0.022, 0.11, '#ff4a2a', LAMP)
          r(x + k * 0.15, y + (rnd() < 0.5 ? 0.09 : 0.045), 0.09, 0.02, '#ff4a2a', LAMP)
        } else r(x + k * 0.15 + 0.03, y, 0.025, 0.025, '#ff4a2a', LAMP)
      })
      planks(0, 0, 4, 1.05, '#8a5f3c', 0.5)
      r(0, 0.4, 4, 0.22, '#1d3f7a')
      r(0.3, 0.47, 1.6, 0.08, '#ffd34d')
      r(0, 1.05, 4, 0.1, '#dcd6cb')
    },
    wParcel() {
      r(0, 0, 4, 3.4, '#eceae2')
      r(0, 2.6, 4, 0.38, '#e8611e', '#00a')
      r(0.5, 2.7, 1.5, 0.17, '#ffffff', '#00b')
      for (let k = 0; k < 4; k++) {
        const y = 0.14 + k * 0.6
        r(0, y - 0.05, 4, 0.05, '#7a8286')
        for (let x = 0.05; x < 3.75; ) {
          const w = 0.2 + rnd() * 0.3,
            h = 0.16 + rnd() * 0.3,
            c = any(['#b48a56', '#c39a66', '#a67c4a', '#d0b28a', '#e9e6de', '#22262a'])
          r(x, y, w, h, c)
          r(x + w * 0.42, y, w * 0.16, h, 'rgba(230,215,170,0.8)')
          r(x + 0.03, y + h * 0.3, 0.1, 0.08, '#ffffff')
          x += w + 0.02
        }
      }
      for (const x of [0, 1.98, 3.94]) r(x, 0, 0.05, 2.6, '#7a8286')
      r(0.38, 0, 2.66, 0.96, '#fbfaf6')
      r(0.38, 0.4, 2.66, 0.2, '#e8611e')
      r(0.38, 0.95, 2.66, 0.1, '#c9c4b8')
    },
    wSnack() {
      r(0, 0, 4, 3.4, '#d9cba8')
      const pack = (x, y, w, h) => {
        const c = any(['#c2261e', '#f2b01e', '#2f8f5f', '#e8611e', '#1d56a5', '#d95a8a', '#8a4a22', '#f4efdc', '#6fae3a'])
        r(x, y, w, h, c)
        r(x + w * 0.16, y + h * 0.3, w * 0.68, h * 0.34, any(['#fff6dd', '#ffffff', '#f3d9a0', '#a8602a']))
        r(x, y + h * 0.92, w, h * 0.08, 'rgba(255,255,255,0.6)', null)
        shade(x, y, w * 0.12, h, -0.16)
      }
      for (let k = 0; k < 4; k++) {
        const y = 1.2 + k * 0.42
        r(0, y - 0.05, 4, 0.05, '#a87a4a')
        for (let x = 0.04; x < 3.75; x += 0.25) pack(x, y, 0.21, 0.3 + rnd() * 0.05)
      }
      for (let k = 0; k < 3; k++) {
        const y = 0.02 + k * 0.36
        r(0, y, 4, 0.14, '#b58a4e')
        for (let x = 0; x < 4; x += 0.08) shade(x, y, 0.03, 0.14, 0.18)
        for (let x = 0.03; x < 3.8; x += 0.21) pack(x, y + 0.1, 0.18, 0.24)
      }
    },
    wToys() {
      r(0, 0, 4, 3.4, '#fbe9dc')
      const bear = (x, y, q, c) => {
        round(x, y + q * 0.5, q * 0.62, q * 0.56, c)
        for (const s of [-1, 1]) {
          round(x + s * q * 0.4, y + q * 1.52, q * 0.2, q * 0.2, c)
          round(x + s * q * 0.58, y + q * 0.62, q * 0.2, q * 0.3, c)
        }
        round(x, y + q * 1.2, q * 0.46, q * 0.42, c)
        round(x, y + q * 1.1, q * 0.2, q * 0.15, '#fff6ea')
        for (const s of [-1, 1]) round(x + s * q * 0.17, y + q * 1.28, q * 0.055, q * 0.06, '#22181a')
      }
      for (let k = 0; k < 4; k++) {
        const y = 0.12 + k * 0.62
        r(0, y - 0.05, 4, 0.05, '#e9b9a4')
        for (let x = 0.2; x < 3.9; x += 0.42) {
          if (rnd() < 0.6) bear(x, y, 0.27, any(['#c98a5a', '#f4e6d8', '#e9a9b8', '#8a5a3a', '#a8c4e0', '#d8c4e6']))
          else {
            r(x - 0.17, y, 0.34, 0.4, any(['#1d56a5', '#e8611e', '#ffd34d', '#3aa89a', '#d95a8a']))
            round(x, y + 0.2, 0.1, 0.1, '#ffffff')
          }
        }
      }
      for (let i = 0; i < 9; i++) round(0.3 + i * 0.43, 2.95 + rnd() * 0.2, 0.17, 0.2, any(['#e8442f', '#ffd34d', '#3f8fb5', '#e9a9b8', '#7fc48a']))
    },
    wAmulet() {
      r(0, 0, 4, 3.4, '#f0dfa8')
      const buddha = (x, y, q) => {
        shape([[x - q * 0.5, y], [x + q * 0.5, y], [x + q * 0.42, y + q * 0.24], [x - q * 0.42, y + q * 0.24]], '#e0b23a')
        shape([[x - q * 0.26, y + q * 0.2], [x + q * 0.26, y + q * 0.2], [x + q * 0.2, y + q * 0.72], [x - q * 0.2, y + q * 0.72]], '#e8c050')
        round(x, y + q * 0.86, q * 0.12, q * 0.15, '#e8c050')
        shape([[x - q * 0.05, y + q * 0.98], [x + q * 0.05, y + q * 0.98], [x, y + q * 1.22]], '#f3d57a')
        r(x - q * 0.55, y - q * 0.08, q * 1.1, q * 0.08, '#8e1512')
      }
      for (const [y, q, n] of [[1.3, 0.5, 6], [2.05, 0.62, 5]]) {
        r(0, y - 0.1, 4, 0.1, '#a81c17')
        r(0, y - 0.03, 4, 0.03, '#d8a02c')
        for (let i = 0; i < n; i++) buddha((4 * (i + 0.5)) / n, y + q * 0.08, q)
      }
      r(0, 2.92, 4, 0.12, '#a81c17')
      // buckets of offerings wrapped in foil, robes
      r(0, 0, 4, 1.15, '#c9a86a')
      for (let k = 0; k < 2; k++) for (let i = 0; i < 9; i++) {
        const x = 0.05 + i * 0.44,
          y = 0.04 + k * 0.54
        if ((i + k) % 4 === 3) {
          for (let q = 0; q < 4; q++) r(x, y + q * 0.1, 0.38, 0.085, any(['#d9781e', '#c9601a', '#e08a2a']))
          continue
        }
        shape([[x + 0.05, y], [x + 0.33, y], [x + 0.38, y + 0.27], [x, y + 0.27]], any(['#f0a21e', '#ffc02a']))
        for (let q = 0; q < 4; q++) r(x + 0.05 + q * 0.075, y + 0.27, 0.06, 0.1 + rnd() * 0.08, any(['#ffffff', '#c2261e', '#3f8f5a', '#f4e6b0', '#1d56a5']))
        shape([[x, y + 0.27], [x + 0.38, y + 0.27], [x + 0.19, y + 0.5]], 'rgba(255,240,190,0.4)')
      }
    },
    wFlower() {
      r(0, 0, 4, 3.4, '#c4cfbd')
      const bloom = (x, y, q, c) => {
        for (let i = 0; i < 5; i++) round(x + q * 0.6 * cos(i * 1.257), y + q * 0.6 * sin(i * 1.257), q * 0.5, q * 0.5, c)
        round(x, y, q * 0.34, q * 0.34, '#fbe9b0')
      }
      for (let i = 0; i < 4; i++) {
        const x = 0.5 + i,
          c = any(['#e9a9b8', '#f7f4ea', '#c2261e', '#f2c22e'])
        arc(x, 2.2, 0.36, 0.36, 0, 2 * PI, 0.2, '#4f7f4a', 16)
        for (let k = 0; k < 12; k++) bloom(x + 0.36 * cos(k * 0.524), 2.2 + 0.36 * sin(k * 0.524), 0.09, k % 3 ? c : '#ffffff')
        r(x - 0.04, 1.52, 0.03, 0.4, '#f7f4ea')
        r(x + 0.03, 1.48, 0.03, 0.44, '#f7f4ea')
      }
      for (let i = 0; i < 40; i++) round(rnd() * 4, 2.85 + rnd() * 0.4, 0.14, 0.1, any(['#3f6f42', '#5a8a4a', '#2f5a38']))
      for (let k = 1; k >= 0; k--) {
        const y = k * 0.5
        r(0, y, 4, 0.5, '#6f7f6a')
        for (let i = 0; i < 8; i++) {
          const x = 0.05 + i * 0.5,
            c = any(['#e8442f', '#f2c22e', '#e9a9c4', '#ffffff', '#b05ac0', '#f28a2a'])
          for (let q = 0; q < 12; q++) round(x + 0.02 + rnd() * 0.4, y + 0.24 + rnd() * 0.2, 0.09, 0.06, any(['#3f7a42', '#5a944e']))
          for (let q = 0; q < 9; q++) bloom(x + 0.05 + rnd() * 0.34, y + 0.32 + rnd() * 0.22, 0.075, c)
          shape([[x + 0.08, y], [x + 0.34, y], [x + 0.39, y + 0.26], [x + 0.03, y + 0.26]], any(['#5f8fa0', '#c9ced0', '#8a5a3a']))
        }
      }
    },
    wPet() {
      r(0, 0, 4, 3.4, '#f2ead6')
      for (let k = 0; k < 3; k++) {
        const y = 1.12 + k * 0.58
        r(0, y - 0.05, 4, 0.05, '#b58a5a')
        for (let x = 0.05; x < 3.75; x += 0.34) {
          const c = any(['#c2261e', '#1d56a5', '#f2b01e', '#2f8f5f', '#6b2f5e', '#e8842a', '#ffffff'])
          r(x, y, 0.29, 0.44, c)
          round(x + 0.145, y + 0.2, 0.1, 0.09, '#d9a87a')
          for (const s of [-1, 1]) shape([[x + 0.145 + s * 0.09, y + 0.24], [x + 0.145 + s * 0.03, y + 0.28], [x + 0.145 + s * 0.09, y + 0.34]], '#8a5a3a')
          r(x + 0.03, y + 0.36, 0.23, 0.05, '#ffffff')
        }
      }
      r(0, 0, 4, 1.05, '#8f979a')
      for (let i = 0; i < 6; i++) {
        const x = 0.04 + i * 0.665
        r(x, 0.06, 0.6, 0.92, i % 2 ? '#d8e6ea' : '#e9dcc4')
        const c = any(['#c98a5a', '#f4efe6', '#5a5048', '#e0b070'])
        round(x + 0.3, 0.24, 0.17, 0.14, c)
        round(x + 0.3, 0.46, 0.12, 0.11, c)
        for (const s of [-1, 1]) shape([[x + 0.3 + s * 0.12, 0.5], [x + 0.3 + s * 0.03, 0.55], [x + 0.3 + s * 0.11, 0.64]], c)
        for (let q = 0; q < 0.6; q += 0.075) r(x + q, 0.06, 0.012, 0.92, '#6f777a')
        r(x, 0.94, 0.6, 0.04, '#6f777a')
      }
    },
  }
}
