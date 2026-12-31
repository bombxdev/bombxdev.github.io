// ---- street-name signs at the junctions, name boards on the houses, and the lettering on both ----
// The signs are the city's own kind: a blue panel in a dark steel frame on one round pole at the corner of the
// pavement, the name in Thai (with Thai numerals) over the name in capitals, each panel lying along its own street.
// Poles, frames and panels are packed with the rest of the town (pack.js). The lettering is drawn on the panels near
// you only: every name once, into a slot of one texture, and never more than one new name in a frame
const thaiNumerals = (s) => s.replace(/\d/g, (d) => '๐๑๒๓๔๕๖๗๘๙'[d])
// ---- junctions: where streets with different names meet: { x, z, names, wide } ----
let crossings = null
const crossingsOf = new Map() // the same, by street name
function findCrossings() {
  if (crossings) return crossings
  crossings = []
  const names = town.roadNames
  if (!REAL || !names) return crossings
  const seen = new Set(),
    grid = new Map(),
    hits = []
  for (const list of cellsR.values())
    for (let i = 0; i < list.length; i++)
      for (let j = i + 1; j < list.length; j++) {
        const p = list[i],
          q = list[j],
          a = names[p.ri],
          b = names[q.ri]
        if (!a || !b || a === b) continue
        const den = p.s * q.c - p.c * q.s
        if (Math.abs(den) < 0.2) continue
        const dx = q.x - p.x,
          dz = q.z - p.z,
          t = -(dx * q.s + dz * q.c) / den,
          u = -(dx * p.s + dz * p.c) / den
        if (t < -0.07 || t > p.l + 0.07 || u < -0.07 || u > q.l + 0.07) continue
        // not a street that passes over the other on a bridge
        const up = lift[p.ri](p.start + clamp(t, 0, p.l))
        if (up > 0.04 || lift[q.ri](q.start + clamp(u, 0, q.l)) > 0.04) continue
        const x = p.x + p.c * t,
          z = p.z - p.s * t,
          key = [min(p.ri, q.ri), max(p.ri, q.ri), Math.round(x * 5), Math.round(z * 5)].join()
        if (seen.has(key)) continue
        seen.add(key)
        hits.push({ x, z, a, b, big: (busy(p.ri) ? 1 : 0) + (busy(q.ri) ? 1 : 0) })
      }
  hits.sort((p, q) => q.big - p.big || p.x - q.x || p.z - q.z)
  for (const h of hits) {
    const ci = Math.floor(h.x),
      cj = Math.floor(h.z)
    let c = null
    for (let i = ci - 1; i <= ci + 1 && !c; i++)
      for (let j = cj - 1; j <= cj + 1 && !c; j++)
        c = (grid.get(cellKey(i, j)) || []).find((k) => {
          const d = hypot(k.x - h.x, k.z - h.z)
          // (the two carriageways of a wide street make two points of one junction)
          return d < 0.3 || (d < 0.75 && k.names.has(h.a) && k.names.has(h.b))
        })
    if (!c) {
      c = { x: h.x, z: h.z, n: 0, names: new Set(), big: h.big }
      const key = cellKey(ci, cj)
      if (!grid.has(key)) grid.set(key, [])
      grid.get(key).push(c)
      crossings.push(c)
    }
    c.n++
    c.x += (h.x - c.x) / c.n
    c.z += (h.z - c.z) / c.n
    c.names.add(h.a).add(h.b)
    c.big = max(c.big, h.big)
  }
  for (const c of crossings)
    for (const n of c.names) {
      if (!crossingsOf.has(n)) crossingsOf.set(n, [])
      crossingsOf.get(n).push(c)
    }
  return crossings
}
// the next junction ahead on the street you are on: { names (of the other streets), away }
function crossingAhead(x, z, h, street) {
  let best = null,
    away = 9
  for (const c of crossingsOf.get(street) || []) {
    const dx = c.x - x,
      dz = c.z - z
    if (Math.abs(dx) > away || Math.abs(dz) > away) continue
    const d = hypot(dx, dz)
    if (d > away || d < 0.2 || dx * cos(h) - dz * sin(h) < d * 0.75) continue
    away = d
    best = c
  }
  return best && { names: [...best.names].filter((n) => n !== street), away }
}

