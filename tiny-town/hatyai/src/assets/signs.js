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

// ---- lettering: two textures full of slots; the least recently used one goes to the next new name ----
// What stands on a board is kept in two colours that are filled in later: the red of a slot says where the letters are, the
// green where the small line, the picture and the frame are. The first texture is for what is close by, the second, with
// slots a sixteenth of the size, for all the rest of the street
const BOOKS = [
  { w: 512, h: 128, cols: 4, rows: 12, levels: 6 },
  { w: 128, h: 32, cols: 16, rows: 32, levels: 5 },
]
const LETTERS_ = '#ff0000',
  REST = '#00ff00',
  BARE = '#000000' // (the board itself)
// the open fonts that came with the page (fonts.js); what they lack is left to the computer's own
const SYSTEM_FONTS = '"Sarabun","TH Sarabun New","Leelawadee UI","Leelawadee","Thonburi","Noto Sans Thai Looped","Noto Sans Thai",Tahoma,sans-serif',
  SIGN_FONT = '"Town plain",' + SYSTEM_FONTS,
  handFont = (hand) => `"Town ${hand}","Town plain","Town han",${SYSTEM_FONTS}`
const handsReady = Promise.allSettled(
  Object.entries(window.FontFace ? SIGN_HANDS : {}).flatMap(([hand, files]) =>
    files.map((file, i) => {
      const face = new FontFace(`Town ${hand}`, Uint8Array.from(atob(file), (c) => c.charCodeAt(0)), { weight: '100 900', ...(files[1] && { unicodeRange: i ? 'U+0000-02FF, U+2010-2027' : 'U+0E00-0E7F, U+200B-200D, U+25CC' }) })
      document.fonts.add(face)
      return face.load()
    }),
  ),
)
const lettering = {
  texture: null,
  books: [],
  start() {
    this.books = BOOKS.map(({ w, h, cols, rows, levels }, k) => {
      const t = new T.DataTexture(new Uint8Array(w * cols * h * rows * 2), w * cols, h * rows, T.RGFormat)
      t.magFilter = T.LinearFilter
      t.minFilter = T.LinearMipmapLinearFilter
      t.anisotropy = min(4, renderer.capabilities.getMaxAnisotropy())
      t.generateMipmaps = true
      t.needsUpdate = true
      renderer.initTexture(t)
      t.generateMipmaps = false
      t.image.data = null // (it is on the graphics card now)
      signMat.uniforms[k ? 'uTiny' : 'uText'].value = t
      return {
        t, w, h, cols, levels,
        slots: new Map(), // key -> { i, used }
        free: [...Array(cols * rows).keys()].reverse(),
        // a name in every size it is seen at, halved by hand (a new name must not redo the whole texture)
        sizes: [...Array(levels).keys()].map((q) => new T.DataTexture(new Uint8Array((w >> q) * (h >> q) * 2), w >> q, h >> q, T.RGFormat)),
      }
    })
    this.texture = this.books[0].t
    if (this.pen) return
    const canvas = document.createElement('canvas')
    canvas.width = BOOKS[0].w
    canvas.height = BOOKS[0].h
    this.pen = canvas.getContext('2d', { willReadFrequently: true })
    this.at = new T.Vector2()
  },
  // where a name is, if it is there
  find(k, key, now) {
    const s = this.books[k].slots.get(key)
    if (s) s.used = now
    return s
  },
  // f: the face it is for (the first one that needs it)
  write(k, f, now) {
    const { t, w, h, cols, levels, slots, free, sizes } = this.books[k]
    let i = free.pop()
    if (i === undefined) {
      let old = null
      for (const [key, s] of slots) if (!old || s.used < old[1].used) old = [key, s]
      if (old[1].used >= now) return null // (all in use)
      slots.delete(old[0])
      old[1].gone = true
      i = old[1].i
    }
    const g = this.pen
    g.setTransform(1, 0, 0, 1, 0, 0)
    g.fillStyle = BARE
    g.fillRect(0, 0, w, h)
    if (f.draw) {
      // in the board's own proportions, 128 high
      const wide = 128 * (f.turned ? f.h / f.w : f.w / f.h)
      g.setTransform(w / wide, 0, 0, h / 128, 0, 0)
      f.draw(g, f, wide)
    } else {
      g.fillStyle = LETTERS_
      g.textAlign = 'center'
      g.textBaseline = 'alphabetic'
      for (const { text, size, y, weight = 700, room = 358 } of f.lines) {
        g.font = `${weight} ${size}px ${SIGN_FONT}`
        g.setTransform((w / 384) * min(1, room / max(1, g.measureText(text).width)), 0, 0, h / 128, w / 2, (y * h) / 128)
        g.fillText(text, 0, 0)
      }
    }
    const px = g.getImageData(0, 0, w, h).data,
      top = sizes[0].image.data
    for (let q = 0, o = 0; o < top.length; q += 4, o += 2) {
      top[o] = px[q]
      top[o + 1] = px[q + 1]
    }
    const x = (i % cols) * w,
      y = Math.floor(i / cols) * h
    for (let l = 0; l < levels; l++) {
      const { data, width, height } = sizes[l].image
      if (l) {
        const up = sizes[l - 1].image.data,
          row = width * 4
        for (let b = 0, o = 0; b < height; b++)
          for (let a = 0, q = b * 2 * row; a < width; a++, q += 4, o += 2) {
            data[o] = (up[q] + up[q + 2] + up[q + row] + up[q + row + 2] + 2) >> 2
            data[o + 1] = (up[q + 1] + up[q + 3] + up[q + row + 1] + up[q + row + 3] + 2) >> 2
          }
      }
      renderer.copyTextureToTexture(this.at.set(x >> l, y >> l), sizes[l], t, l)
    }
    const s = { i, used: now, k }
    slots.set(f.key, s)
    return s
  },
}
// the lines of a street's sign, by its proportions 3 : 1
const signLines = (name, english) => {
  // on a soi's sign the street goes without its "ถนน", as on the real ones
  const thai = thaiNumerals(/ซอย/.test(name) ? name.replace(/^ถนน ?/, '') : name)
  return english ? [{ text: thai, size: 62, y: 62 }, { text: english, size: 34, y: 109, weight: 600 }] : [{ text: thai, size: 70, y: 86 }]
}

