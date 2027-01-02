// drive mode state (drive.js); react(time, dt): how the cars around you take notice of you (traffic.js);
// crowd: how moving things are drawn while driving (pack.js);
// focus [x, z, r]: while driving, only what is within r of you is moved and drawn (the rest is past the
// far end of the view anyway); frameMs: the time of the frame being drawn (from requestAnimationFrame)
let drive = null,
  react = null,
  crowd = null,
  focus = null,
  frameMs = 0
const nearFocus = (b, r = focus?.[2]) => !focus || (b[0] - r < focus[0] && focus[0] < b[1] + r && b[2] - r < focus[1] && focus[1] < b[3] + r)
function boxOf(route) {
  const b = [Infinity, -Infinity, Infinity, -Infinity]
  for (const { x, z, l, c, s } of route.parts)
    for (const [px, pz] of [[x, z], [x + l * c, z - l * s]]) {
      b[0] = min(b[0], px)
      b[1] = max(b[1], px)
      b[2] = min(b[2], pz)
      b[3] = max(b[3], pz)
    }
  return b
}
const movers = []
function model(parts) {
  const obj = new T.Group()
  for (const [x, y, z, w, h, d, color, shape = cube] of parts) {
    const part = new T.Mesh(shape, new T.MeshLambertMaterial({ color }))
    part.position.set(x, y, z)
    part.scale.set(w, h, d)
    part.castShadow = true
    obj.add(part)
  }
  scene.add(obj)
  return obj
}
const paint = [0xffc437, 0xc83824, 0x1e84a6, 0xfff2d9, 0x178a68]
// ---- the kinds of things that move. Each has a plain model for the map and the distance, and a detailed one for
// close up (models.js); every car and every person is one instance of its kind. A pool is a list of instances that
// is written anew every frame: matrix, paint, a (wheel angle and steering, or the swing of the legs; pitch; lean),
// b (lamps or clothes; dents; second colour; door, rider or sitting)
const kinds = []
const upload = (attr, n) => {
  if (!attr) return
  attr.clearUpdateRanges()
  attr.addUpdateRange(0, n)
  attr.needsUpdate = true
}
// (joined: all numbers of one thing side by side, so that a frame sends the whole list to the card in one go)
const JOINED = 27
function pool(geo, most, joined = false) {
  const g = new T.BufferGeometry(),
    data = joined && new T.InstancedInterleavedBuffer(new Float32Array(most * JOINED), JOINED).setUsage(T.DynamicDrawUsage),
    list = (size, from) => (data ? new T.InterleavedBufferAttribute(data, size, from) : new T.InstancedBufferAttribute(new Float32Array(most * size), size).setUsage(T.DynamicDrawUsage))
  g.setIndex(geo.index)
  for (const key of ['position', 'normal', 'aCol', 'aHub']) g.setAttribute(key, geo.attributes[key])
  g.setAttribute('iA', list(4, 16))
  g.setAttribute('iB', list(4, 20))
  g.boundingSphere = new T.Sphere()
  const m = new T.InstancedMesh(g, moving, joined ? 1 : most)
  m.instanceColor = list(3, 24)
  if (data) m.instanceMatrix = list(16, 0)
  else m.instanceMatrix.setUsage(T.DynamicDrawUsage)
  m.customDepthMaterial = movingShadow
  m.castShadow = true
  m.frustumCulled = false
  m.count = 0
  m.userData.moves = true
  return { m, most, n: 0, data, at: m.instanceMatrix.array, col: m.instanceColor.array, a: g.attributes.iA.array, b: g.attributes.iB.array }
}
// far, near: how to build the two models. long, wide: half its size on the board; heavy: its mass, a saloon car is 1
function kind(name, o) {
  const k = { name, near: null, scale: 1, legs: false, long: 0, wide: 0, heavy: 1, roll: 0.05, ...o, units: [] }
  k.plain = k.far()
  k.map = pool(k.plain, k.most)
  scene.add(k.map.m)
  k.add = (color, trim = 0xffffff, wear = 0) => {
    const i = k.units.length
    if (i >= k.most) return null
    const u = {
      kind: k, o: new T.Object3D(), visible: true, paint: new T.Color(color), trim, wear,
      roll: 0, steer: 0, pitch: 0, lean: 0, swing: 0, lift: 0, sit: 0, blow: 0, door: 0, rider: true, foot: 0, tip: 0,
      brake: false, back: false, signal: 0, dentRow: -1, dents: 0, damage: 0,
    }
    u.o.scale.setScalar(k.scale)
    k.units.push(u)
    writeLooks(k.map, u, i)
    k.map.b[i * 4] = wear
    k.map.b[i * 4 + 1] = k.map.b[i * 4 + 3] = 0
    k.map.m.geometry.attributes.iB.needsUpdate = k.map.m.instanceColor.needsUpdate = true
    k.map.m.count = i + 1
    return u
  }
  kinds.push(k)
  return k
}
function writeLooks(p, u, i) {
  p.col[i * 3] = u.paint.r
  p.col[i * 3 + 1] = u.paint.g
  p.col[i * 3 + 2] = u.paint.b
  p.b[i * 4 + 2] = u.trim
}
// a person knocked over by your car, or diving out of its way: thrown along and down, lies a moment, gets
// up and walks back onto its way (u.knock = { t0, x, y, z, vx, vz, a, lie, dive } set by the drive mode).
// reel: only staggers back a step or two and stays on its feet (a punch)
function knockPose(u) {
  const k = u.knock,
    o = u.o,
    e = time - k.t0
  if (e < 0 || e > k.lie + (k.quick ? 0.6 : 2.1)) {
    o.rotation.x = o.rotation.z = 0
    return void delete u.knock
  }
  // where its own way has it now (the mover just put it there)
  const rx = o.position.x,
    rz = o.position.z,
    ry = o.position.y
  const slide = (1 - Math.exp(-4 * min(e, k.lie))) / 4,
    PSc = o.scale.x
  let x = k.x + k.vx * slide,
    z = k.z + k.vz * slide
  // (not through a wall or a railing)
  if (k.vx || k.vz) {
    const g = (k.g ?? k.y) + 0.014
    k.free ??= !solids.stuck(k.x, k.z, g, g + 0.02, 0.005)
    if (k.free && solids.stuck(x, z, g, g + 0.02, 0.005)) {
      ;[x, z] = k.last || [k.x, k.z]
      Object.assign(k, { x, z, vx: 0, vz: 0 })
    } else k.last = [x, z]
  }
  // (on a slope, a ramp or a terrace the floor goes along; over the edge of one they fall)
  const floor = floorFor(x, z, k.g ?? k.y),
    since = min(0.05, time - (k.now ?? time))
  k.now = time
  k.fall = k.g === undefined || floor > k.g - 0.004 ? 0 : k.fall + GRAVITY * since
  k.g = k.fall ? max(floor, k.g - k.fall * since) : floor
  let tilt = 0,
    px = x,
    pz = z,
    py = k.g,
    a = k.a,
    swing = 0
  if (k.reel && e < k.lie + 0.6) {
    const f = e < k.lie ? sin(PI * Math.sqrt(e / k.lie)) : 0
    tilt = 0.5 * f
    swing = 0.55 * f
  } else if (e < k.lie) {
    // thrown: a hop, falling flat (backwards when hit, face first when diving), limbs flailing at first
    const f = min(1, e / (k.dive ? 0.3 : 0.38))
    tilt = (k.dive ? -1 : 1) * (PI / 2) * f * f * (3 - 2 * f)
    py += Math.max(0, sin(PI * min(1, e / 0.42))) * k.hop + Math.abs(sin(tilt)) * 0.1 * PSc
    // (off the roof of a car)
    if (k.high) py += max(0, k.high - 0.21 * e * e)
    swing = e < 0.5 ? sin(e * 40) * 0.9 : 0
  } else if (e < k.lie + 0.6) {
    // getting up
    const f = 1 - (e - k.lie) / 0.6
    tilt = (k.dive ? -1 : 1) * (PI / 2) * f * f
    py += Math.abs(sin(tilt)) * 0.1 * PSc
  } else {
    // walking back
    const f = min(1, (e - k.lie - 0.6) / 1.5),
      g = f * f * (3 - 2 * f)
    px = mix(x, rx, g)
    pz = mix(z, rz, g)
    py = floorFor(px, pz, mix(k.g, ry, g))
    if (hypot(rx - x, rz - z) > 0.01) a = atan2(-(rz - z), rx - x)
    swing = sin(time * 8) * 0.57
  }
  o.position.set(px, py, pz)
  o.rotation.set(0, a, tilt)
  u.swing = swing
  u.lift = e < k.lie ? swing * 0.6 : cos(time * 8) * 0.57
  u.visible = true
}
// everything on the board, for the map; while driving only what is around you is drawn (pack.js)
function flushFleets() {
  if (focus && crowd) return crowd.flush()
  for (const { units, map, legs } of kinds) {
    const { at, a, m } = map
    for (let i = 0; i < units.length; i++) {
      const u = units[i],
        o = i * 16
      if (u.knock) knockPose(u)
      if (u.visible) {
        u.o.updateMatrix()
        at.set(u.o.matrix.elements, o)
      } else {
        at.fill(0, o, o + 15)
        at[o + 15] = 1
      }
      if (legs) {
        a[i * 4] = u.swing
        a[i * 4 + 1] = u.lift
      }
    }
    upload(m.instanceMatrix, units.length * 16)
    if (legs) upload(m.geometry.attributes.iA, units.length * 4)
  }
}
// true scale: cars ~1.5x and people ~1.3x life size so they stay visible
const PS = REAL ? 0.08 : S < 1 ? S * 1.15 : 1,
  CS = REAL ? 0.15 : S < 1 ? S * 1.1 : 1
const walkers = kind('person', { far: FAR.person, near: anybody, most: 3500, scale: PS, legs: true, reach: 13, close: 170, away: 420 })
// shirts and trousers as people wear them here: many whites and pale blues, school and office clothes, some bright ones
const SHIRTS = [0xf4f3ee, 0xf4f3ee, 0xdfe6ea, 0xa9c8dc, 0x3f6f9f, 0x24344f, 0x22252b, 0x8c2f2a, 0xc9483a, 0xe0b04a, 0x5f8f6a, 0x7a5f8f, 0xd98fa3, 0x8a8f94],
  TROUSERS = [0x26324a, 0x26324a, 0x1d1f24, 0x3c3f45, 0x5a4a3a, 0x8a7f6a, 0x37475f],
  SCARVES = [0x2a2d33, 0x7a4f6a, 0xc9b8a4, 0x4a6f7f, 0x8c5a4a, 0xd8d2c6, 0x3f5a4a]
function person(bag) {
  const woman = random() < 0.52,
    scarf = woman && random() < 0.3,
    wear = (scarf ? WEAR.scarf | WEAR.skirt : woman ? WEAR.hair | (random() < 0.35 ? WEAR.skirt : 0) : random() < 0.14 ? WEAR.cap : 0) | (bag ? WEAR.bag : 0)
  return walkers.add(pick(SHIRTS), pick(scarf ? SCARVES : TROUSERS), wear) || { o: new T.Object3D(), visible: false, swing: 0 }
}
// ---- the vehicles. long, wide: half their size on the board; top: how fast you can drive one (u/s), pull: how hard it
// pulls, axles: the wheelbase, roll: the radius of a wheel; seat: where its driver gets in (along, to the right)
const LEN = 0.24 * CS // a metre of a vehicle, on the board
const vehicle = (name, long, wide, o) => kind(name, { far: FAR[name], near: MODEL[name], scale: CS, long: long * LEN, wide: wide * LEN, close: 60, away: 160, car: true, ...o, axles: o.axles * LEN, roll: o.roll * LEN, seat: o.seat.map((v) => v * LEN) })
const sedans = vehicle('sedan', 2.24, 0.88, { most: 1100, top: 1.2, pull: 1, axles: 2.64, roll: 0.31, seat: [0.1, 1.35], high: 1.47 }),
  pickups = vehicle('pickup', 2.6, 0.94, { most: 850, heavy: 1.5, top: 1.1, pull: 0.92, axles: 3.12, roll: 0.38, seat: [0.35, 1.42], high: 1.78 }),
  vans = vehicle('van', 2.6, 0.95, { most: 260, heavy: 1.9, top: 1, pull: 0.8, axles: 3, roll: 0.33, seat: [1.1, 1.45], high: 2.23 }),
  songthaews = vehicle('songthaew', 2.42, 0.89, { most: 480, heavy: 1.5, top: 0.85, pull: 0.72, axles: 2.92, roll: 0.34, seat: [0.5, 1.4], high: 2.12, open: true }),
  tuktuks = vehicle('tuktuk', 1.65, 0.68, { most: 420, heavy: 0.7, top: 0.58, pull: 0.62, axles: 1.93, roll: 0.27, seat: [0.75, 1.2], high: 1.8, open: true }),
  trucks = vehicle('truck', 3.12, 1.1, { most: 130, heavy: 4, top: 0.72, pull: 0.45, axles: 4.1, roll: 0.42, seat: [2.3, 1.6], high: 2.75 }),
  bikes = vehicle('bike', 0.92, 0.34, { most: 1900, heavy: 0.2, top: 0.95, pull: 1.1, axles: 1.24, roll: 0.29, seat: [-0.15, 0.62], high: 1.75, thin: true, close: 130, away: 260 }),
  salengs = vehicle('saleng', 0.94, 0.78, { most: 330, heavy: 0.38, top: 0.36, pull: 0.45, axles: 1.24, roll: 0.29, seat: [-0.15, 1.05], high: 1.98, thin: true, close: 30, away: 60 })
