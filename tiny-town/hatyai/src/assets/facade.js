// ---- what the walls look like: one texture with a layer for every kind of front ----
// Drawn here in code, after photographs of the streets of Hat Yai: roller shutters and folding steel gates, shops open
// to the street, louvred shutters, balconies with white balusters, caged windows, air conditioners, rain stains.
// Every layer is one bay wide (4 m) and one storey high (3.4 m) and is repeated along the wall by the graphics card.
// What has a colour of its own (glass, shutters, goods) is stored as that colour; what is wall is left black, and its
// alpha says how light or shaded it is, to be multiplied with the paint of the building. Both add up, so that the
// smaller copies of the texture that are used far away keep the right colour. A second texture, half as fine, marks
// the glass (it mirrors the sky) and what shines at night.
const FRONT = { size: 256, bay: 4, storey: 3.4 }
// the layers by group: a building picks from a group at random, so its members stay together
const FRONT_LAYERS = {
  shop: ['goods', 'boxes', 'glass', 'food', 'half', 'roll', 'rollBlue', 'rollCream', 'fold', 'home'],
  known: ['gold', 'seven', 'bank', 'cafe', 'mart'],
  upper: ['louvre', 'slide', 'balcony', 'cage', 'fins', 'blocks', 'arches', 'grey'],
  worn: ['cooler', 'closed', 'cage2'],
  old: ['blue', 'blue2'],
  side: ['frame', 'stains', 'vents'],
  back: ['pipes', 'kitchen', 'bars'],
  house: ['hDoor', 'hSlide', 'hGate', 'hWindow', 'hPlain'],
  houseUp: ['hUp', 'hUp2', 'hWood', 'hWood2'],
  tower: ['hotel', 'grid', 'pane'],
  office: ['corridor', 'corridor2', 'ribbon'],
  metal: ['sheet', 'sheet2', 'sheetDoor'],
  temple: ['wat', 'watDoor'],
  shrine: ['moon', 'lattice'],
  mall: ['panel', 'panel2', 'mallGlass'],
  market: ['stall', 'stall2'],
  stripe: ['stripe'],
  // sign boards (4 x 1.13 m) and awnings lie three to a layer, one above the other; upright signs (0.8 m) five side by side
  sign: ['sign0', 'sign1', 'sign2', 'sign3', 'sign4', 'sign5'],
  awning: ['awning0', 'awning1'],
  tall: ['tall'],
  part: ['coolerBox', 'canopy', 'tin', 'advert0', 'advert1', 'rail'],
}
const LAYER = {},
  GROUP = {}
{
  let n = 0
  for (const [group, list] of Object.entries(FRONT_LAYERS)) {
    GROUP[group] = [n, list.length]
    for (const name of list) LAYER[name] = n++
  }
}
const LAYERS = Object.keys(LAYER).length
function paintFronts(size = FRONT.size) {
  const pen = () => {
    const c = document.createElement('canvas')
    c.width = c.height = size
    return c.getContext('2d', { willReadFrequently: true })
  }
  const g = pen(),
    m = pen(), // the picture, and what each dot of it is made of
    X = size / FRONT.bay,
    Y = size / FRONT.storey,
    PAINT = '#f00', // the wall itself
    OWN = '#000', // something with a colour of its own
    GLASS = '#0ff', // mirrors the sky by day, lit from inside at night
    LIT = '#009' // a shop open to the street, a sign with lamps: shines at night
  let s = 77
  const rnd = () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296,
    any = (list) => list[Math.floor(rnd() * list.length)],
    grey = (v) => {
      const c = Math.round(min(1, v * 0.92) * 255) // (a little room above, for edges lighter than the wall)
      return `rgb(${c},${c},${c})`
    }
  // a rectangle, in metres from the bottom left corner of the bay
  const r = (x, y, w, h, color, of = OWN) => {
    g.fillStyle = color
    g.fillRect(x * X, size - (y + h) * Y, w * X, h * Y)
    if (!of) return
    m.fillStyle = of
    m.fillRect(x * X, size - (y + h) * Y, w * X, h * Y)
  }
  // light and shadow on what is there, whatever it is made of
  const shade = (x, y, w, h, a) => r(x, y, w, h, a > 0 ? `rgba(0,0,0,${a})` : `rgba(255,255,255,${-a})`, null)
  // from full strength at the top to nothing at the bottom
  const fade = (x, y, w, h, a, color = '0,0,0') => {
    const f = g.createLinearGradient(0, size - (y + h) * Y, 0, size - y * Y)
    f.addColorStop(0, `rgba(${color},${a})`)
    f.addColorStop(1, `rgba(${color},0)`)
    r(x, y, w, h, f, null)
  }
  const shape = (points, color, of = OWN) => {
    for (const [ctx, c] of [[g, color], [m, of]]) {
      if (!c) continue
      ctx.fillStyle = c
      ctx.beginPath()
      points.forEach(([x, y], i) => (i ? ctx.lineTo(x * X, size - y * Y) : ctx.moveTo(x * X, size - y * Y)))
      ctx.fill()
    }
  }
  const round = (x, y, rx, ry, color, of = OWN) => {
    for (const [ctx, c] of [[g, color], [m, of]]) {
      if (!c) continue
      ctx.fillStyle = c
      ctx.beginPath()
      ctx.ellipse(x * X, size - y * Y, rx * X, ry * Y, 0, 0, 7)
      ctx.fill()
    }
  }
  const line = (x0, y0, x1, y1, w, color, of = OWN) => {
    for (const [ctx, c] of [[g, color], [m, of]]) {
      if (!c) continue
      ctx.strokeStyle = c
      ctx.lineWidth = w * X
      ctx.beginPath()
      ctx.moveTo(x0 * X, size - y0 * Y)
      ctx.lineTo(x1 * X, size - y1 * Y)
      ctx.stroke()
    }
  }
  // ---- the parts fronts are made of
  const wall = (v = 1) => {
    r(0, 0, 4, 3.4, grey(v), PAINT)
    for (let i = 0; i < 26; i++) round(rnd() * 4, rnd() * 3.4, 0.2 + rnd() * 0.7, 0.1 + rnd() * 0.5, `rgba(0,0,0,${0.012 + rnd() * 0.02})`, null)
  }
  const drip = (x, y, h, w = 0.05, a = 0.16) => fade(x, y - h, w, h, a)
  const drips = (x, y, w, n, a = 0.13) => {
    for (let i = 0; i < n; i++) drip(x + rnd() * w, y, 0.3 + rnd() * 0.8, 0.02 + rnd() * 0.06, a * (0.4 + rnd()))
  }
  // the edge of a floor slab across the bay, with its shadow
  const slab = (y, h = 0.16, v = 1.08) => {
    r(0, y, 4, h, grey(v * 0.92), PAINT)
    shade(0, y - 0.07, 4, 0.07, 0.28)
    drips(0, y, 4, 5, 0.1)
  }
  const pane = (x, y, w, h, top = '#6f8793', low = '#2b3a42', of = GLASS) => {
    const f = g.createLinearGradient(0, size - (y + h) * Y, 0, size - y * Y)
    f.addColorStop(0, top)
    f.addColorStop(1, low)
    r(x, y, w, h, f, of)
  }
  // a window: hole, frame, n panes
  const sash = (x, y, w, h, n = 2, frame = '#d9dcda', o = {}) => {
    r(x - 0.05, y - 0.05, w + 0.1, h + 0.1, frame)
    const pw = (w - 0.04 * (n - 1)) / n
    for (let i = 0; i < n; i++) {
      pane(x + i * (pw + 0.04), y, pw, h, o.top, o.low)
      if (o.curtain && rnd() < o.curtain) shade(x + i * (pw + 0.04) + rnd() * pw * 0.4, y, pw * (0.3 + rnd() * 0.3), h, -0.22)
    }
    if (o.bar) r(x, y + h * o.bar, w, 0.04, frame)
    fade(x, y + h * 0.6, w, h * 0.4, 0.42)
  }
  // a concrete eyebrow over an opening and a sill under it
  const brow = (x, y, w) => {
    r(x - 0.1, y, w + 0.2, 0.09, grey(1), PAINT)
    fade(x - 0.1, y - 0.3, w + 0.2, 0.3, 0.42)
  }
  const sill = (x, y, w) => {
    r(x - 0.08, y - 0.08, w + 0.16, 0.08, grey(0.98), PAINT)
    shade(x - 0.08, y - 0.12, w + 0.16, 0.04, 0.3)
    drips(x, y - 0.1, w, 6)
  }
  const slats = (x, y, w, h, color, pitch = 0.075, dark = 0.34) => {
    r(x, y, w, h, color)
    for (let q = y; q < y + h - 0.01; q += pitch) {
      shade(x, q, w, pitch * 0.34, dark)
      shade(x, q + pitch * 0.72, w, pitch * 0.2, -0.16)
    }
  }
  const louvre = (x, y, w, h, color, leaves = 2) => {
    const lw = w / leaves
    for (let i = 0; i < leaves; i++) {
      r(x + i * lw, y, lw, h, color)
      shade(x + i * lw, y, 0.025, h, 0.4)
      for (const [q, k] of [[y + 0.07, h * 0.42], [y + h * 0.5 + 0.03, h * 0.5 - 0.1]]) slats(x + i * lw + 0.07, q, lw - 0.14, k, color, 0.07, 0.3)
    }
  }
  const roller = (color, y = 0, x = 0.16, w = 3.68, to = 2.95) => {
    slats(x, y, w, to - y, color, 0.105, 0.2)
    r(x, y, w, 0.09, '#5d6062')
    r(x + w / 2 - 0.09, y + 0.12, 0.18, 0.1, '#3b3d3f')
    fade(x, to - 0.5, w, 0.5, 0.38)
    for (let i = 0; i < 7; i++) fade(x + rnd() * w, y + rnd(), 0.05 + rnd() * 0.3, 0.5 + rnd() * 1.4, 0.07, '80,50,20')
  }
  // columns on both sides and the beam over a ground floor
  const portal = (v = 0.95) => {
    r(0, 0, 0.16, 3.4, grey(v), PAINT)
    r(3.84, 0, 0.16, 3.4, grey(v), PAINT)
    r(0, 2.95, 4, 0.45, grey(1), PAINT)
    shade(0.16, 0, 0.03, 2.95, 0.3)
    fade(0, 0, 4, 0.5, 0)
    shade(0, 0, 0.16, 0.3, 0.18)
    shade(3.84, 0, 0.16, 0.3, 0.18)
  }
  // a room seen from the street: dim, with a floor that comes towards you and a tube on the ceiling
  const room = (back = '#8c8573', floor = '#6e685d', x = 0.16, w = 3.68, h = 2.95) => {
    r(x, 0, w, h, '#3a342d', LIT)
    shape([[x + 0.5, 0.55], [x + w - 0.5, 0.55], [x + w - 0.5, 2.45], [x + 0.5, 2.45]], back, LIT)
    shape([[x, 0], [x + w, 0], [x + w - 0.5, 0.55], [x + 0.5, 0.55]], floor, LIT)
    shape([[x, h], [x + w, h], [x + w - 0.5, 2.45], [x + 0.5, 2.45]], '#4c463e', LIT)
    r(x + w * 0.3, 2.52, w * 0.4, 0.07, '#ffffff', '#00f')
    fade(x, h - 0.7, w, 0.7, 0.5)
  }
  const GOODS = ['#c8402f', '#e0a42c', '#3f7fb0', '#f0ead8', '#4f9a58', '#d9d4c5', '#8a4f7d', '#e37a35', '#2f5d8a', '#e8d15a', '#b9302a', '#7fb7c9']
  const shelf = (x, y, w, h, rows, tones = GOODS) => {
    r(x, y, w, h, '#4d463c', LIT)
    const rh = h / rows
    for (let k = 0; k < rows; k++) {
      let q = x + 0.03
      while (q < x + w - 0.08) {
        const bw = 0.06 + rnd() * 0.14,
          bh = rh * (0.45 + rnd() * 0.4)
        r(q, y + k * rh + 0.03, min(bw, x + w - 0.03 - q), bh, any(tones), LIT)
        q += bw + 0.012
      }
      r(x, y + k * rh, w, 0.03, '#b9b2a2', LIT)
    }
  }
  const plant = (x, w = 0.4, h = 0.8) => {
    r(x + w * 0.2, 0, w * 0.6, h * 0.35, any(['#a4573a', '#8d8a82', '#5f7480']))
    for (let i = 0; i < 26; i++) round(x + rnd() * w, h * (0.35 + rnd() * 0.65), 0.05 + rnd() * 0.07, 0.04 + rnd() * 0.06, any(['#3d6b35', '#55853f', '#2f5a30', '#6f9a48']))
  }
  const balusters = (y, h, color = '#f1efe8') => {
    // (behind it: whatever is there already, in its shadow)
    shade(0, y, 4, h, 0.35)
    for (let x = 0.1; x < 3.98; x += 0.2) {
      r(x, y + 0.1, 0.05, h - 0.2, color)
      round(x + 0.025, y + h * 0.36, 0.055, h * 0.17, color)
    }
    r(0, y, 4, 0.1, color)
    r(0, y + h - 0.12, 4, 0.12, color)
    shade(0, y + h - 0.15, 4, 0.03, 0.4)
  }
  const cooler = (x, y) => {
    shade(x + 0.05, y - 0.14, 0.86, 0.72, 0.3)
    r(x, y, 0.84, 0.58, '#d8d7cf')
    round(x + 0.31, y + 0.29, 0.245, 0.24, '#4a4d4f')
    for (let i = 0; i < 5; i++) line(x + 0.08, y + 0.09 + i * 0.1, x + 0.55, y + 0.09 + i * 0.1, 0.012, '#b9bab6')
    r(x + 0.63, y + 0.05, 0.15, 0.48, '#c3c3bb')
    r(x + 0.04, y - 0.05, 0.06, 0.05, '#6b6a64')
    r(x + 0.72, y - 0.05, 0.06, 0.05, '#6b6a64')
    drip(x + 0.6, y - 0.05, 1.1, 0.07, 0.3)
    line(x + 0.8, y + 0.5, x + 0.8, y + 1.3, 0.05, '#cfcdc4')
  }
  const cage = (x, y, w, h, color = '#e4e6e3', step = 0.13) => {
    for (let q = x; q <= x + w + 0.001; q += step) r(q, y, 0.022, h, color)
    for (const q of [0, 0.33, 0.66, 1]) r(x, y + (h - 0.03) * q, w, 0.03, color)
    shade(x, y - 0.06, w, 0.06, 0.35)
  }
  const T_ = {
    // ---- shops at street level
    roll: () => (wall(), roller('#a7abab'), portal()),
    rollBlue: () => (wall(), roller('#8fa3ad'), portal()),
    rollCream: () => (wall(), roller('#c9c1ab'), portal()),
    fold() {
      // a folding steel gate, half of it pushed aside, a room behind
      wall()
      room('#a39a84', '#7f786a')
      shelf(0.75, 0.55, 1.1, 1.5, 4)
      r(2.2, 0.55, 0.9, 1.0, '#6d5136')
      for (let x = 0.16; x < 3.84; x += x > 2.7 ? 0.045 : 0.12) r(x, 0, 0.025, 2.8, '#c4c1b6')
      for (let x = 0.16; x < 2.7; x += 0.24) for (const y of [0.1, 0.9, 1.7]) {
        line(x, y, x + 0.24, y + 0.8, 0.014, '#aeaba0')
        line(x + 0.24, y, x, y + 0.8, 0.014, '#aeaba0')
      }
      r(0.16, 2.78, 3.68, 0.1, '#8f8c82')
      fade(0.16, 2.3, 3.68, 0.6, 0.45)
      portal()
    },
    goods() {
      wall()
      room()
      shelf(0.2, 0.15, 0.95, 2.1, 6)
      shelf(2.85, 0.15, 0.95, 2.1, 6)
      shelf(1.2, 0.6, 1.6, 1.6, 5)
      r(1.35, 0, 1.3, 0.8, '#b8b0a0')
      r(1.35, 0.78, 1.3, 0.05, '#e4e0d4')
      for (let i = 0; i < 9; i++) r(0.3 + rnd() * 3.2, 2.15 + rnd() * 0.3, 0.1 + rnd() * 0.12, 0.35, any(GOODS))
      fade(0.16, 2.2, 3.68, 0.75, 0.42)
      portal()
    },
    boxes() {
      // a wholesaler: cartons and sacks out to the pavement
      wall()
      room('#9b9482')
      for (let k = 0; k < 4; k++) for (let x = 0.2; x < 1.7; x += 0.38) r(x + rnd() * 0.04, k * 0.36, 0.35, 0.34, any(['#b48a56', '#c39a66', '#a67c4a', '#d0b28a']))
      for (let k = 0; k < 3; k++) for (let x = 2.4; x < 3.7; x += 0.46) r(x, k * 0.27, 0.43, 0.25, any(['#e4dfd0', '#d8cfb6', '#efe9dc']))
      shelf(1.75, 0.55, 0.6, 1.6, 4)
      for (let i = 0; i < 8; i++) shade(0.2 + rnd() * 1.4, rnd() * 1.4, 0.3, 0.02, 0.25)
      fade(0.16, 2.1, 3.68, 0.85, 0.45)
      portal()
    },
    glass() {
      wall()
      r(0.16, 0, 3.68, 2.95, '#c9ccca')
      for (let i = 0; i < 4; i++) pane(0.22 + i * 0.91, 0.12, 0.85, 2.15, '#7f939c', '#3c4a50')
      for (let i = 0; i < 4; i++) pane(0.22 + i * 0.91, 2.35, 0.85, 0.52, '#8a9ea7', '#5a6a71')
      r(1.96, 0.9, 0.03, 0.5, '#efefec')
      r(2.05, 0.9, 0.03, 0.5, '#efefec')
      for (const [x, w, h, c] of [[0.3, 0.5, 0.7, '#e6e1d2'], [3.05, 0.55, 0.75, '#d8493a'], [0.36, 0.38, 0.4, '#3f7fb0']]) r(x, 0.9 + rnd() * 0.3, w, h, c)
      r(0.22, 0.62, 3.58, 0.09, 'rgba(255,255,255,0.55)', null)
      fade(0.16, 2.3, 3.68, 0.65, 0.35)
      portal()
    },
    food() {
      // a restaurant open to the street: tiled wall, menu, steel tables, plastic stools, the cart in front
      wall()
      room('#cbd6c4', '#a49d90')
      for (let x = 0.7; x < 3.3; x += 0.2) shade(x, 0.55, 0.012, 1.9, 0.12)
      for (let y = 0.6; y < 2.4; y += 0.2) shade(0.66, y, 2.68, 0.012, 0.12)
      r(1.0, 1.6, 0.8, 0.6, '#f3e6bd')
      for (let i = 0; i < 5; i++) r(1.06, 1.68 + i * 0.1, 0.4 + rnd() * 0.25, 0.035, '#9a3a2c')
      r(2.2, 1.65, 0.7, 0.5, '#c8402f')
      for (const x of [1.95, 2.95]) {
        r(x, 0.62, 0.8, 0.05, '#dfe3e4')
        r(x + 0.36, 0.1, 0.06, 0.52, '#9aa0a3')
        for (const d of [-0.12, 0.62]) r(x + d, 0.05, 0.26, 0.36, any(['#c9302a', '#2f6db0', '#c9302a']))
      }
      r(0.25, 0.1, 1.35, 0.75, '#bfc5c7')
      pane(0.25, 0.85, 1.35, 0.55, '#a9b7b9', '#6f7f80')
      for (let i = 0; i < 6; i++) round(0.4 + i * 0.2, 1.0, 0.07, 0.12, any(['#b4562e', '#c98a45', '#8f3f24']))
      r(0.2, 1.4, 1.45, 0.06, '#8d9395')
      fade(0.16, 2.25, 3.68, 0.7, 0.4)
      portal()
    },
    half() {
      wall()
      room('#857c6a')
      shelf(0.6, 0.55, 1.5, 1.2, 3)
      r(2.4, 0.1, 1.1, 0.75, '#7a5a3a')
      roller('#9fa5a6', 1.55)
      portal()
    },
    home() {
      // somebody lives here: folding glass doors behind a grille, flower pots
      wall()
      r(0.16, 0, 3.68, 2.95, '#e2e0d8')
      for (let i = 0; i < 4; i++) pane(0.24 + i * 0.9, 0.35, 0.8, 1.95, '#64757c', '#2f3b40')
      for (let i = 0; i < 4; i++) {
        r(0.24 + i * 0.9, 0.08, 0.8, 0.25, '#cfcabd')
        pane(0.24 + i * 0.9, 2.4, 0.8, 0.45, '#75878e', '#48565c')
      }
      cage(0.2, 0.35, 3.6, 2.4, '#bdbdb4', 0.15)
      plant(0.2)
      plant(3.3, 0.45, 1.0)
      plant(0.65, 0.3, 0.5)
      fade(0.16, 2.3, 3.68, 0.65, 0.35)
      portal()
    },
    // ---- shops whose name is known (OpenStreetMap): their fronts say what they are
    gold() {
      wall()
      r(0.16, 0, 3.68, 2.95, '#8e1512')
      r(0.4, 0.95, 3.2, 1.6, '#c0211c', LIT)
      for (let k = 0; k < 4; k++) for (let x = 0.5; x < 3.45; x += 0.11) round(x + 0.03, 1.1 + k * 0.38, 0.035, 0.12, any(['#ffcf4a', '#f3b52c', '#ffe08a']), '#00f')
      r(0.3, 0, 3.4, 0.8, '#a8201a')
      pane(0.35, 0.78, 3.3, 0.22, '#ffe9a8', '#e0a030', '#00f')
      for (const x of [0.16, 3.6]) r(x, 0, 0.24, 2.95, '#d8a02c')
      r(0.16, 2.7, 3.68, 0.25, '#d8a02c')
      portal()
    },
    seven() {
      wall()
      r(0.16, 0, 3.68, 2.95, '#e9ecec')
      for (let i = 0; i < 4; i++) pane(0.22 + i * 0.91, 0.1, 0.86, 2.0, '#dfeceb', '#93aaa8')
      for (let i = 0; i < 4; i++) if (i !== 2) for (let k = 0; k < 4; k++) for (let q = 0; q < 6; q++) r(0.26 + i * 0.91 + q * 0.13, 0.25 + k * 0.38, 0.1, 0.24, any(GOODS), LIT)
      r(0, 2.2, 4, 0.14, '#ee7f1b', '#00c')
      r(0, 2.36, 4, 0.14, '#d8292f', '#00c')
      r(0, 2.52, 4, 0.14, '#0b8457', '#00c')
      r(0, 2.66, 4, 0.74, '#f7f7f4', '#00c')
    },
    mart() {
      wall()
      r(0.16, 0, 3.68, 2.95, '#eef0ee')
      for (let i = 0; i < 4; i++) pane(0.22 + i * 0.91, 0.1, 0.86, 2.2, '#dfeceb', '#8fa7a4')
      for (let i = 0; i < 4; i++) if (i !== 1) for (let k = 0; k < 4; k++) for (let q = 0; q < 6; q++) r(0.26 + i * 0.91 + q * 0.13, 0.22 + k * 0.42, 0.11, 0.26, any(GOODS), LIT)
      for (let i = 0; i < 4; i++) r(0.22 + i * 0.91, 1.98, 0.86, 0.3, i % 2 ? '#f2f4f0' : '#d8493a', LIT)
      r(0.16, 2.4, 3.68, 0.55, '#f7f7f4', '#00c')
      portal()
    },
    bank() {
      wall()
      r(0.16, 0, 3.68, 2.95, '#b8c0c4')
      for (let i = 0; i < 3; i++) pane(0.22 + i * 0.9, 0.1, 0.85, 2.75, '#7fa0b4', '#34505f')
      for (const x of [2.95, 3.38]) {
        r(x, 0.1, 0.4, 1.9, '#d5dadd')
        pane(x + 0.07, 1.2, 0.26, 0.24, '#cfe8f5', '#6fa6c4')
        r(x + 0.07, 0.95, 0.26, 0.14, '#4a5054')
      }
      portal()
    },
    cafe() {
      wall()
      r(0.16, 0, 3.68, 2.95, '#4a382c')
      pane(0.3, 0.7, 1.9, 1.95, '#a88f6a', '#4e4032')
      pane(2.4, 0.1, 1.25, 2.55, '#a08a68', '#4a3d30')
      for (let i = 0; i < 3; i++) round(0.7 + i * 0.55, 2.2, 0.09, 0.09, '#fff0c0', '#00f')
      r(0.3, 0.62, 1.9, 0.08, '#8d6a48')
      plant(0.2, 0.35, 0.7)
      plant(2.05, 0.35, 0.9)
      portal()
    },
    // ---- the floors above them
    louvre() {
      wall()
      slab(0)
      brow(0.35, 2.75, 3.3)
      for (const x of [0.4, 2.12]) {
        slats(x, 2.32, 1.48, 0.36, '#5b4a3a', 0.09)
        louvre(x, 0.92, 1.48, 1.34, '#7b5a41')
      }
      sill(0.35, 0.92, 3.3)
    },
    slide() {
      wall()
      slab(0)
      brow(0.4, 2.62, 3.2)
      sash(0.45, 1.0, 3.1, 1.55, 4, '#cfd3d2', { curtain: 0.5, bar: 0.72 })
      sill(0.4, 1.0, 3.2)
    },
    balcony() {
      // a deep balcony in the shade, door and window behind, steel railing
      wall()
      r(0.12, 0.12, 3.76, 2.75, grey(0.5), PAINT)
      fade(0.12, 1.4, 3.76, 1.5, 0.5)
      sash(0.5, 1.0, 1.4, 1.3, 2, '#a9a294', { curtain: 0.4 })
      r(2.3, 0.15, 0.95, 2.2, '#6e4d35')
      r(2.38, 1.3, 0.34, 0.9, '#59402c')
      r(2.82, 1.3, 0.34, 0.9, '#59402c')
      for (let i = 0; i < 4; i++) r(0.5 + rnd() * 2.4, 1.3 + rnd() * 0.5, 0.25, 0.5, any(['#c9d6dd', '#d88a7a', '#e9e2cf', '#5f86a8']))
      r(0, 0, 4, 0.14, grey(1), PAINT)
      for (let x = 0.1; x < 3.95; x += 0.125) r(x, 0.14, 0.024, 0.85, '#3f4245')
      r(0, 0.96, 4, 0.05, '#34373a')
      shade(0, -0.02, 4, 0.05, 0.3)
    },
    cage() {
      wall()
      slab(0)
      sash(0.75, 1.0, 2.5, 1.4, 3, '#b9bab4', { curtain: 0.4 })
      cage(0.6, 0.88, 2.8, 1.65)
      sill(0.6, 0.88, 2.8)
      drips(0.6, 0.8, 2.8, 8, 0.2)
    },
    fins() {
      // the modern style of the sixties: upright concrete blades
      wall()
      slab(0, 0.3)
      pane(0.1, 0.6, 3.8, 2.2, '#5d717a', '#2f3e45')
      r(0.1, 1.68, 3.8, 0.06, '#c3c5c0')
      for (let x = 0; x < 4; x += 0.5) {
        r(x, 0.3, 0.14, 2.8, grey(1.0), PAINT)
        shade(x + 0.14, 0.6, 0.1, 2.2, 0.38)
      }
      r(0, 2.8, 4, 0.6, grey(0.98), PAINT)
      drips(0, 0.6, 4, 9)
    },
    blocks() {
      // air bricks beside a window
      wall()
      slab(0)
      for (let i = 0; i < 6; i++) for (let k = 0; k < 9; k++) {
        r(0.35 + i * 0.22, 0.6 + k * 0.22, 0.2, 0.2, grey(0.93), PAINT)
        r(0.39 + i * 0.22, 0.64 + k * 0.22, 0.12, 0.12, '#35302a')
      }
      sash(2.05, 1.0, 1.5, 1.4, 2, '#d5d6d0', { curtain: 0.5 })
      brow(2.0, 2.5, 1.6)
      sill(2.0, 1.0, 1.6)
    },
    arches() {
      // an arch over the whole bay and a white balustrade
      wall()
      r(0.2, 0.1, 3.6, 1.9, grey(0.48), PAINT)
      for (const [ctx, c] of [[g, grey(0.48)], [m, PAINT]]) {
        ctx.fillStyle = c
        ctx.beginPath()
        ctx.ellipse(2 * X, size - 2.0 * Y, 1.8 * X, 1.0 * Y, 0, Math.PI, 2 * Math.PI)
        ctx.fill()
      }
      g.strokeStyle = '#f4f2ea'
      m.strokeStyle = OWN
      for (const ctx of [g, m]) {
        ctx.lineWidth = 0.09 * X
        ctx.beginPath()
        ctx.ellipse(2 * X, size - 2.0 * Y, 1.84 * X, 1.04 * Y, 0, Math.PI, 2 * Math.PI)
        ctx.stroke()
      }
      sash(0.6, 0.9, 1.2, 1.4, 2, '#8d877a', { curtain: 0.3 })
      r(2.2, 0.15, 0.9, 2.1, '#5f4430')
      fade(0.2, 1.4, 3.6, 1.5, 0.3)
      balusters(0.08, 0.95)
      r(0, 0, 4, 0.1, grey(1), PAINT)
    },
    grey() {
      // done up lately: dark glass in a grey surround
      wall(1)
      r(0.15, 0.25, 3.7, 2.8, '#5e6467')
      sash(0.35, 0.5, 3.3, 2.3, 3, '#33383b', { top: '#7f9aa8', low: '#30434e', bar: 0.3 })
      slab(0, 0.1)
    },
    cooler() {
      wall(0.98)
      slab(0)
      sash(0.4, 1.1, 1.7, 1.35, 2, '#c5c7c2', { curtain: 0.7 })
      sill(0.35, 1.1, 1.8)
      cooler(2.55, 1.7)
      cooler(2.75, 0.55)
      drips(0.3, 0.9, 3.3, 9, 0.2)
    },
    closed() {
      wall(0.95)
      slab(0)
      for (let i = 0; i < 6; i++) r(0.6 + i * 0.47, 0.95, 0.44, 1.6, any(['#8a7a66', '#94836c', '#7c6d5a', '#a08e74']))
      r(0.55, 1.6, 2.9, 0.06, '#5d5142')
      brow(0.5, 2.6, 3)
      sill(0.5, 0.95, 3)
      drips(0.3, 2.6, 3.4, 12, 0.22)
    },
    cage2() {
      wall(0.97)
      slab(0)
      r(0.45, 0.8, 3.1, 1.85, '#3a3732')
      for (let i = 0; i < 6; i++) r(0.6 + rnd() * 2.6, 1.2 + rnd() * 0.5, 0.25, 0.6, any(['#d9d2c0', '#b55b4a', '#6f8fae', '#e6dcc8', '#7d9a6e']))
      plant(0.5, 0.4, 1.4)
      cage(0.4, 0.75, 3.2, 1.95, '#6e7476', 0.12)
      r(0.35, 2.68, 3.3, 0.1, '#8a4f3a')
      drips(0.4, 0.75, 3.2, 10, 0.24)
    },
    // ---- the old shophouses of ถนนนิพัทธ์อุทิศ 1: mouldings, sky-blue shutters
    blue() {
      wall()
      r(0, 0, 4, 0.34, grey(1.02), PAINT)
      shade(0, 0.3, 4, 0.05, 0.25)
      for (const x of [0, 3.72]) {
        r(x, 0.34, 0.28, 2.8, grey(1.04), PAINT)
        shade(x + (x ? -0.05 : 0.28), 0.34, 0.05, 2.8, 0.22)
      }
      r(0.75, 0.86, 2.5, 1.62, grey(1.06), PAINT)
      for (let i = 0; i < 4; i++) i === 1 || i === 2 ? pane(0.85 + i * 0.58, 0.95, 0.54, 1.42, '#46535a', '#23292d') : louvre(0.85 + i * 0.58, 0.95, 0.54, 1.42, '#4f9fbf', 1)
      r(0.85 + 0.58, 1.95, 1.12, 0.05, '#4f9fbf')
      r(0.85 + 1.13, 0.95, 0.05, 1.42, '#4f9fbf')
      shape([[0.7, 2.58], [3.3, 2.58], [2, 3.0]], grey(1.05), PAINT)
      shape([[1.05, 2.63], [2.95, 2.63], [2, 2.92]], grey(0.86), PAINT)
      sill(0.75, 0.9, 2.5)
      r(0, 3.12, 4, 0.28, grey(1.05), PAINT)
      shade(0, 3.08, 4, 0.05, 0.3)
    },
    blue2() {
      wall()
      r(0, 0, 4, 0.34, grey(1.02), PAINT)
      shade(0, 0.3, 4, 0.05, 0.25)
      for (const x of [0.45, 1.6, 2.75]) {
        r(x - 0.06, 0.8, 0.92, 1.75, grey(1.05), PAINT)
        louvre(x, 0.9, 0.8, 1.35, x === 1.6 ? '#5aa9c6' : '#4f9fbf')
        round(x + 0.4, 2.28, 0.4, 0.24, '#8fb6c2', GLASS)
        r(x, 2.22, 0.8, 0.05, '#4f9fbf')
      }
      sill(0.4, 0.86, 3.2)
      r(0, 3.12, 4, 0.28, grey(1.05), PAINT)
      shade(0, 3.08, 4, 0.05, 0.3)
    },
    // ---- the blind sides and the backs
    frame() {
      // the concrete frame shows, the rest is plastered brick
      wall(0.94)
      r(0, 0, 0.22, 3.4, grey(0.86), PAINT)
      r(0, 3.12, 4, 0.28, grey(0.86), PAINT)
      shade(0.22, 0, 0.02, 3.12, 0.16)
      shade(0.22, 3.1, 3.78, 0.02, 0.16)
      for (let i = 0; i < 12; i++) drip(rnd() * 4, 3.1, 0.6 + rnd() * 2.2, 0.05 + rnd() * 0.25, 0.12)
    },
    stains() {
      wall(0.96)
      for (let i = 0; i < 16; i++) drip(rnd() * 4, 3.4, 0.8 + rnd() * 2.6, 0.04 + rnd() * 0.3, 0.13)
      for (let i = 0; i < 5; i++) round(rnd() * 4, rnd() * 3, 0.2 + rnd() * 0.4, 0.15 + rnd() * 0.3, 'rgba(255,255,255,0.1)', null)
    },
    vents() {
      wall(0.96)
      sash(1.55, 1.7, 0.9, 0.7, 2, '#b9b8b0')
      sill(1.5, 1.7, 1)
      line(0.35, 0, 0.35, 3.4, 0.07, '#b9b6aa')
      for (let i = 0; i < 9; i++) drip(rnd() * 4, 3.4, 0.6 + rnd() * 1.6, 0.05 + rnd() * 0.2, 0.12)
    },
    pipes() {
      wall(0.95)
      sash(0.5, 1.2, 1.2, 1.1, 2, '#b5b3a8')
      cage(0.42, 1.1, 1.36, 1.3, '#8d9090', 0.14)
      sash(2.5, 1.7, 0.7, 0.55, 1, '#b5b3a8')
      line(3.55, 0, 3.55, 3.4, 0.09, '#c9c6ba')
      line(2.2, 0.4, 3.55, 0.6, 0.06, '#c9c6ba')
      drips(0.3, 3.4, 3.4, 12, 0.22)
    },
    kitchen() {
      wall(0.93)
      r(0.5, 0, 0.9, 2.1, '#74808a')
      shade(0.5, 0, 0.03, 2.1, 0.4)
      sash(2.0, 1.2, 1.4, 1.0, 2, '#a8a69c')
      cooler(2.3, 2.45)
      line(1.7, 0, 1.7, 3.4, 0.08, '#bdbab0')
      drips(0.3, 3.4, 3.4, 10, 0.2)
    },
    bars() {
      wall(0.95)
      for (const x of [0.4, 2.3]) {
        sash(x, 1.1, 1.3, 1.25, 2, '#b8b7ae', { curtain: 0.5 })
        cage(x - 0.06, 1.04, 1.42, 1.38, '#9a9d9c', 0.12)
        sill(x, 1.1, 1.3)
      }
      drips(0.2, 3.4, 3.6, 10, 0.18)
    },
    // ---- houses
    hWindow() {
      wall()
      fade(0, 2.7, 4, 0.7, 0.3)
      brow(0.75, 2.4, 2.5)
      sash(0.8, 0.95, 2.4, 1.4, 4, '#ece9e0', { curtain: 0.8 })
      sill(0.8, 0.95, 2.4)
      r(0, 0, 4, 0.3, grey(0.78), PAINT)
    },
    hDoor() {
      wall()
      fade(0, 2.7, 4, 0.7, 0.3)
      r(0.5, 0, 1.0, 2.2, '#6b4a33')
      for (const y of [0.25, 1.25]) for (const x of [0.6, 1.05]) r(x, y, 0.35, 0.8, '#573a27')
      r(0.42, 0, 0.08, 2.28, '#e4dfd2')
      r(1.5, 0, 0.08, 2.28, '#e4dfd2')
      r(0.42, 2.2, 1.16, 0.08, '#e4dfd2')
      sash(2.1, 0.95, 1.4, 1.25, 2, '#ece9e0', { curtain: 0.8 })
      sill(2.1, 0.95, 1.4)
      r(1.6, 0, 2.4, 0.3, grey(0.78), PAINT)
      r(0, 0, 0.42, 0.3, grey(0.78), PAINT)
    },
    hSlide() {
      wall()
      fade(0, 2.6, 4, 0.8, 0.35)
      sash(0.55, 0.1, 2.9, 2.15, 4, '#cfd2cf', { curtain: 0.9 })
      cage(0.5, 0.1, 3.0, 2.2, '#e9e8e2', 0.24)
      plant(0.1, 0.4, 0.8)
      plant(3.5, 0.4, 1.0)
    },
    hPlain() {
      wall()
      fade(0, 2.7, 4, 0.7, 0.3)
      sash(1.5, 1.75, 0.9, 0.5, 2, '#ece9e0')
      cooler(2.6, 0.5)
      r(0, 0, 4, 0.3, grey(0.78), PAINT)
      drips(0.2, 2.6, 3.5, 5, 0.1)
    },
    hGate() {
      // the garage under the house
      wall()
      r(0.3, 0, 3.4, 2.4, '#38332d')
      r(0.7, 0.2, 2.6, 0.55, '#8f959a')
      pane(1.0, 0.72, 2.0, 0.45, '#5e6d75', '#38434a')
      for (const x of [0.95, 2.75]) round(x + 0.15, 0.22, 0.24, 0.24, '#1b1b1c')
      for (let x = 0.3; x < 3.7; x += 0.14) r(x, 0, 0.025, 2.0, '#bfbfb8')
      r(0.3, 1.95, 3.4, 0.05, '#bfbfb8')
      r(0.3, 0.9, 3.4, 0.05, '#bfbfb8')
      fade(0.3, 1.8, 3.4, 0.6, 0.5)
    },
    hUp() {
      wall()
      fade(0, 2.6, 4, 0.8, 0.34)
      slab(0, 0.12)
      sash(0.85, 0.95, 2.3, 1.35, 4, '#ece9e0', { curtain: 0.9 })
      brow(0.8, 2.36, 2.4)
      sill(0.8, 0.95, 2.4)
    },
    hUp2() {
      wall()
      fade(0, 2.6, 4, 0.8, 0.34)
      r(0.3, 0.1, 3.4, 2.4, grey(0.55), PAINT)
      sash(0.8, 0.2, 2.2, 1.95, 4, '#e4e2d9', { curtain: 0.8 })
      balusters(0.05, 0.85)
    },
    hWood() {
      // the upper floor of an old Thai house: planks, wooden shutters
      wall()
      for (let y = 0; y < 3.4; y += 0.17) {
        r(0, y, 4, 0.17, any(['#8a6545', '#7e5b3d', '#94704e', '#85603f']))
        shade(0, y, 4, 0.03, 0.38)
      }
      for (const x of [0.5, 2.2]) {
        r(x - 0.06, 0.85, 1.42, 1.5, '#b08a60')
        louvre(x, 0.92, 1.3, 1.36, '#6b4a30')
      }
      fade(0, 2.6, 4, 0.8, 0.42)
    },
    hWood2() {
      wall()
      for (let x = 0; x < 4; x += 0.2) {
        r(x, 0, 0.2, 3.4, any(['#a89a80', '#9c8e74', '#b3a58a', '#a2947a']))
        shade(x, 0, 0.025, 3.4, 0.32)
      }
      r(0.9, 0.85, 2.2, 1.5, '#d9d2bf')
      for (let i = 0; i < 3; i++) louvre(0.98 + i * 0.7, 0.93, 0.62, 1.34, '#6d8f86', 1)
      fade(0, 2.6, 4, 0.8, 0.4)
    },
    // ---- hotels and flats
    hotel() {
      wall()
      r(0.25, 0.2, 3.5, 2.6, grey(0.5), PAINT)
      sash(0.45, 0.25, 2.3, 2.1, 3, '#c5c8c6', { curtain: 0.8, top: '#8aa0ab' })
      fade(0.25, 1.8, 3.5, 1.0, 0.45)
      r(0, 0, 4, 0.2, grey(1.05), PAINT)
      r(0.1, 0.2, 3.8, 0.75, grey(0.98), PAINT)
      shade(0.1, 0.92, 3.8, 0.04, -0.25)
      cooler(2.9, 0.98)
      shade(0, 0, 4, 0.03, 0.25)
    },
    grid() {
      wall()
      for (const x of [0.4, 2.3]) {
        sash(x, 0.85, 1.3, 1.6, 2, '#aeb2b1', { curtain: 0.8, top: '#8ea3ad' })
        sill(x, 0.85, 1.3)
      }
      r(0, 0, 4, 0.14, grey(1.05), PAINT)
      r(1.88, 0, 0.24, 3.4, grey(1.04), PAINT)
      shade(2.12, 0, 0.03, 3.4, 0.2)
    },
    pane() {
      r(0, 0, 4, 3.4, '#8d999f')
      for (let i = 0; i < 4; i++) {
        pane(i + 0.03, 0.9, 0.94, 2.46, '#86a5b8', '#4d6c80')
        pane(i + 0.03, 0.04, 0.94, 0.82, '#5f7f92', '#46606f')
      }
    },
    // ---- schools, offices, hospitals
    corridor() {
      // the open gallery along every floor of a Thai school
      wall()
      r(0.18, 0.1, 3.82, 2.75, grey(0.56), PAINT)
      r(0.5, 0.15, 0.95, 2.1, '#5d7f93')
      sash(1.75, 1.05, 1.9, 1.2, 3, '#d9d8d0', { curtain: 0.3 })
      fade(0.18, 1.5, 3.82, 1.4, 0.5)
      r(0, 0, 4, 0.95, grey(1.0), PAINT)
      for (let x = 0.4; x < 3.9; x += 0.3) r(x, 0.3, 0.14, 0.4, grey(0.55), PAINT)
      shade(0, 0.9, 4, 0.05, -0.3)
      r(0, 0, 0.2, 3.4, grey(1.02), PAINT)
      shade(0.2, 0.95, 0.05, 1.9, 0.3)
    },
    corridor2() {
      wall()
      r(0.18, 0.1, 3.82, 2.75, grey(0.56), PAINT)
      sash(0.45, 1.05, 1.5, 1.2, 2, '#d9d8d0', { curtain: 0.3 })
      sash(2.2, 1.05, 1.5, 1.2, 2, '#d9d8d0', { curtain: 0.3 })
      fade(0.18, 1.5, 3.82, 1.4, 0.5)
      for (let x = 0.24; x < 3.98; x += 0.13) r(x, 0.12, 0.03, 0.85, '#6d86a0')
      r(0.18, 0.95, 3.82, 0.06, '#54708c')
      r(0, 0, 4, 0.13, grey(1.02), PAINT)
      r(0, 0, 0.2, 3.4, grey(1.02), PAINT)
      shade(0.2, 0.95, 0.05, 1.9, 0.3)
    },
    ribbon() {
      wall()
      sash(0, 1.0, 4, 1.4, 5, '#c9cecd', { top: '#8aa4b0', low: '#3a525f', curtain: 0.4 })
      r(0, 2.45, 4, 0.14, grey(1.08), PAINT)
      fade(0, 2.05, 4, 0.4, 0.4)
      r(0, 0.88, 4, 0.1, grey(1.05), PAINT)
      drips(0, 0.88, 4, 8, 0.1)
    },
    // ---- sheds
    sheet() {
      wall()
      for (let x = 0; x < 4; x += 0.2) {
        shade(x, 0, 0.05, 3.4, 0.2)
        shade(x + 0.1, 0, 0.05, 3.4, -0.18)
      }
      shade(0, 1.68, 4, 0.03, 0.28)
      for (let i = 0; i < 9; i++) fade(rnd() * 4, rnd() * 2, 0.05 + rnd() * 0.12, 0.6 + rnd() * 1.2, 0.2, '110,60,25')
    },
    sheet2() {
      T_.sheet()
      for (let i = 0; i < 5; i++) r(0.5 + i * 0.62, 2.2, 0.55, 0.6, '#7c8a8c', GLASS)
      r(0.45, 2.15, 3.15, 0.05, '#6c7476')
    },
    sheetDoor() {
      T_.sheet()
      slats(0.4, 0, 3.2, 2.9, '#93a0a8', 0.12, 0.2)
      r(0.3, 0, 0.1, 3.0, '#5a6063')
      r(3.6, 0, 0.1, 3.0, '#5a6063')
      r(0.3, 2.9, 3.4, 0.12, '#5a6063')
    },
    // ---- temples
    wat() {
      wall(1)
      r(0, 0, 4, 0.5, '#b8926a')
      r(0, 0.5, 4, 0.1, '#d9a93a')
      r(1.15, 0.85, 1.7, 1.75, '#d9a93a')
      r(1.32, 0.95, 1.36, 1.5, '#8f1f18')
      r(1.98, 0.95, 0.04, 1.5, '#d9a93a')
      for (const x of [1.42, 2.1]) for (const y of [1.1, 1.75]) {
        r(x, y, 0.48, 0.5, '#a82a20')
        round(x + 0.24, y + 0.25, 0.12, 0.14, '#e3b64a')
      }
      shape([[1.05, 2.6], [2.95, 2.6], [2.35, 2.95], [2.0, 3.3], [1.65, 2.95]], '#d9a93a')
      shape([[1.4, 2.65], [2.6, 2.65], [2.0, 3.0]], '#1f6b4a')
      for (const x of [0, 3.75]) {
        r(x, 0.5, 0.25, 2.9, '#f7f2e4', PAINT)
        r(x, 0.6, 0.25, 0.12, '#d9a93a')
        r(x, 3.1, 0.25, 0.2, '#d9a93a')
      }
    },
    watDoor() {
      T_.wat()
      r(1.1, 0.1, 1.8, 2.5, '#d9a93a')
      r(1.28, 0.1, 1.44, 2.35, '#8f1f18')
      r(1.98, 0.1, 0.04, 2.35, '#d9a93a')
      for (const x of [1.4, 2.1]) for (const y of [0.35, 1.05, 1.75]) round(x + 0.24, y + 0.25, 0.15, 0.22, '#e3b64a')
    },
    moon() {
      // a round Chinese window
      wall(1)
      r(0, 0, 4, 0.45, '#8f8a80')
      round(2, 1.7, 0.95, 0.95, '#1f7a55')
      round(2, 1.7, 0.8, 0.8, '#3a2a20', GLASS)
      for (let i = -2; i <= 2; i++) {
        line(2 + i * 0.32, 1.7 - Math.sqrt(0.64 - (i * 0.32) ** 2), 2 + i * 0.32, 1.7 + Math.sqrt(0.64 - (i * 0.32) ** 2), 0.05, '#2f9a6c')
        line(2 - Math.sqrt(0.64 - (i * 0.32) ** 2), 1.7 + i * 0.32, 2 + Math.sqrt(0.64 - (i * 0.32) ** 2), 1.7 + i * 0.32, 0.05, '#2f9a6c')
      }
      r(0, 3.0, 4, 0.4, '#a8201a')
      r(0, 2.95, 4, 0.06, '#e3b64a')
    },
    lattice() {
      wall(1)
      r(0, 0, 4, 0.4, '#8f8a80')
      for (const x of [0, 3.7]) r(x, 0, 0.3, 3.4, '#b3221b')
      r(0.5, 0.4, 3.0, 2.4, '#7a1a14')
      for (let i = 0; i < 4; i++) {
        r(0.58 + i * 0.73, 1.3, 0.65, 1.4, '#d8a02c')
        for (let k = 0; k < 5; k++) for (let q = 0; q < 3; q++) r(0.63 + i * 0.73 + q * 0.19, 1.36 + k * 0.26, 0.15, 0.2, '#4a1510', GLASS)
        r(0.58 + i * 0.73, 0.5, 0.65, 0.7, '#a8201a')
      }
      r(0, 2.9, 4, 0.5, '#1f7a55')
      r(0, 2.86, 4, 0.06, '#e3b64a')
    },
    // ---- malls and markets
    panel() {
      wall(1)
      for (let x = 0; x < 4; x += 1) for (let y = 0; y < 3.4; y += 0.85) shade(x + 0.01, y + 0.01, 0.98, 0.83, rnd() * 0.06)
      for (let x = 0; x < 4; x += 1) shade(x, 0, 0.02, 3.4, 0.3)
      for (let y = 0; y < 3.4; y += 0.85) shade(0, y, 4, 0.02, 0.3)
    },
    panel2() {
      T_.panel()
      for (let x = 0; x < 4; x += 0.25) shade(x, 0.85, 0.05, 1.7, 0.22)
    },
    mallGlass() {
      r(0, 0, 4, 3.4, '#d9dcdc')
      for (let i = 0; i < 3; i++) pane(0.06 + i * 1.32, 0.1, 1.24, 2.6, '#9fbac4', '#54707c')
      for (const [x, c] of [[0.3, '#d8493a'], [1.7, '#f0c23c'], [3.0, '#3f7fb0']]) r(x, 0.5, 0.7, 1.4, c)
      r(0, 2.75, 4, 0.65, '#f3f3ef')
    },
    stall() {
      // an open market hall: piles of fruit and vegetables under bare bulbs
      r(0, 0, 4, 3.4, '#2e2a25', LIT)
      for (let k = 0; k < 3; k++) for (let x = 0.1 + k * 0.1; x < 3.9; x += 0.5) {
        const c = any(['#c8402f', '#e0902c', '#6fa03c', '#d9c23a', '#4f8a3a', '#b03a5a', '#e8d9a0'])
        for (let i = 0; i < 10; i++) round(x + rnd() * 0.42, 0.5 + k * 0.34 + rnd() * 0.2, 0.07, 0.07, c, LIT)
      }
      r(0, 0, 4, 0.45, '#6d8f9a')
      for (let i = 0; i < 6; i++) round(0.4 + i * 0.64, 2.35, 0.06, 0.07, '#fff2c4', '#00f')
      for (let i = 0; i < 12; i++) r(rnd() * 3.8, 1.75 + rnd() * 0.3, 0.12 + rnd() * 0.12, 0.4, any(GOODS))
      r(0, 2.9, 4, 0.5, grey(0.9), PAINT)
      r(0, 0, 0.14, 3.4, grey(0.85), PAINT)
      fade(0, 2.3, 4, 0.6, 0.5)
    },
    stall2() {
      r(0, 0, 4, 3.4, '#332d27', LIT)
      shelf(0.2, 0.6, 1.7, 1.7, 5)
      for (let i = 0; i < 9; i++) r(2.1 + (i % 5) * 0.35, 1.1 + Math.floor(i / 5) * 0.7, 0.3, 0.62, any(GOODS))
      r(0, 0, 4, 0.6, '#8a5f3c')
      for (let i = 0; i < 5; i++) round(0.4 + i * 0.8, 2.45, 0.06, 0.07, '#fff2c4', '#00f')
      r(0, 2.9, 4, 0.5, grey(0.9), PAINT)
      r(0, 0, 0.14, 3.4, grey(0.85), PAINT)
      fade(0, 2.3, 4, 0.6, 0.5)
    },
    stripe() {
      // ลีการ์เด้นส์ พลาซ่า: blue bands of glass between white ones
      r(0, 0, 4, 3.4, '#eef1f3', PAINT)
      pane(0, 0.75, 4, 1.75, '#4f86c2', '#2c5a96')
      for (let i = 0; i < 4; i++) r(i, 0.75, 0.05, 1.75, '#dfe6ea')
      shade(0, 2.42, 4, 0.08, 0.25)
    },
    // ---- parts that stick out: made into boxes and sheets in front of the wall (streets.js)
    coolerBox() {
      r(0, 0, 4, 3.4, '#d3d2ca')
      round(1.5, 1.7, 1.2, 1.4, '#3e4143')
      for (let i = 0; i < 8; i++) line(0.3, 0.4 + i * 0.38, 2.7, 0.4 + i * 0.38, 0.05, '#aeb0ac')
      r(3.0, 0.3, 0.7, 2.8, '#bcbcb4')
      r(3.0, 0.3, 0.06, 2.8, '#8f8f88')
    },
    canopy() {
      r(0, 0, 4, 3.4, grey(0.93), PAINT)
      for (let i = 0; i < 22; i++) drip(rnd() * 4, 3.4, 1 + rnd() * 2.2, 0.05 + rnd() * 0.3, 0.2)
    },
    tin() {
      r(0, 0, 4, 3.4, '#9aa3a6')
      for (let x = 0; x < 4; x += 0.25) {
        shade(x, 0, 0.09, 3.4, 0.28)
        shade(x + 0.13, 0, 0.06, 3.4, -0.2)
      }
      for (let i = 0; i < 10; i++) fade(rnd() * 4, 0, 0.1 + rnd() * 0.4, 1 + rnd() * 2.4, 0.3, '120,62,24')
    },
    rail() {
      r(0, 0, 4, 3.4, '#cfd2cc')
      for (let x = 0; x < 4; x += 0.4) r(x + 0.1, 0.4, 0.2, 2.6, '#3a3d3f')
    },
  }
  // ---- sign boards. Shops whose names are known get them spelled out by signs.js; these are the words one reads in
  // every street, painted on boards of 4 x 1.13 m: three to a layer, from the bottom up
  const BOARD = 3.4 / 3
  const words = (text, x, y, w, h, color, weight = 700) => {
    // text of a given height (its middle at y) that is squeezed if it would run out of its width
    g.save()
    g.setTransform(X / 64, 0, 0, Y / 64, x * X, size - y * Y)
    g.font = `${weight} ${h * 64}px "Leelawadee UI", Leelawadee, "Sukhumvit Set", Thonburi, "Noto Sans Thai", Sarabun, Loma, Tahoma, sans-serif`
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.fillStyle = color
    const wide = g.measureText(text).width
    if (wide > w * 64) g.scale((w * 64) / wide, 1)
    g.fillText(text, 0, 0)
    g.restore()
  }
  const board = (k, back, ink, text, sub, o = {}) => {
    const y = k * BOARD
    r(0, y, 4, BOARD, back, '#00a')
    if (o.edge) for (const q of [[0, y, 4, 0.07], [0, y + BOARD - 0.07, 4, 0.07], [0, y, 0.07, BOARD], [3.93, y, 0.07, BOARD]]) r(...q, o.edge, '#00a')
    if (o.foot) r(0, y, 4, 0.36, o.foot, '#00a')
    let x = 2,
      w = 3.6
    if (o.badge) {
      round(0.55, y + BOARD / 2, 0.38, 0.38, o.badge, '#00a')
      round(0.55, y + BOARD / 2, 0.24, 0.24, back, '#00a')
      x = 2.45
      w = 2.8
    }
    words(text, x, y + (sub ? 0.68 : 0.55), w, sub ? 0.6 : 0.72, ink)
    if (sub) words(sub, x, y + (o.foot ? 0.16 : 0.2), w, o.foot ? 0.2 : 0.25, o.small || ink, 600)
  }
  // Chinese characters by their strokes (few computers here have a font for them): big, gold, trade, tea, shop
  const HAN = {
    大: [[0.08, 0.62, 0.92, 0.62], [0.5, 0.95, 0.48, 0.55, 0.1, 0.06], [0.5, 0.6, 0.92, 0.06]],
    金: [[0.5, 0.97, 0.05, 0.6], [0.5, 0.97, 0.95, 0.6], [0.3, 0.6, 0.7, 0.6], [0.18, 0.4, 0.82, 0.4], [0.5, 0.6, 0.5, 0.07], [0.27, 0.3, 0.33, 0.17], [0.73, 0.3, 0.67, 0.17], [0.07, 0.06, 0.93, 0.06]],
    行: [[0.36, 0.95, 0.1, 0.72], [0.38, 0.68, 0.06, 0.4], [0.25, 0.52, 0.25, 0.04], [0.5, 0.84, 0.92, 0.84], [0.44, 0.56, 0.97, 0.56], [0.76, 0.56, 0.76, 0.06, 0.62, 0.12]],
    茶: [[0.08, 0.86, 0.92, 0.86], [0.33, 0.97, 0.33, 0.76], [0.67, 0.97, 0.67, 0.76], [0.5, 0.76, 0.06, 0.44], [0.5, 0.76, 0.94, 0.44], [0.24, 0.42, 0.76, 0.42], [0.5, 0.58, 0.5, 0.03], [0.45, 0.36, 0.18, 0.1], [0.55, 0.36, 0.82, 0.1]],
    店: [[0.5, 0.99, 0.54, 0.88], [0.12, 0.84, 0.94, 0.84], [0.18, 0.84, 0.16, 0.4, 0.05, 0.04], [0.55, 0.74, 0.55, 0.42], [0.55, 0.6, 0.84, 0.6], [0.34, 0.42, 0.8, 0.42, 0.8, 0.07, 0.34, 0.07, 0.34, 0.42]],
  }
  const upright = (k, back, ink, edge, text) => {
    const x = k * 0.8
    r(x, 0, 0.8, 3.4, edge, '#00a')
    r(x + 0.05, 0.05, 0.7, 3.3, back, '#00a')
    const letters = [...text],
      step = 3.2 / letters.length,
      w = min(0.58, step * 0.8)
    letters.forEach((c, i) => {
      const y = 3.3 - (i + 0.5) * step
      if (!HAN[c]) return words(c, x + 0.4, y, 0.6, min(0.72, step * 0.95), ink, 800)
      for (const s of HAN[c]) for (let q = 0; q + 3 < s.length; q += 2) line(x + 0.4 + (s[q] - 0.5) * w, y + (s[q + 1] - 0.5) * w, x + 0.4 + (s[q + 2] - 0.5) * w, y + (s[q + 3] - 0.5) * w, w * 0.11, ink, '#00a')
    })
  }
  // cloth and plastic awnings, three to a layer; the lowest quarter of each is the hem that hangs down in front
  const awning = (k, a, b, n = 10) => {
    const y = k * BOARD
    for (let i = 0; i < n; i++) r((i * 4) / n, y, 4 / n + 0.01, BOARD, i % 2 ? b : a)
    for (let i = 0; i < 7; i++) fade(rnd() * 4, y, 0.1 + rnd() * 0.5, BOARD * (0.5 + rnd() * 0.5), 0.12)
    shade(0, y, 4, BOARD * 0.25, 0.18)
    shade(0, y + BOARD * 0.24, 4, 0.03, 0.35)
  }
  Object.assign(T_, {
    sign0() {
      board(0, '#f2c22e', '#b3201b', 'ร้านอาหาร', 'อาหารตามสั่ง · ข้าวแกง', { edge: '#b3201b' })
      board(1, '#fbfaf5', '#14704a', 'ร้านขายยา', 'PHARMACY', { badge: '#14704a' })
      board(2, '#b3201b', '#ffd34d', 'ห้างทอง', 'ทองรูปพรรณ', { edge: '#d8a02c' })
    },
    sign1() {
      board(0, '#1d56a5', '#ffffff', 'เครื่องเขียน', 'ถ่ายเอกสาร · เข้าเล่ม', { foot: '#ffd34d', small: '#1d3f7a' })
      board(1, '#f7f4ec', '#c8302a', 'ซ่อมรถจักรยานยนต์', 'อะไหล่ · ปะยาง', { edge: '#c8302a' })
      board(2, '#e46a9a', '#ffffff', 'เสริมสวย', 'ตัด · ดัด · สระ · ไดร์')
    },
    sign2() {
      board(0, '#14704a', '#fff3c4', 'ของฝากหาดใหญ่', 'ขนม · ผลไม้อบแห้ง', { edge: '#e9c55a' })
      board(1, '#e8732a', '#ffffff', 'โทรศัพท์มือถือ', 'ซ่อม · อุปกรณ์')
      board(2, '#f4f2ea', '#1f3f8f', 'คลินิกทันตกรรม', 'DENTAL CLINIC', { badge: '#2f8fc0' })
    },
    sign3() {
      board(0, '#f6efe0', '#7a3b1e', 'ก๋วยเตี๋ยว', 'ข้าวมันไก่ · ข้าวหมูแดง', { edge: '#c8302a', small: '#c8302a' })
      board(1, '#2b2e33', '#f0e6cc', 'แว่นตา · นาฬิกา', 'OPTICAL')
      board(2, '#f2c22e', '#1f3f8f', 'วัสดุก่อสร้าง', 'สี · ประปา · ไฟฟ้า', { foot: '#1f3f8f', small: '#ffffff' })
    },
    sign4() {
      board(0, '#4a3226', '#f3e3c3', 'กาแฟสด', 'COFFEE', { badge: '#c98a45' })
      board(1, '#8fcbe0', '#143f6b', 'ซัก อบ รีด', 'LAUNDRY')
      board(2, '#6b2f5e', '#ffe9b8', 'นวดแผนไทย', 'THAI MASSAGE', { edge: '#d8a02c' })
    },
    sign5() {
      board(0, '#ffffff', '#d2222a', 'เสื้อผ้าแฟชั่น', 'ปลีก · ส่ง', { foot: '#d2222a', small: '#ffffff' })
      board(1, '#0f6b8f', '#ffffff', 'ผ้าม่าน · ที่นอน', 'CURTAIN & BEDDING')
      board(2, '#e9e4d0', '#2d5a2f', 'ใบชา · สมุนไพร', 'TEA & HERBS', { edge: '#2d5a2f' })
    },
    awning0() {
      awning(0, '#c9502f', '#f3ead8')
      awning(1, '#1f7a5a', '#1f7a5a')
      awning(2, '#2f6db0', '#eef0ee')
    },
    awning1() {
      awning(0, '#2a62a8', '#2a62a8')
      awning(1, '#d9a22b', '#f0c654', 16)
      awning(2, '#4a4038', '#c95a3c')
    },
    tall() {
      upright(0, '#b3201b', '#ffd34d', '#d8a02c', '大金行')
      upright(1, '#f3efe2', '#b3201b', '#14704a', '茶行')
      upright(2, '#14704a', '#ffffff', '#e9e4d0', 'HOTEL')
      upright(3, '#d8a02c', '#8e1512', '#8e1512', '金店')
      upright(4, '#1d56a5', '#ffffff', '#e9e4d0', 'ROOMS')
    },
    advert0() {
      const f = g.createLinearGradient(0, 0, size, size)
      f.addColorStop(0, '#2f8fd0')
      f.addColorStop(1, '#0d4f8f')
      r(0, 0, 4, 3.4, f)
      // mandarins on a dish, the thing to take home from here
      round(3.05, 1.05, 0.85, 0.22, '#f4f1e8')
      for (const [x, y] of [[2.65, 1.3], [3.05, 1.25], [3.45, 1.3], [2.85, 1.7], [3.25, 1.7], [3.05, 2.1]]) {
        round(x, y, 0.27, 0.27, '#f08a24')
        round(x - 0.08, y + 0.08, 0.09, 0.08, '#ffc26b')
      }
      words('หาดใหญ่', 1.1, 2.6, 1.9, 0.7, '#ffffff')
      words('ยินดีต้อนรับ', 1.1, 1.9, 1.9, 0.45, '#ffd34d')
      r(0.25, 0.4, 1.6, 0.6, '#c8302a')
      words('WELCOME', 1.05, 0.7, 1.4, 0.36, '#ffffff')
    },
    advert1() {
      r(0, 0, 4, 3.4, '#f6f1e2')
      r(0, 0, 4, 1.1, '#c8302a')
      r(0.3, 1.4, 1.5, 1.6, '#7fb7c9')
      shape([[0.3, 1.4], [1.0, 2.5], [1.8, 1.4]], '#4f8a4f')
      round(1.4, 2.65, 0.18, 0.18, '#ffe08a')
      words('เที่ยว', 2.9, 2.6, 1.8, 0.62, '#1f3f8f')
      words('ภาคใต้', 2.9, 1.9, 1.8, 0.62, '#1f3f8f')
      words('รับจัดทัวร์', 2, 0.55, 3.4, 0.62, '#ffffff')
    },
  })
  // ---- from the two pictures to the textures
  const linear = Float32Array.from({ length: 256 }, (_, i) => (i <= 10 ? i / 255 / 12.92 : ((i / 255 + 0.055) / 1.055) ** 2.4)),
    byte = (v) => Math.round((v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055) * 255),
    half = size / 2,
    colour = new Uint8Array(size * size * 4 * LAYERS),
    marks = new Uint8Array(half * half * 2 * LAYERS)
  for (const [name, k] of Object.entries(LAYER)) {
    s = 7919 * (k + 3)
    for (const ctx of [g, m]) {
      ctx.setTransform(1, 0, 0, 1, 0, 0)
      ctx.fillStyle = '#000'
      ctx.fillRect(0, 0, size, size)
    }
    T_[name]()
    const a = g.getImageData(0, 0, size, size).data,
      b = m.getImageData(0, 0, size, size).data
    // the first row of a texture is its lowest
    for (let y = 0; y < size; y++)
      for (let x = 0, p = (size - 1 - y) * size * 4, q = (k * size + y) * size * 4; x < size; x++, p += 4, q += 4) {
        const paint = b[p]
        if (paint < 255) {
          const own = 1 - paint / 255
          for (let i = 0; i < 3; i++) colour[q + i] = own === 1 ? a[p + i] : byte(linear[a[p + i]] * own)
        }
        colour[q + 3] = linear[a[p + 1]] * paint * 0.8
        const h = (k * half + (y >> 1)) * half * 2 + (x >> 1) * 2
        marks[h] += b[p + 1] / 4
        marks[h + 1] += b[p + 2] / 4
      }
  }
  return { colour, marks, size, half }
}

