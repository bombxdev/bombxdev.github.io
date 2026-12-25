// ---- boats: long-tails and paddled sampans that go up and down the canals, and the piers where they lie ----
const longtails = vehicle('longtail', 3.5, 0.62, { most: 210, heavy: 1.1, top: 0.34, pull: 0.15, axles: 2, roll: 0.3, seat: [-2.32, 0.5], high: 1.05, close: 14, away: 46, car: false, boat: true, draught: 0.22 * LEN, keen: 1 }),
  sampans = vehicle('sampan', 2.2, 0.42, { most: 240, heavy: 0.35, top: 0.075, pull: 0.078, axles: 1, roll: 0.3, seat: [-1.45, 0.41], high: 0.9, close: 40, away: 46, car: false, boat: true, draught: 0.13 * LEN, keen: 1.15, paddle: true })
const HULLS = [0xc83824, 0x2f7f58, 0x2a5fa8, 0xe0a52a, 0xf1f1ee, 0x1e84a6],
  AWNING = [0xf1f1ee, 0xf1f1ee, 0x2a5fa8, 0x2f7f58, 0xd98a2a]
function newBoat(kind, wear, rnd = random) {
  const one = (list) => list[Math.floor(rnd() * list.length)]
  return kind === longtails ? longtails.add(one(HULLS), one(AWNING), wear) : sampans.add(one([0xc83824, 0x2a5fa8, 0x2f7f58, 0xe0a52a]), one([0x3a6ea8, 0xb3403a, 0x4a7a4a, 0xf1f1ee, 0x6a5a8a]), wear)
}
// ---- the stretches of water where they go ----
// room: how far a hull may go from the middle, to the left and to the right, every quarter of a unit
const ROOM = 0.25,
  courses = []
const everyBoat = () => courses.flatMap((c) => c.boats).concat(adrift)
const lane3 = [0, 0, 0]
for (const { ri, from, to } of dug.reaches) {
  const river = rivers[ri],
    L = to - from
  if (L < 10) continue
  const n = Math.ceil(L / ROOM) + 1,
    dry = (at, w) => {
      river.ride(at, w, lane3)
      const d = shoreAt(lane3[0], lane3[1])
      return d > (shore && !shore.stone ? -0.07 : -0.006)
    },
    room = [-1, 1].map((side) =>
      Float32Array.from({ length: n }, (_, i) => {
        // (out from the middle until the bank comes too high, there or anywhere along a hull that lies there)
        const at = from + min(L, i * ROOM)
        let w = 0
        while (w < 1.2 && !dry(at, side * w)) w += 0.02
        for (const e of [-0.15, -0.075, 0.075, 0.15]) while (w > 0 && dry(clamp(at + e, from, to), side * (w - 0.02))) w -= 0.02
        return max(0, w - 0.02)
      }),
    ),
    mid = [...room[0]].sort((a, b) => a - b)[n >> 1] + [...room[1]].sort((a, b) => a - b)[n >> 1]
  if (mid < 0.2) continue
  const rim = [from, to].map((at) => {
    const [x, z] = river.at(at)
    return Math.abs(x) > W / 2 - 1 || Math.abs(z) > D / 2 - 1
  })
  courses.push({ ri, river, from, to, L, room, wide: mid, rim, box: boxOf(river), boats: [] })
}
const roomAt = (c, n, side) => {
  const r = c.room[side < 0 ? 0 : 1],
    i = clamp(n / ROOM, 0, r.length - 1),
    a = Math.floor(i)
  return mix(r[a], r[min(r.length - 1, a + 1)], i - a)
}
for (const c of courses)
  for (let n = 1.2 + random() * 2; n < c.L - 1; n += 2.6 + random() * 4.2) {
    const tail = c.wide > 0.26 ? random() < 0.56 : random() < 0.36,
      r = random(),
      kind = tail ? longtails : sampans,
      unit = newBoat(kind, tail ? (r < 0.62 ? ABOARD.roof : 0) | (r < 0.5 ? ABOARD.people : r > 0.7 ? ABOARD.goods : 0) : (r < 0.26 ? ABOARD.roof : 0) | (r < 0.5 ? ABOARD.goods : 0) | (r > 0.66 ? ABOARD.people : 0))
    if (!unit) break
    c.boats.push({ unit, c, n, dir: random() < 0.5 ? 1 : -1, s: 0, v: 0, pace: (tail ? 0.085 : 0.036) * (0.8 + random() * 0.55), x: 0, z: 0, h: null, r: 0, turn: null, away: 0, phase: random() * 9, stroke: random() * 6, ox: 0, oz: 0, px: 0, pz: 0, wk: 0, long: kind.long, wide: kind.wide })
  }