// the paint of cars as you meet them on Thai roads: white, silver, grey and black first of all
const CARS = [0xf1f1ee, 0xf1f1ee, 0xf1f1ee, 0xe6e4dc, 0xb9bdc1, 0xb9bdc1, 0xa9adb1, 0x7c8186, 0x55595e, 0x17191c, 0x17191c, 0x24272c, 0x8c1f1d, 0xb3261e, 0x1f3f77, 0x2b5f8f, 0x8a7a62, 0x4a3b30],
  // body and canopy of the songthaews and tuk-tuks, cab and box of the lorries
  SONGS = [[0xf1f1ee, 0x2f7f58], [0xf1f1ee, 0x2a5fa8], [0x6b1a1f, 0x1c1d21], [0x6b1a1f, 0x1c1d21], [0x9b1f22, 0x1f2024], [0x24437c, 0x24437c], [0x2f7f58, 0x2f7f58]],
  TUKS = [[0x3f9fd8, 0x26282c], [0x3a97d4, 0x2b2d31], [0x4aa9dc, 0x26282c], [0x2b6fc4, 0x26282c], [0x2390a8, 0x2b2d31], [0xc22a26, 0x26282c]],
  LORRIES = [[0xf1f1ee, 0xe4e4e0], [0x2b5f9f, 0xe4e4e0], [0xf1f1ee, 0x3a6ea8], [0x3f8f5f, 0xd9d4c4], [0xc9483a, 0xe4e4e0]],
  BIKES = [0xb3261e, 0xb3261e, 0x1f3f77, 0x2b5f8f, 0x17191c, 0x17191c, 0xf1f1ee, 0x55595e, 0xd98a2a, 0x2f7f6a, 0xc86a8f],
  AWNINGS = [0xc83824, 0x2a5fa8, 0x2f7f58, 0xe0a52a, 0x2f86c0]
// a car for the traffic, one of them now and then a songthaew, a tuk-tuk or a lorry
function newRide(rnd = random) {
  const r = rnd(),
    one = (list) => list[Math.floor(rnd() * list.length)]
  if (r < 0.37) return sedans.add(one(CARS))
  if (r < 0.64) return pickups.add(one(CARS))
  if (r < 0.7) return vans.add(rnd() < 0.7 ? 0xf1f1ee : 0xb9bdc1)
  if (r < 0.83) return songthaews.add(...one(SONGS))
  if (r < 0.95) return tuktuks.add(...one(TUKS))
  if (r < 0.98) return trucks.add(...one(LORRIES))
  return sedans.add(0xb3261e)
}
// and for the left edge of the road: motorcycles, and a saleng with its cart among them
function newBike(rnd = random) {
  const one = (list) => list[Math.floor(rnd() * list.length)]
  return rnd() < 0.13 ? salengs.add(one(BIKES), one(AWNINGS)) : bikes.add(one(BIKES), one(SHIRTS))
}
// places where traffic is hidden: out-of-scale insets, and the fountain island of a town that has no roundabout round it
const hideAt = town.landmarks
  .filter((l) => (l.kind === 'fountain' && !REAL) || l.inset)
  .map((l) => {
    const [pw, pd] = KINDS[l.kind].plaza
    return [...l.at, (max(pw, pd) * (l._k || 1)) / 2 + (l.inset ? 1.3 : 0.1)]
  })
const hidden = (x, z) => hideAt.some(([u, v, r]) => hypot(x - u, z - v) < r)
// the streets with city traffic: the bigger ones, and the bits of alley that lead on from the end of a one-way street
const LINKS = new Set(town.links || []),
  busy = (ri) => town.roadClass?.[ri] !== 'minor' || LINKS.has(ri),
  // the ring of a roundabout
  isRing = (ri) => roads[ri].length < 6 && hypot(roads[ri].at(0)[0] - roads[ri].at(roads[ri].length)[0], roads[ri].at(0)[1] - roads[ri].at(roads[ri].length)[1]) < 0.02
// ---- traffic lights: each junction cluster alternates two phases (roads crossing at ~90 degrees)
// each phase: green, amber, then a short all-red so the junction clears before the other phase goes
const CYCLE = 18
function lightOf(cl, phase, time) {
  // (where a street is closed for a race: see course.js)
  if (cl.closed || cl.shut) return 'R'
  if (cl.rail !== undefined) return 'G'
  const t = (((time + cl.shift) % CYCLE) + CYCLE) % CYCLE
  if (phase === 0) return t < 7 ? 'G' : t < 8.5 ? 'Y' : 'R'
  return t < 9 ? 'R' : t < 16 ? 'G' : t < 17.5 ? 'Y' : 'R'
}
const junctions = [...new Set(signalPoles.map((p) => p.cl))]
// where each busy road passes a signalled junction: its stop points along the road
const stopsOf = new Map()
for (const cl of junctions)
  for (const [ri, road] of roads.entries()) {
    if (!busy(ri) || !near(cl.x, cl.z, road.parts, 0.35)) continue
    const n = nearest(road, [cl.x, cl.z]),
      a = road.at(n)[2]
    if (!stopsOf.has(ri)) stopsOf.set(ri, [])
    stopsOf.get(ri).push({ n, cl, phase: Math.abs(cos(a - cl.a0)) > 0.707 ? 0 : 1 })
  }
// the stop line sits where the road meets the edge of the crossing roads (not at the junction centre, which
// on a wide crossing is out in the middle of the other traffic): one per direction of approach
for (const [ri, list] of stopsOf)
  for (const st of list) {
    const road = roads[ri],
      cross = []
    for (const [rj, other] of stopsOf)
      if (rj !== ri && other.some((o) => o.cl === st.cl && o.phase !== st.phase)) cross.push([roads[rj].parts, roadW(rj)[0] / 2 + 0.05])
    const clearOf = (m) => {
      const [x, z] = road.at(clamp(m, 0, road.length))
      return cross.every(([parts, r]) => closest(x, z, parts)[2] > r)
    }
    // the stretch of this road that lies on the crossing roads, searched around the junction
    let lo = Infinity,
      hi = -Infinity
    if (cross.length)
      for (let m = st.n - 1.5; m <= st.n + 1.5; m += 0.02)
        if (m >= 0 && m <= road.length && !clearOf(m)) {
          lo = min(lo, m)
          hi = max(hi, m)
        }
    // cars wait with their nose (about half a car, plus a little) short of the crossing
    const HALF = 0.1
    st.back = lo < Infinity ? st.n - lo + HALF : 0.22
    st.ahead = hi > -Infinity ? hi - st.n + HALF : 0.22
  }
// where a street of the city traffic crosses the railway on the level it waits for the train (trains.js): { rail, at: how far along
// the rail, x, z, ri, n, shut }
const levelGates = []
if (REAL)
  for (const [i, rail] of rails.entries()) {
    if (rail.length < 40) continue
    for (const [ri, road] of roads.entries()) {
      if (!busy(ri)) continue
      for (const p of road.parts)
        for (const q of rail.parts) {
          const den = -p.c * q.s + p.s * q.c,
            dx = q.x - p.x,
            dz = q.z - p.z,
            t = (-dx * q.s - dz * q.c) / den,
            u = (-dx * p.s - dz * p.c) / den
          if (Math.abs(den) < 0.1 || !(t >= 0 && t < p.l && u >= 0 && u < q.l)) continue
          const n = p.start + t,
            at = q.start + u
          if (Math.abs(riseAt(i, at) - lift[ri](n)) > 0.05) continue
          const gate = { rail: i, at, x: p.x + t * p.c, z: p.z - t * p.s, ri, n, shut: false },
            half = roadW(ri)[1] / 2,
            clearOf = (m) => [-1, -0.5, 0, 0.5, 1].every((k) => closest(...road.at(clamp(m, 0, road.length), k * half).slice(0, 2), rail.parts)[2] > 0.075)
          let [lo, hi] = [n, n]
          while (lo > n - 1.5 && !clearOf(lo)) lo -= 0.02
          while (hi < n + 1.5 && !clearOf(hi)) hi += 0.02
          levelGates.push(gate)
          if (!stopsOf.has(ri)) stopsOf.set(ri, [])
          // (the nose of a car stays a little behind the arm of the barrier)
          stopsOf.get(ri).push({ n, cl: gate, phase: 0, back: n - lo + 0.17, ahead: hi - n + 0.17 })
          Object.assign(gate, { back: n - lo + 0.045, ahead: hi - n + 0.045 })
        }
    }
  }
// where a sign lets those who turn left go on while the light is red (เลี้ยวซ้ายผ่านตลอด): from this side
for (const [kind, ri, n, way] of town.traffic?.signs || []) {
  const st = kind === 'freeleft' && (stopsOf.get(ri) || []).find((s) => Math.abs(s.n - n) < 1.8)
  if (st) (st.left ||= {})[way] = true
}
// ---- traffic. A car knows how far along its lane it is (d), how far to the right of the middle of the road (s),
// its speed (v) and which way it points against the road (turn, + to the right). It moves the way it points, so a car
// that stands still never slides sideways. It speeds up gently, keeps a distance that grows with its speed and
// brakes in time for the car in front and for a red light (the "intelligent driver model" of traffic research)
const lanes = [],
  CARLEN = 0.165, // bumper to bumper, with a little to spare
  PULL_AWAY = 0.13, // units/s²: 1 unit is about 42 m, so this is brisk but calm
  EASE_OFF = 0.2,
  SLAM = 0.55
let drivers = 0
// most drivers like it steady, one in four is in a hurry (and overtakes)
function driver(ln, car, d) {
  car.o.rotation.order = 'YXZ'
  const { long, wide, name } = car.kind,
    hurry = Math.random() < (name === 'bike' ? 0.7 : 0.25),
    v =
      name === 'saleng' ? 0.17 + Math.random() * 0.06
      : name === 'tuktuk' || name === 'truck' ? 0.36 + Math.random() * 0.08
      : hurry ? 0.57 + Math.random() * 0.11
      : 0.41 + Math.random() * 0.12
  return {
    ln, car, long, wide, d, s: ln ? ln.home(d, wide) : 0, v: min(v, 0.5), turn: 0, way: 0, pace: v, hurry, goal: 0, near: false, acc: 0, hit: 0, cross: 0, pass: 0, free: null,
    // (all of its fields from the start: that makes a lot of cars much quicker to work through)
    fore: null, stuck: 0, brake: false, signal: 0, swerve: false, reverse: false, twist: false, held: 0, lastH: undefined, wreck: false,
    // where it is going (ways.js)
    plan: [], exit: null, gate: null, on: [], odo: 0, since: Infinity, asked: 0, ti: 0, tk: 0, knotsOf: null, shut: null, leaves: null, hop: -1, past: undefined, pastAt: 0, prev: null, offX: 0, offZ: 0,
    // how often it needs a picture, and when it had the last one (see rhythm)
    every: 1, then: 0, no: (drivers = (drivers + 7) % 24),
    // what it thinks of you and of the others (traffic.js)
    patience: null, passOf: null, jam: 0, toGo: 0, dodge: 0, dodgeAt: -9, crossAt: 0, halt: 0, honked: -9,
  }
}
// thin: the strip along the left edge of the road, where motorcycles and salengs ride
function lane(ri, road, side, dir = side, thin = false) {
  const L = road.length,
    total = L < 10 ? 0 : min(thin ? 9 : 12, Math.floor(L / (thin ? 4 : 3))),
    asphalt = roadW(ri)[1],
    up = lift[ri],
    deck = deckOf.get(ri)
  const stops = (stopsOf.get(ri) || [])
    // (motorcycles wait in front of the cars)
    // (over: how far the track of a level crossing reaches behind the line)
    .map((s) => ({ ...s, free: !!s.left?.[dir], over: s.cl.rail === undefined ? 0 : s.back + s.ahead - 0.12, d: (dir > 0 ? s.n - s.back : L - s.n - s.ahead) + (thin ? 0.05 : 0) }))
    .filter((s) => s.d > 0.05)
    .sort((p, q) => p.d - q.d)
  // clear: how far a motorcycle keeps from the kerb; more where others are parked there (parked.js)
  const ln = { ri, road, side, dir, L, cars: [], stops, asphalt, up, thin, clear: 0.007, mates: null, edge: null, id: 0, knots: [], starts: null, p: 0, zones: null, slow: null, dead: false, ready: false, every: 1, fed: null, blind: null, far: 0, shut: null, home: null, room: null }
  // the middle of this lane, and how far left and right the middle of a car this wide can go and stay on the asphalt
  ln.home = (d, wide = 0.012) => {
    const n = dir > 0 ? d : L - d,
      mid = thin ? 0 : dir * laneOf[ri](side, n)
    if (mid > 0 || !(thin || ln.edge)) return mid
    // the cars keep to the right of the motorcycles at the edge
    const on = deck && n > deck.n0 && n < deck.n1,
      kerb = on ? 0.007 - (dir > 0 ? deck.left(n) : deck.right(n)) : (thin ? ln : ln.edge).clear - asphalt / 2
    return thin ? kerb + wide : max(mid, kerb + 0.0294 + wide)
  }
  ln.room = (d, wide = 0.034) => {
    const n = dir > 0 ? d : L - d,
      on = deck && n > deck.n0 && n < deck.n1,
      left = on ? deck.left(n) : asphalt / 2,
      right = on ? deck.right(n) : asphalt / 2,
      inner = laneOf[ri](1, n),
      // where the other carriageway comes close, the inner lane is as far as it goes
      a = wide + 0.004 - left,
      b = max(town.roadOneway?.[ri] === 2 && inner < asphalt / 4 - 1e-4 ? inner : right - wide - 0.004, a)
    // third: 1 where it can put two wheels on the kerb if it must, 0 between the walls of a bridge
    return dir > 0 ? [a, b, on ? 0 : 1] : [-b, -a, on ? 0 : 1]
  }
  // where stalls stand at the kerb, or tuk-tuks wait there, everybody keeps clear of them (bazaar.js)
  if (bazaar.tight.has(ri)) {
    const { home, room } = ln,
      left = (d) => bazaar.keep(ri, -dir, dir > 0 ? d : L - d),
      right = (d) => bazaar.keep(ri, dir, dir > 0 ? d : L - d)
    ln.home = (d, wide = 0.012) => {
      const [a, b] = [left(d), right(d)],
        s = home(d, wide)
      return !a && !b ? s : clamp(s, a ? a - asphalt / 2 + wide + (thin ? 0.006 : ln.edge ? 0.034 : 0.01) : -9, b ? asphalt / 2 - b - wide - 0.01 : 9)
    }
    ln.room = (d, wide = 0.034) => {
      const [lo, hi, free] = room(d, wide),
        [a, b] = [left(d), right(d)]
      return a || b ? [lo + a, max(hi - b, lo + a), 0] : [lo, hi, free]
    }
  }
  for (let i = 0; i < total; i++) {
    const car = thin ? newBike() : newRide()
    if (car) ln.cars.push(driver(ln, car, L - ((i + random() * (thin ? 0.8 : 0.5)) * L) / total))
  }
  return ln
}
// how hard to speed up (+) or brake (-) at speed v, wanting to do `pace`, with `gap` to something in front that
// moves at `lead`, stopping `rest` short of it
function follow(v, pace, gap = Infinity, lead = 0, rest = 0.045) {
  const free = 1 - (v / pace) ** 4
  if (gap === Infinity) return PULL_AWAY * max(free, -2)
  const want = rest + max(0, v * 0.45 + (v * (v - lead)) / (2 * Math.sqrt(PULL_AWAY * EASE_OFF)))
  return PULL_AWAY * max(free - (want / max(gap, 0.004)) ** 2, -SLAM / PULL_AWAY)
}
// it turns left there, where one need not wait for the light (but give way to everybody: ask() in ways.js)
const turnsFree = (c, cl) => !!c.exit && !c.exit.pass && c.exit.turn > STRAIGHT && c.exit.k.cl === cl && c.ln.stops.some((st) => st.free && st.cl === cl)
// the red (or amber) light a car has to stop for: the distance to its stop line, or Infinity.
// still: how much room there is up to the next one that stands: nobody waits on the track of the railway
function redAhead(c, time, still = Infinity) {
  const { ln, d, v } = c
  for (const st of ln.stops) {
    if (st.d < d - 0.06 || (c.past === st.cl && time < c.pastAt)) continue
    const light = lightOf(st.cl, st.phase, time),
      gap = st.d - d
    // too late to stop: go on through
    if (v > 0.05 && v * v > 2 * 0.55 * max(gap, 0.001)) continue
    if ((light === 'G' && !(st.over && still < gap + st.over + c.long)) || (st.free && turnsFree(c, st.cl))) continue
    return gap
  }
  return Infinity
}
function steer(c, dt) {
  // point at a spot a little way ahead on the line it wants to drive; the tighter the slower it goes
  const slow = 1 - min(1, c.v / 0.18),
    most = (c.swerve ? 0.42 : 0.28) + 0.27 * slow
  let want = clamp(atan2(c.goal - c.s, max(c.pass ? 0.055 : 0.09, c.v * (c.swerve ? 0.22 : 0.38))), -most, most),
    k = Math.abs(c.v) * (6 + 9 * slow) * dt
  if (c.reverse || c.twist) {
    // stuck behind something it wants to pass: backing off swings its nose out; with no room for that it edges out
    want = c.pass ? c.pass * 0.5 : clamp((c.goal - c.s) * 12, -0.4, 0.4)
    if (c.twist) {
      k = 0.6 * dt
      c.s += clamp(c.goal - c.s, -0.03 * dt, 0.03 * dt)
    }
  } else if (c.v < 0.005 && !c.pass) {
    // standing: the nose goes back in, out of the way of the others
    want = 0
    k = 0.4 * dt
  }
  c.turn += clamp(want - c.turn, -k, k)
}
// how often does a street need a new picture? Every time where you would see it move, less often far away
function pictures(road) {
  const box = road.box || (road.box = boxOf(road))
  if (focus) return nearFocus(box) ? 1 : TURNS // (and each car on it as often as it needs: see rhythm)
  const { x, z, zoom } = view,
    r = 170 / zoom
  if (zoom > 1.5 && (box[0] > x + r || box[1] < x - r || box[2] > z + r || box[3] < z - r)) return 6
  return zoom < 4 ? 4 : zoom < 10 ? 2 : 1
}
// the same for a car while you drive
function rhythm({ car }) {
  const { x, z } = car.o.position,
    far = max(Math.abs(x - focus[0]), Math.abs(z - focus[1]))
  return far < 9 ? 1 : far < 14 ? 2 : far < 20 ? 4 : far < 28 ? 6 : 24
}
const TURNS = 36, // every lane's turn comes at least that often
  turns = Array.from({ length: TURNS }, () => [])