// ---- which front goes where ----
// the ranges a wall picks from: the groups above, and parts of them
const RANGE = {
  shop: GROUP.shop, // (the first two are lined with signs and awnings)
  soi: [LAYER.half, 6],
  ...Object.fromEntries(Object.entries(GROUP).filter(([k]) => k !== 'shop')),
  houseFront: [LAYER.hDoor, 4],
  houseSide: [LAYER.hWindow, 2],
  lobby: [LAYER.mallGlass, 1],
  hall: [LAYER.glass, 1],
  shed: [LAYER.sheet, 2],
  gate: [LAYER.sheetDoor, 1],
  panels: [LAYER.panel, 2],
  gallery: [LAYER.corridor, 2],
  bands: [LAYER.ribbon, 1],
  grid: [LAYER.grid, 1],
  prayer: [LAYER.arches, 1],
  goldfront: [LAYER.gold, 1],
}
const RANGES = Object.keys(RANGE),
  rangeId = (name) => RANGES.indexOf(name),
  PLAIN = 255, // a roof
  HUNG = 254 // something that sticks out of a front and says itself which layer it shows
// by building style: [facing a street, facing a soi, an open side or back, up against the neighbour], each
// [the front at street level, the floors above it]
const DRESS = (() => {
  const all = (a, b, party) => [[a, b], [a, b], [a, b], [party || b, party || b]],
    houses = [['houseFront', 'houseUp'], ['houseFront', 'houseUp'], ['houseSide', 'houseUp'], ['houseSide', 'side']],
    shops = [['shop', 'upper'], ['soi', 'upper'], ['back', 'back'], ['side', 'side']]
  return [
    houses,
    shops,
    [['lobby', 'tower'], ['hall', 'tower'], ['bands', 'tower'], ['side', 'side']],
    all('gallery', 'office', 'side'), // schools
    [['watDoor', 'wat'], ['wat', 'wat'], ['wat', 'wat'], ['wat', 'wat']].map((w) => w.map((k) => (k === 'watDoor' || k === 'wat' ? 'temple' : k))),
    all('prayer', 'prayer', 'side'),
    all('shrine', 'shrine', 'side'),
    all('bands', 'gallery', 'side'), // hospitals
    [['gate', 'shed'], ['gate', 'shed'], ['shed', 'shed'], ['shed', 'shed']],
    all('shed', 'shed'),
    [['lobby', 'panels'], ['lobby', 'panels'], ['panels', 'panels'], ['panels', 'panels']],
    all('bands', 'bands', 'side'), // offices
    all('prayer', 'bands'),
    [['market', 'blocks_'], ['market', 'blocks_'], ['market', 'blocks_'], ['side', 'side']].map(([a, b]) => [a, b === 'blocks_' ? 'back' : b]),
    [['lobby', 'panels'], ['lobby', 'panels'], ['panels', 'panels'], ['panels', 'panels']],
    [['lobby', 'stripe'], ['lobby', 'stripe'], ['stripe', 'stripe'], ['stripe', 'stripe']],
    all('market', 'bands'),
    all('bands', 'bands', 'side'),
    all('lobby', 'bands'),
  ].map((w) => w.map(([a, b]) => [rangeId(a), rangeId(b)]))
})()
// the same throw of the dice here and on the graphics card: a number from 0 to 1 for three whole numbers
function dice(a, b, c) {
  let h = Math.imul(a + 1, 0x9e3779b1) ^ Math.imul(b + 1, 0x85ebca6b) ^ Math.imul(c + 1, 0xc2b2ae35)
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d)
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39)
  h ^= h >>> 15
  return (h >>> 8) / 16777216
}
// how a row of shops is laid out, bay by bay (the numbers are the third one of the throw; two bays share an awning,
// a coat of paint and a kind of window)
const SHOP = {
  sign: 4, which: 5, awning: 2, cloth: 3, paint: 6, window: 7, alike: 8,
  signs: FRONT_LAYERS.sign.length * 3, awnings: FRONT_LAYERS.awning.length * 3,
  signShare: [0.74, 0.3], awningShare: [0.66, 0.4],
}
const PAINTS = ['#ece8de', '#d9d6cd', '#e8d9a8', '#b9cfb4', '#b4cbd8', '#dcb7a2', '#cfc3ac', '#e6e0d2']
// ---- the sky and the street as glass and car paint mirror them (set by the drive mode's sky)
const skyTint = { top: { value: new T.Color(0x4b8fdc) }, haze: { value: new T.Color(0xe6e1d3) }, ground: { value: new T.Color(0x4a4a48) }, sun: { value: new T.Vector3(0, 1, 0) }, day: { value: 1 } }
let fronts = null
function frontTextures() {
  if (fronts) return fronts
  const { colour, marks, size, half } = paintFronts(),
    make = (data, n, format, space) => {
      const t = new T.DataArrayTexture(data, n, n, LAYERS)
      t.format = format
      t.colorSpace = space
      t.wrapS = t.wrapT = T.RepeatWrapping
      t.magFilter = T.LinearFilter
      t.minFilter = T.LinearMipmapLinearFilter
      t.generateMipmaps = true
      // (sharp down the street; without a graphics card that would cost too much)
      t.anisotropy = pacer.soft ? 1 : min(8, renderer.capabilities.getMaxAnisotropy())
      t.needsUpdate = true
      return t
    }
  return (fronts = { colour: make(colour, size, T.RGBAFormat, T.SRGBColorSpace), marks: make(marks, half, T.RGFormat, T.NoColorSpace) })
}
// the material of walls, roofs and all that hangs on them. Where a dot lies on its wall comes with it: how many bays
// along (vAt.x) and how many storeys up (vAt.y); and what the wall wears: vFront = the range at street level, the
// range above, the building's own number for the dice, how many storeys it has
// The map is a toy town seen from above (an orthographic camera): its colours are a little stronger than in the street
const CHEER = `
        vec3 cheer(vec3 c, float k) { return max(mix(vec3(dot(c, vec3(0.3, 0.59, 0.11))), c, k), 0.0); }`