// boats that belong to nobody's course: tied up at a pier, or left by you
const adrift = []
// ---- how a hull lies in the water, and what it leaves behind ----
function afloat(b, x, z, h, v, dt) {
  const { unit: u } = b,
    k = u.kind,
    w = b.phase || 0
  b.rise = (b.rise || 0) + (clamp((v / k.top) * 0.075, -0.02, 0.075) - (b.rise || 0)) * (1 - Math.exp(-2 * dt))
  b.bank = (b.bank || 0) + (clamp(-b.r * v * (k.paddle ? 0.3 : 0.9), -0.11, 0.11) - (b.bank || 0)) * (1 - Math.exp(-4 * dt))
  // (at speed the whole hull comes up: the stern no deeper than before, and no water over the boards)
  // (and it heels over a little to the side where somebody leans out with the paddle)
  const heel = (b.heel = (b.heel || 0) + ((b.pull || 0) * (b.over || 0) * 0.045 - (b.heel || 0)) * (1 - Math.exp(-6 * dt))),
    y = drive ? LEVEL - k.draught + max(0, sin(b.rise)) * k.long * 0.8 + Math.abs(b.bank) * k.wide * 0.3 : 0.0012
  u.o.position.set(x, y + (drive ? 0.0011 * sin(time * 1.9 + w) + 0.0006 * sin(time * 3.1 + w * 3) : 0), z)
  u.o.rotation.set(0.02 * sin(time * 1.3 + w) + b.bank + heel, h, 0.007 * sin(time * 1.6 + w * 2) + b.rise, 'YXZ')
}
// the bow wave, off to both sides, and the churned-up water behind the propeller. far: how far you are from it
function wake(b, x, z, h, v, dt) {
  const speed = Math.abs(v),
    k = b.unit.kind
  if (speed < 0.008) return
  b.wk = (b.wk || 0) + speed * dt
  if (b.wk < (k.paddle ? 0.022 : 0.03)) return
  b.wk = 0
  const c = cos(h),
    s = sin(h),
    go = Math.sign(v)
  for (const e of [-1, 1]) {
    // (the wave runs off across, and a little along)
    const nx = s * e * 0.93 + c * go * 0.36,
      nz = c * e * 0.93 - s * go * 0.36,
      u = k.long * 0.45 * go,
      w = k.wide * 0.9 * e
    crest(x + c * u + s * w, z - s * u + c * w, nx, nz, 0.022 + speed * 0.16, 0.007 + speed * 0.022, 0.012 + speed * 0.3, 1.1 + speed * 4.5, min(0.62, 0.2 + speed * 1.9))
  }
  if (k.paddle) return
  const u = -(k.long + 0.092) * go
  if (speed > 0.03) foam(x + c * u, z - s * u, 0.012 + speed * 0.09, 0.9 + speed * 5, min(0.8, 0.3 + speed * 2.4))
  // (what the propeller throws up)
  if (speed > 0.15) for (let i = 0; i < 3; i++) drop(x + c * u, LEVEL + 0.002, z - s * u, -c * 0.05 + either(0.03), 0.05 + Math.random() * speed * 0.32, s * 0.05 + either(0.03), 0.0024 + Math.random() * 0.004)
}
// ---- two hulls, or a hull and somebody in the water ----
const RIBS = [-0.84, -0.42, 0, 0.42, 0.84]
// where they touch: { nx, nz: away from b, deep, at: how far along a that is }, or null
function hullsMeet(a, b, room = 0) {
  const far = a.long + b.long + room
  if (Math.abs(a.x - b.x) > far || Math.abs(a.z - b.z) > far) return null
  let best = null
  const r = a.wide + b.wide + room,
    ca = cos(a.h),
    sa = sin(a.h),
    cb = cos(b.h),
    sb = sin(b.h)
  for (const p of a.long > a.wide * 2 ? RIBS : [0])
    for (const q of b.long > b.wide * 2 ? RIBS : [0]) {
      const dx = a.x + ca * a.long * p - b.x - cb * b.long * q,
        dz = a.z - sa * a.long * p - b.z + sb * b.long * q,
        // (a hull is thinner towards its ends)
        d = hypot(dx, dz) || 1e-6,
        deep = r - (Math.abs(p) > 0.8 ? a.wide * 0.55 : 0) - (Math.abs(q) > 0.8 ? b.wide * 0.55 : 0) - d
      if (deep > 0 && (!best || deep > best.deep)) best = { nx: dx / d, nz: dz / d, deep, at: a.long * p }
    }
  return best
}
// keeps a free hull in the water: off the walls and banks, off the piers, and inside the map. Returns how hard it hit
function fend(b) {
  let hard = 0
  const c = cos(b.h),
    s = sin(b.h),
    back = (nx, nz, deep, u) => {
      b.x += nx * deep
      b.z += nz * deep
      const v = b.vx * nx + b.vz * nz
      if (v >= 0) return
      hard = max(hard, -v)
      b.vx -= nx * v * 1.25
      b.vz -= nz * v * 1.25
      // (turned along the wall)
      b.r += clamp((c * nz + s * nx) * -u * 90 * -v, -0.35, 0.35)
    }
  for (const [u, w] of [[1, 0], [-1, 0], [0.7, 0.8], [0.7, -0.8], [-0.7, 0.8], [-0.7, -0.8], [0, 1], [0, -1]]) {
    const at = u * b.long,
      x = b.x + c * at + s * w * b.wide,
      z = b.z - s * at + c * w * b.wide,
      pier = pierPush(x, z)
    if (pier) back(pier[0], pier[1], min(pier[2], 0.01), at)
    const d = shoreAt(x, z),
      over = d - (shore && !shore.stone ? -0.068 : -0.003)
    if (over <= 0) continue
    const [nx, nz] = d > 0.4 ? [0, 0] : ashoreFrom(x, z)
    back(-nx, -nz, min(over, 0.012), at)
  }
  // the end of the map: a row of floats lies across the river there
  const X = W / 2 - 0.62,
    Z = D / 2 - 0.62
  if (Math.abs(b.x) > X) back(-Math.sign(b.x), 0, min(0.02, Math.abs(b.x) - X), 0)
  if (Math.abs(b.z) > Z) back(0, -Math.sign(b.z), min(0.02, Math.abs(b.z) - Z), 0)
  return hard
}
// everything afloat near a point, other than one of them
function* boatsNear(x, z, r, not = null) {
  for (const c of courses) {
    const b = c.box
    if (b[0] - r > x || b[1] + r < x || b[2] - r > z || b[3] + r < z) continue
    for (const o of c.boats) if (o !== not && o.unit.visible && Math.abs(o.x - x) < r && Math.abs(o.z - z) < r) yield o
  }
  for (const o of adrift) if (o !== not && Math.abs(o.x - x) < r && Math.abs(o.z - z) < r) yield o
}
// yours, or one that drifts, runs into the others. Returns how hard
function bumpBoats(b) {
  let hard = 0
  for (const o of boatsNear(b.x, b.z, 0.4, b)) {
    const hit = hullsMeet(b, o)
    if (!hit) continue
    const { nx, nz, deep } = hit,
      mine = b.unit.kind.heavy,
      theirs = o.unit.kind.heavy * (o.tie ? 3 : 1),
      share = theirs / (mine + theirs),
      ovx = o.c ? cos(o.h) * o.v + o.px : o.vx,
      ovz = o.c ? -sin(o.h) * o.v + o.pz : o.vz,
      v = (b.vx - ovx) * nx + (b.vz - ovz) * nz
    b.x += nx * deep * share
    b.z += nz * deep * share
    const push = v < 0 ? -v * 1.3 : 0
    if (o.c) {
      o.ox -= nx * deep * (1 - share)
      o.oz -= nz * deep * (1 - share)
      o.px -= nx * push * (1 - share)
      o.pz -= nz * push * (1 - share)
      if (push > 0.02) o.v *= 0.4
    } else {
      o.x -= nx * deep * (1 - share)
      o.z -= nz * deep * (1 - share)
      o.vx -= nx * push * (1 - share)
      o.vz -= nz * push * (1 - share)
    }
    b.vx += nx * push * share
    b.vz += nz * push * share
    hard = max(hard, push * 0.8)
  }
  return hard
}
// ---- the boats of the town, once a frame ----
let sailed = null
function sail(now) {
  const dt = clamp(now - (sailed ?? now), 0, 0.1)
  sailed = now
  for (const c of courses) if (nearFocus(c.box, 4)) for (const b of c.boats) onCourse(b, c, now, dt)
  for (const b of adrift) if (!focus || Math.abs(b.x - focus[0]) + Math.abs(b.z - focus[1]) < 24) drifting(b, dt)
}
// what you are in the water, for them
const youAfloat = () => {
  if (!drive) return null
  const b = drive.mode === 'car' ? drive.body : drive.walker
  return drive.mode === 'car' ? (b.sea || b.unit.kind.boat ? b : null) : b?.swim ? Object.assign(b, { long: 0.012, wide: 0.012 }) : null
}
function onCourse(b, c, now, dt) {
  const { unit: u, unit: { kind: k } } = b
  if (b.away) {
    // beyond the edge of the map: it comes back after a while
    if (now < b.away) return
    b.away = 0
    b.dir = -b.dir
    b.s = roomAt(c, b.n, b.dir) * 0.4
    b.h = null
  }
  // the stream keeps them apart: sampans near the bank, long-tails nearer the middle, everybody on the right
  const side = b.dir,
    ahead = clamp(b.n + b.dir * 0.3, 0, c.L),
    room = min(roomAt(c, b.n, side), roomAt(c, clamp(b.n - b.dir * 0.24, 0, c.L), side), roomAt(c, ahead, side), roomAt(c, clamp(b.n + b.dir * 0.6, 0, c.L), side)) - k.wide - 0.006
  let to = min(room, room * (k.paddle ? 0.92 : 0.46) + 0.004),
    want = b.pace,
    lead = null,
    gap = 9
  for (const o of c.boats) {
    if (o === b || o.away || o.dir !== b.dir) continue
    const d = (o.n - b.n) * b.dir
    if (d > 0 && d < 1.4 && d < gap && Math.abs(o.s - b.s) < k.wide + o.unit.kind.wide + 0.005) [lead, gap] = [o, d]
  }
  if (lead) want = min(want, max(0, lead.v + (gap - k.long - lead.unit.kind.long - 0.05) * 0.7))
  // you, in the way: slower, and round you
  const you = b.h !== null && youAfloat()
  if (you) {
    const dx = you.x - b.x,
      dz = you.z - b.z,
      f = cos(b.h) * dx - sin(b.h) * dz,
      w = sin(b.h) * dx + cos(b.h) * dz
    if (f > 0 && f < 0.9 && Math.abs(w) < k.wide + you.wide + 0.03) {
      to = clamp(b.s - (Math.sign(w) || 1) * 0.12, -roomAt(c, b.n, -side) + k.wide + 0.01, room)
      want = min(want, max(0, (f - k.long - you.long - 0.03) * 0.8))
    }
  }
  if (now - (b.hit || -9) < 2) want *= 0.3
  b.v += clamp(want - b.v, -0.12 * dt, (k.paddle ? 0.02 : 0.05) * dt)
  let x, z, h
  if (b.turn) {
    // round at the end of the water: slowly, in half a circle
    const t = b.turn
    t.t += (dt * max(0.35, min(1, b.v / b.pace + 0.3))) / (k.paddle ? 5 : 4.2)
    const a = smooth(min(1, t.t)) * PI,
      s = mix(t.s, t.back, a / PI) * cos(a)
    b.c.river.ride(c.from + t.n + b.dir * t.s * 0.9 * sin(a), b.dir * s, lane3)
    ;[x, z] = lane3
    h = lane3[2] + (b.dir > 0 ? 0 : PI) + a
    b.r = (PI / 4.2) * (t.t < 1 ? 1 : 0)
    b.s = s
    if (t.t >= 1) {
      b.turn = null
      b.dir = -b.dir
      b.s = t.back
    }
  } else {
    const drift = clamp((to - b.s) * 0.9, -0.3, 0.3) * max(0.004, min(b.v, 0.06))
    b.s += clamp(drift * 6, -0.03, 0.03) * dt * 3
    b.n += b.dir * b.v * (1 + (b.surge || 0)) * dt
    c.river.ride(c.from + clamp(b.n, 0, c.L), b.dir * b.s, lane3)
    ;[x, z] = lane3
    h = lane3[2] + (b.dir > 0 ? 0 : PI) - clamp(drift * 5, -0.3, 0.3)
    const left = b.dir > 0 ? c.L - b.n : b.n,
      rim = c.rim[b.dir > 0 ? 1 : 0]
    if (rim ? left < 0.01 : left < Math.abs(b.s) * 0.9 + k.long + 0.06) {
      if (rim) {
        b.away = now + 3 + Math.random() * 14
        u.visible = false
        return
      }
      // (back: how far from the middle it may be on the way back)
      let back = Math.abs(b.s)
      for (let e = 0; e < 1.3; e += 0.2) back = min(back, max(0, roomAt(c, clamp(b.n - b.dir * e, 0, c.L), -b.dir) - k.wide - 0.006))
      b.turn = { t: 0, n: b.n, s: b.s, back }
    }
  }
  // pushed aside by you: it comes back by itself
  if (b.ox || b.oz || b.px || b.pz) {
    const less = Math.exp(-1.6 * dt),
      home = Math.exp(-0.35 * dt)
    b.ox = (b.ox + b.px * dt) * home
    b.oz = (b.oz + b.pz * dt) * home
    b.px *= less
    b.pz *= less
    if (hypot(b.ox, b.oz) < 0.0006) b.ox = b.oz = 0
    x += b.ox
    z += b.oz
    // (but not into the wall)
    const d = drive ? shoreAt(x, z) : -1,
      over = d + k.wide + (shore && !shore.stone ? 0.068 : 0.004)
    if (over > 0) {
      const [nx, nz] = ashoreFrom(x, z)
      b.ox -= nx * over
      b.oz -= nz * over
      x -= nx * over
      z -= nz * over
    }
  }
  if (b.h === null || !dt) {
    b.h = b.h ?? h
    b.x = x
    b.z = z
  } else {
    // (the bends of the canal are drawn with straight pieces: rounded off)
    const f = 1 - Math.exp(-5 * dt),
      far = hypot(x - b.x, z - b.z) > 0.3,
      turn = wrapped(h - b.h) * (far ? 1 : f)
    b.x += (x - b.x) * (far ? 1 : f)
    b.z += (z - b.z) * (far ? 1 : f)
    b.h += turn
    if (!b.turn) b.r += (clamp(turn / dt, -1, 1) - b.r) * f
  }
  // (on the map a bridge hides it)
  u.visible = drive ? true : !near(b.x, b.z, streets, 0.06) && !near(b.x, b.z, tracks, 0.02)
  if (k.paddle) {
    // stroke by stroke: a push each time, and the bow swings away from the paddle a little
    const on = b.v > 0.004,
      pull = strokes(b, dt, { on, rate: 0.62 + 0.3 * min(1.2, b.v / 0.036), side: b.turn ? 1 : Math.abs(b.r) > 0.12 ? Math.sign(b.r) : 0 })
    b.sr = (b.sr || 0) + (0.17 * pull * b.over - 1.5 * (b.sr || 0) - 2.4 * (b.sw || 0)) * dt
    b.sw = (b.sw || 0) + b.sr * dt
    b.surge = (b.surge || 0) + (0.55 * (pull - (on ? 0.255 : 0)) - 0.9 * (b.surge || 0)) * dt
  } else u.steer += (clamp(-b.r * 0.7, -0.42, 0.42) - u.steer) * min(1, dt * 4)
  afloat(b, b.x, b.z, b.h + (b.sw || 0), b.v, dt)
  if (drive && Math.abs(b.x - focus[0]) < 6 && Math.abs(b.z - focus[1]) < 6) wake(b, b.x, b.z, b.h, b.v, dt)
}
// tied up, or left to itself
function drifting(b, dt) {
  const less = Math.exp(-0.9 * dt)
  if (b.tie) {
    b.vx += (b.tie[0] - b.x) * 0.9 * dt
    b.vz += (b.tie[1] - b.z) * 0.9 * dt
    b.r += wrapped(b.tie[2] - b.h) * 1.1 * dt
  }
  b.vx *= less
  b.vz *= less
  b.r *= less
  if (hypot(b.vx, b.vz) > 0.0004 || Math.abs(b.r) > 0.002) {
    b.x += b.vx * dt
    b.z += b.vz * dt
    b.h += b.r * dt
    if (hypot(b.vx, b.vz) > 0.002) {
      fend(b)
      bumpBoats(b)
    }
  }
  afloat(b, b.x, b.z, b.h, 0, dt)
}
movers.push(sail)
// ---- with a paddle ----
// One stroke after the other: the blade goes in ahead (0), pulls (to 0.45), comes out beside the stern and goes back
// through the air. Twice on one side, then twice on the other; or, to turn, always on the side away from the bend.
// b.stroke: how many strokes so far; b.over: the side, 1 right … -1 left, and between them on the way across; b.pull: how
// hard the blade pulls at this moment, 0 … 1
// o.on: at work; rate: strokes a second; side: where they are wanted (0: turn and turn about); back: the other way round;
// trail: the blade stays in the water behind, as a rudder
function strokes(b, dt, { on, rate, side = 0, back = false, trail = false }) {
  b.stroke = b.stroke ?? 0.7
  b.over = b.over ?? 1
  b.side = b.side || 1
  const f0 = ((b.stroke % 1) + 1) % 1
  if (on) {
    // (it does not go in before it is over on its side)
    const wait = Math.abs(b.over - b.side) > 0.02 && (back ? f0 > 0.47 && f0 < 0.55 : f0 > 0.9),
      f1 = wait ? f0 : f0 + rate * dt * (back ? -1 : 1)
    b.stroke += f1 - f0
    // out of the water: on which side next?
    if (back ? f0 >= 0.02 && f1 < 0.02 : f0 < 0.5 && f1 >= 0.5) {
      b.done = (b.done || 0) + 1
      if (side) (b.side = side), (b.done = 0)
      else if (b.done > 1) (b.side = -b.side), (b.done = 0)
    } else if (side && side !== b.side && (f0 > 0.5 || Math.abs(b.over) < 0.99)) (b.side = side), (b.done = 0)
    b.rest = 0
  } else {
    // at rest: the paddle trails in the wake while there is something to steer, then it lies across the knees
    b.rest = (b.rest || 0) + dt
    const to = trail ? 0.44 : 0.72, d = to - f0
    if (trail && side) b.side = side
    b.stroke += clamp(d, -rate * dt, rate * dt)
  }
  const f = ((b.stroke % 1) + 1) % 1,
    dry = f > 0.47 && f < 0.985,
    to = !on && !trail && b.rest > 0.5 ? 0 : b.side
  if (dry) b.over += clamp(to - b.over, -dt * 4.6 * max(0.6, rate), dt * 4.6 * max(0.6, rate))
  const u = b.unit
  u.stroke = b.stroke
  u.over = b.over
  u.roll = 0.36 * sin(f * 2 * PI)
  return (b.pull = on && Math.abs(b.over) > 0.9 ? sin(PI * clamp((f - 0.05) / 0.4, 0, 1)) : 0)
}
// where its blade is, on the board: [x, y, z]
function bladeAt(b, out = []) {
  const [t, d] = riders.shaft((((b.stroke || 0) % 1) + 1) % 1, b.over ?? 1),
    [u, y, w] = t.map((v, i) => (v + d[i] * riders.SHAFT) * LEN)
  out[0] = b.x + cos(b.h) * u + sin(b.h) * w
  out[1] = LEVEL - b.unit.kind.draught + y
  out[2] = b.z - sin(b.h) * u + cos(b.h) * w
  return out
}
// ---- yours ----
// gas, back: 0 .. 1; turn: -1 (right) .. 1 (left); sprint: as hard as you can
function boatStep(c, dt, gas, back, turn, sprint = false) {
  const k = c.unit.kind,
    fx = cos(c.h),
    fz = -sin(c.h),
    rx = -fz,
    rz = fx
  let v = c.vx * fx + c.vz * fz,
    w = c.vx * rx + c.vz * rz,
    push
  c.steer += (turn - c.steer) * (1 - Math.exp(-7 * dt))
  if (k.paddle) {
    // stroke by stroke: it goes forward while the blade is in the water, and the pull at one side turns the bow to the
    // other one. (warm: you find your rhythm after some strokes)
    const work = gas || back,
      steers = Math.abs(turn) > 0.1,
      to = Math.abs(c.steer) > 0.25 ? Math.sign(c.steer) * (back && !gas ? -1 : 1) : 0
    c.warm = work ? min(1, (c.warm || 0) + dt / 6) : max(0, (c.warm || 0) - dt / 3)
    const power = sprint ? 1.45 : 1 + 0.12 * c.warm,
      // (without the wish to go anywhere: long sweeps on the spot; at speed the trailing blade does it alone)
      glide = !work && steers && v > 0.026,
      pull = strokes(c, dt, { on: !!work || (steers && !glide), rate: sprint ? 1.22 : work ? 0.88 + 0.1 * c.warm : 0.8, side: to, back: !!back && !gas, trail: glide })
    // the blade pushes against water that is already moving past: the faster the boat, the less there is to push against
    const grip = max(0, 1 - Math.abs(v) / (sprint ? 0.185 : 0.15))
    push = (work ? (gas ? 1 : -0.62) : steers ? 0.22 : 0) * k.pull * pull * power * grip
    const way = gas || !back ? 1 : -1,
      turnBy = 0.2 * pull * power * c.over * way + c.steer * (3.1 * pull * (0.4 + 0.6 * max(0, c.over * to * way)) + (glide || work ? 9 * max(0, v) : 0))
    c.r += (turnBy - 1.5 * c.r - 0.9 * c.r * Math.abs(c.r)) * dt
    c.rpm = 850
  } else {
    push = gas * k.pull * (1 - 0.35 * (v / k.top) ** 2) - back * k.pull * (v > 0.02 ? 0.9 : 0.35)
    // the pole steers by where it pushes: hardly at all without the engine
    const force = clamp(0.6 * gas + 0.35 * back + 0.9 * clamp(Math.abs(v) / (k.top * 0.4), 0, 1), 0, 1.15)
    c.r += (c.steer * k.keen * force * (v < -0.01 && !gas ? -1 : 1) - c.r) * (1 - Math.exp(-3 * dt))
    c.rpm += (850 + 6000 * clamp(gas * 0.62 + back * 0.4 + 0.42 * (v / k.top), 0, 1) - c.rpm) * min(1, dt * 5)
  }
  c.load += (max(gas, back * 0.7) - c.load) * min(1, dt * 6)
  // the hull slides on a little sideways, and the water holds it back more and more the faster it goes
  const hold = (0.65 * k.pull) / k.top ** 2
  v += (push - (k.paddle ? v * 0.04 + 3.4 * v * Math.abs(v) : v * 0.1 + hold * v * Math.abs(v))) * dt
  w *= Math.exp(-(1.5 + 5 * Math.abs(w)) * dt)
  c.vx = fx * v + rx * w
  c.vz = fz * v + rz * w
  c.h += c.r * dt
  c.x += c.vx * dt
  c.z += c.vz * dt
  const hard = max(fend(c), bumpBoats(c))
  c.g = LEVEL - k.draught
  c.road = true
  c.deck = null
  c.slip = c.accel = 0
  c.braking = false
  c.gear = 0
  return hard
}
// the boat you could step into from a place: { b, far }. (y: how high you are)
function boatNear(p, y, wet) {
  let best = null
  if (y < LEVEL - 0.08 || y > 0.02) return null
  for (const b of boatsNear(p.x, p.z, 0.3)) {
    // (somebody is selling from it)
    if (b.vendor) continue
    const dx = p.x - b.x,
      dz = p.z - b.z,
      c = cos(b.h),
      s = sin(b.h),
      far = hypot(max(0, Math.abs(dx * c - dz * s) - b.long * 0.86), max(0, Math.abs(dx * s + dz * c) - b.wide))
    if (far < (best ? best.far : wet ? 0.045 : 0.085)) best = { b, far }
  }
  return best
}
// out of its course: whoever holds on to it now is its captain. home: where it belongs when the drive is over
const borrowed = []
function castOff(b) {
  const list = b.c ? b.c.boats : adrift,
    i = list.indexOf(b)
  if (i >= 0) list.splice(i, 1)
  if (!b.home && (b.c || b.berth)) borrowed.push((b.home = { b, c: b.c, tie: b.berth, rider: b.unit.rider }))
  b.c = b.tie = null
}
// a boat without a course, from here on
function leaveAfloat(unit, x, z, h, vx = 0, vz = 0, r = 0, tie = null, home = null) {
  const b = { unit, c: null, tie, home, x, z, h, vx, vz, r, phase: x * 7 + z * 3, long: unit.kind.long, wide: unit.kind.wide }
  unit.visible = true
  adrift.push(b)
  return b
}
// the drive is over: every boat is where it was
function boatsHome() {
  for (let i = adrift.length; i--; )
    if (!adrift[i].berth) {
      adrift[i].unit.visible = false
      adrift.splice(i, 1)
    }
  for (const { b, c, tie, rider } of borrowed.splice(0)) {
    Object.assign(b.unit, { visible: true, rider })
    Object.assign(b, { home: null, c, tie, v: 0, r: 0, ox: 0, oz: 0, px: 0, pz: 0, away: 0, turn: null })
    if (c) {
      b.h = null
      c.boats.push(b)
    } else {
      ;[b.x, b.z, b.h] = tie
      b.vx = b.vz = 0
      adrift.push(b)
    }
  }
}
// open water near a point, for you and a boat: { x, z, h, y }. h: which way it should point, more or less
function harbour(px, pz, h = null) {
  let best = null
  for (const c of courses) {
    const b = c.box
    if (best && hypot(max(b[0] - px, 0, px - b[1]), max(b[2] - pz, 0, pz - b[3])) > best.away) continue
    const [n, , away] = locate(c.river, px, pz, c.from, c.to)
    if (!best || away < best.away) best = { c, n: n - c.from, away }
  }
  if (!best) return null
  const { c } = best
  let first = null
  for (const k of [0, 1, -1, 2, -2, 3, -3, 4, -4]) {
    const n = clamp(best.n + k * 0.3, 0.8, c.L - 0.8),
      a = c.river.at(c.from + n)[2],
      dir = h !== null && cos(h - a) < 0 ? -1 : 1,
      [x, z] = c.river.at(c.from + n, dir * roomAt(c, n, dir) * 0.35),
      s = { x, z, h: dir > 0 ? a : wrapped(a + PI), y: LEVEL, river: c.ri }
    first ??= s
    if (boatsNear(x, z, 0.24).next().done) return s
  }
  return first
}
// ---- piers: some steps down from the bank and a platform just over the water ----
// In a frame of their own: u along the shore, d out over the water. A flat piece [u0, u1, d0, d1, y] or steps
// [u0, u1, d0, d1, y at the one end, y at the other, which way they go: 'u' or 'd']
const PIER_Y = LEVEL + 0.0145,
  PIER_TOP = 0.0036,
  PIERS = {
    // along a wall
    wall: { reach: [-0.05, 0.3], out: 0.058, parts: [[-0.022, 0.026, -0.004, 0.044, PIER_TOP], [0.026, 0.098, 0, 0.044, PIER_TOP, PIER_Y, 'u'], [0.098, 0.27, 0, 0.056, PIER_Y]], door: [-0.024, 0.028], berth: [0.184, 0.056] },
    // down an earth bank
    bank: { reach: [-0.12, 0.12], out: 0.118, parts: [[-0.022, 0.022, -0.012, 0.0085, PIER_TOP], [-0.022, 0.022, 0.0085, 0.066, PIER_TOP, PIER_Y, 'd'], [-0.09, 0.09, 0.066, 0.118, PIER_Y]], door: [-0.024, 0.024], berth: [0, 0.118] },
  }
