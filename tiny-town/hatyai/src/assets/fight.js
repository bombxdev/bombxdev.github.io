// ---- when somebody lays hands on people, or a car runs into them ----
// Whoever is struck, thrown over or frightened leaves the way that the town has given them (u.knock tells everybody else)
// and acts for themselves: reels, falls, lies there, gets up, strikes back or runs for their life. When it is over they
// walk back to where they would be by now. Some men fight back, most women run; now and then a friend joins in, and
// people passing by stop and look, or clear off. (Metres and seconds of a person; MAN: how long such a metre is on the board)
const BLOWS = {
  // hurt: out of a hundred, force: 1 is a good punch, at: what it is aimed at, down: how likely it takes them off their
  // feet, flips: afterwards the other foot is ahead
  jab: { hurt: 13, force: 0.8, at: 'head', down: 0 },
  cross: { hurt: 20, force: 1.15, at: 'head', down: 0.05 },
  hook: { hurt: 20, force: 1.15, at: 'head', down: 0.08 },
  upper: { hurt: 26, force: 1.3, at: 'head', down: 0.16 },
  push: { hurt: 18, force: 1.7, at: 'chest', down: 0.55, flips: true },
  kick: { hurt: 30, force: 1.5, at: 'chest', down: 0.55 },
  high: { hurt: 38, force: 1.6, at: 'head', down: 0.85 },
  spin: { hurt: 40, force: 1.9, at: 'chest', down: 0.9 },
}
// (how high up that is)
const HIGH = { head: 1.5, chest: 1.12 }
const brawl = (() => {
  const all = new Map(), // figure -> what it is doing
    { soft, mark, moveOf, went } = acts,
    { P } = folk,
    wrap = (a) => atan2(sin(a), cos(a)),
    any = (list) => list[Math.floor(Math.random() * list.length)],
    maybe = (p) => Math.random() < p
  // what the drive mode lends: you() -> { x, y, z, unit, down, busy } or null, hulls() -> the vehicles around, hurt(blow),
  // swims(record): somebody has fallen into the water, swish(loudness)
  let lent = null,
    turnOf = 0 // (they strike at you one after the other)
  const plain = (clip) => clip.replace('<', ''),
    // the same blow for whoever has the other foot ahead. (These were recorded with the left one ahead …)
    LEFT = new Set(['jab', 'cross', 'push', 'kick', 'high']),
    stanced = (name, side) => (LEFT.has(name) === !!side ? name : name + '<')

  // ---- in and out
  function enter(u) {
    let r = all.get(u)
    if (r) return r
    const a = acts.take(u)
    if (!a) return null
    const { position: p, rotation: e } = u.o,
      h = u.h ?? e.y,
      off = u.side || 0
    r = { u, x: p.x + sin(h) * off, y: floorFor(p.x, p.z, p.y + 0.002), z: p.z + cos(h) * off, h, v: u.v || 0, state: 'stand', t: 0, life: 100, mood: null, home: [p.x, p.y, p.z, e.y], push: [0, 0], cool: 0, no: 0, way: null, lie: 0.5, stay: false }
    u.side = 0
    a.ground = (x, z) => floorFor(x, z, r.y + 0.002)
    a.v = r.v
    all.set(u, r)
    r.k = u.knock = { t0: time, lie: Infinity, own: true, up: true, x: r.x, y: r.y, z: r.z, vx: 0, vz: 0, a: h }
    put(r)
    return r
  }
  // back to whatever the town has them do
  function leave(r) {
    const { u } = r
    all.delete(u)
    if (u.knock === r.k) delete u.knock
    acts.drop(u, time)
    u.h = r.h
    if (r.stray) u.visible = false
  }
  const put = (r) => {
    const { o } = r.u
    o.position.set(r.x, r.y, r.z)
    o.rotation.set(0, r.h, 0)
    r.wx = r.x
    r.wz = r.z
    r.wh = r.h
    r.k.x = r.x
    r.k.y = r.y
    r.k.z = r.z
  }
  // (whoever moves them otherwise has put them somewhere: that is where they go back to)
  const note = (r) => {
    const { position: p, rotation: e } = r.u.o
    if (p.x !== r.wx || p.z !== r.wz || e.y !== r.wh) r.home = [p.x, p.y, p.z, e.y]
  }
  // they stay where they are, whatever the movers say
  function hold() {
    for (const r of all.values()) {
      note(r)
      put(r)
    }
  }
  const go = (r, state) => {
    r.state = state
    r.t = 0
    const a = r.u.act
    a.job = null
    a.rest = null
    a.hides = 0
    a.ready = state === 'fight'
    r.k.up = state !== 'fall' && state !== 'rise'
    STATES[state].begin?.(r, a)
  }

  // ---- on their feet: at v metres a second along h, not into walls, posts or the water. False: there is no way
  // (up and down steps and on terraces as well, but not over the edge of one)
  const open = (r, x, z) => !solid(x, z, true, r.y, false, false) && !stakeNear(x, z, 0.008) && !solids.stuck(x, z, r.y + 0.0125, r.y + 0.049, 0.005) && Math.abs(floorFor(x, z, r.y) - r.y) < 0.03
  function walk(r, v, dt) {
    r.v += clamp(v - r.v, -9 * dt, 6.5 * dt)
    const s = r.v * MAN * dt,
      e = Math.exp(-4.6 * dt),
      nx = r.x + cos(r.h) * s + r.push[0] * MAN * dt,
      nz = r.z - sin(r.h) * s + r.push[1] * MAN * dt
    r.push[0] *= e
    r.push[1] *= e
    let free = true
    if (open(r, nx, nz)) (r.x = nx), (r.z = nz)
    else if (open(r, nx, r.z)) r.x = nx
    else if (open(r, r.x, nz)) r.z = nz
    else free = !open(r, r.x, r.z) && ((r.x = nx), (r.z = nz), true) // (out of a wall they get anyway)
    // round one another, and round you
    for (const q of all.values()) if (q !== r && q.k.up) apart(r, q.x, q.z, 0.0195)
    const you = lent.you()
    if (you && !you.down && Math.abs(you.y - r.y) < 0.04) apart(r, you.x, you.z, 0.0195)
    const f = floorFor(r.x, r.z, r.y + 0.002)
    r.y = Math.abs(f - r.y) > 0.02 ? f : r.y + clamp(f - r.y, -0.14 * dt, 0.14 * dt)
    r.u.act.v = r.v
    return free
  }
  function apart(r, x, z, far) {
    const dx = r.x - x,
      dz = r.z - z,
      l = hypot(dx, dz)
    if (l > far || l < 1e-6) return
    const nx = x + (dx / l) * far,
      nz = z + (dz / l) * far
    if (open(r, nx, nz)) (r.x = nx), (r.z = nz)
  }
  const face = (r, h, dt, rate = 7) => {
    const d = wrap(h - r.h)
    r.h += clamp(d * min(1, dt * 9), -rate * dt, rate * dt)
    return Math.abs(d)
  }
  // their eyes on a place
  function watch(r, x, y, z) {
    const dx = x - r.x,
      dz = z - r.z,
      yaw = wrap(atan2(-dz, dx) - r.h)
    r.u.act.look = Math.abs(yaw) > 2 ? null : [yaw, clamp(atan2(y - r.y - 1.55 * MAN, hypot(dx, dz) || 1), -0.5, 0.4)]
  }

  // ---- what they do next once they have got over it
  function next(r) {
    if (r.stray) return go(r, 'flee')
    if (r.mood === 'fight' && r.life > 18 && lent.you()) return go(r, 'fight')
    go(r, r.mood === 'back' ? 'back' : 'flee')
  }
  const STATES = {
    stand: {
      step(r, a, dt) {
        walk(r, 0, dt)
        if (r.t > 0.3) next(r)
      },
    },
    // struck, but still on their feet
    reel: {
      begin(r, a) {
        a.hides = 1
      },
      step(r, a, dt) {
        if (r.t > 0.38) a.hides = 0
        walk(r, 0, dt)
        const you = lent.you()
        if (you) {
          watch(r, you.x, you.y + 1.5 * MAN, you.z)
          if (r.t > 0.25) face(r, atan2(r.z - you.z, you.x - r.x), dt, 4)
        }
        if (r.t > r.long) next(r)
      },
    },
    fall: {
      step(r, a, dt) {
        const o = r.u.o.position,
          L = a.limp
        limp.step(r.u, dt, world(r))
        r.x = o.x
        r.y = o.y
        r.z = o.z
        r.v = 0
        // into the canal
        if (r.y < LEVEL && r.y + (a.at[4] * (L.X[1] + L.X[4])) / 2 < LEVEL && openWater(r.x, r.z, r.y) > 0) return lent.swims(r)
        // (onto a boat that lies there: it does not hold him for long)
        if (r.t > 1.6 && r.y < LEVEL - 0.02 && openWater(r.x, r.z, r.y) > 0) return lent.swims(r)
        if (L.still > r.lie || r.t > 5) go(r, 'rise')
      },
    },
    rise: {
      begin(r, a) {
        // (it takes them longer the more it hurt)
        r.long = limp.rise(r.u, r.life > 45 ? 1.8 : 1.45)
        r.h = r.u.o.rotation.y
        r.push[0] = r.push[1] = 0
      },
      step(r, a, dt) {
        const j = a.job,
          [x, z] = limp.rose(j, j.t, j.t + dt, r.u.sex),
          nx = r.x + (x * cos(r.h) + z * sin(r.h)) * MAN,
          nz = r.z + (z * cos(r.h) - x * sin(r.h)) * MAN
        if (open(r, nx, nz)) (r.x = nx), (r.z = nz)
        r.y = floorFor(r.x, r.z, r.y)
        r.v = a.v = 0
        j.t += dt
        if (r.t > r.long) next(r)
      },
    },
    // your turn
    fight: {
      begin(r) {
        r.cool = 0.25 + Math.random() * 0.5
        r.bored = 0
      },
      step(r, a, dt) {
        const you = lent.you(),
          dx = you ? you.x - r.x : 0,
          dz = you ? you.z - r.z : 0,
          d = hypot(dx, dz) / MAN
        // you have driven off, or run faster than they care to
        r.bored = !you || d > 6.5 || Math.abs(you.y - r.y) > 0.045 ? r.bored + dt : 0
        if (!you || r.bored > 2.2) {
          if (r.bored > (you ? 2.2 : 0.8)) return go(r, 'back')
          return void walk(r, 0, dt)
        }
        const to = atan2(-dz, dx)
        watch(r, you.x, you.y + (you.down ? 0.2 : 1.5) * MAN, you.z)
        const j = a.job
        if (j) {
          // striking
          const m = moveOf(j.clip),
            hit = m.c.hit / r.quick,
            t1 = j.at + dt,
            [x, z] = went(j.clip, j.at * r.quick, t1 * r.quick, r.u.sex),
            s = (soft(t1 / hit) - soft(j.at / hit)) * r.near + x
          if (j.at < hit * 0.8) face(r, to, dt, 5)
          j.at = t1
          j.t = t1 * r.quick
          r.v = 0
          const nx = r.x + (s * cos(r.h) + z * sin(r.h)) * MAN,
            nz = r.z + (z * cos(r.h) - s * sin(r.h)) * MAN
          if (open(r, nx, nz)) (r.x = nx), (r.z = nz)
          walk(r, 0, dt)
          if (!j.done && t1 >= hit) {
            j.done = true
            const b = BLOWS[plain(j.clip)],
              off = Math.abs(wrap(to - r.h))
            if (!you.down && d < m.c.reach[0] + 0.42 && off < 0.75 && you.air < 0.03) lent.hurt({ ...b, fx: cos(r.h), fz: -sin(r.h), high: HIGH[b.at], by: r })
          }
          if (t1 * r.quick < m.long) return
          if (BLOWS[plain(j.clip)].flips) a.side = 1 - a.side
          a.job = null
          // a second one straight after the first
          r.cool = maybe(0.4) && r.no % 3 ? 0.05 : 0.45 + Math.random() * 0.9
          return
        }
        const best = 1.12
        r.cool -= dt
        // (while you lie there, or somebody else is at it, they wait a step further away)
        const wait = you.down || time < turnOf,
          keep = wait ? 1.75 : best
        if (d > 2.3) {
          face(r, to, dt, 6)
          walk(r, Math.abs(wrap(to - r.h)) < 0.9 ? 3.5 : 0.4, dt)
          return
        }
        face(r, to, dt, 5)
        walk(r, d > keep + 0.14 ? 1.25 : d < keep - 0.3 ? -0.85 : 0, dt)
        if (wait || r.cool > 0 || d > 1.6 || Math.abs(wrap(to - r.h)) > 0.45) return
        const name = any(d > 1.25 ? ['push', 'cross', 'kick'] : ['jab', 'jab', 'cross', 'hook', 'upper', 'push', 'kick']),
          clip = stanced(name, a.side),
          m = moveOf(clip)
        r.quick = 0.88 + Math.random() * 0.12
        r.near = clamp(d - m.c.reach[0] - 0.08, -0.1, 0.45)
        a.job = { name: 'move', clip, t: 0, at: 0, no: ++r.no, stands: true, steps: true, quick: 16, aim: () => mark(you.unit, BLOWS[name].at === 'head' ? 'head' : 'chest') }
        turnOf = time + 0.75
        lent.swish(name === 'push' || name === 'kick' ? 0.3 : 0.2)
      },
    },
    flee: {
      begin(r) {
        r.until = 5.5 + Math.random() * 4
        r.top = (r.life < 50 ? 3.1 : 3.9) + Math.random() * 0.9
        r.think = 0
        r.way = null
      },
      step(r, a, dt) {
        const you = lent.you() || lent.car(),
          from = you || r
        if ((r.think -= dt) < 0) {
          r.think = 0.22 + Math.random() * 0.08
          // which way is free, and leads away from you?
          let best = -9
          const away = atan2(r.z - from.z, from.x - r.x) + PI
          for (let k = 0; k < 14; k++) {
            const h = away + (k * 2 * PI) / 14
            let score = cos(h - away) * 1.1 + (r.way === null ? 0 : cos(h - r.way) * 0.7)
            for (const [l, w] of [[0.03, 2.2], [0.09, 1.2], [0.2, 0.6]]) {
              const x = r.x + cos(h) * l,
                z = r.z - sin(h) * l
              if (!open(r, x, z)) {
                score -= w
                if (l < 0.05) break
              } else if (asphaltAt(x, z) === 2) score -= w * 0.45
            }
            if (score > best) [best, r.to] = [score, h]
          }
          r.way = r.to
        }
        const off = face(r, r.to, dt, 5.5)
        if (!walk(r, r.top * (off > 1.3 ? 0.35 : 1), dt)) r.think = 0
        // (a glance over the shoulder)
        a.look = null
        const far = hypot(r.x - from.x, r.z - from.z)
        if (r.stray ? far > 4.2 || (r.t > 7 && !inSight(r.x, r.z)) || r.t > 25 : r.t > r.until && far > 0.5) r.stray ? leave(r) : go(r, 'back')
      },
    },
    // back to where they were going
    back: {
      step(r, a, dt) {
        const [x, , z, h] = r.home,
          d = hypot(x - r.x, z - r.z) / MAN
        if (d > 7 && !inSight(r.x, r.z) && !inSight(x, z)) return leave(r)
        if (d < 0.16) {
          walk(r, 0, dt)
          if (face(r, h, dt, 4) < 0.3 || r.t > 40) leave(r)
          return
        }
        const off = face(r, atan2(r.z - z, x - r.x) + (r.dodge || 0), dt, 4.5)
        // (something in the way: round it)
        r.dodge = walk(r, min(d > 12 ? 2.6 : 1.7, 0.5 + d * 1.6) * (off > 1 ? 0.3 : 1), dt) ? (r.dodge || 0) * Math.exp(-1.2 * dt) : (r.dodge || (maybe(0.5) ? 0.4 : -0.4)) * (1 + 2 * dt)
        if (r.t > 24) leave(r)
      },
    },
    // people passing by: they stop and look
    gape: {
      step(r, a, dt) {
        walk(r, 0, dt)
        const you = lent.you()
        if (you) {
          watch(r, you.x, you.y + 1.2 * MAN, you.z)
          face(r, atan2(r.z - you.z, you.x - r.x), dt, 3.2)
        }
        if (r.t > r.long) go(r, 'back')
      },
    },
  }
  const hulls = { at: -1, list: null },
    world = (r) => {
      if (hulls.at !== time) (hulls.at = time), (hulls.list = lent.hulls())
      return {
        // (a part of him at height y: what lies under it, and whether it is in a wall)
        floor: (x, z, y = r.y) => floorFor(x, z, y, 0.006),
        solid: (x, z, y = r.y + 0.01) => solid(x, z, false, r.y, false, false) || solids.stuck(x, z, y, y + 0.004, 0.002),
        hulls: hulls.list.filter((b) => b.unit.visible && hypot(b.x - r.x, b.z - r.z) < b.long + 0.075 && Math.abs(b.g - r.y) < 0.08),
        top: (b, u, w) => topAt(b.unit.kind, u, w),
      }
    }

  function step(dt) {
    if (!all.size || !(dt > 0)) return
    for (const r of [...all.values()]) {
      const { u } = r
      if (!u.visible || !u.knock || !u.act) {
        r.stray = false
        leave(r)
        continue
      }
      if (u.knock !== r.k) {
        fell(u)
        continue
      }
      note(r)
      r.t += dt
      STATES[r.state].step(r, u.act, dt)
      if (all.get(u) === r) put(r)
    }
  }

  // ---- what happens to them
  // off their feet. v: [x, up, z] metres a second, hit: a push at some height; stay: how long they lie there
  function down(r, v, hit, { stay = 0.35, tone = 1 } = {}) {
    const { u } = r,
      c = cos(r.h),
      s = sin(r.h),
      ahead = v[0] * c - v[2] * s + (hit ? (hit.x * c - hit.z * s) * 0.5 : 0),
      by = Math.abs(v[0] * s + v[2] * c)
    // (forwards it goes over the feet by itself)
    if (hit && ahead > max(0.3, by * 0.7)) hit = { ...hit, x: hit.x * 0.55, z: hit.z * 0.55 }
    put(r)
    u.act.at = [r.x, r.y, r.z, r.h, u.act.at[4]]
    limp.fall(u, { v, hit, wish: ahead > max(0.3, by * 0.7) ? 1 : ahead < -max(0.3, by * 0.7) ? 0 : 2, tone })
    r.lie = stay
    r.push[0] = r.push[1] = 0
    go(r, 'fall')
    u.act.job = { name: 'limp', quick: 30 }
  }
  // is that a man who strikes back? (decided once)
  const temper = (r) => (r.mood = r.u.sex ? (maybe(0.12) ? 'fight' : 'flee') : maybe(0.48) ? 'fight' : 'flee')
  // a blow lands on somebody: { hurt, force, down, high, fx, fz }. False: there is nobody left to play it
  function struck(u, b, down_ = false) {
    const r = enter(u)
    if (!r) return false
    if (!r.mood || r.mood === 'back') temper(r)
    r.life -= b.hurt * (0.85 + Math.random() * 0.3)
    const force = b.force * (u.sex ? 1.12 : 1)
    if (down_ || r.life <= 0 || maybe(b.down)) {
      // (after that some have had enough)
      const out = r.life <= 0
      if (out) (r.life = 30), (r.mood = 'flee')
      else if (r.mood === 'fight' && maybe(0.25)) r.mood = 'flee'
      const low = b.high < 1.3,
        v = force * (low ? 1.25 : 0.55),
        push = force * (low ? 1.5 : 1.7)
      down(r, [b.fx * v, 0, b.fz * v], { high: b.high, x: b.fx * push, y: 0.2, z: b.fz * push }, { stay: (out ? 2.4 : 0.5) + Math.random() * 0.8, tone: out ? 0.35 : 1 })
      say(u, maybe(0.6) ? 'โอ๊ย!' : null)
    } else {
      acts.struck(u, b.fx, b.fz, force, b.high)
      r.push[0] += b.fx * force * 1.25
      r.push[1] += b.fz * force * 1.25
      r.long = 0.42 + force * 0.16
      if (r.u.act.job) r.u.act.quick = 18
      go(r, 'reel')
      say(u, r.mood === 'fight' ? (maybe(0.55) ? any(['เฮ้ย!', 'มาดิ!', 'อะไรเนี่ย!', 'จะเอาเหรอ!']) : null) : maybe(0.6) ? any(u.sex ? ['ว้าย!', 'ช่วยด้วย!', 'โอ๊ย!'] : ['โอ๊ย!', 'พอแล้วๆ!', 'อย่าทำผม!']) : null)
    }
    crowd_(r)
    return true
  }
  // those who stand by
  function crowd_(r) {
    let friends = 0,
      busy = 0
    for (const q of all.values()) busy++
    for (const u of lent.people()) {
      if (u === r.u || u.knock || all.has(u) || busy > 9) continue
      const p = u.o.position,
        d = hypot(p.x - r.x, p.z - r.z)
      if (d > 0.3) continue
      const roll = Math.random()
      if (!u.sex && !friends && d < 0.13 && roll < 0.3) {
        const q = enter(u)
        if (!q) return
        q.mood = 'fight'
        friends++
        busy++
        go(q, 'fight')
        say(u, any(['เฮ้ย! ทำอะไร!', 'หยุดนะ!', 'อย่าทำเพื่อนผม!']))
      } else if (roll < (u.sex ? 0.75 : 0.35)) {
        const q = enter(u)
        if (!q) return
        q.mood = 'flee'
        busy++
        go(q, 'flee')
        if (maybe(0.3)) say(u, any(u.sex ? ['ว้าย!', 'ช่วยด้วย!'] : ['เฮ้ย!', 'ตีกันแล้ว!']))
      } else {
        const q = enter(u)
        if (!q) return
        q.mood = 'back'
        busy++
        q.long = 3 + Math.random() * 3
        go(q, 'gape')
      }
    }
  }
  // somebody's u.knock was set elsewhere (run over, thrown off, diving out of the way): they fall as bodies fall. False:
  // too far away, or nobody left to play it: knockPose does it then
  function fell(u) {
    const k = u.knock
    if (k.own) return true
    const p = u.o.position
    if (!lent || !focus || hypot(k.x - focus[0], k.z - focus[1]) > 2.6 || time - k.t0 > 0.3) return false
    const old = all.get(u)
    if (!old) delete u.knock
    const r = enter(u)
    if (!r) {
      u.knock = k
      return false
    }
    u.knock = r.k
    if (!old) {
      // (where it happened, whatever its mover says by now)
      r.x = k.x
      r.z = k.z
      r.y = floorFor(k.x, k.z, k.y + 0.002)
    }
    r.mood = r.mood && r.mood !== 'back' ? r.mood : k.mood || 'back'
    if (k.stray) r.stray = true
    const vx = k.vx / MAN,
      vz = k.vz / MAN,
      sp = hypot(vx, vz)
    if (k.reel) {
      acts.struck(u, vx / (sp || 1), vz / (sp || 1), 0.9, 1.3)
      r.push = [vx * 0.5, vz * 0.5]
      r.long = 0.55
      go(r, 'reel')
      u.act.hides = 0
    } else if (k.dive) {
      // on purpose: off with both feet, hands first
      if (k.a !== undefined) r.h = k.a
      const t = min(4.4, sp * 0.55) / (sp || 1)
      down(r, [vx * t, 1.5, vz * t], null, { stay: 0.12 + Math.random() * 0.25 })
      u.act.limp.wish = 1
    } else {
      const t = min(1, 13 / (sp || 1))
      down(r, [vx * 0.72 * t, min(3.2, 0.5 + sp * 0.22), vz * 0.72 * t], { high: 0.55, x: vx * 0.5 * t, y: 0.8, z: vz * 0.5 * t }, { stay: 0.9 + min(2.2, sp * 0.16) + Math.random() * 0.7, tone: 0.28 })
      r.life = min(r.life, 60)
      if (maybe(0.5)) say(u, 'โอ๊ย!')
    }
    put(r)
    return true
  }
  // everybody back to normal (the drive is over)
  function calm() {
    for (const r of [...all.values()]) leave(r)
    for (const b of bubbles) b.el.remove()
    bubbles.length = 0
  }

  // ---- what they shout, for a moment, above their heads
  const bubbles = []
  function say(u, text, secs = 1.5) {
    if (!text) return
    let b = bubbles.find((q) => q.u === u) || bubbles.find((q) => !q.u)
    if (!b) {
      if (bubbles.length > 3) return
      const el = document.createElement('div')
      el.className = 'says'
      ;($('#drivehud') || document.body).append(el)
      bubbles.push((b = { el }))
    }
    b.u = u
    b.until = time + secs
    b.el.textContent = text
  }
  const v = new T.Vector3()
  function talk() {
    for (const b of bubbles) {
      if (!b.u) continue
      const { u } = b
      let show = time < b.until && u.visible && drive
      if (show) {
        if (u.act) v.set(...mark(u, 'head'))
        else v.copy(u.o.position), (v.y += (u.kind?.legs ? 1.65 : 1.9) * MAN)
        v.y += 0.26 * MAN
        const far = v.distanceTo(chase.position)
        v.project(chase)
        show = v.z < 1 && Math.abs(v.x) < 1 && Math.abs(v.y) < 1 && far < 1.6
        if (show) b.el.style.transform = `translate(-50%, -100%) translate(${(((v.x + 1) / 2) * innerWidth).toFixed(1)}px, ${(((1 - v.y) / 2) * innerHeight).toFixed(1)}px) scale(${clamp(0.42 / (far + 0.18), 0.55, 1).toFixed(2)})`
      }
      b.el.classList.toggle('on', !!show)
      if (time > b.until) b.u = null
    }
  }
  return { lend: (o) => (lent = o), enter, hold, step, struck, fell, down, leave, calm, say, talk, go, all, stanced, world, STATES }
})()
