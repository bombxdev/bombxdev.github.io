// ---- together: the other players in your town ----
// Every page has the whole town of its own. What goes over the line (wire.js) is where each player is and what they do, a
// dozen times a second; here that is put into a few whole numbers, read again on the other side, and shown a little behind
// the truth, so that there is always a next place to go on to. Only the players are the same for everybody: the cars and
// the people of the city are each page's own.
const TINTS = [0xd8432f, 0xf08a24, 0xe8b92a, 0x3a9d5a, 0x1fa3ad, 0x2f7fb8, 0x7a5fc2, 0xe0689c],
  tint = (n) => '#' + TINTS[n].toString(16).padStart(6, '0')
// what somebody looks like, from what their card says: s: a woman (1) or a man (0), c: the colour of the shirt, z: a number
// that hair, skin and trousers come from (0: as you have always looked here)
function lookOf({ s = 0, c = 5, z = 0 }) {
  const { BODY, worn } = figures,
    d = (n) => dice(z, n, 23),
    of = (n, list) => list[z ? Math.floor(d(n) * list.length * 0.9999) : 0],
    [legs, denim] = of(1, [[0x35455f, 1], [0x22252b, 0.15], [0x4d5b73, 1], [0x5a4a3a, 0], [0x1d1f24, 1], [0x6f6a5c, 0]]),
    hair = s ? of(4, [['hair3', 'tail'], ['hair2'], ['hair1'], ['hair4']]) : of(4, [['hair2'], ['hair1'], ['hair3'], ['hair4']])
  return {
    sex: s, tall: 1, shirt: TINTS[c], pattern: 0, long: false, legs, denim, face: 0, stout: 0,
    skin: of(2, s ? [0xdba981, 0xe6b892, 0xcf976d, 0xc3875d, 0xb0744d] : [0xcf976d, 0xdba981, 0xc3875d, 0xb0744d, 0xe6b892]),
    hair: of(3, [0x15110e, 0x2a1c14, 0x1d1511, 0x3c2718]),
    shoes: of(5, [0xe6e5e0, 0x24262b, 0x7a2f2a, 0x2b3a55]),
    on: BODY | worn('upper', 'lower', 'shoes', ...hair),
  }
}
// ---- your own card: a name, and how you look. It stays in this browser
const NAMES = ['ไก่ทอด', 'โรตี', 'ชาชัก', 'ติ่มซำ', 'สะตอ', 'ข้าวยำ', 'ลูกหยี', 'ซาลาเปา', 'บักกุ๊ดเต๋', 'เต้าคั่ว', 'ไข่ครอบ', 'ปลากระบอก'],
  // (one line of it, no longer than there is room for over a head, and nothing in it that turns the writing round. What
  // stands above or below a letter takes no room, but not more than three of them)
  nameFrom = (s) => {
    let n = 0,
      out = ''
    for (const [, c, marks] of String(s ?? '').slice(0, 200).replace(/[\p{C}\u2028\u2029]+/gu, '').replace(/\s+/g, ' ').trim().matchAll(/(\P{M})(\p{M}*)/gu)) {
      if (++n > 16) break
      out += c + [...marks].slice(0, 3).join('')
    }
    return out.trim()
  },
  num = (v, a, b, or) => (Number.isFinite(v) ? clamp(Math.floor(v), a, b) : or),
  cardFrom = (o) => ({ n: nameFrom(o?.n) || 'ผู้เล่น', s: o?.s ? 1 : 0, c: num(o?.c, 0, TINTS.length - 1, 5), z: num(o?.z, 0, 9999, 0) })
const myCard = (() => {
  let kept = null
  try {
    kept = JSON.parse(localStorage.getItem('tinyTownMe'))
  } catch {}
  return cardFrom(kept?.n ? kept : { n: NAMES[Math.floor(Math.random() * NAMES.length)] + ' ' + (2 + Math.floor(Math.random() * 97)), c: 5 })
})()
// ---- what you do, in numbers ----
const HOW = { foot: 0, air: 1, swim: 2, ladder: 3, climb: 4, lying: 5, rise: 6, blow: 7, away: 9, ride: 10 },
  RIDEABLE = [sedans, pickups, bikes, salengs, tuktuks, songthaews, vans, trucks, longtails, sampans],
  BLOWN = ['jab', 'cross', 'upper', 'hook', 'push', 'kick', 'high', 'spin'].flatMap((b) => [b, b + '<']),
  FLAG = { horn: 1, brake: 2, back: 4, ghost: 8, holds: 16, stands: 32 }