// ---- the faces that carry lettering ----
// { x, y, z: its middle; nx, nz: where it looks; w, h; key: what stands on it (two faces with the same key share a slot);
//   lines, or draw(g, f, wide); tones: the colour of the board, of the letters and of the rest; line: a thin line round the
//   edge, that wide; glow: how much it is lit in the evening; turned: its lettering runs from the top down }
const FACE_CELL = 2,
  FACES = 448,
  FACE_FAR = 3.8,
  faceCells = new Map()
function addFace(f) {
  const key = cellKey(Math.floor(f.x / FACE_CELL), Math.floor(f.z / FACE_CELL))
  if (!faceCells.has(key)) faceCells.set(key, [])
  faceCells.get(key).push(f)
  f.d = 0
  return f
}
// it is gone, with what it was painted on
function dropFace(f) {
  const list = faceCells.get(cellKey(Math.floor(f.x / FACE_CELL), Math.floor(f.z / FACE_CELL))),
    i = list ? list.indexOf(f) : -1
  if (i >= 0) list.splice(i, 1)
}
const signMat = new T.MeshLambertMaterial({ polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 })
signMat.uniforms = { uText: { value: null }, uTiny: { value: null } }
signMat.onBeforeCompile = (sh) => {
  Object.assign(sh.uniforms, signMat.uniforms, { uDusk: windowGlow })
  const [big, small] = BOOKS,
    vec = (a, b) => `vec2(${a.toFixed(1)}, ${b.toFixed(1)})`
  sh.vertexShader = sh.vertexShader
    .replace('#include <common>', `#include <common>\nattribute vec4 iInk, iLine, iLook;\nvarying vec3 vInk, vLine;\nvarying vec4 vLook;\nvarying vec2 vFace, vSpot;\nflat varying float vTiny;`)
    .replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      vInk = iInk.rgb;
      vLine = iLine.rgb;
      vLook = iLook;
      vFace = position.xy + 0.5;
      // (iLine.a: 1 the second texture, 2 turned by a quarter)
      vTiny = mod(iLine.a, 2.0);
      vec2 many = vTiny > 0.5 ? ${vec(small.cols, small.rows)} : ${vec(big.cols, big.rows)};
      vSpot = (vec2(mod(iInk.a, many.x), floor(iInk.a / many.x)) + (iLine.a > 1.5 ? vec2(1.0 - vFace.y, 1.0 - vFace.x) : vec2(vFace.x, 1.0 - vFace.y))) / many;`,
    )
  sh.fragmentShader = sh.fragmentShader
    .replace('#include <common>', '#include <common>\nuniform sampler2D uText, uTiny;\nuniform float uDusk;\nvarying vec3 vInk, vLine;\nvarying vec4 vLook;\nvarying vec2 vFace, vSpot;\nflat varying float vTiny;')
    .replace(
      '#include <color_fragment>',
      `#include <color_fragment>
      {
        vec2 gx = dFdx(vSpot), gy = dFdy(vSpot),
          t = vTiny > 0.5 ? textureGrad(uTiny, vSpot, gx, gy).rg : textureGrad(uText, vSpot, gx, gy).rg,
          // close up a letter's edge stays one pixel wide instead of a soft step between two dots of the texture
          dots = (abs(gx) + abs(gy)) * (vTiny > 0.5 ? ${vec(small.w * small.cols, small.h * small.rows)} : ${vec(big.w * big.cols, big.h * big.rows)}),
          ink = clamp((t - 0.5) / clamp(max(dots.x, dots.y), 0.12, 1.0) + 0.5, 0.0, 1.0);
        // a thin line round the edge (vLook: the size of the face, how wide the line is, how much it glows)
        vec2 e = min(vFace, 1.0 - vFace) * vLook.xy;
        float d = min(e.x, e.y), aa = max(fwidth(d), 1e-5), l = vLook.z;
        float line = smoothstep(l - aa, l + aa, d) * (1.0 - smoothstep(l * 1.7 - aa, l * 1.7 + aa, d)) * step(1e-5, l);
        diffuseColor.rgb = mix(mix(diffuseColor.rgb, vLine, ink.g), vInk, max(ink.r, line));
      }`,
    )
    .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * uDusk * vLook.w;')
}
signMat.customProgramCacheKey = () => 'signs'
const signFaces = (() => {
  const m = new T.InstancedMesh(new T.PlaneGeometry(), signMat, FACES)
  for (const name of ['iInk', 'iLine', 'iLook']) m.geometry.setAttribute(name, new T.InstancedBufferAttribute(new Float32Array(FACES * 4), 4).setUsage(T.DynamicDrawUsage))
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
    R = FACE_FAR,
    list = []
  for (let i = Math.floor((x - R) / FACE_CELL); i <= Math.floor((x + R) / FACE_CELL); i++)
    for (let j = Math.floor((z - R) / FACE_CELL); j <= Math.floor((z + R) / FACE_CELL); j++)
      for (const f of faceCells.get(cellKey(i, j)) || []) {
        const dx = f.x - x,
          dz = f.z - z,
          d = hypot(dx, dz),
          size = max(f.w, f.h)
        // seen from its front only, and not from behind you. A big board can be read from further away
        if (d > min(R, size * 80) || dx * f.nx + dz * f.nz > -0.06 * d || dx * fx + dz * fz < d * 0.3 - 0.25) continue
        f.d = d / size
        list.push(f)
      }
  list.sort((p, q) => p.d - q.d)
  if (list.length > FACES) list.length = FACES
  facesNow = list
}
const faceShown = []
// all: write whatever is in view at once (as the drive begins)
function drawSigns(all = false) {
  const now = ++facesTick
  if (all || now % 5 === 1) pickFaces()
  // Names already written are kept. Of the others one is written now for close by, or a few of the small ones, the nearest
  // first. (Large letters are for boards that are wider in the picture than a name in the second book)
  const close = min(14, (10 * (lens.high || 1080)) / 1080),
    kept = (f, k, at) => {
      const s = f[at]
      if (!s || s.gone) return (f[at] = lettering.find(k, f.key, now))
      s.used = now
      return s
    }
  let left = all ? 999 : 4,
    n = 0,
    same = true
  for (const f of facesNow) {
    let s = f.d < 20 ? kept(f, 0, 'large') : null
    if (!s && f.d < close && left >= 4 && (s = lettering.write(0, f, now))) left -= 4
    if (!s) s = kept(f, 1, 'small')
    if (!s && left >= 1 && (s = lettering.write(1, f, now))) left--
    if (!s) continue
    const last = (faceShown[n] ||= {})
    if (last.f !== f || last.slot !== s.i || last.k !== s.k) same = false
    last.f = f
    last.slot = s.i
    last.k = s.k
    n++
  }
  const m = signFaces
  if (same && m.count === n) return
  const M = m.instanceMatrix.array,
    C = m.instanceColor.array,
    { iInk, iLine, iLook } = m.geometry.attributes
  for (let i = 0; i < n; i++) {
    const { f, slot, k } = faceShown[i],
      [back, ink, rest = ink] = f.tones,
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
    back.toArray(C, i * 3)
    ink.toArray(iInk.array, i * 4)
    iInk.array[i * 4 + 3] = slot
    rest.toArray(iLine.array, i * 4)
    iLine.array[i * 4 + 3] = k + (f.turned ? 2 : 0)
    iLook.array.set([f.w, f.h, f.line || 0, f.glow || 0], i * 4)
  }
  m.count = n
  m.visible = n > 0
  if (!n) return
  upload(m.instanceMatrix, n * 16)
  upload(m.instanceColor, n * 3)
  for (const a of [iInk, iLine, iLook]) upload(a, n * 4)
}

// the names on the landmarks
drawPlaceNames()
dressing.push(setSigns)
dressing.push(() => {
  for (const f of placeNames) addFace({ ...f, key: 'p' + f.lines.map((l) => l.text).join(), tones: [new T.Color(f.back), new T.Color(f.ink)], glow: 0.8 })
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
  const tones = [new T.Color(0x1b46a8), new T.Color(0xffffff)],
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
        for (const s of [-1, 1]) addFace({ x: x + nx * 0.0021 * s, y: y + yc, z: z + nz * 0.0021 * s, nx: nx * s, nz: nz * s, w, h, key, lines, tones, line: 0.0011, glow: 0.5 })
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