const piers = []
const pierLocal = (p, x, z) => [(x - p.x) * p.c - (z - p.z) * p.s, (x - p.x) * p.s + (z - p.z) * p.c]
function* piersAt(x, z) {
  for (const p of pierCells.get(cellKey(Math.floor(x), Math.floor(z))) || []) yield p
}
// how high the planks are at a point (null: there are none)
function pierAt(x, z) {
  for (const p of piersAt(x, z)) {
    const [u, d] = pierLocal(p, x, z)
    for (const [u0, u1, d0, d1, y0, y1, way] of p.shape.parts)
      if (u >= u0 && u <= u1 && d >= d0 && d <= d1) return y1 === undefined ? y0 : mix(y0, y1, way === 'u' ? (u - u0) / (u1 - u0) : (d - d0) / (d1 - d0))
  }
  return null
}
// a hull under the planks: the shortest way out from under them, [x, z, how far]
function pierPush(x, z) {
  for (const p of piersAt(x, z)) {
    const [u, d] = pierLocal(p, x, z)
    for (const [u0, u1, d0, d1] of p.shape.parts) {
      if (u < u0 || u > u1 || d < d0 || d > d1) continue
      const out = [d1 - d, u - u0, u1 - u],
        i = out.indexOf(min(...out)),
        [eu, ed] = [[0, 1], [-1, 0], [1, 0]][i]
      return [p.c * eu + p.s * ed, -p.s * eu + p.c * ed, out[i] + 0.001]
    }
  }
  return null
}
// where they go: on straight shores with a street close by, where boats come past
function choosePiers() {
  const WANT = 3.4
  for (const c of courses)
    for (const side of [1, -1]) {
      let last = -9
      for (let n = 0.9; n < c.L - 0.9; n += 0.12) {
        if (n - last < WANT) continue
        const w = roomAt(c, n, side),
          [mx, mz] = c.river.at(c.from + n, side * w)
        // the shore from there
        let x = mx,
          z = mz,
          d = shoreAt(x, z)
        if (d > -0.001 || !shore) continue
        const stone = shore.stone
        for (let k = 0; k < 4 && Math.abs(d) > 0.0005; k++) {
          const [nx, nz] = ashoreFrom(x, z)
          x -= nx * d
          z -= nz * d
          d = shoreAt(x, z)
        }
        if (Math.abs(d) > 0.004) continue
        const [ax, az] = ashoreFrom(x, z),
          shape = stone ? PIERS.wall : PIERS.bank,
          p = { x, z, c: -az, s: -ax, stone, shape, n, course: c, side },
          at = (u, e) => [x + p.c * u + p.s * e, z - p.s * u + p.c * e]
        // straight, free of streets and of other piers, and enough water in front of it
        let ok = !piers.some((q) => hypot(q.x - x, q.z - z) < 2.2)
        for (let u = shape.reach[0]; ok && u <= shape.reach[1]; u += 0.05) {
          const a = shoreAt(...at(u, 0))
          if (Math.abs(a) > 0.007 || shoreAt(...at(u, shape.out + 0.12)) > -0.1 || onRoad(...at(u, 0.03)) || onRoad(...at(u, 0.12)) || near(...at(u, 0.04), tracks, 0.03)) ok = false
        }
        if (!ok || (stone && ladders.some((l) => Math.abs(l.x - x) < 0.5 && Math.abs(l.z - z) < 0.5 && [0.125, 0].some((u) => hypot(...at(u, 0).map((v, q) => v - (q ? l.z : l.x))) < 0.19)))) continue
        // the way to it: free ground, and a street not far
        let street = 0
        for (let e = 0.01; e < 1.1 && !street; e += 0.03) {
          const [u, v] = at(0, -e)
          if (solid(u, v, true) || (e < 0.12 && stakeNear(u, v, 0.012)) || (e > 0.05 && shoreAt(u, v) < 0.03)) break
          if (onRoad(u, v)) street = e
        }
        if (!street) continue
        last = n
        piers.push(p)
        const [r0, r1] = shape.reach
        for (const [u, e] of [[r0, 0], [r1, 0], [r0, shape.out], [r1, shape.out], [(r0 + r1) / 2, 0]]) {
          const [i, j] = at(u, e).map(Math.floor),
            key = cellKey(i, j)
          if (!pierCells.has(key)) pierCells.set(key, [])
          if (!pierCells.get(key).includes(p)) pierCells.get(key).push(p)
        }
        // the boats keep clear of it, and of the one that is tied up there
        const r = c.room[side < 0 ? 0 : 1],
          less = shape.out - (stone ? 0 : 0.068) + 0.052
        for (let i = Math.floor((n - 0.42) / ROOM); i <= Math.ceil((n + 0.42) / ROOM); i++) if (r[i] !== undefined) r[i] = max(0.02, r[i] - less)
      }
    }
}
const PLANK = 0x9a7a55,
  PILE = 0x6a4c32
