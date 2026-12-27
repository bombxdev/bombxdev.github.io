// ---- those who are moved one by one: you, whoever you fight with, whoever falls ----
// Every frame each of them gets a posture of their own. It starts from how real people moved (folk.js), and then the body
// does what bodies do: a foot that has stepped somewhere stays there, on the kerb as well as on the level; the trunk
// leans into a bend and against the brakes; the head looks where its owner looks; one movement flows into the next; a
// fist goes to what it is aimed at, and whoever is struck gives way with the blow.
const acts = (() => {
  const { N, LINE, bone, bodies, clips, posture, put, grip, sample, blend, between2, mirror, through, lay, keep, reach, lie, write, G, P, mul } = folk,
    { live, MOST_LIVE, LIVE, rows } = figures,
    free = [...Array(MOST_LIVE).keys()].reverse(),
    soft = (f) => (f <= 0 ? 0 : f >= 1 ? 1 : f * f * (3 - 2 * f)),
    round = (a) => atan2(sin(a), cos(a)),
    // each limb, its middle, its end, the tip of that, and how high they lie on the ground at least
    LIMBS = [['armR', 'foreR', 'handR', 'tipsR', 0.045], ['armL', 'foreL', 'handL', 'tipsL', 0.045], ['thighR', 'shinR', 'footR', 'toesR', 0.075], ['thighL', 'shinL', 'footL', 'toesL', 0.075]],
    LEGS = [['thighR', 'footR', 1, 2, bone.toesR * 3], ['thighL', 'footL', -1, 0, bone.toesL * 3]] // leg, foot, side, where its steps stand in clips.down, its ball

  // ---- turns as an axis times an angle: how far a is turned from b, and a turn by so much on top of what is there
  const T4 = new Float32Array(4)
  function apart(o, i, a, ai, b, bi) {
    const ax = a[ai], ay = a[ai + 1], az = a[ai + 2], aw = a[ai + 3], bx = -b[bi], by = -b[bi + 1], bz = -b[bi + 2], bw = b[bi + 3]
    let x = aw * bx + ax * bw + ay * bz - az * by, y = aw * by - ax * bz + ay * bw + az * bx, z = aw * bz + ax * by - ay * bx + az * bw, w = aw * bw - ax * bx - ay * by - az * bz
    if (w < 0) (x = -x), (y = -y), (z = -z), (w = -w)
    const s = hypot(x, y, z), k = s < 1e-5 ? 2 : (2 * atan2(s, w)) / s
    o[i] = x * k
    o[i + 1] = y * k
    o[i + 2] = z * k
  }
  function turnMore(q, i, x, y, z) {
    const l = hypot(x, y, z)
    if (l < 1e-6) return
    const s = sin(l / 2) / l
    T4[0] = x * s
    T4[1] = y * s
    T4[2] = z * s
    T4[3] = cos(l / 2)
    mul(q, i, T4, 0, q, i)
  }
  const more = (pose, b, x, y, z) => turnMore(pose.q, bone[b] * 4, x, y, z)

  // ---- out of one movement into the next: what is left of the old one, and how fast it was going, dies away
  const K = N * 3
  function swap(a, to, rate) {
    const { off, vel, shown, last } = a,
      per = a.dt > 0 ? 0.7 / a.dt : 0
    for (let i = 0; i < N; i++) {
      apart(off, i * 3, shown.q, i * 4, to.q, i * 4)
      apart(vel, i * 3, shown.q, i * 4, last.q, i * 4)
      for (let k = i * 3; k < i * 3 + 3; k++) vel[k] = clamp(vel[k] * per, -9, 9)
    }
    for (let k = 0; k < 3; k++) {
      off[K + k] = shown.r[k] - to.r[k]
      vel[K + k] = clamp((shown.r[k] - last.r[k]) * per, -2, 2)
    }
    a.rate = rate
    a.first.q.set(to.q)
    a.first.r.set(to.r)
    a.seen = 0
  }
  // the new movement does not stand still either: as soon as there is a second posture of it, what it does by itself is
  // taken off the speed. (Without that a leg shoots off when one quick movement turns into another one)
  const OWN_ = new Float32Array(3)
  function onItsOwn(a, to, dt) {
    const { off, vel, first } = a
    for (let i = 0; i < N * 3; i += 3) {
      const q = (i / 3) * 4, l = hypot(off[i], off[i + 1], off[i + 2]), s = l < 1e-6 ? 0 : sin(l / 2) / l
      apart(OWN_, 0, to.q, q, first.q, q)
      T4[0] = off[i] * s
      T4[1] = off[i + 1] * s
      T4[2] = off[i + 2] * s
      T4[3] = cos(l / 2)
      folk.turnBy(OWN_, 0, T4, 0, OWN_[0], OWN_[1], OWN_[2])
      for (let k = 0; k < 3; k++) vel[i + k] -= clamp(OWN_[k] / dt, -14, 14)
    }
    for (let k = 0; k < 3; k++) vel[K + k] -= clamp((to.r[k] - first.r[k]) / dt, -3, 3)
  }
  function settle(a, want, dt, out) {
    if (a.seen < 2 && ++a.seen === 2 && dt > 0) onItsOwn(a, want, dt)
    const { off, vel, rate: w } = a,
      e = Math.exp(-w * dt)
    let left = 0
    for (let i = 0; i < K + 3; i++) {
      const x = off[i], v = vel[i], j = v + x * w
      off[i] = (x + j * dt) * e
      vel[i] = (v - j * w * dt) * e
      left = max(left, Math.abs(off[i]))
    }
    out.q.set(want.q)
    out.r.set(want.r)
    if (left < 1e-4) return
    for (let i = 0; i < N; i++) turnMore(out.q, i * 4, off[i * 3], off[i * 3 + 1], off[i * 3 + 2])
    for (let k = 0; k < 3; k++) out.r[k] += off[K + k]
  }
  // a value that follows another one without overshooting: s = [value, speed]
  function follow1(s, to, w, dt) {
    const x = s[0] - to, j = s[1] + x * w, e = Math.exp(-w * dt)
    s[0] = to + (x + j * dt) * e
    s[1] = (s[1] - j * w * dt) * e
    return s[0]
  }

  // ---- somebody gets a line of their own, and gives it back
  function take(u) {
    if (u.act) return u.act
    if (!free.length) return null
    if (!u.look || u.sex === undefined) cast.look(u)
    const a = (u.act = {
      line: free.pop(), key: null, job: null, dt: 0, rate: 14, shown: posture(), last: posture(), first: posture(), seen: 2, off: new Float32Array(K + 3), vel: new Float32Array(K + 3),
      v: 0, // how fast, ahead (metres of a person a second)
      phase: u.step || 0, stood: true, idle: 0, watch: 0,
      tip: [0, 0], roll: [0, 0], sink: [0, 0], yaw: [0, 0], nod: [0, 0], // leaning ahead and aside, hips down, the head
      feet: [0, 1].map(() => ({ on: false, x: 0, z: 0, h: 0, ox: 0, oz: 0, oh: 0, far: 0, step: -1, fx: 0, fz: 0, fh: 0, y: 0, g: 0, up: 0, gone: false })),
      jolt: new Float32Array(12), // what a blow does to trunk and head: turns and their speeds
      guard: [0, 0], ready: false, side: 1, // fists up (ready: they should be); side: 1 with the left foot ahead, 0 with the right one
      buckle: [0, 0], shaken: false,
      cover: [0, 0], hides: 0, // arms before the face
      P: new Float32Array(N * 3), P0: new Float32Array(N * 3), at: [0, 0, 0, 0, 1], // where the bones were in the last picture and in the one before; place, heading, size
      ground: null, give: 0, down: 0, look: null, limp: null,
    })
    u.line = a.line
    // (from where the others left off)
    const { sex } = u
    sample(clips[sex ? 'standF' : 'stand'], 0, a.shown, sex)
    if (u.now !== undefined && u.now < LIVE)
      for (const name in rows[sex]) {
        const [first, n] = rows[sex][name]
        if (u.now < first || u.now >= first + n) continue
        sample(clips[name], u.now - first, a.shown, sex)
        break
      }
    a.last.q.set(a.shown.q)
    a.last.r.set(a.shown.r)
    lay(a.shown, sex)
    a.P.set(P)
    a.P0.set(P)
    a.key = '-'
    {
      const { position: p, rotation: r, scale } = u.o
      a.at = [p.x, p.y, p.z, u.h ?? r.y, scale.x * 0.384 * (u.tall || 1)]
    }
    return a
  }
  // a bone of somebody, on the board. (Of those who have no line of their own: about there)
  const HIGH = { head: 1.62, chest: 1.3, pelvis: 0.92 }
  function mark(u, b, out = []) {
    const { act: a } = u
    if (!a) {
      const { x, y, z } = u.o.position
      out[0] = x
      out[1] = y + (HIGH[b] || 1) * u.o.scale.x * 0.384 * (u.tall || 1)
      out[2] = z
      return out
    }
    const [x, y, z, h, size] = a.at, i = bone[b] * 3, c = cos(h) * size, s = sin(h) * size
    out[0] = x + c * a.P[i] + s * a.P[i + 2]
    out[1] = y + size * a.P[i + 1]
    out[2] = z + c * a.P[i + 2] - s * a.P[i]
    return out
  }
  function drop(u, now) {
    const a = u.act
    if (!a) return
    u.act = null
    u.line = -1
    u.step = ((a.phase % 1) + 1) % 1
    u.v = a.v
    u.from = u.now = LIVE + a.line
    u.since = now
    going.push([now + 0.4, a.line])
  }
  const going = []

  // ---- on their feet: standing, strolling, walking, running, whatever goes with the speed ----
  const WAYS = [['stroll', 'walk', 'jog', 'run'], ['walkF', 'walk', 'runF']],
    A1 = posture(), B1 = posture(), C1 = posture(), D1 = posture(),
    contact = [true, true],
    // the arms of one posture on the body of another
    ARMS = ['clav', 'arm', 'fore', 'hand', 'fing', 'tips', 'thumb'].flatMap((b) => [bone[b + 'R'] * 4, bone[b + 'L'] * 4]),
    over = (to, from, w) => {
      for (const i of ARMS) between2(to.q, i, to.q, i, from.q, i, w)
    }
  let ways = null
  const lined = () =>
    (ways ||= WAYS.map((list, sex) =>
      list.map((name) => {
        const c = clips[name], k = bodies[sex].hip / bodies[c.sex].hip
        return { c, dist: c.dist * k, v: (c.dist * k) / c.T }
      }),
    ))
  const inside = (phase, start, share) => (((phase - start) % 1) + 1) % 1 < share
  function onFoot(a, sex, dt, out) {
    const list = lined()[sex], s = Math.abs(a.v)
    let i = 0
    while (i < list.length - 2 && s > list[i + 1].v) i++
    const p = list[i], q = list[i + 1],
      // (from walking into running at once, not half and half)
      f = soft(clamp((s - p.v) / (q.v - p.v), 0, 1)),
      w = soft(clamp(s / (list[0].v * 0.62), 0, 1))
    let stride = mix(p.dist, q.dist, f)
    if (s > q.v) stride *= Math.pow(s / q.v, 0.7)
    else if (s < p.v) stride *= mix(0.62, 1, s / p.v)
    if (w < 0.02) a.stood = true
    else if (a.stood) {
      // the first step: the foot that is behind goes past the other one, which stands under you
      a.stood = false
      a.phase = a.leapt || (a.behind ? 0.85 : 0.35)
      a.leapt = 0
    }
    if (w > 0) a.phase += (a.v * dt) / stride
    a.idle += dt
    const fists = soft(follow1(a.guard, a.ready ? 1 : 0, 9, dt))
    if (w < 1) {
      const c = clips[a.rest || (sex ? 'standF' : 'stand')]
      sample(c, a.idle * c.fps, C1, sex)
    }
    if (fists > 0.004) {
      const c = a.side ? mirror('guard') : clips.guard
      sample(c, a.idle * c.fps, D1, sex)
      if (w < 1) blend(C1, D1, fists, C1)
    }
    if (w > 0) {
      sample(p.c, a.phase * p.c.n, A1, sex)
      if (f > 0) blend(A1, sample(q.c, a.phase * q.c.n, B1, sex), f, A1)
    }
    if (w <= 0) (out.q.set(C1.q), out.r.set(C1.r))
    else if (w >= 1) (out.q.set(A1.q), out.r.set(A1.r))
    else blend(C1, A1, w, out)
    if (fists > 0.004 && w > 0) over(out, D1, fists * w * (s > 2.4 ? 0.35 : 0.85))
    a.walks = w
    const { down } = f < 0.5 ? p.c : q.c
    // (faster than in the recording a foot leaves the ground sooner)
    const less = s > q.v ? Math.pow(q.v / s, 1.5) : 1
    LEGS.forEach(([, , , at], k) => (contact[k] = inside(a.phase, down[at], down[at + 1] * less)))
    return 'feet'
  }

  // ---- postures of our own: [when, up or down, trunk, legs, arms]
  const keyed = (list) => list.map(([t, r, trunk, legs, arms]) => {
    const p = posture()
    grip(p, 0.35)
    p.r.set([0, bodies[0].hip + r, 0])
    put(p, 'pelvis', trunk * 0.4)
    put(p, 'spine', trunk * 0.35)
    put(p, 'chest', trunk * 0.25)
    put(p, 'head', -trunk * 0.7)
    legs.forEach(([a, o, k, f], i) => {
      const s = i ? 'L' : 'R'
      put(p, 'thigh' + s, a, o)
      put(p, 'shin' + s, -k)
      put(p, 'foot' + s, f)
    })
    arms.forEach(([a, o, k], i) => {
      const s = i ? 'L' : 'R'
      put(p, 'arm' + s, a, o)
      put(p, 'fore' + s, k)
    })
    return [t, p]
  })
  // ---- a jump, as two people did it: up from where you stand, or off one foot on the way
  const jumpOf = (run) => (run > 1.5 ? mirror('bound') : run > 0.5 ? clips.bound : clips.hop),
    STAY = [1, 1],
    BOTH = [2, 2],
    RIGHT = [1, 0],
    LEFT = [0, 1]

  // up onto something: hands on the edge, a pull, one knee over it, and up on your feet
  const CLIMB = keyed([
    [0, 0, -0.05, [[0.1, 0.06, 0.2, -0.1], [0.05, 0.06, 0.15, -0.1]], [[2.2, 0.1, 0.5], [2.2, 0.1, 0.5]]],
    [0.3, 0, -0.1, [[0.35, 0.1, 0.9, -0.5], [0.15, 0.08, 0.35, -0.7]], [[2.0, 0.1, 0.9], [2.0, 0.1, 0.9]]],
    [0.55, 0, -0.42, [[1.35, 0.3, 1.7, -0.3], [0.1, 0.06, 0.4, -0.8]], [[1.2, 0.2, 0.9], [1.2, 0.2, 0.9]]],
    [0.78, -0.26, -0.75, [[1.75, 0.18, 1.9, -0.1], [0.3, 0.06, 1.0, -0.6]], [[0.95, 0.15, 0.35], [0.95, 0.15, 0.35]]],
    [1, 0, -0.08, [[0.12, 0.04, 0.2, 0], [0.1, 0.04, 0.2, 0]], [[0.1, 0.12, 0.3], [0.1, 0.12, 0.3]]],
  ])

  const STAMP = keyed([
    [0, 0, -0.06, [[0.12, 0.08, 0.2, 0], [0.1, 0.08, 0.2, 0]], [[0.15, 0.3, 0.8], [0.15, 0.3, 0.8]]],
    [0.28, 0, -0.1, [[1.62, 0.12, 1.85, -0.1], [0.06, 0.1, 0.12, 0]], [[0.4, 0.75, 1.1], [0.7, 0.7, 1.1]]],
    [0.45, -0.07, -0.26, [[0.42, 0.1, 0.42, 0.05], [0.3, 0.1, 0.55, 0]], [[-0.15, 0.7, 0.8], [0.15, 0.75, 0.9]]],
    [0.62, -0.07, -0.2, [[0.4, 0.1, 0.45, 0.03], [0.3, 0.1, 0.55, 0]], [[0.05, 0.5, 0.8], [0.15, 0.5, 0.8]]],
    [1, 0, -0.06, [[0.12, 0.08, 0.2, 0], [0.1, 0.08, 0.2, 0]], [[0.15, 0.25, 0.6], [0.15, 0.25, 0.6]]],
  ])

  // ---- what else there is to do: each writes a posture and gives back what it is called (a new name: a new movement,
  // and the old one flows into it) and how quickly
  const mine = (name, sex) => clips[sex && clips[name + 'F'] ? name + 'F' : name]
  // recorded moves that lead somewhere: blows, getting up. The way they cover is taken out of the posture, and whoever
  // moves the person takes it over (went); and it is worked out which foot stands when
  const moves = new Map(),
    E1 = posture(),
    WALKS = ['pelvis', 'thighR', 'shinR', 'footR', 'toesR', 'thighL', 'shinL', 'footL', 'toesL'].map((b) => bone[b] * 4)
  function moveOf(name) {
    let m = moves.get(name)
    if (m) return m
    const c = name.endsWith('<') ? mirror(name.slice(0, -1)) : clips[name], { n } = c,
      p = posture(),
      track = [[], []]
    for (let f = 0; f < n; f++) {
      lay(sample(c, f, p, c.sex), c.sex)
      LEGS.forEach(([, , , , b], k) => track[k].push([P[b], P[b + 1], P[b + 2]]))
    }
    const low = min(...track.flat().map((q) => q[1])),
      stands = track.map((list) => list.map((q, f) => {
        const a = list[max(0, f - 1)], b = list[min(n - 1, f + 1)]
        return q[1] < low + 0.05 && (hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) * c.fps) / (min(n - 1, f + 1) - max(0, f - 1)) < 0.75
      }))
    moves.set(name, (m = { name, c, stands, long: (n - 1) / c.fps, x: c.r[(n - 1) * 3], z: c.r[(n - 1) * 3 + 2] }))
    return m
  }
  // how much of its way a move has covered between two moments, in metres: ahead, to the right
  function went(name, t0, t1, sex) {
    const m = moveOf(name), k = (soft(t1 / m.long) - soft(t0 / m.long)) * (bodies[sex].hip / bodies[m.c.sex].hip)
    return [m.x * k, m.z * k]
  }
  // hand or foot goes to a place (in the figure's own space) as far as w: with the knuckles or the sole, not with the joint
  function lead(limb, to, w) {
    const s = limb.at(-1), arm = limb.startsWith('hand'), top = (arm ? 'arm' : 'thigh') + s,
      i = bone[limb] * 3, j = bone[top] * 3,
      x = to[0] - P[j], y = to[1] - P[j + 1], z = to[2] - P[j + 2], l = hypot(x, y, z) || 1,
      tip = (arm ? 0.1 : 0.08) / l,
      dx = to[0] - x * tip - P[i], dy = to[1] - y * tip - P[i + 1], dz = to[2] - z * tip - P[i + 2],
      k = w * min(1, 0.36 / (hypot(dx, dy, dz) || 1))
    reach(top, P[i] + dx * k, P[i + 1] + dy * k, P[i + 2] + dz * k)
  }
  const JOBS = {
    // clip: which move, t: how far into it (seconds), no: which one of many (a new number: it begins anew);
    // aim(): where the fist or the foot is wanted, on the board, or nothing
    move(a, j, sex, dt, out) {
      const m = moveOf(j.clip), { c } = m, f = clamp(j.t * c.fps, 0, c.n - 1), k = (soft(f / (c.n - 1)) * bodies[sex].hip) / bodies[c.sex].hip,
        // (on the run the legs go on running)
        run = soft((Math.abs(a.v) - 1.1) / 1.4)
      sample(c, f, out, sex)
      out.r[0] -= m.x * k
      out.r[2] -= m.z * k
      contact[0] = m.stands[0][Math.round(f)]
      contact[1] = m.stands[1][Math.round(f)]
      a.walks = 0
      if (run > 0 && !j.still) {
        const [r, l] = contact
        onFoot(a, sex, dt, E1)
        if (run < 0.5) (contact[0] = r), (contact[1] = l)
        // (the chest stays turned as the blow wants it)
        const q = out.q
        mul(T4, 0, [-E1.q[0], -E1.q[1], -E1.q[2], E1.q[3]], 0, q, 0)
        between2(T4, 0, [0, 0, 0, 1], 0, T4, 0, run * 0.5)
        for (const b of ['spine', 'chest']) mul(q, bone[b] * 4, T4, 0, q, bone[b] * 4)
        for (const b of WALKS) between2(q, b, q, b, E1.q, b, run)
        for (let i = 0; i < 3; i++) out.r[i] = mix(out.r[i], E1.r[i], run)
      }
      const w = c.hit ? soft((j.t - c.hit + 0.12) / 0.11) * (1 - soft((j.t - c.hit - 0.02) / 0.13)) : 0,
        // (it does not go after what gives way)
        at = w > 0 && j.aim && (j.t < c.hit || !j.met ? (j.met = j.aim()) : j.met)
      j.hands = at && ((_, u, size) => {
        const { x, y, z } = u.o.position, h = u.h ?? u.o.rotation.y, dx = (at[0] - x) / size, dz = (at[2] - z) / size
        lead(c.limb, [dx * cos(h) - dz * sin(h), (at[1] - y) / size, dx * sin(h) + dz * cos(h)], w)
      })
      return j.clip + (j.no || 0)
    },
    // f: −1 … 0 down into your knees and up again, with your feet on the ground; 0 … 1 in the air, from the moment they leave it
    // until they are back; 1 … 2 your knees take it up. run: 0 from where you stand, 1 off the left foot, 2 off the right one;
    // on: 0 … 1 so fast that you come down on one foot in the middle of a step, and run on; fall: 0 … 1 a long way down
    air(a, j, sex, dt, out) {
      const c = jumpOf(j.run), { off, on } = c, f = clamp(j.f, -1, 2), left = j.run < 1.5,
        runs = j.run > 0.5 ? soft(j.on || 0) : 0,
        // (the leg that has pushed you off stays behind you then)
        way = mix(f, 0.42 * (1 - Math.exp(-max(f, 0) / 0.42)), runs)
      sample(c, (f < 0 ? off * (1 + f) : f <= 1 ? mix(off, on, way) : mix(on, (c.n - 1) / c.fps, f - 1)) * c.fps, out, sex)
      if (j.run > 0.5 && runs < 1 && f > 0.1 && f < 1.5) {
        // (not with your hands before your eyes all the way: in front of you, for the balance)
        const h = clips.hop
        sample(h, (f <= 1 ? mix(h.off, h.on, f) : mix(h.on, (h.n - 1) / h.fps, f - 1)) * h.fps, E1, sex)
        over(out, E1, 0.75 * soft((f - 0.1) / 0.4) * (1 - soft((f - 1) / 0.5)) * (1 - runs))
      }
      if (runs > 0 && f > 0.25 && f <= 1) {
        a.stood = false
        a.phase = (left ? 0.07 : 0.57) - (1 - f) * 0.36
        onFoot(a, sex, 0, E1)
        blend(out, E1, soft((f - 0.25) / 0.5) * runs, out)
      }
      if (j.fall > 0.01) {
        // (the arms go round for something to hold on to)
        a.flail = (a.flail || 0) + dt * 8.5
        for (const [s, e, t] of [['R', 1, 0], ['L', -1, 1.9]]) more(out, 'arm' + s, -e * j.fall * (0.75 + 0.3 * sin(a.flail + t)), 0, j.fall * 0.5 * cos(a.flail + t))
      }
      j.stands = f < 0 || f > 1
      // (on the way you push off with one foot and come down on the other: a moment later the first one goes on)
      j.feet = j.run < 0.5 ? (f > 1 ? BOTH : STAY) : f > 1 && f < 1.32 ? STAY : f > 1 === left ? RIGHT : LEFT
      a.walks = 0
      a.leapt = j.run > 0.5 ? (left ? 0.07 : 0.57) + 0.47 * max(0, f - 1) : 0
      // (one jump after the other)
      if (f < (a.flew ?? 2) - 0.4) a.hops = (a.hops || 0) + 1
      a.flew = f
      return (a.hops || 0) & 1 ? 'air' : 'air_'
    },
    // lie: 0 upright in the water … 1 on the way; at: how far through the stroke; fast: 0 breaststroke … 1 crawl
    swim(a, j, sex, dt, out) {
      const c = mine('crawl', sex), t = mine('tread', sex), b = mine('breast', sex), w = soft(j.fast || 0)
      sample(t, j.at * t.n, A1, sex)
      if (w > 0.995) sample(c, j.at * c.n, B1, sex)
      else if (w < 0.005) sample(b, j.at * b.n, B1, sex)
      else blend(sample(b, j.at * b.n, C1, sex), sample(c, j.at * c.n, D1, sex), w, B1)
      blend(A1, B1, soft((j.lie - 0.25) / 0.5), out)
      return 'swim'
    },
    // f: how far; ahead, high: where the edge is from between your feet
    climb(a, j, sex, dt, out) {
      through(CLIMB, j.f, out)
      out.r[1] += bodies[sex].hip - bodies[0].hip
      const w = 1 - soft((j.f - 0.72) / 0.16)
      j.hands = w > 0 && ((sex) => {
        for (const [s, e] of [['R', 1], ['L', -1]]) {
          const i = bone['hand' + s] * 3
          reach('arm' + s, mix(P[i], j.ahead + 0.02, w), mix(P[i + 1], j.high + 0.03, w), mix(P[i + 2], 0.2 * e, w), [-0.5, -0.7, 0.8 * e])
        }
      })
      return 'climb'
    },
    // up with the knee and down with the heel
    stamp(a, j, sex, dt, out) {
      const f = min(1, j.t / 0.66)
      through(STAMP, f, out)
      out.r[1] += bodies[sex].hip - bodies[0].hip
      contact[0] = f < 0.12 || f > 0.44
      contact[1] = true
      return 'stamp' + j.no
    },
    // a movement of ours, as far as `at` (0 … 1)
    clip(a, j, sex, dt, out) {
      const c = mine(j.clip, sex)
      sample(c, j.at * (c.loop ? c.n : c.n - 1), out, sex)
      return j.clip
    },
  }

  // ---- the feet: where the posture puts them, and where they really go ----
  // modes, one for each: 0 it is in the air; 1 it stands, in the middle of a stride, and keeps its place until it is
  // lifted; 2 it stands, and when the body has turned or moved on it takes a step of its own, one foot after the other.
  // (What stands is the ball of the foot: the heel is lifted long before the foot leaves the ground)
  const spots = [new Float32Array(4), new Float32Array(4)] // ahead, up, right, turned
  // (how high ankle and ball are when the foot is flat on the ground)
  const soles = bodies.map((b, sex) => {
    const p = posture()
    p.r[1] = b.hip
    lay(p, sex)
    const long = ['shinR', 'footR'].reduce((l, q) => l + hypot(...[0, 1, 2].map((k) => b.o[bone[q] * 3 + k])), 0)
    return { ankle: P[bone.footR * 3 + 1], toe: P[bone.toesR * 3 + 1], long }
  })
  function plant(u, a, dt, size, modes) {
    const { x: ox, y: oy, z: oz } = u.o.position,
      h = u.h ?? u.o.rotation.y,
      c = cos(h),
      s = sin(h)
    a.down = 0
    LEGS.forEach(([leg, foot, , , ball], k) => {
      const F = a.feet[k], i = bone[foot] * 3, E = spots[k], hip = bone[leg] * 3,
        ax = P[ball], ay = P[i + 1], az = P[ball + 2],
        X = ox + size * (c * ax + s * az), Z = oz + size * (c * az - s * ax)
      const { ankle, toe, long } = soles[u.sex],
        still = modes[k] === 2
      if (modes[k] !== 1 || hypot(F.ox, F.oz) < 0.02 * size) F.gone = false
      let x = X, z = Z, turned = 0, lift = 0,
        stands = modes[k] === 1 && !F.gone
      if (!a.placed) (F.on = false), (F.step = -1), (F.ox = F.oz = F.oh = F.far = 0)
      if (still) {
        const other = a.feet[1 - k]
        if (F.on) {
          const d = hypot(F.x - X, F.z - Z) / size, t = Math.abs(round(F.h - h))
          if ((d > 0.1 || t > 0.62) && other.step < 0 && (other.on || d > 0.3)) {
            F.on = false
            F.step = 0
            F.fx = F.x
            F.fz = F.z
            F.fh = F.h
          }
        } else if (F.step < 0) {
          // it was in the air: down here, or where it belongs
          if (a.placed && ay < ankle + 0.03 && hypot(F.ox, F.oz) < 0.09 * size) {
            F.on = true
            F.x = X + F.ox
            F.z = Z + F.oz
            F.h = h + F.oh
          } else if (a.placed) {
            F.step = 0.25
            F.fx = X + F.ox
            F.fz = Z + F.oz
            F.fh = h + F.oh
          } else (F.on = true), (F.x = X), (F.z = Z), (F.h = h)
        }
        if (F.step >= 0) {
          F.step += dt / 0.27
          const g = soft(F.step), d = hypot(F.fx - X, F.fz - Z) / size
          x = mix(F.fx, X, g)
          z = mix(F.fz, Z, g)
          turned = round(F.fh - h) * (1 - g)
          lift = sin(PI * clamp(F.step, 0, 1)) * min(0.075, 0.025 + d * 0.16)
          if (F.step >= 1) {
            F.step = -1
            F.on = true
            F.x = X
            F.z = Z
            F.h = h
          }
        } else (x = F.x), (z = F.z), (turned = round(F.h - h))
        F.ox = x - X
        F.oz = z - Z
        F.oh = turned
        F.far = hypot(F.ox, F.oz) / size
      } else {
        F.step = -1
        if (stands) {
          if (!F.on) {
            F.on = true
            F.x = X + F.ox
            F.z = Z + F.oz
            F.h = h + F.oh
          }
          x = F.x
          z = F.z
          turned = round(F.h - h)
          const dx = (x - X) / size, dz = (z - Z) / size
          if (hypot(dx, dz) > 0.2 + 0.03 * Math.abs(a.v) || Math.abs(turned) > 0.9) stands = false
          else {
            // (a leg is only so long: for a foot that stands far behind you your hips come down a little, or it is lifted sooner)
            const lx = P[i] - P[hip], ly = P[hip + 1] - P[i + 1], lz = P[i + 2] - P[hip + 2], fx = c * dx - s * dz, fz = s * dx + c * dz,
              l2 = long * long * 0.984, high = Math.sqrt(max(0, l2 - lx * lx - lz * lz)), reaches = Math.sqrt(max(0, l2 - (lx + fx) * (lx + fx) - (lz + fz) * (lz + fz))),
              need = min(ly, high) - reaches
            if (need > 0.045) stands = false
            else a.down = max(a.down, need)
          }
        }
        if (!stands) {
          if (F.on) {
            F.on = false
            F.gone = modes[k] === 1
            F.ox = F.x - X
            F.oz = F.z - Z
            F.oh = round(F.h - h)
            F.far = hypot(F.ox, F.oz) / size
          }
          const e = Math.exp(-(9 + 2 * Math.abs(a.v)) * dt)
          F.ox *= e
          F.oz *= e
          F.oh *= e
          x = X + F.ox
          z = Z + F.oz
          turned = F.oh
          const d = hypot(F.ox, F.oz) / size
          // (a foot that has far to go is lifted on the way)
          if (F.far > 0.05) lift = 0.5 * d * (1 - d / F.far)
        } else (F.ox = x - X), (F.oz = z - Z), (F.oh = turned)
      }
      // (no foot drops out of the air because you have made up your mind)
      if (a.placed) lift = clamp(lift, F.up - 1.3 * dt, F.up + 1.3 * dt)
      F.up = lift
      // (never through the ground, and what stands on it does not hover)
      let high = ay + lift + max(0, ankle * 0.86 - ay, toe - P[ball + 1])
      if (still && F.step < 0) high = min(high, ankle + 0.07)
      // up on the kerb, down in the gutter
      const floor = a.ground ? clamp(a.ground(x, z), oy - 0.34 * size, oy + 0.34 * size) : oy
      F.y = a.placed ? F.y + (floor - F.y) * min(1, dt * 16) : floor
      F.g = (F.y - oy) / size
      const dx = x - ox, dz = z - oz,
        // (from the ball back to the ankle)
        bx = P[i] - ax, bz = P[i + 2] - az, ct = cos(turned), st = sin(turned)
      E[0] = (dx * c - dz * s) / size + bx * ct + bz * st
      E[1] = high + F.g
      E[2] = (dx * s + dz * c) / size + bz * ct - bx * st
      E[3] = turned
    })
    a.behind = spots[0][0] < spots[1][0]
    a.placed = true
  }

  // off the ground: the feet leave it from where they stood, and not from where the recording has them. (Up from where you
  // stand they stay as far apart as they were)
  function loosen(u, a, dt, size, stay) {
    const h = u.h ?? u.o.rotation.y,
      c = cos(h),
      s = sin(h),
      e = Math.exp((stay ? -0.9 : -11) * dt)
    LEGS.forEach(([leg, foot], k) => {
      const F = a.feet[k], i = bone[foot] * 3
      if (!a.placed) F.ox = F.oz = F.oh = 0
      F.on = false
      F.step = -1
      F.ox *= e
      F.oz *= e
      F.oh *= e
      F.y = u.o.position.y
      F.g = 0
      const x = (F.ox * c - F.oz * s) / size, z = (F.ox * s + F.oz * c) / size
      if (Math.abs(x) + Math.abs(z) > 3e-3) reach(leg, P[i] + x, P[i + 1], P[i + 2] + z)
    })
    a.placed = true
  }

  // the figure's own space is another one from now on: it sits on something that moves, or gets up from it. What it shows
  // stays where it is in the picture, and flows from there into whatever comes next
  const RF = new Float32Array(8), QF = [0, 0, 0, 1]
  function reframe(u, size = u.o.scale.x * 0.384 * (u.tall || 1)) {
    const a = u.act, F = a.frame, { position: p, quaternion: q } = u.o
    if (F) {
      QF[0] = -q.x
      QF[1] = -q.y
      QF[2] = -q.z
      QF[3] = q.w
      mul(RF, 0, QF, 0, F, 3)
      folk.turnBy(RF, 4, QF, 0, (F[0] - p.x) / size, (F[1] - p.y) / size, (F[2] - p.z) / size)
      const [dx, dy, dz] = [RF[4], RF[5], RF[6]], k = F[7] / size
      for (const s of [a.last, a.shown]) {
        mul(T4, 0, RF, 0, s.q, 0)
        s.q.set(T4)
        folk.turnBy(RF, 4, RF, 0, s.r[0] * k, s.r[1] * k, s.r[2] * k)
        s.r[0] = RF[4] + dx
        s.r[1] = RF[5] + dy
        s.r[2] = RF[6] + dz
        lay(s, u.sex)
        ;(s === a.last ? a.P0 : a.P).set(P)
      }
    }
    a.at = [p.x, p.y, p.z, u.o.rotation.y, size]
    a.placed = false
    framed(a, u.o, size)
  }
  const framed = (a, { position: p, quaternion: q }, size) => {
    const F = (a.frame ||= new Float64Array(8))
    F[0] = p.x
    F[1] = p.y
    F[2] = p.z
    F[3] = q.x
    F[4] = q.y
    F[5] = q.z
    F[6] = q.w
    F[7] = size
  }
  // nobody has seen it for a while: the next posture is there at once
  function fresh_(u) {
    const a = take(u)
    a.key = null
    a.off.fill(0)
    a.vel.fill(0)
    a.jump = a.placed = false
  }

  // the figure is turned to the left by `by` without anybody seeing it: what it shows is turned back by as much
  function rebase(a, by) {
    const t = [0, -sin(by / 2), 0, cos(by / 2)], c = cos(by), s = sin(by)
    for (const p of [a.shown, a.last]) {
      mul(T4, 0, t, 0, p.q, 0)
      p.q.set(T4)
      const [x, , z] = p.r
      p.r[0] = x * c - z * s
      p.r[2] = z * c + x * s
    }
    a.placed = false
  }

  // arms up before the face
  const COVER = posture()
  grip(COVER, 0.8)
  for (const [s, e] of [['R', 1], ['L', -1]]) {
    put(COVER, 'clav' + s, 0.1, 0.12)
    put(COVER, 'arm' + s, 1.05, -0.02, -0.25)
    put(COVER, 'fore' + s, 2.25 - 0.12 * e, -0.12)
  }

  // ---- a blow meets somebody: it goes (dx, dz) on the board, f: how hard (1: a good punch), high: how high up (metres)
  function struck(u, dx, dz, f, high) {
    const a = u.act, J = a.jolt, h = a.at[3],
      x = dx * cos(h) - dz * sin(h), z = dx * sin(h) + dz * cos(h),
      add = (o, k) => {
        // (what hits the front of a head from the side turns it, too)
        J[o + 3] += z * k * f
        J[o + 4] -= z * k * f * 0.7
        J[o + 5] -= x * k * f
      }
    if (high > 1.4) add(6, 10.5), add(0, 3.4)
    else if (high > 1.12) add(0, 6), add(6, -3)
    // (into the belly: you fold up)
    else add(0, -5.5), add(6, -2)
    a.buckle[1] += f * (high > 1.12 ? 2.4 : 4)
    a.shaken = true
  }

  // ---- once a frame: the posture of somebody with a line of their own ----
  const want = posture(), pose = posture(), modes = [2, 2]
  // a limb that has got into the ground is lifted out of it
  function above(limb, middle, end, tip, low) {
    const s = bone[limb] * 3, m = bone[middle] * 3, e = bone[end] * 3, t = bone[tip] * 3, y = P[e + 1] + max(0, low - P[e + 1], 0.02 - P[t + 1])
    if (P[m + 1] >= 0.05 && y === P[e + 1]) return
    const x = P[e], z = P[e + 2], px = P[m] - (P[s] + x) / 2, pz = P[m + 2] - (P[s + 2] + z) / 2
    reach(limb, x, y, z, [px, max(P[m + 1], 0.06) - (P[s + 1] + y) / 2 + 0.05, pz])
    // (still in it: the middle goes up, whatever it takes)
    if (P[m + 1] < 0.045) reach(limb, x, y, z, [px * 0.35, 0.3, pz * 0.35])
  }
  function update(u, now, dt, size) {
    const a = u.act, { sex } = u,
      j = a.job
    let stands = true,
      key
    // (jump: its place in the picture is reckoned from somewhere else since the last one)
    if (a.jump) {
      a.jump = false
      reframe(u, size)
    }
    modes[0] = modes[1] = 2
    if (j && j.name !== 'feet') {
      key = JOBS[j.name](a, j, sex, dt, want, contact)
      stands = !!j.stands
      if (!stands && j.name !== 'air') a.placed = false
      if (!a.walks) a.stood = true
      if (j.steps) contact.forEach((c, k) => (modes[k] = a.walks > 0.5 ? (c ? 1 : 0) : c ? 2 : 0))
      else if (j.feet) [modes[0], modes[1]] = j.feet
    } else {
      key = onFoot(a, sex, dt, want)
      if (a.walks >= 0.5) contact.forEach((c, k) => (modes[k] = c ? 1 : 0))
    }
    if (key !== a.key) {
      if (a.key) swap(a, want, j?.quick || a.quick || 13)
      a.key = key
      a.quick = 0
    }
    settle(a, want, dt, pose)
    const t = a.last
    a.last = a.shown
    a.shown = t
    t.q.set(pose.q)
    t.r.set(pose.r)
    a.dt = dt
    const hides = soft(follow1(a.cover, a.hides, a.hides ? 15 : 6, dt))
    if (hides > 0.004) over(pose, COVER, hides)
    // the feet belong to the upright body; then it leans
    if (stands) {
      lay(pose, sex)
      plant(u, a, dt, size, modes)
    }
    // leaning: ahead when it goes off, back when it brakes, into the bend
    const lean = follow1(a.tip, a.lean?.[0] || 0, 9, dt), side = follow1(a.roll, a.lean?.[1] || 0, 8, dt)
    if (Math.abs(lean) + Math.abs(side) > 1e-3) {
      const { r } = pose, y = r[1]
      turnMore(pose.q, 0, side, 0, -lean)
      r[0] += y * sin(lean)
      r[2] += y * sin(side)
      r[1] = y * cos(lean) * cos(side)
      more(pose, 'neck', -side * 0.4, 0, lean * 0.45)
    }
    // struck: chest and head are thrown about, and come home again on their springs
    if (a.shaken) {
      const J = a.jolt
      let left = Math.abs(a.buckle[0]) + Math.abs(a.buckle[1]) * 0.1
      for (let i = 0; i < 3; i++)
        for (const [o, k, c] of SPRINGS) {
          J[o + 3 + i] += (-k * J[o + i] - c * J[o + 3 + i]) * dt
          J[o + i] = clamp(J[o + i] + J[o + 3 + i] * dt, -0.95, 0.95)
          left = max(left, Math.abs(J[o + i]) + Math.abs(J[o + 3 + i]) * 0.1)
        }
      more(pose, 'spine', J[0] * 0.45, J[1] * 0.45, J[2] * 0.45)
      more(pose, 'chest', J[0] * 0.55, J[1] * 0.55, J[2] * 0.55)
      more(pose, 'neck', J[6] * 0.5, J[7] * 0.5, J[8] * 0.5)
      more(pose, 'head', J[6] * 0.5, J[7] * 0.5, J[8] * 0.5)
      follow1(a.buckle, 0, 7, dt)
      if (left < 3e-3) {
        a.shaken = false
        J.fill(0)
        a.buckle[0] = a.buckle[1] = 0
      }
    }
    // knees that give, and a foot that stands lower than you
    const low = stands ? min(0, a.feet[0].g, a.feet[1].g) - a.down : 0,
      give = min(1, a.give + max(0, a.buckle[0])),
      sink = follow1(a.sink, low, 14, dt) - 0.2 * give
    if (sink < -1e-3) {
      pose.r[1] += sink
      if (give > 0) {
        pose.r[0] -= 0.05 * give
        more(pose, 'pelvis', 0, 0, -0.32 * give)
        more(pose, 'spine', 0, 0, -0.18 * give)
        more(pose, 'neck', 0, 0, 0.3 * give)
      }
    }
    // where the eyes go
    const l = a.look, yaw = follow1(a.yaw, l ? clamp(l[0], -1.25, 1.25) : 0, 7, dt), nod = follow1(a.nod, l ? clamp(l[1], -0.5, 0.45) : 0, 7, dt)
    if (Math.abs(yaw) + Math.abs(nod) > 2e-3) {
      more(pose, 'chest', 0, yaw * 0.16, 0)
      more(pose, 'neck', 0, yaw * 0.36, nod * 0.4)
      more(pose, 'head', 0, yaw * 0.42, nod * 0.55)
    }
    lay(pose, sex)
    if (stands)
      LEGS.forEach(([leg, foot], k) => {
        const E = spots[k]
        reach(leg, E[0], E[1], E[2])
        if (Math.abs(E[3]) > 1e-3) {
          turnMore(G, bone[foot] * 4, 0, E[3], 0)
          folk.below(bone[foot])
        }
      })
    else if (j.name === 'air') loosen(u, a, dt, size, j.run < 0.5)
    if (j?.hands) j.hands(sex, u, size)
    // getting up: no hand, elbow, knee or foot sinks into the ground on the way
    if (key === 'rise') for (const l of LIMBS) above(...l)
    a.P0.set(a.P)
    a.P.set(P)
    const { x, y, z } = u.o.position
    a.at = [x, y, z, u.h ?? u.o.rotation.y, size]
    framed(a, u.o, size)
    write(live.image.data, a.line * LINE)
    fresh = true
  }
  const SPRINGS = [[0, 120, 11], [6, 190, 13]]
  let fresh = false
  // (after the last of them: over to the card)
  function send(now) {
    while (going.length && going[0][0] < now) free.push(going.shift()[1])
    if (fresh) live.needsUpdate = true
    fresh = false
  }

  return { take, drop, update, send, lined, more, apart, turnMore, swap, follow1, soft, struck, mark, moveOf, went, lead, over, rebase, reframe, anew: fresh_, JOBS, LEGS }
})()