let tick = 0,
  // the streets near you, looked up again a few times a second, and whose turn it is at each picture
  live = lanes,
  liveAt = -99,
  liveOn = null
function survey() {
  if (tick - liveAt < 12 && !focus === !liveOn && !(focus && hypot(focus[0] - liveOn[0], focus[1] - liveOn[1]) > 1)) return
  liveAt = tick
  liveOn = focus && [...focus]
  live = []
  for (const list of turns) list.length = 0
  for (const ln of lanes) {
    ln.every = pictures(ln.road)
    if (ln.every === 1) live.push(ln)
    for (let k = ln.id % ln.every; k < TURNS; k += ln.every) turns[k].push(ln)
  }
}
// front to back: they nearly are already
function inOrder(cars) {
  for (let i = 1; i < cars.length; i++) {
    const c = cars[i]
    let k = i - 1
    if (cars[k].d >= c.d) continue
    for (; k >= 0 && cars[k].d < c.d; k--) cars[k + 1] = cars[k]
    cars[k + 1] = c
  }
}
function driveLanes(time, dt) {
  dtDrive = dt
  tick++
  survey()
  prepare(focus ? 3 : 7)
  react?.(time, dt)
  comeIn(time)
  if (race) moveRivals(dt)
  for (const ln of turns[tick % TURNS]) {
    const { cars, every, L, road, dir } = ln
    if (!cars.length) continue
    const each = !!focus && every === 1
    inOrder(cars)
    for (const m of ln.mates) m.p = 0
    for (let i = 0; i < cars.length; i++) {
      const c = cars[i]
      c.fore = i ? cars[i - 1] : null
      if (c.hop === time || (each && c.every > 1 && (tick + c.no) % c.every)) continue // (or came from another piece of street in this very frame)
      const step = c.then > time ? dt : min(time - c.then, 0.4)
      c.then = time
      c.stuck = c.v < 0.01 ? (c.stuck || 0) + step : 0
      if (c.free) {
        // knocked out of its lane: it slides and spins on its own (bodies.js), here only where that puts it on the road
        const [n, off] = locate(road, c.free.x, c.free.z)
        c.d = clamp(dir > 0 ? n : L - n, 0.051, L - 0.051)
        c.s = dir * off
        c.turn = road.at(n)[2] + (dir > 0 ? 0 : PI) - c.free.h
        c.v = c.free.mad ? max(0, c.free.vx * cos(c.free.h) - c.free.vz * sin(c.free.h)) : 0
        if (c.exit || c.on?.length) forget(c)
        continue
      }
      const acc = min(c.near ? c.acc : cruise(c, i, time), wayAhead(c, time, step))
      c.brake = acc < -0.05 || c.v < 0.02
      c.v = max(c.reverse ? -0.07 : c.v < 0 ? min(0, c.v + 0.3 * step) : 0, c.v + acc * step)
      steer(c, step)
      c.d += c.v * cos(c.turn) * step
      c.s += c.v * sin(c.turn) * step
      // (two that have come to a stop in each other: the one behind rolls back)
      const f = c.fore
      if (f && c.v < 0.01 && f.v < 0.01 && c.d > 0.12 && f.d - c.d < c.long + f.long + 0.005 && Math.abs(f.s - c.s) < c.wide + f.wide - 0.001 && Math.abs(c.turn) < 0.3 && !f.free) c.d -= 0.014 * step
      if (c.offX || c.offZ) {
        // (what is left over from a turn: see hop)
        const less = Math.exp(-step * 3)
        c.offX = Math.abs(c.offX) < 0.0005 ? 0 : c.offX * less
        c.offZ = Math.abs(c.offZ) < 0.0005 ? 0 : c.offZ * less
      }
    }
    for (let i = cars.length - 1; i >= 0; i--) {
      const c = cars[i]
      if (c.then !== time) continue
      if (!c.free && c.hop !== time) {
        // the end of this piece, or the turn into another street; or the edge of the map
        if (c.exit && c.d >= c.exit.at) hop(c, time)
        else if (c.leaves === ln && c.d > L - 0.02) {
          goOut(c, time)
          continue
        } else if (c.stuck > 40 && towAway(c, time)) continue
      }
      const p = c.car.o.position,
        { x, z } = p
      placeCar(c)
      // where the line beside the street jumps (on the outside of a sharp bend) the car does not: it catches up
      const dx = p.x - x,
        dz = p.z - z,
        far = hypot(dx, dz),
        most = Math.abs(c.v) * (each ? c.every : every) * dt * 1.7 + 0.003
      if (far > most && far < 0.3 && !c.free) {
        const back = most / far - 1,
          y = roadY(p.x, p.z)
        c.offX += dx * back
        c.offZ += dz * back
        p.x += dx * back
        p.z += dz * back
        if (isClose(c.car.o)) ground(c)
        else p.y += roadY(p.x, p.z) - y
      }
      c.every = focus ? rhythm(c) : 1
    }
  }
}
// set in traffic.js: put the extra cars away
let sendHome = null
// where that is on the map: [x, z, the way the lane goes there]. close: set on its front and its back wheels, so that it
// swings round a bend
const FORE = [0, 0, 0],
  AFT = [0, 0, 0]
function spot(ln, d, s, close, out) {
  const { road, dir, L } = ln,
    m = dir > 0 ? d : L - d
  if (!close) {
    road.ride(m, dir * s, out)
    if (dir < 0) out[2] += PI
    return out
  }
  road.ride(m + dir * 0.05, dir * s, FORE)
  road.ride(m - dir * 0.05, dir * s, AFT)
  out[0] = (FORE[0] + AFT[0]) / 2
  out[1] = (FORE[1] + AFT[1]) / 2
  out[2] = atan2(AFT[1] - FORE[1], FORE[0] - AFT[0])
  return out
}
// a car near you stands on the ground under its own front and back wheels, wherever it is at the moment: on the outside
// of a sharp bend the line of the lane jumps, the car does not. (On the crest of a hill its belly stays clear of the road)
function ground({ ln: { dir, L, up }, car: { o, kind }, d }) {
  const { x, z } = o.position,
    m = dir > 0 ? d : L - d,
    r = kind.axles / 2,
    h = o.rotation.y,
    u = cos(h) * r,
    w = -sin(h) * r,
    y1 = up(m + dir * r) + roadY(x + u, z + w),
    y0 = up(m - dir * r) + roadY(x - u, z - w)
  o.position.y = 0.151 * LV + max((y0 + y1) / 2, up(m) + roadY(x, z) - 0.7 * kind.roll)
  o.rotation.x = tiltAt(x, z, h)[1]
  o.rotation.z = atan2(y1 - y0, 2 * r)
}
const isClose = ({ position: p }) => !!focus && Math.abs(p.x - focus[0]) < 9 && Math.abs(p.z - focus[1]) < 9,
  HERE = [0, 0, 0]
function placeCar(c) {
  const { ln, car, d } = c,
    { dir, L, up } = ln,
    o = car.o,
    m = dir > 0 ? d : L - d
  car.brake = c.brake
  car.signal = c.signal
  if (c.free) return void (car.visible = true)
  if (isClose(o)) {
    // (a road goes on straight past its ends: that is where it turns into the next one)
    const [x, z, way] = spot(ln, d, c.s, true, HERE),
      h = way - c.turn
    c.way = way
    o.position.set(x + (c.offX || 0), 0, z + (c.offZ || 0))
    o.rotation.y = h
    ground(c)
    // its wheels roll and steer, a motorcycle leans into the bend, a car rolls a little on its springs
    const yaw = c.lastH === undefined || dtDrive <= 0 ? 0 : sin(h - c.lastH) / dtDrive,
      ease = min(1, dtDrive * 7),
      bike = car.kind.name === 'bike'
    c.lastH = h
    car.roll = (car.roll - (c.v * dtDrive) / car.kind.roll) % (2 * PI)
    car.steer += (clamp((yaw * car.kind.axles) / max(0.06, c.v), -0.55, 0.55) - car.steer) * ease
    if (bike) {
      // (whoever waits puts the left foot down, and the machine leans that way a little)
      car.foot += ((c.v < 0.012 ? 1 : 0) - car.foot) * ease
      leanInto(car, -Math.atan(clamp((yaw * c.v) / GRAVITY, -0.9, 0.9)) - 0.05 * car.foot, dtDrive)
    } else car.lean += ((car.kind.thin ? 0 : clamp(yaw * c.v * 0.14, -0.05, 0.05)) - car.lean) * ease
    car.pitch += (clamp((c.acc || 0) * 0.05, -0.03, 0.03) - car.pitch) * ease
  } else {
    const [x, z, way] = spot(ln, d, c.s, false, HERE)
    c.way = way
    c.lastH = undefined
    const ex = c.offX || 0,
      ez = c.offZ || 0
    o.position.set(x + ex, 0.151 * LV + up(m) + roadY(x + ex, z + ez), z + ez)
    o.rotation.set(0, c.way - c.turn, 0)
  }
  car.visible = !hidden(o.position.x, o.position.z)
}
let dtDrive = 0
// a motorcycle goes down into a bend and comes up out of it in a moment of its own, not at once
function leanInto(u, to, dt) {
  for (let left = min(dt, 0.1); left > 1e-4; left -= 0.034) {
    const step = min(left, 0.034)
    u.tip += ((to - u.lean) * 64 - u.tip * 13.5) * step
    u.lean += u.tip * step
  }
}
// signal lamps: red, amber, green per pole, lit by the junction's phase
const lampDisc = new T.CylinderGeometry(0.5, 0.5, 1, 16)
const lampMesh = new T.InstancedMesh(lampDisc, new T.MeshBasicMaterial(), max(1, signalPoles.length * 3))
lampMesh.count = signalPoles.length * 3
lampMesh.userData.moves = true
const LAMPS = [[0xff3b2f, 0x3a1512], [0xffc21a, 0x3a2e10], [0x2fe06a, 0x10301a]]
// round lamps (red on top) on the front of each head only, facing the traffic the pole is for
signalPoles.forEach((p, i) => {
  p.heads.forEach(([w, yc]) => {
    for (let k = 0; k < 3; k++) {
      tmp.position.set(p.x + cos(p.a) * 0.0155 + sin(p.a) * w, p.y + yc + 0.019 - k * 0.019, p.z - sin(p.a) * 0.0155 + cos(p.a) * w)
      tmp.rotation.set(0, p.a, PI / 2)
      tmp.scale.set(0.015, 0.004, 0.015)
      tmp.updateMatrix()
      lampMesh.setMatrixAt(i * 3 + k, tmp.matrix)
      lampMesh.setColorAt(i * 3 + k, new T.Color(LAMPS[k][1]))
    }
  })
})
scene.add(lampMesh)
const lampColor = new T.Color()
let lastLight = -1
function paintLights(time) {
  const tick = Math.floor(time * 4)
  if (tick === lastLight) return
  lastLight = tick
  signalPoles.forEach((p, i) => {
    const on = { R: 0, Y: 1, G: 2 }[lightOf(p.cl, p.phase, time)]
    for (let k = 0; k < 3; k++) lampMesh.setColorAt(i * 3 + k, lampColor.set(LAMPS[k][k === on ? 0 : 1]))
  })
  if (lampMesh.instanceColor) lampMesh.instanceColor.needsUpdate = true
}
let lastDrive = null
movers.push((time) => {
  let dt = lastDrive === null ? 0 : time - lastDrive
  lastDrive = time
  if (dt < 0 || dt > 0.5) dt = 0.05
  driveLanes(time, dt)
  paintLights(time)
})
// true scale: the stretches of a road's pavement (offset `off` from its middle) that people can walk without
// stepping out into traffic. A main road's asphalt ends a stretch; a soi is crossed, but not walked along
const paved = new Map()
if (REAL)
  for (const p of streets) {
    const r = roadW(p.ri)[1] / 2,
      x1 = p.x + p.l * p.c,
      z1 = p.z - p.l * p.s
    for (let i = Math.floor(min(p.x, x1) - r); i <= Math.floor(max(p.x, x1) + r); i++)
      for (let j = Math.floor(min(p.z, z1) - r); j <= Math.floor(max(p.z, z1) + r); j++) {
        const k = cellKey(i, j)
        if (!paved.has(k)) paved.set(k, [])
        paved.get(k).push(p)
      }
  }
