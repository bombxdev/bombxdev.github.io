// ---- who is about: what each person looks like, and what the body does while they go about their business ----
// Whoever moves a person says where they are; how the legs go follows from the way they really covered, so no foot ever
// slides: standing, strolling, walking, running, each as real people did it (folk.js), with soft changes in between.
// Those who do something else say so: u.sit, or u.blow with a number for the posture (the same numbers as in models.js).
const cast = (() => {
  const { clips, own, put, grip, lay, keep, reach, spot3, sample, blend, through, posture, bodies, bone } = folk,
    { worn, BODY, rows, LIVE } = figures

  // ---- postures nobody was filmed in. (Feet on the ground at 0, metres)
  const him = (sex, c, f) => sample(clips[c], f, posture(), sex)
  // a way from one posture into another, bone by bone
  const near = (p, q, f) => blend(p, q, f, posture())
  // someone who stands with both hands where they are wanted; bend: how far forward, turn: the shoulders
  function handsAt(sex, right, left, o = {}) {
    const p = him(sex, sex ? 'standF' : 'stand', 0)
    if (o.bend) put(p, 'spine', -o.bend * 0.6), put(p, 'chest', -o.bend * 0.4, 0, o.turn || 0)
    lay(p, sex)
    if (right) reach('armR', ...right, o.poleR || [-0.4, -1, 0.5])
    if (left) reach('armL', ...left, o.poleL || [-0.4, -1, -0.5])
    return grip2(keep(p), o.gripR ?? 0.8, o.gripL ?? 0.8)
  }
  const grip2 = (p, r, l) => (grip(p, r, l), p)
  // sitting: hips so high, feet there
  function sat(sex, high, { feet = [0.36, 0.13], lean = 0.12, knee = 0.24, hands = null, chin = 0, ankle = 0.075, pole = null, poles = null, grips = 0.25 } = {}) {
    const p = posture()
    grip(p, grips)
    p.r.set([0, high, 0])
    put(p, 'pelvis', 0.1)
    put(p, 'spine', -lean * 0.7 - 0.05)
    put(p, 'chest', -lean * 0.6)
    put(p, 'head', chin + lean * 0.8)
    for (const s of ['R', 'L']) put(p, 'arm' + s, 0.35, 0.12), put(p, 'fore' + s, 0.7)
    lay(p, sex)
    for (const [s, e] of [['R', 1], ['L', -1]]) {
      const f = Array.isArray(feet[0]) ? feet[s === 'R' ? 0 : 1] : [feet[0], ankle, feet[1] * e]
      reach('thigh' + s, f[0], f[1], f[2], pole || [0.7, 0.7, knee * e])
      folk.lie('foot' + s, [f[3] || 0, -1, 0], [0, 0, 1])
      if (hands) reach('arm' + s, ...hands[s === 'R' ? 0 : 1], poles?.[s === 'R' ? 0 : 1] || [-0.5, -0.8, 0.45 * e])
    }
    return keep(p)
  }
  const both = (name, n, draw, o) => {
    // (for him and for her: their arms are not of the same length)
    own(name, n, 0, (p, f) => copy(p, draw(f, 0)), { ...o, pair: name + 'F' })
    own(name + 'F', n, 1, (p, f) => copy(p, draw(f, 1)), o)
    figures.EVERYBODY.push(name)
  }
  const copy = (p, q) => (p.q.set(q.q), p.r.set(q.r))
  function rehearse() {
    // on a stool, hands on the knees, now and then a look round
    both('sit', 40, (f, sex) => {
      const w = sin(f * 2 * PI), p = sat(sex, 0.47, { feet: [0.34, 0.15], lean: 0.24 + 0.03 * w, knee: 0.3, hands: [[0.36, 0.56, 0.17], [0.34 + 0.02 * w, 0.57, -0.15]] })
      put(p, 'neck', 0, 0, 0.35 * sin(f * 4 * PI))
      return p
    }, { loop: true, fps: 8 })
    // arms up, cheering
    both('cheer', 24, (f, sex) => {
      const p = him(sex, sex ? 'standF' : 'stand', 0),
        a = sin(f * 4 * PI), b = sin(f * 4 * PI + 0.9)
      put(p, 'chest', 0.12)
      put(p, 'head', 0.1)
      lay(p, sex)
      const [r, l] = ['footR', 'footL'].map(spot3)
      p.r[1] += 0.02 * a - 0.02
      lay(p, sex)
      reach('thighR', ...r)
      reach('thighL', ...l)
      // (wide apart, beside the head and not in front of it, now one higher and now the other)
      const k = bodies[sex].hip / bodies[0].hip
      reach('armR', 0.12 - 0.05 * a, (1.69 + 0.11 * a) * k, (0.4 - 0.05 * a) * k, [0.25, -0.5, 1])
      reach('armL', 0.12 - 0.05 * b, (1.69 + 0.11 * b) * k, (-0.4 + 0.05 * b) * k, [0.25, -0.5, -1])
      return grip2(keep(p), 1, 1)
    }, { loop: true, fps: 16 })
    // face down in the water: one arm after the other comes out over the side and goes in ahead; the body rolls with it
    const stroke = [[0, 2.85, 0.1, 0.12, 0], [0.16, 2.45, 0.05, 0.55, 0.3], [0.32, 1.45, 0.12, 1.35, 0.3], [0.46, 0.35, 0.12, 0.55, 0], [0.56, -0.3, 0.42, 0.75, 0], [0.72, -0.35, 1.45, 1.45, 0], [0.87, 0.6, 2.35, 1.0, 0]]
    const arm = (side) => stroke.map(([t, a, out, bend, twist]) => {
      const p = posture()
      put(p, 'arm' + side, a, out, twist)
      put(p, 'fore' + side, bend)
      return [t, p]
    })
    const arms = { R: arm('R'), L: arm('L') }, q = posture()
    both('crawl', 32, (f, sex) => {
      const p = posture()
      p.r.set([0, bodies[sex].hip, 0])
      grip(p, 0.12)
      const roll = 0.55 * sin(f * 2 * PI + 0.35)
      put(p, 'pelvis', -0.04, 0, roll * 0.5)
      put(p, 'spine', 0.1, 0, roll * 0.3)
      put(p, 'chest', 0.12, 0, roll * 0.5)
      // (the head stays, and turns to the side for breath every other stroke)
      put(p, 'neck', 0.16, 0, -roll * 0.75 - 0.5 * max(0, sin(f * 2 * PI + 0.2)))
      put(p, 'head', 0.22, 0, -roll * 0.25 - 0.45 * max(0, sin(f * 2 * PI + 0.2)))
      for (const [s, by] of [['R', 0], ['L', 0.5]]) {
        through(arms[s], (f + by) % 1, q, true)
        for (const b of ['arm' + s, 'fore' + s]) p.q.set(q.q.subarray(bone[b] * 4, bone[b] * 4 + 4), bone[b] * 4)
        const w = f * 6 * PI + (s === 'R' ? 0 : PI)
        put(p, 'thigh' + s, 0.03 + 0.24 * sin(w), 0.05)
        put(p, 'shin' + s, -0.16 - 0.2 * max(0, sin(w - 1.2)))
        put(p, 'foot' + s, -0.75)
      }
      return p
    }, { loop: true, fps: 32 })
    // breaststroke: arms stretched out ahead, spread wide to the sides, drawn in under the chest, and shot ahead again;
    // the legs drawn up like a frog's meanwhile, and kicked out and together. (up is ahead here, ahead is down)
    const HANDS_ = [[0, 0.03, 1.835, 0.075], [0.14, 0.05, 1.81, 0.13], [0.24, 0.1, 1.67, 0.5], [0.34, 0.2, 1.4, 0.6], [0.43, 0.36, 1.19, 0.4], [0.51, 0.33, 1.16, 0.12], [0.59, 0.24, 1.42, 0.07], [0.7, 0.06, 1.8, 0.07], [1, 0.03, 1.835, 0.075]],
      FEET_ = [[0, -0.03, 0.075, 0.07], [0.38, -0.04, 0.09, 0.08], [0.5, -0.24, 0.32, 0.12], [0.6, -0.33, 0.5, 0.2], [0.665, -0.27, 0.43, 0.42], [0.74, -0.13, 0.2, 0.42], [0.83, -0.04, 0.09, 0.16], [0.9, -0.03, 0.075, 0.07], [1, -0.03, 0.075, 0.07]]
    both('breast', 32, (f, sex) => {
      const p = posture(), k = bodies[sex].hip / bodies[0].hip,
        bump = (a, b, c) => acts.soft((f - a) / (b - a)) * (1 - acts.soft((f - b) / (c - b))),
        up = bump(0.26, 0.5, 0.74), draw = bump(0.42, 0.61, 0.76)
      p.r.set([-0.05 * draw, bodies[sex].hip, 0])
      grip(p, 0.1)
      // (chest and head come up for breath while the hands are drawn in; then the face goes down between the arms)
      put(p, 'pelvis', -0.04 - 0.1 * draw)
      put(p, 'spine', 0.06 + 0.2 * up)
      put(p, 'chest', 0.08 + 0.2 * up)
      put(p, 'neck', 0.08 + 0.34 * up)
      put(p, 'head', 0.06 + 0.36 * up)
      lay(p, sex)
      const h = riders.track(HANDS_, f), l = riders.track(FEET_, f)
      for (const [s, e] of [['R', 1], ['L', -1]]) {
        reach('arm' + s, h[0] * k, h[1] * k, h[2] * e, [-0.25 - 0.5 * draw, -0.1, 1 * e])
        reach('thigh' + s, l[0] * k, l[1] * k, l[2] * e, [0.85, 0.15, (0.35 + 0.5 * draw) * e])
        // (toes pointed; for the kick they are turned out)
        const out = bump(0.52, 0.64, 0.82)
        folk.lie('foot' + s, [-0.55 + 0.35 * out, -1, 0], [0.1, 0.1 - 0.2 * out, e * 0 + 1])
      }
      return keep(p)
    }, { loop: true, fps: 24 })
    // upright in it: the hands go to and fro under the surface, the feet tread
    both('tread', 32, (f, sex) => {
      const p = posture(), w = f * 2 * PI
      p.r.set([0, bodies[sex].hip, 0])
      grip(p, 0.15)
      put(p, 'spine', -0.06, 0, 0.06 * sin(w))
      put(p, 'neck', 0.1)
      for (const [s, by] of [['R', 0], ['L', PI]]) {
        put(p, 'arm' + s, 0.72 + 0.16 * sin(2 * w), 0.72 + 0.34 * cos(2 * w), -0.2)
        put(p, 'fore' + s, 0.85 + 0.18 * sin(2 * w + 0.8))
        put(p, 'hand' + s, 0.15, 0, 0.5 * sin(2 * w))
        put(p, 'thigh' + s, 0.75 + 0.42 * sin(w + by), 0.24)
        put(p, 'shin' + s, -1.05 + 0.5 * cos(w + by))
        put(p, 'foot' + s, -0.5)
      }
      return p
    }, { loop: true, fps: 20 })
    // up a ladder
    both('ladder', 24, (f, sex) => {
      const p = posture(), w = f * 2 * PI
      p.r.set([-0.16, bodies[sex].hip, 0.03 * sin(w)])
      put(p, 'pelvis', -0.12)
      put(p, 'spine', -0.04, 0.05 * sin(w))
      put(p, 'neck', 0.35)
      lay(p, sex)
      for (const [s, e] of [['R', 1], ['L', -1]]) {
        const k = sin(w) * e
        reach('arm' + s, 0.23, bodies[sex].hip + 0.62 + 0.16 * k, 0.16 * e, [-0.3, -1, 0.6 * e])
        reach('thigh' + s, 0.17, 0.3 - 0.16 * k, 0.12 * e, [1, 0.3, 0.3 * e])
        folk.lie('foot' + s, [0.1, -1, 0], [0, 0, 1])
      }
      return grip2(keep(p), 0.85, 0.85)
    }, { loop: true, fps: 24 })
  }

  // ---- the ways of walking: how fast, how far one double step takes them
  const GAITS = [['stroll', 'amble', 'walk', 'jog', 'run'], ['walkF', 'ambleF_', 'walk', 'runF', 'runF']],
    IDLE = [['stand', 'look', 'stand', 'wait'], ['standF', 'look', 'watch', 'wait', 'standF']]
  function between(name, a, b, f) {
    const A = clips[a], B = clips[b], k = bodies[A.sex].hip / bodies[B.sex].hip, p = posture(), q = posture()
    own(name, A.n, A.sex, (o, t) => copy(o, blend(sample(A, t * A.n, p, A.sex), sample(B, t * A.n, q, A.sex), f, posture())), { loop: true, fps: 30, dist: mix(A.dist, B.dist * k, f), T: mix(A.T, B.T, f) })
  }
  let ready = false,
    gaits = null
  function prepare() {
    if (ready) return
    ready = true
    between('amble', 'stroll', 'walk', 0.5)
    between('ambleF_', 'walkF', 'walk', 0.5)
    figures.EVERYBODY.push('walk', 'stroll', 'amble', 'walkF', 'ambleF_', 'run', 'jog', 'runF', 'stand', 'standF', 'look', 'wait', 'watch', 'talk')
    rehearse()
    riders.prepare()
    figures.prepare()
    gaits = GAITS.map((list, sex) => [...new Set(list)].map((name) => {
      const c = clips[name], k = bodies[sex].hip / bodies[c.sex].hip
      return { name, dist: c.dist * k, v: (c.dist * k) / c.T, at: rows[sex][name][0], n: c.n }
    }))
  }

  // ---- what they look like
  const SKINS = [0xe6b892, 0xdba981, 0xcf976d, 0xc3875d, 0xb0744d, 0x95603f],
    HAIR = [0x120f0d, 0x17120f, 0x1d1511, 0x2a1c14, 0x3c2718],
    GREY = [0x8f8b86, 0xa9a6a1, 0x6b6662],
    SHOES = [0xe9e8e4, 0x1b1b1d, 0x1b1b1d, 0x4a3324, 0x5d5f64, 0x2b3a55, 0x7a2f2a],
    SLIPPERS = [0x4a3324, 0x6a4a30, 0x24262b, 0x2f4f7f, 0x8f7a5a],
    SKIRTS = [0x22242a, 0x26324a, 0x3b2f3f, 0x4b3a2c, 0x2f4038, 0x55484a],
    THINGS = [0x24344f, 0x8c2f2a, 0x22252b, 0xd8d2c6, 0x3f5a4a, 0xb7842f, 0x6b3f2a]
  // (h: a dice for this person and this question)
  const of = (list, h) => list[Math.floor(h * list.length * 0.99999)]
  const alike = (a, b) => Math.abs((a >> 16) - (b >> 16)) + Math.abs(((a >> 8) & 255) - ((b >> 8) & 255)) + Math.abs((a & 255) - (b & 255))
  function look(u) {
    const id = u.seed ?? (u.seed = Math.floor(Math.random() * 1e6)),
      d = (k) => dice(id, k, 57),
      { wear } = u,
      before = u.sex,
      sex = (u.sex = u.as?.sex ?? (wear & (WEAR.hair | WEAR.scarf | WEAR.skirt) ? 1 : 0)),
      scarf = !!(wear & WEAR.scarf),
      age = d(1) < 0.56 ? 0 : d(1) < 0.87 ? 1 : 2,
      shirt = u.paint.getHex(),
      l = { sex, shirt, legs: u.trim, on: BODY, face: age, skin: of(SKINS, 0.5 * d(2) + 0.5 * d(3)), hair: age === 2 && d(4) < 0.8 ? of(GREY, d(5)) : of(HAIR, d(5) * (sex ? 1 : 0.8)), stout: clamp(d(6) * d(7) * (age ? 1.5 : 0.9), 0, 1), accent: of(THINGS, d(8)), shoes: of(SHOES, d(9)), two: 0xffffff }
    // (nobody wears the colour of their own skin)
    if (alike(l.shirt, l.skin) < 110) l.shirt = 0xf1efe8
    if (alike(l.legs, l.skin) < 100) l.legs = 0x2b3a55
    // shirts: most of them plain
    const p = d(10),
      bright = ((shirt >> 16) & 255) + ((shirt >> 8) & 255) + (shirt & 255) > 560
    if (!scarf && p > 0.6) {
      l.pattern = p < 0.71 ? 5 : p < 0.8 ? 1 : p < 0.87 ? 2 : p < 0.91 ? 3 : p < 0.955 ? 4 : 6
      l.two = bright ? of([0x2b5f9f, 0xb3403a, 0x2f7f58, 0x33363c, 0xd98a2a], d(11)) : of([0xf1efe8, 0xf1efe8, 0xe0b04a, 0xd8d2c6], d(11))
    }
    l.long = scarf || d(12) < 0.1
    if (wear & WEAR.skirt) {
      const long = scarf || d(13) < 0.25
      if (scarf) l.legs = of(SKIRTS, d(14))
      l.on |= long ? worn('skirt', 'hem') : worn('skirt', 'shin')
      l.tuck = !scarf && d(15) < 0.7
      if (d(16) < (long ? 0.6 : 0.45)) (l.on |= worn('foot', 'sandal')), (l.shoes = of(SLIPPERS, d(9)))
      else l.on |= worn('shoes')
      // (under a long one a pair of trousers of the same cloth: a wide step shows no bare leg)
      if (long) l.on |= worn('lower')
    } else if (d(13) < (sex ? 0.14 : 0.3)) {
      l.on |= worn('upper', 'shin')
      if (d(16) < 0.78) (l.on |= worn('foot', 'sandal')), (l.shoes = of(SLIPPERS, d(9)))
      else l.on |= worn('shoes')
      l.denim = d(14) < 0.3 ? 0.9 : 0
    } else {
      l.on |= worn('upper', 'lower', 'shoes')
      const blue = (l.legs & 255) > ((l.legs >> 16) & 255) + 8
      l.denim = blue ? (d(14) < 0.75 ? 1 : 0) : 0.15
    }
    if (scarf) (l.on |= worn('scarf')), (l.accent = u.trim)
    else if (sex) l.on |= age === 2 ? (d(17) < 0.7 ? worn('hair4') : worn('hair3', 'tail')) : d(17) < 0.42 ? worn('hair2') : d(17) < 0.76 ? worn('hair3', 'tail') : d(17) < 0.9 ? worn('hair1') : worn('hair4')
    else l.on |= age === 0 && d(17) < 0.16 ? worn('hair4') : d(17) < 0.45 ? worn('hair1') : d(17) < 0.75 ? worn('hair2') : worn('hair3')
    if (wear & WEAR.cap && !scarf) l.on |= worn('cap')
    if (wear & WEAR.bag) l.on |= d(18) < 0.4 ? worn('carry') : sex ? worn('bag') : worn('pack', 'strap')
    u.tall = (sex ? 0.955 : 0.94) + 0.11 * d(19) + (sex ? 0 : 0.02 * d(20))
    if (u.as) {
      // (more: things to put on)
      const { more = 0, ...rest } = u.as
      Object.assign(l, rest)
      l.on |= more
      if (more & worn('helmet', 'cone')) l.on &= ~worn('cap')
      if (rest.tall) u.tall = rest.tall
    }
    // (men and women have different ways of walking to choose from)
    if (before !== sex) u.gait = undefined
    u.look = figures.write(l, u.look)
  }

  // ---- drawing one of them, this frame
  let frame = 0,
    last = 0,
    dt = 0,
    fine = 1
  // (tall: of the picture, in pixels: on a small screen the lighter versions do sooner)
  function begin(now, tall) {
    prepare()
    frame++
    dt = clamp(now - last, 0, 0.1)
    last = now
    fine = clamp(tall / 1080, 0.42, 1.25)
    figures.begin()
    ;[near_, now_] = [now_, near_]
    now_.length = 0
  }
  const ring = (at, n, t) => at + ((Math.floor(t) % n) + n) % n
  const out = { a: 0, b: 0, f: 0 },
    turned = new T.Quaternion()
  // those close by, as they stood in the last picture and as they stand in this one: they step round each other
  let near_ = [],
    now_ = []
  const ROOM = 0.022 // (from shoulder to shoulder)
  function aside(u, x, z, h) {
    const c = cos(h), s = sin(h)
    let want = 0, best = 9
    for (const q of near_) {
      if (q[3] === u) continue
      const dx = q[0] - x, dz = q[1] - z
      if (Math.abs(dx) > 0.075 || Math.abs(dz) > 0.075) continue
      const ahead = dx * c - dz * s, off = dx * s + dz * c
      if (ahead < -0.008 || ahead > 0.07 || Math.abs(off) > ROOM || ahead > best) continue
      best = ahead
      // (keep left, as the traffic does)
      want = (off < -0.003 ? 1 : -1) * min(0.0125, (ROOM - Math.abs(off)) * 0.62)
    }
    u.side = (u.side || 0) + clamp((want - (u.side || 0)) * min(1, dt * 5), -0.016 * dt, 0.016 * dt)
    return u.side
  }
  // two lines of the picture and what lies between them
  function line(u, sex, size) {
    const p = u.o.position,
      seen = u.seen === frame - 1
    u.seen = frame
    // how fast they really go, in their own metres
    let v = 0,
      way = 0
    if (seen && dt > 0) {
      const dx = p.x - u.px, dz = p.z - u.pz, h = u.h
      way = hypot(dx, dz) / size
      if (way > 1.2) way = 0
      v = way / dt
      if (dx * cos(h) - dz * sin(h) < 0) way = -way
      u.v += (v - u.v) * min(1, dt * 9)
    } else if (!seen) u.v = u.v ?? (hypot(u.swing, u.lift) > 0.2 ? 1.4 : 0)
    u.px = p.x
    u.pz = p.z
    const code = Math.floor(u.blow),
      at = u.blow - code
    let name = null,
      t = 0
    if (code > 4) {
      if (code === 13) (name = 'breast'), (t = at * rows[sex].breast[1])
      else if (code >= POSES.one) (name = 'angler'), (t = clamp((at * 2.4 - 0.65) / 0.8, 0, 0.999) * (rows[sex].angler[1] - 1))
      else if (code < 8) (name = code === 5 ? 'crawl' : code === 6 ? 'tread' : 'ladder'), (t = at * rows[sex][name][1])
    } else if (u.sit > 0.5) (name = 'sit'), (t = last * 8 + (u.seed % 40))
    if (name) {
      const [r, n] = rows[sex][name]
      out.a = ring(r, n, t)
      out.b = ring(r, n, t + 1)
      out.f = t - Math.floor(t)
    } else {
      // on their feet
      const list = gaits[sex], s = Math.abs(u.v)
      let g = list[u.gait] || list[0]
      const want = list.reduce((m, q, i) => (Math.abs(Math.log(max(s, 0.3) / q.v)) < Math.abs(Math.log(max(s, 0.3) / list[m].v)) - (m === u.gait ? 0.14 : 0) ? i : m), u.gait ?? 0)
      if (u.gait === undefined) u.gait = want
      else if (want !== u.gait) {
        u.gait = want
        if (seen) change(u)
      }
      g = list[u.gait]
      const w = clamp(s / 0.85, 0, 1),
        full = w > 0.98
      u.step = ((u.step ?? (u.seed % 97) / 97) + way / (g.dist * max(0.45, w)) + 1) % 1
      const k = u.step * g.n
      if (full) {
        out.a = ring(g.at, g.n, k)
        out.b = ring(g.at, g.n, k + 1)
        out.f = k - Math.floor(k)
      } else {
        const idle = rows[sex][u.idle || of(IDLE[sex], dice(u.seed, 21, 57))],
          q = last * 10 + (u.seed % 1000)
        if (w < 0.02) {
          out.a = ring(idle[0], idle[1], q)
          out.b = ring(idle[0], idle[1], q + 1)
          out.f = q - Math.floor(q)
        } else {
          out.a = ring(idle[0], idle[1], q + 0.5)
          out.b = ring(g.at, g.n, k + 0.5)
          out.f = w
        }
      }
      const joy = code === 4 ? min(1, at * 1.15) : 0
      if (joy > 0) {
        const [r, n] = rows[sex].cheer
        out.a = out.f < 0.5 ? out.a : out.b
        out.b = ring(r, n, last * 16 + (u.seed % 24))
        out.f = joy
      }
      name = 'feet'
    }
    if (u.doing !== name) {
      if (seen && u.doing) change(u)
      u.doing = name
    }
    // out of one movement into the next
    const e = (last - (u.since ?? -9)) / 0.28
    if (e < 1 && u.from !== undefined) {
      out.b = out.f < 0.5 ? out.a : out.b
      out.a = u.from
      out.f = e * e * (3 - 2 * e)
    }
    u.now = out.f < 0.5 ? out.a : out.b
    return out
  }
  function change(u) {
    u.from = u.now
    u.since = last
  }
  // away: how far from the camera
  function show(u, away) {
    const sig = u.paint.r * 7.3 + u.paint.g * 131.7 + u.paint.b * 1777.1 + u.trim * 0.013 + u.wear * 0.137 + (u.seed || 0) * 3.7
    if (u.sig !== sig || !u.look) {
      look(u)
      u.sig = u.paint.r * 7.3 + u.paint.g * 131.7 + u.paint.b * 1777.1 + u.trim * 0.013 + u.wear * 0.137 + (u.seed || 0) * 3.7
    }
    const { o } = u,
      { rotation: r, position: p } = o,
      size = o.scale.x * 0.384 * u.tall
    let q = o.quaternion,
      { x, z } = p,
      l = out
    if (u.act) {
      u.h = r.y
      acts.update(u, last, dt, size)
      out.a = out.b = LIVE + u.line
      out.f = 0
      now_.push([x, z, 0, u])
    } else {
      const own = !u.knock && !r.x && !r.z && Math.floor(u.blow) !== 5
      if (own && u.seen === frame - 1) {
        // they turn like people, not like the needle of a compass
        const d = atan2(sin(r.y - u.h), cos(r.y - u.h))
        u.h += clamp(d * min(1, dt * 9), -5.5 * dt, 5.5 * dt)
        if (Math.abs(d) > 0.02) q = turned.set(0, sin(u.h / 2), 0, cos(u.h / 2))
      } else u.h = r.y
      l = line(u, u.sex, size)
      if (away < 2.2 && own) {
        now_.push([x, z, 0, u])
        if (u.sit < 0.5) {
          const off = aside(u, x, z, u.h)
          x += sin(u.h) * off
          z += cos(u.h) * off
        }
      }
    }
    let level = u.best ? 0 : away < 0.45 * fine ? 0 : away < 1.2 * fine ? 1 : away < 4.6 * fine ? 2 : 3
    const by = away < 2 && shades.by(x, z, 0.09)
    while (level < 4 && !figures.draw(level, u.sex, x, p.y, z, size, q, l.a, l.b, l.f, u.look, by)) level++
  }
  return { prepare, begin, show, look, gaits: () => gaits, handsAt, sat, both, near, him, grip2, clock: () => [last, dt, frame] }
})()
