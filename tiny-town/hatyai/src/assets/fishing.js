// ---- fishing: a bamboo pole, a line about as long as the pole, and a small float ----
// G at the water's edge takes it out (drive.js). Hold Space and the pole goes back, let go and the bait flies to the
// mark on the water. The float lies flat, stands up as the lead sinks, and then you watch it: each kind of fish takes
// the bait in its own way (fish.js). Space strikes. Once it is hooked the pole is your only spring: hold to raise it,
// let go to give way, A and D to lead the fish away from where it wants to go. Too tight and the line breaks, too
// slack and it shakes the hook out.
const MAN = 0.384 * PS, // one metre of a person
  POLE = 3.7 * MAN, // from the hand to the tip
  BUTT = 0.45 * MAN, // and behind the hand
  SPRING = 0.045, // how far the tip gives until the line is as tight as it can bear
  HIGHEST = 1.4, // how far the pole goes up (radians)
  LOWEST = 0.12
let fishing = null,
  tackle = null, // the things themselves, made the first time
  fishEl = null
const fishBook = () => JSON.parse(localStorage.getItem('tinyTownFish') || '{}'),
  flatTo = (a, b) => hypot(a.x - b.x, a.z - b.z)
// a spring that settles without overshooting
const toward = (v, to, rate, dt) => to + (v - to) * Math.exp(-rate * dt)

// ---- the figure: where its hands are. The same angles as in the shader (models.js) ----
// one: the right hand alone, bait: the left one holds the bait, both: two hands on the pole; high: how far the pole is up
const POSES = { one: 10, bait: 11, both: 12 }
const armOf = (pose, right, at) =>
  right ? [0.02 + 0.85 * at ** 4, 0.84 + 1.72 * at, -0.3] : pose === 'bait' ? [0.32, 1.25, -0.2] : pose === 'both' ? [0.12 + 0.7 * at ** 4, 0.95 + 1.5 * at, -0.62] : [0.06, 0.25, 0.04]
// metres from between the feet: ahead, up, to the right
function handAt(pose, right, at) {
  const [a, b, spread] = armOf(pose, right, at),
    d = right ? 1 : -1,
    turn = (x, y, r) => [x * cos(r) - y * sin(r), x * sin(r) + y * cos(r)],
    [ex, ey] = turn(0.06, -0.2966, b),
    [x, y] = turn(ex, ey - 0.2734, a),
    [y1, z1] = turn(y, d * 0.035, -spread * d)
  return [x, 1.4 + y1, d * 0.21 + z1]
}
const highOf = (e) => clamp((e + 0.4) / 2.4, 0, 0.99)

// ---- the things ----
function makeTackle() {
  const lit = (o) => {
      // (under water they are lost in the murk, like everything else)
      const m = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide, ...o })
      m.onBeforeCompile = (sh) => {
        sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vHigh;').replace('#include <project_vertex>', '#include <project_vertex>\nvHigh = (modelMatrix * vec4(transformed, 1.0)).y;')
        sh.fragmentShader = sh.fragmentShader
          .replace('#include <common>', `#include <common>\nvarying float vHigh;${SUNK}`)
          .replace('#include <color_fragment>', `#include <color_fragment>\ndiffuseColor.rgb = mix(diffuseColor.rgb, ${MURK}, sunk(vHigh));`)
      }
      m.customProgramCacheKey = () => 'tackle'
      return m
    },
    group = new T.Group(),
    add = (geo, mat, order = 0, shade = true) => {
      const m = new T.Mesh(geo, mat)
      m.frustumCulled = false
      m.renderOrder = order
      m.castShadow = shade
      group.add(m)
      return m
    },
    material = lit(),
    ink = new T.Color(),
    // a turned thing: [height, radius, colour] from the bottom up
    turned = (list, n = 10) => {
      const pos = [],
        col = [],
        idx = []
      list.forEach(([y, r, c], i) => {
        ink.set(c)
        for (let k = 0; k < n; k++) {
          const a = (k / n) * 2 * PI
          pos.push(cos(a) * r, y, sin(a) * r)
          col.push(ink.r, ink.g, ink.b)
          if (i) idx.push((i - 1) * n + k, i * n + k, i * n + ((k + 1) % n), (i - 1) * n + k, i * n + ((k + 1) % n), (i - 1) * n + ((k + 1) % n))
        }
      })
      const g = new T.BufferGeometry()
      g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
      g.setAttribute('color', new T.Float32BufferAttribute(col, 3))
      g.setIndex(idx)
      g.computeVertexNormals()
      return g
    }
  // the pole: a tube of rings whose places are worked out every frame. Bamboo has a knot every hand's breadth or so
  const RINGS = 40,
    SIDES = 7,
    pole = (() => {
      const g = new T.BufferGeometry(),
        col = [],
        idx = []
      for (let i = 0; i < RINGS; i++)
        for (let k = 0; k < SIDES; k++) {
          const knot = i % 4 === 3
          ink.set(knot ? 0x6d5426 : i < 4 ? 0x9a7433 : [0xc79d4c, 0xd2ab5a, 0xbd9344][i % 3])
          col.push(ink.r, ink.g, ink.b)
          if (i) idx.push((i - 1) * SIDES + k, i * SIDES + k, i * SIDES + ((k + 1) % SIDES), (i - 1) * SIDES + k, i * SIDES + ((k + 1) % SIDES), (i - 1) * SIDES + ((k + 1) % SIDES))
        }
      g.setAttribute('position', new T.BufferAttribute(new Float32Array(RINGS * SIDES * 3), 3).setUsage(T.DynamicDrawUsage))
      g.setAttribute('normal', new T.BufferAttribute(new Float32Array(RINGS * SIDES * 3), 3).setUsage(T.DynamicDrawUsage))
      g.setAttribute('color', new T.Float32BufferAttribute(col, 3))
      g.setIndex(idx)
      return add(g, material)
    })(),
    // the line: a ribbon that always faces the eye
    KNOTS = 26,
    line = (() => {
      const g = new T.BufferGeometry(),
        idx = []
      for (let i = 1; i < KNOTS; i++) idx.push(i * 2 - 2, i * 2 - 1, i * 2 + 1, i * 2 - 2, i * 2 + 1, i * 2)
      g.setAttribute('position', new T.BufferAttribute(new Float32Array(KNOTS * 6), 3).setUsage(T.DynamicDrawUsage))
      g.setIndex(idx)
      return add(g, new T.MeshBasicMaterial({ color: 0xeef3f0, transparent: true, opacity: 0.62, side: T.DoubleSide, depthWrite: false }), 13, false)
    })(),
    // the float: its waterline is at 0
    bob = add(
      turned([
        [-0.0056, 0.0002, 0x8a6a3a], [-0.0036, 0.00026, 0x8a6a3a], [-0.0033, 0.0008, 0xf1eee2], [-0.0018, 0.0017, 0xf1eee2], [-0.0004, 0.0021, 0xf1eee2], [-0.0003, 0.0021, 0xd8301c],
        [0.0009, 0.0019, 0xd8301c], [0.0019, 0.0009, 0xd8301c], [0.0022, 0.0003, 0xf6f2e4], [0.0038, 0.00028, 0xf6f2e4], [0.0039, 0.00042, 0xffae15], [0.0054, 0.00042, 0xffae15], [0.0055, 0, 0xffae15],
      ]),
      material,
    ),
    bait = add(turned([[-0.0012, 0, 0xffffff], [-0.0008, 0.0009, 0xffffff], [0.0004, 0.001, 0xffffff], [0.0011, 0.0004, 0xffffff], [0.0013, 0, 0xffffff]], 7), lit()),
    // the bucket beside you
    pail = add(
      turned(
        [
          [0, 0, 0x2a6fa8], [0, 0.0044, 0x2a6fa8], [0.0096, 0.0058, 0x3583c0], [0.0099, 0.0061, 0x62a6d8], [0.0099, 0.0054, 0x62a6d8], [0.0068, 0.005, 0x245f90], [0.0067, 0, 0x4f7f8a],
        ],
        14,
      ),
      material,
    ),
    // where the bait will come down
    mark = add(new T.RingGeometry(0.0085, 0.0105, 30).rotateX(-PI / 2), new T.MeshBasicMaterial({ color: 0xffd34d, transparent: true, opacity: 0.85, depthWrite: false, side: T.DoubleSide }), 13, false)
  bob.scale.setScalar(0.66)
  group.visible = false
  scene.add(group)
  return { group, pole, line, bob, bait, pail, mark, material, bodies: new Map(), RINGS, SIDES, KNOTS }
}
// what hangs on the hook
function bodyMesh(s) {
  const { bodies, group, material } = tackle
  if (!bodies.has(s.id)) {
    const body = fishBody(s),
      mesh = new T.Mesh(body.geo, material)
    mesh.frustumCulled = false
    mesh.castShadow = true
    mesh.visible = false
    group.add(mesh)
    bodies.set(s.id, Object.assign(body, { mesh }))
  }
  return bodies.get(s.id)
}
const pa = new T.Vector3(),
  pb = new T.Vector3(),
  pc = new T.Vector3(),
  pd = new T.Vector3(),
  bow = new T.Vector3(),
  // (these are for the two below only)
  qa = new T.Vector3(),
  qb = new T.Vector3(),
  qc = new T.Vector3(),
  qd = new T.Vector3(),
  UPWARD = new T.Vector3(0, 1, 0)