// 0: off the asphalt, 1: on a soi's, 2: on a main road's
function asphaltAt(x, z) {
  let on = 0
  const deck = deckAt(x, z)
  if (deck) return deck.up < CLEAR ? 2 : 0
  for (const p of paved.get(cellKey(Math.floor(x), Math.floor(z))) || []) {
    const main = busy(p.ri) ? 2 : 1
    if (main <= on || bazaar.walk.has(p.ri)) continue
    const dx = x - p.x,
      dz = z - p.z,
      u = clamp(dx * p.c - dz * p.s, 0, p.l)
    if (hypot(dx - p.c * u, dz + p.s * u) < roadW(p.ri)[1] / 2 + 0.006 && !overhead(p, u)) on = main
  }
  return on
}
function pavements(road, off) {
  const STEP = 0.06,
    runs = []
  let from = null,
    soi = null
  const close = (to) => {
    if (from !== null && to - from > 0.5) runs.push([from + 0.03, to - 0.03])
    from = soi = null
  }
  const deck = deckOf.get(roads.indexOf(road))
  for (let n = 0; n <= road.length; n += STEP) {
    const [x, z] = road.at(n, off),
      // nobody walks along the bridge itself: it has no pavement
      // (nor across the track of a train)
      on = (deck && n > deck.n0 && n < deck.n1) || levelGates.some((g) => hypot(g.x - x, g.z - z) < 1 && closest(x, z, rails[g.rail].parts)[2] < 0.1) ? 2 : asphaltAt(x, z)
    if (on === 2) close(soi ?? n)
    else if (on === 1) {
      soi ??= n
      if (from !== null && n - soi > 0.36) close(soi)
    } else {
      if (from === null) from = n
      soi = null
    }
  }
  close(soi ?? road.length)
  return runs
}
for (const [ri, road] of roads.entries()) {
  if (S >= 1 && ri >= 14) break
  const up = lift[ri],
    [kerb, asphalt] = roadW(ri)
  if (road.length < 4) continue
  const count =
    S < 1
      ? min(busy(ri) ? 10 : FULL ? 1 : 3, Math.floor(road.length / (busy(ri) ? 6 : FULL ? 14 : 10)))
      : min(12, Math.floor(road.length / 5))
  const box = (road.box = boxOf(road))
  if (REAL) {
    // people stroll up and down their stretch at a real walking pace (a little brisk). On one carriageway of
    // a divided road the inner side is the median: they keep to the outer pavement, on the left
    // (along the shops: clear of the lamp posts and of the motorcycles parked at the kerb)
    const off = min((kerb + asphalt) / 4 + 0.013, kerb / 2 - 0.0105),
      sides = (town.roadOneway?.[ri] === 2 ? [-1] : [-1, 1]).flatMap((side) => (count ? pavements(road, side * off).map((run) => [side, ...run]) : [])),
      total = sides.reduce((l, [, a, b]) => l + b - a, 0)
    for (let i = 0; i < count && total; i++) {
      let at = ((i + 0.5) / count) * total
      const [side, a0, b0] = sides.find(([, a, b]) => (at -= b - a) <= 0) || sides.at(-1),
        len = b0 - a0,
        obj = person(),
        speed = 0.036 + random() * 0.022,
        start = clamp(len + at, 0, len) + (i % 2 ? len : 0)
      movers.push(Object.assign((time) => {
        const m = (start + time * speed) % (2 * len),
          n = a0 + (m < len ? m : 2 * len - m),
          [x, z, a] = road.at(n, side * off)
        obj.o.position.set(x, 0.13 * LV + up(n) + hillAt(x, z) + (drive ? 0 : 0.016 * PS * Math.abs(sin(time * 5 + i))), z)
        obj.o.rotation.set(0, a + (m < len ? 0 : PI), 0)
        obj.swing = sin(time * 5 + i) * 0.5
        obj.lift = cos(time * 5 + i) * 0.5
        obj.visible = !hidden(x, z)
      }, { box }))
    }
  } else for (let i = 0; i < count; i++) {
    const obj = person(),
      side = i % 2 ? 1 : -1,
      speed = (0.43 + random() * 0.22) * (S < 1 ? 0.7 : 1)
    movers.push(Object.assign((time) => {
      const q = (i / count + (time * speed) / road.length) % 1
      const n = (side === 1 ? q : 1 - q) * road.length
      const [x, z, a] = road.at(n, side * (kerb / 2 - 0.12 * (S < 1 ? 1 : 2.1)))
      obj.o.position.set(x, 0.13 * LV + up(n) + hillAt(x, z) + (drive ? 0 : 0.016 * PS * Math.abs(sin(time * 8 + i))), z)
      obj.o.rotation.y = a + (side === 1 ? 0 : PI)
      obj.swing = sin(time * 8 + i) * 0.57
      obj.lift = cos(time * 8 + i) * 0.57
      obj.visible = !hidden(x, z)
    }, { box }))
  }
  if (road.length < 10 || !busy(ri)) continue
  if (REAL) {
    // OSM one-way ways run in their drawing direction: both lanes go the same way
    const one = town.roadOneway?.[ri]
    // two-way: traffic keeps left (Thailand), so the lane on the right of the drawing direction runs backwards
    for (const side of one && asphalt < 0.2 ? [-1] : [-1, 1]) lanes.push(lane(ri, road, side, one ? 1 : -side))
    for (const side of one ? [-1] : [-1, 1]) lanes.push(lane(ri, road, side, one ? 1 : -side, true))
    continue
  }
  for (const side of [-1, 1]) {
    const total = S < 1 ? min(14, Math.floor(road.length / 5)) : min(9, Math.floor(road.length / 4.6)),
      spacing = road.length / total
    for (let i = 0; i < total; i++) {
      const car = newRide()
      if (!car) continue
      const speed = 2.05 * (S < 1 ? 0.75 : 1)
      movers.push((time) => {
        const distance = (time * speed + i * spacing) % road.length
        const u = distance / road.length
        const n = road.length * (u + (0.65 * sin(2 * PI * u)) / (2 * PI))
        const m = side > 0 ? n : road.length - n
        const [x, z, a] = road.at(m, side * (S < 1 ? asphalt * 0.25 : 0.43))
        car.o.position.set(x, 0.151 + up(m) + hillAt(x, z), z)
        car.o.rotation.y = a + (side === 1 ? 0 : PI)
        car.visible = !hidden(x, z)
      })
    }
  }
}
// the shorter pieces of the busy streets start without cars, but the others drive on into them. The shortest ones, and
// the smallest roundabouts, have no lanes: they are part of a junction (ways.js)
if (REAL)
  for (const [ri, road] of roads.entries())
    if (busy(ri) && road.length < 10 && road.length > (isRing(ri) ? 1.1 : 0.35)) {
      road.box ??= boxOf(road)
      const one = town.roadOneway?.[ri]
      // (one carriageway of a narrow divided street has room for one car beside the motorcycles)
      for (const side of one && roadW(ri)[1] < 0.2 ? [-1] : [-1, 1]) lanes.push(lane(ri, road, side, one ? 1 : -side))
      for (const side of one ? [-1] : [-1, 1]) lanes.push(lane(ri, road, side, one ? 1 : -side, true))
    }
// the lanes that run the same way on the same piece of road, itself among them
{
  const by = new Map()
  for (const ln of lanes) {
    const key = ln.ri * 2 + (ln.dir > 0 ? 1 : 0)
    if (!by.has(key)) by.set(key, [])
    by.get(key).push(ln)
    ln.mates = by.get(key)
    if (ln.thin) for (const m of ln.mates) m.edge = ln
  }
}
// (a plan at true scale has boats of its own: boats.js)
const boats = kind('boat', {
  most: 80,
  close: 0,
  away: 80,
  far: () =>
    fromBoxes([
      [0, 0.13, 0, 2.12, 0.24, 0.59, wood],
      [0, 0.25, 0, 1.88, 0.1, 0.48, ivory],
      [-0.24, 0.52, 0, 1.03, 0.49, 0.41, 0x277579],
      [-0.24, 0.79, 0, 1.32, 0.12, 0.65, 0xffffff],
      [0.62, 0.43, 0, 0.25, 0.28, 0.26, 0xe55b23],
      [0.62, 0.63, 0, 0.21, 0.19, 0.21, 0xffcc97, leaf],
      [-1.29, 0.019, 0.37, 0.97, 0.018, 0.066, 0xacebe1],
      [-1.29, 0.019, -0.37, 0.97, 0.018, 0.066, 0xacebe1],
    ], [3]),
})
for (const [ri, river] of REAL ? [] : rivers.entries()) {
  if (S >= 1 ? ri >= 4 || river.length < 5 : river.length < 20) continue
  const w = riverW(ri)[2]
  for (const side of [-1, 1])
    for (let k = 0; k < (S < 1 ? max(1, Math.floor(river.length / 60)) : 1); k++) {
      const boat = boats.add(side === 1 ? gold : 0xd44b32)
      if (!boat) continue
      if (S < 1) boat.o.scale.setScalar(clamp(w * 0.42, 0.4, 0.75))
      const off = S < 1 ? side * w * 0.22 : side * 0.98,
        shift = k / max(1, Math.floor(river.length / 60))
      movers.push((time) => {
        const q = (0.29 + shift + (time * 1.32 * (S < 1 ? 0.6 : 1)) / river.length) % 1
        const [x, z, a] = river.at((side > 0 ? q : 1 - q) * river.length, off)
        boat.o.position.set(x, 0.091 * LV + hillAt(x, z) + sin(time * 3) * 0.024 * LV, z)
        boat.o.rotation.y = a + (side === 1 ? 0 : PI)
        boat.visible = !near(x, z, streets, S < 1 ? 0.5 : 1.05)
      })
    }
}
// ---- Hat Yai additions: train, plaza life, labels ----
function scaled(k, parts) {
  const obj = model(parts)
  obj.scale.setScalar(k)
  return obj
}
function heading(obj, x0, z0, x1, z1) {
  if (hypot(x1 - x0, z1 - z0) > 1e-5) obj.rotation.y = atan2(-(z1 - z0), x1 - x0)
}
const smooth = (f) => f * f * (3 - 2 * f)
// (the trains: trains.js)
// fountain jets: a tall one in the middle, twelve in the pool round it, three in each of the six curved pools
for (const l of town.landmarks)
  if (l.kind === 'fountain') {
    const k = l._k || 1,
      cone_ = cone.clone().translate(0, 0.5, 0),
      jets = [],
      all = new T.InstancedMesh(cone_, new T.MeshLambertMaterial({ color: 0xe4fbf8 }), 31),
      m = new T.Matrix4()
    cone_.userData = {}
    for (let i = 0; i < 31; i++) {
      const [r, w, y, h] = i > 12 ? [10.9, 0.34, 0.6, 1.35] : i ? [4.2, 0.36, 1.1, 1.9] : [0, 0.8, 3.8, 6],
        t = i > 12 ? ((Math.floor((i - 13) / 3) + 0.25 + 0.25 * ((i - 13) % 3)) / 6) * 2 * PI : (i / 12) * 2 * PI
      all.setMatrixAt(i, m.makeScale(w * k, h * k, w * k).setPosition(l.at[0] + cos(t) * r * k, y * k, l.at[1] + sin(t) * r * k))
      jets.push(h * k)
    }
    all.computeBoundingSphere()
    all.castShadow = true
    all.userData.moves = true
    scene.add(all)
    movers.push((time) => {
      all.visible = !focus || hypot(l.at[0] - focus[0], l.at[1] - focus[1]) < 16
      if (!all.visible) return
      jets.forEach((h, i) => (all.instanceMatrix.array[i * 16 + 5] = h * (i > 12 ? 0.75 + 0.25 * sin(time * 2.6 + i * 1.05) : i ? 0.72 + 0.28 * Math.abs(sin(time * 1.6 + i)) : 0.88 + 0.12 * sin(time * 2.3))))
      all.instanceMatrix.needsUpdate = true
    })
  }
