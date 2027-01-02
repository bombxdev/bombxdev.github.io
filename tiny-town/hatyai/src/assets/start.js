// ---- where to start driving: a map of the town to tap on, the places everybody knows, and what to drive ----
// openStart(seat) shows it. seat: how drive.js uses it: { at: the point you look at, or null; ride: what you drove last;
// near(x, z): the lane next to a point, as { x, z, h, y, ri }; go(place, ride); shut(): it is closed again }
const RIDES = [['sedan', 'เก๋ง'], ['pickup', 'กระบะ'], ['bike', 'มอเตอร์ไซค์'], ['tuktuk', 'ตุ๊กตุ๊ก'], ['songthaew', 'สองแถว'], ['longtail', 'เรือหางยาว']],
  MAPINK = {
    beyond: '#e6ddc5', land: '#f5f0de', park: '#d9e6bf', house: '#e3dbc6', water: '#a5d1e6', bank: '#79b3cf', sail: '#4aa7d2', pier: '#0f5f86', rail: '#8d8778',
    minor: ['#cfc5aa', '#ffffff'], mid: ['#bfb28e', '#ffffff'], major: ['#cf9a35', '#ffe092'], text: '#193c39', street: '#6b5f45', canal: '#1f6f93',
  }
let startEl = null, // the panel, made when it is first asked for,
  startMap = null, // its map,
  startSeat = null, // who asked for it (while it is open),
  chosen = null // and what is chosen: { x, z, h, y, ri, name, spot }
