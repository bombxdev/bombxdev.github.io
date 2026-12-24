// ---- drive mode, game style: you in the third person, on foot or at the wheel, chase camera, radar, engine sound ----
// Driving: W/↑ throttle, S/↓ brake then reverse, A D or ←/→ steer, Space handbrake (slides the tail).
// On foot: W A S D walk where the camera looks, Shift runs, Space jumps.
// F gets out, and into any vehicle you stand next to. Camera: click to look around with the mouse (Esc lets it go),
// or drag; wheel or V for the distance, C looks back. R repairs the car (on foot: brings it to you).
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
    const f = (rpm / 30) * (drive?.body.unit.kind.tone || 1)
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
    <div class="place"><div class="street"><b></b><em></em></div><small></small><div class="next"><i>แยกหน้า</i><b></b><span></span></div></div>
    <div class="speed"><b>0</b><small>กม./ชม.</small><i>1</i><span class="rpm"><span></span></span></div>
    <div class="top"><button id="driveperf" title="ความลื่นของภาพ (P)">📶</button><button id="drivesky" title="กลางวัน/แสงเย็น (N)">🌙</button><button id="drivemute" title="เสียง (M)">🔊</button><button id="drivecam" title="ระยะกล้อง (V)">🎥</button><button id="driveexit" title="ออกจากโหมดขับ (Esc)">ออก</button></div>
    <div class="keys"><b>รถ</b> W/↑ เร่ง · S/↓ เบรก/ถอย · A D เลี้ยว · Space เบรกมือ (ดริฟต์) · H แตร · R ซ่อม/ตั้งรถ<br><b>F</b> ลงรถ / ขึ้นรถ (คันไหนก็ได้ที่ยืนใกล้ ๆ)<br><b>เดิน</b> W A S D · Shift วิ่ง · Space กระโดด · R เรียกรถมาหา<br><b>กล้อง</b> คลิกแล้วเลื่อนเมาส์มองรอบ (Esc ปล่อยเมาส์) · ล้อเมาส์/V ระยะ · C มองหลัง · P ดูความลื่น</div>
    <div class="perf"></div>
    <div class="tip"></div>
    <div class="rush"></div>
    <div class="pads"><button data-a="reset" class="small call"></button><button data-k="left">◀</button><button data-k="right">▶</button><span></span><button data-k="run" class="small foot">วิ่ง</button><button data-k="hand" class="small"><i class="car">เบรกมือ</i><i class="foot">กระโดด</i></button><button data-a="door" class="small"><i class="car">ลงรถ</i><i class="foot">ขึ้นรถ</i></button><button data-k="down"><i class="car">เบรก</i><i class="foot">ถอย</i></button><button data-k="up"><i class="car">เร่ง</i><i class="foot">เดิน</i></button></div>`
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
  // on a phone there are no keys to name in the hints, but buttons
  const touch = matchMedia('(pointer: coarse)').matches,
    callEl = hud.querySelector('[data-a="reset"]')
  callEl.onclick = () => reset()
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
    rctx.setTransform(1, 0, 0, 1, 0, 0)
    // landmarks: a dot, held on the rim when it is beyond the radar's reach
    const cr = cos(rot),
      sr = sin(rot)
    if (car) Object.assign(mark, { x: car.x, z: car.z })
    for (const b of car ? [...blips, mark] : blips) {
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
      if (e.code === 'Escape') {
        // the first Esc only lets go of the mouse
        if (look.locked) return document.exitPointerLock()
        return performance.now() - look.freed < 500 ? undefined : leave()
      }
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
  const GEARS = [0.3, 0.5, 0.72, 0.95, 1.2], // a car's gears: the top speed of each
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
  }
  // people on the pavements: knocked over when you run into them, and some dive out of the way when they
  // see you coming at them (others freeze)
  let people = []
  function nearPeople({ x, z, g }) {
    people = []
    for (const u of walkers.units) {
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
      if (Math.abs(along) > c.long + 0.012 || Math.abs(across) > c.wide + 0.012) continue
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
        canals = a !== 0 || b === 0
      if (!solid(px, pz, canals, c.g, up)) continue
      if (solid(c.x + cos(oldH) * u + sin(oldH) * w, c.z - sin(oldH) * u + cos(oldH) * w, true, c.g, up)) continue
      return [px, pz]
    }
    return null
  }
  // ---- crashes with other vehicles: whatever is hit leaves its lane and obeys the push (bodies.js)
  const ghost = { x: 0, z: 0, h: 0, g: 0, long: 0, wide: 0 }
  function touching(a, q) {
    const o = q.car.o
    ghost.x = o.position.x
    ghost.z = o.position.z
    if (Math.abs(ghost.x - a.x) > 0.26 || Math.abs(ghost.z - a.z) > 0.26) return null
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
  function collide(c, dt) {
    for (const q of traffic) {
      if (q.free) continue
      // between two frames it moves on as well
      const o = q.car.o
      o.position.x += cos(o.rotation.y) * q.v * dt
      o.position.z -= sin(o.rotation.y) * q.v * dt
      const hit = touching(c, q)
      if (hit && !gently(c, cos(o.rotation.y) * q.v, -sin(o.rotation.y) * q.v, hit)) felt(c, meet(c, setFree(q), hit), hit)
    }
    for (const p of parkedNear) {
      const hit = !p.hit && p.b && clash(c, p.b)
      if (hit) felt(c, meet(c, unpark(p), hit), hit)
    }
    for (const b of loose) {
      const hit = clash(c, b)
      if (hit) felt(c, meet(c, b, hit), hit)
      if (!b.vx && !b.vz) continue
      // and whatever they run into in turn
      for (const q of awake) {
        if (q.free || !q.car.visible) continue
        const h2 = touching(b, q)
        if (h2) crunch(meet(b, setFree(q), h2) * 0.7)
      }
      for (const p of parkedNear) {
        const h2 = !p.hit && p.b && clash(b, p.b)
        if (h2) crunch(meet(b, unpark(p), h2) * 0.7)
      }
      for (const b2 of loose) {
        if (b2 === b) continue
        const h2 = clash(b, b2)
        if (h2) crunch(meet(b, b2, h2) * 0.7)
      }
    }
  }
  function felt(c, hard, { nx, nz }) {
    if (hard < 0.02) return
    if (hard > 0.06) c.daze = min(1, c.daze + hard * 1.7)
    impact(hard, nx, nz)
  }
  function carStep(c, dt) {
    const spec = c.unit.kind,
      inCar = drive.mode === 'car' && !drive.stop,
      // a broken engine pulls less, and in the end not at all
      sick = clamp((c.unit.damage - 0.3) / 0.35, 0, 1),
      up = keys.has('up') && inCar && sick < 1,
      down = (keys.has('down') && inCar) || (drive.mode === 'car' && !!drive.stop),
      hand = keys.has('hand') || drive.mode !== 'car',
      gearTop = spec.top / GEARS.at(-1)
    let fx = cos(c.h),
      fz = -sin(c.h),
      lx = -sin(c.h),
      lz = -cos(c.h)
    let vF = c.vx * fx + c.vz * fz,
      vL = c.vx * lx + c.vz * lz
    // gearbox: change up near the red line, down when the revs fall; a short cut in drive while it shifts
    const frac = clamp(vF / (GEARS[c.gear] * gearTop), 0, 1)
    if (frac > 0.94 && c.gear < GEARS.length - 1 && up) {
      c.gear++
      c.shift = 0.16
    } else if (c.gear > 0 && vF < GEARS[c.gear - 1] * gearTop * 0.62) c.gear--
    c.shift -= dt
    const f = clamp(vF / (GEARS[c.gear] * gearTop), 0, 1)
    c.rpm += ((vF < -0.01 ? 900 + (-vF / REV_MAX) * 4000 : max(up ? 2300 * (1 - f) : 0, 850 + f * 6150)) - c.rpm) * min(1, dt * 12)
    let a = 0
    c.braking = false
    if (up) {
      if (vF < -0.02) {
        a += BRAKE
        c.braking = true
      } else if (c.shift <= 0 && f < 1) a += PULL[c.gear] * spec.pull * (1 - 0.65 * sick) * (0.72 + 0.6 * f - 0.5 * f * f)
    }
    if (down) {
      if (vF > (drive.stop ? 0 : 0.02)) {
        a -= BRAKE
        c.braking = true
      } else if (drive.stop) {
        // rolling backwards, because someone pushed you: the brakes hold that way too
        if (vF < 0) a += BRAKE
        c.braking = vF < 0
      } else a -= (spec.thin ? 0.06 : 0.16) * max(0, 1 + vF / (spec.thin ? 0.05 : REV_MAX))
    }
    c.load += ((up && !c.braking ? 1 : down && vF <= 0.02 ? 0.6 : 0) - c.load) * min(1, dt * 8)
    // up and down hill, and up a ramp
    const ahead = groundY(c.x + fx * 0.06, c.z + fz * 0.06, c.g, c.road),
      behind = groundY(c.x - fx * 0.06, c.z - fz * 0.06, c.g, c.road)
    a -= GRAVITY * clamp((ahead - behind) / 0.12, -0.35, 0.35) * 0.7
    // rolling resistance and air drag (much more on grass), the handbrake drags too
    const roll = c.road ? 0.012 : 0.05,
      drag = c.road ? 0.075 : 0.42
    // the handbrake locks the rear wheels: a firm drag, lighter while you keep the power on (to hold a slide). Nearly
    // standing and no pedal down: it holds, on a ramp as well
    const holds = !up && !down && Math.abs(vF) < 0.03 ? 0.14 : 0,
      resist = Math.sign(vF) * (roll + holds + c.daze * 0.1 + (hand ? (drive.mode !== 'car' ? 0.5 : up ? 0.05 : 0.14) : 0)) + drag * vF * Math.abs(vF)
    let v = vF + (a - resist) * dt
    if (vF !== 0 && Math.sign(v) !== Math.sign(vF) && (c.braking || (!up && !down))) v = 0
    if (Math.abs(v) < 0.002 && !up && !down) v = 0
    c.accel = (v - vF) / dt
    vF = v
    // steering: quick at low speed, less lock as you go faster, back to centre on its own
    const want = inCar ? (keys.has('left') ? 1 : 0) - (keys.has('right') ? 1 : 0) : 0,
      lock = (spec.thin ? 0.5 : 0.62) / (1 + Math.abs(vF) * (spec.thin ? 5 : 1.8)),
      rate = want ? 2.6 : 4.5
    c.steer += clamp(want * lock - c.steer, -rate * dt, rate * dt)
    // turning: the bicycle model, capped by the grip of the tyres (pushes wide when too fast), more with the
    // handbrake: the tail steps out and the car slides until the grip catches it again
    let rT = (vF / spec.axles) * Math.tan(c.steer)
    const grip = c.road ? 0.62 : 0.42,
      hold = 1 - c.daze
    if (Math.abs(rT * vF) > grip) rT = (Math.sign(rT) * grip) / Math.abs(vF)
    const sliding = hand && Math.abs(vF) > 0.12 && drive.mode === 'car'
    if (sliding) rT *= 1.7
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
    vL = (wx * lx + wz * lz) * Math.exp(-(sliding ? 1.6 : mix(1.8, c.road ? 12 : 7, hold * hold)) * dt)
    c.vx = fx * vF + lx * vL
    c.vz = fz * vF + lz * vL
    c.lat = vF * c.r
    c.slip = Math.abs(vL) + (c.braking && Math.abs(vF) > 0.3 ? 0.09 : 0) + (sliding ? 0.06 : 0)
    // move, unless a corner would end up in a building, a parapet or a canal: then it is pushed off there and
    // slides on along it
    const nx = c.x + c.vx * dt,
      nz = c.z + c.vz * dt,
      hit = vF || vL || c.r ? blocked(c, nx, nz, c.h, oldH) : null
    if (hit) {
      const n = normalAt(hit[0], hit[1], c.g, aloft(c)) || [-Math.sign(vF || 1) * fx, -Math.sign(vF || 1) * fz],
        hard = strike(c, null, { nx: n[0], nz: n[1], px: hit[0], pz: hit[1] })
      if (hard > 0.03) {
        felt(c, hard, { nx: n[0], nz: n[1] })
        if (hard > 0.09) {
          dent(c, hit[0], hit[1], n[0], n[1], clamp((hard - 0.06) * 0.28, 0, 0.16))
          shatter(hit[0], c.g + 0.018, hit[1], hard, c.unit)
        }
        if (spec.thin && hard > 0.16) thrown(c, hard)
      } else c.r *= 0.6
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
    const post = aloft(c) ? null : stakeHit(c)
    if (post) felt(c, rammed(c, post), post)
    collide(c, dt)
    // the level you are on: up on a bridge or down on the ground
    c.deck = deckUnder(c.x, c.z, c.g)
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
    c.road = !!c.deck || onRoad(c.x, c.z)
    c.g = c.deck ? c.deck.y : floorAt(c.x, c.z, c.road)
    // wheels roll with the distance, the front ones turn with the steering
    c.unit.roll = (c.unit.roll - (vF * dt) / spec.roll) % (2 * PI)
    // body: squats when it pulls away, dives when it brakes, leans out of the turn (springs that settle).
    // A motorcycle leans into it
    const pT = clamp(c.accel * 0.05, -0.05, 0.05),
      rT2 = spec.name === 'bike' ? -Math.atan(clamp(c.lat / GRAVITY, -1.1, 1.1)) : spec.thin ? 0 : clamp(c.lat * 0.06, -0.06, 0.06)
    if (spec.thin) {
      c.pitch += (pT * 0.6 - c.pitch) * min(1, dt * 8)
      c.lean += ((c.down ? 1.38 * c.fall : rT2) - c.lean) * min(1, dt * 9)
    } else {
      c.pv += ((pT - c.pitch) * 140 - c.pv * 14) * dt
      c.rv += ((rT2 - c.lean) * 140 - c.rv * 14) * dt
      c.pitch += c.pv * dt
      c.lean += c.rv * dt
    }
  }
  // ---- you, on foot ----
  const heroKind = kind('hero', { far: FAR.person, near: hero, most: 1, scale: PS, legs: true, close: 1, away: 1 }),
    me = heroKind.add(0x2f7fb8, 0x2d3646)
  me.visible = false
  const WALK = 0.052,
    RUN = 0.155,
    FOOT = 0.011 // how wide you are
  function newWalker(x, z, y, h) {
    return { x, z, y, h, v: 0, phase: 0, deck: deckUnder(x, z, y), air: 0, vy: 0, turn: 0, auto: null, prev: null }
  }
  const wrap = (a) => atan2(sin(a), cos(a))
  function footStep(p, dt, camYaw) {
    const act = drive.act
    if (act && act.stage !== 'go') return
    let mx = 0,
      mz = 0,
      want = 0
    if (me.knock) p.v = 0
    else if (p.auto) {
      // walking to the door on its own
      mx = p.auto[0] - p.x
      mz = p.auto[1] - p.z
      const far = hypot(mx, mz)
      want = far > 0.004 ? min(0.1, 0.03 + far * 1.6) : 0
      if (!want) p.v = 0
    } else {
      const ix = (keys.has('right') ? 1 : 0) - (keys.has('left') ? 1 : 0),
        iy = (keys.has('up') ? 1 : 0) - (keys.has('down') ? 1 : 0)
      mx = cos(camYaw) * iy + sin(camYaw) * ix
      mz = -sin(camYaw) * iy + cos(camYaw) * ix
      want = ix || iy ? (keys.has('run') ? RUN : WALK) : 0
    }
    const l = hypot(mx, mz)
    p.turn = 0
    if (want && l > 0) {
      const d = wrap(atan2(-mz, mx) - p.h),
        rate = (p.v > 0.08 ? 7 : 11) * dt
      p.turn = clamp(d * 14, -7, 7)
      p.h += clamp(d * min(1, dt * 14), -rate, rate)
      // (hardly moves until it faces the way it wants to go)
      want *= max(0.15, cos(clamp(d, -1.5, 1.5)))
    }
    p.v += clamp(want - p.v, -0.7 * dt, 0.42 * dt)
    // a jump
    if (p.air > 0 || p.vy > 0) {
      p.vy -= 0.3 * dt
      p.air += p.vy * dt
      if (p.air <= 0) p.air = p.vy = 0
    }
    const nx = p.x + cos(p.h) * p.v * dt,
      nz = p.z - sin(p.h) * p.v * dt,
      up = aloft(p)
    // walk round buildings and along canal banks and parapets: try the full step, then each axis on its own
    const free = (x, z) => !solid(x, z, true, p.y, up) || solid(p.x, p.z, true, p.y, up)
    if (free(nx, nz)) [p.x, p.z] = [nx, nz]
    else if (free(nx, p.z)) p.x = nx
    else if (free(p.x, nz)) p.z = nz
    else p.v = 0
    // round a pole or a tree
    const post = !up && stakeNear(p.x, p.z, FOOT * 0.8)
    if (post) {
      const dx = p.x - post.x,
        dz = p.z - post.z,
        l = hypot(dx, dz) || 1,
        out = post.r + FOOT * 0.8
      if (free(post.x + (dx / l) * out, post.z + (dz / l) * out)) [p.x, p.z] = [post.x + (dx / l) * out, post.z + (dz / l) * out]
    }
    // not through vehicles either. One that comes at you at speed knocks you down
    const past = (b, vx, vz) => {
      if (Math.abs(b.g - p.y) > 0.07) return
      const c = cos(b.h),
        s = sin(b.h),
        dx = p.x - b.x,
        dz = p.z - b.z,
        u = dx * c - dz * s,
        w = dx * s + dz * c,
        ou = b.long + FOOT - Math.abs(u),
        ow = b.wide + FOOT - Math.abs(w)
      if (ou <= 0 || ow <= 0) return
      const bySide = ow < ou,
        nx = bySide ? s * Math.sign(w) : c * Math.sign(u),
        nz = bySide ? c * Math.sign(w) : -s * Math.sign(u),
        out = bySide ? ow : ou,
        hard = vx * nx + vz * nz
      if (free(p.x + nx * out, p.z + nz * out)) [p.x, p.z] = [p.x + nx * out, p.z + nz * out]
      if (hard > 0.09 && !me.knock && !act) tumble(p, vx, vz, hard)
    }
    // nor through people: you step round them, and run into one and they stagger
    for (const u of people) {
      const q = u.o.position,
        dx = p.x - q.x,
        dz = p.z - q.z,
        l = hypot(dx, dz)
      if (u.knock || l > 0.019 || l < 1e-5) continue
      if (p.v > 0.11 && dx * cos(p.h) - dz * sin(p.h) < 0) u.knock = { t0: time, x: q.x, y: q.y, z: q.z, vx: cos(p.h) * 0.09, vz: -sin(p.h) * 0.09, a: p.h, lie: 0.8, hop: 0.006, dive: true }
      else if (free(q.x + (dx / l) * 0.019, q.z + (dz / l) * 0.019)) [p.x, p.z] = [q.x + (dx / l) * 0.019, q.z + (dz / l) * 0.019]
    }
    for (const q of traffic) {
      if (q.free) continue
      const o = q.car.o
      ghost.x = o.position.x
      ghost.z = o.position.z
      ghost.h = o.rotation.y
      ghost.g = o.position.y
      ghost.long = q.long
      ghost.wide = q.wide
      past(ghost, cos(ghost.h) * q.v, -sin(ghost.h) * q.v)
    }
    for (const b of loose) past(b, b.vx, b.vz)
    for (const { b, hit } of parkedNear) if (b && !hit) past(b, 0, 0)
    past(drive.body, drive.body.vx, drive.body.vz)
    p.deck = deckUnder(p.x, p.z, p.y)
    p.y = p.deck ? p.deck.y : floorAt(p.x, p.z)
    // the length of a stride fits the swing of the legs, so the feet do not slide
    p.phase += (p.v * dt * 2 * PI) / max(0.016, 0.108 * sin(gait(p.v)))
  }
  // how far the legs swing at a speed
  const gait = (v) => (v < WALK ? (v / WALK) * 0.48 : 0.48 + ((v - WALK) / (RUN - WALK)) * 0.5)
  // knocked down, by a car or off your motorcycle: up again after a moment
  function tumble(p, vx, vz, hard) {
    const lie = 1.1 + min(1.2, hard * 2)
    me.knock = { t0: time, x: p.x, y: p.y, z: p.z, vx: vx * 0.8, vz: vz * 0.8, a: atan2(vz, -vx), lie, hop: min(0.06, 0.012 + hard * 0.08), dive: false, quick: true }
    // where that ends (knockPose in motion.js): not inside a house or in a canal
    const far = (1 - Math.exp(-4 * lie)) / 4
    let k = 1
    while (k > 0.1 && solid(p.x + me.knock.vx * far * k, p.z + me.knock.vz * far * k, true, p.y, aloft(p))) k -= 0.15
    me.knock.vx *= max(0, k)
    me.knock.vz *= max(0, k)
    p.x += me.knock.vx * far
    p.z += me.knock.vz * far
    p.h = me.knock.a
    p.v = 0
    p.prev = null
    jolt(0.2 + hard * 0.5, vx, vz)
    bump(min(0.4, 0.08 + hard * 0.4))
  }
  function drawMe(p, x, z, h, dt) {
    const o = me.o,
      k = clamp((p.v - WALK) / (RUN - WALK), 0, 1),
      amp = gait(p.v)
    o.position.set(x, groundY(x, z, p.y) + p.air + Math.abs(cos(p.phase)) * amp * 0.0036, z)
    o.rotation.set(0, h, 0)
    me.sit = 0
    if (p.air > 0) {
      me.swing += (0.55 - me.swing) * min(1, dt * 14)
      me.lift += (0.8 - me.lift) * min(1, dt * 14)
    } else {
      // standing: a slow breath
      me.swing = sin(p.phase) * amp + (p.v < 0.004 ? sin(time * 1.4) * 0.025 : 0)
      me.lift = cos(p.phase) * amp
    }
    me.pitch += (-0.03 * (p.v / WALK > 0.3) - 0.17 * k - me.pitch) * min(1, dt * 8)
    me.lean += (clamp(-p.turn * p.v * 0.28, -0.16, 0.16) - me.lean) * min(1, dt * 7)
  }

  // ---- F: getting in and out. You walk to the driver's door (on the right, as in Thailand), it opens, you sit
  // down, it shuts; and the other way round. Any vehicle will do: your own, one you have left somewhere, or one from
  // the traffic, whose driver then has to get out ----
  const NAMES = { sedan: 'รถเก๋ง', pickup: 'รถกระบะ', van: 'รถตู้', songthaew: 'รถสองแถว', tuktuk: 'รถตุ๊กตุ๊ก', truck: 'รถบรรทุก', bike: 'มอเตอร์ไซค์', saleng: 'ซาเล้ง' }
  // a point of a vehicle (along, to the right) on the board
  const spot = (b, u, w) => [b.x + cos(b.h) * u + sin(b.h) * w, b.z - sin(b.h) * u + cos(b.h) * w]
  const saddle = (k) => (k.name === 'bike' ? 0 : (k.name === 'saleng' ? 0.4 : 0.38) * LEN)
  const boxOfCar = (q) => ({ x: q.car.o.position.x, z: q.car.o.position.z, h: q.car.o.rotation.y, g: q.car.o.position.y, long: q.long, wide: q.wide, unit: q.car, q })
  // the vehicle within reach: { b: its body (or, in the traffic, its box, and q), far }
  function within(p) {
    let best = null
    const look = (b, less = 0) => {
      if (!b.unit.visible || Math.abs(b.g - p.y) > 0.07) return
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
          if (!room || !others.some((o) => clash({ x, z, h: b.h, g: b.g, long: 0.012, wide: 0.012 }, o))) return s * far
        }
    return 0
  }
  function door() {
    const d = drive
    if (!d) return
    if (d.act) {
      // F again on the way there: never mind
      if (d.act.stage === 'go') d.act = d.walker.auto = null
      return
    }
    if (d.mode === 'car') {
      // it stops first
      d.stop = !d.stop
      return
    }
    if (me.knock) return
    const w = d.walker,
      it = within(w)
    if (!it) return tip(`เดินไปใกล้รถคันไหนก็ได้ แล้ว${touch ? 'แตะปุ่ม “ขึ้นรถ”' : 'กด F เพื่อขึ้นรถ'}`, 2200)
    const { b } = it,
      dx = w.x - b.x,
      dz = w.z - b.z,
      right = dx * sin(b.h) + dz * cos(b.h) > 0,
      side = b.unit.kind.name === 'bike' ? sideOf(b, right ? 1 : -1) : sideOf(b)
    if (!side) return tip('ประตูติด เปิดไม่ได้', 1600)
    d.act = { way: 'in', stage: 'go', t: 0, b, q: b.q || b.c || null, side: Math.sign(side), far: Math.abs(side) }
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
  // it is yours now: out of its lane, and whoever drove it stands in the road
  function take(act) {
    const d = drive,
      { q, side } = act
    let { b } = act
    if (q) {
      b = q.free || setFree(q)
      loose.delete(b)
      q.free = null
      q.ln.cars.splice(q.ln.cars.indexOf(q), 1)
      stolen.push({ q, ln: q.ln, extra: extras.delete(q) })
      // (at once: your own body stands in the very same place)
      traffic = traffic.filter((c) => c !== q)
      awake = awake.filter((c) => c !== q)
      b.c = null
      b.unit.brake = b.unit.back = false
      if (b.unit.rider) turnOut(b, side)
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
      d.body = act.b = Object.assign(newCar(b.unit, b.x, b.z, b.h, b.g), { down: b.down, fall: b.fall, lean: b.unit.lean })
    }
  }
  function leaveBehind(old) {
    const b = bodyOf(old.unit, old.x, old.z, old.h, old.g)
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
  }
  // whoever drove it: pulled out, stumbles aside, then runs
  const fled = []
  function turnOut(b, side) {
    let f = fled.find((r) => !r.u.visible)
    if (!f) {
      if (fled.length > 5) return
      const u = walkers.add(0xffffff, 0x2b3a55)
      if (!u) return
      fled.push((f = { u }))
    }
    const k = b.unit.kind,
      s = k.thin ? -side : side,
      [x, z] = spot(b, k.seat[0] - 0.02, (k.seat[1] + 0.02) * s),
      a = b.h - (PI / 2) * s
    f.u.paint.set(k.name === 'bike' ? b.unit.trim : SHIRTS[Math.floor(Math.random() * SHIRTS.length)])
    f.u.wear = 0
    f.u.visible = true
    Object.assign(f, { x, z, h: a + either(0.5), v: 0, y: b.g, t: time, turned: 0 })
    f.u.o.position.set(x, b.g, z)
    f.u.knock = { t0: time, x, y: b.g, z, vx: cos(a) * 0.12, vz: -sin(a) * 0.12, a: a + PI, lie: 0.9, hop: 0.01, dive: true, quick: true }
  }
  function runAway(dt) {
    for (const f of fled) {
      const { u } = f
      if (!u.visible) continue
      // (out of sight as well: knockPose only gets to those in the picture)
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
      f.y = floorAt(f.x, f.z)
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
  // the steps of getting in and out, once per frame
  function acting(dt) {
    const d = drive,
      a = d.act,
      p = d.walker,
      o = me.o
    a.t += dt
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
      if (a.t > 0.35 && ['up', 'down', 'left', 'right'].some((q) => keys.has(q))) return void (d.act = p.auto = null)
      // round the vehicle, not through it
      const c = cos(live.h), s = sin(live.h),
        dx = p.x - live.x, dz = p.z - live.z,
        u = dx * c - dz * s,
        w = (dx * s + dz * c) * a.side,
        e = u > k.seat[0] ? 1 : -1,
        L = live.long + 0.02,
        H = live.wide + 0.02
      p.auto = [sx, sz]
      if (w < live.wide + 0.002) p.auto = Math.abs(u) < live.long + 0.008 && w < 0 ? spot(live, e * L, min(w, -H) * a.side) : spot(live, e * L, H * a.side)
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
      if (!there && a.t < 5) return
      if (!there) {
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
    if (a.way === 'in') {
      if (a.stage === 'open') {
        const f = min(1, a.t / 0.34),
          to = k.thin ? 0 : ease3(f), // (onto a motorcycle from wherever you stand)
          x = mix(a.on[0], sx, to),
          z = mix(a.on[1], sz, to)
        if (swingDoor) live.unit.door = ease3(f) * 1.1
        p.h = a.from + wrap(facing - a.from) * ease3(f)
        o.position.set(x, groundY(x, z, live.g), z)
        o.rotation.set(0, p.h, 0)
        me.swing = -0.5 * f
        me.lift = 0
        if (f === 1) Object.assign(a, { stage: 'sit', t: 0, from: p.h, on: k.thin ? a.on : [sx, sz] })
      } else {
        const f = ease3(min(1, a.t / (k.thin ? 0.38 : 0.46)))
        o.position.set(mix(a.on[0], ix, f), live.g + low * f + (k.thin ? sin(f * PI) * 0.006 : 0), mix(a.on[1], iz, f))
        p.h = a.from + wrap(live.h - a.from) * f
        o.rotation.set(0, p.h, 0)
        me.sit = f
        me.swing = 0
        live.down = 0
        if (f === 1) {
          me.visible = false
          mount(live.unit)
          bump(0.06)
          d.moved = cut()
          d.mode = 'car'
          d.walker = d.act = null
          d.camYaw += look.yaw
          d.stop = false
          look.yaw = look.pitch = 0
          tip('', 0)
        }
      }
      ;[p.x, p.z] = [o.position.x, o.position.z]
      return
    }
    // out
    if (a.stage === 'open') {
      const f = min(1, a.t / (k.thin ? 0.01 : 0.26))
      if (swingDoor) live.unit.door = ease3(f) * 1.1
      if (f === 1) {
        a.stage = 'stand'
        a.t = 0
        me.visible = true
        live.unit.rider = false
      }
    } else {
      const f = ease3(min(1, a.t / (k.thin ? 0.36 : 0.46)))
      o.position.set(mix(ix, sx, f), live.g + low * (1 - f) + (k.thin ? sin(f * PI) * 0.006 : 0), mix(iz, sz, f))
      p.h = live.h - wrap((PI / 2) * a.side) * f * (k.thin ? 0 : 0.8)
      o.rotation.set(0, p.h, 0)
      me.sit = 1 - f
      me.swing = me.lift = me.pitch = me.lean = 0
      if (f === 1) {
        d.act = null
        p.y = groundY(sx, sz, live.g)
        p.deck = deckUnder(sx, sz, p.y)
      }
    }
    ;[p.x, p.z] = [o.position.x, o.position.z]
    if (a.stage === 'open') [p.x, p.z] = [ix, iz]
    p.prev = null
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
    v > 0.07 ? crunch(v) : bump(v)
  }

  // ---- getting in and out, starting and leaving ----
  // whoever sits on a motorcycle can be seen: that is you now
  function mount(unit) {
    unit.rider = true
    if (unit.kind.name !== 'bike') return
    unit.trim0 ??= unit.trim
    unit.trim = 0x2f7fb8
  }
  // R: the car as good as new, back on the road. On foot: it comes to where you are
  function reset() {
    const d = drive
    if (!d || d.act || me.knock) return
    const car = d.mode === 'car',
      at = car ? d.body : d.walker,
      s = spawnPoint(at.x, at.z, at.deck?.up || 0, car ? null : at)
    if (!s) return
    const { unit } = d.body
    heal(unit)
    unit.rider = false
    if (car) mount(unit)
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
    me.visible = true
    me.sit = 0
    d.moved = cut()
    tumble(d.walker, mix(c.vx, c.was[0], 0.6), mix(c.vz, c.was[1], 0.6), hard)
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
  // the busy road nearest a point, on the same level (up: how high above the ground you are): in its left lane, as
  // traffic keeps left, heading along it, and not on top of another car
  function spawnPoint(px, pz, up = 0, keepOff = null) {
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
      cars = [...lanes.flatMap((ln) => ln.cars).filter((q) => q.car.visible).map((q) => q.car), ...strays.map((b) => b.unit)].map((u) => u.o.position)
    let first = null
    for (const k of [0, 1, -1, 2, -2, 3, -3, 4, -4, 5, -5]) {
      const n = clamp(best.n + k * 0.3, 0.3, road.length - 0.3),
        [x, z, h] = road.at(n, laneOf[ri](-1, n)),
        y = roadY(x, z) + lift[ri](n) + 0.15 * LV,
        s = { x, z, h, y }
      first ??= s
      if (!solid(x, z, true, y, lift[ri](n) > STEP_UP) && !cars.some((p) => hypot(p.x - x, p.z - z) < 0.26 && Math.abs(p.y - y) < 0.06) && !(keepOff && hypot(keepOff.x - x, keepOff.z - z) < 0.14)) return s
    }
    return first
  }
  const saved = {}
  let mine = null // the red car you start with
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
    mine ??= sedans.add(0xc4201a)
    if (!s || !mine) return
    heal(mine)
    mine.visible = mine.keepDents = true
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
      fov: 60,
      acc: 0,
      last: 0,
      dusk,
      frame: 0,
      shown: {},
    }
    focus = [s.x, s.z, 28]
    look.yaw = look.pitch = 0
    swing.t = -9
    crashes = 0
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
    crowd.warm()
    cloud.visible = true // (smoke: the same)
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
    calm()
    for (const f of fled) f.u.visible = false
    keys.clear()
    mine.visible = me.visible = false
    delete me.knock
    drift(99)
    if (look.locked) document.exitPointerLock()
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
    signFaces.visible = false
    signFaces.count = 0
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
    lettering.texture = null
    signFaces.count = 0
    if (drive) {
      packCity()
      pack.use(true)
      lettering.start()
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
    skyTint.top.value.copy(u.uTop.value)
    skyTint.haze.value.copy(u.uHorizon.value)
    skyTint.ground.value.set(dusk ? 0x15151c : 0x4a4a48)
    skyTint.sun.value.copy(u.uSun.value)
    skyTint.day.value = dusk ? 0 : 1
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
        hits: crashes,
        slip: drive.body.slip,
        kind: drive.body.unit.kind.name,
        damage: drive.body.unit.damage,
        dents: drive.body.unit.dents,
        act: drive.act?.stage ?? null,
        loose: loose.size,
        lying: !!me.knock,
        walker: drive.walker && { x: drive.walker.x, z: drive.walker.z, y: drive.walker.y, v: drive.walker.v },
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
    d.frame++
    d.horn = keys.has('horn') && d.mode === 'car'
    if (d.frame % 3 === 1) nearTraffic(d.mode === 'foot' ? d.walker : { x: d.body.x, z: d.body.z, y: d.body.g })
    nearPeople(d.mode === 'foot' ? { x: d.walker.x, z: d.walker.z, g: d.walker.y } : d.body)
    if (d.frame % 3 === 2) parkedAround(d.mode === 'foot' ? d.walker.x : d.body.x, d.mode === 'foot' ? d.walker.z : d.body.z)
    park(frameDt)
    stroll(frameDt)
    if (d.mode === 'foot') {
      // on foot you walk where the camera looks: the mouse turns the way you go
      d.camYaw += look.yaw
      look.yaw = 0
      if (keys.has('hand') && !d.jumped && !d.act && !me.knock && !d.walker.air) d.walker.vy = 0.078
    }
    d.jumped = keys.has('hand')
    d.acc += frameDt
    let n = 0
    while (d.acc >= STEP && n < 40) {
      const b = d.body
      keep(b)
      b.was[0] = b.vx
      b.was[1] = b.vz
      if (d.walker) keep(d.walker)
      for (const q of loose) keep(q)
      carStep(b, STEP)
      for (const q of loose) slide(q, STEP)
      if (people.length) hitPeople(b)
      if (d.mode === 'foot') footStep(d.walker, STEP, d.camYaw)
      if (typeof b.mine === 'number') fallOff(b)
      d.acc -= STEP
      n++
    }
    if (n === 40) d.acc = 0
    // F was pressed on the way: it has come to a stop
    if (d.stop && d.mode === 'car' && hypot(d.body.vx, d.body.vz) < 0.006) stepOut()
    if (d.act) acting(frameDt)
    const c = d.body,
      { unit } = c,
      spec = unit.kind,
      foot = d.mode === 'foot'
    if (people.length && !foot) dodge(c)
    const t = c.prev ? clamp(d.acc / STEP, 0, 1) : 1
    const [x, z, h] = between(c, t)
    // the car on the road, pitched along the slope, the body on its springs
    c.y = heightOf(c, x, z, ease(14))
    const fx = cos(h),
      fz = -sin(h),
      half = spec.long * 0.62
    d.slope += (atan2(groundY(x + fx * half, z + fz * half, c.g, c.road) - groundY(x - fx * half, z - fz * half, c.g, c.road), 2 * half) - d.slope) * ease(16)
    unit.o.position.set(x, c.y, z)
    unit.o.rotation.set(0, h, d.slope, 'YXZ')
    // (nobody on it: the motorcycle leans on its stand)
    unit.lean = c.lean + (spec.name === 'bike' && !unit.rider && !c.down ? 0.17 : 0)
    unit.pitch = c.pitch
    unit.steer = c.steer * (spec.thin ? 0.7 : 1)
    if (unit.door && !d.act) unit.door = max(0, unit.door - frameDt * 3.4)
    // brake lights, reversing lights, head lights at dusk
    const back = c.vx * fx + c.vz * fz < -0.01 && keys.has('down') && !foot
    unit.back = back
    unit.brake = !foot && (c.braking || (keys.has('down') && !back))
    if (dusk) {
      headLamp.intensity = foot ? 0.8 : 1.6
      headLamp.position.set(x + fx * spec.long, c.y + 0.03, z + fz * spec.long)
      headLamp.target.position.set(x + fx * 1.4, c.y - 0.05, z + fz * 1.4)
      headLamp.target.updateMatrixWorld()
    }
    // skid marks under the rear wheels while they slide
    if (c.slip > 0.07 && !foot) {
      const gy = groundY(x, z, c.g, c.road) + 0.0008,
        w = spec.thin ? 0 : spec.wide * 0.86
      for (const [k, s] of spec.thin ? [[0, 0]] : [[0, 1], [1, -1]]) skidMark(k, x - fx * half + sin(h) * w * s, gy, z - fz * half + cos(h) * w * s, h)
    } else lastMark[0] = lastMark[1] = null
    // you, on foot; and everybody else that a crash has set in motion
    let px = x,
      pz = z,
      ph = h,
      py = c.y
    const who = foot ? d.walker : c
    if (foot) {
      const w = d.walker
      if (!d.act || d.act.stage === 'go') {
        ;[px, pz, ph] = between(w, t)
        drawMe(w, px, pz, ph, frameDt)
        if (me.knock) knockPose(me)
      } else ph = w.h
      ;({ x: px, y: py, z: pz } = me.o.position)
      // footsteps
      const beat = Math.floor(w.phase / PI)
      if (beat !== d.beat && w.v > 0.02 && !w.air) footfall(w.v)
      d.beat = beat
      if (d.frame % 8 === 0) {
        const it = d.act || me.knock ? null : within(w),
          text = !it ? '' : it.b !== c ? (touch ? 'แตะปุ่ม “ขึ้นรถ” เพื่อขึ้น' : 'กด F ขึ้น') + NAMES[it.b.unit.kind.name] : unit.damage > 0.62 ? `รถพังแล้ว · ${touch ? 'แตะ “เรียกรถ”' : 'กด R'} เรียกรถคันใหม่ หรือหาคันอื่น` : touch ? 'แตะปุ่ม “ขึ้นรถ” ได้เลย' : 'กด F เพื่อขึ้นรถ'
        if (text !== d.close) tip((d.close = text), 0)
      }
    } else if (d.close) d.close = tip('', 0) || ''
    if (!foot && unit.damage > 0.62 && !d.told) {
      d.told = true
      tip(touch ? 'เครื่องพังแล้ว · แตะ “ซ่อมรถ” หรือลงไปหารถคันใหม่' : 'เครื่องพังแล้ว · กด R ซ่อมรถ หรือ F ลงไปหารถคันใหม่', 6000)
    } else if (unit.damage < 0.3) d.told = false
    if (touch && d.frame % 8 === 0) {
      const call = foot ? (hypot(d.walker.x - c.x, d.walker.z - c.z) > 0.8 || unit.damage > 0.62 ? 'เรียกรถ' : '') : unit.damage > 0.25 ? 'ซ่อมรถ' : ''
      if (call !== d.call) {
        callEl.textContent = d.call = call
        callEl.classList.toggle('show', !!call)
      }
    }
    runAway(frameDt)
    drawLoose(frameDt, t)
    smoulder(unit, frameDt)
    for (const b of loose) smoulder(b.unit, frameDt)
    drift(frameDt)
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
      if (moving && idle && !d.act && !me.knock) d.camYaw += sin(ph - d.camYaw) * min(1, speed / WALK) * 1.15 * frameDt
    } else {
      let aim = h
      if (speed > 0.15 && c.vx * fx + c.vz * fz > 0) aim = lerpAngle(h, atan2(-c.vz, c.vx), 0.5)
      // (not spun round with the car after a crash)
      d.camYaw = lerpAngle(d.camYaw, aim, ease((2.5 + speed * 3) * (1 - 0.75 * c.daze)))
      if (idle && moving) look.yaw *= 1 - ease(2)
    }
    if (idle && moving) look.pitch *= 1 - ease(foot ? 0.7 : 2)
    const lookBack = keys.has('back') ? PI : 0
    const yaw = d.camYaw + look.yaw + lookBack,
      dx = cos(yaw),
      dz = -sin(yaw)
    // how far back and how high: a lorry needs more room than a motorcycle. On foot just over the shoulder
    const size = spec.long / sedans.long,
      [b0, u0] = CAMS[camMode]
    let back0 = foot ? [0.078, 0.104, 0.16][camMode] : b0 * (0.45 + 0.55 * size) * (1 + speed * 0.12),
      up0 = foot ? [0.02, 0.028, 0.05][camMode] : u0 + (spec.high - 1.47) * LEN * 0.8,
      pivotX = px + (foot ? dz * -0.0085 : 0),
      pivotZ = pz + (foot ? dx * 0.0085 : 0),
      pivotY = py + (foot ? 0.043 : 0.0225 + spec.high * LEN * 0.425)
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
      wish = atan2(up0, back0) + look.pitch,
      // looking up, the camera stops at the ground and the view tilts on
      pitch = clamp(wish, -0.12, 1.35),
      tiltUp = clamp(pitch - wish, 0, 0.9),
      flat = cos(pitch),
      high = aloft(who)
    // pulled in (quickly, not in one jump) when a building or the wall of a ramp stands between you and the camera,
    // and kept low while a bridge is overhead, so that you still see your car under it
    let reach = dist,
      roof = Infinity
    for (let k = 1; k <= 10; k++) {
      const r = (dist * k) / 10,
        qx = pivotX - dx * flat * r,
        qz = pivotZ - dz * flat * r,
        qy = pivotY + sin(pitch) * r
      const b = buildingAt(qx, qz),
        over = high ? null : deckAt(qx, qz)
      if (over && over.up > CLEAR) roof = min(roof, ((over.y - 0.045 - pivotY) / r) * dist)
      if ((b && !b.post && qy < b.top + 0.01) || (over && over.up > STEP_UP && over.up <= CLEAR && qy < over.y)) {
        reach = max(foot ? 0.035 : 0.05, (dist * (k - 1)) / 10)
        break
      }
    }
    d.reach = d.reach == null ? reach : d.reach + (reach - d.reach) * ease(reach < d.reach ? 22 : 2.5)
    const cx = pivotX - dx * flat * d.reach,
      cz = pivotZ - dz * flat * d.reach
    const under = high ? (deckUnder(cx, cz, who.g ?? who.y)?.y ?? max(0, meshAt(cx, cz))) : max(0, meshAt(cx, cz)),
      cy = max(pivotY + min(sin(pitch) * d.reach, (roof * d.reach) / dist), under + 0.012)
    d.camY = d.camY == null ? cy : d.camY + (cy - d.camY) * ease(cy < d.camY && roof < Infinity ? 20 : foot ? 18 : 12)
    // a knock swings the camera once and back; a soft, smooth rumble on rough ground
    const tt = now / 1000,
      since = performance.now() / 1000 - swing.t,
      kick = since < 1 ? swing.size * 0.016 * Math.exp(-6 * since) * sin(since * 22) : 0,
      rumble = !foot && !c.road ? min(speed, 1) * 0.0012 : 0
    chase.position.set(cx + swing.x * kick, d.camY - Math.abs(kick) * 0.4 + (sin(tt * 37) + sin(tt * 23.7)) * rumble, cz + swing.z * kick)
    // what stands right in front of the camera (a street sign, a branch) is left out of the picture, but never a wall
    // (nor the ground: it is never nearer than about the camera's height)
    let clear = min(0.09, d.reach * 0.42, max(0.004, (d.camY - under) * 0.78))
    for (let k = -2; k <= 2; k++) {
      const b = buildingAt(cx + (dx * cos(k * 0.7) - dz * sin(k * 0.7)) * clear * 1.9, cz + (dz * cos(k * 0.7) + dx * sin(k * 0.7)) * clear * 1.9)
      if (b && !b.post && b.top > d.camY - clear) clear = 0.004
    }
    chase.near = clear
    v3.set(pivotX + dx * 0.08, pivotY + (foot ? 0.004 : 0.008) + Math.tan(tiltUp) * (d.reach + 0.08), pivotZ + dz * 0.08)
    chase.lookAt(v3)
    // wider on a tall (portrait) screen, and opening up with speed
    const portrait = clamp((1 - innerWidth / innerHeight) * 26, 0, 16)
    d.fov += (58 + portrait + (foot ? part01((speed - WALK) / RUN) * 5 : min(1, speed / 1.1) * 16) - d.fov) * ease(3)
    chase.fov = d.fov
    chase.aspect = innerWidth / innerHeight
    chase.updateProjectionMatrix()
    chase.updateMatrixWorld()
    skyDome.position.copy(chase.position)
    skyDome.material.uniforms.uTime.value = time
    wind.value = time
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
    sound(c.rpm, foot ? 0 : c.load, foot ? 0 : c.slip, speed, d.horn, !foot && !d.act && unit.damage < 0.65)
    // HUD: written only when a value changes, and the numbers at most a dozen times a second (each write makes the
    // page redo part of its layout)
    const kmh = Math.round(speed * MPU * 3.6),
      reversing = c.vx * fx + c.vz * fz < -0.01,
      gear = foot ? (speed > WALK * 1.25 ? 'วิ่ง' : 'เดิน') : reversing ? 'R' : kmh === 0 ? 'N' : String(c.gear + 1),
      rpm = foot ? 0 : Math.round(clamp((c.rpm - 600) / 6600, 0, 1) * 50) / 50,
      rush = Math.round(clamp((speed - 0.5) / 0.6, 0, 1) * 20) / 20
    const shown = d.shown
    if (shown.foot !== foot) hud.classList.toggle('foot', (shown.foot = foot))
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
    if (pacer.level < 4 || d.frame % 2) drawRadar(px, pz, yaw - lookBack, ph, speed, foot ? c : null)
    if (d.frame % 20 === 0) whereAmI(px, pz, high ? who.deck.sp : null)
    if (d.frame % 20 === 10) whatsNext(px, pz, foot ? d.camYaw : h)
    drawSigns()
    if (d.frame % 30 === 0) writePerf()
  }
}