// hand: where it is held, dir: which way it points, give: how far the tip is out of line
function layPole(hand, dir, give) {
  const { pole, RINGS, SIDES } = tackle,
    { position, normal } = pole.geometry.attributes,
    long = POLE + BUTT,
    at = (s, out_) => {
      const u = max(0, s / POLE)
      return out_.copy(hand).addScaledVector(dir, s - (give.lengthSq() / POLE) * 0.6 * u ** 3).addScaledVector(give, (u * u * (3 - u)) / 2)
    }
  for (let i = 0; i < RINGS; i++) {
    const f = i / (RINGS - 1),
      s = f * long - BUTT,
      r = mix(0.00082, 0.00021, f ** 0.8) * (i % 4 === 3 ? 1.17 : 1)
    at(s, qa)
    qb.copy(at(s + 0.002, qb)).sub(qa).normalize()
    qc.crossVectors(qb, UPWARD).normalize()
    qd.crossVectors(qc, qb)
    for (let k = 0; k < SIDES; k++) {
      const a = (k / SIDES) * 2 * PI,
        c = cos(a),
        q = sin(a),
        o = (i * SIDES + k) * 3,
        nx = qc.x * c + qd.x * q,
        ny = qc.y * c + qd.y * q,
        nz = qc.z * c + qd.z * q
      position.array.set([qa.x + nx * r, qa.y + ny * r, qa.z + nz * r], o)
      normal.array.set([nx, ny, nz], o)
    }
  }
  position.needsUpdate = normal.needsUpdate = true
}
// from the tip (a) to b, with so much line to spare. flat: the last of it lies on the water; up: it trails behind a cast
function layLine(a, b, spare, eye, pixel, up = 0) {
  const { line, KNOTS } = tackle,
    { array } = line.geometry.attributes.position,
    far = a.distanceTo(b),
    sag = up || -Math.sqrt(max(0, 0.375 * far * spare)),
    point = (i, out_) => {
      const f = i / (KNOTS - 1)
      out_.lerpVectors(a, b, f)
      out_.y = max(out_.y + sag * 4 * f * (1 - f), min(out_.y, LEVEL + 0.0005))
      return out_
    }
  for (let i = 0; i < KNOTS; i++) {
    point(i, qa)
    point(min(KNOTS - 1, i + 1), qb).sub(point(max(0, i - 1), qc))
    qd.copy(eye).sub(qa)
    const wide = max(0.00011, qd.length() * pixel * 0.62)
    qb.cross(qd).normalize().multiplyScalar(wide)
    array.set([qa.x + qb.x, qa.y + qb.y, qa.z + qb.z, qa.x - qb.x, qa.y - qb.y, qa.z - qb.z], i * 6)
  }
  line.geometry.attributes.position.needsUpdate = true
}

// ---- where you can fish: open water a few steps ahead ----
// along (x, z) at an angle: [from, to] over water, in front of you
function waterAlong(x, z, h, far = 0.3) {
  let from = null,
    to = 0
  for (let r = 0.03; r <= far; r += 0.006) {
    const ok = openWater(x + cos(h) * r, z - sin(h) * r) > 0.012 && pierAt(x + cos(h) * r, z - sin(h) * r) === null
    if (ok) {
      from ??= r
      to = r
    } else if (from !== null) break
  }
  return from === null || from > 0.17 || to - from < 0.03 ? null : [from + 0.004, to - 0.004]
}
// which way the water lies: the way you look, or else the nearest to that
function waterside(p, h) {
  if (Math.abs(shoreAt(p.x, p.z)) > 0.2 && pierAt(p.x, p.z) === null) return null
  for (const turn of [0, 0.3, -0.3, 0.6, -0.6, 0.9, -0.9, 1.25, -1.25, 1.6, -1.6, 2.1, -2.1, 2.6, -2.6, PI]) if (waterAlong(p.x, p.z, h + turn)) return h + turn
  return null
}
// what kind of water that is, and what it is called
function watersAt(x, z) {
  shoreAt(x, z)
  const part = shore,
    name = part?.wi === undefined ? part?.name || '' : town.riverNames?.[part.wi] || ''
  let home = part?.wi === undefined && !/คลองอู่ตะเภา|คลองแห|คลอง ร\./.test(name) ? 'pond' : /อู่ตะเภา|คลอง ร\.1$/.test(name) ? 'river' : 'canal'
  if ((khlongHae && hypot(khlongHae.x - x, khlongHae.z - z) < 2.6) || town.landmarks.some((l) => /^วัด/.test(l.name) && hypot(l.at[0] - x, l.at[1] - z) < 2.2)) home = 'market'
  return { home, name }
}

// ---- the start and the end ----
// seat: what it needs of the drive (its sounds, its hints, you)
function goFishing(seat, face) {
  tackle ||= makeTackle()
  makeFishEl(seat)
  const { walker: p } = seat,
    last = JSON.parse(localStorage.getItem('tinyTownBait') || '[0, 1]')
  fishing = {
    seat,
    p,
    phase: 'ready',
    t: 0, // since this phase began
    face,
    bait: last[0],
    deep: last[1],
    aim: null, // where it will come down
    power: 0,
    e: 0.75, // how far the pole is raised, and how far it is turned to the side (+ left)
    q: 0,
    ve: 0,
    give: new T.Vector3(),
    gv: new T.Vector3(),
    hand: new T.Vector3(),
    dir: new T.Vector3(1, 0, 0),
    tip: new T.Vector3(),
    was: new T.Vector3(),
    end: new T.Vector3(), // the bait, and the float
    fl: { x: 0, z: 0, y: 0, vy: 0, tilt: 1.5, dir: 0, up: 0, sub: 0, vx: 0, vz: 0, wave: 0 },
    visit: null, // a fish at the bait
    next: 9,
    quiet: 0, // until when nothing bites
    waited: 0,
    empty: false, // the bait is gone
    fish: null, // the one on the hook
    tension: 0,
    hot: 0,
    loose: 0,
    held: true, // (Space may still be down)
    kept: 0,
    cast: 0,
    pose: 'bait',
    view: null,
    eye: null,
    rings: [],
    say: '',
    home: null,
  }
  tackle.group.visible = true
  for (const { mesh } of tackle.bodies.values()) mesh.visible = false
  // the bucket: beside your left foot, where there is ground
  const { pail } = tackle
  pail.visible = false
  for (const [u, w] of [[0.008, -0.021], [-0.012, -0.022], [0.006, 0.024], [-0.02, 0.012]]) {
    const x = p.x + cos(face) * u + sin(face) * w,
      z = p.z - sin(face) * u + cos(face) * w
    if (Math.abs(groundY(x, z, p.y) - p.y) > 0.002 || solid(x, z, 1, p.y)) continue
    pail.position.set(x, p.y, z)
    pail.visible = true
    break
  }
  seat.hud.classList.add('fishing')
  fishEl.root.classList.add('show')
  fishEl.root.dataset.phase = seat.hud.dataset.fish = 'ready'
  writeKit()
  hint()
}
function packUp() {
  if (!fishing) return
  const { seat } = fishing
  fishing = null
  tackle.group.visible = false
  seat.hud.classList.remove('fishing')
  delete seat.hud.dataset.fish
  for (const el of [fishEl.root, fishEl.card, fishEl.book, fishEl.bob, fishEl.pull]) el.classList.remove('show')
  fishEl.big.classList.remove('on')
}
function phase(name) {
  const f = fishing
  f.phase = fishEl.root.dataset.phase = f.seat.hud.dataset.fish = name
  f.t = 0
  hint()
}
// what to do now, in a few words
function hint(text) {
  const f = fishing,
    { touch } = f.seat,
    hold = touch ? 'กดปุ่มใหญ่ค้าง' : 'กด Space ค้าง'
  f.say =
    text ??
    {
      ready: f.aim === false ? 'หันไปทางน้ำก่อน' : `${hold}แล้วปล่อย เหวี่ยงเบ็ดไปที่วงเหลือง${touch ? '' : ' · A D เล็ง'}`,
      load: 'ปล่อยเพื่อเหวี่ยง',
      cast: '',
      wait: f.cast < 3 ? `ดูทุ่นไว้ ทุ่นจมหรือวิ่งหนีเมื่อไร ${touch ? 'แตะปุ่มใหญ่' : 'กด Space'} ตวัดทันที` : '',
      fight: f.cast < 6 ? (touch ? 'กดค้างยกคัน ปล่อยเพื่อผ่อน · คันโยกพาปลาไปด้านตรงข้าม' : 'กด Space ค้างยกคัน ปล่อยเพื่อผ่อน · A D พาปลาไปด้านตรงข้าม') : '',
    }[f.phase] ??
    ''
  fishEl.say.textContent = f.say
  fishEl.say.classList.toggle('show', !!f.say)
  fishEl.big.querySelector('span').textContent = { ready: 'เหวี่ยง', load: 'ปล่อย!', wait: 'ตวัด', fight: 'ยกคัน' }[f.phase] || '…'
  fishEl.big.dataset.phase = f.phase
}