// a start from which you see a place: on a street that leads towards it or passes by, a little way off, further from a
// large building; rather on a street with traffic than in a lane. from: the plan knows a good one, [x, z, heading], and
// perhaps what of the place should be in the picture, see: [x, z]. look: how far to the left (+) or right that is
function approach(x, z, from = null, see = null) {
  const home = buildingAt(x, z),
    l = town.landmarks.find((l) => l.at[0] === x && l.at[1] === z),
    // (a sight that the plan alone describes, a gate or a pillar, has no square of its own)
    size = home ? hypot(home.x1 - home.x0, home.z1 - home.z0) / 2 : (max(...(KINDS[l?.kind]?.plaza || [0])) * (l?._k || 1)) / 2,
    // (what you should see of it: its upper part)
    ground = hillAt(x, z),
    aim = mix(ground, l?._top ?? home?.top ?? ground + (l ? (tall[l.kind] || 5) * (l._k || 1) : 0.2), 0.8),
    ideal = 1.4 + 0.8 * size,
    REACH = ideal + 2.4,
    taken = lanes.flatMap((ln) => ln.cars.filter((q) => q.car.visible).map((q) => q.car.o.position)).filter((p) => hypot(p.x - x, p.z - z) < REACH + 1)
  let best = null
  for (const [ri, road] of roads.entries()) {
    const b = (road.box ||= boxOf(road)),
      one = town.roadOneway?.[ri]
    if (road.length < 1 || (!from && bazaar.walk.has(ri)) || b[0] - REACH > x || b[1] + REACH < x || b[2] - REACH > z || b[3] + REACH < z) continue
    for (const side of one ? [-1] : [-1, 1])
      for (let n = 0.35; n < road.length - 0.3; n += 0.2) {
        const [u, w, a] = road.at(n, bazaar.berth(ri, side, n)),
          h = side < 0 ? a : wrapped(a + PI),
          dx = x - u,
          dz = z - w,
          far = hypot(dx, dz),
          look = wrapped((see ? atan2(w - see[1], see[0] - u) : atan2(-dz, dx)) - h),
          off = Math.abs(look),
          away = from ? hypot(u - from[0], w - from[1]) : 0
        if (from ? away > 0.7 || Math.abs(wrapped(h - from[2])) > 0.6 : far < 0.6 + size * 0.6 || far > REACH || off > 1.75) continue
        const up = lift[ri](n),
          y = roadY(u, w) + up + 0.15 * LV
        let cost = from ? away : Math.abs(far - ideal) * 0.8 + 0.7 * off + (busy(ri) ? 0 : 1.1)
        if ((best && best.cost <= cost) || solid(u, w, true, y, up > STEP_UP)) continue
        // what stands in the way of the view
        if (!from) {
          let hid = 0
          for (let t = 0.06 / far; t < 1; t += 0.06 / far) {
            const f = buildingAt(u + dx * t, w + dz * t)
            if (f && f !== home && f.top > mix(y + 0.1, aim, t)) hid++
          }
          if (hid) cost += min(1.8, 0.8 + 0.1 * hid)
          if (best && best.cost <= cost) continue
        }
        // no post or tree right before your eyes: they are behind you, turned to the place (drive.js, enter)
        const view = h + Math.sign(look) * max(0, off - 0.45 * Math.atan((0.577 * innerWidth) / innerHeight))
        for (let t = 0.05; t < 0.21; t += 0.02)
          if (stakeNear(u - t * cos(view), w + t * sin(view), 0.018)) {
            cost += 0.3
            break
          }
        if (best && best.cost <= cost) continue
        // not on top of another car, nor right in front of one; on a spot that the plan has chosen they make room
        // (traffic.js, makeWay)
        const [c, q] = [cos(h), sin(h)]
        const full = taken.some((p) => Math.abs((p.x - u) * q + (p.z - w) * c) < 0.09 && Math.abs((p.x - u) * c - (p.z - w) * q + 0.16) < 0.44 && Math.abs(p.y - y) < 0.06)
        if (full && !from) continue
        if (full) cost += 0.6
        if (!best || best.cost > cost) best = { x: u, z: w, h, y, ri, look, cost, full }
      }
  }
  return best
}
// the places in the list: those the plan names (town.starts), or else its landmarks, the sights first
function startSpots() {
  const sights = town.landmarks.filter((l) => l.name && !l.inset && l.kind !== 'school').sort((a, b) => !!a.cat - !!b.cat)
  return (town.starts?.length ? town.starts : sights).map((l) => ({ name: l.name, x: l.at[0], z: l.at[1], from: l.from, see: l.see }))
}
// ---- the map: drawn as lines and surfaces for the size it has on the screen, so it is sharp however close you look ----
function makeStartMap(el) {
  const g = el.getContext('2d'),
    CELL_ = 10,
    whole = { water: new Path2D(), rails: new Path2D(), parks: new Path2D(), pools: new Path2D() },
    byWidth = new Map(), // the busy streets: class|width -> path
    cells = new Map(), // the small ones and the houses by square: made when they come into view
    square = (i, j) => {
      const k = cellKey(i, j)
      if (!cells.has(k)) cells.set(k, { roads: [], houses: [], minor: null, built: null })
      return cells.get(k)
    },
    trace = (path, road) => {
      const [p] = road.parts
      path.moveTo(p.x, p.z)
      for (const q of road.parts) path.lineTo(q.x + q.l * q.c, q.z - q.l * q.s)
    },
    fill = (path, pts) => {
      pts.forEach(([x, z], i) => (i ? path.lineTo(x, z) : path.moveTo(x, z)))
      path.closePath()
    }
  roads.forEach((road, ri) => {
    if (!busy(ri)) {
      for (const p of road.parts)
        for (const t of [0, 0.5, 1]) {
          const c = square(Math.floor((p.x + p.l * p.c * t) / CELL_), Math.floor((p.z - p.l * p.s * t) / CELL_))
          if (c.roads.at(-1) !== road) c.roads.push(road)
        }
      return
    }
    const cls = (town.roadClass?.[ri] || 'major') === 'major' ? 'major' : 'mid',
      key = cls + '|' + roadW(ri)[1].toFixed(2)
    if (!byWidth.has(key)) byWidth.set(key, new Path2D())
    trace(byWidth.get(key), road)
  })
  for (const f of outlines) if (!f.post) square(Math.floor((f.x0 + f.x1) / 2 / CELL_), Math.floor((f.z0 + f.z1) / 2 / CELL_)).houses.push(f)
  const canals = rivers.map((r, i) => {
    const p = new Path2D()
    trace(p, r)
    return [p, riverW(i)[0]]
  })
  for (const { points, holes } of pools) for (const ring of [points, ...(holes || [])]) fill(whole.pools, ring)
  // (where a boat can go)
  whole.sail = courses.map((c) => {
    const p = new Path2D()
    for (let n = 0; n <= c.L; n += 0.4) p[n ? 'lineTo' : 'moveTo'](...c.river.at(c.from + n).slice(0, 2))
    return [p, c.wide * 0.8]
  })
  for (const { kind, points } of town.grounds || []) if (!['yard', 'brick', 'tar', 'lot'].includes(kind)) fill(whole.parks, points)
  for (const r of rails) trace(whole.rails, r)
  // the hills: greener and shaded as they rise
  let hills = null
  if (TR) {
    const step = 1.5,
      nx = Math.ceil(W / step),
      nz = Math.ceil(D / step)
    hills = document.createElement('canvas')
    hills.width = nx
    hills.height = nz
    const h = hills.getContext('2d'),
      im = h.createImageData(nx, nz)
    for (let j = 0; j < nz; j++)
      for (let i = 0; i < nx; i++) {
        const x = (i + 0.5) * step - W / 2,
          z = (j + 0.5) * step - D / 2,
          y = hillAt(x, z),
          lit = clamp((hillAt(x + step, z + step) - hillAt(x - step, z - step)) * 0.09, -0.16, 0.16),
          a = clamp(y / 1.6, 0, 1),
          o = (j * nx + i) * 4,
          c = [mix(245, 178, a), mix(240, 205, a), mix(222, 142, a)]
        for (let k = 0; k < 3; k++) im.data[o + k] = c[k] * (1 + lit * a)
        im.data[o + 3] = 255
      }
    h.putImageData(im, 0, 0)
  }
  const main = new Set((town.roadNames || []).filter((n, ri) => n && busy(ri))),
    streetNames = labels.filter((l) => l.cat === 'road' && main.has(l.name)),
    laneNames = labels.filter((l) => l.cat === 'road' && !main.has(l.name)),
    canalNames = labels.filter((l) => l.cat === 'water' && l.name),
    map = { el, g, x: 0, z: 0, k: 4, w: 1, h: 1, min: 1, spots: [], pin: null, going: null }
  map.fit = () => {
    const r = el.parentNode.getBoundingClientRect()
    if (!r.width || !r.height) return false
    map.w = r.width
    map.h = r.height
    map.min = min(map.w / (W + 6), map.h / (D + 6))
    return true
  }
  // how the town moves under the finger: never out of sight
  map.look = (x, z, k = map.k) => {
    map.k = clamp(k, map.min, 170)
    const u = max(0, W / 2 - map.w / map.k / 2 + 2),
      v = max(0, D / 2 - map.h / map.k / 2 + 2)
    map.x = clamp(x, -u, u)
    map.z = clamp(z, -v, v)
    map.want()
  }
  map.glide = (x, z, k = map.k) => {
    map.going = { from: [map.x, map.z, Math.log(map.k)], to: [x, z, Math.log(clamp(k, map.min, 170))], t0: performance.now() }
    map.want()
  }
  map.want = () => {
    if (map.asked) return
    map.asked = true
    requestAnimationFrame(() => {
      map.asked = false
      if (startSeat || map.open) map.draw()
    })
  }
  const text = (s, x, y, size, ink, { weight = 700, halo = '#fffdf3', slant = '' } = {}) => {
    g.font = `${slant} ${weight} ${size}px "Sarabun", "Leelawadee UI", "Thonburi", system-ui, sans-serif`
    g.lineWidth = 3.5
    g.lineJoin = 'round'
    g.strokeStyle = halo
    g.strokeText(s, x, y)
    g.fillStyle = ink
    g.fillText(s, x, y)
  }
  map.draw = () => {
    if (!map.fit()) return
    if (map.going) {
      const { from, to, t0 } = map.going,
        f = clamp((performance.now() - t0) / 480, 0, 1),
        e = 1 - (1 - f) ** 3
      map.look(mix(from[0], to[0], e), mix(from[1], to[1], e), Math.exp(mix(from[2], to[2], e)))
      if (f === 1) map.going = null
    }
    const { w, h, k } = map,
      dpr = min(2.5, devicePixelRatio || 1)
    if (el.width !== Math.round(w * dpr) || el.height !== Math.round(h * dpr)) {
      el.width = Math.round(w * dpr)
      el.height = Math.round(h * dpr)
    }
    g.setTransform(dpr, 0, 0, dpr, 0, 0)
    g.fillStyle = MAPINK.beyond
    g.fillRect(0, 0, w, h)
    g.translate(w / 2, h / 2)
    g.scale(k, k)
    g.translate(-map.x, -map.z)
    g.imageSmoothingEnabled = true
    g.imageSmoothingQuality = 'high'
    if (hills) g.drawImage(hills, -W / 2, -D / 2, W, D)
    else {
      g.fillStyle = MAPINK.land
      g.fillRect(-W / 2, -D / 2, W, D)
    }
    g.save()
    g.beginPath()
    g.rect(-W / 2, -D / 2, W, D)
    g.clip()
    g.lineCap = g.lineJoin = 'round'
    g.fillStyle = MAPINK.park
    g.fill(whole.parks)
    const px = 1 / k,
      [x0, x1, z0, z1] = [map.x - w / 2 / k, map.x + w / 2 / k, map.z - h / 2 / k, map.z + h / 2 / k],
      seen = []
    if (k > 6.5) {
      for (let i = Math.floor(x0 / CELL_) - 1; i <= Math.floor(x1 / CELL_) + 1; i++)
        for (let j = Math.floor(z0 / CELL_) - 1; j <= Math.floor(z1 / CELL_) + 1; j++) {
          const c = cells.get(cellKey(i, j))
          if (c) seen.push(c)
        }
    }
    if (k > 24) {
      g.fillStyle = MAPINK.house
      for (const c of seen) {
        if (!c.built) {
          c.built = new Path2D()
          for (const f of c.houses) fill(c.built, f.plan || f.pts)
        }
        g.fill(c.built)
      }
    }
    // canals and ponds
    for (const bank of [true, false]) {
      g.strokeStyle = g.fillStyle = bank ? MAPINK.bank : MAPINK.water
      for (const [p, wide] of canals) {
        g.lineWidth = max(wide, 1.6 * px) + (bank ? 1.6 * px : 0)
        g.stroke(p)
      }
      if (bank) {
        g.lineWidth = 1.6 * px
        g.stroke(whole.pools)
      } else g.fill(whole.pools, 'evenodd')
    }
    if (startSeat?.ride === 'longtail') {
      g.strokeStyle = MAPINK.sail
      for (const [p, wide] of whole.sail) {
        g.lineWidth = max(wide, 3.4 * px)
        g.stroke(p)
      }
    }
    // the streets: first the edge, then the surface, the small ones first
    if (seen.length)
      for (const top of [0, 1]) {
        g.strokeStyle = MAPINK.minor[top]
        g.lineWidth = max(0.18, 1.1 * px) + (top ? 0 : 1.4 * px)
        for (const c of seen) {
          if (!c.minor) {
            c.minor = new Path2D()
            for (const r of c.roads) trace(c.minor, r)
          }
          if (top || k > 11) g.stroke(c.minor)
        }
      }
    g.strokeStyle = MAPINK.rail
    g.lineWidth = max(0.12, 2.2 * px)
    g.stroke(whole.rails)
    g.strokeStyle = '#ffffff'
    g.lineWidth = max(0.07, 1.1 * px)
    g.setLineDash([5 * px, 5 * px])
    g.lineCap = 'butt'
    g.stroke(whole.rails)
    g.setLineDash([])
    g.lineCap = 'round'
    for (const cls of ['mid', 'major'])
      for (const top of [0, 1])
        for (const [key, p] of byWidth) {
          const [c, wide] = key.split('|')
          if (c !== cls) continue
          g.strokeStyle = MAPINK[cls][top]
          g.lineWidth = max(+wide, (cls === 'major' ? 2.6 : 1.5) * px) + (top ? 0 : 1.7 * px)
          g.stroke(p)
        }
    g.restore()
    // names and marks: in pixels
    g.setTransform(dpr, 0, 0, dpr, 0, 0)
    g.textAlign = 'center'
    const at = (x, z) => [(x - map.x) * k + w / 2, (z - map.z) * k + h / 2],
      // (the two buttons lie on it)
      taken = [[w - 56, h - 102, w, h]],
      free = (a) => !taken.some((b) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1]) && taken.push(a)
    if (map.pin) {
      const [x, y] = at(map.pin.x, map.pin.z)
      taken.push([x - 17, y - 17, x + 17, y + 17])
    }
    for (const s of map.spots) {
      const [x, y] = at(s.x, s.z)
      s.px = x < -60 || x > w + 60 || y < -20 || y > h + 30 ? null : [x, y]
      if (s.px) taken.push([x - 7, y - 7, x + 7, y + 7])
    }
    for (const s of map.spots) {
      if (!s.px) continue
      const [x, y] = s.px
      g.beginPath()
      g.arc(x, y, 5.5, 0, 2 * PI)
      g.fillStyle = '#14685f'
      g.strokeStyle = '#ffffff'
      g.lineWidth = 2.2
      g.stroke()
      g.fill()
      g.font = '700 12.5px "Sarabun", "Leelawadee UI", "Thonburi", system-ui, sans-serif'
      const wide = g.measureText(s.name).width / 2 + 3
      // (below its dot, or else above it)
      if (free([x - wide, y + 8, x + wide, y + 25])) text(s.name, x, y + 21, 12.5, MAPINK.text)
      else if (free([x - wide, y - 27, x + wide, y - 9])) text(s.name, x, y - 13, 12.5, MAPINK.text)
    }
    for (const [list, from, ink, slant] of [[streetNames, 12, MAPINK.street, ''], [canalNames, 12, MAPINK.canal, 'italic'], [laneNames, 24, MAPINK.street, '']])
      if (k > from)
        for (const l of list) {
          const [x, y] = at(...l.at)
          if (x < 0 || x > w || y < 0 || y > h) continue
          g.font = `${slant} 600 11.5px "Sarabun", "Leelawadee UI", "Thonburi", system-ui, sans-serif`
          const wide = g.measureText(l.name).width / 2 + 4
          if (free([x - wide, y - 10, x + wide, y + 8])) text(l.name, x, y + 4, 11.5, ink, { weight: 600, slant })
        }
    // where you start, and which way you look
    if (map.pin) {
      const [x, y] = at(map.pin.x, map.pin.z)
      g.save()
      g.translate(x, y)
      g.rotate(-map.pin.h)
      const beam = g.createRadialGradient(0, 0, 10, 0, 0, 58)
      beam.addColorStop(0, '#c0341d80')
      beam.addColorStop(1, '#c0341d00')
      g.fillStyle = beam
      g.beginPath()
      g.moveTo(0, 0)
      g.arc(0, 0, 58, -0.5, 0.5)
      g.fill()
      g.shadowColor = '#0006'
      g.shadowBlur = 7 * dpr
      g.shadowOffsetY = 2 * dpr
      g.beginPath()
      g.arc(0, 0, 16, 0, 2 * PI)
      g.fillStyle = '#ffffff'
      g.fill()
      g.shadowColor = 'transparent'
      g.beginPath()
      g.arc(0, 0, 13, 0, 2 * PI)
      g.fillStyle = '#c0341d'
      g.fill()
      g.beginPath()
      g.moveTo(8.5, 0)
      g.lineTo(-5.5, -6.5)
      g.lineTo(-2.5, 0)
      g.lineTo(-5.5, 6.5)
      g.closePath()
      g.fillStyle = '#ffffff'
      g.fill()
      g.restore()
    }
    // (the game draws its circles over it: hunt.js)
    if (map.after) map.after()
    if (map.going) map.want()
  }
  // ---- fingers and mouse: drag, pinch, wheel, tap ----
  const down = new Map()
  let moved = 0,
    gap = 0
  const zoom = (by, x, y) => {
    const k = clamp(map.k * by, map.min, 170),
      u = map.x + (x - map.w / 2) / map.k,
      v = map.z + (y - map.h / 2) / map.k
    map.going = null
    map.look(u - (x - map.w / 2) / k, v - (y - map.h / 2) / k, k)
  }
  // (the buttons: towards the chosen start, if that is in the picture)
  map.zoom = (by) => {
    const p = map.pin,
      f = clamp(map.k * by, map.min, 170) / map.k
    if (p && Math.abs(p.x - map.x) * map.k < map.w / 2 && Math.abs(p.z - map.z) * map.k < map.h / 2) map.glide(p.x + (map.x - p.x) / f, p.z + (map.z - p.z) / f, map.k * by)
    else map.glide(map.x, map.z, map.k * by)
  }
  const where = (e) => {
    const r = el.getBoundingClientRect()
    return [e.clientX - r.left, e.clientY - r.top]
  }
  el.onpointerdown = (e) => {
    el.setPointerCapture(e.pointerId)
    down.set(e.pointerId, where(e))
    if (down.size === 1) moved = 0
    gap = 0
  }
  el.onpointermove = (e) => {
    const p = down.get(e.pointerId)
    if (!p) return
    const q = where(e)
    down.set(e.pointerId, q)
    moved += hypot(q[0] - p[0], q[1] - p[1])
    if (down.size === 1) {
      if (moved < 7) return
      map.going = null
      map.look(map.x - (q[0] - p[0]) / map.k, map.z - (q[1] - p[1]) / map.k)
    } else {
      const [a, b] = [...down.values()],
        far = hypot(a[0] - b[0], a[1] - b[1])
      if (gap) zoom(far / gap, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2)
      gap = far
      moved = 99
    }
  }
  el.onpointerup = el.onpointercancel = (e) => {
    const p = down.get(e.pointerId)
    down.delete(e.pointerId)
    gap = 0
    if (!p || e.type === 'pointercancel' || moved >= 7 || down.size) return
    if (map.tap) return map.tap(map.x + (p[0] - map.w / 2) / map.k, map.z + (p[1] - map.h / 2) / map.k)
    const spot = map.spots.filter((s) => s.px).map((s) => [s, hypot(s.px[0] - p[0], s.px[1] - p[1])]).sort((a, b) => a[1] - b[1])[0]
    if (spot && spot[1] < 15) chooseSpot(spot[0], false)
    else pickStreet(map.x + (p[0] - map.w / 2) / map.k, map.z + (p[1] - map.h / 2) / map.k)
  }
  el.addEventListener('wheel', (e) => {
    e.preventDefault()
    zoom(Math.exp(-clamp(e.deltaY, -120, 120) * 0.0032), ...where(e))
  }, { passive: false })
  return map
}
// ---- the panel ----
const inStart = (q) => startEl.querySelector(q),
  townMap = () => (startEl || makeStart(), startMap)
