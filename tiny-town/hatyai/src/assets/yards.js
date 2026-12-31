// ---- what stands before the houses and hangs on their walls ----
// The outer units of air conditioners on their brackets, with a fan that turns; plants in pots, water jars, gas bottles.
// All of it is thrown with the walls' own dice, so that a house always has the same. It is worked out for the squares near
// you only, when you come there, and drawn as instances: the nearest ones of each kind, which grow with the distance so
// that nothing pops up. Whoever walks bumps into it, and what stands on the ground breaks when it is run over.
const yards = (() => {
  const CELL_ = 2,
    COLS = Math.ceil(W / CELL_),
    ROWS = Math.ceil(D / CELL_),
    SIZE = 9, // numbers for each thing: x, y, z, the way it faces, size, colour, and which solid it is
    ROLE = { plain: 0, tint: 1, spin: 2 },
    GREENS = [0x3f7a2e, 0x5e8f34, 0x4c8436, 0x6fa044],
    CLAY = [0xb5623c, 0xa8552f, 0xc27a50, 0x8d4a30],
    GLAZE = [0x2f5a7a, 0xe6e2d6, 0x3a4a40, 0x7a3a2a, 0xd9d4c5, 0x56606a],
    BOTTLE = [0x2f7a4a, 0x2f5fa0, 0xc9702c, 0x8a9296]
  const cellOf = (x, z) => clamp(Math.floor((z + D / 2) / CELL_), 0, ROWS - 1) * COLS + clamp(Math.floor((x + W / 2) / CELL_), 0, COLS - 1)
  // parts, each a carving() and its role, as one shape. Where some of them are 'plain in the shade', only they cast one
  function shape(...parts) {
    const pos = [],
      col = [],
      role = []
    let casts = 0
    for (const [g, r = 0, body] of parts) {
      const { position, color } = g.done().attributes
      for (const v of position.array) pos.push(v)
      // (their roots: a byte is fine enough for them, dark ones too)
      for (const v of color.array) col.push(Math.round(Math.sqrt(v) * 255))
      for (let i = 0; i < position.count; i++) role.push(r)
      if (body) casts = role.length
    }
    const geo = new T.BufferGeometry()
    if (casts) geo.userData.casts = casts
    geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
    geo.setAttribute('color', new T.BufferAttribute(Uint8Array.from(col), 3, true))
    geo.setAttribute('role', new T.BufferAttribute(Uint8Array.from(role), 1))
    return geo
  }
  // a pot: [height, radius] from the ground up, then the soil in it
  const pot = (g, list, soil, color = 0xffffff, n = 10) => {
    g.turned(list, color, n)
    const [y, r] = list.at(-1)
    g.turned([[y + 0.002, r * 0.86], [y + 0.004, r * 0.86]], soil, n)
  }
  // a leaf from a to b, w wide in the middle, folded along its rib: both of its sides
  const leaf_ = (g, a, b, w, up, light, dark) => {
    const dx = b[0] - a[0],
      dz = b[2] - a[2],
      l = hypot(dx, dz) || 1e-6,
      m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + up, (a[2] + b[2]) / 2],
      s = [(-dz / l) * w, w * 0.35, (dx / l) * w],
      p = [m[0] + s[0], m[1] + s[1], m[2] + s[2]],
      q = [m[0] - s[0], m[1] + s[1], m[2] - s[2]]
    g.tri(a, p, m, light)
    g.tri(p, b, m, light)
    g.tri(a, m, q, dark)
    g.tri(m, b, q, dark)
  }
  const cooler = () => {
    // 80 x 55 x 30 cm, its back 5 cm off the wall; z runs out into the open
    const g = carving(),
      hole = carving(),
      f = carving(),
      s = carving(),
      [x0, x1, y0, y1, z0, z1] = [-0.4, 0.4, 0, 0.55, 0.05, 0.35],
      [cx, cy, r, n] = [-0.12, 0.275, 0.225, 14],
      rim = (i, q, z) => [cx + q * cos((i / n) * 2 * PI), cy + q * sin((i / n) * 2 * PI), z],
      // where a line from the middle of the fan meets the edge of the front
      edge = (i) => {
        const c = cos((i / n) * 2 * PI),
          v = sin((i / n) * 2 * PI),
          t = min(c > 0 ? (0.19 - cx) / c : c < 0 ? (x0 - cx) / c : 9, v > 0 ? (y1 - cy) / v : v < 0 ? (y0 - cy) / v : 9)
        return [cx + c * t, cy + v * t, z1]
      }
    g.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], 0xdedcd3)
    g.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], 0xdedcd3)
    g.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], 0xf1efe7)
    g.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], 0xb9b7ae)
    g.quad([0.19, y0, z1], [x1, y0, z1], [x1, y1, z1], [0.19, y1, z1], 0xe9e7de)
    for (let i = 0; i < n; i++) {
      g.quad(rim(i, r, z1), edge(i), edge(i + 1), rim(i + 1, r, z1), 0xe9e7de)
      hole.quad(rim(i, r, z1), rim(i + 1, r, z1), rim(i + 1, r, z1 - 0.1), rim(i, r, z1 - 0.1), 0x4a4e50)
      hole.tri([cx, cy, z1 - 0.1], rim(i, r, z1 - 0.1), rim(i + 1, r, z1 - 0.1), 0x1f2224)
      // (the grille: a ring, and spokes)
      f.quad(rim(i, 0.128, z1 + 0.012), rim(i, 0.14, z1 + 0.012), rim(i + 1, 0.14, z1 + 0.012), rim(i + 1, 0.128, z1 + 0.012), 0xd2d2cb)
    }
    // (the corners the rays miss)
    for (const [X, Y] of [[x0, y0], [x0, y1], [0.19, y0], [0.19, y1]]) {
      const near = Array.from({ length: n }, (_, i) => edge(i)).map((p) => [hypot(p[0] - X, p[1] - Y), p]).sort((p, q) => p[0] - q[0])
      const a = near.find(([, p]) => Math.abs(p[0] - X) < 1e-6)?.[1],
        b = near.find(([, p]) => Math.abs(p[1] - Y) < 1e-6)?.[1]
      if (a && b) (X < cx) === (Y < cy) ? g.tri([X, Y, z1], b, a, 0xe9e7de) : g.tri([X, Y, z1], a, b, 0xe9e7de)
    }
    for (const t of [0.4, 1.45, 2.49]) {
      const c = cos(t),
        v = sin(t)
      for (const k of [-1, 1]) f.box(cx + c * k * 0.115, cy + v * k * 0.115, z1 + 0.012, 0.2 * Math.abs(c) + 0.008, 0.2 * Math.abs(v) + 0.008, 0.004, 0xd2d2cb)
    }
    for (let i = 0; i < 5; i++) f.box(0.295, 0.3 + i * 0.045, z1 + 0.003, 0.13, 0.016, 0.006, 0x9a9a92)
    f.box(0.295, 0.13, z1 + 0.003, 0.09, 0.05, 0.006, 0x3f7fb0)
    // brackets, and the pipes in their white sleeve
    for (const x of [-0.29, 0.29]) {
      f.box(x, -0.02, 0.19, 0.035, 0.035, 0.36, 0x8b8f90)
      f.box(x, -0.12, 0.015, 0.035, 0.23, 0.03, 0x8b8f90)
    }
    f.box(0.43, 0.08, 0.13, 0.06, 0.06, 0.06, 0xe4e2d8)
    f.box(0.45, 0.24, 0.045, 0.055, 0.38, 0.055, 0xe4e2d8)
    // the fan
    for (let i = 0; i < 3; i++) {
      const p = (q, u, z) => [cx + q * cos((i / 3) * 2 * PI + u), cy + q * sin((i / 3) * 2 * PI + u), z1 + z]
      s.quad(p(0.05, 0, -0.03), p(0.2, -0.1, -0.03), p(0.2, 0.75, -0.075), p(0.05, 0.9, -0.075), 0x8f9698)
    }
    s.limb([[cx, cy, z1 - 0.08, 0.05], [cx, cy, z1 - 0.02, 0.045]], 0x6d7375, 8)
    return shape([g, ROLE.tint, true], [hole, ROLE.plain, true], [f], [s, ROLE.spin])
  }
  // (from across the street)
  const coolerFar = () => {
    const g = carving(),
      f = carving(),
      disc_ = (r, z, c) => {
        for (let i = 0; i < 8; i++) f.tri([-0.12, 0.275, z], [-0.12 + r * cos((i / 8) * 2 * PI), 0.275 + r * sin((i / 8) * 2 * PI), z], [-0.12 + r * cos(((i + 1) / 8) * 2 * PI), 0.275 + r * sin(((i + 1) / 8) * 2 * PI), z], c)
      }
    g.quad([-0.4, 0, 0.35], [0.4, 0, 0.35], [0.4, 0.55, 0.35], [-0.4, 0.55, 0.35], 0xe9e7de)
    g.quad([-0.4, 0, 0.05], [-0.4, 0, 0.35], [-0.4, 0.55, 0.35], [-0.4, 0.55, 0.05], 0xe9e7de)
    g.quad([0.4, 0, 0.35], [0.4, 0, 0.05], [0.4, 0.55, 0.05], [0.4, 0.55, 0.35], 0xe9e7de)
    g.quad([-0.4, 0.55, 0.35], [0.4, 0.55, 0.35], [0.4, 0.55, 0.05], [-0.4, 0.55, 0.05], 0xe9e7de)
    g.quad([-0.4, 0, 0.05], [0.4, 0, 0.05], [0.4, 0, 0.35], [-0.4, 0, 0.35], 0xe9e7de)
    disc_(0.225, 0.352, 0x2c3032)
    f.quad([-0.19, 0.205, 0.355], [-0.05, 0.205, 0.355], [-0.05, 0.345, 0.355], [-0.19, 0.345, 0.355], 0x7f8588)
    f.quad([0.225, 0.29, 0.354], [0.365, 0.29, 0.354], [0.365, 0.49, 0.354], [0.225, 0.49, 0.354], 0xb5b5ad)
    // (the brackets, and the pipes in their sleeve: only what the street sees of them)
    for (const x of [-0.29, 0.29]) f.quad([x, -0.095, 0.01], [x, -0.095, 0.35], [x, -0.005, 0.35], [x, -0.005, 0.01], 0x8b8f90)
    f.quad([0.422, 0.05, 0.072], [0.478, 0.05, 0.072], [0.478, 0.43, 0.072], [0.422, 0.43, 0.072], 0xe4e2d8)
    f.quad([0.478, 0.05, 0.072], [0.478, 0.05, 0.017], [0.478, 0.43, 0.017], [0.478, 0.43, 0.072], 0xe4e2d8)
    return shape([g, ROLE.tint, true], [f])
  }
  const croton = () => {
    const p = carving(),
      g = carving()
    pot(p, [[0, 0.1], [0.24, 0.155], [0.245, 0.175], [0.29, 0.18]], 0x4a3a2c)
    for (let i = 0; i < 20; i++) {
      const t = i * 2.4,
        h = 0.3 + i * 0.012,
        r = 0.2 - i * 0.004 + 0.03 * ((i * 7) % 3),
        [a, b] = [[0x3f7a2e, 0x2f6224], [0xc9a227, 0x8f8a2a], [0xb5412c, 0x7a2f24], [0x5e8f34, 0x3f7a2e], [0xd97a35, 0xa8482a]][(i * 3) % 5]
      leaf_(g, [0.02 * cos(t), h, 0.02 * sin(t)], [r * cos(t), h + 0.13 + 0.05 * ((i * 5) % 4) - (i < 6 ? 0.1 : 0), r * sin(t)], 0.042, 0.05, a, b)
    }
    return shape([p, ROLE.tint], [g])
  }
  const blades = () => {
    const p = carving(),
      g = carving()
    pot(p, [[0, 0.12], [0.05, 0.15], [0.24, 0.15], [0.25, 0.16], [0.28, 0.16]], 0x5a4636)
    for (let i = 0; i < 13; i++) {
      const t = i * 2.4,
        q = 0.025 + 0.007 * i,
        h = 0.68 - 0.022 * i + 0.05 * ((i * 3) % 4),
        [x, z] = [q * cos(t), q * sin(t)],
        lean = 0.35 + 0.05 * i,
        [X, Z] = [x + lean * q * 1.6 * cos(t), z + lean * q * 1.6 * sin(t)],
        s = [-sin(t + i) * 0.034, cos(t + i) * 0.034],
        y = 0.28,
        m = y + (h - y) * 0.6,
        at = (k, f, yy) => [mix(x, X, f) + s[0] * k, yy, mix(z, Z, f) + s[1] * k]
      g.quad(at(-0.7, 0, y), at(0, 0, y), at(0, 0.6, m), at(-1, 0.6, m), 0xb9b55a)
      g.quad(at(0, 0, y), at(0.7, 0, y), at(1, 0.6, m), at(0, 0.6, m), 0x3d6b3a)
      g.tri(at(-1, 0.6, m), at(1, 0.6, m), at(0, 1, h), i % 2 ? 0x5a8a4a : 0x8fa050)
    }
    return shape([p, ROLE.tint], [g])
  }
  const palm_ = () => {
    const p = carving(),
      g = carving()
    pot(p, [[0, 0.15], [0.08, 0.2], [0.3, 0.215], [0.34, 0.2], [0.36, 0.225], [0.4, 0.225]], 0x4a3a2c, 0xffffff, 12)
    for (let i = 0; i < 5; i++) g.limb([[0.05 * cos(i * 2.5), 0.38, 0.05 * sin(i * 2.5), 0.018], [0.07 * cos(i * 2.5), 0.85, 0.07 * sin(i * 2.5), 0.012]], 0x9aa84a, 5)
    for (let i = 0; i < 9; i++) {
      const t = (i / 9) * 2 * PI + (i % 2) * 0.2,
        up = i % 3 ? 1 : 0.55,
        rib = [[0.05, 0.75, 0.01], [0.17, 1.05 + 0.18 * up, 0.075], [0.36, 1.12 + 0.36 * up, 0.12], [0.55, 1.0 + 0.4 * up, 0.1], [0.7, 0.8 + 0.36 * up, 0.012]],
        at = ([r, y, w], s) => [r * cos(t) - s * w * sin(t), y - Math.abs(s) * w * 0.55, r * sin(t) + s * w * cos(t)]
      for (let k = 0; k + 1 < rib.length; k++)
        for (const s of [1, -1]) {
          g.quad(at(rib[k], 0), at(rib[k + 1], 0), at(rib[k + 1], s), at(rib[k], s), [0x5f9a3a, 0x79ab46, 0x4f8a34][(i + k) % 3])
        }
    }
    return shape([p, ROLE.tint], [g])
  }
  // a round shrub of many faces, each of another green: rings [height, radius]
  const bush = (g, list, n, tones, x = 0, z = 0) => {
    const at = (j, i) => {
      const [y, r] = list[j],
        t = ((i + (j % 2) * 0.5) / n) * 2 * PI,
        q = r * (0.88 + 0.24 * (((i % n) * 7 + j * 5) % 4) * 0.33)
      return [x + q * cos(t), y, z - q * sin(t)]
    }
    for (let j = 0; j + 1 < list.length; j++)
      for (let i = 0; i < n; i++) {
        const c = tones[(i * 5 + j * 3) % tones.length],
          e = tones[(i * 3 + j * 7 + 1) % tones.length],
          [a, b, u, v] = [at(j, i), at(j, i + 1), at(j + 1, i), at(j + 1, i + 1)]
        g.tri(a, b, j % 2 ? u : v, c)
        j % 2 ? g.tri(b, v, u, e) : g.tri(a, v, u, e)
      }
  }
  const paper = () => {
    // bougainvillea
    const p = carving(),
      g = carving()
    pot(p, [[0, 0.17], [0.05, 0.19], [0.32, 0.24], [0.33, 0.26], [0.4, 0.26]], 0x4a3a2c, 0xffffff, 12)
    g.limb([[0, 0.38, 0, 0.03], [0.03, 0.6, 0.02, 0.022], [-0.02, 0.85, 0, 0.016]], 0x7a6650, 5)
    bush(g, [[0.56, 0.05], [0.68, 0.27], [0.86, 0.36], [1.05, 0.33], [1.22, 0.19], [1.3, 0.02]], 9, GREENS)
    for (let i = 0; i < 34; i++) {
      const y = 0.66 + ((i * 0.618) % 1) * 0.6,
        t = i * 2.4,
        r = 0.4 * Math.sqrt(max(0.05, 1 - ((y - 0.92) / 0.4) ** 2)) + 0.01,
        s = 0.035 + 0.012 * (i % 3),
        c = [0xd63a8a, 0xe85aa0, 0xc22f78, 0xf07ab4][i % 4],
        m = [r * cos(t), y, r * sin(t)],
        e = [-sin(t) * s, 0, cos(t) * s]
      g.tri([m[0] - e[0], y - s * 0.6, m[2] - e[2]], [m[0] + cos(t) * 0.025, y + s, m[2] + sin(t) * 0.025], [m[0] + e[0], y - s * 0.6, m[2] + e[2]], c)
    }
    return shape([p, ROLE.tint], [g])
  }
  const column = () => {
    // a clipped banyan in a square tub
    const p = carving(),
      g = carving()
    p.box(0, 0.17, 0, 0.36, 0.34, 0.36, 0xffffff)
    p.box(0, 0.335, 0, 0.4, 0.05, 0.4, 0xe9e9e4)
    g.box(0, 0.362, 0, 0.32, 0.006, 0.32, 0x4a3a2c)
    bush(g, [[0.38, 0.12], [0.5, 0.18], [0.72, 0.195], [0.94, 0.19], [1.16, 0.175], [1.36, 0.13], [1.5, 0.02]], 8, GREENS)
    return shape([p, ROLE.tint], [g])
  }
  const jar = () => {
    const p = carving(),
      g = carving()
    p.turned([[0, 0.17], [0.06, 0.24], [0.28, 0.34], [0.45, 0.35], [0.6, 0.27], [0.66, 0.2], [0.68, 0.22], [0.71, 0.22]], 0xffffff, 14)
    p.turned([[0.36, 0.352], [0.38, 0.358], [0.4, 0.352]], 0xcfa060, 14)
    g.turned([[0.712, 0.24], [0.73, 0.24], [0.75, 0.05]], 0xc3c8ca, 14)
    g.turned([[0.75, 0.03], [0.78, 0.035]], 0x9ea3a5, 6)
    return shape([p, ROLE.tint], [g])
  }
  const bottle = () => {
    const p = carving(),
      g = carving()
    g.turned([[0, 0.12], [0.04, 0.12]], 0x55595b, 12)
    p.turned([[0.04, 0.13], [0.09, 0.15], [0.42, 0.15], [0.5, 0.115], [0.53, 0.05]], 0xffffff, 12)
    g.turned([[0.53, 0.03], [0.6, 0.03]], 0xc9b06a, 6)
    for (let i = 0; i < 3; i++) g.box(0.09 * cos(i * 2.1), 0.56, 0.09 * sin(i * 2.1), 0.02, 0.12, 0.02, 0x9a9d9e)
    g.turned([[0.6, 0.1], [0.63, 0.1]], 0x9a9d9e, 10)
    return shape([p, ROLE.tint], [g])
  }
  // reach: from how far they are seen, most: at once; r, high: how much room they take up, in metres; low: fits under a window
  // (near: up to where the finer model is shown)
  const KINDS = {
    cooler: { make: cooler, far: coolerFar, near: 0.9, close: 24, reach: 3.9, most: 130, tones: [0xffffff, 0xf4f0e4, 0xe9e6dc] },
    croton: { make: croton, reach: 2.3, most: 70, r: 0.19, high: 0.55, tones: CLAY },
    blades: { make: blades, reach: 2.3, most: 50, r: 0.17, high: 0.6, tones: GLAZE },
    palm: { make: palm_, reach: 2.8, most: 40, r: 0.24, high: 1.1, tones: GLAZE },
    paper: { make: paper, reach: 2.8, most: 36, r: 0.27, high: 1, tones: CLAY },
    column: { make: column, reach: 2.8, most: 36, r: 0.21, high: 1.2, tones: [0xe9e7df, 0xb9b7af, 0x6d6f70] },
    jar: { make: jar, reach: 2.4, most: 40, r: 0.35, high: 0.72, tones: [0x6b4a30, 0x54382a, 0x7a5a3a] },
    bottle: { make: bottle, reach: 1.7, most: 20, r: 0.16, high: 0.6, tones: BOTTLE },
  }
  const names = Object.keys(KINDS)
  let src = null, // the walls of all houses
    from = null, // where the walls of each square begin in the list of them
    walls = null,
    doors = null, // the walls with a garage in them
    meshes = null
  const cells = new Map()
  // Takes down which wall lies in which square, once the houses stand (pack.js). geo: all of them; opened: the walls with a
  // garage in them. (Again when the graphics card has forgotten everything: then what is solid is gone as well)
  function start(geo, opened) {
    const { position, wl, wt } = geo.attributes,
      idx = geo.index.array
    src = { pos: position.array, wl: wl.array, wt: wt.array }
    cells.clear()
    doors = new Map(opened.map((w) => [w.p, w]))
    if (!walls) {
      const ranges = new Set(['houseFront', 'houseSide', 'back', 'shop', 'soi'].map(rangeId)),
        list = [],
        count = new Uint32Array(COLS * ROWS + 1)
      for (let t = 0; t < idx.length; ) {
        const p = idx[t],
          wear = src.wt[p * 4]
        if (ranges.has(wear)) {
          const c = cellOf((src.pos[p * 3] + src.pos[p * 3 + 3]) / 2, (src.pos[p * 3 + 2] + src.pos[p * 3 + 5]) / 2)
          list.push(c, p)
          count[c + 1]++
        }
        t += wear === PLAIN ? 3 : 6
      }
      for (let c = 0; c < count.length - 1; c++) count[c + 1] += count[c]
      from = count
      walls = new Uint32Array(list.length / 2)
      const next = from.slice()
      for (let i = 0; i < list.length; i += 2) walls[next[list[i]]++] = list[i + 1]
    }
    if (meshes) return
    meshes = names.flatMap((kind) => {
      const K = KINDS[kind]
      return (K.far ? [[K.make, K.close, 0, K.near], [K.far, K.most, K.near, 0]] : [[K.make, K.most, 0, 0]]).map(([make, most, more, less]) => {
        const end = { value: 1 },
          geo = make(),
          { casts } = geo.userData,
          m = new T.InstancedMesh(geo, material(end), most)
        if (casts) {
          m.onBeforeShadow = () => geo.setDrawRange(0, casts)
          m.onAfterShadow = () => geo.setDrawRange(0, Infinity)
        }
        m.instanceColor = new T.InstancedBufferAttribute(new Float32Array(most * 3), 3)
        for (const a of [m.instanceMatrix, m.instanceColor]) a.setUsage(T.DynamicDrawUsage)
        m.frustumCulled = m.visible = false
        m.castShadow = m.receiveShadow = true
        m.userData.moves = true
        scene.add(m)
        geo.computeBoundingSphere()
        return { mesh: m, kind, most, more, less, end, small: geo.boundingSphere.radius < 0.032 }
      })
    })
    // (a flower pot throws no shadow that could be made out on the map of the street, and the simple shapes stand too far off
    // for the sharp one: shades.js)
    CASTS.push((pass) => {
      for (const { mesh, more, small } of meshes) mesh.castShadow = pass < 0 || (pass ? !small : more < 1.6)
    })
  }

  // ---- which wall has what
  const tint = new T.Color()
  function furnish(c) {
    const { pos, wl, wt } = src,
      list = Object.fromEntries(names.map((n) => [n, []])),
      solid_ = [],
      [FRONT_, SIDE, BACK_, SHOP_, SOI, UP, OLD] = ['houseFront', 'houseSide', 'back', 'shop', 'soi', 'upper', 'old'].map(rangeId),
      put = (kind, x, y, z, h, size, die) => {
        const K = KINDS[kind]
        tint.set(K.tones[Math.floor(die * 0.999 * K.tones.length)]).multiplyScalar(0.9 + ((die * 37) % 1) * 0.2)
        let q = null
        if (K.r) {
          // (soft: vehicles do not stop at it, they break it)
          q = solids.round(x, z, K.r * size * MAN * 0.95, y, y + K.high * size * MAN, { soft: true, yard: true })
        } else q = solids.box(x + sin(h) * 0.2 * MAN * size, z + cos(h) * 0.2 * MAN * size, h, 0.4 * MAN * size, 0.15 * MAN * size, y, y + 0.55 * MAN * size, { yard: true })
        list[kind].push(x, y, z, h, size * MAN, tint.r, tint.g, tint.b, solid_.push(q) - 1)
      }
    for (let i = from[c]; i < from[c + 1]; i++) {
      const p = walls[i],
        wear = wt[p * 4],
        above = wt[p * 4 + 1],
        own = wt[p * 4 + 2],
        floors = wt[p * 4 + 3],
        x = pos[p * 3],
        z = pos[p * 3 + 2],
        dx = pos[p * 3 + 3] - x,
        dz = pos[p * 3 + 5] - z,
        l = hypot(dx, dz),
        ua = wl[p * 2] / 256,
        ub = wl[p * 2 + 2] / 256,
        out = ua > ub ? 1 : -1,
        [ux, uz] = [dx / l, dz / l],
        [nx, nz] = [uz * out, -ux * out],
        wide = l / Math.abs(ub - ua),
        M = wide / FRONT.bay, // units to a metre of its bays
        y0 = pos[p * 3 + 1] + 0.01,
        storey = (pos[p * 3 + 7] - y0) / floors,
        h = atan2(nx, nz),
        gate = doors.get(p),
        // a spot before the wall: metres from the left end of a bay, units out from the wall
        spot = (k, m, o) => {
          const u = (l * (k + m / FRONT.bay - ua)) / (ub - ua)
          return [x + ux * u + nx * o, z + uz * u + nz * o, u]
        },
        front = wear === FRONT_ || wear === SHOP_ || wear === SOI,
        house = wear === FRONT_ || wear === SIDE,
        // how fond they are of plants here
        green = dice(own, Math.round(l * 1000), 121)
      const stand = (kind, k, m, die) => {
        const K = KINDS[kind],
          size = 0.86 + ((die * 61) % 1) * 0.3,
          r = K.r * size * MAN,
          [X, Z, u] = spot(k, m, r + 0.0035 + ((die * 19) % 1) * 0.004)
        if (u < r + 0.004 || u > l - r - 0.004) return
        if (gate) for (const g of gate.holes) if (Math.abs(u - g.m) < g.half + r + 0.006) return
        // (not on the pavement, where people walk)
        if (onRoad(X, Z) || onRoad(X + nx * r, Z + nz * r) || buildingAt(X, Z) || buildingAt(X + nx * r, Z + nz * r) || deckAt(X, Z) || noGround(X, Z, 0.02) || parkedOn(X, Z, r)) return
        const y = floorAt(X, Z)
        if (Math.abs(y - y0) > 0.02 || openWater(X, Z) || solids.bars(X, Z, y + 0.004, y + 0.04, r) || stakeNear(X, Z, r + 0.003) || bySign(X, Z, r, { before: true })) return
        put(kind, X, y, Z, h + die * 6.28, size, (die * 113) % 1)
      }
      const hang = (k, s, m, up, die) => {
        // m: the middle of the unit, up: its foot, in the metres of the front
        const [X, Z, u] = spot(k, m, 0.0004),
          y = y0 + (s + up / FRONT.storey) * storey
        if (u < 0.016 || u > l - 0.016 || y + 0.018 > pos[p * 3 + 7]) return
        if (gate && !s) for (const g of gate.holes) if (Math.abs(u - g.m) < g.half + 0.016) return
        for (const o of [0.006, 0.016]) if (buildingAt(X + nx * o, Z + nz * o)) return
        if (bySign(X + nx * 0.006, Z + nz * 0.006, 0.014, { y0: y - 0.004, y1: y + 0.02 }) || deckAt(X, Z) || (!s && solids.bars(X + nx * 0.012, Z + nz * 0.012, y, y + 0.017, 0.01))) return
        put('cooler', X, y, Z, h, 1, die)
      }
      for (let k = Math.ceil(min(ua, ub) - 0.01); k + 1 <= max(ua, ub) + 0.01; k++) {
        const pick = dice(k, own, 1)
        if (wear === FRONT_) {
          // plants beside the door and below the windows
          if (green > 0.3) {
            const layer = Math.floor(pick * 4),
              // (metres along the bay, and whether something tall may stand there)
              places = [[[0.16, 1], [1.95, 1], [2.4, 0], [2.85, 0], [3.3, 0], [3.82, 1]], [[0.2, 1], [3.8, 1]], [], [[0.22, 1], [0.7, 1], [1.2, 0], [1.65, 0], [2.1, 0], [2.55, 0], [3.3, 1], [3.8, 1]]][layer]
            places.forEach(([m, tall], j) => {
              const die = dice(k * 16 + j, own, 122)
              if (die > (green - 0.2) * 0.95) return
              const q = dice(k * 16 + j, own, 123)
              stand(tall ? (q < 0.24 ? 'croton' : q < 0.4 ? 'blades' : q < 0.62 ? 'palm' : q < 0.8 ? 'paper' : q < 0.93 ? 'column' : 'jar') : q < 0.68 ? 'croton' : 'blades', k, m, dice(k * 16 + j, own, 124))
            })
          }
        } else if (wear === SIDE) {
          if (dice(k, own, 125) < 0.05) stand('jar', k, 0.8 + 2.4 * dice(k, own, 126), dice(k, own, 127))
          // (a house has one or two: below a window, or on the bare wall)
          if (dice(k, own, 128) < 0.26) hang(k, 0, pick < 0.5 ? 1.2 + 1.6 * dice(k, own, 129) : 0.8 + 2.4 * dice(k, own, 129), pick < 0.5 ? 0.14 : 0.5, dice(k, own, 130))
          for (let s = 1; s < floors; s++) if (dice(k, own, 131 + s) < 0.17) hang(k, s, 1.1 + 1.8 * dice(k, own, 140 + s), 0.16, dice(k, own, 150 + s))
        } else if (wear === BACK_) {
          for (let s = 0; s < floors; s++) if (dice(k, own, 131 + s) < (s ? 0.24 : 0.12)) hang(k, s, 1 + 2 * dice(k, own, 140 + s), 0.16, dice(k, own, 150 + s))
        } else {
          // shops: a pot before the pillar between two of them, the gas bottle of the kitchen, and the units on the floors above
          const kind = wear === SHOP_ ? 0 : 1,
            [first, many] = RANGE[kind ? 'soi' : 'shop'],
            layer = first + Math.floor(pick * many)
          if (dice(k, own, 122) < 0.3) stand(['croton', 'blades', 'palm', 'column', 'paper'][Math.floor(dice(k, own, 123) * 5)], k, 0.02, dice(k, own, 124))
          if (layer === LAYER.food && dice(k, own, 125) < 0.55) stand('bottle', k, 3.9, dice(k, own, 126))
          if (above !== UP) continue
          const pair = k >> 1,
            sign = dice(k, own, SHOP.sign) < SHOP.signShare[kind]
          for (let s = 1; s < floors; s++) {
            const spoilt = dice(k, own, 16 + s) < 0.17,
              up = spoilt ? RANGE.worn[0] + Math.floor(dice(k, own, 70 + s) * RANGE.worn[1]) : RANGE.upper[0] + Math.floor(dice(dice(0, own, SHOP.alike) < 0.6 ? 0 : pair, own, SHOP.window) * RANGE.upper[1])
            if (up === LAYER.balcony || up === LAYER.arches || up === LAYER.fins) continue
            if (up === LAYER.cooler) {
              hang(k, s, 3.05, 1.62, dice(k, own, 150 + s))
              if (s > 1 || !(sign || hasBoard(...spot(k, FRONT.bay / 2, 0)))) hang(k, s, 3.05, 0.5, dice(k, own, 160 + s))
            } else if ((s > 1 || !(sign || hasBoard(...spot(k, FRONT.bay / 2, 0)))) && dice(k, own, 50 + s) < 0.2) hang(k, s, 0.75 + 2.5 * dice(k, own, 55 + s), 0.12, dice(k, own, 150 + s))
          }
        }
      }
    }
    list.solid = solid_
    cells.set(c, list)
    for (const q of ascents.list) clear_(q, list)
    return list
  }
  // a ladder or stairs go up there (ascent.js): what hangs or stands in the way of whoever climbs them goes, whether the way
  // up was found first or the pot
  function clear_({ x, z, nx, nz, kind, y, top }, cell) {
    const [from_, to, out] = kind === 'stairs' ? [-0.1, 0.08, 0.085] : [-0.026, 0.026, 0.07]
    for (const name of names) {
      const a = cell[name]
      for (let i = 0; i < a.length; i += SIZE) {
        const dx = a[i] - x,
          dz = a[i + 2] - z
        if (!a[i + 4] || Math.abs(dx) > 0.2 || Math.abs(dz) > 0.2 || a[i + 1] > top + 0.05 || a[i + 1] < y - 0.03) continue
        const u = dx * nz - dz * nx,
          w = dx * nx + dz * nz,
          r = (KINDS[name].r || 0.42) * a[i + 4]
        if (u > from_ - r && u < to + r && w > -0.02 && w < out + r) gone(cell, a, i)
      }
    }
  }
  const giveWay = (q) => {
    for (const cell of cells.values()) clear_(q, cell)
  }
  function gone(cell, a, i) {
    a[i + 4] = 0
    const w = cell.solid[a[i + 8]]
    w.lo = w.hi = Infinity
    last.anew = true
  }

  // ---- drawing them
  const clock = { value: 0 }
  function material(end) {
    const mat = new T.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: T.DoubleSide, forceSinglePass: true })
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.uSpin = clock
      sh.uniforms.uEnd = end
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nattribute float role;\nuniform float uSpin, uEnd;')
        // (the colour of the instance is that of the pot, not of the plant in it)
        .replace('#include <color_vertex>', 'vColor = color * color * mix(vec3(1.0), instanceColor, step(0.5, role) * step(role, 1.5));')
        .replace(
          '#include <begin_vertex>',
          `vec3 transformed = position;
          if (role > 1.5) {
            float t = uSpin + instanceMatrix[3].x * 7.0, c = cos(t), s = sin(t);
            vec2 q = transformed.xy - vec2(-0.12, 0.275);
            transformed.xy = vec2(-0.12, 0.275) + vec2(c * q.x - s * q.y, s * q.x + c * q.y);
          }
          transformed *= 1.0 - smoothstep(0.8, 0.99, distance(instanceMatrix[3].xyz, cameraPosition) / uEnd);`,
        )
    }
    mat.customProgramCacheKey = () => 'yards'
    return mat
  }
  const last = { x: 1e9, z: 0, yaw: 0, fine: 0 },
    near_ = [],
    around = []
  function look(cam, fine) {
    if (!meshes) return
    const e = cam.matrixWorld.elements,
      x = e[12],
      z = e[14],
      yaw = atan2(e[8], e[10])
    clock.value = (time * 11) % (2 * PI)
    // the squares round you: those where nobody has been yet one after the other, all of them when you have just arrived
    let made = 0
    around.length = 0
    const jump = Math.abs(x - last.x) + Math.abs(z - last.z) > 3
    for (let j = Math.floor((z - 3.9 + D / 2) / CELL_); j <= Math.floor((z + 3.9 + D / 2) / CELL_); j++)
      for (let i = Math.floor((x - 3.9 + W / 2) / CELL_); i <= Math.floor((x + 3.9 + W / 2) / CELL_); i++) {
        if (i < 0 || j < 0 || i >= COLS || j >= ROWS) continue
        let list = cells.get(j * COLS + i)
        if (!list && (jump || !made)) (list = furnish(j * COLS + i)), made++
        if (list) around.push(list)
      }
    if (!made && !last.anew && hypot(x - last.x, z - last.z) < 0.15 && Math.abs(sin((yaw - last.yaw) / 2)) < 0.1 && last.fine === fine) return
    Object.assign(last, { x, z, yaw, fine, anew: false })
    const l = hypot(e[8], e[10]) || 1,
      ux = -e[8] / l,
      uz = -e[10] / l,
      slope = Math.tan((cam.fov * PI) / 360) * cam.aspect * 1.1 + 0.25
    for (const { mesh, kind, most, more, less, end } of meshes) {
      const reach = less || KINDS[kind].reach * fine
      near_.length = 0
      for (const cell of around) {
        const a = cell[kind]
        for (let i = 0; i < a.length; i += SIZE) {
          if (!a[i + 4]) continue
          const dx = a[i] - x,
            dz = a[i + 2] - z,
            d = hypot(dx, dz, a[i + 1] - e[13]),
            along = dx * ux + dz * uz
          if (d >= more && d < reach + (less ? 0 : 0.15) && along > -0.35 && Math.abs(dx * uz - dz * ux) < along * slope + 0.5) near_.push([d, a, i])
        }
      }
      // (too many: they end sooner)
      if (near_.length > most) {
        near_.sort((p, q) => p[0] - q[0])
        near_.length = most
        end.value = less ? 1e3 : near_[most - 1][0]
      } else end.value = less ? 1e3 : reach
      const at = mesh.instanceMatrix.array,
        tones = mesh.instanceColor.array
      for (let n = 0; n < near_.length; n++) {
        const [, a, i] = near_[n],
          k = a[i + 4],
          c = cos(a[i + 3]) * k,
          s = sin(a[i + 3]) * k,
          o = n * 16
        at[o] = c
        at[o + 1] = at[o + 3] = at[o + 4] = at[o + 6] = at[o + 7] = at[o + 9] = at[o + 11] = 0
        at[o + 2] = -s
        at[o + 5] = k
        at[o + 8] = s
        at[o + 10] = c
        at[o + 12] = a[i]
        at[o + 13] = a[i + 1]
        at[o + 14] = a[i + 2]
        at[o + 15] = 1
        tones[n * 3] = a[i + 5]
        tones[n * 3 + 1] = a[i + 6]
        tones[n * 3 + 2] = a[i + 7]
      }
      mesh.count = near_.length
      mesh.visible = mesh.count > 0
      if (!mesh.count) continue
      upload(mesh.instanceMatrix, mesh.count * 16)
      upload(mesh.instanceColor, mesh.count * 3)
    }
  }

  // ---- a vehicle runs over what stands on the ground: it goes to pieces. Returns how hard that was, 0: nothing there
  function crush(b) {
    const v = hypot(b.vx, b.vz)
    if (!meshes || v < 0.03) return 0
    const { long, wide } = b.unit.kind,
      c = cos(b.h),
      s = sin(b.h),
      reach = long + 0.012
    let hard = 0
    for (let j = Math.floor((b.z - reach + D / 2) / CELL_); j <= Math.floor((b.z + reach + D / 2) / CELL_); j++)
      for (let i = Math.floor((b.x - reach + W / 2) / CELL_); i <= Math.floor((b.x + reach + W / 2) / CELL_); i++) {
        const cell = cells.get(j * COLS + i)
        if (!cell) continue
        for (const kind of names) {
          const K = KINDS[kind]
          if (!K.r) continue
          const a = cell[kind]
          for (let q = 0; q < a.length; q += SIZE) {
            const dx = a[q] - b.x,
              dz = a[q + 2] - b.z
            if (!a[q + 4] || Math.abs(dx) > reach || Math.abs(dz) > reach || Math.abs(a[q + 1] - b.g) > 0.05) continue
            const r = K.r * a[q + 4] * 0.8
            if (Math.abs(dx * c - dz * s) > long + r || Math.abs(dx * s + dz * c) > wide + r) continue
            burst(kind, a, q, b)
            gone(cell, a, q)
            hard = max(hard, min(1, v * (kind === 'jar' ? 1.6 : 1)))
          }
        }
      }
    return hard
  }
  const shard = new T.Color()
  function burst(kind, a, q, b) {
    const k = a[q + 4],
      high = KINDS[kind].high * k,
      fling = (n, color, size, up, life, fall = 0.5) => {
        for (let i = 0; i < n; i++)
          mote(a[q] + either(0.006), a[q + 1] + (0.2 + 0.8 * Math.random()) * high * up, a[q + 2] + either(0.006), b.vx * (0.3 + Math.random() * 0.6) + either(0.05), 0.03 + Math.random() * 0.07, b.vz * (0.3 + Math.random() * 0.6) + either(0.05), size, color, life * (0.7 + Math.random() * 0.6), fall)
      }
    shard.setRGB(a[q + 5], a[q + 6], a[q + 7])
    fling(12, shard.getHex(), -0.0022, 0.5, 1.6)
    if (kind === 'jar') fling(10, 0xbcd4d8, -0.0014, 0.8, 0.9)
    else if (kind !== 'bottle') {
      fling(9, 0x4a3a2c, -0.0014, 0.5, 1.2)
      fling(14, kind === 'paper' ? 0xd63a8a : 0x4c8436, -0.0018, 1, 1.8, 0.22)
    }
  }
  return { start, look, crush, giveWay, KINDS, cells: () => cells, furnish }
})()