// ---- which fish comes by ----
// how much each one likes it here, with this bait, so deep
function takers(f) {
  const { home } = f.home,
    bait = BAITS[f.bait].id,
    // (out from the bank, in steps: some keep close to it)
    out_ = openWater(f.fl.x, f.fl.z, -1),
    list = FISHES.map((s) => [s, s.eats[bait] * s.deep[f.deep] * s.home[home] * (dusk ? s.dusk : 1) * (s.banks ? clamp(1.7 - out_ * 6, 0.35, 1.7) : 1)]),
    all = list.reduce((sum, [, w]) => sum + w, 0)
  for (const j of JUNK) list.push([j, (home === 'canal' ? 0.05 : 0.025) * max(1, all * 0.4) * (f.deep === 2 ? 1.6 : 0.7)])
  return { list, all }
}
function pickOne(list) {
  let n = Math.random() * list.reduce((sum, [, w]) => sum + w, 0)
  return (list.find(([, w]) => (n -= w) < 0) || list[0])[0]
}
// when the next one comes: sooner where there are many that like what you offer
function nextVisit(f, first) {
  const { all } = takers(f),
    keen = clamp(all / 3.2, 0.3, 1.5)
  f.next = time + (first ? 1.4 : 2.4) + -Math.log(1 - Math.random() * 0.94) * ((first && f.kept + f.cast < 2 ? 3.2 : 6.5) / keen)
}
function comeBy(f) {
  const easy = Object.keys(fishBook()).length < 1 && f.cast < 4,
    { list } = takers(f),
    s = pickOne(easy ? list.filter(([q]) => !q.junk && q.pull < 0.6) : list),
    size = Math.random() ** 1.9,
    kg = s.kg[0] * (s.kg[1] / s.kg[0]) ** size
  f.visit = { s, kg, plan: BITES[s.bite](), i: 0, t: 0, a: Math.random() * 2 * PI }
  // a sign of it, now and then
  if (Math.random() < 0.4) ring(f.fl.x + either(0.03), f.fl.z + either(0.03), 0.014, 1.5, 0.3)
}
const strength = (s, kg) => {
  const f = (kg / Math.sqrt(s.kg[0] * s.kg[1])) ** 0.42
  return { pull: clamp(s.pull * f, 0.12, 0.94), swim: s.swim * (0.75 + 0.25 * f), wind: s.wind * (0.6 + 0.4 * f) }
}

// ---- every frame ----
// input: { hold, side (-1 .. 1, + to the right), lower }
function fishFrame(dt, input, pixel) {
  const f = fishing,
    { p, seat, fl } = f
  f.t += dt
  const pressed = input.hold && !f.held,
    let_ = !input.hold && f.held
  f.held = input.hold
  // the feet: as they are drawn
  const foot = angler().o.position,
    pose = f.phase === 'fight' ? 'both' : ['ready', 'load', 'lift', 'land', 'show', 'rig'].includes(f.phase) ? 'bait' : 'one'
  f.pose = pose
  let want = f.e,
    side = 0,
    rate = 7
  if (f.phase === 'ready' || f.phase === 'load') {
    f.face -= input.side * 1.15 * dt
    want = f.phase === 'ready' ? 0.72 : mix(0.95, 1.95, f.power)
  }
  if (f.phase === 'ready') {
    if (pressed && f.aim) {
      f.power = 0
      phase('load')
    }
  } else if (f.phase === 'load') {
    f.power = min(1, f.t / 1.15)
    if (let_ || !input.hold) {
      if (!f.aim) phase('ready')
      else hurl(f)
    }
  } else if (f.phase === 'cast') {
    want = f.t < 0.2 ? 0.42 : 0.5
    rate = f.t < 0.2 ? 17 : 5
    inFlight(f)
  } else if (f.phase === 'wait') {
    want = f.rest
    rate = 4
    side = clamp(-input.side, -1, 1) * 0.5
    watchFloat(f, dt)
    if (pressed && fishing) strikeNow(f)
  } else if (f.phase === 'fight') {
    side = clamp(-input.side, -1, 1) * 0.95
    want = input.lower ? LOWEST : input.hold ? HIGHEST : 0.42
    wrestle(f, dt, want, side)
    want = f.e
    side = f.q
  } else if (f.phase === 'lift') {
    want = 1.15
    rate = 9
    if (f.t > 0.75) phase('ready')
  } else if (f.phase === 'land') {
    want = 1.2
    rate = 4
    landed(f, dt)
  } else if (f.phase === 'show') {
    want = 1.0
    rate = 4
    if (pressed && f.t > 0.4) decide(true)
  } else if (f.phase === 'rig') {
    want = 0.9
    if (f.t > 1.5) phase('ready')
  }
  if (!fishing) return
  if (f.phase !== 'fight') {
    f.e = toward(f.e, want, rate, dt)
    f.q = toward(f.q, side, 5, dt)
  }
  // the hand, and the pole in it
  const [u, y, w] = handAt(pose, true, highOf(f.e)),
    h = angler().o.rotation.y,
    k = MAN
  f.hand.set(foot.x + (cos(h) * u + sin(h) * w) * k, foot.y + y * k, foot.z + (-sin(h) * u + cos(h) * w) * k)
  const a = h + f.q
  f.dir.set(cos(f.e) * cos(a), sin(f.e), -cos(f.e) * sin(a))
  // the tip whips: it is late when the pole moves, swings through, and settles
  const straight = pa.copy(f.hand).addScaledVector(f.dir, POLE),
    moved = pb.copy(straight).sub(f.was)
  if (f.t0 === undefined || moved.length() > 0.12) moved.set(0, 0, 0)
  f.t0 = 1
  f.was.copy(straight)
  const load = f.phase === 'fight' ? f.pullTo : f.phase === 'load' ? pc.set(-cos(h) * 0.4, -1, sin(h) * 0.4).multiplyScalar(0.012 * f.power) : f.tug && f.phase === 'wait' ? f.tug : pc.set(0, 0, 0),
    steps = Math.ceil(dt / 0.004)
  f.give.sub(moved)
  for (let i = 0; i < steps; i++) {
    const q = dt / steps
    f.gv.addScaledVector(f.give, -820 * q).addScaledVector(load, 820 * q)
    f.gv.y -= 1.9 * q
    f.gv.multiplyScalar(Math.exp((f.phase === 'fight' ? -26 : -8.5) * q))
    f.give.addScaledVector(f.gv, q)
  }
  if (f.give.length() > SPRING * 1.25) f.give.setLength(SPRING * 1.25)
  // (only sideways: it does not get longer)
  bow.copy(f.give).addScaledVector(f.dir, -f.give.dot(f.dir))
  f.tip.copy(straight).addScaledVector(f.dir, -(bow.lengthSq() / POLE) * 0.6).add(bow)
  layPole(f.hand, f.dir, bow)
  drawTackle(f, dt, foot, h, pixel)
  // where it will come down
  if (f.phase === 'ready' || f.phase === 'load') aimAhead(f)
  const { mark } = tackle
  mark.visible = (f.phase === 'load' || f.phase === 'ready') && !!f.aim
  if (mark.visible) {
    mark.position.set(f.aim[0], LEVEL + 0.0012, f.aim[1])
    mark.scale.setScalar(f.phase === 'load' ? 1 + 0.12 * sin(time * 9) : 0.8)
  }
  showFloat(f, dt)
}
let angler = () => null // (you, as you are drawn: drive.js)
// how high you stand over the water, and how long the line is for that
const lineFor = (f) => max(0.115, angler().o.position.y - LEVEL + 0.133)
function aimAhead(f) {
  const { x, z } = f.p,
    run = waterAlong(x, z, f.face, 0.4),
    // as far as pole and line reach with this much line under the float
    up = angler().o.position.y - LEVEL + (1.08 + 3.7 * sin(LOWEST)) * MAN,
    spare = lineFor(f) - DEPTHS[f.deep].d * 0.55,
    reach = 0.3 * MAN + POLE * cos(LOWEST) + Math.sqrt(max(0.0004, spare * spare - up * up)) * 0.95,
    was = f.aim
  f.reach = reach
  if (!run || run[0] > reach) f.aim = false
  else {
    const near = max(run[0], 0.05),
      far = max(near, min(run[1], reach)),
      r = mix(near, far, f.phase === 'load' ? f.power : 0.5)
    f.aim = [x + cos(f.face) * r, z - sin(f.face) * r]
  }
  if (!!was !== !!f.aim && f.phase === 'ready') hint()
}

// ---- the cast ----
function hurl(f) {
  const { bait } = tackle
  f.from = bait.position.clone()
  f.to = f.aim
  f.long = 0.42 + 1.15 * hypot(f.to[0] - f.from.x, f.to[1] - f.from.z)
  f.cast++
  f.empty = false
  f.visit = null
  phase('cast')
  f.seat.swish(0.35 + 0.4 * f.power)
}
function inFlight(f) {
  const s = f.t - 0.09
  if (s < f.long) return
  // it lands: a small ring, a few drops, and the float lies flat
  const [x, z] = f.to,
    { fl } = f
  Object.assign(fl, { x, z, y: 0, vy: -0.05, tilt: 1.5, dir: f.face + PI, up: 0, sub: 0, vx: cos(f.face) * 0.012, vz: -sin(f.face) * 0.012 })
  ring(x, z, 0.014, 1.3, 0.55)
  ring(x, z, 0.03, 2.1, 0.4)
  spray(x, z, 0.045, 5)
  f.seat.puff('bandpass', 760, 0.13, 0.09, 0.004)
  f.seat.puff('highpass', 2600, 0.035, 0.16, 0.02)
  f.home = watersAt(x, z)
  shake(f, 1)
  // how the pole is held while you wait: low, with a little line to spare
  f.rest = LOWEST
  const free = lineFor(f) - DEPTHS[f.deep].d * 0.55
  for (let e = LOWEST; e < 1.2; e += 0.03) {
    f.rest = e
    const [u, y] = handAt('one', true, highOf(e)),
      foot = angler().o.position,
      c = u * MAN + POLE * cos(e)
    if (hypot(foot.x + cos(f.face) * c - x, foot.y + y * MAN + POLE * sin(e) - LEVEL, foot.z - sin(f.face) * c - z) > free * 0.93) break
  }
  phase('wait')
  f.waited = 0
  nextVisit(f, true)
}
// a boat going by, a car, somebody running: the water moves, and the fish are wary for a while
function shake(f, hard) {
  f.quiet = max(f.quiet, time + hard * 1.2)
}