function makeStart() {
  startEl = document.createElement('div')
  startEl.id = 'starts'
  startEl.setAttribute('role', 'dialog')
  startEl.setAttribute('aria-modal', 'true')
  startEl.setAttribute('aria-label', 'เลือกจุดเริ่มขับ')
  startEl.innerHTML = `<div class="sheet"><header><h2></h2><small>แตะตรงไหนบนแผนที่ก็ได้ หรือเลือกสถานที่</small><button class="shut" aria-label="ปิด">✕</button></header>
    <div class="map"><canvas></canvas><div class="zoom"><button aria-label="ขยาย">+</button><button aria-label="ย่อ">−</button></div><small class="by">© OpenStreetMap contributors · ท่าทางคน: <a href="https://accad.osu.edu/research/motion-lab/mocap-system-and-data" target="_blank" rel="noopener">Open Motion Project, ACCAD/The Ohio State University</a> (CC BY 3.0, ดัดแปลง)</small></div>
    <div class="spots"></div>
    <div class="rides" role="radiogroup" aria-label="รถที่จะขับ">${RIDES.map(([kind, name]) => `<button role="radio" data-ride="${kind}"><img alt="" src="${RIDE_PICS[kind]}"><span>${name}</span></button>`).join('')}</div>
    <div class="off"><p aria-live="polite"><b></b><span></span></p><button class="start">เริ่มขับ</button></div></div>`
  document.body.append(startEl)
  startMap = makeStartMap(inStart('canvas'))
  startMap.spots = startSpots()
  const box = inStart('.spots')
  for (const s of [{ name: 'ตรงที่กำลังดูอยู่', here: true }, ...startMap.spots]) {
    const b = document.createElement('button')
    b.textContent = s.name
    b.onclick = () => chooseSpot(s)
    s.b = b
    if (s.here) startMap.here = s
    box.append(b)
  }
  inStart('.shut').onclick = () => closeStart()
  inStart('.start').onclick = () => startNow()
  const [more, less] = startEl.querySelectorAll('.zoom button')
  more.onclick = () => startMap.zoom(1.9)
  less.onclick = () => startMap.zoom(1 / 1.9)
  for (const b of startEl.querySelectorAll('[data-ride]')) b.onclick = () => pickRide(b.dataset.ride)
  // (beside the sheet: never mind)
  startEl.onpointerdown = (e) => {
    if (e.target === startEl) closeStart()
  }
  addEventListener('resize', () => {
    if (!startSeat) return
    startMap.want()
    startSeat.redraw = true // (the town behind it, once: motion.js)
  })
}
function pickRide(ride) {
  const was = startSeat.ride
  startSeat.ride = ride
  for (const b of startEl.querySelectorAll('[data-ride]')) b.setAttribute('aria-checked', String(b.dataset.ride === ride))
  // from the street into the water, or the other way round: the nearest place there
  if (chosen && (was === 'longtail') !== (ride === 'longtail')) {
    const { spot } = chosen
    spot && !spot.here ? chooseSpot(spot) : pickStreet(chosen.x, chosen.z, spot)
  }
  inStart('header small').textContent = ride === 'longtail' ? 'แตะที่คลองเส้นไหนก็ได้ (สีฟ้าเข้มคือที่เรือไปถึง)' : 'แตะตรงไหนบนแผนที่ก็ได้ หรือเลือกสถานที่'
}
function chooseSpot(s, glide = true) {
  if (s.here) {
    pickStreet(...startSeat.at, s)
    startMap.glide(chosen.x, chosen.z, max(startMap.k, 26))
    return
  }
  const p = startSeat.ride === 'longtail' ? startSeat.near(s.x, s.z) : approach(s.x, s.z, s.from, s.see)
  p ? settleOn(p, s) : pickStreet(s.x, s.z, s)
  if (glide) startMap.glide((s.x + chosen.x) / 2, (s.z + chosen.z) / 2, 42)
}
// the street next to a point
function pickStreet(x, z, spot = null) {
  const p = startSeat.near(clamp(x, -W / 2 + 1, W / 2 - 1), clamp(z, -D / 2 + 1, D / 2 - 1))
  if (p) settleOn(p, spot)
}
function settleOn(p, spot) {
  chosen = { ...p, spot }
  startMap.pin = chosen
  startMap.want()
  // (the next street may lie outside the picture)
  const u = Math.abs(p.x - startMap.x) * startMap.k,
    v = Math.abs(p.z - startMap.z) * startMap.k
  if (u > startMap.w / 2 - 26 || v > startMap.h / 2 - 52) startMap.glide(p.x, p.z)
  for (const s of [startMap.here, ...startMap.spots]) s.b.setAttribute('aria-pressed', String(s === spot))
  // said in words: the street, and what is near it
  const river = p.river === undefined ? '' : town.riverNames?.[p.river] || 'ในคลอง',
    street = river || town.roadNames?.[p.ri] || '',
    [name, near] = inStart('.off p').children
  let by = spot && !spot.here && !(river && hypot(spot.x - p.x, spot.z - p.z) > 5) ? spot.name : '',
    far = 7
  if (!by)
    for (const l of [...startMap.spots, ...(town.places || []).map((o) => ({ name: o.name, x: o.at[0], z: o.at[1] }))]) {
      const d = hypot(l.x - p.x, l.z - p.z)
      if (d < far) [far, by] = [d, l.name]
    }
  name.textContent = street || (by ? 'ใกล้' + by : 'ถนนนอกเมือง')
  near.textContent = street && by ? 'ใกล้' + by : ''
}
function openStart(seat) {
  if (!startEl) makeStart()
  startSeat = seat
  startEl.classList.add('on')
  inStart('h2').textContent = seat.riding ? 'ไปขับต่อที่ไหน?' : 'เริ่มขับที่ไหน?'
  inStart('.start').textContent = 'เริ่มขับ'
  startMap.here.b.textContent = seat.riding ? 'ตรงที่อยู่ตอนนี้' : 'ตรงที่กำลังดูอยู่'
  startMap.here.b.style.display = seat.at ? '' : 'none'
  pickRide(seat.ride)
  startMap.fit()
  startMap.going = null
  // first the town around the choice, not all of it
  if (seat.at) {
    pickStreet(...seat.at, startMap.here)
    startMap.look(chosen?.x ?? 0, chosen?.z ?? 0, max(startMap.min, 14))
  } else {
    chooseSpot(startMap.spots[0], false)
    startMap.look(chosen.x, chosen.z, max(startMap.min, 14))
  }
  inStart('.spots').scrollTo(0, 0)
  startMap.draw()
  inStart('.start').focus({ preventScroll: true })
}
function closeStart() {
  if (!startSeat) return
  const { shut } = startSeat
  startSeat = null
  startEl.classList.remove('on', 'busy')
  shut()
}
// (the first time the whole city has to be made ready for the drive: that is said before it begins)
function startNow() {
  if (!startSeat || !chosen || startEl.classList.contains('busy')) return
  const seat = startSeat,
    to = chosen
  startEl.classList.add('busy')
  inStart('.start').textContent = seat.slow ? 'กำลังเตรียมเมือง…' : 'กำลังไป…'
  requestAnimationFrame(() =>
    setTimeout(() => {
      if (startSeat !== seat) return
      seat.go(to, seat.ride)
      closeStart()
    }, 30),
  )
}
// Enter starts, Esc shuts it, Tab stays in it; no key gets through to the map or the car
addEventListener(
  'keydown',
  (e) => {
    if (!startSeat) return
    e.stopImmediatePropagation()
    if (e.code === 'Escape') closeStart()
    else if (e.code === 'Enter' && !(e.target.closest?.('#starts button') && !e.target.closest('.start'))) {
      e.preventDefault()
      startNow()
    } else if (e.code === 'Tab') {
      const all = [...startEl.querySelectorAll('button')].filter((b) => b.offsetParent),
        i = all.indexOf(document.activeElement)
      if (i < 0 || i === (e.shiftKey ? 0 : all.length - 1)) {
        e.preventDefault()
        all.at(e.shiftKey ? -1 : 0).focus()
      }
    }
  },
  true,
)
