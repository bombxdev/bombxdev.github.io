// ---- falling: a body that nobody holds up any more ----
// Sixteen points with a weight each, held together by bones that keep their length and joints that bend only the way
// joints bend. Gravity, the ground, walls and vehicles do the rest, so no two falls are alike. The muscles are not quite
// asleep: the arms go out to break the fall, the head is kept up. (Metres of a person; x ahead, y up, z to the right of
// where they looked when they fell; the origin goes along on the ground below the hips)
const limp = (() => {
  const { N, bone, bodies, P, G, posture, put, grip, lay, keep, reach, lie, mul, turnBy, between2, facing } = folk,
    FROM = ['thighR', 'thighL', 'chest', 'armR', 'armL', 'head', 'foreR', 'foreL', 'handR', 'handL', 'shinR', 'shinL', 'footR', 'footL', 'toesR', 'toesL'],
    [HR, HL, WA, SR, SL, HD, ER, EL, RR, RL, KR, KL, AR, AL, TR, TL] = FROM.map((_, i) => i),
    n = FROM.length,
    KG = [9, 9, 12, 8, 8, 5, 2.2, 2.2, 1.6, 1.6, 6, 6, 3, 3, 0.9, 0.9],
    LIGHT = KG.map((k) => 1 / k),
    ALL = KG.reduce((a, b) => a + b),
    // how thick the body is there
    FAT = [0.1, 0.1, 0.1, 0.08, 0.08, 0.1, 0.045, 0.045, 0.035, 0.035, 0.058, 0.058, 0.055, 0.055, 0.022, 0.022],
    // bones, or as good as
    STICKS = [[HR, HL], [HR, WA], [HL, WA], [SR, SL], [SR, WA], [SL, WA], [HD, SR], [HD, SL], [SR, ER], [SL, EL], [ER, RR], [EL, RL], [HR, KR], [HL, KL], [KR, AR], [KL, AL], [AR, TR], [AL, TL]],
    // how near to each other and how far apart these may come
    LIMITS = [
      [HR, SR, 0.375, 0.462], [HL, SL, 0.375, 0.462], [HR, SL, 0.46, 0.57], [HL, SR, 0.46, 0.57], [HD, WA, 0.525, 0.6],
      [SR, RR, 0.17, 9], [SL, RL, 0.17, 9], [ER, WA, 0.21, 9], [EL, WA, 0.21, 9], [RR, WA, 0.17, 9], [RL, WA, 0.17, 9], [RR, HR, 0.12, 9], [RL, HL, 0.12, 9], [RR, RL, 0.09, 9], [ER, EL, 0.3, 9], [RR, HD, 0.15, 9], [RL, HD, 0.15, 9],
      [HR, AR, 0.27, 9], [HL, AL, 0.27, 9], [KR, KL, 0.14, 0.8], [AR, AL, 0.11, 9], [KR, AL, 0.1, 9], [KL, AR, 0.1, 9], [KR, WA, 0.27, 9], [KL, WA, 0.27, 9], [KR, TR, 0.42, 0.53], [KL, TL, 0.42, 0.53], [ER, KR, 0.1, 9], [EL, KL, 0.1, 9],
    ],
    CROWN = [0.02, 0.1, 0],
    V = new Float32Array(16)
  const sub = (o, X, a, b) => {
      for (let k = 0; k < 3; k++) V[o + k] = X[a * 3 + k] - X[b * 3 + k]
    },
    unit = (o) => {
      const l = hypot(V[o], V[o + 1], V[o + 2]) || 1
      V[o] /= l
      V[o + 1] /= l
      V[o + 2] /= l
      return l
    },
    cross = (o, a, b) => {
      const x = V[a + 1] * V[b + 2] - V[a + 2] * V[b + 1], y = V[a + 2] * V[b] - V[a] * V[b + 2], z = V[a] * V[b + 1] - V[a + 1] * V[b]
      V[o] = x
      V[o + 1] = y
      V[o + 2] = z
    }
  // the points of a posture
  function points(X, at, turns) {
    FROM.forEach((b, i) => {
      for (let k = 0; k < 3; k++) X[i * 3 + k] = at[bone[b] * 3 + k]
    })
    turnBy(V, 0, turns, bone.head * 4, ...CROWN)
    for (let k = 0; k < 3; k++) X[HD * 3 + k] += V[k]
  }
  // hips or chest: which way they look (ahead, up, to the right), out of three points, into V[0 … 8]
  function frame(X, r, l) {
    sub(6, X, r, l)
    unit(6)
    for (let k = 0; k < 3; k++) V[3 + k] = (X[WA * 3 + k] - (X[r * 3 + k] + X[l * 3 + k]) / 2) * (r === SR ? -1 : 1)
    cross(0, 3, 6)
    unit(0)
    cross(3, 6, 0)
  }
  const BODY = bodies.map((b, sex) => {
      const p = posture(), X = new Float32Array(n * 3)
      p.r[1] = b.hip
      lay(p, sex)
      points(X, P, G)
      const far = (i, j) => hypot(X[i * 3] - X[j * 3], X[i * 3 + 1] - X[j * 3 + 1], X[i * 3 + 2] - X[j * 3 + 2]), k = b.hip / bodies[0].hip,
        up = (r, l) => {
          // (how the line from hips to waist, or from there to the shoulders, leans in someone who stands straight)
          const d = [0, 1].map((k) => (X[WA * 3 + k] - (X[r * 3 + k] + X[l * 3 + k]) / 2) * (r === SR ? -1 : 1))
          return atan2(d[0], d[1])
        }
      const all = [...STICKS.map(([i, j]) => [i, j, far(i, j), far(i, j), 1]), ...LIMITS.map(([i, j, a, z]) => [i, j, a * k, z * k, 0.6])],
        shares = all.map(([i, j, a, z, w]) => [a, z, (LIGHT[i] / (LIGHT[i] + LIGHT[j])) * w, (LIGHT[j] / (LIGHT[i] + LIGHT[j])) * w])
      return { size: k, pairs: Uint8Array.from(all.flatMap(([i, j]) => [i * 3, j * 3])), reach: Float32Array.from(shares.flat()), fat: FAT.map((r) => r * k), lean: [up(HR, HL), up(SR, SL)], head: [X[HD * 3] - P[bone.neck * 3], X[HD * 3 + 1] - P[bone.neck * 3 + 1], 0] }
    }),
    // ---- what the muscles would like: falling backwards, falling on the face, lying: knees, ankles and toes as the hips
    // see them, elbows, hands and head as the chest does
    WISH = [
      [[0.75, 0.16, 1.05], [-0.55, 0.85, 0.55], 0.45],
      [[0.38, 0.12, 0.95], [1.3, 0.35, 0.85], -0.3],
      [[0.14, 0.16, 0.24], [0.2, 0.5, 0.5], 0],
      [[1.1, 0.12, 1.5], [1.2, 0.05, 1.7], 0.5],
    ].map(([[thigh, wide, knee], [arm, out, elbow], chin]) => {
      const p = posture(), X = new Float32Array(n * 3), to = new Float32Array(n * 3)
      p.r[1] = bodies[0].hip
      for (const s of ['R', 'L']) {
        put(p, 'thigh' + s, thigh, wide)
        put(p, 'shin' + s, -knee)
        put(p, 'foot' + s, -0.25)
        put(p, 'arm' + s, arm, out)
        put(p, 'fore' + s, elbow)
      }
      put(p, 'neck', -chin * 0.5)
      put(p, 'head', -chin * 0.5)
      lay(p, 0)
      points(X, P, G)
      for (const [list, r, l] of [[[KR, KL, AR, AL, TR, TL], HR, HL], [[ER, EL, RR, RL, HD], SR, SL]]) {
        frame(X, r, l)
        const f = V.slice(0, 9)
        for (const i of list) for (let k = 0; k < 3; k++) to[i * 3 + k] = [0, 1, 2].reduce((d, q) => d + (X[i * 3 + q] - X[WA * 3 + q]) * f[k * 3 + q], 0)
      }
      return to
    }),
    LIMBS = [[[KR, KL, AR, AL, TR, TL], HR, HL], [[ER, EL, RR, RL, HD], SR, SL]]

  // ---- somebody falls. v: how fast the whole body goes (metres a second, on the board), hit: { high, x, y, z }: a push in
  // metres a second at a height; wish: how they fall (see WISH)
  function fall(u, { v = [0, 0, 0], hit = null, wish = 0, tone = 1 } = {}) {
    const a = u.act, { sex } = u, h = a.at[3], c = cos(h), s = sin(h),
      L = { X: new Float32Array(n * 3), Y: new Float32Array(n * 3), F: new Float32Array(n), N: new Float32Array(n), sex, t: 0, clock: 0, down: null, still: 0, wish, tone, left: 0 },
      last = new Float32Array(n * 3),
      into = (x, y, z) => [x * c - z * s, y, x * s + z * c]
    lay(a.last, sex)
    points(last, P, G)
    lay(a.shown, sex)
    points(L.X, a.P, G)
    // (as they stand now, with their feet where they are)
    const go = into(...v), push = hit && into(hit.x, hit.y, hit.z), per = a.dt > 0 ? 1 / a.dt : 0
    lay(a.shown, sex)
    const now = new Float32Array(n * 3)
    points(now, P, G)
    for (let i = 0; i < n; i++) {
      const near = push ? Math.exp(-(((L.X[i * 3 + 1] - hit.high) / 0.24) ** 2)) : 0
      for (let k = 0; k < 3; k++) {
        const own = clamp((now[i * 3 + k] - last[i * 3 + k]) * per, -3.5, 3.5)
        // (Y: where it was a moment ago, one step of the reckoning)
        L.Y[i * 3 + k] = L.X[i * 3 + k] - (own * 0.7 + go[k] + (push ? push[k] * near : 0)) * STEP
      }
    }
    a.limp = L
    return L
  }
  const STEP = 1 / 120
  // world: { floor(x, z, y): how high the ground is there under something at height y, solid(x, z, y), hulls: vehicles close
  // by, top(hull, along, across) }
  // The place of the figure (u.o.position) goes along
  function step(u, dt, world) {
    const a = u.act, L = a.limp, B = BODY[L.sex], { X, Y, F, N: load } = L, { size } = B,
      o = u.o.position, h = a.at[3], m = a.at[4], c = cos(h), s = sin(h)
    L.t += dt
    L.left += dt
    const wx = (i) => o.x + m * (c * X[i * 3] + s * X[i * 3 + 2]), wz = (i) => o.z + m * (c * X[i * 3 + 2] - s * X[i * 3])
    for (let i = 0; i < n; i++) F[i] = (world.floor(wx(i), wz(i), o.y + m * X[i * 3 + 1]) - o.y) / m + B.fat[i]
    let fast = 0
    while (L.left >= STEP) {
      L.left -= STEP
      // on they go, and down
      const e = L.t < 0.5 ? 0.999 : 0.996
      let mx = 0, my = 0, mz = 0
      for (let i = 0; i < n; i++) {
        mx += (X[i * 3] - Y[i * 3]) * KG[i]
        my += (X[i * 3 + 1] - Y[i * 3 + 1]) * KG[i]
        mz += (X[i * 3 + 2] - Y[i * 3 + 2]) * KG[i]
      }
      mx /= ALL
      my /= ALL
      mz /= ALL
      const own = L.t < 0.35 ? 0.99 : 0.955 // (joints rub)
      fast = 0
      for (let i = 0; i < n; i++) {
        let dx = (mx + (X[i * 3] - Y[i * 3] - mx) * own) * e, dy = (my + (X[i * 3 + 1] - Y[i * 3 + 1] - my) * own) * e, dz = (mz + (X[i * 3 + 2] - Y[i * 3 + 2] - mz) * own) * e
        // (nothing makes a body faster than a car does)
        const d = hypot(dx, dy, dz)
        if (d > 0.13) (dx *= 0.13 / d), (dy *= 0.13 / d), (dz *= 0.13 / d)
        Y[i * 3] = X[i * 3]
        Y[i * 3 + 1] = X[i * 3 + 1]
        Y[i * 3 + 2] = X[i * 3 + 2]
        X[i * 3] += dx
        X[i * 3 + 1] += dy - 10.5 * STEP * STEP
        X[i * 3 + 2] += dz
        load[i] = 0
        if (KG[i] > 4) fast = max(fast, hypot(dx, dy, dz) / STEP)
      }
      // the muscles: they do what they can on the way down, and once he lies there next to nothing
      L.clock += STEP
      const k = L.down === null ? L.tone * 0.034 * min(1, 0.12 + L.clock * 5) : mix(L.tone * 0.03, 0.0011, min(1, (L.clock - L.down) * 5))
      {
        const to = WISH[L.down === null || L.clock < L.down + 0.12 ? L.wish : 2]
        let sx = 0, sy = 0, sz = 0
        for (const [list, r, l] of LIMBS) {
          frame(X, r, l)
          for (const i of list) {
            const j = i * 3, w = WA * 3, p = to[j] * size, q = to[j + 1] * size, d = to[j + 2] * size,
              dx = (X[w] + V[0] * p + V[3] * q + V[6] * d - X[j]) * k, dy = (X[w + 1] + V[1] * p + V[4] * q + V[7] * d - X[j + 1]) * k, dz = (X[w + 2] + V[2] * p + V[5] * q + V[8] * d - X[j + 2]) * k
            X[j] += dx
            X[j + 1] += dy
            X[j + 2] += dz
            sx += dx * KG[i]
            sy += dy * KG[i]
            sz += dz * KG[i]
          }
        }
        for (let i = 0; i < n; i++) {
          X[i * 3] -= sx / ALL
          X[i * 3 + 1] -= sy / ALL
          X[i * 3 + 2] -= sz / ALL
        }
      }
      for (let round = 0; round < 6; round++) {
        hold(X, B.pairs, B.reach)
        if (round % 2 === 0) {
          frame(X, HR, HL)
          bend(X, HR, KR, AR, 1)
          bend(X, HL, KL, AL, 1)
          hip(X, HR, KR)
          hip(X, HL, KL)
          frame(X, SR, SL)
          bend(X, SR, ER, RR, -1)
          bend(X, SL, EL, RL, -1)
        }
        for (let i = 0; i < n; i++)
          if (X[i * 3 + 1] < F[i]) {
            load[i] += F[i] - X[i * 3 + 1]
            X[i * 3 + 1] = F[i]
          }
      }
      if (world.hulls) for (const b of world.hulls) bumped(u, L, b, world, wx, wz)
      if (L.down === null && (load[HR] || load[HL] || load[SR] || load[SL] || load[WA] || load[HD] || load[ER] || load[EL] || (L.clock > 0.22 && (load[RR] || load[RL])) || L.clock > 1.1)) L.down = L.clock
      // (the hips are over the edge of a pier or a wall already: the rest slips after them)
      const hangs = L.down !== null && X[HR * 3 + 1] - F[HR] > 0.6 && X[HL * 3 + 1] - F[HL] > 0.6
      if (hangs) {
        let px = 0, pz = 0, k = 0
        for (let i = 0; i < n; i++) if (load[i]) (px += X[i * 3]), (pz += X[i * 3 + 2]), k++
        if (k) {
          px = (X[HR * 3] + X[HL * 3]) / 2 - px / k
          pz = (X[HR * 3 + 2] + X[HL * 3 + 2]) / 2 - pz / k
          const l = (4 * STEP * STEP) / (hypot(px, pz) || 1)
          for (let i = 0; i < n; i++) (X[i * 3] += px * l), (X[i * 3 + 2] += pz * l)
        }
      }
      // the ground holds what lies on it
      for (let i = 0; i < n; i++) {
        if (!load[i]) continue
        const dx = X[i * 3] - Y[i * 3], dz = X[i * 3 + 2] - Y[i * 3 + 2], d = hypot(dx, dz), most = load[i] * (hangs ? 0.04 : i === HD || i > KL ? 0.75 : 0.55)
        const w = d <= most ? 1 : most / d
        X[i * 3] -= dx * w
        X[i * 3 + 2] -= dz * w
        // (it does not bounce)
        Y[i * 3 + 1] = max(Y[i * 3 + 1], X[i * 3 + 1] - 0.002)
      }
      // walls
      if (world.solid)
        for (const i of SOLIDS)
          if (world.solid(wx(i), wz(i), o.y + m * X[i * 3 + 1])) {
            const x = X[i * 3], z = X[i * 3 + 2]
            X[i * 3] = Y[i * 3]
            X[i * 3 + 2] = Y[i * 3 + 2]
            Y[i * 3] += (x - Y[i * 3]) * 0.2
            Y[i * 3 + 2] += (z - Y[i * 3 + 2]) * 0.2
          }
    }
    L.still = fast < 0.32 ? L.still + dt : 0
    // the origin comes along
    const x = (X[HR * 3] + X[HL * 3]) / 2, z = (X[HR * 3 + 2] + X[HL * 3 + 2]) / 2
    o.x += m * (c * x + s * z)
    o.z += m * (c * z - s * x)
    const y = world.floor(o.x, o.z, o.y + m * min(X[HR * 3 + 1], X[HL * 3 + 1])), up = (y - o.y) / m
    o.y = y
    for (const A of [X, Y])
      for (let i = 0; i < n; i++) {
        A[i * 3] -= x
        A[i * 3 + 1] -= up
        A[i * 3 + 2] -= z
      }
    return fast
  }
  const SOLIDS = [HR, SR, SL, HD, KR, KL]
  // every bone back to its length, every pair of points as far apart as they may be. pairs: a, b (where they are in X);
  // reach: how near, how far, how much of the correction each of the two takes
  function hold(X, pairs, reach) {
    for (let i = 0, o = 0; i < pairs.length; i += 2, o += 4) {
      const a = pairs[i], b = pairs[i + 1], x = X[b] - X[a], y = X[b + 1] - X[a + 1], z = X[b + 2] - X[a + 2],
        d2 = x * x + y * y + z * z, near = reach[o], far = reach[o + 1]
      if (d2 >= near * near && d2 <= far * far) continue
      const d = Math.sqrt(d2) || 1e-6, q = (d - (d < near ? near : far)) / d, p = q * reach[o + 2], r = q * reach[o + 3]
      X[a] += x * p
      X[a + 1] += y * p
      X[a + 2] += z * p
      X[b] -= x * r
      X[b + 1] -= y * r
      X[b + 2] -= z * r
    }
  }
  // knees bend forwards, elbows backwards: the middle joint stays on its side of the line between the two others
  function bend(X, i, j, k, way) {
    const a = i * 3, b = j * 3, e = k * 3
    V[9] = X[e] - X[a]
    V[10] = X[e + 1] - X[a + 1]
    V[11] = X[e + 2] - X[a + 2]
    if (unit(9) < 0.05) return
    cross(12, 6, 9)
    const side = hypot(V[12], V[13], V[14])
    if (side < 0.35) return
    unit(12)
    const d = ((X[b] - X[a]) * V[12] + (X[b + 1] - X[a + 1]) * V[13] + (X[b + 2] - X[a + 2]) * V[14]) * way
    if (d > 0.012) return
    const w = (0.012 - d) * way * 0.5
    for (let q = 0; q < 3; q++) {
      X[b + q] += V[12 + q] * w
      X[a + q] -= V[12 + q] * w * 0.35
      X[e + q] -= V[12 + q] * w * 0.5
    }
  }
  // no leg goes far back
  function hip(X, i, j) {
    const a = i * 3, b = j * 3, d = (X[b] - X[a]) * V[0] + (X[b + 1] - X[a + 1]) * V[1] + (X[b + 2] - X[a + 2]) * V[2]
    if (d > -0.1) return
    for (let q = 0; q < 3; q++) {
      X[b + q] += V[q] * (-0.1 - d) * 0.5
      X[a + q] -= V[q] * (-0.1 - d) * 0.2
    }
  }
  // against a vehicle, onto it, over it (what lies flat on the road it drives over)
  function bumped(u, L, b, world, wx, wz) {
    const { X, Y } = L, o = u.o.position, m = u.act.at[4], h = u.act.at[3], c = cos(h), s = sin(h), C = cos(b.h), S = sin(b.h),
      vx = (b.vx * c - b.vz * s) / m, vz = (b.vx * s + b.vz * c) / m,
      way = hypot(vx, vz) * STEP,
      most = way * 1.4 + 0.012
    for (let i = 0; i < n; i++) {
      const y = o.y + X[i * 3 + 1] * m, r = FAT[i] * m
      if (y - b.g < 0.3 * m && !b.rails) continue
      const dx = wx(i) - b.x, dz = wz(i) - b.z, p = dx * C - dz * S, q = dx * S + dz * C,
        ou = b.long + r - Math.abs(p), ow = b.wide + r - Math.abs(q)
      if (ou <= 0 || ow <= 0) continue
      const over = b.g + world.top(b, clamp(p, 0.001 - b.long, b.long - 0.001), clamp(q, 0.001 - b.wide, b.wide - 0.001)) + r - y
      if (over <= 0) continue
      let x = 0, up = 0, z = 0
      if (over < min(ou, ow) * 1.4 || over < 0.12 * m) up = min(over / m, 0.014 + way * 0.15)
      else {
        const e = min(ou, ow, most * m), nx = ou < ow ? C * Math.sign(p) : S * Math.sign(q), nz = ou < ow ? -S * Math.sign(p) : C * Math.sign(q)
        x = ((nx * c - nz * s) * e) / m
        z = ((nx * s + nz * c) * e) / m
      }
      X[i * 3] += x
      X[i * 3 + 1] += up
      X[i * 3 + 2] += z
      // (sheet metal takes them along)
      const k = up ? 0.12 : 0.5
      Y[i * 3] += (X[i * 3] - vx * STEP - Y[i * 3]) * k
      Y[i * 3 + 2] += (X[i * 3 + 2] - vz * STEP - Y[i * 3 + 2]) * k
      if (up) Y[i * 3 + 1] = max(Y[i * 3 + 1], X[i * 3 + 1] - 0.004 - way * 0.05)
      L.metal = L.t
    }
  }

  // ---- and back from the points to a posture
  const qa = new Float32Array(16)
  function basis(o, lean) {
    // (V holds a frame: the bone hangs down from it)
    facing(qa, o, -V[3], -V[4], -V[5], V[6], V[7], V[8])
    // it leans a little even when they stand straight
    qa.set([0, 0, sin(lean / 2), cos(lean / 2)], 12)
    mul(qa, o, qa, o, qa, 12)
  }
  const less = (o, a, ai, b, bi) => {
    // a turn as seen from another one
    const x = -a[ai], y = -a[ai + 1], z = -a[ai + 2], w = a[ai + 3]
    mul(o, 0, [x, y, z, w], 0, b, bi)
    return o
  }
  const T4 = new Float32Array(4)
  function read(L, out) {
    const { X, sex } = L, B = BODY[sex], q = out.q
    frame(X, HR, HL)
    basis(0, B.lean[0])
    frame(X, SR, SL)
    basis(4, B.lean[1])
    between2(qa, 8, qa, 0, qa, 4, 0.4)
    q.fill(0)
    for (let i = 3; i < N * 4; i += 4) q[i] = 1
    grip(out, 0.3)
    q.set(qa.subarray(0, 4), 0)
    q.set(less(T4, qa, 0, qa, 8), bone.spine * 4)
    q.set(less(T4, qa, 8, qa, 4), bone.chest * 4)
    for (let k = 0; k < 3; k++) out.r[k] = (X[HR * 3 + k] + X[HL * 3 + k]) / 2
    lay(out, sex)
    // the head: from where it hangs to where it is, half in the neck
    {
      const i = bone.neck * 3, [x0, y0] = B.head
      turnBy(V, 0, G, bone.neck * 4, x0, y0, 0)
      for (let k = 0; k < 3; k++) V[3 + k] = X[HD * 3 + k] - P[i + k]
      unit(0)
      unit(3)
      cross(6, 0, 3)
      const d = V[0] * V[3] + V[1] * V[4] + V[2] * V[5], l = hypot(V[6], V[7], V[8], 1 + d) || 1
      // (as the chest sees it)
      const g = [-G[bone.chest * 4], -G[bone.chest * 4 + 1], -G[bone.chest * 4 + 2], G[bone.chest * 4 + 3]]
      turnBy(V, 9, g, 0, V[6] / l, V[7] / l, V[8] / l)
      T4.set([V[9], V[10], V[11], (1 + d) / l])
      between2(T4, 0, [0, 0, 0, 1], 0, T4, 0, 0.5)
      q.set(T4, bone.neck * 4)
      q.set(T4, bone.head * 4)
      lay(out, sex)
    }
    for (const [s, i, j, k, t] of [['R', SR, ER, RR], ['L', SL, EL, RL]]) {
      const pole = [0, 1, 2].map((c) => X[j * 3 + c] - (X[i * 3 + c] + X[k * 3 + c]) / 2)
      turnBy(V, 0, G, bone.chest * 4, -0.03, -0.02, 0)
      reach('arm' + s, X[k * 3], X[k * 3 + 1], X[k * 3 + 2], pole.map((p, c) => p + V[c]))
    }
    for (const [s, i, j, k, t] of [['R', HR, KR, AR, TR], ['L', HL, KL, AL, TL]]) {
      const pole = [0, 1, 2].map((c) => X[j * 3 + c] - (X[i * 3 + c] + X[k * 3 + c]) / 2)
      turnBy(V, 0, G, 0, 0.03, 0, 0)
      reach('thigh' + s, X[k * 3], X[k * 3 + 1], X[k * 3 + 2], pole.map((p, c) => p + V[c]))
      // the foot: towards the toes, its sole square to that and to the axis of the ankle
      turnBy(V, 6, G, bone['shin' + s] * 4, 0, 0, 1)
      sub(0, X, t, k)
      unit(0)
      cross(3, 6, 0)
      unit(3)
      cross(6, 0, 3)
      const e = 0.472 // (how far down the toes are from the ankle, as an angle)
      lie('foot' + s, [0, 1, 2].map((c) => V[c] * sin(e) - V[3 + c] * cos(e)), [V[6], V[7], V[8]])
    }
    return keep(out)
  }
  acts.JOBS.limp = (a, j, sex, dt, out) => {
    read(a.limp, out)
    return 'limp'
  }
  // lying: on the back (1) or on the face (-1), and which way the head points
  function lies(L) {
    frame(L.X, SR, SL)
    return { up: V[1], head: atan2(-V[5], V[3]) }
  }
  // ---- and up again: over onto the hands if he lies on his back, on hands and knees, and up, as somebody really did it.
  // rise() turns the figure so that his head is ahead and says how long it takes; then the job wants t, counted by whoever
  // moves the person, and `rose` says how far his place goes along
  const PACE = 1.75
  function rise(u, pace = PACE) {
    const a = u.act, { up, head } = lies(a.limp)
    acts.rebase(a, head)
    u.o.rotation.y += head
    a.limp = null
    const roll = 0.5 * clamp((up + 1) / 2, 0, 1)
    a.job = { name: 'rise', t: 0, roll, pace, quick: roll > 0.2 ? 6.5 : 9 }
    return roll + acts.moveOf('rise').long / pace
  }
  acts.JOBS.rise = (a, j, sex, dt, out) => {
    const m = acts.moveOf('rise'), t = max(0, j.t - j.roll) * j.pace, f = min(t * m.c.fps, m.c.n - 1), k = (acts.soft(t / m.long) * bodies[sex].hip) / bodies[0].hip
    folk.sample(m.c, f, out, sex)
    out.r[0] -= m.x * k
    out.r[2] -= m.z * k
    // (over the shoulder)
    if (j.roll > 0.1) out.r[1] += 0.09 * sin(PI * clamp(j.t / (j.roll + 0.15), 0, 1))
    // (on his feet again, they stand)
    j.stands = t * m.c.fps > 47
    j.steps = false
    return 'rise'
  }
  const rose = (j, t0, t1, sex) => acts.went('rise', max(0, t0 - j.roll) * j.pace, max(0, t1 - j.roll) * j.pace, sex)
  return { fall, step, read, lies, rise, rose, BODY, WISH, STEP }
})()