// ---- the float ----
function watchFloat(f, dt) {
  const { fl, seat } = f
  f.waited += dt
  f.tug = null
  // it stands up when the lead has sunk
  let sub = 0,
    up = 0,
    lean = 0.05,
    run = 0
  if (f.t > 0.55 && f.t - dt <= 0.55) ring(fl.x, fl.z, 0.01, 1.1, 0.3)
  // boats
  for (const b of boatsNear(fl.x, fl.z, 0.6)) {
    const c = cos(b.h),
      s = sin(b.h),
      dx = fl.x - b.x,
      dz = fl.z - b.z,
      k = b.unit.kind,
      v = hypot(b.v ?? 0, 0) || hypot(b.vx || 0, b.vz || 0)
    if (v < 0.02) continue
    fl.wave = max(fl.wave, clamp(v * 3.2 - hypot(dx, dz) * 1.2, 0, 1))
    if (hypot(dx, dz) < 0.35) shake(f, 2.4)
    if (Math.abs(dx * c - dz * s) < k.long && Math.abs(dx * s + dz * c) < k.wide + 0.004) {
      // over the line: the rig is gone
      f.visit = null
      seat.puff('lowpass', 240, 0.3, 0.14)
      return lost(f, 'เรือเกี่ยวสายไปแล้ว ผูกเบ็ดใหม่')
    }
  }
  fl.wave = max(0, fl.wave - dt * 0.35)
  const v = f.visit
  if (v) {
    v.t += dt
    let step = v.plan[v.i]
    if (v.t > step[1]) {
      v.i++
      v.t = 0
      step = v.plan[v.i]
      if (!step) {
        // it lets go, mostly with the bait
        if (!v.s.junk) f.empty = Math.random() < 0.8
        f.visit = null
        f.waited = 0
        nextVisit(f)
        if (f.empty) f.next = Infinity
      } else if (step[0] === 'tap') {
        fl.vy -= step[3] * 0.32
        ring(fl.x, fl.z, 0.006 + step[3] * 0.01, 0.9, 0.35)
        seat.puff('bandpass', 1050 + Math.random() * 300, 0.02 + step[3] * 0.05, 0.05, 0.003)
      } else if (step[0] === 'sink' || step[0] === 'run') {
        ring(fl.x, fl.z, 0.016, 1.2, 0.5)
        seat.puff('bandpass', 640, 0.1, 0.09, 0.005)
      }
    }
    if (f.visit && step) {
      const [name] = step,
        away = v.a
      if (name === 'shake') fl.vy += sin(time * 47) * 1.1 * dt
      else if (name === 'dip') sub = 0.0042
      else if (name === 'lean') lean = 0.6
      else if (name === 'lift') {
        up = 0.0034
        lean = 1.42 * min(1, v.t / 0.4)
      } else if (name === 'creep') {
        run = 0.007
        lean = 0.35
        sub = 0.0012
      } else if (name === 'slow') {
        run = 0.003
        sub = 0.011 * min(1, v.t / 1.2)
      } else if (name === 'slide') {
        run = 0.022
        sub = 0.0032
        lean = 0.5
      } else if (name === 'sink') {
        sub = 0.017
        run = 0.012
      } else if (name === 'run') {
        sub = 0.015
        run = v.s.swim * 0.62
        lean = 0.5
      }
      if (run) {
        fl.vx = toward(fl.vx, cos(away) * run, 7, dt)
        fl.vz = toward(fl.vz, -sin(away) * run, 7, dt)
        // (it turns before it runs aground)
        if (openWater(fl.x + cos(away) * 0.03, fl.z - sin(away) * 0.03, -1) < 0.01) v.a += 2.6 * dt * (v.i % 2 ? 1 : -1)
      }
      if (lean > 0.1) fl.dir = away
      if (seat.touch === false && v.i !== v.told && (name === 'sink' || name === 'run' || name === 'lift') && f.kept + f.cast < 3) {
        v.told = v.i
        hint('ตวัดเลย! กด Space')
      } else if (seat.touch && v.i !== v.told && (name === 'sink' || name === 'run' || name === 'lift') && f.kept + f.cast < 3) {
        v.told = v.i
        hint('ตวัดเลย! แตะปุ่มใหญ่')
      }
    }
  } else if (time > f.next && time > f.quiet) comeBy(f)
  else if (f.waited > 11 && f.empty) hint('เหยื่ออาจหมดแล้ว ยกขึ้นมาดู')
  else if (f.waited > 24 && !f.empty) hint('ยังเงียบอยู่ ลองเปลี่ยนเหยื่อหรือปรับความลึก')
  // at rest it only follows the water
  if (!run) {
    fl.vx = toward(fl.vx, 0.0006 * sin(time * 0.21), 2.2, dt)
    fl.vz = toward(fl.vz, 0.0006 * cos(time * 0.17), 2.2, dt)
  }
  fl.x += fl.vx * dt
  fl.z += fl.vz * dt
  const standing = to01((f.t - 0.45) / 0.6)
  fl.up = toward(fl.up, up, 6, dt)
  fl.sub = toward(fl.sub, sub, sub > fl.sub ? 7 : 5, dt)
  fl.tilt = toward(fl.tilt, mix(1.5, lean + 0.05 * sin(time * 1.7) + 0.3 * fl.wave * sin(time * 7.3), standing), lean > 0.3 ? 6 : 5, dt)
  const rest = fl.up - fl.sub + (f.empty ? 0.0009 : 0) + 0.0003 * sin(time * 2.3) + 0.0022 * fl.wave * sin(time * 6.1),
    n = Math.ceil(dt / 0.006)
  for (let i = 0; i < n; i++) {
    const q = dt / n
    fl.vy += (-(fl.y - rest) * 780 - fl.vy * 15) * q
    fl.y += fl.vy * q
  }
  fl.y = max(fl.y, -0.03)
  // the line only reaches so far: it drags the float along, or the pole nods to a fish that runs
  const free = lineFor(f) - DEPTHS[f.deep].d * 0.55,
    d = hypot(f.tip.x - fl.x, f.tip.y - LEVEL, f.tip.z - fl.z)
  if (d > free) {
    const r = hypot(f.tip.x - fl.x, f.tip.z - fl.z) || 1,
      k = (d - free) / r
    if (v && run) f.tug = (f.tugs ||= new T.Vector3()).set(fl.x - f.tip.x, LEVEL - 0.02 - f.tip.y, fl.z - f.tip.z).setLength(min(0.014, 0.004 + (d - free) * 2))
    fl.x += (f.tip.x - fl.x) * k
    fl.z += (f.tip.z - fl.z) * k
    f.waited = max(f.waited, 0)
  }
}
// what is on the hook goes, and the hook with it
function lost(f, text) {
  f.fish = null
  f.visit = null
  f.tension = 0
  phase('rig')
  hint(text)
  f.seat.buzz(40)
}

// ---- the strike ----
function strikeNow(f) {
  const { fl, seat, visit: v } = f
  seat.swish(0.6)
  f.gv.y -= 0.9
  const step = v && v.plan[v.i],
    late = step && (step[0] === 'sink' || step[0] === 'run') ? to01((v.t / step[1] - 0.8) / 0.2) : 0,
    chance = step ? step[2] * (1 - 0.6 * late) : 0
  spray(fl.x, fl.z, 0.05, 7)
  ring(fl.x, fl.z, 0.02, 1.4, 0.5)
  if (v && Math.random() < chance) return hooked(f, v)
  f.visit = null
  // out of the water it comes, and back to your hand
  seat.puff('highpass', 2400, 0.05, 0.2, 0.03)
  phase('lift')
  f.from = new T.Vector3(fl.x, LEVEL + fl.y, fl.z)
  hint(!v ? (f.empty ? 'เหยื่อหมดเกลี้ยง! เกี่ยวตัวใหม่แล้ว' : f.waited > 3 ? 'ยังไม่มีปลากิน' : '') : v.i < v.plan.length - 1 && step[2] < 0.5 ? 'เร็วไปนิด ปลายังแค่ตอด' : 'หลุด! เบ็ดไม่ติดปาก')
}
function hooked(f, v) {
  const { fl, seat } = f,
    { s, kg } = v,
    out_ = atan2(-(fl.z - f.p.z), fl.x - f.p.x)
  f.visit = null
  f.fish = { s, kg, ...strength(s, kg), x: fl.x, z: fl.z, y: -0.02, vx: 0, vz: 0, left: 1, go: out_ + either(0.7), burst: 1, turn: 0.7, jump: null, beat: 0, wet: 0, since: 0 }
  f.long = lineFor(f)
  f.pullTo = new T.Vector3()
  f.tension = 0.3
  f.hot = f.loose = 0
  f.e = max(f.e, 0.45)
  phase('fight')
  splash(fl.x, fl.z, clamp(kg * 0.05, 0.03, 0.2), 0.01)
  seat.buzz(s.junk ? 14 : 30)
  seat.puff('bandpass', 300, 0.24, 0.16, 0.01)
}

