// ---- people along the shops: they stroll up and down the pavement, or stand about at the kerb and talk ----
// Like the parked motorcycles (parked.js) they are thrown with the shops' own dice and always belong to the same stretch
// of pavement, most of them near the markets. A pool of figures follows you about and plays those nearest to you.
// They keep to the pavement; hit one and it falls like anyone else (hitPeople), walk into one and it stops or turns round,
// strike one and those who see it run (s.scared: until when)
const STROLL = { pool: 150, reach: 4, density: [0.19, 0.045, 0.08], stands: 0.3, stride: (2 * PI) / (0.108 * sin(0.5)) }
const strolls = new Map() // cell -> [{ x, z, ri, n, side, stands, h, id }]
const strollers = [] // { u: the figure, q: whom it plays (null: nobody now), m, w, h: how far along, how far out, heading }
let talkers = [], // those who stand: placed once all the motorcycles are
  lively = null,
  sinceStroll = 9
// how many more people there are than on an ordinary street: near a market or a big shop
function crowdedness(x, z) {
  lively ||= [...town.landmarks.filter((l) => ['market', 'mall', 'central', 'station'].includes(l.kind)), ...(town.places || []).filter((p) => p.cat === 'market' || p.cat === 'mall')].map((p) => p.at)
  let near2 = 9
  for (const [a, b] of lively) near2 = min(near2, (a - x) ** 2 + (b - z) ** 2)
  return 1 + 2.2 * Math.exp(-near2 / 1.2)
}
function addStroll(q) {
  const key = cellKey(Math.floor(q.x / PARK.cell), Math.floor(q.z / PARK.cell))
  if (!strolls.has(key)) strolls.set(key, [])
  strolls.get(key).push(q)
}
// someone before the shop at this bay (k, own: its dice), on this side of the street
function strollAt(p, m, side, k, own) {
  const n = p.start + m
  if (Math.abs(lift[p.ri](n)) > 0.003 || bazaar.walk.has(p.ri)) return
  const [kerb, asphalt] = roadW(p.ri),
    big = (town.roadClass?.[p.ri] || 'major') === 'major',
    id = Math.floor(dice(k, own, 92) * 1e6)
  if (dice(k, own, 91) < STROLL.stands) return void talkers.push({ ri: p.ri, n, side, off: asphalt / 2 + (big ? 0.012 : 0.0095), id })
  const mid = kerb / 2 - (big ? 0.0145 : 0.0085),
    [x, z] = roads[p.ri].at(n, side * mid)
  addStroll({ x, z, ri: p.ri, n, side, mid, apart: big ? 0.0055 : 0.0045, r: 0.4 + dice(id, 1, 1) * 1.1, v: 0.034 + dice(id, 1, 2) * 0.018, id })
}
// free: whether no motorcycle stands there
function standAbout(free) {
  for (const { ri, n, side, off, id } of talkers) {
    const two = dice(id, 2, 1) < 0.6,
      at = []
    for (const s of two ? [-1, 1] : [0]) {
      const [x, z, a] = roads[ri].at(n + s * 0.0125, side * off)
      if (gapAt(ri, n) < 0.05 || !free(x, z) || solid(x, z) || stakeNear(x, z, 0.014) || asphaltAt(x, z)) break
      // face to face, or watching the street
      at.push({ x, z, h: two ? a + (s < 0 ? 0 : PI) + side * s * 0.35 : a + side * (PI / 2) * (dice(id, 2, 2) < 0.7 ? 1 : -1) + (dice(id, 2, 3) - 0.5), stands: true, y: floorAt(x, z), id: id + s })
    }
    if (at.length === (two ? 2 : 1)) at.forEach(addStroll)
  }
  talkers = []
  // and those who fill the tanks (stations.js)
  for (const q of attendants) addStroll({ ...q, stands: true, y: floorAt(q.x, q.z) })
  // those who sell at the stalls of the markets, and those who buy there (bazaar.js)
  for (const s of bazaar.stalls) {
    if (!bazaar.stands(s)) continue
    const at = (u, w, h, id) => {
        const [x, z] = bazaar.spot(s, u, w)
        if (!solids.stuck(x, z, s.y + 0.01, s.y + 0.04, 0.007) && !stakeNear(x, z, 0.01)) addStroll({ x, z, h, stands: true, y: floorAt(x, z), id })
      },
      n = dice(s.n, 5, 150)
    at((dice(s.n, 6, 150) - 0.5) * 0.8, 0.4, s.h - PI / 2, 600000 + s.i * 4)
    for (let i = n < 0.28 ? 2 : n < 0.68 ? 1 : 0; i < 2; i++) at((i ? 0.42 : -0.42) + (dice(s.n, 7 + i, 150) - 0.5) * 0.36, 1.84 + dice(s.n, 9 + i, 150) * 0.16, s.h + PI / 2 + (dice(s.n, 11 + i, 150) - 0.5) * 0.9, 600001 + s.i * 4 + i)
  }
  // a driver beside the first tuk-tuk of a row
  for (const [i, q] of bazaar.ranks.entries()) {
    if (!q.first) continue
    const [x, z] = [q.x + cos(q.h) * 0.03 - sin(q.h) * 0.042, q.z - sin(q.h) * 0.03 - cos(q.h) * 0.042]
    if (!solid(x, z) && !stakeNear(x, z, 0.012)) addStroll({ x, z, h: q.h + 2.4, stands: true, y: floorAt(x, z), id: 690000 + i })
  }
  // and on a lane where nobody drives people stroll along between the stalls
  for (const ri of bazaar.walk)
    for (let i = 0, n = 0.2; n < roads[ri].length - 0.2; n += 0.1, i++) {
      const id = 700000 + ri * 100 + i,
        side = i % 2 ? 1 : -1,
        mid = 0.01 + 0.026 * dice(id, 1, 4),
        [x, z] = roads[ri].at(n, side * mid)
      addStroll({ x, z, ri, n, side, mid, apart: 0.005, r: 0.5 + dice(id, 1, 1) * 1.3, v: 0.026 + dice(id, 1, 2) * 0.016, id })
    }
}
// its stretch of the pavement: as far as both its ways, up and down, go without a street in between
const pavementOf = new Map()
function stretch(q) {
  q.a = q.n - q.r
  let end = q.n + q.r
  for (const way of [-1, 1]) {
    const key = (q.ri * 2 + (q.side > 0 ? 1 : 0)) * 2 + (way > 0 ? 1 : 0)
    if (!pavementOf.has(key)) pavementOf.set(key, pavements(roads[q.ri], q.side * q.mid + way * q.apart))
    const run = pavementOf.get(key).find(([a, b]) => q.n > a && q.n < b)
    if (!run) return void (q.len = 0)
    q.a = max(q.a, run[0])
    end = min(end, run[1])
  }
  q.len = end - q.a
}
function playStroll(s, q) {
  const { u } = s,
    woman = dice(q.id, 3, 1) < 0.52,
    scarf = woman && dice(q.id, 3, 2) < 0.3,
    of = (list, i) => list[Math.floor(dice(q.id, 3, i) * list.length)]
  u.paint.set(q.shirt ?? of(SHIRTS, 3))
  u.trim = of(scarf ? SCARVES : TROUSERS, 4)
  u.wear = q.shirt !== undefined ? (scarf ? WEAR.scarf : woman ? WEAR.hair : WEAR.cap) : (scarf ? WEAR.scarf | WEAR.skirt : woman ? WEAR.hair | (dice(q.id, 3, 5) < 0.35 ? WEAR.skirt : 0) : dice(q.id, 3, 5) < 0.14 ? WEAR.cap : 0) | (dice(q.id, 3, 6) < 0.25 ? WEAR.bag : 0)
  q.by = s
  Object.assign(s, { q, wait: 0, gone: dice(q.id, 3, 7), amp: 0, y: null, scared: 0, haste: 1 })
  if (!q.stands) {
    s.m = (dice(q.id, 3, 8) * 2 * q.len + time * q.v) % (2 * q.len)
    s.w = s.h = null
  }
  u.visible = true
  u.kind.age = 99
  u.swing = u.lift = u.pitch = u.lean = 0
}
function noStroll(s) {
  s.u.visible = false
  delete s.u.knock
  if (s.q) s.q.by = null
  s.q = null
}
function noStrollers() {
  strollers.forEach(noStroll)
}
function stroll(dt) {
  for (let i = 0; i < 8 && strollers.length < STROLL.pool; i++) {
    const u = walkers.add(0xffffff, 0x2b3a55)
    if (!u) break
    u.visible = false
    strollers.push({ u, q: null })
  }
  sinceStroll += dt
  if (sinceStroll > 0.4) {
    sinceStroll = 0
    const want = placesAround(strolls, STROLL.reach)
      .filter((q) => q.stands || (q.len === undefined && stretch(q), q.len > 0.12))
      .sort((p, q) => p.cost - q.cost)
    want.length = min(want.length, strollers.length)
    const keep = new Set(want)
    for (const s of strollers) if (s.q && !keep.has(s.q)) noStroll(s)
    const idle = strollers.filter((s) => !s.q)
    for (const q of keep) if (!q.by && idle.length) playStroll(idle.pop(), q)
  }
  const you = drive.walker
  strollers.forEach((s, i) => {
    const { u, q } = s
    if (!q) return
    const alarmed = you && s.scared > time && !u.knock
    if (q.stands) {
      u.o.position.set(q.x, q.y, q.z)
      u.o.rotation.set(0, alarmed ? atan2(q.z - you.z, you.x - q.x) : q.h + sin(time * 0.5 + q.id) * 0.14, 0)
      return
    }
    // away from you, as fast as they can
    if (alarmed && !s.fled) {
      const { x, z } = u.o.position
      if ((you.x - x) * cos(s.h || 0) - (you.z - z) * sin(s.h || 0) > 0) s.m = 2 * q.len - s.m
    }
    s.fled = !!alarmed
    s.haste += ((alarmed ? 3 : 1) - s.haste) * min(1, dt * 5)
    const dir = s.m < q.len ? 1 : -1,
      off = q.side * q.mid - dir * q.apart, // (on the left of whoever comes the other way)
      [x, z, a] = roads[q.ri].at(q.a + (dir > 0 ? s.m : 2 * q.len - s.m), (s.w ??= off)),
      way = a + (dir > 0 ? 0 : PI),
      turn = atan2(sin(way - (s.h ??= way)), cos(way - s.h))
    s.h += turn * min(1, dt * 7)
    s.w += (off - s.w) * min(1, dt * 4)
    let go = u.knock ? 0 : max(0, cos(turn))
    if (you && go) {
      // you are in the way: it waits, then turns round
      const dx = you.x - x,
        dz = you.z - z,
        ahead = dx * cos(s.h) - dz * sin(s.h)
      if (ahead > 0 && ahead < 0.038 && Math.abs(dx * sin(s.h) + dz * cos(s.h)) < 0.016 && Math.abs(you.y - (s.y || 0)) < 0.04) {
        go = 0
        if ((s.wait += dt * s.haste) > 1.2) {
          s.wait = 0
          s.m = 2 * q.len - s.m
        }
      } else s.wait = 0
    }
    // (running, the steps are longer as well as quicker)
    const run = clamp((s.haste - 1) / 2, 0, 1)
    s.m = (s.m + q.v * s.haste * go * dt) % (2 * q.len)
    s.gone += (q.v * s.haste * go * dt) / (1 + 0.55 * run)
    s.amp += ((go > 0.3 ? 0.5 + 0.35 * run : 0) - s.amp) * min(1, dt * 8)
    if (s.y === null || (drive.frame + i) % 6 === 0) s.y = floorAt(x, z)
    const f = s.gone * STROLL.stride
    u.o.position.set(x, s.y, z)
    u.o.rotation.set(0, s.h, 0)
    u.swing = sin(f) * s.amp
    u.lift = cos(f) * s.amp
    u.pitch = -0.13 * run
  })
}
