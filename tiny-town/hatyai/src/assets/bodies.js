// ---- crashes: the laws of motion for vehicles that hit each other, and what is left of them ----
// A vehicle is a box with a mass: { x, z, h (heading), vx, vz, r (how fast it turns), g (height of the ground), long,
// wide, heavy, inertia, unit (what you see) }. When two of them touch, both get the same push in opposite directions at
// the point where they touch: the lighter one flies further, and one that is hit at a corner spins. A car of the
// traffic that is hit leaves its lane (c.free) and slides on its tyres until it stands; then its driver takes a breath
// and steers back. Units per second: 1 u/s = 150 km/h
const GRAVITY = 9.8 / MPU
function bodyOf(unit, x, z, h, g = floorAt(x, z)) {
  const { long, wide, heavy } = unit.kind
  return { unit, long, wide, heavy, inertia: (heavy * (long * long + wide * wide)) / 3, x, z, h, g, vx: 0, vz: 0, r: 0, deck: deckUnder(x, z, g), t0: 0, wait: 0, brakes: true, c: null, down: 0, rest: 0, mad: null, sus: null }
}
// do two boxes overlap? { nx, nz: which way a has to go, depth, px, pz: the place }
function clash(a, b) {
  const dx = a.x - b.x,
    dz = a.z - b.z,
    far = a.long + b.long + 0.03
  if (Math.abs(dx) > far || Math.abs(dz) > far || Math.abs(a.g - b.g) > 0.07) return null
  const ac = cos(a.h),
    as = sin(a.h),
    bc = cos(b.h),
    bs = sin(b.h)
  let depth = Infinity,
    nx = 0,
    nz = 0
  // along the length and the width of each: is there a gap?
  for (let k = 0; k < 4; k++) {
    // (the coaches of a train: only their sides)
    if ((k === 0 && a.flank) || (k === 2 && b.flank)) continue
    const ux = k === 0 ? ac : k === 1 ? as : k === 2 ? bc : bs,
      uz = k === 0 ? -as : k === 1 ? ac : k === 2 ? -bs : bc,
      d = dx * ux + dz * uz,
      over =
        a.long * Math.abs(ac * ux - as * uz) + a.wide * Math.abs(as * ux + ac * uz) +
        b.long * Math.abs(bc * ux - bs * uz) + b.wide * Math.abs(bs * ux + bc * uz) - Math.abs(d)
    if (over <= 0) return null
    if (over < depth) {
      depth = over
      nx = d < 0 ? -ux : ux
      nz = d < 0 ? -uz : uz
    }
  }
  // (and its engine ploughs whatever stands on the track off to the side that it is more on)
  const nose = a.rails ? a : b.rails ? b : null
  if (nose) {
    const c = cos(nose.h),
      s = sin(nose.h)
    if (Math.abs(nx * c - nz * s) > 0.7) {
      const side = dx * s + dz * c < 0 ? -0.5 : 0.5,
        l = hypot(nx + s * side, nz + c * side)
      nx = (nx + s * side) / l
      nz = (nz + c * side) / l
    }
  }
  // the corners of one that are inside the other
  let px = 0,
    pz = 0,
    n = 0
  for (const [p, q] of [[a, b], [b, a]]) {
    const pc = cos(p.h), ps = sin(p.h), qc = cos(q.h), qs = sin(q.h)
    for (const u of [-1, 1])
      for (const w of [-1, 1]) {
        const x = p.x + pc * u * p.long + ps * w * p.wide,
          z = p.z - ps * u * p.long + pc * w * p.wide,
          ex = x - q.x,
          ez = z - q.z
        if (Math.abs(ex * qc - ez * qs) > q.long + 0.002 || Math.abs(ex * qs + ez * qc) > q.wide + 0.002) continue
        px += x
        pz += z
        n++
      }
  }
  if (n) {
    px /= n
    pz /= n
  } else {
    px = a.x - nx * a.wide
    pz = a.z - nz * a.wide
  }
  return { nx, nz, depth, px, pz }
}
// the push between a and b (b: null = something that does not move). Returns how fast they met
function strike(a, b, { nx, nz, px, pz }) {
  const ax = px - a.x,
    az = pz - a.z,
    bx = b ? px - b.x : 0,
    bz = b ? pz - b.z : 0,
    // the speed of the one against the other right there
    vx = a.vx + a.r * az - (b ? b.vx + b.r * bz : 0),
    vz = a.vz - a.r * ax - (b ? b.vz - b.r * bx : 0),
    vn = vx * nx + vz * nz
  if (vn >= 0) return 0
  const ma = 1 / a.heavy,
    mb = b ? 1 / b.heavy : 0,
    ia = 1 / a.inertia,
    ib = b ? 1 / b.inertia : 0,
    ka = az * nx - ax * nz,
    kb = bz * nx - bx * nz,
    // a gentle bump springs back, in a hard crash the metal swallows it
    e = 0.1 + 0.25 * max(0, 1 + vn * 4),
    j = (-(1 + e) * vn) / (ma + mb + ka * ka * ia + kb * kb * ib),
    // and the scraping along each other
    tx = -nz,
    tz = nx,
    la = az * tx - ax * tz,
    lb = bz * tx - bx * tz,
    jt = clamp(-(vx * tx + vz * tz) / (ma + mb + la * la * ia + lb * lb * ib), -0.3 * j, 0.3 * j),
    jx = j * nx + jt * tx,
    jz = j * nz + jt * tz
  a.vx += jx * ma
  a.vz += jz * ma
  a.r = clamp(a.r + (az * jx - ax * jz) * ia, -9, 9)
  if (b) {
    b.vx -= jx * mb
    b.vz -= jz * mb
    b.r = clamp(b.r - (bz * jx - bx * jz) * ib, -9, 9)
  }
  return -vn
}
// bent metal: where, and how deep. (nx, nz): the way this one was pushed
function dent(b, px, pz, nx, nz, deep) {
  if (deep < 0.004) return
  const c = cos(b.h),
    s = sin(b.h),
    dx = px - b.x,
    dz = pz - b.z,
    pu = nx * c - nz * s,
    pw = nx * s + nz * c,
    k = 1 / b.unit.kind.scale
  let u = clamp(dx * c - dz * s, -b.long, b.long),
    w = clamp(dx * s + dz * c, -b.wide, b.wide)
  // on the skin of the car, on the side that the push came from
  if (Math.abs(pu) > Math.abs(pw)) u = -Math.sign(pu) * b.long
  else w = -Math.sign(pw) * b.wide
  if (b.unit.kind.name === 'saleng' || !b.unit.kind.car) return
  // (a motorcycle is hardly wider than such a dent is deep: it is bent, and stays on its wheels)
  const bent = b.unit.kind.thin ? deep * 0.28 : deep
  addDent(b.unit, u * k, 0.13 + Math.random() * 0.05, w * k, pu, 0.12, pw, 0.17 + deep * 1.5, bent)
  b.unit.damage = (b.unit.damage || 0) + deep
}
// two vehicles that touch. Returns how hard
function meet(a, b, hit) {
  const share = b.heavy / (a.heavy + b.heavy),
    { nx, nz, depth, px, pz } = hit
  shift(a, nx * depth * share, nz * depth * share)
  shift(b, -nx * depth * (1 - share), -nz * depth * (1 - share))
  const hard = strike(a, b, hit)
  if (hard < 0.02) return hard
  const deep = clamp((hard - 0.05) * 0.32, 0, 0.17)
  dent(a, px, pz, nx, nz, deep * min(1.4, 2 * share))
  dent(b, px, pz, -nx, -nz, deep * min(1.4, 2 * (1 - share)))
  if (hard > 0.09) shatter(px, (a.g + b.g) / 2 + 0.018, pz, hard, a.unit, b.unit)
  for (const q of [a, b]) {
    if (q.c) {
      q.wait = max(q.wait, time + clamp(hard * 7, 0.5, 3.5))
      q.brakes = hard > 0.07
      if (hard > 0.15) crashes++
    }
    if (q.unit.kind.thin && hard * (q === a ? share : 1 - share) > (q.mine ? 0.15 : 0.08)) thrown(q, hard)
  }
  return hard
}
let crashes = 0
// into a lamp post, a power pole or a tree: that does not move an inch. Returns how hard
const SNAP = 0.075 // (a traffic sign does: from some 11 km/h on)
function rammed(b, post) {
  if (post.of.sign) {
    const v = -(b.vx * post.nx + b.vz * post.nz)
    if (v > SNAP) {
      const less = 1 - min(0.35, 0.018 / v)
      knockOver(post.of.sign, b.vx, b.vz)
      b.vx *= less
      b.vz *= less
      dent(b, post.px, post.pz, post.nx, post.nz, min(0.035, v * 0.06))
      if (b.unit.kind.thin && v > (b.mine ? 0.24 : 0.12)) thrown(b, v)
      return 0.06 + v * 0.3
    }
  }
  shift(b, post.nx * post.depth, post.nz * post.depth)
  const hard = strike(b, null, post)
  if (hard < 0.06) return hard
  dent(b, post.px, post.pz, post.nx, post.nz, clamp((hard - 0.05) * 0.4, 0, 0.19))
  shatter(post.px, b.g + 0.02, post.pz, hard, b.unit)
  if (b.unit.kind.thin && hard > (b.mine ? 0.15 : 0.08)) thrown(b, hard)
  return hard
}
// moved aside, unless there is a wall
function shift(b, dx, dz) {
  const l = hypot(dx, dz),
    x = b.x + dx + (dx / l) * b.wide,
    z = b.z + dz + (dz / l) * b.wide
  if (l < 1e-7 || b.sea || solid(x, z, 1, b.g, aloft(b), 2) || fenceAt(b.x, b.z, x, z, 0, b.g)) return
  b.x += dx
  b.z += dz
}
// ---- vehicles on the loose: cars of the traffic that were hit, and those left standing about without a driver ----
const loose = new Set()
function setFree(c) {
  const o = c.car.o,
    b = bodyOf(c.car, o.position.x, o.position.z, o.rotation.y, o.position.y - 0.001 * LV)
  b.vx = cos(b.h) * c.v
  b.vz = -sin(b.h) * c.v
  b.c = c
  b.t0 = time
  b.wait = time + 0.3
  c.free = b
  c.hit = Infinity
  c.pass = 0
  c.cross = 0
  c.car.pitch = c.car.lean = c.car.tip = 0
  loose.add(b)
  return b
}
// its driver has recovered: from here on it is an ordinary car of its lane again
function settle(b) {
  const { c, unit } = b
  loose.delete(b)
  if (!c) return
  if (c.race) return rideAgain(c, b)
  c.free = null
  b.mad = null
  unit.back = false
  c.hit = 0
  c.v = 0
  c.stuck = 0
  c.lastH = undefined
  const { ln } = c,
    [n] = locate(ln.road, b.x, b.z)
  c.way = ln.road.at(n)[2] + (ln.dir > 0 ? 0 : PI)
  const turn = c.way - b.h
  c.turn = atan2(sin(turn), cos(turn))
  unit.lean = unit.pitch = unit.tip = unit.foot = 0
}
const CORNER = [[1, 1], [1, -1], [-1, 1], [-1, -1], [1, 0], [-1, 0]]
// a railing in the way of a vehicle, from one place of its corner to the next: fast enough, and it breaks through
// (null then: nothing in the way any more)
const BREAK = 0.15 // (some 22 km/h, straight on)
function railing(b, x0, z0, x1, z1) {
  const hit = fenceAt(x0, z0, x1, z1, 0, b.g)
  if (!hit) return null
  const v = -(b.vx * hit.nx + b.vz * hit.nz)
  if (v < BREAK || b.unit.kind.thin) return hit
  breakFence(hit.f, b.vx, b.vz)
  const less = 1 - 0.05 / v
  b.vx *= less
  b.vz *= less
  dent(b, x0, z0, hit.nx, hit.nz, min(0.05, v * 0.09))
  crunch(0.05 + v * 0.35)
  return null
}
function slide(b, dt) {
  if (b.sea) return plunge(b, dt)
  const sp = hypot(b.vx, b.vz),
    { mad } = b // (somebody furious at the wheel: rage.js)
  if (sp < 0.0015 && Math.abs(b.r) < 0.02 && !mad?.gas && (!b.sus || b.sus.still)) {
    b.vx = b.vz = b.r = 0
    b.rest += dt
    return
  }
  // (one that is only being nudged along is at rest too: its driver need not wait until nobody touches it)
  b.rest = sp < 0.015 && Math.abs(b.r) < 0.15 ? b.rest + dt : 0
  // tyres roll, but do not like to be pushed sideways; on its side a motorcycle just slides
  let c = cos(b.h),
    s = sin(b.h),
    vF = b.vx * c - b.vz * s,
    vL = b.vx * s + b.vz * c
  const down = b.down > 0.5,
    holds = b.sus && !b.sus.on ? 0 : dt, // (in the air no tyre holds)
    gF = GRAVITY * (down ? 0.5 : b.brakes ? 0.68 : 0.08) * holds,
    gL = GRAVITY * (down ? 0.5 : 0.8) * holds,
    k = sp > 1e-4 ? 1 / sp : 0
  if (mad) vF += mad.gas * holds
  vF -= clamp(vF, -gF * (b.brakes ? Math.abs(vF) * k + 0.1 : 1), gF * (b.brakes ? Math.abs(vF) * k + 0.1 : 1))
  if (mad && !b.brakes) {
    // the tyres roll where the front wheels point, as long as they hold
    vL -= clamp(vL * (1 - Math.exp(-16 * dt)), -gL * 1.15, gL * 1.15)
    const hold = (GRAVITY * 0.92) / max(0.02, Math.abs(vF))
    b.r += (clamp((vF * Math.tan(mad.steer)) / b.unit.kind.axles, -hold, hold) - b.r) * (1 - Math.exp(-10 * dt))
  } else {
    vL -= clamp(vL, -gL * (Math.abs(vL) * k + 0.1), gL * (Math.abs(vL) * k + 0.1))
    const gR = ((GRAVITY * 0.7 * b.long * 0.55) / (b.inertia / b.heavy)) * dt
    b.r -= clamp(b.r, -gR, gR)
  }
  b.h += b.r * dt
  b.unit.roll -= ((b.brakes || down ? 0.15 : 1) * vF * dt) / b.unit.kind.roll
  c = cos(b.h)
  s = sin(b.h)
  b.vx = vF * c + vL * s
  b.vz = -vF * s + vL * c
  const nx = b.x + b.vx * dt,
    nz = b.z + b.vz * dt,
    up = aloft(b)
  for (const [u, w] of CORNER) {
    const ox = c * u * b.long + s * w * b.wide,
      oz = -s * u * b.long + c * w * b.wide
    const rail = up ? null : railing(b, b.x + ox, b.z + oz, nx + ox, nz + oz)
    if (!rail && (!solid(nx + ox, nz + oz, 1, b.g, up, 2) || solid(b.x + ox, b.z + oz, 1, b.g, up, 2))) continue
    const n = rail ? [rail.nx, rail.nz] : wallAt(b.x + ox, b.z + oz, nx + ox, nz + oz, b.g, up),
      hard = strike(b, null, { nx: n[0], nz: n[1], px: b.x + ox, pz: b.z + oz })
    if (hard > 0.06) {
      dent(b, b.x + ox, b.z + oz, n[0], n[1], clamp((hard - 0.05) * 0.3, 0, 0.15))
      shatter(b.x + ox, b.g + 0.018, b.z + oz, hard, b.unit)
      crunch(hard * 0.6)
    }
    return
  }
  b.x = nx
  b.z = nz
  for (const find of up ? [] : [stakeHit, wallHit]) {
    const post = find(b)
    if (post) crunch(rammed(b, post) * 0.6)
  }
  b.deck = deckUnder(b.x, b.z, b.g)
  const stands = rides(b, dt)
  // over the edge of a canal
  if (!b.deck && !b.sus?.built && openWater(b.x, b.z) > 0.004) return launch(b, b.slope, b.tilt)
  if (!stands) b.g = b.deck ? b.deck.y : floorAt(b.x, b.z)
  else if (b.sus.hit > 0.09) lands(b)
}
// down from somewhere high
function lands(b) {
  const { hit } = b.sus
  crunch(hit * 1.1)
  if (hit > 0.13) b.unit.damage = (b.unit.damage || 0) + (hit - 0.13) * 1.6
  if (b.unit.kind.thin && hit > (b.mine ? 0.19 : 0.12)) thrown(b, hit)
}
// how a vehicle stands that has one end, or one side, out over the edge of a canal: [along, across], or null
function hangs(x, z, h, g, long, wide) {
  if (!dug.cells.has(cellKey(Math.floor(x), Math.floor(z))) || shoreAt(x, z) > long + 0.02) return null
  const c = cos(h),
    s = sin(h),
    drop = (u, w) => groundY(x + c * u + s * w, z - s * u + c * w, g) < g - 0.03,
    a = drop(long * 0.62, 0) ? -0.15 : drop(-long * 0.62, 0) ? 0.15 : 0,
    q = drop(0, wide * 0.9) ? 0.16 : drop(0, -wide * 0.9) ? -0.16 : 0
  return a || q ? [a, q] : null
}
// once per frame: how they lie, who gets up and drives on
function drawLoose(dt, t = 1) {
  for (const b of loose) {
    const { unit, c, prev } = b,
      o = unit.o,
      x = prev ? mix(prev[0], b.x, t) : b.x,
      z = prev ? mix(prev[1], b.z, t) : b.z,
      fx = cos(b.h) * 0.05,
      fz = -sin(b.h) * 0.05
    if (b.sea) {
      drawSea(b, x, z, prev ? prev[2] + (b.h - prev[2]) * t : b.h, t, dt)
      unit.brake = false
      if (unit.kind.name === 'bike') unit.lean += ((b.fall || 1) * 1.1 - unit.lean) * (1 - Math.exp(-2 * dt))
      // (whoever sat in it climbs out through the window and swims ashore)
      if (c && unit.rider && !c.race && b.sea.in !== null && b.sea.t - b.sea.in > 1.6) bail(b)
      // (nobody looks any more: it is back on the road somewhere else. A racer is back at once)
      if (c && (c.race ? b.sea.t > 2.6 : b.sea.air > 5 && !inSight(b.x, b.z))) {
        mend(c)
        if (!c.race) goOut(c, time)
      }
      continue
    }
    o.position.set(x, b.g + 0.001 * LV, z)
    if (b.sus) {
      const { sus: s } = b
      o.position.y = mix(s.y0, s.y, b.rest ? 1 : t) + 0.001 * LV
      b.slope = mix(s.p0, s.p, b.rest ? 1 : t)
      b.tilt = mix(s.r0, s.r, b.rest ? 1 : t)
    } else if (b.rest < 0.5) {
      const over = hangs(b.x, b.z, b.h, b.g, b.long, b.wide)
      b.slope = over ? over[0] : atan2(groundY(b.x + fx, b.z + fz, b.g) - groundY(b.x - fx, b.z - fz, b.g), 0.1)
      b.tilt = over ? over[1] : tiltAt(b.x, b.z, b.h)[1]
    }
    o.rotation.set(b.tilt || 0, b.h, b.slope || 0)
    unit.brake = !!c
    // hazard lights
    unit.signal = c ? 2 : 0
    if (b.mad) {
      // (its driver at work: the wheels turn, it dips and leans, a motorcycle goes down into the bend)
      const { gas, steer, brake } = b.mad,
        go = b.vx * cos(b.h) - b.vz * sin(b.h),
        side = clamp((b.r * go) / GRAVITY, -0.9, 0.9)
      unit.brake = brake
      unit.back = gas < 0
      unit.signal = 0
      unit.steer += (steer - unit.steer) * (1 - Math.exp(-12 * dt))
      if (unit.kind.name === 'bike') leanInto(unit, -Math.atan(side), dt)
      else {
        unit.lean += (side * 0.055 - unit.lean) * (1 - Math.exp(-6 * dt))
        unit.pitch += ((brake && Math.abs(go) > 0.03 ? -0.035 : clamp(gas * 0.13, -0.03, 0.035)) - unit.pitch) * (1 - Math.exp(-6 * dt))
      }
    } else if (unit.kind.name === 'bike') {
      const to = b.down ? 1.38 * b.fall : c || b.rest < 0.2 ? 0 : -0.17
      unit.lean += (to - unit.lean) * (1 - Math.exp(-(b.down ? 9 : 5) * dt))
    } else {
      unit.lean *= 1 - min(1, dt * 6)
      unit.pitch *= 1 - min(1, dt * 6)
    }
    if (!c) continue
    const wreck = unit.damage > 0.42 && !c.race
    if (wreck && !c.wreck) {
      c.wreck = true
      b.wait = Infinity
    }
    if (b.alone && time > b.alone && b.rest > 0.3) remount(b)
    if (b.rest > 0.3 && time > b.wait && unit.rider && !b.down) settle(b)
  }
  for (const r of thrownOff) if (r.u.visible) follows(r)
}
// ---- whoever sat on the motorcycle: thrown off, gets up again, limps back, picks it up and rides on ----
const thrownOff = []
function thrown(b, hard) {
  const { unit } = b
  if (b.down || b.pal) return // (another player's: their own page says what becomes of them)
  if (unit.kind.name === 'bike') {
    b.down = 1
    // over to the side it is pushed to
    b.fall = b.vx * sin(b.h) + b.vz * cos(b.h) > 0 ? 1 : -1
    b.brakes = true
  }
  if (!unit.rider) return
  unit.rider = false
  b.brakes = true
  if (b.mine) return void (b.mine = hard) // that was you (drive.js)
  if (!flies(b, hard, 0)) return void (b.alone = time + 4) // (nobody left to play them: back on their machine a little later)
  if (unit.kind.name === 'bike') flies(b, hard, 1)
}
// seat 0: whoever rode it, 1: whoever sat behind
function flies(b, hard, seat) {
  const { unit } = b
  if (seat && !riders.aboard(unit)[seat]) return true
  let r = thrownOff.find((q) => !q.u.visible)
  if (!r) {
    const u = thrownOff.length < 10 && walkers.add(0xffffff, 0x2b3a55)
    if (!u) return false
    thrownOff.push((r = { u }))
  }
  const { u } = r,
    sp = hypot(b.vx, b.vz) || 1,
    x = b.x - cos(b.h) * 0.014 * seat, z = b.z + sin(b.h) * 0.014 * seat
  Object.assign(r, { b, seat })
  riders.becomes(u, unit, seat)
  u.visible = true
  u.kind.age = 99
  u.o.rotation.order = 'XYZ'
  u.o.position.set(x, b.g, z)
  u.knock = { t0: time, x, y: b.g, z, vx: b.vx * (0.7 - 0.12 * seat) + (b.vx / sp) * hard * 0.5, vz: b.vz * (0.7 - 0.12 * seat) + (b.vz / sp) * hard * 0.5, a: atan2(b.vz, -b.vx) + 0.5 * seat, lie: 2.2 + Math.random() * 1.4, hop: min(0.06, 0.015 + hard * 0.09), dive: false }
  return true
}
function follows(r) {
  const { u, b } = r,
    side = b.fall || 1,
    k = u.knock
  // (knockPose only gets to those in the picture: out of sight they get up all the same, or the motorcycle would lie
  // in the road for good and the traffic pile up behind it)
  if (k && !k.own && time > k.t0 + k.lie + 2.1) {
    u.o.rotation.x = u.o.rotation.z = 0
    delete u.knock
  }
  // (it lies in the canal: no use waiting beside it)
  if (b.sea && b.sea.in !== null) {
    const x = k ? k.x + k.vx * 0.243 : b.x,
      z = k ? k.z + k.vz * 0.243 : b.z
    if (openWater(x, z) < 0.012 && k) return void u.o.position.set(x, floorAt(x, z), z)
    u.visible = false
    delete u.knock
    return void bail(b, x, z, u)
  }
  // where knockPose brings them back to: beside their machine
  const back = r.seat ? 0.016 : 0
  if (u.knock) return void u.o.position.set(b.x + sin(b.h) * side * -0.02 - cos(b.h) * back, b.g, b.z + cos(b.h) * side * -0.02 + sin(b.h) * back)
  // (the two of them wait for each other)
  if (loose.has(b) && thrownOff.some((q) => q !== r && q.b === b && q.u.visible && q.u.knock)) return
  for (const q of thrownOff) if (q.b === b) q.u.visible = false
  if (loose.has(b)) remount(b)
}
function remount(b) {
  b.unit.rider = true
  b.down = b.alone = 0
  b.wait = time + 0.8
}
// a car as good as new
mend = (c) => {
  if (c.free) {
    for (const r of thrownOff) if (r.b === c.free) r.u.visible = false
    settle(c.free)
  }
  heal(c.car)
  c.wreck = false
}
function heal(u) {
  clearDents(u)
  if (u.trim0 !== undefined) u.trim = u.trim0
  u.trim0 = undefined
  u.damage = u.lean = u.pitch = u.door = u.tip = 0
  u.rider = true
  u.dead = false
  u.signal = 0
}
// everything back in its lane (you have stopped driving)
function calm() {
  for (const b of [...loose]) if (b.c) mend(b.c)
  loose.clear()
  strays.length = 0
  for (const r of thrownOff) r.u.visible = false
  for (const s of stolen.splice(0)) home(s)
  // no dents and no leaning riders on the map
  for (const ln of lanes)
    for (const c of ln.cars) {
      if (c.car.damage) heal(c.car)
      c.car.lean = c.car.pitch = 0
    }
  noParking()
  noStrollers()
  rage.cross.clear()
}
// vehicles you have taken from the traffic: { q, ln: the lane it came from, extra }; they go back when you are done
const stolen = []
function home({ q, ln, extra }) {
  forget(q)
  heal(q.car)
  Object.assign(q, { free: null, wreck: false, hit: 0, v: 0, turn: 0, pass: 0, stuck: 0, lastH: undefined })
  if (extra) {
    q.car.visible = false
    ;(q.car.kind.thin ? spareBikes : spare).push(q)
    return
  }
  q.ln = ln
  q.d = clamp(q.d, 0.05, ln.L - 0.05)
  q.s = ln.home(q.d, q.wide)
  ln.cars.push(q)
  ln.cars.sort((a, b) => b.d - a.d)
}