// ---- the fight: the pole gives, the fish pulls ----
function wrestle(f, dt, want, side) {
  const { fish: q, seat, p } = f,
    { s } = q,
    ph = angler().o.rotation.y,
    n = Math.ceil(dt * 120)
  q.since += dt
  for (let i = 0; i < n && fishing && f.phase === 'fight'; i++) {
    const h = dt / n
    // raising it is work, the harder the more it pulls; and more than the line bears you do not get it up any further
    const speed = want > f.e ? 1.35 * clamp(1.12 - f.tension, -0.5, 0.8) : 1.7
    f.e += speed < 0 ? speed * h : clamp(want - f.e, -speed * h, speed * h)
    // (the same to the side: away from the fish only as far as you can, and beyond that it takes the pole with it)
    const off = wrapped(atan2(-(q.z - p.z), q.x - p.x) - ph - f.q),
      turn = 2.1 * ((side - f.q) * off < 0 ? clamp(1.12 - f.tension, 0, 0.8) : 1) * h
    f.q += clamp(side - f.q, -turn, turn) + Math.sign(off) * max(0, f.tension - 1.05) * 1.6 * h
    // the straight pole's tip, and the stretch from there to its mouth
    const a = ph + f.q,
      [u, y, w] = handAt('both', true, highOf(f.e)),
      foot = angler().o.position,
      tx = foot.x + (cos(ph) * u + sin(ph) * w) * MAN + POLE * cos(f.e) * cos(a),
      tz = foot.z + (-sin(ph) * u + cos(ph) * w) * MAN - POLE * cos(f.e) * sin(a),
      ty = foot.y + y * MAN + POLE * sin(f.e),
      dx = tx - q.x,
      dy = ty - (LEVEL + q.y),
      dz = tz - q.z,
      d = hypot(dx, dy, dz) || 1,
      flat = hypot(dx, dz) || 1,
      stretch = max(0, d - f.long),
      // (pointed straight at the fish the pole is no spring any more)
      ahead = max(0, (-(dx * cos(a) - dz * sin(a)) * cos(f.e) - dy * sin(f.e)) / d),
      stiff = 1 + 0.9 * to01((ahead - 0.86) / 0.12)
    f.tension = toward(f.tension, (stretch / SPRING) * stiff, 30, h)
    f.pullTo.set(-dx / d, -dy / d, -dz / d).multiplyScalar(min(stretch, SPRING * 1.2))
    const T_ = f.tension
    // what it wants: away from you while it is fresh, in bursts, turning now and then
    q.turn -= h
    if (q.turn < 0) {
      const from = atan2(-(q.z - foot.z), q.x - foot.x)
      q.turn = roll(0.6, 2.1)
      q.go = from + either(q.left > 0.4 ? 1.35 : 2.4)
      q.burst = Math.random() < 0.3 + 0.55 * q.left ? roll(0.8, 1.1) : roll(0.25, 0.55)
      if (!q.jump && Math.random() < s.jumps && q.left > 0.25 && q.since > 1) q.jump = { t: 0, long: roll(0.42, 0.6), high: roll(0.018, 0.034), out: false }
    }
    // pulled to one side it comes round, the sooner the more tired it is
    q.go += clamp(wrapped(atan2(-dz, dx) - q.go), -1, 1) * T_ * (1.6 - q.left) * 0.85 * h
    // so does the bank
    const room = openWater(q.x, q.z, -1),
      wall = openWater(q.x + cos(q.go) * 0.03, q.z - sin(q.go) * 0.03, -1)
    if (wall < 0.014) q.go += (sin(q.go * 7 + q.since) > 0 ? 5 : -5) * h
    const effort = q.burst * (0.28 + 0.72 * q.left) * (s.junk ? 0 : 1),
      // (drag: 2.4 a second; at full effort it swims at its best speed, held by a tension of `pull` it stands still)
      c = 2.4,
      top = c * q.swim,
      tow = s.junk ? 0.1 : top / q.pull
    q.vx += (cos(q.go) * top * effort + (dx / flat) * T_ * tow * (flat / d) - q.vx * c) * h
    q.vz += (-sin(q.go) * top * effort + (dz / flat) * T_ * tow * (flat / d) - q.vz * c) * h
    q.x += q.vx * h
    q.z += q.vz * h
    if (room < 0.007) {
      const [nx, nz] = ashoreFrom(q.x, q.z)
      q.x -= nx * (0.007 - room)
      q.z -= nz * (0.007 - room)
    }
    // up and down: the line lifts it, a fresh one bores for the bottom
    const deep = q.jump ? 0 : mix(0.052, 0.006, to01((T_ / q.pull) * 0.62 + 0.5 * (1 - q.left)))
    q.y = toward(q.y, -deep, 3.5, h)
    if (q.jump) {
      const j = q.jump
      j.t += h
      const g = j.t / j.long
      q.y = g < 1 ? j.high * 4 * g * (1 - g) - 0.004 : -0.012
      if (!j.out) {
        j.out = true
        splash(q.x, q.z, clamp(0.05 + q.kg * 0.05, 0.05, 0.24), 0.01)
        hint('ปลากระโดด! ผ่อนเบ็ด')
      }
      // in the air it shakes its head: on a tight line the hook tears out
      if (T_ > 0.72 && Math.random() < 1.6 * h) return escaped(f, 'ปลากระโดดสะบัดหลุด! ตอนกระโดดต้องผ่อนสาย')
      if (g >= 1) {
        splash(q.x, q.z, clamp(0.07 + q.kg * 0.07, 0.07, 0.35), 0.012)
        seat.buzz(25)
        q.jump = null
        hint('')
      }
    }
    // it tires, the faster the more it has to pull against
    q.left = clamp(q.left - (h / q.wind) * (0.25 + 1.25 * min(1.15, T_ / q.pull) * (0.4 + 0.6 * q.burst)) + (T_ < 0.1 ? h * 0.012 : 0), 0, 1)
    // the line, and the hook in its mouth
    f.hot = T_ > 1 ? f.hot + (T_ - 0.95) * 2.2 * h : max(0, f.hot - h * 0.8)
    if (f.hot > 0.5 || T_ > 1.7) return lost(f, 'สายขาด! ดึงแรงไป ต้องผ่อนตอนปลาวิ่ง')
    if (s.soft && T_ > s.soft) {
      f.torn = (f.torn || 0) + h * (T_ - s.soft) * 5
      if (f.torn > 0.5) return escaped(f, 'ก้ามหลุดจากเบ็ด! กุ้งต้องยกเบา ๆ')
    }
    f.loose = T_ < 0.045 && !s.junk ? f.loose + h : 0
    if (f.loose > 1.1 && Math.random() < 0.9 * h * (0.3 + q.left)) return escaped(f, 'ปลาสะบัดเบ็ดหลุด สายหย่อนเกินไป')
    // tired, under the tip of a pole that is up: out of the water with it
    if (q.left < 0.16 && f.e > 1.02 && (flat < 0.075 || room < 0.012) && !q.jump) {
      f.torn = 0
      f.from = new T.Vector3(q.x, LEVEL + q.y, q.z)
      splash(q.x, q.z, clamp(0.05 + q.kg * 0.06, 0.05, 0.3), 0.011)
      seat.puff('highpass', 2200, 0.09, 0.4, 0.08)
      f.pullTo.multiplyScalar(0.6)
      return phase('land')
    }
  }
  if (!fishing || f.phase !== 'fight') return
  const T_ = f.tension
  // what you see of it: rings and swirls where the line goes in
  q.wet -= dt * (0.6 + hypot(q.vx, q.vz) * 26)
  if (q.wet < 0 && q.y < 0) {
    q.wet = 0.55
    const k = hypot(q.vx, q.vz)
    ring(q.x, q.z, 0.01 + k * 0.2, 1.1, 0.42)
    if (k > 0.035) foam(q.x + either(0.004), q.z + either(0.004), 0.005 + q.kg * 0.002, 0.8, 0.55)
    if (k > 0.05 && Math.random() < 0.35 * T_) spray(q.x, q.z, 0.05, 3)
    if (Math.random() < 0.5) seat.puff('bandpass', 560 + Math.random() * 260, 0.05 + k * 0.6, 0.18, 0.05)
  }
  // the line sings, the bamboo creaks
  f.song = (f.song || 0) - dt
  if (f.song < 0 && T_ > 0.5) {
    f.song = 0.09
    seat.puff('bandpass', 1700 + 1900 * T_, 0.008 + 0.05 * (T_ - 0.5), 0.13, 0.03)
    if (Math.random() < 0.18 * T_) seat.puff('bandpass', 210 + Math.random() * 90, 0.16 * T_, 0.07, 0.004)
    if (T_ > 0.9) seat.buzz(12)
  }
  // you turn with it
  const at = atan2(-(q.z - p.z), q.x - p.x)
  f.face += wrapped(at - f.face) * min(1, dt * 1.5)
}
function escaped(f, text) {
  const { fish: q, seat } = f
  splash(q.x, q.z, 0.08, 0.01)
  seat.puff('lowpass', 300, 0.2, 0.12)
  f.fl.x = q.x
  f.fl.z = q.z
  f.from = new T.Vector3(q.x, LEVEL, q.z)
  f.fish = null
  f.tension = f.torn = 0
  f.gv.y += 0.7
  phase('lift')
  hint(text)
}

