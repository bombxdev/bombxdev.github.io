// ---- the town as obstacles for whatever drives and walks: building outlines (and their roof height) in a coarse
// grid, bridge piers and ramps, canals, the edge of the board; and the height of the ground under a point
const GRID = 1,
  cellsB = new Map(),
  outlines = []
for (const list of [footprints, posts])
  for (const pts of list) {
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity
    for (const [x, z] of pts) {
      x0 = min(x0, x); x1 = max(x1, x); z0 = min(z0, z); z1 = max(z1, z)
    }
    const fp = { pts, x0, x1, z0, z1, top: pts.top ?? 0, post: list === posts }
    outlines.push(fp)
    for (let i = Math.floor(x0 / GRID); i <= Math.floor(x1 / GRID); i++)
      for (let j = Math.floor(z0 / GRID); j <= Math.floor(z1 / GRID); j++) {
        const key = cellKey(i, j)
        if (!cellsB.has(key)) cellsB.set(key, [])
        cellsB.get(key).push(fp)
      }
  }
// (rolls: without the steps and platforms that a vehicle drives up on: wheels.js)
function buildingAt(x, z, rolls = false) {
  const list = cellsB.get(cellKey(Math.floor(x / GRID), Math.floor(z / GRID)))
  if (!list) return
  for (const fp of list) {
    if (x < fp.x0 || x > fp.x1 || z < fp.z0 || z > fp.z1) continue
    const { pts } = fp
    if (rolls && pts.climb) continue
    let inside = false
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const [xi, zi] = pts[i], [xj, zj] = pts[j]
      if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside
    }
    if (inside) return fp
  }
}
// streets on the ground, in a fine grid of their own: this is asked many times for every step of the car
const RCELL = 1,
  cellsR = new Map()
for (const p of streets) {
  const x1 = p.x + p.l * p.c,
    z1 = p.z - p.l * p.s,
    e = p.hw + 0.02
  for (let i = Math.floor((min(p.x, x1) - e) / RCELL); i <= Math.floor((max(p.x, x1) + e) / RCELL); i++)
    for (let j = Math.floor((min(p.z, z1) - e) / RCELL); j <= Math.floor((max(p.z, z1) + e) / RCELL); j++) {
      const key = cellKey(i, j)
      if (!cellsR.has(key)) cellsR.set(key, [])
      cellsR.get(key).push(p)
    }
}
function onRoad(x, z) {
  const list = cellsR.get(cellKey(Math.floor(x / RCELL), Math.floor(z / RCELL)))
  if (list)
    for (const p of list) {
      const dx = x - p.x,
        dz = z - p.z,
        u = clamp(dx * p.c - dz * p.s, 0, p.l),
        e = p.hw + 0.01
      if ((dx - p.c * u) ** 2 + (dz + p.s * u) ** 2 < e * e && !overhead(p, u)) return true
    }
  // (the forecourt of a petrol station is as good as one)
  return inYard(x, z)
}
// the deck of a bridge under your wheels (or feet), if they are at height y: you are on it, or just rolling on
// to it where the ramp begins. Lower down you are beside or below it
const STEP_UP = 0.012
function deckUnder(x, z, y) {
  const d = deckAt(x, z)
  return d && y > d.y - STEP_UP ? d : null
}
// water: the people of the town keep out of all of it. You, and anything with wheels, can fall into the ones that are dug
// out (water.js); those on the slopes are only a picture, and hold you back at their bank
// (whether you are over one of the deep ones, shoreAt knows)
const flatPools = pools.filter((p) => !p.deep),
  wet = (x, z) => (shoreAt(x, z) < 0 || near(x, z, water, -0.02) || inPool(x, z, 0, flatPools)) && !onRoad(x, z),
  shallow = (x, z) => shoreAt(x, z) > 0.04 && (near(x, z, water, -0.02) || inPool(x, z, 0, flatPools)) && !onRoad(x, z)
