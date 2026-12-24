// ---- the cars around you: they see you, keep their distance, get out of your way and overtake you ----
// Every frame each car within REACH looks along its own road at what is there: the other cars, your car, and you
// when you are on foot. From that it picks how hard to brake or speed up (acc) and the line it wants to drive (goal,
// to the right of the middle of the road as it sees it); driveLanes (motion.js) then drives it there.
const REACH = 4.5,
  SPACE = 0.013, // what they leave between themselves and what they pass: about half a metre
  TOP = 0.78, // the fastest they go, when overtaking
  HURRY = 1.4 // and how much harder they pull away then
let awake = [], // the cars that are looking at you now
  lastHonk = 0
// what of you stands or drives on the streets: { x, z, y, vx, vz, h, long, wide, car, id }. Vehicles that stand about
// without a driver (you left them there) are to be driven round just the same
function yourself() {
  const { body: b, walker: w } = drive,
    out = [{ x: b.x, z: b.z, y: b.g, vx: b.vx, vz: b.vz, h: b.h, long: b.long, wide: b.wide, car: true, id: b }]
  if (w) out.push({ x: w.x, z: w.z, y: w.y, vx: cos(w.h) * w.v, vz: -sin(w.h) * w.v, h: w.h, long: 0.012, wide: 0.012, car: false, id: w })
  for (const f of strays) if (Math.abs(f.x - focus[0]) < REACH && Math.abs(f.z - focus[1]) < REACH) out.push({ x: f.x, z: f.z, y: f.g, vx: f.vx, vz: f.vz, h: f.h, long: f.long, wide: f.wide, car: true, id: f })
  // (and a parked one that was pushed into the road)
  for (const { hit, b } of parked) if (hit) out.push({ x: b.x, z: b.z, y: b.g, vx: b.vx, vz: b.vz, h: b.h, long: b.long, wide: b.wide, car: true, id: b })
  return out
}
// (set up in bodies.js: vehicles without a driver)
const strays = []
// the same thing as seen from a road: how far along, how far right of the middle, how it moves and how big it is.
// A road goes on straight for a little beyond its ends: you can stand on the next piece of the same street
function onto(road, ri, t) {
  const L = road.length
  let [n, off, away] = locate(road, t.x, t.z)
  if (away > 2) return null
  const [x, z, a] = road.at(n),
    c = cos(a),
    s = sin(a)
  if (n < 0.001 || n > L - 0.001) {
    const beyond = (t.x - x) * c - (t.z - z) * s
    n += beyond
    off = (t.x - x) * s + (t.z - z) * c
    away = Math.abs(off)
  }
  if (away > 0.9) return null
  // on a bridge while the road is below it, or the other way round
  if (Math.abs(roadY(x, z) + lift[ri](clamp(n, 0, L)) + 0.15 * LV - t.y) > 0.07) return null
  const turned = Math.abs(sin(t.h - a)),
    straight = Math.abs(cos(t.h - a))
  return {
    t, n, off,
    along: t.vx * c - t.vz * s, // speed in the road's drawing direction
    across: t.vx * s + t.vz * c, // and to its right
    long: t.long * straight + t.wide * turned,
    wide: t.wide * straight + t.long * turned,
  }
}
react = (time, dt) => {
  for (const c of awake) c.near = false
  awake = []
  if (!drive) return
  const [X, Z] = focus,
    you = yourself(),
    byRoad = new Map()
  fillStreets(dt)
  for (const ln of lanes) {
    if (!ln.cars.length || !nearFocus(ln.road.box, REACH)) continue
    for (const c of ln.cars) {
      const p = c.car.o.position
      if (Math.abs(p.x - X) > REACH || Math.abs(p.z - Z) > REACH) {
        c.pass = 0
        continue
      }
      c.near = true
      awake.push(c)
      if (!byRoad.has(ln.road)) byRoad.set(ln.road, [])
      byRoad.get(ln.road).push(c)
    }
  }
  giveWay(time)
  for (const [road, cars] of byRoad) {
    const me = you.map((t) => onto(road, cars[0].ln.ri, t)).filter(Boolean)
    for (const c of cars) if (c.hit <= time) think(c, cars, me, time, dt)
  }
}
// two cars whose ways cross where there are no lights: the one that would get there later waits short of the spot
function giveWay(time) {
  for (let i = 0; i < awake.length; i++)
    for (let j = i + 1; j < awake.length; j++) {
      const a = awake[i],
        b = awake[j]
      if (a.ln.road === b.ln.road) continue
      const p = a.car.o.position,
        q = b.car.o.position,
        dx = q.x - p.x,
        dz = q.z - p.z
      if (Math.abs(dx) > 1.1 || Math.abs(dz) > 1.1 || Math.abs(p.y - q.y) > 0.07) continue
      const ax = cos(a.car.o.rotation.y),
        az = -sin(a.car.o.rotation.y),
        bx = cos(b.car.o.rotation.y),
        bz = -sin(b.car.o.rotation.y),
        turn = ax * bz - az * bx
      if (Math.abs(turn) < 0.35) continue
      // how far each is from the point where their ways cross
      const da = (dx * bz - dz * bx) / turn,
        db = (dx * az - dz * ax) / turn
      if (da < -0.1 || db < -0.1 || da > 1.1 || db > 1.1) continue
      const ta = max(0, da) / max(a.v, 0.05),
        tb = max(0, db) / max(b.v, 0.05)
      if (Math.abs(ta - tb) > 1.3 && min(a.v, b.v) > 0.1) continue
      const later = ta > tb ? a : b,
        away = ta > tb ? da : db
      if (away < 0.14) continue
      later.cross = time + 0.15
      later.crossAt = later.d + away - 0.14
    }
}
// the time to gain `far` on something, starting `v` faster than it and ending `top` faster
function gain(far, v, top) {
  const a = PULL_AWAY * HURRY,
    t1 = max(0, (top - v) / a),
    s1 = v * t1 + (a * t1 * t1) / 2
  if (s1 < far) return t1 + (far - s1) / max(0.02, top)
  return (-v + Math.sqrt(max(0, v * v + 2 * a * far))) / a
}
function think(c, cars, me, time, dt) {
  const { ln, long: HL, wide: HW } = c,
    { dir, L } = ln,
    home = ln.home(c.d, HW),
    [lo, hi, kerb] = ln.room(c.d, HW),
    oneWay = !!town.roadOneway?.[ln.ri]
  // everything else on this road, as seen from this car: how far ahead, how far to the right, its speed along my way
  const seen = []
  for (const q of cars) {
    if (q === c || !q.car.visible) continue
    const same = q.ln.dir === dir,
      ahead = (same ? q.d : L - q.d) - c.d,
      down = q.hit > time
    if (Math.abs(ahead) < 4)
      seen.push({
        q, ahead,
        against: !same,
        side: same ? q.s : -q.s,
        v: (same ? q.v : -q.v) * (down ? 1 : cos(q.turn)),
        across: 0,
        long: q.long,
        wide: q.wide + (q.long - q.wide) * Math.abs(sin(q.turn)),
        down,
      })
  }
  // and the first cars on the next piece of the street
  const next = L - c.d < 2 ? onward(c) : null
  if (next)
    for (const l of next.mates)
      for (const q of l.cars)
        if (q.d < 2 && q.car.visible) seen.push({ q, ahead: L - c.d + q.d, side: q.s, v: q.v * cos(q.turn), across: 0, long: q.long, wide: q.wide, down: q.hit > time })
  const yours = me.map((m) => ({ me: m, ahead: (dir > 0 ? m.n : L - m.n) - c.d, side: dir * m.off, v: dir * m.along, across: dir * m.across, long: m.long, wide: m.wide })),
    all = [...yours, ...seen]
  const red = redAhead(c, time),
    slow = 1 - min(1, c.v / 0.18),
    apart = (k) => k.wide + HW + SPACE,
    // where I will be sideways once I have gone `far` on, steering for a line
    lineAt = (goal, far) => {
      // (it takes a moment to turn in, unless the nose points that way already)
      const most = max(0, far - 0.03 * (1 - clamp((c.turn * Math.sign(goal - c.s)) / 0.35, 0, 1))) * (0.28 + 0.2 * slow)
      return c.s + clamp(goal - c.s, -most, most)
    },
    // is a line free of other cars, beside me and just in front and behind?
    taken = (line, front = 0.32, back = 0.3) => seen.some((k) => Math.abs(k.side - line) < k.wide + HW && (k.v < -0.05 ? k.ahead > -0.2 && k.ahead < front + (c.v - k.v) * 1.1 : k.ahead > -back && k.ahead < front))
  let goal = home,
    pace = c.pace,
    urgent = false
  // ---- overtaking: whatever holds this car up (you, a car you have crashed into, or a slow one if this driver is in
  // a hurry), once it is worth it
  const holds = (k) => (k.me ? k.v < c.pace * 0.92 : k.down || ((c.hurry || k.q.pace < 0.3) && k.v < c.pace * 0.86 && k.v > 0.08))
  let block = null
  for (const k of all) if (k.ahead > 0 && k.ahead < 2.4 && k.v > -0.1 && Math.abs(k.side - home) < apart(k) - 0.008 && (!block || k.ahead < block.ahead)) block = k
  if (block && !holds(block)) block = null
  let passing = null
  if (c.pass) {
    let k = all.find((k) => (c.passOf.t ? k.me?.t.id === c.passOf.t : k.q === c.passOf.q))
    if (!k || k.ahead < -(k.long + HL + 0.06)) {
      // past it. If the next one stands right in front of it, on past that one too: there is no gap to come back to
      k = Math.abs(c.s - home) < 0.04 ? null : inLine(all, home).find((q) => q.ahead > -(q.long + HL + 0.06) && q.ahead < 0.75 && q.v < c.pace * 0.92)
      if (k) c.passOf = k.me ? { t: k.me.t.id } : { q: k.q }
    }
    if (!k) c.pass = 0 // done: back to my own side
    else {
      goal = clamp(k.side + c.pass * apart(k), lo, hi)
      pace = clamp(k.v + 0.24, c.pace * 1.15, TOP)
      const beside = k.ahead < k.long + HL
      // no room to get by any more, or it is faster now: give up. Held up before it had really pulled out: look again
      if ((Math.abs(goal - k.side) < k.wide + HW + 0.002 && !beside) || k.v > pace - 0.04) c.pass = 0
      else if (!beside && c.v < 0.14 && Math.abs(c.s - home) < 0.035 && wayPast(c, k, seen, yours, lo, hi, red, oneWay) !== c.pass) c.pass = 0
      else passing = k
      if (!c.pass) goal = home
    }
    if (!c.pass) c.held = 0
  } else if (block && red > block.ahead + 0.7) {
    const room = block.ahead - block.long - HL
    if (room < 0.26 + max(c.v, c.pace * 0.6) * 1.5) c.held = (c.held || 0) + dt
    c.patience ??= 0.3 + Math.random() * 0.9
    if (c.held > c.patience) {
      const way = wayPast(c, block, seen, yours, lo, hi, red, oneWay)
      if (way) {
        c.pass = way
        c.passOf = block.me ? { t: block.me.t.id } : { q: block.q }
        c.held = 0
        c.patience = null
        passing = block
        goal = clamp(block.side + way * apart(block), lo, hi)
        pace = clamp(block.v + 0.24, c.pace * 1.15, TOP)
      } else if (block.me && c.held > 2.5 && c.v < 0.2) honk(c, time, 4)
    }
  } else c.held = max(0, (c.held || 0) - dt)
  // ---- getting out of your way: you are coming at this car, from the front, from behind or from the side
  for (const k of yours) {
    const room = Math.abs(k.ahead) - k.long - HL,
      need = apart(k)
    // you are crossing my way, or coming in from the side: where, and who gets there first?
    if (Math.abs(k.across) > 0.07 && Math.abs(k.side - c.s) > k.wide + HW) {
      const wide = k.wide + HW,
        far = k.side - c.s,
        t0 = (Math.abs(far) - wide) / Math.abs(k.across), // you reach my line
        t1 = (Math.abs(far) + wide) / Math.abs(k.across), // and have left it again
        spot = k.ahead + k.v * t0 - k.long - HL, // the near edge of the place, from my bumper
        end = k.ahead + k.v * t1 + k.long + HL
      if (far * k.across < 0 && t0 < 1.8 && spot > -0.06 && spot < c.v * (t1 + 0.35) && end > c.v * t0) {
        c.cross = time + 0.2
        c.crossAt = c.d + spot
        if (t0 < 0.9 && spot < 0.5) honk(c, time, 2.2)
      }
    }
    // beside each other and you drift towards it: it gives you room, as far as there is any
    if (room < 0.03) {
      const gap = Math.abs(k.side - c.s) - k.wide - HW,
        away = k.side > c.s ? -1 : 1
      if (gap < 0.03 && k.across * away > 0.02 && !taken(c.s + away * 0.03, 0.2, 0.2)) {
        goal = clamp(c.s + away * 0.05, lo - 0.045 * kerb, oneWay ? hi + 0.02 * kerb : hi)
        urgent = true
      }
      continue
    }
    if (k.ahead > 0) {
      const closing = c.v - k.v
      if (closing < 0.05) continue
      const t = room / closing,
        there = k.side + clamp(k.across * t, -0.4, 0.4) // where you will be, sideways, when I get there
      if (t > 1.9) continue
      if (k.v < -0.05 && min(Math.abs(there - c.s), Math.abs(there - goal)) < need) {
        // head on: aside to where there is room, rather to the kerb, and off the throttle
        const edge = (t < 1 ? 0.062 : 0.035) * kerb,
          from = lo - edge,
          to = oneWay ? hi + edge : hi
        let best = null
        for (const side of [-1, 1]) {
          // as far as the road and the kerb allow, even if that leaves less room than it would like
          const line = clamp(there + side * need, from, to),
            short = need - Math.abs(line - there),
            cost =
              Math.abs(line - c.s) +
              (side > 0 ? 0.03 : 0) +
              (!oneWay && line > 0.02 ? 0.08 : 0) +
              (c.dodge === side && c.dodgeAt > time - 1 ? -0.45 : 0) +
              (short > SPACE - 0.002 ? 0.3 + short * 4 : 0) +
              (taken(line) ? 0.9 : 0)
          if (!best || cost < best.cost) best = { side, line, cost }
        }
        c.dodge = best.side
        c.dodgeAt = time
        goal = best.line
        c.pass = 0
        passing = null
        urgent = true
        pace = min(pace, Math.abs(there - c.s) > k.wide + HW - 0.02 || t > 0.7 ? 0.32 : 0.16)
        honk(c, time, 2.2)
      }
    } else {
      const closing = k.v - c.v,
        horn = k.me.t.id === drive.body && drive.horn
      if (closing < 0.1 || c.pass) continue
      const t = room / closing,
        there = k.side + clamp(k.across * t, -0.2, 0.2)
      if (t > (horn ? 2.6 : 1.35) || min(Math.abs(there - c.s), Math.abs(there - goal)) > need) continue
      // you are coming up fast behind: as much room as the road has, to the left unless you come up on that side.
      // From the right-hand lane it moves over to the left one, if that is free
      const left = k.side >= c.s - 0.02,
        far = left ? lo - (t < 0.9 ? 0.066 : 0.03) * kerb : hi,
        want = left ? max(far, k.side - need) : min(far, k.side + need)
      if (left ? want > c.s : want < c.s) continue
      goal = taken(want, 0.2, 0.25) ? clamp(want, c.s - 0.02, c.s + 0.02) : want
      urgent = t < 0.8
    }
  }
  // ---- room for an oncoming car that is overtaking on my side
  if (!urgent)
    for (const k of seen)
      if (k.against && k.ahead > 0 && k.ahead < 2 && Math.abs(k.side - goal) < k.wide + HW + 0.005) {
        goal = max(lo - 0.02 * kerb, k.side - k.wide - HW - 0.007)
        if (passing && c.pass > 0) goal = max(goal, passing.side + passing.wide + HW + 0.004)
      }
  // ---- a red light close ahead: no cutting in in front of somebody just to brake there
  if (oneWay && !urgent && !c.pass && red < 0.9 && Math.abs(goal - c.s) > 0.012 && all.some((k) => k.ahead < 0 && k.ahead > -0.75 && k.v > 0.04 && Math.abs(k.side - goal) < k.wide + HW))
    goal = clamp(c.s, lo, hi)
  // ---- never sideways into somebody: wait until it has gone past, or fall back behind it
  if (Math.abs(goal - c.s) > 0.012) {
    const way = Math.sign(goal - c.s)
    for (const k of all) {
      if ((k.side - c.s) * way <= 0 || Math.abs(k.side - c.s) - Math.abs(goal - c.s) > k.wide + HW - 0.004) continue
      const both = k.long + HL
      // (what is in line with it, in front or behind, is not in the way)
      if (Math.abs(k.ahead) > both && Math.abs(k.side - c.s) < 0.04) continue
      if (k.ahead > both + 0.03 + max(0, c.v - k.v) * 0.4 || k.ahead < -(both + 0.05 + max(0, k.v - c.v) * 0.8) || k === passing || (urgent && k.me && Math.abs(k.ahead) > both)) continue
      goal = k.side - way * (k.wide + HW + 0.008)
      if ((goal - c.s) * way < 0) goal = c.s
      if (k.v > 0.02 && k.ahead > -0.06) pace = min(pace, max(0.05, k.v - 0.09))
    }
  }
  // ---- how fast: the car in front, you, red lights
  let acc = follow(c.v, pace) * (passing && c.v < pace ? HURRY : 1),
    tight = false
  for (const k of all) {
    if (k.ahead <= 0) continue
    const room = k.ahead - k.long - HL
    if (room > 2.5 || room < -0.06) continue
    const clear = k.wide + HW - 0.003
    // will I still be in line with it when I get there?
    if (room > 0 ? Math.abs(k.side - lineAt(goal, room)) > clear : Math.abs(k.side - c.s) > clear - 0.006) continue
    // behind what it is about to pass it stops where it can still turn out, not right at the bumper
    // And short of a car that is overtaking on this side it leaves it the room to finish
    const rest =
      k === passing ? 0.03 + max(0, clear - Math.abs(k.side - c.s)) / 0.44
      : k.against && k.q.toGo ? 0.06 + k.q.toGo
      : (k.me && Math.abs(k.v) < 0.04) || k.down ? 0.23
      : 0.045
    acc = min(acc, follow(c.v, pace, max(room, 0.002), k.v, rest))
    if (k === passing && room < rest + 0.03 && c.v < 0.01) tight = true
  }
  if (red < 2.5) acc = min(acc, follow(c.v, pace, red + 0.045))
  if (c.cross > time) acc = min(acc, follow(c.v, pace, max(0.002, c.crossAt - c.d), 0, 0.05))
  // you want to get in
  if (c.halt > time) acc = -SLAM
  // stopped too close to turn out after all, and nobody is coming the other way: back off a little if there is room
  // behind, or else turn the nose out on the spot
  if (tight && !seen.some((k) => k.v < -0.02 && k.ahead > -0.2 && k.ahead < 1.2)) c.jam = (c.jam || 0) + dt
  else if (!c.reverse) c.jam = 0
  const stuck = !!passing && c.jam > 0.7
  c.reverse =
    stuck && c.jam < 3 && passing.ahead - passing.long - HL < 0.2 && !all.some((k) => k.ahead < 0 && k.ahead > -(k.long + HL + 0.06) && Math.abs(k.side - c.s) < k.wide + HW)
  // the same for one that has got past, but stands nose to nose with an oncoming car before it is back in its lane
  c.twist = (stuck && !c.reverse) || (!passing && c.stuck > 0.6 && Math.abs(c.s - home) > 0.02 && Math.abs(goal - c.s) > 0.004)
  if (c.reverse) {
    c.jam += dt
    acc = -0.12
  }
  // out of my own lane: how far on until I can be back in it. An oncoming car stops short of that
  c.toGo = 0
  if (Math.abs(c.s - home) > 0.04 || passing)
    for (const k of inLine(all, home)) if (k.ahead > -(k.long + HL) && k.ahead < max(1, c.toGo + 0.5)) c.toGo = k.ahead + k.long + HL + 0.25
  c.acc = acc
  c.goal = goal
  c.swerve = urgent
  c.signal = Math.abs(goal - c.s) > 0.025 && c.v > 0.03 ? Math.sign(goal - c.s) : 0
}
// what goes my way (or stands) along one line, nearest first
const inLine = (list, line) => list.filter((q) => !q.against && Math.abs(q.side - line) < q.wide + 0.03).sort((p, q) => p.ahead - q.ahead)
// is there a way round what is in front? 1: on its right (the usual side here), -1: on its left, 0: not now
function wayPast(c, k, seen, yours, lo, hi, red, oneWay) {
  const { L } = c.ln,
    { long: HL, wide: HW } = c,
    need = k.wide + HW + SPACE,
    pace = clamp(k.v + 0.24, c.pace * 1.15, TOP),
    others = [...seen, ...yours]
  // the end of what I have to get past: somebody right in front of it counts too
  let last = k.ahead + k.long
  for (const q of inLine(others, k.side)) if (q.ahead > k.ahead && q.ahead - q.long < last + 0.45 && q.v < k.v + 0.12) last = q.ahead + q.long
  const stretch = last + HL + 0.16, // how much further than it I have to get
    t = gain(stretch, c.v - k.v, pace - k.v) * (k.v < 0.05 ? 1.3 : 1),
    run = stretch + max(0, k.v) * t,
    end = onward(c) ? Infinity : L - 0.25
  if (c.d + run > end || run > red - 0.1) return 0
  let best = 0,
    cost = Infinity
  for (const side of [1, -1]) {
    const line = k.side + side * need
    if (line < lo - 0.002 || line > hi + 0.002) continue
    // on a two-way street, past the middle is the oncoming side
    const over = !oneWay && line + HW > 0.012
    const taken = others.some((q) => {
      if (q === k) return false
      const beside = q.wide + HW - Math.abs(q.side - line)
      if (beside < 0) return false
      // an oncoming car can move over a little if it has the time
      if (q.v < -0.02) return q.ahead > -0.2 && q.ahead < run - q.v * t + 0.25 && (beside > 0.012 || q.ahead < 0.9)
      if (q.ahead > 0) return q.ahead - q.long - HL < 0.1 || (q.ahead < last + 0.6 && q.v < k.v + 0.1)
      return q.ahead > -0.24 || -q.ahead / max(0.01, q.v - c.v) < 1.4
    })
    if (taken) continue
    const w = Math.abs(line - c.s) + (side < 0 ? 0.03 : 0) + (over ? 0.05 : 0)
    if (w < cost) [best, cost] = [side, w]
  }
  return best
}
// a short toot, not more than one every couple of seconds from all of them together
function honk(c, time, every) {
  if (time - lastHonk < 1.6 || time - (c.honked ?? -9) < every) return
  lastHonk = c.honked = time
  const p = c.car.o.position
  toot?.(hypot(p.x - focus[0], p.z - focus[1]), c.car.kind.name)
}
let toot = null