// dice(a, b, c) as in the script below, and weathered concrete: blotches, damp patches, and specks as you come nearer (px:
// how much of it one dot of the picture covers)
const WEATHER = `
        float dice(int a, int b, int c) {
          uint h = uint(a + 1) * 0x9e3779b1u ^ uint(b + 1) * 0x85ebca6bu ^ uint(c + 1) * 0xc2b2ae35u;
          h = (h ^ (h >> 15)) * 0x2c1b3c6du;
          h = (h ^ (h >> 12)) * 0x297a2d39u;
          h ^= h >> 15;
          return float(h >> 8) / 16777216.0;
        }
        float speck(vec2 p) {
          vec2 i = floor(p), f = p - i;
          f *= f * (3.0 - 2.0 * f);
          int a = int(i.x), b = int(i.y);
          return mix(mix(dice(a, b, 3), dice(a + 1, b, 3), f.x), mix(dice(a, b + 1, 3), dice(a + 1, b + 1, 3), f.x), f.y);
        }
        float weathered(vec2 p, float px) {
          float c = 1.0 + (speck(p * 7.0) - 0.5) * 0.2 - 0.17 * smoothstep(0.62, 0.8, speck(p * 11.0 + 40.0));
          if (px < 0.02) c += (speck(p * 41.0) - 0.5) * 0.15 * (1.0 - smoothstep(0.006, 0.02, px));
          if (px < 0.003) c += (speck(p * 290.0) - 0.5) * 0.13 * (1.0 - smoothstep(0.001, 0.003, px));
          return c;
        }`
