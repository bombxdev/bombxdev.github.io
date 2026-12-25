// ---- what stands on the flat roofs near you ----
// From the street one sees little of it, from up there it is what a roof is: a low wall round the edge, the hut over the
// stairs, air conditioners, washing on the line, aerials that all point to the hill with the transmitters and dishes that
// all look at the same satellite, a lean-to of sheet metal, plants in pots. What a house has is thrown with dice, the same
// each time, and worked out when you first come near; it is drawn from a few pools in which every house near you has some
// pages of its own, so that only the pages that change are sent to the graphics card
const roofs = (() => {
  const FAR = [2.1, 1.7], // walls, huts and lean-tos: how far you see them on foot, and from a car ...
    NEAR = [0.95, 0.55], // ... and everything smaller
    WALL = 0.0215,
    THICK = 0.0034
  // [what it is made of, pieces a house may have, pieces to a page, pages]
  const POOLS = [[() => cube, 22, 7, 140], [() => cube, 34, 7, 90], [() => new T.CylinderGeometry(0.5, 0.5, 1, 10), 10, 4, 40], [() => new T.IcosahedronGeometry(0.5, 0), 6, 3, 30]]
  const CLOTH = [0xf4f2ec, 0x3c66a8, 0xd9485a, 0xf0c33c, 0x4f9a7a, 0x2f3338, 0xe89ab0, 0x8fb7d9, 0xe8732a, 0xffffff],
    SHEET = [0x4c8f72, 0x4a7dae, 0xc4c9cc, 0x9c5a48, 0xb9bfc2],
    GREEN = [0x4f8a3a, 0x3f7a34, 0x6f9f45, 0x5a8f55, 0xc8457c],
    DISH = [0xb9281f, 0x33373b, 0x33373b, 0xd8dbdd, 0xe0a12c]
  let pools = null,
    since = 9,
    busy = false,
    last = [1e9, 1e9]

  const m4 = new T.Matrix4(),
    turn = new T.Quaternion(),
    tip3 = new T.Euler(0, 0, 0, 'YXZ'),
    from = new T.Vector3(),
    size = new T.Vector3(),
    ink = new T.Color()

  // ---- what one house has
  function plan(fp) {
    const { pts, top } = fp,
      A = Math.round(fp.x0 * 100),
      B = Math.round(fp.z0 * 100),
      die = (n) => dice(A, B, 60 + n),
      one = (list, n) => list[Math.floor(die(n) * list.length)],
      lists = POOLS.map(() => []),
      hard = [],
      taken = [],
      walls = ascents.wallsOf(fp),
      way = fp.way,
      home = pts.wall,
      block = pts.style !== 1, // a hotel, an office, a hall: machines on its roof, but no washing
      large = (fp.x1 - fp.x0) * (fp.z1 - fp.z0) > 0.12
    const put = (k, x, y, z, a, b, h, d, colour, tilt = 0, roll = 0) => {
      if (lists[k].length >= POOLS[k][1]) return
      m4.compose(from.set(x, top + y, z), turn.setFromEuler(tip3.set(tilt, a, roll)), size.set(b, h, d))
      typeof colour === 'number' ? ink.setHex(colour) : ink.copy(colour)
      lists[k].push([...m4.elements, ink.r, ink.g, ink.b])
    }
    const solid = (x, z, a, hu, hw, lo, hi, o) => hard.push([x, z, a, hu, hw, top + lo, top + hi, o])
    // is a place free: on the roof with all its corners, and nothing on it yet?
    const free = (x, z, a, hu, hw) => {
      const c = cos(a),
        s = sin(a),
        r = hypot(hu, hw)
      for (const [X, Z, R] of taken) if (hypot(X - x, Z - z) < r * 0.86 + R) return false
      for (const u of [-hu, 0, hu]) for (const w of [-hw, 0, hw]) if ((u || w) && !solids.insideOf(fp, x + c * u + s * w, z - s * u + c * w)) return false
      return !bySign(x, z, r, { y0: top, y1: top + 0.07 }) && !solids.stuck(x, z, top + 0.004, top + 0.07, max(hu, hw))
    }
    if (way) {
      const e = way.kind === 'stairs' ? -0.045 : 0
      taken.push([way.x - way.nx * 0.045 + way.nz * e, way.z - way.nz * 0.045 - way.nx * e, 0.042])
    }

    // the wall round the edge; low between two roofs of the same height, none where the neighbour's wall goes on upwards
    const edges = []
    let left = 14
    for (const w of walls.slice().sort((p, q) => q.l - p.l)) {
      if (w.l < 0.02 || left <= 0) continue
      let higher = 0,
        level = 0
      for (const f of [0.12, 0.5, 0.88]) {
        const b = buildingAt(w.x + w.ux * w.l * f + w.nx * 0.008, w.z + w.uz * w.l * f + w.nz * 0.008)
        if (b && !b.post && b !== fp) b.top > top + 0.006 ? higher++ : b.top > top - 0.02 && level++
      }
      const a = atan2(-w.uz, w.ux)
      if (higher < 2 && level < 2) edges.push([w, a])
      if (higher > 1) continue
      const high = level > 1 ? 0.0068 : WALL
      let parts = [[0, w.l]]
      if (way && way.nx * w.nx + way.nz * w.nz > 0.95 && Math.abs((way.x - w.x) * w.nx + (way.z - w.z) * w.nz) < 0.008) {
        // (a gap where you come up; it may reach over a corner of the outline that hardly is one)
        const at = (way.x - w.x) * w.ux + (way.z - w.z) * w.uz,
          s = Math.sign(w.ux * way.nz - w.uz * way.nx) || 1,
          [p, q] = way.kind === 'stairs' ? [at - s * 0.0622, at - s * 0.0265] : [at - 0.0108, at + 0.0108]
        parts = [[0, clamp(min(p, q), 0, w.l)], [clamp(max(p, q), 0, w.l), w.l]]
      }
      for (const [p, q] of parts) {
        if (q - p < 0.004 || left-- <= 0) continue
        const m = (p + q) / 2,
          x = w.x + w.ux * m - (w.nx * THICK) / 2,
          z = w.z + w.uz * m - (w.nz * THICK) / 2
        put(0, x, high / 2 - 0.0005, z, a, q - p, high + 0.001, THICK, home)
        solid(x, z, a, (q - p) / 2, THICK / 2, -0.001, high)
      }
    }
    const sides = walls.filter((w) => w.l > 0.07)
    // some place along a wall, so far in from it: [x, z, a], a so that its +w side looks inwards
    const along = (n, hu, hw, gap = 0.001) => {
      for (let t = 0; t < 7 && sides.length; t++) {
        const w = sides[Math.floor(die(n + t) * sides.length)],
          m = mix(hu + 0.004, max(hu + 0.004, w.l - hu - 0.004), die(n + t + 7)),
          d = THICK + gap + hw,
          x = w.x + w.ux * m - w.nx * d,
          z = w.z + w.uz * m - w.nz * d,
          a = atan2(-w.nx, -w.nz)
        if (free(x, z, a, hu, hw)) return [x, z, a]
      }
      return null
    }
    // a point beside another one, in its own axes
    const by = ([x, z, a], u, w) => [x + cos(a) * u + sin(a) * w, z - sin(a) * u + cos(a) * w]

    // the hut over the stairs (on a large block with the motor of the lift in it)
    if (die(0) < (block ? 0.85 : 0.62)) {
      const [hu, hw, high] = block && large ? [0.05, 0.045, 0.085] : [0.031, 0.036, 0.058],
        at = along(10, hu, hw)
      if (at) {
        const [x, z, a] = at
        put(0, x, high / 2, z, a, hu * 2, high, hw * 2, home)
        put(0, x, high + 0.0015, z, a, hu * 2 + 0.008, 0.003, hw * 2 + 0.008, 0xb3ab9d)
        put(0, ...insert(by(at, hu * 0.35, hw + 0.0002), 0.0235), a, 0.021, 0.047, 0.0012, one([0x6b7f86, 0x7a5a44, 0x9aa3a6, 0x54707c], 1))
        solid(x, z, a, hu, hw, 0, high)
        solid(x, z, a, hu + 0.004, hw + 0.004, high, high + 0.003)
        taken.push([x, z, hypot(hu, hw)], [...by(at, hu * 0.35, hw + 0.022), 0.018])
      }
    }
    // a lean-to of sheet metal on thin posts
    let shade = null
    if (!block && die(2) < 0.34) {
      const hu = mix(0.05, 0.085, die(3)),
        hw = mix(0.036, 0.052, die(4)),
        at = along(26, hu, hw, 0.004)
      if (at) {
        const [x, z, a] = at,
          slope = 0.0075 / hw
        shade = at
        put(0, x, 0.062, z, a, hu * 2 + 0.012, 0.0013, hw * 2 + 0.012, one(SHEET, 5), slope)
        for (const u of [-hu, hu]) for (const w of [-hw, hw]) put(0, ...insert(by(at, u, w), (0.062 - w * slope) / 2), a, 0.0014, 0.062 - w * slope, 0.0014, 0x8c9092)
        solid(x, z, a, hu + 0.006, hw + 0.006, 0.052, 0.0627 + slope * (hw + 0.006), { fall: 2 * slope * (hw + 0.006) })
        taken.push([x, z, hypot(hu, hw)])
      }
    }
    // the machines of the air conditioning
    if (die(6) < 0.6) {
      if (block && large) {
        const n = 2 + Math.floor(die(7) * 3),
          at = along(42, n * 0.034, 0.022, 0.02)
        if (at) {
          for (let i = 0; i < n; i++) {
            const u = (i - (n - 1) / 2) * 0.066
            put(1, ...insert(by(at, u, 0), 0.018), at[2], 0.056, 0.034, 0.04, 0xb7bcbd)
            for (const e of [-0.014, 0.014]) put(2, ...insert(by(at, u + e, 0), 0.0357), at[2], 0.023, 0.0014, 0.023, 0x3a3f42)
          }
          solid(at[0], at[1], at[2], n * 0.033, 0.02, 0, 0.035)
          taken.push([at[0], at[1], n * 0.034])
        }
      } else {
        const n = 1 + Math.floor(die(7) * 3.6),
          at = along(42, n * 0.0135, 0.0045, 0.004)
        if (at) {
          for (let i = 0; i < n; i++) {
            const u = (i - (n - 1) / 2) * 0.027
            put(1, ...insert(by(at, u, 0), 0.0094), at[2], 0.0205, 0.0155, 0.0085, i % 2 ? 0xe3e1da : 0xd3d5d4)
            put(1, ...insert(by(at, u - 0.0025, 0.0043), 0.0094), at[2], 0.0118, 0.0118, 0.0006, 0x4b5154)
          }
          solid(at[0], at[1], at[2], n * 0.0135, 0.0044, 0, 0.0172)
          taken.push([at[0], at[1], n * 0.0135])
        }
      }
    }
    if (!block) {
      // the washing, under the lean-to if there is one
      if (die(8) < 0.5) {
        const n = 5 + Math.floor(die(9) * 4),
          half = n * 0.0088 + 0.004,
          at = shade && half < 0.08 ? shade : along(58, half, 0.012, 0.03 + die(57) * 0.05)
        if (at) {
          const high = 0.05
          for (const u of [-half, half]) put(1, ...insert(by(at, u, 0), high / 2 + 0.001), at[2], 0.0011, high + 0.002, 0.0011, 0x8c9092)
          put(1, at[0], high, at[1], at[2], half * 2, 0.0004, 0.0004, 0xd8d8d0)
          for (let i = 0; i < n; i++) {
            const b = mix(0.0095, 0.0155, die(80 + i)),
              h = mix(0.016, 0.03, die(90 + i))
            put(1, ...insert(by(at, (i - (n - 1) / 2) * 0.0176, 0), high - h / 2 + 0.0003), at[2], b, h, 0.0007, one(CLOTH, 100 + i), (die(110 + i) - 0.5) * 0.12)
          }
          if (at !== shade) taken.push([at[0], at[1], half])
        }
      }
      // plants in pots along the wall
      if (die(120) < 0.42 && edges.length) {
        const n = 2 + Math.floor(die(121) * 4.9),
          at = along(122, n * 0.0085, 0.006, 0.003)
        if (at)
          for (let i = 0; i < n; i++) {
            const [x, z] = by(at, (i - (n - 1) / 2) * 0.017, 0),
              h = mix(0.011, 0.024, die(140 + i))
            put(2, x, 0.0032, z, 0, 0.0078, 0.0066, 0.0078, i % 3 ? 0xa65c3c : 0xcfcabd)
            put(3, x, 0.0056 + h / 2, z, die(150 + i) * 6, h * 0.8, h, h * 0.8, one(GREEN, 160 + i))
          }
      }
    }
    // dishes: Thaicom stands high in the west-southwest for all of them
    if (edges.length && die(170) < 0.62)
      for (let i = 0; i < 1 + Math.floor(die(171) * 2.4); i++) {
        const [w] = edges[Math.floor(die(172 + i) * edges.length)],
          m = w.l * mix(0.1, 0.9, die(176 + i)),
          x = w.x + w.ux * m - w.nx * 0.012,
          z = w.z + w.uz * m - w.nz * 0.012
        if (!free(x, z, 0, 0.009, 0.009)) continue
        const y = WALL + 0.004
        put(1, x, y / 2, z, 0, 0.0013, y, 0.0013, 0x8c9092)
        put(2, x, y + 0.002, z, -1.309, 0.0205, 0.0013, 0.0205, one(DISH, 180 + i), 0.489)
        put(1, x - 0.0058, y + 0.0133, z + 0.0016, -1.309, 0.0018, 0.0032, 0.0018, 0xd8dbdd, 0.489)
        taken.push([x, z, 0.012])
      }
    // an aerial, turned to the transmitters on the hill in the east
    if (edges.length && die(190) < 0.45) {
      const [w] = edges[Math.floor(die(191) * edges.length)],
        m = w.l * mix(0.05, 0.95, die(192)),
        x = w.x + w.ux * m - w.nx * 0.0045,
        z = w.z + w.uz * m - w.nz * 0.0045,
        high = mix(0.075, 0.115, die(193)),
        a = atan2(-(-61.5 - z), 55 - x)
      if (!way || hypot(way.x - x, way.z - z) > 0.03) {
        put(1, x, high / 2, z, a, 0.0011, high, 0.0011, 0x8c9092)
        put(1, x + cos(a) * 0.006, high - 0.002, z - sin(a) * 0.006, a, 0.034, 0.0008, 0.0008, 0xa3a8aa)
        for (let i = 0; i < 6; i++) put(1, x + cos(a) * (i * 0.0056 - 0.0095), high - 0.0014, z - sin(a) * (i * 0.0056 - 0.0095), a, 0.0005, 0.0005, 0.021 - i * 0.0018, 0xa3a8aa)
      }
    }
    return { hard, parts: lists.map((list, k) => {
      // (whole pages: what is over has no size)
      const n = Math.ceil(list.length / POOLS[k][2]),
        m = new Float32Array(n * POOLS[k][2] * 16),
        c = new Float32Array(n * POOLS[k][2] * 3)
      list.forEach((q, i) => (m.set(q.slice(0, 16), i * 16), c.set(q.slice(16), i * 3)))
      return { n, m, c }
    }) }
  }
  // [x, z] with a height between them
  const insert = ([x, z], y) => [x, y, z]

  // ---- the pools
  function make() {
    const paint = new T.MeshLambertMaterial(),
      // walls and huts are as weathered as the roof they stand on
      plaster = new T.MeshLambertMaterial()
    plaster.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vSpot;\nvarying float vFlat;')
        .replace('#include <project_vertex>', '#include <project_vertex>\nvSpot = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;\nvFlat = abs(normal.y);')
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vSpot;\nvarying float vFlat;${WEATHER}`).replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        vec2 at = vFlat > 0.5 ? vSpot.xz : vec2(vSpot.x + vSpot.z * 1.31, vSpot.y);
        diffuseColor.rgb *= weathered(at, max(length(dFdx(vSpot)), length(dFdy(vSpot))));
        // (streaks where the rain runs down)
        if (vFlat < 0.5) diffuseColor.rgb *= 1.0 - 0.2 * smoothstep(0.5, 0.95, speck(vec2(at.x * 95.0, at.y * 9.0)));`,
      )
    }
    plaster.customProgramCacheKey = () => 'plaster'
    pools = POOLS.map(([geo, , per, most], k) => {
      const mesh = new T.InstancedMesh(geo(), k ? paint : plaster, per * most)
      mesh.instanceColor = new T.InstancedBufferAttribute(new Float32Array(per * most * 3), 3)
      mesh.castShadow = mesh.receiveShadow = true
      mesh.frustumCulled = false
      mesh.userData.moves = true
      mesh.count = 0
      scene.add(mesh)
      return { mesh, per, most, who: [], has: new Set() }
    })
  }
  // (who: page -> [house, which of its pages])
  function fill(p, k, at) {
    const [fp, i] = p.who[at],
      { m, c } = fp.roof.parts[k],
      { instanceMatrix: im, instanceColor: ic } = p.mesh,
      a = p.per * 16,
      b = p.per * 3
    im.array.set(m.subarray(i * a, i * a + a), at * a)
    ic.array.set(c.subarray(i * b, i * b + b), at * b)
    im.addUpdateRange(at * a, a)
    ic.addUpdateRange(at * b, b)
    im.needsUpdate = ic.needsUpdate = true
  }
  function show(k, wanted, far) {
    const p = pools[k]
    // those left behind make room (the last one takes their place)
    for (let i = p.who.length - 1; i >= 0; i--) {
      const [fp] = p.who[i]
      if (fp.near < far + 0.12 && wanted.has(fp)) continue
      const other = p.who.pop()
      p.has.delete(fp)
      if (i < p.who.length) {
        p.who[i] = other
        fill(p, k, i)
      }
    }
    for (const fp of wanted) {
      const n = fp.roof?.parts[k].n
      if (!n || fp.near > far || p.has.has(fp)) continue
      if (p.who.length + n > p.most) break
      p.has.add(fp)
      for (let i = 0; i < n; i++) p.who.push([fp, i]), fill(p, k, p.who.length - 1)
    }
    p.mesh.count = p.who.length * p.per
  }
  // which houses are near, the nearest first; those not worked out yet are, as long as there is time
  function look(ms) {
    const [x, z] = focus,
      all = ascents.flat,
      S = ascents.SQUARE,
      i0 = Math.floor(x / S),
      j0 = Math.floor(z / S),
      list = [],
      t0 = performance.now()
    busy = false
    for (let i = i0 - 1; i <= i0 + 1; i++)
      for (let j = j0 - 1; j <= j0 + 1; j++) {
        const key = cellKey(i, j)
        // (its way up has to be known first: there the wall has a gap)
        if (!ascents.searched(key)) {
          busy ||= all.has(key)
          continue
        }
        for (const fp of all.get(key) || []) {
          if (fp.top < 0.15 || fp.pts.style > 11 || !fp.pts.wall) continue
          fp.near = hypot(max(fp.x0 - x, 0, x - fp.x1), max(fp.z0 - z, 0, z - fp.z1))
          if (fp.near < FAR[0] + 0.12) list.push(fp)
        }
      }
    list.sort((a, b) => a.near - b.near)
    for (const fp of list) {
      if (fp.roof) continue
      if (performance.now() - t0 > ms) {
        busy = true
        break
      }
      fp.roof = plan(fp)
    }
    const wanted = new Set(list)
    const from = drive?.mode === 'foot' ? 0 : 1
    for (let k = 0; k < pools.length; k++) show(k, wanted, (k ? NEAR : FAR)[from])
    // you can only walk into it on foot
    if (drive?.mode === 'foot')
      for (const fp of list) {
        if (fp.near > 0.7) break
        if (!fp.roof || fp.roof.set) continue
        fp.roof.set = true
        for (const h of fp.roof.hard) solids.box(...h)
      }
  }
  return {
    start() {
      if (!pools) make()
      last = [1e9, 1e9]
      since = 9
      look(40)
      for (const p of pools) p.mesh.visible = true
    },
    step(dt) {
      since += dt
      if (!busy && (since < 0.2 || (hypot(focus[0] - last[0], focus[1] - last[1]) < 0.05 && since < 1))) return
      since = 0
      last = [focus[0], focus[1]]
      look(0.25)
    },
    hide() {
      for (const p of pools || []) p.mesh.visible = false
    },
    get pools() {
      return pools
    },
  }
})()