// ---- the map draws a street as several pieces. While you drive, a car that comes to the end of one goes on along
// the next, if one goes on more or less straight ahead
function onward(c) {
  const { ln } = c
  if (ln.after === undefined) {
    const [x, z, a] = ln.road.at(ln.dir > 0 ? ln.L : 0),
      h = ln.dir > 0 ? a : a + PI
    const list = []
    for (const o of lanes) {
      if (o.road === ln.road || o.L < 0.4 || o.thin !== ln.thin) continue
      const [u, w, b] = o.road.at(o.dir > 0 ? 0 : o.L)
      if (hypot(u - x, w - z) > 0.3 || cos((o.dir > 0 ? b : b + PI) - h) < 0.75) continue
      // from my lane into the one that lies nearest
      const [x1, z1] = ln.road.at(ln.dir > 0 ? ln.L : 0, ln.dir * ln.home(ln.L)),
        [x2, z2] = o.road.at(o.dir > 0 ? 0 : o.L, o.dir * o.home(0))
      list.push([hypot(x1 - x2, z1 - z2), o])
    }
    ln.after = list.sort((p, q) => p[0] - q[0])[0]?.[1] ?? null
  }
  return ln.after
}
// at the end of its road: on to the next piece, where it is exactly now. False: there is none
goOn = (c) => {
  const to = onward(c)
  if (!to) return false
  const { ln } = c,
    p = c.car.o.position,
    [n, off] = locate(to.road, p.x, p.z),
    a = to.road.at(n)[2] + (to.dir > 0 ? 0 : PI),
    turn = a - c.car.o.rotation.y
  ln.cars.splice(ln.cars.indexOf(c), 1)
  c.ln = to
  c.d = max(0.051, to.dir > 0 ? n : to.L - n)
  c.s = to.dir * off
  c.way = a
  c.turn = clamp(atan2(sin(turn), cos(turn)), -1.2, 1.2)
  let i = to.cars.findIndex((q) => q.d < c.d)
  if (i < 0) i = to.cars.length
  to.cars.splice(i, 0, c)
  return true
}

