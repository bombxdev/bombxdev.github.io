// ---- what the engines sound like ----
// Nothing is recorded: an engine is worked out the way it makes its noise. Every cylinder blows a puff of gas into the
// exhaust once in two turns of the crank, no two puffs quite the same. Behind a good silencer such a puff is round, not
// sharp, and the faster they follow each other the more they melt into one tone. So there are two loops of a second or
// two, played as fast as the engine turns: the single puffs, which you hear when it stands, and the hum they become.
// The silencer and the body then colour it, and they stay as they are at any speed.
// It is meant to be good company: deep and soft, louder only while it really pushes, and never sharp, because you hear it
// all the time. (Nothing here is above some 1200 Hz, and an engine turns at 3500 at the most.)
// cyl: how many cylinders. hum: into how many puffs per two turns they melt. idle, top: revs per minute, standing and at
// the most. width: how long a puff lasts (of the time to the next one). rough: how uneven the cylinders are. deep: how much
// stronger every second puff of the hum is, which puts a note an octave lower under it.
// body: what rings along, softly: [tone in Hz, dB, Q]. dark: how high the tones go, rolling along and pushing.
// breath: the air it draws in when it pushes [how loud, tone in Hz]. rattle: loose metal (a cart, an old loading bed).
// loud: evens the kinds out against each other
const ENGINES = {
  // a soft straight six: even, round and deep
  sedan: { cyl: 6, hum: 6, idle: 640, top: 3400, width: 0.46, rough: 0.16, deep: 0.24, body: [[95, 2, 0.8], [230, 2, 0.8]], dark: [380, 820], breath: [0.12, 400], loud: 0.155 },
  // the one-ton pickup: a four-cylinder turbo diesel, well wrapped up
  pickup: { cyl: 4, hum: 4, idle: 720, top: 3000, width: 0.38, rough: 0.16, deep: 0.2, body: [[90, 2, 0.8], [210, 2, 0.8]], dark: [380, 780], breath: [0.12, 420], loud: 0.2 },
  // the same with a silencer that does its work
  van: { cyl: 4, hum: 4, idle: 680, top: 2800, width: 0.44, rough: 0.14, deep: 0.18, body: [[85, 2, 0.8], [190, 2, 0.8]], dark: [340, 680], breath: [0.08, 400], loud: 0.2 },
  // an old diesel that has carried people all its life
  songthaew: { cyl: 4, hum: 4, idle: 660, top: 2800, width: 0.34, rough: 0.26, deep: 0.26, body: [[100, 2, 0.8], [240, 2.5, 0.9]], dark: [420, 860], breath: [0.1, 460], rattle: 0.004, loud: 0.215 },
  // a big six-cylinder diesel, felt more than heard
  truck: { cyl: 6, hum: 6, idle: 500, top: 2000, width: 0.4, rough: 0.16, deep: 0.2, body: [[80, 2, 0.8], [180, 3, 0.8]], dark: [340, 680], breath: [0.1, 340], loud: 0.21 },
  // the little three-cylinder of a tuk-tuk: it says its own name when it stands
  tuktuk: { cyl: 3, hum: 6, idle: 840, top: 3800, width: 0.3, rough: 0.2, deep: 0.2, body: [[150, 2, 0.8], [310, 2.5, 0.9]], dark: [480, 980], breath: [0.09, 520], rattle: 0.003, loud: 0.14 },
  // a motorcycle: putters when it stands, sings softly when it goes
  bike: { cyl: 1, hum: 4, idle: 1150, top: 6200, width: 0.16, rough: 0.16, deep: 0.18, body: [[140, 2, 0.8], [290, 2.5, 0.9]], dark: [480, 1050], breath: [0.09, 560], loud: 0.14 },
  // the same, older and slower, with a cart at its side
  saleng: { cyl: 1, hum: 4, idle: 1050, top: 5000, width: 0.18, rough: 0.24, deep: 0.22, body: [[130, 2, 0.8], [260, 2.5, 0.9]], dark: [460, 940], breath: [0.09, 520], rattle: 0.006, loud: 0.15 },
  // the engine of an old car on the stern of a boat, with a short pipe and hardly a silencer: it chugs
  longtail: { cyl: 4, hum: 4, idle: 780, top: 3500, width: 0.3, rough: 0.24, deep: 0.26, body: [[120, 2, 0.8], [260, 2.5, 0.9]], dark: [440, 900], breath: [0.09, 480], loud: 0.19 },
}
// the loops of a kind: [the puffs, the hum, the air that goes with them], at `ref` revs per minute
const engineLoops = new Map()
function engineLoop(ctx, name) {
  if (engineLoops.has(name)) return engineLoops.get(name)
  let seed = 4057 + Object.keys(ENGINES).indexOf(name) * 911
  // (the same engine every time)
  const some = () => ((seed = (seed * 48271) % 2147483647) / 2147483647) * 2 - 1,
    { cyl, hum, idle, top, width, rough, deep } = ENGINES[name],
    RATE = 11025, // (nothing in it is higher than 2000 Hz)
    ref = Math.sqrt(idle * top),
    turn = 120 / ref, // two turns of the crank, in seconds: every cylinder fires once
    turns = Math.ceil(2.6 / turn),
    n = Math.round(turns * turn * RATE),
    // something that wanders slowly between -1 and 1 and comes back to where it was
    wander = () => {
      const w = [1, 2, 3, 5].map((k) => [k * 2 * PI, some() * PI, 1 / k ** 0.4])
      return (at) => w.reduce((v, [k, f, a]) => v + a * sin(k * at + f), 0) * 0.45
    }
  // a row of round puffs: many in two turns, each long (of the way to the next one), uneven: how much they differ,
  // second: how much stronger every second one is
  const row = (many, long, uneven, second = 0) => {
    const out = new Float32Array(n),
      gap = (turn * RATE) / many,
      len = gap * long,
      own = Array.from({ length: many }, (_, k) => [1 + (k % 2 ? second : -second) + some() * uneven, some() * uneven * 0.1]),
      swell = wander(),
      sway = wander()
    let sum = 0,
      power = 0
    for (let k = 0; k < turns * many; k++) {
      const [strong, late] = own[k % many],
        at = k / (turns * many),
        // (no two bangs are quite the same: without that it would be an organ, not an engine)
        a = strong * (1 + 0.06 * swell(at) + some() * 0.15),
        from = (k + late + 0.03 * sway(at) + some() * 0.022) * gap,
        i0 = Math.ceil(from)
      for (let i = 0; i < len; i++) {
        const x = (i + i0 - from) / len,
          y = 1 - x
        out[(((i0 + i) % n) + n) % n] += a * x * x * y * y * y
      }
    }
    for (const v of out) sum += v
    for (let i = 0; i < n; i++) power += (out[i] -= sum / n) ** 2
    const even = 0.25 / Math.sqrt(power / n)
    for (let i = 0; i < n; i++) out[i] *= even
    return out
  }
  const buffer = (data) => {
      const b = ctx.createBuffer(1, n, RATE)
      b.getChannelData(0).set(data)
      return b
    },
    puffs = row(cyl, width, rough),
    air = new Float32Array(n)
  for (let i = 0; i < n; i++) air[i] = some() * (0.6 + clamp(puffs[i], -0.4, 0.6))
  const made = { ref, puffs: buffer(puffs), hum: buffer(row(hum, 0.66, rough * 0.6, deep)), air: buffer(air) }
  engineLoops.set(name, made)
  return made
}
// an engine that runs: set(how fast 0..1, how hard it pushes 0..1, how loud, the time, how much its load is shaken 0..1, how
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
    parts = [play(loop.puffs), play(loop.hum), play(loop.air)],
    [puffs, hum, air] = parts,
    single = gain(1),
    melted = gain(0),
    into = gain(1),
    end = gain(0),
    // the silencer: takes the edge off, twice
    soft1 = filter('lowpass', E.dark[0], 0.55),
    soft2 = filter('lowpass', E.dark[0] * 1.5, 0.55)
  chain(puffs, single, into)
  chain(hum, melted, into)
  chain(into, ...E.body.map(([f, dB, q]) => filter('peaking', f, q, dB)), soft1, soft2, gain(E.loud), end)
  const breath = gain(0)
  chain(air, filter('bandpass', E.breath[1], 0.6), filter('lowpass', E.breath[1] * 1.4, 0.5), breath, end)
  // no rumble below what a loudspeaker can do: it would only make it buzz
  chain(end, filter('highpass', 42, 0.7), out)
  let rattle = null
  if (E.rattle) chain(air, filter('bandpass', 1900, 1.6), (rattle = gain(0)), end)
  for (const s of parts) s.start(t0)
  const ease = (p, v, t, s) => p.setTargetAtTime(v, t, s)
  return {
    name,
    set(fast, pull, loud, t = ctx.currentTime, shake = 0, shift = 1) {
      const rate = (mix(E.idle, E.top, fast) / loop.ref) * shift,
        // how far the puffs have melted into a tone
        one = clamp((fast - 0.06) / 0.34, 0, 1)
      for (const s of parts) ease(s.playbackRate, rate, t, 0.05)
      ease(single.gain, 1 - 0.62 * one, t, 0.08)
      ease(melted.gain, one, t, 0.08)
      // pushing: a little brighter and fuller; rolling along: it only hums
      const open = mix(E.dark[0], E.dark[1], clamp(fast * 0.4 + pull * 0.6, 0, 1))
      ease(soft1.frequency, open, t, 0.12)
      ease(soft2.frequency, open * 1.5, t, 0.12)
      ease(breath.gain, E.breath[0] * (0.3 + 0.7 * pull) * (0.3 + 0.7 * fast), t, 0.15)
      if (rattle) ease(rattle.gain, E.rattle * clamp(shake * 2.2, 0.2, 1), t, 0.1)
      // (standing it moves little air: left to itself it would be hardly heard)
      ease(end.gain, loud * (0.52 + 0.48 * pull) * (1 + 0.9 * (1 - one)), t, 0.14)
    },
    stop(t = ctx.currentTime) {
      ease(end.gain, 0, t, 0.05)
      for (const s of parts) s.stop(t + 0.4)
      puffs.onended = () => end.disconnect()
    },
  }
}
// your own: what you hear is not the pedal but how hard the engine really pushes. It swells when you set off, and while you
// roll along with your foot down it settles to a hum
function ownEngine(ctx, out, name) {
  // it runs in the street, not inside your head: a little of it comes back from the left and from the right
  const near = ctx.createGain(),
    walls = ctx.createChannelMerger(2)
  near.connect(out)
  for (const [k, late] of [0.013, 0.019].entries()) {
    const way = ctx.createDelay(0.05),
      dull = ctx.createBiquadFilter(),
      less = ctx.createGain()
    way.delayTime.value = late
    dull.type = 'lowpass'
    dull.frequency.value = 600
    less.gain.value = 0.34
    near.connect(way)
    way.connect(dull)
    dull.connect(less)
    less.connect(walls, 0, k)
  }
  walls.connect(out)
  const voice = engineVoice(ctx, near, name)
  let push = 0,
    used = 0
  voice.drive = (c, dt, loud, t = ctx.currentTime) => {
    const want = (c.shift > 0 ? 0.45 : 1) * c.load * clamp(0.2 + Math.abs(c.accel) / 0.22, 0, 1)
    push += (want - push) * min(1, dt * (want > push ? 5 : 3.2))
    used += ((c.load > 0.5 ? 1 : 0) - used) * min(1, dt * (c.load > 0.5 ? 0.28 : 0.7))
    voice.set(clamp((c.rpm - 850) / 6150, 0, 1), push * (1 - 0.4 * used), loud * (1 - 0.32 * used), t, c.speed * (c.road ? 1 : 2))
  }
  return voice
}
// the tyres on the road and the air that rushes by: soft, and the faster you go the more it covers the engine
function roadNoise(ctx, out, noise) {
  const band = (f) => {
      const s = ctx.createBufferSource(),
        g = ctx.createGain(),
        cut = [0, 1].map(() => {
          const b = ctx.createBiquadFilter()
          b.type = 'lowpass'
          b.frequency.value = f
          b.Q.value = 0.5
          return b
        })
      s.buffer = noise
      s.loop = true
      g.gain.value = 0
      s.connect(cut[0])
      cut[0].connect(cut[1])
      cut[1].connect(g)
      g.connect(out)
      s.start(0, Math.random() * noise.duration)
      return [g.gain, cut.map((b) => b.frequency)]
    },
    [tyres] = band(170),
    [air, cuts] = band(420)
  return (speed, road, t = ctx.currentTime) => {
    const v = clamp(speed, 0, 1.3)
    tyres.setTargetAtTime(min(0.3, v * (road ? 0.16 : 0.5)), t, 0.2)
    air.setTargetAtTime(min(0.12, v * v * 0.075), t, 0.3)
    for (const f of cuts) f.setTargetAtTime(330 + 260 * v, t, 0.3)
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
  // a small air horn, as every ferry has one
  longtail: { tones: [[370, 1], [373, 0.8]], ring: [900, 6], cut: 2100, rise: 0.04, fall: 0.08, bend: [0.95, 1], hiss: 0.03, loud: 0.11 },
  // no horn: a shout would do; a small bell
  sampan: { tones: [[1320, 0.6], [1984, 0.3]], ring: [2600, 5], cut: 5200, rise: 0.003, fall: 0.12, long: 0.12, loud: 0.05 },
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
    n.buffer = engineLoop(ctx, 'truck').air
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
