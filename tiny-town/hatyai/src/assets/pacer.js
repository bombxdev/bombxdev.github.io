// the driver's camera, and how the sky and the haze look (set in drive.js)
const chase = new T.PerspectiveCamera(60, innerWidth / innerHeight, 0.004, 26)
let atmosphere = null
// ---- keeping the drive smooth ----
// A screen shows a new picture on a fixed beat (60 times a second on most). A frame that is not ready in time is
// shown one beat late, and the eye sees a jerk, even when the average number of frames looks fine. So what counts
// here is the share of late frames, not the average: as soon as more than a few per cent are late the picture is
// made lighter (fewer pixels first, then plainer shadows and a shorter view). After a long smooth stretch one step
// better is tried, but never again a step that was too heavy before. A card that cannot keep the beat even with the
// lightest picture draws on every second beat (or third, on a fast screen): fewer pictures, but evenly spaced. Late
// frames that a lighter picture does not cure have some other cause, and then the picture is left alone.
const pacer = (() => {
  const gl = renderer.getContext(),
    info = gl.getExtension('WEBGL_debug_renderer_info'),
    card = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER) || '')
      .replace(/^ANGLE \((.*)\)$/, '$1')
      .replace(/ \(0x[0-9a-f]+\)/gi, '')
      .replace(/ (Direct3D|vs_|ps_|OpenGL).*$/i, ''),
    // the browser draws with the processor: far too slow for this, whatever the settings here
    soft = /swiftshader|llvmpipe|softpipe|software|basic render/i.test(card),
    STEP = 0.86, // each level has 0.86 x the width and height of the one before: a quarter fewer pixels
    KEY = 'tinyTownPerf21'
  const p = {
    card,
    soft,
    beat: 1000 / 60, // time between two pictures on this screen (ms)
    every: 1, // 2: draw on every second beat, 3: on every third...
    level: 0,
    pinned: null,
    bad: new Set(),
    script: 0, // how long our own code took for the last frames (ms)
    gpu: null, // and the graphics card, where the browser tells
    fine: 1, // how far the better models reach
    late: 0, // share of late frames lately
    fps: 60,
  }
  let timer = gl.getExtension('EXT_disjoint_timer_query_webgl2'),
    probe = null, // the beats measured at the start, before anything is drawn
    drawn = -1e9, // when the last picture was drawn
    asked = 0,
    recent = [], // the last frames: 1 = late
    calm = 0, // frames in a row without trouble
    trial = null, // the last step down: from which level, and how many were late there
    deaf = 0, // frames for which a few late ones are put up with, as a lighter picture did not cure them
    retry = true, // may try once to draw more often again
    quick = [], // beats that came sooner than the one measured at the start
    called = 0, // when the browser last called
    skipFirst = 0,
    query = null,
    queries = []
  // what each level looks like: fewer and fewer pixels (down to about 850 x 470), smaller maps for the shadows and the
  // mirrors, fewer of the best models, at last hard shadows and a shorter view. And two levels better than the first, for
  // cards that have time left: as many dots as the screen itself has, or more (then each dot of it is the mean of several).
  // The film (optics.js) is made that large; the canvas keeps to the dots of the screen as long as it can, and what the film
  // lacks is put in between (scale: the film, out: the canvas, both in dots to a CSS pixel)
  const LOWEST = 7,
    HIGHEST = -2,
    phone = matchMedia('(pointer: coarse)').matches,
    area = () => innerWidth * innerHeight,
    best = () => min(1.5, devicePixelRatio, Math.sqrt(4.2e6 / area())),
    finest = () => max(best(), min(2, devicePixelRatio * 1.36, Math.sqrt(6.5e6 / area()))),
    look = (level) => {
      const scale = max(min(best(), Math.sqrt(4e5 / area())), min(finest(), best() * STEP ** level))
      return {
        scale,
        out: min(2, devicePixelRatio, scale * 1.5, Math.sqrt(7e6 / area())),
        far: level > 5 ? 16 : level > 3 ? 21 : 26,
        plain: level > 4 ? 2 : level > 2 ? 1 : 0,
      }
    },
    same = (a, b) => Object.keys(a).every((k) => Math.abs(a[k] - b[k]) < 1e-3)
  let due = false
  p.apply = () => {
    due = false
    const { scale, far, plain, out } = look(p.level)
    renderer.setPixelRatio(p.pinned ?? out)
    lens.scale = p.pinned ? 1 : scale / out
    shades.quality(max(0, p.level))
    mirrors.size(phone || plain ? 128 : 256, plain + 1)
    mirrors.fine = plain > 1 ? 0 : phone || plain ? 0.36 : 0.5
    smoke.most = plain > 1 ? 90 : plain ? 180 : 340
    p.fine = (phone ? 0.8 : 1) * (plain > 1 ? 0.55 : plain ? 0.75 : 1)
    if (chase.far !== far) {
      chase.far = far
      if (drive) atmosphere()
    }
    skipFirst = 4
    recent = []
    calm = 0
  }
  // to another level (on a small window some levels look the same: those are skipped). False: there is none
  function go(level) {
    const way = Math.sign(level - p.level)
    level = clamp(level, HIGHEST, LOWEST)
    while (level > HIGHEST && level < LOWEST && same(look(level), look(p.level))) level += way
    if (same(look(level), look(p.level))) return false
    p.level = level
    keep()
    return true
  }
  function keep() {
    due = true // (a canvas of another size is empty: so only just before the next picture)
    skipFirst = 4
    recent = []
    calm = 0
    try {
      localStorage.setItem(KEY, JSON.stringify({ card, size: [innerWidth, innerHeight, devicePixelRatio], level: p.level, every: p.every }))
    } catch {}
  }
  p.start = () => {
    p.level = 0
    p.every = 1
    p.bad.clear()
    // where it ended up last time on this card and window, or at most about 2.2 million pixels to begin with
    let last = null
    try {
      last = JSON.parse(localStorage.getItem(KEY))
    } catch {}
    if (last?.card === card && String(last.size) === String([innerWidth, innerHeight, devicePixelRatio])) {
      p.level = clamp(last.level | 0, HIGHEST, LOWEST)
      p.every = clamp(last.every | 0, 1, 8)
    } else while (look(p.level).scale ** 2 * area() > 2.2e6 && p.level < 2) p.level++
    p.apply()
    probe = []
    drawn = -1e9
    trial = null
    quick = []
    deaf = 0
    retry = true
    p.at = null
  }
  p.stop = () => {
    probe = null
    chase.far = 26
  }
  // How long the card takes for one picture here, drawn and waited for before the first is shown. If that is too long, it
  // begins with a lighter one right away, and not after a jerky start
  p.weigh = () => {
    if (soft || p.pinned != null || gl.isContextLost()) return
    const dot = new Uint8Array(4)
    let ms = 1e9
    for (let i = 0; i < 3; i++) {
      pack.look(chase, p.level > 3 ? 0.7 : 1) // (after each picture the mirrors make lists of their own)
      const t0 = performance.now()
      lens.shoot()
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, dot)
      ms = min(ms, performance.now() - t0)
    }
    p.weighed = ms
    const over = Math.log(ms / 14) / 0.3
    if (over > 0 && go(p.level + clamp(Math.ceil(over), 1, 5))) p.apply()
  }
  // called on every beat; true: draw nothing on this one. The first dozen beats are only counted, which tells the
  // screen's own rate before our drawing can disturb it
  p.wait = (ms) => {
    if (probe) {
      probe.push(ms)
      if (probe.length < 14) return true
      const gaps = probe.slice(3).map((t, i) => t - probe[i + 2]).filter((g) => g > 2).sort((a, b) => a - b)
      if (gaps.length) p.beat = clamp(gaps[Math.floor(gaps.length * 0.4)], 4, 34)
      probe = null
      skipFirst = 6
      return true
    }
    // most beats come sooner than expected: the screen is faster than it looked at the start (the machine was still
    // busy then)
    const gap = ms - called
    called = ms
    if (gap > 3.5 && gap < p.beat * 0.72) {
      if (quick.push(gap) > 8) {
        p.beat = max(4, quick.sort((a, b) => a - b)[4])
        quick = []
        recent = []
      }
    } else quick.pop()
    if (p.every > 1 && ms - drawn < p.beat * (p.every - 0.5)) return true
    drawn = ms
    if (due) p.apply()
    return false
  }
  // the time a frame is drawn for: the browser's own time stamps wobble a little (some browsers round them to a whole
  // millisecond), the screen's beat does not. So the clock goes on in whole beats and only slowly corrects itself
  p.clock = (ms) => {
    const gap = ms - (p.at ?? ms),
      beatsGone = Math.round(gap / p.beat)
    p.at = beatsGone >= 1 && beatsGone < 12 && Math.abs(gap - beatsGone * p.beat) < p.beat * 0.3 ? p.at + beatsGone * p.beat + (gap - beatsGone * p.beat) * 0.1 : ms
    return p.at
  }
  // after every drawn frame: gap = time since the frame before (ms), script = our own part of it
  p.frame = (gap, script) => {
    p.script += (script - p.script) * 0.05
    p.fps += (1000 / clamp(gap, 1, 1000) - p.fps) * 0.04
    if (skipFirst > 0) return void skipFirst--
    // the window was in the background, or something else took the whole machine: says nothing about the picture
    if (gap > 400) return
    const beat = p.beat * p.every,
      isLate = gap > beat * 1.45
    recent.push(isLate ? 1 : 0)
    p.late += ((isLate ? 1 : 0) - p.late) * 0.02
    p.mean = (p.mean ?? gap) + (gap - (p.mean ?? gap)) * 0.08
    calm = isLate ? max(0, calm - 40) : calm + 1
    if (deaf > 0) deaf--
    if (p.pinned != null) return
    const count = (n) => recent.slice(-n).reduce((a, b) => a + b, 0),
      // the card says it has plenty of time left: then the late frames are not its fault
      idle = p.gpu != null && p.gpu < beat * 0.55,
      // our own code alone fills the time: fewer pixels would not help
      busy = p.script > beat * 0.8
    if (recent.length >= 24 && count(24) >= 7) {
      // clearly too much: as many steps at once as the frames are too long
      if (idle && !busy) return void (recent = [])
      trial = null
      p.bad.add(p.level)
      const over = Math.log(max(1.35, p.mean / beat)) / 0.3
      if (busy || (beat < 15 && p.level > 2) || !go(p.level + clamp(Math.round(over), 1, 4))) slower()
    } else if (recent.length >= 240) {
      const share = count(240)
      if (trial && share > trial.share * 0.6 && share >= 8) {
        // the lighter picture did not help: back to the better one, and leave it for a few minutes
        const from = trial.level
        trial = null
        deaf = 12000
        p.bad.clear()
        go(from)
      } else if (share >= 8 && !deaf && !idle) {
        // a few late ones all the time are what makes a drive feel rough: one step down
        const was = { level: p.level, share }
        p.bad.add(p.level)
        if (beat < 15 && p.level > 2) slower()
        else if (go(p.level + 1)) trial = was
        else slower()
      } else {
        trial = null
        recent.splice(0, 60)
      }
    }
    // long smooth: one step better, if that one has not failed before (and the card says it has time to spare)
    // (finer than the first level only if the card says so, and sooner where it is hardly doing anything)
    const room = p.gpu == null ? 0 : beat / (p.gpu * 1.36)
    if (calm > (room > 2.2 ? 150 : 420) && !p.bad.has(p.level - 1) && (p.level > 0 ? p.gpu == null || room > 1.25 : p.level > HIGHEST && room > 1.6)) go(p.level - 1)
    // and long smooth with fewer pictures: try the full number again, once
    else if (calm > 900 && p.every > 1 && retry && (p.gpu == null || p.gpu < p.beat * (p.every - 1) * 0.7)) {
      retry = false
      p.every--
      p.bad.clear()
      p.level = min(LOWEST, p.level + 2)
      keep()
    }
  }
  // fewer pictures from now on, each with more time, so a better one again. Never fewer than 30 a second
  function slower() {
    if (p.beat * (p.every + 1) > 34) return void (recent = [])
    p.every++
    p.bad.clear()
    trial = null
    p.level = max(0, p.level - 3)
    keep()
  }
  // how long the graphics card works on a frame, where the browser can tell (the answer comes some frames later)
  p.begin = () => {
    if (!timer || queries.length > 2 || asked++ % 4) return
    query = gl.isContextLost() ? null : gl.createQuery()
    if (query) gl.beginQuery(timer.TIME_ELAPSED_EXT, query)
  }
  renderer.domElement.addEventListener('webglcontextrestored', () => {
    timer = gl.getExtension('EXT_disjoint_timer_query_webgl2')
    query = p.gpu = null
    queries = []
  })
  p.end = () => {
    if (query) {
      gl.endQuery(timer.TIME_ELAPSED_EXT)
      queries.push(query)
      query = null
    }
    while (queries.length && gl.getQueryParameter(queries[0], gl.QUERY_RESULT_AVAILABLE)) {
      const q = queries.shift()
      if (!gl.getParameter(timer.GPU_DISJOINT_EXT)) {
        const ms = gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6
        if (ms > 0 && ms < 2000) p.gpu = p.gpu == null ? ms : p.gpu + (ms - p.gpu) * 0.08
      }
      gl.deleteQuery(q)
    }
  }
  return p
})()
