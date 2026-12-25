// ---- drivers whose vehicle you punch, kick or trample on: some come at you with it, some put their foot down and are
// off, whoever is in the way, the others stop and lean on the horn ----
// The vehicle has left its lane for as long as that takes (bodies.js), but its driver is at the wheel all the same:
// b.mad = { mode, gas (how hard it is pushed on, + or -), brake, steer (the front wheels, left is +), … }; slide() obeys
const rage = (() => {
  const LOCK = 0.62, // as far as the front wheels turn
    GRIP = GRAVITY * 0.85, // how hard a bend can be taken
    wrap = (a) => atan2(sin(a), cos(a)),
    any = (list) => list[Math.floor(Math.random() * list.length)],
    along = (b) => b.vx * cos(b.h) - b.vz * sin(b.h),
    at = [0, 0, 0]
  // from the drive mode: you() -> { x, z, y, on: the vehicle you stand on, off: out of reach, down } or null,
  // horn(b), squeal(b, how much), others() -> the vehicles around
  let lent = null
  const pull = (k) => (k.thin ? 0.26 : k.heavy > 3 ? 0.13 : k.heavy > 1.4 ? 0.18 : 0.22)

  // ---- one more blow against a vehicle of the traffic
  function anger(q, hard = 0.3) {
    if (q.race || q.wreck || !q.car.rider || !lent) return
    const you = lent.you(),
      on = you?.on && you.on === q.car,
      b = q.free,
      m = b?.mad
    q.blows = (q.blownAt > time - 25 ? q.blows || 0 : 0) + 1
    q.blownAt = time
    if (b && (b.sea || b.down || (b.wait === Infinity && !m))) return
    if (m) {
      // (with you on its roof it only wants to shake you off)
      if (m.mode === 'home' || (on && m.mode === 'charge')) start(b, on || Math.random() < 0.4 ? 'bolt' : 'charge', 0.1)
      return
    }
    lent.horn(q.car)
    const roll = Math.random() - (q.blows - 1) * 0.3 - hard * 0.2,
      thin = q.car.kind.thin
    if (roll > 0.68) {
      // this one only swears at you, for now
      q.halt = time + 1.8
      q.toots = 2
      q.tootAt = time + 0.5
      if (Math.random() < 0.6) brawl.say(q.car, any(['เฮ้ย! รถผม!', 'ทำอะไรน่ะ!', 'อย่ายุ่งกับรถ!']))
      cross.add(q)
      return
    }
    const f = b || setFree(q)
    start(f, on || Math.random() < (thin ? 0.75 : 0.45) ? 'bolt' : 'charge', 0.3 + Math.random() * 0.4)
    brawl.say(q.car, Math.random() < 0.6 ? any(f.mad.next === 'charge' ? ['เจอดีแน่!', 'กล้าดียังไง!', 'อย่าหนีนะ!'] : ['คนบ้า!', 'หนีเร็ว!', 'เฮ้ย! อะไรเนี่ย!']) : null)
  }
  // those who lean on the horn
  const cross = new Set()
  function start(b, next, wait) {
    b.wait = Infinity
    b.rest = 0
    b.mad = Object.assign(b.mad || { n: 0, v: along(b), tries: 0, hits: 0, stuck: 0, daze: 0, side: 0, sideAt: 0 }, { mode: 'start', next, t: 0, hold: wait, back: 0, gas: 0, steer: 0, brake: true, got: false, to: null, until: next === 'charge' ? 11 + Math.random() * 4 : 7 + Math.random() * 4 })
  }
  function over(b) {
    b.mad = null
    b.brakes = true
  }

  // ---- at the wheel
  // round to a place: the front wheels for the circle that leads through it
  const aim = (b, x, z) => {
    const dx = x - b.x,
      dz = z - b.z,
      off = wrap(atan2(-dz, dx) - b.h)
    return clamp(Math.atan((2 * sin(clamp(off, -1.5, 1.5)) * b.unit.kind.axles) / max(hypot(dx, dz), 0.06)), -LOCK, LOCK)
  }
  function charge(b, m, dt, you) {
    const v = along(b),
      k = b.unit.kind
    if (!you || you.off || Math.abs(you.y - b.g) > 0.05) m.lost = (m.lost || 0) + dt
    else m.lost = 0
    const dx = you ? you.x - b.x : 0,
      dz = you ? you.z - b.z : 0,
      far = hypot(dx, dz)
    if (m.lost > 0.7 || far > 1.5 || m.t > m.until) return start(b, Math.random() < 0.4 ? 'bolt' : 'home', 0)
    if (you.on === b.unit) return start(b, 'bolt', 0)
    if (you.down && !m.got && far < b.long + 0.09) {
      // got you: on over the hills, or once more
      m.got = true
      m.hits++
      m.left = 0.5 + Math.random() * 0.5
    }
    if (m.got && (m.left -= dt) < 0) return start(b, m.hits < 2 && Math.random() < 0.35 ? 'charge' : 'bolt', 0.9)
    const c = cos(b.h),
      s = sin(b.h),
      u = dx * c - dz * s,
      w = dx * s + dz * c,
      side = w > 0 ? -1 : 1, // (which way you are: left is +)
      R = k.axles / Math.tan(LOCK)
    // against a wall or a post: the other way
    m.stuck = Math.abs(v) < 0.012 && !m.brake ? m.stuck + dt : 0
    if (m.back > 0) {
      m.back -= dt
      if (m.stuck > 0.4 || (Math.abs(atan2(w, u)) < 0.35 && m.back < 0.6)) (m.back = 0), (m.stuck = 0)
      m.brake = v > 0.03
      m.gas = v > -0.13 ? -pull(k) * 0.9 : 0
      m.steer = -side * LOCK * clamp(Math.abs(atan2(w, u)) * 1.6, 0.2, 1)
      return
    }
    // (too close beside it, or behind it: it cannot turn that sharply)
    const tight = (u < b.long * 0.4 || hypot(u, Math.abs(w) - R) < R - b.wide * 0.7) && far > 0.03
    if (m.stuck > 0.4 || (tight && !m.got)) {
      m.back = 0.8 + Math.random() * 0.5
      m.stuck = 0
      m.brake = v > 0.03
      return
    }
    m.brake = false
    m.steer = m.got ? 0 : aim(b, you.x + you.vx * min(0.5, far / 0.3), you.z + you.vz * min(0.5, far / 0.3))
    m.gas = v < (k.thin ? 0.3 : 0.34) ? pull(k) : 0
  }
  // along the lane it belongs to, and round the next corner into another one
  function onward(ln) {
    const [x, z, a] = spot(ln, ln.L, ln.home(ln.L, 0.032), false, [0, 0, 0])
    let best = 2.6,
      to = null
    for (const j of lanes) {
      if (j.thin !== ln.thin || j === ln || j.dead) continue
      const e = j.road.box
      if (x < e[0] - 0.4 || x > e[1] + 0.4 || z < e[2] - 0.4 || z > e[3] + 0.4) continue
      const [n, , far] = locate(j.road, x, z),
        d = j.dir > 0 ? n : j.L - n
      if (far > 0.32 || j.L - d < 0.35) continue
      const turn = Math.abs(wrap(spot(j, min(d + 0.25, j.L), 0, false, at)[2] - a)),
        cost = turn + far * 2 + (j.L - d < 1 ? 0.4 : 0) + Math.random() * 0.5
      if (turn < 2.2 && cost < best) (best = cost), (to = { ln: j, d })
    }
    return to
  }
  function moveOver(c, to, d) {
    forget(c)
    c.ln.cars.splice(c.ln.cars.indexOf(c), 1)
    Object.assign(c, { ln: to, d, s: to.home(d, c.wide), ti: 0, tk: 0, shut: null, pass: 0, held: 0, leaves: null, lastH: undefined })
    let i = to.cars.findIndex((q) => q.d < d)
    if (i < 0) i = to.cars.length
    to.cars.splice(i, 0, c)
  }
  function follow(b, m, top, dt, weave) {
    const { c } = b,
      k = b.unit.kind,
      v = along(b)
    let { ln } = c,
      [n, off, far] = locate(ln.road, b.x, b.z),
      d = ln.dir > 0 ? n : ln.L - n
    // (round the corner)
    if (d > ln.L - 0.5 && !m.to) m.to = onward(ln)
    if (m.to) {
      const j = m.to.ln,
        [n2, off2, far2] = locate(j.road, b.x, b.z),
        d2 = j.dir > 0 ? n2 : j.L - n2
      if (d > ln.L - 0.03 || (Math.abs(j.dir * off2 - j.home(d2, b.wide)) < 0.05 && d2 > m.to.d && Math.abs(wrap(spot(j, d2, 0, false, at)[2] - b.h)) < 1)) {
        moveOver(c, j, d2)
        m.to = null
        ln = j
        ;[n, off, far, d] = [n2, off2, far2, d2]
      }
    }
    const turnedBy = Math.abs(wrap(spot(ln, d, 0, false, at)[2] - b.h)),
      s = ln.dir * off
    // which line? Round whatever is in the way if there is room, but never on the brakes for it
    let line = ln.home(d, b.wide)
    if (weave && (m.sideAt -= dt) < 0) {
      m.sideAt = 0.18
      const [lo, hi] = ln.room(d, b.wide)
      let best = Infinity
      for (const [q, more] of [[0, 0], [-0.085, 0.25], [0.085, 0.3], [-0.17, 0.6], [0.17, 0.6]]) {
        const to = clamp(line + q, lo, hi)
        let cost = more + Math.abs(to - s) * 1.5
        for (const o of ln.mates)
          for (const r of o.cars) {
            if (r === c || !r.car.visible) continue
            const same = o.dir === ln.dir,
              ahead = (same ? r.d : ln.L - r.d) - d,
              reach = 0.3 + v * (same ? 1 : 1.7)
            if (ahead < 0.02 || ahead > reach || Math.abs((same ? r.s : -r.s) - to) > b.wide + r.wide + 0.006) continue
            cost += (same ? 1 : 2) * (1.15 - ahead / reach)
          }
        if (cost < best) (best = cost), (m.side = to - line)
      }
    }
    line += weave ? m.side : 0
    // the place to steer for, and how fast the road lets it go there
    const ahead = 0.1 + max(0, v) * 0.36,
      place = (l) => (d + l > ln.L && m.to ? spot(m.to.ln, m.to.d + d + l - ln.L, m.to.ln.home(m.to.d, b.wide), false, at) : spot(ln, min(d + l, ln.L + 0.3), line, false, at))
    place(ahead)
    m.steer = aim(b, at[0], at[1])
    let most = turnedBy > 1.2 ? 0.1 : top
    for (const l of [0.14, 0.3, 0.55, 0.9]) {
      const bend = Math.abs(wrap(place(l)[2] - b.h))
      if (bend > 0.12) most = min(most, Math.sqrt((GRIP * max(0.1, l * 0.8)) / bend + 0.26 * max(0, l - 0.12)))
    }
    // against a wall, or facing the wrong way: back a little and try again
    m.stuck = Math.abs(v) < 0.01 && !m.brake ? m.stuck + dt : 0
    if (m.back > 0) {
      m.back -= dt
      if (m.stuck > 0.4) m.back = m.stuck = 0
      m.brake = v > 0.03
      m.gas = v > -0.1 ? -pull(k) * 0.8 : 0
      m.steer = -Math.sign(m.steer || 1) * LOCK
      return { s, line, far, turnedBy, d, v }
    }
    if (m.stuck > 0.5) (m.back = 0.9), (m.stuck = 0), m.tries++
    m.brake = v > most + 0.05
    m.gas = v < most ? pull(k) * (weave ? 1.25 : 0.6) : 0
    return { s, line, far, turnedBy, d, v }
  }
  function home(b, m, dt) {
    const { c } = b,
      { s, line, turnedBy, d, v } = follow(b, m, 0.17, dt, false)
    if ((Math.abs(s - line) < 0.028 && turnedBy < 0.3 && m.back <= 0) || (m.t > 9 && turnedBy < 1) || m.tries > 3 || m.t > 16) {
      // an ordinary car of its lane again
      over(b)
      settle(b)
      c.d = clamp(d, 0.051, c.ln.L - 0.051)
      c.s = s
      c.v = clamp(v, 0, 0.3)
      c.blows = 0
      c.honked = time
    }
  }

  // ---- once per frame
  function step(dt) {
    if (!(dt > 0)) return
    for (const q of cross) {
      if (q.free || !(q.toots > 0)) cross.delete(q)
      else if (time > q.tootAt) {
        q.toots--
        q.tootAt = time + 0.35 + Math.random() * 0.4
        lent.horn(q.car)
      }
    }
    for (const b of loose) {
      const m = b.mad
      if (!m) continue
      const { c, unit } = b
      if (!c || c.wreck || b.sea || b.down || !unit.rider) {
        over(b)
        if (c && !c.wreck && !b.sea && !b.down) b.wait = time + 0.5
        continue
      }
      m.t += dt
      const v = along(b),
        far = hypot(b.x - focus[0], b.z - focus[1])
      // (nobody is looking any more)
      if (far > 3.2 && !inSight(b.x, b.z)) {
        over(b)
        mend(c)
        goOut(c, time)
        continue
      }
      // a crash takes the breath away for a moment
      if (Math.abs(v - m.v) > 0.11) (m.daze = 0.35 + Math.random() * 0.4), (m.back = 0)
      m.v = v
      if (m.daze > 0) {
        m.daze -= dt
        m.gas = 0
        m.brake = true
      } else if (m.mode === 'start') {
        m.gas = 0
        m.brake = true
        if (m.t > m.hold) {
          m.mode = m.next
          m.t = 0
          m.sideAt = 0
          if (m.mode !== 'home') lent.squeal(b, 1)
        }
      } else if (m.mode === 'charge') charge(b, m, dt, lent.you())
      else if (m.mode === 'bolt') {
        const you = lent.you()
        follow(b, m, 0.78, dt, true)
        // (with you on the roof: hard to the left and to the right)
        if (you?.on === unit) {
          m.steer = clamp(m.steer + 0.3 * sin(m.t * 5.5), -LOCK, LOCK)
          m.until = max(m.until, m.t + 1.5)
          // (and all of a sudden on the brakes)
          m.slam = (m.slam ?? 2 + Math.random() * 1.6) - dt
          if (m.slam < 0) {
            m.gas = 0
            m.brake = true
            if (m.slam < -0.7 || v < 0.05) m.slam = 1.4 + Math.random() * 1.6
          }
        }
        if (m.t > m.until || m.tries > 3) start(b, 'home', 0)
      } else home(b, m, dt)
      if (b.mad) {
        b.brakes = m.brake
        // (tyres that cry out in a bend or under full power)
        const slip = Math.abs(b.vx * sin(b.h) + b.vz * cos(b.h))
        if (slip > 0.05 && (m.cry = (m.cry || 0) - dt) < 0) (m.cry = 0.5), lent.squeal(b, min(1, slip * 6))
      }
    }
  }
  return { lend: (o) => (lent = o), anger, step, over, start, any: () => [...loose].filter((b) => b.mad), cross }
})()
