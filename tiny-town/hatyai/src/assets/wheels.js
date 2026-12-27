// ---- what is built, for everything that rolls ----
// On the streets and on the hills a vehicle lies as the ground lies (drive.js, bodies.js). Where something solid stands
// there (a terrace, a flight of steps, a ramp, a kerb: solids.js), every wheel finds a floor of its own. It rolls up
// whatever is low enough for it and down again on the other side; beyond an edge it falls as things fall, tips over it with
// its belly on the edge, and lands on its springs. Whatever is higher than a wheel gets up on is a wall to the bodywork.
const ROLL_UP = 0.0125, // so high a wheel climbs by itself (35 cm)
  BONNET = 0.038, // and so high up something has to begin to be out of the way of the bodywork
  shapes_ = new Map()
// where a kind of vehicle can touch something: the points it stands on [along, to the right, how high above the road], the
// wheels first and then its bottom between them; and the circles that make up its outline [along, to the right, radius]
function shapeOf(kind) {
  let s = shapes_.get(kind)
  if (s) return s
  const { long, wide } = kind,
    a = kind.axles / 2,
    t = kind.name === 'bike' ? 0 : wide * 0.82,
    wheels = t ? [[a, t], [a, -t], [-a, t], [-a, -t]] : [[a, 0], [-a, 0]],
    n = max(2, Math.ceil((2 * (long - wide)) / (wide * 1.25)) + 1),
    rounds = Array.from({ length: n }, (_, i) => [mix(wide - long, long - wide, i / (n - 1)), 0, wide])
  if (t) for (const u of [-1, 1]) for (const w of [-1, 1]) rounds.push([u * (long - wide * 0.4), w * wide * 0.6, wide * 0.4])
  s = {
    rounds,
    wheels: wheels.length,
    points: [...wheels.map((p) => [...p, 0]), [0, 0, 0.005], [a * 0.5, 0, 0.005], [-a * 0.5, 0, 0.005]],
    // (how hard it is to tip and to roll over, for its weight)
    pitch: long * long * 0.35,
    roll: wide * wide * 0.6,
    far: long + 0.03,
    F: new Float64Array(wheels.length + 3),
    R: new Float64Array(wheels.length + 3),
  }
  shapes_.set(kind, s)
  return s
}
// How a vehicle stands or flies above what is built: b.sus = { y: its height (where the wheels touch the road below its
// middle), v: how fast it goes up, p, q: how far the nose is up and how fast it goes there, r, s: the same for the left
// side, on: how many wheels touch something, built: whether that is more than the bare ground, hit: how hard it landed }.
// Without anything built about it there is none, and it lies as the ground lies. Returns whether there is one
function rides(b, dt) {
  const { kind } = b.unit
  if (aloft(b)) return !!(b.sus = null)
  const shape = shapeOf(kind),
    { points, wheels, F, R } = shape,
    c = cos(b.h),
    n = sin(b.h)
  let s = b.sus
  if (!s) {
    if (!solids.any(b.x, b.z, shape.far)) return false
    let found = false
    for (let i = 0; i < wheels && !found; i++) {
      const x = b.x + c * points[i][0] + n * points[i][1],
        z = b.z - n * points[i][0] + c * points[i][1]
      if (solids.tread(x, z, b.g + ROLL_UP + 0.03) === -Infinity) continue
      const y = groundY(x, z, b.g)
      found = solids.tread(x, z, max(y, b.g) + ROLL_UP) > y + 0.0004
    }
    if (!found) return false
    // it begins as it lies there: on the ground, or on what it was left standing on
    const y = (u, w) => {
        const x = b.x + c * u + n * w,
          z = b.z - n * u + c * w,
          f = groundY(x, z, b.g),
          top = b.g > f + 0.004 ? solids.tread(x, z, b.g + ROLL_UP) : f
        return top > b.g - 0.05 ? max(f, top) : f
      },
      [a, t] = points[0],
      p = atan2(y(a, 0) - y(-a, 0), 2 * a),
      r = t ? atan2(y(0, -t) - y(0, t), 2 * t) : 0,
      sp = b.vx * c - b.vz * n
    s = b.sus = { y: b.g, v: sp * sin(p), p, q: 0, r, s: 0, y0: b.g, p0: p, r0: r, on: wheels, built: true, free: 0, hit: 0, f: null }
  }
  s.y0 = s.y
  s.p0 = s.p
  s.r0 = s.r
  s.v -= GRAVITY * dt
  s.y += s.v * dt
  s.p += s.q * dt
  s.r += s.s * dt
  // the floor under each of its points, and how fast that rises as it rolls on (not at the edge of a step: that lifts it
  // without throwing it into the air)
  const can = hypot(b.vx, b.vz) * dt * 0.9 + 2e-6,
    was = s.f
  s.f ||= new Float64Array(points.length)
  s.built = false
  for (let i = 0; i < points.length; i++) {
    const [u, w, up] = points[i],
      x = b.x + c * u + n * w,
      z = b.z - n * u + c * w,
      h = s.y + u * s.p - w * s.r,
      ground = groundY(x, z, max(h, b.g)),
      top = solids.tread(x, z, max(h, ground) + ROLL_UP)
    let f = ground
    if (top > ground + 0.0004) (f = top), (s.built ||= h - top < 0.02)
    R[i] = was && Math.abs(f - s.f[i]) < can ? (f - s.f[i]) / dt : 0
    s.f[i] = f
    F[i] = f - up
  }
  // the pushes from below, one after the other, a few times over
  let hard = 0
  for (let k = 0; k < 4; k++)
    for (let i = 0; i < points.length; i++) {
      const [u, w] = points[i],
        deep = F[i] - (s.y + u * s.p - w * s.r)
      if (deep < -1e-5) continue
      const share = 1 / (1 + (u * u) / shape.pitch + (w * w) / shape.roll),
        v = s.v + u * s.q - w * s.s - R[i]
      if (v < 0) {
        if (!k) hard = max(hard, -v)
        s.v -= v * share
        s.q -= (v * share * u) / shape.pitch
        s.s += (v * share * w) / shape.roll
      }
      if (deep > 0) {
        const d = min(deep, 0.003) * share
        s.y += d
        s.p += (d * u) / shape.pitch
        s.r -= (d * w) / shape.roll
      }
    }
  let on = 0,
    low = 0
  for (let i = 0; i < wheels; i++) {
    const [u, w] = points[i],
      gap = s.y + u * s.p - w * s.r - s.f[i]
    if (gap < 0.004) on++
    if (gap > low) low = gap
  }
  // (landing: the springs swallow the most of it)
  s.hit = s.on ? 0 : on ? hard : 0
  if (!on) s.fell = max(s.fell || 0, -s.v)
  else if (s.fell) (s.hit = max(s.hit, hard, s.fell * 0.8)), (s.fell = 0)
  s.on = on
  const calm = Math.exp(-(on ? 6 : 0.6) * dt)
  s.q *= calm
  s.s *= calm
  s.p = clamp(s.p, -1.1, 1.1)
  s.r = clamp(s.r, -0.8, 0.8)
  s.still = on > wheels / 2 && Math.abs(s.v) < 0.01 && Math.abs(s.q) < 0.1
  b.g = s.y
  // back on the bare ground with all its wheels: that is all there was to it
  s.free = s.built || low > 0.002 ? 0 : s.free + dt
  if (s.free > 0.2) return !!(b.sus = null)
  return true
}
// how high up something that rolls gets on the straight way from one point to another, f: the floor where it starts. (What
// lies there may be much higher in the end, as long as every bit of it is low enough)
function rollsTo(x0, z0, x1, z1, f) {
  const n = Math.ceil(hypot(x1 - x0, z1 - z0) / 0.009)
  for (let k = 1; k <= n; k++) f = max(f, solids.tread(x0 + ((x1 - x0) * k) / n, z0 + ((z1 - z0) * k) / n, f + ROLL_UP))
  return f
}
// what is built and stands in the way of the bodywork, as stakeHit() has it for poles: { nx, nz, depth, px, pz, of }
function wallHit(b) {
  const { rounds, far, points } = shapeOf(b.unit.kind),
    s = b.sus,
    axle = points[0][0]
  if (!solids.any(b.x, b.z, far)) return null
  const c = cos(b.h),
    n = sin(b.h),
    { hit } = solids
  let best = null
  for (const [u, w, r] of rounds) {
    const x = b.x + c * u + n * w,
      z = b.z - n * u + c * w
    if (!solids.any(x, z, r)) continue
    const y = s ? s.y + u * s.p - w * s.r : groundY(x, z, b.g)
    if (!solids.bars(x, z, y + ROLL_UP, y + BONNET, r)) continue
    // (steps and ramps: from where its wheels stand to there)
    const v = clamp(u, -axle, axle),
      x0 = b.x + c * v + n * w,
      z0 = b.z - n * v + c * w,
      f = rollsTo(x, z, x - hit.nx * r * 1.2, z - hit.nz * r * 1.2, rollsTo(x0, z0, x, z, s ? s.y + v * s.p - w * s.r : groundY(x0, z0, b.g)))
    if (f > y + 0.001 && !solids.bars(x, z, f + ROLL_UP, f + BONNET, r)) continue
    if (!best || hit.deep > best.depth) best = { nx: hit.nx, nz: hit.nz, depth: hit.deep, px: x - hit.nx * max(0, r - hit.deep), pz: z - hit.nz * max(0, r - hit.deep), of: hit.by }
  }
  return best
}
