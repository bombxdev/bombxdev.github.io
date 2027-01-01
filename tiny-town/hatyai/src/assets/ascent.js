// ---- up onto the roofs: iron ladders and steel stairs on the outside of some of the houses ----
// Low roofs and awnings you reach with your hands (drive.js). Where a house with a flat roof is higher than that, some have
// a ladder on a wall that no shop looks out of, and some of the larger ones a flight of steel stairs. Which ones is thrown
// with dice, and looked for square by square as you come near: there has to be room in front of the wall, nothing over it,
// and a place to stand at the top. They are drawn from two pools that follow you about; what the stairs are made of is
// entered with everything else that is solid (solids.js)
const ascents = (() => {
  const SQUARE = 2,
    RUNG = 0.0098, // from one rung to the next: a third of a metre for somebody of your size
    OUT = 0.0062, // the rungs stand this far off the wall
    REST = 0.0136, // and you, while you hang on them
    INSIDE = -0.021, // where you stand when you are up
    // the stairs: two flights to a storey along the wall, a landing at either end
    TREAD = 0.0086,
    RUN8 = 0.0343, // half the length of eight of them
    END = 0.0625,
    GAP = 0.0275, // the railing between the two flights
    DEEP = 0.053,
    HIGH = 0.031, // of a railing
    STOREY = 0.0816,
    REACH = 3.4, // as far as they are drawn ...
    FINE = 0.9, // ... and as far as every rung and every step of them
    LADDERS = 30,
    STAIRS = 9
  let squares = null, // square -> the houses with a flat roof in it
    waiting = [], // squares still to be searched, the nearest first
    around = '', // the square you were in when that list was made
    meshes = null,
    shown = '',
    since = 9,
    close = [] // those you could reach before the next look round
  const found = new Map() // square -> [ways up]
  const list = [] // all of them

  // ---- where there is room for one
  // a wall from a to b: its length, the way along it and the way out of it
  function wallsOf({ pts }) {
    let area = 0
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) area += pts[j][0] * pts[i][1] - pts[i][0] * pts[j][1]
    const out = area > 0 ? 1 : -1
    return pts.map(([x, z], i) => {
      const [X, Z] = pts[(i + 1) % pts.length],
        l = hypot(X - x, Z - z) || 1e-6,
        ux = (X - x) / l,
        uz = (Z - z) / l
      return { x, z, l, ux, uz, nx: uz * out, nz: -ux * out }
    })
  }
  // open ground, level with the rest, with only sky over it
  function clearAt(x, z, g) {
    return !outside(x, z) && !onRoad(x, z) && !buildingAt(x, z) && !near(x, z, tracks, 0.03) && !noGround(x, z) && shoreAt(x, z) > 0.012 && !inPool(x, z, 0.01) && Math.abs(max(0, meshAt(x, z)) - g) < 0.012 &&
      // (nor before the name of the house)
      // (nor where somebody has parked)
      !stakeNear(x, z, 0.008) && !bySign(x, z, 0.032) && !parkedOn(x, z, 0.012) && !garages.room(x, z, 0.2) && !solids.stuck(x, z, g + 0.006, g + 9, 0.004) && solids.ceiling(x, z, g + 0.006) === Infinity
  }
  // whether that is the front of a shop: a ladder leaves every shop with a name alone, and a flight of stairs the whole row
  let rows = null // unit square -> [x, z, ux, uz, nx, nz, from, to, somebody's shop]
  function beforeShop(x, z, half, stairs) {
    if (!rows) {
      rows = new Map()
      const add = (f, a, b, shop) => {
        const per = f.l / (f.ub - f.ua),
          [u0, u1] = [(a - f.ua) * per, (b - f.ua) * per].sort((p, q) => p - q),
          q = [f.x, f.z, f.ux, f.uz, f.nx, f.nz, u0, u1, shop],
          m = (u0 + u1) / 2,
          key = cellKey(Math.floor(f.x + f.ux * m), Math.floor(f.z + f.uz * m))
        rows.has(key) ? rows.get(key).push(q) : rows.set(key, [q])
      }
      for (const f of shopFronts) {
        // (a long row in pieces, so that looking into the squares round a place finds it)
        if (f.kind < 2 && !f.house) for (let a = min(f.ua, f.ub), e = max(f.ua, f.ub); a < e - 0.02; a += 4) add(f, a, min(a + 4, e), false)
        for (const q of f.shops) add(f, q.a, q.b, true)
      }
    }
    const i0 = Math.floor(x), j0 = Math.floor(z)
    for (let i = i0 - 1; i <= i0 + 1; i++) for (let j = j0 - 1; j <= j0 + 1; j++)
      for (const [X, Z, ux, uz, nx, nz, u0, u1, shop] of rows.get(cellKey(i, j)) || []) {
        if (!shop && !stairs) continue
        const u = (x - X) * ux + (z - Z) * uz,
          w = (x - X) * nx + (z - Z) * nz
        if (u > u0 - half && u < u1 + half && Math.abs(w) < 0.06) return true
      }
    return false
  }
  // how far it is to the nearest street, roughly; and whether the wall itself looks out on one
  function streetFrom(x, z, nx, nz) {
    let far = 1.2,
      front = false
    for (const r of [0.08, 0.16, 0.28, 0.45, 0.7]) {
      if (onRoad(x + nx * r, z + nz * r)) front = r < 0.4
      for (let k = 0; k < 8 && far > 1; k++) if (onRoad(x + cos(k * 0.785) * r, z + sin(k * 0.785) * r)) far = r
      if (far < 1) break
    }
    return { far, front }
  }
  function wayUp(fp, die) {
    const best = { cost: 0.95, way: null },
      large = (fp.x1 - fp.x0) * (fp.z1 - fp.z0) > 0.12
    for (const w of wallsOf(fp)) {
      if (w.l < 0.05) continue
      // stairs beside the larger ones, but a ladder where there is no room for them
      for (const kind of (large || die < 0.25) && w.l > 0.14 ? ['stairs', 'ladder'] : ['ladder']) {
        const stairs = kind === 'stairs',
          half = stairs ? 0.068 : 0.012,
          // (between two bays, where no window is)
          bays = max(1, Math.round(w.l / 0.096)),
          places = stairs ? [0.5, 0.25, 0.75] : bays > 1 ? [1, bays - 1, bays >> 1].map((k) => k / bays) : [0.5]
        let at = null
        for (const f of places) {
          const m = clamp(f * w.l, half, w.l - half),
            x = w.x + w.ux * m,
            z = w.z + w.uz * m,
            g = max(0, meshAt(x + w.nx * 0.03, z + w.nz * 0.03)),
            high = fp.top - g
          if (stairs ? high < 0.15 || high > 0.7 : high < 0.105 || high > 0.46) continue
          const { far, front } = streetFrom(x + w.nx * 0.03, z + w.nz * 0.03, w.nx, w.nz),
            cost = far + (front ? 0.5 : 0) + (stairs ? -0.25 : 0)
          if (cost >= best.cost || beforeShop(x, z, half, stairs)) continue
          let free = true
          for (const d of stairs ? [0.012, 0.03, 0.05, 0.066] : [0.014, 0.027, 0.042]) for (const e of stairs ? [-0.078, -0.04, 0, 0.04, 0.066] : [-0.011, 0.011]) free &&= clearAt(x + w.nx * d + w.nz * e, z + w.nz * d - w.nx * e, g)
          if (!free) continue
          // up there: the roof, and nothing on it where you arrive
          const e = stairs ? 0.048 * -1 : 0,
            X = x + w.nx * INSIDE + w.nz * e,
            Z = z + w.nz * INSIDE - w.nx * e
          if (Math.abs(solids.floor(X, Z, fp.top + 0.02) - fp.top) > 1e-4 || solids.stuck(X, Z, fp.top + 0.012, fp.top + 0.05, 0.009)) continue
          best.cost = cost
          at = { kind, x, z, nx: w.nx, nz: w.nz, y: g, top: fp.top, fp }
          break
        }
        if (at) {
          best.way = at
          break
        }
      }
    }
    return best.way
  }
  function search(key) {
    const houses = squares.get(key) || [],
      ways = []
    found.set(key, ways)
    const most = houses.length ? min(3, 1 + Math.floor(houses.length / 11)) : 0
    for (const [die, fp] of houses.map((fp) => [dice(Math.round(fp.x0 * 100), Math.round(fp.z0 * 100), 41), fp]).sort((a, b) => a[0] - b[0]).slice(0, 16)) {
      if (ways.length >= most) break
      if (ways.some((q) => hypot(q.x - fp.x0, q.z - fp.z0) < 0.45)) continue
      const way = solids.without(() => wayUp(fp, dice(Math.round(fp.x0 * 100), Math.round(fp.z0 * 100), 42)))
      if (!way) continue
      yards.giveWay(way)
      build_(way, die)
      fp.way = way
      ways.push(way)
      list.push(way)
    }
  }
  // what is known of it from now on: its rungs, or everything the stairs are solid with
  function build_(q, die) {
    const { nx, nz } = q,
      h = q.top - q.y
    q.id = list.length
    q.hue = [0x8d9396, 0x7d6250, 0x5a7a68, 0x9aa0a2, 0x70777b][Math.floor(die * 1e4) % 5]
    q.h = atan2(nz, -nx) // which way you look on it
    if (q.kind === 'ladder') {
      // whole rungs, the topmost one level with the roof
      q.n = Math.round((h - 0.004) / RUNG)
      q.rung = h / (q.n + 0.4)
      return
    }
    // (X: along the wall to the right of whoever looks at it from outside, Z: out of it)
    // (no step higher than your feet can take, with the next one already before them)
    const even = max(2, Math.round(h / STOREY)),
      n = h / even > 0.092 ? even + 1 : even,
      s = h / n,
      r = s / 16,
      a = atan2(nx, nz)
    q.n = n
    q.storey = s
    const box = (x0, x1, z0, z1, lo, hi) => {
      const u = (x0 + x1) / 2,
        w = (z0 + z1) / 2
      solids.box(q.x + nz * u + nx * w, q.z - nx * u + nz * w, a, (x1 - x0) / 2, (z1 - z0) / 2, q.y + lo, q.y + hi, { steel: true })
    }
    for (let k = 0; k < n; k++) {
      const y = k * s
      for (let i = 0; i < 7; i++) {
        box(-RUN8 + i * TREAD, -RUN8 + (i + 1) * TREAD, GAP, DEEP, y + (i + 1) * r - 0.0014, y + (i + 1) * r)
        box(RUN8 - (i + 1) * TREAD, RUN8 - i * TREAD, 0.001, GAP, y + s / 2 + (i + 1) * r - 0.0014, y + s / 2 + (i + 1) * r)
      }
      // the landings, with the last step of each flight
      box(RUN8 - TREAD, END, 0.001, DEEP, y + s / 2 - 0.0018, y + s / 2)
      box(-END, -RUN8 + TREAD, 0, k === n - 1 ? DEEP : GAP, y + s - 0.0018, y + s)
      if (k < n - 1) box(-END, -RUN8, GAP, DEEP, y + s - 0.0018, y + s)
      // railings: outside, round the landings, and between the flights
      box(END - 0.001, END, 0, DEEP, y + s / 2, y + s / 2 + HIGH)
      box(RUN8 - TREAD, END, DEEP - 0.001, DEEP, y + s / 2, y + s / 2 + HIGH)
      box(-END, -END + 0.001, 0, DEEP, y + s, y + s + HIGH)
      box(-END, k === n - 1 ? -RUN8 + TREAD : -RUN8, DEEP - 0.001, DEEP, y + s, y + s + HIGH)
      if (k === n - 1) box(-RUN8 + TREAD - 0.001, -RUN8 + TREAD, GAP, DEEP, y + s, y + s + HIGH)
      for (let i = 0; i < 8; i += 2) {
        const x0 = -RUN8 + i * TREAD,
          lo = y + (i + 1) * r
        if (i || k) box(x0, x0 + 2 * TREAD, DEEP - 0.001, DEEP, lo, lo + HIGH)
        else box(x0 + TREAD * 0.5, x0 + 2 * TREAD, DEEP - 0.001, DEEP, lo, lo + HIGH)
        if (i < 6) {
          box(x0, x0 + 2 * TREAD, GAP - 0.0006, GAP + 0.0006, lo, lo + HIGH)
          box(-x0 - 2 * TREAD, -x0, GAP - 0.0006, GAP + 0.0006, lo + s / 2, lo + s / 2 + HIGH)
        }
      }
    }
    // (and its posts, for whoever drives into it)
    for (const u of [-END, -RUN8 + 0.004, RUN8, END]) stakes.push({ x: q.x + nz * u + nx * DEEP, z: q.z - nx * u + nz * DEEP, r: 0.0012, y: q.y, h })
  }

  // ---- how they look
  // a shape out of boxes: [x0, x1, y0, y1, z0, z1, shade, slope: how much higher per length it lies towards +x]. A bar is
  // drawn without its two ends
  function shape(boxes) {
    const pos = [],
      col = [],
      idx = []
    for (const [x0, x1, y0, y1, z0, z1, shade = 1, slope = 0] of boxes) {
      const v = pos.length / 3,
        size = [x1 - x0, y1 - y0, z1 - z0],
        long = size.indexOf(max(...size)),
        bar = size.every((l, i) => i === long || l * 6 < size[long])
      for (const y of [y0, y1]) for (const z of [z0, z1]) for (const x of [x0, x1]) pos.push(x, y + slope * (x - x0), z), col.push(shade * 255, shade * 255, shade * 255)
      for (const [axis, a, b, c, d] of [[2, 0, 1, 5, 4], [2, 3, 2, 6, 7], [0, 1, 3, 7, 5], [0, 2, 0, 4, 6], [1, 4, 5, 7, 6], [1, 2, 3, 1, 0]]) if (!bar || axis !== long) idx.push(v + a, v + d, v + c, v + a, v + c, v + b)
    }
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
    g.setAttribute('color', new T.BufferAttribute(new Uint8Array(col), 3, true))
    g.setIndex(idx)
    // (every face with corners of its own, or the light would run round the edges)
    const flat = g.toNonIndexed()
    flat.computeVertexNormals()
    return flat
  }
  const PER = 6 // rungs to a piece
  function ladderShape(fine) {
    if (!fine) {
      // from far off: what one sees of it from the front
      const flat = [[-0.0077, -0.0065, 0, PER * RUNG, OUT - 0.001, OUT + 0.001, 0.94], [0.0065, 0.0077, 0, PER * RUNG, OUT - 0.001, OUT + 0.001, 0.94]]
      for (let i = 0; i < PER; i++) flat.push([-0.0066, 0.0066, (i + 0.4) * RUNG - 0.0006, (i + 0.4) * RUNG + 0.0006, OUT, OUT, 0.86])
      return shape(flat)
    }
    const boxes = []
    for (const s of [-1, 1]) {
      boxes.push([s * 0.0071 - 0.0006, s * 0.0071 + 0.0006, 0, PER * RUNG, OUT - 0.0012, OUT + 0.0012, 0.94])
      boxes.push([s * 0.0071 - 0.0004, s * 0.0071 + 0.0004, PER * RUNG * 0.5 - 0.0005, PER * RUNG * 0.5 + 0.0005, 0, OUT - 0.0012, 0.7])
    }
    for (let i = 0; i < PER; i++) boxes.push([-0.0066, 0.0066, (i + 0.4) * RUNG - 0.0005, (i + 0.4) * RUNG + 0.0005, OUT - 0.0005, OUT + 0.0005, 0.86])
    return shape(boxes)
  }
  // the rails at its top: up past the edge, bent over, and down onto the roof
  // (wide enough to walk through between them)
  function ladderTop() {
    const boxes = []
    for (const s of [-1, 1]) {
      const x = s * 0.0098
      boxes.push([min(s * 0.0065, x), max(s * 0.0065, x), -0.0006, 0.0008, OUT - 0.0012, OUT + 0.0012, 0.9])
      boxes.push([x - 0.0006, x + 0.0006, 0, 0.029, OUT - 0.0012, OUT + 0.0012, 0.94])
      boxes.push([x - 0.0006, x + 0.0006, 0.0278, 0.029, -0.0112, OUT - 0.0012, 0.98])
      boxes.push([x - 0.0006, x + 0.0006, 0, 0.0278, -0.0112, -0.01, 0.9])
    }
    return shape(boxes)
  }
  function stairShape(fine) {
    const r = STOREY / 16,
      slope = r / TREAD,
      boxes = []
    if (!fine) {
      const f = 7 * TREAD
      boxes.push([-RUN8, -RUN8 + f, -0.001, r, GAP, DEEP, 0.8, slope], [-RUN8 + TREAD, RUN8, STOREY - r * 1.2, STOREY, 0.002, GAP, 0.8, -slope])
      boxes.push([RUN8 - TREAD, END, STOREY / 2 - 0.0018, STOREY / 2, 0.001, DEEP, 0.92], [-END, -RUN8, STOREY - 0.0018, STOREY, 0.001, DEEP, 0.92])
      boxes.push([-RUN8, -RUN8 + f, r * 0.6 + HIGH - 0.0014, r * 0.6 + HIGH, DEEP, DEEP, 0.95, slope], [RUN8 - TREAD, END, STOREY / 2 + HIGH - 0.0014, STOREY / 2 + HIGH, DEEP, DEEP, 0.95], [-END, -RUN8, STOREY + HIGH - 0.0014, STOREY + HIGH, DEEP, DEEP, 0.95])
      for (const x of [-END, END]) boxes.push([x - 0.0009, x + 0.0009, 0, STOREY, DEEP - 0.0009, DEEP + 0.0009, 0.72], [x, x, (x < 0 ? STOREY : STOREY / 2) + HIGH - 0.0014, (x < 0 ? STOREY : STOREY / 2) + HIGH, 0.001, DEEP, 0.95])
      return shape(boxes)
    }
    const post = (x, z, y) => boxes.push([x - 0.0005, x + 0.0005, y, y + HIGH, z - 0.0005, z + 0.0005, 0.8])
    for (let i = 0; i < 7; i++) {
      boxes.push([-RUN8 + i * TREAD, -RUN8 + (i + 1) * TREAD, (i + 1) * r - 0.0012, (i + 1) * r, GAP + 0.0008, DEEP - 0.0008, 0.88])
      boxes.push([RUN8 - (i + 1) * TREAD, RUN8 - i * TREAD, STOREY / 2 + (i + 1) * r - 0.0012, STOREY / 2 + (i + 1) * r, 0.002, GAP - 0.0008, 0.88])
    }
    boxes.push([RUN8 - TREAD, END, STOREY / 2 - 0.0018, STOREY / 2, 0.001, DEEP, 0.92])
    boxes.push([-END, -RUN8 + TREAD, STOREY - 0.0018, STOREY, 0.0005, GAP, 0.92], [-END, -RUN8, STOREY - 0.0018, STOREY, GAP, DEEP, 0.92])
    // the cheeks of the flights, and their railings: a bar at the top and one half way up
    for (const [x0, y0, k, zs] of [[-RUN8, 0, slope, [GAP + 0.0005, DEEP]], [-RUN8 + TREAD, STOREY - r * 0.4, -slope, [0.0014, GAP - 0.0005]]])
      for (const z of zs) {
        const x1 = x0 + 7 * TREAD
        boxes.push([x0, x1, y0 - 0.0005, y0 + r + 0.0012, z - 0.0005, z + 0.0005, 0.74, k])
        if (z < 0.01) continue
        for (const [up, thick] of [[HIGH, 0.0011], [HIGH * 0.52, 0.0007]]) boxes.push([x0, x1, y0 + r * 0.6 + up - thick, y0 + r * 0.6 + up, z - 0.0005, z + 0.0005, 0.95, k])
        for (let i = 1; i < 7; i += 2) post(x0 + i * TREAD, z, y0 + r * 0.6 + k * i * TREAD)
      }
    // round the landings
    for (const [x0, x1, y] of [[RUN8 - TREAD, END, STOREY / 2], [-END, -RUN8, STOREY]]) {
      const end = x0 > 0 ? END : -END
      for (const [up, thick] of [[HIGH, 0.0011], [HIGH * 0.52, 0.0007]]) {
        boxes.push([x0, x1, y + up - thick, y + up, DEEP - 0.0005, DEEP + 0.0005, 0.95])
        boxes.push([end - 0.0005, end + 0.0005, y + up - thick, y + up, 0.001, DEEP, 0.95])
      }
      post(end, 0.003, y)
      post(end, DEEP / 2, y)
      post(end, DEEP, y)
      post(x0 > 0 ? x0 : x1, DEEP, y)
    }
    // the posts that carry it
    for (const x of [-END, -RUN8 + 0.004, RUN8, END]) boxes.push([x - 0.0009, x + 0.0009, 0, STOREY, DEEP - 0.0009, DEEP + 0.0009, 0.72])
    return shape(boxes)
  }
  // the railing across the last landing, where no flight goes on
  function stairTop() {
    const boxes = [],
      x = -RUN8 + TREAD
    for (const [up, thick] of [[HIGH, 0.0011], [HIGH * 0.52, 0.0007]]) boxes.push([x - 0.0005, x + 0.0005, up - thick, up, GAP, DEEP, 0.95], [-RUN8, x, up - thick, up, DEEP - 0.0005, DEEP + 0.0005, 0.95])
    boxes.push([-RUN8, x, -0.0018, 0, GAP, DEEP, 0.92])
    for (const z of [GAP, DEEP]) boxes.push([x - 0.0005, x + 0.0005, 0, HIGH, z - 0.0005, z + 0.0005, 0.8])
    return shape(boxes)
  }
  function start() {
    if (!meshes) {
      const paint = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide, forceSinglePass: true })
      meshes = [[ladderShape(true), LADDERS * 9], [ladderTop(), LADDERS], [stairShape(true), STAIRS * 8], [stairTop(), STAIRS], [ladderShape(false), LADDERS * 9], [stairShape(false), STAIRS * 8]].map(([geo, most]) => {
        const m = new T.InstancedMesh(geo, paint, most)
        m.instanceColor = new T.InstancedBufferAttribute(new Float32Array(most * 3), 3)
        m.castShadow = m.receiveShadow = true
        m.frustumCulled = false
        m.userData.moves = true
        m.count = 0
        scene.add(m)
        return m
      })
    }
    if (!squares) {
      squares = new Map()
      for (const fp of outlines) {
        if (fp.post || fp.pts.tiles || fp.plan || solids.isHoly(fp) || fp.top < 0.1) continue
        const key = cellKey(Math.floor((fp.x0 + fp.x1) / 2 / SQUARE), Math.floor((fp.z0 + fp.z1) / 2 / SQUARE))
        if (!squares.has(key)) squares.set(key, [])
        squares.get(key).push(fp)
      }
    }
    shown = around = ''
    // the ones you can see at once
    const t0 = performance.now()
    line()
    while (waiting.length && performance.now() - t0 < 60) search(waiting.shift())
    refill()
  }
  // the squares round you that nobody has searched yet
  function line() {
    const [x, z] = focus,
      i0 = Math.floor(x / SQUARE),
      j0 = Math.floor(z / SQUARE)
    if (around === i0 + ',' + j0) return
    around = i0 + ',' + j0
    waiting = []
    for (let i = i0 - 2; i <= i0 + 2; i++)
      for (let j = j0 - 2; j <= j0 + 2; j++) {
        const key = cellKey(i, j)
        if (!found.has(key) && squares.has(key)) waiting.push([hypot((i + 0.5) * SQUARE - x, (j + 0.5) * SQUARE - z), key])
      }
    waiting = waiting.sort((a, b) => a[0] - b[0]).map((q) => q[1])
  }
  const m4 = new T.Matrix4(),
    ink = new T.Color()
  function put(m, q, y, sy) {
    if (m.count >= m.instanceMatrix.count) return
    // (its x runs to the right for whoever looks at the wall, its z out of the wall)
    m4.set(q.nz, 0, q.nx, q.x, 0, sy, 0, y, -q.nx, 0, q.nz, q.z, 0, 0, 0, 1)
    m.setMatrixAt(m.count, m4)
    m.setColorAt(m.count++, ink.setHex(q.hue))
  }
  function refill() {
    const [x, z] = focus,
      near_ = []
    for (const q of list) {
      q.far = hypot(q.x - x, q.z - z)
      if (q.far < REACH) near_.push(q)
    }
    near_.sort((a, b) => a.far - b.far)
    close = near_.filter((q) => q.far < 0.6)
    const key = near_.map((q) => q.id + (q.far < FINE ? 'f' : '')).join()
    if (key === shown) return
    shown = key
    for (const m of meshes) m.count = 0
    let nl = 0,
      ns = 0
    for (const q of near_) {
      const h = q.top - q.y
      if (q.kind === 'ladder') {
        if (nl++ >= LADDERS) continue
        // (from its top down, so that the last piece may end in the ground)
        const tall = PER * q.rung,
          n = Math.ceil((h - 0.007) / tall)
        for (let i = 1; i <= n; i++) put(meshes[q.far < FINE ? 0 : 4], q, q.top - i * tall, q.rung / RUNG)
        put(meshes[1], q, q.top, 1)
      } else {
        if (ns++ >= STAIRS) continue
        for (let i = 0; i < q.n; i++) put(meshes[q.far < FINE ? 2 : 5], q, q.y + i * q.storey, q.storey / STOREY)
        put(meshes[3], q, q.top, 1)
      }
    }
    for (const m of meshes) {
      m.visible = m.count > 0
      upload(m.instanceMatrix, m.count * 16)
      upload(m.instanceColor, m.count * 3)
    }
  }
  function step(dt) {
    line()
    const t0 = performance.now()
    let more = false
    while (waiting.length && performance.now() - t0 < 0.15) search(waiting.shift()), (more = true)
    if ((since += dt) < 0.4 && !more) return
    since = 0
    refill()
  }
  // the ladder at a place, not further than r beside it: { q, up: you are at its foot, not at its top }
  function at(x, z, y, r) {
    let best = null
    for (const q of close) {
      if (q.kind !== 'ladder' || Math.abs(q.x - x) > 0.2 || Math.abs(q.z - z) > 0.2) continue
      const dx = x - q.x,
        dz = z - q.z,
        out = dx * q.nx + dz * q.nz,
        side = Math.abs(dx * q.nz - dz * q.nx),
        up = y < q.top - 0.02
      if (side > r || (up ? out < 0 || out > r + REST || y < q.y - 0.02 : out > 0.004 || out < -0.03 - r || y > q.top + 0.02)) continue
      const far = side + Math.abs(out - (up ? REST : INSIDE))
      if (!best || far < best.far) best = { q, up, far }
    }
    return best
  }
  return {
    start, step, at, list, wallsOf, REST, INSIDE, SQUARE,
    searched: (key) => found.has(key) || !squares.has(key),
    get flat() {
      return squares
    },
    hide() {
      for (const m of meshes || []) m.visible = false
    },
    get near() {
      return list.filter((q) => q.far < REACH)
    },
  }
})()