const outside = (x, z) => Math.abs(x) > W / 2 - 0.1 || Math.abs(z) > D / 2 - 0.1
// something that stops you at a point. canals: true for all water, 1 for the shallow ones only. y: the height you are at,
// up: you are on a bridge (its parapets hold you in). houses: false for people on foot, who have walls of their own (solids.js)
function solid(x, z, canals = true, y = 0, up = false, houses = true) {
  if (outside(x, z)) return true
  const d = deckAt(x, z)
  if (d) {
    if (y > d.y - STEP_UP) return false
    if (d.up < CLEAR) return true // the side wall of the ramp
  } else if (up) return true
  const dip = houses && dipWall(x, z, y)
  if (dip) return dip !== 1
  return (houses && !!buildingAt(x, z, houses === 2)) || (canals && (canals === 1 ? shallow(x, z) : wet(x, z)))
}
// what the way from a free point (ox, oz) to a blocked one (px, pz) has run into: the direction it pushes back
function wallAt(ox, oz, px, pz, y = 0, up = false) {
  const mx = px - ox,
    mz = pz - oz
  let n = null
  // (never along with the movement: a wall that did would hold you for good)
  const push = (nx, nz) => {
    const l = hypot(nx, nz)
    if (l > 1e-9 && nx * mx + nz * mz < 0) n = [nx / l, nz / l]
  }
  const deck = deckAt(up ? ox : px, up ? oz : pz),
    dip = dipWall(px, pz, y),
    house = !up && buildingAt(px, pz, true)
  if (dip && dip !== 1) push(dip[0], dip[1])
  else if (outside(px, pz)) push(Math.abs(px) > W / 2 - 0.1 ? -px : 0, Math.abs(pz) > D / 2 - 0.1 ? -pz : 0)
  else if (up || (deck && deck.up < CLEAR && y <= deck.y - STEP_UP)) {
    // a parapet pushes back to the middle of the bridge, the side of a ramp away from it
    if (deck) {
      const a = roads[deck.sp.road].at(deck.n)[2],
        k = (up ? -1 : 1) * Math.sign(deck.off)
      push(sin(a) * k, cos(a) * k)
    }
  } else if (house) {
    // the side of the house that lies in between
    let first = 1.001
    const { pts } = house
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const ax = pts[j][0] - ox,
        az = pts[j][1] - oz,
        ex = pts[i][0] - pts[j][0],
        ez = pts[i][1] - pts[j][1],
        d = mx * ez - mz * ex
      if (Math.abs(d) < 1e-14) continue
      const t = (ax * ez - az * ex) / d,
        s = (ax * mz - az * mx) / d
      if (t < -0.001 || t > first || s < -0.001 || s > 1.001) continue
      first = t
      push(-ez * Math.sign(d), ex * Math.sign(d))
    }
  } else {
    // the bank of a canal
    let near = Infinity
    for (const p of gridOf(water).get(cellKey(Math.floor(ox / CELL), Math.floor(oz / CELL))) || []) {
      const dx = ox - p.x,
        dz = oz - p.z,
        u = clamp(dx * p.c - dz * p.s, 0, p.l),
        ex = dx - p.c * u,
        ez = dz + p.s * u,
        d = hypot(ex, ez) - p.hw
      if (d >= near) continue
      near = d
      push(ex, ez)
    }
  }
  if (n) return n
  // or else the average direction to the free points around, or straight back
  let nx = 0,
    nz = 0
  for (let k = 0; k < 12; k++) {
    const a = (k * PI) / 6,
      c = cos(a),
      s = sin(a)
    if (solid(px + c * 0.03, pz + s * 0.03, true, y, up)) {
      nx -= c
      nz -= s
    }
  }
  push(nx, nz)
  if (!n) push(-mx, -mz)
  return n || [0, 0]
}
// where the railway crosses water at the level of the ground: a closed floor
const railOver = (x, z) => near(x, z, tracks, 0) && !railwayAt(x, z, 0.1)
// the piers at the water, by square (boats.js)
const pierCells = new Map()
// the surface under a point for something at height y: the bridge, the road (down in a dip as well), the terrain (the flat board
// is at 0), the planks of a pier, or the bank and the bottom of a canal. Whoever is down there has the streets that cross it
// overhead
function floorAt(x, z, road = onRoad(x, z), y = 0) {
  const deep = dipAt(x, z)
  if (deep) return 0.15 * LV - deep
  if (road && y > -0.02) return roadY(x, z) + 0.15 * LV
  if (dug.cells.has(cellKey(Math.floor(x), Math.floor(z)))) {
    const d = shoreAt(x, z)
    if (d < 0 && (y <= -0.02 || !railOver(x, z))) {
      const { stone } = shore,
        planks = pierAt(x, z)
      return planks !== null && y > planks - 0.02 ? planks : stone ? BED : bankY(x, z) ?? bankAt(d, false)
    }
  }
  return max(0, meshAt(x, z))
}
// the bare ground at a point: the terrain, the street down in a dip, or the bank of the railway
function landAt(x, z) {
  const deep = dipAt(x, z)
  if (deep) return 0.15 * LV - deep
  const bank = railwayAt(x, z)
  return max(0, meshAt(x, z), bank && !bank.over ? bank.top : 0)
}
const groundY = (x, z, y = 0, road) => deckUnder(x, z, y)?.y ?? floorAt(x, z, road, y)
// on a bridge, high enough that its parapets hold you in
const aloft = (c) => !!c.deck && c.deck.up > STEP_UP
// ---- poles and trunks: thinner than anything above, so they have a grid and a test of their own ----
const SCELL = 0.5,
  cellsS = new Map()