// (the planks themselves, the gate in the railing, and a boat that is tied up at each)
function buildPiers() {
  choosePiers()
  piers.forEach((p, i) => {
    const a = atan2(p.s, p.c),
      f = frame(p.x, p.z, a),
      { parts, door, berth } = p.shape
    for (const [u0, u1, d0, d1, y0, y1, way] of parts) {
      const u = (u0 + u1) / 2,
        d = (d0 + d1) / 2,
        wide = u1 - u0,
        deep = d1 - d0
      if (y1 === undefined) {
        // planks across a frame, on piles
        const along = wide > deep,
          count = max(2, Math.round((along ? wide : deep) / 0.0125))
        for (let k = 0; k < count; k++) {
          const e = ((k + 0.5) / count - 0.5) * (along ? wide : deep)
          f(u + (along ? e : 0), y0 - 0.0011, d + (along ? 0 : e), along ? wide / count - 0.0012 : wide, 0.0022, along ? deep : deep / count - 0.0012, k % 3 === 1 ? 0x8f6f4c : PLANK)
        }
        for (const e of [d0 + 0.005, d1 - 0.003]) f(u, y0 - 0.0045, e, wide, 0.0046, 0.004, PILE)
        // (from further away the planks are one board)
        f(u, y0 - 0.0021, d, wide, 0.0022, deep, 0x7d6143)
        const posts = max(1, Math.round(wide / 0.085))
        for (let k = 0; k <= posts; k++)
          for (const e of p.stone ? [d1 - 0.004] : [d0 + 0.006, d1 - 0.004]) {
            // (they stand up out of the deck to tie a boat to; at the top of the steps they end below the planks)
            const top = y0 === PIER_Y ? y0 + 0.012 : y0 - 0.0028
            f(mix(u0 + 0.004, u1 - 0.004, k / posts), (top - 0.132) / 2, e, 0.0062, top + 0.132, 0.0062, PILE)
          }
      } else {
        const steps = 7
        for (let k = 0; k < steps; k++) {
          const q = (k + 0.5) / steps,
            y = mix(y0, y1, (k + 0.62) / steps)
          way === 'u' ? f(mix(u0, u1, q), y - 0.0012, d, wide / steps + 0.0016, 0.0024, deep, PLANK) : f(u, y - 0.0012, mix(d0, d1, q), wide, 0.0024, deep / steps + 0.0016, PLANK)
        }
        const l = hypot(way === 'u' ? wide : deep, y1 - y0),
          lean = Math.atan2(y1 - y0, way === 'u' ? wide : deep)
        for (const e of [0, 1]) way === 'u' ? f(u, (y0 + y1) / 2 - 0.004, e ? d1 - 0.0015 : d0 + 0.0015, l, 0.0055, 0.003, PILE, cube, 0, 0, lean) : f(e ? u1 - 0.0015 : u0 + 0.0015, (y0 + y1) / 2 - 0.004, d, 0.003, 0.0055, l, PILE, cube, -lean)
        // a handrail on the side of the water
        if (way === 'u') f(u, (y0 + y1) / 2 + 0.03, d1 - 0.0015, l, 0.0024, 0.0024, 0xb9bdc1, cube, 0, 0, lean)
        for (const e of way === 'u' ? [u0 + 0.002, u1 - 0.002] : []) f(e, (e < u ? y0 : y1) + 0.015, d1 - 0.0015, 0.0024, 0.03, 0.0024, 0xb9bdc1)
      }
    }
    // a roof over some of them: a small sala
    const [u0, u1, d0, d1] = parts.at(-1)
    p.sala = p.market ? false : !p.stone ? i % 2 === 0 : p.course.wide > 0.6 && i % 3 === 0
    if (p.sala) {
      const u = (u0 + u1) / 2,
        d = (d0 + d1) / 2,
        w = min(0.13, u1 - u0),
        tint = [0xa8432c, 0x2f7f6a, 0x8e3b2c][i % 3]
      for (const e of [-1, 1]) for (const g of [d0 + 0.004, d1 - 0.004]) f(u + (e * (w - 0.008)) / 2, PIER_Y + 0.036, g, 0.004, 0.072, 0.004, 0xe9e2d2)
      for (const g of [-1, 1]) f(u, PIER_Y + 0.082, d + g * 0.0185, w + 0.024, 0.0028, 0.045, tint, cube, g * 0.55)
      f(u, PIER_Y + 0.0942, d, w + 0.026, 0.0034, 0.005, 0xe9e2d2)
      f(u, PIER_Y + 0.0135, d0 + 0.008, w - 0.02, 0.003, 0.012, 0x8f6f4c)
    }
    if (p.market) return
    // tyres along the edge, and two posts to tie up at
    for (const e of [0.25, 0.75]) f(mix(u0, u1, e), PIER_Y - 0.004, d1 + 0.0018, 0.0132, 0.0132, 0.004, 0x1b1c20, disc, PI / 2)
    for (const e of [0.06, 0.94]) f(mix(u0, u1, e), PIER_Y + 0.008, d1 - 0.004, 0.0052, 0.018, 0.0052, 0x4a3423)
    // a gate in the railing
    const at = (u, d) => [p.x + p.c * u + p.s * d, p.z - p.s * u + p.c * d]
    for (const r of fences.filter((r) => r.q && !r.gate && Math.abs(r.p[0] - p.x) < 0.5 && Math.abs(r.p[2] - p.z) < 0.5)) {
      const [ua, da] = pierLocal(p, r.p[0], r.p[2]),
        [ub, db] = pierLocal(p, r.q[0], r.q[2])
      if (max(Math.abs(da), Math.abs(db)) > 0.12 || max(ua, ub) < door[0] || min(ua, ub) > door[1]) continue
      // what is left of the piece on either side of it
      r.gate = true
      const y = r.p[1],
        toward = ub > ua ? 1 : -1,
        [near_, far_] = toward > 0 ? door : [door[1], door[0]],
        depth = (u) => mix(da, db, clamp((u - ua) / (ub - ua || 1), 0, 1)),
        post = (u) => {
          const [x, z] = at(u, depth(u))
          return [x, y, z]
        }
      if ((near_ - ua) * toward > 0.01) fences.push({ ...r, q: post(near_), gate: true, end: false })
      else fences.push({ ...r, q: null, gate: true })
      if (Math.abs(near_ - ua) > 0.01) fences.push({ ...r, p: post(near_), q: null, gate: true, end: true })
      if ((ub - far_) * toward > 0.01) fences.push({ ...r, p: post(far_), gate: true, end: true })
      r.out = true
    }
    // the boat that waits there
    const kind = i % 5 < 3 ? longtails : sampans,
      unit = newBoat(kind, kind === longtails ? (i % 2 ? ABOARD.roof : 0) : i % 3 ? 0 : ABOARD.goods, Math.random)
    if (unit) {
      const [x, z] = at(berth[0], berth[1] + kind.wide + 0.006),
        h = a + (i % 2 ? PI : 0)
      unit.rider = false
      leaveAfloat(unit, x, z, h, 0, 0, 0, [x, z, h]).berth = [x, z, h]
    }
  })
  for (let i = fences.length; i--; ) if (fences[i].out) fences.splice(i, 1)
  // the end of the map, for boats: orange floats on a rope
  for (const c of courses)
    for (const [k, at] of [[0, c.from], [1, c.to]]) {
      if (!c.rim[k]) continue
      const [x0, z0] = c.river.at(at),
        alongX = Math.abs(x0) / W < Math.abs(z0) / D,
        X = (W / 2 - 0.6) * Math.sign(x0),
        Z = (D / 2 - 0.6) * Math.sign(z0)
      const f = frame()
      for (let e = -2; e <= 2; e += 0.045) {
        const [x, z] = alongX ? [x0 + e, Z] : [X, z0 + e]
        if (openWater(x, z, -1) > 0.03) f(x, LEVEL + 0.001, z, 0.0145, alongX ? 0.026 : 0.0145, alongX ? 0.0145 : 0.026, 0xe8622a, disc, alongX ? 0 : PI / 2, 0, alongX ? PI / 2 : 0)
      }
    }
}
dressing.push(buildPiers)
// ---- whoever has to swim ashore: thrown out of a boat, or out of a car that sinks ----
// how much of its speed a stroke gives at each moment f of it (0…1; nought on average): the crawl pulls twice, evenly; the
// breaststroke with the arms, and more with the kick, and glides in between
const strokePush = (f, crawl) => (crawl ? 0.14 * sin(f * 4 * PI) : 1.15 * (sin(PI * clamp((f - 0.2) / 0.28, 0, 1)) + 1.35 * sin(PI * clamp((f - 0.62) / 0.24, 0, 1))) - 0.44)
// f: { u, x, z, h, y, t }. One picture further; true: it is out of the water
function swimAshore(f, dt) {
  const [ax, az] = ashoreFrom(f.x, f.z),
    d = shoreAt(f.x, f.z),
    { u } = f
  f.h += wrapped(atan2(-az, ax) - f.h) * min(1, dt * 2)
  f.up ??= null
  if (f.up === null) {
    // (some crawl, most swim like a frog)
    const crawl = (u.seed || 0) % 3 === 0
    f.at = ((f.at || 0) + dt * (crawl ? 0.8 : 0.62)) % 1
    if (d < -0.014) {
      const v = 0.03 * (1 + 0.6 * strokePush(f.at, crawl)) * dt
      f.x += ax * v
      f.z += az * v
    } else f.up = 0
    u.o.position.set(f.x - cos(f.h) * 0.03, LEVEL - 0.009, f.z + sin(f.h) * 0.03)
    u.o.rotation.set(0, f.h, -1.3, 'YXZ')
    u.blow = (crawl ? 5 : 13) + f.at
    if (Math.random() < dt * 2.5) ring(f.x, f.z, 0.02, 1.4, 0.3)
    return false
  }
  // up the wall
  f.up += dt / 1.8
  const k = min(1, f.up)
  u.o.position.set(f.x + ax * 0.045 * max(0, k - 0.7) * 3.3, mix(LEVEL - 0.036, 0.003, min(1, k * 1.3)), f.z + az * 0.045 * max(0, k - 0.7) * 3.3)
  u.o.rotation.set(0, f.h, 0, 'YXZ')
  u.blow = k < 0.8 ? 7 + ((k * 5) % 1) : 0
  if (f.up < 1) return false
  f.x += ax * 0.045
  f.z += az * 0.045
  u.blow = 0
  return true
}