const party = (() => {
  const K = 1e4, // places: to a tenth of a millimetre of the model
    M = 1e3,
    pals = new Map(), // the others: id -> what is known of them
    spare = [], // figures nobody needs just now
    garage = new Map(), // and vehicles
    folkOf = kind('pal', { far: FAR.person, near: hero, most: MOST_MATES, scale: PS, legs: true, close: 1, away: 1 })
  let lent = null,
    room = null,
    sentAt = -9e9,
    toldAt = -9e9,
    last = null, // what was sent the last time
    lastRide = ''

  // ---- your side of it
  function snapshot() {
    const d = drive,
      t = Math.round(room.now())
    if (!d) return [t, HOW.away]
    const int = Math.round,
      { me } = lent
    let how = HOW.foot,
      [a, b, c, e] = [0, 0, 0, 0],
      flags = lent.flags(),
      o = me.o,
      v = 0
    if (d.mode === 'car') {
      const { unit, vx, vz, h } = d.body
      o = unit.o
      v = vx * cos(h) - vz * sin(h)
      how = HOW.ride + RIDEABLE.indexOf(unit.kind)
      ;[a, b, c, e] = unit.kind.paddle ? [(unit.stroke || 0) % 1000, unit.over ?? 1, 0, 0] : [unit.steer, unit.lean, unit.pitch, unit.foot]
      flags |= (d.horn ? FLAG.horn : 0) | (unit.brake ? FLAG.brake : 0) | (unit.back ? FLAG.back : 0)
    } else {
      const j = me.act?.job,
        w = d.walker,
        l = me.act?.look
      v = me.act?.v || 0
      if (l) [a, b] = l
      if (w.on) flags |= FLAG.stands
      if (j)
        switch (j.name) {
          case 'air':
            how = HOW.air
            ;[a, b, c, e] = [j.f, j.run, j.on || 0, j.fall || 0]
            break
          case 'swim':
            how = HOW.swim
            ;[a, b, c] = [j.lie, j.at, j.fast]
            break
          case 'clip':
            how = HOW.ladder
            a = j.at
            break
          case 'climb':
            how = HOW.climb
            ;[a, b, c] = [j.f, j.ahead, j.high]
            break
          case 'limp':
            how = HOW.lying
            break
          case 'rise':
            how = HOW.rise
            break
          case 'move':
            how = HOW.blow
            ;[a, b, c, e] = [BLOWN.indexOf(j.clip), j.t, j.no % 1000, j.still ? 1 : 0]
            break
          case 'stamp':
            how = HOW.blow
            ;[a, b, c] = [-1, j.t, j.no % 1000]
        }
    }
    const { position: p, rotation: r } = o
    return [t, how, int(p.x * K), int(p.y * K), int(p.z * K), int(r.y * M), int(r.z * M), int(r.x * M), int(v * M), int(a * M), int(b * M), int(c * M), int(e * M), flags]
  }
  // the vehicle you have: what it looks like, and where it stands while you are on foot
  function myRide() {
    const { unit, x, z, h, g } = drive.body
    return unit.visible ? [-1, RIDEABLE.indexOf(unit.kind), unit.paint.getHex(), unit.trim, Math.round(x * K), Math.round(g * K), Math.round(z * K), Math.round(h * M), drive.mode === 'foot' ? 1 : 0, Math.round(unit.o.rotation.z * M), Math.round((unit.lean || 0) * M), Math.round((unit.damage || 0) * 100)] : [-1, -1]
  }
  function tell() {
    const t = performance.now()
    if (t - sentAt < 78) return
    const s = snapshot(),
      still = last && s.length === last.length && s.every((v, i) => !i || v === last[i])
    if (still && t - sentAt < 460) return
    // (after a rest: when it was that you stood here last)
    if (!still && last && t - sentAt > 170) room.cast([s[0] - 70, ...last.slice(1)])
    room.cast(s)
    last = s
    sentAt = t
    if (!drive) return
    const ride = myRide(),
      key = ride.join()
    if (key === lastRide ? t - toldAt < 1900 : drive.mode === 'car' && ride[8] === 0 && lastRide.startsWith(ride.slice(0, 4).join()) && t - toldAt < 1900) return
    lastRide = key
    toldAt = t
    room.cast(ride)
  }

  // ---- the others: what comes in is put in the order in which it was sent
  function enlist(q) {
    if (pals.has(q.id)) return pals.get(q.id)
    const u = spare.pop() || folkOf.add(0xffffff, 0xffffff)
    if (!u) return null
    const p = { id: q.id, q, u, card: null, buf: [], T: -Infinity, delay: 160, late: 60, lates: [], heard: -9e9, metAt: -9, due: null, seen: false, ride: null, left: null, body: null, tag: null, off: null, fell: false, rose: 0, horn: false, N: { x: 0, y: 0, z: 0, h: 0, tilt: 0, roll: 0, v: 0, vx: 0, vy: 0, vz: 0, a: 0, b: 0, c: 0, e: 0, how: HOW.away, flags: 0 } }
    u.visible = false
    u.palOf = p
    pals.set(q.id, p)
    dress(p)
    return p
  }
  function dress(p) {
    const card = cardFrom(p.q.card)
    if (p.card && JSON.stringify(card) === JSON.stringify(p.card)) return
    p.card = card
    p.u.as = lookOf(card)
    p.u.sig = null
    p.who = null
    if (p.ride) p.ride.crew = null
  }
  // the same person in the saddle: with a helmet
  function rider(p, ride) {
    if (p.who?.for === ride.kind) return p.who
    const thin = ride.kind.thin,
      who = { for: ride.kind, paint: new T.Color(TINTS[p.card.c]), trim: 0x35455f, wear: 0, seed: 11, as: { ...lookOf(p.card), ...(thin ? { more: figures.worn('helmet'), accent: ride.paint.getHex() } : {}) } }
    cast.look(who)
    return (p.who = who)
  }
  function dismiss(p) {
    pals.delete(p.id)
    acts.drop(p.u, time)
    p.u.visible = false
    p.u.palOf = null
    spare.push(p.u)
    putAway(p)
    if (p.tag) {
      p.tag.removeFromParent()
      p.tag.material.map.dispose()
      p.tag.material.dispose()
    }
  }
  function hear(id, d) {
    const p = pals.get(id)
    if (!p || !Array.isArray(d) || d.length > 16 || !d.every(Number.isFinite)) return
    const now = room.now()
    p.heard = performance.now()
    if (d[0] === -1) {
      const k = RIDEABLE[d[1]]
      p.left = k && d.length >= 9 ? { kind: k, paint: d[2] & 0xffffff, trim: d[3], x: d[4] / K, y: d[5] / K, z: d[6] / K, h: d[7] / M, stands: !!d[8], tilt: (d[9] || 0) / M, lean: clamp((d[10] || 0) / M, -1.6, 1.6) } : null
      // (as good as new again)
      if (p.ride?.damage && !d[11] && time - p.metAt > 2) heal(p.ride)
      return
    }
    const [t, how] = d
    if (t > now + 5000 || t < now - 30000) return
    const away = how === HOW.away || d.length < 14,
      S = away ? { t, how: HOW.away } : { t, how, x: clamp(d[2] / K, -W, W), y: clamp(d[3] / K, -3, 30), z: clamp(d[4] / K, -D, D), h: d[5] / M, tilt: d[6] / M, roll: d[7] / M, v: clamp(d[8] / M, -9, 9), a: d[9] / M, b: d[10] / M, c: d[11] / M, e: d[12] / M, flags: d[13] },
      { buf } = p
    let i = buf.length
    while (i && buf[i - 1].t > t) i--
    if (i && buf[i - 1].t === t) return
    buf.splice(i, 0, S)
    if (buf.length > 60) buf.shift()
    // how long it was on its way: the longest of the last few seconds counts, but not one or two that were held up. (And
    // none after a pause of this page: they have waited here)
    if (p.heard - turned > 300 || p.heard < calm) return
    const late = clamp(now - t, 0, 4000)
    if (!p.lates.length) p.delay = late + 105
    p.lates.push([p.heard, late])
    while (p.heard - p.lates[0][0] > 3500) p.lates.shift()
    const l = p.lates.map((v) => v[1]).sort((a, b) => b - a)
    p.late = l[min(2, Math.floor((l.length - 1) / 3))]
  }

  // ---- where somebody is in this picture: between the two messages before and after that moment
  const turnTo = (a, b, f) => a + atan2(sin(b - a), cos(b - a)) * f
  function where(p, dt) {
    const { buf, N } = p,
      want = clamp(p.late + 105, 110, 3600)
    // (the delay follows the state of the line, so softly that nobody seems to hurry or to dawdle)
    const more = want - p.delay
    p.delay += Math.abs(more) > 1500 ? more : more > 0 ? min(more, 300 * dt) : max(more, clamp(more * 0.6, -300, -50) * dt)
    const T_ = (p.T = max(p.T, room.now() - p.delay))
    while (buf.length > 1 && buf[1].t <= T_) buf.shift()
    const [a, b] = buf
    if (!a) return null
    if (a.how === HOW.away) return (N.how = HOW.away), N
    N.how = a.how
    N.flags = a.flags
    const gap = b ? b.t - a.t : 0,
      far = b && b.how !== HOW.away ? hypot(b.x - a.x, b.z - a.z) : 9,
      walks = a.how < HOW.ride && b?.how < HOW.ride
    if (!b || a.t > T_ || far > (walks ? max(0.06, gap * 0.0012) : max(0.35, gap * 0.0028))) {
      // nothing newer yet (or a leap to another place): on for a moment the way it went
      const on = b || a.t > T_ ? 0 : (min(T_ - a.t, 280) / 1000) * (a.how === HOW.lying ? 0 : 1),
        v = a.how >= HOW.ride ? a.v : a.v * MAN
      Object.assign(N, { x: a.x + cos(a.h) * v * on, y: a.y, z: a.z - sin(a.h) * v * on, h: a.h, tilt: a.tilt, roll: a.roll, v: T_ - a.t > 700 ? 0 : a.v, vx: cos(a.h) * v, vz: -sin(a.h) * v, a: a.a, b: a.b, c: a.c, e: a.e })
      if (!on) N.vx = N.vz = 0
      N.vy = 0
      return N
    }
    const f = clamp((T_ - a.t) / gap, 0, 1),
      same = a.how === b.how,
      s = 1000 / gap
    N.x = mix(a.x, b.x, f)
    N.y = mix(a.y, b.y, f)
    N.z = mix(a.z, b.z, f)
    N.h = turnTo(a.h, b.h, f)
    N.tilt = turnTo(a.tilt, b.tilt, f)
    N.roll = turnTo(a.roll, b.roll, f)
    N.v = mix(a.v, b.v, f)
    N.vx = (b.x - a.x) * s
    N.vy = (b.y - a.y) * s
    N.vz = (b.z - a.z) * s
    // what goes round and round (a stroke, a rung) is counted on over the end; another blow begins anew
    const round = a.how === HOW.swim ? 'b' : a.how === HOW.ladder ? 'a' : ''
    for (const k of ['a', 'b', 'c', 'e']) N[k] = same ? (k === round && Math.abs(b[k] - a[k]) > 0.5 ? mix(a[k], b[k] + Math.sign(a[k] - b[k]), f) : mix(a[k], b[k], f)) : a[k]
    if (a.how === HOW.blow && !(same && a.a === b.a && a.c === b.c)) (N.a = a.a), (N.b = a.b + (T_ - a.t) / 1000), (N.c = a.c)
    // (nor does the next jump come out of the end of the last one)
    if (a.how === HOW.air && same) (N.b = a.b), b.a < a.a - 0.3 && (N.a = a.a)
    return N
  }

  // ---- on their feet, or wherever else
  function onFoot(p, N, dt) {
    const { u } = p,
      { o } = u,
      far = hypot(N.x - focus[0], N.z - focus[1]),
      { how } = N
    if (!u.visible) {
      u.visible = true
      p.off = null
      if (u.act) acts.anew(u)
    }
    const near = far < (u.act ? 2.4 : 1.8),
      fresh = near && !u.act,
      a = near ? acts.take(u) : null
    if (!near && u.act) {
      acts.drop(u, time)
      p.fell = false
    }
    u.blow = 0
    if (!a) {
      // (far away: the plain ways)
      o.position.set(N.x, N.y, N.z)
      o.rotation.set(N.roll, N.h, how === HOW.lying ? 1.5 : N.tilt, 'YXZ')
      const at = (v) => ((v % 1) + 1) % 1
      if (how === HOW.swim) u.blow = (N.a < 0.5 ? 6 : N.c > 0.5 ? 5 : 13) + at(N.b) * 0.99
      else if (how === HOW.ladder) u.blow = 7 + at(N.a) * 0.99
      return
    }
    if (fresh) p.fell = false
    // knocked down: the body falls here as it falls (limp.js), and is where they are again when they get up
    if (how === HOW.lying) {
      if (!p.fell) {
        p.fell = true
        o.position.set(N.x, N.y, N.z)
        o.rotation.set(0, N.h, 0)
        const v = [N.vx / MAN, clamp(N.vy / MAN, 0.8, 3.4), N.vz / MAN],
          l = max(1, hypot(v[0], v[2]) / 13)
        limp.fall(u, { v: [v[0] / l, v[1], v[2] / l], hit: { high: 0.8, x: (v[0] / l) * 0.5, y: 0.5, z: (v[2] / l) * 0.5 }, wish: 2, tone: 0.5 })
        a.job = { name: 'limp', quick: 30 }
      }
      if (a.limp) {
        const { x, y, z } = o.position,
          k = 1 - Math.exp(-6 * dt),
          world = brawl.world({ x, y, z })
        // (what they rode is not in its way: that has been reckoned on their own page)
        limp.step(u, dt, { ...world, hulls: world.hulls?.filter((b) => b !== p.body) })
        // (and it comes to lie where they lie)
        o.position.x += (N.x - o.position.x) * k
        o.position.z += (N.z - o.position.z) * k
        return
      }
    } else if (p.fell) {
      p.fell = false
      if (a.limp) {
        const { x, y, z } = o.position
        limp.rise(u, 2.15)
        p.off = { x: x - N.x, y: y - N.y, z: z - N.z, h: atan2(sin(o.rotation.y - N.h), cos(o.rotation.y - N.h)) }
      }
    }
    let { x, y, z, h } = N
    if (p.off) {
      const k = Math.exp(-3.2 * dt)
      for (const i in p.off) p.off[i] *= k
      x += p.off.x
      y += p.off.y
      z += p.off.z
      h += p.off.h
      if (hypot(p.off.x, p.off.z) < 0.0008) p.off = null
    } else if (hypot(x - o.position.x, z - o.position.z) > 0.05) acts.anew(u) // (somewhere else at once: no step leads there)
    o.position.set(x, y, z)
    o.rotation.set(N.roll, h, N.tilt, 'YXZ')
    a.v = max(0, N.v)
    a.look = null
    a.ground = N.flags & FLAG.stands || how === HOW.air ? () => y : (u_, w_) => floorFor(u_, w_, y + 0.002)
    switch (how) {
      case HOW.rise:
        if (a.job?.name === 'rise') a.job.t += dt
        else a.job = { name: 'rise', t: 0.6, roll: 0, pace: 2.15, quick: 9 }
        return
      case HOW.air:
        return void (a.job = { name: 'air', f: N.a, run: N.b, on: N.c, fall: N.e, quick: N.a < 0 ? 26 : 15 })
      case HOW.swim:
        if (y > LEVEL - 0.05) N.v > 0.01 ? wake(p, x, z, h, N.v, dt, SWIMMER) : Math.random() < dt * 1.6 && ring(x, z, 0.02 + Math.random() * 0.008, 1.5, 0.26)
        return void (a.job = { name: 'swim', lie: N.a, at: ((N.b % 1) + 1) % 1, fast: N.c, quick: 8 })
      case HOW.ladder:
        return void (a.job = { name: 'clip', clip: 'ladder', at: ((N.a % 1) + 1) % 1, quick: 12 })
      case HOW.climb:
        return void (a.job = { name: 'climb', f: clamp(N.a, 0, 1), ahead: N.b, high: N.c, quick: 11 })
      case HOW.blow: {
        const clip = BLOWN[Math.round(N.a)],
          no = 'p' + Math.round(N.c)
        if (a.job?.no !== no) a.job = clip ? { name: 'move', clip, t: N.b, no, stands: !(N.e > 0.5), steps: true, still: N.e > 0.5, quick: 18, aim: null } : { name: 'stamp', t: N.b, no, stands: true, steps: true, quick: 14 }
        a.job.t = N.b
        return
      }
    }
    a.job = null
    if (N.a || N.b) a.look = [clamp(N.a, -1.2, 1.2), clamp(N.b, -0.5, 0.5)]
  }

  // ---- at the wheel, and what they left standing
  function putAway(p) {
    const u = p.ride
    if (!u) return
    u.visible = false
    u.pal = null
    u.rider = false
    heal(u)
    if (!garage.has(u.kind)) garage.set(u.kind, [])
    garage.get(u.kind).push(u)
    p.ride = p.body = null
  }
  function rideOf(p, k, x, z, h, y) {
    if (p.ride?.kind !== k) {
      putAway(p)
      const u = garage.get(k)?.pop() || k.add(TINTS[p.card.c])
      if (!u) return null
      p.ride = u
      u.solo = true
      u.keepDents = true
      u.wear = 0
      u.crew = null
      p.body = bodyOf(u, x, z, h, y)
      p.body.pal = p
    }
    const u = p.ride,
      { left } = p
    u.pal = () => rider(p, u)
    if (left?.kind === k && (u.paint.getHex() !== left.paint || (u.trim !== left.trim && !k.thin))) {
      u.paint.setHex(left.paint)
      u.trim = left.trim
      p.who = u.crew = null
    }
    if (k === bikes) u.trim = TINTS[p.card.c]
    return u
  }
  function atWheel(p, N, dt) {
    const k = RIDEABLE[N.how - HOW.ride],
      u = k && rideOf(p, k, N.x, N.z, N.h, N.y)
    if (!u) return
    const { o } = u,
      b = p.body
    if (!u.visible) heal(u)
    u.visible = true
    u.stood = false
    o.position.set(N.x, N.y, N.z)
    o.rotation.set(N.roll, N.h, N.tilt, 'YXZ')
    u.rider = true
    if (k.paddle) {
      u.stroke = N.a
      u.over = N.b
      u.steer = 0
    } else {
      u.steer = N.a
      u.lean = N.b
      u.pitch = N.c
      u.foot = N.e
      u.roll = (u.roll - (N.v * dt) / k.roll) % (2 * PI)
    }
    u.brake = !!(N.flags & FLAG.brake)
    u.back = !!(N.flags & FLAG.back)
    const horn = !!(N.flags & FLAG.horn)
    if (horn && !p.horn) toot(hypot(N.x - focus[0], N.z - focus[1]), k.name)
    p.horn = horn
    b.r = clamp(atan2(sin(N.h - b.h), cos(N.h - b.h)) / max(dt, 0.008), -6, 6)
    Object.assign(b, { x: N.x, z: N.z, h: N.h, g: N.y, vx: N.vx, vz: N.vz })
    if (k.boat && Math.abs(N.x - focus[0]) < 6 && Math.abs(N.z - focus[1]) < 6) wake(b, N.x, N.z, N.h, N.vx * cos(N.h) - N.vz * sin(N.h), dt)
  }
  function standing(p, dt) {
    const { left } = p
    if (!left?.stands) return void (p.ride && putAway(p))
    const u = rideOf(p, left.kind, left.x, left.z, left.h, left.y)
    if (!u) return
    u.visible = true
    u.rider = u.brake = u.back = false
    u.steer = u.foot = u.pitch = 0
    const { body: b } = p,
      k = u.stood && hypot(b.x - left.x, b.z - left.z) < 0.5 ? 1 - Math.exp(-13 * dt) : 1
    u.stood = true
    u.lean += (left.lean - u.lean) * k
    Object.assign(b, { x: mix(b.x, left.x, k), z: mix(b.z, left.z, k), h: turnTo(b.h, left.h, k), g: mix(b.g, left.y, k), vx: 0, vz: 0, r: 0 })
    u.o.position.set(b.x, b.g, b.z)
    u.o.rotation.set(0, b.h, left.tilt, 'YXZ')
  }

  // ---- the names over their heads: there on the screen at one size, whatever stands in between
  const blank = {}
  function tagOf(p) {
    if (p.tag) return p.tag
    const el = document.createElement('canvas')
    el.width = 320
    el.height = 104
    const map = new T.CanvasTexture(el)
    map.colorSpace = T.SRGBColorSpace
    map.generateMipmaps = false
    map.minFilter = T.LinearFilter
    const tag = (p.tag = new T.Sprite(new T.SpriteMaterial({ map, depthTest: false, depthWrite: false, fog: false, sizeAttenuation: false })))
    tag.renderOrder = 64
    tag.userData.moves = true
    tag.center.set(0.5, 0)
    scene.add(tag)
    return tag
  }
  function writeTag(p, ink, far) {
    const text = p.card.n + '|' + ink + '|' + far
    if (p.wrote === text) return
    p.wrote = text
    const { map } = tagOf(p).material,
      el = map.image,
      g = el.getContext('2d')
    g.clearRect(0, 0, el.width, el.height)
    g.font = '700 38px "Sarabun", "Leelawadee UI", "Thonburi", system-ui, sans-serif'
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.lineJoin = 'round'
    const wide = min(300, g.measureText(p.card.n).width)
    g.fillStyle = '#101713a8'
    g.beginPath()
    g.roundRect(160 - wide / 2 - 14, 40, wide + 28, 54, 16)
    g.fill()
    g.fillStyle = ink
    g.fillRect(160 - wide / 2 - 2, 87, wide + 4, 5)
    g.fillStyle = '#ffffff'
    g.fillText(p.card.n, 160, 66, 300)
    if (far) {
      g.font = '700 27px system-ui, sans-serif'
      g.lineWidth = 6
      g.strokeStyle = '#101713c0'
      g.strokeText(far, 160, 20)
      g.fillText(far, 160, 20)
    }
    map.needsUpdate = true
  }
  function label(p, N, shown) {
    const far = hypot(N.x - focus[0], N.z - focus[1])
    if (!shown || far > 24) return void (p.tag && (p.tag.visible = false))
    const tag = tagOf(p),
      on = N.how >= HOW.ride ? N.y + p.ride.kind.high * LEN + 0.012 : N.y + (N.how === HOW.lying ? 0.03 : N.how === HOW.swim ? 0.06 : 0.0585)
    // (how far: in steps, and not written anew all the time)
    if (time - (p.wroteAt ?? -9) > 0.7) {
      p.wroteAt = time
      writeTag(p, shown, far > 0.75 ? `${Math.round((far * MPU) / 10) * 10} ม.` : '')
    }
    tag.visible = true
    tag.position.set(N.x, on, N.z)
    const s = far < 1 ? 1 : max(0.72, 1 - (far - 1) * 0.05)
    tag.scale.set(0.15 * s, 0.0488 * s, 1)
    tag.material.opacity = far < 1 ? 1 : 0.85
  }

  // ---- once a picture, before anything else moves
  const bodies = [],
    dots = []
  let turned = 0, // when this page has drawn a picture the last time
    calm = 0
  function step(dt) {
    bodies.length = dots.length = 0
    if (!room) return
    const t = performance.now()
    if (t - turned > 300) calm = t + 250
    turned = t
    for (const p of pals.values()) {
      const N = where(p, dt),
        // (somebody the rules do not let you see)
        sight = N && N.how !== HOW.away ? lent.sight(p, N) : null
      p.seen = !!sight
      if (!sight) {
        if (p.u.visible) p.u.visible = false
        if (p.u.act) acts.drop(p.u, time), (p.fell = false)
        if (p.ride && (!N || N.how >= HOW.ride || !p.left?.stands || lent.hides?.(p))) p.ride.visible = false
        else if (p.ride) standing(p, dt)
        if (p.tag) p.tag.visible = false
      } else {
        if (N.how >= HOW.ride) {
          if (p.u.visible) p.u.visible = false
          atWheel(p, N, dt)
        } else {
          onFoot(p, N, dt)
          standing(p, dt)
        }
        if (p.due && (p.T >= p.due.at || t - p.due.got > 900)) {
          // (unless this page has seen the same crash already)
          if (time - p.metAt > 0.7) lent.bumped(p, p.due)
          p.metAt = time
          p.due = null
        }
        label(p, N, sight.tag)
        if (sight.dot) dots.push({ x: N.x, z: N.z, c: sight.dot, pal: p })
      }
      if (p.ride?.visible && p.body) bodies.push(p.body)
    }
  }
  // what the cars of the city see of them (traffic.js)
  function seen(out) {
    for (const p of pals.values()) {
      const { N, body: b } = p
      if (b && p.ride?.visible && !p.ride.kind.boat && Math.abs(b.x - focus[0]) < 4.5 && Math.abs(b.z - focus[1]) < 4.5) out.push({ x: b.x, z: b.z, y: b.g, vx: b.vx, vz: b.vz, h: b.h, long: b.long, wide: b.wide, car: true, id: b })
      if (p.seen && N.how < HOW.away && !(N.flags & FLAG.stands) && (N.y > -0.02 || dipAt(N.x, N.z)) && Math.abs(N.x - focus[0]) < 4.5 && Math.abs(N.z - focus[1]) < 4.5) out.push({ x: N.x, z: N.z, y: N.y, vx: N.vx, vz: N.vz, h: N.h, long: 0.012, wide: 0.012, car: false, id: p })
    }
  }
  // who of them stands where a fist or a foot reaches, and a blow that has landed: their own page says what it does to them
  const folk = () => [...pals.values()].filter(({ seen, u, N }) => seen && u.visible && u.act && N.how !== HOW.lying && !(N.flags & FLAG.ghost) && hypot(N.x - focus[0], N.z - focus[1]) < 0.4).map((p) => p.u)
  function hit(p, blow) {
    if (lent.mayHit && !lent.mayHit(p)) return
    room.send(p.id, { t: 'blow', ...blow })
    if (p.u.act) acts.struck(p.u, blow.fx, blow.fz, blow.force, blow.high)
  }
  function struck(from, m) {
    const p = pals.get(from),
      l = hypot(m.fx, m.fz)
    if (!p || !drive?.walker || ![m.fx, m.fz, m.force, m.hurt, m.high, m.down].every(Number.isFinite) || !(l > 0.5 && l < 1.5)) return
    if (hypot(p.N.x - drive.walker.x, p.N.z - drive.walker.z) > 0.35 || (lent.mayHit && !lent.mayHit(p))) return
    lent.hurtYou({ fx: m.fx / l, fz: m.fz / l, force: clamp(m.force, 0, 2.4), hurt: clamp(m.hurt, 0, 60), high: clamp(m.high, 0.2, 1.8), down: clamp(m.down, 0, 3) })
  }
  // two vehicles that meet, yours and one of theirs: each page moves its own. The page that sees it happen tells the other
  // one how it was, and there it happens when you are seen to arrive
  const fine = (v) => Math.round(v * 1e4) / 1e4
  function bump(a, b, hit) {
    const p = b.pal,
      { vx, vz, r } = b,
      { nx, nz, depth, px, pz } = hit
    if (time - p.metAt < 0.5) {
      // (once is enough: after that they only keep each other off)
      const v = (a.vx - vx) * nx + (a.vz - vz) * nz
      shift(a, nx * depth, nz * depth)
      if (v < 0) (a.vx -= v * nx), (a.vz -= v * nz)
      return 0
    }
    const hard = meet(a, b, hit)
    if (hard < 0.03) return hard
    p.metAt = time
    room.send(p.id, { t: 'bump', at: Math.round(room.now()), v: [b.vx - vx, b.vz - vz, b.r - r].map(fine), p: [px - b.x, pz - b.z].map(fine), n: [-nx, -nz].map(fine), hard: fine(hard), part: fine(a.heavy / (a.heavy + b.heavy)) })
    return hard
  }
  function bumped(from, m) {
    const p = pals.get(from)
    if (!p || !drive || ![m.v, m.p, m.n].every((l) => Array.isArray(l) && l.every(Number.isFinite)) || m.v.length !== 3 || ![m.at, m.hard, m.part].every(Number.isFinite)) return
    const [x, z] = m.p,
      l = hypot(...m.n) || 1
    p.due = { at: m.at, got: performance.now(), v: [clamp(m.v[0], -1.5, 1.5), clamp(m.v[1], -1.5, 1.5), clamp(m.v[2], -9, 9)], x: clamp(x, -0.3, 0.3), z: clamp(z, -0.3, 0.3), nx: m.n[0] / l, nz: m.n[1] / l, hard: clamp(m.hard, 0, 1.6), part: clamp(m.part, 0, 1) }
  }
  // back on the map, or out of the room: nobody is shown
  function hide() {
    bodies.length = dots.length = 0
    for (const p of pals.values()) {
      if (p.u.act) acts.drop(p.u, time)
      p.u.visible = p.fell = false
      putAway(p)
      if (p.tag) p.tag.visible = false
    }
  }
  return {
    pals, bodies, dots, step, seen, hide, hear, enlist, dress, dismiss, tell, folk, hit, struck, bump, bumped,
    under: null, // (what a game draws on the radar below the dots)
    lend: (o) => (lent = { ...lent, ...o }),
    get lent() {
      return lent
    },
    get room() {
      return room
    },
    set room(r) {
      room = r
      last = null
      lastRide = ''
      sentAt = toldAt = -9e9
      bodies.length = dots.length = 0
      if (!r) for (const p of [...pals.values()]) dismiss(p)
    },
    // (made ready with the rest of the drive: see enter() in drive.js)
    warm() {
      const u = spare[0] || folkOf.add(0xffffff, 0xffffff)
      if (u && !spare.includes(u) && ![...pals.values()].some((p) => p.u === u)) spare.push(u), (u.visible = false)
      // (a name tag that nobody sees: its shader is there before the first friend comes)
      if (room && !blank.tag) tagOf(blank).visible = false
    },
  }
})()
