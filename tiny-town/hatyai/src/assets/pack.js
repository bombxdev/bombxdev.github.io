// ---- the standing city, packed for driving ----
// From the driver's seat only a small part of the town is in view. So everything that never moves is copied once
// (at the first drive) into four meshes whose triangle lists are sorted by 4-unit cells: buildings, details
// (trees, lamps, markings, landmark models), the carpet (roads, water, parks: flat layers) and the ground. A frame
// then draws the cells in view, nearest first, as stretches of those four lists: a handful of draw calls instead
// of hundreds, with nothing to copy or upload while you drive.
// Every pixel of road is painted once: the layers go from the top one (asphalt) down, each marks its pixels in
// the stencil, and what lies below (kerb, water bank, grass) skips the marked ones.
const PACK = 4,
  SQUARES = 16
let pack = null
// what only the driver sees (street signs, wires, shop boards ...): functions that put it together with frame(), called
// once before the town is packed
const dressing = []
// The town is packed once more when the browser has taken the graphics memory back. What the dressing had put up by then goes
// first: its poles, the signs on them, and the room those kept free
let dressed = []
function takeDown() {
  if (!dressed.length) return
  const gone = new Set(dressed)
  let n = 0
  for (const q of stakes) if (!gone.has(q)) stakes[n++] = q
  stakes.length = n
  cellsS.clear()
  staked = 0
  for (const [key, list] of signAreas) signAreas.set(key, list.filter((q) => !q.put))
  posted.length = signPoles.length = 0
  tipping.clear()
}
// ---- and everything that moves ----
// Close to you every car and person is its detailed model, further off a plainer one; and only what is in view is
// written down. One draw call per kind and distance, for as many of them as there are
{
  const CLOSE = 2.7, // (nobody further away has the good model)
    PRIME = 6, // so many of a kind have their best one
    FAR_OFF = 3.4 // from here on a car is a dozen dots wide, and a few boxes will do
  let built = false
  // One list of a kind, for one of its models
  function row(k, geo, most) {
    const p = Object.assign(pool(geo, most, true), { close: 0 })
    p.m.castShadow = false
    p.m.receiveShadow = true
    k.shown.push(p)
    return p
  }
  // What throws their shadows is in lists of its own (shades.js): what stands beside the picture may still throw one into it, and
  // a shadow needs far fewer corners than what throws it. near, far: the shape on the sharp map where you are and on that of
  // the street. (null: it is not in there)
  function thrower(k, near, far, most) {
    const p = Object.assign(pool(near, most, true), { close: 0 }),
      { iA, iB } = p.m.geometry.attributes,
      form = (shape) => {
        if (!shape || shape === near) return shape && p.m.geometry
        const g = new T.BufferGeometry()
        g.setIndex(shape.index)
        for (const key of ['position', 'normal', 'aCol', 'aHub']) g.setAttribute(key, shape.attributes[key])
        g.setAttribute('iA', iA)
        g.setAttribute('iB', iB)
        g.boundingSphere = new T.Sphere()
        return g
      }
    p.forms = [p.m.geometry, form(far)]
    p.m.visible = p.m.castShadow = false
    k.throwers.push(p)
    return p
  }
  function build() {
    built = true
    for (const k of kinds) {
      k.shown = []
      k.throwers = []
      k.share = 1
      // (people are drawn by cast.js)
      if (k.legs) continue
      // (cars and what is like them have three models, see coach.js, and the one of the map; the others two)
      const own = MAKERS[k.name]
      if (own) {
        const [best, good, fair] = [0, 1, 2].map(own)
        k.prime = row(k, best, PRIME + 1)
        k.fine = row(k, good, k.close)
        k.rough = row(k, fair, k.away)
        k.speck = row(k, k.plain, k.away)
        k.sharp = thrower(k, good, null, PRIME + 1)
        k.dull = thrower(k, fair, k.thin ? k.plain : fair, k.away)
      } else {
        const good = k.near && k.close ? k.near() : null
        if (good) k.fine = row(k, good, k.close)
        if (k.away) k.rough = row(k, k.plain, k.away)
        if (k.shown.length) k.dull = thrower(k, good || k.plain, k.plain, (k.away || 0) + (good ? k.close : 0))
      }
    }
    riders.build()
    CASTS.push((pass) => {
      for (const k of kinds)
        for (const p of k.throwers) {
          const form = pass < 0 ? null : p.forms[pass],
            n = !form ? 0 : pass || p === k.sharp ? p.n : p.close
          p.m.visible = p.m.castShadow = n > 0
          p.m.count = n
          if (form) p.m.geometry = form
        }
    })
  }
  // (by: its shadow falls into the sharp map: these stand first in the list)
  const put = (p, u, blink, by) => {
    const { at } = p
    let o = p.n++ * JOINED
    if (by) {
      const q = p.close++ * JOINED
      if (q < o) at.copyWithin(o, q, q + JOINED)
      o = q
    }
    const k = u.kind,
      A = o + 16,
      B = o + 20
    at.set(u.o.matrix.elements, o)
    at[A + 2] = u.pitch
    at[A + 3] = u.lean
    at[B + 2] = u.trim
    at[B + 4] = u.paint.r
    at[B + 5] = u.paint.g
    at[B + 6] = u.paint.b
    if (k.legs) {
      at[A] = u.swing
      at[A + 1] = u.lift
      at[B] = u.wear
      at[B + 1] = -u.blow
      at[B + 3] = u.sit
    } else {
      at[B + 1] = u.dentRow >= 0 ? u.dentRow * 16 + u.dents : 0
      at[A] = u.roll
      at[A + 1] = u.steer
      const turn = blink ? u.signal : 0
      at[B] = k.boat ? (u.crewed ? u.wear & ~ABOARD.people : u.wear) : (dusk ? LAMP.dusk : 0) | (u.brake ? LAMP.brake : 0) | (turn < 0 || turn === 2 ? LAMP.left : 0) | (turn > 0 ? LAMP.right : 0) | (u.back ? LAMP.back : 0) | (u.dead ? LAMP.dead : 0) | (u.still || (drive.walker && u === drive.body.unit) ? LAMP.nobody : 0)
      // (crewed: whoever is aboard has been drawn already, as people, see riders.js)
      at[B + 3] = u.crewed ? (k === salengs ? -1 : -2) : k.thin ? (u.rider ? u.foot : -1) : k.boat ? (u.rider ? 0 : -2) : -u.door
    }
  }
  // of the many of a kind those near enough to be seen at all, looked up again a few times a second (one kind at a time);
  // at once when you are somewhere else, or when somebody has turned up near you (k.age = 99)
  function around(k, x, z, reach) {
    if (k.units.length < 60) return k.units
    k.age = (k.age ?? kinds.indexOf(k)) + 1
    if (k.around && k.age < 13 && Math.abs(x - k.ax) < 0.8 && Math.abs(z - k.az) < 0.8) return k.around
    const list = (k.around ||= [])
    let n = 0
    for (const u of k.units) {
      const p = u.o.position
      if (Math.abs(p.x - x) < reach + 1.5 && Math.abs(p.z - z) < reach + 1.5) list[n++] = u
    }
    list.length = n
    k.age = 0
    k.ax = x
    k.az = z
    return list
  }
  crowd = {
    count: 0,
    close: [], // the vehicles on their way that are next to you
    // every list drawn once with nothing in it, so that the card has it ready before the first of its kind turns up
    warm() {
      for (const k of kinds)
        for (const p of [...k.shown, ...k.throwers]) {
          const { m, at } = p
          if (!p.n) at.fill(0, 0, JOINED)
          m.count = p.n = max(1, p.n)
          p.close = max(1, p.close)
          m.visible = true
        }
      const { m, at } = riders.paddles.p
      at.fill(0, 0, JOINED)
      m.count = 1
      m.visible = true
      for (const m of pack.still.children) m.visible = true
      contact.warm()
      smoke.warm()
      for (const l of figures.all) {
        if (!l.n) l.words.fill(0, 0, 20)
        l.g.instanceCount = l.n = max(1, l.n)
        l.close = max(1, l.close)
        l.m.visible = true
      }
    },
    use(on) {
      if (!built) build()
      for (const k of kinds) {
        k.around = null
        on ? scene.remove(k.map.m) : scene.add(k.map.m)
        for (const { m } of [...k.shown, ...k.throwers]) on ? scene.add(m) : scene.remove(m)
      }
      const { m } = riders.paddles.p
      on ? scene.add(m, contact.mesh, contact.beams, contact.glints) : scene.remove(m, contact.mesh, contact.beams, contact.glints)
      if (on) cast.prepare()
      for (const { m } of figures.all) on ? scene.add(m) : scene.remove(m)
    },
    flush() {
      const [x, z, r] = focus,
        e = chase.matrixWorld.elements,
        l = hypot(e[8], e[10]) || 1,
        // the view from above: a wedge from the camera
        ux = -e[8] / l,
        uz = -e[10] / l,
        cx = e[12],
        cz = e[14],
        slope = Math.tan((chase.fov * PI) / 360) * chase.aspect * 1.08,
        flank = Math.sqrt(1 + slope * slope), // (so much further out is what is a unit away from its side)
        blink = time % 0.7 < 0.38,
        back = hypot(x - cx, z - cz), // from the camera to you
        mine = drive.body.unit
      crowd.count = crowd.close.length = 0
      sightline.look(chase)
      cast.begin(time, lens.high)
      riders.begin(time, lens.high)
      contact.begin()
      for (const k of kinds) {
        const reach = min(r, k.reach || r),
          { prime, fine, rough, speck } = k,
          sharp = figures.sharp * pacer.fine,
          far_ = FAR_OFF * pacer.fine,
          room = max(0.4, k.long + 0.15), // (a coach is long)
          tall = k.legs ? 0.055 : (k.high || 4) * LEN,
          own = k.legs ? 0.03 : k.long ? hypot(k.long, k.wide) + 0.01 : 0.35, // (how far it reaches from its middle)
          cast_ = own + tall * 1.05, // (and its shadow)
          // how far off the best model, the good one and the fair one are worth what they cost: that depends on how large it is
          first = min(1.05, 12.2 * k.long) * sharp * k.share,
          second = min(CLOSE, 30 * k.long) * sharp,
          third = clamp(42 * k.long, 2.7, FAR_OFF) * pacer.fine
        let wish = 0
        for (const p of k.shown) p.n = p.close = 0
        for (const p of k.throwers) p.n = p.close = 0
        for (const u of around(k, x, z, reach)) {
          const o = u.o,
            p = o.position
          if (!u.visible || Math.abs(p.x - x) > reach || Math.abs(p.z - z) > reach) continue
          const dx = p.x - cx,
            dz = p.z - cz,
            by = !u.still && Math.abs(p.x - x) < CLOSE * pacer.fine && Math.abs(p.z - z) < CLOSE * pacer.fine,
            along = dx * ux + dz * uz,
            across = Math.abs(dx * uz - dz * ux)
          if (!by && (along < -room || across > along * slope + room)) continue
          // a car waiting right behind you stands where the camera is, and would fill the whole picture: left out
          if (k.car && u !== mine && along > -0.1 && along < back - 0.1 && across < 0.08 && Math.abs(p.y - e[13]) < 0.2) continue
          const seen = u === mine || (along > -own && across < along * slope + own * flank),
            away = hypot(dx, dz, p.y - e[13])
          if (k.legs) {
            // (fell into the canal, and is still on the way back)
            if (u.swam) {
              if (time < u.swam || by) continue
              u.swam = 0
            }
            // (somebody whose head is right where the camera is: it would show them from inside)
            if (along < 0.0085 && hypot(dx, dz, p.y + 0.047 - e[13]) < 0.0085) continue
            // (beside the picture, and so is the shadow; or behind the houses. But not in the middle of a fight)
            if (!u.knock && !u.act && !u.best && ((!seen && (along < -cast_ || across > along * slope + cast_ * flank)) || sightline.hides(p.x, p.z, 0.02, p.y, tall))) continue
            if (u.knock && !brawl.fell(u)) knockPose(u)
            crowd.count++
            cast.show(u, away, seen)
            if (seen && away < 2.4 && !u.act) contact.foot(p.x, p.y, p.z, away)
            continue
          }
          if (away < 2.6 && k.car && !u.still && !u.dead && u !== mine) crowd.close.push(u)
          const lit = dusk && !u.still && !u.dead && !k.boat && along > -1
          // (behind the houses, or beside the picture with its shadow: only the light of its lamps may reach into it)
          if (u !== mine && ((!seen && (along < -cast_ || across > along * slope + cast_ * flank)) || sightline.hides(p.x, p.z, k.long, p.y, tall))) {
            if (lit && away < 4) contact.beam(u, away)
            continue
          }
          if (u.knock) knockPose(u)
          if (!u.still) o.updateMatrix()
          crowd.count++
          u.crewed = (k.thin || k.boat) && riders.show(u, away, seen)
          let p_ = null
          if (seen) {
            const best = prime && away < first
            if (best) wish++
            p_ = prime && (u === mine || (best && prime.n < PRIME)) ? prime : fine && away < (u.still ? min(second, 1.5 * sharp) : second) && fine.n < fine.most ? fine : speck && away > third ? speck : rough
            if (!p_ || p_.n >= p_.most) continue
            put(p_, u, blink)
            if (away < 9) contact.under(u, away, u === mine ? max(0, drive.body.y - drive.body.g) : 0)
          }
          // (those far off throw none: what is dark under them is enough, contact.js)
          if (k.dull && away < far_) {
            const close = shades.on(0, p.x, p.y, p.z, own, tall),
              street = shades.on(1, p.x, p.y, p.z, own, tall),
              first_ = close && p_ && p_ === prime
            if (first_) put(k.sharp, u, blink)
            if ((street || (close && !first_)) && k.dull.n < k.dull.most) put(k.dull, u, blink, close && !first_)
          }
          if (lit && (u !== mine || u.driver || u.rider)) {
            if (u !== mine) contact.beam(u, away)
            if (seen) contact.glint(u, dx, dz, away)
          }
        }
        // (more of them close by than may have the best model: it is for those closer still)
        if (wish > PRIME) k.share = max(0.3, k.share * 0.97)
        else if (wish < PRIME - 1) k.share = min(1, k.share * 1.01)
        for (const p of k.shown) {
          const n = p.n
          p.m.count = n
          p.m.visible = n > 0
          if (!n) continue
          upload(p.data, n * JOINED)
        }
        for (const p of k.throwers) if (p.n) upload(p.data, p.n * JOINED)
      }
      {
        const { p } = riders.paddles, n = (p.m.count = p.n)
        p.m.visible = n > 0
        if (n) upload(p.data, n * JOINED)
      }
      contact.end()
      acts.send(time)
      figures.end()
    },
  }
}
function packCity() {
  const COLS = Math.ceil(W / PACK),
    ROWS = Math.ceil(D / PACK),
    N = COLS * ROWS
  const cellAt = (x, z) => clamp(Math.floor((z + D / 2) / PACK), 0, ROWS - 1) * COLS + clamp(Math.floor((x + W / 2) / PACK), 0, COLS - 1)
  // what each cell really holds: x0, x1, y0, y1, z0, z1
  const box = new Float32Array(N * 6)
  for (let i = 0; i < N * 6; i++) box[i] = i % 2 ? -Infinity : Infinity
  const grow = (c, x, y, z) => {
    const o = c * 6
    if (x < box[o]) box[o] = x
    if (x > box[o + 1]) box[o + 1] = x
    if (y < box[o + 2]) box[o + 2] = y
    if (y > box[o + 3]) box[o + 3] = y
    if (z < box[o + 4]) box[o + 4] = z
    if (z > box[o + 5]) box[o + 5] = z
  }
  // Each cell in 4 x 4 squares of one unit, for what is close by: of a cell that is half behind the camera only the squares
  // in view are drawn, and only those whose shadows fall into the picture throw any. What they hold, as above
  const part = new Float32Array(N * SQUARES * 6)
  for (let i = 0; i < part.length; i++) part[i] = i % 2 ? -Infinity : Infinity
  const squareAt = (c, x, z) =>
      c * SQUARES + clamp(Math.floor(((z + D / 2) / PACK - Math.floor(c / COLS)) * 4), 0, 3) * 4 + clamp(Math.floor(((x + W / 2) / PACK - (c % COLS)) * 4), 0, 3),
    swell = (q, x, y, z) => {
      const o = q * 6
      if (x < part[o]) part[o] = x
      if (x > part[o + 1]) part[o + 1] = x
      if (y < part[o + 2]) part[o + 2] = y
      if (y > part[o + 3]) part[o + 3] = y
      if (z < part[o + 4]) part[o + 4] = z
      if (z > part[o + 5]) part[o + 5] = z
    }
  // copy the triangles `idx` (corners in `pos`) into `out` from `at` on, in cell order; returns where each cell starts.
  // squares: within a cell in the order of its squares, and .squares is where each of them starts
  function byCell(idx, pos, out, at, shift = 0, squares = false) {
    const n = idx.length / 3,
      many = squares ? N * SQUARES : N,
      home = new Uint16Array(n),
      from = new Uint32Array(many + 1)
    for (let t = 0; t < n; t++) {
      const a = idx[t * 3] * 3,
        c = cellAt(pos[a], pos[a + 2]),
        q = (home[t] = squares ? squareAt(c, pos[a], pos[a + 2]) : c)
      from[q + 1] += 3
      for (let k = 0; k < 3; k++) {
        const v = idx[t * 3 + k] * 3
        grow(c, pos[v], pos[v + 1], pos[v + 2])
        if (squares) swell(q, pos[v], pos[v + 1], pos[v + 2])
      }
    }
    for (let c = 0; c < many; c++) from[c + 1] += from[c]
    const next = from.slice()
    for (let t = 0; t < n; t++) {
      const o = at + next[home[t]]
      next[home[t]] += 3
      out[o] = idx[t * 3] + shift
      out[o + 1] = idx[t * 3 + 1] + shift
      out[o + 2] = idx[t * 3 + 2] + shift
    }
    for (let c = 0; c <= many; c++) from[c] += at
    if (!squares) return from
    const start = Uint32Array.from({ length: N + 1 }, (_, c) => from[c * SQUARES])
    start.squares = from
    return start
  }
  const gl = renderer.getContext(),
    multi = gl.getExtension('WEBGL_multi_draw'),
    still = new T.Group(),
    free = function () {
      this.array = null
    }
  // a mesh drawn as a list of index stretches: three.js draws the first one and sets everything up, the others
  // follow in one call. `view` is what the camera sees, `cast` what throws shadows into each of the three maps (shades.js)
  function stretches(geo, mat, order) {
    const mesh = new T.Mesh(geo, mat),
      list = () => ({ n: 0, from: new Int32Array(4096), count: new Int32Array(4096) })
    mesh.view = list()
    mesh.cast = [list(), list(), list()]
    const first = (r) => geo.setDrawRange(r.n ? r.from[0] / 4 : 0, r.n ? r.count[0] : 0)
    const rest = (r) => {
      if (r.n < 2) return
      if (multi) multi.multiDrawElementsWEBGL(gl.TRIANGLES, r.count, 1, gl.UNSIGNED_INT, r.from, 1, r.n - 1)
      else for (let i = 1; i < r.n; i++) gl.drawElements(gl.TRIANGLES, r.count[i], gl.UNSIGNED_INT, r.from[i])
    }
    mesh.onBeforeRender = () => first(mesh.view)
    mesh.onAfterRender = () => rest(mesh.view)
    mesh.onBeforeShadow = () => first(mesh.cast[shades.pass])
    mesh.onAfterShadow = () => rest(mesh.cast[shades.pass])
    mesh.frustumCulled = false
    mesh.renderOrder = order
    mesh.receiveShadow = true
    geo.boundingSphere = new T.Sphere()
    still.add(mesh)
    return mesh
  }
  const push = (r, from, to) => {
    if (to <= from) return
    // stretches that follow each other are one
    if (r.n && r.from[r.n - 1] + r.count[r.n - 1] * 4 === from * 4) r.count[r.n - 1] += to - from
    else if (r.n < 4096) {
      r.from[r.n] = from * 4
      r.count[r.n++] = to - from
    }
  }
  const geometry = (attrs, index) => {
    const g = new T.BufferGeometry()
    for (const [k, a] of Object.entries(attrs)) g.setAttribute(k, a)
    g.setIndex(new T.BufferAttribute(index, 1).onUpload(free))
    return g
  }
  // position and colour only: the shading is flat (worked out per pixel), the colour is stored as its square root
  // in 4 bytes, the fourth one saying how much the thing glows at dusk (lamps, lit glass)
  const attributes = (pos, col) => ({
    position: new T.BufferAttribute(pos, 3).onUpload(free),
    color: new T.BufferAttribute(col, 4, true).onUpload(free),
  })
  function material(o, key, base, squared = true) {
    const m = new T.MeshLambertMaterial({ vertexColors: true, flatShading: true, ...o }),
      before = base || m.onBeforeCompile
    m.onBeforeCompile = (sh, r) => {
      before.call(m, sh, r)
      sh.vertexShader = sh.vertexShader.replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(0.0, 1.0, 0.0);')
      if (squared) sh.vertexShader = sh.vertexShader.replace('#include <color_vertex>', '#include <color_vertex>\nvColor.rgb *= vColor.rgb;')
      if (key === 'rail') {
        // (the piece of railing right in front of the camera would hide everything)
        // Traffic signs are never quite dark, and at dusk they shine in the light of your lamps: the less the fourth
        // byte of their colour, the more
        sh.uniforms.uDusk = windowGlow
        sh.fragmentShader = sh.fragmentShader
          .replace('#include <common>', '#include <common>\nuniform float uDusk;')
          .replace('#include <color_fragment>', '#include <color_fragment>\nif (dot(vViewPosition, vViewPosition) < 0.0075) discard;')
          .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * (1.0 - vColor.a) * (0.16 + uDusk * 1.1 / (1.0 + dot(vViewPosition, vViewPosition) * 0.12));')
      }
      if (key === 'details') {
        sh.uniforms.uMurky = murky
        sh.uniforms.uDusk = windowGlow
        sh.uniforms.uGrain = { value: grain }
        sh.uniforms.uGreens = greenInk
        sh.vertexShader = sh.vertexShader
          .replace('#include <common>', '#include <common>\nuniform sampler2D uGreens;\nvarying vec3 vDtl, vCrown;')
          .replace('#include <project_vertex>', `#include <project_vertex>
            vDtl = (modelMatrix * vec4(transformed, 1.0)).xyz;
            vCrown = vec3(0.0);
            // (leaves, what is round, and metal: the number of their colour, and which way the outside looks)
            if (color.a > 0.979 && color.a < 0.998 && abs(color.a - 0.9882) > 0.002) {
              vColor.rgb = texelFetch(uGreens, ivec2(int(color.b * 255.0 + 0.5), 0), 0).rgb;
              vColor.rgb *= vColor.rgb;
              vCrown = vec3(color.r * 2.0 - 1.0, 0.0, color.g * 2.0 - 1.0);
              vCrown.y = 1.0 - abs(vCrown.x) - abs(vCrown.z);
              if (vCrown.y < 0.0) vCrown.xz = (1.0 - abs(vCrown.zx)) * vec2(vCrown.x < 0.0 ? -1.0 : 1.0, vCrown.z < 0.0 ? -1.0 : 1.0);
              vCrown = normalize(vCrown);
            }`)
        sh.fragmentShader = sh.fragmentShader
          .replace('#include <common>', `#include <common>\nuniform float uDusk;\nuniform sampler2D uGrain;\nvarying vec3 vDtl, vCrown;${SUNK}${DRY}`)
          .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nif (vDtl.y < LEVEL_) normal = normalize(mix(normal, (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz, drowned));'.replace('LEVEL_', LEVEL.toFixed(4)))
          .replace('#include <color_fragment>', `#include <color_fragment>\n${GROWN}\nfloat drowned = sunk(dry(vDtl));\ndiffuseColor.rgb = mix(diffuseColor.rgb, ${MURK}, drowned);\nbump *= 1.0 - drowned;${WET('vDtl', 'drowned')}`)
          .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nif ((crowny || vColor.a < 0.986) && dot(vCrown, vCrown) > 0.0) normal = normalize((viewMatrix * vec4(vCrown, 0.0)).xyz);')
          .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n// (a sign with a lamp in it shines in its own colours)\ntotalEmissiveRadiance += vColor.a > 0.002 && vColor.a < 0.006 ? diffuseColor.rgb * uDusk * 0.85 : uDusk * (vColor.a < 0.98 ? 1.0 - vColor.a : 0.0) * vec3(1.0, 0.58, 0.16);')
      }
    }
    m.customProgramCacheKey = () => 'pack-' + key
    return m
  }
  const root = (v) => Math.round(Math.sqrt(clamp(v, 0, 1)) * 255)
  const packed = [floor] // what it stands in for

  // the carpet: every flat layer, the top one first, each in cell order
  const flats = scene.children.filter((m) => m.isMesh && m.userData.flat !== undefined).sort((a, b) => b.userData.flat - a.userData.flat)
  const cv = flats.reduce((n, m) => n + m.geometry.attributes.position.count, 0),
    ci = flats.reduce((n, m) => n + m.geometry.index.count, 0),
    cPos = new Float32Array(cv * 3),
    cCol = new Uint8Array(cv * 4),
    cRd = new Float32Array(cv * 4),
    cIdx = new Uint32Array(ci),
    layers = []
  let v0 = 0,
    i0 = 0
  for (const m of flats) {
    const p = m.geometry.attributes.position.array,
      c = m.geometry.attributes.color?.array,
      n = p.length / 3,
      own = m.material.color,
      rd = m.geometry.attributes.rd?.array
    if (rd) cRd.set(rd, v0 * 4)
    for (let i = 0; i < n; i++) {
      if (!rd) cRd[(v0 + i) * 4 + 3] = KIND.plain
      const o = (v0 + i) * 3
      cPos[o] = p[i * 3]
      cPos[o + 1] = p[i * 3 + 1] + m.position.y
      cPos[o + 2] = p[i * 3 + 2]
      cCol[(v0 + i) * 4] = root(c ? c[i * 3] : own.r)
      cCol[(v0 + i) * 4 + 1] = root(c ? c[i * 3 + 1] : own.g)
      cCol[(v0 + i) * 4 + 2] = root(c ? c[i * 3 + 2] : own.b)
      cCol[(v0 + i) * 4 + 3] = 255
    }
    // (backwards: on the map what comes last lies on top, here the first one to paint a dot keeps it)
    const list = m.geometry.index.array.slice()
    for (let i = 0, j = list.length - 3; i < j; i += 3, j -= 3) for (let k = 0; k < 3; k++) [list[i + k], list[j + k]] = [list[j + k], list[i + k]]
    // (all of it faces up: from a boat below the level of the streets nothing of it is to be seen overhead)
    for (let i = 0; i < list.length; i += 3) {
      const [q, r, t] = [list[i] * 3, list[i + 1] * 3, list[i + 2] * 3]
      if ((p[r + 2] - p[q + 2]) * (p[t] - p[q]) < (p[r] - p[q]) * (p[t + 2] - p[q + 2])) [list[i + 1], list[i + 2]] = [list[i + 2], list[i + 1]]
    }
    layers.push(byCell(list, cPos.subarray(v0 * 3, (v0 + n) * 3), cIdx, i0, v0))
    v0 += n
    i0 += m.geometry.index.count
    packed.push(m)
  }
  // (the first bit of the stencil: this dot is taken; the second one: because the ground is open here, over a canal)
  const mark = { stencilWrite: true, stencilRef: 1, stencilFuncMask: 1, stencilFunc: T.NotEqualStencilFunc },
    cGeo = geometry({ ...attributes(cPos, cCol), rd: new T.BufferAttribute(cRd, 4).onUpload(free) }, cIdx),
    cMat = material({ depthWrite: false, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 2, stencilZPass: T.ReplaceStencilOp, ...mark }, 'carpet', surfaceMaterial().onBeforeCompile),
    // the streets and the railway run over the water, everything else that is flat ends at its bank
    over = flats.filter((m) => m.userData.flat > 0.09 * LV).length,
    carpet = stretches(cGeo, cMat, 2),
    lower = stretches(cGeo, cMat, 2.2)
  // the water that is dug out: walls and banks, the hole in the ground, and two level sheets for each square with water
  const dig = digOut(),
    digIdx = new Uint32Array(dig.idx.length),
    digAt = byCell(dig.idx, dig.pos, digIdx, 0),
    channel = stretches(
      geometry({ ...attributes(dig.pos, dig.col), run: new T.BufferAttribute(dig.run, 1).onUpload(free) }, digIdx),
      material({ side: T.DoubleSide }, 'channel', channelLook),
      0,
    ),
    holeIdx = new Uint32Array(dig.hole.idx.length),
    holeAt = byCell(dig.hole.idx, dig.hole.pos, holeIdx, 0),
    hole = stretches(
      geometry({ position: new T.BufferAttribute(dig.hole.pos, 3).onUpload(free) }, holeIdx),
      new T.MeshBasicMaterial({ side: T.DoubleSide, colorWrite: false, depthWrite: false, stencilZPass: T.ReplaceStencilOp, ...mark, stencilRef: 3 }),
      2.1,
    )
  channel.castShadow = true
  const sheetAt = new Map([...dig.sheets].sort((a, b) => a - b).map((c, i) => [c, i * 6])),
    sheetPos = new Float32Array(sheetAt.size * 24),
    sheetIdx = new Uint32Array(sheetAt.size * 12),
    wetSheets = [BED, LEVEL].map((y, k) => {
      for (const [c, o] of sheetAt) {
        const x = -W / 2 + (c % COLS) * PACK,
          z = -D / 2 + Math.floor(c / COLS) * PACK,
          x1 = min(W / 2, x + PACK),
          z1 = min(D / 2, z + PACK),
          v = (o / 6) * 4 + k * sheetAt.size * 4
        sheetPos.set([x, y, z, x, y, z1, x1, y, z1, x1, y, z], v * 3)
        sheetIdx.set([v, v + 1, v + 2, v, v + 2, v + 3], o + k * sheetAt.size * 6)
        grow(c, x, y, z)
        grow(c, x1, y, z1)
      }
      return k * sheetAt.size * 6
    }),
    sheetGeo = geometry({ position: new T.BufferAttribute(sheetPos, 3) }, sheetIdx),
    // (everywhere but on the flat layers, which leave no depth: 1. The ground does, so what is left are the openings; and
    // from a camera close above the water the ones that are too near to be drawn)
    open = { stencilWrite: true, stencilWriteMask: 0, stencilRef: 1, stencilFunc: T.NotEqualStencilFunc },
    murk = stretches(sheetGeo, murkMaterial(open), 3.1),
    surface = stretches(sheetGeo, surfaceOfWater(open), 10)
  surface.receiveShadow = false

  // the ground: the hills' own triangles, and one flat square of grass per cell
  const hills = scene.children.find((m) => m.userData.hills),
    board = scene.children.find((m) => m.userData.board),
    hp = hills ? hills.geometry.attributes.position.array : new Float32Array(0),
    hc = hills ? hills.geometry.attributes.color.array : hp,
    hn = hp.length / 3,
    all = hills ? hills.geometry.index.array : [],
    up = []
  for (let t = 0; t < all.length; t += 3) if (max(hp[all[t] * 3 + 1], hp[all[t + 1] * 3 + 1], hp[all[t + 2] * 3 + 1]) > 0) up.push(all[t], all[t + 1], all[t + 2])
  const gPos = new Float32Array((hn + N * 4) * 3),
    gCol = new Uint8Array((hn + N * 4) * 4).fill(255),
    gIdx = new Uint32Array(up.length + N * 6),
    grass = board.material.color
  gPos.set(hp)
  for (let i = 0; i < hn * 3; i++) gCol[Math.floor(i / 3) * 4 + (i % 3)] = root(hc[i])
  const rise = byCell(up, gPos, gIdx, 0)
  for (let c = 0; c < N; c++) {
    const x = -W / 2 + (c % COLS) * PACK,
      z = -D / 2 + Math.floor(c / COLS) * PACK,
      x1 = min(W / 2, x + PACK),
      z1 = min(D / 2, z + PACK),
      v = hn + c * 4
    ;[[x, z], [x, z1], [x1, z1], [x1, z]].forEach(([a, b], k) => {
      gPos.set([a, 0, b], (v + k) * 3)
      gCol.set([root(grass.r), root(grass.g), root(grass.b)], (v + k) * 4)
      grow(c, a, 0, b)
    })
    gIdx.set([v, v + 1, v + 2, v, v + 2, v + 3], up.length + c * 6)
  }
  const gGeo = geometry(attributes(gPos, gCol), gIdx)
  // the hills' depth goes in first, so that a road behind a hill stays hidden; their colour comes after the roads
  const ridge = stretches(gGeo, new T.MeshBasicMaterial({ colorWrite: false, polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 8 }), 1)
  const ground = stretches(gGeo, material(mark, 'ground', groundMaterial().onBeforeCompile), 3)
  ground.castShadow = true
  packed.push(board)
  if (hills) packed.push(hills)

  // details: every box, tree and post baked at its place, big things first in each cell, so that a far cell can
  // leave out what would be smaller than a couple of pixels
  const boxes = scene.children.filter((m) => m.isInstancedMesh && !m.userData.moves),
    sources = boxes.filter((m) => !m.geometry.userData.map)
  packed.push(...boxes, ...scene.children.filter((m) => m.userData.mapOnly))
  faceCells.clear()
  solids.clear()
  takeDown()
  const bare = stakes.length
  for (const make of dressing) make()
  dressed = stakes.slice(bare)
  for (const [key, list] of batches) {
    const own = key === glass || key === lamp,
      at = new Float32Array(list.length * 16),
      tint = new Float32Array(list.length * 3)
    list.forEach(([matrix, color], i) => {
      matrix.toArray(at, i * 16)
      color.toArray(tint, i * 3)
    })
    sources.push({ geometry: own ? cube : key, material: own ? key : standard, count: list.length, instanceMatrix: { array: at }, instanceColor: { array: tint } })
  }
  batches.clear()
  sources.forEach(({ geometry, material, count, instanceMatrix, instanceColor }, i) => {
    // (a copy: the map keeps its own bright greens)
    if (geometry.userData.leafy) sources[i] = { geometry, material, count, instanceMatrix, instanceColor: { array: mellow(instanceColor.array.slice()) } }
  })
  const of = (geo) => sources.filter((m) => m.geometry === geo),
    greens = greenery({ crowns: of(leaf), hedges: of(hedge), trunks: of(trunk), flowers: of(blooms) })
  still.add(...greens.meshes)
  const shapes = new Map(),
    // how long, high and wide it is
    extent = (v) =>
      [0, 1, 2].map((k) => {
        let lo = Infinity,
          hi = -Infinity
        for (let i = k; i < v.length; i += 3) (lo = min(lo, v[i])), (hi = max(hi, v[i]))
        return hi - lo
      })
  // metal: which way it looks at each corner of its triangles, round where it bends by less than seventy degrees
  function rounded(p, idx) {
    const at = new Map(),
      keys = [],
      face = [],
      out = new Float32Array(idx.length * 3)
    for (let t = 0; t < idx.length; t += 3) {
      const [a, b, c] = [idx[t] * 3, idx[t + 1] * 3, idx[t + 2] * 3],
        [ux, uy, uz, vx, vy, vz] = [p[b] - p[a], p[b + 1] - p[a + 1], p[b + 2] - p[a + 2], p[c] - p[a], p[c + 1] - p[a + 1], p[c + 2] - p[a + 2]],
        [x, y, z] = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx],
        l = hypot(x, y, z) || 1e-9
      face.push([x / l, y / l, z / l, l])
      for (const i of [a, b, c]) {
        const key = `${Math.round(p[i] * 1e4)},${Math.round(p[i + 1] * 1e4)},${Math.round(p[i + 2] * 1e4)}`
        keys.push(key)
        if (at.has(key)) at.get(key).push(t / 3)
        else at.set(key, [t / 3])
      }
    }
    keys.forEach((key, j) => {
      const own = face[Math.floor(j / 3)]
      let [x, y, z] = [0, 0, 0]
      for (const t of at.get(key)) {
        const f = face[t]
        if (f[0] * own[0] + f[1] * own[1] + f[2] * own[2] < 0.33) continue
        x += f[0] * f[3]
        y += f[1] * f[3]
        z += f[2] * f[3]
      }
      const l = hypot(x, y, z) || 1
      out.set([x / l, y / l, z / l], j * 3)
    })
    return out
  }
  // the corners of a shape without the duplicates that carry texture and normals
  const weld = welder()
  function corners(geo) {
    if (shapes.has(geo)) return shapes.get(geo)
    if (geo.userData.ready) {
      const { position, color } = geo.attributes,
        s = { v: position.array, i: geo.index.array, c: color.array }
      s.size = extent(s.v)
      shapes.set(geo, s)
      return s
    }
    const p = geo.attributes.position.array,
      idx = geo.index ? geo.index.array : [...Array(p.length / 3).keys()],
      own = geo.userData.painted && geo.attributes.color.array, // (the landmarks: a colour for every triangle)
      round = geo.userData.steel && rounded(p, idx),
      s = weld(p, idx, own || null, round || null)
    s.size = extent(s.v)
    shapes.set(geo, s)
    return s
  }
  const small = new T.CylinderGeometry(0.5, 0.5, 1, 10),
    // what is round for the driver: trunks, wider at their foot; masts, legs and rails of steel or bamboo; fruit
    bole = new T.CylinderGeometry(0.5, 0.5, 1, 5, 3, true),
    mast = new T.CylinderGeometry(0.5, 0.5, 1, 6, 1),
    orb = new T.IcosahedronGeometry(0.5, 1),
    // (the poles of the power line are of concrete, and square)
    square = new T.Color(0xb4b0a6),
    // the greens of what has leaves: the packed city keeps their number, and which way the outside of the crown looks
    greensOf = new Map(),
    green = new Uint8Array(256 * 4).fill(255)
  let inks = 0
  {
    const p = bole.attributes.position
    for (let i = 0; i < p.count; i++) {
      const r = [0.86, 0.66, 0.6, 0.3][Math.round((p.getY(i) + 0.5) * 3)]
      p.setXYZ(i, p.getX(i) * r, [-0.5, -0.38, 0.2, 0.5][Math.round((p.getY(i) + 0.5) * 3)], p.getZ(i) * r)
    }
    // (nobody sees a mast from below)
    mast.setIndex([...mast.index.array].slice(0, -18))
  }
  // a landmark is one piece, but put together from hundreds: every part of it by itself, so that from afar only those are
  // drawn that are still to be seen. Parts are what hangs together; the letters of a board stay with each other (airy)
  function split(s, airy) {
    const n = s.v.length / 3,
      up = new Uint32Array(n),
      at = new Map(),
      dot = max(...s.size) / 130000,
      lo = [0, 1, 2].map((k) => {
        let q = Infinity
        for (let i = k; i < s.v.length; i += 3) q = min(q, s.v[i])
        return q
      }),
      find = (i) => {
        while (up[i] !== i) i = up[i] = up[up[i]]
        return i
      }
    for (let i = 0; i < n; i++) {
      const key = (Math.round((s.v[i * 3] - lo[0]) / dot) * 131072 + Math.round((s.v[i * 3 + 1] - lo[1]) / dot)) * 131072 + Math.round((s.v[i * 3 + 2] - lo[2]) / dot),
        j = at.get(key)
      up[i] = j ?? i
      if (j === undefined) at.set(key, i)
    }
    for (let t = 0; t < s.i.length; t += 3) {
      const a = find(s.i[t])
      up[find(s.i[t + 1])] = a
      up[find(s.i[t + 2])] = a
    }
    // (how high most of the letters are)
    let high = 0
    if (airy) {
      const tall = new Map()
      for (let i = 0; i < n; i++) {
        const a = find(i),
          b = tall.get(a) || [Infinity, -Infinity],
          y = s.v[i * 3 + 1]
        tall.set(a, [min(b[0], y), max(b[1], y)])
      }
      const all = [...tall.values()].map(([a, b]) => b - a).sort((a, b) => a - b)
      high = all[Math.floor(all.length * 0.7)]
    }
    const parts = new Map()
    for (let t = 0; t < s.i.length; t += 3) {
      const a = airy ? 0 : find(s.i[t])
      let p = parts.get(a)
      if (!p) parts.set(a, (p = { tris: [], box: [Infinity, -Infinity, Infinity, -Infinity, Infinity, -Infinity] }))
      for (let q = 0; q < 3; q++) {
        const i = s.i[t + q]
        p.tris.push(i)
        for (let k = 0; k < 3; k++) {
          p.box[k * 2] = min(p.box[k * 2], s.v[i * 3 + k])
          p.box[k * 2 + 1] = max(p.box[k * 2 + 1], s.v[i * 3 + k])
        }
      }
    }
    return [...parts.values()].map(({ tris, box: b }) => {
      const own = new Map(),
        part = { v: [], c: [], n: s.n && [], i: [], high, size: [b[1] - b[0], b[3] - b[2], b[5] - b[4]], mid: [(b[0] + b[1]) / 2, (b[2] + b[3]) / 2, (b[4] + b[5]) / 2] }
      for (const i of tris) {
        if (!own.has(i)) {
          own.set(i, own.size)
          for (let k = i * 3; k < i * 3 + 3; k++) {
            part.v.push(s.v[k])
            part.c.push(s.c[k])
            if (s.n) part.n.push(s.n[k])
          }
        }
        part.i.push(own.get(i))
      }
      return part
    })
  }
  const split_ = new Map()
  // which shape stands for it. w, h, d: how wide, high and deep it is
  function shapeFor(m, i, w, h, d) {
    const g = m.geometry,
      wide = max(w, d)
    if (g === trunk) return bole
    if (g === disc && wide < 0.12) return h > wide * 4 && wide < 0.0095 ? mast : small
    if (g === leaf && max(wide, h) < 0.045) return orb
    if (g !== cube || wide > 0.0095 || h < wide * 4 || min(w, d) < wide * 0.8 || m.material === lamp || m.material === glass) return g
    const c = m.instanceColor.array
    return Math.abs(c[i * 3] - square.r) + Math.abs(c[i * 3 + 2] - square.b) < 0.002 ? g : mast
  }
  // big and solid; big; smaller; small; the smallest
  const CLASSES = 5,
    things = []
  // (in each cell: first all big things, square by square, then the smaller ones ...)
  const BINS = N * CLASSES * SQUARES,
    vAt = new Uint32Array(BINS + 1),
    iAt = new Uint32Array(BINS + 1)
  for (const m of sources) {
    const a = m.instanceMatrix.array
    for (let i = 0; i < m.count; i++) {
      const o = i * 16,
        size = [hypot(a[o], a[o + 1], a[o + 2]), hypot(a[o + 4], a[o + 5], a[o + 6]), hypot(a[o + 8], a[o + 9], a[o + 10])],
        half = (Math.abs(a[o + 1]) + Math.abs(a[o + 5]) + Math.abs(a[o + 9])) / 2
      if (m.isInstancedMesh && a[o + 13] + half < -0.02) continue // the underside of the board
      const geo = shapeFor(m, i, ...size),
        shape = corners(geo)
      if (shape.c && shape.i.length > 240) {
        if (!split_.has(geo)) split_.set(geo, split(shape, geo.userData.airy))
        // (the piece is as large in every direction)
        const k = size[0]
        for (const part of split_.get(geo)) {
          const [x, y, z] = part.mid,
            X = a[o] * x + a[o + 4] * y + a[o + 8] * z + a[o + 12],
            Z = a[o + 2] * x + a[o + 6] * y + a[o + 10] * z + a[o + 14],
            [s0, s1] = part.size.map((q) => q * k).sort((p, q) => q - p),
            seen = part.high * k || Math.sqrt(s0 * s1),
            c = cellAt(X, Z),
            solid_ = !part.high && min(part.size[0], part.size[2]) * k > 0.07 && part.size[1] * k > 0.05,
            b = (c * CLASSES + (solid_ ? 0 : seen > 0.05 ? 1 : seen > 0.02 ? 2 : seen > 0.0095 || part.high ? 3 : 4)) * SQUARES + squareAt(c, X, Z) - c * SQUARES
          vAt[b + 1] += part.v.length / 3
          iAt[b + 1] += part.i.length
          things.push([m, i, b, part, null])
        }
        things.push([m, i, -1, shape, shape])
        continue
      }
      const [s0, s1] = size.sort((p, q) => q - p),
        seen = Math.sqrt(s0 * s1),
        [bx, by, bz] = shape.size,
        solid_ = !m.geometry.userData.leafy && min(Math.abs(a[o]) * bx + Math.abs(a[o + 4]) * by + Math.abs(a[o + 8]) * bz, Math.abs(a[o + 2]) * bx + Math.abs(a[o + 6]) * by + Math.abs(a[o + 10]) * bz) > 0.07 && Math.abs(a[o + 1]) * bx + Math.abs(a[o + 5]) * by + Math.abs(a[o + 9]) * bz > 0.05,
        c = cellAt(a[o + 12], a[o + 14]),
        k = (c * CLASSES + (solid_ ? 0 : seen > 0.05 ? 1 : seen > 0.02 ? 2 : seen > 0.0095 ? 3 : 4)) * SQUARES + squareAt(c, a[o + 12], a[o + 14]) - c * SQUARES
      vAt[k + 1] += shape.v.length / 3
      iAt[k + 1] += shape.i.length
      things.push([m, i, k, shape, shape])
    }
  }
  for (let k = 0; k < BINS; k++) {
    vAt[k + 1] += vAt[k]
    iAt[k + 1] += iAt[k]
  }
  const dPos = new Float32Array(vAt[BINS] * 3),
    dCol = new Uint8Array(vAt[BINS] * 4),
    dIdx = new Uint32Array(iAt[BINS]),
    vNext = vAt.slice(),
    iNext = iAt.slice(),
    glow = new Map([[lamp, 0], [glass, 110]]),
    // (the number of a colour: that of one which looks the same, if there is one. When the list is full, the nearest one)
    shadeOf = (r, g, b) => {
      const key = (r << 16) | (g << 8) | b
      if (!greensOf.has(key)) {
        let best = 0,
          far = Infinity
        for (let k = 0; k < inks; k++) {
          const d = max(Math.abs(green[k * 4] - r), Math.abs(green[k * 4 + 1] - g), Math.abs(green[k * 4 + 2] - b))
          if (d < far) [best, far] = [k, d]
        }
        if (far > 1 && inks < 256) green.set([r, g, b], (best = inks++) * 4)
        greensOf.set(key, best)
      }
      return greensOf.get(key)
    },
    // (which way it looks there, folded into two numbers)
    fold = (at, nx, ny, nz, shade) => {
      const l = Math.abs(nx) + Math.abs(ny) + Math.abs(nz) || 1
      nx /= l
      nz /= l
      if (ny < 0) [nx, nz] = [(1 - Math.abs(nz)) * (nx < 0 ? -1 : 1), (1 - Math.abs(nx)) * (nz < 0 ? -1 : 1)]
      dCol[at] = Math.round((nx * 0.5 + 0.5) * 255)
      dCol[at + 1] = Math.round((nz * 0.5 + 0.5) * 255)
      dCol[at + 2] = shade
    }
  // (whole: what is solid of it, once for all its parts)
  for (const [m, i, k, shape, whole] of things) {
    const a = m.instanceMatrix.array,
      c = m.instanceColor.array,
      o = i * 16
    if (whole) solids.thing(m.geometry, a, o, whole)
    if (k < 0) continue
    const cell = Math.floor(k / (CLASSES * SQUARES)),
      square = cell * SQUARES + (k % SQUARES),
      v = vNext[k],
      n = shape.v.length / 3,
      tint = m.material.color,
      r = root(c[i * 3] * tint.r),
      g = root(c[i * 3 + 1] * tint.g),
      b = root(c[i * 3 + 2] * tint.b),
      e = glow.get(m.material) ?? (m.geometry.userData.lit ? 1 : m.geometry.userData.steel ? 250 : shape === shapes.get(mast) || shape === shapes.get(orb) ? 251 : m.geometry.userData.leafy && c[i * 3 + 1] > c[i * 3] * 1.1 ? (m.geometry === hedge ? 253 : 254) : m.geometry === trunk ? 252 : 255),
      leafy = e === 254 || e === 253 || e === 251,
      // (the leaves of leaves.js lie over the crowns: what is under them is a little smaller than the whole)
      core = e === 254 ? 0.88 : 1,
      // (1 over the square of how long, high and wide it is)
      [i0, i1, i2] = [0, 4, 8].map((q) => 1 / (a[o + q] ** 2 + a[o + q + 1] ** 2 + a[o + q + 2] ** 2))
    const shade = leafy ? shadeOf(r, g, b) : 0
    for (let q = 0; q < n; q++) {
      const x = shape.v[q * 3] * core,
        y = shape.v[q * 3 + 1] * core,
        z = shape.v[q * 3 + 2] * core,
        X = a[o] * x + a[o + 4] * y + a[o + 8] * z + a[o + 12],
        Y = a[o + 1] * x + a[o + 5] * y + a[o + 9] * z + a[o + 13],
        Z = a[o + 2] * x + a[o + 6] * y + a[o + 10] * z + a[o + 14],
        w = v + q
      dPos[w * 3] = X
      dPos[w * 3 + 1] = Y
      dPos[w * 3 + 2] = Z
      dCol[w * 4] = shape.c ? root(shape.c[q * 3]) : r
      dCol[w * 4 + 1] = shape.c ? root(shape.c[q * 3 + 1]) : g
      dCol[w * 4 + 2] = shape.c ? root(shape.c[q * 3 + 2]) : b
      dCol[w * 4 + 3] = e
      if (leafy) {
        fold(w * 4, a[o] * x * i0 + a[o + 4] * y * i1 + a[o + 8] * z * i2, a[o + 1] * x * i0 + a[o + 5] * y * i1 + a[o + 9] * z * i2, a[o + 2] * x * i0 + a[o + 6] * y * i1 + a[o + 10] * z * i2, shade)
      } else if (shape.n) {
        const [nx, ny, nz] = [shape.n[q * 3], shape.n[q * 3 + 1], shape.n[q * 3 + 2]]
        fold(w * 4, a[o] * nx + a[o + 4] * ny + a[o + 8] * nz, a[o + 1] * nx + a[o + 5] * ny + a[o + 9] * nz, a[o + 2] * nx + a[o + 6] * ny + a[o + 10] * nz, shadeOf(dCol[w * 4], dCol[w * 4 + 1], dCol[w * 4 + 2]))
      }
      grow(cell, X, Y, Z)
      swell(square, X, Y, Z)
    }
    vNext[k] += n
    const at = iNext[k]
    for (let q = 0; q < shape.i.length; q++) dIdx[at + q] = v + shape.i[q]
    iNext[k] += shape.i.length
  }
  greenInk.value = new T.DataTexture(green, 256, 1)
  greenInk.value.needsUpdate = true
  const details = stretches(geometry(attributes(dPos, dCol), dIdx), material({}, 'details'), 0)
  details.castShadow = true

  // the railings at the water and the traffic signs: a mesh of their own, some of it breaks
  const rail = buildFences(),
    signs = bakeSigns(rail.pos.length / 3),
    both = (a, b) => {
      const all = new a.constructor(a.length + b.length)
      all.set(a)
      all.set(b, a.length)
      return all
    },
    railPos = both(rail.pos, signs.pos),
    standing = both(rail.idx, signs.far),
    railIdx = new Uint32Array(standing.length + signs.near.length),
    railAt = byCell(standing, railPos, railIdx, 0),
    wordAt = byCell(signs.near, railPos, railIdx, standing.length), // (what is painted on the signs)
    railing = (fenceSpot = stretches(geometry({ ...attributes(railPos, both(rail.col, signs.col)), position: new T.BufferAttribute(railPos, 3).setUsage(T.DynamicDrawUsage) }, railIdx), material({}, 'rail'), 0))
  railing.castShadow = true

  // buildings: the same corners, a list of their own. The walls with an open garage in them (garages.js) come last: up close
  // they are drawn anew, with what sticks out of the fronts, and from afar the gate is shut
  const src = scene.children.find((m) => m.geometry?.attributes.wt),
    all_ = src.geometry.index.array,
    hPos = src.geometry.attributes.position.array,
    opened = garages.open(src.geometry),
    gates = new Uint32Array(opened.length * 6),
    rest = new Uint32Array(all_.length - gates.length),
    hIdx = new Uint32Array(all_.length)
  opened.forEach((t, i) => {
    const t0 = i ? opened[i - 1] + 6 : 0
    gates.set(all_.subarray(t, t + 6), i * 6)
    rest.set(all_.subarray(t0, t), t0 - i * 6)
  })
  rest.set(all_.subarray(opened.length ? opened.at(-1) + 6 : 0), (opened.length ? opened.at(-1) + 6 : 0) - gates.length)
  const hAt = byCell(rest, hPos, hIdx, 0, 0, true),
    gateAt = byCell(gates, hPos, hIdx, rest.length)
  yards.start(src.geometry, garages.all())
  goods.start()
  packed.push(src)
  const houses = stretches(geometry(src.geometry.attributes, hIdx), material({ side: T.DoubleSide }, 'houses', src.material.onBeforeCompile, false), 0)
  houses.castShadow = true

  // what sticks out of the fronts (in the walls' own material), and the wires
  const partIdx = new Uint32Array(hung.f),
    own = (a, n, norm) => new T.BufferAttribute(a, n, norm).onUpload(free),
    partAt = byCell(hung.idx.subarray(0, hung.f), hung.pos, partIdx, 0, 0, true),
    parts = stretches(
      geometry({ position: own(hung.pos.slice(0, hung.v * 3), 3), color: own(hung.col.slice(0, hung.v * 3), 3, true), wl: own(hung.wl.slice(0, hung.v * 2), 2), wt: own(hung.wt.slice(0, hung.v * 4), 4) }, partIdx),
      houses.material,
      0,
    )
  parts.castShadow = true
  hung.start(1)
  const linePos = Float32Array.from(wires.pos),
    lineIdx = new Uint32Array(wires.idx.length),
    lineAt = byCell(wires.idx, linePos, lineIdx, 0),
    lines = stretches(geometry({ position: own(linePos, 3), run: own(Int8Array.from(wires.run), 4, true), thick: own(Float32Array.from(wires.thick), 1) }, lineIdx), wireMaterial(), 6)
  lines.receiveShadow = false
  for (const key of Object.keys(wires)) wires[key] = []

  scene.add(still)
  still.visible = false
  still.updateMatrixWorld(true)
  still.matrixWorldAutoUpdate = false

  // the cells in view: inside the camera's pyramid and nearer than the end of the fog, sorted from near to far
  const pyramid = new T.Frustum(),
    m4 = new T.Matrix4(),
    cells = [],
    dist = new Float32Array(N)
  const every = [houses, carpet, lower, hole, ridge, ground, details, parts, lines, channel, murk, surface, railing],
    outside = (a, o) => {
      for (const { normal: n, constant } of pyramid.planes)
        if ((n.x > 0 ? a[o + 1] : a[o]) * n.x + (n.y > 0 ? a[o + 3] : a[o + 2]) * n.y + (n.z > 0 ? a[o + 5] : a[o + 4]) * n.z + constant < 0) return true
      return false
    },
    // the things of one square of a cell: big ones, smaller ones, the smallest
    small_ = (list, c, q, classes) => {
      for (let k = 0; k < classes; k++) {
        const b = (c * CLASSES + k) * SQUARES + q
        push(list, iAt[b], iAt[b + 1])
      }
    },
    big_ = (list, c, classes) => push(list, iAt[c * CLASSES * SQUARES], iAt[(c * CLASSES + classes) * SQUARES])
  function look(cam, fine = 1) {
    m4.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)
    pyramid.setFromProjectionMatrix(m4)
    const { x, z } = cam.position,
      far = cam.far,
      [near, mid] = shades.maps,
      cl = (v, n) => clamp(Math.floor(v / PACK), 0, n - 1)
    cells.length = 0
    for (const m of every) m.view.n = m.cast[0].n = m.cast[1].n = 0
    waterClock.value = time
    lines.material.uniforms.uDot.value = 1 / lens.high
    // things reach over the edge of their cell: look one cell further than the distance itself
    for (let j = cl(z - far + D / 2 - PACK, ROWS); j <= cl(z + far + D / 2 + PACK, ROWS); j++)
      for (let i = cl(x - far + W / 2 - PACK, COLS); i <= cl(x + far + W / 2 + PACK, COLS); i++) {
        const c = j * COLS + i,
          o = c * 6,
          dx = max(box[o] - x, 0, x - box[o + 1]),
          dz = max(box[o + 4] - z, 0, z - box[o + 5]),
          d = hypot(dx, dz)
        if (d > far) continue
        // the shadows: square by square, whatever stands between the sun and one of the two maps near you
        if (d < 12 && shades.holds(mid, box, o)) {
          const by = shades.holds(near, box, o)
          for (let q = 0; q < SQUARES; q++) {
            const s = c * SQUARES + q
            if (part[s * 6] > part[s * 6 + 1] || !shades.holds(mid, part, s * 6)) continue
            const close = by && shades.holds(near, part, s * 6),
              H = hAt.squares,
              P = partAt.squares
            push(houses.cast[1], H[s], H[s + 1])
            push(parts.cast[1], P[s], P[s + 1])
            // (nothing smaller than a metre, but where the map is sharp; the smallest only right where you are)
            small_(details.cast[1], c, q, 3)
            if (!close) continue
            push(houses.cast[0], H[s], H[s + 1])
            push(parts.cast[0], P[s], P[s + 1])
            small_(details.cast[0], c, q, hypot(max(part[s * 6] - x, 0, x - part[s * 6 + 1]), max(part[s * 6 + 4] - z, 0, z - part[s * 6 + 5])) < 0.7 ? 5 : 4)
          }
          for (let k = by ? 0 : 1; k < 2; k++) {
            if (d > 7) push(houses.cast[k], gateAt[c], gateAt[c + 1])
            push(ground.cast[k], rise[c], rise[c + 1])
            push(channel.cast[k], digAt[c], digAt[c + 1])
            push(railing.cast[k], railAt[c], railAt[c + 1])
          }
        }
        if (outside(box, o)) continue
        dist[c] = d
        cells.push(c)
      }
    // the flat layers do not hide each other: in the order they are stored, so that neighbours join up
    layers.forEach((at, i) => {
      for (const c of cells) push(i < over ? carpet.view : lower.view, at[c], at[c + 1])
    })
    for (const c of cells) {
      push(hole.view, holeAt[c], holeAt[c + 1])
      const o = sheetAt.get(c)
      if (o === undefined) continue
      push(murk.view, wetSheets[0] + o, wetSheets[0] + o + 6)
      push(surface.view, wetSheets[1] + o, wetSheets[1] + o + 6)
    }
    for (const c of cells) push(ridge.view, rise[c], rise[c + 1])
    for (const c of cells) push(ground.view, up.length + c * 6, up.length + c * 6 + 6)
    for (const c of cells) push(ground.view, rise[c], rise[c + 1])
    cells.sort((p, q) => dist[p] - dist[q])
    for (const c of cells) {
      if (dist[c] < PACK) {
        // where the camera stands and next to it: only the squares in view, and the smallest things only near by
        for (let q = 0; q < SQUARES; q++) {
          const s = c * SQUARES + q,
            o = s * 6
          if (part[o] > part[o + 1] || outside(part, o)) continue
          push(houses.view, hAt.squares[s], hAt.squares[s + 1])
          push(parts.view, partAt.squares[s], partAt.squares[s + 1])
          const near = hypot(max(part[o] - x, 0, x - part[o + 1]), max(part[o + 4] - z, 0, z - part[o + 5]))
          small_(details.view, c, q, near < 3.5 * fine ? 5 : near < 6 * fine ? 4 : 3)
        }
      } else {
        push(houses.view, hAt[c], hAt[c + 1])
        big_(details.view, c, dist[c] < 8 * fine ? 4 : dist[c] < 15 * fine ? 3 : 2)
        if (dist[c] < 7 * fine) push(parts.view, partAt[c], partAt[c + 1])
      }
      if (dist[c] >= 7 * fine) push(houses.view, gateAt[c], gateAt[c + 1])
      push(channel.view, digAt[c], digAt[c + 1])
      if (dist[c] < 9 * fine) push(railing.view, railAt[c], railAt[c + 1])
      if (dist[c] < 4 * fine) push(railing.view, wordAt[c], wordAt[c + 1])
      if (dist[c] < 10 * fine) push(lines.view, lineAt[c], lineAt[c + 1])
    }
    greens.look(cam, fine)
    yards.look(cam, fine)
    goods.look(cam)
    ridge.visible = ridge.view.n > 0
    parts.visible = parts.view.n > 0
    lines.visible = lines.view.n > 0
    for (const m of [hole, murk, surface, channel, railing]) m.visible = m.view.n > 0
    return cells.length
  }
  pack = {
    still,
    look,
    // what the little camera of mirrors.js sees of the town: houses, streets, what is big
    mirrored(cam) {
      m4.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)
      pyramid.setFromProjectionMatrix(m4)
      const { x, z } = cam.position,
        far = cam.far,
        cl = (v, n) => clamp(Math.floor(v / PACK), 0, n - 1),
        all = [houses, parts, details, carpet, lower, ridge, ground]
      for (const m of all) m.view.n = 0
      cells.length = 0
      for (let j = cl(z - far + D / 2, ROWS); j <= cl(z + far + D / 2, ROWS); j++)
        for (let i = cl(x - far + W / 2, COLS); i <= cl(x + far + W / 2, COLS); i++) {
          const c = j * COLS + i,
            o = c * 6
          if (outside(box, o)) continue
          const d = hypot(max(box[o] - x, 0, x - box[o + 1]), max(box[o + 4] - z, 0, z - box[o + 5]))
          cells.push(c)
          push(houses.view, hAt[c], hAt[c + 1])
          push(houses.view, gateAt[c], gateAt[c + 1])
          big_(details.view, c, d < 3 ? 2 : 1)
          if (d < 2) push(parts.view, partAt[c], partAt[c + 1])
          push(ridge.view, rise[c], rise[c + 1])
        }
      layers.forEach((at, i) => {
        for (const c of cells) push(i < over ? carpet.view : lower.view, at[c], at[c + 1])
      })
      for (const c of cells) push(ground.view, up.length + c * 6, up.length + c * 6 + 6)
      for (const c of cells) push(ground.view, rise[c], rise[c + 1])
      return all.filter((m) => m.view.n)
    },
    // and what the water mirrors: houses, trees, the walls of the canal, railings; boats, and whoever sits in them
    above(cam) {
      m4.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)
      pyramid.setFromProjectionMatrix(m4)
      const { x, z } = cam.position,
        far = cam.far,
        cl = (v, n) => clamp(Math.floor(v / PACK), 0, n - 1),
        all = [houses, parts, details, channel, railing]
      for (const m of all) m.view.n = 0
      for (let j = cl(z - far + D / 2, ROWS); j <= cl(z + far + D / 2, ROWS); j++)
        for (let i = cl(x - far + W / 2, COLS); i <= cl(x + far + W / 2, COLS); i++) {
          const c = j * COLS + i,
            o = c * 6
          if (outside(box, o)) continue
          const d = hypot(max(box[o] - x, 0, x - box[o + 1]), max(box[o + 4] - z, 0, z - box[o + 5]))
          push(houses.view, hAt[c], hAt[c + 1])
          push(houses.view, gateAt[c], gateAt[c + 1])
          big_(details.view, c, d < 1 ? 3 : 2)
          if (d < 1.5) push(parts.view, partAt[c], partAt[c + 1])
          push(channel.view, digAt[c], digAt[c + 1])
          if (d < 3) push(railing.view, railAt[c], railAt[c + 1])
        }
      const list = all.filter((m) => m.view.n)
      for (const k of kinds) if (k.boat) for (const p of k.shown) if (p.m.visible) list.push(p.m)
      for (const { m } of figures.lists.flat()) if (m.visible) list.push(m)
      if (riders.paddles.p.m.visible) list.push(riders.paddles.p.m)
      if (flares.visible) list.push(flares)
      return list
    },
    // the wide map of the shadows: which cells of the town throw one into it, and some of them to be drawn next (solid:
    // only houses and what is as massive)
    under(map) {
      const list = []
      for (let c = 0; c < N; c++) if (box[c * 6] <= box[c * 6 + 1] && shades.holds(map, box, c * 6)) list.push(c)
      return list
    },
    shadow(list, from, to, solid) {
      for (const m of every) m.cast[2].n = 0
      for (const c of list.slice(from, to)) {
        push(houses.cast[2], hAt[c], hAt[c + 1])
        push(houses.cast[2], gateAt[c], gateAt[c + 1])
        big_(details.cast[2], c, solid ? 1 : 2)
        if (!solid) push(ground.cast[2], rise[c], rise[c + 1])
      }
    },
    // the meshes it stands in for leave the scene, so that nothing walks through them every frame either
    use(on) {
      for (const m of packed) on ? scene.remove(m) : scene.add(m)
      still.visible = on
    },
    drop() {
      scene.remove(still)
      for (const m of still.children) m.geometry.dispose()
    },
    meshes: { houses, details, carpet, lower, hole, ridge, ground, parts, lines, channel, murk, surface, railing },
    cells: () => cells.length,
  }
}