let staked = 0
function stakesAt(i, j) {
  // (some are only put up when the first drive begins)
  for (; staked < stakes.length; staked++) {
    const q = stakes[staked],
      key = cellKey(Math.floor(q.x / SCELL), Math.floor(q.z / SCELL))
    if (!cellsS.has(key)) cellsS.set(key, [])
    cellsS.get(key).push(q)
  }
  return cellsS.get(cellKey(i, j))
}
// the pole that a box { x, z, h, long, wide, g } has run into: { nx, nz: which way the box has to go, depth, px, pz }
function stakeHit(b) {
  const c = cos(b.h),
    s = sin(b.h),
    far = b.long + 0.03
  let best = null
  for (let i = Math.floor((b.x - far) / SCELL); i <= Math.floor((b.x + far) / SCELL); i++)
    for (let j = Math.floor((b.z - far) / SCELL); j <= Math.floor((b.z + far) / SCELL); j++)
      for (const q of stakesAt(i, j) || []) {
        const dx = b.x - q.x,
          dz = b.z - q.z,
          u = dx * c - dz * s,
          w = dx * s + dz * c,
          ou = b.long + q.r - Math.abs(u),
          ow = b.wide + q.r - Math.abs(w)
        if (ou <= 0 || ow <= 0 || Math.abs(q.y - b.g) > 0.06) continue
        const front = ou < ow,
          k = Math.sign(front ? u : w) || 1,
          depth = front ? ou : ow
        if (best && best.depth > depth) continue
        best = { nx: front ? c * k : s * k, nz: front ? -s * k : c * k, depth, px: q.x, pz: q.z, of: q }
      }
  return best
}
// one that is gone (stakes: it may be put up again)
function unstake(q) {
  const list = stakesAt(Math.floor(q.x / SCELL), Math.floor(q.z / SCELL)),
    i = list ? list.indexOf(q) : -1
  if (i >= 0) list.splice(i, 1)
}
// is one closer to a point than r? (y: for somebody at that height, who may be above its top; h: how high it is)
function stakeNear(x, z, r, y = null) {
  for (let i = Math.floor((x - r) / SCELL); i <= Math.floor((x + r) / SCELL); i++)
    for (let j = Math.floor((z - r) / SCELL); j <= Math.floor((z + r) / SCELL); j++)
      for (const q of stakesAt(i, j) || []) if (hypot(q.x - x, q.z - z) < r + q.r && (y === null || (y < q.y + (q.h || 0.1) && y > q.y - 0.05))) return q
  return null
}
