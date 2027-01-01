// ---- everything that stands in the town, as something to bump into, to step on and to climb ----
// On foot the town is as solid as it is drawn. Every box, post and carved shape that packCity() puts together is entered
// here, in a fine grid, and so is what sticks out of the shop fronts far enough to carry you (frontage.js). The houses are
// looked up in the grid that world.js has for them; their roofs are the very triangles that facade.js has drawn. Three
// questions are asked: how high is the floor for feet at some height, what is overhead, and which way is out of a wall.
const solids = (() => {
  const CELL = 0.25,
    RIM = 0.02, // entered this far over the edge of its cell as well, so that one cell answers for a whole person
    BOX = 0,
    ROUND = 1,
    TRI = 2,
    NONE = [],
    cells = new Map(),
    // where a temple stands there are thousands of triangles in one cell. Such a cell is divided into smaller ones the
    // first time somebody asks for it (`finer`); what is entered there afterwards is sorted in when the next one asks
    MANY = 90,
    FINE = 8,
    SUB = CELL / FINE
  let count = 0
  function enter(q, x0, x1, z0, z1) {
    count++
    for (let i = Math.floor((x0 - RIM) / CELL); i <= Math.floor((x1 + RIM) / CELL); i++)
      for (let j = Math.floor((z0 - RIM) / CELL); j <= Math.floor((z1 + RIM) / CELL); j++) {
        const key = cellKey(i, j)
        if (!cells.has(key)) cells.set(key, [])
        cells.get(key).push(q)
      }
    return q
  }
  const part = (p, i) => max(0, min(FINE - 1, Math.floor((p - i * CELL) / SUB)))
  // (i, j: which cell `list` belongs to)
  function finer(list, i, j) {
    const f = (list.finer ??= { n: 0, parts: Array.from({ length: FINE * FINE }, () => []) })
    for (; f.n < list.length; f.n++) {
      const q = list[f.n]
      let x0, x1, z0, z1
      if (q.k === TRI) {
        const { v } = q
        x0 = min(v[0], v[3], v[6])
        x1 = max(v[0], v[3], v[6])
        z0 = min(v[2], v[5], v[8])
        z1 = max(v[2], v[5], v[8])
      } else {
        const ex = q.k === ROUND ? q.r : Math.abs(q.c) * q.hu + Math.abs(q.s) * q.hw,
          ez = q.k === ROUND ? q.r : Math.abs(q.s) * q.hu + Math.abs(q.c) * q.hw
        x0 = q.x - ex
        x1 = q.x + ex
        z0 = q.z - ez
        z1 = q.z + ez
      }
      const a = part(x0 - RIM, i),
        b = part(x1 + RIM, i),
        c = part(z0 - RIM, j),
        d = part(z1 + RIM, j)
      for (let e = a; e <= b; e++) for (let g = c; g <= d; g++) f.parts[e * FINE + g].push(q)
    }
    return f.parts
  }
  // what there is at a point
  function near(x, z) {
    const i = Math.floor(x / CELL),
      j = Math.floor(z / CELL),
      list = cells.get(cellKey(i, j))
    if (!list) return NONE
    return list.length < MANY ? list : finer(list, i, j)[part(x, i) * FINE + part(z, j)]
  }
  // the carved places are many thousands of triangles: each is taken apart only when somebody comes near it. That is done
  // bit by bit on the way there (`ahead`), and whatever is still left the moment something close to it is asked for
  const WAIT = 1.5,
    works = [],
    due = new Map()
  function later(a, { v, i }, holy) {
    const w = { a, v, i, holy, t: 0, p: null, x0: Infinity, x1: -Infinity, z0: Infinity, z1: -Infinity }
    for (let q = 0; q < v.length; q += 3) {
      const x = a[0] * v[q] + a[4] * v[q + 1] + a[8] * v[q + 2] + a[12],
        z = a[2] * v[q] + a[6] * v[q + 1] + a[10] * v[q + 2] + a[14]
      if (x < w.x0) w.x0 = x
      if (x > w.x1) w.x1 = x
      if (z < w.z0) w.z0 = z
      if (z > w.z1) w.z1 = z
    }
    works.push(w)
    for (let i = Math.floor((w.x0 - RIM) / WAIT); i <= Math.floor((w.x1 + RIM) / WAIT); i++)
      for (let j = Math.floor((w.z0 - RIM) / WAIT); j <= Math.floor((w.z1 + RIM) / WAIT); j++) {
        const key = cellKey(i, j)
        if (!due.has(key)) due.set(key, [])
        due.get(key).push(w)
      }
  }
  // until when: a moment of performance.now()
  function carve(w, until) {
    const { a, v, i, holy } = w
    if (!w.p) {
      w.p = new Float64Array(v.length)
      for (let q = 0; q < v.length; q += 3) w.p.set(spot3(a, 0, v[q], v[q + 1], v[q + 2]), q)
    }
    const { p } = w
    for (; w.t < i.length; w.t += 3) {
      if (w.t % 96 === 0 && performance.now() > until) return
      const [k, l, m] = [i[w.t] * 3, i[w.t + 1] * 3, i[w.t + 2] * 3]
      // (eyebrows and the like)
      if (max(Math.abs(p[k] - p[l]), Math.abs(p[k + 1] - p[l + 1]), Math.abs(p[k + 2] - p[l + 2]), Math.abs(p[k] - p[m]), Math.abs(p[k + 1] - p[m + 1]), Math.abs(p[k + 2] - p[m + 2])) < 0.003) continue
      tri(!!holy && [k, l, m].every((q) => holy(v[q], v[q + 1], v[q + 2])), p[k], p[k + 1], p[k + 2], p[l], p[l + 1], p[l + 2], p[m], p[m + 1], p[m + 2])
    }
    works.splice(works.indexOf(w), 1)
    w.done = true
    w.p = w.v = w.i = null
  }
  function ahead(x, z, ms) {
    const until = performance.now() + ms
    let best = null,
      near = 6
    for (const w of works) {
      const far = hypot(max(w.x0 - x, 0, x - w.x1), max(w.z0 - z, 0, z - w.z1))
      if (far < near) (near = far), (best = w)
    }
    if (best) carve(best, until)
  }
  function at(x, z) {
    if (works.length) {
      const key = cellKey(Math.floor(x / WAIT), Math.floor(z / WAIT)),
        l = due.get(key)
      if (l) {
        due.delete(key)
        for (const w of l) if (!w.done) carve(w, Infinity)
      }
    }
    return near(x, z)
  }
  // an upright box: its middle, the way its length runs (as frame() has it), half its length and depth, from lo to hi.
  // fall: how much lower its top lies on the +w side (an awning). holy: nobody climbs onto it. rail: too thin to stand on
  // soft: leaves and twigs, a vehicle goes right through
  // yard: a pot or an air conditioner, which gives way to a ladder that is put up there (ascent.js): `bare` leaves them out
  let bare = false
  function box(x, z, a, hu, hw, lo, hi, { fall = 0, holy = false, steel = false, soft = false, yard = false } = {}) {
    const c = cos(a),
      s = sin(a),
      ex = Math.abs(c) * hu + Math.abs(s) * hw,
      ez = Math.abs(s) * hu + Math.abs(c) * hw
    return enter({ k: BOX, x, z, c, s, hu, hw, lo, hi, fall, holy, steel, soft, yard }, x - ex, x + ex, z - ez, z + ez)
  }
  const round = (x, z, r, lo, hi, { holy = false, soft = false, yard = false } = {}) => enter({ k: ROUND, x, z, r, lo, hi, holy, soft, yard }, x - r, x + r, z - r, z + r)
  // a triangle as something to stand on (seen from above, y = p x + q z + d) and to bump into
  function triangle(ax, ay, az, bx, by, bz, cx, cy, cz, holy = false) {
    const den = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz),
      nx = (by - ay) * (cz - az) - (bz - az) * (cy - ay),
      ny = (bz - az) * (cx - ax) - (bx - ax) * (cz - az),
      nz = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax),
      l = hypot(nx, ny, nz)
    if (l < 1e-12) return null
    return {
      k: TRI, v: [ax, ay, az, bx, by, bz, cx, cy, cz], den: Math.abs(den) < 1e-10 ? 0 : 1 / den,
      nx: nx / l, ny: ny / l, nz: nz / l, lo: min(ay, by, cy), hi: max(ay, by, cy), holy,
    }
  }
  const tri = (holy, ...p) => {
    const q = triangle(...p, holy)
    if (q) enter(q, min(p[0], p[3], p[6]), max(p[0], p[3], p[6]), min(p[2], p[5], p[8]), max(p[2], p[5], p[8]))
  }
  // one of the things packCity() bakes: `a` from `o` on is its matrix, shape { v: corners, i: triangles }
  const spot3 = (a, o, x, y, z) => [a[o] * x + a[o + 4] * y + a[o + 8] * z + a[o + 12], a[o + 1] * x + a[o + 5] * y + a[o + 9] * z + a[o + 13], a[o + 2] * x + a[o + 6] * y + a[o + 10] * z + a[o + 14]]
  function thing(geo, a, o, shape) {
    if (geo === leaf) return // (the crowns of trees, fruit)
    const x = a[o + 12],
      y = a[o + 13],
      z = a[o + 14]
    if (geo.userData.painted) {
      // the carved places as they are; what is small and stands about by the hundred only as far as it is a pole.
      // (airy: letters, firm: small but in your way)
      if (geo.userData.airy || (shape.i.length < 3000 && !geo.userData.firm)) return
      return void later(a.slice(o, o + 16), shape, geo.userData.holy)
    }
    // (a trunk is round)
    if (geo === trunk) return void round(x, z, hypot(a[o], a[o + 1], a[o + 2]) * 0.38, y - a[o + 5] / 2, y + a[o + 5] / 2)
    const su = hypot(a[o], a[o + 1], a[o + 2]),
      sv = hypot(a[o + 4], a[o + 5], a[o + 6]),
      sw = hypot(a[o + 8], a[o + 9], a[o + 10]),
      upright = Math.abs(a[o + 1]) + Math.abs(a[o + 4]) + Math.abs(a[o + 6]) + Math.abs(a[o + 9]) < 1e-4 * (su + sv + sw)
    if (max(su, sw) < 0.004 && upright) return
    if (upright) {
      const lo = y - sv / 2,
        hi = y + sv / 2
      // (what is painted on the ground)
      if (hi - max(0, meshAt(x, z)) < 0.005 && sv < 0.004) return
      if (geo === disc && Math.abs(su - sw) < 0.2 * su) {
        // (poles and trunks have a test of their own: stakes)
        if (su < 0.02 && stakeNear(x, z, 0.004)) return
        return void round(x, z, su / 2, lo, hi)
      }
      // (a parasol, a pointed roof: nothing to stand on)
      if (geo === cone) return void round(x, z, max(su, sw) * 0.3, lo, hi, true)
      return void box(x, z, atan2(-a[o + 2], a[o]), su / 2, sw / 2, lo, hi, { soft: geo === hedge || geo === blooms })
    }
    // tilted: its triangles, if it is large enough to matter
    if (shape.v.length > 30 * 3 || max(su, sv, sw) < 0.03) return
    const p = []
    for (let i = 0; i < shape.v.length; i += 3) p.push(spot3(a, o, shape.v[i], shape.v[i + 1], shape.v[i + 2]))
    for (let t = 0; t < shape.i.length; t += 3) tri(false, ...p[shape.i[t]], ...p[shape.i[t + 1]], ...p[shape.i[t + 2]])
  }

  // ---- houses: walls round an outline, and a roof that is flat, or the triangles that were drawn
  const HOLY = new Set([4, 5, 6]) // (the styles of temples, mosques and shrines: their roofs are left in peace)
  function homes(x, z, each) {
    const i0 = Math.floor((x - RIM) / GRID),
      i1 = Math.floor((x + RIM) / GRID),
      j0 = Math.floor((z - RIM) / GRID),
      j1 = Math.floor((z + RIM) / GRID)
    for (let i = i0; i <= i1; i++)
      for (let j = j0; j <= j1; j++)
        for (const fp of cellsB.get(cellKey(i, j)) || NONE) {
          // (wheels: only there to stop vehicles)
          if (fp.pts.wheels || x < fp.x0 - RIM || x > fp.x1 + RIM || z < fp.z0 - RIM || z > fp.z1 + RIM) continue
          // (once, though it is listed in several squares)
          if (i1 > i0 || j1 > j0) {
            if (i > i0 && Math.floor(fp.x0 / GRID) < i) continue
            if (j > j0 && Math.floor(fp.z0 / GRID) < j) continue
          }
          each(fp)
        }
  }
  const isHoly = (fp) => (fp.holy ??= HOLY.has(fp.pts.style))
  function tilesOf(fp) {
    if (fp.tiles) return fp.tiles
    fp.tiles = []
    const { tiles } = fp.pts
    if (tiles && houseMesh) {
      const { pos, idx } = houseMesh
      for (let t = tiles[0]; t < tiles[1]; t += 3) {
        const [a, b, c] = [idx[t] * 3, idx[t + 1] * 3, idx[t + 2] * 3],
          q = triangle(pos[a], pos[a + 1], pos[a + 2], pos[b], pos[b + 1], pos[b + 2], pos[c], pos[c + 1], pos[c + 2], isHoly(fp))
        if (q) fp.tiles.push(q)
      }
    }
    return fp.tiles
  }
  function insideOf(fp, x, z) {
    if (x < fp.x0 || x > fp.x1 || z < fp.z0 || z > fp.z1) return false
    const { pts } = fp
    let inside = false
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const [xi, zi] = pts[i],
        [xj, zj] = pts[j]
      if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside
    }
    return inside
  }

  // ---- what is over a point: every surface there, from below or above
  // how high a triangle passes over it, or null beside it
  function over(q, x, z) {
    if (!q.den) return null
    const { v } = q,
      f = ((v[5] - v[8]) * (x - v[6]) + (v[6] - v[3]) * (z - v[8])) * q.den,
      g = ((v[8] - v[2]) * (x - v[6]) + (v[0] - v[6]) * (z - v[8])) * q.den
    if (f < -1e-4 || g < -1e-4 || f + g > 1.0001) return null
    return f * v[1] + g * v[4] + (1 - f - g) * v[7]
  }
  // the top of a thing over a point, or null
  function topOf(q, x, z) {
    if (q.k === TRI) return over(q, x, z)
    const dx = x - q.x,
      dz = z - q.z
    if (q.k === ROUND) return dx * dx + dz * dz > q.r * q.r ? null : q.hi
    const u = dx * q.c - dz * q.s,
      w = dx * q.s + dz * q.c
    if (Math.abs(u) > q.hu || Math.abs(w) > q.hw) return null
    return q.fall ? q.hi - (q.fall * (w + q.hw)) / (2 * q.hw) : q.hi
  }
  // the highest place at a point where one can stand, not above `most`; -Infinity: there is none but the ground.
  // `floor.by` says what it is
  function floor(x, z, most) {
    let best = -Infinity
    floor.by = null
    for (const q of at(x, z)) {
      if (q.holy || q.lo > most || q.hi <= best) continue
      const y = topOf(q, x, z)
      if (y !== null && y <= most && y > best) (best = y), (floor.by = q)
    }
    homes(x, z, (fp) => {
      if (isHoly(fp)) return
      if (fp.pts.tiles) {
        for (const q of tilesOf(fp)) {
          if (q.lo > most || q.hi <= best) continue
          const y = over(q, x, z)
          if (y !== null && y <= most && y > best) (best = y), (floor.by = fp)
        }
      } else if (fp.top <= most && fp.top > best && insideOf(fp, x, z)) (best = fp.top), (floor.by = fp)
    })
    return best
  }
  // ---- the same for wheels (wheels.js), who have the houses as walls already. These three are asked many times for every
  // picture, and nearly always where nothing is built. (Nor do they wait until a carved place is taken apart: `ahead`)
  const MARGIN = RIM - 0.001,
    row = (p, r, s) => Math.floor((p + s * max(0, r - MARGIN)) / CELL)
  // is anything built nearer to a point than r?
  function any(x, z, r) {
    for (let i = row(x, r, -1); i <= row(x, r, 1); i++) for (let j = row(z, r, -1); j <= row(z, r, 1); j++) if (cells.has(cellKey(i, j))) return true
    return false
  }
  // the highest place at a point that a wheel can stand on, not above `most`; -Infinity: nothing but the ground
  function tread(x, z, most) {
    let best = -Infinity
    for (const q of near(x, z)) {
      if (q.lo > most || q.hi <= best || q.holy || q.soft) continue
      const y = topOf(q, x, z)
      if (y !== null && y <= most && y > best) best = y
    }
    return best
  }
  // what stands in the way of something round between two heights: false, or true with `hit`
  // (all: also what gives way, pots and leaves)
  function bars(x, z, lo, hi, r, all = false) {
    hit.deep = 1e-6
    hit.by = null
    for (let i = row(x, r, -1); i <= row(x, r, 1); i++)
      for (let j = row(z, r, -1); j <= row(z, r, 1); j++) {
        const list = cells.get(cellKey(i, j))
        if (!list) continue
        if (list.length < MANY) {
          for (const q of list) if (all || !q.soft) meet(q, x, z, lo, hi, r)
          continue
        }
        const parts = finer(list, i, j),
          R = max(0, r - MARGIN)
        for (let e = part(x - R, i); e <= part(x + R, i); e++) for (let g = part(z - R, j); g <= part(z + R, j); g++) for (const q of parts[e * FINE + g]) if (all || !q.soft) meet(q, x, z, lo, hi, r)
      }
    return !!hit.by
  }

  // the lowest thing over a point that is higher than `from`
  function ceiling(x, z, from) {
    let best = Infinity
    for (const q of at(x, z)) {
      if (q.hi < from || q.lo >= best || (bare && q.yard)) continue
      if (q.k === TRI) {
        const y = over(q, x, z)
        if (y !== null && y > from && y < best) best = y
      } else if (topOf(q, x, z) !== null && q.hi > from) best = min(best, max(from, q.lo))
    }
    homes(x, z, (fp) => {
      if (!fp.pts.tiles || fp.top < from - 0.1) return
      for (const q of tilesOf(fp)) {
        if (q.hi < from || q.lo >= best) continue
        const y = over(q, x, z)
        if (y !== null && y > from && y < best) best = y
      }
    })
    return best
  }

  // ---- walls: whatever has a part between two heights and is nearer to somebody than half their width
  // the part of a triangle between two heights, seen from above, as x, z, x, z … in `cut`; returns how many corners it has
  const cut = new Float64Array(24)
  function slice(v, lo, hi) {
    let n = 0
    for (let i = 0; i < 9; i += 3) {
      const j = (i + 3) % 9,
        y0 = v[i + 1],
        y1 = v[j + 1],
        d = y1 - y0
      if (y0 >= lo && y0 <= hi) (cut[n++] = v[i]), (cut[n++] = v[i + 2])
      if (!d) continue
      // (the two crossings in the order in which the edge meets them)
      for (const h of d > 0 ? [lo, hi] : [hi, lo]) {
        const t = (h - y0) / d
        if (t > 0 && t < 1) (cut[n++] = v[i] + (v[j] - v[i]) * t), (cut[n++] = v[i + 2] + (v[j + 2] - v[i + 2]) * t)
      }
    }
    return n / 2
  }
  // the deepest one so far: how deep, and which way is out
  const hit = { deep: 0, nx: 0, nz: 0, by: null }
  const deeper = (deep, nx, nz, by) => {
    if (deep > hit.deep) (hit.deep = deep), (hit.nx = nx), (hit.nz = nz), (hit.by = by)
  }
  function meet(q, x, z, lo, hi, r) {
    if (q.lo >= hi || (q.hi <= lo && !q.holy)) return
    if (q.k === TRI) {
      const n = slice(q.v, q.holy ? -9 : lo, hi)
      if (!n) return
      let near = Infinity,
        px = 0,
        pz = 0,
        side = 0,
        inside = n > 2
      for (let i = 0; i < n; i++) {
        const ax = cut[i * 2],
          az = cut[i * 2 + 1],
          j = ((i + 1) % n) * 2,
          ex = cut[j] - ax,
          ez = cut[j + 1] - az,
          l = ex * ex + ez * ez,
          t = l > 1e-14 ? clamp(((x - ax) * ex + (z - az) * ez) / l, 0, 1) : 0,
          X = ax + ex * t,
          Z = az + ez * t,
          d = (x - X) * (x - X) + (z - Z) * (z - Z)
        if (d < near) (near = d), (px = X), (pz = Z)
        // (inside it: on the same side of all its edges)
        const w = ex * (z - az) - ez * (x - ax)
        if (Math.abs(w) < 1e-9) inside = false
        else if (!side) side = Math.sign(w)
        else if (Math.sign(w) !== side) inside = false
      }
      near = Math.sqrt(near)
      if (!inside && near >= r) return
      if (near < 1e-6) {
        const l = hypot(q.nx, q.nz)
        return l > 0.05 ? deeper(r, q.nx / l, q.nz / l, q) : undefined
      }
      const k = inside ? -1 : 1
      return deeper(inside ? r + near : r - near, ((x - px) / near) * k, ((z - pz) / near) * k, q)
    }
    const dx = x - q.x,
      dz = z - q.z
    if (q.k === ROUND) {
      const d = hypot(dx, dz)
      if (d < q.r + r) d > 1e-7 ? deeper(q.r + r - d, dx / d, dz / d, q) : deeper(q.r + r, 1, 0, q)
      return
    }
    const u = dx * q.c - dz * q.s,
      w = dx * q.s + dz * q.c,
      du = Math.abs(u) - q.hu,
      dw = Math.abs(w) - q.hw
    if (du >= r || dw >= r) return
    if (q.fall && !q.holy && q.hi - (q.fall * clamp(w + q.hw, 0, 2 * q.hw)) / (2 * q.hw) <= lo) return
    let a = 0,
      b = 0,
      deep = 0
    if (du <= 0 && dw <= 0) du > dw ? ((a = Math.sign(u) || 1), (deep = r - du)) : ((b = Math.sign(w) || 1), (deep = r - dw))
    else {
      const p = max(du, 0),
        s = max(dw, 0),
        d = hypot(p, s)
      if (d >= r) return
      a = (Math.sign(u) * p) / d
      b = (Math.sign(w) * s) / d
      deep = r - d
    }
    deeper(deep, a * q.c + b * q.s, b * q.c - a * q.s, q)
  }
  function meetHome(fp, x, z, lo, hi, r) {
    const holy = isHoly(fp)
    if (fp.top <= lo && !holy) return
    if (x < fp.x0 - r || x > fp.x1 + r || z < fp.z0 - r || z > fp.z1 + r) return
    const { pts } = fp
    let near = Infinity,
      px = 0,
      pz = 0,
      ex = 0,
      ez = 0
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const ax = pts[j][0],
        az = pts[j][1],
        ux = pts[i][0] - ax,
        uz = pts[i][1] - az,
        l = ux * ux + uz * uz,
        t = l > 1e-14 ? clamp(((x - ax) * ux + (z - az) * uz) / l, 0, 1) : 0,
        X = ax + ux * t,
        Z = az + uz * t,
        d = (x - X) * (x - X) + (z - Z) * (z - Z)
      if (d < near) (near = d), (px = X), (pz = Z), (ex = ux), (ez = uz)
    }
    near = Math.sqrt(near)
    const inside = insideOf(fp, x, z)
    if (!inside && near >= r) return
    if (near < 1e-7) {
      // (on the very line of the wall)
      const l = hypot(ex, ez) || 1,
        k = insideOf(fp, x + (ez / l) * 1e-4, z - (ex / l) * 1e-4) ? -1 : 1
      return deeper(r, (ez / l) * k, (-ex / l) * k, fp)
    }
    const k = inside ? -1 : 1
    deeper(inside ? r + near : r - near, ((x - px) / near) * k, ((z - pz) / near) * k, fp)
  }
  // what somebody r wide, from lo to hi, stands in at a place: false, or true with `hit` saying how deep and which way out
  function stuck(x, z, lo, hi, r) {
    hit.deep = 1e-6
    hit.by = null
    for (const q of at(x, z)) if (!bare || !q.yard) meet(q, x, z, lo, hi, r)
    homes(x, z, (fp) => meetHome(fp, x, z, lo, hi, r))
    return !!hit.by
  }
  // the nearest place to (x, z) where they fit, in `out`; false: there is no room
  const out = { x: 0, z: 0, nx: 0, nz: 0, by: null }
  function fit(x, z, lo, hi, r) {
    out.by = null
    for (let i = 0; i < 6; i++) {
      out.x = x
      out.z = z
      if (!stuck(x, z, lo, hi, r)) return true
      // (between two walls the last little bit does not matter)
      if (i > 3 && hit.deep < 0.0008) return true
      x += hit.nx * hit.deep * 1.001
      z += hit.nz * hit.deep * 1.001
      out.nx = hit.nx
      out.nz = hit.nz
      out.by = hit.by
    }
    return false
  }
  // does something large hide the view at a point? (what is thin or hangs out over a pavement does not count: the camera
  // simply leaves that out of its picture)
  function hides(x, y, z) {
    for (const q of at(x, z)) {
      if (q.lo > y || q.hi < y || (q.k === BOX && (q.fall || min(q.hu, q.hw) < 0.02)) || (q.k === ROUND && q.r < 0.02)) continue
      if (q.k !== TRI) {
        if (topOf(q, x, z) !== null) return true
      } else {
        // (a surface: near enough to one is behind it)
        const h = over(q, x, z)
        if (h !== null ? Math.abs(h - y) < 0.004 : Math.abs((x - q.v[0]) * q.nx + (y - q.v[1]) * q.ny + (z - q.v[2]) * q.nz) < 0.004 && inTri(q, x, y, z)) return true
      }
    }
    // (under the tiles of a house, or in its eaves)
    let under = false
    homes(x, z, (fp) => {
      if (under || !fp.pts.tiles || y < fp.top - 0.012 || y > fp.top + 0.3) return
      for (const q of tilesOf(fp)) {
        const h = over(q, x, z)
        if (h !== null && y < h + 0.004 && (y > h - 0.006 || insideOf(fp, x, z))) return void (under = true)
      }
    })
    return under
  }
  // is a point that lies in the plane of an upright triangle within its corners?
  function inTri({ v, nx, ny, nz }, x, y, z) {
    for (let i = 0; i < 9; i += 3) {
      const j = (i + 3) % 9,
        ax = v[j] - v[i],
        ay = v[j + 1] - v[i + 1],
        az = v[j + 2] - v[i + 2],
        px = x - v[i],
        py = y - v[i + 1],
        pz = z - v[i + 2]
      if ((ay * pz - az * py) * nx + (az * px - ax * pz) * ny + (ax * py - ay * px) * nz < 0) return false
    }
    return true
  }
  return {
    clear() {
      cells.clear()
      due.clear()
      works.length = count = 0
    },
    ahead,
    box, round, thing, floor, ceiling, stuck, fit, hides, any, tread, bars, out, hit, at, insideOf, isHoly,
    without(ask) {
      bare = true
      const answer = ask()
      bare = false
      return answer
    },
    get count() {
      return count
    },
  }
})()
// the floor under a point for somebody whose feet are at height y: the ground or the street, a bridge, or the highest thing
// there that they stand on or that one step takes them onto
function floorFor(x, z, y, step = 0.012) {
  const d = deckAt(x, z),
    base = d && y > d.y - STEP_UP ? d.y : floorAt(x, z, undefined, y),
    top = solids.floor(x, z, y + step)
  return top > base ? top : base
}
