// ---- what the engines sound like ----
// Nothing is recorded: an engine is worked out the way it makes its noise. Every cylinder blows a puff of gas into the
// exhaust once in two turns of the crank, no two puffs quite the same; that is written down once as a loop of a second
// or two and played as fast as the engine turns. The exhaust pipe, the silencer and the body then colour it, and they
// stay as they are at any speed, which is why a real engine growls when it is slow and sings when it is fast.
// cyl: how many cylinders. idle, top: revs per minute, standing and at the most. width: how long a puff lasts (of the time
// to the next one). rough: how uneven the cylinders are. pipe: [the length of the exhaust, how much comes back from its end].
// body: what rings along: [tone in Hz, dB, Q]. bass: what is taken off the rumble, in dB. dark: how high the tones go, idling and flat out. knock: the hard clatter
// of a diesel [how loud, tone in Hz]. breath: the air it draws in when you put your foot down [how loud, tone in Hz].
// rattle: loose metal (a cart, an old loading bed). loud: evens the kinds out against each other
const ENGINES = {
  // a soft straight six: even, round and deep
  sedan: { cyl: 6, idle: 720, top: 5900, width: 0.42, rough: 0.17, pipe: [3.4, 0.26], body: [[125, 3, 0.9], [260, 4, 1], [540, 2, 1], [1500, -4, 0.8]], dark: [1100, 3900], bass: -7, knock: [0.05, 2300], breath: [0.2, 480], loud: 0.38 },
  // the one-ton pickup: a four-cylinder turbo diesel
  pickup: { cyl: 4, idle: 760, top: 3900, width: 0.24, rough: 0.1, pipe: [3, 0.3], body: [[105, 4, 1], [215, 4, 1.2], [430, 3, 1.2], [1200, -2, 0.8]], dark: [1100, 3000], bass: -7, knock: [0.17, 1900], breath: [0.12, 560], loud: 0.5 },
  // the same with a silencer that does its work
  van: { cyl: 4, idle: 700, top: 3700, width: 0.32, rough: 0.08, pipe: [4, 0.28], body: [[92, 4, 1], [185, 4, 1.2], [350, 2, 1.2], [1000, -4, 0.8]], dark: [850, 2400], bass: -6, knock: [0.1, 1650], breath: [0.11, 440], loud: 0.6 },
  // an old diesel that has carried people all its life
  songthaew: { cyl: 4, idle: 680, top: 3500, width: 0.2, rough: 0.2, pipe: [2.6, 0.34], body: [[112, 4, 1.1], [240, 4, 1.4], [560, 3.5, 1.4], [1400, -1, 0.8]], dark: [1250, 3300], bass: -8, knock: [0.25, 2100], breath: [0.1, 640], rattle: 0.03, loud: 0.56 },
  // a big six-cylinder diesel, felt more than heard
  truck: { cyl: 6, idle: 520, top: 2300, width: 0.3, rough: 0.1, pipe: [5.5, 0.34], body: [[72, 5, 0.9], [150, 5, 1.1], [300, 3, 1.2], [900, -3, 0.8]], dark: [800, 2300], bass: -4, knock: [0.2, 1350], breath: [0.16, 380], rattle: 0.02, loud: 0.56 },
  // the little three-cylinder of a tuk-tuk behind a small hollow silencer
  tuktuk: { cyl: 3, idle: 900, top: 6200, width: 0.2, rough: 0.16, pipe: [1.5, 0.4], body: [[170, 4, 1.3], [370, 6, 1.8], [820, 4, 1.6], [2200, -3, 0.8]], dark: [1500, 4500], bass: -9, knock: [0.07, 2600], breath: [0.07, 900], rattle: 0.02, loud: 0.4 },
  // one cylinder of 110 cc: putters when it stands, hums when it goes
  bike: { cyl: 1, idle: 1350, top: 7800, width: 0.09, rough: 0.12, pipe: [0.95, 0.32], body: [[140, 4, 1.1], [310, 6, 1.5], [720, 4, 1.4], [2400, -4, 0.8]], dark: [1700, 4800], bass: -8, knock: [0.05, 3000], breath: [0.05, 1000], loud: 0.56 },
  // the same, older, with a cart full of loose things at its side
  saleng: { cyl: 1, idle: 1250, top: 6600, width: 0.11, rough: 0.2, pipe: [1.15, 0.36], body: [[120, 4, 1.1], [255, 6, 1.6], [600, 4, 1.5], [2100, -3, 0.8]], dark: [1500, 4000], bass: -7, knock: [0.08, 2500], breath: [0.05, 850], rattle: 0.05, loud: 0.64 },
}
// the loops of a kind: [the puffs, the noise that goes with each of them], at `ref` revs per minute
const engineLoops = new Map()
function engineLoop(ctx, name) {
  if (engineLoops.has(name)) return engineLoops.get(name)
  let seed = 4057 + Object.keys(ENGINES).indexOf(name) * 911
  // (the same engine every time)
  const some = () => ((seed = (seed * 48271) % 2147483647) / 2147483647) * 2 - 1,
    { cyl, idle, top, width, rough } = ENGINES[name],
    RATE = 22050,
    ref = Math.sqrt(idle * top),
    turn = 120 / ref, // two turns of the crank, in seconds: every cylinder fires once
    turns = Math.ceil(1.9 / turn),
    n = Math.round(turns * turn * RATE),
    puffs = new Float32Array(n),
    grit = new Float32Array(n),
    // each cylinder has its own strength, and its own place in the row
    own = Array.from({ length: cyl }, () => [1 + some() * rough * 1.4, some() * rough * 0.12]),
    gap = (turn * RATE) / cyl,
    long = Math.ceil(gap * width),
    wild = cyl === 1 ? 0.12 : 0.07 + rough * 0.25
  let sum = 0
  for (let k = 0; k < turns * cyl; k++) {
    const [strong, late] = own[k % cyl],
      a = strong * (1 + some() * wild),
      from = (k + late + some() * (0.008 + rough * 0.05)) * gap
    // the valve opens: up fast, down slowly, and a little suction after it
    const i0 = Math.ceil(from)
    for (let i = 0; i < long * 1.9; i++) {
      const x = (i + i0 - from) / long,
        at = (((i0 + i) % n) + n) % n
      const p = x < 1 ? 3.6 * x ** 0.5 * (1 - x) ** 2.4 : -0.32 * sin((PI * (x - 1)) / 0.9)
      puffs[at] += a * p
      // the hiss and the knock: hardest right at the start
      const e = Math.exp(-x * 7) * min(1, x * 30)
      grit[at] += a * e * some()
    }
  }
  for (let i = 0; i < n; i++) sum += puffs[i]
  let most = 0
  for (let i = 0; i < n; i++) most = max(most, Math.abs((puffs[i] -= sum / n)))
  for (let i = 0; i < n; i++) puffs[i] /= most
  const buffer = (data) => {
      const b = ctx.createBuffer(1, n, RATE)
      b.getChannelData(0).set(data)
      return b
    },
    made = { ref, puffs: buffer(puffs), grit: buffer(grit) }
  engineLoops.set(name, made)
  return made
}
// an engine that runs: set(how fast 0..1, how hard it pulls 0..1, how loud, the time, how much its load is shaken 0..1, how
// much higher or lower it sounds because it comes or goes) as often as you like
function engineVoice(ctx, out, name) {
  const E = ENGINES[name] || ENGINES.sedan,
    loop = engineLoop(ctx, ENGINES[name] ? name : 'sedan'),
    t0 = ctx.currentTime,
    play = (b) => {
      const s = ctx.createBufferSource()
      s.buffer = b
      s.loop = true
      return s
    },
    gain = (v) => {
      const g = ctx.createGain()
      g.gain.value = v
      return g
    },
    filter = (type, f, q = 0.7, dB = 0) => {
      const b = ctx.createBiquadFilter()
      b.type = type
      b.frequency.value = f
      b.Q.value = q
      b.gain.value = dB
      return b
    },
    chain = (...nodes) => {
      for (let i = 1; i < nodes.length; i++) nodes[i - 1].connect(nodes[i])
      return nodes.at(-1)
    },
    puffs = play(loop.puffs),
    grit = play(loop.grit),
    end = gain(0),
    // the exhaust: what comes back from its far end, upside down and softer
    into = gain(1),
    pipe = ctx.createDelay(0.1),
    back = gain(-E.pipe[1])
  pipe.delayTime.value = (2 * E.pipe[0]) / 480
  chain(puffs, into)
  chain(into, pipe, filter('lowpass', 520), back, into)
  // the silencer takes the edge off, twice
  const soft1 = filter('lowpass', E.dark[0], 0.6),
    soft2 = filter('lowpass', E.dark[0] * 2.4, 0.6)
  chain(into, filter('lowshelf', 120, 0.7, E.bass), ...E.body.map(([f, dB, q]) => filter('peaking', f, q, dB)), soft1, soft2, gain(E.loud), end)
  const knock = gain(0),
    breath = gain(0)
  chain(grit, filter('bandpass', E.knock[1], 0.9), knock, end)
  chain(grit, filter('bandpass', E.breath[1], 0.8), breath, end)
  // no rumble below what a loudspeaker can do: it would only make it buzz
  chain(end, filter('highpass', 45, 0.7), out)
  puffs.start(t0)
  grit.start(t0)
  let rattle = null
  if (E.rattle) chain(grit, filter('bandpass', 3400, 2.2), (rattle = gain(0)), end)
  const ease = (p, v, t, s) => p.setTargetAtTime(v, t, s)
  return {
    name,
    set(fast, pull, loud, t = ctx.currentTime, shake = 0, shift = 1) {
      const rpm = mix(E.idle, E.top, fast),
        rate = (rpm / loop.ref) * shift
      ease(puffs.playbackRate, rate, t, 0.035)
      ease(grit.playbackRate, rate, t, 0.035)
      // foot down: brighter and fuller; let go: it hums along
      const open = mix(E.dark[0], E.dark[1], clamp(fast * 0.55 + pull * 0.3 * (0.35 + fast), 0, 1))
      ease(soft1.frequency, open, t, 0.06)
      ease(soft2.frequency, open * 2.4, t, 0.06)
      ease(knock.gain, E.knock[0] * (0.55 + 0.45 * pull) * (1.25 - 0.55 * fast), t, 0.05)
      ease(breath.gain, E.breath[0] * pull * (0.25 + 0.75 * fast), t, 0.07)
      if (rattle) ease(rattle.gain, E.rattle * clamp(shake * 2.2, 0.25, 1), t, 0.1)
      // (a slow engine moves less air, so left to itself it would be hardly heard)
      ease(end.gain, loud * (0.3 + 0.1 * fast + 0.5 * pull) * (0.55 + 0.9 * (1 - fast) ** 3), t, 0.07)
    },
    stop(t = ctx.currentTime) {
      ease(end.gain, 0, t, 0.05)
      puffs.stop(t + 0.4)
      grit.stop(t + 0.4)
      puffs.onended = () => end.disconnect()
    },
  }
}
// ---- horns ----
// tones: [Hz, how loud], all at once. ring: where the thing itself rings, [Hz, dB]. cut: what comes out of its opening.
// rise, fall: how long it takes to speak and to fall silent. bend: what its pitch comes from and goes to.
// long: what one squeeze gives, however long you hold it. hiss: the air that goes with it
const HORNS = {
  // two discs behind the grille, a small third apart
  sedan: { tones: [[415, 1], [494, 0.9]], ring: [1150, 7], cut: 2700, rise: 0.012, fall: 0.03, loud: 0.1 },
  // the same, bigger and lower
  pickup: { tones: [[349, 1], [440, 0.9]], ring: [950, 6], cut: 2300, rise: 0.014, fall: 0.03, loud: 0.12 },
  van: { tones: [[330, 1], [392, 0.9]], ring: [880, 6], cut: 2000, rise: 0.014, fall: 0.035, loud: 0.13 },
  // three trumpets on the roof: everybody along the street should know that it is coming
  songthaew: { tones: [[311, 1], [392, 0.9], [466, 0.8]], ring: [1050, 5], cut: 2500, rise: 0.025, fall: 0.05, loud: 0.09 },
  // compressed air: deep and broad, it takes a moment to come and to go
  truck: { tones: [[147, 1], [185, 0.9], [220, 0.8]], ring: [560, 6], cut: 1700, rise: 0.07, fall: 0.13, bend: [0.93, 1], hiss: 0.05, loud: 0.13 },
  // small, round and cheeky
  tuktuk: { tones: [[587, 1], [592, 0.7]], ring: [1500, 8], cut: 3000, rise: 0.008, fall: 0.025, loud: 0.075 },
  // thin and high
  bike: { tones: [[466, 0.8], [932, 0.5]], ring: [2100, 9], cut: 3600, rise: 0.006, fall: 0.02, loud: 0.09 },
  // a rubber ball with a reed in it
  saleng: { tones: [[277, 1]], ring: [1150, 11], cut: 2400, rise: 0.012, fall: 0.05, bend: [1.16, 0.88], long: 0.3, loud: 0.11 },
}
// a horn that sounds from now until stop(); shift: one is never quite like the next
function hornVoice(ctx, out, name, loud = 1, shift = 1) {
  const H = HORNS[name] || HORNS.sedan,
    t = ctx.currentTime + 0.005,
    end = ctx.createGain(),
    ring = ctx.createBiquadFilter(),
    cut = ctx.createBiquadFilter(),
    thin = ctx.createBiquadFilter(),
    going = []
  Object.assign(ring, { type: 'peaking' })
  ring.frequency.value = H.ring[0]
  ring.Q.value = 1.1
  ring.gain.value = H.ring[1]
  cut.type = 'lowpass'
  cut.frequency.value = H.cut
  thin.type = 'highpass'
  thin.frequency.value = H.tones[0][0] * 0.7
  ring.connect(cut)
  cut.connect(thin)
  thin.connect(end)
  end.connect(out)
  end.gain.setValueAtTime(0, t)
  end.gain.setTargetAtTime(H.loud * loud, t, H.rise)
  for (const [f, much] of H.tones) {
    const o = ctx.createOscillator(),
      g = ctx.createGain()
    o.type = 'sawtooth'
    o.frequency.setValueAtTime(f * shift * (H.bend?.[0] || 1), t)
    if (H.bend) o.frequency.setTargetAtTime(f * shift * H.bend[1], t, (H.long || 0.25) * 0.4)
    g.gain.value = much
    o.connect(g)
    g.connect(ring)
    o.start(t)
    going.push(o)
  }
  if (H.hiss) {
    const n = ctx.createBufferSource(),
      g = ctx.createGain()
    n.buffer = engineLoop(ctx, 'truck').grit
    n.loop = true
    n.playbackRate.value = 1.7
    g.gain.value = H.hiss * 6
    n.connect(g)
    g.connect(ring)
    n.start(t)
    going.push(n)
  }
  let done = false
  const stop = (at = ctx.currentTime) => {
    if (done) return
    done = true
    // (however short the tap: it is heard)
    at = max(at, t + 0.09)
    end.gain.cancelScheduledValues(at)
    end.gain.setTargetAtTime(0, at, H.fall)
    for (const o of going) o.stop(at + H.fall * 7)
    going[0].onended = () => end.disconnect()
  }
  if (H.long) stop(t + H.long)
  return { stop }
}
