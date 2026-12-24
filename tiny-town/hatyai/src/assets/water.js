// ---- canals, the river and the ponds as the driver sees them: dug out, with walls or banks, and water that moves ----
// Where the waters are is known to `dug` and shoreAt() in scene.js. Their shore line is traced once (at the first drive);
// from it come the walls and banks, the coping, and the hole in the ground (a mark in the stencil: grass and everything
// else that lies flat leaves those dots out). The water itself is two level sheets: the murk at the bottom, and the surface.
// Whatever stands in the water fades into the murk with depth (see `sunk`), so nothing has to know how deep it is.
// a tile of ripples: how steep the water is, across and along, in two independent patterns
let rippleTile = null
function ripples() {
  if (rippleTile) return rippleTile
  const N = 128,
    px = new Uint8Array(N * N * 4)
  let s = 77
  const rnd = () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296
  // waves that repeat after one tile, in all directions, the short ones lower
  const waves = [0, 1].map(() =>
    Array.from({ length: 22 }, (_, i) => {
      const k = 2 + i * 0.62,
        a = rnd() * 2 * PI
      return { kx: Math.round(k * cos(a)), ky: Math.round(k * sin(a)), at: rnd() * 2 * PI, high: 1 / (1.5 + k) }
    }).filter((w) => w.kx || w.ky),
  )
  const v = new Float32Array(N * N * 4)
  let most = 0
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++)
      waves.forEach((list, q) => {
        let dx = 0,
          dy = 0
        for (const w of list) {
          const f = cos(((w.kx * x + w.ky * y) / N) * 2 * PI + w.at) * w.high
          dx += w.kx * f
          dy += w.ky * f
        }
        const o = (y * N + x) * 4 + q * 2
        v[o] = dx
        v[o + 1] = dy
        most = max(most, Math.abs(dx), Math.abs(dy))
      })
  for (let i = 0; i < v.length; i++) px[i] = 127.5 + (v[i] / most) * 127
  const t = (rippleTile = new T.DataTexture(px, N, N))
  t.wrapS = t.wrapT = T.RepeatWrapping
  t.magFilter = T.LinearFilter
  t.minFilter = T.LinearMipmapLinearFilter
  t.generateMipmaps = true
  t.needsUpdate = true
  return t
}
// ---- the shore, traced ----
// squares are halved until they are clear of the shore or a small cell wide; a cell on the shore is cut along it
const SHORE_CELL = 1 / 16
function traceShore() {
  const h = SHORE_CELL,
    nx = Math.round(W / h) + 1,
    X = (i) => i * h - W / 2,
    Z = (j) => j * h - D / 2,
    known = new Map(),
    value = (i, j) => {
      const k = j * nx + i
      let v = known.get(k)
      if (v === undefined) {
        v = shoreAt(clamp(X(i), 0.0005 - W / 2, W / 2 - 0.0005), clamp(Z(j), 0.0005 - D / 2, D / 2 - 0.0005))
        if (Math.abs(v) < 1e-5) v = 1e-5
        known.set(k, v)
      }
      return v
    }
  // the hole: corners [x, z] and triangles
  const at = [],
    tris = [],
    corner = new Map(),
    point = (id, x, z) => {
      let v = corner.get(id)
      if (v === undefined) {
        v = at.length / 2
        at.push(x, z)
        corner.set(id, v)
      }
      return v
    }
  // (whole squares reach a hair over their edge, so that no seam shows)
  const whole = (i, j, n) => {
    const v = at.length / 2,
      e = 0.0015
    at.push(X(i) - e, Z(j) - e, X(i) - e, Z(j + n) + e, X(i + n) + e, Z(j + n) + e, X(i + n) + e, Z(j) - e)
    tris.push(v, v + 1, v + 2, v, v + 2, v + 3)
  }
  const next = new Map(), // the shore: from which point of it to which (the water on the left, seen with z upwards)
    came = new Set()
  function cell(i, j) {
    const c = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]],
      v = c.map(([a, b]) => value(a, b)),
      wetOnes = v.filter((q) => q < 0).length
    if (!wetOnes) return
    if (wetOnes === 4) return whole(i, j, 1)
    // the point where the shore crosses the side from corner q to the next
    const cross = (q) => {
      const [a, b] = c[q],
        [a1, b1] = c[(q + 1) % 4],
        f = v[q] / (v[q] - v[(q + 1) % 4]),
        id = q % 2 ? (min(b, b1) * nx + a) * 3 + 2 : (b * nx + min(a, a1)) * 3 + 1
      return point(id, mix(X(a), X(a1), f), mix(Z(b), Z(b1), f))
    }
    const own = (q) => point((c[q][1] * nx + c[q][0]) * 3, X(c[q][0]), Z(c[q][1])),
      fill = (list) => {
        for (let k = 2; k < list.length; k++) tris.push(list[0], list[k], list[k - 1])
      },
      shoreline = (a, b) => {
        if (a === b) return
        next.set(a, b)
        came.add(b)
      }
    if (wetOnes === 2 && v[0] < 0 === v[2] < 0 && shoreAt(X(i) + h / 2, Z(j) + h / 2) > 0) {
      // two corners of water that do not touch
      for (const q of v[0] < 0 ? [0, 2] : [1, 3]) {
        const out = cross(q),
          back = cross((q + 3) % 4)
        fill([back, own(q), out])
        shoreline(out, back)
      }
      return
    }
    const list = []
    let left = null,
      first = null
    for (let q = 0; q < 4; q++) {
      if (v[q] < 0) list.push(own(q))
      if (v[q] < 0 === v[(q + 1) % 4] < 0) continue
      const p = cross(q)
      list.push(p)
      if (v[q] < 0) left = p
      else if (left === null) first = p
      else {
        shoreline(left, p)
        left = null
      }
    }
    if (left !== null) shoreline(left, first)
    fill(list)
  }
  const visit = (i, j, n) => {
    const s = n * h,
      v = shoreAt(X(i) + s / 2, Z(j) + s / 2)
    if (Math.abs(v) > s * 0.7072 + 0.002) return v < 0 ? whole(i, j, n) : undefined
    if (n === 1) return cell(i, j)
    const m = n / 2
    visit(i, j, m)
    visit(i + m, j, m)
    visit(i, j + m, m)
    visit(i + m, j + m, m)
  }
  const n = Math.round(1 / h)
  for (const k of dug.cells.keys()) {
    const i = Math.floor(k / 8192) - 4096,
      j = (k % 8192) - 4096
    if (i < -W / 2 || i >= W / 2 || j < -D / 2 || j >= D / 2) continue
    visit((i + W / 2) * n, (j + D / 2) * n, n)
  }
  // the pieces joined to lines, thinned out where they run straight
  const lines = [],
    follow = (from) => {
      const line = [from]
      for (let p = from, q; (q = next.get(p)) !== undefined; p = q) {
        next.delete(p)
        line.push(q)
        if (q === from) break
      }
      return line
    }
  for (const p of [...next.keys()]) if (!came.has(p)) lines.push(follow(p))
  for (const p of [...next.keys()]) if (next.has(p)) lines.push(follow(p))
  const thin = (pts, a, b, keep, tol = 0.0016) => {
    const [ax, az] = pts[a],
      ex = pts[b][0] - ax,
      ez = pts[b][1] - az,
      l = hypot(ex, ez)
    let far = tol,
      best = 0
    for (let i = a + 1; i < b; i++) {
      const dx = pts[i][0] - ax,
        dz = pts[i][1] - az,
        d = l > 1e-6 ? Math.abs(dx * ez - dz * ex) / l : hypot(dx, dz)
      if (d > far) {
        far = d
        best = i
      }
    }
    if (!best) return
    keep.add(best)
    thin(pts, a, best, keep, tol)
    thin(pts, best, b, keep, tol)
  }
  return {
    hole: { at, tris },
    lines: lines.map((line) => {
      const pts = line.map((v) => [at[v * 2], at[v * 2 + 1]]),
        closed = line[0] === line.at(-1),
        last = pts.length - 1,
        keep = new Set([0, last]),
        mid = Math.floor(last / 2)
      if (closed) {
        keep.add(mid)
        thin(pts, 0, mid, keep)
        thin(pts, mid, last, keep)
      } else thin(pts, 0, last, keep)
      const out = pts.filter((_, i) => keep.has(i))
      if (closed) out.pop()
      return { pts: out, closed }
    }).filter(({ pts, closed }) => pts.length > (closed ? 2 : 1)),
  }
}
// ---- walls, banks, copings, and the undersides of the streets that cross ----
// (kinds of surface, in the fourth byte of the colour)
const LAID = { wall: 255, coping: 200, earth: 120, under: 40 }
let shores = [] // the shore lines, for those who look for a place at the water
function digOut() {
  const { hole, lines } = traceShore(),
    pos = [],
    col = [],
    run = [],
    idx = [],
    root = (v) => Math.round(Math.sqrt(clamp(v, 0, 1)) * 255)
  const vertex = (x, y, z, c, kind, n) => {
    pos.push(x, y, z)
    col.push(root(c[0]), root(c[1]), root(c[2]), kind)
    run.push(n)
    return pos.length / 3 - 1
  }
  const quad = (a, b, c, d) => idx.push(a, b, c, a, c, d)
  // blotches from the place itself, the same for the two pieces of bank that meet there
  const chance = (x, z, k) => {
    const v = sin(x * 127.1 + z * 311.7 + k * 74.7) * 43758.5453
    return v - Math.floor(v)
  }
  const CONCRETE = [0.42, 0.395, 0.34],
    COPING = [0.5, 0.475, 0.42]
  shores = []
  for (const { pts, closed } of lines) {
    // vertices close enough together for the bank to look alive
    const row = [],
      add = (x, z) => row.push({ x, z })
    const count = pts.length
    let n = 0
    for (let i = 0; i < (closed ? count : count - 1); i++) {
      const [ax, az] = pts[i],
        [bx, bz] = pts[(i + 1) % count],
        l = hypot(bx - ax, bz - az)
      shoreAt((ax + bx) / 2, (az + bz) / 2)
      const steps = max(1, Math.ceil(l / (shore?.stone ? 0.5 : 0.14)))
      for (let k = 0; k < steps; k++) add(mix(ax, bx, k / steps), mix(az, bz, k / steps))
    }
    if (!closed) add(...pts.at(-1))
    const m = row.length
    if (m < 2) continue
    // which way the water is, and what kind of shore it is from each point to the next
    for (let i = 0; i < m; i++) {
      const p = row[i],
        q = row[(i + 1) % m]
      if (i === m - 1 && !closed) break
      const l = hypot(q.x - p.x, q.z - p.z) || 1e-6
      p.l = l
      p.nx = -(q.z - p.z) / l
      p.nz = (q.x - p.x) / l
      shoreAt((p.x + q.x) / 2, (p.z + q.z) / 2)
      p.stone = !!shore?.stone
      p.of = shore
      // (along the edge of the board there is no bank)
      p.none = Math.abs(p.x) > W / 2 - 0.01 && Math.abs(q.x) > W / 2 - 0.01 ? true : Math.abs(p.z) > D / 2 - 0.01 && Math.abs(q.z) > D / 2 - 0.01
    }
    for (let i = 0; i < m; i++) {
      const p = row[i],
        a = closed || i ? row[(i + m - 1) % m] : p,
        b = i === m - 1 && !closed ? a : p,
        x = a.nx + b.nx,
        z = a.nz + b.nz,
        l = hypot(x, z) || 1,
        k = 1 / max(0.55, (x / l) * b.nx + (z / l) * b.nz)
      p.ix = (x / l) * k
      p.iz = (z / l) * k
      p.n = n
      n += p.l || 0
      p.under = onRoad(p.x - p.ix * 0.012, p.z - p.iz * 0.012)
    }
    shores.push({ row, closed, length: n })
    const total = closed ? m : m - 1
    // the profile of a bank at a point: down the slope and under the water
    const bank = (p, at_) =>
      (p.bank ||= SLOPE.map(([d, y], k) => {
        const wide = k > 0 && k < 5 ? (chance(p.x, p.z, k) - 0.5) * 0.014 : 0,
          high = k > 0 && k < 5 ? (chance(p.z, p.x, k + 9) - 0.5) * 0.007 : 0,
          g = chance(p.x, p.z, k + 20),
          // (it starts a little way back on the level ground, so that no gap shows)
          e = k ? d + wide : -0.012,
          c = [[0.2, 0.235, 0.085], [0.16, 0.19, 0.062], [0.17, 0.125, 0.07], [0.12, 0.09, 0.052], [0.09, 0.07, 0.042], [0.07, 0.06, 0.04]][k]
        return vertex(p.x + p.ix * e, k ? y + high : 0.0004, p.z + p.iz * e, c.map((v) => v * (0.82 + 0.36 * g)), LAID.earth, at_)
      }))
    for (let i = 0; i < total; i++) {
      const p = row[i],
        q = row[(i + 1) % m],
        n0 = p.n,
        n1 = p.n + p.l
      if (p.none) continue
      if (p.stone) {
        const wall = [p, q].map((v, k) => [
          vertex(v.x, 0.0034, v.z, CONCRETE, LAID.wall, k ? n1 : n0),
          vertex(v.x + v.ix * 0.004, BED - 0.004, v.z + v.iz * 0.004, CONCRETE, LAID.wall, k ? n1 : n0),
        ])
        quad(wall[0][0], wall[1][0], wall[1][1], wall[0][1])
        // the coping stone, unless a pavement reaches out over the wall
        if (!p.under && !q.under) {
          const cap = [p, q].map((v, k) =>
            [[-0.031, -0.001], [-0.029, 0.0034], [0.0025, 0.0034], [0.0025, -0.0042], [0, -0.0042]].map(([e, y]) => vertex(v.x + v.ix * e, y, v.z + v.iz * e, COPING, LAID.coping, k ? n1 : n0)),
          )
          for (let k = 0; k < 4; k++) quad(cap[0][k], cap[1][k], cap[1][k + 1], cap[0][k + 1])
        }
      } else {
        // (a line that comes back to its beginning: the last piece has corners of its own there)
        const a = bank(p, n0),
          b = bank(i === total - 1 && closed ? { ...q, bank: null } : q, n1)
        for (let k = 0; k < a.length - 1; k++) quad(a[k], b[k], b[k + 1], a[k + 1])
      }
      // where a wall ends and a bank begins, the end of the wall shows
      if (!q.none && (i < total - 1 || closed) && q.stone !== p.stone) {
        const face = [[0, 0.003], ...SLOPE.slice(1), [0, BED]].map(([d, y]) => vertex(q.x + q.ix * d, y, q.z + q.iz * d, CONCRETE, LAID.wall, n1 + d))
        for (let k = 2; k < face.length; k++) idx.push(face[0], face[k - 1], face[k])
      }
    }
  }
  // the streets (and the railway) over the water: a slab, seen from below and from the side
  const crossings = []
  // (the two carriageways of a divided road share one, up to the middle between them)
  const slab = (route, half, reach) => {
    const right = reach || (() => half)
    for (const [n0, n1] of overDug(route, () => half, right)) {
      const steps = max(1, Math.ceil((n1 - n0) / 0.2))
      let before = null
      for (let k = 0; k <= steps; k++) {
        const n = mix(n0, n1, k / steps),
          here = [-half, right(n)].map((off) => {
            const [x, z] = route.at(n, off)
            return [vertex(x, 0.0024, z, COPING, LAID.coping, n), vertex(x, -THICK_DECK, z, COPING, LAID.coping, n), vertex(x, -THICK_DECK, z, [0.2, 0.19, 0.17], LAID.under, n)]
          })
        if (before) {
          quad(before[0][0], here[0][0], here[0][1], before[0][1])
          if (right(n) <= half) quad(before[1][0], here[1][0], here[1][1], before[1][1])
          quad(before[0][2], here[0][2], here[1][2], before[1][2])
        }
        before = here
      }
      crossings.push({ route, n0, n1, half })
    }
  }
  roads.forEach((road, ri) => {
    const half = roadW(ri)[0] / 2
    if (!deckOf.has(ri)) slab(road, half, between[ri] && ((n) => (between[ri](n) < 0.9 ? max(half, between[ri](n) / 2 + 0.002) : half)))
  })
  rails.forEach((rail) => slab(rail, 1.05 * RS))
  dug.crossings = crossings
  // the squares (of the size the town is packed in) that hold water
  const sheets = new Set()
  for (let i = 0; i < hole.tris.length; i += 3) {
    const v = hole.tris[i] * 2
    sheets.add(clamp(Math.floor((hole.at[v + 1] + D / 2) / PACK), 0, Math.ceil(D / PACK) - 1) * Math.ceil(W / PACK) + clamp(Math.floor((hole.at[v] + W / 2) / PACK), 0, Math.ceil(W / PACK) - 1))
  }
  const holePos = new Float32Array((hole.at.length / 2) * 3)
  for (let i = 0; i < hole.at.length / 2; i++) holePos.set([hole.at[i * 2], 0, hole.at[i * 2 + 1]], i * 3)
  return {
    pos: Float32Array.from(pos),
    col: Uint8Array.from(col),
    run: Float32Array.from(run),
    idx: Uint32Array.from(idx),
    hole: { pos: holePos, idx: Uint32Array.from(hole.tris) },
    sheets,
  }
}
// how thick a street is where it crosses a canal
const THICK_DECK = 0.0105
// ---- materials ----
const waterClock = { value: 0 }
// walls and banks: `lit` is what pack.js gives every material of the standing city
function channelLook(sh) {
  sh.uniforms.uGrain = { value: grain }
  sh.vertexShader = sh.vertexShader
    .replace('#include <common>', '#include <common>\nattribute float run;\nvarying float vRun;\nvarying vec3 vDtl;')
    .replace('#include <project_vertex>', '#include <project_vertex>\nvRun = run;\nvDtl = (modelMatrix * vec4(transformed, 1.0)).xyz;')
  sh.fragmentShader = sh.fragmentShader
    .replace('#include <common>', `#include <common>\nvarying float vRun;\nvarying vec3 vDtl;\nuniform sampler2D uGrain;\nfloat drowned = 0.0;${SUNK}`)
    .replace(
      '#include <color_fragment>',
      `#include <color_fragment>
      {
        float kind = vColor.a * 255.0, fw = fwidth(vRun) + fwidth(vDtl.y), close = 1.0 - smoothstep(0.004, 0.03, fw);
        vec3 c = diffuseColor.rgb;
        if (kind > 220.0) {
          // a wall of concrete: cast in lengths of 5 m, streaked from the top, green where the water stands
          float stain = texture2D(uGrain, vec2(vRun * 0.8, vDtl.y * 2.6)).g, streak = texture2D(uGrain, vec2(vRun * 2.9, vDtl.y * 0.35 + 0.4)).r,
            slab = floor(vRun / 0.12);
          c *= 0.8 + 0.4 * stain + 0.12 * (fract(sin(slab * 91.7) * 431.3) - 0.5);
          c *= 1.0 - 0.4 * smoothstep(0.52, 0.78, streak) * smoothstep(-0.05, 0.0, vDtl.y);
          c *= 1.0 - 0.45 * close * step(abs(fract(vRun / 0.12) - 0.5), 0.012);
          float line = ${LEVEL.toFixed(4)} + 0.014 + (stain - 0.5) * 0.018 + (streak - 0.5) * 0.01;
          c = mix(c, vec3(0.075, 0.085, 0.04) * (0.7 + 0.6 * stain), 0.86 * (1.0 - smoothstep(line - 0.006, line + 0.008, vDtl.y)));
        } else if (kind > 160.0) {
          float g = texture2D(uGrain, vec2(vRun, vDtl.y * 3.0 + vDtl.x) * 1.7).g;
          c *= 0.8 + 0.4 * g;
          c *= 1.0 - 0.3 * close * step(abs(fract(vRun / 0.06) - 0.5), 0.018);
        } else if (kind > 80.0) {
          // earth: tufts of grass above, roots and mud below
          vec4 g = texture2D(uGrain, vDtl.xz * 2.1), f = texture2D(uGrain, vec2(vRun * 5.0, vDtl.y * 9.0));
          c *= 0.62 + 0.76 * g.g;
          c = mix(c, vec3(0.12, 0.17, 0.045) * (0.7 + 0.7 * f.r), smoothstep(0.5, 0.62, g.r * 0.6 + f.g * 0.4) * smoothstep(-0.052, -0.01, vDtl.y) * 0.85);
          c *= 1.0 - 0.45 * (1.0 - smoothstep(${LEVEL.toFixed(4)} - 0.001, ${LEVEL.toFixed(4)} + 0.006, vDtl.y));
        }
        drowned = sunk(vDtl.y);
        diffuseColor.rgb = mix(c, ${MURK}, drowned);
      }`,
    )
    .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize(mix(normal, (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz, drowned));')
}
// the murk at the bottom, as dark as whatever has sunk into it
function murkMaterial(o) {
  const m = new T.MeshLambertMaterial({ side: T.DoubleSide, ...o })
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uGrain = { value: grain }
    sh.uniforms.uTime = waterClock
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vDtl;')
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(0.0, 1.0, 0.0);')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvDtl = (modelMatrix * vec4(transformed, 1.0)).xyz;')
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vDtl;\nuniform sampler2D uGrain;\nuniform float uTime;')
      .replace('#include <color_fragment>', `#include <color_fragment>\ndiffuseColor.rgb = ${MURK} * (0.72 + 0.56 * texture2D(uGrain, vDtl.xz * 0.22 + vec2(0.0, uTime * 0.0016)).g);`)
      // (seen from under a bridge, or from a boat, the sheet is lit the same)
      .replace('#include <normal_fragment_begin>', 'float faceDirection = 1.0;\nvec3 normal = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);\nvec3 nonPerturbedNormal = normal;')
  }
  m.customProgramCacheKey = () => 'murk'
  return m
}
// the surface: ripples that drift north with the stream, the sky and the rows of houses mirrored in them, and the sun
function surfaceOfWater(o) {
  const m = new T.MeshBasicMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, ...o })
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { uGrain: { value: grain }, uRipple: { value: ripples() }, uTime: waterClock, uTop: skyTint.top, uHaze: skyTint.haze, uSunAt: skyTint.sun, uDay: skyTint.day })
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vDtl;').replace('#include <project_vertex>', '#include <project_vertex>\nvDtl = (modelMatrix * vec4(transformed, 1.0)).xyz;')
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vDtl;\nuniform sampler2D uGrain, uRipple;\nuniform float uTime, uDay;\nuniform vec3 uTop, uHaze, uSunAt;')
      .replace(
        '#include <opaque_fragment>',
        `{
          vec2 P = vDtl.xz;
          vec3 look = vDtl - cameraPosition;
          float far = length(look);
          look /= far;
          vec4 a = texture2D(uRipple, P * 1.9 + vec2(0.006, 0.019) * uTime) * 2.0 - 1.0, b = texture2D(uRipple, P * 4.3 + vec2(-0.021, 0.034) * uTime) * 2.0 - 1.0,
            w = texture2D(uRipple, P * 0.47 + vec2(0.002, 0.006) * uTime) * 2.0 - 1.0;
          vec2 slope = a.xy * 0.075 + b.zw * 0.05 + w.xy * 0.045;
          vec3 N = normalize(vec3(slope.x, 1.0, slope.y)), R = reflect(look, N);
          R.y = abs(R.y);
          float face = clamp(dot(-look, N), 0.0, 1.0), F = 0.03 + 0.92 * pow(1.0 - face, 4.0);
          // what is mirrored: the sky, and in front of it a ragged row of trees and houses
          vec3 mirror = mix(uHaze, uTop, sqrt(clamp(R.y * 1.25, 0.0, 1.0)));
          float turn = atan(R.z, R.x), kind = texture2D(uGrain, vec2(turn * 0.42, 0.37) + P * 0.011).r, high = 0.1 + 0.34 * texture2D(uGrain, vec2(turn * 0.8, 0.81) + P * 0.019).g;
          vec3 town = mix(vec3(0.12, 0.14, 0.07), vec3(0.42, 0.38, 0.31), smoothstep(0.44, 0.56, kind)) * (0.3 + 0.7 * dot(uTop, vec3(0.6)));
          mirror = mix(mirror, town, (1.0 - smoothstep(high - 0.05, high + 0.05, R.y)) * 0.8);
          float glint = uDay * pow(max(dot(R, uSunAt), 0.0), 260.0) * 2.2;
          // scum and drifting dust in long streaks
          float streak = smoothstep(0.56, 0.8, texture2D(uGrain, vec2(P.x * 1.7, P.y * 0.5 + uTime * 0.0042)).b) * 0.1 * (1.0 - smoothstep(2.0, 8.0, far));
          float alpha = clamp(F + glint + streak, 0.0, 1.0);
          outgoingLight = (mirror * F + vec3(1.0, 0.93, 0.78) * glint + vec3(0.2, 0.2, 0.13) * streak) / max(alpha, 0.001);
          diffuseColor.a = alpha;
        }
        #include <opaque_fragment>`,
      )
  }
  m.customProgramCacheKey = () => 'water-surface'
  return m
}
// ---- railings over and along the water ----
// `fences` (scene.js, frontage.js) lists them piece by piece: a post at p and two bars on to q. They hold people and slow
// cars back; a car that comes fast enough breaks through, and leaves stumps
const fenceCells = new Map()
let fenceSpot = null
function buildFences() {
  const pos = new Float32Array(fences.length * 24 * 3),
    col = new Uint8Array(fences.length * 24 * 4),
    idx = new Uint32Array(fences.length * 108),
    BOX = [0, 2, 1, 1, 2, 3, 4, 5, 6, 5, 7, 6, 0, 1, 4, 1, 5, 4, 2, 6, 3, 3, 6, 7, 0, 4, 2, 2, 4, 6, 1, 3, 5, 3, 7, 5],
    ink = new T.Color()
  fences.forEach((f, i) => {
    f.no = i
    const { p, q, tall, thick } = f,
      l = q ? hypot(q[0] - p[0], q[2] - p[2]) || 1 : 1,
      dx = q ? (q[0] - p[0]) / l : 1,
      dz = q ? (q[2] - p[2]) / l : 0,
      box = (k, a, b, h0, h1, w) => {
        // from a to b, between the heights h0 and h1 over them, w wide
        for (let v = 0; v < 8; v++) {
          const e = v & 4 ? b : a,
            s = v & 1 ? 0.5 : -0.5,
            o = (i * 24 + k * 8 + v) * 3
          pos[o] = e[0] + (v & 4 ? 1 : -1) * dx * (k ? 0 : w / 2) - dz * w * s
          pos[o + 1] = e[1] + (v & 2 ? h1 : h0)
          pos[o + 2] = e[2] + (v & 4 ? 1 : -1) * dz * (k ? 0 : w / 2) + dx * w * s
        }
      }
    box(0, p, p, -0.004, tall * (f.end ? 1.12 : 1), thick * (f.end ? 1.6 : 1))
    for (const [k, h, w] of [[1, tall - thick * 0.45, thick * 0.82], [2, tall * 0.54, thick * 0.6]]) box(k, p, q || p, h - w / 2, h + w / 2, w)
    ink.set(f.color)
    for (let v = 0; v < 24; v++) {
      const o = (i * 24 + v) * 4
      col[o] = Math.sqrt(ink.r) * 255
      col[o + 1] = Math.sqrt(ink.g) * 255
      col[o + 2] = Math.sqrt(ink.b) * 255
      col[o + 3] = 255
    }
    for (let k = 0; k < 3; k++) for (let v = 0; v < 36; v++) idx[i * 108 + k * 36 + v] = i * 24 + k * 8 + BOX[v]
    if (!q) return
    for (let a = Math.floor(min(p[0], q[0]) - 0.1); a <= Math.floor(max(p[0], q[0]) + 0.1); a++)
      for (let b = Math.floor(min(p[2], q[2]) - 0.1); b <= Math.floor(max(p[2], q[2]) + 0.1); b++) {
        const k = cellKey(a, b)
        if (!fenceCells.has(k)) fenceCells.set(k, [])
        fenceCells.get(k).push(f)
      }
  })
  return { pos, col, idx }
}
// the railing that lies between two points (or closer to the second one than r): { f, nx, nz: away from it }
function fenceAt(x0, z0, x1, z1, r = 0, y = 0) {
  let best = null
  for (const f of fenceCells.get(cellKey(Math.floor(x1), Math.floor(z1))) || []) {
    if (f.broken || y > f.p[1] + f.tall) continue
    const [ax, , az] = f.p,
      ex = f.q[0] - ax,
      ez = f.q[2] - az,
      l2 = ex * ex + ez * ez,
      u = clamp(((x1 - ax) * ex + (z1 - az) * ez) / l2, 0, 1),
      dx = x1 - ax - ex * u,
      dz = z1 - az - ez * u,
      d = hypot(dx, dz),
      s0 = (x0 - ax) * ez - (z0 - az) * ex,
      s1 = (x1 - ax) * ez - (z1 - az) * ex,
      l = Math.sqrt(l2),
      k = Math.sign(s0) || 1
    // (crossed: the way from the one point to the other goes through it)
    const across = s0 * s1 < 0 && ((ax - x0) * (z1 - z0) - (az - z0) * (x1 - x0)) * ((f.q[0] - x0) * (z1 - z0) - (f.q[2] - z0) * (x1 - x0)) <= 0
    if (!across && d >= r) continue
    const deep = across ? r + d : r - d
    if (!best || deep > best.deep) best = { f, nx: (ez / l) * k, nz: (-ex / l) * k, deep }
  }
  return best
}
// it gives way: the bars are gone, of the post a stump is left
function breakFence(f, vx, vz) {
  if (f.broken) return
  f.broken = true
  const at = fenceSpot?.geometry.attributes.position
  if (!at) return
  const a = at.array,
    o = f.no * 72,
    foot = f.p[1]
  for (let v = 0; v < 24; v++) {
    if (v < 8) a[o + v * 3 + 1] = min(a[o + v * 3 + 1], foot + 0.005 + 0.004 * ((f.no * 7) % 3))
    else a.set(f.p, o + v * 3)
  }
  at.addUpdateRange(o, 72)
  at.needsUpdate = true
  const [x, y, z] = f.p
  for (let k = 0; k < 7; k++)
    mote(mix(x, f.q[0], Math.random()), y + Math.random() * f.tall, mix(z, f.q[2], Math.random()), vx * (0.4 + Math.random() * 0.7) + either(0.06), 0.05 + Math.random() * 0.1, vz * (0.4 + Math.random() * 0.7) + either(0.06), -0.003 - Math.random() * 0.004, 0xb9b4a8, 1.6, 0.235, 1)
}
