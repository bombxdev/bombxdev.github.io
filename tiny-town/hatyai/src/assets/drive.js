// ---- drive mode, game style: you in the third person, on foot or at the wheel, chase camera, radar, engine sound ----
// Driving: W/↑ throttle, S/↓ brake then reverse, A D or ←/→ steer, Space handbrake (slides the tail).
// On foot: W A S D walk where the camera looks, Shift runs, Space jumps.
// F gets out, and into any vehicle you stand next to. Camera: click to look around with the mouse (Esc lets it go),
// or drag; wheel or V for the distance, C looks back. R repairs the car (on foot: brings it to you).
// On a motorcycle three honks in a row are a challenge to a race (race.js).
// 1 unit = MPU metres (about 42 m): speeds are in units per second, 1 u/s = 150 km/h
// the sky while driving: clear air (optics.js), clouds that drift, the sun by day and stars at dusk. It is drawn last, at
// the far end of the depth range, so only the part you really see is painted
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
    uniforms: { uGrain: { value: grain }, uNight: { value: 0 }, uTime: { value: 0 } },
    vertexShader: `varying vec3 vDir;
      void main() { vDir = position; gl_Position = (projectionMatrix * modelViewMatrix * vec4(position, 1.0)).xyww; }`,
    fragmentShader: `#include <fog_pars_fragment>
      uniform sampler2D uGrain; uniform float uNight, uTime;
      varying vec3 vDir;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      // heaps of cloud: round tops at every size
      float heap(vec2 p) {
        const mat2 turn = mat2(1.62, 1.18, -1.18, 1.62);
        p /= 64.0;
        float sum = 0.0, part = 0.5;
        for (int i = 0; i < 5; i++) {
          vec4 g = texture2D(uGrain, p);
          float n = i < 2 ? g.r : i < 4 ? g.g : g.b;
          sum += part * (i == 0 ? n : 1.0 - abs(2.0 * n - 1.0));
          p = turn * p + 0.31;
          part *= 0.52;
        }
        return sum;
      }
      void main() {
        vec3 d = normalize(vDir), col = skyTone(d);
        float s = max(dot(d, uSunWay), 0.0);
        col += vec3(40.0, 36.0, 30.0) * smoothstep(0.99985, 0.99996, s) * (1.0 - uNight);
        if (d.y > 0.0) {
          vec2 p = d.xz / (d.y + 0.14) * 1.1 + vec2(uTime * 0.011, uTime * 0.004);
          float n = heap(p), cover = smoothstep(0.545, 0.7, n) * smoothstep(0.015, 0.14, d.y);
          if (cover > 0.0) {
            // brighter on the side of the sun, grey-blue underneath, and with a silver edge in front of it
            float light = clamp(0.62 + (n - heap(p + uSunWay.xz * 0.16)) * 3.2 - (n - 0.6) * 0.9, 0.0, 1.0);
            vec3 day = mix(vec3(0.72, 0.8, 0.92), vec3(1.75, 1.68, 1.56), light) + uSunGlow * pow(s, 6.0) * (1.0 - cover);
            vec3 night = mix(uSkyTop * 1.6 + 0.02, uSkyEdge * 0.7 + uSunGlow * 0.8 * pow(max(dot(d, uGlowWay), 0.0), 2.0), light);
            col = mix(col, mix(day, night, uNight), cover * 0.94);
          }
          if (uNight > 0.0) {
            float star = step(0.9985, hash(floor(d.xz / (d.y + 0.3) * 160.0)));
            col += vec3(star) * uNight * (1.0 - cover) * smoothstep(0.1, 0.4, d.y) * 0.5;
          }
        }
        if (uAir.w > 0.0) col = uDeepInk; // (under water)
        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
      }`,
  }),
)
skyDome.renderOrder = 5
skyDome.frustumCulled = false
skyDome.visible = false
scene.add(skyDome)
{
  const keys = new Set(),
    taps = new Set() // pressed since the last step, even if they are already up again
  const KEYMAP = {
    KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right',
    Space: 'hand', ShiftLeft: 'run', ShiftRight: 'run', KeyC: 'back', KeyH: 'horn',
  }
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
    new T.MeshBasicMaterial({ color: 0x15130f, transparent: true, opacity: 0.38, depthWrite: false, side: T.DoubleSide, forceSinglePass: true, polygonOffset: true, polygonOffsetFactor: -2 }),
  )
  skids.frustumCulled = skids.visible = false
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
    skids.visible = true
    skidGeo.attributes.position.addUpdateRange(o, 12)
    skidGeo.attributes.position.needsUpdate = true
  }

  // ---- sound: engines (engine.js), tyres, wind, bumps and horns (Web Audio) ----
  let audio = null,
    muted = localStorage.getItem('tinyTownMute') === '1'
  // how loud: 0 .. 100, everything and the engines by themselves (70 is how it is meant; the button with the loudspeaker)
  const volume = { all: 70, engine: 70 }
  try {
    for (const [k, v] of Object.entries(JSON.parse(localStorage.getItem('tinyTownVolume')) || {})) if (k in volume && v >= 0 && v <= 100) volume[k] = v
  } catch {}
  const loudness = (k) => (volume[k] / 70) ** 1.7
  let dull = null
  // (a browser lets nothing be heard before the first touch or key, and phones fall silent when the page was out of sight)
  for (const e of ['pointerup', 'touchend', 'keydown']) addEventListener(e, () => drive && !startSeat && audio && audio.ctx.state !== 'running' && startAudio(), true)
  function startAudio() {
    if (audio) return audio.ctx.resume()
    const AC = window.AudioContext || window.webkitAudioContext
    if (!AC) return
    const ctx = new AC()
    const master = ctx.createGain(),
      // (many things at once: turned down gently together, instead of crackling)
      even = ctx.createDynamicsCompressor()
    Object.entries({ threshold: -15, knee: 14, ratio: 4, attack: 0.004, release: 0.2 }).forEach(([k, v]) => (even[k].value = v))
    master.gain.value = muted ? 0 : 0.55 * loudness('all')
    // (under water everything sounds dull)
    dull = ctx.createBiquadFilter()
    dull.type = 'lowpass'
    dull.frequency.value = 20000
    master.connect(dull)
    dull.connect(even)
    even.connect(ctx.destination)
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
    const tyreGain = gain(master),
      tyreBand = filter('bandpass', 1250, 5)
    loop().connect(tyreBand)
    tyreBand.connect(tyreGain)
    const engines = gain(master, loudness('engine')),
      road = roadNoise(ctx, master, noise)
    // (worked out soon, one after the other, not when the first one of a kind comes past)
    Object.keys(ENGINES).forEach((name, i) => setTimeout(() => engineLoop(ctx, name), 400 + i * 150))
    audio = { ctx, master, engines, tyreGain, road, noise, own: null, horn: null, others: [], beat: 0, last: 0 }
  }
  const HEAR = 1.6 // how far off you hear the others (about 65 m)
  function sound(c, foot, running, speed, horn) {
    if (!audio) return
    const { ctx, master, engines, tyreGain, others } = audio,
      t = ctx.currentTime,
      dt = clamp(t - audio.last, 0, 0.1),
      { name } = c.unit.kind
    audio.last = t
    // yours
    if (audio.own && (!running || audio.own.name !== name)) {
      audio.own.stop()
      audio.own = null
    }
    if (running) {
      audio.own ||= ownEngine(ctx, engines, name)
      audio.own.drive({ rpm: c.rpm, load: c.load, shift: c.shift, accel: c.accel || 0, speed, road: c.road }, dt, 1, t)
    }
    // and the nearest three of the others, going past
    if (audio.beat++ % 3 === 0) {
      const [x, z] = focus,
        far = (q) => hypot(q.car.o.position.x - x, q.car.o.position.z - z)
      if (audio.beat % 12 === 1) {
        for (const b of boatsNear(x, z, HEAR, c)) if (b.c && !b.unit.kind.paddle) b.heard ||= { car: b.unit, acc: 0.06, v: 0, boat: b }
        const near = [...awake, ...everyBoat().map((b) => b.heard).filter((q) => q && q.boat.c)]
          .filter((q) => q.car.visible && (!q.free || q.free.mad) && !q.wreck && far(q) < HEAR)
          .sort((p, q) => far(p) - far(q))
          .slice(0, 3)
        for (let i = others.length; i--; )
          if (!near.includes(others[i].q)) {
            others[i].voice.stop()
            others.splice(i, 1)
          }
        for (const q of near)
          if (!others.some((o) => o.q === q)) {
            const side = ctx.createStereoPanner ? ctx.createStereoPanner() : ctx.createGain()
            side.connect(engines)
            others.push({ q, side, voice: engineVoice(ctx, side, q.car.kind.name) })
          }
      }
      for (const { q, side, voice } of others) {
        if (q.boat) q.v = q.boat.v
        const p = q.car.o.position,
          dx = p.x - x,
          dz = p.z - z,
          d = hypot(dx, dz) || 1,
          h = q.car.o.rotation.y,
          // how fast it comes closer: higher as it comes, lower as it goes
          off = ((cos(h) * q.v - (foot ? 0 : c.vx)) * dx + (-sin(h) * q.v - (foot ? 0 : c.vz)) * dz) / d,
          v = Math.abs(q.v),
          top = [0.13, 0.26, 0.42, 0.65, 1.2].find((g) => v < g) || 1.2
        voice.set(v < 0.01 ? 0 : 0.14 + 0.44 * (v / top), clamp((q.acc || 0) / 0.13, 0, 1) * 0.8, (foot ? 0.62 : 0.34) / (1 + (d / 0.2) ** 2), t, v, 1 / (1 + clamp(off / 8.2, -0.2, 0.2)))
        side.pan?.setTargetAtTime(clamp((dx * sin(drive.camYaw) + dz * cos(drive.camYaw)) / max(d, 0.12), -1, 1) * 0.75, t, 0.05)
      }
    }
    tyreGain.gain.setTargetAtTime(foot ? 0 : clamp((c.slip - 0.06) * 0.9, 0, 0.15), t, 0.05)
    audio.road(foot ? 0 : speed, foot || c.road, t)
    if (horn) audio.horn ||= hornVoice(ctx, master, name)
    else if (audio.horn) {
      audio.horn.stop()
      audio.horn = null
    }
  }
  // a train near you: a low rumble, and two soft notes of its horn when it comes to a level crossing, or when you are in its way
  function trainSound(s, dt) {
    if (!audio) return
    const { ctx, engines, noise } = audio,
      t = ctx.currentTime,
      near = s.far < 4 && s.v > 0.01
    s.rest = max(0, (s.rest || 0) - dt)
    if (!near && !audio.train) return
    if (!audio.train) {
      const from = ctx.createBufferSource(),
        low = ctx.createBiquadFilter(),
        loud = ctx.createGain()
      from.buffer = noise
      from.loop = true
      from.playbackRate.value = 0.5
      low.type = 'lowpass'
      low.frequency.value = 150
      loud.gain.value = 0
      from.connect(low)
      low.connect(loud)
      loud.connect(engines)
      from.start()
      audio.train = { from, loud }
    }
    // (over the joints of the rails: two axles, two axles)
    const beat = (s.n / 0.45) % 1,
      knock = s.v > 0.06 && (beat < 0.1 || (beat > 0.22 && beat < 0.32)) ? 1.5 : 1
    audio.train.loud.gain.setTargetAtTime(near ? (0.34 * min(1, s.v / 0.3) * knock) / (1 + (s.far / 0.55) ** 2) : 0, t, 0.05)
    if (!near && audio.train.loud.gain.value < 0.001) {
      audio.train.from.stop()
      audio.train = null
      return
    }
    const [x, z] = focus,
      front = trains.cars[0],
      to = (x - front.x) * cos(front.h) - (z - front.z) * sin(front.h) - front.long,
      off = Math.abs((x - front.x) * sin(front.h) + (z - front.z) * cos(front.h))
    if (s.rest || !front.on || s.v < 0.05 || !(to > 0 && to < 2.6 && off < 0.09) && !trains.gates.some((g) => g.shut && hypot(g.x - front.x, g.z - front.z) < 2.6 && hypot(g.x - x, g.z - z) < 3)) return
    s.rest = 7
    for (const f of [277, 370]) {
      const o = ctx.createOscillator(),
        g = ctx.createGain()
      o.type = 'triangle'
      o.frequency.value = f
      g.gain.setValueAtTime(0.0001, t)
      g.gain.linearRampToValueAtTime(0.075 / (1 + s.far * 0.5), t + 0.08)
      g.gain.setValueAtTime(0.075 / (1 + s.far * 0.5), t + 0.75)
      g.gain.linearRampToValueAtTime(0.0001, t + 1.05)
      o.connect(g)
      g.connect(engines)
      o.start(t)
      o.stop(t + 1.1)
    }
  }
  // out of the game: everything falls silent
  function hush() {
    if (!audio) return
    audio.own?.stop()
    audio.horn?.stop()
    audio.train?.from.stop()
    audio.own = audio.horn = audio.train = null
    for (const { voice } of audio.others.splice(0)) voice.stop()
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
  function footfall(v) {
    if (!audio) return
    const { ctx, master, noise } = audio,
      t = ctx.currentTime,
      s = ctx.createBufferSource(),
      low = ctx.createBiquadFilter(),
      g = ctx.createGain()
    s.buffer = noise
    low.type = 'lowpass'
    low.frequency.value = 700 + v * 3500
    g.gain.setValueAtTime(0.05 + v * 0.55, t)
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.07)
    s.connect(low)
    low.connect(g)
    g.connect(master)
    s.start(t, Math.random())
    s.stop(t + 0.09)
  }
  // an arm or a leg through the air, and where it lands
  function swish(v) {
    puff('bandpass', 900 + v * 700, 0.09 + v * 0.06, 0.16, 0.05)
  }
  function thump(v) {
    puff('lowpass', 260 + v * 500, min(0.9, v * 1.5), 0.13)
    puff('bandpass', 1500, v * 0.28, 0.05)
  }
  function puff(type, tone, loud, long, rise = 0.002) {
    if (!audio || !(loud > 0.002)) return // (too soft to be heard, and nothing can grow to nothing at all)
    const { ctx, master, noise } = audio,
      t = ctx.currentTime,
      s = ctx.createBufferSource(),
      f = ctx.createBiquadFilter(),
      g = ctx.createGain()
    s.buffer = noise
    f.type = type
    f.frequency.value = tone
    g.gain.setValueAtTime(0.001, t)
    g.gain.exponentialRampToValueAtTime(loud, t + rise)
    g.gain.exponentialRampToValueAtTime(0.001, t + rise + long)
    s.connect(f)
    f.connect(g)
    g.connect(master)
    s.start(t, Math.random())
    s.stop(t + rise + long + 0.02)
  }
  // tyres that cannot hold on
  function squeal(loud) {
    if (!audio || loud < 0.004) return
    const { ctx, master, noise } = audio,
      t = ctx.currentTime,
      s = ctx.createBufferSource(),
      band = ctx.createBiquadFilter(),
      g = ctx.createGain(),
      long = 0.45 + Math.random() * 0.35,
      f = 1050 + Math.random() * 250
    s.buffer = noise
    band.type = 'bandpass'
    band.Q.value = 7
    band.frequency.setValueAtTime(f * 0.85, t)
    band.frequency.linearRampToValueAtTime(f * 1.12, t + long * 0.4)
    band.frequency.linearRampToValueAtTime(f * 0.9, t + long)
    g.gain.setValueAtTime(0.001, t)
    g.gain.linearRampToValueAtTime(loud, t + 0.06)
    g.gain.setValueAtTime(loud, t + long * 0.6)
    g.gain.linearRampToValueAtTime(0.0005, t + long)
    s.connect(band)
    band.connect(g)
    g.connect(master)
    s.start(t, Math.random())
    s.stop(t + long + 0.05)
  }
  // a crash: the thud, bent metal over it, and glass when it is bad
  crunch = (hard) => {
    if (!audio || hard < 0.03) return
    bump(min(0.4, hard * 0.8))
    const { ctx, master, noise } = audio,
      t = ctx.currentTime
    for (let i = 0; i < 3; i++) {
      const s = ctx.createBufferSource(),
        band = ctx.createBiquadFilter(),
        g = ctx.createGain(),
        at = t + i * (0.025 + Math.random() * 0.03)
      s.buffer = noise
      s.playbackRate.value = 0.7 + Math.random() * 0.6
      band.type = 'bandpass'
      band.frequency.value = 900 + Math.random() * 1900
      band.Q.value = 1.6
      g.gain.setValueAtTime(0, t)
      g.gain.setValueAtTime(min(0.55, hard * 1.7) / (1 + i * 0.6), at)
      g.gain.exponentialRampToValueAtTime(0.001, at + 0.16 + hard * 0.3)
      s.connect(band)
      band.connect(g)
      g.connect(master)
      s.start(at, Math.random())
      s.stop(at + 0.6)
    }
    if (hard < 0.18) return
    for (let i = 0; i < 6; i++) {
      const o = ctx.createOscillator(),
        g = ctx.createGain(),
        at = t + 0.05 + Math.random() * 0.35
      o.frequency.value = 2600 + Math.random() * 3800
      g.gain.setValueAtTime(0, t)
      g.gain.setValueAtTime(0.035, at)
      g.gain.exponentialRampToValueAtTime(0.0005, at + 0.12)
      o.connect(g)
      g.connect(master)
      o.start(at)
      o.stop(at + 0.14)
    }
  }
  // something falls into the water: the slap, the hollow under it, and what comes down again
  plop = (hard, x, z) => {
    const near = 1 / (1 + (focus ? hypot(x - focus[0], z - focus[1]) : 0) * 2.2)
    if (near < 0.15) return
    puff('bandpass', 620 + hard * 260, min(0.75, (0.12 + hard * 0.7) * near), 0.22 + hard * 0.35, 0.012)
    puff('lowpass', 240, min(0.8, hard * 0.9 * near), 0.3 + hard * 0.3, 0.02)
    puff('highpass', 2600, min(0.3, (0.03 + hard * 0.22) * near), 0.5 + hard * 0.8, 0.14)
  }
  // another one's horn: shorter, duller and fainter the further away it is
  toot = (away, name) => {
    if (!audio) return
    const { ctx, master } = audio,
      air = ctx.createBiquadFilter()
    air.type = 'lowpass'
    air.frequency.value = 5000 / (1 + away * 1.6)
    air.connect(master)
    hornVoice(ctx, air, name, 0.8 / (1 + away * 2.2), 0.97 + Math.random() * 0.06).stop(ctx.currentTime + 0.16 + Math.random() * 0.2)
  }
  // a note (the countdown, a mark passed): round and short, a little of the octave in it
  function note(f, after = 0, long = 0.2, loud = 0.1) {
    if (!audio) return
    const { ctx, master } = audio,
      t = ctx.currentTime + 0.01 + after
    for (const [k, part, type] of [[1, 1, 'triangle'], [2, 0.3, 'sine'], [3, 0.1, 'sine']]) {
      const o = ctx.createOscillator(),
        g = ctx.createGain()
      o.type = type
      o.frequency.value = f * k
      g.gain.setValueAtTime(0, t)
      g.gain.linearRampToValueAtTime(loud * part, t + 0.012)
      g.gain.setTargetAtTime(0, t + long * 0.45, long * 0.28)
      o.connect(g)
      g.connect(master)
      o.start(t)
      o.stop(t + long * 2.2)
    }
  }
  const fanfare = () => [[523, 0, 0.16], [659, 0.14, 0.16], [784, 0.28, 0.16], [1047, 0.42, 0.7], [784, 0.42, 0.7], [659, 0.42, 0.7]].forEach(([f, t, long]) => note(f, t, long, 0.11))
  // people who cheer: many voices at once, "oh" and "eh", rising and falling, and a whistle here and there
  function cheers(loud, long) {
    if (!audio) return
    const { ctx, master, noise } = audio,
      t = ctx.currentTime,
      all = ctx.createGain()
    all.gain.setValueAtTime(0.001, t)
    all.gain.linearRampToValueAtTime(loud * 0.5, t + 0.3)
    all.gain.setValueAtTime(loud * 0.5, t + long * 0.55)
    all.gain.linearRampToValueAtTime(0.001, t + long)
    all.connect(master)
    for (const [f, q, part, wobble] of [[520, 3.2, 1, 5.1], [840, 4, 0.75, 6.7], [1180, 5, 0.5, 4.3], [2350, 5, 0.22, 7.9]]) {
      const s = ctx.createBufferSource(),
        band = ctx.createBiquadFilter(),
        g = ctx.createGain(),
        lfo = ctx.createOscillator(),
        deep = ctx.createGain()
      s.buffer = noise
      s.loop = true
      band.type = 'bandpass'
      band.frequency.setValueAtTime(f * 0.9, t)
      band.frequency.linearRampToValueAtTime(f * 1.12, t + long * 0.4)
      band.frequency.linearRampToValueAtTime(f * 0.92, t + long)
      band.Q.value = q
      g.gain.value = part
      lfo.frequency.value = wobble
      deep.gain.value = part * 0.35
      lfo.connect(deep)
      deep.connect(g.gain)
      s.connect(band)
      band.connect(g)
      g.connect(all)
      s.start(t, Math.random())
      lfo.start(t)
      s.stop(t + long + 0.05)
      lfo.stop(t + long + 0.05)
    }
    for (let i = 0; i < 2 + long; i++) {
      const o = ctx.createOscillator(),
        g = ctx.createGain(),
        at = t + 0.15 + Math.random() * long * 0.7,
        f = 1900 + Math.random() * 700
      o.frequency.setValueAtTime(f, at)
      o.frequency.linearRampToValueAtTime(f * 1.35, at + 0.12)
      o.frequency.linearRampToValueAtTime(f * 0.95, at + 0.34)
      g.gain.setValueAtTime(0, at)
      g.gain.linearRampToValueAtTime(0.011 * loud, at + 0.04)
      g.gain.linearRampToValueAtTime(0, at + 0.36)
      o.connect(g)
      g.connect(master)
      o.start(at)
      o.stop(at + 0.4)
    }
  }
  function setMute(on) {
    muted = on
    localStorage.setItem('tinyTownMute', on ? '1' : '0')
    setVolume()
  }
  function setVolume() {
    if (audio) {
      audio.master.gain.value = muted ? 0 : 0.55 * loudness('all')
      audio.engines.gain.value = loudness('engine')
    }
    $('#drivemute').textContent = muted || !volume.all ? '🔇' : volume.all < 40 ? '🔉' : '🔊'
    soundEl.querySelector('button').textContent = muted ? 'เปิดเสียง' : 'ปิดเสียงทั้งหมด'
    for (const bar of soundEl.querySelectorAll('input')) bar.value = volume[bar.dataset.v]
  }

  // ---- HUD: radar, speedometer with gear and rev bar, street name, buttons, touch controls ----
  let letGoAll = null
  const ICONS = {
    car: 'M3 16V13.2L4.8 12.3 7 8.2H14.8L18.3 12.3 21 13.2V16H18.9M15.1 16H8.9M5.1 16H3M11.2 8.2V12.3M4.8 12.3H18.3M5.1 16a1.9 1.9 0 1 0 3.8 0a1.9 1.9 0 1 0-3.8 0M15.1 16a1.9 1.9 0 1 0 3.8 0a1.9 1.9 0 1 0-3.8 0',
    boat: 'M2.6 13.6H21.4L18.6 18.4H5.8ZM6.6 13.6V8.6M17 13.6V8.6M4.8 8.6H18.8',
    horn: 'M4 10V14H7.5L14.5 18.5V5.5L7.5 10ZM17.3 9.3Q18.9 12 17.3 14.7M19.8 7Q22.6 12 19.8 17',
    hand: 'M12 5.5A6.5 6.5 0 1 0 12.01 5.5M10.4 15.5V8.5H12.7A2.1 2.1 0 0 1 12.7 12.8H10.4M4.3 5.5Q1 12 4.3 18.5M19.7 5.5Q23 12 19.7 18.5',
    fix: 'M14.8 5.2A4.3 4.3 0 0 0 9.5 10.8L4 16.3 7.7 20 13.2 14.5A4.3 4.3 0 0 0 18.8 9.2L16.2 11.8 13.2 11 12.3 8Z',
    lift: 'M7 20.5a3.6 3.6 0 1 0-.01 0M17.5 9.6a3.3 3.3 0 1 0-.01 0M7 16.9L10.6 9.9 14.4 5.4M10.6 9.9L6 8.6M13.6 3.2L16.9 6.4M12.6 20.5H21',
    sink: 'M12 4V15.5M6.8 10.5L12 15.7 17.2 10.5M4 20.2Q6 18.4 8 20.2T12 20.2T16 20.2T20 20.2',
    jump: 'M12 16V4.5M6.8 9.5L12 4.3 17.2 9.5M5.5 20.2H18.5',
    fist: 'M6.5 11V8.2A1.45 1.45 0 0 1 9.4 8.2V7.3A1.45 1.45 0 0 1 12.3 7.3V7.6A1.45 1.45 0 0 1 15.2 7.6V8.4A1.4 1.4 0 0 1 18 8.4V13.5Q18 19 12.7 19H11.2Q7.6 19 6 15.6L5 12.9Q4.5 10.9 6.4 10.9H11.3A1.65 1.65 0 0 1 11.3 14.2H9.2M9.4 8.2V10.9M12.3 7.6V11M15.2 8.4V11',
    kick: 'M9 3.5V9.8Q9 11.3 7 12.2 4.3 13.3 4.3 15.7V17H19.7V15.4Q19.7 13.1 17 12.6 15 12.2 15 10.3V3.5M4.3 17V19.5H19.7V17',
    rod: 'M4 20.5L19 3.5M19 3.5V12.2M19 12.2A1.7 1.7 0 1 0 19.01 12.2M19 15.6V17.2A2.2 2.2 0 0 1 14.7 17.6',
    full: 'M4 9V4H9M15 4H20V9M20 15V20H15M9 20H4V15',
    rungs: 'M8 3.5V20.5M16 3.5V20.5M8 7H16M8 11H16M8 15H16M8 19H16',
    spot: 'M12 21Q5.5 14.4 5.5 9.6A6.5 6.5 0 0 1 18.5 9.6Q18.5 14.4 12 21ZM12 7.2A2.4 2.4 0 1 0 12.01 7.2',
    folk: 'M9 4.6A3.3 3.3 0 1 0 9.01 4.6M2.8 19.4Q2.8 13.8 9 13.8T15.2 19.4M16.2 5.4A2.8 2.8 0 1 1 15.6 10.6M17.6 13.9Q21.4 14.6 21.4 19',
  }
  const icon = (name) => `<svg viewBox="0 0 24 24"><path d="${ICONS[name]}"/></svg>`
  const hud = document.createElement('div')
  hud.id = 'drivehud'
  hud.innerHTML = `<canvas id="radar" width="400" height="400" title="แตะเพื่อเริ่มใหม่ที่อื่น (T)"></canvas><button id="drivespot" aria-label="เริ่มใหม่ที่อื่น" title="เริ่มใหม่ที่อื่น (T)">${icon('spot')}</button><button id="driveclub" aria-label="เล่นออนไลน์ / รายชื่อผู้เล่น" title="เล่นออนไลน์ (O) · รายชื่อผู้เล่น (Tab)">${icon('folk')}<b></b></button>
    <div class="place"><div class="street"><b></b><em></em></div><small></small><div class="next"><i>แยกหน้า</i><b></b><span></span></div></div>
    <div class="speed"><b>0</b><small>กม./ชม.</small><i>1</i><span class="rpm"><span></span></span></div>
    <div class="top"><button id="drivefull" title="เต็มจอ">${icon('full')}</button><button id="driveperf" title="ความลื่นของภาพ (P)">📶</button><button id="drivesky" title="กลางวัน/แสงเย็น (N)">🌙</button><button id="drivemute" title="เสียง (M ปิด/เปิด)">🔊</button><button id="drivecam" title="ระยะกล้อง (V)">🎥</button><button id="driveexit" title="ออกจากโหมดขับ (Esc)">ออก</button></div>
    <div class="keys"><b>รถ</b> W/↑ เร่ง · S/↓ เบรก/ถอย · A D เลี้ยว · Space เบรกมือ (ดริฟต์) · E แตร · R ซ่อม/ตั้งรถ<br><b>มอเตอร์ไซค์</b> W + Shift ค้าง = ยกล้อ (ผ่อน W หรือแตะ S กันหงายหลัง) · บีบแตร (E) 3 ครั้งติดกัน = ท้าแข่งกับคนแถวนั้น<br><b>F</b> ลงรถ / ขึ้นรถ (คันไหนก็ได้ที่ยืนใกล้ ๆ)<br><b>เรือ</b> F ลงเรือ (ที่ท่าน้ำ ริมตลิ่ง หรือว่ายไปหา) / ขึ้นฝั่ง · W S A D ขับหรือพาย<br><b>เดิน</b> W A S D · Shift วิ่ง · Space กระโดด / ปีนขึ้นรถ · E ต่อย · Q เตะ (บนหลังคา: กระทืบ) · R เรียกรถมาหา<br><b>ปีน</b> Space ตรงกันสาดหรือหลังคาเตี้ย = เกาะแล้วดึงตัวขึ้น · F ที่บันไดลิง = ไต่ (W ขึ้น · S ลง · Shift เร็ว · Space ปล่อยมือ) · บันไดเหล็กเดินขึ้นได้เลย<br><b>ว่ายน้ำ</b> W A S D · Shift ฟรีสไตล์ · Space ดำน้ำ · ใต้น้ำ: Space ขึ้น · C ลงลึก<br><b>ตกปลา</b> ยืนริมน้ำแล้วกด G · Space ค้างแล้วปล่อย = เหวี่ยง · ทุ่นจม = Space ตวัด · Space ค้าง = ยกคัน · A D พาปลา<br><b>กล้อง</b> คลิกแล้วเลื่อนเมาส์มองรอบ (Esc ปล่อยเมาส์) · ล้อเมาส์/V ระยะ · C มองหลัง · P ดูความลื่น<br><b>T</b> หรือคลิกเรดาร์ เริ่มใหม่ที่อื่น / เปลี่ยนรถ<br><b>เล่นกับเพื่อน</b> O สร้างห้อง/เข้าห้อง · Tab รายชื่อผู้เล่น</div>
    <div class="perf"></div>
    <div class="sounds"><label>เสียงทั้งหมด<input type="range" min="0" max="100" data-v="all"></label><label>เสียงเครื่องยนต์<input type="range" min="0" max="100" data-v="engine"></label><button type="button"></button></div>
    <div class="tip"></div>
    <div class="life"><i></i></div>
    <div class="life breath"><i></i></div>
    <div class="feat"></div>
    <div class="rush"></div>
    <div class="stick"><div class="base"><i></i><i></i><i></i><i></i><b></b></div></div>
    <div class="acts">
      <div class="car row"><button data-a="reset" class="call">${icon('fix')}ซ่อมรถ</button><button data-k="hand">${icon('hand')}เบรกมือ</button><button data-k="lift">${icon('lift')}ยกล้อ</button><button data-k="horn">${icon('horn')}แตร</button><button data-a="door">${icon('car')}ลงรถ</button></div>
      <div class="car pedals"><button data-pedal="down" class="brake"><b>เบรก</b><small>ถอย</small></button><button data-pedal="up" class="gas"><b>เร่ง</b></button></div>
      <div class="foot fish"><button data-a="fish">${icon('rod')}<span>ตกปลา</span></button></div>
      <div class="foot blows"><button data-a="car" class="get">${icon('car')}<span>ขึ้นรถ</span></button><button data-a="kick">${icon('kick')}เตะ</button><button data-a="punch">${icon('fist')}ต่อย</button><button data-k="hand">${icon('jump')}กระโดด</button><button data-k="back" class="sink">${icon('sink')}ลงลึก</button></div>
    </div>`
  document.body.append(hud)
  const speedEl = hud.querySelector('.speed b'),
    gearEl = hud.querySelector('.speed i'),
    rpmEl = hud.querySelector('.rpm span'),
    rushEl = hud.querySelector('.rush'),
    placeEl = hud.querySelector('.place'),
    tipEl = hud.querySelector('.tip'),
    keysEl = hud.querySelector('.keys'),
    perfEl = hud.querySelector('.perf'),
    soundEl = hud.querySelector('.sounds'),
    radar = hud.querySelector('#radar'),
    rctx = radar.getContext('2d')
  // on a phone there are no keys to name in the hints, but buttons
  const touch = matchMedia('(pointer: coarse)').matches,
    callEl = hud.querySelector('[data-a="reset"]'),
    getEl = hud.querySelector('[data-a="car"]'),
    lifeEl = hud.querySelector('.life'),
    breathEl = hud.querySelector('.breath'),
    jumpEl = hud.querySelector(".blows [data-k='hand']"),
    fishBtn = hud.querySelector('.acts .fish'),
    doorEl = hud.querySelector('[data-a="door"]')
  // ---- the phone's controls, as in the racing games: a lever under the left thumb (it steers, and on foot you walk with
  // it: a little way out you walk, all the way out you run), the pedals under the right one, on foot jump, punch and kick
  const stick = { x: 0, y: 0, turn: 0, id: null, n: 0 } // x: to the right, y: up, together 1 at most; n counts the pushes
  const zone = hud.querySelector('.stick'),
    base = zone.querySelector('.base'),
    knob = base.querySelector('b'),
    pedals = hud.querySelector('.pedals'),
    feet = new Map() // finger -> the pedal it is on
  {
    const REACH = 46 // how far the knob goes (px)
    let cx = 0,
      cy = 0
    const draw = () => (knob.style.transform = `translate(${(stick.x * REACH).toFixed(1)}px,${(-stick.y * REACH).toFixed(1)}px)`)
    const push = (e) => {
      let dx = (e.clientX - cx) / REACH,
        dy = (cy - e.clientY) / REACH,
        far = hypot(dx, dy)
      if (far > 1.5) {
        // a thumb that wandered off takes the lever with it, so that the way back is never long
        cx += dx * (1 - 1.5 / far) * REACH
        cy -= dy * (1 - 1.5 / far) * REACH
        dx *= 1.5 / far
        dy *= 1.5 / far
        far = 1.5
        carry()
      }
      // the wheel: finer near the middle
      const side = clamp((Math.abs(dx) - 0.07) / 0.93, 0, 1)
      stick.turn = Math.sign(dx) * side ** 1.35
      stick.x = dx / max(1, far)
      stick.y = dy / max(1, far)
      draw()
    }
    const rest = { x: 0, y: 0 },
      carry = () => (base.style.transform = `translate(${(cx - rest.x).toFixed(1)}px,${(cy - rest.y).toFixed(1)}px)`)
    zone.onpointerdown = (e) => {
      if (stick.id !== null) return
      zone.setPointerCapture(e.pointerId)
      base.style.transform = ''
      const r = base.getBoundingClientRect()
      rest.x = r.left + r.width / 2
      rest.y = r.top + r.height / 2
      // it comes to the thumb, wherever that lands
      cx = max(e.clientX, 40)
      cy = min(e.clientY, innerHeight - 34)
      stick.id = e.pointerId
      stick.n++
      carry()
      zone.classList.add('on')
      push(e)
    }
    zone.onpointermove = (e) => e.pointerId === stick.id && push(e)
    const up = (e) => {
      if (e && e.pointerId !== stick.id) return
      Object.assign(stick, { x: 0, y: 0, turn: 0, id: null })
      zone.classList.remove('on')
      base.style.transform = ''
      draw()
    }
    zone.onpointerup = zone.onpointercancel = zone.onlostpointercapture = up
    // the pedals: a thumb may slide from one to the other without being lifted
    let boxes = []
    const step = (e) => {
      let best = null,
        near = Infinity
      for (const [b, r] of boxes) {
        const d = hypot(max(r.left - e.clientX, 0, e.clientX - r.right), max(r.top - e.clientY, 0, e.clientY - r.bottom))
        if (d < near) [best, near] = [b, d]
      }
      if (feet.get(e.pointerId) === best) return
      feet.set(e.pointerId, best)
      press()
    }
    const press = () => {
      const down = new Set(feet.values())
      for (const b of pedals.children) {
        b.classList.toggle('on', down.has(b))
        down.has(b) ? keys.add(b.dataset.pedal) : keys.delete(b.dataset.pedal)
      }
    }
    pedals.onpointerdown = (e) => {
      pedals.setPointerCapture(e.pointerId)
      boxes = [...pedals.children].map((b) => [b, b.getBoundingClientRect()])
      step(e)
    }
    pedals.onpointermove = (e) => feet.has(e.pointerId) && step(e)
    pedals.onpointerup = pedals.onpointercancel = pedals.onlostpointercapture = (e) => feet.delete(e.pointerId) && press()
    // the other buttons: held ones, and those that do something at once
    for (const b of hud.querySelectorAll('[data-k], [data-a]')) {
      const { k, a } = b.dataset
      b.onpointerdown = (e) => {
        b.setPointerCapture(e.pointerId)
        b.classList.add('on')
        if (k) keys.add(k)
        else if (a === 'punch' || a === 'kick') fight(a)
        if (k === 'horn') honked()
      }
      b.onpointerup = b.onpointercancel = b.onlostpointercapture = () => {
        b.classList.remove('on')
        if (k) keys.delete(k)
      }
    }
    letGoAll = () => {
      up()
      feet.clear()
      press()
      for (const b of hud.querySelectorAll('.acts .on')) b.classList.remove('on')
      keys.clear()
    }
    hud.addEventListener('contextmenu', (e) => e.preventDefault())
  }
  doorEl.onclick = () => door()
  callEl.onclick = () => reset()
  // near a vehicle you get in; with none about you call your own
  getEl.onclick = () => (getEl.dataset.does === 'call' ? reset() : door())
  fishBtn.firstElementChild.onclick = () => goFish()
  $('#driveexit').onclick = () => sure() && leave()
  radar.onclick = $('#drivespot').onclick = () => (hunt.on() ? hunt.map() : chooseStart())
  $('#driveclub').onclick = () => (club.room ? club.pin(!club.pinned) : club.open())
  $('#drivemute').onclick = () => soundEl.classList.toggle('show')
  soundEl.querySelector('button').onclick = () => setMute(!muted)
  for (const bar of soundEl.querySelectorAll('input')) {
    bar.oninput = () => {
      volume[bar.dataset.v] = +bar.value
      localStorage.setItem('tinyTownVolume', JSON.stringify(volume))
      muted ? setMute(false) : setVolume()
    }
    // (else the arrow keys would move it while you drive)
    bar.onchange = bar.onpointerup = () => bar.blur()
  }
  addEventListener('pointerdown', (e) => e.target.closest?.('.sounds, #drivemute') || soundEl.classList.remove('show'), true)
  $('#drivecam').onclick = () => cycleCam()
  $('#drivesky').onclick = () => light(!dusk)
  $('#driveperf').onclick = () => showPerf()
  // the whole screen for the game, where a phone's browser allows it (in a frame of our own page: fit.js)
  const page = (() => {
    try {
      return top.document.documentElement ? top.document : document
    } catch {
      return document
    }
  })()
  if (!touch || !page.fullscreenEnabled) $('#drivefull').remove()
  else $('#drivefull').onclick = () => (page.fullscreenElement ? page.exitFullscreen() : page.documentElement.requestFullscreen({ navigationUI: 'hide' })).catch(() => {})
  setMute(muted)
  const btn = document.createElement('button')
  btn.id = 'drive'
  btn.title = 'ขับรถชมเมือง (มุมมองบุคคลที่ 3)'
  btn.textContent = 'ขับรถ'
  // the car, its speeds and the camera are sized in real metres: offered on a true-scale town only
  if (REAL) $('nav').insertBefore(btn, $('#pause'))
  const net = document.createElement('button')
  net.id = 'online'
  net.title = 'สร้างห้องหรือเข้าห้อง แล้วเล่นกับเพื่อนในเมืองเดียวกัน'
  net.textContent = 'ออนไลน์'
  net.onclick = () => (club.room ? club.back() : club.open())
  if (REAL) $('nav').insertBefore(net, $('#pause'))
  // (a click by a script, as the tests make it, goes straight in, right where the map looks)
  btn.onclick = (e) => (drive ? leave() : e.isTrusted ? chooseStart() : enter())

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
      `ความละเอียด ${lens.film.width}×${lens.film.height} บนจอ ${size.x}×${size.y} (${pacer.level < 0 ? `ละเอียดขึ้น ${-pacer.level}` : `ลดลง ${pacer.level}`} ขั้น)`,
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
    for (const { pts: now, plan: pts = now } of fps) {
      g.moveTo(pts[0][0], pts[0][1])
      for (let n = 1; n < pts.length; n++) g.lineTo(pts[n][0], pts[n][1])
      g.closePath()
    }
    g.fill()
    // ponds, the lake and the river between its real banks
    g.fillStyle = '#3c9cc4'
    for (const { points, holes, box: b } of pools) {
      if (b[0] > (i + 1) * RT || b[1] < i * RT || b[2] > (j + 1) * RT || b[3] < j * RT) continue
      g.beginPath()
      for (const ring of [points, ...(holes || [])]) {
        ring.forEach(([x, z], n) => (n ? g.lineTo(x, z) : g.moveTo(x, z)))
        g.closePath()
      }
      g.fill('evenodd')
    }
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
    // the piers where boats lie
    g.fillStyle = '#a9ecff'
    g.strokeStyle = '#17323f'
    g.lineWidth = 0.035
    for (const p of piers) {
      const x = p.x + p.s * 0.06,
        z = p.z + p.c * 0.06
      if (x < i * RT - 0.2 || x > (i + 1) * RT + 0.2 || z < j * RT - 0.2 || z > (j + 1) * RT + 0.2) continue
      g.beginPath()
      g.arc(x, z, 0.085, 0, 2 * PI)
      g.stroke()
      g.fill()
    }
    rtiles.set(key, t)
    if (rtiles.size > 80) rtiles.delete(rtiles.keys().next().value)
    return t
  }
  const mark = { x: 0, z: 0, c: '#ff5a3c' }
  function drawRadar(px, pz, camYaw, heading, speed, car) {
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
    if (race) drawCourse(rctx, px, pz, reach)
    if (party.under) party.under(rctx, 1 / k)
    rctx.setTransform(1, 0, 0, 1, 0, 0)
    // landmarks: a dot, held on the rim when it is beyond the radar's reach
    const cr = cos(rot),
      sr = sin(rot)
    if (car) Object.assign(mark, { x: car.x, z: car.z })
    for (const b of car || race || party.dots.length ? [...blips, ...raceDots(), ...party.dots, ...(car ? [mark] : [])] : blips) {
      let u = ((b.x - px) * cr - (b.z - pz) * sr) * k,
        v = ((b.x - px) * sr + (b.z - pz) * cr) * k
      const d = hypot(u, v)
      if (d > (R - 14) * 4 && !b.pal) continue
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
    // on foot: where there is a way up onto a roof
    if (car) {
      rctx.lineCap = 'round'
      for (const pass of [['#1c2622', 9], ['#ffd34d', 4]]) {
        ;[rctx.strokeStyle, rctx.lineWidth] = pass
        rctx.beginPath()
        for (const q of ascents.near) {
          const u = R + ((q.x - px) * cr - (q.z - pz) * sr) * k,
            v = R + ((q.x - px) * sr + (q.z - pz) * cr) * k
          if (hypot(u - R, v - R) > R - 20) continue
          if (q.kind === 'ladder') {
            for (const s of [-6, 6]) rctx.moveTo(u + s, v - 11), rctx.lineTo(u + s, v + 11)
            for (const s of [-5, 1, 7]) rctx.moveTo(u - 6, v + s), rctx.lineTo(u + 6, v + s)
          } else for (const [i, a, b] of [[0, -11, 9], [1, -4, 9], [1, -4, 3], [1, 3, 3], [1, 3, -3], [1, 10, -3], [1, 10, -10]]) i ? rctx.lineTo(u + a, v + b) : rctx.moveTo(u + a, v + b)
        }
        rctx.stroke()
      }
      rctx.lineCap = 'butt'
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
  // [the street, the place nearest to it]
  function whereIs(x, z, deck) {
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
    const dip = !deck && dips.find((d) => depthIn(d, x, z) > 0.012),
      street = deck ? deck.name || deckOf.get(deck.pair)?.name || town.roadNames?.[deck.road] || '' : dip ? dip.name : ri >= 0 ? town.roadNames[ri] : ''
    return [street, area]
  }
  function whereAmI(x, z, deck) {
    const [street, area] = whereIs(x, z, deck)
    streetNow = street
    const name = street + '|' + area
    if (name === placeName) return
    placeName = name
    placeEl.querySelector('.street b').textContent = street || area
    placeEl.querySelector('.street em').textContent = town.roadEnglish?.[street] || ''
    placeEl.querySelector('small').textContent = street && area ? 'ใกล้ ' + area : ''
    placeEl.querySelector('.street').classList.toggle('sign', !!street)
    placeEl.classList.toggle('show', !!(street || area))
  }
  // the next street that crosses yours, and how far it is
  let streetNow = '',
    nextShown = ''
  const nextEl = placeEl.querySelector('.next')
  function whatsNext(x, z, h) {
    const c = streetNow ? crossingAhead(x, z, h, streetNow) : null,
      away = c ? max(10, Math.round((c.away * MPU) / 10) * 10) : 0,
      names = c ? c.names.slice(0, 2).join(' / ') : '',
      text = names && names + '|' + away
    if (text === nextShown) return
    nextShown = text
    nextEl.classList.toggle('show', !!names)
    if (!names) return
    const [i, b, span] = nextEl.children
    if (b.textContent !== names) b.textContent = names
    span.textContent = away + ' ม.'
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
  const look = { yaw: 0, pitch: 0, at: 0, drag: null, locked: false, freed: -9e9 }
  function turnView(dx, dy, k) {
    look.yaw -= dx * k
    look.pitch = clamp(look.pitch + dy * k * 0.7, -1, 1)
    look.at = performance.now()
  }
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
    if (look.locked) return
    canvas.setPointerCapture(e.pointerId)
    look.drag = { id: e.pointerId, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t: performance.now() }
  })
  capture('pointermove', (e) => {
    if (!look.drag || look.drag.id !== e.pointerId) return
    turnView(e.clientX - look.drag.x, e.clientY - look.drag.y, 0.006)
    look.drag.x = e.clientX
    look.drag.y = e.clientY
  })
  // a click (not a drag): from now on the mouse alone turns the view, until Esc
  capture('pointerup', (e) => {
    const g = look.drag
    look.drag = null
    if (g && e.pointerType === 'mouse' && e.button === 0 && hypot(e.clientX - g.x0, e.clientY - g.y0) < 4 && performance.now() - g.t < 400)
      try {
        canvas.requestPointerLock?.()?.catch?.(() => {})
      } catch {}
  })
  for (const t of ['pointercancel', 'lostpointercapture']) capture(t, () => (look.drag = null))
  // and its buttons are your fist and your foot
  document.addEventListener('mousedown', (e) => {
    if (!drive || !look.locked || e.button === 1) return
    // (or, with a pole in your hand, what lifts it)
    if (!fishing) fight(e.button ? 'kick' : 'punch')
    else if (!e.button) {
      keys.add('hand')
      taps.add('hand')
    }
  })
  document.addEventListener('mouseup', (e) => fishing && !e.button && keys.delete('hand'))
  document.addEventListener('mousemove', (e) => {
    if (drive && look.locked) turnView(clamp(e.movementX, -160, 160), clamp(e.movementY, -160, 160), 0.0026)
  })
  document.addEventListener('pointerlockchange', () => {
    const on = document.pointerLockElement === canvas
    if (on && !drive) return document.exitPointerLock()
    if (on) tip('เลื่อนเมาส์เพื่อมองรอบ ๆ · กด Esc ปล่อยเมาส์', 2600)
    else look.freed = performance.now()
    look.locked = on
  })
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
      // who is here, as long as it is held (club.js)
      if (e.code === 'Tab') return e.preventDefault(), e.repeat || club.tab(true)
      if (e.code === 'Escape') {
        // the first Esc only lets go of the mouse
        if (look.locked) return document.exitPointerLock()
        if (hunt.key('Escape') || club.esc()) return
        return performance.now() - look.freed < 500 || fishKey('Escape') ? undefined : race ? quitRace() : sure() && leave()
      }
      if (e.repeat && !KEYMAP[e.code]) return
      if (fishKey(e.code)) return e.preventDefault()
      if (hunt.key(e.code)) return e.preventDefault()
      if (e.code === 'KeyO') return club.room ? club.pin(!club.pinned) : club.open()
      if (e.code === 'KeyG') return goFish()
      if (e.code === 'Enter' && race?.shown.card) nextRace('again')
      else if (e.code === 'KeyF' || e.code === 'Enter') door()
      else if (e.code === 'KeyE' && drive.mode === 'foot') fight('punch')
      else if (e.code === 'KeyQ') fight('kick')
      else if (e.code === 'KeyV') cycleCam()
      else if (e.code === 'KeyM') setMute(!muted)
      else if (e.code === 'KeyN') light(!dusk)
      else if (e.code === 'KeyR') reset()
      else if (e.code === 'KeyP') showPerf()
      else if (e.code === 'KeyT') chooseStart()
      else if (e.code === 'Slash' || e.key === '?') keysEl.classList.toggle('show')
      const k = e.code === 'KeyE' && drive.mode === 'car' ? 'horn' : KEYMAP[e.code]
      if (k) {
        if (k === 'horn' && !e.repeat) honked()
        keys.add(k)
        taps.add(k)
        e.preventDefault()
      }
    },
    true,
  )
  addEventListener('keyup', (e) => {
    const k = e.code === 'KeyE' ? 'horn' : KEYMAP[e.code]
    if (k) keys.delete(k)
    if (e.code === 'Tab') club.tab(false)
  })
  addEventListener('blur', () => (letGoAll(), club.tab(false)))
  // out of the town in the middle of a match: only if you mean it
  let asked = -9e9
  function sure() {
    if (!hunt.on() || performance.now() - asked < 3200) return true
    asked = performance.now()
    tip(`${touch ? 'แตะ “ออก”' : 'กด Esc'} อีกครั้งเพื่อกลับไปหน้าแผนที่ · ออกไปนานเกิน ${GONE} วินาทีถือว่าหลุดจากเกม`, 3200)
    return false
  }

  // ---- physics: fixed small steps (smooth at any frame rate), drawn between the last two steps ----
  const STEP = 1 / 120
  const GEARS = [0.3, 0.5, 0.72, 0.95, 1.2, 1.9], // a car's gears: the top speed of each (the last one only to roll along in)
    PULLS = 4, // the highest one it pulls in
    PULL = [0.36, 0.27, 0.2, 0.15, 0.115], // and its pull at peak torque (u/s²)
    BRAKE = 0.45,
    REV_MAX = 0.24
  // the vehicle you drive: a body (bodies.js) with an engine, gears and springs.
  // g: the height of the road (or bridge, or grass) under it; y: the same, eased over kerbs, for drawing;
  // daze: how much a crash has upset it (the tyres have lost their hold), 1 .. 0
  function newCar(unit, x, z, h, g = floorAt(x, z)) {
    return Object.assign(bodyOf(unit, x, z, h, g), { mine: true, y: g, rise: null, steer: 0, gear: 0, shift: 0, rpm: 850, load: 0, slip: 0, road: true, pitch: 0, lean: 0, pv: 0, rv: 0, accel: 0, lat: 0, braking: false, daze: 0, prev: null, was: [0, 0] })
  }
  let traffic = []
  function nearTraffic({ x, z, y }) {
    traffic = []
    for (const ln of lanes) {
      if (!nearFocus(ln.road.box, 1)) continue
      for (const q of ln.cars) {
        const p = q.car.o.position
        if (q.car.visible && Math.abs(p.x - x) < 0.7 && Math.abs(p.z - z) < 0.7 && Math.abs(p.y - y) < 0.06) traffic.push(q)
      }
    }
    if (race) for (const q of rivals) if (q.car.visible && hypot(q.car.o.position.x - x, q.car.o.position.z - z) < 0.9) traffic.push(q)
  }
  // people on the pavements: knocked over when you run into them, and some dive out of the way when they
  // see you coming at them (others freeze)
  let people = []
  function nearPeople({ x, z, g }) {
    people = []
    for (const u of walkers.around || walkers.units) {
      const p = u.o.position
      if (u.visible && !u.swam && Math.abs(p.x - x) < 0.7 && Math.abs(p.z - z) < 0.7 && Math.abs(p.y - g) < 0.07) people.push(u)
    }
  }
  function hitPeople(c) {
    const sp = hypot(c.vx, c.vz),
      mine = c === drive.body
    if (sp < 0.02) return
    const fx = cos(c.h),
      fz = -sin(c.h)
    for (const u of people) {
      if (u.knock && !u.knock.dive && !u.knock.up) continue
      const p = u.o.position,
        dx = p.x - c.x,
        dz = p.z - c.z,
        along = dx * fx + dz * fz,
        across = -dx * fz + dz * fx
      // (not whoever walks below the bridge that it is on)
      if (Math.abs(along) > c.long + 0.012 || Math.abs(across) > c.wide + 0.012 || Math.abs(p.y - c.g) > 0.07) continue
      // thrown along with the car and a little out to the side it was struck on
      const side = Math.sign(across) || 1,
        // (a train does not stop: well out of its way)
        [on, out] = c.rails ? [1.6, 1] : [0.9, 0.35],
        vx = c.vx * on - fz * side * sp * out,
        vz = c.vz * on + fx * side * sp * out
      u.knock = { t0: time, x: p.x, y: p.y, z: p.z, vx, vz, a: atan2(vz, -vx), lie: 2.6, hop: min(0.05, sp * 0.06), dive: false }
      c.vx *= 0.92
      c.vz *= 0.92
      if (mine) jolt(0.1 + sp * 0.1, 0, 1)
      bump(min(0.3, 0.06 + sp * 0.2))
    }
  }
  function dodge(c) {
    const sp = hypot(c.vx, c.vz)
    if (sp < 0.12) return
    const ux = c.vx / sp,
      uz = c.vz / sp
    for (const u of people) {
      if ((u.knock && !u.knock.up) || u.saw > time - 3) continue
      const p = u.o.position,
        dx = p.x - c.x,
        dz = p.z - c.z,
        ahead = dx * ux + dz * uz,
        across = -dx * uz + dz * ux,
        ttc = (ahead - c.long) / sp
      if (ahead < 0 || Math.abs(across) > c.wide + 0.03 || ttc > 0.9 || ttc < 0.12) continue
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
  const CORNERS = [[1, 1], [1, -1], [-1, 1], [-1, -1], [1, 0], [-1, 0], [0, 1], [0, -1]]
  function blocked(c, x, z, h, oldH) {
    const fx = cos(h),
      fz = -sin(h),
      up = aloft(c)
    for (const [a, b] of CORNERS) {
      const u = a * c.long,
        w = b * c.wide,
        px = x + fx * u + fz * -w,
        pz = z + fz * u + fx * w,
        ox = c.x + cos(oldH) * u + sin(oldH) * w,
        oz = c.z - sin(oldH) * u + cos(oldH) * w,
        rail = up ? null : railing(c, ox, oz, px, pz)
      if (rail) return [px, pz, ox, oz, rail.nx, rail.nz]
      if (!solid(px, pz, (a !== 0 || b === 0) && 1, c.g, up, 2) || solid(ox, oz, 1, c.g, up, 2)) continue
      return [px, pz, ox, oz]
    }
    return null
  }
  // ---- crashes with other vehicles: whatever is hit leaves its lane and obeys the push (bodies.js)
  const ghost = { x: 0, z: 0, h: 0, g: 0, long: 0, wide: 0 }
  function touching(a, q) {
    const o = q.car.o
    ghost.x = o.position.x
    ghost.z = o.position.z
    const far = max(0.26, a.long + 0.18)
    if (Math.abs(ghost.x - a.x) > far || Math.abs(ghost.z - a.z) > far) return null
    ghost.h = o.rotation.y
    ghost.g = o.position.y
    ghost.long = q.long
    ghost.wide = q.wide
    return clash(a, ghost)
  }
  // bumper to bumper at walking pace is no accident: the two just do not go through each other
  function gently(a, vx, vz, { nx, nz, depth }) {
    const closing = -((a.vx - vx) * nx + (a.vz - vz) * nz)
    if (closing > 0.025) return false
    shift(a, nx * depth, nz * depth)
    if (closing > 0) {
      a.vx += nx * closing
      a.vz += nz * closing
    }
    return true
  }
  // a car of the traffic stands where it is at the end of this frame. For the steps in between it is taken back to where
  // it was at the end of the last one, and moves on with each of them
  function goesOn({ v, car: { o } }, dt) {
    o.position.x += cos(o.rotation.y) * v * dt
    o.position.z -= sin(o.rotation.y) * v * dt
  }
  function collide(c, dt) {
    for (const q of traffic) {
      if (q.free) continue
      const { o } = q.car
      goesOn(q, dt)
      const hit = touching(c, q)
      if (hit && !(q.race && race && rub(c, q, hit)) && !gently(c, cos(o.rotation.y) * q.v, -sin(o.rotation.y) * q.v, hit)) felt(c, meet(c, setFree(q), hit), hit)
    }
    for (const p of parkedNear) {
      const hit = !p.hit && p.b && clash(c, p.b)
      if (hit) felt(c, meet(c, unpark(p), hit), hit)
    }
    for (const b of loose) {
      const hit = clash(c, b)
      if (hit) felt(c, meet(c, b, hit), hit)
      if ((!b.vx && !b.vz) || b.mad) continue
      clashes(b)
    }
    // (a train gives way to nobody)
    if (trains)
      for (const b of trains.state.near) {
        const hit = clash(c, b)
        if (hit) felt(c, meet(c, b, hit), hit)
      }
    // (the other players: each page decides about its own vehicle only)
    for (const b of party.bodies) {
      const hit = clash(c, b)
      if (hit && !gently(c, b.vx, b.vz, hit)) felt(c, party.bump(c, b, hit), hit)
    }
  }
  // one of them has driven into what you drive, or into what you have left standing
  function bumped(p, { v, x, z, nx, nz, hard, part }) {
    const c = drive.body,
      { unit } = c
    if (!unit.visible || c.sea || hypot(c.x - p.N.x, c.z - p.N.z) > 0.7) return
    c.vx += v[0]
    c.vz += v[1]
    c.r = clamp(c.r + v[2], -9, 9)
    const deep = clamp((hard - 0.05) * 0.32, 0, 0.17)
    dent(c, c.x + x, c.z + z, nx, nz, deep * min(1.4, 2 * part))
    if (p.body) dent(p.body, c.x + x, c.z + z, -nx, -nz, deep * min(1.4, 2 * (1 - part)))
    if (hard > 0.09) shatter(c.x + x, c.g + 0.018, c.z + z, hard, unit, p.ride || unit)
    if (drive.mode === 'car') felt(c, hard, { nx, nz })
    else crunch(hard * 0.7)
    if (unit.kind.thin && hard * part > 0.15) thrown(c, hard)
  }
  // and whatever they run into in turn
  function clashes(b) {
    for (const q of awake) {
      if (q.free || !q.car.visible) continue
      const hit = touching(b, q)
      if (hit) crunch(meet(b, setFree(q), hit) * 0.7)
    }
    for (const p of parkedNear) {
      const hit = !p.hit && p.b && clash(b, p.b)
      if (hit) crunch(meet(b, unpark(p), hit) * 0.7)
    }
    for (const b2 of loose) {
      const hit = b2 !== b && clash(b, b2)
      if (hit) crunch(meet(b, b2, hit) * 0.7)
    }
  }
  function felt(c, hard, { nx, nz }) {
    if (hard < 0.02) return
    if (hard > 0.06) c.daze = min(1, c.daze + hard * 1.7)
    impact(hard, nx, nz)
  }
  function carStep(c, dt) {
    // (it waits for you somewhere else)
    if (!c.unit.visible) return
    if (c.unit.kind.boat) return void sailing(c, dt)
    if (c.sea) {
      // in the water, or on the way there: nothing that you do with the wheel or the pedals makes a difference
      c.load = c.slip = c.accel = c.steer = 0
      c.road = c.braking = false
      return plunge(c, dt)
    }
    const spec = c.unit.kind,
      // (before the start of a race nobody moves)
      held = !!race && race.phase !== 'call' && race.phase !== 'go' && race.phase !== 'over',
      stops = !!drive.stop || held,
      inCar = drive.mode === 'car' && !stops,
      // a broken engine pulls less and less, but it always takes you on (out of a corner, or to the side of the road)
      sick = clamp((c.unit.damage - 0.3) / 0.35, 0, 1),
      up = (keys.has('up') || (spec.name === 'bike' && keys.has('lift'))) && inCar,
      down = (keys.has('down') && inCar) || (drive.mode === 'car' && stops),
      // (but you may let the engine howl)
      revs = held && keys.has('up'),
      hand = keys.has('hand') || drive.mode !== 'car',
      gearTop = spec.top / GEARS[PULLS]
    let fx = cos(c.h),
      fz = -sin(c.h),
      lx = -sin(c.h),
      lz = -cos(c.h)
    let vF = c.vx * fx + c.vz * fz,
      vL = c.vx * lx + c.vz * lz
    // gearbox, an automatic one: with your foot down it changes up near the red line, with a short cut in drive while it
    // shifts. Off the pedal it goes up through the gears until the engine only hums; foot down again, and it drops back
    const frac = clamp(vF / (GEARS[c.gear] * gearTop), 0, 1),
      lower = (share) => c.gear > 0 && vF < GEARS[c.gear - 1] * gearTop * share
    if (up) {
      c.easy = 0
      if (frac > 0.94 && c.gear < PULLS) {
        c.gear++
        c.shift = 0.16
      } else if (c.gear > PULLS || lower(0.62)) do c.gear--
      while (lower(0.86))
    } else {
      c.easy = (c.easy || 0) + dt
      if (c.easy > 0.45 && !down && c.gear < GEARS.length - 1 && vF > GEARS[c.gear + 1] * gearTop * 0.2) {
        c.gear++
        c.easy = 0.2
      }
      while (c.gear > 0 && vF < GEARS[c.gear] * gearTop * 0.13) c.gear--
    }
    c.shift -= dt
    const f = clamp(vF / (GEARS[c.gear] * gearTop), 0, 1)
    c.rpm += ((vF < -0.01 ? 900 + (-vF / REV_MAX) * 4000 : max(up ? 2300 * (1 - f) : revs ? 5600 : 0, 850 + f * 6150)) - c.rpm) * min(1, dt * 12)
    let a = 0
    c.braking = false
    if (up) {
      if (vF < -0.02) {
        a += BRAKE
        c.braking = true
      } else if (c.shift <= 0 && f < 1) a += PULL[c.gear] * spec.pull * (1 - 0.65 * sick) * (0.72 + 0.6 * f - 0.5 * f * f)
    }
    if (down) {
      if (vF > (stops ? 0 : 0.02)) {
        a -= BRAKE
        c.braking = true
      } else if (stops) {
        // rolling backwards, because someone pushed you: the brakes hold that way too
        if (vF < 0) a += BRAKE
        c.braking = vF < 0
        // (a motorcycle you push with your feet, at a walk even where there is no asphalt)
      } else a -= (spec.thin ? 0.085 : 0.16) * max(0, 1 + vF / (spec.thin ? 0.05 : REV_MAX))
    }
    if (spec.name === 'bike') {
      // (what the engine does against you when the front wheel is up)
      if (c.th > 0.25 && a > 0) a *= vF > spec.top * 0.62 ? 0.1 : 0.5
      wheelie(c, dt, up && !c.braking && c.shift <= 0.1, inCar && (keys.has('run') || keys.has('lift')), down, vF)
    }
    c.load += ((up && !c.braking ? 1 : revs ? 0.7 : down && vF <= 0.02 && !held ? 0.6 : 0) - c.load) * min(1, dt * 8)
    // up and down hill, and up a ramp; or up the steps of a terrace, and over its edge into the air (wheels.js)
    const flies = !!c.sus && !c.sus.on
    if (flies) a = 0
    else if (c.sus) a -= GRAVITY * clamp(sin(c.sus.p), -0.45, 0.45) * 0.7
    else {
      const ahead = groundY(c.x + fx * 0.06, c.z + fz * 0.06, c.g, c.road),
        behind = groundY(c.x - fx * 0.06, c.z - fz * 0.06, c.g, c.road)
      // (not where one end of it is over the wall of a canal: that is no slope)
      if (min(ahead, behind) > c.g - 0.05) a -= GRAVITY * clamp((ahead - behind) / 0.12, -0.35, 0.35) * 0.7
    }
    // rolling resistance and air drag (much more on grass), the handbrake drags too
    const roll = c.firm ? 0.012 : 0.05,
      drag = c.firm ? 0.075 : 0.42
    // the handbrake locks the rear wheels: a firm drag, lighter while you keep the power on (to hold a slide). Nearly
    // standing and no pedal down: it holds, on a ramp as well
    const holds = !up && !down && Math.abs(vF) < 0.03 ? 0.14 : 0,
      resist = flies ? 0 : Math.sign(vF) * (roll + holds + c.daze * 0.1 + (hand ? (drive.mode !== 'car' ? 0.5 : up ? 0.05 : 0.14) : 0)) + drag * vF * Math.abs(vF)
    let v = vF + (a - resist) * dt
    if (vF !== 0 && Math.sign(v) !== Math.sign(vF) && (c.braking || (!up && !down))) v = 0
    if (Math.abs(v) < 0.002 && !up && !down) v = 0
    c.accel = (v - vF) / dt
    vF = v
    // steering: quick at low speed, less lock as you go faster, back to centre on its own
    // (the lever on a phone turns the wheel as far as it is pushed)
    const want = inCar ? clamp((keys.has('left') ? 1 : 0) - (keys.has('right') ? 1 : 0) - stick.turn, -1, 1) : 0,
      lock = (spec.thin ? 0.5 : 0.62) / (1 + Math.abs(vF) * (spec.thin ? 5 : 1.8)),
      rate = want ? 2.6 : 4.5
    c.steer += clamp(want * lock - c.steer, -rate * dt, rate * dt)
    // turning: the bicycle model, capped by the grip of the tyres (pushes wide when too fast), more with the
    // handbrake: the tail steps out and the car slides until the grip catches it again
    let rT = (vF / spec.axles) * Math.tan(c.steer)
    // (with the front wheel in the air you only turn by leaning)
    if (c.th > 0) rT *= 1 - 0.65 * min(1, c.th / 0.3)
    const grip = c.firm ? 0.62 : 0.42,
      hold = 1 - c.daze
    if (Math.abs(rT * vF) > grip) rT = (Math.sign(rT) * grip) / Math.abs(vF)
    const sliding = hand && Math.abs(vF) > 0.12 && drive.mode === 'car'
    if (sliding) rT *= 1.7
    if (flies) rT = c.r
    // after a crash the push of it turns the car, not the steering wheel, until the tyres hold again
    c.r += (rT - c.r) * min(1, dt * mix(1.1, sliding ? 5 : 12, hold * hold))
    c.daze = max(0, c.daze - dt * 1.25)
    const oldH = c.h
    c.h += c.r * dt
    const wx = fx * vF + lx * vL,
      wz = fz * vF + lz * vL
    fx = cos(c.h)
    fz = -sin(c.h)
    lx = -sin(c.h)
    lz = -cos(c.h)
    vF = wx * fx + wz * fz
    vL = (wx * lx + wz * lz) * Math.exp(-(flies ? 0 : sliding ? 1.6 : mix(1.8, c.firm ? 12 : 7, hold * hold)) * dt)
    c.vx = fx * vF + lx * vL
    c.vz = fz * vF + lz * vL
    c.lat = vF * c.r
    c.slip = Math.abs(vL) + (c.braking && Math.abs(vF) > 0.3 ? 0.09 : 0) + (sliding ? 0.06 : 0)
    // move, unless a corner would end up in a building, a parapet or a canal: then it is pushed off there and
    // slides on along it (where two walls meet, off the one and then off the other)
    let tx = c.x + c.vx * dt,
      tz = c.z + c.vz * dt
    for (let k = 0; vF || vL || c.r; k++) {
      const hit = blocked(c, tx, tz, c.h, oldH)
      if (!hit) {
        c.x = tx
        c.z = tz
        break
      }
      c.h = oldH
      if (k > 3) {
        // wedged: it stands, whatever the engine does
        c.vx *= 0.3
        c.vz *= 0.3
        c.r *= 0.3
        break
      }
      const n = hit.length > 4 ? [hit[4], hit[5]] : wallAt(hit[2], hit[3], hit[0], hit[1], c.g, aloft(c)),
        hard = strike(c, null, { nx: n[0], nz: n[1], px: hit[0], pz: hit[1] })
      if (hard > 0.03) {
        felt(c, hard, { nx: n[0], nz: n[1] })
        if (hard > 0.09) {
          dent(c, hit[0], hit[1], n[0], n[1], clamp((hard - 0.06) * 0.28, 0, 0.16))
          shatter(hit[0], c.g + 0.018, hit[1], hard, c.unit)
        }
        if (spec.thin && hard > 0.16) thrown(c, hard)
      } else c.r *= 0.6
      tx = c.x + c.vx * dt + n[0] * 0.0004
      tz = c.z + c.vz * dt + n[1] * 0.0004
    }
    const post = aloft(c) ? null : stakeHit(c)
    if (post) felt(c, rammed(c, post), post)
    if (!aloft(c)) builtUp(c, dt)
    collide(c, dt)
    // the level you are on: up on a bridge or down on the ground, or on something that is built there
    c.deck = deckUnder(c.x, c.z, c.g)
    const stands = rides(c, dt)
    if (aloft(c)) {
      // a wheel that was over the edge where the ramp began is brought back in as the ramp rises
      const { sp, n, off } = c.deck,
        lo = c.wide - sp.left(n),
        hi = sp.pair === undefined ? sp.right(n) - c.wide : Infinity,
        over = off < lo ? lo - off : off > hi ? hi - off : 0
      if (over) {
        const a = roads[sp.road].at(n)[2],
          k = over * min(1, dt * 12)
        c.x += sin(a) * k
        c.z += cos(a) * k
      }
    }
    // over the edge of a canal: down it goes
    if (!c.deck && !c.sus?.built && openWater(c.x, c.z) > 0.004) return launch(c, drive.slope, drive.tilt)
    c.road = !!c.deck || onRoad(c.x, c.z)
    c.firm = c.road || !!c.sus?.built
    if (!stands) c.g = c.deck ? c.deck.y : floorAt(c.x, c.z, c.road)
    else if (c.sus.hit > 0.03) touchDown(c)
    // wheels roll with the distance, the front ones turn with the steering
    c.unit.roll = (c.unit.roll - (vF * dt) / spec.roll) % (2 * PI)
    // body: squats when it pulls away, dives when it brakes, leans out of the turn (springs that settle).
    // A motorcycle leans into it
    const pT = clamp(c.accel * 0.05, -0.05, 0.05),
      rT2 = spec.name === 'bike' ? -Math.atan(clamp(c.lat / GRAVITY, -1, 1)) : spec.thin ? 0 : clamp(c.lat * 0.06, -0.06, 0.06)
    if (spec.thin) {
      c.pitch += (pT * 0.6 - c.pitch) * min(1, dt * 8)
      if (c.down) {
        c.lean += (1.38 * c.fall - c.lean) * min(1, dt * 9)
        c.rv = 0
      } else {
        // down into the bend and up again with some weight to it; with your foot on the ground it rests on that side
        c.rv += ((rT2 - 0.05 * c.unit.foot - c.lean) * 72 - c.rv * 14) * dt
        c.lean += c.rv * dt
      }
    } else {
      c.pv += ((pT - c.pitch) * 140 - c.pv * 14) * dt
      c.rv += ((rT2 - c.lean) * 140 - c.rv * 14) * dt
      c.pitch += c.pv * dt
      c.lean += c.rv * dt
    }
  }
  // walls, terraces, benches: the bodywork is pushed off them. (Wedged in for good? Then what holds you gives way)
  function builtUp(c, dt) {
    for (let k = 0; k < 2; k++) {
      const wall = (c.wedged || 0) < 1.2 && wallHit(c)
      if (!wall) {
        if (!k) c.wedged = max(0, (c.wedged || 0) - dt * ((c.wedged || 0) > 1.2 ? 0.5 : 3))
        return
      }
      felt(c, rammed(c, wall), wall)
      if (!k) c.wedged = wall.depth > 0.004 && hypot(c.vx, c.vz) < 0.03 && (keys.has('up') || keys.has('down')) ? (c.wedged || 0) + dt : max(0, (c.wedged || 0) - dt)
    }
  }
  // back on its wheels after a hop over an edge
  function touchDown(c) {
    const { hit } = c.sus
    if (hit > 0.09) lands(c)
    bump(min(0.5, hit * 1.6))
    c.pv -= min(0.9, hit * 4)
    if (hit > 0.12) jolt(min(0.5, hit * 1.6), 0, 0)
    if (hit > 0.16) c.daze = min(1, c.daze + (hit - 0.16) * 4)
  }
  // ---- the front wheel of your motorcycle in the air. th: how far it is up (radians), tq: how fast it goes up; they are
  // the angle and the spin of motorcycle and rider about the place where the rear wheel stands. Their weight pulls it down
  // until it is above that place (TIP) and over backwards beyond it; gas and leaning back lift it, the rear brake brings
  // it down again
  const TIP = 0.86
  function wheelie(c, dt, gas, leans, brake, v) {
    c.back = (c.back || 0) + ((leans && !c.down ? 1 : 0) - (c.back || 0)) * (1 - Math.exp(-7 * dt))
    let th = c.th || 0, q = c.tq || 0
    if (!th && !(leans && gas && v > 0.035 && !c.down && !c.deck?.steep)) return void (c.th = c.tq = 0)
    let force = (-6.4 * sin(TIP - th)) / sin(TIP) - 3.4 * q
    if (c.down) force -= 6
    else {
      if (gas) force += 8.6 * max(0, 1 - th / 0.8) * (1 - 0.45 * clamp(v / 0.95, 0, 1))
      else force -= 2.6
      force += leans ? mix(4.2, 0.95, min(1, th / 0.6)) : th > 0.04 ? -2.4 : 0
      if (brake) force -= 9
      // (too slow to be held up)
      if (v < 0.03) force -= 5
    }
    q += force * dt
    th += q * dt
    if (th <= 0) {
      // down it comes: the harder the faster it fell
      if (c.th > 0 && q < -0.5) c.lands = max(c.lands || 0, -q)
      th = q = 0
    }
    c.th = th
    c.tq = q
    if (th > 0.12 && !c.down) c.rode = (c.rode || 0) + Math.abs(v) * dt
    // over backwards
    if (th > 1.24 && !c.down) thrown(c, clamp(0.07 + v * 0.22, 0.08, 0.24))
  }
  // where it stands then: turned about the place where the rear wheel meets the road
  function reared(c, fx, fz) {
    const { th } = c, { position: p, rotation: r } = c.unit.o, s = sin(th), k = cos(th),
      dx = (-0.62 + 0.62 * k + 0.29 * s) * LEN, dy = (0.29 + 0.62 * s - 0.29 * k) * LEN
    p.x += fx * dx
    p.z += fz * dx
    p.y += dy
    r.z += th
  }
  // how far you got on one wheel, and your best
  let best = +localStorage.getItem('tinyTownWheelie') || 0
  const featEl = hud.querySelector('.feat')
  // what the jump button does just now
  function jumps(text, down) {
    jumpEl.lastChild.textContent = text
    jumpEl.querySelector('path').setAttribute('d', ICONS[down ? 'sink' : 'jump'])
  }
  function feat(c) {
    if (c.lands) {
      bump(min(0.5, c.lands * 0.13))
      c.pitch -= min(0.09, c.lands * 0.03)
      c.lands = 0
    }
    const m = Math.round((c.rode || 0) * MPU), up = c.th > 0
    if (up && m >= 3) {
      const text = `ยกล้อ ${m} ม.`
      if (feat.text !== text) featEl.textContent = feat.text = text
      if (!feat.on) featEl.className = 'feat show'
      feat.on = true
      feat.until = 0
    } else if (!up && c.rode) {
      if (m >= 3 && !c.down) {
        const record = m > best && m >= 15
        if (record) localStorage.setItem('tinyTownWheelie', (best = m))
        featEl.textContent = feat.text = c.down ? '' : `ยกล้อได้ ${m} ม.${record ? ' · สถิติใหม่!' : best ? ` · ดีที่สุด ${best} ม.` : ''}`
        if (record) featEl.classList.add('best')
        feat.until = time + 2.6
      } else feat.until = time
      c.rode = 0
    }
  }
  function noFeat() {
    featEl.className = 'feat'
    feat.on = false
  }
  // ---- you, on foot ----
  const heroKind = kind('hero', { far: FAR.person, near: hero, most: 1, scale: PS, legs: true, close: 1, away: 1 }),
    me = heroKind.add(0x2f7fb8, 0x2d3646)
  me.visible = false
  me.best = true // (always drawn as finely as can be)
  me.as = lookOf(myCard)
  const WALK = 0.052,
    RUN = 0.155,
    FOOT = 0.011, // how wide you are
    FALL = 0.42,
    LEAP = 0.165, // a jump takes you a good metre up ...
    FLIGHT = (2 * LEAP) / FALL, // ... and lasts eight tenths of a second
    KNEES = 0.01, // (what is under your feet in the middle of it is lower still: your knees are up)
    STEP_ON = 0.012, // what your feet get onto without help
    GRIP = 0.0675, // and your hands, when you jump at something: they take hold of its edge and pull you up
    REACH = 0.104, // (from standing, with a jump)
    GIRTH = 0.0085, // how near to a wall the middle of you comes
    TALL = 0.049 // and what is lower than this you bump your head on
  // y: the height of the ground where you are, air: how far above it your feet are, vy: rising or falling; on: the
  // vehicle you stand on, climb: on your way up onto one; push: the speed that something moving has given you
  function newWalker(x, z, y, h) {
    return { x, z, y, h, v: 0, real: 0, steep: 0, acc: 0, spin: 0, phase: 0, deck: deckUnder(x, z, y), air: 0, vy: 0, on: null, climb: null, jump: null, push: [0, 0], ease: 0, dip: [0, 0], touch: null, turn: 0, auto: null, prev: null, blow: null, swim: null, rungs: null, flung: false, steel: false, lean: 0 }
  }
  const inAir = (p) => p.air > 0 && !p.on
  let burden = 1
  party.lend({ me, flags: hunt.flags, sight: hunt.sight, mayHit: hunt.mayHit, hides: hunt.conceals, hurtYou: (o) => hurtYou(o), bumped })
  const wrap = (a) => atan2(sin(a), cos(a))
  // how fast you go for how far the lever is pushed: up to two thirds of the way a walk, then into a run
  const pace = (push) => (push < 0.14 ? 0 : push < 0.68 ? WALK * (0.4 + (0.6 * push) / 0.68) : mix(WALK, RUN, clamp((push - 0.68) / 0.24, 0, 1)))
  // ---- on top of things: a jump, a grip on the edge, and up; standing on a roof, walking over it, riding along ----
  // the vehicles you could touch or stand on, looked up once a frame: the bodies themselves, and a box for each car of the traffic
  let about = []
  function lookAbout() {
    about = [drive.body, ...loose]
    for (const { b, hit } of parkedNear) if (b && !hit) about.push(b)
    for (const q of traffic) if (!q.free) about.push(boxOfCar(q))
    if (trains) about.push(...trains.state.near)
    if (party.bodies.length) about.push(...party.bodies)
  }
  const there = (b, p) => {
    const { q } = b
    if (q) {
      // (it moves on between the steps: see collide)
      if (q.free) return false
      b.x = q.car.o.position.x
      b.z = q.car.o.position.z
    }
    return b.unit.visible && Math.abs(b.g - p.y) <= 0.07
  }
  // what is under a point for feet at your height: the highest top they can stand on, and what is too high for them
  const under = { top: 0, on: null, wall: null }
  function footing(p, x, z) {
    under.top = 0
    under.on = under.wall = null
    const mine = p.on?.b.unit
    let best = 0
    for (const b of about) {
      if (!there(b, p)) continue
      const dx = x - b.x,
        dz = z - b.z
      const far = max(0.13, b.long + b.wide)
      if (Math.abs(dx) > far || Math.abs(dz) > far) continue
      const c = cos(b.h),
        s = sin(b.h),
        u = dx * c - dz * s,
        w = dx * s + dz * c
      if (Math.abs(u) >= b.long || Math.abs(w) >= b.wide) continue
      const top = b.g - p.y + topAt(b.unit.kind, u, w) - troddenAt(b.unit, u, w)
      if (top > p.air + STEP_ON) under.wall = b
      else if (!b.unit.kind.thin && top + (b.unit === mine ? 0.02 : 0) > best) {
        // (of two that touch you stay on the one you are on)
        best = top + (b.unit === mine ? 0.02 : 0)
        under.top = top
        under.on = b
      }
    }
    return under
  }
  // an edge in front of you within reach, and the place to stand behind it: { b, edge and y: how high they are, r: how far }
  function ledge(p, far, most) {
    const fx = cos(p.h),
      fz = -sin(p.h)
    let best = null
    for (const b of about) {
      if (!there(b, p)) continue
      const { kind } = b.unit,
        dx = p.x - b.x,
        dz = p.z - b.z
      if (kind.thin || hypot(dx, dz) > b.long + 0.06) continue
      // (not onto one that is driving past)
      if (hypot(b.vx, b.vz) > 0.1 && p.on?.b.unit !== b.unit) continue
      const c = cos(b.h),
        s = sin(b.h),
        u = dx * c - dz * s,
        w = dx * s + dz * c,
        du = fx * c - fz * s,
        dw = fx * s + fz * c,
        top = (r) => (Math.abs(u + du * r) < b.long && Math.abs(w + dw * r) < b.wide ? b.g - p.y + topAt(kind, u + du * r, w + dw * r) : 0)
      let r0 = 0
      while (r0 <= far && top(r0) <= p.air + STEP_ON) r0 += 0.003
      if (r0 > far || (best && r0 >= best.r0)) continue
      // the first even place behind it, or else the highest one
      let at = null
      for (let r = r0 + 0.008; r < r0 + 0.052; r += 0.003) {
        const y = top(r)
        if (!y || y > p.air + most) break
        const even = Math.abs(top(r + 0.006) - y) < 0.005 && Math.abs(top(r - 0.004) - y) < 0.005
        if (even || !at || y > at.y) at = { b, r0, r, y, edge: max(top(r0), min(y, p.air + most)), u0: u, w0: w, u1: u + du * r, w1: w + dw * r }
        if (even) break
      }
      if (at) best = at
    }
    return best
  }
  // the same for what stands there and does not move: a wall, a terrace, an awning, the eaves of a low roof (solids.js). If it
  // juts out over your head you swing out to its edge first
  function brink(p, far, most) {
    if (p.deck) return null
    const fx = cos(p.h),
      fz = -sin(p.h),
      feet = p.y + p.air,
      top = (r) => {
        const y = solids.floor(p.x + fx * r, p.z + fz * r, feet + most)
        return y > feet + STEP_ON ? y : 0
      }
    let r0 = 0
    if (top(0)) {
      while (r0 > -0.052 && top(r0 - 0.003)) r0 -= 0.003
      if (r0 <= -0.052) return null
    } else {
      while (r0 <= far && !top(r0)) r0 += 0.003
      if (r0 > far) return null
    }
    const rim = top(r0),
      // where you let go of the ground: before the edge, with nothing over you
      off = min(0, r0 - 0.0125),
      x0 = p.x + fx * off,
      z0 = p.z + fz * off
    if (off < 0 && solids.stuck(x0, z0, feet + STEP_ON, feet + TALL, GIRTH * 0.5)) return null
    let at = null
    for (let r = r0 + 0.007; r < r0 + 0.05; r += 0.003) {
      const y = top(r)
      if (!y) break
      if (solids.ceiling(x0, z0, feet + 0.03) < y + 0.02) break
      // room for somebody who stands there, or right beside it
      if (!solids.fit(p.x + fx * r, p.z + fz * r, y + STEP_ON, y + TALL, GIRTH)) continue
      const { x, z } = solids.out,
        Y = solids.floor(x, z, y + 0.006)
      if (hypot(x - p.x - fx * r, z - p.z - fz * r) > 0.007 || Math.abs(Y - y) > 0.006 || solids.ceiling(x, z, Y + 0.02) < Y + TALL) continue
      // (nothing higher between the edge and that place: over a railing your legs go, through a wall they do not)
      let bar = false
      for (let s = r0; s < r && !bar; s += 0.005) bar = solids.stuck(p.x + fx * s, p.z + fz * s, max(rim, Y) + 0.03, max(rim, Y) + 0.042, 0.002)
      if (bar) break
      const even = Math.abs(top(r + 0.006) - y) < 0.0055 && Math.abs(top(r - 0.004) - y) < 0.0055
      if (even || !at || Y > at.top) at = { r0, r, top: Y, y: Y - p.y, edge: max(rim, min(Y, feet + most)) - p.y, x0, z0, x1: x, z1: z, ex: p.x + fx * r0, ez: p.z + fz * r0 }
      if (even) break
    }
    return at
  }
  // you stand on it from now on: its place, and yours on it
  function boardOn(p, b, u = null, w = null) {
    p.on = { b, q: b.q || b.c || null, u, w, pu: u, pw: w, x: b.x, z: b.z, h: b.h, vx: b.vx, vz: b.vz, lag: [0, 0] }
  }
  function climbOn(p, up) {
    p.jump = null
    p.vy = p.v = 0
    p.push[0] = p.push[1] = 0
    p.blow = p.touch = null
    if (!up.b) {
      p.on = null
      p.climb = { ...up, t: 0, from: p.air, to: up.y, long: 0.26 + (up.y - p.air) * 8.5, sx: p.x, sz: p.z }
      return
    }
    boardOn(p, up.b, up.u0, up.w0)
    const from = p.air + p.y - up.b.g,
      to = up.y + p.y - up.b.g
    p.climb = { ...up, t: 0, from, to, edge: up.edge + p.y - up.b.g, long: 0.26 + (to - from) * 8.5 }
  }
  // the edge you get hold of first, of a vehicle or of something that stands there
  function hold(p, far, most, cars = true) {
    const a = cars ? ledge(p, far, most) : null,
      b = brink(p, a ? min(far, a.r0) : far, most)
    return b || a
  }
  // the jump button: up onto what stands in front of you, or else down into your knees and off
  function leap(p) {
    const up = hold(p, 0.034, REACH)
    if (up && up.y - p.air > 0.02) return climbOn(p, up)
    // (already on your way down into your knees)
    if (p.jump?.f < 0) return
    // on the way you push off with one foot: the one that is on the ground, or will be in a moment
    const at = (((me.act?.phase || 0) % 1) + 1) % 1,
      goes = p.v > WALK * 0.5,
      runs = p.v > WALK * 1.4,
      right = runs ? at > 0.87 || at < 0.37 : at > 0.92 || at < 0.42,
      // (how much of its time on the ground is over)
      over = runs ? ((at - (right ? 0.03 : 0.53) + 1) % 1) / 0.35 : 1
    p.jump = { f: !goes ? -1 : over < 1 ? clamp(over - 1, -0.6, -0.3) : -0.6, run: !goes ? 0 : right ? 2 : 1, fall: 0, shown: true }
  }
  // f: how far you are with it (see acts.js). -1 … 0 on the ground, 0 … 1 in the air, 1 … 2 on the ground again
  function jumping(p, want, dt) {
    const j = p.jump
    if (inAir(p)) {
      // over an edge: the first half of it is left out. (Of a kerb nobody makes a jump)
      const k = j || (p.jump = { f: 0.42, run: p.v > WALK * 0.5 ? 1 : 0, fall: 0, shown: false }),
        left = (p.vy + Math.sqrt(p.vy * p.vy + 2 * FALL * p.air)) / FALL
      k.shown ||= p.air > 0.007
      // the legs go out for the ground when it is near. (From high up you wait for that, and your arms go round)
      k.f = clamp(1 - left / FLIGHT, k.f + (k.f > 0.42 && k.f < 0.7 ? dt * 0.25 : 0), min(1, k.f + dt * 4))
      k.fall += ((p.vy < -0.24 && left > 0.2 ? 1 : 0) - k.fall) * min(1, dt * 5)
    } else if (j?.f < 0) {
      j.f += dt / (j.run ? 0.22 : 0.19)
      if (j.f >= 0) (j.f = 0), off(p)
    } else if (j) {
      // down again: your knees take it up. Running you go on at once, walking after the step that comes with it
      const k = j.run ? clamp(p.v / (1.7 * MAN), 0.9, 1.4) / 0.54 : 1 / 0.42
      j.f = max(1, j.f) + dt * k
      if (!j.shown || j.f >= 2 || (j.run ? p.v > WALK * 1.35 || (!want && p.v < WALK * 0.3 && j.f > 1.3) : want > 0.02 && j.f > 1.3)) p.jump = null
    }
  }
  function off(p) {
    p.vy = LEAP
    if (p.on) [p.push[0], p.push[1]] = [p.on.vx, p.on.vz]
    p.on = null
    p.air += 1e-6
  }
  // the vehicle you stand on takes you along. When it brakes or turns too hard you lose your footing
  function carried(p, dt) {
    const o = p.on
    if (o.q) o.b = o.q.free || boxOfCar(o.q)
    const { b } = o,
      far = hypot(b.x - o.x, b.z - o.z)
    if (!b.unit.visible || far > 0.06) {
      // it is gone
      p.on = p.climb = null
      return
    }
    const turn = wrap(b.h - o.h)
    ;[p.x, p.z] = spot(b, o.u, o.w)
    p.y = b.g
    p.h += turn
    drive.camYaw += turn
    o.x = b.x
    o.z = b.z
    o.h = b.h
    // (your legs get used to a speed within a moment)
    const k = min(1, dt * 5)
    o.lag[0] = b.vx - o.vx
    o.lag[1] = b.vz - o.vz
    o.vx += o.lag[0] * k
    o.vz += o.lag[1] * k
    // (a jolt throws you off at once; hard braking and swerving wear you out within a second or so)
    const jerk = hypot(...o.lag)
    o.strain = max(0, (o.strain || 0) + (max(0, jerk * 5 - 0.1) - 0.03) * dt)
    if ((jerk > 0.14 || o.strain > 0.085) && !me.knock) tumble(p, o.vx, o.vz, 0.05 + max(jerk, hypot(o.vx, o.vz) * 0.35))
  }
  function climbing(p, dt) {
    const k = p.climb
    k.t += dt
    const f = min(1, k.t / k.long),
      go = ease3(clamp((f - 0.36) / 0.64, 0, 1))
    if (!k.b) {
      const out = ease3(min(1, f / 0.34))
      p.x = mix(mix(k.sx, k.x0, out), k.x1, go)
      p.z = mix(mix(k.sz, k.z0, out), k.z1, go)
      p.air = mix(k.from, k.to, ease3(min(1, f / 0.74)))
      if (f < 1) return
      p.climb = null
      p.y += p.air
      p.air = 0
      footfall(0.1)
      return
    }
    const { b } = p.on
    p.on.u = mix(k.u0, k.u1, go)
    p.on.w = mix(k.w0, k.w1, go)
    ;[p.x, p.z] = spot(b, p.on.u, p.on.w)
    p.y = b.g
    p.deck = deckUnder(p.x, p.z, p.y)
    p.air = mix(k.from, k.to, ease3(min(1, f / 0.74)))
    if (f === 1) {
      p.climb = null
      knocking(0.12)
      startle(b)
    }
  }
  // whoever sits in it hears that
  function startle(b) {
    if (!b.q) return
    b.q.halt = time + 1.2
    toot(0, b.unit.kind.name)
  }
  // your feet on metal
  function knocking(v) {
    puff('bandpass', 420, min(0.6, 0.1 + v * 1.6), 0.08)
    puff('lowpass', 190, min(0.8, v * 2.4), 0.12)
  }
  // your knees take it up: down, and slowly up again. k: 1 would be as deep as they go
  const gives = (p, k) => (p.dip[1] += k * 9 * Math.E)
  function landed(p, b) {
    const fall = -p.vy,
      vx = cos(p.h) * p.v + p.push[0],
      vz = p.push[1] - sin(p.h) * p.v
    p.vy = 0
    // (after a jump of your own the figure shows it: acts.js)
    gives(p, p.jump?.shown && (!p.jump.run || p.v < WALK * 1.35) ? clamp((fall - LEAP) / 0.25, 0, 0.8) : min(1, fall / 0.27) * mix(1, 0.5, clamp((p.v - WALK) / (RUN - WALK), 0, 1)))
    b ? knocking(fall) : footfall(0.06 + fall * 0.5)
    if (b) {
      // (from now on your own speed is the one across its roof)
      p.push[0] -= b.vx
      p.push[1] -= b.vz
    }
    // off something that drives fast, or onto it, you do not come down on your feet; nor from high up. From the second
    // floor it only hurts, from the third you go down, and from the roof of a hotel you lie there for a while
    const fast = b ? hypot(vx - b.vx, vz - b.vz) : hypot(p.push[0], p.push[1]),
      hurt = max(0, (fall - 0.33) * 330)
    if (me.knock) return
    if (fall > 0.4) tumble(p, vx * 0.8, vz * 0.8, fast * 0.7, { hurt, lift: 0, stay: 0.6 + min(2.6, hurt * 0.026), tone: hurt > 60 ? 0.15 : 0.35 })
    else if (fast > (b ? 0.34 : 0.17)) tumble(p, vx, vz, fast * 0.7)
    else if (hurt) {
      drive.life = max(0, drive.life - hurt)
      drive.hurtAt = time
      thump(0.3)
      jolt(0.12, 0, 0)
    }
    if (b && fall > 0.05) startle(b)
  }
  function footStep(p, dt, camYaw) {
    const act = drive.act
    if (act && act.stage !== 'go') return
    // (on the ground: see lying)
    if (me.knock) return void (p.v = p.acc = p.spin = 0)
    // (up a step, or down one, in a moment and not at once; on stairs a little softer)
    p.ease *= Math.exp((p.steep > 0.2 || p.steep < -0.2 ? -10 : -15) * dt)
    if (p.swim) return swimStep(p, dt, camYaw)
    if (p.rungs) return p.rungs.q ? ironStep(p, dt) : rungStep(p, dt)
    if (p.on) carried(p, dt)
    if (me.knock) return
    if (p.climb) return climbing(p, dt)
    let mx = 0,
      mz = 0,
      want = 0
    if (fishing) {
      // you stay where you are, and turn to the water
      const d = wrap(fishing.face - p.h)
      p.h += clamp(d * min(1, dt * 10), -4 * dt, 4 * dt)
    } else if (p.auto) {
      // walking to the door on its own
      mx = p.auto[0] - p.x
      mz = p.auto[1] - p.z
      const far = hypot(mx, mz)
      want = far > 0.004 ? min(0.1, 0.03 + far * 1.6) : 0
      if (!want) p.v = 0
    } else {
      const ix = (keys.has('right') ? 1 : 0) - (keys.has('left') ? 1 : 0),
        iy = (keys.has('up') ? 1 : 0) - (keys.has('down') ? 1 : 0)
      want = ix || iy ? (keys.has('run') ? RUN : WALK) : pace(hypot(stick.x, stick.y))
      mx = cos(camYaw) * (iy + stick.y) + sin(camYaw) * (ix + stick.x)
      mz = -sin(camYaw) * (iy + stick.y) + cos(camYaw) * (ix + stick.x)
      // (with something in your arms, while they are after it)
      want *= burden
      p.wants = want
      if (p.blow) {
        // striking: round to whoever is in front, and up to them if they are too far away; otherwise the blow itself
        // takes you along (below)
        const b = p.blow,
          at = b.target?.o.position
        if (at && !b.done) {
          mx = at.x - p.x
          mz = at.z - p.z
          want = 1e-5
          // (in the air nobody turns round for somebody he has flown past)
          if (b.flies && mx * cos(p.h) - mz * sin(p.h) < 0.6 * hypot(mx, mz)) (mx = cos(p.h)), (mz = -sin(p.h))
          if (b.pre > 0) {
            const far = hypot(mx, mz) / MAN - b.reach - 0.1
            if (far < 0.42) (b.pre = 0), (b.near = max(far, -0.16))
            else want = 0.12
          }
        } else if (p.v < WALK * 1.2) want = min(want, 0.012)
      }
    }
    // (from where you stand you jump straight up, and when you are down again it takes a moment until you walk on)
    if (p.jump && !p.jump.run && !inAir(p) && p.jump.f < 1.3) want = 0
    const l = hypot(mx, mz)
    let d = 0
    if (want && l > 0) {
      d = wrap(atan2(-mz, mx) - p.h)
      // (hardly moves until it faces the way it wants to go)
      want *= max(p.v > WALK * 1.4 ? 0.3 : 0.12, cos(clamp(d, -1.5, 1.5)))
      // through shallow water you wade; up and down stairs it goes a little slower
      if (p.y < LEVEL && !p.on && !dipAt(p.x, p.z)) want *= 1 - 0.55 * clamp((LEVEL - p.y) / STAND, 0, 1)
      want *= 1 - 0.36 * min(1, Math.abs(p.steep))
    }
    // round it goes like something heavy on a spring: it starts and ends softly, and at a run it takes a bend
    {
      const k = p.v > WALK * 1.4 ? 8.5 : 12.5,
        most = p.v > WALK * 1.4 ? 5.2 : 9.5
      p.spin = clamp(p.spin + (d * k * k - p.spin * 2 * k) * dt, -most, most)
      if (!d && Math.abs(p.spin) < 0.02) p.spin = 0
      p.h += p.spin * dt
      p.turn = p.spin
    }
    // and the speed too: it takes a moment until your legs push, and until they brake
    {
      const need = clamp((want - p.v) * 11, want < p.v * 0.5 ? -0.4 : -0.3, 0.27)
      p.acc += clamp(need - p.acc, -3.4 * dt, 2.6 * dt)
      if (Math.abs(want - p.v) < 0.0006 && Math.abs(p.acc) < 0.03) (p.v = want), (p.acc = 0)
      else p.v = max(0, p.v + p.acc * dt)
      if (!p.v && p.acc < 0) p.acc = 0
    }
    // in the air: up, and down again
    if (p.jump || inAir(p)) jumping(p, want, dt)
    if (inAir(p)) {
      p.vy -= FALL * dt
      // (your head against an awning)
      if (p.vy > 0 && !p.deck && solids.ceiling(p.x, p.z, p.y + p.air + 0.03) < p.y + p.air + TALL + p.vy * dt + 0.001) p.vy = 0
      p.air = max(1e-6, p.air + p.vy * dt)
    } else {
      const less = Math.exp(-9 * dt)
      p.push[0] *= less
      p.push[1] *= less
    }
    // (the way that the blow itself covers, and the last bit up to its target)
    let bx = 0,
      bz = 0
    if (p.blow?.clip && !(p.blow.pre > 0) && p.blow.s < p.blow.long) {
      const b = p.blow,
        s1 = b.s + dt,
        [ahead, right] = acts.went(b.clip, b.s, s1, 0),
        still = 1 - clamp((p.v / MAN - 1.1) / 1.4, 0, 1),
        f = (ahead * still + (acts.soft(s1 / b.hit) - acts.soft(b.s / b.hit)) * b.near) * MAN,
        r = right * still * MAN
      b.s = s1
      bx = cos(p.h) * f + sin(p.h) * r
      bz = cos(p.h) * r - sin(p.h) * f
    }
    const { x: ox, z: oz } = p,
      nx = p.x + (cos(p.h) * p.v + p.push[0]) * dt + bx,
      nz = p.z + (p.push[1] - sin(p.h) * p.v) * dt + bz,
      up = aloft(p),
      // in your way is all that stands between the height a step takes you onto and the top of your head, unless you are on a
      // bridge (its parapets hold you: solid). To the door of a car you squeeze through
      feet = p.y + p.air,
      lo = feet + STEP_ON,
      hi = feet + TALL,
      girth = p.auto ? 0.003 : GIRTH,
      caught = !p.deck && solids.stuck(p.x, p.z, lo, hi, girth) ? solids.hit.deep : 0
    // walk round buildings and along parapets, railings and the flat waters: try the full step, then each axis on its own.
    // (over the edge of a canal you may go: you fall in. And a ledge higher than your knee is a wall)
    const knees = p.air > 0 && p.jump ? KNEES * sin(PI * clamp(p.jump.f, 0, 1)) : 0
    const rail = (x, z) => {
      const f = !up && !p.flung && !p.on && fenceAt(p.x, p.z, x, z, FOOT * 0.6, p.y + p.air + knees)
      return f && (x - p.x) * f.nx + (z - p.z) * f.nz < 0 ? f : null
    }
    const open = (x, z) => ((!solid(x, z, feet > 0.03 ? false : 1, p.y, up, false) && (p.y > -0.02 || p.air > 0 || floorFor(x, z, p.y) < p.y + 0.02)) || solid(p.x, p.z, 1, p.y, up, false)) && !rail(x, z)
    // to a place, or as near to it as the walls let you come. False: there is no way
    const go = (x, z) => {
      if (!p.deck) {
        if (solids.fit(x, z, lo, hi, girth)) ({ x, z } = solids.out)
        // (once you are in something, by whatever accident, you come out of it, but not further in)
        else if (!caught || (solids.stuck(x, z, lo, hi, girth) && solids.hit.deep >= caught)) return false
        // (and not in one leap)
        const dx = x - p.x,
          dz = z - p.z,
          l = hypot(dx, dz),
          most = hypot(nx - ox, nz - oz) + 0.0032
        if (l > most) (x = p.x + (dx * most) / l), (z = p.z + (dz * most) / l)
      }
      if (!open(x, z)) return false
      p.x = x
      p.z = z
      return true
    }
    const held = rail(nx, nz)
    if (held) {
      // along the railing
      const k = (nx - p.x) * held.nx + (nz - p.z) * held.nz,
        x = nx - held.nx * k,
        z = nz - held.nz * k
      if (!go(x, z)) p.v = 0
    } else if (!go(nx, nz) && !go(nx, oz) && !go(ox, nz)) p.v = 0
    // (how fast you really get on: your legs do not run against a wall)
    p.real += (((p.x - ox) * cos(p.h) - (p.z - oz) * sin(p.h)) / dt - p.real) * min(1, dt * 14)
    // round a pole or a tree
    const post = !up && !p.on && stakeNear(p.x, p.z, FOOT * 0.8, feet)
    if (post) {
      const dx = p.x - post.x,
        dz = p.z - post.z,
        l = hypot(dx, dz) || 1,
        out = post.r + FOOT * 0.8
      go(post.x + (dx / l) * out, post.z + (dz / l) * out)
    }
    // not through vehicles either. One that comes at you at speed knocks you down
    const past = (b) => {
      if (!there(b, p) || (p.on && b.unit.kind.thin)) return
      const { vx, vz } = b,
        c = cos(b.h),
        s = sin(b.h),
        dx = p.x - b.x,
        dz = p.z - b.z,
        u = dx * c - dz * s,
        w = dx * s + dz * c,
        // (to the door of a car you squeeze through between it and the one that has stopped beside it; and past one that
        // stands in its garage)
        r = p.auto ? 0.004 : b.home ? 0.0068 : FOOT,
        ou = b.long + r - Math.abs(u),
        ow = b.wide + r - Math.abs(w)
      if (ou <= 0 || ow <= 0) return
      // (its corners are round: whoever walks against one slips past it, and so does a lorry that comes along the kerb)
      const bend = b.flank || b.rails ? 0 : min(0.016, b.wide * 0.6),
        cu = Math.abs(u) - b.long + bend,
        cw = Math.abs(w) - b.wide + bend,
        far = bend && cu > 0 && cw > 0 ? hypot(cu, cw) : 0
      if (far >= bend + r) return
      const above = feet - b.g
      if (p.air > 0 || above > 0.02) {
        // your feet are above it, or as good as (a motorcycle you can only jump over)
        const { kind: k, rider } = b.unit,
          top = topAt(k, clamp(u, -b.long + 0.001, b.long - 0.001), clamp(w, -b.wide + 0.001, b.wide - 0.001))
        if (k.thin ? above + knees > (rider ? 0.06 : min(top, 0.034)) : top <= above + STEP_ON) return
      }
      const bySide = b.flank || ow < (p.auto ? max(ou, 0.009) : ou),
        // (which way is out, seen from it)
        outU = Math.sign(u) * (far ? cu / far : bySide ? 0 : 1),
        outW = Math.sign(w) * (far ? cw / far : bySide ? 1 : 0),
        nx = outU * c + outW * s,
        nz = outW * c - outU * s,
        // (not in one leap when you come down beside it)
        out = min(far ? bend + r - far : bySide ? ow : ou, (0.3 + hypot(vx, vz) * 2.5) * dt),
        hard = vx * nx + vz * nz
      p.touch = b
      go(p.x + nx * out, p.z + nz * out)
      // (a train throws you off its track)
      const off = b.rails ? 0.17 * (Math.sign(w) || 1) : 0
      if (hard > 0.09 && !me.knock && !act) tumble(p, vx * (b.rails ? 1.3 : 1) + s * off, vz * (b.rails ? 1.3 : 1) + c * off, hard)
    }
    // nor through people: you step round them, and run into one and they stagger
    for (const u of people) {
      const q = u.o.position,
        dx = p.x - q.x,
        dz = p.z - q.z,
        l = hypot(dx, dz)
      if ((u.knock && !u.knock.up) || l > 0.019 || l < 1e-5 || Math.abs(feet - q.y) > 0.03) continue
      if (p.v > 0.11 && !p.blow && !u.knock && dx * cos(p.h) - dz * sin(p.h) < 0) {
        // (at full tilt they go down, otherwise they stagger)
        const f = p.v > 0.14 && Math.random() < 0.4
        u.knock = { t0: time, x: q.x, y: q.y, z: q.z, vx: cos(p.h) * 0.075, vz: -sin(p.h) * 0.075, a: f ? undefined : p.h, lie: 0.8, hop: 0.006, reel: !f, trod: f }
        p.v *= 0.45
        thump(0.12)
      } else go(q.x + (dx / l) * 0.019, q.z + (dz / l) * 0.019)
    }
    p.touch = null
    if (p.air > 0 && footing(p, p.x, p.z).wall && !footing(p, ox, oz).wall) {
      // over a vehicle, against a higher part of it (from the bed of a pickup to its cab): along it, or not at all
      if (!footing(p, p.x, oz).wall) p.z = oz
      else if (!footing(p, ox, p.z).wall) p.x = ox
      else {
        ;[p.x, p.z] = [ox, oz]
        p.v *= 0.5
      }
      p.touch = about[0]
    }
    for (const b of about) if (b.unit !== p.on?.b.unit) past(b)
    // the ground, or the top of something, under your feet
    const { top, on } = footing(p, p.x, p.z)
    if (inAir(p)) {
      if (p.air <= max(top, 1e-6) && p.vy < 0.04) {
        p.ease += p.air - top
        p.air = top
        on ? boardOn(p, on) : (p.on = null)
        landed(p, on)
      } else if (want > 0.02 && !me.knock && !act && p.vy < LEAP * 0.75 && p.vy > -0.45) {
        // against something in the air: your hands take hold of the edge
        const ahead = hold(p, 0.026, GRIP, !!p.touch)
        if (ahead && ahead.y - p.air > 0.004) return climbOn(p, ahead)
      }
    } else if (top < p.air - 0.014) {
      // over the edge
      ;[p.push[0], p.push[1]] = [p.on.vx, p.on.vz]
      p.on = null
    } else {
      p.ease += p.air - top
      p.air = top
      if (!on) p.on = null
      else if (on.unit !== p.on?.b.unit) boardOn(p, on)
    }
    grounded(p)
    // an iron ladder: walk against it and your hands take hold of it, or at its top walk back over the edge
    if (want > 0.02 && !p.auto && !p.on && !p.deck && !me.knock && !act && !p.blow && (p.lean = takesHold(p, mx / l, mz / l) ? p.lean + dt : 0) > (p.v > WALK * 1.4 || p.air > 0 ? 0 : 0.1)) return grabRungs(p)
    // (how steep the way is that you go: from one step of a stair to the next)
    const far = hypot(p.x - ox, p.z - oz)
    if (p.air > 0 || p.on) p.steep *= 1 - min(1, dt * 6)
    else p.steep += (p.y - feet) / 0.022 - p.steep * min(1, far / 0.022 + dt * 0.8)
  }
  // the height of the ground where you are now, and your own above it
  function grounded(p) {
    if (p.on) {
      // where you stand on it
      const { b } = p.on,
        c = cos(b.h),
        s = sin(b.h),
        dx = p.x - b.x,
        dz = p.z - b.z
      p.on.u = dx * c - dz * s
      p.on.w = dx * s + dz * c
      p.on.pu ??= p.on.u
      p.on.pw ??= p.on.w
      p.y = b.g
      p.deck = deckUnder(p.x, p.z, p.y)
      return
    }
    const height = p.y + p.air
    p.deck = deckUnder(p.x, p.z, p.y)
    // (the ground, or whatever stands there: a step, a terrace, a roof)
    const y = p.deck ? p.deck.y : floorFor(p.x, p.z, min(height, p.y < -0.02 ? 0 : height))
    // in the air, or the ground has just come to an end under you
    if (p.air > 0 || y < height - 0.02) p.air = max(1e-6, height - y)
    p.y = y
    p.steel = !p.deck && !!solids.floor.by?.steel && y > 0.003 && y > meshAt(p.x, p.z) + 0.003
    const rose = y + p.air - height
    if (Math.abs(rose) > 0.0012) p.ease -= rose
    // too deep to stand in
    // (an underpass lies as low as that, and is dry)
    if (height < LEVEL && dipAt(p.x, p.z)) return
    if (y < LEVEL - STAND - 0.004 && height < LEVEL - 0.004 && !me.knock) dive(p, height)
    else if (p.air > 0 && height < LEVEL && p.vy < -0.05) splash(p.x, p.z, 0.12, 0.012)
  }
  // ---- in the water: you swim where the camera looks; Shift (or the lever pushed all the way) and it is the crawl. Up an
  // earth bank you wade; on a wall there are iron ladders, which you climb when you swim up to them ----
  const SWIM = 0.036,
    CRAWL = 0.068,
    HANG = 0.044, // how deep your feet hang while you tread water
    STAND = 0.031, // up to here you can stand
    CHEST = 0.0395
  function dive(p, height = p.y) {
    const hard = clamp(-p.vy * 2.4, 0, 0.8)
    p.swim = { y: height, vy: p.vy * 0.8, lie: 0, at: 0, t: 0, next: 0.3, fast: 0, under: false, duck: 0, breath: 1, bubble: 0, freed: true, dives: false }
    if (hard > 0.1) splash(p.x, p.z, hard, 0.014)
    p.push = [p.push[0] + cos(p.h) * p.v, p.push[1] - sin(p.h) * p.v]
    p.air = p.vy = p.ease = p.dip[0] = p.dip[1] = p.v = 0
    p.on = p.climb = p.blow = p.deck = p.touch = p.jump = null
    p.flung = false
    p.y = height
  }
  let dives = 0
  function swimStep(p, dt, camYaw) {
    const s = p.swim,
      ix = (keys.has('right') ? 1 : 0) - (keys.has('left') ? 1 : 0),
      iy = (keys.has('up') ? 1 : 0) - (keys.has('down') ? 1 : 0),
      pushed = hypot(stick.x, stick.y),
      mx = cos(camYaw) * (iy + stick.y) + sin(camYaw) * (ix + stick.x),
      mz = -sin(camYaw) * (iy + stick.y) + cos(camYaw) * (ix + stick.x),
      l = hypot(mx, mz)
    let want = l < 0.01 ? 0 : ix || iy ? (keys.has('run') ? CRAWL : SWIM) : pushed < 0.14 ? 0 : mix(SWIM * 0.5, CRAWL, clamp((pushed - 0.2) / 0.7, 0, 1))
    s.t += dt
    p.turn = 0
    if (want) {
      const d = wrap(atan2(-mz, mx) - p.h)
      p.turn = clamp(d * 5, -3, 3)
      p.h += clamp(d * min(1, dt * 6), -3.4 * dt, 3.4 * dt)
      want *= max(0.1, cos(clamp(d, -1.5, 1.5)))
    }
    if (s.under) want = min(want, SWIM * 1.45)
    s.fast += ((!s.under && want > SWIM * 1.25 ? 1 : 0) - s.fast) * min(1, dt * 3.2)
    // every stroke pulls a little, in between you glide
    const f = s.at, beat = mix(strokePush(f), strokePush(f, true), s.fast)
    p.v += clamp(want * (1 + 0.55 * beat) - p.v, -0.034 * dt, 0.085 * dt)
    s.lie += ((p.v > 0.012 || s.duck > 0 ? min(1, max(p.v / 0.03, s.duck > 0 ? 1 : 0)) : 0) - s.lie) * min(1, dt * 3)
    s.at = (s.at + dt * mix(0.55, mix(0.36 + p.v * 9, 0.55 + p.v * 11, s.fast), s.lie)) % 1
    const bottom = floorAt(p.x, p.z, undefined, -1),
      chest = s.y + CHEST * 0.975
    if (s.under) {
      // down there: Space takes you up, C further down. You are a little lighter than the water
      s.duck = max(0, s.duck - dt)
      s.breath = max(0, s.breath - dt / 26)
      if (!s.breath) {
        drive.life = max(0, drive.life - 11 * dt)
        drive.hurtAt = time
      }
      // (no air left and hardly any life: up you go, whatever you press)
      const forced = (s.spent ||= !s.breath && drive.life < 25),
        up = forced || (keys.has('hand') && s.freed) ? 0.052 : 0,
        down = !forced && (keys.has('back') || s.duck > 0) ? (s.duck > 0 ? 0.07 : 0.05) : 0
      if (!keys.has('hand')) s.freed = true
      s.vy += ((up - down + (up || down ? 0 : 0.0016)) - s.vy) * min(1, dt * 4.5)
      s.y += s.vy * dt
      const low = bottom + 0.0125 - CHEST * 0.975
      if (s.y < low) (s.y = low), (s.vy = max(0, s.vy))
      if ((s.bubble -= dt) < 0) {
        s.bubble = Math.random() < 0.6 ? 0.07 : 0.8 + Math.random()
        const h = 0.017 * (0.4 + 0.6 * s.lie)
        mote(p.x + cos(p.h) * h + either(0.002), chest + 0.004, p.z - sin(p.h) * h + either(0.002), either(0.003), 0.03 + Math.random() * 0.012, either(0.003), 0.0012 + Math.random() * 0.0016, 0xd8efe2, 0.35 + (LEVEL - chest) * 20, 0, 0.55)
      }
      if (chest > LEVEL - 0.011 && s.duck <= 0 && s.vy > 0) {
        // your head is out again
        s.under = s.spent = false
        s.held = keys.has('back')
        s.t = 0
        splash(p.x, p.z, 0.08, 0.01)
        puff('bandpass', 1300, 0.12, 0.35, 0.09)
        if (s.breath < 0.25) puff('bandpass', 900, 0.14, 0.7, 0.2)
      }
    } else {
      s.breath = min(1, s.breath + dt / 3)
      s.duck = 0
      // up to the surface, and a slow swell
      s.vy += ((LEVEL - HANG + 0.0014 * sin(time * 1.9) - s.y) * 30 - s.vy * 6) * dt
      s.y += s.vy * dt
      if (!keys.has('back')) s.held = false
      if ((s.dives || (keys.has('back') && !s.held)) && s.t > 0.35) {
        if (s.breath < 0.3) {
          if (s.dives) tip('หายใจก่อน', 900)
        } else if (bottom < LEVEL - 0.045) {
          s.under = true
          s.freed = false
          s.duck = 0.62
          s.bubble = 0
          splash(p.x, p.z, 0.12, 0.012)
          foam(p.x, p.z, 0.02, 1.4, 0.7)
          if (dives++ < 2) tip(touch ? 'ค้าง “ขึ้น” = โผล่ขึ้นมาหายใจ · ค้าง “ลงลึก” = ดำลึกลงไป' : 'ค้าง Space = ขึ้นมาหายใจ · ค้าง C = ดำลึกลงไป', 4200)
        } else if (s.dives) tip('ตรงนี้น้ำตื้นไป ดำไม่ได้', 1400)
      }
    }
    s.dives = false
    const less = Math.exp(-2.6 * dt)
    p.push[0] *= less
    p.push[1] *= less
    let x = clamp(p.x + (cos(p.h) * p.v + p.push[0]) * dt, 0.11 - W / 2, W / 2 - 0.11),
      z = clamp(p.z + (p.push[1] - sin(p.h) * p.v) * dt, 0.11 - D / 2, D / 2 - 0.11)
    // boats push you aside
    for (const b of s.under && chest < LEVEL - 0.026 ? [] : boatsNear(x, z, 0.17)) {
      const hit = hullsMeet({ x, z, h: 0, long: 0.009, wide: 0.009 }, b)
      if (!hit) continue
      x += hit.nx * hit.deep
      z += hit.nz * hit.deep
      const v = b.c ? b.v : hypot(b.vx, b.vz)
      p.push[0] += hit.nx * v * 0.25
      p.push[1] += hit.nz * v * 0.25
    }
    // the planks of a pier: along them, or up onto them
    const planks = pierPush(x, z)
    if (planks) {
      const [nx, nz, deep] = planks,
        top = pierAt(x, z)
      x += nx * deep
      z += nz * deep
      if (want && !s.under && top < LEVEL + 0.03 && -(mx * nx + mz * nz) / l > 0.3) return void upLadder(p, { x, z, nx, nz, top })
    }
    // along the wall
    const off = shoreAt(x, z) + 0.011,
      wall = off > 0 && (!shore || shore.stone)
    if (wall) {
      const [nx, nz] = ashoreFrom(x, z)
      x -= nx * min(off, 0.02)
      z -= nz * min(off, 0.02)
      if (shoreAt(x, z) > -0.005) [x, z] = [p.x, p.z]
      const rungs = want && !s.under && ladderNear(x, z, 0.036)
      if (rungs && -(mx * rungs.nx + mz * rungs.nz) / l > 0.3) return void upLadder(p, rungs)
    }
    p.x = x
    p.z = z
    const ground = floorAt(x, z, undefined, -1)
    if (s.under) {
      p.y = s.y
      // (up the bank, until the water is too shallow for it)
      if (ground > LEVEL - 0.034) s.under = false
      return
    }
    if (s.y < ground) {
      s.y = ground
      s.vy = max(0, s.vy)
    }
    p.y = s.y
    // rings round you while you tread water; the water parts before you when you swim; foam where your feet beat it
    wake(s, p.x, p.z, p.h, p.v, dt, SWIMMER)
    if (s.t > s.next) {
      s.next = s.t + (p.v > 0.01 ? 0.32 : 0.7)
      if (p.v < 0.01) ring(p.x, p.z, 0.02, 1.5, 0.22)
      if (s.lie > 0.5) {
        const back = 0.036
        foam(p.x - cos(p.h) * back + either(0.004), p.z + sin(p.h) * back + either(0.004), 0.008 + p.v * 0.12, 1.1, 0.5)
        if (p.v > SWIM * 1.15) spray(p.x - cos(p.h) * back, p.z + sin(p.h) * back, 0.03, 3)
        puff('bandpass', 700 + Math.random() * 500, 0.03 + p.v * 0.8, 0.2, 0.05)
      }
    }
    if (ground > LEVEL - STAND) {
      // ground under your feet
      p.swim = null
      p.y = ground
      p.ease = s.y - ground
      p.v = min(p.v, WALK * 0.7)
      p.push[0] = p.push[1] = 0
    }
  }
  function upLadder(p, l) {
    // (a low platform is quickly done; over a railing it takes a swing of the legs)
    const low = l.top !== undefined,
      rail = !low && !!fenceAt(l.x + l.nx * 0.02, l.z + l.nz * 0.02, l.x - l.nx * 0.03, l.z - l.nz * 0.03)
    p.rungs = { l, t: 0, from: p.swim.y, h: p.h, x: p.x, z: p.z, pace: low ? 1.8 : 1, hop: low ? 0.004 : rail ? 0.03 : 0.008 }
    p.swim = null
    p.v = p.phase = 0
    knocking(0.06)
  }
  function rungStep(p, dt) {
    const r = p.rungs,
      { l } = r
    r.t += dt * r.pace
    // hands on the rail, up, and over the edge (over the railing too, where there is one)
    const grab = ease3(clamp(r.t / 0.25, 0, 1)),
      up = clamp((r.t - 0.2) / 1.5, 0, 1),
      over = ease3(clamp((r.t - 1.5) / 0.55, 0, 1)),
      off = mix(0.0125, -0.031, over)
    p.x = mix(r.x, l.x + l.nx * off, grab)
    p.z = mix(r.z, l.z + l.nz * off, grab)
    p.h = r.h + wrap(atan2(l.nz, -l.nx) - r.h) * grab
    p.y = mix(r.from, l.top ?? 0.0034, up) + sin(over * PI) * r.hop
    r.at = (up * 4.5) % 1
    if (Math.floor(up * 9) !== r.beat) {
      r.beat = Math.floor(up * 9)
      if (up < 1) puff('bandpass', 1900, 0.05, 0.05)
    }
    if (r.t < 2.1) return
    p.rungs = null
    p.air = 0
    p.y = floorAt(p.x, p.z)
  }
  // ---- the iron ladders of the houses (ascent.js): up and down them hand over hand, faster with Shift (down: you slide),
  // off at the top onto the roof, and let go with the jump button wherever you like ----
  const HOLD = 0.015 // how far beside it you still get hold of one
  function takesHold(p, mx, mz) {
    const y = p.y + p.air,
      it = ascents.at(p.x, p.z, y, HOLD)
    if (!it) return false
    const { q, up } = it,
      out = (p.x - q.x) * q.nx + (p.z - q.z) * q.nz,
      into = -(mx * q.nx + mz * q.nz)
    p.rung = it
    return up ? into > 0.6 && out < ascents.REST + 0.004 && (p.vy > -0.4 || p.air <= 0) && y < q.top - q.rung : into < -0.6 && out > -0.012 && p.v < WALK * 1.35 && p.air <= 0
  }
  function grabRungs(p, it = p.rung) {
    const { q, up } = it,
      y = p.y + p.air
    p.rungs = { q, how: 'on', t: 0, long: up ? 0.34 : 0.8, x: p.x, z: p.z, h: p.h, from: y, y: up ? clamp(y, q.y, q.top) : q.top - q.rung * 1.5, v: 0, at: 0, beat: 0, down: !up }
    p.v = p.real = p.acc = p.spin = p.air = p.vy = p.lean = p.steep = p.turn = 0
    p.push[0] = p.push[1] = 0
    p.y = y
    p.climb = p.blow = p.touch = p.prev = p.jump = null
    knocking(0.05)
    if ((climbs_ = (climbs_ || 0) + 1) < 3) tip(touch ? 'ดันคันโยกขึ้น/ลงเพื่อไต่ · แตะ “กระโดด” = ปล่อยมือ' : 'W ขึ้น · S ลง · Shift เร็วขึ้น (ขาลง = รูดลง) · Space ปล่อยมือ', 4200)
  }
  let climbs_ = 0
  function ironStep(p, dt) {
    const r = p.rungs,
      { q } = r,
      out = ascents.REST
    r.t += dt
    if (r.how === 'on') {
      // onto it; from the roof you turn round and feel for the rungs with your feet
      const f = min(1, r.t / r.long),
        g = ease3(f),
        turn = wrap(q.h - r.h)
      p.x = mix(r.x, q.x + q.nx * out, r.down ? ease3(min(1, f / 0.8)) : g)
      p.z = mix(r.z, q.z + q.nz * out, r.down ? ease3(min(1, f / 0.8)) : g)
      p.h = r.h + turn * (r.down ? ease3(min(1, f / 0.6)) : g)
      p.y = mix(r.from, r.y, r.down ? ease3(clamp((f - 0.45) / 0.55, 0, 1)) : g)
      if (f === 1) r.how = 'go'
    } else if (r.how === 'go') {
      const iy = (keys.has('up') ? 1 : 0) - (keys.has('down') ? 1 : 0) + stick.y,
        fast = keys.has('run') || Math.abs(stick.y) > 0.94,
        want = Math.abs(iy) < 0.25 ? 0 : iy > 0 ? (fast ? 0.047 : 0.031) : fast ? -0.15 : -0.034
      r.v += clamp(want - r.v, -0.42 * dt, (want ? 0.3 : 0.6) * dt)
      r.y += r.v * dt
      p.h = q.h
      if (keys.has('hand') && !drive.jumped) {
        // let go
        p.rungs = null
        p.y = r.y
        p.push = [q.nx * 0.05, q.nz * 0.05]
        p.air = 1e-6
        return grounded(p)
      }
      if (r.y <= q.y + 0.0004 && r.v <= 0) {
        // the ground under your feet
        p.rungs = null
        p.y = r.y
        gives(p, min(1, -r.v / 0.2))
        p.steel = false
        footfall(0.06 - r.v * 0.3)
        return grounded(p)
      }
      if (r.y >= q.top) {
        r.y = q.top
        if (want > 0) Object.assign(r, { how: 'over', t: 0 })
      }
      p.y = r.y
    } else {
      // between the rails and onto the roof, at a walk
      const d = out - WALK * 0.8 * r.t
      p.x = q.x + q.nx * d
      p.z = q.z + q.nz * d
      p.y = q.top
      p.v = p.real = WALK * 0.8
      if (d < ascents.INSIDE) p.rungs = null
      return
    }
    // whose turn it is: the foot that stands on a rung stays on it. Sliding down both hands and feet are on the rails
    const slides = r.v < -0.06
    r.slide = (r.slide || 0) + ((slides ? 1 : 0) - (r.slide || 0)) * min(1, dt * 12)
    r.at = slides ? 0 : fraction(0.25 + (p.y + 0.0117 - q.top - 0.4 * q.rung) / (2 * q.rung))
    const beat = Math.floor((p.y - q.y) / q.rung)
    if (beat !== r.beat && r.how === 'go') {
      r.beat = beat
      slides ? puff('bandpass', 2600, 0.05, 0.09) : puff('bandpass', 1500 + Math.random() * 500, 0.07, 0.05), slides || puff('lowpass', 260, 0.1, 0.06)
    }
  }
  // (not to be called wrapped: that is what brings an angle back into the circle, ways.js)
  const fraction = (v) => v - Math.floor(v)
  // knocked down, by a car, off your motorcycle or by somebody's fist: you fall as a body falls (limp.js), lie there for a
  // moment and get up. (vx, vz): what carries you along, hard: how hard it was; hit: where the push came in
  function tumble(p, vx, vz, hard, { hit = null, stay = 0.35 + min(1.1, hard * 1.6), tone = 0.3, lift = min(3.4, 0.4 + hard * 5), hurt = hard > 0.06 ? (hard - 0.05) * 125 : 0 } = {}) {
    if (!me.act || me.knock) return
    const k = 0.8 / MAN,
      sp = hypot(vx, vz) * k,
      t = min(1, 14 / (sp || 1)),
      v = [vx * k * t, lift, vz * k * t],
      a = me.act,
      c = cos(a.at[3]),
      s = sin(a.at[3]),
      ahead = v[0] * c - v[2] * s,
      by = Math.abs(v[0] * s + v[2] * c)
    limp.fall(me, { v, hit: hit || { high: 0.6, x: v[0] * 0.5, y: 0.6, z: v[2] * 0.5 }, wish: ahead > max(0.6, by) ? 1 : ahead < -max(0.6, by) ? 0 : 2, tone })
    a.job = { name: 'limp', quick: 30 }
    me.knock = { t0: time, lie: Infinity, own: true, stay, long: 0 }
    p.on = p.climb = p.blow = p.jump = null
    p.air = p.vy = p.ease = p.dip[0] = p.dip[1] = p.v = p.acc = p.spin = p.push[0] = p.push[1] = 0
    p.prev = null
    // (being run over, or coming off something fast, costs you more than a stumble)
    if (hurt) {
      drive.life = max(0, drive.life - hurt)
      drive.hurtAt = time
    }
    jolt(0.2 + hard * 0.5, vx, vz)
    bump(min(0.4, 0.08 + hard * 0.4))
  }
  // down there, frame by frame
  function lying(p, dt) {
    const k = me.knock,
      a = me.act,
      o = me.o.position
    if (a.limp) {
      limp.step(me, dt, brawl.world({ x: o.x, y: p.y + (p.air || 0), z: o.z }))
      p.x = o.x
      p.z = o.z
      p.y = o.y
      const hips = o.y + (a.at[4] * (a.limp.X[1] + a.limp.X[4])) / 2
      if (o.y < LEVEL - STAND && hips < LEVEL && !dipAt(o.x, o.z)) {
        // into the water
        delete me.knock
        a.job = a.limp = null
        p.vy = -0.12
        p.h = me.o.rotation.y
        return void dive(p, hips - HANG * 0.6)
      }
      if (a.limp.still > k.stay || time - k.t0 > 5.5) {
        k.long = limp.rise(me, 2.15)
        p.h = me.o.rotation.y
      }
      return
    }
    const j = a.job,
      [x, z] = limp.rose(j, j.t, j.t + dt, 0),
      nx = p.x + (x * cos(p.h) + z * sin(p.h)) * MAN,
      nz = p.z + (z * cos(p.h) - x * sin(p.h)) * MAN
    if (!solid(nx, nz, true, p.y, false, false) && (p.deck || !solids.stuck(nx, nz, p.y + STEP_ON, p.y + TALL, 0.004))) (p.x = nx), (p.z = nz)
    p.deck = deckUnder(p.x, p.z, p.y)
    p.y = floorFor(p.x, p.z, p.y)
    o.set(p.x, p.y, p.z)
    a.v = 0
    if ((j.t += dt) < k.long) return
    delete me.knock
    a.job = null
    p.prev = null
    drive.life = max(drive.life, 45)
  }
  // standing on a vehicle you are drawn on top of it, where it stands in this picture: tilted and swaying with it
  function aboard(p, t) {
    const { b, u, w, pu, pw } = p.on,
      { o, pitch, lean } = b.unit,
      cp = cos(pitch),
      sp = sin(pitch),
      cl = cos(lean),
      sl = sin(lean),
      x = mix(pu, u, t),
      y = p.air,
      z = mix(pw, w, t),
      up = x * sp + y * cp
    return v3.set(x * cp - y * sp, up * cl - z * sl, up * sl + z * cl).applyEuler(o.rotation).add(o.position)
  }
  // the ground under one of your feet
  const underfoot = (x, z) => (p0.on || p0.deck ? p0.y + p0.air : floorFor(x, z, p0.y))
  let p0 = null
  // t: how far between the last two steps
  function drawMe(p, t, dt) {
    const o = me.o,
      a = acts.take(me),
      [x, z, h] = between(p, t),
      metre = MAN
    p0 = p
    me.tall = 1
    helmet(null)
    a.ground = underfoot
    a.v = max(0, min(p.v, max(p.real, 0) + 0.004)) / metre
    a.job = a.look = null
    a.give = 0
    a.ready = !p.on && time - (p.wary ?? -9) < 3.4
    a.hides = time < (p.hides || 0) ? 1 : 0
    if (p.rungs?.q && p.rungs.how !== 'over') {
      const { at, slide = 0, q, how, t: since, long } = p.rungs,
        // (you rise from rung to rung, not evenly)
        part = fraction((at - 0.25) * 2),
        y = mix(p.was ?? p.y, p.y, t) + (how === 'go' ? (1 - slide) * q.rung * ((1 - cos(PI * part)) / 2 - part) : 0)
      o.position.set(x, y, z)
      o.rotation.set(0, h, 0)
      a.job = p.rungs.down && how === 'on' && since < long * 0.3 ? null : { name: 'clip', clip: 'ladder', at, quick: how === 'on' ? 9 : 24 }
      return
    }
    if (p.swim || (p.rungs && !p.rungs.q)) {
      const { swim: s } = p,
        // (treading water you stand in it, swimming you lie in it: turned about your chest)
        // (under it: along the way you go, head first)
        tip_ = s?.under ? clamp(atan2(-s.vy, max(0.02, p.v)), -1.15, 1.15) : 0,
        lean = s ? mix(0.2, 1.38 + (s.deep = (s.deep || 0) + (tip_ + (s.under ? 0.12 : 0) - (s.deep || 0)) * (1 - Math.exp(-7 * dt))), ease3(s.lie)) : 0.06,
        y = mix(p.was ?? p.y, p.y, t) + CHEST * (s ? 0.975 : 1)
      o.position.set(x - cos(h) * sin(lean) * CHEST, y - cos(lean) * CHEST, z + sin(h) * sin(lean) * CHEST)
      o.rotation.set(0, h, -lean, 'YXZ')
      a.job = s ? { name: 'swim', lie: s.lie, at: s.at, fast: s.fast, quick: 8 } : { name: 'clip', clip: 'ladder', at: p.rungs.at || 0, quick: 9 }
      return
    }
    // (your knees give when you land)
    a.give = clamp(acts.follow1(p.dip, 0, 9, dt), 0, 1)
    if (p.on) {
      o.position.copy(aboard(p, t))
      o.position.y += p.ease
    } else {
      const now = p.y + p.air + p.ease
      o.position.set(x, mix(p.was ?? now, now, t), z)
    }
    o.rotation.set(0, h, 0)
    if (p.climb) {
      const { t: at, long, edge, r0, r, b, ex, ez } = p.climb,
        f = min(1, at / long),
        ahead = b ? r0 - r * ease3(clamp((f - 0.36) / 0.64, 0, 1)) : (ex - x) * cos(h) - (ez - z) * sin(h)
      a.job = { name: 'climb', f, ahead: ahead / metre, high: (edge - p.air) / metre, quick: 11 }
      return
    }
    const { jump } = p
    if (jump?.shown) {
      // (whether you run on when you are down: as fast as you are now)
      const on = clamp((p.v - WALK * 1.2) / (WALK * 0.5), 0, 1)
      jump.on = jump.on == null ? on : jump.on + (on - jump.on) * min(1, dt * 8)
      a.job = { name: 'air', f: jump.f, run: jump.run, on: jump.on, fall: jump.fall, quick: jump.f < 0 ? 26 : 15 }
    }
    if (p.blow && !(p.blow.pre > 0)) a.job = p.blow.job
    // into the bend, forward when you set off, back when you stop
    a.lean = [clamp(p.acc * 0.42, -0.17, 0.12), clamp(-p.spin * p.v * 0.42, -0.26, 0.26)]
    // your eyes go where the camera looks, as far as a neck turns
    const yaw = wrap(drive.camYaw + look.yaw - h)
    a.look = p.auto || Math.abs(yaw) > 2.1 ? null : [yaw * (p.v > 0.01 ? 0.75 : 0.85), clamp(-look.pitch * 0.6, -0.35, 0.3)]
  }
  // ---- fists and feet: E / ต่อย, Q / เตะ. Left, right, left from below, right from the side; a push with the sole, a kick
  // round to the ribs or the head: as real people did them (acts.js), up to whoever stands in front of you. They reel or
  // fall and may strike back (fight.js); metal gets a dent, a motorcycle goes over ----
  const PUNCHES = ['jab', 'cross', 'upper', 'hook'],
    KICKS = ['push', 'kick', 'push', 'kick', 'high', 'kick', 'push', 'spin'],
    ARMS = 0.042 // from a bonnet you still reach somebody in the street, from a roof you do not
  let combo = 0,
    kicks = Math.floor(Math.random() * 4),
    blowNo = 0
  function fight(name) {
    const d = drive,
      p = d?.walker,
      a = me.act
    if (!p || d.mode !== 'foot' || d.act || me.knock || fishing || !a || p.swim || p.rungs || p.climb) return
    // one after the other
    if (p.blow) return void (p.blow.next = p.blow.t > p.blow.hit * 0.5 ? name : null)
    // round to the nearest one in front of you
    let target = null,
      best = 0.08
    // (in the middle of a leap only at somebody who is in its way)
    const front = inAir(p) && p.v > 0.06 ? 0.8 : -0.2
    for (const u of party.room ? [...people, ...party.folk()] : people) {
      if (u.knock && !u.knock.reel && !u.knock.up) continue
      const { x, y, z } = u.o.position,
        dx = x - p.x,
        dz = z - p.z,
        l = hypot(dx, dz) || 1,
        ahead = (dx * cos(p.h) - dz * sin(p.h)) / l
      if (Math.abs(p.y + p.air - y) > ARMS) continue
      if (ahead > front && l * (1.6 - 0.6 * ahead) < best) [target, best] = [u, l * (1.6 - 0.6 * ahead)]
    }
    let kind
    // (on the roof of a car, with nobody in front of you, you stamp on it; in the air both knees are up already)
    if (name === 'kick') kind = p.on && !target ? 'stamp' : inAir(p) ? 'push' : KICKS[kicks++ % KICKS.length]
    else {
      if (time - (p.struck || -9) > 1.4) combo = 0
      kind = PUNCHES[combo++ % 4]
    }
    const clip = kind === 'stamp' ? null : brawl.stanced(kind, a.side),
      c = clip && acts.moveOf(clip),
      b = (p.blow = { name, kind, clip, t: 0, s: 0, hit: c ? c.c.hit : 0.3, long: c ? c.long : 0.66, reach: c ? c.c.reach[0] : 0, high: c ? c.c.reach[1] : 0, target, near: 0, pre: 0, done: false, next: null, flies: inAir(p) })
    p.struck = p.wary = time
    if (clip && target) {
      const far = hypot(target.o.position.x - p.x, target.o.position.z - p.z) / MAN - b.reach - 0.1
      b.near = clamp(far, -0.16, 0.42)
      // (too far away: a few quick steps first)
      if (far > 0.42 && !b.flies) b.pre = 0.5
    } else if (clip && !b.flies) {
      // metal or a wall: that far, and no further
      const wall = (b.wall = before(p, (b.reach + 0.45) * MAN))
      if (wall) b.near = clamp(wall.r / MAN - b.reach - (name === 'kick' ? 0.06 : 0.09), -0.3, 0.42)
    }
    b.job = clip
      ? { name: 'move', clip, t: 0, no: ++blowNo, stands: !b.flies, steps: true, still: b.flies, quick: 18, aim: b.target ? () => acts.mark(b.target, BLOWS[kind].at) : b.wall ? () => [b.wall.x, p.y + p.air + b.wall.high * MAN, b.wall.z] : null }
      : { name: 'stamp', t: 0, no: ++blowNo, stands: true, steps: true, quick: 14 }
  }
  const swishes = (b) => swish(b.name === 'kick' ? 0.42 : 0.28)
  function striking(p, dt) {
    const b = p.blow
    if (b.pre > 0) return void (b.pre = max(0, b.pre - dt))
    if (!b.t) swishes(b)
    // (the moment it lands it sticks a little)
    b.t += dt * (b.stuck > 0 ? 0.25 : 1)
    b.stuck = max(0, (b.stuck || 0) - dt)
    b.job.t = b.t
    if (!b.done) {
      // (a leap with the foot ahead: it stays out for a while, and whoever comes in its way gets it)
      const lands = b.t >= b.hit ? land(p, b) : b.flies && b.t > b.hit * 0.5 && land(p, b, true)
      b.done = lands || b.t >= b.hit + (b.flies ? 0.24 : 0)
      if (lands) {
        b.t = max(b.t, b.hit)
        buzz(18)
        b.stuck = 0.06
      }
    }
    // on to the next one, or off you go
    const over = b.t >= b.long,
      off = b.done && (b.next ? b.t > b.hit + 0.13 : p.wants > 0.02 && b.t > b.hit + 0.24)
    if (!over && !off && !(b.flies && !inAir(p))) return
    if (b.done && BLOWS[b.kind]?.flips) me.act.side = 1 - me.act.side
    p.blow = null
    p.struck = p.wary = time
    if (b.next) fight(b.next)
  }
  // what stands before you, up to so far: { x, z, r, high (metres), b (a vehicle, or null) } or null
  function before(p, far) {
    const fx = cos(p.h),
      fz = -sin(p.h),
      boxes = [drive.body, ...loose, ...parkedNear.filter((q) => q.b && !q.hit).map((q) => q.b), ...traffic.filter((q) => !q.free).map(boxOfCar), ...party.bodies]
    for (let r = 0.004; r < far; r += 0.002) {
      const x = p.x + fx * r,
        z = p.z + fz * r
      for (const b of boxes) {
        if (!b.unit.visible || Math.abs(b.g - p.y) > 0.07 || b.unit === p.on?.b.unit) continue
        const dx = x - b.x,
          dz = z - b.z,
          c = cos(b.h),
          s = sin(b.h),
          u = dx * c - dz * s,
          w = dx * s + dz * c
        if (Math.abs(u) > b.long || Math.abs(w) > b.wide) continue
        const top = b.g - p.y + topAt(b.unit.kind, u, w)
        // (your feet are above it)
        if (p.air > 0.01 && top < p.air + 0.006) continue
        return { x, z, r, b, high: clamp(top / MAN - 0.12, 0.45, 1.15) }
      }
      if (stakeNear(x, z, 0.004) || (!p.deck && solids.stuck(x, z, p.y + p.air + 0.02, p.y + p.air + 0.04, 0.001))) return { x, z, r, b: null, high: 1.2 }
    }
    return null
  }
  // it lands: on people first, or else on what stands there. True: it hit something
  // early: only for somebody the foot really gets to already
  function land(p, b, early = false) {
    if (b.kind === 'stamp') return stamp(p)
    const fx = cos(p.h),
      fz = -sin(p.h),
      kick = b.name === 'kick',
      { hurt, force, down } = BLOWS[b.kind]
    let hit = false
    for (const u of party.room ? [...people, ...party.folk()] : people) {
      if (u.knock && !u.knock.reel && !u.knock.up) continue
      const { x, y, z } = u.o.position,
        dx = x - p.x,
        dz = z - p.z,
        l = hypot(dx, dz) || 1
      if (l > (b.reach + (early ? 0 : u === b.target ? 0.42 : 0.12)) * MAN || (dx * fx + dz * fz) / l < (u === b.target ? 0.6 : kick ? 0.7 : 0.85)) continue
      if (Math.abs(p.y + p.air - y) > ARMS) continue
      hit = true
      const hard = 1 + min(0.5, p.v * 3)
      if (u.palOf) {
        party.hit(u.palOf, { hurt: hurt * hard, force: force * hard, down: b.flies ? 1 : down, high: HIGH[BLOWS[b.kind].at], fx, fz })
        if (!kick) break
        continue
      }
      if (!brawl.struck(u, { hurt: hurt * hard, force: force * hard, down, high: HIGH[BLOWS[b.kind].at], fx, fz }, b.flies))
        u.knock = { t0: time, x, y, z, vx: fx * 0.15, vz: fz * 0.15, a: atan2(fz, -fx), lie: 2, hop: 0.012 }
      alarm(u, p)
      if (!kick) break
    }
    if (hit) {
      thump(kick ? 0.5 : 0.35)
      jolt(kick ? 0.09 : 0.05, fx, fz)
      return true
    }
    const at = !early && before(p, (b.reach + 0.25) * MAN)
    if (!at) return false
    if (at.b) batter(at.b, at.x, at.z, fx, fz, kick)
    else {
      thump(kick ? 0.3 : 0.2)
      jolt(kick ? 0.05 : 0.02, fx, fz)
    }
    return true
  }
  // and what somebody does to you. (In the water, or while you get into a car, they let you be)
  function hurtYou({ fx, fz, force, hurt, high, down }) {
    const d = drive,
      p = d.walker,
      a = me.act
    if (!p || me.knock || !a || p.swim || p.rungs || (d.act && d.act.stage !== 'go')) return
    if (fishing) packUp()
    if (d.act) d.act = p.auto = null
    d.life = max(0, d.life - hurt * 0.62)
    d.hurtAt = p.wary = time
    thump(0.22 + force * 0.14)
    buzz(35)
    if (d.life <= 0 || inAir(p) || Math.random() < down * 0.35) {
      jolt(0.16, fx, fz)
      tumble(p, fx * 0.028 * force, fz * 0.028 * force, 0.02, { hit: { high, x: fx * force * 2.3, y: 0.4, z: fz * force * 2.3 }, stay: d.life <= 0 ? 1.6 : 0.4, tone: d.life <= 0 ? 0.4 : 1 })
      return
    }
    jolt(0.07 * force, fx, fz)
    acts.struck(me, fx, fz, force, high)
    a.quick = 18
    p.push[0] += fx * force * 0.075
    p.push[1] += fz * force * 0.075
    p.hides = time + 0.32
    if (p.blow && !p.blow.done && force > 1) p.blow = null
  }
  brawl.lend({
    you: () => {
      const d = drive,
        p = d?.walker
      if (!p || d.mode !== 'foot' || p.swim || p.rungs || (d.act && d.act.stage !== 'go')) return null
      return { x: me.o.position.x, y: p.y, z: me.o.position.z, air: p.air, unit: me, down: !!me.knock || p.air > 0.03 }
    },
    car: () => (drive ? { x: drive.body.x, y: drive.body.g, z: drive.body.z } : null),
    people: () => people,
    hulls: () => [drive.body, ...loose, ...parkedNear.filter((q) => q.b && !q.hit).map((q) => q.b), ...traffic.filter((q) => !q.free).map(boxOfCar), ...(trains?.state.near || []), ...party.bodies],
    hurt: hurtYou,
    swish,
    // somebody has fallen into the canal: they swim ashore
    swims: (r) => {
      const { x, z, h, u } = r
      r.stray = false
      brawl.leave(r)
      const rider = thrownOff.find((q) => q.u === u)
      if (rider || fled.some((f) => f.u === u)) u.visible = false
      // (whoever lives here is away for a while: the one in the water is them)
      else u.swam = time + 30
      if (!rider || !(rider.b.sea && rider.b.sea.in !== null)) swimmer(x, z, h, u.paint, 0.2, u)
    },
  })
  rage.lend({
    you: () => {
      const d = drive,
        p = d?.walker
      if (!p || d.mode !== 'foot') return d && !d.body.unit.kind.boat ? { x: d.body.x, z: d.body.z, y: d.body.g, vx: d.body.vx, vz: d.body.vz, on: null, off: !!d.body.sea, down: false } : null
      return { x: p.x, z: p.z, y: p.y, vx: cos(p.h) * p.v, vz: -sin(p.h) * p.v, on: p.on?.b.unit || null, off: !!(p.swim || p.rungs || (p.on && p.air > 0.02)), down: !!me.knock }
    },
    horn: (u) => toot(hypot(u.o.position.x - focus[0], u.o.position.z - focus[1]), u.kind.name),
    squeal: (b, k) => squeal((k * 0.16) / (1 + (hypot(b.x - focus[0], b.z - focus[1]) / 0.35) ** 2)),
  })
  // on the metal under your feet: it gives a little more every time
  function stamp(p) {
    if (!p.on) return false
    const { b, u, w } = p.on,
      { unit } = b,
      k = 1 / unit.kind.scale,
      deep = troddenAt(unit, u, w)
    gives(p, 0.35)
    crunch(0.07)
    knocking(0.2)
    const its = b.q || b.c
    if (its) rage.anger(its, 0.5)
    if (deep * k < 0.07) {
      addDent(unit, u * k, (p.air + p.y - b.g + deep) * k, w * k, 0, -1, 0, 0.2, 0.03)
      unit.damage = (unit.damage || 0) + 0.004
    }
    shatter(p.x, p.y + p.air + 0.003, p.z, 0.04, unit)
    jolt(0.05, 0, 0)
    return true
  }
  function batter(b, x, z, fx, fz, kick) {
    const { unit } = b,
      q = b.q || b.c,
      place = parkedNear.find((k) => k.b === b)
    if (kick && unit.kind.name === 'bike' && !b.down && !b.pal) {
      // over it goes, and whoever sat on it
      const f = q ? q.free || setFree(q) : place ? unpark(place) : b
      loose.add(f === drive.body ? null : f)
      loose.delete(null)
      f.vx += fx * 0.07
      f.vz += fz * 0.07
      thrown(f, 0.12)
      crunch(0.1)
      return
    }
    dent(b, x, z, fx, fz, kick ? 0.032 : 0.012)
    if (kick) shatter(x, b.g + 0.02, z, 0.05, unit)
    kick ? crunch(0.09) : thump(0.4)
    if (q) rage.anger(q, kick ? 0.6 : 0.25)
  }
  // people who see it run off
  function alarm(u, p) {
    for (const s of strollers) if (s.q && (s.u === u || hypot(s.u.o.position.x - p.x, s.u.o.position.z - p.z) < 0.24)) s.scared = time + 5 + Math.random() * 3
  }
  // a light tremble in your hand, on phones that can
  const buzz = (ms) => touch && !muted && navigator.vibrate?.(ms)

  // ---- F: getting in and out. You walk to the driver's door (on the right, as in Thailand), it opens, you sit
  // down, it shuts; and the other way round. Any vehicle will do: your own, one you have left somewhere, or one from
  // the traffic, whose driver then has to get out ----
  const NAMES = { sedan: 'รถเก๋ง', pickup: 'รถกระบะ', van: 'รถตู้', songthaew: 'รถสองแถว', tuktuk: 'รถตุ๊กตุ๊ก', truck: 'รถบรรทุก', bike: 'มอเตอร์ไซค์', saleng: 'ซาเล้ง', longtail: 'เรือหางยาว', sampan: 'เรือพาย' }
  // a point of a vehicle (along, to the right) on the board
  const spot = (b, u, w) => [b.x + cos(b.h) * u + sin(b.h) * w, b.z - sin(b.h) * u + cos(b.h) * w]
  const saddle = (k) => (k.name === 'bike' ? 0 : (k.name === 'saleng' ? 0.4 : 0.38) * LEN)
  const boxOfCar = (q) => {
    const { position: at, rotation } = q.car.o,
      h = rotation.y
    return { x: at.x, z: at.z, h, g: at.y, vx: cos(h) * q.v, vz: -sin(h) * q.v, long: q.long, wide: q.wide, unit: q.car, q }
  }
  // the vehicle within reach: { b: its body (or, in the traffic, its box, and q), far }
  function within(p) {
    if (p.on) return p.on.b.pal ? null : { b: p.on.b, far: 0 }
    let best = null
    const look = (b, less = 0) => {
      if (!b.unit.visible || b.sea || Math.abs(b.g - p.y - p.air) > 0.045) return
      const c = cos(b.h),
        s = sin(b.h),
        dx = p.x - b.x,
        dz = p.z - b.z,
        far = hypot(max(0, Math.abs(dx * c - dz * s) - b.long), max(0, Math.abs(dx * s + dz * c) - b.wide)) + less
      if (far < (best ? best.far : 0.1)) best = { b, far }
    }
    look(drive.body)
    for (const b of loose) look(b)
    for (const { b, hit } of parkedNear) if (b && !hit) look(b)
    // (one that drives past is not as easy to get hold of as the one that stands next to you)
    for (const q of traffic) if (!q.free && q.v < 0.3) look(boxOfCar(q), q.v * 0.3)
    return best
  }
  // where there is room to stand beside the driver's seat: a side (1 the right, -1 the left) times how far out, as a
  // multiple of the usual step; 0: nowhere
  function sideOf(b, prefer = 1) {
    const [u, w] = b.unit.kind.seat,
      others = traffic.filter((q) => q.car !== b.unit).map(boxOfCar)
    // (motorcycles stand so close together in a row that you get on over the next one)
    if (!b.unit.kind.thin) for (const o of [drive.body, ...loose, ...parkedNear.map((p) => p.b)]) if (o && o.unit !== b.unit && o.unit.visible) others.push(o)
    // jammed in between other vehicles you still squeeze out, only a wall on both sides keeps the doors shut
    for (const room of [true, false])
      for (const s of [prefer, -prefer])
        for (const far of [1, 1.3, 1.6]) {
          const [x, z] = spot(b, u, w * s * far)
          if (solid(x, z, true, b.g, aloft(b))) continue
          if (b.sus && (Math.abs(floorFor(x, z, b.g) - b.g) > 0.03 || solids.stuck(x, z, b.g + STEP_ON, b.g + TALL, GIRTH))) continue
          if (!room || !others.some((o) => clash({ x, z, h: b.h, g: b.g, long: 0.012, wide: 0.012 }, o))) return s * far
        }
    return 0
  }
  function door() {
    const d = drive
    if (!d) return
    if (fishing) return packUp()
    if (race && race.phase !== 'call') return tip(`กำลังแข่งอยู่ · ${touch ? 'แตะ “เลิกแข่ง”' : 'กด Esc'} ถ้าจะเลิก`, 1800)
    if (d.act) {
      // F again on the way there: never mind
      if (d.act.stage === 'go') d.act = d.walker.auto = null
      // half in, or half out: the other way as soon as that is done
      else d.act.again = true
      return
    }
    if (d.mode === 'car') {
      // it stops first (in the water: out through the window, at once)
      d.stop = d.body.sea ? true : !d.stop
      return
    }
    if (me.knock || d.walker.rungs) return
    const w = d.walker,
      it = w.swim ? null : within(w),
      boat = boatWithin(w)
    if (burden < 1) return tip('ถือของอยู่ ขึ้นรถหรือลงเรือไม่ได้ · ซ่อนของก่อน', 2200)
    if (boat && !(it && it.far < boat.far)) return getAboard(boat.b)
    if (!it && !w.swim && !w.climb && !w.on && !fishing) {
      const rung = ascents.at(w.x, w.z, w.y + w.air, 0.034)
      if (rung) return grabRungs(w, rung)
    }
    if (w.swim) return tip(touch ? 'ว่ายไปที่เรือ บันไดเหล็ก หรือตลิ่ง' : 'ว่ายไปที่เรือ (กด F ขึ้นเรือ) บันไดเหล็ก หรือตลิ่ง', 2200)
    if (!it) return tip(`เดินไปใกล้รถคันไหนก็ได้ แล้ว${touch ? 'แตะปุ่ม “ขึ้นรถ”' : 'กด F เพื่อขึ้นรถ'}`, 2200)
    const { b } = it,
      dx = w.x - b.x,
      dz = w.z - b.z,
      right = dx * sin(b.h) + dz * cos(b.h) > 0,
      side = b.unit.kind.name === 'bike' ? sideOf(b, right ? 1 : -1) : sideOf(b)
    if (!side) return tip('ประตูติด เปิดไม่ได้', 1600)
    w.blow = null
    d.act = { way: 'in', stage: 'go', t: 0, push: stick.n, b, q: b.q || b.c || null, side: Math.sign(side), far: Math.abs(side) }
  }
  // out of the car: it stands still now
  function stepOut() {
    const d = drive,
      b = d.body,
      { kind: k } = b.unit
    d.stop = false
    const side = k.name === 'bike' ? sideOf(b, -1) : sideOf(b)
    if (!side) return tip('ประตูติด ขยับรถก่อน', 1500)
    const [x, z] = spot(b, k.seat[0], saddle(k))
    d.walker = newWalker(x, z, b.g, b.h)
    d.moved = cut()
    d.mode = 'foot'
    d.act = { way: 'out', stage: 'open', t: 0, b, side: Math.sign(side), far: Math.abs(side) }
    me.o.position.set(x, b.g, z)
    keys.delete('hand')
    tip('', 0)
  }
  // out of a car that goes under: through the window on the side where there is room
  function swimOut() {
    const d = drive,
      b = d.body,
      { kind: k } = b.unit
    let at = null
    for (const s of k.thin ? [0] : [1, -1, 0]) {
      const [x, z] = spot(b, k.thin ? 0 : k.seat[0], (k.wide + 0.016) * s)
      if (openWater(x, z, -1) > 0.012) {
        at = [x, z]
        break
      }
    }
    at ??= [b.x, b.z]
    d.stop = false
    d.walker = newWalker(at[0], at[1], LEVEL - HANG - 0.012, b.h)
    dive(d.walker)
    d.moved = cut()
    d.mode = 'foot'
    d.act = null
    if (me.visible) acts.take(me).jump = true
    else acts.anew(me)
    me.visible = true
    delete me.knock
    b.unit.rider = false
    splash(at[0], at[1], 0.12, 0.012)
    keys.delete('hand')
    look.yaw = look.pitch = 0
    tip(touch ? 'ว่ายเข้าฝั่ง หรือไปที่บันไดเหล็กริมกำแพง · แตะ “เรียกรถ” ขึ้นฝั่งพร้อมรถคันใหม่' : 'ว่ายเข้าฝั่ง หรือไปที่บันไดเหล็กริมกำแพง (Shift ว่ายเร็ว) · กด R ขึ้นฝั่งพร้อมรถคันใหม่', 7000)
  }
  // it is yours now: out of its lane, and whoever drove it stands in the road
  function take(act) {
    const d = drive,
      { q, side } = act
    let { b } = act
    if (q) {
      b = q.free || setFree(q)
      loose.delete(b)
      b.mad = null
      q.free = null
      forget(q)
      q.ln.cars.splice(q.ln.cars.indexOf(q), 1)
      stolen.push({ q, ln: q.ln, extra: extras.delete(q) })
      // (at once: your own body stands in the very same place)
      traffic = traffic.filter((c) => c !== q)
      awake = awake.filter((c) => c !== q)
      b.c = null
      b.unit.brake = b.unit.back = false
      if (b.unit.rider) {
        turnOut(b, side)
        // (whoever sat behind gets off as well)
        if (b.unit.kind.name === 'bike' && riders.aboard(b.unit)[1]) turnOut(b, side, 1)
      }
    } else {
      loose.delete(b)
      letGo(b)
      const i = strays.indexOf(b)
      if (i >= 0) strays.splice(i, 1)
    }
    act.q = null
    if (b !== d.body) {
      // the one you came with stays where it is
      const old = d.body
      if (old.unit.visible) leaveBehind(old)
      b.unit.signal = 0
      b.unit.dead = false
      b.unit.keepDents = true
      d.body = act.b = Object.assign(newCar(b.unit, b.x, b.z, b.h, b.g), { down: b.down, fall: b.fall, lean: b.unit.lean, sus: b.sus })
    }
  }
  function leaveBehind(old) {
    const b = bodyOf(old.unit, old.x, old.z, old.h, old.g)
    if (old.sea) b.sea = old.sea
    b.sus = old.sus
    b.unit.keepDents = b.unit.brake = b.unit.back = false
    b.unit.rider = false
    b.down = old.down
    b.fall = old.fall
    strays.push(b)
    loose.add(b)
    // more than a handful: the furthest one is gone
    if (strays.length > 5) {
      strays.sort((p, q) => hypot(p.x - b.x, p.z - b.z) - hypot(q.x - b.x, q.z - b.z))
      const gone = strays.pop()
      loose.delete(gone)
      gone.unit.visible = false
      heal(gone.unit)
      const i = stolen.findIndex(({ q, extra }) => extra && q.car === gone.unit)
      if (i >= 0) home(stolen.splice(i, 1)[0])
    }
    return b
  }
  // whoever drove it: pulled out, stumbles aside, then runs
  const fled = []
  function turnOut(b, side, seat = 0) {
    let f = fled.find((r) => !r.u.visible)
    if (!f) {
      if (fled.length > 5) return
      const u = walkers.add(0xffffff, 0x2b3a55)
      if (!u) return
      fled.push((f = { u }))
    }
    const k = b.unit.kind,
      s = k.thin ? -side : side,
      [x, z] = spot(b, k.seat[0] - 0.02 - 0.022 * seat, (k.seat[1] + 0.02) * s),
      a = b.h - (PI / 2) * s
    if (!k.thin || !riders.becomes(f.u, b.unit, seat)) {
      f.u.paint.set(SHIRTS[Math.floor(Math.random() * SHIRTS.length)])
      f.u.wear = 0
      f.u.trim = 0x2b3a55
      f.u.seed = Math.floor(Math.random() * 1e6)
      f.u.as = undefined
    }
    f.u.visible = true
    f.u.kind.age = 99
    Object.assign(f, { x, z, h: a + either(0.5), v: 0, y: b.g, t: time, turned: 0 })
    f.u.o.position.set(x, b.g, z)
    f.u.o.rotation.set(0, a + PI, 0)
    f.u.h = a + PI
    f.u.v = 0
    f.u.knock = { t0: time, x, y: b.g, z, vx: cos(a) * 0.1, vz: -sin(a) * 0.1, a: a, lie: 0.9, hop: 0.01, dive: true, quick: true, stray: true }
  }
  function runAway(dt) {
    for (const f of fled) {
      const { u } = f
      if (!u.visible) continue
      if (f.sea) {
        if (hypot(f.x - focus[0], f.z - focus[1]) > 5) u.visible = f.sea = false
        else if (swimAshore(f, dt)) Object.assign(f, { sea: false, t: time, v: 0, y: 0 })
        continue
      }
      // (out of sight as well: knockPose only gets to those in the picture)
      if (u.knock?.own) continue
      if (u.knock && time > u.knock.t0 + u.knock.lie + 0.6) delete u.knock
      if (u.knock) {
        // (gets up where it fell)
        f.x = u.knock.x + u.knock.vx * 0.243
        f.z = u.knock.z + u.knock.vz * 0.243
        u.o.position.set(f.x, f.y, f.z)
        continue
      }
      f.v = min(0.125, f.v + dt * 0.2)
      const x = f.x + cos(f.h) * 0.03,
        z = f.z - sin(f.h) * 0.03
      if (solid(x, z, true, f.y)) f.h += (f.turned ||= Math.random() < 0.5 ? 1 : -1) * dt * 6
      else {
        f.x += cos(f.h) * f.v * dt
        f.z -= sin(f.h) * f.v * dt
      }
      f.y = floorFor(f.x, f.z, f.y ?? floorAt(f.x, f.z))
      const p = (f.phase = (f.phase || 0) + (f.v * dt * 2 * PI) / 0.075)
      u.o.position.set(f.x, f.y, f.z)
      u.o.rotation.set(0, f.h, 0)
      u.swing = sin(p) * 0.85
      u.lift = cos(p) * 0.85
      u.pitch = -0.14
      if (time - f.t > 9 || hypot(f.x - focus[0], f.z - focus[1]) > 5) {
        u.visible = false
        u.pitch = 0
      }
    }
  }
  const ease3 = (f) => f * f * (3 - 2 * f),
    part01 = (f) => clamp(f, 0, 1)
  // ---- boats (boats.js): a hop from the pier or the bank to the tiller, and ashore again ----
  // whoever is in the water, or stands beside one, can get into it
  const boatWithin = (p) => (p.on || p.air > 0.02 || p.climb ? null : boatNear(p, p.swim ? p.swim.y : p.y, !!p.swim)),
    steering = () => drive.mode === 'car' && !!drive.body.unit.kind.boat
  // where you step in and out: on its floor, before the seat at the stern
  const helm = (unit) => (riders.stand(unit, unit.kind.paddle ? [-0.95, 0.2, 0] : [-1.75, 0.3, 0], handleQ, v3), v3)
  function getAboard(b) {
    const d = drive,
      w = d.walker,
      { unit } = b,
      crew = unit.rider
    castOff(b)
    if (crew) overboard(b)
    unit.rider = false
    // (what you came with waits ashore)
    d.ashore = d.body.unit.visible ? leaveBehind(d.body) : null
    d.body = Object.assign(newCar(unit, b.x, b.z, b.h, LEVEL - unit.kind.draught), { vx: b.vx || 0, vz: b.vz || 0, r: 0, phase: b.phase, rise: b.rise, bank: b.bank, stroke: b.stroke, home: b.home })
    const wet = !!w.swim,
      { x, y, z } = me.o.position
    if (wet) splash(w.x, w.z, 0.1, 0.012)
    Object.assign(w, { swim: null, blow: null, on: null, climb: null, air: 0, v: 0, prev: null })
    d.act = { stage: 'hop', way: 'in', t: 0, long: wet ? 0.8 : 0.55, high: wet ? 0.012 : 0.014, from: [x, y, z], h: w.h, lie: me.o.rotation.z, wet }
    puff('bandpass', 420, 0.1, 0.1)
  }
  // whose boat it was goes over the side; whoever sat in a car that sinks comes out through the window
  function overboard(b, hard = 0.3) {
    const side = [1, -1].map((s) => [s, shoreAt(...spot(b, b.unit.kind.seat[0], s * (b.wide + 0.02)))]).sort((p, q) => p[1] - q[1])[0][0]
    swimmer(...spot(b, b.unit.kind.seat[0], side * (b.wide + 0.022)), b.h, null, hard, b.unit.kind.boat || b.unit.kind.thin ? b.unit : null)
  }
  bail = (b, x = null, z = 0, as = null) => {
    b.unit.rider = false
    x === null ? overboard(b, 0.12) : swimmer(x, z, b.h, as?.paint ?? null, 0.12, as)
  }
  function swimmer(x, z, h, paint, hard, as = null) {
    let f = fled.find((r) => !r.u.visible)
    if (!f) {
      if (fled.length > 5) return
      const u = walkers.add(0xffffff, 0x2b3a55)
      if (!u) return
      fled.push((f = { u }))
    }
    f.u.paint.set(paint ?? SHIRTS[Math.floor(Math.random() * SHIRTS.length)])
    f.u.wear = as ? as.wear : 0
    f.u.trim = as ? as.trim : 0x2b3a55
    f.u.seed = as ? as.seed : Math.floor(Math.random() * 1e6)
    f.u.as = as?.as
    f.u.sig = null
    // (as: somebody on foot, or whoever sat in this)
    if (as && as.kind !== walkers) riders.becomes(f.u, as)
    f.u.visible = true
    f.u.kind.age = 99
    delete f.u.knock
    f.u.swing = f.u.lift = f.u.pitch = f.u.lean = f.u.sit = 0
    Object.assign(f, { x, z, h, v: 0, y: 0, t: time, turned: 0, sea: true, up: null, at: 0 })
    swimAshore(f, 0)
    splash(x, z, hard, 0.014)
  }
  // the best place to step onto from a boat: a pier, or else the bank. { x, y, z, pier } or null
  function landing(b) {
    const k = b.unit.kind
    let best = null
    for (const u of [k.seat[0], k.seat[0] * 0.5, 0, k.long * 0.45, k.long * 0.85])
      for (const s of [1, -1])
        for (const out of [0.012, 0.026, 0.04, 0.054, 0.07, 0.088]) {
          const [x, z] = spot(b, u, s * (k.wide + out)),
            pier = pierAt(x, z),
            e = shoreAt(x, z),
            stone = shore?.stone
          if (outside(x, z)) continue
          let cost = Math.abs(u - k.seat[0]) + out,
            y = pier
          if (pier === null) {
            // (on top of a wall, or where an earth bank rises out of the water)
            if (e > 0.3 || e < (stone ? 0.014 : -0.05) || solid(x, z, 1, 0) || deckAt(x, z)) continue
            y = floorAt(x, z)
            cost += (stone ? 0.12 : 0.03) + (fenceAt(b.x, b.z, x, z, 0.004) ? 0.05 : 0)
          } else if (pier > -0.02) cost += 0.06
          if (!best || cost < best.cost) best = { x, y, z, cost, pier: pier !== null }
        }
    return best
  }
  // F in a boat, and it lies still (or nearly)
  function stepAshore() {
    const d = drive,
      c = d.body,
      { unit } = c,
      { x, y, z } = helm(unit),
      to = landing(c)
    d.stop = false
    d.walker = newWalker(x, z, LEVEL, c.h)
    d.moved = cut()
    d.mode = 'foot'
    // (at a pier it is tied up, elsewhere it drifts)
    leaveAfloat(unit, c.x, c.z, c.h, c.vx, c.vz, c.r, to?.pier ? [c.x, c.z, c.h] : null, c.home)
    d.body = waiting(x, z)
    d.told = false
    keys.delete('hand')
    if (to) {
      const up = to.y - y > 0.03
      d.act = { stage: 'hop', way: 'out', t: 0, long: up ? 1 : 0.6, high: up ? 0.004 : 0.014, from: [x, y, z], h: c.h, to: [to.x, to.y, to.z], up }
      puff('bandpass', 420, 0.1, 0.1)
      return
    }
    // no land within reach: over the side
    const side = shoreAt(...spot(c, unit.kind.seat[0], c.wide + 0.02)) < shoreAt(...spot(c, unit.kind.seat[0], -c.wide - 0.02)) ? 1 : -1,
      [sx, sz] = spot(c, unit.kind.seat[0], side * (c.wide + 0.018))
    d.walker = newWalker(sx, sz, LEVEL - HANG - 0.006, c.h)
    dive(d.walker)
    acts.take(me).jump = true
    me.tall = 1
    splash(sx, sz, 0.25, 0.012)
    tip(touch ? 'ว่ายน้ำอยู่ · แตะ “ลงเรือ” เพื่อขึ้นเรืออีกครั้ง' : 'ว่ายน้ำอยู่ · กด F ใกล้เรือเพื่อขึ้นเรืออีกครั้ง', 3500)
  }
  // the vehicle that you left on land is yours again (there may be none: R brings one)
  function waiting(x, z) {
    const d = drive,
      b = d.ashore
    d.ashore = null
    if (b && loose.has(b) && b.unit.visible) {
      loose.delete(b)
      const i = strays.indexOf(b)
      if (i >= 0) strays.splice(i, 1)
      b.unit.keepDents = true
      return Object.assign(newCar(b.unit, b.x, b.z, b.h, b.g), { vx: b.vx, vz: b.vz, down: b.down, fall: b.fall, lean: b.unit.lean }, b.sea ? { sea: b.sea } : null)
    }
    const unit = (own.sedan ??= OWN.sedan()),
      left = strays.find((s) => s.unit === unit)
    if (left) {
      strays.splice(strays.indexOf(left), 1)
      loose.delete(left)
    }
    unit.visible = false
    return newCar(unit, x, z, 0, 0)
  }
  function hopping(a, dt) {
    const d = drive,
      p = d.walker,
      { o } = me,
      f = min(1, a.t / a.long),
      g = ease3(f),
      into = a.way === 'in',
      to = into ? helm(d.body.unit).toArray() : a.to,
      turn = into ? d.body.h : atan2(a.from[2] - a.to[2], a.to[0] - a.from[0]),
      m = still(),
      // up over an edge: first the hands and one knee, then the rest of you
      over = a.up || a.wet
    const go = over ? ease3(clamp((f - 0.4) / 0.6, 0, 1)) : g,
      rise = over ? ease3(min(1, f / 0.75)) : f
    if (!a.begun) {
      a.begun = m.jump = true
      me.tall = 1
    }
    o.position.set(mix(a.from[0], to[0], go), mix(a.from[1], to[1], rise) + a.high * 4 * f * (1 - f), mix(a.from[2], to[2], go))
    p.h = a.h + wrap(turn - a.h) * (into ? g : min(1, f * 2))
    o.rotation.set(0, p.h, 0, 'YXZ')
    m.job = over
      ? { name: 'climb', f, ahead: clamp((hypot(to[0] - o.position.x, to[2] - o.position.z) / MAN) * 0.6, 0.15, 0.5), high: (to[1] + (a.wet ? 0.011 : 0) - o.position.y) / MAN, quick: 11 }
      : { name: 'air', f: mix(-0.35, 1.25, f), run: 0, quick: 18 }
    ;[p.x, p.z] = [o.position.x, o.position.z]
    p.prev = null
    if (f < 1) return
    d.act = null
    knocking(0.08)
    if (into) {
      const { kind } = d.body.unit
      m.jump = true
      d.moved = cut()
      d.mode = 'car'
      d.walker = null
      d.camYaw += look.yaw
      d.stop = !!a.again
      d.body.bank = (d.body.bank || 0) + 0.1
      look.yaw = look.pitch = 0
      ring(o.position.x, o.position.z, 0.07, 1.8, 0.45)
      tip(kind.paddle ? (touch ? 'แตะ “เร่ง” ค้างไว้เพื่อพาย · ซ้ายมือบังคับหัวเรือ' : 'กด W ค้างไว้เพื่อพาย · Shift พายแรง · A D เลี้ยว · S พายถอย · F ขึ้นฝั่ง') : touch ? 'แตะ “เร่ง” · ซ้ายมือคุมหางเสือ · “ขึ้นฝั่ง” เมื่อจอดเทียบท่า' : 'W เร่งเครื่อง · A D คุมหางเสือ · S ถอย · F ขึ้นฝั่ง', 5000)
      return
    }
    p.y = a.to[1]
    p.air = 0
    p.deck = null
    grounded(p)
    if (a.again) door()
  }
  // your hands on the tiller or the paddle, and what the boat runs into
  function sailing(c, dt) {
    const yours = drive.mode === 'car' && !drive.stop,
      k = c.unit.kind,
      was = c.stroke ?? 0.7,
      v = c.vx * cos(c.h) - c.vz * sin(c.h)
    // (F: the engine brings it to a stop)
    const gas = yours ? (keys.has('up') ? 1 : 0) : drive.stop && v < -0.02 ? 1 : 0,
      back = yours ? (keys.has('down') ? 1 : 0) : drive.stop && v > 0.02 ? 1 : 0,
      turn = yours ? clamp((keys.has('left') ? 1 : 0) - (keys.has('right') ? 1 : 0) - stick.turn, -1, 1) : 0,
      hard = boatStep(c, dt, gas, back, turn, yours && keys.has('run'))
    if (hard > 0.02 && time - (c.knock || -9) > 0.3) {
      c.knock = time
      jolt(hard * 1.4, c.vx, c.vz)
      puff('lowpass', 210, min(0.8, hard * 4), 0.16)
      puff('bandpass', 760, min(0.4, hard * 1.8), 0.09)
      if (hard > 0.08) splash(c.x + cos(c.h) * c.long * 0.9, c.z - sin(c.h) * c.long * 0.9, min(0.3, hard), 0.014)
      buzz(min(60, 10 + hard * 160))
    }
    if (!k.paddle) return
    // the blade goes in: a soft gurgle, a few drops; it comes out again, dripping, and leaves a small whirl that it has
    // pushed off backwards
    const past = (f) => Math.floor(was - f) !== Math.floor((c.stroke || 0) - f)
    if (past(0.03) && c.pull !== undefined && Math.abs(c.over) > 0.9) {
      const [x, , z] = bladeAt(c)
      foam(x, z, 0.006, 0.8, 0.5, { vx: -cos(c.h) * 0.02, vz: sin(c.h) * 0.02 })
      spray(x, z, 0.022, 3)
      puff('bandpass', 520 + Math.random() * 240, 0.12, 0.3, 0.09)
    } else if (past(0.5) && Math.abs(c.over) > 0.9) {
      const [x, , z] = bladeAt(c)
      whirl(x, z, 0.011, -cos(c.h) * 0.02, sin(c.h) * 0.02, 1.8, 0.4)
      foam(x, z, 0.007, 1.1, 0.5, { vx: -cos(c.h) * 0.022, vz: sin(c.h) * 0.022 })
      puff('bandpass', 1300 + Math.random() * 500, 0.05, 0.16, 0.03)
    }
  }
  // the steps of getting in and out, once per frame
  function acting(dt) {
    const d = drive,
      a = d.act,
      p = d.walker,
      o = me.o
    a.t += dt
    if (a.stage === 'hop') return hopping(a, dt)
    if (a.q?.free) a.b = a.q.free
    const live = a.q && !a.q.free ? Object.assign(a.b, boxOfCar(a.q)) : a.b,
      k = live.unit.kind,
      swingDoor = a.side > 0 && !k.thin,
      [sx, sz] = spot(live, k.seat[0], k.seat[1] * a.side * a.far),
      [ix, iz] = spot(live, k.seat[0], saddle(k)),
      facing = live.h + (PI / 2) * a.side,
      // on the seat you sit lower than you stand
      low = k.thin ? -0.002 : k.high > 1.7 ? -0.008 : -0.012
    if (a.way === 'in' && a.stage === 'go') {
      if (a.q) a.q.halt = time + 0.3 // the driver sees you coming and stops
      // (a lever that was already pushed when you pressed the button does not count)
      if (a.t > 0.35 && (['up', 'down', 'left', 'right'].some((q) => keys.has(q)) || (stick.n !== a.push && hypot(stick.x, stick.y) > 0.4))) return void (d.act = p.auto = null)
      if (p.on && hypot(live.vx, live.vz) > 0.03) {
        // (on its roof you hold on until it has stopped)
        p.auto = null
        a.t = min(a.t, 0.4)
        return
      }
      // round the vehicle, not through it
      const c = cos(live.h), s = sin(live.h),
        dx = p.x - live.x, dz = p.z - live.z,
        u = dx * c - dz * s,
        w = (dx * s + dz * c) * a.side,
        e = u > k.seat[0] ? 1 : -1,
        L = live.long + 0.02,
        H = live.wide + 0.02
      p.auto = [sx, sz]
      if (w < live.wide + 0.002 && !p.air) p.auto = Math.abs(u) < live.long + 0.008 && w < 0 ? spot(live, e * L, min(w, -H) * a.side) : spot(live, e * L, H * a.side)
      const off = hypot(p.x - sx, p.z - sz)
      // held up by what stands beside it (a row of motorcycles, say): close enough will do
      if (!a.seen || a.t - a.seen[2] > 0.3) {
        a.stuck = !!a.seen && hypot(p.x - a.seen[0], p.z - a.seen[1]) < 0.012
        a.seen = [p.x, p.z, a.t]
        // no way through: round to the other side then
        a.held = a.stuck && off > 0.045 ? (a.held || 0) + 1 : 0
        const way = a.held === 3 && !a.turned && sideOf(live, -a.side)
        if (way) Object.assign(a, { side: Math.sign(way), far: Math.abs(way), turned: true, held: 0, seen: null, t: 0.4 })
      }
      const there = off < 0.008 || (a.stuck && (off < 0.045 || (k.thin && hypot(p.x - ix, p.z - iz) < 0.075) || (a.held > 3 && off < 0.1)))
      if ((!there || p.air > 0) && a.t < 5) return
      if (!there || p.air > 0) {
        d.act = p.auto = null
        return tip('มีของขวางอยู่ เดินไปถึงรถไม่ได้', 1800)
      }
      p.auto = null
      p.v = 0
      take(a)
      Object.assign(a, { stage: 'open', t: 0, from: p.h, on: [p.x, p.z] })
      if (k.thin) a.t = 1
      return
    }
    p.v = 0
    const m = still(),
      // your place, reckoned from the vehicle (riders.js)
      local = (x, z, h) => {
        const c = cos(live.h), s = sin(live.h), dx = x - live.x, dz = z - live.z
        return [(dx * c - dz * s) / LEN, (dx * s + dz * c) / LEN - (k.name === 'saleng' ? SALENG_SIDE : 0), wrap(h - live.h)]
      },
      sits = (f) => {
        if (!a.sits) a.sits = m.jump = true
        riders.sit(o, live.unit, true)
        me.tall = k.thin ? mix(1, riders.SIZE[0], ease3(f)) : 1
        // (it comes off its stand while you hold it)
        a.holds = k.thin && f > 0.22
        if (k.thin) helmet(f > 0.62 && live.unit)
        m.job = k.thin ? { name: 'mount', f, side: a.side, from: a.spot, steer: live.unit.steer, tall: me.tall, quick: 11 } : { name: 'getin', f, side: a.side, from: a.spot, car: k.name, open: live.unit.door, tall: 1, quick: 11 }
      }
    if (a.way === 'in') {
      if (a.stage === 'open') {
        const f = min(1, a.t / 0.42),
          to = k.thin ? 0 : ease3(min(1, f * 1.7)), // (onto a motorcycle from wherever you stand)
          x = mix(a.on[0], sx, to),
          z = mix(a.on[1], sz, to)
        if (swingDoor) live.unit.door = ease3(clamp((f - 0.32) / 0.68, 0, 1)) * 1.1
        p.h = a.from + wrap(facing - a.from) * (k.thin ? 0 : ease3(min(1, f * 1.5)))
        o.position.set(x, floorFor(x, z, live.g), z)
        o.rotation.set(0, p.h, 0)
        a.eye = { x, y: o.position.y, z }
        m.v = hypot(sx - a.on[0], sz - a.on[1]) > 0.004 && f < 0.6 && !k.thin ? 0.7 : 0
        m.job = swingDoor && k.name !== 'truck' && f > 0.12 ? { name: 'handle', w: ease3((f - 0.12) / 0.22), stands: true, quick: 14, at: () => riders.stand(live.unit, riders.onDoor(k.name, 0.74, live.unit.door, -0.11), handleQ, handleP) || handleP.toArray() } : null
        if (f === 1) Object.assign(a, { stage: 'sit', t: 0, from: p.h, on: k.thin ? a.on : [sx, sz], spot: local(x, z, p.h) })
      } else {
        const f = min(1, a.t / (k.thin ? 0.86 : 0.8)),
          g = ease3(f)
        if (swingDoor) live.unit.door = 1.1 * (1 - ease3(clamp((f - 0.74) / 0.25, 0, 1)))
        a.eye = { x: mix(a.on[0], ix, g), y: live.g + low * g, z: mix(a.on[1], iz, g) }
        p.h = a.from + wrap(live.h - a.from) * g
        if (f > 0.12) live.down = 0
        sits(f)
        if (f === 1) {
          me.visible = k.thin
          m.jump = true
          mount(live.unit)
          if (k.thin) live.unit.foot = 1
          else bump(0.06)
          d.moved = cut()
          d.mode = 'car'
          d.walker = d.act = null
          d.camYaw += look.yaw
          d.stop = !!a.again
          look.yaw = look.pitch = 0
          tip('', 0)
          if (live.unit.kind.name === 'bike' && hints++ < 2) tip(hints === 1 ? `กด${touch ? 'ปุ่ม “ยกล้อ”' : ' Shift'} ค้างพร้อมเร่ง = ยกล้อ · ${touch ? 'แตะแตร' : 'E (แตร)'} 3 ครั้งติดกัน = ท้าแข่ง` : `${touch ? 'แตะแตร' : 'กด E (แตร)'} 3 ครั้งติดกัน = ท้าแข่งมอเตอร์ไซค์`, 5500)
          return
        }
      }
      ;[p.x, p.z] = [a.eye.x, a.eye.z]
      return
    }
    // out
    const ends = live.h - wrap((PI / 2) * a.side) * (k.thin ? 0 : 0.8)
    if (a.stage === 'open') {
      const f = k.thin ? 1 : min(1, a.t / 0.28)
      if (swingDoor) live.unit.door = ease3(f) * 1.1
      a.eye = { x: ix, y: live.g + low, z: iz }
      if (f === 1) {
        Object.assign(a, { stage: 'stand', t: 0, spot: local(sx, sz, ends) })
        if (!me.visible) acts.anew(me)
        me.visible = true
        live.unit.rider = false
        sits(1)
      }
    } else {
      const f = min(1, a.t / (k.thin ? 0.76 : 0.74)),
        g = ease3(f)
      a.eye = { x: mix(ix, sx, g), y: live.g + low * (1 - g), z: mix(iz, sz, g) }
      p.h = live.h + wrap(ends - live.h) * g
      sits(1 - f)
      if (f === 1) {
        d.act = null
        me.tall = 1
        m.jump = true
        o.position.set(sx, live.g, sz)
        o.rotation.set(0, ends, 0)
        p.h = ends
        p.y = floorFor(sx, sz, live.g)
        p.deck = deckUnder(sx, sz, p.y)
      }
    }
    ;[p.x, p.z] = [a.eye.x, a.eye.z]
    p.prev = null
    if (!d.act && a.again) door()
  }
  const handleQ = new T.Quaternion(),
    handleP = new T.Vector3()
  // you do nothing on your own just now
  function still() {
    const m = acts.take(me)
    m.v = m.give = m.hides = 0
    m.ready = false
    m.look = m.lean = m.job = null
    return m
  }
  // on a motorcycle you wear a helmet, in the colour of the machine
  let bare = me.as.on
  // (you have chosen other looks: online.js)
  function dressUp() {
    me.as = lookOf(myCard)
    bare = me.as.on
    me.sig = null
    livery()
    if (drive?.mode === 'car') mount(drive.body.unit)
  }
  // in company your own vehicles have the colour of your shirt: so everybody knows whose they are
  function livery() {
    for (const u of Object.values(own)) {
      u.paint0 ??= u.paint.getHex()
      u.paint.setHex(party.room ? TINTS[myCard.c] : u.paint0)
    }
  }
  function helmet(unit) {
    const on = unit ? bare | figures.worn('helmet') : bare,
      accent = unit ? unit.paint.getHex() : 0
    if (me.as.on === on && me.as.accent === accent) return
    me.as.on = on
    me.as.accent = accent
    me.sig = null
  }
  // in the saddle or at the stern of a boat you can be seen; behind the wheel of a car not
  function seated(c, dt) {
    const d = drive,
      { unit } = c,
      { kind: k } = unit
    if (!k.boat && (!k.thin || !unit.rider || c.sea)) return void (me.visible = false)
    if (!me.visible) acts.anew(me)
    me.visible = true
    const m = still(),
      yaw = wrap(d.camYaw + look.yaw - c.h)
    me.tall = riders.SIZE[0]
    helmet(k.thin && unit)
    riders.sit(me.o, unit)
    m.look = Math.abs(yaw) > 2.2 ? null : [clamp(yaw * 0.7, -1, 1), clamp(-look.pitch * 0.5, -0.3, 0.25)]
    if (k.paddle) m.job = { name: 'row', f: c.stroke ?? 0.7, over: c.over ?? 1, quick: 7 }
    else if (k.boat) m.job = { name: 'tiller', turn: unit.steer, quick: 7 }
    else {
      // (fast: down behind the bars)
      const v = hypot(c.vx, c.vz)
      d.tuck = (d.tuck || 0) + (clamp((v - 0.34) / 0.42, 0, 1) * 0.75 - (d.tuck || 0)) * (1 - Math.exp(-3 * dt))
      m.job = { name: 'ride', steer: unit.steer, foot: unit.foot, lean: unit.lean, low: max(d.tuck, 0.5 * Math.abs(unit.lean)) * (1 - (c.back || 0)), back: c.back || 0, nod: -0.75 * (c.th || 0), quick: 11 }
    }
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
  // pots before the houses and the carts of the shops do not stop a vehicle, they go to pieces under it (yards.js, goods.js)
  function smash(b) {
    const hard = b.unit.visible && !b.sea && !b.unit.kind.boat ? max(yards.crush(b), goods.crush(b)) : 0
    if (!hard) return
    const near = clamp(1.6 - hypot(b.x - focus[0], b.z - focus[1]), 0, 1)
    puff('highpass', 2400, near * min(0.16, 0.05 + hard * 0.2), 0.11)
    puff('bandpass', 520, near * min(0.4, 0.12 + hard * 0.5), 0.14)
    b.vx *= 1 - min(0.08, 0.04 / b.unit.kind.heavy)
    b.vz *= 1 - min(0.08, 0.04 / b.unit.kind.heavy)
    if (b === drive.body && drive.mode === 'car') jolt(hard * 0.25, b.vx, b.vz)
  }
  function impact(v, x, z) {
    if (v < 0.03) return
    jolt(v * 1.6, x, z)
    const now = performance.now() / 1000
    if (now - lastBump < 0.09) return
    lastBump = now
    v > 0.07 ? crunch(v) : bump(v)
    if (v > 0.05) buzz(min(70, 12 + v * 120))
  }

  // ---- getting in and out, starting and leaving ----
  // whoever sits on a motorcycle can be seen: that is you now
  function mount(unit) {
    unit.rider = true
    if (unit.kind.name !== 'bike') return
    unit.trim0 ??= unit.trim
    unit.trim = TINTS[myCard.c]
  }
  // R: the car as good as new, back on the road. On foot: it comes to where you are
  function reset() {
    const d = drive
    if (race && race.phase !== 'call') return void (race.phase === 'go' && backOn())
    if (!d || d.act || me.knock || fishing) return
    // (out of the water you come with it)
    const car = d.mode === 'car' || !!d.walker.swim || !!d.walker.rungs,
      at = d.mode === 'car' ? d.body : d.walker,
      s = spawnPoint(at.x, at.z, at.deck?.up || -dipAt(at.x, at.z), car ? null : at)
    if (!s) return
    const { unit } = d.body
    if (unit.kind.boat) {
      // back to the middle of the canal, the way it points
      const h = harbour(at.x, at.z, at.h, 0.35)
      if (h) Object.assign(d.body, { x: h.x, z: h.z, h: h.h, vx: 0, vz: 0, r: 0, prev: null })
      d.stop = false
      return
    }
    if (car && d.mode === 'foot') {
      d.moved = null
      d.mode = 'car'
      d.walker = null
      me.visible = false
      d.camY = d.reach = null
    }
    heal(unit)
    unit.rider = false
    if (car) mount(unit)
    else if (at.on?.b.unit === unit) at.on = at.climb = null
    unit.visible = true
    d.body = newCar(unit, s.x, s.z, s.h, s.y)
    d.stop = false
    if (car) d.camYaw = s.h
    else tip('รถมาจอดรอแล้ว', 1800)
  }
  // thrown off the motorcycle: you get up on your own two feet
  function fallOff(c) {
    const d = drive,
      hard = c.mine
    c.mine = true
    if (d.mode !== 'car') return
    d.mode = 'foot'
    d.stop = false
    d.walker = newWalker(c.x, c.z, c.g, c.h)
    // (from the saddle: in the posture that you were in)
    if (!me.visible) acts.anew(me)
    me.visible = true
    me.tall = 1
    me.o.position.set(c.x, c.g, c.z)
    me.o.rotation.set(0, c.h, 0)
    acts.reframe(me)
    d.moved = cut()
    tumble(d.walker, mix(c.vx, c.was[0], 0.6), mix(c.vz, c.was[1], 0.6), hard)
  }
  // ---- a race: three honks in a row on a motorcycle (race.js) ----
  let honks = [],
    hints = 0
  function honked() {
    const now = performance.now(),
      { mode, act, body, stop } = drive
    // (the birds at the water do not like it)
    shoo(body.x, body.z, 1.3)
    if (mode !== 'car' || act || stop || body.unit.kind.name !== 'bike' || race || hunt.on()) return void (honks = [])
    honks = [...honks.filter((t) => now - t < 2600), now]
    if (honks.length < 3) return
    honks = []
    challenge({ hud, tip, note, fanfare, cheer: cheers, bang: bump, put, freeMouse: () => look.locked && document.exitPointerLock() })
  }
  // you and your motorcycle, both in one piece, at a place
  function put(x, z, h, g) {
    const d = drive,
      { unit } = d.body
    if (d.mode === 'foot') {
      d.mode = 'car'
      me.visible = false
      delete me.knock
    }
    d.walker = d.act = d.moved = null
    d.stop = false
    heal(unit)
    unit.visible = true
    mount(unit)
    d.body = newCar(unit, x, z, h, g)
    makeWay(d.body)
    d.camYaw = h
    d.camY = d.reach = null
    look.yaw = look.pitch = 0
    swing.t = -9
  }
  // ---- fishing: G at the water's edge (fishing.js) ----
  angler = () => me
  let angling = 0 // how often you were told
  function goFish() {
    const d = drive,
      p = d?.walker
    if (fishing) return packUp()
    if (!d || d.act || me.knock || race) return
    if (d.mode !== 'foot') return tip(steering() ? 'ขึ้นฝั่งก่อน แล้วค่อยตกปลา' : 'ลงจากรถ แล้วเดินไปริมน้ำก่อน', 2200)
    if (p.swim || p.rungs || p.climb || p.on || inAir(p)) return
    const h = waterside(p, d.camYaw)
    if (h === null) return tip('ตรงนี้เหวี่ยงเบ็ดไม่ถึงน้ำ เดินไปริมคลอง ริมสระ หรือบนท่าน้ำก่อน', 2600)
    p.blow = p.auto = null
    letGoAll()
    tip((d.close = ''), 0)
    startAudio()
    goFishing(
      {
        hud, walker: p, touch, tip, note, puff, swish, buzz,
        press(on) {
          if (!on) return void keys.delete('hand')
          keys.add('hand')
          taps.add('hand')
        },
      },
      h,
    )
    look.pitch = 0
  }
  // once a frame, when you have been drawn: what the keys, the lever and the button say
  function fishStep(dt, held) {
    const d = drive,
      f = fishing,
      p = d.walker,
      side = (keys.has('right') ? 1 : 0) - (keys.has('left') ? 1 : 0) + stick.x,
      ahead = (keys.has('up') ? 1 : 0) - (keys.has('down') ? 1 : 0) + stick.y
    // walking off, or carried off: it is put away
    f.off = f.phase === 'ready' && Math.abs(ahead) > 0.7 && Math.abs(ahead) > Math.abs(side) ? (f.off || 0) + dt : 0
    if (d.mode !== 'foot' || p !== f.p || me.knock || p.swim || inAir(p) || f.off > 0.22) return packUp()
    fishFrame(dt, { hold: held, side: clamp(side, -1, 1), lower: ahead < -0.5 }, (2 * Math.tan((chase.fov * PI) / 360)) / innerHeight)
    if (!fishing) return
    me.act.job = { name: 'angle', pose: f.pose, e: f.e, q: f.q, stands: true, quick: 9 }
    d.camYaw = f.face
  }
  // the camera goes over smoothly from the car to you and back
  function cut() {
    return drive.cam ? { ...drive.cam, t: 0 } : null
  }
  let tipTimer = 0
  function tip(text, ms) {
    tipEl.textContent = text
    tipEl.classList.toggle('show', !!text)
    clearTimeout(tipTimer)
    if (ms) tipTimer = setTimeout(() => tipEl.classList.remove('show'), ms)
  }
  // the street nearest a point (rather a busy one than the lane beside it), on the same level (up: how high above the
  // ground you are): on the side of it that the point is on, heading the way traffic goes there, and not on top of
  // another car
  function spawnPoint(px, pz, up = 0, keepOff = null) {
    let best = null
    for (const [ri, road] of roads.entries()) {
      if (road.length < 1 || bazaar.walk.has(ri)) continue
      const b = (road.box ||= boxOf(road)),
        extra = busy(ri) ? 0 : 0.2
      if (best && hypot(max(b[0] - px, 0, px - b[1]), max(b[2] - pz, 0, pz - b[3])) + extra > best.d) continue
      const [n, off, away] = locate(road, px, pz),
        d = away + extra + (Math.abs(lift[ri](n) - up) > 0.06 ? 3 : 0)
      if (!best || d < best.d) best = { d, ri, n, side: off > 0 && !town.roadOneway?.[ri] ? 1 : -1 }
    }
    if (!best) return null
    const { ri, side } = best,
      road = roads[ri],
      cars = [...lanes.flatMap((ln) => ln.cars).filter((q) => q.car.visible).map((q) => q.car), ...strays.map((b) => b.unit), ...party.bodies.map((b) => b.unit)].map((u) => u.o.position)
    let first = null
    for (const k of [0, 1, -1, 2, -2, 3, -3, 4, -4, 5, -5]) {
      const n = clamp(best.n + k * 0.3, 0.3, road.length - 0.3),
        [x, z, a] = road.at(n, bazaar.berth(ri, side, n)),
        h = side < 0 ? a : wrapped(a + PI),
        y = roadY(x, z) + lift[ri](n) + 0.15 * LV,
        s = { x, z, h, y, ri }
      first ??= s
      if (!solid(x, z, true, y, lift[ri](n) > STEP_UP) && !cars.some((p) => hypot(p.x - x, p.z - z) < 0.26 && Math.abs(p.y - y) < 0.06) && !(keepOff && hypot(keepOff.x - x, keepOff.z - z) < 0.14)) return s
    }
    return first
  }
  // the vehicles you can start with: one of each kind is yours alone
  const OWN = {
      sedan: () => sedans.add(0xc4201a),
      pickup: () => pickups.add(0x2b5f8f),
      bike: () => bikes.add(0xc4201a, 0x2f7fb8),
      saleng: () => salengs.add(0xc4201a, 0x2f7fb8),
      tuktuk: () => tuktuks.add(0x3f9fd8, 0x26282c),
      songthaew: () => songthaews.add(0xf1f1ee, 0x2a5fa8),
      longtail: () => longtails.add(0xc83824, 0xf1f1ee, 0),
      sampan: () => sampans.add(0x2f7f58, 0x3a6ea8, 0),
    },
    own = {}
  let mine = null // the one you started with
  // the page where you choose where to start, and what to drive (start.js); while driving: T, or a tap on the radar
  function chooseStart() {
    if (startSeat || club.shown()) return
    if (drive && hunt.on()) return hunt.map()
    if (drive && race) return tip(`กำลังแข่งอยู่ · ${touch ? 'แตะ “เลิกแข่ง”' : 'กด Esc'} ถ้าจะเลิก`, 1800)
    letGoAll()
    if (look.locked) document.exitPointerLock()
    audio?.ctx.suspend()
    const you = drive && (drive.mode === 'car' ? drive.body : drive.walker)
    let ride = localStorage.getItem('tinyTownRide')
    if (!OWN[ride]) ride = 'sedan'
    openStart({
      // (the whole town in view: that is no place yet)
      at: you ? [you.x, you.z] : view.zoom > 5 ? [view.x, view.z] : null,
      riding: !!you,
      slow: !pack,
      ride,
      near: (x, z) => (startSeat?.ride === 'longtail' ? harbour(x, z) : spawnPoint(x, z)),
      go(place, ride) {
        localStorage.setItem('tinyTownRide', ride)
        if (drive) leave()
        enter(place, ride)
      },
      shut() {
        if (!drive) return
        drive.last = 0
        audio?.ctx.resume()
      },
    })
  }
  function enter(place = null, ride = 'sedan') {
    if (tour) setTour(false)
    fly = null
    mine = (own[ride] ??= OWN[ride]()) || (own.sedan ??= OWN.sedan())
    const boat = mine?.kind.boat,
      s = boat ? harbour(...(place ? [place.x, place.z, place.h] : [view.x, view.z])) : place || spawnPoint(view.x, view.z)
    if (!s || !mine) return
    heal(mine)
    livery()
    mine.visible = mine.keepDents = true
    boat ? (mine.rider = false) : mount(mine)
    pause(false)
    startAudio()
    if (!pack) packCity()
    if (!lettering.texture) lettering.start()
    signFaces.visible = true
    drive = {
      mode: 'car',
      body: newCar(mine, s.x, s.z, s.h, s.y),
      walker: null,
      act: null, // getting in or out
      stop: false, // F was pressed at speed: it stops, then you get out
      horn: false,
      cam: null,
      moved: null,
      camYaw: s.h,
      camY: null,
      reach: null,
      slope: 0,
      tilt: 0,
      fov: 60,
      acc: 0,
      last: 0,
      dusk,
      frame: 0,
      shown: {},
      life: 100, // (on foot: what is left of it after a beating; it comes back by itself)
      hurtAt: -9,
    }
    focus = [s.x, s.z, 28]
    if (!boat) makeWay(s)
    // the place you chose is in the picture at first; the view swings round behind you as you drive off
    look.yaw = s.look ? Math.sign(s.look) * max(0, Math.abs(s.look) - 0.45 * Math.atan((0.577 * innerWidth) / innerHeight)) : 0
    look.pitch = 0
    look.at = performance.now()
    swing.t = -9
    crashes = 0
    // the drive has shadows of its own (shades.js): the map's big one is given back meanwhile
    sun.castShadow = false
    sun.shadow.map?.dispose()
    sun.shadow.map = null
    shades.anew()
    skyDome.visible = true
    glows.visible = false
    pack.use(true)
    crowd.use(true)
    trains?.set(s.x, s.z)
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
    wildLife(time)
    party.warm()
    if (party.room) treasures.warm()
    ascents.start()
    roofs.start()
    stuff.start()
    smoke.start()
    mirrors.start()
    lens.ready()
    window.driveStep(1 / 60)
    drawSigns(true) // (what stands on the boards near by)
    flushFleets()
    crowd.warm()
    cloud.visible = patchMesh.visible = wakeMesh.visible = true // (smoke, rings on the water and the wake of a boat: the same)
    for (const m of wildThings.children) m.visible = true
    lens.anew = true
    lens.shoot()
    pacer.weigh()
    if (party.room) treasures.clear()
    club.drawList()
    if (pacer.soft) setTimeout(() => drive && tip('เบราว์เซอร์นี้ไม่ได้ใช้การ์ดจอ ภาพจึงช้า: เปิด “ใช้การเร่งกราฟิก” ในการตั้งค่าเบราว์เซอร์ แล้วเปิดใหม่', 12000), 1200)
  }
  function leave() {
    if (!drive) return
    packUp()
    endRace()
    const { x, z } = drive.mode === 'car' ? drive.body : drive.walker,
      yaw = drive.camYaw
    drive = null
    focus = null
    react(time, 0)
    sendHome()
    calm()
    ascents.hide()
    roofs.hide()
    brawl.calm()
    noFeat()
    murk(false)
    for (const f of fled) f.u.visible = f.sea = false
    boatsHome()
    keys.clear()
    mine.visible = me.visible = false
    delete me.knock
    party.hide()
    treasures.clear()
    leftAt = [x, z]
    drift(99)
    smoke.rest()
    if (look.locked) document.exitPointerLock()
    skyDome.visible = false
    scene.fog = null
    sun.castShadow = true
    shades.rest()
    mirrors.rest()
    lens.rest()
    pacer.stop()
    glows.visible = dusk
    flares.visible = false
    renderer.setPixelRatio(min(2, devicePixelRatio))
    pack.use(false)
    crowd.use(false)
    trains?.hide()
    signFaces.visible = false
    signFaces.count = 0
    hush()
    audio?.ctx.suspend()
    document.body.classList.remove('driving')
    tip('', 0)
    pressed('drive', false)
    btn.textContent = 'ขับรถ'
    patches.length = motes.length = 0
    cloud.visible = patchMesh.visible = wakeMesh.visible = false
    // back to the map, looking at where you stopped, facing the same way
    flyTo(x, z, max(view.zoom, 40))
    view.yaw = PI / 2 - yaw
    lastFrame = ''
    club.drawList()
  }
  // ---- in company (club.js, hunt.js): what they need to know of you, and what they do with you ----
  let leftAt = null // where you were when you went back to the map
  const you = () => {
    const d = drive
    if (!d) return null
    const { walker: w, body: b } = d,
      yaw = d.camYaw + look.yaw
    if (d.mode === 'car') return { x: b.x, z: b.z, y: b.g, h: b.h, v: hypot(b.vx, b.vz), yaw, foot: false, busy: !!d.act || d.stop }
    return { x: w.x, z: w.z, y: w.swim ? w.swim.y : w.y + (w.on ? 0 : w.air), h: w.h, v: w.v, yaw, foot: true, swims: !!w.swim, on: !!w.on, air: inAir(w) || !!w.climb || !!w.rungs, down: !!me.knock, busy: !!d.act }
  }
  const carries = { on: false }
  club.lend({
    you, tip, note, fanfare, cheers, dressUp,
    driving: () => !!drive,
    here: () => (drive ? [you().x, you().z] : null),
    how: () => (!drive ? '' : drive.mode === 'car' ? drive.body.unit.kind.name : drive.walker.swim ? 'swim' : 'foot'),
    tell(x, z) {
      const [street, near] = whereIs(x, z, deckAt(x, z)?.sp || null)
      return { street, near, name: near ? 'ใกล้' + near : street }
    },
    figure: () => me,
    // the hands off everything, and the mouse free to click
    still() {
      letGoAll()
      if (look.locked) document.exitPointerLock()
    },
    free: () => look.locked && document.exitPointerLock(),
    // into the town, or to another place in it, in your own vehicle. (Nobody meets the others in a boat)
    go(place) {
      let ride = localStorage.getItem('tinyTownRide')
      if (!OWN[ride] || ride === 'longtail' || ride === 'sampan') ride = 'bike'
      if (startSeat) closeStart()
      packUp()
      endRace()
      if (drive && (drive.body.unit.kind.boat || !drive.body.unit.kind.name)) leave()
      const at = place || (!drive && leftAt && spawnPoint(...leftAt))
      if (!drive) return enter(at || null, ride)
      if (!treasures.made) {
        party.warm()
        treasures.warm()
        lens.ready()
        treasures.clear()
      }
      dressUp()
      if (at) {
        put(at.x, at.z, at.h, at.y)
        drive.life = 100
      }
    },
    // not further from a place than that
    hold(x, z, r) {
      const c = drive.mode === 'foot' ? drive.walker : drive.body,
        dx = c.x - x,
        dz = c.z - z,
        far = hypot(dx, dz)
      if (far <= r) return
      c.x = x + (dx * r) / far
      c.z = z + (dz * r) / far
      if (c === drive.walker) return
      const off = (c.vx * dx + c.vz * dz) / far
      if (off > 0) (c.vx -= (dx / far) * off), (c.vz -= (dz / far) * off)
    },
    // it is over for you
    fall() {
      const w = drive?.mode === 'foot' && drive.walker
      if (w && !w.swim && !w.rungs && !w.climb && !w.on && !me.knock) tumble(w, -cos(w.h) * 0.03, sin(w.h) * 0.03, 0.2, { stay: 2.4, hurt: 0 })
    },
    load(on) {
      if (carries.on !== on) burden = (carries.on = on) ? 0.85 : 1
    },
    getOut() {
      if (drive?.mode === 'car' && !drive.act && !drive.stop) door()
    },
    count(n) {
      const b = $('#driveclub b')
      if (b.textContent !== (n ? String(n) : '')) b.textContent = n ? n : ''
      $('#driveclub').classList.toggle('in', !!n)
    },
  })
  club.invited()
  // the browser took the graphics memory back (another app, a sleeping laptop): pack the city again
  canvas.addEventListener('webglcontextrestored', () => {
    if (!pack) return
    pack.use(false)
    pack.drop()
    pack = null
    lettering.texture = null
    signFaces.count = 0
    if (drive) {
      packCity()
      pack.use(true)
      stuff.start()
      lettering.start()
      drawSigns(true)
    }
  })
  // (some phones never give it back, and there is nothing to be seen any more. Then the page has to be loaded anew: with
  // friends at once, as you get back into the room by yourself)
  let blank = 0
  setInterval(() => {
    blank = !document.hidden && renderer.getContext().isContextLost() ? blank + 1 : 0
    if (blank !== 6) return
    let last = 0
    try {
      last = +sessionStorage.getItem('tinyTownBlank')
      sessionStorage.setItem('tinyTownBlank', Date.now())
    } catch {}
    if (club.room && Date.now() - last > 180000) return location.reload()
    const card = document.createElement('div')
    card.id = 'blank'
    card.innerHTML = '<p>ภาพหายไป<br>เครื่องเอาหน่วยความจำกราฟิกคืน</p><button>โหลดใหม่</button>'
    card.lastChild.onclick = () => location.reload()
    document.body.append(card)
    canvas.addEventListener('webglcontextrestored', () => card.remove(), { once: true })
  }, 1000)
  const haze = new T.Fog(0xe6e1d3, 6, 25)
  // the camera under water: green and dim, and nothing to be seen further off than some fifteen metres
  let deepNow = false
  function murk(on) {
    if (on === deepNow) return
    // (no name signs down there)
    $('#labels').style.visibility = on ? 'hidden' : ''
    const { uAir, uDeepInk } = optic
    murky.value = on ? 6 : 62
    // (from below the surface hides the undersides of the streets as well)
    if (pack) pack.meshes.surface.material.stencilFunc = on ? T.AlwaysStencilFunc : T.NotEqualStencilFunc
    if (!on) atmosphere()
    else {
      haze.color.set(dusk ? 0x0f1c17 : 0x3c5a41)
      haze.near = 0
      haze.far = 0.5
      uDeepInk.value.set(haze.color.r, haze.color.g, haze.color.b)
      uAir.value.w = 6
    }
    deepNow = on
    if (dull) dull.frequency.setTargetAtTime(on ? 420 : 20000, dull.context.currentTime, 0.05)
  }
  atmosphere = () => {
    const u = skyDome.material.uniforms,
      tone = (c, v) => c.value.setRGB(v.x, v.y, v.z, T.LinearSRGBColorSpace)
    weather(dusk, chase.far, SUN_WAY)
    lens.look(dusk)
    u.uNight.value = dusk ? 1 : 0
    tone(skyTint.top, optic.uSkyTop.value)
    tone(skyTint.haze, optic.uSkyEdge.value)
    tone(skyTint.ground, optic.uFloorInk.value)
    skyTint.sun.value.copy(SUN_WAY)
    skyTint.day.value = dusk ? 0 : 1
    tone({ value: haze.color }, optic.uSkyEdge.value)
    haze.near = chase.far * 0.3
    haze.far = chase.far * 0.96
    scene.fog = haze
    deepNow = null
    $('#drivesky').textContent = dusk ? '☀️' : '🌙'
  }

  // ---- per frame: physics steps, then the car, you, the camera, shadows, sky, sound and HUD ----
  const shoot = new T.Vector3()
  const lerpAngle = (a, b, t) => a + ((((b - a + PI) % (2 * PI)) + 2 * PI) % (2 * PI) - PI) * t
  const v3 = new T.Vector3()
  // the height something is drawn at: exactly on the hill or the bridge, but eased over the edge of the asphalt
  function heightOf(c, x, z, ease) {
    const deck = deckUnder(x, z, c.g),
      base = deck ? deck.y - 0.15 * LV : -dipAt(x, z) || max(0, meshAt(x, z)),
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
        hits: crashes,
        slip: drive.body.slip,
        kind: drive.body.unit.kind.name,
        damage: drive.body.unit.damage,
        dents: drive.body.unit.dents,
        act: drive.act?.stage ?? null,
        boat: !!drive.body.unit.kind.boat,
        sea: drive.body.sea && { y: drive.body.sea.y, in: drive.body.sea.in, full: drive.body.sea.full, p: drive.body.sea.p },
        loose: loose.size,
        lying: !!me.knock,
        life: drive.life,
        wild: [...brawl.all.values()].map((r) => ({ is: r.state, mood: r.mood, life: r.life, woman: !!r.u.sex, x: r.x, y: r.y, z: r.z, v: r.v })),
        walker: drive.walker && { x: drive.walker.x, z: drive.walker.z, y: drive.walker.y, v: drive.walker.v, air: drive.walker.air, swim: !!drive.walker.swim, rungs: !!drive.walker.rungs, on: drive.walker.on?.b.unit.kind.name ?? null, climbs: !!drive.walker.climb },
        cells: pack?.cells(),
        moving: crowd.count,
        people: people.length,
        knocked: walkers.units.filter((u) => u.knock && !u.knock.dive).length,
        dived: walkers.units.filter((u) => u.knock?.dive).length,
        smooth: { fps: pacer.fps, late: pacer.late, script: pacer.script, gpu: pacer.gpu, level: pacer.level, every: pacer.every, beat: pacer.beat, card: pacer.card },
      },
    probe: (x, z) => ({ building: !!buildingAt(x, z), wet: wet(x, z), road: onRoad(x, z), outside: outside(x, z), deck: deckAt(x, z)?.y ?? null }),
    near: () => people.map((u) => [u.o.position.x, u.o.position.z, u.o.rotation.y]),
    // up: on the bridge over that spot, if there is one
    place: (x, z, h, up = false) => {
      if (!drive) return
      drive.body = newCar(drive.body.unit, x, z, h, (up && deckAt(x, z)?.y) || undefined)
      if (drive.walker) drive.walker = newWalker(...spot(drive.body, 0, 0.09), drive.body.g, h)
      drive.camYaw = h
      drive.reach = drive.camY = drive.moved = null
    },
    vehicles: () => awake.map((q) => ({ kind: q.car.kind.name, x: q.car.o.position.x, z: q.car.o.position.z, h: q.car.o.rotation.y, v: q.v, free: !!q.free, damage: q.car.damage })),
    quality: (r) => {
      pacer.pinned = r
      if (drive) pacer.apply()
    },
  }
  // the last two steps of a body, and where it is in between
  const keep = (o) => {
    if (!o.prev) return void (o.prev = [o.x, o.z, o.h])
    o.prev[0] = o.x
    o.prev[1] = o.z
    o.prev[2] = o.h
  }
  const between = (o, t) => (o.prev ? [mix(o.prev[0], o.x, t), mix(o.prev[1], o.z, t), lerpAngle(o.prev[2], o.h, t)] : [o.x, o.z, o.h])
  // how much further the camera has to look down, so that the edge of the wall behind you does not hide you
  // (low, tail: how much lower and how much nearer to the wall the back of a sinking car lies)
  function overWall(d, x, y, z, dx, dz, dist, dt, low = 0, tail = 0) {
    let need = 0
    if (y < -0.015 && dug.cells.has(cellKey(Math.floor(x), Math.floor(z)))) {
      const now = d.wish ?? 0.3
      for (let r = 0.012; r < dist; r += 0.012)
        if (shoreAt(x - dx * r, z - dz * r) > -0.004) {
          need = clamp(atan2(0.012 - y + low, max(r - tail, 0.03)) - now, 0, 0.95)
          break
        }
    }
    d.over = (d.over || 0) + (need - (d.over || 0)) * (1 - Math.exp(-5 * dt))
    return d.over < 0.001 ? 0 : d.over
  }
  // the camera on foot. SPARE: so much room it needs to either side, or the edge of the picture looks through the wall
  let bay = null // the garage you are in, or have just left while the camera is still in there
  const SPARE = 0.0045,
    walled = (x, y, z) => {
      const b = buildingAt(x, z)
      if ((b && !b.post && y < b.top + 0.01) || solids.hides(x, y, z)) return true
      // (nor does it go into a garage without you)
      const inside = garages.room(x, z)
      return !!inside && inside !== bay
    }
  // it looks past you on the right (rx, rz), and not so far to the right with a wall there. (Twice the room it needs: then
  // it slides along the wall as you look round, instead of coming close all at once)
  function shoulder(d, x, y, z, rx, rz, dt) {
    const room = (s) => !walled(x + rx * (s + SPARE * 2), y, z + rz * (s + SPARE * 2))
    let s = 0.0085
    if (!room(s) || !room(s / 2)) {
      s = 0
      for (let step = 0.0042; step > 0.0004; step /= 2) if (room(s + step)) s += step
    }
    return (d.side = d.side == null ? s : d.side + (s - d.side) * (1 - Math.exp((s < d.side ? -40 : -4) * dt)))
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
      // (other light, other lamps: the light field and the mirrors at once, the exposure too)
      shades.anew()
      mirrors.stale = true
      lens.anew = true
    }
    d.frame++
    d.horn = (keys.has('horn') || taps.has('horn')) && d.mode === 'car'
    const held = keys.has('hand') || taps.has('hand')
    taps.clear()
    if (party.room) party.step(frameDt)
    if (d.frame % 3 === 1) nearTraffic(d.mode === 'foot' ? d.walker : { x: d.body.x, z: d.body.z, y: d.body.g })
    brawl.hold()
    nearPeople(d.mode === 'foot' ? { x: d.walker.x, z: d.walker.z, g: d.walker.y } : d.body)
    if (d.frame % 3 === 2) parkedAround(d.mode === 'foot' ? d.walker.x : d.body.x, d.mode === 'foot' ? d.walker.z : d.body.z)
    park(frameDt)
    ascents.step(frameDt)
    roofs.step(frameDt)
    solids.ahead(focus[0], focus[1], 0.3)
    stroll(frameDt)
    if (race) raceFrame(frameDt)
    brawl.hold()
    if (fishing) {
      lookAbout()
      // the mouse aims; while you wait it only looks about
      if (fishing.phase === 'ready' || fishing.phase === 'load') {
        fishing.face += look.yaw * 0.7
        look.yaw = 0
      }
    } else if (d.mode === 'foot') {
      // on foot you walk where the camera looks: the mouse turns the way you go
      d.camYaw += look.yaw
      look.yaw = 0
      lookAbout()
      if (keys.has('hand') && !d.jumped && d.walker.swim && !d.act) d.walker.swim.dives = !d.walker.swim.under
      else if (keys.has('hand') && !d.jumped && !d.act && !me.knock && !d.walker.climb && !inAir(d.walker)) leap(d.walker)
    }
    d.jumped = keys.has('hand')
    if (d.walker?.blow) me.knock ? (d.walker.blow = null) : striking(d.walker, frameDt)
    d.acc += frameDt
    const steps = min(40, Math.floor(d.acc / STEP + 1e-6))
    for (const q of traffic) if (!q.free) goesOn(q, -steps * STEP)
    let n = 0
    while (n < steps) {
      const b = d.body
      keep(b)
      b.was[0] = b.vx
      b.was[1] = b.vz
      if (d.walker) {
        const w = d.walker
        keep(w)
        w.was = w.y + w.air + w.ease
        if (w.on) [w.on.pu, w.on.pw] = [w.on.u, w.on.w]
      }
      for (const q of loose) keep(q)
      if (trains) {
        const { near, v } = trains.step(STEP, focus[0], focus[1])
        if (v > 0.02)
          for (const q of near) {
            clashes(q)
            if (people.length) hitPeople(q)
          }
      }
      carStep(b, STEP)
      for (const q of loose) {
        slide(q, STEP)
        if (q.mad && q.vx * q.vx + q.vz * q.vz > 0.0004) {
          clashes(q)
          if (people.length) hitPeople(q)
        }
      }
      if (people.length && b.unit.visible && !b.unit.kind.boat) hitPeople(b)
      if (d.mode === 'foot') footStep(d.walker, STEP, d.camYaw)
      if (typeof b.mine === 'number') fallOff(b)
      d.acc -= STEP
      n++
    }
    if (n === 40) d.acc = 0
    smash(d.body)
    for (const q of loose) smash(q)
    // in the water: out of it when you press F, or when it goes under
    const sea = d.mode === 'car' && d.body.sea
    if (sea && sea.in !== null) {
      if (!d.told) {
        d.told = true
        if (!d.body.unit.kind.thin) tip(touch ? 'รถตกน้ำ เครื่องดับ! แตะ “ออกจากรถ” แล้วว่ายหนีออกมา' : 'รถตกน้ำ เครื่องดับ! กด F ว่ายออกจากรถ', 6000)
        jolt(0.4, d.body.vx, d.body.vz)
      }
      if (d.stop || d.body.unit.kind.thin || sea.full > 0.86) swimOut()
    }
    // F was pressed on the way: it has come to a stop
    if (d.stop && d.mode === 'car' && !d.body.sea && hypot(d.body.vx, d.body.vz) < (steering() ? 0.035 : 0.006)) steering() ? stepAshore() : stepOut()
    if (d.act) acting(frameDt)
    const c = d.body,
      { unit } = c,
      spec = unit.kind,
      foot = d.mode === 'foot'
    if (people.length && !foot && !spec.boat) dodge(c)
    if (people.length) for (const b of loose) if (b.mad) dodge(b)
    // (what the other players drive into, as it looks from here)
    for (const b of party.bodies)
      if (hypot(b.vx, b.vz) > 0.04 && Math.abs(b.x - focus[0]) < 1.6 && Math.abs(b.z - focus[1]) < 1.6) {
        clashes(b)
        smash(b)
        if (people.length && !b.unit.kind.boat) dodge(b), hitPeople(b)
      }
    const t = c.prev ? clamp(d.acc / STEP, 0, 1) : 1
    const [x, z, h] = between(c, t)
    // the car on the road, pitched along the slope, the body on its springs
    const fx = cos(h),
      fz = -sin(h),
      half = spec.long * 0.62
    if (spec.boat) {
      const v = c.vx * fx + c.vz * fz
      afloat(c, x, z, h, v, frameDt)
      wake(c, x, z, h, v, frameDt)
      c.y = unit.o.position.y
      if (!spec.paddle) unit.steer = -0.42 * c.steer
      d.slope = d.tilt = 0
    } else if (c.sea) {
      drawSea(c, x, z, h, t, frameDt)
      c.y = unit.o.position.y
      d.slope = c.sea.p
      d.tilt = c.sea.q
    } else if (unit.visible && c.sus) {
      // (on something built, or in the air above it; the springs take the edge off every step)
      const { sus: s } = c,
        y = mix(s.y0, s.y, t),
        k = ease(s.on ? 22 : 60)
      c.y = c.y == null || Math.abs(c.y - y) > 0.03 ? y : c.y + (y - c.y) * k
      d.slope += (mix(s.p0, s.p, t) - d.slope) * k
      d.tilt += (mix(s.r0, s.r, t) - d.tilt) * k
      c.rise = null
      c.up = c.y
      unit.o.position.set(x, c.y, z)
      unit.o.rotation.set(d.tilt, h, d.slope, 'YXZ')
    } else if (unit.visible) {
      // (from there back onto the ground in one smooth move)
      if (c.up != null) (c.rise = c.up - heightOf(c, x, z, 1) + c.rise), (c.up = null)
      c.y = heightOf(c, x, z, ease(14))
      const over = hangs(x, z, h, c.g, spec.long, spec.wide)
      d.slope += ((over ? over[0] : atan2(groundY(x + fx * half, z + fz * half, c.g, c.road) - groundY(x - fx * half, z - fz * half, c.g, c.road), 2 * half)) - d.slope) * ease(over ? 7 : 16)
      d.tilt += ((over ? over[1] : tiltAt(x, z, h)[1]) - d.tilt) * ease(over ? 7 : 16)
      unit.o.position.set(x, c.y, z)
      unit.o.rotation.set(d.tilt, h, d.slope, 'YXZ')
    }
    if (spec.name === 'bike') {
      // (you wait with your left foot on the ground; nobody on it: it leans on its stand)
      unit.foot += ((!foot && !c.down && hypot(c.vx, c.vz) < 0.014 ? 1 : 0) - unit.foot) * ease(7)
      d.prop = (d.prop || 0) + ((!unit.rider && !c.down && !d.act?.holds ? 1 : 0) - (d.prop || 0)) * ease(7)
      unit.lean = c.lean - 0.17 * d.prop
      if (c.th > 0) reared(c, fx, fz)
    } else unit.lean = c.lean
    unit.pitch = c.pitch
    // (the bars of a motorcycle turn far when it creeps, hardly at all when it leans into a bend at speed; and for a
    // moment the other way, which is what tips it over)
    if (!spec.boat) unit.steer = spec.thin ? c.steer * 0.7 + (spec.name === 'bike' && unit.rider ? clamp(c.rv * 0.035, -0.09, 0.09) : 0) : c.steer
    if (spec.name === 'bike' && (c.rode || c.lands)) feat(c)
    if (feat.on && (feat.until ? time > feat.until : !(c.th > 0))) noFeat()
    if (!foot) seated(c, frameDt)
    if (unit.door && !d.act) unit.door = max(0, unit.door - frameDt * 3.4)
    // brake lights, reversing lights, head lights at dusk
    const back = c.vx * fx + c.vz * fz < -0.01 && keys.has('down') && !foot
    unit.back = back
    unit.brake = !foot && (c.braking || (keys.has('down') && !back))
    const { uBeam, uBeamWay } = optic
    uBeam.value.w = -1
    if (dusk && !foot && !spec.boat && unit.visible && !unit.dead) {
      // (your head lamps light whatever is in front of you: where they are, and a little downwards)
      unit.o.updateMatrix()
      const e = unit.o.matrix.elements,
        s = 1 / hypot(e[0], e[1], e[2]),
        l = spec.long * 0.97 * s,
        y = (spec.thin ? 0.95 : 0.72) * LEN * s
      uBeam.value.set(e[12] + e[0] * l + e[4] * y, e[13] + e[1] * l + e[5] * y, e[14] + e[2] * l + e[6] * y, spec.thin ? 0 : spec.wide * 0.66)
      uBeamWay.value.set(e[0] * s, e[1] * s - 0.022, e[2] * s).normalize()
    }
    // skid marks under the rear wheels while they slide
    if (c.slip > 0.07 && !foot) {
      const gy = (c.sus ? c.g : groundY(x, z, c.g, c.road)) + 0.0008,
        w = spec.thin ? 0 : spec.wide * 0.86
      for (const [k, s] of spec.thin ? [[0, 0]] : [[0, 1], [1, -1]]) skidMark(k, x - fx * half + sin(h) * w * s, gy, z - fz * half + cos(h) * w * s, h)
    } else lastMark[0] = lastMark[1] = null
    if (trains) trainSound(trains.show(clamp(d.acc / STEP, 0, 1)), frameDt)
    // everybody else that a crash has set in motion; and you, on foot
    rage.step(frameDt)
    drawLoose(frameDt, t)
    tipSigns(frameDt)
    brawl.step(frameDt)
    let px = x,
      pz = z,
      ph = h,
      py = c.y
    const who = foot ? d.walker : c
    if (foot) {
      const w = d.walker
      if (!d.act || d.act.stage === 'go') {
        me.knock ? lying(w, frameDt) : drawMe(w, t, frameDt)
        if (fishing) fishStep(frameDt, held)
        ph = me.o.rotation.y
      } else ph = w.h
      ;({ x: px, y: py, z: pz } = d.act?.eye || me.o.position)
      // footsteps, when a foot comes down (acts.js)
      const beat = me.act ? Math.floor(me.act.phase * 2 + 0.94) : 0
      if (beat !== d.beat && w.v > 0.02 && !inAir(w)) {
        if (w.y < LEVEL && !w.on && !dipAt(w.x, w.z)) {
          // through the water
          ring(px, pz, 0.02, 1.3, 0.4)
          spray(px, pz, 0.035, 3)
          puff('bandpass', 800, 0.08, 0.16, 0.03)
        } else w.on ? knocking(w.v * 0.35) : w.steel ? (knocking(w.v * 0.12), footfall(w.v * 0.5)) : footfall(w.v)
      }
      d.beat = beat
      if (w.swim) py = w.swim.under ? w.swim.y + CHEST * 0.975 - 0.034 : LEVEL - 0.029 + clamp(w.swim.y + HANG - LEVEL, -0.03, 0.03) * 0.4
      else if (w.rungs) py = w.y
      // (the camera takes a jump softly)
      d.eyes = d.eyes == null || Math.abs(d.eyes - py) > 0.2 ? py : d.eyes + (py - d.eyes) * ease(inAir(w) || w.climb ? 7 : 14)
      py = d.eyes
      if (d.frame % 8 === 0) {
        const busy_ = d.act || me.knock || w.rungs || fishing,
          bank = !busy_ && !w.swim && !w.on && Math.abs(shoreAt(w.x, w.z)) < 0.16,
          it = (d.it = busy_ || w.swim ? null : within(w)),
          boat = (d.boat = busy_ ? null : boatWithin(w)),
          afloat_ = boat && !(it && it.far < boat.far),
          rung = (d.rung = busy_ || it || boat || w.swim || w.climb || w.on ? null : ascents.at(w.x, w.z, w.y + w.air, 0.034)),
          text = rung ? (rung.up ? (touch ? 'แตะ “ปีน” ขึ้นหลังคา' : 'กด F หรือเดินเข้าหาบันได เพื่อปีนขึ้นหลังคา') : touch ? 'แตะ “ไต่ลง” ลงบันได' : 'กด F หรือเดินไปที่บันได เพื่อไต่ลง') : afloat_ ? (touch ? 'แตะ “ลงเรือ” เพื่อขับ' : `กด F ${w.swim ? 'ขึ้น' : 'ลง'}`) + NAMES[boat.b.unit.kind.name] : !it ? '' : it.b !== c ? (touch ? 'แตะปุ่ม “ขึ้นรถ” เพื่อขึ้น' : 'กด F ขึ้น') + NAMES[it.b.unit.kind.name] : unit.damage > 0.62 ? `รถพังหนัก · ${touch ? 'แตะ “เรียกรถ”' : 'กด R'} เรียกรถคันใหม่ หรือหาคันอื่น` : touch ? 'แตะปุ่ม “ขึ้นรถ” ได้เลย' : 'กด F เพื่อขึ้นรถ'
        if (text !== d.close) tip((d.close = text), 0)
        if (bank !== d.bank) fishBtn.classList.toggle('show', (d.bank = bank))
        // (the first times you stand at the water you are told)
        if (!bank || w.v > 0.02) d.idle = 0
        else if (++d.idle === 5 && !text && angling < 2 && waterside(w, d.camYaw) !== null) {
          angling++
          tip(touch ? 'แตะ “ตกปลา” เพื่อตกปลาตรงนี้' : 'กด G ตกปลาตรงนี้ได้', 3200)
        }
      }
    } else {
      d.eyes = null
      if (spec.boat) {
        // alongside a pier
        c.gone = (c.gone || 0) + hypot(c.vx, c.vz) * frameDt
        if (d.frame % 12 === 0 && c.gone > 0.4) {
          const text = hypot(c.vx, c.vz) < 0.06 && landing(c)?.pier ? (touch ? 'ถึงท่าน้ำแล้ว · แตะ “ขึ้นฝั่ง”' : 'ถึงท่าน้ำแล้ว · กด F ขึ้นฝั่ง') : ''
          if (text !== (d.close || '')) tip((d.close = text), 0)
        }
      } else if (d.close) d.close = tip('', 0) || ''
    }
    if (!foot && !c.sea && unit.damage > 0.62 && !d.told) {
      d.told = true
      tip(touch ? 'รถพังหนัก เร่งได้แค่ช้าๆ · แตะ “ซ่อมรถ” หรือลงไปหารถคันใหม่' : 'รถพังหนัก เร่งได้แค่ช้าๆ · กด R ซ่อมรถ หรือ F ลงไปหารถคันใหม่', 6000)
    } else if (unit.damage < 0.3) d.told = false
    if (touch && d.frame % 8 === 0) {
      const fix = !foot && unit.damage > 0.25
      if (fix !== d.fix) callEl.classList.toggle('show', (d.fix = fix))
      if (foot) {
        const b = d.it?.b,
          own = b && (b === c || b.unit === unit),
          does = d.act?.stage === 'go' ? 'stop' : d.boat && !(b && d.it.far < d.boat.far) ? 'boat' : d.rung ? (d.rung.up ? 'climb' : 'down') : b && !(own && unit.damage > 0.62) ? 'door' : unit.damage > 0.62 || hypot(d.walker.x - c.x, d.walker.z - c.z) > 0.8 ? 'call' : 'far'
        if (does !== getEl.dataset.does) {
          getEl.dataset.does = does
          getEl.querySelector('path').setAttribute('d', ICONS[does === 'boat' ? 'boat' : does === 'climb' || does === 'down' ? 'rungs' : 'car'])
          getEl.lastElementChild.textContent = { stop: 'ยกเลิก', call: 'เรียกรถ', boat: 'ลงเรือ', climb: 'ปีน', down: 'ไต่ลง' }[does] || 'ขึ้นรถ'
          getEl.classList.toggle('near', does !== 'far')
        }
      }
    }
    runAway(frameDt)
    smoulder(unit, frameDt)
    for (const b of loose) smoulder(b.unit, frameDt)
    drift(frameDt)
    // exhausts, burnt rubber, dust
    smoke.burn(frameDt, px, pz, crowd.close)
    if (!foot && unit.visible && !unit.dead) {
      const going = hypot(c.vx, c.vz),
        wheels = spec.thin ? [0] : [-0.82, 0.82],
        behind = (s, w) => [x - fx * half * s + sin(h) * spec.wide * w, z - fz * half * s + cos(h) * spec.wide * w]
      smoke.pipe(unit, frameDt, 0.5 + 1.8 * min(1, c.load || 0))
      if (!spec.boat && !d.act) {
        if ((d.soilAt = (d.soilAt || 0) - frameDt) < 0) {
          d.soilAt = 0.12
          d.soil = !c.sus && !onRoad(x, z) && !deckUnder(x, z, c.g) && !dipAt(x, z) && !openWater(x, z)
        }
        const burnt = clamp((c.slip - 0.13) * 4.5, 0, 1),
          dusty = d.soil ? clamp((going - 0.05) * 2.6, 0, 1) : 0
        for (const w of wheels) {
          if (dusty && Math.random() < frameDt * (8 + 26 * dusty)) {
            const [qx, qz] = behind(1, w)
            smoke.puff(qx, c.y + 0.004, qz, c.vx * 0.3 + either(0.02), 0.012 + Math.random() * 0.02, c.vz * 0.3 + either(0.02), 0.007 + 0.006 * dusty, 0xa88d66, 1.1 + Math.random() * 1.1, 0.12 + 0.24 * dusty, { grow: 5.5, rise: 0.012, floor: c.y })
          } else if (burnt && !dusty && Math.random() < frameDt * 30 * (0.4 + burnt)) {
            const [qx, qz] = behind(1, w)
            smoke.puff(qx, c.y + 0.003, qz, c.vx * 0.2 + either(0.012), 0.008 + Math.random() * 0.012, c.vz * 0.2 + either(0.012), 0.006, 0xd4d6da, 0.9 + Math.random() * 0.9, 0.1 + 0.3 * burnt, { grow: 6.5, rise: 0.022, floor: c.y })
          }
        }
      }
    }
    smoke.step(frameDt, chase.position)
    stir(frameDt)
    layWakes()
    focus[0] = px
    focus[1] = pz
    focus[2] = chase.far + 2
    // camera: behind you, swinging round after the way you move; the mouse looks around, and the view drifts back.
    // Placed straight from the smoothed angle and distance (no second chase of its own position, which lags
    // by a different amount each frame and makes the car wobble on screen)
    const speed = foot ? d.walker.v : hypot(c.vx, c.vz),
      moving = speed > (foot ? 0.01 : 0.05),
      idle = performance.now() - look.at > (look.locked ? 3200 : 1500) && !look.drag
    if (foot) {
      // (walking sideways brings the view round slowly; walking towards the camera does not)
      if (d.walker.rungs?.q && idle) d.camYaw += clamp(wrap(d.walker.rungs.q.h - d.camYaw) * 2.4, -2.8, 2.8) * frameDt
      else if (moving && idle && !d.act && !me.knock) d.camYaw += sin(ph - d.camYaw) * min(1, speed / WALK) * 1.15 * frameDt
    } else {
      let aim = h
      if (speed > 0.15 && c.vx * fx + c.vz * fz > 0) aim = lerpAngle(h, atan2(-c.vz, c.vx), 0.5)
      // (not spun round with the car after a crash)
      d.camYaw = lerpAngle(d.camYaw, aim, ease((2.5 + speed * 3) * (1 - 0.75 * c.daze)))
      if (idle && moving) look.yaw *= 1 - ease(2)
    }
    if (idle && moving) look.pitch *= 1 - ease(foot ? 0.7 : 2)
    if (idle && fishing) {
      look.yaw *= 1 - ease(1.6)
      look.pitch *= 1 - ease(1.6)
    }
    const lookBack = keys.has('back') && !d.walker?.swim ? PI : 0
    const yaw = d.camYaw + look.yaw + lookBack,
      dx = cos(yaw),
      dz = -sin(yaw)
    // how far back and how high: a lorry needs more room than a motorcycle. On foot just over the shoulder
    const size = spec.long / sedans.long,
      [b0, u0] = CAMS[camMode]
    // (on foot the camera is not nailed to you: it comes after you softly, and you run a little ahead of it)
    if (foot) {
      const c = (d.trail ||= { x: [px, 0], z: [pz, 0] })
      if (hypot(c.x[0] - px, c.z[0] - pz) > 0.12) (c.x = [px, 0]), (c.z = [pz, 0])
      acts.follow1(c.x, px, 24, frameDt)
      acts.follow1(c.z, pz, 24, frameDt)
    } else d.trail = null
    const [ex, ez] = foot ? [d.trail.x[0], d.trail.z[0]] : [px, pz],
      home = garages.room(ex, ez, foot ? 0 : 0.05)
    if (home) bay = home
    else if (bay && garages.room(chase.position.x, chase.position.z, 0.01) !== bay) bay = null
    let back0 = foot ? [0.078, 0.104, 0.16][camMode] : b0 * (0.45 + 0.55 * size) * (1 + speed * 0.12),
      up0 = foot ? [0.02, 0.028, 0.05][camMode] : u0 + (spec.high - 1.47) * LEN * 0.8 + (spec.boat ? 0.036 : 0),
      side = foot ? shoulder(d, ex, py + 0.043, ez, -dz, dx, frameDt) : 0,
      pivotX = ex - dz * side,
      pivotZ = ez + dx * side,
      pivotY = py + (foot ? 0.043 : 0.0225 + spec.high * LEN * 0.425)
    const swims = foot && !!d.walker.swim,
      diving = swims && d.walker.swim.under && d.walker.swim.y + CHEST < LEVEL - 0.013
    if (swims) {
      back0 *= 1.35
      up0 *= 1.25
    }
    if (d.moved) {
      // from the car to you, or back: one smooth move
      const f = min(1, (d.moved.t += frameDt / 0.55)),
        g = ease3(f),
        m = d.moved
      pivotX = mix(m.x, pivotX, g)
      pivotY = mix(m.y, pivotY, g)
      pivotZ = mix(m.z, pivotZ, g)
      back0 = mix(m.back, back0, g)
      up0 = mix(m.up, up0, g)
      if (f === 1) d.moved = null
    }
    d.cam = { x: pivotX, y: pivotY, z: pivotZ, back: back0, up: up0 }
    const dist = hypot(back0, up0) * camZoom,
      // down in a canal: near the wall behind you the camera rises, to look over its edge
      wish = atan2(up0, back0) + look.pitch + overWall(d, pivotX, pivotY, pivotZ, dx, dz, dist, frameDt, ...(!foot && c.sea ? [0.03, spec.long * 0.6] : [])),
      // looking up, the camera stops at the ground and the view tilts on
      pitch = clamp(wish, -0.12, 1.35),
      tiltUp = clamp(pitch - wish, 0, 0.9),
      flat = cos(pitch),
      high = aloft(who)
    // pulled in (quickly, not in one jump) when a building or the wall of a ramp stands between you and the camera,
    // and kept low while a bridge is overhead, so that you still see your car under it
    let reach = dist,
      roof = Infinity,
      // (on foot the ground under the view is all that you could walk on from where you stand: stairs, a terrace, a roof)
      tread = foot && !swims && !high ? who.y + who.air : null
    const treadAt = (x, z) => max(solids.floor(x, z, tread + 0.02), landAt(x, z)),
      // (down in an underpass, between its walls)
      sunk = dipAt(pivotX, pivotZ),
      // (on foot you stand close to walls: is there one where the camera would be, or right beside it?)
      tight = (r) => {
        const x = pivotX - dx * flat * r,
          z = pivotZ - dz * flat * r,
          y = pivotY + sin(pitch) * r
        return walled(x, y, z) || walled(x - dz * SPARE, y, z + dx * SPARE) || walled(x + dz * SPARE, y, z - dx * SPARE)
      },
      // (what hangs over a pavement begins above your head)
      brow = tread === null ? 0 : who.y + who.air + 0.03
    let shade
    for (let k = 1; k <= 10; k++) {
      const r = (dist * k) / 10,
        qx = pivotX - dx * flat * r,
        qz = pivotZ - dz * flat * r,
        qy = pivotY + sin(pitch) * r
      const b = buildingAt(qx, qz),
        over = high ? null : deckAt(qx, qz),
        rail = railwayAt(qx, qz)
      // (a bridge over the canal you are in)
      if (pivotY < -0.015 && !sunk && onRoad(qx, qz) && openWater(qx, qz, -1)) roof = min(roof, ((-THICK_DECK - 0.005 - pivotY) / r) * dist)
      // (down there the walls of the canal are in the way)
      if (diving && shoreAt(qx, qz) > -0.006) {
        reach = max(0.03, (dist * (k - 1)) / 10)
        break
      }
      if (over && over.up > CLEAR) roof = min(roof, ((over.y - 0.045 - pivotY) / r) * dist)
      // (a bridge of the railway)
      if (rail?.over && pivotY < rail.y - TRACK.thick) roof = min(roof, ((rail.y - TRACK.thick - 0.009 - pivotY) / r) * dist)
      // (and the roof of a petrol station)
      const lid = foot || high ? null : lidOver(qx, qz),
        room = foot ? null : garages.room(qx, qz)
      if (lid && lid.y > pivotY + 0.02) roof = min(roof, ((lid.y - 0.014 - pivotY) / r) * dist)
      if (tread !== null) tread = treadAt(qx, qz)
      // (the awning of a shop over you or behind you: the camera stays below it, or looks in under its edge, at your chest.
      // Unless it is well above it)
      if (tread !== null && shade !== false) {
        const c = solids.ceiling(qx, qz, brow)
        if (c < Infinity && (shade ??= qy < c + (d.shade ? 0.012 : 0.003))) roof = min(roof, ((c - 0.003 - pivotY + 0.008) / r) * dist - 0.008)
      }
      const close = tread !== null && tight(r)
      if (
        close ||
        (b && !b.post && qy < b.top + 0.01) ||
        (room && room !== bay) ||
        (over && over.up > STEP_UP && over.up <= CLEAR && qy < over.y) ||
        // (the bank of the railway, or the wall of an underpass)
        (tread === null && ((rail && !rail.over && qy < rail.top + 0.006) || (sunk > 0.012 && qy < 0.034 && !dipAt(qx, qz))))
      ) {
        reach = (dist * (k - 1)) / 10
        // (how far exactly there is room)
        if (close) for (let i = 0, step = dist / 20; i < 4; i++, step /= 2) tight(reach + step) || (reach += step)
        else reach = max(foot ? 0.035 : 0.05, reach)
        break
      }
    }
    // between a garage and the street: through the door and under the lintel, or not at all
    let most = Infinity
    if (bay) {
      const { w, h } = bay,
        safe = (v) => (Math.abs(v) > 1e-3 ? v : 1e-3),
        out = safe(-(dx * w.nx + dz * w.nz) * flat),
        along = safe(-(dx * w.ux + dz * w.uz) * flat),
        deep = -(pivotX - w.x) * w.nx - (pivotZ - w.z) * w.nz,
        u = (pivotX - w.x) * w.ux + (pivotZ - w.z) * w.uz,
        r = deep / out
      // (its own walls: the side one, the one at the back)
      if (deep > 0) most = max(0.015, min(((along > 0 ? h.b - 0.005 : h.a + 0.005) - u) / along, out < 0 ? (deep - h.deep + 0.005) / out : Infinity))
      if (r > 0 && r < min(reach, most)) {
        most = Infinity
        if (Math.abs(u + along * r - h.m) > h.half - 0.004) reach = max(0.02, r - 0.005)
        else if (r > 0.01) roof = min(roof, ((h.lid - 0.0055 - pivotY) / r) * dist)
      }
      reach = min(reach, most)
    }
    // (a wall a little further round will be in the way as soon as you look there: the camera begins to come closer before
    // that, so that it need not jump)
    if (tread !== null)
      for (let k = -4; k <= 4; k++) {
        const free = Math.abs(k) * 0.017
        if (!k || free >= reach) continue
        const u = cos(k * 0.17),
          w = sin(k * 0.17)
        for (let i = 1; i < 8; i++) {
          const r = (dist * i) / 7
          if (r - dist / 7 + free >= reach) break
          if (!walled(pivotX - (dx * u - dz * w) * flat * r, pivotY + sin(pitch) * r, pivotZ - (dz * u + dx * w) * flat * r)) continue
          reach = r - dist / 7 + free
          break
        }
      }
    d.reach = d.reach == null ? reach : min(most, d.reach + (reach - d.reach) * ease(reach < d.reach ? 22 : 2.5))
    // (never in a wall, not even for a moment)
    if (tread !== null && d.reach > reach && tight(d.reach)) d.reach = reach
    const cx = pivotX - dx * flat * d.reach,
      cz = pivotZ - dz * flat * d.reach
    // with your back to a wall there is no room behind you: then it looks over your head
    let lift = foot && !swims ? 0.028 * ease3(clamp(1 - d.reach / 0.042, 0, 1)) : 0
    if (lift && walled(cx, pivotY + sin(pitch) * d.reach + lift + 0.006, cz)) lift = 0
    // (not up among the awnings)
    if (lift && tread !== null)
      for (const [u, w] of [[0, 0], [0.035, 0], [0.012, 0.028], [0.012, -0.028]]) lift = clamp(solids.ceiling(cx + dx * u - dz * w, cz + dz * u + dx * w, brow) - 0.004 - pivotY - sin(pitch) * d.reach, 0, lift)
    d.shade = !!shade
    const under = tread !== null && openWater(cx, cz) <= 0.012 ? treadAt(cx, cz) : high ? (deckUnder(cx, cz, who.g ?? who.y)?.y ?? landAt(cx, cz)) : diving ? BED - 0.002 : openWater(cx, cz, pivotY < -0.015 ? -1 : 0) > 0.012 ? LEVEL - 0.007 : landAt(cx, cz),
      cy = min(max(pivotY + min(sin(pitch) * d.reach + lift, roof < Infinity ? (roof * d.reach) / dist : roof), under + 0.012), diving ? LEVEL - 0.006 : 99)
    d.camY = d.camY == null ? cy : d.camY + (cy - d.camY) * ease(cy < d.camY && roof < Infinity ? 20 + 45 * speed : foot ? 18 : 12)
    const shed = garages.room(cx, cz, 0.04)
    if (shed && garages.room(cx, cz, 0.004)) d.camY = min(d.camY, shed.h.lid - 0.0045)
    // (right under a bridge of the railway: never up into it)
    const above = railwayAt(cx, cz, 0.012),
      belly = above?.over && pivotY < above.y - TRACK.thick ? above.y - TRACK.thick : Infinity
    d.camY = min(d.camY, belly - 0.0045)
    // (down in an underpass and up again it goes through the level of the ground around it, which has an edge there: never
    // to stand right in it)
    const below = dipAt(cx, cz) > 0
    if ((sunk || above) && !above?.over) d.camY = max(d.camY, landAt(cx, cz) + 0.004)
    if (below && Math.abs(d.camY - 0.0005) < 0.0016) d.camY = 0.0005 + (d.camY < 0.0005 ? -0.0016 : 0.0016)
    // a knock swings the camera once and back; a soft, smooth rumble on rough ground
    const tt = now / 1000,
      since = performance.now() / 1000 - swing.t,
      kick = since < 1 ? swing.size * 0.016 * Math.exp(-6 * since) * sin(since * 22) : 0,
      rumble = !foot && !c.firm ? min(speed, 1) * 0.0012 : 0
    chase.position.set(cx + swing.x * kick, d.camY - Math.abs(kick) * 0.4 + (sin(tt * 37) + sin(tt * 23.7)) * rumble, cz + swing.z * kick)
    // what stands right in front of the camera (a street sign, a branch) is left out of the picture, but never a wall
    // (nor the ground: it is never nearer than about the camera's height)
    let clear = min(0.09, max(0.004, d.reach * 0.42), max(0.004, (d.camY - under) * 0.78))
    for (let k = -2; k <= 2; k++) {
      const u = cx + (dx * cos(k * 0.7) - dz * sin(k * 0.7)) * clear * 1.9,
        w = cz + (dz * cos(k * 0.7) + dx * sin(k * 0.7)) * clear * 1.9,
        b = buildingAt(u, w),
        bank = railwayAt(u, w)
      if ((b && !b.post && b.top > d.camY - clear) || (bank && !bank.over && bank.top > d.camY - clear)) clear = 0.004
      // (the wall of an underpass between the two)
      if (below !== dipAt(u, w) > 0) clear = min(clear, max(0.004, (d.camY - 0.026) * 0.78))
    }
    // (the ceiling of a garage right above it, or the lintel of its door)
    if (shed) clear = min(clear, 0.004)
    if (below) clear = min(clear, max(0.0012, Math.abs(d.camY - 0.0005) * 0.75))
    if (d.camY < 0.004 && !below) clear = min(clear, max(0.004, -shoreAt(cx, cz) * 0.8))
    clear = min(clear, max(0.004, (belly - d.camY) * 1.4))
    v3.set(pivotX + dx * 0.08, pivotY + (foot ? 0.004 : 0.008) + Math.tan(tiltUp) * (d.reach + 0.08), pivotZ + dz * 0.08)
    // fishing it has a place of its own (fishing.js), and goes over to it and back
    if (fishing) d.angle = fishView(frameDt, yaw, look.pitch, innerWidth / innerHeight)
    d.angled = clamp((d.angled || 0) + ((fishing ? 1 : -1) * frameDt) / 0.8, 0, 1)
    if (d.angled > 0) {
      const g = ease3(d.angled),
        a = d.angle
      chase.position.lerp(shoot.set(a.x, a.y, a.z), g)
      v3.lerp(shoot.set(a.ax, a.ay, a.az), g)
      clear = mix(clear, min(clear, 0.016), g)
    }
    chase.near = diving || (chase.position.y < LEVEL && !below) ? min(clear, 0.006) : clear
    murk(chase.position.y < LEVEL - 0.0004 && openWater(chase.position.x, chase.position.z, -1) > 0)
    chase.lookAt(v3)
    // wider on a tall (portrait) screen, and opening up with speed
    const portrait = clamp((1 - innerWidth / innerHeight) * 26, 0, 16)
    d.fov += ((fishing ? d.angle.fov : 58 + portrait + (foot ? part01((speed - WALK) / RUN) * 5 : min(1, speed / 1.1) * 16)) - d.fov) * ease(3)
    chase.fov = d.fov
    chase.aspect = innerWidth / innerHeight
    chase.updateProjectionMatrix()
    chase.updateMatrixWorld()
    skyDome.position.copy(chase.position)
    skyDome.material.uniforms.uTime.value = time
    wind.value = time
    stirred.set(time * 0.011, time * 0.007)
    // the shadows follow you
    shades.follow(px, foot ? d.walker.y : c.y, pz, dx, dz, foot, chase.position)
    mirrors.stand(px, (foot ? d.walker.y : c.y) + 0.036, pz)
    pack.look(chase, pacer.level > 3 ? 0.7 : 1)
    // the glow of the lamps, sized in metres
    glows.visible = false
    flares.visible = dusk
    flares.material.size = 0.1 * lens.scale
    // the map below follows you (for the labels and for when you leave)
    view.x = px
    view.z = pz
    view.yaw = PI / 2 - yaw
    // sound
    sound(c, foot, !foot && !d.act && !(c.sea && c.sea.in !== null) && !spec.paddle, speed, d.horn && !c.sea)
    // HUD: written only when a value changes, and the numbers at most a dozen times a second (each write makes the
    // page redo part of its layout)
    const kmh = Math.round((foot && d.walker.on ? hypot(d.walker.on.vx, d.walker.on.vz) + speed : speed) * MPU * 3.6),
      reversing = c.vx * fx + c.vz * fz < -0.01,
      gear = foot ? (swims ? 'ว่ายน้ำ' : fishing ? 'ตกปลา' : speed > WALK * 1.25 ? 'วิ่ง' : 'เดิน') : c.sea ? 'ดับ' : spec.paddle ? 'พาย' : reversing ? 'R' : kmh === 0 ? 'N' : spec.boat ? 'D' : String(c.gear + 1),
      rpm = foot ? 0 : Math.round(clamp((c.rpm - 600) / 6600, 0, 1) * 50) / 50,
      rush = Math.round(clamp((speed - 0.5) / 0.6, 0, 1) * 20) / 20
    const shown = d.shown
    if (time - d.hurtAt > 4 && d.life < 100 && !me.knock) d.life = min(100, d.life + 14 * frameDt)
    const life = foot && d.life < 100 ? Math.round(d.life / 2) * 2 : 100
    if (shown.life !== life) {
      lifeEl.classList.toggle('show', life < 100)
      lifeEl.classList.toggle('low', life < 36)
      lifeEl.firstChild.style.transform = `scaleX(${(shown.life = life) / 100})`
    }
    brawl.talk()
    if (shown.foot !== foot) hud.classList.toggle('foot', (shown.foot = foot))
    if (shown.bike !== (spec.name === 'bike')) hud.classList.toggle('bike', (shown.bike = spec.name === 'bike'))
    const breath = swims ? Math.round(d.walker.swim.breath * 50) * 2 : 100
    if (shown.breath !== breath) {
      breathEl.classList.toggle('show', breath < 100)
      breathEl.classList.toggle('low', breath < 25)
      breathEl.firstChild.style.transform = `scaleX(${(shown.breath = breath) / 100})`
    }
    if (shown.under !== !!(swims && d.walker.swim.under)) {
      hud.classList.toggle('under', (shown.under = !!(swims && d.walker.swim.under)))
      jumps(shown.under ? 'ขึ้น' : swims ? 'ดำน้ำ' : 'กระโดด', !shown.under && swims)
    }
    if (shown.swims !== !!swims) jumps(swims ? 'ดำน้ำ' : 'กระโดด', swims)
    if (shown.swims !== !!swims) hud.classList.toggle('swims', (shown.swims = !!swims))
    if (shown.boat !== !!spec.boat) {
      hud.classList.toggle('boat', (shown.boat = !!spec.boat))
      doorEl.lastChild.textContent = spec.boat ? 'ขึ้นฝั่ง' : 'ลงรถ'
      doorEl.querySelector('path').setAttribute('d', ICONS[spec.boat ? 'boat' : 'car'])
    }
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
    if (party.room) hunt.frame(frameDt, you())
    if (pacer.level < 4 || d.frame % 2) drawRadar(px, pz, yaw - lookBack, ph, speed, foot && unit.visible ? c : null)
    if (d.frame % 20 === 0) whereAmI(px, pz, high ? who.deck.sp : null)
    if (d.frame % 20 === 10) whatsNext(px, pz, foot ? d.camYaw : h)
    drawSigns()
    if (d.frame % 30 === 0) writePerf()
    if (party.room) party.tell()
  }
}