// aircraft at the airport
function plane(tail) {
  return model([
    [0, 0.45, 0, 2.6, 0.34, 0.34, 0xf4f6f8],
    [1.38, 0.45, 0, 0.3, 0.26, 0.26, 0xf4f6f8, leaf],
    [1.2, 0.52, 0, 0.25, 0.1, 0.3, 0x294658],
    [0.05, 0.38, 0, 0.55, 0.05, 2.7, 0xdfe5ea],
    [-1.15, 0.85, 0, 0.42, 0.62, 0.06, tail],
    [-1.15, 0.5, 0, 0.32, 0.05, 1.1, 0xdfe5ea],
    ...[-0.75, 0.75].map((w) => [0.25, 0.27, w, 0.48, 0.17, 0.17, 0x9aa0a6]),
    [0.9, 0.14, 0, 0.06, 0.2, 0.06, 0x30343a],
    ...[-0.3, 0.3].map((w) => [-0.05, 0.14, w, 0.08, 0.2, 0.08, 0x30343a]),
  ])
}
for (const l of town.landmarks)
  if (l.kind === 'airport') {
    const a = ((l.yaw || 0) * PI) / 180,
      c = cos(a),
      sn = sin(a),
      [lx, lz] = l.at,
      k = l._k || 1,
      y0 = l._y || 0
    const place = (u, w) => [lx + (c * u + sn * w) * k, lz + (-sn * u + c * w) * k]
    for (const [u, tail] of [[-3, 0x6b3fa0], [3, 0x1e84a6]]) {
      const p = plane(tail),
        [x, z] = place(u, -2.6)
      p.scale.setScalar(k)
      p.position.set(x, y0 + 0.1 * k, z)
      p.rotation.y = a - PI / 2
    }
    const land = plane(0xc8382c),
      up = plane(0x178a68),
      period = 26
    land.scale.setScalar(k)
    up.scale.setScalar(k)
    // waypoints in airport-local coordinates [u, w, y]
    const lerp3 = (p, q, f) => p.map((v, i) => mix(v, q[i], f))
    const path = (keys, t) => {
      for (let i = 1; i < keys.length; i++)
        if (t <= keys[i][0]) {
          const f = (t - keys[i - 1][0]) / (keys[i][0] - keys[i - 1][0])
          return lerp3(keys[i - 1][1], keys[i][1], keys[i][2] ? keys[i][2](f) : f)
        }
      return keys.at(-1)[1]
    }
    const easeOut = (f) => 1 - (1 - f) ** 2,
      easeIn = (f) => f * f
    const landing = [
      [0, [70, 4.2, 12]],
      [8, [11, 4.2, 0.1]],
      [12, [-9, 4.2, 0.1], easeOut],
      [14, [-11, 0.9, 0.1]],
      [17, [-6, 0.9, 0.1]],
      [18, [-6, -1.2, 0.1]],
      [26, [-6, -1.2, 0.1]],
    ]
    const takeoff = [
      [0, [6, -1.2, 0.1]],
      [3, [9, 0.9, 0.1]],
      [5, [12, 4.2, 0.1]],
      [6, [12, 4.2, 0.1]],
      [12, [-6, 4.2, 0.1], easeIn],
      [20, [-70, 4.2, 14], easeIn],
      [26, [-70, 4.2, 14]],
    ]
    const fly = (obj, keys, t) => {
      const [u, w, y] = path(keys, t),
        [u1, w1, y1] = path(keys, t + 0.05)
      const [x, z] = place(u, w),
        [x1, z1] = place(u1, w1)
      obj.position.set(x, y0 + y * k, z)
      // an inset airport keeps its planes inside the card
      obj.visible = l.inset
        ? Math.abs(u) < 14 && t < 25.5
        : Math.abs(x) < W / 2 + 1 && Math.abs(z) < D / 2 + 1 && t < 25.5
      if (hypot(x1 - x, z1 - z) > 1e-4) obj.rotation.y = atan2(-(z1 - z), x1 - x)
      obj.rotation.z = clamp((y1 - y) * 3, -0.25, 0.25)
    }
    movers.push((time) => {
      fly(land, landing, time % period)
      fly(up, takeoff, (time + 13) % period)
    })
  }
// no airport on the board: airliners pass over the town now and then on the way to or from Hat Yai airport
// (about 12 km south-west), at true size and a few hundred metres up
if (REAL && !town.landmarks.some((l) => l.kind === 'airport')) {
  const beacon = new T.MeshBasicMaterial({ color: 0xff3b30 })
  const routes = [
    // arrival: in from the north-east, descending towards the airport in the south-west
    { from: [W * 0.62, -D * 0.6, 26], to: [-W * 0.62, D * 0.62, 9], tail: 0xc8382c, offset: 0 },
    // departure: out of the south-west, climbing away to the north
    { from: [-W * 0.6, D * 0.5, 7], to: [W * 0.1, -D * 0.68, 30], tail: 0x1e84a6, offset: 40 },
  ]
  const period = 80,
    pass = 38
  for (const r of routes) {
    const p = plane(r.tail)
    p.scale.setScalar(0.42)
    const strobe = new T.Mesh(cube, beacon)
    strobe.scale.set(0.12, 0.12, 0.12)
    strobe.position.set(0, 0.7, 0)
    p.add(strobe)
    const [x0, z0, y0] = r.from,
      [x1, z1, y1] = r.to
    p.rotation.y = atan2(-(z1 - z0), x1 - x0)
    movers.push((time) => {
      const f = ((time + r.offset) % period) / pass
      p.visible = f <= 1
      if (!p.visible) return
      p.position.set(mix(x0, x1, f), mix(y0, y1, f), mix(z0, z1, f))
      p.rotation.z = Math.sign(y1 - y0) * 0.06
      strobe.visible = dusk && time % 1.2 < 0.15
    })
  }
}
// street lamps glow at dusk (soft points, kept a fixed size on the ground as the camera zooms)
const glowTex = (() => {
  const c = document.createElement('canvas')
  c.width = c.height = 64
  const g = c.getContext('2d'),
    r = g.createRadialGradient(32, 32, 0, 32, 32, 32)
  r.addColorStop(0, 'rgba(255,240,200,1)')
  r.addColorStop(0.25, 'rgba(255,200,110,0.55)')
  r.addColorStop(1, 'rgba(255,170,60,0)')
  g.fillStyle = r
  g.fillRect(0, 0, 64, 64)
  return new T.CanvasTexture(c)
})()
const glowGeo = new T.BufferGeometry()
glowGeo.setAttribute('position', new T.Float32BufferAttribute(lampGlows, 3))
const glowMat = new T.PointsMaterial({ map: glowTex, size: 8, sizeAttenuation: false, transparent: true, depthWrite: false, blending: T.AdditiveBlending })
const glows = new T.Points(glowGeo, glowMat)
glows.visible = false
// and for whoever drives below them: round the light itself, small and bright in the middle, fainter the further off it is
const flares = (() => {
  const c = document.createElement('canvas')
  c.width = c.height = 64
  const g = c.getContext('2d'),
    r = g.createRadialGradient(32, 32, 0, 32, 32, 32)
  for (let i = 0; i <= 16; i++) {
    const t = i / 16,
      v = 0.9 * Math.exp(-t * t * 60) + 0.26 * (1 - t) ** 3
    r.addColorStop(t, `rgba(255,255,255,${v.toFixed(4)})`)
  }
  g.fillStyle = r
  g.fillRect(0, 0, 64, 64)
  const geo = new T.BufferGeometry(),
    tint = new T.Color()
  geo.setAttribute('position', new T.Float32BufferAttribute(lampHeads.flatMap(([x, y, z]) => [x, y - 0.002, z]), 3))
  geo.setAttribute('color', new T.Float32BufferAttribute(lampHeads.flatMap(([, , , , ri]) => tint.set(dice(ri, 5, 1) < 0.62 ? 0xffeed2 : 0xffc06a).toArray()), 3))
  const mat = new T.PointsMaterial({ map: new T.CanvasTexture(c), size: 0.1, vertexColors: true, transparent: true, depthWrite: false, fog: false, blending: T.AdditiveBlending })
  mat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vFar;').replace('#include <project_vertex>', '#include <project_vertex>\nvFar = length(mvPosition.xyz);')
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vFar;').replace('#include <opaque_fragment>', 'diffuseColor.a *= exp(-0.16 * vFar) * smoothstep(0.02, 0.2, vFar);\n#include <opaque_fragment>')
  }
  mat.customProgramCacheKey = () => 'flares'
  const p = new T.Points(geo, mat)
  p.visible = false
  p.renderOrder = 47
  return p
})()
glows.frustumCulled = flares.frustumCulled = false
scene.add(glows, flares)
// the two cabins of the cable car (sights.js); on the map they are drawn larger than life, as the cars are
for (const c of cables) {
  const geo = cabin8(),
    cabins = [-1, 1].map((side) => {
      const cab = new T.Mesh(geo, painted)
      cab.castShadow = cab.userData.moves = true
      cab.rotation.y = c.a
      scene.add(cab)
      return [cab, side]
    })
  movers.push((time) => {
    const f = cabinAt(time)
    for (const [cab, side] of cabins) {
      const [x, y, z] = c.rope(side < 0 ? f : 1 - f)
      cab.position.set(x + cos(c.a) * side * c.side, y, z - sin(c.a) * side * c.side)
      cab.scale.setScalar((drive ? 1 : 1.7) / MPU)
    }
  })
}
const crowds = {
  market: { n: 9, c: [0, 2.6], r: [3.4, 0.8], v: 0.32 },
  station: { n: 6, c: [0, -2.7], r: [4.2, 0.35], v: 0.25 },
  school: { n: 10, c: [1.3, 1.45], r: [2.5, 1.3], v: 0.75 },
  mall: { n: 7, c: [0.6, 3.95], r: [3.2, 0.3], v: 0.28 },
  temple: { n: 3, c: [0, 2.3], r: [2.1, 0.3], v: 0.2 },
  church: { n: 3, c: [0, 2.4], r: [2.1, 0.3], v: 0.2 },
  police: { n: 3, c: [-0.6, 1.9], r: [2.2, 0.3], v: 0.18 },
  clocktower: { n: 4, c: [0, 0], r: [5.7, 5.7], v: 0.09 },
  reclining: { n: 6, c: [7.5, 14], r: [11.5, 1.6], v: 0.07 },
  airport: { n: 6, c: [0, -7.25], r: [5.5, 0.2], v: 0.3 },
  hospital: { n: 6, c: [-1.2, 2.6], r: [2.6, 0.4], v: 0.2 },
  bus: { n: 8, c: [2.0, -1.6], r: [3.4, 0.4], v: 0.22 },
  central: { n: 8, c: [0, 3.0], r: [4.3, 0.3], v: 0.3 },
  university: { n: 7, c: [1.2, 1.3], r: [2.0, 1.0], v: 0.3 },
  buddha: { n: 8, c: [0, 22], r: [9, 3], v: 0.08 },
  floating: { n: 8, c: [0, 2.0], r: [4.0, 0.35], v: 0.25 },
  // (in metres, up: how high the floor they walk on is)
  guanyin: [{ n: 4, c: [0, 14.4], r: [2.7, 1.7], v: 0.12, up: 1.5 }],
  steelchedi: [{ n: 5, c: [0, 18.6], r: [4.6, 2.6], v: 0.08, up: 4.7 }, { n: 4, c: [0, 0], r: [7.6, 7.6], v: 0.05, up: 8.8 }],
  goldchedi: [{ n: 5, c: [0, 0], r: [14.7, 14.7], v: 0.04, up: 0.95 }],
  samprang: [{ n: 5, c: [-2, 18.9], r: [14, 1.2], v: 0.05, up: 0.06 }, { n: 4, c: [0, 0.25], r: [13.5, 0.65], v: 0.045, up: 2.33 }, { n: 2, c: [22.2, -39], r: [0.5, 3], v: 0.12, up: 0.02 }],
  brahma: [{ n: 4, c: [0, 8.3], r: [3.2, 1.6], v: 0.1, up: 1.9 }, { n: 5, c: [-0.5, 21.6], r: [7.5, 1.7], v: 0.07, up: 1.9 }],
  stadium: { n: 10, c: [0, 0], r: [82, 41], v: 0.05 },
}
for (const [l, cr] of town.landmarks.flatMap((l) => [].concat(crowds[l.kind] || []).map((cr) => [l, cr]))) {
  if (l._market || (REAL && !l._model && !cr.up)) continue
  const a = ((l.yaw || 0) * PI) / 180,
    c = cos(a),
    sn = sin(a),
    [lx, lz] = l.at,
    k = cr.up ? 1 / MPU : l._k || 1
  const place = (u, w) => [lx + (c * u + sn * w) * k, lz + (-sn * u + c * w) * k]
  for (let i = 0; i < cr.n; i++) {
    const bag = random() < 0.5 && l.kind === 'market'
    const obj = person(bag),
      phase = random() * 2 * PI,
      dir = random() < 0.5 ? -1 : 1,
      speed = cr.v * (0.7 + random() * 0.6),
      wobble = random()
    if (l.kind === 'school') obj.o.scale.multiplyScalar(0.8)
    const pos = (t) => {
      const q = phase + dir * t * speed
      const pause = l.kind === 'market' || l.kind === 'mall' ? 0.5 * sin(t * 0.6 + wobble * 9) : 0
      const qq = q - max(0, pause) * 0.6
      const u = cr.c[0] + cr.r[0] * cos(qq),
        w = cr.c[1] + cr.r[1] * sin(qq) * (0.6 + 0.4 * wobble)
      return place(u, w)
    }
    movers.push((time) => {
      const [x, z] = pos(time),
        [x1, z1] = pos(time + 0.05)
      const y = (l._y || 0) + (cr.up ? cr.up * k : l.kind === 'station' ? 0.44 * k : l.kind === 'floating' ? 0.29 * k : l.inset ? 0.06 : REAL ? 0.01 : 0.094)
      // (in the drive you come so close that you see whether their feet are on the floor)
      if (!focus || Math.abs(x - focus[0]) > 4 || Math.abs(z - focus[1]) > 4) obj.floor = null
      else if (obj.floor == null || (drive.frame + i) % 4 === 0) obj.floor = floorFor(x, z, y)
      obj.o.position.set(x, obj.floor ?? y + 0.016 * (REAL ? PS : 1) * Math.abs(sin(time * 8 + i)), z)
      heading(obj.o, x, z, x1, z1)
      const moving = hypot(x1 - x, z1 - z) > 0.002
      obj.swing = moving ? sin(time * 8 + i) * 0.57 : 0
      obj.lift = moving ? cos(time * 8 + i) * 0.57 : 0
    })
  }
}
// ---- labels: landmarks, places by category, roads and water, shown by zoom level ----
const labelLayer = document.createElement('div')
labelLayer.id = 'labels'
document.body.append(labelLayer)
const labels = []
const tall = {
  mall: 10.8, station: 5, school: 4.4, market: 3.8, temple: 6.8, church: 8, police: 4.2, clocktower: 19.4,
  fountain: 9, reclining: 29, airport: 6.4, central: 4.2, university: 6.2, buddha: 30.5, floating: 3.4, stadium: 18,
  hospital: 8.4, bus: 3, chuechang: 30,
}
const cats = new Map((town.placeCategories || []).map((c) => [c.id, c]))
const off = new Set(JSON.parse(localStorage.getItem('tinyTownOff') || '[]'))
// minZoom: the zoom from which a label may show (1 = whole board)
function addLabel(text, x, y, z, minor, o = {}) {
  const el = document.createElement('div')
  el.style.display = 'none'
  const cat = o.cat || (minor ? 'road' : 'landmark')
  el.className = 'pin' + (minor ? ' minor' : '') + (o.icon ? ' poi' : '') + (cat === 'water' ? ' water' : '')
  if (o.icon) {
    const i = document.createElement('i')
    i.textContent = o.icon
    el.append(i)
  }
  el.append(text)
  labelLayer.append(el)
  const lb = { el, p: new T.Vector3(x, y, z), minor, cat, minZoom: o.minZoom ?? (minor ? 3 : 0), name: text, at: [x, z], on: false }
  if (o.fly !== false)
    el.onclick = () => {
      flyTo(x, z, max(view.zoom, o.zoomTo || (REAL ? 28 : 6)))
      card(text, o.caption || cats.get(cat)?.name || '')
    }
  labels.push(lb)
  return lb
}
// a landmark is a place to visit; other modelled buildings (school, police, hospital ...) carry the label of
// their place category, so they look like the other places and follow that category's switch
for (const l of town.landmarks)
  if (l.name) {
    const place = l.cat && l.cat !== 'landmark' ? cats.get(l.cat) : null
    addLabel(
      l.name,
      l.at[0],
      l._top ?? (l._y || 0) + (tall[l.kind] || 5) * (l._k || 1) + (REAL ? 0.08 : 0.3),
      l.at[1],
      false,
      place
        ? { cat: l.cat, icon: place.icon || '•', minZoom: 5, caption: place.name, zoomTo: l.kind === 'university' ? 12 : 30 }
        : { cat: 'landmark', caption: l.caption, zoomTo: l.inset ? 3 : REAL ? (l.kind === 'university' ? 12 : 30) : 6 },
    )
  }