// ---- more cars where you are: the roads are long and the town's cars few, so while you drive some extra ones fill
// the gaps on the streets around you. They come and go out of your sight
const EXTRAS = 56,
  EXTRA_BIKES = 34,
  SPACING = 4.4 // about 180 m between cars in a lane
const spare = [],
  spareBikes = [],
  extras = new Set()
let sinceFill = 9
function fillStreets(dt) {
  sinceFill += dt
  if (sinceFill < 0.35) return
  sinceFill = 0
  const { x: X, z: Z } = chase.position,
    [px, pz] = focus,
    e = chase.matrixWorld.elements,
    far = chase.far,
    slope = Math.tan((chase.fov * PI) / 360) * chase.aspect * 1.15
  // out of sight: beyond the haze, or behind the camera
  const unseen = (x, z, room = 0) => {
    const dx = x - X,
      dz = z - Z,
      d = hypot(dx, dz),
      l = hypot(e[8], e[10]) || 1,
      along = (-dx * e[8] - dz * e[10]) / l,
      across = Math.abs(dx * e[10] - dz * e[8]) / l
    return d > far * 0.86 || (d > 2.5 + room && (along < 0 || across > along * slope + 0.6))
  }
  if (!extras.size && !spare.length)
    for (let i = 0; i < EXTRAS + EXTRA_BIKES; i++) {
      const thin = i >= EXTRAS,
        car = thin ? newBike(Math.random) : newRide(Math.random)
      if (!car) continue
      car.visible = false
      ;(thin ? spareBikes : spare).push(driver(null, car, 0))
    }
  for (const c of extras) {
    const p = c.car.o.position
    if (hypot(p.x - px, p.z - pz) > far + 2 || ((c.stuck > 20 || c.wreck) && unseen(p.x, p.z))) dismiss(c)
  }
  if (!spare.length && !spareBikes.length) return
  // the streets nearest to you first
  const near = []
  for (const ln of lanes) {
    if (ln.L < 3 || !nearFocus(ln.road.box, 9)) continue
    const away = locate(ln.road, px, pz)[2]
    if (away < 9) near.push([away, ln])
  }
  near.sort((p, q) => p[0] - q[0])
  let added = 0
  for (const [away, ln] of near) {
    const stock = ln.thin ? spareBikes : spare
    if (!stock.length) continue
    const reach = away < 1 ? far : 12,
      [n] = locate(ln.road, px, pz),
      here = ln.dir > 0 ? n : ln.L - n,
      from = max(0.2, here - reach),
      to = min(ln.L - 0.2, here + reach)
    // front to back: the cars that are there, and the holes between them
    let last = to + SPACING * 0.5
    const marks = [...ln.cars.map((c) => c.d).filter((d) => d > from - SPACING && d < to + SPACING), from - SPACING * 0.5].sort((p, q) => q - p)
    for (const d of marks) {
      const hole = last - d
      if (hole > SPACING * 1.6) {
        const at = d + SPACING * 0.7 + Math.random() * (hole - SPACING * 1.4)
        if (at > from && at < to) {
          const [x, z] = ln.road.at(ln.dir > 0 ? at : ln.L - at)
          if (unseen(x, z) && !hidden(x, z) && !ln.stops.some((s) => Math.abs(s.d - at) < 0.8)) {
            hire(ln, at, stock.pop())
            if (++added > 6) return
            if (!stock.length) break
          }
        }
      }
      last = d
    }
  }
}
function hire(ln, d, c) {
  Object.assign(c, { ln, d, s: ln.home(d, c.wide), v: c.pace * 0.9, turn: 0, hit: 0, pass: 0, held: 0, near: false, stuck: 0, cross: 0, wreck: false, lastH: undefined })
  let i = ln.cars.findIndex((q) => q.d < d)
  if (i < 0) i = ln.cars.length
  ln.cars.splice(i, 0, c)
  extras.add(c)
  placeCar(c)
}
function dismiss(c) {
  c.ln.cars.splice(c.ln.cars.indexOf(c), 1)
  c.car.visible = false
  extras.delete(c)
  mend?.(c)
  ;(c.car.kind.thin ? spareBikes : spare).push(c)
}
// set in bodies.js: a car as good as new
let mend = null
// back to the map: only the town's own cars stay
sendHome = () => {
  for (const c of [...extras]) dismiss(c)
}
// a car that has reached the end of its road starts again at the beginning: not on top of you
blockedAt = ([x, z]) => !!drive && yourself().some((t) => hypot(t.x - x, t.z - z) < 0.3)