function wallMaterial(o = {}) {
  const mat = new T.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: T.DoubleSide, ...o })
  mat.onBeforeCompile = (sh) => {
    const { colour, marks } = frontTextures()
    Object.assign(sh.uniforms, {
      uFronts: { value: colour },
      uMarks: { value: marks },
      uRange: { value: RANGES.map((k) => new T.Vector2(...RANGE[k])) },
      uPaints: { value: PAINTS.map((c) => new T.Color(c)) },
      uDusk: windowGlow,
      uTop: skyTint.top,
      uHaze: skyTint.haze,
      uFloorTint: skyTint.ground,
    })
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec2 wl;\nattribute vec4 wt;\nvarying vec2 vAt;\nvarying vec4 vFront;\nvarying vec3 vSpot;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvAt = wl / 256.0 - vec2(0.0, 1.0);\nvFront = wt;\nvSpot = (modelMatrix * vec4(transformed, 1.0)).xyz;')
    sh.fragmentShader = sh.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform mediump sampler2DArray uFronts, uMarks;
        uniform vec2 uRange[${RANGES.length}];
        uniform vec3 uPaints[${PAINTS.length}], uTop, uHaze, uFloorTint;
        uniform float uDusk;
        varying vec2 vAt;
        varying vec4 vFront;
        varying vec3 vSpot;${WEATHER}${CHEER}`,
      )
      .replace(
        '#include <color_fragment>',
        `vec3 paint = vColor.rgb, shines = vec3(0.0);
        float glassy = 0.0;
        int kind = int(vFront.x + 0.5);
        if (kind == ${PLAIN}) {
          // a roof: rows of tiles or sheet metal on a slope, weathered concrete on a flat one
          float row = vSpot.y * 190.0, rows = 1.0 - smoothstep(0.25, 0.6, fwidth(row));
          paint *= vFront.y > 0.5 ? 1.0 - 0.3 * smoothstep(0.55, 1.0, fract(row)) * rows : 1.0;
          if (vFront.y < 0.5 && !isOrthographic) {
            // (cast in fields of four metres: vAt counts them)
            float px = max(length(dFdx(vSpot.xz)), length(dFdy(vSpot.xz)));
            vec2 joint = abs(fract(vAt + 0.5) - 0.5), w = fwidth(vAt), dark = (1.0 - smoothstep(vec2(0.003), 0.003 + w * 1.2, joint)) * clamp(0.007 / w, 0.0, 1.0);
            paint *= weathered(vSpot.xz, px) * (1.0 - 0.34 * max(dark.x, dark.y));
          }
          diffuseColor.rgb = isOrthographic ? cheer(paint, 1.3) : paint;
        } else {
          vec2 at = vAt, gx = dFdx(vAt), gy = dFdy(vAt);
          float wide = max(abs(gx.x) + abs(gy.x), abs(gx.y) + abs(gy.y)), layer = vFront.y, lit = 1.0, dim = 1.0;
          if (kind != ${HUNG}) {
            // (where a bay is no bigger than a dot, one front stands for the whole wall)
            bool far = wide > 0.45;
            int bay = far ? 0 : int(floor(at.x)), storey = far ? min(int(max(at.y, 0.0)), 1) : int(max(at.y, 0.0)), own = int(vFront.z + 0.5), pair = bay >> 1;
            bool shop = kind < 2;
            vec2 from = uRange[storey == 0 ? kind : int(vFront.y + 0.5)];
            float pick = storey == 0 ? dice(bay, own, 1) : dice(!shop || dice(0, own, ${SHOP.alike}) < 0.6 ? 0 : pair, own, ${SHOP.window});
            layer = from.x + floor(pick * from.y);
            lit = step(storey == 0 ? 0.25 : 0.55, dice(bay, own, 40 + storey));
            if (shop) {
              int hue = int(dice(pair, own, ${SHOP.paint}) * ${(PAINTS.length * 1.8).toFixed(1)});
              if (hue < ${PAINTS.length}) paint = mix(paint, uPaints[hue], 0.8);
              if (storey > 0 && dice(bay, own, 16 + storey) < 0.17) layer = uRange[${rangeId('worn')}].x + floor(dice(bay, own, 70 + storey) * uRange[${rangeId('worn')}].y);
              // the sign board over the shop and the awning under it, flat on the wall: what sticks out is only
              // there for whoever drives past
              float foot = vFront.w > 1.5 ? 0.86 : 0.7, x = fract(at.x);
              if (!far && at.y > foot && at.y < foot + 0.32) {
                if (x > 0.02 && x < 0.98 && dice(bay, own, ${SHOP.sign}) < (kind == 0 ? ${SHOP.signShare[0]} : ${SHOP.signShare[1]})) {
                  int k = int(dice(bay, own, ${SHOP.which}) * ${SHOP.signs.toFixed(1)});
                  layer = uRange[${rangeId('sign')}].x + float(k / 3);
                  at.y = (float(k % 3) + 0.01 + 0.98 * (at.y - foot) / 0.32) / 3.0;
                  lit = 1.0;
                }
              } else if (!far && at.y < foot && at.y > foot - 0.18 && dice(pair, own, ${SHOP.awning}) < (kind == 0 ? ${SHOP.awningShare[0]} : ${SHOP.awningShare[1]})) {
                int k = int(dice(pair, own, ${SHOP.cloth}) * ${SHOP.awnings.toFixed(1)});
                layer = uRange[${rangeId('awning')}].x + float(k / 3);
                at.y = (float(k % 3) + 0.02 + 0.96 * (at.y - foot + 0.18) / 0.18) / 3.0;
                gx.y *= 1.85;
                gy.y *= 1.85;
              }
            }
            // dirt splashed up from the street, a ledge along the top
            float up = vFront.w - vAt.y;
            dim = 1.0 - 0.16 * (1.0 - smoothstep(0.0, 0.16, vAt.y));
            if (!far) dim *= up < 0.035 ? 1.12 : up < 0.075 ? 0.72 : 1.0;
          }
          vec4 f = textureGrad(uFronts, vec3(at, layer), gx, gy);
          // (far off by day the glass cannot be told apart any more: one look-up less)
          vec2 mark = uDusk > 0.0 || wide < 0.3 ? textureGrad(uMarks, vec3(at, layer), gx, gy).rg : vec2(0.0);
          diffuseColor.rgb = (f.rgb + paint * f.a * 1.5) * dim;
          if (isOrthographic) diffuseColor.rgb = cheer(diffuseColor.rgb, 1.2);
          glassy = mark.r * (1.0 - smoothstep(0.18, 0.3, wide));
          // windows with a lamp behind them, shops open to the street, lighted signs
          shines = uDusk * lit * mark.g * mix(f.rgb * 1.7, vec3(1.0, 0.7, 0.36) * 0.85, mark.r);
        }`,
      )
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += shines;')
      .replace(
        '#include <opaque_fragment>',
        `if (glassy > 0.02) {
          vec3 eye = isOrthographic ? vec3(0.0, 0.0, 1.0) : normalize(vViewPosition), up = (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz, ray = reflect(-eye, normal);
          float h = dot(ray, up), edge = 1.0 - max(dot(eye, normal), 0.0);
          vec3 env = mix(uFloorTint, mix(uHaze, uTop, sqrt(clamp(h * 1.3, 0.0, 1.0))), smoothstep(-0.12, 0.08, h));
          outgoingLight = mix(outgoingLight, env, glassy * (0.14 + 0.6 * edge * edge * edge));
        }
        #include <opaque_fragment>`,
      )
  }
  mat.customProgramCacheKey = () => 'walls'
  return mat
}
// ---- all walls and roofs of the town in one mesh ----
// the walls along the streets, for what sticks out of them when you drive past (frontage.js). kind: 0 a row of shops on a
// street, 1 on a soi, 2 any other front
const shopFronts = []
// an outline drawn inwards from all its sides: every corner by its own distance d[i]
const inwards = (side, out, d) =>
  side.map((s, i) => {
    const p = side[(i + side.length - 1) % side.length],
      m = d[i] / max(0.3, 1 + p.ux * s.ux + p.uz * s.uz)
    return [s.x - (p.uz + s.uz) * out * m, s.z + (p.ux + s.ux) * out * m]
  })
