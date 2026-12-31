// ---- whoever sits: on a motorcycle, at the tiller or the paddle of a boat, on a bench in it ----
// The same people as in the street (figures.js). Their postures are worked out here from where the bars, the pegs, the
// seat, the tiller really are, so hands and feet are on them. A figure's own space is that of the vehicle: x ahead,
// y up from the ground, z to the right. Lengths below are in metres of the vehicle; K makes them the figure's own.
const riders = (() => {
  const { own, put, grip, lay, keep, reach, lie, sample, posture, mirror, bodies, bone, clips, P } = folk,
    { worn, rows } = figures,
    // how large they are against those on foot (the vehicles are a little larger than life)
    SIZE = [1.09, 1.05],
    K = SIZE.map((s) => LEN / (MAN * s)),
    SIDES = [['R', 1], ['L', -1]],
    turn2 = (x, y, a) => [x * cos(a) - y * sin(a), x * sin(a) + y * cos(a)],
    unit3 = (v) => {
      const l = hypot(...v) || 1
      return v.map((x) => x / l)
    },
    cross3 = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
    dot3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
    lerp3 = (a, b, f) => [mix(a[0], b[0], f), mix(a[1], b[1], f), mix(a[2], b[2], f)],
    soft = (f) => (f <= 0 ? 0 : f >= 1 ? 1 : f * f * (3 - 2 * f))
  // round the steering axis at `hub`, which leans back: the same turn as in the shader (models.js)
  function fork([x, y, z], a, hub) {
    ;[x, y] = turn2(x - (hub ? hub[0] : 0), y - (hub ? hub[1] : 0), -0.3168)
    ;[x, z] = turn2(x, z, -a)
    ;[x, y] = turn2(x, y, 0.3168)
    return [x + (hub ? hub[0] : 0), y + (hub ? hub[1] : 0), z]
  }
  // a hand closes round a rod: at: where (the figure's own metres), along: which way the rod runs on the side of the
  // thumb, over: which way the fingers go across it, pole: where the elbow points; slant: how far across the palm it lies
  function hold(s, at, along, over, pole, slant = 0) {
    const d = unit3(along), k = dot3(over, d),
      u0 = unit3([over[0] - d[0] * k, over[1] - d[1] * k, over[2] - d[2] * k]),
      h = cross3(u0, d),
      e = s === 'R' ? 0.026 : -0.026, // (the rod lies in the palm)
      u = slant ? u0.map((v, i) => v * cos(slant) + d[i] * sin(slant)) : u0
    const far = reach('arm' + s, at[0] - u[0] * 0.082 + h[0] * e, at[1] - u[1] * 0.082 + h[1] * e, at[2] - u[2] * 0.082 + h[2] * e, pole)
    lie('hand' + s, u, h)
    return far
  }

  // ---- astride a motorcycle. steer: how far the bars are turned (+ left); foot: the left one on the ground, 0 … 1;
  // lean: of the machine (+ right); low: how far down over the bars; back: arms straight, weight to the rear (for a
  // wheelie); yaw, nod: where they look
  const armLength = (sex) => {
      const { o } = bodies[sex], l = (b) => hypot(o[bone[b] * 3], o[bone[b] * 3 + 1], o[bone[b] * 3 + 2])
      return l('foreR') + l('handR')
    },
    trunk = { bend: 0.3 }
  const GRIP = [0.315, 1.03, 0.262], // the right grip, the bars straight
    BAR = [0.1, -0.04, -0.28], // and which way the bar runs from there, to the middle
    PEG = [0.055, 0.3, 0.19]
  function astride(sex, { steer = 0, foot = 0, lean = 0, low = 0, back = 0, yaw = 0, nod = 0, bump = 0 } = {}, p = posture()) {
    const k = K[sex],
      over = clamp(lean, -0.7, 0.7),
      grips = SIDES.map(([, e]) => fork([GRIP[0], GRIP[1], GRIP[2] * e], steer, STEER_HEAD).map((v) => v * k)),
      // (how far the arms are stretched: bent on the way, straight when the front wheel is pulled up)
      long = (bodies[sex].arm ||= armLength(sex)) * mix(mix(0.93, 0.8, low), 0.985, back)
    grip(p, 0.95)
    p.r.set([((sex ? -0.17 : -0.215) - 0.1 * back - 0.06 * low + 0.02 * foot) * k, 0.775 * k + 0.092 - 0.012 * foot + bump, (-0.045 * foot + 0.06 * over) * k])
    // the back bends as far as the arms need it to
    let bend = trunk.bend
    for (let i = 0; i < 4; i++) {
      put(p, 'pelvis', 0.1 - 0.12 * low - 0.06 * back, 0.04 * foot)
      put(p, 'spine', -bend * 0.55, -over * 0.16 - 0.03 * foot, steer * 0.2)
      put(p, 'chest', -bend * 0.45, -over * 0.16, steer * 0.3)
      put(p, 'neck', bend * 0.42 + nod * 0.4, -over * 0.22, -steer * 0.05 + yaw * 0.45)
      put(p, 'head', bend * 0.46 + nod * 0.6, -over * 0.2, -steer * 0.05 + yaw * 0.55)
      lay(p, sex)
      const off = SIDES.reduce((m, [s], j) => {
        const q = bone['arm' + s] * 3
        return m + hypot(grips[j][0] - 0.07 - P[q], grips[j][1] + 0.05 - P[q + 1], grips[j][2] - P[q + 2]) / 2
      }, -long)
      if (Math.abs(off) < 0.004) break
      bend = clamp(bend + off * 1.9, -0.1, 1.15)
    }
    trunk.bend = bend
    for (const [s, e] of SIDES) {
      const d = fork([BAR[0], BAR[1], BAR[2] * e], steer)
      hold(s, grips[e > 0 ? 0 : 1], d, [0.8, -0.6, 0], [-0.42, -0.62 + 0.2 * low, (0.72 + 0.2 * low) * e])
      const down = e < 0 ? foot : 0,
        // (the knee inside the bend comes out)
        out = max(0, over * e) * 1.5
      // from the peg to the ground, a little round the outside
      const a = [(PEG[0] - 0.045) * k, PEG[1] * k + 0.088, PEG[2] * k * e],
        b = [-0.02 * k, 0.125, -0.335 * k],
        [x, y, z] = lerp3(a, b, down)
      reach('thigh' + s, x, y, z - sin(PI * down) * 0.05, [0.85 - 0.25 * down, 0.55, (0.28 + out + 0.25 * down) * e])
      lie('foot' + s, [-0.42 * down, -1, 0], [0.12 * e * down, 0, 1])
    }
    return keep(p)
  }

  // ---- behind the one who rides: astride, hands at the waist in front or on the thighs; or, in a skirt, sideways
  const waist = [-0.16, 0.98, 0.155]
  function behind(sex, w, thighs) {
    const k = K[sex], p = posture()
    grip(p, 0.35)
    p.r.set([-0.56 * k, 0.835 * k + 0.092, 0])
    put(p, 'pelvis', 0.06)
    put(p, 'spine', -0.1 - 0.015 * w)
    put(p, 'chest', -0.1)
    put(p, 'neck', 0.08, 0, 0.1 + 0.05 * w)
    put(p, 'head', 0.08, 0, 0.12)
    lay(p, sex)
    for (const [s, e] of SIDES) {
      reach('thigh' + s, -0.36 * k, 0.36 * k + 0.08, 0.215 * k * e, [0.75, 0.45, 0.75 * e])
      lie('foot' + s, [0, -1, 0], [0.2 * e, 0, 1])
      if (thighs) reach('arm' + s, -0.27 * k, 0.93 * k + 0.05, 0.2 * k * e, [-0.5, -0.5, 0.7 * e])
      else {
        reach('arm' + s, (waist[0] - 0.1) * k, waist[1] * k, waist[2] * k * e, [-0.25, -0.75, 0.6 * e])
        lie('hand' + s, [0.94, -0.2, -0.28 * e], [0, 0.25, 0.97])
      }
    }
    return keep(p)
  }
  function sideways(sex, w) {
    const k = K[sex], p = posture()
    grip(p, 0.4)
    p.r.set([-0.56 * k, 0.835 * k + 0.092, -0.02 * k])
    // (looking to the left, legs down on that side)
    put(p, 'pelvis', 0.05, 0, PI * 0.47)
    put(p, 'spine', -0.1, 0, -0.16)
    put(p, 'chest', -0.08, 0, -0.24)
    put(p, 'neck', 0.05, 0, -0.42 + 0.06 * w)
    put(p, 'head', 0.06, 0, -0.38)
    lay(p, sex)
    // knees together, ankles together
    reach('thighL', -0.7 * k, 0.3 * k + 0.08, -0.36 * k, [-0.05, 0.4, -0.9])
    reach('thighR', -0.5 * k, 0.33 * k + 0.08, -0.37 * k, [0.05, 0.4, -0.9])
    for (const s of ['L', 'R']) lie('foot' + s, [0, -1, 0.12], [0.95, 0, 0.1])
    // the right hand holds on to whoever is in front, the left one lies in the lap
    reach('armR', (waist[0] - 0.13) * k, waist[1] * k, 0.13 * k, [-0.5, -0.8, 0.4])
    lie('handR', [0.95, -0.25, 0.1], [0, 0.2, 0.98])
    reach('armL', -0.55 * k, 0.9 * k + 0.06, -0.31 * k, [-0.8, -0.5, -0.4])
    return keep(p)
  }

  // ---- in a boat. On a low bench: the knees up, the arms round them, or a hand on the edge
  function low(sex, high, w, { arms = 0, feet = 0.4, d = 0.1 } = {}) {
    const p = posture()
    grip(p, 0.3)
    p.r.set([0, high, 0])
    put(p, 'pelvis', 0.24)
    put(p, 'spine', -0.32 - 0.02 * w)
    put(p, 'chest', -0.2)
    put(p, 'neck', 0.16, 0, 0.3 * w)
    put(p, 'head', 0.14, 0, 0.2 * w)
    lay(p, sex)
    for (const [s, e] of SIDES) {
      reach('thigh' + s, feet + (arms === 1 ? 0.02 * e : 0), 0.082, d * e, [0.55, 0.85, 0.16 * e])
      lie('foot' + s, [0, -1, 0], [0.12 * e, 0, 1])
    }
    const knee = (s) => [P[bone['shin' + s] * 3], P[bone['shin' + s] * 3 + 1], P[bone['shin' + s] * 3 + 2]]
    if (arms === 0) {
      // clasped in front of the shins
      const [a, b] = [knee('R'), knee('L')], x = (a[0] + b[0]) / 2 + 0.07, y = min(a[1], b[1]) - 0.09
      reach('armR', x, y, 0.055, [-0.2, -0.75, 0.8])
      lie('handR', [0.25, -0.1, -0.95], [0.95, 0, 0.25])
      reach('armL', x + 0.02, y + 0.015, -0.055, [-0.2, -0.75, -0.8])
      lie('handL', [0.25, -0.1, 0.95], [-0.95, 0, 0.25])
    } else {
      const a = knee('R'), b = knee('L')
      reach('armR', a[0] - 0.09, a[1] + 0.055, a[2] + 0.02, [-0.5, -0.6, 0.7])
      lie('handR', [0.85, -0.5, 0], [0.5, 0.85, 0.1])
      if (arms === 1) {
        reach('armL', b[0] - 0.09, b[1] + 0.055, b[2] - 0.02, [-0.5, -0.6, -0.7])
        lie('handL', [0.85, -0.5, 0], [-0.5, -0.85, 0.1])
      } else {
        reach('armL', -0.02, high - 0.05, -0.33, [-0.6, -0.2, -0.8])
        lie('handL', [0.35, -0.9, -0.2], [0, 0.2, -1])
      }
    }
    return keep(p)
  }

  // ---- at the tiller of a long-tail: on the edge of the stern deck, the right hand on the handle (a: as the tiller is
  // turned), the left one on the knee
  const HANDLE = [-1.86, 0.92, 0.27],
    STERN = [-2.23, 0.485, 0]
  function tiller(sex, a, p = posture(), yaw = 0) {
    const k = K[sex],
      [hx, hy, hz] = fork(HANDLE, a, TILLER),
      [dx, dy, dz] = fork([-0.94, 0.06, -0.17], a)
    grip(p, 0.95, 0.3)
    p.r.set([STERN[0] * k, STERN[1] * k + 0.092, STERN[2] * k])
    put(p, 'pelvis', 0.16, 0, 0.1)
    put(p, 'spine', -0.24, 0, 0.02 - a * 0.1)
    put(p, 'chest', -0.16, 0, 0.12 - a * 0.14)
    put(p, 'neck', 0.12, 0, -0.1 + yaw * 0.45)
    put(p, 'head', 0.12, 0, -0.1 + yaw * 0.55)
    lay(p, sex)
    for (const [s, e] of SIDES) {
      reach('thigh' + s, (STERN[0] + (e > 0 ? 0.46 : 0.56)) * k, 0.3 * k + 0.082, (e > 0 ? -0.02 : -0.24) * k, [0.6, 0.8, 0.12 * e])
      lie('foot' + s, [0, -1, 0], [0.1 * e, 0, 1])
    }
    hold('R', [hx * k, hy * k, hz * k], [-dx, -dy, -dz], [0.1, -0.75, -0.66], [-0.35, -0.85, 0.4])
    const i = bone.shinL * 3
    reach('armL', P[i] - 0.1, P[i + 1] + 0.055, P[i + 2], [-0.5, -0.6, -0.7])
    lie('handL', [0.85, -0.5, 0], [-0.5, -0.85, 0.1])
    return keep(p)
  }

  // ---- with a paddle, from the stern of a small boat. One stroke on the right, f: 0 the blade goes in ahead … 0.45 it
  // comes out behind … 1 it is ahead again. T: the end of the shaft, B: the way the blade lies from there
  const SHAFT = 1.32, // from the upper hand to the middle of the blade
    LOWER = 0.6, // and to the lower hand
    ROW = [
      [0, [-1.12, 1.17, 0.12], [-0.5, 0.06, 0.6]], [0.09, [-1.09, 1.12, 0.15], [-0.62, -0.1, 0.58]], [0.27, [-1.0, 1.03, 0.19], [-1.08, -0.2, 0.57]],
      [0.43, [-0.95, 0.94, 0.2], [-1.54, -0.08, 0.59]], [0.53, [-0.98, 0.94, 0.17], [-1.7, 0.16, 0.74]], [0.75, [-1.07, 1.04, 0.11], [-1.2, 0.2, 0.9]],
    ],
    AFT = [-1.45, 0.39, 0],
    NEAR = [0, 0.09] // (her arms are shorter)
  // where the paddle is: [upper hand], [which way the shaft runs from there], in metres of the vehicle; side: 1 right, -1 left
  // (and what lies between: over the knees to the other side)
  const way = (f, side) => {
    const n = ROW.length
    let i = 0
    while (i < n - 1 && f >= ROW[i + 1][0]) i++
    const at = (k) => ROW[((k % n) + n) % n],
      when = (k) => at(k)[0] + Math.floor(k / n),
      t = clamp((f - when(i)) / (when(i + 1) - when(i)), 0, 1),
      run = (q, c) => {
        const [a, b, d, e] = [at(i - 1)[q][c], at(i)[q][c], at(i + 1)[q][c], at(i + 2)[q][c]], t2 = t * t, t3 = t2 * t, h = when(i + 1) - when(i)
        return (2 * t3 - 3 * t2 + 1) * b + (3 * t2 - 2 * t3) * d + ((t3 - 2 * t2 + t) * h * (d - a)) / (when(i + 1) - when(i - 1)) + ((t3 - t2) * h * (e - b)) / (when(i + 2) - when(i))
      },
      T = [run(1, 0), run(1, 1), run(1, 2) * side],
      B = [run(2, 0), run(2, 1), run(2, 2) * side]
    return [T, unit3([B[0] - T[0], B[1] - T[1], B[2] - T[2]])]
  }
  function row(sex, f, p = posture()) {
    const k = K[sex],
      [T3, D] = way(f, 1),
      w = f * 2 * PI,
      pull = soft(clamp(f / 0.45, 0, 1)) * (1 - soft(clamp((f - 0.5) / 0.45, 0, 1))) // 0 stretched ahead … 1 upright
    grip(p, 0.95)
    p.r.set([(AFT[0] + NEAR[sex]) * k, AFT[1] * k + 0.092, 0])
    // (the back does the work: ahead for the catch, and turning with it)
    put(p, 'pelvis', 0.2, 0, 0.04)
    put(p, 'spine', mix(-0.42, -0.2, pull), 0.05, mix(0.2, -0.14, pull))
    put(p, 'chest', mix(-0.26, -0.12, pull), 0.05, mix(0.24, -0.16, pull))
    put(p, 'neck', mix(0.3, 0.12, pull), 0, mix(-0.2, 0.12, pull))
    put(p, 'head', mix(0.26, 0.1, pull), 0, mix(-0.16, 0.12, pull))
    lay(p, sex)
    for (const [s, e] of SIDES) {
      reach('thigh' + s, (AFT[0] + (e > 0 ? 0.5 : 0.56)) * k, 0.2 * k + 0.082, 0.13 * k * e, [0.5, 0.85, 0.2 * e])
      lie('foot' + s, [0, -1, 0], [0.12 * e, 0, 1])
    }
    const up = [-D[0], -D[1], -D[2]]
    // the left hand at the top, thumb up; the right one far down on it
    hold('L', [(T3[0] + D[0] * 0.05) * k, (T3[1] + D[1] * 0.05) * k, (T3[2] + D[2] * 0.05) * k], up, [0.5, 0.1, 0.86], [-0.3, -0.7 + 0.1 * sin(w), -0.7])
    hold('R', [(T3[0] + D[0] * LOWER) * k, (T3[1] + D[1] * LOWER) * k, (T3[2] + D[2] * LOWER) * k], up, [0.55, 0.05, -0.83], [-0.5, -0.45, 0.75])
    return keep(p)
  }

  // ---- all of these once, for everybody ----
  const STEERS = [-0.6, -0.3, 0, 0.3, 0.6],
    FEET = [0, 0.5, 1],
    LEANS = [-0.7, -0.45, -0.22, 0, 0.22, 0.45, 0.7],
    TILLS = 7,
    ANGLES = 9,
    TILL = 0.9, // (from one side to the other)
    ROWS = 28
  const copy = (p, q) => (p.q.set(q.q), p.r.set(q.r))
  const both = (name, n, draw, o) => {
    own(name, n, 0, (p, f) => copy(p, draw(f, 0)), { ...o, pair: name + 'F' })
    own(name + 'F', n, 1, (p, f) => copy(p, draw(f, 1)), o)
    figures.EVERYBODY.push(name)
  }
  const wave = (f) => sin(f * 2 * PI) + 0.35 * sin(f * 6 * PI)
  let ready = false
  function prepare() {
    if (ready) return
    ready = true
    const n = STEERS.length * FEET.length
    both('ride', n + LEANS.length, (f, sex) => {
      const i = Math.round(f * (n + LEANS.length - 1))
      if (i < n) return astride(sex, { steer: STEERS[i % STEERS.length], foot: FEET[Math.floor(i / STEERS.length)] })
      const lean = LEANS[i - n]
      return astride(sex, { lean, steer: -0.45 * lean, low: 0.5 * Math.abs(lean) })
    })
    both('pillion', 8, (f, sex) => behind(sex, wave(f), false), { loop: true, fps: 1.6 })
    both('pillion2', 8, (f, sex) => behind(sex, wave(f), true), { loop: true, fps: 1.6 })
    both('aside', 8, (f, sex) => sideways(sex, wave(f)), { loop: true, fps: 1.6 })
    both('tiller', TILLS, (f, sex) => tiller(sex, (f - 0.5) * TILL))
    both('bench', 16, (f, sex) => low(sex, 0.26, wave(f)), { loop: true, fps: 2 })
    both('bench2', 16, (f, sex) => low(sex, 0.26, wave(f), { arms: 2, feet: 0.44, d: 0.13 }), { loop: true, fps: 2 })
    both('row', ROWS, (f, sex) => row(sex, f), { loop: true, fps: 28 })
    // the people who fish: the pole held low … high (wild.js)
    both('angler', ANGLES, (f, sex) => angle(sex, 'one', 0.25 + 0.8 * f, 0, posture()))
    mirror('row').pair = 'rowF<'
    mirror('rowF')
    figures.EVERYBODY.push('row<')
  }

  // ---- who is aboard: drawn by lot once, and then it is always the same people ----
  const HELMETS = [0xf1f1ee, 0xf1f1ee, 0x17191c, 0x17191c, 0x24272c, 0xb3261e, 0x1f3f77, 0xd86a92, 0xe0a52a, 0x55595e, 0x8fb8c9],
    somebody = (paint, trim, wear, seed, as) => ({ paint: new T.Color(paint), trim, wear, seed, as, look: undefined, sex: 0, tall: 1 })
  function aboard(u) {
    const { kind: k } = u,
      sig = u.paint.r * 7.3 + u.paint.g * 131.7 + u.paint.b * 1777.1 + u.trim * 0.013 + (u.wear || 0) * 0.137 + (u.solo ? 1 : 0)
    if (u.crew && u.crew.sig === sig) return u.crew.all
    const id = (u.crewNo ??= Math.floor(Math.random() * 1e6)),
      d = (n) => dice(id, n, 91),
      of = (list, n) => list[Math.floor(d(n) * list.length * 0.99999)],
      all = []
    u.crew = { sig, all }
    const one = (n, woman, shirt, o = {}) => {
      const scarf = woman && !o.cone && d(n + 1) < 0.24,
        who = somebody(shirt, of(scarf ? SCARVES : TROUSERS, n + 2), woman ? (scarf ? WEAR.scarf : WEAR.hair) | (o.skirt ? WEAR.skirt : 0) : 0, (id * 7 + n * 131) % 1000003, { sex: woman ? 1 : 0, tall: 1, more: o.on || 0 })
      if (!scarf && o.accent !== undefined) who.as.accent = o.accent
      cast.look(who)
      return who
    }
    const helmet = (n) => (d(n) < 0.8 ? { on: worn('helmet'), accent: of(HELMETS, n + 1) } : {}),
      // (another player, as they look: online.js)
      pal = u.pal?.(),
      hat = (n) => (d(n) < 0.72 ? { on: worn('cone'), cone: true } : d(n) < 0.9 ? { on: worn('cap'), accent: of(HELMETS, n + 1) } : {})
    if (k.thin) {
      const at = [0, 0, k.name === 'saleng' ? SALENG_SIDE : 0]
      all.push({ own: true, post: 'ride', at, turn: 0, who: pal || one(10, d(1) < (at[2] ? 0.2 : 0.42), at[2] ? of(SHIRTS, 9) : u.trim, helmet(2)) })
      if (!at[2] && !u.solo && d(4) < 0.3) {
        const woman = d(5) < 0.66, skirt = woman && d(6) < 0.45
        all.push({ post: skirt ? 'aside' : d(7) < 0.62 ? 'pillion' : 'pillion2', at, turn: 0, who: one(30, woman, of(SHIRTS, 8), { ...helmet(20), skirt }) })
      }
    } else if (k.paddle) {
      all.push({ own: true, post: u.vendor ? 'bench2' : 'row', at: u.vendor ? [AFT[0], AFT[1] - 0.156, 0] : [0, 0, 0], turn: 0, who: pal || one(10, d(1) < 0.62, of(SHIRTS, 9), hat(2)) })
      if (u.wear & ABOARD.people) all.push({ post: 'bench', at: [1.4, 0.224, 0], turn: 1, who: one(30, d(5) < 0.55, of(SHIRTS, 8), hat(20)) })
    } else {
      all.push({ own: true, post: 'tiller', at: [0, 0, 0], turn: 0, who: pal || one(10, d(1) < 0.08, u.trim, hat(2)) })
      if (u.wear & ABOARD.people)
        for (const [i, p] of [[0.42, 0.299, -0.24], [0.42, 0.299, 0.24], [-0.48, 0.299, 0.02]].entries()) all.push({ post: d(60 + i) < 0.5 ? 'bench' : 'bench2', at: p, turn: 0, who: one(70 + i * 20, d(63 + i) < 0.55, of(SHIRTS, 66 + i), {}) })
    }
    return all
  }

  // whoever gets off (or is thrown off) and goes on as somebody on foot is the same person. seat: 0 whoever drives it, 1 ...
  // the others. False: nobody sits there
  function becomes(p, u, seat = 0) {
    const all = aboard(u), c = seat ? all.filter((q) => !q.own)[seat - 1] : all.find((q) => q.own)
    if (!c) return false
    p.paint.copy(c.who.paint)
    p.trim = c.who.trim
    p.wear = c.who.wear
    p.seed = c.who.seed
    p.as = c.who.as
    p.sig = null
    return true
  }

  // ---- drawing them, this frame ----
  const FAR = 6, // (beyond it the plain model has somebody made of three boxes)
    paddles = { p: null, n: 0 },
    turned = new T.Quaternion(),
    about = new T.Quaternion(0, 1, 0, 0),
    spot_ = new T.Vector3(),
    line = [0, 0, 0]
  let now = 0,
    fine = 1
  function begin(time, tall) {
    now = time
    fine = clamp(tall / 1080, 0.42, 1.25)
    if (paddles.p) paddles.p.n = 0
  }
  // how a vehicle stands, with its lean and its pitch as the shader does them; `at`: a place in it, in its own metres
  function stand(u, at, q, out) {
    const { o } = u, sl = sin(u.lean / 2), cl = cos(u.lean / 2), sp = sin(u.pitch / 2), cp = cos(u.pitch / 2),
      { x, y, z, w } = o.quaternion, bx = sl * cp, by = -sl * sp, bz = cl * sp, bw = cl * cp
    q.set(w * bx + x * bw + y * bz - z * by, w * by - x * bz + y * bw + z * bx, w * bz + x * by - y * bx + z * bw, w * bw - x * bx - y * by - z * bz)
    out.set(at[0], at[1], at[2]).multiplyScalar(0.24 * o.scale.x).applyQuaternion(q).add(o.position)
  }
  const pick2 = (first, n, t, loop) => {
    const i = Math.floor(t), f = t - i
    line[0] = first + (loop ? ((i % n) + n) % n : clamp(i, 0, n - 1))
    line[1] = first + (loop ? (((i + 1) % n) + n) % n : clamp(i + 1, 0, n - 1))
    line[2] = f
  }
  function posture_(c, u) {
    const { sex, seed } = c.who, [first, n, loop] = rows[sex][c.post]
    if (loop && c.post !== 'row') return pick2(first, n, now * clips[c.post].fps + (seed % 60), true)
    if (c.post === 'tiller') return pick2(first, n, clamp(u.steer / TILL + 0.5, 0, 1) * (n - 1), false)
    if (c.post === 'row') {
      const f = (((u.stroke || 0) % 1) + 1) % 1, over = u.over ?? 1
      if (Math.abs(over) > 0.995) return pick2(over > 0 ? first : rows[sex]['row<'][0], n, f * n, true)
      const i = Math.round(f * n) % n
      line[0] = rows[sex]['row<'][0] + i
      line[1] = first + i
      line[2] = soft((over + 1) / 2)
      return
    }
    // on a motorcycle: how it leans, how the bars are turned, where the left foot is
    const S = STEERS.length
    if (Math.abs(u.lean) > 0.07 && u.foot < 0.02) {
      const l = clamp(u.lean, LEANS[0], LEANS.at(-1))
      let i = 0
      while (i < LEANS.length - 2 && l > LEANS[i + 1]) i++
      line[0] = first + S * FEET.length + i
      line[1] = line[0] + 1
      line[2] = (l - LEANS[i]) / (LEANS[i + 1] - LEANS[i])
      return
    }
    const s = clamp((u.steer - STEERS[0]) / 0.3, 0, S - 1), t = clamp(u.foot, 0, 1) * (FEET.length - 1)
    if (t > 0.02 && t < FEET.length - 1.02) {
      const i = Math.round(s), j = Math.floor(t)
      line[0] = first + j * S + i
      line[1] = line[0] + S
      line[2] = t - j
    } else pick2(first + Math.round(t) * S, S, s, false)
  }
  // everybody aboard. False: they are too far off for it, or there are too many (then the vehicle's own model has them)
  function show(u, away) {
    const { kind: k } = u
    if ((!k.thin && !k.boat) || away > FAR * fine || (k.thin && !u.rider)) return false
    const mine = drive.mode === 'car' && u === drive.body.unit,
      first = away < 0.5 * fine ? 0 : away < 1.8 * fine ? 1 : away < 4.6 * fine ? 2 : 3
    for (const c of aboard(u)) {
      // (you have a posture of your own, and are drawn with the others on foot: cast.js)
      if (c.own && (mine || !u.rider)) continue
      if (mine && k.thin) continue
      const { who } = c, { sex } = who
      stand(u, c.at, turned, spot_)
      if (c.turn) turned.multiply(about)
      posture_(c, u)
      let level = first
      const by = away < 2 && shades.by(spot_.x, spot_.z, 0.09)
      while (level < 4 && !figures.draw(level, sex, spot_.x, spot_.y, spot_.z, MAN * SIZE[sex], turned, line[0], line[1], line[2], who.look, by)) level++
      if (level > 3) return false
    }
    if (k.paddle && !u.vendor && (u.rider || mine)) paddle(u)
    return true
  }

  // ---- the paddles: each goes with the hands ----
  // over: 1 on the right, -1 on the left, and what lies between is the way across the knees
  const MID = [[-1.2, 0.98, 0], [0.955, -0.297, 0]]
  function shaft(f, over) {
    if (Math.abs(over) > 0.995) return way(f, Math.sign(over))
    const [a, p] = way(f, -1), [b, q] = way(f, 1), w = soft((over + 1) / 2), m = soft(1 - Math.abs(over)),
      T3 = lerp3(lerp3(a, b, w), MID[0], m)
    return [T3, unit3(lerp3(lerp3(p, q, w), MID[1], m))]
  }
  function model() {
    const s = sculpt(), wood = 0xc79a62
    s.bar([0, 0, 0], [0, -SHAFT + 0.12, 0], 0.016, 0.018, wood, 0, 6).bar([0, 0.02, -0.05], [0, 0.02, 0.05], 0.017, 0.017, 0xa87a48, 0, 6)
    // (a long leaf-shaped blade)
    const edge = [[-SHAFT + 0.26, 0.02], [-SHAFT + 0.16, 0.065], [-SHAFT, 0.09], [-SHAFT - 0.16, 0.085], [-SHAFT - 0.25, 0.05], [-SHAFT - 0.28, 0]]
    s.loft([-0.014, 0.014].map((x) => ({ x, p: edge })), () => [0xb5854d])
    return s.geometry(0.7)
  }
  const M4 = new T.Matrix4()
  function paddle(u) {
    const { p } = paddles
    if (!p || p.n >= p.most) return
    const f = (((u.stroke || 0) % 1) + 1) % 1,
      [T3, D] = shaft(f, u.over ?? 1),
      // the blade is broadside on while it pulls, and turned flat on its way through the air
      feather = 1.25 * (soft((f - 0.47) / 0.12) - soft((f - 0.86) / 0.12)) * Math.sign(u.over || 1),
      w = unit3([0, D[2], -D[1]]),
      n = cross3(w, D),
      c = cos(feather), s = sin(feather),
      W3 = [w[0] * c + n[0] * s, w[1] * c + n[1] * s, w[2] * c + n[2] * s],
      N3 = cross3(W3, D),
      k = u.o.scale.x
    stand(u, T3, turned, spot_)
    M4.makeBasis(new T.Vector3(...N3), new T.Vector3(-D[0], -D[1], -D[2]), new T.Vector3(...W3))
    about2.setFromRotationMatrix(M4).premultiply(turned)
    M4.compose(spot_, about2, V3.set(k, k, k))
    const o = p.n++ * JOINED
    p.at.set(M4.elements, o)
    p.at.fill(0, o + 16, o + 24)
    p.at.fill(1, o + 24, o + 27)
  }
  const about2 = new T.Quaternion(),
    V3 = new T.Vector3()
  // (once, when the drive begins for the first time)
  function build() {
    paddles.p = pool(model(), 26, true)
    paddles.p.m.receiveShadow = true
    return paddles.p
  }

  // ---- you, on a seat: a posture worked out for this very moment (acts.js) ----
  const A2 = posture(), B2 = posture()
  acts.JOBS.ride = (a, j, sex, dt, out) => {
    copy(out, astride(sex, j, A2))
    return 'ride'
  }
  acts.JOBS.tiller = (a, j, sex, dt, out) => {
    copy(out, tiller(sex, j.turn, A2))
    return 'tiller'
  }
  acts.JOBS.row = (a, j, sex, dt, out) => {
    const c = clips[sex ? 'rowF' : 'row'], m = clips[sex ? 'rowF<' : 'row<'], f = (((j.f % 1) + 1) % 1) * c.n, w = soft((j.over + 1) / 2)
    if (w > 0.995) sample(c, f, out, sex)
    else if (w < 0.005) sample(m, f, out, sex)
    else folk.blend(sample(m, f, A2, sex), sample(c, f, B2, sex), w, out)
    return 'row'
  }
  // where you sit: the vehicle's own place and turn, for your figure. (level: as if it did not lean)
  function sit(o, u, level = false) {
    const { lean, pitch } = u
    if (level) u.lean = u.pitch = 0
    stand(u, [0, 0, u.kind.name === 'saleng' ? SALENG_SIDE : 0], turned, spot_)
    u.lean = lean
    u.pitch = pitch
    o.position.copy(spot_)
    o.quaternion.copy(turned)
  }

  // ---- getting on, getting in, and out again. f: 0 you stand beside it … 1 you sit. j.from: where your feet are, ahead
  // and to the right of the middle of the vehicle (its own metres), and how you are turned against it; j.side: 1 from the
  // right, -1 from the left; j.tall: how large you are drawn (on a motorcycle you grow into it a little)
  // a smooth way through several places: keys [when, numbers …]
  function track(keys, f, out = []) {
    const n = keys.length
    let i = 0
    while (i < n - 2 && f >= keys[i + 1][0]) i++
    const a = keys[max(0, i - 1)], b = keys[i], c = keys[i + 1], d = keys[min(n - 1, i + 2)], h = c[0] - b[0],
      t = clamp((f - b[0]) / h, 0, 1), t2 = t * t, t3 = t2 * t
    for (let k = 1; k < b.length; k++) {
      const p = i ? ((c[k] - a[k]) * h) / (c[0] - a[0]) : 0, q = i < n - 2 ? ((d[k] - b[k]) * h) / (d[0] - b[0]) : 0
      out[k - 1] = (2 * t3 - 3 * t2 + 1) * b[k] + (3 * t2 - 2 * t3) * c[k] + (t3 - 2 * t2 + t) * p + (t3 - t2) * q
    }
    return out
  }
  const S0 = posture(), E0 = posture(), V1 = [], V2 = [], V3_ = [], V4 = []
  // hands on their way to where they will hold on, as far as w
  function toward3(s, at, w, pole) {
    if (w <= 0) return
    const i = bone['hand' + s] * 3
    reach('arm' + s, mix(P[i], at[0], w), mix(P[i + 1], at[1], w), mix(P[i + 2], at[2], w), pole)
  }
  function legs2(inner, outer, a, b, side, k, knee) {
    for (const [s, v] of [[inner, a], [outer, b]]) {
      const e = s === 'R' ? 1 : -1
      reach('thigh' + s, v[0] * k, v[1] * k, v[2] * side * k, [knee[0], knee[1], knee[2] * e])
      // (toes down while it is in the air)
      lie('foot' + s, [-(v[3] || 0), -1, 0], [0, 0, 1])
    }
  }
  // onto a motorcycle: a step up to it, hands on the bars, the leg over the seat
  acts.JOBS.mount = (a, j, sex, dt, out) => {
    const { f, side, from: [x, z, turn] } = j, k = LEN / (MAN * j.tall), w = z * side,
      h = bodies[sex].hip / k, g = 0.082 / k
    copy(E0, astride(sex, { foot: 1, steer: j.steer || 0 }, A2))
    const [ex, ey, ez] = E0.r, m = K[sex],
      last = side < 0 ? [[(PEG[0] - 0.045), PEG[1] + 0.088 / m, -PEG[2], 0], [-0.02, 0.125 / m, 0.335, 0.42]] : [[-0.02, 0.125 / m, -0.335, 0.42], [(PEG[0] - 0.045), PEG[1] + 0.088 / m, PEG[2], 0]]
    sample(clips[sex ? 'standF' : 'stand'], 0, S0, sex)
    folk.blend(S0, E0, soft((f - 0.08) / 0.8), out)
    const lift = sin(PI * clamp((f - 0.12) / 0.8, 0, 1))
    acts.more(out, 'chest', -0.2 * side * lift, 0, -0.22 * lift)
    acts.more(out, 'spine', -0.16 * side * lift, 0, -0.16 * lift)
    acts.turnMore(out.q, 0, -0.1 * side * lift, turn * (1 - soft(f / 0.3)), 0)
    const r = track([[0, x, h, w], [0.24, mix(x, -0.16, 0.7), h, 0.42], [0.52, -0.2, h + 0.05, 0.17], [0.76, -0.2, h + 0.04, 0.05], [1, ex / m, ey / m, (ez * side) / m]], f, V1)
    out.r[0] = r[0] * k
    out.r[1] = r[1] * k
    out.r[2] = r[2] * side * k
    grip(out, 0.3 + 0.6 * soft(f / 0.4))
    lay(out, sex)
    // the leg nearer to the machine goes over it, the other one stays on the ground
    const over = track([[0, x, g, w - 0.1, 0], [0.2, mix(x, -0.2, 0.5), g, 0.3, 0.2], [0.36, -0.62, 0.5, 0.36, 0.8], [0.52, -0.78, 1.0, 0.12, 0.9], [0.66, -0.56, 1.0, -0.16, 0.7], [0.84, -0.1, 0.52, -0.38, 0.4], [1, ...last[0]]], f, V2),
      stay = track([[0, x, g, w + 0.1, 0], [0.09, mix(x, -0.05, 0.6), g + 0.05, mix(w + 0.1, 0.4, 0.6), 0.2], [0.18, -0.05, g, 0.4, 0], [0.5, -0.05, g + 0.03, 0.4, 0.25], [0.86, -0.03, g + 0.02, 0.36, 0.3], [1, ...last[1]]], f, V3_)
    legs2(side < 0 ? 'R' : 'L', side < 0 ? 'L' : 'R', over, stay, side, k, [0.85, 0.4, 0.45])
    // the near hand first, the other one when you are over it
    const near = side < 0 ? 'L' : 'R'
    for (const [s, e] of SIDES) {
      const g3 = fork([GRIP[0] - 0.09, GRIP[1] + 0.045, GRIP[2] * e], j.steer || 0, STEER_HEAD).map((v) => v * k)
      toward3(s, g3, s === near ? soft((f - 0.06) / 0.2) : soft((f - 0.34) / 0.3), [-0.42, -0.62, 0.72 * e])
    }
    keep(out)
    return 'mount'
  }
  // into the cab of a car: hips (along, up), its floor, and the door: rear and front edge, how high, how far out
  const CABS = {
    sedan: [-0.02, 0.5, 0.26, -0.28, 0.62, 0.95, 0.87], pickup: [0.22, 0.86, 0.52, -0.1, 0.86, 1.1, 0.93], van: [0.95, 0.98, 0.5, 0.62, 1.6, 1.2, 0.94],
    songthaew: [0.36, 0.84, 0.48, 0.05, 0.98, 1, 0.88], tuktuk: [0.62, 0.72, 0.36, 0.36, 1.16, 0.88, 0.66], truck: [2.1, 1.42, 0.95, 1.9, 2.8, 1.5, 1.05],
  }
  // a place on the door, so far from its hinge, when it stands open by so much (as in the shader)
  const onDoor = (name, far, open, y = 0) => {
    const [, , , , x1, y1, half] = CABS[name], c = cos(open), s = sin(open)
    return [x1 - far * c + 0.04 * s, y1 + y, half + far * s + 0.04 * c]
  }
  acts.JOBS.getin = (a, j, sex, dt, out) => {
    const { f, side, from: [x, z, turn] } = j, k = LEN / (MAN * j.tall), w = z * side,
      [cx, cy, fl, , , , half] = CABS[j.car], h = bodies[sex].hip / k, g = 0.082 / k
    sample(clips[sex ? 'standF' : 'stand'], 0, S0, sex)
    E0.q.fill(0)
    for (let i = 3; i < E0.q.length; i += 4) E0.q[i] = 1
    put(E0, 'pelvis', 0.2)
    put(E0, 'spine', -0.1)
    put(E0, 'chest', -0.06)
    folk.blend(S0, E0, soft(f), out)
    const [bend, yaw] = track([[0, 0.05, turn * side], [0.3, 0.42, 0.95], [0.56, 0.95, 0.4], [0.8, 0.5, 0.1], [1, 0, 0]], f, V4)
    acts.more(out, 'chest', 0, 0, -bend * 0.36)
    acts.more(out, 'spine', 0, 0, -bend * 0.36)
    acts.more(out, 'neck', 0, 0, -bend * 0.1)
    acts.turnMore(out.q, 0, 0, 0, -bend * 0.3)
    acts.turnMore(out.q, 0, 0, yaw * side, 0)
    const r = track([[0, x, h, w], [0.3, cx + 0.1, h - 0.02, half + 0.26], [0.56, cx + 0.02, cy + 0.24, half - 0.12], [0.8, cx, cy + 0.05, 0.44], [1, cx, cy, 0.38]], f, V1)
    out.r[0] = r[0] * k
    out.r[1] = r[1] * k
    out.r[2] = r[2] * side * k
    grip(out, 0.4)
    lay(out, sex)
    const inner = track([[0, x, g, w - 0.1, 0], [0.12, x, g, w - 0.1, 0.1], [0.28, cx + 0.38, fl + 0.24, half + 0.08, 0.2], [0.44, cx + 0.62, fl + 0.1, 0.33, 0], [1, cx + 0.62, fl + 0.1, 0.3, 0]], f, V2),
      outer = track([[0, x, g, w + 0.1, 0], [0.07, mix(x, cx + 0.12, 0.5), g + 0.06, mix(w + 0.1, half + 0.36, 0.5), 0.2], [0.15, cx + 0.12, g, half + 0.36, 0], [0.62, cx + 0.12, g + 0.02, half + 0.36, 0.3], [0.78, cx + 0.5, fl + 0.24, half + 0.06, 0.3], [0.92, cx + 0.62, fl + 0.12, 0.52, 0], [1, cx + 0.62, fl + 0.1, 0.48, 0]], f, V3_)
    legs2(side < 0 ? 'R' : 'L', side < 0 ? 'L' : 'R', inner, outer, side, k, [0.8, 0.6, 0.3])
    // one hand on the door, the other one goes to the wheel
    if (side > 0 && j.car !== 'truck') toward3('R', onDoor(j.car, 0.42, j.open, 0.02).map((v) => v * k), soft(f / 0.15), [-0.3, -0.9, 0.5])
    toward3(side < 0 ? 'R' : 'L', [(cx + 0.42) * k, (cy + 0.36) * k, 0.22 * side * k], soft((f - 0.34) / 0.3), [-0.3, -0.9, -0.5 * side])
    keep(out)
    return 'getin'
  }
  // a hand to the handle, on your feet. j.at(): where it is, on the board
  acts.JOBS.handle = (a, j, sex, dt, out) => {
    sample(clips[sex ? 'standF' : 'stand'], 0, out, sex)
    acts.more(out, 'spine', 0, 0.1, -0.1)
    j.hands = (_, u, size) => {
      const [X, Y, Z] = j.at(), { x, y, z } = u.o.position, h = u.h ?? u.o.rotation.y, dx = (X - x) / size, dz = (Z - z) / size
      toward3('L', [dx * cos(h) - dz * sin(h), (Y - y) / size, dx * sin(h) + dz * cos(h)], j.w, [-0.3, -0.9, -0.4])
    }
    return 'handle'
  }
  // on your feet with a fishing pole: the hand is where the pole is (fishing.js), the other one hangs, holds the bait, or
  // helps. e: how far up it points, q: to the left
  function angle(sex, pose, e, q, out) {
    sample(clips[sex ? 'standF' : 'stand'], 0, out, sex)
    const pulls = pose === 'both', high = highOf(e),
      at = handAt(pose, true, high),
      d = [cos(e) * cos(q), sin(e), -cos(e) * sin(q)],
      over = [sin(e) * cos(q), -cos(e), -sin(e) * sin(q)]
    if (pulls) {
      // (against the weight of a fish: knees bent, leaning back)
      out.r[1] -= 0.05
      acts.turnMore(out.q, 0, 0, 0, 0.1)
      acts.more(out, 'chest', 0, 0, 0.06)
      acts.more(out, 'neck', 0, 0, -0.12)
    } else acts.more(out, 'neck', 0, 0, -0.1)
    grip(out, 0.85, pose === 'one' ? 0.3 : 0.7)
    lay(out, sex)
    if (pulls) for (const [s, e2] of SIDES) reach('thigh' + s, s === 'R' ? -0.16 : 0.2, 0.08, 0.14 * e2, [1, 0.2, 0.35 * e2])
    hold('R', at, d, over, [-0.45, -0.85, 0.55], 0.5)
    if (pose === 'bait') toward3('L', handAt('bait', false, high), 1, [-0.4, -0.9, -0.4])
    else if (pulls) hold('L', at.map((v, i) => v - d[i] * 0.25), d, [over[0], over[1], over[2] - 0.6], [-0.4, -0.7, -0.75], 0.4)
    return keep(out)
  }
  acts.JOBS.angle = (a, j, sex, dt, out) => {
    angle(sex, j.pose, j.e, j.q || 0, out)
    return 'angle' + j.pose
  }
  return { SIZE, K, astride, behind, sideways, tiller, row, way, low, prepare, fork, hold, STEERS, FEET, LEANS, SHAFT, LOWER, aboard, becomes, begin, show, build, paddles, sit, stand, shaft, soft, TILL, CABS, onDoor, angle, track }
})()
