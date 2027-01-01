// ---- what stands behind the houses ----
// In a street of shop houses half of all the people, cars and stalls around you are where you cannot see them: round the
// corner, in the next street, in the yards behind. They are left out of the picture. For every picture lines of sight go out
// from the camera over the ground, like the ribs of a fan; each ends at the first house that is higher than the camera.
// What lies well behind the ends of all the ribs that run past it cannot be seen, and neither can its shadow, unless it is
// so high that it looks over the roof.
// The houses are kept as a field of little squares round the camera, each as high as the lowest roof at its four corners,
// or 0 if not all four of them are built over. It is filled in tile by tile, before you get there; a tile that is not there
// yet hides nothing.
const sightline = (() => {
  const STEP = 0.04, // a little square: 1.7 m
    N = 512, // so many of them each way: what leaves the field on one side makes room for what comes in on the other
    TILE = 64,
    ROUND = N / TILE,
    FAR = 8.9, // how far a rib goes (the field is a little larger than twice that)
    RIBS = 320,
    OVER = 0.015, // so much higher than the camera a house has to be
    SPARE = 0.22, // so far behind a wall everything is still drawn: garages, arcades and halls are open
    roofs = new Float32Array(N * N),
    there = new Int32Array(ROUND * ROUND).fill(-1), // which tile of the town lies in each place of the field
    ends = new Float32Array(RIBS), // how far each rib gets, along the way the camera looks
    slopes = new Float32Array(RIBS), // and how steeply the roof stands above the camera there
    corners = new Float32Array((TILE + 1) * (TILE + 1)),
    cuts = [],
    eye = { x: NaN, y: 0, z: 0, ux: 0, uz: 0, dip: 0, wide: 0, open: false },
    view = new Float64Array(13), // the three ways the camera points: ahead, to the right, up; and how the picture opens
    due = []
  let turn = 0
  // one tile of the field, its first square at (I, J)
  function fill(I, J) {
    const x0 = I * STEP - W / 2,
      z0 = J * STEP - D / 2,
      long = TILE * STEP,
      id = ++turn
    corners.fill(0)
    for (let i = Math.floor(x0); i <= Math.floor(x0 + long); i++)
      for (let j = Math.floor(z0); j <= Math.floor(z0 + long); j++)
        for (const fp of cellsB.get(cellKey(i, j)) || []) {
          if (fp.tile === id) continue
          fp.tile = id
          // (not the pillars, gates and steps of the signs and monuments)
          if (fp.post || fp.pts.climb || !fp.top || fp.x1 < x0 || fp.x0 > x0 + long || fp.z1 < z0 || fp.z0 > z0 + long) continue
          // (the whole house, without the hole of an open garage)
          const pts = fp.plan || fp.pts
          for (let b = max(0, Math.ceil((fp.z0 - z0) / STEP)), last = min(TILE, Math.floor((fp.z1 - z0) / STEP)); b <= last; b++) {
            const z = z0 + b * STEP
            cuts.length = 0
            for (let p = 0, q = pts.length - 1; p < pts.length; q = p++) {
              const [xp, zp] = pts[p],
                [xq, zq] = pts[q]
              if (zp > z !== zq > z) cuts.push(((xq - xp) * (z - zp)) / (zq - zp) + xp)
            }
            cuts.sort((p, q) => p - q)
            for (let c = 0; c + 1 < cuts.length; c += 2)
              for (let a = max(0, Math.ceil((cuts[c] - x0) / STEP)), to = min(TILE, Math.floor((cuts[c + 1] - x0) / STEP)); a <= to; a++) {
                const o = b * (TILE + 1) + a
                if (corners[o] < fp.top) corners[o] = fp.top
              }
          }
        }
    for (let b = 0; b < TILE; b++) {
      let o = ((J + b) & (N - 1)) * N + (I & (N - 1)),
        c = b * (TILE + 1)
      for (let a = 0; a < TILE; a++, o++, c++) roofs[o] = min(corners[c], corners[c + 1], corners[c + TILE + 1], corners[c + TILE + 2])
    }
  }
  // what the field lacks round (x, z): all of it at once when you have just arrived, otherwise a tile or two in each picture
  function tend(x, z) {
    const at = (v, half) => Math.floor((v + half) / STEP / TILE),
      i0 = at(x - FAR, W / 2),
      i1 = at(x + FAR, W / 2),
      j0 = at(z - FAR, D / 2),
      j1 = at(z + FAR, D / 2)
    due.length = 0
    let fresh = 0
    for (let j = j0; j <= j1; j++)
      for (let i = i0; i <= i1; i++) {
        const k = (j & (ROUND - 1)) * ROUND + (i & (ROUND - 1)),
          id = (j + 64) * 1024 + i + 64
        if (there[k] === id) continue
        // (what lies there now belongs to another part of the town)
        if (there[k] !== -2 - id) {
          const o = (j & (ROUND - 1)) * TILE * N + (i & (ROUND - 1)) * TILE
          for (let b = 0; b < TILE; b++) roofs.fill(0, o + b * N, o + b * N + TILE)
          there[k] = -2 - id
          fresh++
        }
        due.push({ i, j, k, id, d: hypot((i + 0.5) * TILE * STEP - W / 2 - x, (j + 0.5) * TILE * STEP - D / 2 - z) })
      }
    if (!due.length) return
    due.sort((p, q) => p.d - q.d)
    for (const t of due.slice(0, fresh > ROUND * 2 ? 99 : 1)) {
      fill(t.i * TILE, t.j * TILE)
      there[t.k] = t.id
    }
  }
  // send the ribs out (once for each picture, whoever asks first)
  function look(cam) {
    const e = cam.matrixWorld.elements,
      l = hypot(e[8], e[10]),
      x = e[12],
      y = e[13],
      z = e[14],
      ux = -e[8] / (l || 1),
      uz = -e[10] / (l || 1),
      high = Math.tan((cam.fov * PI) / 360),
      wide = high * cam.aspect * 1.15
    if (x === eye.x && y === eye.y && z === eye.z && ux === eye.ux && uz === eye.uz && e[9] === eye.dip && wide === eye.wide) return
    Object.assign(eye, { x, y, z, ux, uz, wide, dip: e[9] })
    for (let i = 0; i < 3; i++) {
      view[i] = -e[8 + i]
      view[3 + i] = e[i]
      view[6 + i] = e[4 + i]
    }
    const s = high * cam.aspect * 1.03,
      t = high * 1.03
    view.set([s, Math.sqrt(1 + s * s), t, Math.sqrt(1 + t * t)], 9)
    tend(x, z)
    const X = (x + W / 2) / STEP,
      Z = (z + D / 2) / STEP,
      over = y + OVER
    // (from above, or from inside a house, everything is to be seen)
    eye.open = l > 0.5 && roofs[((Z & (N - 1)) * N) | (X & (N - 1))] < y
    if (!eye.open) return
    for (let k = 0; k < RIBS; k++) {
      const t = ((k * 2) / (RIBS - 1) - 1) * wide,
        by = 0.85 / Math.sqrt(1 + t * t), // (squares for each step)
        dx = (ux - t * uz) * by,
        dz = (uz + t * ux) * by,
        n = FAR / STEP / 0.85
      let u = X + dx * 3,
        w = Z + dz * 3,
        end = Infinity,
        slope = 0
      for (let i = 3; i < n; i++, u += dx, w += dz) {
        const h = roofs[((w & (N - 1)) * N) | (u & (N - 1))]
        if (h > over) {
          end = i * by * STEP
          slope = (h - y) / end
          break
        }
      }
      ends[k] = end
      slopes[k] = slope
    }
  }
  // Is a thing at (x, z) out of sight behind houses? r: how far it reaches to every side, tall: how high it is (its shadow is
  // no longer than that), y: the ground it stands on
  function hides(x, z, r, y, tall) {
    if (!eye.open) return false
    const dx = x - eye.x,
      dz = z - eye.z,
      a = dx * eye.ux + dz * eye.uz,
      reach = r + tall,
      front = a - reach
    if (front < 0.3) return false
    const side = (dz * eye.ux - dx * eye.uz) / a,
      half = reach / front,
      by = (RIBS - 1) / (2 * eye.wide),
      from = Math.floor((side - half + eye.wide) * by),
      to = Math.ceil((side + half + eye.wide) * by)
    if (from < 0 || to >= RIBS) return false
    const up = y + tall - eye.y,
      rise = up / (up > 0 ? front : a + reach),
      wall = front - SPARE
    for (let k = from; k <= to; k++) if (ends[k] > wall || slopes[k] < rise) return false
    return true
  }
  // does a ball of this size reach into the picture?
  function sees(x, y, z, r) {
    const dx = x - eye.x,
      dy = y - eye.y,
      dz = z - eye.z,
      a = dx * view[0] + dy * view[1] + dz * view[2]
    return a > -r && Math.abs(dx * view[3] + dy * view[4] + dz * view[5]) < a * view[9] + r * view[10] && Math.abs(dx * view[6] + dy * view[7] + dz * view[8]) < a * view[11] + r * view[12]
  }
  // (another town, or the same one put together anew)
  function forget() {
    there.fill(-1)
    eye.x = NaN
  }
  return { look, hides, sees, forget, eye, ends, roofs }
})()