for (const pk of town.peaks || []) addLabel(pk.name, pk.at[0], hillAt(...pk.at) + (REAL ? 0.1 : 0.4), pk.at[1], false, { cat: 'landmark', zoomTo: 10 })
for (const h of hills) if (h.name) addLabel(h.name, h.at[0] + h.r[0] * 0.35, h.h * 0.7, h.at[1] + h.r[1] * 0.3, false)
for (const o of town.labels || []) addLabel(o.text, o.at[0], REAL ? o.high || 0.2 : o.y || 1, o.at[1], o.minor ?? false, { cat: 'landmark', minZoom: 3 })
for (const sp of spans)
  if (sp.name) {
    const [x, z] = roads[sp.road].at((sp.n0 + sp.n1) / 2)
    addLabel(sp.name, x, REAL ? 0.35 : 2.4, z, true, { cat: 'road', minZoom: 4 })
  }
const IMPORTANT = new Set(['gov', 'school', 'temple', 'mosque', 'shrine', 'hospital', 'market', 'mall', 'transit', 'landmark'])
const placeLabels_ = (filter) => {
  for (const p of town.places || [])
    if (filter(p)) {
      const c = cats.get(p.cat) || {}
      addLabel(p.name, p.at[0], hillAt(...p.at) + 0.12, p.at[1], false, {
        cat: p.cat, icon: c.icon || '•', minZoom: IMPORTANT.has(p.cat) ? 5 : p.cat === 'food' || p.cat === 'mini' ? 12 : 8, caption: c.name,
      })
    }
}
placeLabels_((p) => IMPORTANT.has(p.cat))
// road names: every named piece, repeated along long roads; minor streets only when close
const roadZoom = (i) => ({ major: 2.2, mid: 5, minor: 11 })[town.roadClass?.[i] || 'major']
const named = (town.roadNames || []).map((n, i) => [n, i]).filter(([n]) => n)
const roadSeen = new Map()
const roadLabel = (i) => {
  const r = roads[i],
    name = town.roadNames[i]
  if (S >= 1 || !REAL) return
  const every = { major: 22, mid: 14, minor: 6 }[town.roadClass?.[i] || 'major']
  const count = max(1, Math.round(r.length / every))
  if (r.length < 1.2) return
  for (let k = 0; k < count; k++) {
    const [x, z] = r.at((r.length * (k + 0.5)) / count)
    // the two carriageways of a divided road (and pieces of one road) share one name label nearby
    const seen = roadSeen.get(name) || []
    if (seen.some(([px, pz]) => hypot(px - x, pz - z) < every * 0.6)) continue
    seen.push([x, z])
    roadSeen.set(name, seen)
    addLabel(name, x, hillAt(x, z) + 0.03, z, true, { cat: 'road', minZoom: roadZoom(i) * (k ? 1.6 : 1), zoomTo: 30 })
  }
}
if (REAL) {
  for (const [, i] of named) if (town.roadClass[i] === 'major') roadLabel(i)
} else {
  // one label per name, on its longest piece (major roads only on true-scale plans)
  const labelled = (i) => S >= 1 || (!FULL && busy(i)) || town.roadClass?.[i] === 'major' ||
    (town.roadClass?.[i] === 'mid' && roads[i].length > 8 && !/ซอย|Soi/.test(town.roadNames[i]))
  const best = new Map()
  for (const [name, i] of named) if (labelled(i) && (!best.has(name) || roads[best.get(name)].length < roads[i].length)) best.set(name, i)
  for (const [name, i] of best) {
    const r = roads[i],
      [x, z] = r.at(r.length * (i === 0 ? 0.72 : S < 1 ? 0.5 : 0.36))
    addLabel(name, x, 0.3, z, true)
  }
}
{
  const best = new Map()
  ;(town.riverNames || []).forEach((name, i) => {
    if (name && (!best.has(name) || rivers[best.get(name)].length < rivers[i].length)) best.set(name, i)
  })
  for (const [name, i] of best) {
    const r = rivers[i],
      [x, z] = r.at(r.length * (S < 1 ? 0.4 : 0.18))
    addLabel(name, x, REAL ? 0.05 : 0.3, z, true, { cat: 'water', minZoom: 2 })
  }
}
if (rails[0]) {
  const [x, z] = rails[0].at(rails[0].length * 0.2)
  addLabel('ทางรถไฟสายใต้', x, REAL ? 0.05 : 0.4, z, true, { cat: 'road', minZoom: 2 })
}
if (REAL) for (const [, i] of named) if (town.roadClass[i] === 'mid') roadLabel(i)
placeLabels_((p) => !IMPORTANT.has(p.cat))
if (REAL) for (const [, i] of named) if (town.roadClass[i] === 'minor') roadLabel(i)
const projected = new T.Vector3()
// earlier labels win; a label that would cover one already placed stays hidden
// the title card, search box, buttons and bottom bar: no label goes under them
const UI_BOXES = 'main, #search, #mapui, nav, #stop, #layers, #shotbar'
const DRIVE_BOXES = '#radar, #drivehud .place, #drivehud .tip, #drivehud .top, #drivehud .acts button, #drivehud .base, #race .stand, #race .card'
const boxesOf = (els) => {
  const list = []
  for (const el of els) {
    // fixed elements have no offsetParent: a hidden one simply has an empty box
    const r = el.getBoundingClientRect()
    if (r.width && r.height && !(drive && getComputedStyle(el).opacity === '0')) list.push([r.left - 4, r.top - 4, r.right + 4, r.bottom + 4])
  }
  return list
}
// while driving: the landmarks, and the places close by. Looked up a few times a second (there are thousands of
// labels), and so are the instruments, which labels stay clear of
let nearby = null,
  nearbyAt = -Infinity,
  instruments = [],
  lookedAt = '',
  looks = 0
function labelsAround() {
  if (!drive) {
    nearby = null
    return labels
  }
  if (!nearby || performance.now() - nearbyAt > 250) {
    const { x, z } = chase.position,
      before = nearby || labels
    nearbyAt = performance.now()
    // (reading them off makes the browser lay the page out: not oftener than needed)
    const state = document.body.className + innerWidth + 'x' + innerHeight
    if (state !== lookedAt || ++looks > 5) {
      instruments = boxesOf(document.querySelectorAll(DRIVE_BOXES))
      lookedAt = state
      looks = 0
    }
    nearby = labels.filter((lb) => lb.cat !== 'road' && (lb.cat === 'landmark' || (Math.abs(lb.p.x - x) < 7 && Math.abs(lb.p.z - z) < 7)))
    const now = new Set(nearby)
    for (const lb of before)
      if (lb.on && !now.has(lb)) {
        lb.on = false
        lb.el.style.display = 'none'
      }
  }
  return nearby
}
function placeLabels() {
  const list = labelsAround(),
    taken = drive ? [...instruments] : boxesOf(document.querySelectorAll(UI_BOXES)),
    zoomNow = view.zoom,
    clean = document.body.classList.contains('clean'),
    { x: X, y: Y, z: Z } = chase.position,
    e = chase.matrixWorld.elements
  for (const lb of list) {
    const { el, p, minor } = lb
    let on = zoomNow >= lb.minZoom && !off.has(lb.cat) && !(minor && clean && lb.cat !== 'landmark')
    // driving: only nearby landmarks and places in front of the car
    if (on && drive) {
      const dx = p.x - X,
        dy = p.y - Y,
        dz = p.z - Z
      on = dx * e[8] + dy * e[9] + dz * e[10] < 0 && (lb.cat === 'landmark' || dx * dx + dy * dy + dz * dz < 36)
    }
    let sx = 0,
      sy = 0
    if (on) {
      projected.copy(p).project(drive ? chase : camera)
      sx = (projected.x * 0.5 + 0.5) * innerWidth
      sy = (-projected.y * 0.5 + 0.5) * innerHeight
      on = sx > -80 && sx < innerWidth + 80 && sy > -40 && sy < innerHeight + 40 && (!drive || projected.z < 1)
    }
    if (on) {
      if (!lb.w) {
        el.style.display = ''
        lb.on = true
        lb.w = el.offsetWidth || 80
        lb.h = el.offsetHeight || 22
      }
      const box = [sx - lb.w / 2, sy - lb.h, sx + lb.w / 2, sy]
      on = !taken.some((t) => box[0] < t[2] + 2 && box[2] > t[0] - 2 && box[1] < t[3] + 2 && box[3] > t[1] - 2)
      if (on) taken.push(box)
    }
    if (on !== lb.on || (!on && !drive && lb.w && el.style.display !== 'none')) el.style.display = on ? '' : 'none'
    lb.on = on
    if (on) el.style.transform = `translate(${sx.toFixed(1)}px,${sy.toFixed(1)}px) translate(-50%,-100%)`
  }
}
const params = new URLSearchParams(location.search)
let lastFrame = ''
const view = { x: 0, z: 0, yaw: -0.24, elevation: 0.72, zoom: 1 }
const MAXZOOM = REAL ? 90 : S < 1 ? 24 : 12
function homeAngle() {
  // the board as it is, north up, on every screen; a compass shows the direction when the camera turns
  return 0
}
view.yaw = homeAngle()
// ?top: straight down with north up, for checking the plan against a map
if (params.has('top')) Object.assign(view, { yaw: 0, elevation: PI / 2 - 0.0001 })
const initial = { ...view }
let paused = matchMedia('(prefers-reduced-motion: reduce)').matches,
  tour = false,
  dusk = false,
  time = 0,
  start = 0,
  previous = 0
