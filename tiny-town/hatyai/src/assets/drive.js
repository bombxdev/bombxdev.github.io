// ---- drive mode, game style: your own car (and you, on foot), chase camera, radar, engine sound ----
// Car: W/↑ throttle, S/↓ brake then reverse, A D or ←/→ steer, Space handbrake (slides the tail), F get out.
// On foot: W A S D walk where the camera looks, Shift runs, F gets back in when you are by the car.
// Camera: drag to look around (it swings back behind you), wheel or V for the distance, C looks back.
// 1 unit = MPU metres (about 42 m): speeds are in units per second, 1 u/s = 150 km/h
// sky while driving: a gradient dome with drifting clouds, a sun by day and a glow and stars at dusk. It is drawn
// last, at the far end of the depth range, so only the part you really see is painted
const skyDome = new T.Mesh(
  new T.SphereGeometry(20, 32, 16),
  new T.ShaderMaterial({
    side: T.BackSide,
    depthWrite: false,
    fog: false,
    // the roads are marked in the stencil and leave no depth (pack.js): keep off them
    stencilWrite: true,
    stencilRef: 1,
    stencilFunc: T.NotEqualStencilFunc,
    uniforms: {
      uGrain: { value: grain },
      uTop: { value: new T.Color() },
      uHorizon: { value: new T.Color() },
      uGlow: { value: new T.Color() },
      uSun: { value: sun.position.clone().normalize() },
      uDisc: { value: 1 },
      uNight: { value: 0 },
      uTime: { value: 0 },
    },
    vertexShader: `varying vec3 vDir;
      void main() { vDir = position; gl_Position = (projectionMatrix * modelViewMatrix * vec4(position, 1.0)).xyww; }`,
    fragmentShader: `uniform sampler2D uGrain; uniform vec3 uTop, uHorizon, uGlow, uSun; uniform float uDisc, uNight, uTime;
      varying vec3 vDir;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float fbm(vec2 p) {
        p /= 64.0;
        return 0.5 * texture2D(uGrain, p).r + 0.25 * texture2D(uGrain, p * 2.03 + 0.27).g
          + 0.125 * texture2D(uGrain, p * 4.12 + 0.31).b + 0.0935 * texture2D(uGrain, p * 8.37 + 0.53).a;
      }
      void main() {
        vec3 d = normalize(vDir);
        float h = clamp(d.y, 0.0, 1.0);
        vec3 col = mix(uHorizon, uTop, pow(h, 0.5));
        float sd = max(dot(d, uSun), 0.0);
        vec2 hz = normalize(d.xz + 1e-5), sz = normalize(uSun.xz + 1e-5);
        float az = max(dot(hz, sz), 0.0);
        col += uGlow * pow(az, 3.0) * pow(1.0 - h, 6.0) * uNight * 0.9;
        col += uGlow * (pow(sd, 900.0) * 3.0 + pow(sd, 18.0) * 0.22) * uDisc;
        if (d.y > 0.0) {
          vec2 uv = d.xz / (d.y + 0.12) * 1.6 + vec2(uTime * 0.012, uTime * 0.004);
          float c = smoothstep(0.52, 0.82, fbm(uv)) * smoothstep(0.0, 0.18, d.y);
          vec3 cc = mix(vec3(1.0, 0.99, 0.97), uHorizon, 0.3);
          cc = mix(cc, uHorizon * 0.6 + uGlow * 0.3 * az * az, uNight);
          col = mix(col, cc, c * 0.9);
          if (uNight > 0.0) {
            float star = step(0.9985, hash(floor(d.xz / (d.y + 0.3) * 160.0)));
            col += vec3(star) * uNight * (1.0 - c) * smoothstep(0.1, 0.4, d.y) * 0.8;
          }
        }
        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
      }`,
  }),
)
skyDome.renderOrder = 5
skyDome.frustumCulled = false
skyDome.visible = false
scene.add(skyDome)
// headlights: one spot light, only there at dusk (every light in the scene costs time in every pixel)
const headLamp = new T.SpotLight(0xfff0d0, 0, 3.2, 0.5, 0.55, 1)
headLamp.visible = false
scene.add(headLamp, headLamp.target)
{
  const keys = new Set()
  const KEYMAP = {
    KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right',
    Space: 'hand', ShiftLeft: 'run', ShiftRight: 'run', KeyC: 'back', KeyH: 'horn',
  }
  // ---- the world as obstacles: building outlines (and their roof height) in a coarse grid, bridge piers and
  // ramps, canals, the board edge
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
  function buildingAt(x, z) {
    const list = cellsB.get(cellKey(Math.floor(x / GRID), Math.floor(z / GRID)))
    if (!list) return
    for (const fp of list) {
      if (x < fp.x0 || x > fp.x1 || z < fp.z0 || z > fp.z1) continue
      const { pts } = fp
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
    if (!list) return false
    for (const p of list) {
      const dx = x - p.x,
        dz = z - p.z,
        u = clamp(dx * p.c - dz * p.s, 0, p.l),
        e = p.hw + 0.01
      if ((dx - p.c * u) ** 2 + (dz + p.s * u) ** 2 < e * e && !overhead(p, u)) return true
    }
    return false
  }
  // the deck of a bridge under your wheels (or feet), if they are at height y: you are on it, or just rolling on
  // to it where the ramp begins. Lower down you are beside or below it
  const STEP_UP = 0.012
  function deckUnder(x, z, y) {
    const d = deckAt(x, z)
    return d && y > d.y - STEP_UP ? d : null
  }
  const wet = (x, z) => near(x, z, water, -0.02) && !onRoad(x, z)
  const outside = (x, z) => Math.abs(x) > W / 2 - 0.1 || Math.abs(z) > D / 2 - 0.1
  // something that stops you at a point. y: the height you are at, up: you are on a bridge (its parapets hold you in)
  function solid(x, z, canals = true, y = 0, up = false) {
    if (outside(x, z)) return true
    const d = deckAt(x, z)
    if (d) {
      if (y > d.y - STEP_UP) return false
      if (d.up < CLEAR) return true // the side wall of the ramp
    } else if (up) return true
    return !!buildingAt(x, z) || (canals && wet(x, z))
  }
  // which way is out: the average direction to the free points around a blocked one
  function normalAt(x, z, y, up) {
    let nx = 0,
      nz = 0
    for (let k = 0; k < 12; k++) {
      const a = (k * PI) / 6,
        c = cos(a),
        s = sin(a)
      if (solid(x + c * 0.03, z + s * 0.03, true, y, up)) {
        nx -= c
        nz -= s
      }
    }
    const l = hypot(nx, nz)
    return l > 0.01 ? [nx / l, nz / l] : null
  }
  // the surface under a point for something at height y: the bridge, the road, or the terrain (the flat board is at 0)
  const floorAt = (x, z, road = onRoad(x, z)) => (road ? roadY(x, z) + 0.15 * LV : max(0, meshAt(x, z)))
  const groundY = (x, z, y = 0, road) => deckUnder(x, z, y)?.y ?? floorAt(x, z, road)

  // several shapes in one mesh (one draw call instead of one each): [geometry, x, y, z, width, height, depth, colour]
  const ink = new T.Color()
  function fuse(list) {
    const pos = [],
      nor = [],
      col = []
    for (const [geo, x, y, z, w = 1, h = 1, d = 1, color = 0xffffff] of list) {
      const g = (geo.index ? geo.toNonIndexed() : geo.clone()).scale(w, h, d).translate(x, y, z)
      pos.push(...g.attributes.position.array)
      nor.push(...g.attributes.normal.array)
      ink.set(color)
      for (let i = 0; i < g.attributes.position.count; i++) col.push(ink.r, ink.g, ink.b)
    }
    const out = new T.BufferGeometry()
    out.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
    out.setAttribute('normal', new T.Float32BufferAttribute(nor, 3))
    out.setAttribute('color', new T.Float32BufferAttribute(col, 3))
    return out
  }
  const fused = (parent, list, mat, shadow = true) => {
    const m = new T.Mesh(fuse(list), mat)
    m.castShadow = shadow
    m.receiveShadow = true
    m.renderOrder = -1
    parent.add(m)
    return m
  }
  // ---- your car: a proper model with turning wheels, brake, reverse and head lights ----
  const ride = (() => {
    const root = new T.Group(),
      body = new T.Group()
    root.add(body)
    const DARK = 0x1c1d21,
      CHROME = 0x9aa1a8,
      paintM = new T.MeshPhongMaterial({ color: 0xd42a20, shininess: 90, specular: 0x666666 }),
      glassM = new T.MeshPhongMaterial({ color: 0x172531, shininess: 140, specular: 0x9aaabb }),
      trimM = new T.MeshLambertMaterial({ vertexColors: true }),
      wheelM = new T.MeshPhongMaterial({ vertexColors: true, shininess: 60, specular: 0x444444 }),
      headM = new T.MeshBasicMaterial({ color: 0xfff6dc }),
      tailM = new T.MeshBasicMaterial({ color: 0x4a0b0b }),
      revM = new T.MeshBasicMaterial({ color: 0x777777 })
    // body: a side profile (sloped bonnet and boot) pushed out across the width, edges rounded
    const side = new T.Shape()
    side.moveTo(-0.5, 0.09)
    for (const [x, y] of [[0.5, 0.09], [0.52, 0.17], [0.49, 0.25], [0.2, 0.29], [-0.3, 0.3], [-0.49, 0.27], [-0.52, 0.16]]) side.lineTo(x, y)
    side.closePath()
    const bodyGeo = new T.ExtrudeGeometry(side, { depth: 0.44, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 2, curveSegments: 1 })
    bodyGeo.translate(0, 0, -0.22)
    const cab = new T.Shape()
    cab.moveTo(-0.36, 0.28)
    for (const [x, y] of [[0.17, 0.28], [0.02, 0.43], [-0.3, 0.43]]) cab.lineTo(x, y)
    cab.closePath()
    const cabGeo = new T.ExtrudeGeometry(cab, { depth: 0.4, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.012, bevelSegments: 1, curveSegments: 1 })
    cabGeo.translate(0, 0, -0.2)
    const both = (f) => [-1, 1].flatMap(f)
    fused(body, [
      [bodyGeo, 0, 0, 0],
      [cube, -0.14, 0.44, 0, 0.32, 0.024, 0.41],
      ...both((s) => [
        [cube, -0.08, 0.36, s * 0.207, 0.035, 0.15, 0.01],
        [cube, 0.11, 0.31, s * 0.25, 0.05, 0.035, 0.04],
      ]),
    ], paintM)
    fused(body, [[cabGeo, 0, 0, 0]], glassM)
    fused(body, [
      [cube, 0.522, 0.135, 0, 0.012, 0.05, 0.2, DARK],
      [cube, -0.527, 0.15, 0, 0.006, 0.045, 0.12, 0xf4f1e6],
      [cube, 0, 0.1, 0, 0.98, 0.03, 0.42, DARK],
    ], trimM, false)
    fused(body, both((s) => [[cube, 0.512, 0.205, s * 0.15, 0.025, 0.045, 0.1]]), headM, false)
    fused(body, both((s) => [[cube, -0.512, 0.215, s * 0.16, 0.025, 0.05, 0.09]]), tailM, false)
    fused(body, both((s) => [[cube, -0.515, 0.215, s * 0.08, 0.02, 0.035, 0.04]]), revM, false)
    const tyreGeo = new T.CylinderGeometry(0.1, 0.1, 0.075, 18).rotateX(PI / 2),
      rimGeo = new T.CylinderGeometry(0.062, 0.062, 0.079, 10).rotateX(PI / 2)
    const wheels = [[0.32, 1], [0.32, -1], [-0.33, 1], [-0.33, -1]].map(([x, s]) => {
      const pivot = new T.Group()
      pivot.position.set(x, 0.1, s * 0.232)
      root.add(pivot)
      const spin = fused(pivot, [
        [tyreGeo, 0, 0, 0, 1, 1, 1, DARK],
        [rimGeo, 0, 0, s * 0.002, 1, 1, 1, CHROME],
        [cube, 0, 0, s * 0.006, 0.1, 0.014, 0.08, DARK],
        [cube, 0, 0, s * 0.006, 0.014, 0.1, 0.08, DARK],
      ], wheelM)
      return { pivot, spin, front: x > 0 }
    })
    root.scale.setScalar(CS)
    root.visible = false
    scene.add(root)
    return { root, body, wheels, tailM, revM, headM }
  })()
  // ---- you, on foot: a blocky person whose arms and legs swing as they walk ----
  const me = (() => {
    const root = new T.Group(),
      cloth = new T.MeshLambertMaterial({ vertexColors: true })
    const skin = 0xd9a27c,
      shirt = 0x2f7fb8,
      pants = 0x2d3646,
      hair = 0x1d1612,
      shoes = 0x202020
    const limb = (y, z, list) => {
      const g = new T.Group()
      g.position.set(0, y, z)
      root.add(g)
      fused(g, list, cloth)
      return g
    }
    const legs = [-1, 1].map((s) => limb(0.27, s * 0.048, [[cube, 0, -0.12, 0, 0.075, 0.25, 0.075, pants], [cube, 0.018, -0.255, 0, 0.11, 0.035, 0.08, shoes]])),
      arms = [-1, 1].map((s) => limb(0.49, s * 0.128, [[cube, 0, -0.06, 0, 0.06, 0.12, 0.06, shirt], [cube, 0, -0.17, 0, 0.05, 0.11, 0.05, skin]]))
    fused(root, [
      [cube, 0, 0.39, 0, 0.13, 0.24, 0.2, shirt],
      [cube, 0, 0.53, 0, 0.05, 0.04, 0.05, skin],
      [cube, 0, 0.6, 0, 0.12, 0.13, 0.12, skin],
      [cube, -0.008, 0.675, 0, 0.135, 0.035, 0.13, hair],
      [cube, -0.05, 0.63, 0, 0.04, 0.08, 0.13, hair],
    ], cloth)
    root.scale.setScalar(0.072)
    root.visible = false
    scene.add(root)
    return { root, legs, arms }
  })()

  // ---- skid marks: a ring of dark quads laid behind the rear wheels while they slide ----
  const SKIDS = 600
  const skidPos = new Float32Array(SKIDS * 4 * 3),
    skidIdx = []
  for (let i = 0; i < SKIDS; i++) skidIdx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 2, i * 4 + 1, i * 4 + 3)
  const skidGeo = new T.BufferGeometry()
  skidGeo.setAttribute('position', new T.BufferAttribute(skidPos, 3))
  skidGeo.setIndex(skidIdx)
  const skids = new T.Mesh(
    skidGeo,
    new T.MeshBasicMaterial({ color: 0x15130f, transparent: true, opacity: 0.38, depthWrite: false, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 }),
  )
  skids.frustumCulled = false
  skids.renderOrder = 40
  scene.add(skids)
  let skidAt = 0
  const lastMark = [null, null]
  function skidMark(k, x, y, z, h) {
    const w = 0.006,
      sx = sin(h) * w,
      sz = cos(h) * w
    const prev = lastMark[k]
    lastMark[k] = [x, y, z]
    if (!prev || hypot(prev[0] - x, prev[2] - z) > 0.08) return
    const o = skidAt * 12
    skidPos.set([prev[0] - sx, prev[1], prev[2] - sz, prev[0] + sx, prev[1], prev[2] + sz, x - sx, y, z - sz, x + sx, y, z + sz], o)
    skidAt = (skidAt + 1) % SKIDS
    skidGeo.attributes.position.addUpdateRange(o, 12)
    skidGeo.attributes.position.needsUpdate = true
  }

  // ---- sound: an engine that revs through the gears, tyre squeal, wind, bumps and a horn (Web Audio) ----
  let audio = null,
    muted = localStorage.getItem('tinyTownMute') === '1'
  function startAudio() {
    if (audio) return audio.ctx.resume()
    const AC = window.AudioContext || window.webkitAudioContext
    if (!AC) return
    const ctx = new AC()
    const master = ctx.createGain()
    master.gain.value = muted ? 0 : 0.55
    master.connect(ctx.destination)
    const noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate)
    const nd = noise.getChannelData(0)
    for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1
    const loop = () => {
      const s = ctx.createBufferSource()
      s.buffer = noise
      s.loop = true
      s.start()
      return s
    }
    const gain = (to, v = 0) => {
      const g = ctx.createGain()
      g.gain.value = v
      g.connect(to)
      return g
    }
    const filter = (type, f, q = 1) => {
      const b = ctx.createBiquadFilter()
      b.type = type
      b.frequency.value = f
      b.Q.value = q
      return b
    }
    const osc = (type, f) => {
      const o = ctx.createOscillator()
      o.type = type
      o.frequency.value = f
      o.start()
      return o
    }
    const engGain = gain(master),
      engLow = filter('lowpass', 600, 3)
    engLow.connect(engGain)
    const e1 = osc('sawtooth', 30),
      e2 = osc('sawtooth', 60),
      e3 = osc('triangle', 15)
    const g2 = gain(engLow, 0.45),
      g1 = gain(engLow, 0.8),
      g3 = gain(engLow, 0.9)
    e1.connect(g1)
    e2.connect(g2)
    e3.connect(g3)
    const tyreGain = gain(master),
      tyreBand = filter('bandpass', 1700, 7)
    loop().connect(tyreBand)
    tyreBand.connect(tyreGain)
    const windGain = gain(master),
      windLow = filter('lowpass', 420, 0.7)
    loop().connect(windLow)
    windLow.connect(windGain)
    const hornGain = gain(master),
      hornLow = filter('lowpass', 1800)
    hornLow.connect(hornGain)
    osc('square', 392).connect(hornLow)
    osc('square', 494).connect(hornLow)
    audio = { ctx, master, e1, e2, e3, engGain, engLow, tyreGain, windGain, hornGain, noise }
  }
  function sound(rpm, load, slip, speed, horn, running) {
    if (!audio) return
    const { ctx, e1, e2, e3, engGain, engLow, tyreGain, windGain, hornGain } = audio,
      t = ctx.currentTime
    const f = rpm / 30
    e1.frequency.setTargetAtTime(f, t, 0.03)
    e2.frequency.setTargetAtTime(f * 2.01, t, 0.03)
    e3.frequency.setTargetAtTime(f * 0.5, t, 0.03)
    engLow.frequency.setTargetAtTime(250 + load * 1100 + rpm * 0.12, t, 0.05)
    engGain.gain.setTargetAtTime(running ? 0.1 + load * 0.12 : 0, t, 0.06)
    tyreGain.gain.setTargetAtTime(clamp((slip - 0.05) * 1.6, 0, 0.32), t, 0.04)
    windGain.gain.setTargetAtTime(min(0.25, speed * speed * 0.22), t, 0.2)
    hornGain.gain.setTargetAtTime(horn ? 0.11 : 0, t, 0.015)
  }
  function bump(strength) {
    if (!audio || strength < 0.02) return
    const { ctx, master, noise } = audio,
      t = ctx.currentTime
    const s = ctx.createBufferSource()
    s.buffer = noise
    const low = ctx.createBiquadFilter()
    low.type = 'lowpass'
    low.frequency.value = 500 + strength * 1500
    const g = ctx.createGain()
    g.gain.setValueAtTime(min(0.9, strength * 2.2), t)
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.35)
    s.connect(low)
    low.connect(g)
    g.connect(master)
    s.start(t, Math.random())
    s.stop(t + 0.4)
  }
  // another car's horn: shorter, thinner and fainter the further away it is
  toot = (away) => {
    if (!audio) return
    const { ctx, master } = audio,
      t = ctx.currentTime,
      g = ctx.createGain(),
      low = ctx.createBiquadFilter(),
      f = 330 + Math.random() * 130,
      long = 0.16 + Math.random() * 0.2
    low.type = 'lowpass'
    low.frequency.value = 1500
    g.gain.setValueAtTime(0, t)
    g.gain.linearRampToValueAtTime(0.09 / (1 + away * 2.2), t + 0.015)
    g.gain.setValueAtTime(0.09 / (1 + away * 2.2), t + long)
    g.gain.linearRampToValueAtTime(0, t + long + 0.05)
    low.connect(g)
    g.connect(master)
    for (const k of [1, 1.26]) {
      const o = ctx.createOscillator()
      o.type = 'square'
      o.frequency.value = f * k
      o.connect(low)
      o.start(t)
      o.stop(t + long + 0.06)
    }
  }
  function setMute(on) {
    muted = on
    localStorage.setItem('tinyTownMute', on ? '1' : '0')
    if (audio) audio.master.gain.value = on ? 0 : 0.55
    $('#drivemute').textContent = on ? '🔇' : '🔊'
  }

  // ---- HUD: radar, speedometer with gear and rev bar, street name, buttons, touch controls ----
  const hud = document.createElement('div')
  hud.id = 'drivehud'
  hud.innerHTML = `<canvas id="radar" width="400" height="400"></canvas>
    <div class="place"><b></b><small></small></div>
    <div class="speed"><b>0</b><small>กม./ชม.</small><i>1</i><span class="rpm"><span></span></span></div>
    <div class="top"><button id="driveperf" title="ความลื่นของภาพ (P)">📶</button><button id="drivesky" title="กลางวัน/แสงเย็น (N)">🌙</button><button id="drivemute" title="เสียง (M)">🔊</button><button id="drivecam" title="ระยะกล้อง (V)">🎥</button><button id="driveexit" title="ออกจากโหมดขับ (Esc)">ออก</button></div>
    <div class="keys"><b>รถ</b> W/↑ เร่ง · S/↓ เบรก/ถอย · A D เลี้ยว · Space เบรกมือ (ดริฟต์) · H แตร · F ลงรถ<br><b>เดิน</b> W A S D · Shift วิ่ง · F ขึ้นรถ · <b>กล้อง</b> ลากเมาส์มองรอบ · ล้อเมาส์/V ระยะ · C มองหลัง · R ตั้งรถ · P ดูความลื่น</div>
    <div class="perf"></div>
    <div class="tip"></div>
    <div class="rush"></div>
    <div class="pads"><button data-k="left">◀</button><button data-k="right">▶</button><span></span><button data-k="hand" class="small">เบรกมือ</button><button data-a="door" class="small">ลง/ขึ้นรถ</button><button data-k="down">เบรก</button><button data-k="up">เร่ง</button></div>`
  document.body.append(hud)
  const speedEl = hud.querySelector('.speed b'),
    gearEl = hud.querySelector('.speed i'),
    rpmEl = hud.querySelector('.rpm span'),
    rushEl = hud.querySelector('.rush'),
    placeEl = hud.querySelector('.place'),
    tipEl = hud.querySelector('.tip'),
    keysEl = hud.querySelector('.keys'),
    perfEl = hud.querySelector('.perf'),
    radar = hud.querySelector('#radar'),
    rctx = radar.getContext('2d')
  for (const b of hud.querySelectorAll('[data-k]')) {
    const k = b.dataset.k
    b.onpointerdown = (e) => {
      keys.add(k)
      b.setPointerCapture(e.pointerId)
    }
    b.onpointerup = b.onpointercancel = () => keys.delete(k)
  }
  hud.querySelector('[data-a="door"]').onclick = () => door()
  $('#driveexit').onclick = () => leave()
  $('#drivemute').onclick = () => setMute(!muted)
  $('#drivecam').onclick = () => cycleCam()
  $('#drivesky').onclick = () => light(!dusk)
  $('#driveperf').onclick = () => showPerf()
  setMute(muted)
  const btn = document.createElement('button')
  btn.id = 'drive'
  btn.title = 'ขับรถชมเมือง (มุมมองบุคคลที่ 3)'
  btn.textContent = 'ขับรถ'
  // the car, its speeds and the camera are sized in real metres: offered on a true-scale town only
  if (REAL) $('nav').insertBefore(btn, $('#pause'))
  btn.onclick = () => (drive ? leave() : enter())

  // how smooth it runs, on screen: what the graphics card is, how many frames come late, and what takes the time
  const showPerf = () => {
    perfEl.classList.toggle('show')
    writePerf()
  }
  function writePerf() {
    if (!perfEl.classList.contains('show')) return
    const size = renderer.getDrawingBufferSize(new T.Vector2()),
      hz = Math.round(1000 / pacer.beat)
    perfEl.textContent = [
      `${Math.round(pacer.fps)} ภาพ/วินาที (จอ ${hz} Hz${pacer.every > 1 ? ` วาดทุก ${pacer.every} จังหวะ` : ''}) · ภาพที่มาช้า ${(pacer.late * 100).toFixed(1)}%`,
      `คำนวณ ${pacer.script.toFixed(1)} ms${pacer.gpu == null ? '' : ` · การ์ดจอ ${pacer.gpu.toFixed(1)} ms`} · มีเวลา ${(pacer.beat * pacer.every).toFixed(1)} ms ต่อภาพ`,
      `ความละเอียด ${size.x}×${size.y} (ลดลง ${pacer.level} ขั้น)`,
      pacer.card || 'ไม่ทราบชื่อการ์ดจอ',
    ].join('\n')
  }

  // radar: roads, canals and buildings around you, turned so that up is where the camera looks
  const RG = 1.5,
    rgrid = new Map()
  const rcell = (i, j) => {
    const k = cellKey(i, j)
    if (!rgrid.has(k)) rgrid.set(k, { segs: [], fps: [] })
    return rgrid.get(k)
  }
  for (const [kind, list] of [[0, streets], [1, water]])
    for (const p of list) {
      const x1 = p.x + p.l * p.c,
        z1 = p.z - p.l * p.s
      for (let i = Math.floor(min(p.x, x1) / RG); i <= Math.floor(max(p.x, x1) / RG); i++)
        for (let j = Math.floor(min(p.z, z1) / RG); j <= Math.floor(max(p.z, z1) / RG); j++) rcell(i, j).segs.push([kind, p])
    }
  for (const fp of outlines) if (!fp.post) rcell(Math.floor((fp.x0 + fp.x1) / 2 / RG), Math.floor((fp.z0 + fp.z1) / 2 / RG)).fps.push(fp)
  const blips = town.landmarks.filter((l) => !l.inset).map((l) => ({ x: l.at[0], z: l.at[1], c: l.cat && l.cat !== 'landmark' ? '#7fb2e5' : '#ffcf4a' }))
  // the roads, canals and buildings are drawn once into cached tiles (4 units, 192 px), at most two new
  // tiles a frame, then each frame only turns and places the tiles: cheap at any density of buildings
  const RT = 4,
    RPX = 192,
    rtiles = new Map()
  let rbuilt = 0
  function radarTile(i, j) {
    const key = cellKey(i, j) + (dusk ? 'd' : '')
    let t = rtiles.get(key)
    if (t) {
      rtiles.delete(key)
      rtiles.set(key, t)
      return t
    }
    if (rbuilt >= 2) return null
    rbuilt++
    t = document.createElement('canvas')
    t.width = t.height = RPX
    const g = t.getContext('2d'),
      k = RPX / RT
    g.setTransform(k, 0, 0, k, -i * RT * k, -j * RT * k)
    const seen = new Set(),
      fps = new Set(),
      byWidth = new Map()
    for (let a = Math.floor((i * RT - 2) / RG); a <= Math.floor(((i + 1) * RT + 2) / RG); a++)
      for (let b = Math.floor((j * RT - 2) / RG); b <= Math.floor(((j + 1) * RT + 2) / RG); b++) {
        const c = rgrid.get(cellKey(a, b))
        if (!c) continue
        c.fps.forEach((f) => fps.add(f))
        for (const sg of c.segs) {
          if (seen.has(sg[1])) continue
          seen.add(sg[1])
          const w = sg[0] + ':' + sg[1].hw.toFixed(3)
          if (!byWidth.has(w)) byWidth.set(w, [])
          byWidth.get(w).push(sg[1])
        }
      }
    g.fillStyle = dusk ? '#334043' : '#6d7f6a'
    g.beginPath()
    for (const { pts } of fps) {
      g.moveTo(pts[0][0], pts[0][1])
      for (let n = 1; n < pts.length; n++) g.lineTo(pts[n][0], pts[n][1])
      g.closePath()
    }
    g.fill()
    g.lineCap = 'round'
    g.lineJoin = 'round'
    for (const kind of ['1', '0'])
      for (const [w, segs] of byWidth) {
        if (w[0] !== kind) continue
        const hw = +w.slice(2)
        g.strokeStyle = kind === '1' ? '#3c9cc4' : dusk ? '#c9c2b0' : '#f1ede2'
        g.lineWidth = max(hw * (kind === '1' ? 1.7 : 1.5), 0.05)
        g.beginPath()
        for (const p of segs) {
          g.moveTo(p.x, p.z)
          g.lineTo(p.x + p.l * p.c, p.z - p.l * p.s)
        }
        g.stroke()
      }
    rtiles.set(key, t)
    if (rtiles.size > 80) rtiles.delete(rtiles.keys().next().value)
    return t
  }
  function drawRadar(px, pz, camYaw, heading, speed) {
    const S = radar.width,
      R = S / 2,
      range = 3.4 + min(1, Math.abs(speed)) * 2.6,
      k = (R - 6) / range,
      rot = camYaw - PI / 2
    rbuilt = 0
    rctx.setTransform(1, 0, 0, 1, 0, 0)
    rctx.clearRect(0, 0, S, S)
    rctx.save()
    rctx.beginPath()
    rctx.arc(R, R, R - 4, 0, 2 * PI)
    rctx.clip()
    rctx.fillStyle = dusk ? '#1d2a2b' : '#4d6a4c'
    rctx.fillRect(0, 0, S, S)
    rctx.translate(R, R)
    rctx.rotate(rot)
    rctx.scale(k, k)
    rctx.translate(-px, -pz)
    const reach = range * 1.45
    for (let i = Math.floor((px - reach) / RT); i <= Math.floor((px + reach) / RT); i++)
      for (let j = Math.floor((pz - reach) / RT); j <= Math.floor((pz + reach) / RT); j++) {
        const t = radarTile(i, j)
        if (t) rctx.drawImage(t, i * RT, j * RT, RT, RT)
      }
    rctx.setTransform(1, 0, 0, 1, 0, 0)
    // landmarks: a dot, held on the rim when it is beyond the radar's reach
    const cr = cos(rot),
      sr = sin(rot)
    for (const b of blips) {
      let u = ((b.x - px) * cr - (b.z - pz) * sr) * k,
        v = ((b.x - px) * sr + (b.z - pz) * cr) * k
      const d = hypot(u, v)
      if (d > (R - 14) * 4) continue
      if (d > R - 14) {
        u *= (R - 14) / d
        v *= (R - 14) / d
      }
      rctx.fillStyle = b.c
      rctx.strokeStyle = '#1c2622'
      rctx.lineWidth = 3
      rctx.beginPath()
      rctx.arc(R + u, R + v, 9, 0, 2 * PI)
      rctx.fill()
      rctx.stroke()
    }
    // north on the rim
    const na = rot - PI / 2
    rctx.font = '800 26px system-ui, sans-serif'
    rctx.textAlign = 'center'
    rctx.textBaseline = 'middle'
    rctx.fillStyle = '#1c2622'
    rctx.beginPath()
    rctx.arc(R + cos(na) * (R - 24), R + sin(na) * (R - 24), 17, 0, 2 * PI)
    rctx.fill()
    rctx.fillStyle = '#fff'
    rctx.fillText('N', R + cos(na) * (R - 24), R + sin(na) * (R - 24) + 1)
    // you: an arrow pointing the way you face
    const ya = -heading + rot
    rctx.translate(R, R)
    rctx.rotate(ya + PI / 2)
    rctx.fillStyle = '#ffffff'
    rctx.strokeStyle = '#1c2622'
    rctx.lineWidth = 4
    rctx.beginPath()
    rctx.moveTo(0, -20)
    rctx.lineTo(14, 16)
    rctx.lineTo(0, 9)
    rctx.lineTo(-14, 16)
    rctx.closePath()
    rctx.stroke()
    rctx.fill()
    rctx.restore()
    rctx.setTransform(1, 0, 0, 1, 0, 0)
    rctx.lineWidth = 8
    rctx.strokeStyle = '#11181599'
    rctx.beginPath()
    rctx.arc(R, R, R - 5, 0, 2 * PI)
    rctx.stroke()
  }
  // the street you are on and the nearest named place, shown when they change
  const places = labels.filter((l) => !l.minor && l.cat !== 'road' && l.cat !== 'water')
  let placeName = ''
  function whereAmI(x, z, deck) {
    let best = 0.5,
      ri = -1
    if (!deck)
      for (const p of gridOf(streets).get(cellKey(Math.floor(x / CELL), Math.floor(z / CELL))) || []) {
        const dx = x - p.x,
          dz = z - p.z,
          u = clamp(dx * p.c - dz * p.s, 0, p.l),
          d = hypot(dx - p.c * u, dz + p.s * u) - p.hw
        if (d < best && town.roadNames?.[p.ri] && !overhead(p, u)) [best, ri] = [d, p.ri]
      }
    let area = '',
      bd = 3
    for (const l of places) {
      const d = hypot(l.at[0] - x, l.at[1] - z)
      if (d < bd) [bd, area] = [d, l.name]
    }
    const street = deck ? deck.name || deckOf.get(deck.pair)?.name || town.roadNames?.[deck.road] || '' : ri >= 0 ? town.roadNames[ri] : ''
    const name = street + '|' + area
    if (name === placeName) return
    placeName = name
    placeEl.querySelector('b').textContent = street || area
    placeEl.querySelector('small').textContent = street && area ? 'ใกล้ ' + area : ''
    placeEl.classList.remove('show')
    void placeEl.offsetWidth
    if (street || area) placeEl.classList.add('show')
  }

  // ---- camera: chase behind the car (or you), looking where you go; drag to look around ----
  const CAMS = [
    [0.19, 0.05],
    [0.29, 0.075],
    [0.45, 0.13],
  ]
  let camMode = 1,
    camZoom = 1
  function cycleCam() {
    camMode = (camMode + 1) % CAMS.length
    camZoom = 1
  }
  const look = { yaw: 0, pitch: 0, at: 0, drag: null }
  const capture = (type, fn) =>
    canvas.addEventListener(
      type,
      (e) => {
        if (!drive) return
        e.stopImmediatePropagation()
        fn(e)
      },
      { capture: true, passive: false },
    )
  capture('pointerdown', (e) => {
    canvas.setPointerCapture(e.pointerId)
    look.drag = { id: e.pointerId, x: e.clientX, y: e.clientY }
  })
  capture('pointermove', (e) => {
    if (!look.drag || look.drag.id !== e.pointerId) return
    look.yaw -= (e.clientX - look.drag.x) * 0.006
    look.pitch = clamp(look.pitch + (e.clientY - look.drag.y) * 0.004, -0.35, 0.9)
    look.drag.x = e.clientX
    look.drag.y = e.clientY
    look.at = performance.now()
  })
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) capture(t, () => (look.drag = null))
  capture('wheel', (e) => {
    e.preventDefault()
    camZoom = clamp(camZoom * Math.exp(e.deltaY * 0.001), 0.55, 2.2)
  })
  capture('dblclick', () => {})
  capture('contextmenu', (e) => e.preventDefault())

  // keys: held ones go in `keys`; while driving, the map's own shortcuts are switched off
  addEventListener(
    'keydown',
    (e) => {
      if (!drive || e.target.closest?.('input')) return
      e.stopImmediatePropagation()
      if (e.code === 'Escape') return leave()
      if (e.repeat && !KEYMAP[e.code]) return
      if (e.code === 'KeyF' || e.code === 'Enter') door()
      else if (e.code === 'KeyV') cycleCam()
      else if (e.code === 'KeyM') setMute(!muted)
      else if (e.code === 'KeyN') light(!dusk)
      else if (e.code === 'KeyR') reset()
      else if (e.code === 'KeyP') showPerf()
      else if (e.code === 'Slash' || e.key === '?') keysEl.classList.toggle('show')
      const k = KEYMAP[e.code]
      if (k) {
        keys.add(k)
        e.preventDefault()
      }
    },
    true,
  )
  addEventListener('keyup', (e) => KEYMAP[e.code] && keys.delete(KEYMAP[e.code]))
  addEventListener('blur', () => keys.clear())

  // ---- physics: fixed small steps (smooth at any frame rate), drawn between the last two steps ----
  const STEP = 1 / 120
  const GEARS = [0.3, 0.5, 0.72, 0.95, 1.2], // each gear's top speed
    PULL = [0.36, 0.27, 0.2, 0.15, 0.115], // and its pull at peak torque (u/s²)
    BRAKE = 0.45,
    REV_MAX = 0.24,
    WB = 0.098, // wheelbase
    HL = 0.078, // half length and half width of the car, for bumping into things
    HW = 0.037,
    G = 9.8 / MPU
  const CORNERS = [[HL, HW], [HL, -HW], [-HL, HW], [-HL, -HW], [HL, 0], [-HL, 0], [0, HW], [0, -HW]]
  // g: the height of the road (or bridge, or grass) under it; y: the same, eased over kerbs, for drawing
  function newCar(x, z, h, g = floorAt(x, z)) {
    return { x, z, h, g, y: g, rise: null, deck: deckUnder(x, z, g), vx: 0, vz: 0, r: 0, steer: 0, gear: 0, shift: 0, rpm: 850, load: 0, slip: 0, road: true, spin: 0, pitch: 0, roll: 0, pv: 0, rv: 0, accel: 0, lat: 0, braking: false, prev: null }
  }
  // on a bridge, high enough that its parapets hold you in
  const aloft = (c) => !!c.deck && c.deck.up > STEP_UP
  let traffic = []
  function nearTraffic({ x, z, y }) {
    traffic = []
    for (const ln of lanes) {
      if (!nearFocus(ln.road.box, 1)) continue
      for (const q of ln.cars) {
        const p = q.car.o.position
        if (q.car.visible && Math.abs(p.x - x) < 0.6 && Math.abs(p.z - z) < 0.6 && Math.abs(p.y - y) < 0.06) traffic.push(q)
      }
    }
  }
  // people on the pavements: knocked over when you run into them, and some dive out of the way when they
  // see you coming at them (others freeze)
  let people = []
  function nearPeople({ x, z, g }) {
    people = []
    for (const f of [walkers, shoppers])
      for (const u of f.units) {
        const p = u.o.position
        if (u.visible && Math.abs(p.x - x) < 0.7 && Math.abs(p.z - z) < 0.7 && Math.abs(p.y - g) < 0.07) people.push(u)
      }
  }
  function hitPeople(c) {
    const sp = hypot(c.vx, c.vz)
    if (sp < 0.02) return
    const fx = cos(c.h),
      fz = -sin(c.h)
    for (const u of people) {
      if (u.knock && !u.knock.dive) continue
      const p = u.o.position,
        dx = p.x - c.x,
        dz = p.z - c.z,
        along = dx * fx + dz * fz,
        across = -dx * fz + dz * fx
      if (Math.abs(along) > HL + 0.014 || Math.abs(across) > HW + 0.014) continue
      // thrown along with the car and a little out to the side it was struck on
      const side = Math.sign(across) || 1,
        vx = c.vx * 0.9 - fz * side * sp * 0.35,
        vz = c.vz * 0.9 + fx * side * sp * 0.35
      u.knock = { t0: time, x: p.x, y: p.y, z: p.z, vx, vz, a: atan2(vz, -vx), lie: 2.6, hop: min(0.05, sp * 0.06), dive: false }
      c.vx *= 0.92
      c.vz *= 0.92
      jolt(0.1 + sp * 0.1, 0, 1)
      bump(min(0.3, 0.06 + sp * 0.2))
    }
  }
  function dodge(c) {
    const sp = hypot(c.vx, c.vz)
    if (sp < 0.12) return
    const ux = c.vx / sp,
      uz = c.vz / sp
    for (const u of people) {
      if (u.knock || u.saw > time - 3) continue
      const p = u.o.position,
        dx = p.x - c.x,
        dz = p.z - c.z,
        ahead = dx * ux + dz * uz,
        across = -dx * uz + dz * ux,
        ttc = (ahead - HL) / sp
      if (ahead < 0 || Math.abs(across) > HW + 0.03 || ttc > 0.9 || ttc < 0.12) continue
      u.saw = time
      if (Math.random() < 0.35) continue
      // a dive to its own side of your path, face first
      const side = across >= 0 ? 1 : -1,
        vx = -uz * side * 0.26,
        vz = ux * side * 0.26
      u.knock = { t0: time, x: p.x, y: p.y, z: p.z, vx, vz, a: atan2(-vz, vx), lie: 1.2, hop: 0.012, dive: true }
    }
  }
  // the first corner of the car that would be inside something (and is not already) at a place
  function blocked(c, x, z, h, oldH) {
    const fx = cos(h),
      fz = -sin(h),
      up = aloft(c)
    for (const [u, w] of CORNERS) {
      const px = x + fx * u + fz * w,
        pz = z + fz * u - fx * w,
        canals = u !== 0 || w === 0
      if (!solid(px, pz, canals, c.g, up)) continue
      if (solid(c.x + cos(oldH) * u - sin(oldH) * w, c.z - sin(oldH) * u - cos(oldH) * w, true, c.g, up)) continue
      return [px, pz, u, w]
    }
    return null
  }
  // ---- bumping into another car: both are cars, so both get their share of the push. It slides and turns as it
  // was hit, stands a moment, and drives on when its driver has recovered (driveLanes in motion.js)
  const REACH2 = 0.072 // two circles on each car, this far apart at the closest
  function touch(c, q, dt) {
    const o = q.car.o,
      p = o.position,
      wc = cos(q.way),
      ws = sin(q.way),
      free = q.hit > time,
      va = free ? q.v : q.v * cos(q.turn), // its speed along its road, and to the right
      vs = free ? q.side : q.v * sin(q.turn)
    let wx = va * wc + vs * ws,
      wz = -va * ws + vs * wc
    // between two frames it moves on as well
    p.x += wx * dt
    p.z += wz * dt
    if (Math.abs(p.x - c.x) > 0.26 || Math.abs(p.z - c.z) > 0.26) return
    const fx = cos(c.h),
      fz = -sin(c.h),
      tx = cos(o.rotation.y),
      tz = -sin(o.rotation.y),
      weight = q.car.colors.length > 11 ? 1.5 : 1 // a songthaew is heavier than you are
    for (const s of [-1, 1])
      for (const t of [-1, 1]) {
        const dx = c.x + fx * s * 0.042 - p.x - tx * t * 0.045,
          dz = c.z + fz * s * 0.042 - p.z - tz * t * 0.045,
          d = hypot(dx, dz)
        if (d >= REACH2 || d < 1e-6) continue
        const nx = dx / d,
          nz = dz / d,
          give = REACH2 - d,
          mine = give * 0.55,
          its = give * 0.45
        // apart again: you, unless there is a wall behind you, and the other car
        if (!solid(c.x + nx * (mine + HW), c.z + nz * (mine + HW), true, c.g, aloft(c))) {
          c.x += nx * mine
          c.z += nz * mine
        }
        p.x -= nx * its
        p.z -= nz * its
        q.d -= (nx * wc - nz * ws) * its
        q.s -= (nx * ws + nz * wc) * its
        const vn = (c.vx - wx) * nx + (c.vz - wz) * nz
        if (vn >= 0) continue
        const j = (-1.22 * vn) / (1 + 1 / weight)
        c.vx += j * nx
        c.vz += j * nz
        // pushed at the nose or the tail: both cars turn
        c.r += clamp(j * (nx * fz - nz * fx) * s * 14, -3, 3)
        const dv = j / weight
        wx -= dv * nx
        wz -= dv * nz
        q.v = wx * wc - wz * ws
        q.side = wx * ws + wz * wc
        if (dv > 0.045 || free) {
          q.spin = clamp((free ? q.spin : 0) - dv * (nx * -tz + nz * tx) * t * 14, -6, 6)
          q.hit = max(q.hit, time + 0.9 + min(2.6, dv * 6))
          q.pass = 0
          if (dv > 0.12) hits++
        } else if (!free) {
          // only touched: it rolls on, a little faster or slower
          q.v = clamp(q.v / max(0.4, cos(q.turn)), 0, 0.8)
        }
        impact(-vn, nx, nz)
      }
  }
  let hits = 0
  function carStep(c, dt) {
    const inCar = drive.mode === 'car',
      up = keys.has('up') && inCar,
      down = keys.has('down') && inCar,
      hand = keys.has('hand') || !inCar
    let fx = cos(c.h),
      fz = -sin(c.h),
      lx = -sin(c.h),
      lz = -cos(c.h)
    let vF = c.vx * fx + c.vz * fz,
      vL = c.vx * lx + c.vz * lz
    // gearbox: change up near the red line, down when the revs fall; a short cut in drive while it shifts
    const top = GEARS[c.gear],
      frac = clamp(vF / top, 0, 1)
    if (frac > 0.94 && c.gear < GEARS.length - 1 && up) {
      c.gear++
      c.shift = 0.16
    } else if (c.gear > 0 && vF < GEARS[c.gear - 1] * 0.62) c.gear--
    c.shift -= dt
    const f = clamp(vF / GEARS[c.gear], 0, 1)
    c.rpm += ((vF < -0.01 ? 900 + (-vF / REV_MAX) * 4000 : max(up ? 2300 * (1 - f) : 0, 850 + f * 6150)) - c.rpm) * min(1, dt * 12)
    let a = 0
    c.braking = false
    if (up) {
      if (vF < -0.02) {
        a += BRAKE
        c.braking = true
      } else if (c.shift <= 0 && f < 1) a += PULL[c.gear] * (0.72 + 0.6 * f - 0.5 * f * f)
    }
    if (down) {
      if (vF > 0.02) {
        a -= BRAKE
        c.braking = true
      } else a -= 0.16 * max(0, 1 + vF / REV_MAX)
    }
    c.load += ((up && !c.braking ? 1 : down && vF <= 0.02 ? 0.6 : 0) - c.load) * min(1, dt * 8)
    // up and down hill, and up a ramp
    const ahead = groundY(c.x + fx * 0.06, c.z + fz * 0.06, c.g, c.road),
      behind = groundY(c.x - fx * 0.06, c.z - fz * 0.06, c.g, c.road)
    a -= G * clamp((ahead - behind) / 0.12, -0.35, 0.35) * 0.7
    // rolling resistance and air drag (much more on grass), the handbrake drags too
    const roll = c.road ? 0.012 : 0.05,
      drag = c.road ? 0.075 : 0.42
    // the handbrake locks the rear wheels: a firm drag, lighter while you keep the power on (to hold a slide)
    const resist = Math.sign(vF) * (roll + (hand ? (!inCar ? 0.5 : up ? 0.05 : 0.14) : 0)) + drag * vF * Math.abs(vF)
    let v = vF + (a - resist) * dt
    if (vF !== 0 && Math.sign(v) !== Math.sign(vF) && (c.braking || (!up && !down))) v = 0
    if (Math.abs(v) < 0.002 && !up && !down) v = 0
    c.accel = (v - vF) / dt
    vF = v
    // steering: quick at low speed, less lock as you go faster, back to centre on its own
    const want = inCar ? (keys.has('left') ? 1 : 0) - (keys.has('right') ? 1 : 0) : 0,
      lock = 0.62 / (1 + Math.abs(vF) * 1.8),
      rate = want ? 2.6 : 4.5
    c.steer += clamp(want * lock - c.steer, -rate * dt, rate * dt)
    // turning: the bicycle model, capped by the grip of the tyres (pushes wide when too fast), more with the
    // handbrake: the tail steps out and the car slides until the grip catches it again
    let rT = (vF / WB) * Math.tan(c.steer)
    const grip = c.road ? 0.62 : 0.42
    if (Math.abs(rT * vF) > grip) rT = (Math.sign(rT) * grip) / Math.abs(vF)
    const sliding = hand && Math.abs(vF) > 0.12 && inCar
    if (sliding) rT *= 1.7
    c.r += (rT - c.r) * min(1, dt * (sliding ? 5 : 12))
    const oldH = c.h
    c.h += c.r * dt
    const wx = fx * vF + lx * vL,
      wz = fz * vF + lz * vL
    fx = cos(c.h)
    fz = -sin(c.h)
    lx = -sin(c.h)
    lz = -cos(c.h)
    vF = wx * fx + wz * fz
    vL = (wx * lx + wz * lz) * Math.exp(-(sliding ? 1.6 : c.road ? 12 : 7) * dt)
    c.vx = fx * vF + lx * vL
    c.vz = fz * vF + lz * vL
    c.lat = vF * c.r
    c.slip = Math.abs(vL) + (c.braking && Math.abs(vF) > 0.3 ? 0.09 : 0) + (sliding ? 0.06 : 0)
    // move, unless a corner would end up in a building, a parapet or a canal: then bounce a little off it and
    // slide on along it
    const nx = c.x + c.vx * dt,
      nz = c.z + c.vz * dt,
      hit = vF || vL || c.r ? blocked(c, nx, nz, c.h, oldH) : null
    if (hit) {
      const n = normalAt(hit[0], hit[1], c.g, aloft(c)) || [-Math.sign(vF || 1) * fx, -Math.sign(vF || 1) * fz]
      const vn = c.vx * n[0] + c.vz * n[1]
      if (vn < 0) {
        const tx = -n[1],
          tz = n[0],
          vt = (c.vx * tx + c.vz * tz) * (1 + max(-0.18, vn * 0.6))
        c.vx = tx * vt - n[0] * vn * 0.28
        c.vz = tz * vt - n[1] * vn * 0.28
        c.r = clamp(c.r * 0.4 + vn * hit[2] * 30 * Math.sign(fx * n[1] - fz * n[0]), -3, 3)
        impact(-vn, n[0], n[1])
      } else c.r *= 0.4
      c.h = oldH
      const sx = c.x + c.vx * dt + n[0] * 0.0004,
        sz = c.z + c.vz * dt + n[1] * 0.0004
      if (!blocked(c, sx, sz, oldH, oldH)) {
        c.x = sx
        c.z = sz
      }
    } else {
      c.x = nx
      c.z = nz
    }
    for (const q of traffic) touch(c, q, dt)
    // the level you are on: up on a bridge or down on the ground
    c.deck = deckUnder(c.x, c.z, c.g)
    if (aloft(c)) {
      // a wheel that was over the edge where the ramp began is brought back in as the ramp rises
      const { sp, n, off } = c.deck,
        lo = HW - sp.left(n),
        hi = sp.pair === undefined ? sp.right(n) - HW : Infinity,
        over = off < lo ? lo - off : off > hi ? hi - off : 0
      if (over) {
        const a = roads[sp.road].at(n)[2],
          k = over * min(1, dt * 12)
        c.x += sin(a) * k
        c.z += cos(a) * k
      }
    }
    c.road = !!c.deck || onRoad(c.x, c.z)
    c.g = c.deck ? c.deck.y : floorAt(c.x, c.z, c.road)
    // wheels roll with the distance, the front ones turn with the steering
    c.spin -= (vF * dt) / (0.1 * CS)
    // body: squats when it pulls away, dives when it brakes, leans out of the turn (springs that settle)
    const pT = clamp(-c.accel * 0.05, -0.05, 0.05),
      rT2 = clamp(-c.lat * 0.06, -0.06, 0.06)
    c.pv += ((pT - c.pitch) * 140 - c.pv * 14) * dt
    c.rv += ((rT2 - c.roll) * 140 - c.rv * 14) * dt
    c.pitch += c.pv * dt
    c.roll += c.rv * dt
  }
  function footStep(p, dt, camYaw) {
    const ix = (keys.has('right') ? 1 : 0) - (keys.has('left') ? 1 : 0),
      iy = (keys.has('up') ? 1 : 0) - (keys.has('down') ? 1 : 0)
    let mx = cos(camYaw) * iy + sin(camYaw) * ix,
      mz = -sin(camYaw) * iy + cos(camYaw) * ix
    const l = hypot(mx, mz)
    const want = l > 0 ? (keys.has('run') ? 0.135 : 0.05) : 0
    if (l > 0) {
      mx /= l
      mz /= l
      let d = atan2(-mz, mx) - p.h
      d = ((d + PI) % (2 * PI) + 2 * PI) % (2 * PI) - PI
      p.h += clamp(d, -10 * dt, 10 * dt)
    }
    p.v += clamp(want - p.v, -0.8 * dt, 0.5 * dt)
    const nx = p.x + cos(p.h) * p.v * dt,
      nz = p.z - sin(p.h) * p.v * dt,
      up = aloft(p)
    // walk round buildings and along canal banks and parapets: try the full step, then each axis on its own
    const free = (x, z) => !solid(x, z, true, p.y, up) || solid(p.x, p.z, true, p.y, up)
    if (free(nx, nz)) [p.x, p.z] = [nx, nz]
    else if (free(nx, p.z)) p.x = nx
    else if (free(p.x, nz)) p.z = nz
    else p.v = 0
    // not through cars either
    for (const o of [...traffic.map((q) => q.car.o), ride.root]) {
      if (Math.abs(o.position.y - p.y) > 0.07) continue
      const a2 = o.rotation.y
      for (const t of [-1, 1]) {
        const qx = o.position.x + cos(a2) * t * 0.045,
          qz = o.position.z - sin(a2) * t * 0.045,
          dx = p.x - qx,
          dz = p.z - qz,
          d = hypot(dx, dz)
        if (d < 0.05 && d > 1e-6) {
          const x = p.x + (dx / d) * (0.05 - d),
            z = p.z + (dz / d) * (0.05 - d)
          if (free(x, z)) [p.x, p.z] = [x, z]
        }
      }
    }
    p.deck = deckUnder(p.x, p.z, p.y)
    p.y = p.deck ? p.deck.y : floorAt(p.x, p.z)
    p.phase += p.v * dt * 95
  }
  // a knock moves the camera once, along the push, and it swings back to rest: no shaking, and not again before a
  // quarter of a second has passed (scraping along something would otherwise rattle the whole picture)
  const swing = { t: -9, size: 0, x: 0, z: 0 }
  let lastBump = -9
  function jolt(size, x, z) {
    const now = performance.now() / 1000
    if (now - swing.t < 0.25) return
    Object.assign(swing, { t: now, size: min(1, size), x, z })
  }
  function impact(v, x, z) {
    if (v < 0.03) return
    jolt(v * 1.6, x, z)
    const now = performance.now() / 1000
    if (now - lastBump < 0.09) return
    lastBump = now
    bump(v)
  }

  // ---- getting in and out, starting and leaving ----
  function door() {
    const d = drive
    if (!d) return
    const c = d.body
    if (d.mode === 'car') {
      const sp = hypot(c.vx, c.vz)
      if (sp > 0.08) return tip('ชะลอก่อนลงจากรถ', 1500)
      // out on the driver's side (right, as in Thailand), or the other side if that is blocked
      for (const s of [1, -1]) {
        const x = c.x + sin(c.h) * 0.07 * s,
          z = c.z + cos(c.h) * 0.07 * s
        if (!solid(x, z, true, c.g, aloft(c))) {
          d.mode = 'foot'
          const y = groundY(x, z, c.g)
          d.walker = { x, z, y, h: c.h, v: 0, phase: 0, deck: deckUnder(x, z, y), prev: null }
          me.root.visible = true
          keys.delete('hand')
          return tip('', 0)
        }
      }
      return tip('ประตูติด ขยับรถก่อน', 1500)
    }
    const w = d.walker
    if (hypot(w.x - c.x, w.z - c.z) < 0.16 && Math.abs(w.y - c.g) < 0.07) {
      d.mode = 'car'
      d.walker = null
      me.root.visible = false
      look.yaw = 0
      d.camYaw = c.h
    } else tip('เดินไปใกล้รถแล้วกด F เพื่อขึ้นรถ', 1800)
  }
  function reset() {
    const d = drive
    if (!d || d.mode !== 'car') return
    const s = spawnPoint(d.body.x, d.body.z, d.body.deck?.up || 0)
    if (!s) return
    d.body = newCar(s.x, s.z, s.h, s.y)
    d.camYaw = s.h
  }
  let tipTimer = 0
  function tip(text, ms) {
    tipEl.textContent = text
    tipEl.classList.toggle('show', !!text)
    clearTimeout(tipTimer)
    if (ms) tipTimer = setTimeout(() => tipEl.classList.remove('show'), ms)
  }
  // the busy road nearest a point, on the same level (up: how high above the ground you are): in its left lane, as
  // traffic keeps left, heading along it, and not on top of another car
  function spawnPoint(px, pz, up = 0) {
    let best = null
    for (const [ri, road] of roads.entries()) {
      if (!busy(ri) || road.length < 2) continue
      const [n, , away] = locate(road, px, pz),
        d = away + (Math.abs(lift[ri](n) - up) > 0.06 ? 3 : 0)
      if (!best || d < best.d) best = { d, ri, n }
    }
    if (!best) return null
    const { ri } = best,
      road = roads[ri],
      cars = lanes.flatMap((ln) => ln.cars).filter((q) => q.car.visible).map((q) => q.car.o.position)
    let first = null
    for (const k of [0, 1, -1, 2, -2, 3, -3, 4, -4, 5, -5]) {
      const n = clamp(best.n + k * 0.3, 0.3, road.length - 0.3),
        [x, z, h] = road.at(n, laneOf[ri](-1, n)),
        y = roadY(x, z) + lift[ri](n) + 0.15 * LV,
        s = { x, z, h, y }
      first ??= s
      if (!solid(x, z, true, y, lift[ri](n) > STEP_UP) && !cars.some((p) => hypot(p.x - x, p.z - z) < 0.26 && Math.abs(p.y - y) < 0.06)) return s
    }
    return first
  }
  const saved = {}
  function shadowSize(n) {
    if (sun.shadow.mapSize.x === n) return
    sun.shadow.map?.dispose()
    sun.shadow.map = null
    sun.shadow.mapSize.set(n, n)
  }
  function enter() {
    if (tour) setTour(false)
    fly = null
    const s = spawnPoint(view.x, view.z)
    if (!s) return
    pause(false)
    startAudio()
    if (!pack) packCity()
    drive = {
      mode: 'car',
      body: newCar(s.x, s.z, s.h, s.y),
      walker: null,
      horn: false,
      camYaw: s.h,
      camY: null,
      reach: null,
      slope: 0,
      fov: 60,
      acc: 0,
      last: 0,
      dusk,
      frame: 0,
      shown: {},
    }
    focus = [s.x, s.z, 28]
    ride.root.visible = true
    look.yaw = look.pitch = 0
    swing.t = -9
    hits = 0
    // tight, sharp shadows that follow you
    const sd = sun.position.clone().normalize(),
      right = new T.Vector3(0, 1, 0).cross(sd).normalize()
    Object.assign(saved, {
      sun: sun.position.clone(),
      target: sun.target.position.clone(),
      cam: { ...sun.shadow.camera },
      bias: sun.shadow.bias,
      normalBias: sun.shadow.normalBias,
      sd,
      right,
      upL: sd.clone().cross(right),
    })
    if (!sun.target.parent) scene.add(sun.target)
    // the shadow box is small now, so a quarter of the texels still gives sharper shadows than the map view
    shadowSize(2048)
    sun.shadow.bias = -0.0004
    sun.shadow.normalBias = 0.0015
    skyDome.visible = true
    glowMat.sizeAttenuation = true
    glowMat.needsUpdate = true
    pack.use(true)
    crowd.use(true)
    pacer.start()
    atmosphere()
    document.body.classList.add('driving')
    keysEl.classList.add('show')
    setTimeout(() => drive && keysEl.classList.remove('show'), 9000)
    pressed('drive', true)
    btn.textContent = 'เลิกขับ'
    placeName = ''
    lastFrame = ''
    // every shader is built, and one picture drawn, now at the click, not in the first seconds on the road
    renderer.compile(scene, chase)
    window.driveStep(1 / 60)
    flushFleets()
    renderer.render(scene, chase)
    if (pacer.soft) setTimeout(() => drive && tip('เบราว์เซอร์นี้ไม่ได้ใช้การ์ดจอ ภาพจึงช้า: เปิด “ใช้การเร่งกราฟิก” ในการตั้งค่าเบราว์เซอร์ แล้วเปิดใหม่', 12000), 1200)
  }
  function leave() {
    if (!drive) return
    const { x, z } = drive.mode === 'car' ? drive.body : drive.walker,
      yaw = drive.camYaw
    drive = null
    focus = null
    react(time, 0)
    sendHome()
    keys.clear()
    ride.root.visible = me.root.visible = false
    headLamp.visible = false
    skyDome.visible = false
    scene.fog = null
    sun.position.copy(saved.sun)
    sun.target.position.copy(saved.target)
    sun.target.updateMatrixWorld()
    Object.assign(sun.shadow.camera, { left: saved.cam.left, right: saved.cam.right, top: saved.cam.top, bottom: saved.cam.bottom, near: saved.cam.near, far: saved.cam.far })
    sun.shadow.camera.updateProjectionMatrix()
    sun.shadow.bias = saved.bias
    sun.shadow.normalBias = saved.normalBias
    shadowSize(4096)
    pacer.stop()
    glowMat.sizeAttenuation = false
    glowMat.needsUpdate = true
    renderer.setPixelRatio(min(2, devicePixelRatio))
    pack.use(false)
    crowd.use(false)
    audio?.ctx.suspend()
    document.body.classList.remove('driving')
    tip('', 0)
    pressed('drive', false)
    btn.textContent = 'ขับรถ'
    // back to the map, looking at where you stopped, facing the same way
    flyTo(x, z, max(view.zoom, 40))
    view.yaw = PI / 2 - yaw
    lastFrame = ''
  }
  // the browser took the graphics memory back (another tab, a sleeping laptop): pack the city again
  canvas.addEventListener('webglcontextrestored', () => {
    if (!pack) return
    pack.use(false)
    pack.drop()
    pack = null
    if (drive) {
      packCity()
      pack.use(true)
    }
  })
  const haze = new T.Fog(0xe6e1d3, 6, 25)
  atmosphere = () => {
    const u = skyDome.material.uniforms,
      k = chase.far / 26
    if (dusk) {
      u.uTop.value.set(0x0b1230)
      u.uHorizon.value.set(0x3b3554)
      u.uGlow.value.set(0xff7a3d)
      u.uDisc.value = 0
      u.uNight.value = 1
      haze.color.set(0x3b3554)
      haze.near = 3.5 * k
      haze.far = 22 * k
    } else {
      u.uTop.value.set(0x4b8fdc)
      u.uHorizon.value.set(0xe6e1d3)
      u.uGlow.value.set(0xfff1d2)
      u.uDisc.value = 1
      u.uNight.value = 0
      haze.color.set(0xe6e1d3)
      haze.near = 6 * k
      haze.far = 25 * k
    }
    scene.fog = haze
    headLamp.visible = dusk
    $('#drivesky').textContent = dusk ? '☀️' : '🌙'
  }

  // ---- per frame: physics steps, then the car, you, the camera, shadows, sky, sound and HUD ----
  const lerpAngle = (a, b, t) => a + ((((b - a + PI) % (2 * PI)) + 2 * PI) % (2 * PI) - PI) * t
  const v3 = new T.Vector3()
  // the height something is drawn at: exactly on the hill or the bridge, but eased over the edge of the asphalt
  function heightOf(c, x, z, ease) {
    const deck = deckUnder(x, z, c.g),
      base = deck ? deck.y - 0.15 * LV : max(0, meshAt(x, z)),
      rise = (deck ? deck.y : floorAt(x, z, c.road)) - base
    c.rise = c.rise == null ? rise : c.rise + (rise - c.rise) * ease
    return base + c.rise
  }
  window.tinyTown.drive = {
    keys,
    door,
    state: () =>
      drive && {
        mode: drive.mode,
        v: drive.body.vx * cos(drive.body.h) - drive.body.vz * sin(drive.body.h),
        h: drive.body.h,
        x: drive.body.x,
        z: drive.body.z,
        y: drive.body.g,
        deck: drive.body.deck ? drive.body.deck.sp.road : null,
        gear: drive.body.gear + 1,
        kmh: hypot(drive.body.vx, drive.body.vz) * MPU * 3.6,
        road: drive.body.road,
        traffic: Math.min(9, ...traffic.map((q) => hypot(q.car.o.position.x - drive.body.x, q.car.o.position.z - drive.body.z))),
        hits,
        slip: drive.body.slip,
        walker: drive.walker && { x: drive.walker.x, z: drive.walker.z, y: drive.walker.y, v: drive.walker.v },
        cells: pack?.cells(),
        moving: crowd.count,
        people: people.length,
        knocked: [walkers, shoppers].reduce((n, f) => n + f.units.filter((u) => u.knock && !u.knock.dive).length, 0),
        dived: [walkers, shoppers].reduce((n, f) => n + f.units.filter((u) => u.knock?.dive).length, 0),
        smooth: { fps: pacer.fps, late: pacer.late, script: pacer.script, gpu: pacer.gpu, level: pacer.level, every: pacer.every, beat: pacer.beat, card: pacer.card },
      },
    probe: (x, z) => ({ building: !!buildingAt(x, z), wet: wet(x, z), road: onRoad(x, z), outside: outside(x, z), deck: deckAt(x, z)?.y ?? null }),
    near: () => people.map((u) => [u.o.position.x, u.o.position.z, u.o.rotation.y]),
    // up: on the bridge over that spot, if there is one
    place: (x, z, h, up = false) => {
      if (!drive) return
      drive.body = newCar(x, z, h, (up && deckAt(x, z)?.y) || undefined)
      drive.camYaw = h
      drive.reach = drive.camY = null
    },
    quality: (r) => {
      pacer.pinned = r
      if (drive) pacer.apply()
    },
  }
  window.driveStep = function driveStep(step) {
    const d = drive
    // the frame's own timestamp (the same for everything drawn in it), not the moment this code happens to
    // run, which wobbles with the work done before it and shows as a jitter in the motion
    const now = step ? performance.now() : frameMs || performance.now(),
      frameDt = step ?? clamp((now - (d.last || now)) / 1000, 0, 0.1)
    d.last = now
    // smoothing that behaves the same at any frame rate
    const ease = (k) => 1 - Math.exp(-k * frameDt)
    if (d.dusk !== dusk) {
      d.dusk = dusk
      atmosphere()
    }
    const c = d.body
    d.frame++
    d.horn = keys.has('horn')
    if (d.frame % 3 === 1) nearTraffic(d.mode === 'foot' ? { ...d.walker } : { x: c.x, z: c.z, y: c.g })
    nearPeople(c)
    d.acc += frameDt
    let n = 0
    while (d.acc >= STEP && n < 40) {
      c.prev = [c.x, c.z, c.h]
      if (d.walker) d.walker.prev = [d.walker.x, d.walker.z, d.walker.h]
      carStep(c, STEP)
      if (people.length) hitPeople(c)
      if (d.mode === 'foot') footStep(d.walker, STEP, d.camYaw)
      d.acc -= STEP
      n++
    }
    if (n === 40) d.acc = 0
    if (people.length && d.mode === 'car') dodge(c)
    const t = c.prev ? clamp(d.acc / STEP, 0, 1) : 1
    const ip = (o) => (o.prev ? [mix(o.prev[0], o.x, t), mix(o.prev[1], o.z, t), lerpAngle(o.prev[2], o.h, t)] : [o.x, o.z, o.h])
    const [x, z, h] = ip(c)
    // the car on the road, pitched along the slope, the body on its springs
    c.y = heightOf(c, x, z, ease(14))
    const fx = cos(h),
      fz = -sin(h)
    d.slope += (atan2(groundY(x + fx * 0.05, z + fz * 0.05, c.g, c.road) - groundY(x - fx * 0.05, z - fz * 0.05, c.g, c.road), 0.1) - d.slope) * ease(16)
    const o = ride.root
    o.position.set(x, c.y, z)
    o.rotation.set(0, h, d.slope, 'YXZ')
    ride.body.rotation.set(c.roll, 0, c.pitch)
    for (const w of ride.wheels) {
      w.spin.rotation.z = c.spin
      w.pivot.rotation.y = w.front ? c.steer : 0
    }
    // brake lights, reversing lights, head lights at dusk
    const back = c.vx * fx + c.vz * fz < -0.01 && keys.has('down')
    ride.tailM.color.set(c.braking || (keys.has('down') && !back) ? 0xff2a1a : dusk ? 0x8a1410 : 0x4a0b0b)
    ride.revM.color.set(back ? 0xffffff : 0x777777)
    if (dusk) {
      headLamp.intensity = d.mode === 'car' ? 1.6 : 0.8
      headLamp.position.set(x + fx * 0.08, c.y + 0.03, z + fz * 0.08)
      headLamp.target.position.set(x + fx * 1.4, c.y - 0.05, z + fz * 1.4)
      headLamp.target.updateMatrixWorld()
    }
    // skid marks under the rear wheels while they slide
    if (c.slip > 0.07 && d.mode === 'car') {
      const gy = groundY(x, z, c.g, c.road) + 0.0008
      for (const [k, s] of [[0, 1], [1, -1]]) skidMark(k, x - fx * 0.05 + sin(h) * 0.035 * s, gy, z - fz * 0.05 + cos(h) * 0.035 * s, h)
    } else lastMark[0] = lastMark[1] = null
    // you, walking
    let px = x,
      pz = z,
      ph = h
    const who = d.mode === 'car' ? c : d.walker
    if (d.mode === 'foot') {
      const w = d.walker
      ;[px, pz, ph] = ip(w)
      me.root.position.set(px, groundY(px, pz, w.y), pz)
      me.root.rotation.set(0, ph, 0)
      const sw = sin(w.phase) * min(1, w.v / 0.05) * 0.7
      me.legs[0].rotation.z = sw
      me.legs[1].rotation.z = -sw
      me.arms[0].rotation.z = -sw * 0.8
      me.arms[1].rotation.z = sw * 0.8
      me.root.position.y += Math.abs(cos(w.phase)) * min(1, w.v / 0.05) * 0.002
      const close = hypot(w.x - c.x, w.z - c.z) < 0.16 && Math.abs(w.y - c.g) < 0.07
      if (close !== d.close) tip(close ? 'กด F เพื่อขึ้นรถ' : '', 0)
      d.close = close
    } else if (d.close) d.close = tip('', 0)
    focus[0] = px
    focus[1] = pz
    focus[2] = chase.far + 2
    // camera: behind you, swinging round after the way you move; a drag looks around and drifts back.
    // Placed straight from the smoothed angle and distance (no second chase of its own position, which lags
    // by a different amount each frame and makes the car wobble on screen)
    const speed = d.mode === 'car' ? hypot(c.vx, c.vz) : d.walker.v
    const moving = d.mode === 'car' ? speed > 0.05 : speed > 0.01
    let aim = ph
    if (d.mode === 'car' && speed > 0.15 && c.vx * fx + c.vz * fz > 0) aim = lerpAngle(h, atan2(-c.vz, c.vx), 0.5)
    if (d.mode === 'car' || moving) d.camYaw = lerpAngle(d.camYaw, aim, ease(d.mode === 'car' ? 2.5 + speed * 3 : 1.6))
    if (!look.drag && performance.now() - look.at > 1500 && moving) {
      look.yaw *= 1 - ease(2)
      look.pitch *= 1 - ease(2)
    }
    const lookBack = keys.has('back') ? PI : 0
    const yaw = d.camYaw + look.yaw + lookBack
    const [back0, up0] = d.mode === 'car' ? CAMS[camMode] : [0.11, 0.032]
    const dist = hypot(back0, up0) * camZoom * (d.mode === 'car' ? 1 + speed * 0.12 : 1),
      pitch = clamp(atan2(up0, back0) + look.pitch, -0.1, 1.35),
      flat = cos(pitch),
      dx = cos(yaw),
      dz = -sin(yaw)
    const pivotY = (d.mode === 'car' ? c.y : me.root.position.y) + (d.mode === 'car' ? 0.045 : 0.04),
      high = aloft(who)
    // pulled in (quickly, not in one jump) when a building or the wall of a ramp stands between you and the camera,
    // and kept low while a bridge is overhead, so that you still see your car under it
    let reach = dist,
      roof = Infinity
    for (let k = 1; k <= 10; k++) {
      const r = (dist * k) / 10,
        qx = px - dx * flat * r,
        qz = pz - dz * flat * r,
        qy = pivotY + sin(pitch) * r
      const b = buildingAt(qx, qz),
        over = high ? null : deckAt(qx, qz)
      if (over && over.up > CLEAR) roof = min(roof, ((over.y - 0.045 - pivotY) / r) * dist)
      if ((b && !b.post && qy < b.top + 0.01) || (over && over.up > STEP_UP && over.up <= CLEAR && qy < over.y)) {
        reach = max(0.05, (dist * (k - 1)) / 10)
        break
      }
    }
    d.reach = d.reach == null ? reach : d.reach + (reach - d.reach) * ease(reach < d.reach ? 22 : 2.5)
    const cx = px - dx * flat * d.reach,
      cz = pz - dz * flat * d.reach
    const under = high ? (deckUnder(cx, cz, who.g ?? who.y)?.y ?? max(0, meshAt(cx, cz))) : max(0, meshAt(cx, cz)),
      cy = max(pivotY + min(sin(pitch) * d.reach, (roof * d.reach) / dist), under + 0.012)
    d.camY = d.camY == null ? cy : d.camY + (cy - d.camY) * ease(cy < d.camY && roof < Infinity ? 20 : 12)
    // a knock swings the camera once and back; a soft, smooth rumble on rough ground
    const tt = now / 1000,
      since = performance.now() / 1000 - swing.t,
      kick = since < 1 ? swing.size * 0.016 * Math.exp(-6 * since) * sin(since * 22) : 0,
      rumble = d.mode === 'car' && !c.road ? min(speed, 1) * 0.0012 : 0
    chase.position.set(cx + swing.x * kick, d.camY - Math.abs(kick) * 0.4 + (sin(tt * 37) + sin(tt * 23.7)) * rumble, cz + swing.z * kick)
    v3.set(px + dx * 0.08, pivotY + 0.008, pz + dz * 0.08)
    chase.lookAt(v3)
    // wider on a tall (portrait) screen, and opening up with speed
    const portrait = clamp((1 - innerWidth / innerHeight) * 26, 0, 16)
    d.fov += (58 + portrait + (d.mode === 'car' ? min(1, speed / 1.1) * 16 : 0) - d.fov) * ease(3)
    chase.fov = d.fov
    chase.aspect = innerWidth / innerHeight
    chase.updateProjectionMatrix()
    chase.updateMatrixWorld()
    skyDome.position.copy(chase.position)
    skyDome.material.uniforms.uTime.value = time
    // the sun and its shadow follow you: a small box, so shadows close by are sharp (snapped to the
    // shadow map's texels so they do not shimmer as you move)
    const SB = 4.5,
      { sd, right, upL } = saved,
      texel = (2 * SB) / sun.shadow.mapSize.x
    v3.set(px + dx * 2, 0, pz + dz * 2)
    const sx = v3.x,
      sz = v3.z,
      ru = Math.round(v3.dot(right) / texel) * texel,
      rv = Math.round(v3.dot(upL) / texel) * texel,
      rw = v3.dot(sd)
    v3.copy(right).multiplyScalar(ru).addScaledVector(upL, rv).addScaledVector(sd, rw)
    sun.target.position.copy(v3)
    sun.position.copy(v3).addScaledVector(sd, 30)
    sun.target.updateMatrixWorld()
    const sc = sun.shadow.camera
    if (sc.right !== SB) {
      Object.assign(sc, { left: -SB, right: SB, top: SB, bottom: -SB, near: 1, far: 60 })
      sc.updateProjectionMatrix()
    }
    pack.look(chase, sx, sz, SB + 2.5, pacer.level > 3 ? 0.7 : 1)
    // lamp glows sized in metres now that the view is in perspective
    glowMat.size = 0.2
    // the map below follows you (for the labels and for when you leave)
    view.x = px
    view.z = pz
    view.yaw = PI / 2 - yaw
    // sound
    sound(c.rpm, d.mode === 'car' ? c.load : 0, d.mode === 'car' ? c.slip : 0, speed, d.horn, d.mode === 'car')
    // HUD: written only when a value changes, and the numbers at most a dozen times a second (each write makes the
    // page redo part of its layout)
    const kmh = Math.round(speed * MPU * 3.6),
      reversing = c.vx * fx + c.vz * fz < -0.01,
      gear = d.mode !== 'car' ? (keys.has('run') ? 'วิ่ง' : 'เดิน') : reversing ? 'R' : kmh === 0 ? 'N' : String(c.gear + 1),
      rpm = d.mode === 'car' ? Math.round(clamp((c.rpm - 600) / 6600, 0, 1) * 50) / 50 : 0,
      rush = Math.round(clamp((speed - 0.5) / 0.6, 0, 1) * 20) / 20
    const shown = d.shown
    if (shown.kmh !== kmh && (now - (shown.at || 0) > 75 || !kmh)) {
      speedEl.textContent = shown.kmh = kmh
      shown.at = now
    }
    if (shown.gear !== gear) gearEl.textContent = shown.gear = gear
    if (shown.rpm !== rpm) {
      rpmEl.style.transform = `scaleX(${(shown.rpm = rpm)})`
      if (shown.red !== rpm > 0.86) rpmEl.classList.toggle('red', (shown.red = rpm > 0.86))
    }
    if (shown.rush !== rush) rushEl.style.opacity = 0.35 + (shown.rush = rush) * 0.65
    if (pacer.level < 4 || d.frame % 2) drawRadar(px, pz, yaw - lookBack, ph, speed)
    if (d.frame % 20 === 0) whereAmI(px, pz, high ? who.deck.sp : null)
    if (d.frame % 30 === 0) writePerf()
  }
}