// ---- lettering: one grey texture of 64 slots; the least recently used one goes to the next new name ----
const TEXT = { w: 384, h: 128, cols: 4, rows: 16, levels: 6 }
const SIGN_FONT = '"Sarabun","TH Sarabun New","Leelawadee UI","Leelawadee","Thonburi","Noto Sans Thai Looped","Noto Sans Thai",Tahoma,sans-serif'
const lettering = {
  texture: null,
  slots: new Map(), // key -> { i, used }
  free: [],
  start() {
    const { w, h, cols, rows, levels } = TEXT,
      t = new T.DataTexture(new Uint8Array(w * cols * h * rows), w * cols, h * rows, T.RedFormat)
    t.magFilter = T.LinearFilter
    t.minFilter = T.LinearMipmapLinearFilter
    t.anisotropy = min(4, renderer.capabilities.getMaxAnisotropy())
    t.generateMipmaps = true
    t.needsUpdate = true
    renderer.initTexture(t)
    t.generateMipmaps = false
    this.texture = t
    signMat.uniforms.uText.value = t
    this.slots.clear()
    this.free = [...Array(cols * rows).keys()].reverse()
    if (this.pen) return
    const canvas = document.createElement('canvas')
    canvas.width = w
    canvas.height = h
    this.pen = canvas.getContext('2d', { willReadFrequently: true })
    // the name in every size it is seen at, halved by hand (a new name must not redo the whole texture)
    this.sizes = [...Array(levels).keys()].map((k) => new T.DataTexture(new Uint8Array((w >> k) * (h >> k)), w >> k, h >> k, T.RedFormat))
    this.at = new T.Vector2()
  },
  // where a name is, if it is there
  find(key, now) {
    const s = this.slots.get(key)
    if (s) s.used = now
    return s
  },
  write(key, lines, now) {
    let i = this.free.pop()
    if (i === undefined) {
      let old = null
      for (const [k, s] of this.slots) if (!old || s.used < old[1].used) old = [k, s]
      if (old[1].used >= now) return null // (all in use)
      this.slots.delete(old[0])
      i = old[1].i
    }
    const { w, h, cols, levels } = TEXT,
      g = this.pen
    g.fillStyle = '#000'
    g.fillRect(0, 0, w, h)
    g.fillStyle = '#fff'
    g.textAlign = 'center'
    g.textBaseline = 'alphabetic'
    for (const { text, size, y, weight = 700, room = w - 26 } of lines) {
      g.font = `${weight} ${size}px ${SIGN_FONT}`
      const k = min(1, room / max(1, g.measureText(text).width))
      g.setTransform(k, 0, 0, 1, w / 2, y)
      g.fillText(text, 0, 0)
      g.setTransform(1, 0, 0, 1, 0, 0)
    }
    const px = g.getImageData(0, 0, w, h).data,
      top = this.sizes[0].image.data
    for (let q = 0; q < top.length; q++) top[q] = px[q * 4]
    const x = (i % cols) * w,
      y = Math.floor(i / cols) * h
    for (let k = 0; k < levels; k++) {
      const { data, width, height } = this.sizes[k].image
      if (k) {
        const up = this.sizes[k - 1].image.data,
          uw = width * 2
        for (let b = 0, o = 0; b < height; b++) for (let a = 0; a < width; a++, o++) {
          const q = b * 2 * uw + a * 2
          data[o] = (up[q] + up[q + 1] + up[q + uw] + up[q + uw + 1] + 2) >> 2
        }
      }
      renderer.copyTextureToTexture(this.at.set(x >> k, y >> k), this.sizes[k], this.texture, k)
    }
    const s = { i, used: now }
    this.slots.set(key, s)
    return s
  },
}
// the lines of a sign or a board, by its proportions 3 : 1
const signLines = (name, english) => {
  // on a soi's sign the street goes without its "ถนน", as on the real ones
  const thai = thaiNumerals(/ซอย/.test(name) ? name.replace(/^ถนน ?/, '') : name)
  return english ? [{ text: thai, size: 62, y: 62 }, { text: english, size: 34, y: 109, weight: 600 }] : [{ text: thai, size: 70, y: 86 }]
}
// split where it reads best: at the space nearest the middle
function boardLines(name) {
  const cuts = [...name.matchAll(/[ (]/g)].map((m) => m.index).filter((i) => i > 1 && i < name.length - 2)
  if (name.length <= 13 || !cuts.length) return [{ text: name, size: name.length < 8 ? 84 : 72, y: name.length < 8 ? 92 : 88, weight: 800 }]
  const at = cuts.sort((a, b) => Math.abs(a - name.length / 2) - Math.abs(b - name.length / 2))[0]
  return [{ text: name.slice(0, at).trim(), size: 54, y: 58, weight: 800 }, { text: name.slice(at).trim(), size: 46, y: 112, weight: 700 }]
}

// ---- the faces that carry lettering ----
const FACE_CELL = 2,
  FACES = 128,
  faceCells = new Map()
function addFace(f) {
  const key = cellKey(Math.floor(f.x / FACE_CELL), Math.floor(f.z / FACE_CELL))
  if (!faceCells.has(key)) faceCells.set(key, [])
  faceCells.get(key).push(f)
  return f
}
const signMat = new T.MeshLambertMaterial({ polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 })
signMat.uniforms = { uText: { value: null } }
signMat.onBeforeCompile = (sh) => {
  Object.assign(sh.uniforms, signMat.uniforms, { uDusk: windowGlow })
  const { cols, rows, w, h } = TEXT
  sh.vertexShader = sh.vertexShader
    .replace('#include <common>', `#include <common>\nattribute vec4 iInk, iLook;\nvarying vec4 vInk, vLook;\nvarying vec2 vFace, vSpot;`)
    .replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      vInk = iInk;
      vLook = iLook;
      vFace = position.xy + 0.5;
      vSpot = (vec2(mod(iInk.a, ${cols.toFixed(1)}), floor(iInk.a / ${cols.toFixed(1)})) + vec2(vFace.x, 1.0 - vFace.y)) / vec2(${cols.toFixed(1)}, ${rows.toFixed(1)});`,
    )
  sh.fragmentShader = sh.fragmentShader
    .replace('#include <common>', '#include <common>\nuniform sampler2D uText;\nuniform float uDusk;\nvarying vec4 vInk, vLook;\nvarying vec2 vFace, vSpot;')
    .replace(
      '#include <color_fragment>',
      `#include <color_fragment>
      {
        // close up a letter's edge stays one pixel wide instead of a soft step between two dots of the texture
        vec2 dots = fwidth(vSpot) * vec2(${(w * cols).toFixed(1)}, ${(h * rows).toFixed(1)});
        float ink = clamp((texture2D(uText, vSpot).r - 0.5) / clamp(max(dots.x, dots.y), 0.12, 1.0) + 0.5, 0.0, 1.0);
        // a thin line round the edge (vLook: the size of the face, how wide the line is, how much it glows)
        vec2 e = min(vFace, 1.0 - vFace) * vLook.xy;
        float d = min(e.x, e.y), aa = max(fwidth(d), 1e-5), l = vLook.z;
        float line = smoothstep(l - aa, l + aa, d) * (1.0 - smoothstep(l * 1.7 - aa, l * 1.7 + aa, d)) * step(1e-5, l);
        diffuseColor.rgb = mix(diffuseColor.rgb, vInk.rgb, max(ink, line));
      }`,
    )
    .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * uDusk * vLook.w;')
}
signMat.customProgramCacheKey = () => 'signs'
const signFaces = (() => {
  const m = new T.InstancedMesh(new T.PlaneGeometry(), signMat, FACES),
    extra = (n) => new T.InstancedBufferAttribute(new Float32Array(FACES * n), n).setUsage(T.DynamicDrawUsage)
  m.geometry.setAttribute('iInk', extra(4))
  m.geometry.setAttribute('iLook', extra(4))
  m.instanceMatrix.setUsage(T.DynamicDrawUsage)
  m.setColorAt(0, new T.Color())
  m.instanceColor.setUsage(T.DynamicDrawUsage)
  m.count = 0
  m.frustumCulled = false
  m.receiveShadow = true
  m.visible = false
  m.userData.moves = true
  scene.add(m)
  return m
})()
let facesNow = [], // what is in view
  facesTick = 0
function pickFaces() {
  const { x, z } = chase.position,
    e = chase.matrixWorld.elements,
    fx = -e[8],
    fz = -e[10],
    R = 3.8,
    list = []
  for (let i = Math.floor((x - R) / FACE_CELL); i <= Math.floor((x + R) / FACE_CELL); i++)
    for (let j = Math.floor((z - R) / FACE_CELL); j <= Math.floor((z + R) / FACE_CELL); j++)
      for (const f of faceCells.get(cellKey(i, j)) || []) {
        const dx = f.x - x,
          dz = f.z - z,
          d = hypot(dx, dz)
        // seen from its front only, and not from behind you. A big board can be read from further away
        if (d > R * min(1, f.w * 8) || dx * f.nx + dz * f.nz > -0.08 * d || dx * fx + dz * fz < d * 0.3 - 0.25) continue
        f.d = d / f.w
        list.push(f)
      }
  list.sort((p, q) => p.d - q.d)
  if (list.length > FACES) list.length = FACES
  facesNow = list
}
const faceShown = []
function drawSigns() {
  const now = ++facesTick
  if (now % 5 === 1) pickFaces()
  // names already written are kept; of the others one is written now, the nearest first
  let wrote = false,
    n = 0,
    same = true
  for (const f of facesNow) {
    let s = lettering.find(f.key, now)
    if (!s && !wrote) {
      wrote = true
      s = lettering.write(f.key, f.lines, now)
    }
    if (!s) continue
    if (faceShown[n]?.f !== f || faceShown[n].slot !== s.i) same = false
    ;(faceShown[n] ||= {}).f = f
    faceShown[n].slot = s.i
    n++
  }
  const m = signFaces
  if (same && m.count === n) return
  const M = m.instanceMatrix.array,
    C = m.instanceColor.array,
    { iInk, iLook } = m.geometry.attributes
  for (let i = 0; i < n; i++) {
    const { f, slot } = faceShown[i],
      o = i * 16
    // the face looks along (nx, nz)
    M[o] = f.nz * f.w
    M[o + 2] = -f.nx * f.w
    M[o + 5] = f.h
    M[o + 8] = f.nx
    M[o + 10] = f.nz
    M[o + 12] = f.x
    M[o + 13] = f.y
    M[o + 14] = f.z
    M[o + 1] = M[o + 3] = M[o + 4] = M[o + 6] = M[o + 7] = M[o + 9] = M[o + 11] = 0
    M[o + 15] = 1
    f.back.toArray(C, i * 3)
    f.ink.toArray(iInk.array, i * 4)
    iInk.array[i * 4 + 3] = slot
    iLook.array.set([f.w, f.h, f.line || 0, f.glow || 0], i * 4)
  }
  m.count = n
  m.visible = n > 0
  if (!n) return
  upload(m.instanceMatrix, n * 16)
  upload(m.instanceColor, n * 3)
  upload(iInk, n * 4)
  upload(iLook, n * 4)
}

// the name on the board of a shop (frontage.js). p: the middle of its face, w and h: how large that is
function writeBoard(f, p, w, h, shop) {
  const [back, ink] = shop.paint
  addFace({
    x: p[0] + f.nx * 0.0004, y: p[1], z: p[2] + f.nz * 0.0004, nx: f.nx, nz: f.nz, w: min(w, h * 4.6), h: h * 0.97,
    key: 'b' + shop.name, lines: boardLines(shop.name), back: new T.Color(back), ink: new T.Color(ink), glow: 0.75,
  })
}

// the names on the landmarks
drawPlaceNames()
dressing.push(setSigns)
dressing.push(() => {
  for (const f of placeNames) addFace({ ...f, key: 'p' + f.lines.map((l) => l.text).join(), back: new T.Color(f.back), ink: new T.Color(f.ink), glow: 0.8 })
})

// how far a point is from the asphalt of the streets near it, or of one by name
function tarEdge(x, z, name) {
  let out = 9
  for (const p of cellsR.get(cellKey(Math.floor(x / RCELL), Math.floor(z / RCELL))) || []) {
    if (name && town.roadNames[p.ri] !== name) continue
    const dx = x - p.x,
      dz = z - p.z,
      u = clamp(dx * p.c - dz * p.s, 0, p.l),
      d = hypot(dx - p.c * u, dz + p.s * u) - roadW(p.ri)[1] / 2
    if (d < out && !overhead(p, u)) out = d
  }
  return out
}
// ---- the poles at the corners ----
const signPoles = []
dressing.push(() => {
  const lamps = new Map()
  for (let i = 0; i < lampGlows.length; i += 3) {
    const key = cellKey(Math.floor(lampGlows[i]), Math.floor(lampGlows[i + 2]))
    if (!lamps.has(key)) lamps.set(key, [])
    lamps.get(key).push([lampGlows[i], lampGlows[i + 2]])
  }
  const byLamp = (x, z) => (lamps.get(cellKey(Math.floor(x), Math.floor(z))) || []).some(([a, b]) => hypot(a - x, b - z) < 0.03)
  // the panels a pole at (x, z) would carry, each along its own street
  const bladesAt = (x, z, names, c) => {
    const blades = []
    for (const name of names) {
      // the piece of that street nearest the pole: the panel lies along it
      let best = 0.6,
        p = null
      for (const q of cellsR.get(cellKey(Math.floor(c.x / RCELL), Math.floor(c.z / RCELL))) || []) {
        if (town.roadNames[q.ri] !== name) continue
        const dx = x - q.x,
          dz = z - q.z,
          u = clamp(dx * q.c - dz * q.s, 0, q.l),
          d = hypot(dx - q.c * u, dz + q.s * u)
        if (d < best) [best, p] = [d, q]
      }
      if (p) blades.push({ name, a: p.a, big: busy(p.ri), w: busy(p.ri) ? 0.114 : 0.096 })
    }
    return blades
  }
  // are they all clear of the houses, with some room before them to read them from?
  const clear = (x, z, blades, room) =>
    blades.every(({ a, w }) => {
      const tx = cos(a),
        tz = -sin(a)
      for (let i = -3; i <= 3; i++)
        for (const v of [-room, 0, room]) {
          const u = (i / 3) * (w / 2 + 0.007)
          if (buildingAt(x + tx * u - tz * v, z + tz * u + tx * v)) return false
        }
      return true
    })
  const BLUE = new T.Color(0x1b46a8),
    WHITE = new T.Color(0xffffff),
    FRAME = 0x4a2a22
  for (const c of findCrossings()) {
    // the names it needs: "ถนนเพชรเกษม ซอย 11" says its main street as well
    const names = [...c.names].filter((n) => ![...c.names].some((m) => m !== n && m.startsWith(n + ' ซอย'))).slice(0, 3),
      spots = []
    for (let k = 0; k < 32; k++) {
      const a = (k * PI) / 16,
        ca = cos(a),
        sa = sin(a)
      // out over the asphalt to the kerb: the edge of the road, not the foot of the houses
      let r = 0.06
      for (let d; r < 1 && (d = tarEdge(c.x + ca * r, c.z + sa * r)) < 0.01; ) r += max(0.006, (0.01 - d) * 0.7)
      for (const more of [0, 0.022]) {
        const x = c.x + ca * (r + more),
          z = c.z + sa * (r + more)
        if (r >= 1 || buildingAt(x, z) || wet(x, z) || near(x, z, tracks, 0.02) || noGround(x, z) || signalPoles.some((q) => hypot(q.x - x, q.z - z) < 0.05)) continue
        if (more && tarEdge(x, z) < 0.01) continue
        // a corner lies at the edge of both streets
        let score = r + more * 2 + (byLamp(x, z) || stakeNear(x, z, 0.03) ? 0.25 : 0)
        for (const n of c.names) score += 2.5 * min(0.2, max(0, tarEdge(x, z, n) - 0.02))
        spots.push({ x, z, a, score })
      }
    }
    if (!spots.length) continue
    spots.sort((p, q) => p.score - q.score)
    // the best corner where every panel hangs free: with room to spare if there is any, with less if there is not
    const pick = (list) => {
      for (const room of [0.03, 0.016, 0.006])
        for (const s of list) if (clear(s.x, s.z, (s.blades ||= bladesAt(s.x, s.z, names, c)), room)) return s
    }
    const first = pick(spots)
    if (!first) continue
    const poles = [first]
    // a big junction gets a second one on the opposite corner
    if (c.big === 2) {
      const other = pick(spots.filter((s) => cos(s.a - first.a) < -0.3 && s.score < 0.9))
      if (other) poles.push(other)
    }
    for (const { x, z, blades } of poles) {
      const y = floorAt(x, z)
      if (!blades.length) continue
      blades.sort((p, q) => p.big - q.big)
      let top = 0.084,
        from = 0
      // the pole stops below the panel, so that nothing runs across the name
      const post = (to) => {
        frame(x, z, 0, y)(0, (from + to) / 2, 0, 0.0052, to - from, 0.0052, FRAME, disc)
      }
      for (const { name, a, w } of blades) {
        const h = w / 3,
          yc = top + h / 2,
          b = frame(x, z, a, y),
          nx = sin(a),
          nz = cos(a),
          key = 's' + name,
          lines = signLines(name, town.roadEnglish?.[name])
        post(top - 0.003)
        b(0, yc, 0, w + 0.006, h + 0.006, 0.0026, FRAME)
        b(0, yc, 0, w, h, 0.0036, 0x1b46a8)
        for (const s of [-1, 1]) addFace({ x: x + nx * 0.0021 * s, y: y + yc, z: z + nz * 0.0021 * s, nx: nx * s, nz: nz * s, w, h, key, lines, back: BLUE, ink: WHITE, line: 0.0011, glow: 0.5 })
        from = top + h + 0.003
        top += h + 0.0085
      }
      // the crest over the upper panel
      const b = frame(x, z, blades.at(-1).a, y)
      b(0, from, 0, 0.02, 0.0024, 0.013, FRAME, disc, PI / 2)
      b(0, from + 0.0085, 0, 0.0056, 0.0056, 0.0056, FRAME, leaf)
      stakes.push({ x, z, r: 0.003, y })
      signPoles.push({ x, z, y, names })
    }
  }
})