// ---- on land ----
function landed(f, dt) {
  const { fish: q, seat } = f
  q.beat += dt
  if (Math.random() < dt * 14 && f.t < 0.9) drop(tackleAt(q).x, tackleAt(q).y, tackleAt(q).z, either(0.01), 0, either(0.01), 0.0024)
  if (f.t < 1.25) return
  const { s, kg } = q,
    book = fishBook(),
    was = book[s.id],
    cm = s.junk ? 0 : lengthOf(s, kg)
  book[s.id] = { n: (was?.n || 0) + 1, kg: max(was?.kg || 0, kg) }
  localStorage.setItem('tinyTownFish', JSON.stringify(book))
  const best = was && kg > was.kg && !s.junk
  phase('show')
  if (s.junk) seat.note(330, 0, 0.3, 0.08)
  else [[659, 0], [784, 0.12], [was ? 988 : 1047, 0.24]].forEach(([n, t]) => seat.note(n, t, 0.24, 0.09))
  showCard(s, kg, cm, !was, best, f.home?.name)
}
const tackleAt = (q) => bodyMesh(q.s).mesh.position
// into the bucket with it, or back into the water
function decide(keep) {
  const f = fishing
  if (!f || f.phase !== 'show') return
  fishEl.card.classList.remove('show')
  const { s } = f.fish
  f.away = { keep: keep || s.junk, from: tackleAt(f.fish).clone(), t: 0, s, kg: f.fish.kg }
  f.fish = null
  if (f.away.keep && !s.junk) f.kept++
  writeKit()
  phase('ready')
  f.held = true
}

// ---- how it all looks ----
function drawTackle(f, dt, foot, h, pixel) {
  const { bob, bait, line, pail } = tackle,
    { fl } = f,
    eye = chase.position,
    put = (u, y, w, out_) => out_.set(foot.x + (cos(h) * u + sin(h) * w) * MAN, foot.y + y * MAN, foot.z + (-sin(h) * u + cos(h) * w) * MAN),
    left = handAt(f.pose, false, highOf(f.e)),
    lh = put(left[0] + 0.03, left[1] - 0.05, left[2], (f.lh ||= new T.Vector3())),
    end = f.end
  bait.material.color.set(BAITS[f.bait].ink)
  bait.visible = bob.visible = line.visible = true
  bob.rotation.set(0, 0, 0)
  const hang = (at, share = 0.72) => {
    // the float on the line, on the way from the bait to the tip
    pc.copy(f.tip).sub(at).normalize()
    bob.position.copy(at).addScaledVector(pc, min(DEPTHS[f.deep].d * share, at.distanceTo(f.tip) * 0.8))
    bob.quaternion.setFromUnitVectors(UPWARD, pc)
  }
  let spare = 0.002,
    trail = 0
  const free = lineFor(f)
  if (f.phase === 'cast') {
    const g = clamp((f.t - 0.09) / f.long, 0, 1)
    end.lerpVectors(f.from, pa.set(f.to[0], LEVEL, f.to[1]), g ** 0.92)
    end.y += 4 * g * (1 - g) * (0.028 + 0.05 * f.power)
    bait.position.copy(end)
    hang(end)
    trail = 0.03 * sin(PI * min(1, g * 1.15)) * (g < 0.87 ? 1 : 0)
    spare = 0.02 * g
    layLine(f.tip, end, spare, eye, pixel, trail)
  } else if (f.phase === 'wait') {
    end.set(fl.x, LEVEL + fl.y, fl.z)
    bob.position.copy(end)
    bob.quaternion.setFromAxisAngle(pc.set(-sin(fl.dir), 0, -cos(fl.dir)).normalize(), fl.tilt)
    bait.visible = false
    // (it is tied at its foot: when that is under, so is the line)
    pa.set(fl.x, LEVEL + max(-0.0004, fl.y), fl.z)
    layLine(f.tip, pa, max(0.0002, free - DEPTHS[f.deep].d * 0.55 - f.tip.distanceTo(pa)), eye, pixel)
  } else if (f.phase === 'fight') {
    const q = f.fish,
      { mesh } = bodyMesh(q.s),
      mouth = end.set(q.x, LEVEL + q.y, q.z),
      // (a tight line is straight)
      loose = max(0, f.long - f.tip.distanceTo(mouth)) * to01(1 - f.tension * 7)
    // the line to its mouth; of what is under water you see nothing
    if (q.y < 0) {
      const g = to01((f.tip.y - LEVEL) / max(0.001, f.tip.y - mouth.y))
      pb.lerpVectors(f.tip, mouth, g)
      layLine(f.tip, pa.copy(pb), loose, eye, pixel)
      if (Math.random() < 12 * dt && f.tension > 0.3) ring(pa.x, pa.z, 0.004, 0.5, 0.3)
    } else layLine(f.tip, mouth, loose, eye, pixel)
    hang(mouth, 0.8)
    bait.visible = false
    // near the surface its back shows
    mesh.visible = q.y > -0.03
    if (mesh.visible) {
      q.beat += (18 + hypot(q.vx, q.vz) * 300) * dt
      const v = hypot(q.vx, q.vz) > 0.004 ? atan2(-q.vz, q.vx) : q.go,
        air = q.jump ? 1 : 0
      lieAt(q, mouth, -cos(v), air ? cos((PI * q.jump.t) / q.jump.long) * -0.9 : -0.12, sin(v), 0.9, q.beat * (air ? 2.4 : 1), air ? 0.9 : 0)
    }
  } else if (f.phase === 'land' || f.phase === 'show') {
    // out of the water, and in to your left hand: you hold the line a hand's breadth above it
    const q = f.fish,
      g = smoothstep(clamp(f.t / 1.05, 0, 1)),
      to = put(0.42, q.s.junk ? 1.28 : 1.18 + min(0.32, (lengthOf(q.s, q.kg) / 100) * 0.42), -0.16, pd)
    if (f.phase === 'land') {
      end.lerpVectors(f.from, to, g)
      end.y += 0.022 * sin(PI * g)
      end.y = max(end.y, LEVEL + 0.02 * g)
    } else end.copy(to)
    const calm = f.phase === 'land' ? 1 : 0.18 + 0.82 * Math.exp(-0.9 * f.t) + (sin(time * 1.1) > 0.82 ? 0.5 : 0),
      swing_ = f.phase === 'land' ? 0.35 * sin(f.t * 5) * (1 - g * 0.6) : 0.1 * Math.exp(-0.8 * f.t) * sin(f.t * 5)
    q.beat += (9.7 + 16.2 * calm) * dt
    lieAt(q, end, swing_ * cos(h), -1, -swing_ * sin(h), q.s.junk ? 0 : 0.9 * calm, q.beat * 1.6, 0, h)
    if (f.phase === 'show') {
      // the line from the tip to the hand, and from there to the mouth
      layLine(f.tip, end, 0.012, eye, pixel)
    } else layLine(f.tip, end, 0.001, eye, pixel)
    hang(end, 0.3)
    bait.visible = false
  } else {
    // ready, swinging back, tying a new one on: the bait is in your left hand
    const back = f.phase === 'lift' ? smoothstep(clamp(f.t / 0.62, 0, 1)) : 1
    if (back < 1) {
      end.lerpVectors(f.from, lh, back)
      end.y += 0.05 * sin(PI * back)
    } else end.copy(lh)
    bait.position.copy(end)
    bait.visible = f.phase !== 'rig'
    bob.visible = f.phase !== 'rig'
    hang(end, 0.14)
    layLine(f.tip, end, back < 1 ? 0.004 : clamp(free - f.tip.distanceTo(end), 0.003, 0.035), eye, pixel)
    line.visible = f.phase !== 'rig' || f.t > 0.8
  }
  // the one you let go, or put into the bucket
  const { full } = f
  if (full && (full.s === f.fish?.s || full.s === f.away?.s)) f.full = null
  for (const [id, { mesh }] of tackle.bodies) if (id !== f.fish?.s.id && id !== f.away?.s.id && id !== f.full?.s.id) mesh.visible = false
  // (its tail sticks out of the bucket, and beats now and then)
  if (f.full) lieAt(full, pb.copy(pail.position).setY(pail.position.y + 0.001), 0.16, 1, 0.1, 0.25 + 0.7 * to01(sin(time * 0.9) * 3 - 2), time * 21, 0, 0.6)
  if (f.away) {
    const w = f.away,
      long = w.keep ? 0.5 : 0.62
    w.t += dt
    const g = min(1, w.t / long),
      to = w.keep ? (pail.visible ? pa.copy(pail.position).setY(pail.position.y + 0.012) : pa.copy(foot)) : pa.set(foot.x + cos(h) * 0.1, LEVEL, foot.z - sin(h) * 0.1)
    pb.lerpVectors(w.from, to, g)
    pb.y += 0.03 * sin(PI * g)
    lieAt(w, pb, w.keep ? 0 : cos(h) * -0.8, w.keep ? 1 : 0.8 - 1.6 * (1 - g), w.keep ? 0 : sin(h) * 0.8, 0.8, w.t * 26, 0, h)
    if (g === 1) {
      if (!w.keep) {
        splash(pb.x, pb.z, clamp(0.06 + w.kg * 0.06, 0.06, 0.3), 0.012)
        f.seat.tip('ปล่อยกลับลงน้ำแล้ว ว่ายไปไกลเลย', 1800)
      } else {
        f.seat.puff('lowpass', 420, 0.2, 0.09)
        if (pail.visible && !w.s.junk) f.full = { s: w.s, kg: w.kg }
      }
      f.away = null
    }
  }
}
// a fish at its mouth `at` (not one of pa, pc, pd), its body lying along (ax, ay, az)
function lieAt(q, at, ax, ay, az, bend, t, roll_ = 0, h = 0) {
  const { s, kg } = q,
    b = bodyMesh(s),
    { mesh } = b,
    long = s.junk ? 0.0088 : (lengthOf(s, kg) / 100 / (1 + (s.tail?.[1] || 0))) * MAN * 1.42
  pc.set(ax, ay, az).normalize()
  // its back: up, or (hanging) away from you
  pa.set(sin(h), 0, cos(h))
  if (Math.abs(pc.y) < 0.95) pa.crossVectors(pc, UPWARD)
  pa.addScaledVector(pc, -pa.dot(pc)).normalize()
  pd.crossVectors(pa, pc).normalize()
  if (Math.abs(pc.y) < 0.95 && pd.y < 0) {
    pd.negate()
    pa.negate()
  }
  const m = mesh.matrix.makeBasis(pc, pd, pa)
  mesh.quaternion.setFromRotationMatrix(m)
  if (roll_) mesh.rotateX(sin(t * 0.6) * roll_)
  mesh.position.copy(at)
  mesh.scale.setScalar(long)
  mesh.visible = true
  if (!s.junk) wag(b, bend, t, s.eel)
}

