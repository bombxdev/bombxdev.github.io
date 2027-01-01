// ---- what goes on in the street round the markets ----
// Where stalls stand in rows, where tuk-tuks wait, where the visitors leave their motorcycles and where lanterns hang across
// the street. Those are places of the real town, kept in the plan (town.bazaar). In here they are only laid out: what a stall
// looks like stands in stalls.js, the vehicles are those of parked.js, the people those of strollers.js
const bazaar = (() => {
  const plan = town.bazaar || {},
    M = 0.384 * 0.08 * 0.94, // a metre of a stall, as of everything else before the shops (goods.js)
    WIDE = 2.08 * M, // from one to the next
    DEEP = 1.45 * M, // from its back to its counter's front
    stalls = [], // { i, kind, v, x, z: the middle of its back, h: turned by, n: dice of its own, row, kerb: it stands on the street }
    ranks = [], // tuk-tuks: { x, z, h, hue }
    racks = [], // motorcycles: { x, z, h, hue }
    strings = [], // lanterns: { a: [x, z], b: [x, z], high, apart, red }
    walk = new Set(plan.walk || []), // lanes where nobody drives: the people have all of it
    tight = new Map() // road -> [{ side, a, b, out }]: how far things reach from the kerb on to the street, from a to b
  // what goes together in one row, the most usual first
  const SORTS = {
    night: 'mango chicken prawns juice grill roti noodles squid icecream satay fruit dimsum chestnut sweets tea corn sushi',
    food: 'grill chicken noodles sushi tea juice roti dimsum sweets squid satay icecream corn mango',
    wear: 'shirts bags shoes pants caps toys phones gifts shirts dresses',
    both: 'shirts grill bags tea shoes chicken toys juice pants noodles caps sweets phones roti gifts icecream',
    kimyong: 'chestnut fruit nuts dried fruit gifts nuts fruit squid dried mango chestnut sweets',
    dry: 'nuts dried gifts shirts nuts bags dried toys pants',
  }
  const squeeze = (ri, side, a, b, out) => {
    if (!tight.has(ri)) tight.set(ri, [])
    tight.get(ri).push({ side, a, b, out })
  }
  // places along a street: n: how far along it, side: 1 to the right of the way it is drawn; off from its middle
  const along = (ri, side, n, off) => {
    const [x, z, a] = roads[ri].at(n, side * off)
    return [x, z, side > 0 ? a : a + Math.PI]
  }
  if (REAL) for (const [row, r] of (plan.rows || []).entries()) {
    const kinds = SORTS[r.sort].split(' '),
      kerb = r.road !== undefined,
      [x0, z0, x1, z1] = r.line || [],
      L = kerb ? r.to - r.from : hypot(x1 - x0, z1 - z0),
      many = Math.floor((L + 0.004) / WIDE),
      last = []
    if (kerb) squeeze(r.road, r.side, r.from, r.to, DEEP + 0.007)
    // (every street has its own order)
    let next = Math.floor(dice(row, 3, 140) * kinds.length)
    for (let i = 0; i < many; i++) {
      // a way through now and then
      if (i % 7 === 6 || dice(row, i, 141) < 0.05) continue
      let kind = kinds[next % kinds.length]
      for (let k = 0; k < kinds.length && last.includes(kind); k++) kind = kinds[++next % kinds.length]
      next += 1 + Math.floor(dice(row, i, 142) * 2.3)
      last.push(kind)
      if (last.length > 3) last.shift()
      const t = (i + 0.5 - many / 2) * WIDE
      let x, z, h
      // (seen by those who buy: a row runs from the left to the right)
      if (kerb) [x, z, h] = along(r.road, r.side, (r.from + r.to) / 2 + r.side * t, roadW(r.road)[1] / 2 - 0.004 - DEEP)
      else {
        const [ux, uz] = [(x1 - x0) / L, (z1 - z0) / L]
        x = (x0 + x1) / 2 + ux * t
        z = (z0 + z1) / 2 + uz * t
        h = atan2(-uz, ux)
      }
      stalls.push({ i: stalls.length, kind, v: Math.floor(dice(row, i, 143) * 2.999), x, z, h, n: 90000 + stalls.length, row, kerb, roof: r.roof })
    }
  }
  if (REAL) for (const [k, r] of (plan.ranks || []).entries()) {
    const spots = r.spots || []
    if (r.road !== undefined) {
      // one behind the other at the kerb, the way the traffic runs on that side
      const half = roadW(r.road)[1] / 2,
        back = !town.roadOneway?.[r.road] && r.side > 0,
        many = Math.floor((r.to - r.from) / 0.142)
      squeeze(r.road, r.side, r.from, r.to, 0.056)
      for (let i = 0; i < many; i++) {
        const [x, z, a] = roads[r.road].at((r.from + r.to) / 2 + (i + 0.5 - many / 2) * 0.142, r.side * (half - 0.0305))
        spots.push([x, z, back ? a + Math.PI : a])
      }
    }
    spots.forEach(([x, z, h], i) => ranks.push({ x, z, h: h + (dice(k, i, 145) - 0.5) * 0.05, hue: dice(k, i, 146), first: !i }))
  }
  // motorcycles side by side along a line, the front wheels towards where it runs on to its left
  if (REAL) for (const [k, [x0, z0, x1, z1]] of (plan.racks || []).entries()) {
    const L = hypot(x1 - x0, z1 - z0),
      many = Math.floor(L / 0.0335),
      h = atan2(-(z1 - z0), x1 - x0) + Math.PI / 2
    for (let i = 0; i < many; i++) {
      if (dice(k, i, 147) < 0.14) continue
      const t = (i + 0.5) / many
      racks.push({ x: mix(x0, x1, t), z: mix(z0, z1, t), h: h + (dice(k, i, 148) - 0.5) * 0.14, hue: dice(k, i, 149) })
    }
  }
  for (const [x0, z0, x1, z1, high = 5.4, white = 0] of plan.lanterns || []) strings.push({ a: [x0, z0], b: [x1, z1], high: high / MPU, white })
  // the line of a row of lanterns: its ends, how far it sags, how many hang from it, and where a place on it is
  function rope({ a, b, high }) {
    const ends = [a, b].map(([x, z]) => [x, hillAt(x, z) + high, z]),
      l = hypot(b[0] - a[0], b[1] - a[1]),
      sag = 0.05 * l
    return { ends, sag, many: Math.max(2, Math.round(l / 0.058)), at: (t) => [0, 1, 2].map((k) => mix(ends[0][k], ends[1][k], t) - (k === 1 ? 4 * sag * t * (1 - t) : 0)) }
  }
  // a place at a stall: u metres to the right of its middle, w out from its back
  const spot = (s, u, w) => [s.x + (cos(s.h) * u + sin(s.h) * w) * M, s.z + (cos(s.h) * w - sin(s.h) * u) * M]
  return {
    M, WIDE, DEEP, rope, spot,
    // does it stand there? (not where a lamp post or a house is in the way)
    stands(s) {
      if (s.open === undefined) {
        s.open = [-0.85, 0, 0.85].every((u) =>
          [0.1, 0.8, 1.4].every((w) => {
            const [x, z] = spot(s, u, w)
            return !buildingAt(x, z) && !deckAt(x, z) && !openWater(x, z) && !noGround(x, z, 0.02) && !stakeNear(x, z, 0.011) && !bySign(x, z, 0.006, { before: true })
          }),
        )
        s.y = floorAt(...spot(s, 0, 1.07))
      }
      return s.open
    }, stalls, ranks, racks, strings, walk, tight,
    // how far something stands out from the kerb there, and the way in and out of it. side: 1 to the right of the way the
    // street is drawn
    keep(ri, side, n) {
      let out = 0
      // (they begin to swing out well before it, and are clear of it when they get there)
      for (const q of tight.get(ri) || []) if (q.side === side && n > q.a - 0.6 && n < q.b + 0.6) out = max(out, q.out * smoothstep(clamp((min(n - q.a, q.b - n) + 0.14) / 0.44 + 1, 0, 1)))
      return out
    },
    // how far beside the middle of a street a car is put down on that side of it: in its lane, and clear of the stalls
    berth(ri, side, n) {
      const off = laneOf[ri](side, n),
        half = roadW(ri)[1] / 2 - 0.04
      return tight.has(ri) ? clamp(off, this.keep(ri, -1, n) - half, half - this.keep(ri, 1, n)) : off
    },
    // does something at (x, z), r wide, stand where one of the stalls is?
    at(x, z, r) {
      for (const q of stalls) {
        const dx = x - q.x,
          dz = z - q.z
        if (Math.abs(dx) > 0.1 + r || Math.abs(dz) > 0.1 + r) continue
        const u = dx * cos(q.h) - dz * sin(q.h),
          w = dx * sin(q.h) + dz * cos(q.h)
        if (Math.abs(u) < WIDE / 2 + r && w > -r && w < DEEP + r) return true
      }
      return false
    },
  }
})()
