// ---- parked along the streets: motorcycles side by side at the kerb before the shops, cars on the forecourts ----
// The places are thrown with the shops' own dice, so the same motorcycle always stands before the same shop. A pool of
// vehicles follows you about and fills the places nearest to you. Each is a body with a mass like any other (bodies.js):
// drive into a row and it falls over, one onto the next; with F you ride one away. Those in the garages of the houses
// (garages.js) are of the same kind, and so are the tuk-tuks that wait for passengers (bazaar.js)
const PARK = { bikes: 170, cars: 36, tuks: 10, cell: 2, reach: 6 }
const parkPlaces = new Map() // cell -> [{ x, z, y, h, car, hue, home: in a garage, fits: 'sedan': too short for a pickup, tuk: for a tuk-tuk }]
const CAR_AREA = [-0.085, -0.045, 0, 0.045, 0.085].flatMap((a) => [-0.034, 0, 0.034].map((b) => [a, b])) // where a car stands
let parkMade = false
function findParking() {
  parkMade = true
  const used = new Set(),
    spotKey = (x, z) => Math.round(x / 0.02) * 40000 + Math.round(z / 0.02),
    rows = new Map() // how many stand along each side of each street
  const free = (x, z) => {
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) if (used.has(spotKey(x + i * 0.02, z + j * 0.02))) return false
    return true
  }
  const add = (x, z, h, car, hue, fits = null, tuk = false) => {
    if (!tuk && bazaar.at(x, z, car ? 0.05 : 0.02)) return
    const key = cellKey(Math.floor(x / PARK.cell), Math.floor(z / PARK.cell))
    if (!parkPlaces.has(key)) parkPlaces.set(key, [])
    parkPlaces.get(key).push({ x, z, y: floorAt(x, z), h, car, hue, home: !!fits, fits, tuk })
  }
  // (theirs are the best places)
  for (const q of bazaar.ranks) {
    if (solid(q.x, q.z)) continue
    for (const b of [-0.03, 0, 0.03]) for (const a of [-0.06, -0.03, 0, 0.03, 0.06]) used.add(spotKey(q.x + cos(q.h) * a + sin(q.h) * b, q.z - sin(q.h) * a + cos(q.h) * b))
    add(q.x, q.z, q.h, true, q.hue, null, true)
  }
  for (const q of bazaar.racks) {
    if (solid(q.x, q.z) || onRoad(q.x, q.z) || !free(q.x, q.z) || stakeNear(q.x, q.z, 0.02) || bySign(q.x, q.z, 0.015)) continue
    used.add(spotKey(q.x, q.z))
    add(q.x, q.z, q.h, false, q.hue)
  }
  for (const q of garages.places) add(q.x, q.z, q.h, q.fits !== 'bike', q.hue, q.fits)
  for (const f of shopFronts) {
    const lo = min(f.ua, f.ub),
      hi = max(f.ua, f.ub)
    for (let k = Math.ceil(lo - 0.3); k + 1 <= hi + 0.3; k++) {
      // (before a house only where it has a shop)
      if (f.house && !f.shops.some((q) => k + 0.5 > q.a && k + 0.5 < q.b)) continue
      const u = clamp((f.l * (k + 0.5 - f.ua)) / (f.ub - f.ua), 0, f.l),
        x0 = f.x + f.ux * u,
        z0 = f.z + f.uz * u
      // out from the shop to the street
      let t = 0.02
      while (t < 0.5 && !onRoad(x0 + f.nx * t, z0 + f.nz * t)) t += 0.02
      // a car on the forecourt, nose to the wall or tail to it
      if (t > 0.2 && f.kind !== 1 && dice(k, f.own, 81) < (f.kind === 2 ? 0.5 : 0.3)) {
        const h = atan2(-f.nz, f.nx) + (dice(k, f.own, 82) < 0.6 ? PI : 0),
          x = x0 + f.nx * 0.105,
          z = z0 + f.nz * 0.105
        if (CAR_AREA.every(([a, b]) => {
          const X = x + f.nx * a + f.nz * b, Z = z + f.nz * a - f.nx * b
          return !solid(X, Z) && !onRoad(X, Z) && Math.abs(floorAt(X, Z) - floorAt(x, z)) < 0.012
        }) && !stakeHit({ x, z, h, long: 0.09, wide: 0.04, g: floorAt(x, z) }) && !bySign(x, z, 0.06, { before: true }) && free(x + f.nz * 0.03, z - f.nx * 0.03) && free(x - f.nz * 0.03, z + f.nx * 0.03) && free(x, z)) {
          for (const b of [-0.03, 0, 0.03]) for (const a of [-0.05, 0, 0.05]) used.add(spotKey(x + f.nx * a + f.nz * b, z + f.nz * a - f.nx * b))
          add(x, z, h, true, dice(k, f.own, 83))
        }
      }
      const bikesHere = f.kind < 2 && dice(k, f.own, 80) <= (f.kind ? 0.2 : 0.42),
        peopleHere = dice(k, f.own, 90) < STROLL.density[f.kind] * crowdedness(x0, z0)
      if (t >= 0.5 || (!bikesHere && !peopleHere)) continue
      // the street there, and the line of its kerb
      const X = x0 + f.nx * t,
        Z = z0 + f.nz * t
      // (nothing is left standing about on the forecourt of a petrol station)
      if (inYard(X, Z)) continue
      let best = 9,
        p = null,
        m = 0
      for (const q of cellsR.get(cellKey(Math.floor(X / RCELL), Math.floor(Z / RCELL))) || []) {
        const v = clamp((X - q.x) * q.c - (Z - q.z) * q.s, 0, q.l),
          d = hypot(X - q.x - q.c * v, Z - q.z + q.s * v) - q.hw
        if (d < best) [best, p, m] = [d, q, v]
      }
      if (!p) continue
      // On the line of the kerb, slanting the way the traffic runs, and more so on a main road: nothing sticks out into the
      // lane, nor far over the pavement. Most are backed in, so that you ride straight out into the street
      const side = (X - p.x) * p.s + (Z - p.z) * p.c > 0 ? 1 : -1,
        half = roadW(p.ri)[1] / 2,
        big = (town.roadClass?.[p.ri] || 'major') === 'major',
        n = 1 + Math.floor(dice(k, f.own, 84) * (f.kind || big ? 2 : 4)),
        way = side < 0 || town.roadOneway?.[p.ri] ? 1 : -1,
        nose = dice(k, f.own, 89) < 0.8 ? -1 : 1,
        minor = town.roadClass?.[p.ri] === 'minor',
        slant = big ? 1.25 + dice(k, f.own, 85) * 0.2 : 1.05 + dice(k, f.own, 85) * 0.25,
        apart = big ? 0.072 : 0.048
      if (peopleHere) strollAt(p, m, side, k, f.own)
      if (!bikesHere) continue
      if (!minor && half < 0.1) continue // the narrow carriageways of a divided street
      for (let i = 0; i < n; i++) {
        const v = m + (i - (n - 1) / 2) * apart,
          off = side * (half + (big ? -0.004 : minor ? -0.008 : 0.002) + (dice(k * 8 + i, f.own, 86) - 0.5) * 0.005),
          x = p.x + p.c * v + p.s * off,
          z = p.z - p.s * v + p.c * off,
          t = slant + (dice(k * 8 + i, f.own, 87) - 0.5) * 0.16,
          out = cos(t) * side * nose,
          on = sin(t) * way
        if (v < 0.02 || v > p.l - 0.02 || gapAt(p.ri, p.start + v) < 0.24 || lift[p.ri](p.start + v) > 0.003 || noGround(x, z, 0.03) || stakeNear(x, z, 0.022) || bySign(x, z, 0.02, { before: true }) || !free(x, z) || solid(x, z) || solid(x + p.s * side * 0.03, z + p.c * side * 0.03)) continue
        used.add(spotKey(x, z))
        rows.set(p.ri * 2 + (side > 0 ? 1 : 0), (rows.get(p.ri * 2 + (side > 0 ? 1 : 0)) || 0) + 1)
        add(x, z, atan2(p.s * on - p.c * out, p.c * on + p.s * out), false, dice(k * 8 + i, f.own, 88))
      }
    }
  }
  // the car parks of the big shops (nameboards.js, stations.js)
  fillLots()
  for (const [i, q] of carBays.entries()) if (!solid(q.x, q.z) && free(q.x, q.z)) add(q.x, q.z, q.h, true, dice(i, 7, 83))
  standAbout(free)
  // where there are many of them the riders keep a little further out
  for (const ln of lanes) if (ln.thin && (rows.get(ln.ri * 2 + (ln.side > 0 ? 1 : 0)) || 0) > ln.L * 0.7) ln.clear = 0.027
}
// would something round at a point stand where one of them is parked? (yards.js)
function parkedOn(x, z, r) {
  if (!parkMade) findParking()
  for (let i = Math.floor((x - 0.15) / PARK.cell); i <= Math.floor((x + 0.15) / PARK.cell); i++)
    for (let j = Math.floor((z - 0.15) / PARK.cell); j <= Math.floor((z + 0.15) / PARK.cell); j++)
      for (const q of parkPlaces.get(cellKey(i, j)) || []) {
        const dx = x - q.x,
          dz = z - q.z,
          c = cos(q.h),
          s = sin(q.h)
        if (Math.abs(dx * c - dz * s) < (q.car ? 0.1 : 0.036) + r && Math.abs(dx * s + dz * c) < (q.car ? 0.037 : 0.015) + r) return true
      }
  return false
}
// ---- the pool: { unit, b: its body, at: the place it stands at (null: nowhere now), hit: it was knocked away }
const parked = []
let parkedNear = [], // those you could touch
  sinceParked = 9