const pressed = (name, value) => $('#' + name).setAttribute('aria-pressed', String(value))
function setTour(on) {
  tour = on
  start = time
  pressed('tour', tour)
  if (!on) showStop(-1)
}
function light(on) {
  dusk = on
  pressed('light', on)
  document.body.classList.toggle('dusk', on)
  sky.color.set(on ? 0x98adff : 0xfff9ed)
  sky.groundColor.set(on ? 0x917cab : 0xffddbf)
  sky.intensity = on ? 1.02 : 1.85
  sun.color.set(on ? 0xffad83 : 0xffedce)
  sun.intensity = on ? 0.63 : 2.25
  glass.emissive.set(on ? 0xffad44 : 0)
  lamp.emissive.set(on ? 0xffd27a : 0)
  windowGlow.value = on ? 1 : 0
  glows.visible = on
}
function pause(on) {
  paused = on
  pressed('pause', on)
  $('#pause').textContent = on ? 'เล่น' : 'หยุด'
}
function toggleClean() {
  document.body.classList.toggle('clean')
}
$('#tour').onclick = () => {
  setTour(!tour)
  if (tour) pause(false)
}
$('#home').onclick = () => {
  setTour(false)
  fly = null
  Object.assign(view, initial, { yaw: homeAngle() })
}
$('#pause').onclick = () => pause(!paused)
$('#light').onclick = () => light(!dusk)
addEventListener('keydown', (e) => {
  if (e.target.tagName === 'INPUT') return
  if (e.key.toLowerCase() === 'h') toggleClean()
  if (e.key === 'Escape') $('#home').click()
  if (e.key === '+' || e.key === '=') zoomAt(1.6)
  if (e.key === '-') zoomAt(1 / 1.6)
})
const stops = town.landmarks.filter((l) => l.tour !== false && (!l.cat || l.cat === 'landmark'))
const targets = [
  [0, 0],
  ...stops.map((l) => l.view || l.at),
  town.mainStreet?.at || roads[0].at(roads[0].length * 0.48).slice(0, 2),
]
const info = [
  { name: 'ภาพรวมเมือง', caption: town.subtitle },
  ...stops,
  { name: town.mainStreet?.name || (town.roadNames || [])[0] || 'ถนนสายหลัก', caption: 'รถ สองแถว ไฟจราจร และคนเดินบนถนนสายหลัก' },
]
const STOP = REAL ? 7 : 6
let shown = -1
function showStop(i) {
  if (i === shown) return
  shown = i
  if (i < 0) return $('#stop').classList.remove('on')
  card(info[i].name, info[i].caption)
}
function card(name, caption) {
  const el = $('#stop')
  el.querySelector('b').textContent = name || ''
  el.querySelector('span').textContent = caption || ''
  el.classList.add('on')
  clearTimeout(card.t)
  if (!tour) card.t = setTimeout(() => el.classList.remove('on'), 6000)
}
function flight(t) {
  const n = (t / STOP) % targets.length,
    i = Math.floor(n),
    j = (i + 1) % targets.length
  const f = clamp((n - i - 0.45) / 0.55, 0, 1),
    s = f * f * (3 - 2 * f)
  showStop(f < 0.5 ? i : j)
  view.x = mix(targets[i][0], targets[j][0], s)
  view.z = mix(targets[i][1], targets[j][1], s)
  const wide = homeAngle()
  // at true scale the camera circles each place slowly, the way the first version panned around the town
  const orbit = REAL ? -0.26 + 0.075 * t : -0.26
  view.yaw =
    mix(i ? orbit : wide, j ? orbit : wide, s) +
    (REAL ? 0 : 0.19 * sin((t * 2 * PI) / (targets.length * STOP)) * (i && j ? 1 : i ? 1 - s : s))
  const low = REAL ? 0.46 : 0.52
  view.elevation = mix(i ? low : 0.72, j ? low : 0.72, s)
  const close = REAL ? (innerWidth < innerHeight ? 48 : 62) : clamp(max(W, D) / (innerWidth < innerHeight ? 20 : 16), 1.7, S < 1 ? 14 : 6)
  const hop = REAL && i && j ? clamp(hypot(targets[j][0] - targets[i][0], targets[j][1] - targets[i][1]) / 25, 0, 1) * 1.7 * sin(PI * s) : 0
  view.zoom = Math.exp(mix(i ? Math.log(close) : 0, j ? Math.log(close) : 0, s) - hop)
}
// ---- camera ----
let units = 1
function updateCamera() {
  const { x, z, yaw, elevation, zoom } = view
  const c = cos(yaw),
    s = sin(yaw),
    a = sin(elevation),
    b = cos(elevation)
  const spanX = W * Math.abs(c) + D * Math.abs(s)
  const spanY = (W * Math.abs(s) + D * Math.abs(c)) * a + 9 * b
  const aspect = innerWidth / innerHeight
  const width = max(spanX * 1.1, spanY * aspect * 1.34) / zoom
  const height = width / aspect
  units = width / innerWidth
  // a lamp's pool of light is about 14 m across, never smaller than a few pixels
  glowMat.size = clamp((14 / MPU / units) * renderer.getPixelRatio(), 3, 60)
  Object.assign(camera, { left: -width / 2, right: width / 2, top: height / 2, bottom: -height / 2 })
  const y = REAL ? hillAt(clamp(x, -W / 2, W / 2), clamp(z, -D / 2, D / 2)) * clamp((zoom - 1) / 6, 0, 1) : 1.2 + min(1, (zoom - 1) * 0.46)
  camera.position.set(x + 180 * b * s, y + 180 * a, z + 180 * b * c)
  camera.lookAt(x, y, z)
  camera.updateProjectionMatrix()
  camera.updateMatrixWorld()
}
// the ground point under a screen position (plane at the local ground height)
const ray = new T.Raycaster(),
  ndc = new T.Vector2(),
  hit = new T.Vector3()
function groundAt(cx, cy) {
  ndc.set((cx / innerWidth) * 2 - 1, -(cy / innerHeight) * 2 + 1)
  ray.setFromCamera(ndc, camera)
  let h = 0
  for (let k = 0; k < 3; k++) {
    const t = (h - ray.ray.origin.y) / ray.ray.direction.y
    if (!Number.isFinite(t)) return null
    hit.copy(ray.ray.direction).multiplyScalar(t).add(ray.ray.origin)
    h = hillAt(clamp(hit.x, -W / 2, W / 2), clamp(hit.z, -D / 2, D / 2))
  }
  return [hit.x, hit.z]
}
const keep = () => {
  view.x = clamp(view.x, -W / 2, W / 2)
  view.z = clamp(view.z, -D / 2, D / 2)
}
// zoom keeping the point under the cursor fixed, as on a web map
function zoomAt(ratio, cx = innerWidth / 2, cy = innerHeight / 2) {
  fly = null
  updateCamera()
  const p0 = groundAt(cx, cy)
  view.zoom = clamp(view.zoom * ratio, 0.5, MAXZOOM)
  updateCamera()
  const p1 = groundAt(cx, cy)
  if (p0 && p1) {
    view.x += p0[0] - p1[0]
    view.z += p0[1] - p1[1]
  }
  keep()
}
let fly = null
function flyTo(x, z, zoom, ms = 1100, elevation = view.elevation) {
  setTour(false)
  fly = { from: { ...view }, to: { x, z, zoom: clamp(zoom, 0.5, MAXZOOM), elevation }, t0: performance.now(), ms }
}
function flying(now) {
  if (!fly) return
  const f = clamp((now - fly.t0) / fly.ms, 0, 1),
    e = f < 0.5 ? 4 * f ** 3 : 1 - (-2 * f + 2) ** 3 / 2
  const { from, to } = fly
  view.x = mix(from.x, to.x, e)
  view.z = mix(from.z, to.z, e)
  view.elevation = mix(from.elevation, to.elevation, e)
  // zoom out a little mid-way on long hops, like a map fly-over
  const dist = hypot(to.x - from.x, to.z - from.z),
    dip = clamp(dist / 40, 0, 1) * sin(PI * e)
  view.zoom = Math.exp(mix(Math.log(from.zoom), Math.log(to.zoom), e) - dip * 1.2)
  if (f >= 1) fly = null
}
// ---- pointer: drag pans, right/ctrl drag turns and tilts, two fingers pinch, twist and pan ----
const points = new Map()
let grab = null,
  lastTap = 0
canvas.onpointerdown = (e) => {
  setTour(false)
  fly = null
  canvas.setPointerCapture(e.pointerId)
  points.set(e.pointerId, { x: e.clientX, y: e.clientY })
  updateCamera()
  grab = points.size === 1 ? groundAt(e.clientX, e.clientY) : null
  if (e.pointerType !== 'mouse' && points.size === 1) {
    const now = performance.now()
    if (now - lastTap < 300) zoomSmooth(2, e.clientX, e.clientY)
    lastTap = now
  }
}
canvas.onlostpointercapture = (e) => {
  points.delete(e.pointerId)
  grab = null
}
// one-finger / left drag: 'orbit' turns and tilts the camera (as in the first version), 'pan' slides the map
let dragMode = localStorage.getItem('tinyTownDrag') === 'pan' ? 'pan' : 'orbit'
canvas.oncontextmenu = (e) => e.preventDefault()
function zoomSmooth(ratio, cx, cy) {
  updateCamera()
  const p = groundAt(cx, cy)
  if (!p) return zoomAt(ratio, cx, cy)
  // fly so the clicked point ends up where it was clicked
  const z1 = clamp(view.zoom * ratio, 0.5, MAXZOOM),
    k = 1 - view.zoom / z1
  flyTo(view.x + (p[0] - view.x) * k, view.z + (p[1] - view.z) * k, z1, 450)
}
canvas.ondblclick = (e) => zoomSmooth(e.shiftKey ? 0.5 : 2, e.clientX, e.clientY)
canvas.onpointermove = (e) => {
  const last = points.get(e.pointerId)
  if (!last) return
  const dx = e.clientX - last.x,
    dy = e.clientY - last.y
  if (points.size === 2) {
    const [a, b] = [...points.values()]
    const before = { mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2, d: hypot(a.x - b.x, a.y - b.y), t: atan2(b.y - a.y, b.x - a.x) }
    points.set(e.pointerId, { x: e.clientX, y: e.clientY })
    const [c, d] = [...points.values()]
    const after = { mx: (c.x + d.x) / 2, my: (c.y + d.y) / 2, d: hypot(c.x - d.x, c.y - d.y), t: atan2(d.y - c.y, d.x - c.x) }
    if (before.d > 0) zoomAt(after.d / before.d, after.mx, after.my)
    let turn = after.t - before.t
    if (turn > PI) turn -= 2 * PI
    if (turn < -PI) turn += 2 * PI
    view.yaw -= turn
    // two fingers moving up or down together tilt the view
    if (Math.abs(after.d - before.d) < 2 && Math.abs(turn) < 0.01 && Math.abs(after.my - before.my) > Math.abs(after.mx - before.mx))
      view.elevation = clamp(view.elevation + (after.my - before.my) * 0.004, 0.12, 1.53)
    else {
      updateCamera()
      const p0 = groundAt(before.mx, before.my),
        p1 = groundAt(after.mx, after.my)
      if (p0 && p1) {
        view.x += p0[0] - p1[0]
        view.z += p0[1] - p1[1]
      }
    }
    keep()
    return
  }
  points.set(e.pointerId, { x: e.clientX, y: e.clientY })
  const alt = e.buttons === 2 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey
  if ((dragMode === 'orbit') !== alt) {
    view.yaw -= dx * 0.007
    view.elevation = clamp(view.elevation + dy * 0.005, 0.12, 1.53)
    grab = null
    return
  }
  if (!grab) {
    updateCamera()
    grab = groundAt(last.x, last.y)
  }
  updateCamera()
  const p = groundAt(e.clientX, e.clientY)
  if (grab && p) {
    view.x += grab[0] - p[0]
    view.z += grab[1] - p[1]
    keep()
  }
}
canvas.onwheel = (e) => {
  e.preventDefault()
  setTour(false)
  zoomAt(Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0016)), e.clientX, e.clientY)
}
// labels take clicks but let the wheel through to the map
labelLayer.addEventListener('wheel', (e) => canvas.onwheel(e), { passive: false })
// zoom buttons, compass, layers panel and search
const ui = document.createElement('div')
ui.id = 'mapui'
ui.innerHTML =
  '<button id="zin" title="ซูมเข้า (+)">+</button><button id="zout" title="ซูมออก (−)">−</button><button id="north" title="เข็มทิศ (กดเพื่อหันทิศเหนือขึ้น)" aria-label="เข็มทิศ"><svg viewBox="-20 -20 40 40" width="34" height="34"><circle r="17" fill="none" stroke="#c9bfa8" stroke-width="1.5"/><g id="needle"><path d="M0 -15 L5 0 L-5 0 Z" fill="#d23b2a"/><path d="M0 15 L5 0 L-5 0 Z" fill="#8f877a"/><text y="-17.5" text-anchor="middle" font-size="8" font-weight="800" fill="#d23b2a">N</text></g></svg></button><button id="tilt" title="เปลี่ยนมุมกล้อง: มองจากด้านบน / มุมเฉียง / มุมข้าง">มุม</button><button id="dragmode"></button><button id="layersbtn" title="เลือกป้ายที่แสดง">ป้าย</button><button id="shot" title="แคปรูปเฉพาะจุด: ลากกรอบแล้วบันทึกเป็น .png หรือคัดลอก" aria-label="แคปรูป"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg></button>'