// ---- the picture: over the shoulder, on the float; round to the front when there is something to show ----
// returns { x, y, z, ax, ay, az, fov }, or null
function fishView(dt, yaw, pitch, wide) {
  const f = fishing,
    { x, y, z } = angler().o.position,
    slim = clamp(wide / 1.6, 0.42, 1),
    want = {
      ready: { back: 0.105, side: 0.03, up: 0.07, turn: 0, to: 0.62, fov: 46 },
      load: { back: 0.115, side: 0.034, up: 0.074, turn: 0, to: 0.6, fov: 47 },
      cast: { back: 0.105, side: 0.034, up: 0.068, turn: 0, to: 0.7, fov: 43 },
      wait: { back: 0.118, side: 0.042, up: 0.084, turn: 0, to: 1, fov: 40 },
      fight: { back: 0.152, side: 0.052, up: 0.09, turn: 0.06, to: 1, fov: 50 },
      land: { back: 0.1, side: 0.02, up: 0.055, turn: -0.95, to: 0.35, fov: 46 },
      show: { back: 0.074, side: 0, up: 0.04, turn: -2.25, to: 0.3, fov: 42 },
    }[f.phase] || { back: 0.105, side: 0.03, up: 0.07, turn: 0, to: 0.5, fov: 46 },
    tx = f.phase === 'fight' ? f.fish.x : f.phase === 'wait' ? f.fl.x : f.phase === 'land' || f.phase === 'show' ? f.end.x : f.phase === 'cast' ? f.to[0] : f.aim ? f.aim[0] : x + cos(yaw) * 0.18,
    tz = f.phase === 'fight' ? f.fish.z : f.phase === 'wait' ? f.fl.z : f.phase === 'land' || f.phase === 'show' ? f.end.z : f.phase === 'cast' ? f.to[1] : f.aim ? f.aim[1] : z - sin(yaw) * 0.18,
    // (waiting you see the pole's tip as well as the float)
    ty = f.phase === 'land' || f.phase === 'show' ? f.end.y - 0.006 : f.phase === 'wait' || f.phase === 'fight' ? LEVEL + 0.42 * (f.tip.y - LEVEL) : LEVEL
  const v = (f.view ||= { ...want, x: tx, y: ty, z: tz })
  for (const k in want) v[k] = toward(v[k], want[k], k === 'fov' ? 2.6 : 3.4, dt)
  const quick = f.phase === 'fight' ? 2.6 : 5
  v.x = toward(v.x, tx, quick, dt)
  v.y = toward(v.y, ty, quick, dt)
  v.z = toward(v.z, tz, quick, dt)
  const a = yaw + v.turn,
    side = v.side * slim * (1 - 0.5 * to01(v.turn / 2)),
    back = v.back * mix(1.16, 1, slim),
    up = v.up + sin(pitch) * back
  let ex = x - cos(a) * back + sin(a) * side,
    ez = z + sin(a) * back + cos(a) * side
  // not through a wall behind you
  for (let r = 0.25; r <= 1; r += 0.15) {
    const qx = mix(x, ex, r),
      qz = mix(z, ez, r),
      b = buildingAt(qx, qz)
    if (b && !b.post && y + up < b.top) {
      ex = mix(x, ex, max(0.3, r - 0.15))
      ez = mix(z, ez, max(0.3, r - 0.15))
      break
    }
  }
  const floor = (openWater(ex, ez) > 0 ? LEVEL : groundY(ex, ez, y)) + 0.012
  return { x: ex, y: max(floor, y + up), z: ez, ax: mix(x, v.x, v.to), ay: mix(y + 0.042, v.y, v.to), az: mix(z, v.z, v.to), fov: v.fov + (1 - slim) * 15 }
}