// the corners that went too far in: an edge turned round there, another side is nearer than their own, or two
// edges cut through each other
function crossed(side, pts, d) {
  const bad = new Set(),
    n = side.length,
    left = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]) > 0
  side.forEach((s, i) => {
    const j = (i + 1) % n,
      [x, z] = pts[i]
    if ((pts[j][0] - x) * s.ux + (pts[j][1] - z) * s.uz < 0.002) bad.add(i).add(j)
    for (const q of side) {
      const u = clamp((x - q.x) * q.ux + (z - q.z) * q.uz, 0, q.l)
      if (hypot(x - q.x - q.ux * u, z - q.z - q.uz * u) < d[i] * 0.97) bad.add(i)
    }
    // (against the edges drawn in and against the walls)
    for (let k = 0; k < n; k++) {
      const m = (k + 1) % n,
        wall = [[side[k].x, side[k].z], [side[k].X, side[k].Z]]
      if (left(pts[i], pts[j], wall[0]) !== left(pts[i], pts[j], wall[1]) && left(...wall, pts[i]) !== left(...wall, pts[j])) bad.add(i).add(j)
      if (k !== i && k !== j && m !== i && left(pts[i], pts[j], pts[k]) !== left(pts[i], pts[j], pts[m]) && left(pts[k], pts[m], pts[i]) !== left(pts[k], pts[m], pts[j])) bad.add(i).add(j).add(k).add(m)
    }
  })
  return bad
}
// how far in from every corner the tiles of a roof can run: the same all round where the wings are wide enough,
// else less in the narrow ones
function tiles(side, out) {
  for (const far of [0.12, 0.1, 0.08, 0.064, 0.05, 0.038]) {
    const d = side.map(() => far)
    if (!crossed(side, inwards(side, out, d), d).size) return d
  }
  const d = side.map(() => 0.1)
  for (let i = 0; i < 12; i++) {
    const bad = crossed(side, inwards(side, out, d), d)
    if (!bad.size) return d
    for (const k of bad) d[k] *= 0.6
  }
  return null
}
const SLAB = new T.Color('#a8a298')
// (the corners and triangles of all houses: their roofs carry you, see solids.js)
let houseMesh = null
function raise(blds, styles, HS) {
  const BAY = FRONT.bay / MPU,
    STOREY = FRONT.storey / MPU
  let nv = 0,
    ni = 0
  for (const { b, pts } of blds) {
    const tiled = styles[b[0]]?.hip
    nv += (tiled ? 7 : 5) * pts.length + 2
    ni += (tiled ? 15 : 9) * pts.length + 12
  }
  const pos = new Float32Array(nv * 3),
    col = new Uint8Array(nv * 3),
    wl = new Uint16Array(nv * 2),
    wt = new Uint8Array(nv * 4),
    idx = new Uint32Array(ni)
  let v = 0,
    f = 0
  const put = (x, y, z, c, u, s, a, b, own, floors) => {
    pos[v * 3] = x
    pos[v * 3 + 1] = y
    pos[v * 3 + 2] = z
    col[v * 3] = c.r * 255
    col[v * 3 + 1] = c.g * 255
    col[v * 3 + 2] = c.b * 255
    wl[v * 2] = u * 256
    wl[v * 2 + 1] = max(0, s + 1) * 256
    wt[v * 4] = a
    wt[v * 4 + 1] = b
    wt[v * 4 + 2] = own
    wt[v * 4 + 3] = floors
    return v++
  }
  const tri = (a, b, c) => {
    idx[f++] = a
    idx[f++] = b
    idx[f++] = c
  }
  // what a wall looks out on: 0 a street, 1 a soi, 2 nothing near, 3 the neighbour's wall
  const PROBE = [0.035, 0.07, 0.11, 0.16, 0.22, 0.29, 0.37]
  const outlook = (x, z, nx, nz) => {
    for (const t of PROBE) {
      const c = plotAt(x + nx * t, z + nz * t)
      if (c & 3) return c & 2 ? 0 : 1
      if (c & 4 && t > 0.06) return 3
    }
    return 2
  }
  // the old row of ถนนนิพัทธ์อุทิศ 1: two floors, stucco, painted shutters
  const oldRow = roads.filter((_, i) => town.roadNames?.[i] === 'ถนนนิพัทธ์อุทิศ 1').flatMap((r) => r.parts),
    OLD = ['#dd8357', '#e19a86', '#84c3a0', '#e8cf8e', '#92c1d4', '#e8dfcb', '#d9795a'].map((c) => new T.Color(c)),
    [oldShop, oldUp, blind] = [rangeId('shop'), rangeId('old'), rangeId('side')]
  const low = new T.Color()
  // the houses in which the map has a shop by name (town.boards, hung up by frontage.js)
  const shops = new Map()
  for (const [, , x, z, home] of town.boards || []) if (home !== undefined) shops.set(home, [...(shops.get(home) || []), [x, z]])
  for (const { b, k, pts } of blds) {
    const st = styles[b[0]] || styles[1],
      n = pts.length,
      hash = (Math.imul(k + 1, 2654435761) >>> 0) / 4294967296,
      own = Math.floor(dice(k, 3, 5) * 256)
    let h = ((b[1] / 10) * HS) / MPU,
      cx = 0,
      cz = 0,
      g0 = Infinity,
      area = 0,
      x0 = Infinity,
      x1 = -Infinity,
      z0 = Infinity,
      z1 = -Infinity
    for (let i = 0, j = n - 1; i < n; j = i++) {
      const [x, z] = pts[i]
      cx += x / n
      cz += z / n
      g0 = min(g0, hillAt(x, z))
      area += pts[j][0] * z - x * pts[j][1]
      x0 = min(x0, x)
      x1 = max(x1, x)
      z0 = min(z0, z)
      z1 = max(z1, z)
    }
    // the walls in stretches from one sharp corner to the next: whole bays fit into each, and run on round a bend
    const side = pts.map(([x, z], i) => {
      const [X, Z] = pts[(i + 1) % n],
        l = hypot(X - x, Z - z) || 1e-6
      return { x, z, X, Z, l, ux: (X - x) / l, uz: (Z - z) / l }
    })
    const sharp = side.map((s, i) => {
      const q = side[(i + n - 1) % n]
      return q.ux * s.ux + q.uz * s.uz < 0.9
    })
    const first = max(0, sharp.indexOf(true)),
      out = area > 0 ? 1 : -1,
      runs = []
    for (let i = 0; i < n; i++) {
      const s = side[(first + i) % n]
      if (!i || sharp[(first + i) % n]) runs.push({ l: 0, sides: [] })
      const r = runs.at(-1)
      s.at = r.l
      r.l += s.l
      r.sides.push(s)
    }
    let best = 3
    for (const r of runs) {
      r.look = 3
      const tries = clamp(Math.round(r.l / 0.4), 1, 5)
      for (let i = 0; i < tries; i++) {
        const m = (r.l * (i + 0.5)) / tries,
          s = r.sides.find((q) => q.at + q.l >= m) || r.sides.at(-1),
          d = m - s.at
        r.look = min(r.look, outlook(s.x + s.ux * d, s.z + s.uz * d, s.uz * out, -s.ux * out))
      }
      if (r.l > BAY * 0.55) best = min(best, r.look)
    }
    // a corner shop shows its front to the street; along the soi it has windows. A house has one front
    if (b[0] <= 1) {
      let seen = false
      for (const r of runs.slice().sort((p, q) => p.look - q.look || q.l - p.l)) {
        if (r.look < 2 && ((b[0] === 1 && r.look > best) || (b[0] === 0 && seen))) r.look = 2
        if (r.look < 2) seen = true
      }
    }
    // a shop has its front on the side nearest to it, those to the street before the others
    for (const [x, z] of shops.get(k) || []) {
      let front = null,
        least = Infinity
      for (const r of runs) {
        if (r.l < BAY * 0.7) continue
        for (const s of r.sides) {
          const u = clamp((x - s.x) * s.ux + (z - s.z) * s.uz, 0, s.l),
            d = hypot(x - s.x - s.ux * u, z - s.z - s.uz * u) + [0, 0, 0.25, 0.6][r.look]
          if (d < least) [front, least] = [r, d]
        }
      }
      if (front) front.look = min(front.look, 1)
    }
    let wall = st.walls[Math.floor(hash * st.walls.length)],
      old = false
    if (b[0] === 1 && best === 0 && oldRow.length && b[1] < 125 && near(cx, cz, oldRow, 0.32) && dice(k, 9, 1) < 0.62) {
      old = true
      wall = OLD[Math.floor(dice(k, 9, 2) * OLD.length)]
      h = 8.4 / MPU
    }
    const base = g0 - 0.01,
      top = hillAt(cx, cz) + h,
      floors = max(1, Math.round(((top - g0) * MPU - 0.6) / FRONT.storey)),
      rise = (y) => ((y - g0) / (top - g0)) * floors
    // roof height, for the drive camera (it is pulled in front of a building rather than into it)
    pts.top = top
    pts.style = b[0]
    pts.wall = wall
    buildingTops.push([cx, cz, top])
    const wear = DRESS[b[0]] || DRESS[1],
      s0 = rise(base)
    low.copy(wall).multiplyScalar(0.93)
    for (const r of runs) {
      let [a, up] = wear[r.look],
        bays = max(1, Math.round(r.l / BAY)),
        u0 = 0
      if (old && r.look < 2) [a, up] = [oldShop, oldUp]
      if (r.l < BAY * 0.55) {
        // too narrow for a front of any kind: a strip from the middle of a plain wall
        a = up = blind
        bays = r.l / BAY
        u0 = 0.5 - bays / 2
      }
      for (const s of r.sides) {
        // (counted from left to right for whoever stands in front, so that signs can be read)
        const ua = u0 + (out > 0 ? 1 - s.at / r.l : s.at / r.l) * bays,
          ub = u0 + (out > 0 ? 1 - (s.at + s.l) / r.l : (s.at + s.l) / r.l) * bays,
          p = put(s.x, base, s.z, low, ua, s0, a, up, own, floors)
        put(s.X, base, s.Z, low, ub, s0, a, up, own, floors)
        put(s.X, top, s.Z, wall, ub, floors, a, up, own, floors)
        put(s.x, top, s.z, wall, ua, floors, a, up, own, floors)
        tri(p, p + 1, p + 2)
        tri(p, p + 2, p + 3)
        if (b[0] && r.look < 2 && r.l >= BAY * 0.55) shopFronts.push({ x: s.x, z: s.z, ux: s.ux, uz: s.uz, nx: s.uz * out, nz: -s.ux * out, l: s.l, ua, ub, kind: min(a, 2), own, floors, y: g0, storey: (top - g0) / floors, wall, old, id: k })
      }
    }
    const roofC = st.roofs[Math.floor(((hash * 7919) % 1) * st.roofs.length)],
      hip = st.hip && n === 4 && (x1 - x0) * (z1 - z0) < 0.5 && b[1] < 140
    if ((b[0] === 1 || b[0] === 2) && !hip && (x1 - x0) * (z1 - z0) > 0.004 && hash > 0.3) {
      // a water tank
      const tx = cx + ((hash * 13) % 1 - 0.5) * (x1 - x0) * 0.4,
        tz = cz + ((hash * 29) % 1 - 0.5) * (z1 - z0) * 0.4
      frame(tx, tz, 0, top, 1)(0, 0.024, 0, 0.03, 0.036, 0.03, hash > 0.62 ? 0x2f6fa8 : 0xc9cdd1, disc)
    }
    const f0 = f
    if (hip) {
      // hipped roof: a ridge along the long side, the typical Thai house and temple roof, with its eaves
      const len = (a, b) => hypot(pts[a][0] - pts[b][0], pts[a][1] - pts[b][1]),
        [A, B, C, Dd] = len(0, 1) + len(2, 3) >= len(1, 2) + len(3, 0) ? [0, 1, 2, 3] : [1, 2, 3, 0],
        mBC = [(pts[B][0] + pts[C][0]) / 2, (pts[B][1] + pts[C][1]) / 2],
        mDA = [(pts[Dd][0] + pts[A][0]) / 2, (pts[Dd][1] + pts[A][1]) / 2],
        L = hypot(mBC[0] - mDA[0], mBC[1] - mDA[1]) || 1e-6,
        ux = (mBC[0] - mDA[0]) / L,
        uz = (mBC[1] - mDA[1]) / L,
        short = (len(B, C) + len(Dd, A)) / 2,
        hs = min(short / 2, L / 2),
        rh = short * 0.34,
        e = min(0.017, short * 0.12),
        rf = pts.map(([x, z], i) => {
          const p = side[(i + 3) % 4],
            q = side[i],
            nx = (p.uz + q.uz) * out,
            nz = -(p.ux + q.ux) * out,
            m = e / max(0.5, 1 + p.ux * q.ux + p.uz * q.uz)
          return put(x + nx * m, top - e * 0.68, z + nz * m, roofC, 0, 0, PLAIN, 1, own, 0)
        }),
        rC = put(mBC[0] - ux * hs, top + rh, mBC[1] - uz * hs, roofC, 0, 0, PLAIN, 1, own, 0),
        rA = put(mDA[0] + ux * hs, top + rh, mDA[1] + uz * hs, roofC, 0, 0, PLAIN, 1, own, 0)
      tri(rf[A], rf[B], rC)
      tri(rf[A], rC, rA)
      tri(rf[B], rf[C], rC)
      tri(rf[C], rf[Dd], rA)
      tri(rf[C], rA, rC)
      tri(rf[Dd], rf[A], rA)
    } else {
      // an outline with wings, or a large hall: the tiles rise from every edge to a flat middle
      const d = st.hip && b[1] < 140 && tiles(side, out),
        flat = d ? inwards(side, out, d) : pts,
        y = (i) => (d ? top + d[i] * 0.68 : top),
        deck = d && max(...d) > 0.09 ? SLAB : roofC,
        // (the fields of its concrete run along its longest wall)
        run = side.reduce((a, b) => (b.l > a.l ? b : a)),
        cu = flat.map(([x, z]) => ((x - run.x) * run.ux + (z - run.z) * run.uz) / BAY),
        cw = flat.map(([x, z]) => ((x - run.x) * run.uz - (z - run.z) * run.ux) / BAY),
        u0 = Math.floor(min(...cu)),
        w0 = Math.floor(min(...cw)),
        rf = flat.map(([x, z], i) => put(x, y(i), z, deck, cu[i] - u0, cw[i] - w0, PLAIN, 0, own, 0))
      for (const [a, b2, c] of T.ShapeUtils.triangulateShape(flat.map(([x, z]) => new T.Vector2(x, z)), [])) tri(rf[a], rf[b2], rf[c])
      if (d) {
        const e = d.map((q) => -min(0.015, q * 0.25)),
          eaves = inwards(side, out, e).map(([x, z], i) => put(x, top + e[i] * 0.68, z, roofC, 0, 0, PLAIN, 1, own, 0)),
          upper = flat.map(([x, z], i) => put(x, y(i), z, roofC, 0, 0, PLAIN, 1, own, 0))
        for (let i = 0; i < n; i++) {
          const j = (i + 1) % n
          tri(eaves[i], eaves[j], upper[j])
          tri(eaves[i], upper[j], upper[i])
        }
        pts.tiles = [f0, f]
      }
    }
    // (which triangles are the roof, where it is not simply flat)
    if (hip) pts.tiles = [f0, f]
  }
  houseMesh = { pos, idx }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.BufferAttribute(pos.subarray(0, v * 3), 3))
  geo.setAttribute('color', new T.BufferAttribute(col.subarray(0, v * 3), 3, true))
  geo.setAttribute('wl', new T.BufferAttribute(wl.subarray(0, v * 2), 2))
  geo.setAttribute('wt', new T.BufferAttribute(wt.subarray(0, v * 4), 4))
  geo.setIndex(new T.BufferAttribute(idx.subarray(0, f), 1))
  geo.computeBoundingSphere()
  const mesh = new T.Mesh(geo, wallMaterial())
  mesh.castShadow = mesh.receiveShadow = true
  scene.add(mesh)
  return { vertices: v, triangles: f / 3 }
}