// ---- glass, chips of paint, sparks, dust and smoke: one cloud of points, there only while there is something ----
const MOTES = 320,
  motes = []
const moteGeo = new T.BufferGeometry()
{
  const list = (n) => new T.BufferAttribute(new Float32Array(MOTES * n), n).setUsage(T.DynamicDrawUsage)
  moteGeo.setAttribute('position', list(3))
  moteGeo.setAttribute('aInk', list(4))
  moteGeo.setAttribute('aSize', list(1)) // in units; below zero: a hard little chip
  moteGeo.boundingSphere = new T.Sphere()
}
const moteMat = new T.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  uniforms: { uHigh: { value: 900 }, uFog: { value: new T.Color() }, uNear: { value: 5 }, uFar: { value: 25 } },
  vertexShader: `attribute vec4 aInk; attribute float aSize; uniform float uHigh, uNear, uFar; varying vec4 vInk; varying float vChip, vFog;
    void main() {
      vec4 p = modelViewMatrix * vec4(position, 1.0);
      vInk = aInk; vChip = step(aSize, 0.0); vFog = smoothstep(uNear, uFar, -p.z);
      gl_Position = projectionMatrix * p;
      gl_PointSize = max(vChip * 1.5, abs(aSize) * uHigh * projectionMatrix[1][1] / max(0.02, -p.z));
    }`,
  fragmentShader: `${PLAINLY}uniform vec3 uFog; varying vec4 vInk; varying float vChip, vFog;
    void main() {
      float r = length(gl_PointCoord - 0.5) * 2.0, a = vChip > 0.5 ? 1.0 : smoothstep(1.0, 0.1, r);
      if (a * vInk.a < 0.01) discard;
      gl_FragColor = vec4(mix(vInk.rgb, uFog, vFog), vInk.a * a);
      #include <colorspace_fragment>
    }`,
})
const cloud = new T.Points(moteGeo, moteMat)
cloud.frustumCulled = cloud.visible = false
cloud.renderOrder = 60
scene.add(cloud)
const moteInk = new T.Color()
// fall: how fast it drops (0: it hangs in the air and spreads), life in seconds
function mote(x, y, z, vx, vy, vz, size, color, life, fall, alpha = 1) {
  // (smoke and dust: smoke.js)
  if (!fall && size > 0.004) return smoke.puff(x, y, z, vx, vy, vz, size * 0.6, color, life, alpha, { grow: 3.4, rise: vy * 0.8, floor: y - 0.03 })
  if (motes.length >= MOTES) motes.shift()
  moteInk.set(color)
  motes.push({ x, y, z, vx, vy, vz, size, r: moteInk.r, g: moteInk.g, b: moteInk.b, life, age: 0, fall, alpha, floor: y - 0.018 })
}
const either = (n) => (Math.random() - 0.5) * 2 * n
function shatter(x, y, z, hard, ...units) {
  const n = min(46, Math.floor(hard * 90)),
    sp = 0.05 + hard * 0.16
  for (let i = 0; i < n; i++) {
    const u = units[i % units.length],
      glassy = i % 3 === 0
    mote(x + either(0.006), y + either(0.008), z + either(0.006), either(sp), 0.04 + Math.random() * sp * 1.1, either(sp), -(0.0008 + Math.random() * 0.0013), glassy ? 0xcfe6ee : i % 3 === 1 && u ? u.paint : 0x25272b, 2.2 + Math.random() * 1.6, 0.3)
  }
  if (hard > 0.16) for (let i = 0; i < min(18, hard * 40); i++) mote(x, y, z, either(sp * 1.9), Math.random() * sp * 1.6, either(sp * 1.9), -0.0007, 0xffc46a, 0.25 + Math.random() * 0.35, 0.3)
  if (hard > 0.12) for (let i = 0; i < min(7, hard * 14); i++) mote(x + either(0.01), y, z + either(0.01), either(0.03), 0.012 + Math.random() * 0.02, either(0.03), 0.02 + Math.random() * 0.02, 0x9c968c, 0.9 + Math.random() * 0.6, 0, 0.32)
}
// smoke out of a broken engine, blacker and thicker the worse it is
function smoulder(u, dt) {
  const { damage, o, kind: k } = u
  if (!(damage > 0.2) || !u.visible || (o.position.y < LEVEL - 0.02 && !dipAt(o.position.x, o.position.z)) || Math.random() > dt * (damage > 0.42 ? 22 : 9)) return
  const x = k.long * 0.72,
    a = o.rotation.y
  mote(o.position.x + cos(a) * x + either(0.008), o.position.y + 0.036, o.position.z - sin(a) * x + either(0.008), either(0.006) + 0.008, 0.03 + Math.random() * 0.014, either(0.006), 0.018 + Math.random() * 0.012, damage > 0.42 ? 0x2a2826 : 0xb9b7b2, 1.5 + Math.random(), 0, damage > 0.42 ? 0.42 : 0.24)
}
function drift(dt) {
  if (!motes.length) return void (cloud.visible = false)
  const { position: p, aInk: k, aSize: s } = moteGeo.attributes
  let n = 0
  for (let i = 0; i < motes.length; i++) {
    const m = motes[i]
    m.age += dt
    if (m.age > m.life) continue
    motes[n] = m
    m.vy -= m.fall * dt
    m.x += m.vx * dt
    m.y += m.vy * dt
    m.z += m.vz * dt
    if (m.wet && m.y < m.floor && m.vy < 0) {
      // (a drop is gone, now and then with a little ring)
      if (Math.random() < 0.12) ring(m.x, m.z, 0.006 + Math.random() * 0.01, 0.8, 0.3)
      continue
    }
    if (m.fall && m.y < m.floor) {
      // chips hop once and lie still
      m.y = m.floor
      m.vy = Math.abs(m.vy) > 0.04 ? -m.vy * 0.35 : 0
      m.vx *= 0.5
      m.vz *= 0.5
    } else if (!m.fall) {
      m.vx *= 1 - dt
      m.vz *= 1 - dt
    }
    const f = m.age / m.life
    p.array.set([m.x, m.y, m.z], n * 3)
    k.array.set([m.r, m.g, m.b, m.alpha * (m.fall ? min(1, (1 - f) * 4) : min(1, f * 8) * (1 - f))], n * 4)
    s.array[n] = m.fall ? m.size : m.size * (1 + f * 2.6)
    n++
  }
  motes.length = n
  moteGeo.setDrawRange(0, n)
  cloud.visible = n > 0
  upload(p, n * 3)
  upload(k, n * 4)
  upload(s, n)
  moteMat.uniforms.uHigh.value = lens.high / 2
  if (scene.fog) {
    moteMat.uniforms.uFog.value.copy(scene.fog.color)
    moteMat.uniforms.uNear.value = scene.fog.near
    moteMat.uniforms.uFar.value = scene.fog.far
  }
}
// the sound of it, and whoever gets out of a car that sinks (set in drive.js)
let crunch = () => {},
  bail = () => {}