// ---- on the screen: the float seen close up, how tight the line is, the bait, what you caught, and the book ----
function makeFishEl(seat) {
  if (fishEl) return
  const root = document.createElement('div')
  root.id = 'fishing'
  root.innerHTML = `<div class="bob"><canvas width="360" height="360"></canvas></div>
    <div class="say" role="status"></div>
    <div class="pull"><div class="bar"><i></i><b></b></div><div class="words"><span>หย่อน</span><span>พอดี</span><span>ตึง</span></div><div class="wind"><span>แรงปลา</span><i><b></b></i></div></div>
    <div class="kit"><button data-f="bait"><small>เหยื่อ${seat.touch ? '' : ' (B)'}</small><b></b></button><button data-f="deep"><small>ตั้งทุ่น${seat.touch ? '' : ' (X)'}</small><b></b></button><button data-f="book"><small>สมุดปลา${seat.touch ? '' : ' (J)'}</small><b></b></button><button data-f="stop"><small>${seat.touch ? 'พอแล้ว' : 'พอแล้ว (G)'}</small><b>เก็บเบ็ด</b></button></div>
    <button class="big"><span>เหวี่ยง</span></button>
    <div class="card"><canvas width="640" height="300"></canvas><em></em><h2></h2><p class="size"></p><p class="note"></p><div class="go"><button data-f="keep"></button><button data-f="free"></button></div></div>
    <div class="book"><header><h2>สมุดปลา</h2><button data-f="shut" aria-label="ปิด">✕</button></header><div class="list"></div></div>`
  seat.hud.append(root)
  const q = (s) => root.querySelector(s)
  fishEl = { root, bob: q('.bob'), ctx: q('.bob canvas').getContext('2d'), say: q('.say'), pull: q('.pull'), needle: q('.bar b'), wind: q('.wind b'), kit: q('.kit'), big: q('.big'), card: q('.card'), book: q('.book'), seat }
  root.onclick = (e) => {
    const does = e.target.closest?.('[data-f]')?.dataset.f
    if (does === 'bait') changeBait()
    else if (does === 'deep') changeDepth()
    else if (does === 'book') openBook()
    else if (does === 'shut') fishEl.book.classList.remove('show')
    else if (does === 'stop') packUp()
    else if (does === 'keep') decide(true)
    else if (does === 'free') decide(false)
  }
  const { big } = fishEl
  big.onpointerdown = (e) => {
    big.setPointerCapture(e.pointerId)
    big.classList.add('on')
    seat.press(true)
  }
  big.onpointerup = big.onpointercancel = big.onlostpointercapture = () => {
    big.classList.remove('on')
    seat.press(false)
  }
}
const dry = () => fishing && ['ready', 'load', 'rig', 'lift'].includes(fishing.phase)
function changeBait() {
  if (!fishing) return
  if (!dry()) return fishing.seat.tip('ยกเบ็ดขึ้นมาก่อน แล้วค่อยเปลี่ยนเหยื่อ', 1600)
  fishing.bait = (fishing.bait + 1) % BAITS.length
  keepKit()
}
function changeDepth() {
  if (!fishing) return
  if (!dry()) return fishing.seat.tip('ยกเบ็ดขึ้นมาก่อน แล้วค่อยเลื่อนทุ่น', 1600)
  fishing.deep = (fishing.deep + 1) % DEPTHS.length
  keepKit()
}
function keepKit() {
  localStorage.setItem('tinyTownBait', JSON.stringify([fishing.bait, fishing.deep]))
  writeKit()
}
function writeKit() {
  const [bait, deep, book] = fishEl.kit.querySelectorAll('b'),
    have = Object.keys(fishBook()).filter((id) => FISHES.some((s) => s.id === id)).length
  bait.textContent = BAITS[fishing.bait].name
  deep.textContent = DEPTHS[fishing.deep].name
  book.textContent = `${have}/${FISHES.length} ชนิด`
}
function showCard(s, kg, cm, fresh, best, where) {
  const { card } = fishEl,
    cv = card.querySelector('canvas'),
    g = cv.getContext('2d')
  g.clearRect(0, 0, cv.width, cv.height)
  g.drawImage(fishPicture(s), 0, 0)
  card.querySelector('em').textContent = s.junk ? 'ไม่ใช่ปลา!' : fresh ? 'ชนิดใหม่ในสมุด!' : best ? 'ตัวใหญ่ที่สุดของคุณ!' : ''
  card.querySelector('h2').textContent = s.name
  card.querySelector('.size').textContent = s.junk ? '' : `หนัก ${weightOf(kg)} · ยาว ${Math.round(cm)} ซม.${where ? ` · ${where}` : ''}`
  card.querySelector('.note').textContent = s.note
  const [keep, free] = card.querySelectorAll('.go button')
  keep.textContent = s.junk ? 'เก็บไปทิ้ง' : `ใส่ถัง${fishEl.seat.touch ? '' : ' (Space)'}`
  free.textContent = `ปล่อยคืนน้ำ${fishEl.seat.touch ? '' : ' (X)'}`
  free.hidden = !!s.junk
  card.classList.add('show')
  hint('')
}
function openBook() {
  if (!fishing) return
  if (fishEl.book.classList.contains('show')) return void fishEl.book.classList.remove('show')
  const book = fishBook(),
    list = fishEl.book.querySelector('.list')
  list.replaceChildren(
    ...FISHES.map((s) => {
      const got = book[s.id],
        box = document.createElement('div'),
        cv = document.createElement('canvas')
      cv.width = 320
      cv.height = 150
      const g = cv.getContext('2d')
      g.drawImage(fishPicture(s), 0, 0, 320, 150)
      if (!got) {
        // (only its shadow, until you have had one)
        g.globalCompositeOperation = 'source-in'
        g.fillStyle = '#0b100eb8'
        g.fillRect(0, 0, 320, 150)
      }
      box.className = got ? 'got' : ''
      const name = document.createElement('b'),
        text = document.createElement('small')
      name.textContent = got ? s.name : '???'
      text.textContent = got ? `${got.n} ตัว · หนักสุด ${weightOf(got.kg)}` : `ชอบ${BAITS[BAITS.reduce((m, b, i) => (s.eats[b.id] > s.eats[BAITS[m].id] ? i : m), 0)].name} · ${DEPTHS[s.deep.indexOf(max(...s.deep))].name}${s.dusk > 1.4 ? ' · ยามเย็น' : ''}`
      box.append(cv, name, text)
      return box
    }),
  )
  fishEl.book.classList.add('show')
}
// a key: true if it was for the fishing
function fishKey(code) {
  if (!fishing) return false
  if (code === 'Escape') fishEl.book.classList.contains('show') ? openBook() : fishing.phase === 'show' ? decide(true) : packUp()
  else if (code === 'KeyG' || code === 'KeyF') packUp()
  else if (code === 'KeyB') changeBait()
  else if (code === 'KeyJ') openBook()
  else if (code === 'KeyX') fishing.phase === 'show' ? decide(false) : changeDepth()
  else if (code === 'Enter' && fishing.phase === 'show') decide(true)
  else return false
  return true
}
// the float in its glass: drawn flat, large enough to see it tremble; and the pull on the line
function showFloat(f, dt) {
  const { bob, ctx: g, pull, needle, wind } = fishEl,
    on = f.phase === 'wait',
    fight = f.phase === 'fight'
  if (f.seen !== on) bob.classList.toggle('show', (f.seen = on))
  if (f.felt !== fight) pull.classList.toggle('show', (f.felt = fight))
  if (fight) {
    const T_ = clamp(f.tension, 0, 1.2)
    needle.style.transform = `translateX(${((T_ / 1.2) * 100).toFixed(1)}cqw)`
    if (f.red !== T_ > 0.88) pull.classList.toggle('red', (f.red = T_ > 0.88))
    const left = Math.round(f.fish.left * 50) / 50
    if (f.left !== left) wind.style.transform = `scaleX(${(f.left = left)})`
  }
  if (!on) return
  const S = 360,
    { fl } = f,
    k = 15200, // dots to a unit
    cx = S / 2,
    wy = S * 0.54
  // the water: light far off, dark close by, with slow ripples
  const deep = g.createLinearGradient(0, 0, 0, S)
  deep.addColorStop(0, dusk ? '#3c3a4c' : '#a9b9a4')
  deep.addColorStop(0.42, dusk ? '#23262e' : '#6d8064')
  deep.addColorStop(1, dusk ? '#11150f' : '#2f3f2a')
  g.fillStyle = deep
  g.fillRect(0, 0, S, S)
  g.lineWidth = 2.4
  for (let i = 0; i < 13; i++) {
    const y = 14 + i * i * 2.15,
      a = 0.05 + 0.012 * i
    g.strokeStyle = i % 2 ? `rgba(255,255,255,${dusk ? a * 0.5 : a * 1.25})` : `rgba(8,20,8,${a})`
    g.beginPath()
    for (let x = 0; x <= S; x += 12) g[x ? 'lineTo' : 'moveTo'](x, y + (1.6 + i * 0.34) * sin(x * (0.055 - i * 0.0021) + time * (1.1 + i * 0.05) + i * 2.1) + fl.wave * 5 * sin(x * 0.02 + time * 5 + i))
    g.stroke()
  }
  // rings that run out from it
  const speed = Math.abs(fl.vy) + hypot(fl.vx, fl.vz) * 0.6
  f.lap = (f.lap || 0) - dt
  if ((speed > 0.016 && f.lap < 0) || f.lap < -2.6) {
    f.lap = 0.2
    f.rings.push({ t: 0, a: clamp(0.16 + speed * 9, 0.16, 0.75) })
  }
  f.rings = f.rings.filter((r) => (r.t += dt) < 1.5)
  for (const r of f.rings) {
    const w = 16 + r.t * 120
    g.strokeStyle = `rgba(255,255,255,${r.a * (1 - r.t / 1.5)})`
    g.lineWidth = 3
    g.beginPath()
    g.ellipse(cx, wy, w, w * 0.34, 0, 0, 7)
    g.stroke()
  }
  // the line comes in from the pole
  g.strokeStyle = 'rgba(245,250,246,0.6)'
  g.lineWidth = 1.6
  const under = fl.y < -0.0052
  g.beginPath()
  g.moveTo(cx - 84, -4)
  g.quadraticCurveTo(cx - 46, wy * 0.72, cx, wy - (under ? 0 : 2))
  g.stroke()
  // the float: turned as it lies, the part under the water dim
  const lean = clamp(fl.tilt, -1.5, 1.5) * (cos(fl.dir - f.p.h + PI / 2) >= 0 ? 1 : -1),
    shape = () => {
      g.save()
      g.translate(cx, wy - fl.y * k)
      g.rotate(lean)
      const r = 0.0021 * k,
        body = (c, from, to) => {
          g.fillStyle = c
          g.beginPath()
          g.rect(-r * 1.4, from, r * 2.8, to - from)
          g.save()
          g.clip()
          g.beginPath()
          g.ellipse(0, r * 0.35, r, r * 1.5, 0, 0, 7)
          g.fill()
          g.restore()
        }
      g.fillStyle = '#8a6a3a'
      g.fillRect(-2.6, r * 1.6, 5.2, 0.0024 * k)
      body('#f4f1e6', r * 0.1, r * 2)
      body('#da2f1b', -r * 1.3, r * 0.12)
      g.fillStyle = '#f7f4ea'
      g.fillRect(-3.4, -0.0039 * k, 6.8, 0.0024 * k)
      g.fillStyle = '#ffae15'
      g.beginPath()
      g.roundRect(-5.4, -0.0058 * k, 10.8, 0.0021 * k, 5)
      g.fill()
      g.fillStyle = 'rgba(255,255,255,0.45)'
      g.beginPath()
      g.ellipse(-r * 0.42, -r * 0.35, r * 0.16, r * 0.62, 0.1, 0, 7)
      g.fill()
      g.restore()
    }
  // under water
  g.save()
  g.beginPath()
  g.rect(0, wy, S, S - wy)
  g.clip()
  g.globalAlpha = 0.3 * clamp(1 + (fl.y + 0.004) * 90, 0, 1)
  shape()
  g.restore()
  g.save()
  g.beginPath()
  g.rect(0, 0, S, wy)
  g.clip()
  shape()
  g.restore()
  // where it stands in the water: a bright rim
  if (!under) {
    g.strokeStyle = 'rgba(255,255,255,0.5)'
    g.lineWidth = 2.4
    g.beginPath()
    g.ellipse(cx, wy, 0.0021 * k * (Math.abs(fl.tilt) > 0.9 ? 2.1 : 1.12), 0.0021 * k * 0.36, 0, 0, 7)
    g.stroke()
  }
}