function park(dt) {
  if (!parkMade) findParking()
  // one or two more a frame until the pool is complete
  for (let i = 0; i < 6 && parked.length < PARK.bikes + PARK.cars + PARK.tuks; i++) {
    // (two thirds of the cars are saloons: hardly any garage is long enough for a pickup)
    const cars = parked.filter((p) => p.car && !p.tuk),
      tuks = parked.filter((p) => p.tuk).length,
      tuk = tuks < PARK.tuks && (parked.length % 20 === 7 || parked.length - tuks >= PARK.bikes + PARK.cars),
      car = tuk || (cars.length < PARK.cars && (parked.length % 9 === 4 || parked.length - tuks - cars.length >= PARK.bikes)),
      unit = tuk ? tuktuks.add(...TUKS[0]) : car ? (cars.filter((p) => p.unit.kind === pickups).length * 3 > cars.length ? sedans : pickups).add(0xffffff) : bikes.add(0xffffff, 0x2b3a55)
    if (!unit) break
    unit.visible = false
    unit.still = true
    parked.push({ unit, car, tuk, b: null, at: null, hit: false })
  }
  sinceParked += dt
  if (sinceParked > 0.4) {
    sinceParked = 0
    refill()
  }
}
// what stands around you in a grid of places. cost: how near, those down the street in front of you first
function placesAround(grid, R) {
  const [x, z] = focus,
    c = PARK.cell,
    ahead = [cos(drive.camYaw), -sin(drive.camYaw)],
    list = []
  for (let i = Math.floor((x - R) / c); i <= Math.floor((x + R) / c); i++)
    for (let j = Math.floor((z - R) / c); j <= Math.floor((z + R) / c); j++)
      for (const q of grid.get(cellKey(i, j)) || []) {
        const dx = q.x - x,
          dz = q.z - z,
          along = dx * ahead[0] + dz * ahead[1]
        q.cost = hypot(along > 0 ? along * 0.55 : along * 1.5, dx * ahead[1] - dz * ahead[0]) * (q.home ? 1.6 : 1)
        if (q.cost < R) list.push(q)
      }
  return list
}
function refill() {
  const [x, z] = focus,
    list = [[], [], []],
    sort = (q) => (q.tuk ? 2 : q.car ? 1 : 0)
  for (const q of placesAround(parkPlaces, PARK.reach)) list[sort(q)].push(q)
  list.forEach((want, which) => {
    const pool = parked.filter((p) => sort(p) === which),
      car = which === 1
    // (the nearest first)
    want.sort((p, q) => p.cost - q.cost)
    if (want.length > pool.length) want.length = pool.length
    const keep = new Set(want)
    for (const p of pool) {
      if (!p.at) continue
      if (p.hit ? hypot(p.b.x - x, p.b.z - z) > 4 : !keep.has(p.at)) clearAway(p)
      else if (!p.hit) keep.delete(p.at)
    }
    const idle = pool.filter((p) => !p.at)
    for (const q of keep) {
      if (q.by) continue
      // (a sedan or a pickup: always the same at the same place, if there is one left)
      const kind = car && (q.fits === 'sedan' || (q.hue * 57) % 1 < 0.5) ? sedans : pickups
      let i = car ? idle.findLastIndex((p) => p.unit.kind === kind) : idle.length - 1
      if (i < 0 && q.fits !== 'sedan') i = idle.length - 1
      if (i < 0) {
        if (!idle.length) break
        continue
      }
      stand(idle.splice(i, 1)[0], q)
    }
  })
}
function stand(p, q) {
  const { unit } = p,
    o = unit.o
  heal(unit)
  unit.rider = false
  unit.dead = true
  unit.brake = unit.back = false
  unit.lean = p.car ? 0 : -0.17
  unit.steer = p.car ? 0 : (q.hue - 0.5) * 0.7
  const tones = p.tuk ? TUKS.map(([c]) => c) : p.car ? CARS : BIKES
  unit.paint.set(tones[Math.floor(q.hue * tones.length)])
  o.position.set(q.x, q.y + 0.001 * LV, q.z)
  const [along, across] = tiltAt(q.x, q.z, q.h)
  o.rotation.set(across, q.h, along, 'YXZ')
  o.updateMatrix()
  unit.visible = unit.still = true
  p.at = q
  p.hit = false
  q.by = p
  p.b = bodyOf(unit, q.x, q.z, q.h, q.y)
  p.b.home = q.home
}
function clearAway(p) {
  if (p.b) loose.delete(p.b)
  heal(p.unit)
  p.unit.visible = false
  if (p.at) p.at.by = null
  p.at = p.b = null
  p.hit = false
}
// from here on it obeys whoever pushes it
function unpark(p) {
  p.hit = true
  p.unit.still = false
  loose.add(p.b)
  return p.b
}
// it has a new owner: the place stays empty, the pool gets another one
function letGo(b) {
  const i = parked.findIndex((p) => p.b === b)
  if (i < 0) return
  parked[i].unit.still = false
  parked.splice(i, 1)
  // (at once: the new body stands in the very same place)
  parkedNear = parkedNear.filter((p) => p.b !== b)
}
function noParking() {
  for (const p of parked) clearAway(p)
  parkedNear = []
  for (const list of parkPlaces.values()) for (const q of list) q.by = null
}
function parkedAround(x, z) {
  parkedNear = parked.filter((p) => p.at && !p.hit && Math.abs(p.at.x - x) < 0.8 && Math.abs(p.at.z - z) < 0.8)
}
