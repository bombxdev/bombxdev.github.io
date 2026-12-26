// ---- hide and seek: the rules ----
// One team hides things in the town, the other one looks for them, inside a circle that keeps closing in. One page is the
// referee, that of the player who keeps the room (wire.js): from where everybody is and what they ask for it decides, and
// after each change every page gets the whole state (g) and shows it (hunt.js). Nothing in here knows about the screen or
// the town: what has to be known of the town is asked of env, times are those of the room's clock, in milliseconds.
const THINGS = {
    key: ['กุญแจ', 'ดอก'],
    mama: ['มาม่า', 'ซอง'],
    durian: ['ทุเรียน', 'ลูก'],
    chest: ['กล่องสมบัติ', 'กล่อง'],
    chicken: ['ไก่ทอดหาดใหญ่', 'จาน'],
  },
  // how wide each circle is (1 = 42 m), how long it stays, and how long it takes to close (seconds)
  AREAS = {
    small: { name: 'เล็ก', about: 'รัศมี 250 ม. · ราว 6 นาที', radii: [6, 3.4, 2, 1.2], rest: [40, 35, 30], shrink: [35, 30, 25] },
    mid: { name: 'กลาง', about: 'รัศมี 420 ม. · ราว 8 นาที', radii: [10, 6, 3.5, 2, 1.2], rest: [45, 40, 35, 30], shrink: [40, 35, 30, 25] },
    large: { name: 'ใหญ่', about: 'รัศมี 670 ม. · ราว 10 นาที', radii: [16, 10, 6, 3.5, 2, 1.2], rest: [55, 45, 40, 35, 30], shrink: [55, 45, 35, 30, 25] },
  },
  HIDE_TIMES = [60, 90, 120, 180],
  LAST = 75, // the countdown in the last circle
  OUTSIDE = 10, // so long you live outside the circle, and so long a thing stays there
  HINT = { every: 25, last: 15, first: 6, radii: [1.7, 1.2, 0.85, 0.6, 0.42, 0.3] }, // (the longer a thing lies in one place, the closer the hints)
  APART = { meet: 1, things: 0.5, again: 1.2 }, // where a thing may not be hidden: near the start, near others, near its last places
  GONE = 60, // for so long somebody may be away (their page is loaded anew, or they look at the map)
  EXPOSED = 40 // whoever carries a thing about for longer is seen on the map of those who look for it
