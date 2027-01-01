// ---- the bodies of cars ----
// A car is bent sheet metal: one shell that runs from the middle of the nose round the corner, along the side, over the
// wheels and round the tail, and another one over it, the glass house, with its pillars, panes and roof. Both are written
// down as a few curves in metres (x forward, y up, z to the right) and cut into strips here, three times over: for what
// stands next to you (0), for what drives before you (1), and for what is further off (2). The map has models of its own.
const MAKERS = (() => {
  const { paint: METAL, glass: PANE, chrome: BRIGHT, lamp: LENS, tail: RED, black: GLOSSY, plate: PLATE } = MATTER,
    FINE = [
      { arc: 9, arch: 12, v: [0, 0.06, 0.18, 0.34, 0.5, 0.64, 0.745, 0.785, 0.9, 1], deck: [0.05, 0.14, 0.4, 0.7, 1], pane: [0, 0.05, 0.35, 0.65, 0.92, 1], roof: [0.05, 0.18, 0.5, 1], tyre: 26, screen: 5, trim: 2 },
      { arc: 5, arch: 7, v: [0, 0.08, 0.34, 0.62, 0.78, 1], deck: [0.07, 0.4, 1], pane: [0, 0.06, 0.92, 1], roof: [0.08, 0.35, 1], tyre: 14, screen: 3, trim: 1 },
      { arc: 3, arch: 3, v: [0, 0.42, 1], deck: [0.1, 1], pane: [0, 0.92, 1], roof: [0.12, 1], tyre: 8, screen: 1, trim: 0 },
    ]
  // a smooth curve through points [x, y], in the order of x, that never swings out beyond them
  function through(pts) {
    const n = pts.length,
      d = pts.slice(1).map(([x, y], i) => (y - pts[i][1]) / (x - pts[i][0])),
      m = pts.map((_, i) => (n < 2 ? 0 : !i ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : (2 * d[i - 1] * d[i]) / (d[i - 1] + d[i])))
    return (x) => {
      if (n < 2 || x <= pts[0][0]) return pts[0][1]
      if (x >= pts[n - 1][0]) return pts[n - 1][1]
      let i = 0
      while (x > pts[i + 1][0]) i++
      const h = pts[i + 1][0] - pts[i][0],
        t = (x - pts[i][0]) / h,
        q = t * t,
        c = q * t
      return pts[i][1] * (2 * c - 3 * q + 1) + h * m[i] * (c - 2 * q + t) + pts[i + 1][1] * (3 * q - 2 * c) + h * m[i + 1] * (c - q)
    }
  }
  // what a face is made of: [colour, mask, matter, part of the vehicle, point it turns about]
  const BODY = [0xffffff, PAINT, METAL],
    BLACK = [0x0b0c0e, 0, MATTER.dull],
    TRIMMED = [0x141518, 0, GLOSSY],
    SHINY = [0xc6cace, 0, BRIGHT]
  function coach(o, level) {
    const s = sculpt(),
      q = FINE[level],
      { nose, tail, half, axles, r, arch, front, rear, flare = 0.012, bed } = o,
      [sill, belt, plan, lean, crown] = [o.sill, o.belt, o.plan, o.lean, o.crown].map(through),
      end = { 1: through(front.set), [-1]: through(rear.set) },
      x0 = { 1: max(...axles) + arch + 0.02, [-1]: min(...axles) - arch - 0.02 }
    // a point of the side: how far along, and from the lower edge (0) to the shoulder (1)
    const flank = (x, v, lo = sill(x)) => {
      const y = mix(lo, belt(x), v)
      let z = plan(x) * half - lean(clamp((y - sill(x)) / (belt(x) - sill(x)), 0, 1))
      for (const a of axles) {
        const d = max(0, hypot(x - a, y - r) - arch)
        if (d < 0.16) z += flare * (1 - d / 0.16) ** 2
      }
      return [x, y, z]
    }
    // a point of the nose (d: 1) or the tail (-1): u from its middle (0) round the corner to where the side begins (1), and
    // beyond that in metres along the side
    const bow = (d, u, v) => {
      if (u >= 1) return flank(x0[d] - d * (u - 1), v)
      const a = (max(u, 0) * PI) / 2,
        e = 2 / (d > 0 ? front : rear).n,
        w = flank(x0[d], v)[2],
        x = (k) => x0[d] + d * ((d > 0 ? nose - x0[1] : x0[-1] - tail) - end[d](k)) * cos(a) ** e
      return [x(v), mix(sill(x(0)), belt(x(1)), v), w * sin(a) ** e]
    }
    // one face of the right side and its mirror image on the left
    const same = (p, k) => Math.abs(p[0] - k[0]) + Math.abs(p[1] - k[1]) + Math.abs(p[2] - k[2]) < 1e-5
    const add = (p, c, d) => {
      const pts = p.filter((a, i) => !same(a, p[(i + 1) % p.length]))
      if (pts.length < 3) return
      const [color, mask = 0, matter = 0, part = 0, hub = [0, 0, 0]] = c
      s.faces.push({ p: d > 0 ? pts : pts.map(([x, y, z]) => [x, y, -z]).reverse(), color, mask, matter, part, hub, shine: matter === METAL || matter === PANE ? 0.9 : 0 })
    }
    // rows of points, each from below upwards (or from the edge to the middle), from the front to the back
    const web = (rows, look, sides = [1, -1]) => {
      for (let i = 0; i < rows.length - 1; i++)
        for (let j = 0; j < rows[i].length - 1; j++)
          for (const d of sides) {
            const c = typeof look === 'function' ? look(i, j, d) : look
            if (c) add([rows[i][j], rows[i][j + 1], rows[i + 1][j + 1], rows[i + 1][j]], c, d)
          }
    }
    // ---- the shell: its columns, from the middle of the nose to the middle of the tail
    const cols = []
    for (let i = 0; i < q.arc; i++) cols.push({ d: 1, u: i / q.arc })
    {
      const wheels = [...axles].sort((a, b) => b - a),
        own = (o.cols || []).filter((x) => x < x0[1] - 0.03 && x > x0[-1] + 0.03 && !wheels.some((a) => Math.abs(x - a) < arch + 0.02)).sort((a, b) => b - a)
      cols.push({ x: x0[1] })
      for (const a of wheels) {
        while (own.length && own[0] > a) cols.push({ x: own.shift() })
        cols.push({ x: a + arch })
        for (let i = 0; i <= q.arch; i++) cols.push({ x: a + arch * cos((PI * i) / q.arch), lo: r + arch * sin((PI * i) / q.arch), a })
        cols.push({ x: a - arch })
      }
      for (const x of own) cols.push({ x })
      cols.push({ x: x0[-1] })
    }
    for (let i = q.arc - 1; i >= 0; i--) cols.push({ d: -1, u: i / q.arc })
    const at = (c, v) => (c.d ? bow(c.d, c.u, v) : flank(c.x, v, c.lo)),
      shell = cols.map((c) => q.v.map((v) => at(c, v))),
      [dx1, dx0] = o.door || [9, 9],
      hinge = [dx1, belt(dx1) - 0.45, half],
      inDoor = (a, b, d) => d > 0 && min(a, b) >= dx0 - 0.001 && max(a, b) <= dx1 + 0.001 && !!o.door
    web(shell, (i, j, d) => {
      const a = shell[i][j][0],
        b = shell[i + 1][j][0],
        low = q.v[j + 1] <= (o.plastic || 0) + 0.001
      if (level < 2 && j && !cols[i].d && !cols[i + 1].d && inDoor(a, b, d)) return [...BODY, PART.door, hinge]
      return low ? BLACK : BODY
    })
    // the lower edge turns in, and so does the edge over the wheels; behind that it is dark
    web(shell.map((c, i) => [cols[i].lo ? [c[0][0], c[0][1], c[0][2] - 0.36] : [c[0][0] * 0.985, c[0][1] + 0.03, max(0, c[0][2] - 0.14)], cols[i].lo ? [c[0][0], c[0][1], c[0][2] - 0.028] : c[0], c[0]]), (i, j) => (j ? (cols[i].lo && cols[i + 1].lo ? BODY : null) : BLACK))
    s.faces.push({ p: [[tail + 0.12, sill(tail) + 0.03, -half * 0.8], [x0[-1], sill(x0[-1]) + 0.05, -half * 0.8], [x0[1], sill(x0[1]) + 0.05, -half * 0.8], [nose - 0.12, sill(nose) + 0.03, -half * 0.8], [nose - 0.12, sill(nose) + 0.03, half * 0.8], [x0[1], sill(x0[1]) + 0.05, half * 0.8], [x0[-1], sill(x0[-1]) + 0.05, half * 0.8], [tail + 0.12, sill(tail) + 0.03, half * 0.8]], color: 0x08090a, mask: 0, matter: 0, part: 0, hub: [0, 0, 0], shine: 0 })
    // bonnet and boot: from the shoulder to the middle, a little higher there; or an open bed between low walls
    const { screen, back, panes, eaves, dome = 0.045 } = o,
      high = through(eaves),
      ledge = o.ledge ?? 0.012
    const behind = back ? back.foot[1] : panes.at(-1)[0]
    const spine = (c, e) => (c.d ? x0[c.d] + (e[0] - x0[c.d]) * 0.82 : e[0])
    const deck = cols.map((c, i) => {
      const e = shell[i].at(-1),
        X = spine(c, e),
        open = bed && e[0] <= bed.from + 0.001,
        l = hypot(e[0] - X, e[2]) || 1e-6
      if (open) {
        const to = (m, y) => [mix(e[0], X, min(1, m / l)), y, e[2] * (1 - min(1, m / l))]
        return [e, to(0.05, e[1] + 0.004), to(0.062, bed.floor), [X, bed.floor, 0]]
      }
      const list = [e]
      for (const f of q.deck) list.push([mix(e[0], X, f), e[1] + crown(X) * (1 - (1 - f) ** 2.2), e[2] * (1 - f)])
      return list
    })
    for (let i = 0; i < cols.length - 1; i++) {
      const [a, b] = [deck[i], deck[i + 1]],
        open = bed && min(a[0][0], b[0][0]) <= bed.from - 0.001,
        under = a[0][0] < screen.foot[1] - 0.05 && b[0][0] > behind + 0.05 && !cols[i].d && !cols[i + 1].d
      if (a.length !== b.length) continue
      for (let j = 0; j < a.length - 1; j++) {
        // (under the glass house nobody sees it)
        if (under && !open && j > (level ? 0 : 1)) continue
        for (const d of [1, -1]) add([a[j], a[j + 1], b[j + 1], b[j]], open && j ? [bed.color || 0x2c2e32, 0, MATTER.dull] : BODY, d)
      }
    }
    if (bed) {
      // the wall between the cab and the bed
      const x = bed.from,
        w = flank(x, 1)[2]
      s.faces.push({ p: [[x, bed.floor, -w], [x, bed.floor, w], [x, belt(x) + 0.03, w], [x, belt(x) + 0.03, -w]], color: 0xffffff, mask: PAINT, matter: METAL, part: 0, hub: [0, 0, 0], shine: 0.9 })
    }
    // ---- the glass house: columns with a foot on the shell and a head at the edge of the roof
    const wideAt = through(o.foot),
      headAt = through(o.head),
      cab = [o.seat, belt(o.seat), half - 0.12],
      glass = [0x0a0d10, 0, PANE, 0, cab],
      house = []
    for (let i = 0; i <= q.screen; i++) {
      const t = i / q.screen
      house.push({ foot: [mix(screen.foot[0], screen.foot[1], t ** 2.2), screen.foot[2] * t], head: [mix(screen.head[0], screen.head[1], t * t), screen.head[2] * t], what: i < q.screen ? 's' : 'p' })
    }
    for (const [xb, xt, what] of panes) if (level < 2 || what !== 'b') house.push({ foot: [xb, wideAt(xb)], head: [xt, headAt(xt)], what })
    if (back)
      for (let i = q.screen; i >= 0; i--) {
        const t = i / q.screen
        house.push({ foot: [mix(back.foot[0], back.foot[1], t * t), back.foot[2] * t], head: [mix(back.head[0], back.head[1], t * t), back.head[2] * t], what: 'r' })
      }
    const swellOut = o.bulge ?? 0.018,
      rows = house.map(({ foot, head }) => {
        const yb = (o.base ? through(o.base)(foot[0]) : belt(foot[0]) + (Math.abs(foot[1]) < wideAt(foot[0]) - 0.03 ? crown(foot[0]) * (1 - (foot[1] / wideAt(foot[0])) ** 2) : 0)) + ledge - 0.02,
          yt = high(head[0])
        return q.pane.map((v) => {
          const b = 4 * v * (1 - v) * swellOut,
            z = mix(foot[1], head[1], v)
          return [mix(foot[0], head[0], v), mix(yb, yt, v), z + (z > 0.05 ? b : 0)]
        })
      })
    web(rows, (i, j, d) => {
      const { what } = house[i],
        lo = q.pane[j] < 0.04 && level < 2,
        hi = j === q.pane.length - 2,
        door = level < 2 && what !== 's' && what !== 'r' && what !== 'p' && inDoor(house[i].foot[0], house[i + 1].foot[0], d)
      const put = (c) => (door ? [c[0], c[1], c[2], PART.door, hinge] : c)
      if (what === 's' || what === 'r') return lo ? TRIMMED : hi && what === 'r' ? BODY : glass
      if (what === 'p') return BODY
      if (what === 'b') return put(hi ? BODY : TRIMMED)
      return put(lo ? TRIMMED : hi ? BODY : glass)
    })
    // the roof
    const lid = rows.map((c) => {
      const e = c.at(-1),
        X = clamp(e[0], back ? back.head[0] + 0.12 : -9, screen.head[0] - 0.12)
      return [e, ...q.roof.map((f) => [mix(e[0], X, f), e[1] + dome * (1 - (1 - f) ** 2.4), e[2] * (1 - f)])]
    })
    web(lid, BODY)
    if (!back) web([lid.at(-1), lid.at(-1).map(([x, , z]) => [x, lid.at(-1)[0][1], z])], BODY)
    if (!back) {
      // the back wall of a cab, with a window in it
      const c = rows.at(-1),
        x = c[0][0],
        n = c.length
      for (let j = 0; j < n - 1; j++) s.faces.push({ p: [[c[j][0], c[j][1], -c[j][2]], [c[j][0], c[j][1], c[j][2]], [c[j + 1][0], c[j + 1][1], c[j + 1][2]], [c[j + 1][0], c[j + 1][1], -c[j + 1][2]]], color: 0xffffff, mask: PAINT, matter: METAL, part: 0, hub: [0, 0, 0], shine: 0.9 })
      const [a, b] = [mix(c[0][1], c.at(-1)[1], 0.16), mix(c[0][1], c.at(-1)[1], 0.86)],
        w = c[0][2] * 0.74,
        X = (y) => mix(c[0][0], c.at(-1)[0], (y - c[0][1]) / (c.at(-1)[1] - c[0][1])) - 0.012
      s.faces.push({ p: [[X(a), a, -w], [X(a), a, w], [X(b), b, w * 0.94], [X(b), b, -w * 0.94]], color: 0x0a0d10, mask: 0, matter: PANE, part: 0, hub: cab, shine: 0.9 })
    }
    // ---- what lies on the shell: a piece of it, a little further out, between two lines from u0 to u1
    const tools = { s, q, level, flank, bow, belt, sill, x0, half, add, BODY, BLACK, TRIMMED, SHINY, hinge }
    const proud = (d, u, v, off) => {
      const p = bow(d, u, v),
        a = bow(d, u + 0.02, v),
        b = bow(d, u, min(1, v + 0.03)),
        e = bow(d, max(0, u - 0.02), v),
        f = bow(d, u, max(0, v - 0.03)),
        [ax, ay, az] = [a[0] - e[0], a[1] - e[1], u < 0.02 ? a[2] : a[2] - e[2]],
        [bx, by, bz] = [b[0] - f[0], b[1] - f[1], b[2] - f[2]]
      let n = [ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx]
      const l = hypot(...n) || 1,
        k = n[0] * d + n[2] * 0.6 < 0 ? -off / l : off / l
      return p.map((c, i) => c + n[i] * k * (i === 2 && u < 0.02 ? 0 : 1))
    }
    tools.patch = (d, us, lo, hi, m, off, look, sides) => {
      const [a, b] = [lo, hi].map((f) => (typeof f === 'number' ? () => f : through(f))),
        out = us.map((u) => Array.from({ length: m + 1 }, (_, j) => proud(d, u, mix(a(u), b(u), j / m), off)))
      web(d > 0 ? out : out.reverse(), look, sides)
    }
    // a round thing on it, r wide: the bowl of a lamp
    tools.bowl = (d, u, v, r, off, look, n = 12) => {
      const far = (a, b) => hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]),
        p = bow(d, u, v),
        [ku, kv] = [0.02 / far(p, bow(d, u + 0.02, v)), 0.02 / far(p, bow(d, u, v + 0.02))],
        ring = Array.from({ length: n }, (_, i) => proud(d, u + cos((i / n) * 2 * PI) * r * ku * d, v + sin((i / n) * 2 * PI) * r * kv, off))
      for (const e of [1, -1]) add(ring, look, e)
    }
    // the same where the nose is blunt and its corners are tight: z metres beside the middle, at(z): its u there
    tools.spot = (d, z, v, r, off, at, look, n = 12) => {
      const high = Math.abs(bow(d, at(z), v + 0.05)[1] - bow(d, at(z), v - 0.05)[1]) * 10,
        ring = Array.from({ length: n }, (_, i) => proud(d, at(z + cos((i / n) * 2 * PI) * r * d), v + (sin((i / n) * 2 * PI) * r) / high, off))
      for (const e of [1, -1]) add(ring, look, e)
    }
    // a narrow line down the side along points [x, v]: the gap round a door
    tools.seam = (pts, w = 0.011, off = 0.0025, look = BLACK, sides) => {
      const at2 = ([x, v]) => {
        const p = flank(x, v)
        return [p[0], p[1], p[2] + off]
      }
      for (let i = 0; i < pts.length - 1; i++) {
        const [a, b] = [at2(pts[i]), at2(pts[i + 1])],
          l = hypot(b[0] - a[0], b[1] - a[1]) || 1,
          [nx, ny] = [((b[1] - a[1]) / l) * w * 0.5, (-(b[0] - a[0]) / l) * w * 0.5]
        for (const d of sides || [1, -1]) add([[a[0] - nx, a[1] - ny, a[2]], [b[0] - nx, b[1] - ny, b[2]], [b[0] + nx, b[1] + ny, b[2]], [a[0] + nx, a[1] + ny, a[2]]], look, d)
      }
    }
    // a wheel: the tyre with its shoulders, the rim, spokes with the brake behind them
    tools.wheel = (x, z, steers, w = o.tread, style = o.rim) => rolling(s, q, level, x, z, r, w, steers, style)
    o.trim(tools)
    return s
  }
  function rolling(s, q, level, x, z, r, w, steers, style = {}) {
    const d = Math.sign(z),
      n = q.tyre,
      hub = [x, r, z],
      part = steers ? PART.front : PART.wheel,
      ring = (k, off) => Array.from({ length: n }, (_, i) => [x + r * k * cos((i / n) * 2 * PI), r + r * k * sin((i / n) * 2 * PI), z + d * w * 0.5 * off]),
      tone = style.color ?? 0xa9aeb3,
      put = (p, color, matter) => s.faces.push({ p: d > 0 ? p : [...p].reverse(), color, mask: 0, matter, part, hub, shine: matter === MATTER.alloy ? 0.35 : 0 }),
      strip = (a, b, color, matter) => {
        for (let i = 0; i < n; i++) {
          const j = (i + 1) % n
          put([a[i], a[j], b[j], b[i]], color, matter)
        }
      },
      R = style.rim ?? 0.66
    const profile = level ? [[1, -0.8], [1, 0.72], [0.93, 1], [R + 0.03, 0.96]] : [[0.9, -1], [0.965, -0.93], [1, -0.72], [1, 0.72], [0.965, 0.93], [0.88, 1], [R + 0.03, 0.95]]
    const rings = profile.map(([k, off]) => ring(k, off))
    for (let i = 0; i < rings.length - 1; i++) strip(rings[i], rings[i + 1], 0x101113, MATTER.rubber)
    if (level > 1) {
      put(ring(R + 0.03, 0.94), tone, MATTER.alloy)
      return
    }
    // the inside of the wheel, the brake, the rim itself
    const lip = ring(R, 0.88),
      well = ring(R * 0.93, 0.25)
    strip(rings.at(-1), lip, tone, MATTER.alloy)
    strip(lip, well, style.steel ? tone : 0x1c1d1f, MATTER.alloy)
    put(well, style.steel ? tone : 0x070708, MATTER.dull)
    const N = style.steel ? 0 : style.spokes || 5,
      P = (k, a, off) => [x + r * k * cos(a), r + r * k * sin(a), z + d * w * 0.5 * off]
    for (let i = 0; i < N; i++) {
      const a = (i / N) * 2 * PI,
        g = style.width || 0.13,
        // (each spoke: broad at the hub, forked towards the rim)
        A = [P(0.13, a - 1.0, 0.7), P(0.13, a + 1.0, 0.7), P(R * 0.97, a + g, 0.84), P(R * 0.97, a - g, 0.84)]
      put(A, tone, MATTER.alloy)
      if (!level)
        for (const [u, v] of [[A[1], A[2]], [A[3], A[0]]]) put([u, [u[0], u[1], u[2] - d * w * 0.16], [v[0], v[1], v[2] - d * w * 0.16], v], 0x55585c, MATTER.alloy)
    }
    const cap = Array.from({ length: 10 }, (_, i) => P(0.15, (i / 10) * 2 * PI, 0.74))
    put(cap, style.steel ? 0x8d9297 : 0x6d7277, MATTER.alloy)
    if (style.steel && !level)
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * 2 * PI
        put([P(0.4, a - 0.12, 0.27), P(0.4, a + 0.12, 0.27), P(0.52, a + 0.1, 0.27), P(0.52, a - 0.1, 0.27)], 0x17181a, MATTER.dull)
      }
  }
  // ---- what most cars have in common
  const line = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => mix(a, b, i / n))
  // number plate: seven strokes stand for its letters
  function plate(s, x, y, d, level, color = 0xf2f1ea) {
    s.faces.push({ p: [[x, y - 0.065, -0.17 * d], [x, y - 0.065, 0.17 * d], [x, y + 0.065, 0.17 * d], [x, y + 0.065, -0.17 * d]], color, mask: 0, matter: PLATE, part: 0, hub: [0, 0, 0], shine: 0 })
    if (level) return
    ;[-0.12, -0.075, -0.015, 0.03, 0.075, 0.12].forEach((z, i) => s.faces.push({ p: [[x + 0.004 * d, y - 0.015, (z - 0.014) * d], [x + 0.004 * d, y - 0.015, (z + 0.014) * d], [x + 0.004 * d, y + 0.045 - (i % 3) * 0.006, (z + 0.014) * d], [x + 0.004 * d, y + 0.045 - (i % 3) * 0.006, (z - 0.012) * d]], color: 0x1b1b1e, mask: 0, matter: 0, part: 0, hub: [0, 0, 0], shine: 0 }))
    s.faces.push({ p: [[x + 0.004 * d, y - 0.05, -0.06 * d], [x + 0.004 * d, y - 0.05, 0.06 * d], [x + 0.004 * d, y - 0.032, 0.06 * d], [x + 0.004 * d, y - 0.032, -0.06 * d]], color: 0x1b1b1e, mask: 0, matter: 0, part: 0, hub: [0, 0, 0], shine: 0 })
  }
  // a mirror on its arm, the glass looking back
  function mirror(t, x, y, z, w = 0.1, h = 0.075, l = 0.075) {
    const { s, level } = t
    both((d) => {
      s.of(METAL, () => s.ball(x, y, d * (z + w), l, h, w, 0xffffff, PAINT, level ? 6 : 12, level ? 4 : 7))
      if (level) return
      s.of(BRIGHT, () => s.face([[x - l * 1.01, y - h * 0.62, d * (z + w * 0.35)], [x - l * 1.01, y - h * 0.62, d * (z + w * 1.7)], [x - l * 1.01, y + h * 0.62, d * (z + w * 1.7)], [x - l * 1.01, y + h * 0.62, d * (z + w * 0.35)]], 0x9aa2a8, 0))
      s.box(x + 0.01, y - h * 0.7, d * (z - 0.005), 0.07, 0.03, 0.1, 0x141518)
    })
  }
  const handle = (t, x, v = 0.86) => {
    const p = t.flank(x, v)
    both((d) => t.s.of(METAL, () => t.s.as(d > 0 && t.level < 2 && x > (t.dx0 ?? -9) && x < (t.dx1 ?? 9) ? PART.door : 0, d > 0 && x > (t.dx0 ?? -9) && x < (t.dx1 ?? 9) ? t.hinge : [0, 0, 0], () => t.s.box(x, p[1], d * (p[2] + 0.012), 0.18, 0.028, 0.03, 0xffffff, PAINT))))
  }
  // the lamps, strip by strip from the middle outwards: d a dark frame, h a bright bowl, o the amber one of the indicator;
  // r red, R a paler red, w the white one for driving backwards
  const lampPart = (kinds) => (i) => {
      const k = kinds[min(i, kinds.length - 1)]
      return k === 'd' ? [0x33373b, 0, LENS] : [k === 'o' ? 0xc98a4a : 0xe6eaec, 0, LENS, PART.head]
    },
    // a head lamp: a dark housing under a clear cover, in it a bright strip and two bowls [u, v], the indicator at its end
    headlamp = (t, u0, u1, lo, hi, bowls, r) => {
      const { patch, bowl, level } = t,
        n = [3, 2, 1][level],
        off = [0.005, 0.008, 0.02][level]
      if (level) return patch(1, line(u0, u1, level > 1 ? 2 : 5), lo, hi, n, off, lampPart(level > 1 ? ['h'] : ['d', 'h', 'd', 'h', 'o']))
      patch(1, line(u0, u1, 9), lo, hi, n, off, lampPart(['d', 'd', 'd', 'd', 'd', 'd', 'd', 'o', 'd']))
      for (const [u, v] of bowls) {
        bowl(1, u, v, r * 1.16, off + 0.002, [0xb9bec3, 0, BRIGHT], 14)
        bowl(1, u, v, r, off + 0.004, [0xeef1f3, 0, LENS, PART.head], 14)
        bowl(1, u, v, r * 0.36, off + 0.006, [0x9fb0bd, 0, BRIGHT, PART.head], 8)
      }
    },
    // (the white one only in the lowest row)
    tailPart = (kinds) => (i, j, side) => {
      const q = kinds[kinds.length - 1 - min(i, kinds.length - 1)],
        k = q === 'w' && j ? 'r' : q
      return k === 'd' ? [0x16171a, 0, GLOSSY] : k === 'w' ? [0xd9dbdc, 0, RED, PART.back] : [k === 'R' ? 0xc4241c : 0x8e0f0a, 0, RED, side < 0 ? PART.tailL : PART.tailR]
    },
    // the same everywhere
    all = (c) => () => c
  // the canopy of a songthaew: posts, rails, a curved roof, the board over the cab with a white field for the route; two
  // benches along the sides, a step and rails to hold on to
  function canopy(s, level) {
    const c = [0xffffff, TRIM],
      n = level ? 5 : 8
    s.of(METAL, () => {
      both((d) => {
        for (const x of level > 1 ? [-2.42, -1.2, -0.12] : [-2.42, -1.62, -0.84, -0.12]) s.box(x, 1.5, d * 0.83, 0.055, 1.02, 0.045, ...c)
        s.box(-1.27, 1.06, d * 0.84, 2.42, 0.15, 0.045, ...c)
        s.box(-1.27, 1.92, d * 0.83, 2.42, 0.2, 0.045, ...c)
      })
      const arch = (x, y) => ({ x, p: [[y - 0.02, 0.875], [y + 0.03, 0.87], [y + 0.085, 0.72], [y + 0.12, 0.4], [y + 0.13, 0]] })
      s.loft([arch(-2.62, 2.0), arch(-2.5, 2.02), arch(-0.6, 2.02), arch(0.06, 2.0)], () => c)
      s.slab([[0.0, 1.66], [0.6, 1.68], [0.52, 1.8], [0.14, 2.1], [-0.06, 2.12]], -0.85, 0.85, ...c)
      if (level < 2) both((d) => s.of(BRIGHT, () => s.bar([-2.44, 1.4, d * 0.84], [-0.1, 1.4, d * 0.84], 0.017, 0.017, 0xc4c8cc, 0, n).bar([-2.63, 0.6, d * 0.72], [-2.63, 1.95, d * 0.72], 0.019, 0.019, 0xc4c8cc, 0, n)))
    })
    s.face([[0.585, 1.71, -0.6], [0.585, 1.71, 0.6], [0.2, 2.07, 0.6], [0.2, 2.07, -0.6]].map(([x, y, z]) => [x + 0.014, y + 0.014, z]), 0xf4f1e8)
    both((d) => {
      s.box(-1.27, 1.87, d * 0.86, 1.5, 0.12, 0.01, 0xf4f1e8)
      s.box(-1.27, 1.0, d * 0.62, 2.3, 0.08, 0.36, 0x2b5a98).box(-1.27, 1.2, d * 0.775, 2.3, 0.26, 0.06, 0x2b5a98)
      if (!level) for (let i = 0; i < 5; i++) s.box(-2.2 + i * 0.46, 1.045, d * 0.62, 0.012, 0.008, 0.35, 0x1d3f6c)
    })
    s.of(MATTER.alloy, () => s.box(-2.72, 0.5, 0, 0.26, 0.045, 1.3, 0x9aa0a6))
  }
  // the roof of a tuk-tuk on its posts, with a painted edge, and the benches under it
  function sunroof(s, level) {
    const dark = 0x1d1f22
    s.of(METAL, () => {
      // the canvas, in the colour of each: it slopes down to the roof of the cab
      const arch = (x, y, w = 0.645) => ({ x, p: [[y - 0.1, w], [y - 0.02, w - 0.004], [y + 0.035, w - 0.07], [y + 0.065, w - 0.3], [y + 0.075, 0]] })
      s.loft([arch(-1.68, 1.6), arch(-1.6, 1.63), arch(-0.6, 1.655), arch(0.18, 1.64), arch(0.44, 1.56, 0.6)], () => [0xffffff, TRIM])
      both((d) => {
        // the frame: a hoop behind the cab, one in the middle, one at the back, leaning a little
        for (const [x, t] of level > 1 ? [[0.2, 0.06], [-1.56, 0.03]] : [[0.22, 0.07], [-0.14, -0.05], [-1.56, 0.03]]) s.bar([x, 0.86, d * 0.625], [x - t, 1.56, d * 0.612], 0.026, 0.024, dark, 0, level ? 4 : 6)
        // the plate along its foot with long holes in it, two rails over that
        s.box(-0.68, 0.945, d * 0.632, 1.8, 0.17, 0.022, dark)
        if (!level) for (let i = 0; i < 6; i++) s.box(-1.36 + i * 0.25, 0.95, d * 0.645, 0.17, 0.05, 0.006, 0x8a949b)
      })
    })
    both((d) => {
      if (level < 2) s.of(BRIGHT, () => [1.1, 1.2].forEach((y) => s.bar([-1.56, y, d * 0.625], [-0.12, y, d * 0.625], 0.012, 0.012, 0xc4c8cc, 0, level ? 4 : 6)))
      s.box(-0.68, 0.84, d * 0.45, 1.66, 0.07, 0.3, 0x24506e).box(-0.68, 1.02, d * 0.565, 1.66, 0.2, 0.045, 0x24506e)
    })
    // the orange lamps along its front edge
    if (level < 2) s.of(LENS, () => [-0.44, -0.16, 0.16, 0.44].forEach((z) => s.ball(0.42, 1.645 - Math.abs(z) * 0.05, z, 0.035, 0.022, 0.05, 0xd9742a, 0, level ? 5 : 8, level ? 3 : 4)))
    s.of(MATTER.alloy, () => s.box(-1.72, 0.4, 0, 0.2, 0.045, 1.1, 0xb8bec4))
  }
  // ---- the cars themselves
  const SPEC = {
    // the saloon that half of Thailand drives: small, round, its bonnet falling away to the front
    sedan: {
      nose: 2.24, tail: -2.24, half: 0.87, axles: [1.32, -1.32], r: 0.31, arch: 0.352, tread: 0.2, seat: 0.12,
      sill: [[-2.24, 0.42], [-1.72, 0.32], [-0.96, 0.22], [0.96, 0.2], [1.7, 0.22], [2.24, 0.26]],
      belt: [[-2.24, 0.95], [-1.95, 1.0], [-1.1, 0.965], [0, 0.935], [0.9, 0.9], [1.5, 0.845], [1.95, 0.755], [2.24, 0.67]],
      plan: [[-1.72, 0.985], [-0.6, 1], [0.6, 1], [1.72, 0.98]],
      lean: [[0, 0.07], [0.12, 0.028], [0.34, 0], [0.6, 0.004], [0.745, 0.012], [0.785, 0.027], [1, 0.072]],
      crown: [[-2.2, 0.02], [-1.6, 0.03], [0.9, 0.06], [1.9, 0.065], [2.24, 0.03]],
      front: { n: 2.6, set: [[0, 0.07], [0.18, 0], [0.42, 0.012], [0.7, 0.055], [1, 0.19]] },
      rear: { n: 3.1, set: [[0, 0.09], [0.25, 0], [0.5, 0.008], [0.75, 0.05], [1, 0.1]] },
      screen: { foot: [1.06, 0.82, 0.73], head: [0.3, 0.17, 0.53] },
      back: { foot: [-1.84, -1.68, 0.68], head: [-1.15, -1.06, 0.49] },
      foot: [[-1.7, 0.745], [-0.4, 0.785], [0.8, 0.775]],
      head: [[-1.06, 0.53], [-0.4, 0.565], [0.17, 0.555]],
      eaves: [[-1.15, 1.375], [-0.6, 1.425], [-0.1, 1.435], [0.3, 1.395]],
      panes: [[0.72, 0.1, 'b'], [0.62, 0.05, 'w'], [-0.28, -0.3, 'b'], [-0.37, -0.37, 'w'], [-1.06, -0.88, 'b'], [-1.1, -0.91, 'w'], [-1.34, -1.0, 'p']],
      door: [0.62, -0.28], cols: [0.62, 0.17, -0.28, -0.62],
      rim: { spokes: 5, width: 0.16 },
      trim(t) {
        const { s, patch, seam, level, wheel, BLACK, TRIMMED, SHINY } = t,
          n = [3, 2, 1][level],
          off = [0.005, 0.008, 0.02][level]
        for (const x of [1.32, -1.32]) both((d) => wheel(x, d * 0.752, x > 0))
        // the lamps run round the corner
        headlamp(t, 0.47, 1.2, [[0.47, 0.64], [0.8, 0.61], [1.2, 0.77]], [[0.47, 0.8], [0.8, 0.88], [1.2, 0.91]], [[0.6, 0.72], [0.8, 0.75]], 0.066)
        if (!level) patch(-1, line(0.34, 1.23, 8), [[0.34, 0.67], [0.8, 0.595], [1.23, 0.72]], [[0.34, 0.83], [0.8, 0.905], [1.23, 0.94]], n, off * 0.6, TRIMMED)
        patch(-1, line(0.36, 1.2, [8, 4, 2][level]), [[0.36, 0.69], [0.8, 0.62], [1.2, 0.74]], [[0.36, 0.81], [0.8, 0.885], [1.2, 0.92]], n, off, tailPart([['w', 'w', 'r', 'R', 'r', 'r', 'R', 'r'], ['w', 'r', 'r', 'r'], ['r']][level]))
        patch(1, line(0, 0.46, level ? 2 : 4), 0.655, [[0, 0.75], [0.46, 0.745]], n, off, TRIMMED)
        patch(1, line(0, 0.62, level ? 2 : 5), 0.13, [[0, 0.4], [0.62, 0.3]], [4, 3, 1][level], off, BLACK)
        if (level > 1) return
        patch(-1, line(0, 0.8, level ? 2 : 6), 0.0, 0.14, n, off, BLACK)
        plate(s, 2.262, 0.42, 1, level)
        plate(s, -2.215, 0.76, -1, level)
        seam([[0.62, 0.07], [0.62, 0.99]])
        seam([[-0.28, 0.07], [-0.28, 0.99]])
        seam([[-0.95, 0.35], [-1.0, 0.6], [-1.12, 0.84], [-1.12, 0.99]])
        t.dx1 = 0.62
        t.dx0 = -0.28
        handle(t, -0.14, 0.88)
        handle(t, -0.92, 0.88)
        mirror(t, 0.6, 1.02, 0.8)
        if (level) return
        // the bright bar in the grille and the badge, the gaps of the bonnet and the boot, wipers, exhaust, a fin on the roof
        patch(1, line(0, 0.45, 4), 0.695, 0.71, 1, 0.008, SHINY)
        patch(1, line(0, 0.09, 1), 0.675, 0.735, 1, 0.012, SHINY)
        patch(1, line(0.68, 0.86, 2), 0.22, 0.36, 1, 0.005, BLACK)
        patch(1, line(0.72, 0.8, 1), 0.25, 0.33, 1, 0.009, lampPart(['h']))
        patch(-1, line(0, 0.86, 6), 0.595, 0.605, 1, 0.003, BLACK)
        patch(-1, line(0.5, 0.75, 2), 0.24, 0.27, 1, 0.006, tailPart(['r', 'r']))
        both((d) => {
          s.bar([1.05, 0.965, d * 0.1 + 0.1], [0.92, 1.03, d * 0.42 + 0.12], 0.008, 0.006, 0x101113, 0, 4)
          s.of(BRIGHT, () => d > 0 && s.bar([-2.02, 0.37, 0.52], [-2.2, 0.365, 0.52], 0.032, 0.034, 0x8b9197, 0, 10, false))
        })
        s.of(METAL, () => s.slab([[-1.02, 1.42], [-0.84, 1.462], [-0.98, 1.5], [-1.04, 1.5]], -0.012, 0.012, 0xffffff, PAINT))
      },
    },
    // the pickup with four doors: what one meets most in Hat Yai after the motorcycle
    pickup: {
      nose: 2.6, tail: -2.62, half: 0.93, axles: [1.56, -1.56], r: 0.38, arch: 0.435, tread: 0.25, seat: 0.36, flare: 0.022,
      sill: [[-2.62, 0.56], [-2.0, 0.5], [-1.0, 0.42], [1.0, 0.41], [2.0, 0.42], [2.6, 0.47]],
      belt: [[-2.62, 1.09], [-0.95, 1.1], [0, 1.11], [1.0, 1.08], [1.9, 1.035], [2.35, 0.97], [2.6, 0.9]],
      plan: [[-2.0, 1], [1.4, 1], [1.99, 0.985]],
      lean: [[0, 0.05], [0.14, 0.014], [0.4, 0], [0.7, 0.006], [0.76, 0.02], [1, 0.05]],
      crown: [[-1.0, 0.02], [0.9, 0.05], [1.6, 0.075], [2.4, 0.06]],
      front: { n: 3.6, set: [[0, 0.12], [0.2, 0], [0.5, 0.012], [0.8, 0.04], [1, 0.13]] },
      rear: { n: 10, set: [[0, 0.03], [0.5, 0], [1, 0.012]] },
      bed: { from: -0.96, floor: 0.74 },
      screen: { foot: [1.24, 1.0, 0.77], head: [0.52, 0.4, 0.6] },
      foot: [[-0.96, 0.82], [0.4, 0.835], [1.0, 0.815]],
      head: [[-0.9, 0.615], [0, 0.635], [0.4, 0.625]],
      eaves: [[-0.9, 1.69], [-0.3, 1.735], [0.1, 1.735], [0.52, 1.69]],
      panes: [[0.9, 0.32, 'b'], [0.82, 0.28, 'w'], [-0.08, -0.08, 'b'], [-0.17, -0.17, 'w'], [-0.8, -0.76, 'b'], [-0.94, -0.87, 'p']],
      door: [0.86, -0.1], cols: [0.86, 0.38, -0.1, -0.5, -0.96],
      rim: { spokes: 6, width: 0.12 },
      trim(t) {
        const { s, patch, seam, level, wheel, BLACK, TRIMMED, SHINY } = t,
          n = [3, 2, 1][level],
          off = [0.005, 0.008, 0.02][level]
        for (const x of [1.56, -1.56]) both((d) => wheel(x, d * 0.79, x > 0))
        headlamp(t, 0.51, 1.13, [[0.51, 0.59], [0.9, 0.61], [1.13, 0.69]], [[0.51, 0.85], [0.9, 0.9], [1.13, 0.91]], [[0.62, 0.725], [0.78, 0.735]], 0.068)
        patch(1, line(0, 0.5, level ? 2 : 5), 0.52, [[0, 0.86], [0.5, 0.84]], n, off, TRIMMED)
        patch(1, line(0, 0.66, level ? 2 : 6), 0.1, [[0, 0.36], [0.66, 0.3]], [4, 3, 1][level], off, BLACK)
        both((d) => s.of(RED, () => s.as(d < 0 ? PART.tailL : PART.tailR, [0, 0, 0], () => s.box(-2.6, 0.93, d * 0.87, 0.09, level ? 0.3 : 0.18, 0.13, 0xb3160f))))
        s.of(BRIGHT, () => s.box(-2.68, 0.6, 0, 0.12, 0.12, 1.66, level > 1 ? 0x8b9197 : 0xb4b9be))
        if (level > 1) return
        both((d) => {
          s.of(RED, () => {
            if (!level) s.as(d < 0 ? PART.tailL : PART.tailR, [0, 0, 0], () => s.box(-2.602, 0.775, d * 0.87, 0.085, 0.09, 0.128, 0xc98a4a))
            s.as(PART.back, [0, 0, 0], () => s.box(-2.6, 0.71, d * 0.87, 0.09, level ? 0.1 : 0.06, 0.128, 0xd9dbdc))
          })
          // the rail round the bed
          if (!level) s.box(-1.78, 1.112, d * 0.87, 1.6, 0.035, 0.075, 0x17181b)
        })
        plate(s, 2.612, 0.56, 1, level)
        plate(s, -2.752, 0.62, -1, level)
        seam([[0.86, 0.05], [0.86, 0.99]])
        seam([[-0.1, 0.05], [-0.1, 0.99]])
        seam([[-0.94, 0.12], [-0.9, 0.99]])
        t.dx1 = 0.86
        t.dx0 = -0.1
        handle(t, 0.05, 0.84)
        handle(t, -0.76, 0.84)
        mirror(t, 0.82, 1.25, 0.84, 0.115, 0.1, 0.075)
        if (level) return
        // bars across the grille, the badge; the tailgate; steps along the sides
        for (const v of [0.6, 0.69, 0.78]) patch(1, line(0, 0.49, 5), v, v + 0.022, 1, 0.012, SHINY)
        patch(1, line(0, 0.11, 1), 0.63, 0.77, 1, 0.018, SHINY)
        patch(1, line(0.7, 0.86, 2), 0.2, 0.36, 1, 0.006, BLACK)
        patch(1, line(0.74, 0.82, 1), 0.23, 0.33, 1, 0.01, lampPart(['h']))
        both((d) => {
          s.box(0.0, 0.4, d * 0.9, 1.7, 0.05, 0.16, 0x26282b)
          s.bar([1.22, 1.13, d * 0.1 + 0.1], [1.06, 1.21, d * 0.45 + 0.12], 0.009, 0.007, 0x101113, 0, 4)
        })
        s.box(-2.632, 0.985, 0, 0.02, 0.07, 0.3, 0x141518)
        s.of(METAL, () => s.box(-2.626, 0.86, 0, 0.012, 0.018, 1.5, 0xffffff, PAINT))
      },
    },
    // the white van that carries people between the southern towns
    van: {
      nose: 2.6, tail: -2.62, half: 0.94, axles: [1.5, -1.5], r: 0.33, arch: 0.375, tread: 0.22, seat: 1.02,
      sill: [[-2.62, 0.4], [-2.0, 0.34], [-0.9, 0.28], [1.0, 0.27], [2.0, 0.28], [2.6, 0.33]],
      belt: [[-2.62, 1.21], [-1, 1.22], [1.4, 1.2], [1.9, 1.17], [2.3, 1.06], [2.6, 0.92]],
      plan: [[-1.9, 1], [1.2, 1], [1.9, 0.985]],
      lean: [[0, 0.06], [0.1, 0.02], [0.3, 0], [0.7, 0.004], [0.76, 0.018], [1, 0.05]],
      crown: [[-2.6, 0.0], [1.6, 0.04], [2.2, 0.07], [2.6, 0.03]],
      front: { n: 3.2, set: [[0, 0.08], [0.16, 0], [0.42, 0.014], [0.74, 0.09], [1, 0.3]] },
      rear: { n: 7, set: [[0, 0.05], [0.2, 0], [0.4, 0.02], [1, 0.03]] },
      screen: { foot: [2.2, 1.9, 0.79], head: [1.42, 1.24, 0.69] },
      back: { foot: [-2.575, -2.54, 0.83], head: [-2.5, -2.44, 0.71] },
      foot: [[-2.5, 0.86], [0, 0.875], [1.8, 0.855]],
      head: [[-2.4, 0.745], [0, 0.765], [1.24, 0.735]],
      eaves: [[-2.5, 2.12], [-1.8, 2.175], [0.6, 2.175], [1.42, 2.1]],
      panes: [[1.76, 1.16, 'b'], [1.64, 1.1, 'w'], [0.62, 0.58, 'b'], [0.52, 0.5, 'w'], [-0.5, -0.5, 'b'], [-0.6, -0.6, 'w'], [-1.48, -1.48, 'b'], [-1.58, -1.58, 'w'], [-2.36, -2.32, 'p']],
      door: [1.05, 0.62], cols: [1.05, 0.62, 0.2, -0.3, -0.46, -0.9], dome: 0.06,
      rim: { steel: true, color: 0xb9bec2 },
      trim(t) {
        const { s, patch, seam, level, wheel, BLACK, TRIMMED, SHINY } = t,
          n = [3, 2, 1][level],
          off = [0.005, 0.008, 0.02][level]
        for (const x of [1.5, -1.5]) both((d) => wheel(x, d * 0.815, x > 0))
        headlamp(t, 0.51, 1.07, [[0.51, 0.53], [1.07, 0.6]], [[0.51, 0.74], [0.8, 0.82], [1.07, 0.85]], [[0.62, 0.64], [0.78, 0.68]], 0.07)
        patch(-1, line(0.86, 1.02, level ? 2 : 3), 0.5, 0.98, n, off, tailPart(['r', 'R', 'r']))
        patch(1, line(0, 0.5, level ? 2 : 4), 0.56, 0.68, n, off, TRIMMED)
        patch(1, line(0, 0.7, level ? 2 : 6), 0.08, 0.26, [3, 2, 1][level], off, BLACK)
        if (level > 1) return
        patch(-1, line(0.9, 0.98, 1), 0.4, 0.48, 1, off, tailPart(['w']))
        plate(s, 2.612, 0.52, 1, level)
        plate(s, -2.632, 0.72, -1, level)
        seam([[1.62, 0.44], [1.62, 0.99]])
        seam([[0.6, 0.05], [0.6, 0.99]])
        seam([[-0.46, 0.05], [-0.46, 0.99]])
        seam([[-0.46, 0.8], [-2.2, 0.8]], 0.016)
        handle(t, 0.74, 0.86)
        handle(t, -0.32, 0.86)
        mirror(t, 1.84, 1.36, 0.87, 0.09, 0.14, 0.06)
        if (level) return
        patch(1, line(0, 0.48, 4), 0.61, 0.63, 1, 0.009, SHINY)
        patch(1, line(0, 0.09, 1), 0.57, 0.67, 1, 0.014, SHINY)
        both((d) => s.bar([2.2, 1.2, d * 0.12 + 0.12], [2.0, 1.36, d * 0.45 + 0.14], 0.01, 0.007, 0x101113, 0, 4))
        s.box(-2.632, 0.99, 0, 0.02, 0.05, 0.3, 0x141518)
        s.box(-2.66, 0.36, 0, 0.1, 0.05, 1.3, 0x26282b)
        // the gutters along the roof
        both((d) => s.of(METAL, () => s.box(-0.5, 2.165, d * 0.765, 3.6, 0.02, 0.02, 0xffffff, PAINT)))
      },
    },
    // the town's songthaew: a one-ton pickup with two benches under a metal canopy with the route painted on it
    songthaew: {
      nose: 2.26, tail: -2.55, half: 0.88, axles: [1.42, -1.5], r: 0.34, arch: 0.39, tread: 0.22, seat: 0.45, flare: 0.016,
      sill: [[-2.55, 0.5], [-2.0, 0.44], [-1.0, 0.38], [1.0, 0.38], [1.8, 0.39], [2.26, 0.44]],
      belt: [[-2.55, 0.99], [-0.05, 1.01], [0.95, 0.985], [1.6, 0.93], [2.05, 0.86], [2.26, 0.79]],
      plan: [[-1.9, 1], [1.0, 1], [1.83, 0.975]],
      lean: [[0, 0.05], [0.14, 0.014], [0.4, 0], [0.7, 0.006], [0.76, 0.018], [1, 0.045]],
      crown: [[-0.1, 0.02], [0.9, 0.05], [1.5, 0.07], [2.1, 0.05]],
      front: { n: 3.4, set: [[0, 0.1], [0.2, 0], [0.5, 0.012], [0.8, 0.04], [1, 0.12]] },
      rear: { n: 10, set: [[0, 0.03], [0.5, 0], [1, 0.012]] },
      bed: { from: -0.05, floor: 0.7, color: 0x3a3d42 },
      screen: { foot: [1.4, 1.18, 0.73], head: [0.7, 0.58, 0.57] },
      foot: [[-0.04, 0.785], [0.6, 0.795], [1.1, 0.775]],
      head: [[0, 0.6], [0.4, 0.61], [0.58, 0.6]],
      eaves: [[0, 1.54], [0.35, 1.575], [0.7, 1.54]],
      panes: [[1.06, 0.5, 'b'], [0.98, 0.46, 'w'], [0.1, 0.1, 'b'], [-0.03, 0.02, 'p']],
      door: [0.96, 0.08], cols: [0.96, 0.5, 0.08, -0.05, -0.6],
      rim: { steel: true, color: 0xa9aeb2 },
      trim(t) {
        const { s, patch, seam, level, wheel, BLACK, TRIMMED, SHINY } = t,
          n = [3, 2, 1][level],
          off = [0.005, 0.008, 0.02][level]
        for (const x of [1.42, -1.5]) both((d) => wheel(x, d * 0.765, x > 0))
        headlamp(t, 0.51, 1.09, [[0.51, 0.59], [1.09, 0.65]], [[0.51, 0.86], [1.09, 0.88]], [[0.68, 0.73]], 0.075)
        patch(1, line(0, 0.5, level ? 2 : 5), 0.58, 0.86, n, off, TRIMMED)
        patch(1, line(0, 0.64, level ? 2 : 6), 0.1, 0.3, [3, 2, 1][level], off, BLACK)
        both((d) => s.of(RED, () => s.as(d < 0 ? PART.tailL : PART.tailR, [0, 0, 0], () => s.box(-2.545, 0.83, d * 0.81, 0.07, 0.28, 0.12, 0xb3160f))))
        canopy(s, level)
        if (level > 1) return
        both((d) => s.of(RED, () => s.as(PART.back, [0, 0, 0], () => s.box(-2.545, 0.66, d * 0.81, 0.07, 0.05, 0.12, 0xd9dbdc))))
        plate(s, 2.272, 0.5, 1, level, 0xf0a81c)
        plate(s, -2.578, 0.6, -1, level, 0xf0a81c)
        seam([[0.96, 0.05], [0.96, 0.99]])
        seam([[0.08, 0.05], [0.08, 0.99]])
        t.dx1 = 0.96
        t.dx0 = 0.08
        handle(t, 0.22, 0.84)
        mirror(t, 0.98, 1.16, 0.79, 0.1, 0.1, 0.06)
        if (level) return
        for (const v of [0.66, 0.76]) patch(1, line(0, 0.49, 5), v, v + 0.022, 1, 0.012, SHINY)
        patch(1, line(0, 0.1, 1), 0.65, 0.8, 1, 0.018, SHINY)
      },
    },
    // Hat Yai's own tuk-tuk: a small snub-nosed Japanese truck, mostly light blue, with benches under a black canopy
    tuktuk: {
      nose: 1.62, tail: -1.62, half: 0.66, axles: [0.98, -0.95], r: 0.27, arch: 0.305, tread: 0.17, seat: 0.78, flare: 0.01,
      sill: [[-1.62, 0.42], [-1.2, 0.36], [-0.6, 0.32], [0.6, 0.32], [1.3, 0.33], [1.62, 0.37]],
      belt: [[-1.62, 0.85], [0.25, 0.87], [0.8, 0.88], [1.3, 0.88], [1.62, 0.86]],
      plan: [[-1.2, 1], [0.6, 1], [1.3, 0.985]],
      lean: [[0, 0.04], [0.12, 0.01], [0.4, 0], [0.7, 0.004], [0.76, 0.014], [1, 0.03]],
      crown: [[0.2, 0.01], [1.6, 0.012]],
      front: { n: 4.6, set: [[0, 0.06], [0.16, 0], [0.5, 0.008], [1, 0.05]] },
      rear: { n: 10, set: [[0, 0.02], [0.5, 0], [1, 0.01]] },
      bed: { from: 0.26, floor: 0.62, color: 0x3a3d42 },
      screen: { foot: [1.545, 1.42, 0.55], head: [1.2, 1.1, 0.5] },
      foot: [[0.28, 0.6], [1.4, 0.592]],
      head: [[0.3, 0.52], [1.1, 0.525]],
      eaves: [[0.3, 1.5], [0.8, 1.52], [1.2, 1.49]],
      dome: 0.02,
      panes: [[1.32, 1.04, 'b'], [1.25, 1.0, 'w'], [0.42, 0.44, 'b'], [0.29, 0.32, 'p']],
      door: [0.62, 0.38], cols: [0.62, 0.38, 0.26, 0, -0.3],
      rim: { steel: true, color: 0xc3c7ca },
      trim(t) {
        const { s, patch, seam, level, wheel, BLACK, TRIMMED, SHINY } = t,
          n = [3, 2, 1][level],
          off = [0.005, 0.008, 0.02][level]
        for (const x of [0.98, -0.95]) both((d) => wheel(x, d * 0.565, x > 0))
        // round lamps in square corners, between them two rows of slots; over them the indicators; a bumper in the same paint
        // (at: from so many metres beside its middle to the u of a nose as blunt as this)
        const at = (z) => (2 / PI) * Math.asin(min(z / 0.655, 1) ** 2.3),
          ring = (r, o, look, n) => t.spot(1, 0.475, 0.64, r, off + o, at, look, n)
        patch(1, line(0.37, 0.58, level ? 1 : 4).map(at), 0.43, 0.85, level ? 1 : 2, off, level ? [0xd5dade, 0, LENS, PART.head] : [0x22303a, 0, GLOSSY])
        if (!level) {
          ring(0.1, 0.003, [0xc9ced2, 0, BRIGHT], 18)
          ring(0.088, 0.006, [0xe9edef, 0, LENS, PART.head], 18)
          ring(0.028, 0.008, [0x9fb0bd, 0, BRIGHT, PART.head], 8)
        }
        if (level < 2) for (const v of [0.49, 0.67]) for (let i = 0; i < 3; i++) patch(1, [0.04 + i * 0.108, 0.125 + i * 0.108].map(at), v, v + 0.1, 1, off, BLACK)
        patch(1, line(0.42, 0.645, level ? 1 : 4).map(at), 0.89, 0.985, 1, off + 0.01, [0xc96a24, 0, LENS])
        patch(1, line(0, 0.98, level ? 3 : 7), 0.06, 0.37, n, off + 0.022, BODY)
        patch(1, line(0, 0.98, level ? 3 : 7), -0.04, 0.06, 1, off + 0.006, BLACK)
        both((d) => s.of(RED, () => s.as(d < 0 ? PART.tailL : PART.tailR, [0, 0, 0], () => s.box(-1.615, 0.71, d * 0.54, 0.06, 0.13, 0.15, 0xb3160f))))
        sunroof(s, level)
        if (level > 1) return
        both((d) => s.of(RED, () => s.as(PART.back, [0, 0, 0], () => s.box(-1.615, 0.71, d * 0.42, 0.06, 0.09, 0.08, 0xd9dbdc))))
        plate(s, 1.662, 0.46, 1, level, 0xf0a81c)
        plate(s, -1.64, 0.52, -1, level, 0xf0a81c)
        seam([[1.3, 0.62], [1.27, 0.99]])
        seam([[0.37, 0.05], [0.37, 0.99]])
        handle(t, 0.5, 0.84)
        mirror(t, 1.38, 1.08, 0.59, 0.075, 0.09, 0.05)
        if (level) return
        s.box(1.63, 0.775, -0.2, 0.014, 0.036, 0.17, 0xb02a22)
        both((d) => s.bar([1.55, 0.9, d * 0.1 + 0.06], [1.48, 1.0, d * 0.32 + 0.06], 0.008, 0.006, 0x101113, 0, 4))
      },
    },
    // the lorry: a cab that sits over its front wheels, and a box behind it
    truck: {
      nose: 3.0, tail: 1.46, half: 1.05, axles: [2.2], r: 0.42, arch: 0.47, tread: 0.26, seat: 2.3, flare: 0.012,
      sill: [[1.46, 0.6], [2.2, 0.56], [3, 0.5]],
      belt: [[1.46, 1.3], [3, 1.3]],
      plan: [[1.5, 1], [2.7, 0.995]],
      lean: [[0, 0.03], [0.14, 0], [0.7, 0], [1, 0.02]],
      crown: [[1.4, 0.01], [3, 0.01]],
      front: { n: 5, set: [[0, 0.05], [0.14, 0], [0.5, 0.006], [1, 0.03]] },
      rear: { n: 12, set: [[0, 0], [1, 0]] },
      screen: { foot: [2.955, 2.84, 0.93], head: [2.74, 2.64, 0.87] },
      foot: [[1.5, 1.01], [2.8, 0.99]],
      head: [[1.5, 0.94], [2.6, 0.915]],
      eaves: [[1.5, 2.26], [2.0, 2.3], [2.74, 2.24]],
      dome: 0.05,
      panes: [[2.76, 2.58, 'b'], [2.68, 2.54, 'w'], [1.9, 1.9, 'b'], [1.8, 1.8, 'p'], [1.48, 1.52, 'p']],
      cols: [], rim: { steel: true, color: 0xb4b8bb },
      trim(t) {
        const { s, patch, seam, level, wheel, BLACK, TRIMMED, SHINY } = t,
          n = [3, 2, 1][level],
          off = [0.005, 0.008, 0.02][level]
        both((d) => {
          wheel(2.2, d * 0.9, true)
          wheel(-1.9, d * 0.86, false, 0.4)
        })
        headlamp(t, 0.57, 0.99, 0.27, 0.51, [[0.66, 0.39], [0.8, 0.39]], 0.075)
        patch(1, line(0, 0.66, level ? 2 : 4), 0.62, 0.86, n, off, TRIMMED)
        patch(1, line(0, 1, level ? 3 : 7), 0, 0.2, n, off + 0.03, BLACK)
        both((d) => s.of(RED, () => s.as(d < 0 ? PART.tailL : PART.tailR, [0, 0, 0], () => s.box(-3.24, 0.68, d * 0.82, 0.05, 0.16, 0.26, 0xb3160f))))
        // the frame, the tank, the box with its ribs and its doors, guards for whoever rides beside it
        s.box(-0.9, 0.66, 0, 4.7, 0.18, 0.9, 0x202226)
        s.of(METAL, () => s.box(-0.95, 1.77, 0, 4.6, 1.98, 2.2, 0xffffff, TRIM))
        if (level > 1) return
        const rib = (x) => both((d) => s.of(METAL, () => s.box(x, 1.77, d * 1.106, 0.05, 1.96, 0.02, 0xffffff, TRIM)))
        for (let i = 0; i < (level ? 6 : 12); i++) rib(-3.1 + (i * 4.3) / (level ? 5 : 11))
        both((d) => {
          s.box(-0.95, 0.8, d * 1.09, 4.62, 0.07, 0.05, 0x9ba0a5).box(-0.95, 2.74, d * 1.09, 4.62, 0.06, 0.05, 0x9ba0a5)
          s.box(0.1, 0.52, d * 1.02, 2.9, 0.06, 0.03, 0x8b9197).box(0.1, 0.72, d * 1.02, 2.9, 0.05, 0.03, 0x8b9197)
          s.as(PART.back, [0, 0, 0], () => s.of(RED, () => s.box(-3.24, 0.68, d * 0.62, 0.05, 0.12, 0.1, 0xd9dbdc)))
          s.box(-2.55, 0.62, d * 0.86, 0.03, 0.5, 0.42, 0x141518)
          mirror(t, 2.86, 1.78, 1.02, 0.07, 0.2, 0.05)
        })
        s.box(-3.262, 1.77, 0, 0.02, 1.9, 0.03, 0x55595e).box(-3.27, 1.5, 0.12, 0.03, 0.9, 0.03, 0xaab0b6).box(-3.27, 1.5, -0.12, 0.03, 0.9, 0.03, 0xaab0b6)
        s.box(-3.28, 0.46, 0, 0.08, 0.12, 2.0, 0x34373c)
        plate(s, 3.042, 0.62, 1, level, 0xf2f1ea)
        plate(s, -3.27, 0.68, -1, level, 0xf2f1ea)
        seam([[1.72, 0.12], [1.72, 0.99]])
        handle(t, 1.86, 0.8)
        if (level) return
        patch(1, line(0, 0.62, 4), 0.72, 0.75, 1, 0.012, SHINY)
        both((d) => s.bar([2.97, 1.34, d * 0.2 + 0.1], [2.9, 1.55, d * 0.6 + 0.12], 0.011, 0.008, 0x101113, 0, 4))
      },
    },
  }
  // ---- the motorcycle that Thailand rides: a step-through of 110 cc, its engine lying below, plastic shields before the legs
  // (who rides it is drawn by riders.js; the few boxes here are for when there are too many of them)
  const somebody = (s) =>
    s.as(PART.rider, STEER_HEAD, () => {
      s.box(-0.14, 1.1, 0, 0.3, 0.64, 0.42, 0xffffff, TRIM).box(0.02, 0.62, 0, 0.42, 0.4, 0.46, 0x2b3a55)
      s.ball(-0.05, 1.6, 0, 0.16, 0.18, 0.15, 0xffffff, PAINT, 6, 4)
    })
  function scooter(level, { basket = false } = {}) {
    if (level > 1) return afar(basket)
    const s = sculpt(),
      r = 0.29,
      fine = !level,
      INK = [0xffffff, PAINT],
      SOOT = [0x1a1b1e, 0],
      STEEL = 0xb4b9be
    // a face that looks this way, whichever way round its corners were given
    const facing = (p, dir, ...look) => {
      let n = [0, 0, 0]
      p.forEach((a, i) => {
        const b = p[(i + 1) % p.length]
        n = [n[0] + (a[1] - b[1]) * (a[2] + b[2]), n[1] + (a[2] - b[2]) * (a[0] + b[0]), n[2] + (a[0] - b[0]) * (a[1] + b[1])]
      })
      s.face(n[0] * dir[0] + n[1] * dir[1] + n[2] * dir[2] < 0 ? [...p].reverse() : p, ...look)
    }
    // a wheel, the same from both sides: a round tyre, a rim, five forked spokes, the disc of the brake
    const wheel = (x, w, part) =>
      s.as(part, [x, r, 0], () => {
        const n = fine ? 30 : 14,
          round = (k, z) => Array.from({ length: n }, (_, i) => [x + r * k * cos((i / n) * 2 * PI), r + r * k * sin((i / n) * 2 * PI), z]),
          tyre = fine ? [[1, 0], [0.985, 0.24], [0.94, 0.44], [0.88, 0.5], [0.8, 0.42]] : [[1, 0], [0.92, 0.48], [0.8, 0.42]]
        both((d) => {
          const strip = (a, b, color, m) =>
              s.of(m, () => {
                for (let i = 0; i < n; i++) {
                  const j = (i + 1) % n,
                    c = ((i + 0.5) / n) * 2 * PI
                  facing([a[i], a[j], b[j], b[i]], m === MATTER.rubber ? [cos(c) * 0.4, sin(c) * 0.4, d] : [-cos(c) * 0.3, -sin(c) * 0.3, d], color, 0)
                }
              }),
            rings = tyre.map(([k, z]) => round(k, d * w * z))
          for (let i = 0; i < rings.length - 1; i++) strip(rings[i], rings[i + 1], 0x131416, MATTER.rubber)
          strip(rings.at(-1), round(0.69, d * w * 0.16), STEEL, MATTER.alloy)
          const at = (k, a, z) => [x + r * k * cos(a), r + r * k * sin(a), z]
          s.of(MATTER.alloy, () => {
            for (let i = 0; i < 5; i++) {
              const a = (i / 5) * 2 * PI
              for (const e of fine ? [-1, 1] : [0]) facing([at(0.16, a - 0.4, d * w * 0.34), at(0.16, a + 0.4, d * w * 0.34), at(0.72, a + e * 0.17 + (fine ? 0.05 : 0.1), d * w * 0.16), at(0.72, a + e * 0.17 - (fine ? 0.05 : 0.1), d * w * 0.16)], [0, 0, d], 0x8f959b, 0)
            }
          })
        })
        s.of(MATTER.alloy, () => s.bar([x, r, -w * 0.62], [x, r, w * 0.62], r * 0.17, r * 0.17, 0x6b7077, 0, fine ? 14 : 7))
        if (fine && part === PART.forked) s.of(BRIGHT, () => s.bar([x, r, -w * 0.68], [x, r, -w * 0.62], r * 0.42, r * 0.42, 0x9aa0a6, 0, 18))
      })
    wheel(-0.62, 0.1, PART.hind)
    wheel(0.62, 0.085, PART.forked)
    // skins: outlines [y, z] from below to the middle on top, at some places along the machine, and smooth between them
    const skin = (sections, xs, look, m) => {
      const curves = sections[0].p.map((_, j) => [0, 1].map((q) => through(sections.map(({ x, p }) => [x, p[j][q]]).sort((a, b) => a[0] - b[0]))))
      s.of(m, () => s.loft(xs.map((x) => ({ x, p: curves.map(([y, z]) => [y(x), z(x)]) })), look))
    }
    const steps = (a, b, n) => line(a, b, n)
    skin(
      [
        { x: -0.9, p: [[0.735, 0.02], [0.75, 0.055], [0.775, 0.07], [0.805, 0.062], [0.82, 0.035], [0.822, 0]] },
        { x: -0.72, p: [[0.65, 0.04], [0.67, 0.095], [0.73, 0.12], [0.785, 0.102], [0.8, 0.05], [0.802, 0]] },
        { x: -0.5, p: [[0.55, 0.05], [0.575, 0.115], [0.66, 0.148], [0.735, 0.124], [0.752, 0.06], [0.755, 0]] },
        { x: -0.3, p: [[0.46, 0.05], [0.5, 0.118], [0.6, 0.15], [0.69, 0.128], [0.715, 0.06], [0.72, 0]] },
        { x: -0.12, p: [[0.41, 0.05], [0.45, 0.1], [0.54, 0.124], [0.63, 0.108], [0.665, 0.055], [0.67, 0]] },
        { x: 0.02, p: [[0.4, 0.045], [0.43, 0.086], [0.5, 0.1], [0.575, 0.086], [0.61, 0.045], [0.615, 0]] },
        { x: 0.17, p: [[0.42, 0.045], [0.45, 0.08], [0.54, 0.092], [0.62, 0.078], [0.655, 0.042], [0.66, 0]] },
        { x: 0.31, p: [[0.5, 0.045], [0.54, 0.074], [0.66, 0.084], [0.775, 0.07], [0.815, 0.038], [0.82, 0]] },
        { x: 0.42, p: [[0.64, 0.04], [0.68, 0.066], [0.8, 0.072], [0.9, 0.056], [0.93, 0.03], [0.935, 0]] },
      ],
      fine ? [-0.9, -0.84, -0.76, -0.66, -0.55, -0.44, -0.33, -0.22, -0.12, -0.04, 0.04, 0.12, 0.2, 0.28, 0.35, 0.42] : [-0.9, -0.7, -0.45, -0.2, 0.02, 0.2, 0.42],
      (i, j) => (j > 2 && i >= (fine ? 8 : 3) ? SOOT : j ? INK : SOOT),
      METAL,
    )
    // the seat, in two steps
    skin(
      [
        { x: 0.03, p: [[0.6, 0.05], [0.63, 0.06], [0.655, 0.045], [0.66, 0]] },
        { x: -0.08, p: [[0.63, 0.1], [0.68, 0.11], [0.73, 0.08], [0.74, 0]] },
        { x: -0.3, p: [[0.69, 0.128], [0.745, 0.136], [0.79, 0.1], [0.8, 0]] },
        { x: -0.46, p: [[0.73, 0.124], [0.785, 0.13], [0.812, 0.1], [0.815, 0]] },
        { x: -0.54, p: [[0.745, 0.118], [0.81, 0.124], [0.848, 0.096], [0.852, 0]] },
        { x: -0.76, p: [[0.79, 0.092], [0.835, 0.096], [0.863, 0.07], [0.868, 0]] },
        { x: -0.84, p: [[0.805, 0.05], [0.83, 0.05], [0.845, 0.035], [0.848, 0]] },
      ],
      fine ? [-0.84, -0.8, -0.72, -0.62, -0.54, -0.49, -0.42, -0.3, -0.18, -0.08, -0.02, 0.03] : [-0.84, -0.7, -0.5, -0.3, -0.08, 0.03],
      () => [0x17181b, 0],
      MATTER.rubber,
    )
    // the shields before the legs: from the steering head outwards and back, painted before and black behind
    const rows = [
        [0.9, 0.462, 0.03, 0.43, 0.095],
        [0.8, 0.476, 0.035, 0.405, 0.165],
        [0.68, 0.456, 0.04, 0.35, 0.222],
        [0.55, 0.402, 0.045, 0.285, 0.248],
        [0.42, 0.325, 0.05, 0.205, 0.236],
        [0.31, 0.25, 0.055, 0.135, 0.19],
      ],
      ts = fine ? steps(0.9, 0.31, 9) : [0.9, 0.7, 0.5, 0.31],
      across = fine ? [0, 0.3, 0.6, 0.88, 1] : [0, 0.5, 1],
      edge = [1, 2, 3, 4].map((q) => through([...rows].reverse().map((v) => [v[0], v[q]])))
    both((d) => {
      const P = ts.map((y) => across.map((t) => [mix(edge[0](y), edge[2](y), t ** 1.7) + 0.016 * sin(PI * t), y, d * mix(edge[1](y), edge[3](y), t)]))
      for (let i = 0; i < P.length - 1; i++)
        for (let j = 0; j < across.length - 1; j++) {
          const p = [P[i][j], P[i][j + 1], P[i + 1][j + 1], P[i + 1][j]]
          s.of(METAL, () => facing(p, [1, 0, d * 0.5], ...(j === across.length - 2 && fine ? SOOT : INK)))
          facing(p.map(([x, y, z]) => [x - 0.014, y, z]), [-1, 0, -d * 0.5], ...SOOT)
        }
      // (the lower fairing runs on to the pegs)
      s.of(METAL, () => {
        const a = [[0.25, 0.44, d * 0.09], [0.21, 0.42, d * 0.235], [0.02, 0.36, d * 0.16], [0.02, 0.46, d * 0.1]]
        facing(a, [0, 0.2, d], ...INK)
      })
      // indicators in the shield
      if (level < 2) s.of(LENS, () => s.ball(0.445, 0.745, d * 0.125, 0.03, 0.03, 0.045, 0xd98a34, 0, fine ? 10 : 6, fine ? 6 : 4))
    })
    // over the front wheel, and what turns with the handlebar
    s.as(PART.bars, STEER_HEAD, () => {
      const n = fine ? 12 : 5,
        guard = (f, k, z) => [0.62 + k * cos(PI * f), r + k * sin(PI * f), z],
        w = (f) => 0.062 * (0.55 + 0.45 * sin(PI * clamp((f - 0.02) / 0.9, 0, 1)))
      s.of(METAL, () => {
        for (let i = 0; i < n; i++) {
          const [a, b] = [0.1 + (i * 0.74) / n, 0.1 + ((i + 1) * 0.74) / n],
            up = [cos(PI * a), sin(PI * a), 0]
          both((d) => {
            facing([guard(a, 0.352, 0), guard(b, 0.352, 0), guard(b, 0.34, d * w(b) * 0.7), guard(a, 0.34, d * w(a) * 0.7)], [...up.slice(0, 2), d * 0.3], ...INK)
            facing([guard(a, 0.34, d * w(a) * 0.7), guard(b, 0.34, d * w(b) * 0.7), guard(b, 0.3, d * w(b)), guard(a, 0.3, d * w(a))], [up[0] * 0.4, up[1] * 0.4, d], ...INK)
            facing([guard(a, 0.3, d * w(a)), guard(b, 0.3, d * w(b)), guard(b, 0.318, 0), guard(a, 0.318, 0)], [-up[0], -up[1], 0], ...SOOT)
          })
        }
        // the cowl with the lamp and the dials
        s.ball(0.385, 1.0, 0, 0.125, 0.08, 0.145, ...INK, fine ? 16 : 8, fine ? 10 : 5)
        both((d) => s.bar([0.38, 1.005, d * 0.1], [0.33, 1.025, d * 0.19], 0.05, 0.028, ...INK, fine ? 10 : 5))
      })
      s.ball(0.345, 1.04, 0, 0.075, 0.05, 0.085, 0x141518, 0, fine ? 12 : 6, fine ? 6 : 3)
      both((d) => {
        s.of(MATTER.alloy, () => {
          s.bar([0.62, r, d * 0.068], [0.53, 0.58, d * 0.068], 0.027, 0.025, 0x9aa0a6, 0, fine ? 10 : 5)
          s.bar([0.53, 0.58, d * 0.068], [0.45, 0.86, d * 0.06], 0.019, 0.019, 0xc4c8cc, 0, fine ? 8 : 4)
        })
        // grips, levers, mirrors
        s.of(MATTER.rubber, () => s.bar([0.33, 1.026, d * 0.185], [0.302, 1.032, d * 0.335], 0.019, 0.019, 0x131416, 0, fine ? 10 : 5))
        s.bar([0.335, 1.05, d * 0.195], [0.37, 1.2, d * 0.272], 0.007, 0.006, 0x1d1f22, 0, fine ? 6 : 3)
        s.of(GLOSSY, () => s.ball(0.372, 1.235, d * 0.292, 0.018, 0.05, 0.072, 0x141518, 0, fine ? 14 : 7, fine ? 8 : 4))
        if (fine) {
          s.of(BRIGHT, () => {
            facing(Array.from({ length: 12 }, (_, i) => [0.3535, 1.235 + 0.038 * sin((i / 6) * PI), d * 0.292 + 0.058 * cos((i / 6) * PI)]), [-1, 0, 0], 0x9aa2a8, 0)
            s.bar([0.362, 1.03, d * 0.2], [0.352, 1.012, d * 0.33], 0.007, 0.006, 0xb9bec3, 0, 5)
          })
        }
      })
      if (basket) s.box(0.66, 0.96, 0, 0.24, 0.2, 0.3, 0x8b9197, 0, [1.15, 1.15, 0.02])
    })
    s.as(PART.head, STEER_HEAD, () => s.of(LENS, () => s.ball(0.452, 0.985, 0, 0.066, 0.058, 0.094, 0xe9eef2, 0, fine ? 14 : 7, fine ? 8 : 4)))
    // the engine: its case across the frame, the cylinder lying forward, the pipe and the silencer on the right
    s.of(MATTER.alloy, () => {
      s.bar([-0.03, 0.345, -0.115], [-0.03, 0.345, 0.115], 0.098, 0.098, 0x74797f, 0, fine ? 18 : 8)
      s.box(0.03, 0.375, 0, 0.2, 0.13, 0.17, 0x63686e)
      if (fine) {
        both((d) => s.bar([-0.03, 0.345, d * 0.112], [-0.03, 0.345, d * 0.128], 0.074, 0.066, 0x90969c, 0, 18))
        for (let i = 0; i < 6; i++) s.box(0.13 + i * 0.022, 0.385 + i * 0.004, 0, 0.008, 0.15, 0.15, 0x85898f)
      }
      s.bar([0.1, 0.38, 0], [0.27, 0.41, 0], 0.056, 0.056, 0x5b6066, 0, fine ? 10 : 6)
      both((d) => s.bar([-0.62, r, d * 0.082], [-0.17, 0.375, d * 0.075], 0.018, 0.024, 0x3a3d42, 0, fine ? 8 : 4))
      s.box(-0.36, 0.335, -0.095, 0.5, 0.075, 0.02, 0x2a2c30)
    })
    s.of(BRIGHT, () => {
      const pipe = [[0.26, 0.36, 0.04], [0.27, 0.27, 0.075], [0.18, 0.2, 0.115], [-0.05, 0.2, 0.14], [-0.26, 0.255, 0.155]]
      for (let i = 0; i < pipe.length - 1; i++) s.bar(pipe[i], pipe[i + 1], 0.017, 0.017, 0x9a8f80, 0, fine ? 8 : 4, false)
      s.bar([-0.24, 0.25, 0.155], [-0.34, 0.275, 0.165], 0.02, 0.046, 0xb9bec3, 0, fine ? 14 : 6)
      s.bar([-0.34, 0.275, 0.165], [-0.84, 0.375, 0.178], 0.046, 0.05, 0xb9bec3, 0, fine ? 14 : 6)
      if (fine) s.of(MATTER.dull, () => s.bar([-0.842, 0.3755, 0.178], [-0.846, 0.376, 0.178], 0.026, 0.026, 0x0c0c0d, 0, 10))
      // the springs at the back, the rail to hold on to
      both((d) => {
        s.bar([-0.58, 0.33, d * 0.102], [-0.43, 0.66, d * 0.118], fine ? 0.014 : 0.024, fine ? 0.014 : 0.024, 0xb9bec3, 0, fine ? 8 : 5)
        if (fine) for (let i = 0; i < 7; i++) s.of(MATTER.black, () => s.bar([-0.55 + i * 0.0165, 0.396 + i * 0.0363, d * (0.106 + i * 0.0018)], [-0.546 + i * 0.0165, 0.405 + i * 0.0363, d * (0.106 + i * 0.0018)], 0.029, 0.029, 0x9e2018, 0, 10))
        s.bar([-0.6, 0.8, d * 0.13], [-0.88, 0.875, d * 0.095], 0.011, 0.011, 0xb4b9be, 0, fine ? 7 : 4)
      })
      s.bar([-0.88, 0.875, -0.095], [-0.88, 0.875, 0.095], 0.011, 0.011, 0xb4b9be, 0, fine ? 7 : 4)
    })
    // the guard over the back wheel with the number plate, the lamps
    s.slab([[-0.8, 0.72], [-0.88, 0.74], [-1.0, 0.5], [-0.975, 0.49], [-0.86, 0.66], [-0.7, 0.6], [-0.66, 0.62]], -0.055, 0.055, ...SOOT)
    s.of(PLATE, () => facing([[-0.955, 0.665, -0.1], [-0.955, 0.665, 0.1], [-0.985, 0.525, 0.1], [-0.985, 0.525, -0.1]], [-1, 0, 0], 0xf4f3ec, 0))
    facing([[-0.953, 0.665, -0.1], [-0.953, 0.665, 0.1], [-0.983, 0.525, 0.1], [-0.983, 0.525, -0.1]], [1, 0, 0], ...SOOT)
    if (fine) for (const [y, zs] of [[0.632, [-0.05, -0.015, 0.03]], [0.568, [-0.06, -0.02, 0.02, 0.06]]]) for (const z of zs) facing([[-0.965 - (0.63 - y) * 0.21, y + 0.018, z - 0.01], [-0.965 - (0.63 - y) * 0.21, y + 0.018, z + 0.01], [-0.974 - (0.63 - y) * 0.21, y - 0.024, z + 0.01], [-0.974 - (0.63 - y) * 0.21, y - 0.024, z - 0.01]], [-1, 0, 0], 0x1b1b1e, 0)
    both((d) =>
      s.as(d < 0 ? PART.tailL : PART.tailR, [0, 0, 0], () =>
        s.of(RED, () => {
          s.ball(-0.885, 0.785, d * 0.034, 0.045, 0.032, 0.036, 0xa31510, 0, fine ? 10 : 6, fine ? 6 : 3)
          s.ball(-0.855, 0.745, d * 0.125, 0.026, 0.024, 0.036, 0xd98a34, 0, fine ? 9 : 5, fine ? 5 : 3)
        }),
      ),
    )
    // pegs for the feet, and for those of whoever sits behind; it leans on the stand when nobody sits on it (to the left)
    s.of(MATTER.rubber, () => {
      s.bar([0.06, 0.27, -0.27], [0.06, 0.27, 0.27], 0.017, 0.017, 0x1d1f22, 0, fine ? 8 : 5)
      s.bar([-0.36, 0.34, -0.22], [-0.36, 0.34, 0.22], 0.014, 0.014, 0x1d1f22, 0, fine ? 7 : 4)
    })
    if (!basket) s.as(PART.stand, [0, 0, 0], () => s.bar([-0.04, 0.27, -0.12], [-0.12, 0.055, -0.31], 0.012, 0.014, 0x2b2d31, 0, fine ? 7 : 4))
    return somebody(s)
  }
  // the same from some way off, where all of it is as long as your thumb: a quarter of the faces
  function afar(basket) {
    const s = sculpt(),
      r = 0.29,
      INK = [0xffffff, PAINT],
      SOOT = [0x1a1b1e, 0],
      // (both sides of a thin thing)
      leaf_ = (p, color, mask = 0) => s.face(p, color, mask).face([...p].reverse(), color, mask),
      wheel = (x, w, part) =>
        s.as(part, [x, r, 0], () => {
          const n = 9,
            at = (i, k, z) => [x + r * k * cos((i / n) * 2 * PI), r + r * k * sin((i / n) * 2 * PI), z]
          for (let i = 0; i < n; i++) {
            s.of(MATTER.rubber, () => s.face([at(i, 1, -w * 0.4), at(i + 1, 1, -w * 0.4), at(i + 1, 1, w * 0.4), at(i, 1, w * 0.4)], 0x131416))
            both((d) => {
              const ring = [at(i, 1, d * w * 0.4), at(i + 1, 1, d * w * 0.4), at(i + 1, 0.76, d * w * 0.42), at(i, 0.76, d * w * 0.42)]
              s.of(MATTER.rubber, () => s.face(d > 0 ? ring : ring.reverse(), 0x131416))
            })
          }
          // the spokes, a star of three bands
          s.of(MATTER.alloy, () => {
            for (let i = 0; i < 3; i++) {
              const a = (i / 3) * PI, c = cos(a) * r * 0.78, q = sin(a) * r * 0.78, u = -sin(a) * 0.022, v = cos(a) * 0.022
              leaf_([[x + c + u, r + q + v, 0], [x - c + u, r - q + v, 0], [x - c - u, r - q - v, 0], [x + c - u, r + q - v, 0]], 0xa9afb5)
            }
          })
        })
    wheel(-0.62, 0.1, PART.hind)
    wheel(0.62, 0.085, PART.forked)
    // the body from the tail to the head, and the seat on it
    s.of(METAL, () =>
      s.loft(
        [
          { x: -0.9, p: [[0.735, 0.02], [0.775, 0.07], [0.82, 0.035], [0.822, 0]] },
          { x: -0.5, p: [[0.55, 0.05], [0.66, 0.148], [0.752, 0.06], [0.755, 0]] },
          { x: -0.12, p: [[0.41, 0.05], [0.54, 0.124], [0.665, 0.055], [0.67, 0]] },
          { x: 0.1, p: [[0.4, 0.045], [0.515, 0.098], [0.63, 0.043], [0.635, 0]] },
          { x: 0.42, p: [[0.64, 0.04], [0.8, 0.072], [0.93, 0.03], [0.935, 0]] },
        ],
        (i, j) => (j > 1 && i >= 2 ? SOOT : INK),
      ),
    )
    s.of(MATTER.rubber, () =>
      s.loft(
        [
          { x: -0.84, p: [[0.805, 0.05], [0.84, 0.045], [0.848, 0]] },
          { x: -0.54, p: [[0.745, 0.118], [0.825, 0.118], [0.852, 0]] },
          { x: -0.3, p: [[0.69, 0.128], [0.765, 0.126], [0.8, 0]] },
          { x: 0.03, p: [[0.6, 0.05], [0.64, 0.055], [0.66, 0]] },
        ],
        () => [0x17181b, 0],
      ),
    )
    // the shields before the legs, painted before and black behind
    both((d) => {
      const P = [[0.9, 0.462, 0.03, 0.43, 0.095], [0.68, 0.456, 0.04, 0.35, 0.222], [0.31, 0.25, 0.055, 0.135, 0.19]]
      for (let i = 0; i < 2; i++) {
        const [a, b] = [P[i], P[i + 1]],
          q = [[a[1], a[0], d * a[2]], [a[3], a[0], d * a[4]], [b[3], b[0], d * b[4]], [b[1], b[0], d * b[2]]]
        s.of(METAL, () => s.face(d > 0 ? q.slice().reverse() : q, ...INK))
        const back = q.map(([x, y, z]) => [x - 0.014, y, z])
        s.face(d > 0 ? back : back.reverse(), ...SOOT)
      }
    })
    s.as(PART.bars, STEER_HEAD, () => {
      // the guard over the front wheel, the cowl, the handlebar with its mirrors, the fork
      const on = (f, z, k = 0.345) => [0.62 + k * cos(PI * f), r + k * sin(PI * f), z]
      for (let i = 0; i < 3; i++) {
        const [a, b] = [0.1 + i * 0.246, 0.1 + (i + 1) * 0.246]
        s.of(METAL, () => {
          s.face([on(a, 0.055), on(b, 0.055), on(b, -0.055), on(a, -0.055)], ...INK)
          both((d) => leaf_([on(a, d * 0.055), on(b, d * 0.055), on(b, d * 0.062, 0.298), on(a, d * 0.062, 0.298)], ...INK))
        })
      }
      s.of(METAL, () => s.ball(0.385, 1.0, 0, 0.125, 0.08, 0.145, ...INK, 6, 4))
      both((d) => {
        s.bar([0.38, 1.0, d * 0.1], [0.302, 1.032, d * 0.335], 0.036, 0.02, ...SOOT, 4)
        s.bar([0.62, r, d * 0.068], [0.45, 0.86, d * 0.06], 0.027, 0.02, 0x9aa0a6, 0, 4, false)
        s.bar([0.335, 1.05, d * 0.195], [0.37, 1.19, d * 0.272], 0.009, 0.009, 0x1d1f22, 0, 3, false)
        leaf_([[0.372, 1.185, d * 0.225], [0.372, 1.185, d * 0.36], [0.372, 1.285, d * 0.35], [0.372, 1.285, d * 0.235]], 0x141518)
      })
      if (basket) s.box(0.66, 0.96, 0, 0.24, 0.2, 0.3, 0x8b9197, 0, [1.15, 1.15, 0.02])
    })
    s.as(PART.head, STEER_HEAD, () => s.of(LENS, () => s.ball(0.452, 0.985, 0, 0.066, 0.058, 0.094, 0xe9eef2, 0, 6, 3)))
    // the engine and what carries the back wheel, the silencer on the right
    s.of(MATTER.alloy, () => {
      s.box(-0.01, 0.36, 0, 0.24, 0.18, 0.2, 0x676c72)
      s.bar([0.1, 0.38, 0], [0.27, 0.41, 0], 0.056, 0.056, 0x5b6066, 0, 5)
      both((d) => s.bar([-0.62, r, d * 0.082], [-0.17, 0.375, d * 0.075], 0.02, 0.026, 0x3a3d42, 0, 3, false))
    })
    s.of(BRIGHT, () => {
      s.bar([0.26, 0.34, 0.04], [-0.05, 0.2, 0.14], 0.018, 0.018, 0x9a8f80, 0, 3, false)
      s.bar([-0.05, 0.2, 0.14], [-0.34, 0.275, 0.165], 0.018, 0.046, 0xa9a59c, 0, 4, false)
      s.bar([-0.34, 0.275, 0.165], [-0.84, 0.375, 0.178], 0.046, 0.05, 0xb9bec3, 0, 6)
      both((d) => s.bar([-0.58, 0.33, d * 0.102], [-0.43, 0.66, d * 0.118], 0.024, 0.024, 0xb9bec3, 0, 3, false))
    })
    // the guard over the back wheel with the number plate, the lamps, the pegs
    leaf_([[-0.84, 0.73, -0.055], [-0.84, 0.73, 0.055], [-0.99, 0.49, 0.055], [-0.99, 0.49, -0.055]], ...SOOT)
    s.of(PLATE, () => s.face([[-0.958, 0.665, -0.1], [-0.958, 0.665, 0.1], [-0.99, 0.525, 0.1], [-0.99, 0.525, -0.1]].reverse(), 0xf4f3ec))
    both((d) => s.as(d < 0 ? PART.tailL : PART.tailR, [0, 0, 0], () => s.of(RED, () => s.box(-0.885, 0.785, d * 0.036, 0.07, 0.064, 0.07, 0xa31510))))
    s.bar([0.06, 0.27, -0.27], [0.06, 0.27, 0.27], 0.017, 0.017, 0x1d1f22, 0, 3)
    if (!basket) s.as(PART.stand, [0, 0, 0], () => s.bar([-0.04, 0.27, -0.12], [-0.12, 0.055, -0.31], 0.014, 0.014, 0x2b2d31, 0, 3, false))
    return somebody(s)
  }
  const own = Object.fromEntries(Object.entries(SPEC).map(([name, spec]) => [name, (level) => coach(spec, level).geometry()]))
  own.bike = (level) => scooter(level).geometry()
  own.saleng = (level) => saleng(scooter(level, { basket: true })).shift(0, 0, SALENG_SIDE).geometry()
  return own
})()