document.body.append(ui)
$('#zin').onclick = () => zoomSmooth(2, innerWidth / 2, innerHeight / 2)
$('#zout').onclick = () => zoomSmooth(0.5, innerWidth / 2, innerHeight / 2)
const TILTS = [
  [1.25, 'มองจากด้านบน'],
  [0.62, 'มุมเฉียง'],
  [0.26, 'มุมข้าง'],
]
$('#tilt').onclick = () => {
  const i = TILTS.findIndex(([e]) => e < view.elevation - 0.05)
  const [e, name] = TILTS[i < 0 ? 0 : i]
  fly = { from: { ...view }, to: { x: view.x, z: view.z, zoom: view.zoom, elevation: e }, t0: performance.now(), ms: 700 }
  $('#tilt').title = name + ' (กดอีกครั้งเพื่อเปลี่ยน)'
}
function syncDrag() {
  const b = $('#dragmode')
  b.textContent = dragMode === 'orbit' ? '⟲' : '✥'
  b.title = dragMode === 'orbit' ? 'ลากตอนนี้ = หมุนกล้อง (คลิกขวา/Shift+ลาก = เลื่อน) · กดเพื่อเปลี่ยนเป็นลากเลื่อนแผนที่' : 'ลากตอนนี้ = เลื่อนแผนที่ (คลิกขวา/Shift+ลาก = หมุน) · กดเพื่อเปลี่ยนเป็นลากหมุนกล้อง'
  b.setAttribute('aria-pressed', String(dragMode === 'orbit'))
  localStorage.setItem('tinyTownDrag', dragMode)
}
$('#dragmode').onclick = () => {
  dragMode = dragMode === 'orbit' ? 'pan' : 'orbit'
  syncDrag()
}
syncDrag()
const needle = $('#needle')
$('#north').onclick = () => {
  fly = null
  view.yaw = 0
}
const panel = document.createElement('div')
panel.id = 'layers'
const layerList = [
  { id: 'landmark', name: 'จุดเด่น/Landmark', icon: '★' },
  { id: 'road', name: 'ชื่อถนน', icon: '🛣' },
  { id: 'water', name: 'คลอง/แม่น้ำ', icon: '〰' },
  ...(town.placeCategories || []).filter(
    (c) => c.id !== 'landmark' && [...(town.places || []), ...town.landmarks].some((p) => p.cat === c.id),
  ),
]
panel.innerHTML = '<b>ป้ายที่แสดง</b>' + layerList.map((c) => `<label><input type="checkbox" data-cat="${c.id}"><i>${c.icon}</i>${c.name}</label>`).join('') +
  '<div class="row"><button data-all="1">แสดงทั้งหมด</button><button data-all="0">ซ่อนทั้งหมด</button></div>'
document.body.append(panel)
const syncLayers = () => {
  panel.querySelectorAll('input').forEach((i) => (i.checked = !off.has(i.dataset.cat)))
  localStorage.setItem('tinyTownOff', JSON.stringify([...off]))
  lastFrame = ''
}
panel.onchange = (e) => {
  const c = e.target.dataset.cat
  if (!c) return
  e.target.checked ? off.delete(c) : off.add(c)
  syncLayers()
}
panel.onclick = (e) => {
  const all = e.target.dataset?.all
  if (all === undefined) return
  for (const c of layerList) all === '1' ? off.delete(c.id) : off.add(c.id)
  syncLayers()
}
syncLayers()
$('#layersbtn').onclick = () => {
  panel.classList.toggle('on')
  pressed('layersbtn', panel.classList.contains('on'))
}
const search = document.createElement('div')
search.id = 'search'
search.innerHTML = '<input type="search" placeholder="ค้นหาสถานที่ ถนน..." aria-label="ค้นหาสถานที่"><ul></ul>'
document.body.append(search)
const index = []
{
  const seen = new Set()
  for (const lb of labels)
    if (!seen.has(lb.name + lb.cat) && lb.name) {
      seen.add(lb.name + lb.cat)
      index.push(lb)
    }
}
const input = search.querySelector('input'),
  results = search.querySelector('ul')
input.oninput = () => {
  const q = input.value.trim().toLowerCase()
  results.innerHTML = ''
  if (!q) return
  const found = index.filter((lb) => lb.name.toLowerCase().includes(q)).slice(0, 8)
  for (const lb of found) {
    const li = document.createElement('li')
    li.textContent = (lb.el.querySelector('i')?.textContent || (lb.cat === 'road' ? '🛣' : '★')) + ' ' + lb.name
    li.onclick = () => {
      results.innerHTML = ''
      input.value = lb.name
      input.blur()
      off.delete(lb.cat)
      syncLayers()
      flyTo(lb.at[0], lb.at[1], lb.cat === 'road' ? 22 : REAL ? 30 : 6)
      card(lb.name, cats.get(lb.cat)?.name || '')
    }
    results.append(li)
  }
}
input.onkeydown = (e) => {
  if (e.key === 'Enter') results.querySelector('li')?.click()
  if (e.key === 'Escape') {
    input.value = ''
    results.innerHTML = ''
  }
}
// tilt-shift: the top and bottom of the picture go soft, like a macro photo of a model (off unless ?tilt)
const tilt = params.has('tilt') && !params.has('top')
const shiftRT = [0, 1].map((i) => {
  return new T.WebGLRenderTarget(2, 2, { samples: i ? 0 : 4, type: T.HalfFloatType })
})
const blurMat = new T.ShaderMaterial({
  uniforms: { map: { value: null }, dir: { value: new T.Vector2() }, amount: { value: 0 }, encode: { value: 0 } },
  vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
  fragmentShader: `uniform sampler2D map; uniform vec2 dir; uniform float amount, encode; varying vec2 vUv;
    void main() {
      float r = amount * smoothstep(0.16, 0.5, abs(vUv.y - 0.47));
      vec4 c = texture2D(map, vUv) * 0.2270270270;
      c += (texture2D(map, vUv + dir * r * 1.3846153846) + texture2D(map, vUv - dir * r * 1.3846153846)) * 0.3162162162;
      c += (texture2D(map, vUv + dir * r * 3.2307692308) + texture2D(map, vUv - dir * r * 3.2307692308)) * 0.0702702703;
      // the scene is blurred in linear light; the last pass writes sRGB to the screen
      if (encode > 0.5) {
        vec3 l = c.a > 0.0 ? c.rgb / c.a : c.rgb;
        l = mix(l * 12.92, 1.055 * pow(l, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, l));
        c.rgb = l * c.a;
      }
      gl_FragColor = c;
    }`,
  depthTest: false,
  depthWrite: false,
  blending: T.NoBlending,
})
const blurScene = new T.Scene(),
  blurCam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1)
blurScene.add(new T.Mesh(new T.PlaneGeometry(2, 2), blurMat))
function present() {
  // strongest on oblique views, none looking straight down
  const k = tilt ? clamp((1.25 - view.elevation) / 0.55, 0, 1) * clamp((view.zoom - 1.5) / 3, 0.35, 1) : 0
  if (drive) {
    pacer.begin()
    lens.shoot()
    return pacer.end()
  }
  if (k < 0.05) return renderer.render(scene, camera)
  const size = renderer.getDrawingBufferSize(new T.Vector2())
  for (const rt of shiftRT) if (rt.width !== size.x || rt.height !== size.y) rt.setSize(size.x, size.y)
  renderer.setRenderTarget(shiftRT[0])
  renderer.render(scene, camera)
  const px = 2.4 * k * renderer.getPixelRatio()
  blurMat.uniforms.amount.value = px
  blurMat.uniforms.map.value = shiftRT[0].texture
  blurMat.uniforms.encode.value = 0
  blurMat.uniforms.dir.value.set(1 / size.x, 0)
  renderer.setRenderTarget(shiftRT[1])
  renderer.render(blurScene, blurCam)
  blurMat.uniforms.map.value = shiftRT[1].texture
  blurMat.uniforms.dir.value.set(0, 1 / size.y)
  blurMat.uniforms.encode.value = 1
  renderer.setRenderTarget(null)
  renderer.render(blurScene, blurCam)
}
function resize() {
  if (view.zoom === 1 && !tour) view.yaw = homeAngle()
  renderer.setPixelRatio(min(2, devicePixelRatio))
  renderer.setSize(innerWidth, innerHeight)
  if (drive) pacer.apply()
}
addEventListener('resize', resize)
resize()
function draw(t) {
  if (tour) flight(t - start)
  const state = [t, tour, dusk, view.x, view.z, view.yaw, view.zoom, view.elevation, innerWidth, innerHeight].join('/')
  if (paused && state === lastFrame && !drive) return
  lastFrame = state
  updateCamera()
  // (the town first: you may stand on the roof of a car that drives, and the camera follows you)
  for (const move of movers) if (!move.box || nearFocus(move.box, 16)) move(t)
  if (drive) driveStep()
  else {
    needle.setAttribute('transform', `rotate(${(view.yaw * 180) / PI})`)
    seeSigns(view.zoom)
  }
  flushFleets()
  present()
  placeLabels()
}
function animate(ms) {
  requestAnimationFrame(animate)
  // behind the page where you choose a start (start.js) the town stands still
  if (startSeat && !startSeat.redraw) return void (frameMs = previous = 0)
  if (startSeat) startSeat.redraw = false
  // while driving, the frames keep to the beat of the screen (pacer.js)
  if (drive && pacer.wait(ms)) return
  const t0 = performance.now(),
    gap = previous ? ms - previous : 0,
    // the time that everything in this frame is drawn for
    at = drive ? pacer.clock(ms) : ms,
    dt = frameMs ? clamp((at - frameMs) / 1000, 0, 0.075) : 0
  previous = ms
  frameMs = at
  if (!paused) time += dt
  flying(performance.now())
  draw(time)
  if (drive && gap) pacer.frame(gap, performance.now() - t0)
}
light(params.has('dusk'))
pause(paused)
if (params.has('clean')) toggleClean()
if (params.has('tour')) {
  setTour(true)
  pause(false)
}
window.tinyTown = {
  seek(seconds) {
    pause(true)
    time = seconds
    start = 0
    lastFrame = ''
    draw(time)
  },
  tour: setTour,
  light,
  view,
  flyTo,
  zoomAt,
  labels: () => labels.filter((l) => l.on).map((l) => l.name),
}
requestAnimationFrame(animate)

// ---- capture: drag a frame over the map, then save it as a .png or copy it to the clipboard ----
{
  const veil = document.createElement('div')
  veil.id = 'shotveil'
  veil.innerHTML = '<div class="tip">ลากกรอบบริเวณที่ต้องการแคป (คลิกเฉย ๆ = ทั้งจอ) · Esc เพื่อยกเลิก</div>'
  const bar = document.createElement('div')
  bar.id = 'shotbar'
  bar.innerHTML = '<button data-a="save">บันทึก .png</button><button data-a="copy">คัดลอก</button><button data-a="cancel">ยกเลิก</button><span></span>'
  const frameEl = document.createElement('div')
  frameEl.className = 'shotframe'
  document.body.append(veil, frameEl, bar)
  let from = null,
    rect = null,
    blob = null
  const done = () => {
    veil.classList.remove('on')
    bar.classList.remove('on')
    frameEl.style.display = 'none'
    from = rect = blob = null
    pressed('shot', false)
  }
  $('#shot').onclick = () => {
    if (veil.classList.contains('on') || bar.classList.contains('on')) return done()
    veil.classList.add('on')
    pressed('shot', true)
  }
  addEventListener('keydown', (e) => e.key === 'Escape' && (veil.classList.contains('on') || bar.classList.contains('on')) && done())
  const box = (e) => {
    const x0 = min(from[0], e.clientX),
      y0 = min(from[1], e.clientY)
    return [x0, y0, Math.abs(e.clientX - from[0]), Math.abs(e.clientY - from[1])]
  }
  veil.onpointerdown = (e) => {
    from = [e.clientX, e.clientY]
    veil.setPointerCapture(e.pointerId)
  }
  veil.onpointermove = (e) => {
    if (!from) return
    const [x, y, w, h] = box(e)
    Object.assign(frameEl.style, { display: 'block', left: x + 'px', top: y + 'px', width: w + 'px', height: h + 'px' })
  }
  veil.onpointerup = async (e) => {
    if (!from) return
    let [x, y, w, h] = box(e)
    // a click without dragging takes the whole screen
    if (w < 12 || h < 12) [x, y, w, h] = [0, 0, innerWidth, innerHeight]
    rect = [x, y, w, h]
    from = null
    veil.classList.remove('on')
    blob = await capture(rect)
    Object.assign(frameEl.style, { display: 'block', left: x + 'px', top: y + 'px', width: w + 'px', height: h + 'px' })
    bar.querySelector('span').textContent = `${Math.round(w)} × ${Math.round(h)} px`
    bar.classList.add('on')
  }
  // the 3D picture plus the visible labels, cropped to the frame, at the screen's pixel density
  async function capture([x, y, w, h]) {
    const pr = renderer.getPixelRatio(),
      out = document.createElement('canvas')
    out.width = Math.round(w * pr)
    out.height = Math.round(h * pr)
    const g = out.getContext('2d')
    if (drive) pack.look(chase)
    present()
    g.drawImage(renderer.domElement, x * pr, y * pr, w * pr, h * pr, 0, 0, out.width, out.height)
    g.scale(pr, pr)
    g.translate(-x, -y)
    for (const lb of labels) {
      if (!lb.on) continue
      const el = lb.el,
        r = el.getBoundingClientRect()
      if (r.right < x || r.left > x + w || r.bottom < y || r.top > y + h) continue
      const cs = getComputedStyle(el)
      g.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`
      g.textBaseline = 'middle'
      g.textAlign = 'center'
      const cx = r.left + r.width / 2,
        cy = r.top + r.height / 2,
        text = el.textContent
      if (lb.minor) {
        g.lineJoin = 'round'
        g.lineWidth = 3.5
        g.strokeStyle = '#fffdf3'
        g.strokeText(text, cx, cy)
      } else {
        g.fillStyle = '#fffdf3ee'
        g.beginPath()
        g.roundRect(r.left, r.top, r.width, r.height, 9)
        g.moveTo(cx - 5, r.bottom)
        g.lineTo(cx, r.bottom + 5)
        g.lineTo(cx + 5, r.bottom)
        g.fill()
      }
      g.fillStyle = cs.color
      g.fillText(text, cx, cy)
    }
    return new Promise((ok) => out.toBlob(ok, 'image/png'))
  }
  bar.onclick = async (e) => {
    const a = e.target.dataset.a
    if (!a) return
    const note = bar.querySelector('span')
    if (a === 'cancel') return done()
    if (!blob) return
    if (a === 'save') {
      const url = URL.createObjectURL(blob),
        link = document.createElement('a')
      const d = new Date(),
        pad = (n) => String(n).padStart(2, '0')
      link.href = url
      link.download = `hatyai-${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}.png`
      link.click()
      setTimeout(() => URL.revokeObjectURL(url), 2000)
      return done()
    }
    try {
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })])
      note.textContent = 'คัดลอกแล้ว ✓'
      setTimeout(done, 900)
    } catch {
      note.textContent = 'เบราว์เซอร์นี้คัดลอกรูปไม่ได้ ใช้ บันทึก .png แทน'
    }
  }
}