const referee = (() => {
  const NEVER = 9e15,
    far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z),
    note_ = (g, ...what) => {
      g.log.push([++g.logs, ...what])
      if (g.log.length > 24) g.log.shift()
    },
    pickOf = (list, rnd) => list[Math.floor(rnd() * list.length * 0.99999)]
  // the circle at a moment: from one place and size to the next
  function ringAt(g, now) {
    const { from, to, t0, t1 } = g.ring,
      f = now <= t0 ? 0 : now >= t1 ? 1 : (now - t0) / (t1 - t0)
    return { x: from[0] + (to[0] - from[0]) * f, z: from[1] + (to[1] - from[1]) * f, r: from[2] + (to[2] - from[2]) * f, f }
  }
  // a new match. players: [{ id, n (name), c (colour), team: 's' looks for things | 'h' hides them }]
  function begin({ no, size, hide, meet }, players, now, env) {
    const area = AREAS[size] || AREAS.mid,
      R = area.radii[0],
      at = env.nest(meet[0], meet[1], R * 0.45, R),
      g = { no, size, meet, phase: 'hide', t0: now, until: now + hide * 1000, ring: { k: 0, from: [...at, R], to: [...at, R], t0: NEVER, t1: NEVER }, ends: 0, who: {}, things: [], hints: [], hintAt: 0, log: [], logs: 0, won: null, why: '' }
    for (const { id, n, c, team } of players) g.who[id] = { n, c, team, alive: true, finds: 0, first: 0, out: 0, gone: 0, ready: false }
    // everybody who hides has one thing to hide, somebody who does it alone two
    const hiders = players.filter((p) => p.team === 'h')
    for (const p of hiders)
      for (let k = 0; k < (hiders.length === 1 ? 2 : 1); k++) {
        const taken = g.things.map((t) => t.kind),
          free = Object.keys(THINGS).filter((k) => !taken.includes(k))
        g.things.push({ i: g.things.length, by: p.id, kind: pickOf(free.length ? free : Object.keys(THINGS), env.rnd), chosen: false, state: 'hand', x: 0, y: 0, z: 0, h: 0, since: now, past: [], hints: 0, hid: 0, foundBy: null, at: 0, out: 0 })
      }
    note_(g, 'begin')
    return g
  }
  const inPlay = (g) => g.things.filter((t) => t.state === 'hand' || t.state === 'hid'),
    living = (g, team) => Object.values(g.who).filter((w) => w.team === team && w.alive),
    over = (g, won, why, now) => {
      g.phase = 'over'
      g.won = won
      g.why = why
      g.over = now
      note_(g, 'over', won)
      return true
    }
  // the next circle, somewhere inside the present one
  function close(g, k, now, env) {
    const { radii, rest, shrink } = AREAS[g.size] || AREAS.mid,
      from = g.ring.to
    if (k >= radii.length - 1) {
      g.ring = { k, from, to: from, t0: NEVER, t1: NEVER }
      g.ends = now + LAST * 1000
      g.hintAt = Math.min(g.hintAt, now + HINT.last * 1000)
      note_(g, 'last')
      return
    }
    const r = radii[k + 1],
      t0 = now + rest[k] * 1000
    g.ring = { k, from, to: [...env.nest(from[0], from[1], from[2] - r, r), r], t0, t1: t0 + shrink[k] * 1000 }
    note_(g, 'ring', k)
  }
  function seek(g, now, env) {
    g.phase = 'seek'
    g.t0 = now
    g.until = 0
    g.hintAt = now + HINT.first * 1000
    for (const t of g.things) if (t.state === 'hand') t.since = now
    note_(g, 'seek')
    close(g, 0, now, env)
  }
  function lose(g, t, now) {
    t.state = 'lost'
    t.at = now
    g.hints = g.hints.filter((h) => h.i !== t.i)
  }
  function die(g, id, now, why) {
    const w = g.who[id]
    if (!w?.alive) return false
    w.alive = false
    w.died = now
    note_(g, 'dead', id, why)
    // (whatever they have hidden is out of the game with them)
    for (const t of inPlay(g)) if (t.by === id) lose(g, t, now)
    return true
  }
  // something found, by somebody who looks for it
  function find(g, t, id, now, how) {
    const w = g.who[id]
    t.state = 'found'
    t.foundBy = id
    t.at = now
    w.finds++
    w.first ||= now
    note_(g, how, id, t.i)
    g.hints = g.hints.filter((h) => h.i !== t.i)
    if (!inPlay(g).length) over(g, 's', 'found', now)
    return true
  }
  function hint(g, now, at, env) {
    const all = inPlay(g).filter((t) => t.state === 'hid' || at(t.by)),
      last = g.hints.at(-1),
      others = all.filter((t) => t.i !== last?.i)
    g.hintAt = now + (g.ends ? HINT.last : HINT.every) * 1000
    const t = pickOf(others.length ? others : all, env.rnd)
    if (!t) return false
    const held = t.state === 'hand',
      p = held ? at(t.by) : t,
      r = Math.min(held ? 0.7 : HINT.radii[Math.min(t.hints++, HINT.radii.length - 1)], ringAt(g, now).r * 0.8),
      a = env.rnd() * 2 * Math.PI,
      off = Math.sqrt(env.rnd()) * r * 0.75
    g.hints = [...g.hints.filter((h) => h.i !== t.i), { i: t.i, by: t.by, kind: t.kind, held, x: p.x + Math.cos(a) * off, z: p.z + Math.sin(a) * off, r, at: now, ...env.tell(p) }].slice(-5)
    note_(g, 'hint', t.i)
    return true
  }
  // four times a second. at(id): { x, z, y } of a player, or null when nothing has been heard of them for a while.
  // True: something is different now, everybody has to be told
  function step(g, now, dt, at, env) {
    if (g.phase === 'over') return false
    const before = g.logs
    // somebody who has gone, or fallen silent
    for (const [id, w] of Object.entries(g.who)) {
      if (!w.alive) continue
      const p = at(id)
      w.gone = p ? 0 : w.gone + dt
      if (w.gone > GONE) die(g, id, now, 'gone')
      else if (p && g.phase === 'seek') {
        // outside the circle. (Their own page counts as well, and says when it is over: this is for those who do not)
        const c = ringAt(g, now)
        w.out = far(p, c) > c.r + 0.03 ? w.out + dt : Math.max(0, w.out - dt * 0.5)
        if (w.out > OUTSIDE + 2.5) die(g, id, now, 'out')
      }
    }
    if (g.phase === 'hide') {
      if (!living(g, 'h').length) return over(g, 's', 'nohiders', now)
      if (!living(g, 's').length) return over(g, 'h', 'noseekers', now)
      const all = living(g, 'h')
      if (now >= g.until) seek(g, now, env)
      // (everybody is done, and says so)
      else if (all.every((w) => w.ready) && inPlay(g).every((t) => t.state === 'hid') && g.until - now > 4000) {
        g.until = now + 4000
        note_(g, 'ready')
      }
      return g.logs !== before
    }
    // what lies outside the circle for too long is gone
    const c = ringAt(g, now)
    for (const t of g.things)
      if (t.state === 'hid') {
        t.out = far(t, c) > c.r ? t.out + dt : 0
        if (t.out > OUTSIDE) {
          lose(g, t, now)
          note_(g, 'lost', t.i)
        }
      }
    if (!inPlay(g).length) return over(g, 's', g.things.some((t) => t.state === 'found') ? 'found' : 'lost', now)
    if (!living(g, 's').length) return over(g, 'h', 'noseekers', now)
    if (g.ends && now >= g.ends) return over(g, 'h', 'time', now)
    if (now >= g.ring.t1) close(g, g.ring.k + 1, now, env)
    else if (now >= g.ring.t0 && !g.ring.closing) {
      g.ring.closing = true
      note_(g, 'closing', g.ring.k)
    }
    if (now >= g.hintAt) hint(g, now, at, env)
    return g.logs !== before
  }
  // may a thing lie there? '' or what is against it
  function against(g, t, p, now) {
    const c = ringAt(g, now)
    if (far(p, c) > c.r - 0.05) return 'ring'
    if (far(p, { x: g.meet[0], z: g.meet[1] }) < APART.meet && g.phase === 'hide') return 'meet'
    if (g.things.some((o) => o !== t && o.i !== t.i && o.state === 'hid' && far(o, p) < APART.things)) return 'near'
    if (t.past.some(([x, z]) => far({ x, z }, p) < APART.again)) return 'again'
    return ''
  }
  // what a player asks for. True: done, everybody has to be told
  function act(g, now, from, m, at) {
    const w = g.who[from],
      t = g.things[m.i]
    if (!w?.alive || g.phase === 'over') return false
    const me_ = at(from)
    switch (m.a) {
      case 'kind':
        if (!t || t.by !== from || t.hid || t.state !== 'hand' || !Object.hasOwn(THINGS, m.kind)) return false
        t.kind = m.kind
        return (t.chosen = true)
      case 'hide':
        if (!t || t.by !== from || t.state !== 'hand' || ![m.x, m.y, m.z, m.h].every(Number.isFinite) || (me_ && far(me_, m) > 0.5) || against(g, t, m, now)) return false
        Object.assign(t, { state: 'hid', chosen: true, x: m.x, y: m.y, z: m.z, h: m.h, since: now, hid: t.hid + 1, hints: 0, out: 0 })
        note_(g, 'hid', from, t.i)
        return true
      case 'take':
        if (!t || t.by !== from || t.state !== 'hid' || (me_ && far(me_, t) > 0.35)) return false
        // (while nobody is looking yet, you may put it back where it was)
        if (g.phase === 'seek') t.past = [...t.past, [t.x, t.z]].slice(-4)
        Object.assign(t, { state: 'hand', since: now })
        w.ready = false
        g.hints = g.hints.filter((h) => h.i !== t.i)
        note_(g, 'moved', from, t.i)
        return true
      case 'ready':
        if (w.team !== 'h' || g.phase !== 'hide') return false
        w.ready = !!m.on
        return true
      case 'find':
        if (w.team !== 's' || g.phase !== 'seek' || t?.state !== 'hid' || (me_ && far(me_, t) > 0.45)) return false
        return find(g, t, from, now, 'found')
      case 'grab': {
        const o = t && at(t.by)
        if (w.team !== 's' || g.phase !== 'seek' || t?.state !== 'hand' || !o || !me_ || now - t.since < 2500 || far(me_, o) > 0.4) return false
        return find(g, t, from, now, 'grabbed')
      }
      case 'died':
        // (their own page has counted down the seconds outside)
        return g.phase === 'seek' && w.out > OUTSIDE * 0.5 && die(g, from, now, 'out')
    }
    return false
  }
  // who has won, who was the best: most things found, and of those with the same number the one who found one first.
  // Nobody has found anything: whoever's thing was the last to be moved, that is, lay longest where it was
  function result(g) {
    const all = Object.entries(g.who).map(([id, w]) => ({ id, ...w })),
      finders = all.filter((w) => w.finds).sort((a, b) => b.finds - a.finds || a.first - b.first),
      longest = [...g.things].filter((t) => t.state === 'hid').sort((a, b) => a.since - b.since)[0],
      mvp = finders[0] || (longest && all.find((w) => w.id === longest.by)) || null
    return { won: g.won, why: g.why, winners: all.filter((w) => w.team === g.won), losers: all.filter((w) => w.team !== g.won), mvp, how: finders[0] ? (finders[1]?.finds === finders[0].finds ? 'first' : 'most') : 'hid' }
  }
  return { begin, step, act, against, ringAt, inPlay, living, result }
})()
