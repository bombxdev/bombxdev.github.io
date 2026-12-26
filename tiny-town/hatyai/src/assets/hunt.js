// ---- hide and seek, as you play it ----
// The page that keeps the room lets the referee (referee.js) look at everybody four times a second and sends the state of
// the match on whenever something has changed. Every page shows it: the wall of the circle, the things, the hints, what you
// have to do now; and says what its own player wants to do.
const hunt = (() => {
  const touching = matchMedia('(pointer: coarse)').matches,
    PEN = 1, // so close to the meeting point those who will look for things wait until they are hidden
    TOUCH = 0.047, // so near to a thing you have found it,
    CATCH = 0.058, // so near to whoever carries one it is yours,
    TAKE = 0.085, // and from so far away you take up your own again
    COVER = 4, // of twelve directions so many have to be blocked by something near, or it lies there for all to see
    INK = { friend: '#7fe39a', foe: '#ff7d68', ghost: '#b9c5c2', s: '#ffb347', h: '#6cc8ff' },
    m = (u) => `${max(5, Math.round((u * MPU) / 5) * 5)} ม.`,
    clock = (ms) => {
      const s = max(0, Math.ceil(ms / 1000))
      return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0')
    },
    NOT = {
      ring: 'ตรงนี้อยู่นอกวง ซ่อนไม่ได้',
      meet: `ใกล้จุดนัดพบเกินไป ต้องห่างอย่างน้อย ${m(APART.meet)}`,
      near: 'ใกล้ของชิ้นอื่นเกินไป ไปอีกหน่อย',
      again: `ใกล้ที่ซ่อนเดิมเกินไป ต้องห่างอย่างน้อย ${m(APART.again)}`,
      open: 'โล่งเกินไป หาซอก กำแพง หรืออะไรบังก่อน',
      road: 'ซ่อนกลางถนนไม่ได้',
      water: 'ซ่อนในน้ำไม่ได้',
      on: 'ซ่อนบนรถไม่ได้',
      move: 'หยุดเดินก่อน แล้วค่อยซ่อน',
      ride: 'ลงจากรถก่อน แล้วเดินหาที่ซ่อน',
    }
  let g = null, // the match
    beat = 0, // when the referee looked the last time
    read = 0, // the last line of the log that you have been told
    pen = PEN,
    out = 0, // for how long you have been outside the circle
    said = -9e9,
    hand = null, // what you carry,
    near = null, // what of yours lies at your feet,
    spot = null, // where it could be put down here,
    not = '', // or what is against it
    looked = 0,
    shownAt = -9,
    chimed = -9,
    ear = null, // [how far, …] of the nearest thing you look for
    el = null,
    chart = null, // the map
    card = false
  const on = () => !!g && g.phase !== 'over',
    me = () => g?.who[club.id],
    alive = () => on() && !!me()?.alive,
    room = () => club.room,
    thing = (t) => THINGS[t.kind][0],
    name = (id) => (id === club.id ? 'คุณ' : g.who[id]?.n || 'ผู้เล่น'),
    q = (s) => el.querySelector(s),
    write = (e, text) => e.textContent !== text && (e.textContent = text),
    put = (e, cls, yes) => e.classList.contains(cls) !== !!yes && e.classList.toggle(cls, !!yes)

  // ---- the referee's eyes: where somebody is, and what the town is like there ----
  function at(id) {
    if (id === club.id) return club.lent.you?.() || null
    const p = party.pals.get(id),
      s = p?.buf.at(-1)
    return s && s.how !== HOW.away && performance.now() - p.heard < 4500 ? s : null
  }
  const lively = (x, z) => Math.abs(x) < W / 2 - 0.6 && Math.abs(z) < D / 2 - 0.6 && openWater(x, z) <= 0 && ((gridOf(streets).get(cellKey(Math.floor(x / CELL), Math.floor(z / CELL))) || []).length > 0 || !!buildingAt(x, z))
  const env = {
    rnd: Math.random,
    // the middle of a circle: somewhere within a distance, but where there are streets and houses
    nest(x, z, spread, r) {
      let best = [x, z],
        most = -1
      for (let i = 0; i < 16; i++) {
        const a = Math.random() * 2 * PI,
          d = Math.sqrt(Math.random()) * spread,
          u = x + cos(a) * d,
          w = z + sin(a) * d
        let n = Math.random() * 3
        for (let k = 0; k < 26; k++) {
          const b = k * 2.39996,
            e = r * Math.sqrt((k + 0.5) / 26)
          if (lively(u + cos(b) * e, w + sin(b) * e)) n++
        }
        if (n > most) (most = n), (best = [u, w])
      }
      return best
    },
    tell(p) {
      const { street, near } = club.lent.tell(p.x, p.z)
      return { street, near, up: p.y - landAt(p.x, p.z) > 0.045 }
    },
  }
  setInterval(() => {
    if (!on() || !club.chief() || !room()) return
    const now = room().now(),
      dt = clamp((now - beat) / 1000, 0, 2)
    beat = now
    if (referee.step(g, now, dt, at, env)) share()
  }, 250)
  // everybody is told how it stands
  function share() {
    g.rev = (g.rev || 0) + 1
    room().tellAll({ t: 'hunt', g })
    told()
  }
  function begin(hall, players) {
    const now = room().now()
    beat = now
    g = referee.begin({ no: hall.no, size: hall.size, hide: hall.hide, meet: hall.meet.at }, players, now, env)
    read = 0
    begun()
    share()
  }
  const ask = (a) => (club.chief() ? asked(club.id, a) : room()?.send(room().chief, { t: 'do', ...a }))
  function asked(from, a) {
    if (g && referee.act(g, room().now(), from, a, at)) share()
  }
  function stop() {
    if (!on()) return
    Object.assign(g, { phase: 'over', won: null, why: 'stop', over: room().now() })
    g.log.push([++g.logs, 'over', null])
    share()
  }
  // you are the one who keeps the room now
  function lead(given) {
    if (given) take(given)
    if (!g) return
    beat = room().now()
    g.rev = (g.rev || 0) + 40
    if (on()) share()
  }
  function take(s) {
    if (!s || typeof s !== 'object' || !s.who || !s.ring || ![s.things, s.log, s.hints, s.meet].every(Array.isArray) || !(s.no >= 0)) return
    if (g && (s.no < g.no || (s.no === g.no && s.rev <= g.rev))) return
    for (const w of Object.values(s.who)) (w.n = nameFrom(w.n) || 'ผู้เล่น'), (w.c = num(w.c, 0, TINTS.length - 1, 5))
    s.things = s.things.filter((t) => Object.hasOwn(THINGS, t.kind) && s.who[t.by])
    s.hints = s.hints.filter((h) => Object.hasOwn(THINGS, h.kind) && s.who[h.by])
    const anew = !g || g.no !== s.no,
      lost = !anew && g.rev < 0
    if (anew && s.phase === 'over') return
    g = s
    // (what has been said while you were away is not told any more, only what came of it)
    if (lost) read = s.logs - (s.phase === 'over' ? 1 : 0)
    if (anew) {
      // (somebody who comes in the middle is not told what was before)
      read = room().now() - g.t0 < 6000 && g.phase === 'hide' ? 0 : g.logs
      begun()
    }
    told()
  }

  // ---- a match begins ----
  function begun() {
    out = 0
    said = -9e9
    hand = near = spot = ear = null
    not = ''
    card = false
    if (!el) build()
    el.classList.add('on')
    q('.card').classList.remove('show')
    for (const k of ['.warn', '.way', '.hint', '.choose']) q(k).classList.remove('show')
    q('.hint').h = null
    party.under = under
    treasures.warm()
    club.pin(false)
    club.shut()
    if (!on()) return
    // everybody at the meeting point, in the saddle
    if (read === 0) club.lent.go?.(club.placeFor(club.id, g.meet))
    const you = club.lent.you?.()
    pen = max(PEN, you ? hypot(you.x - g.meet[0], you.z - g.meet[1]) + 0.2 : 0)
    if (read && !me()) shout('รอบนี้เริ่มไปแล้ว', 'ดูเพื่อนเล่นก่อน รอบหน้าได้เล่นด้วย', 3800)
  }
  function end() {
    g = null
    party.under = null
    treasures.clear()
    map(false)
    document.body.classList.remove('hunting')
    if (el) el.classList.remove('on')
  }

  // ---- what has happened: said in a line, called out, or heard ----
  const tone = (list, loud = 0.07) => list.forEach(([f, after = 0, long = 0.3]) => club.lent.note?.(f, after, long, loud))
  function told() {
    if (!g) return
    const w = me(),
      mine = (t) => t?.by === club.id
    for (const [n, what, a, b] of g.log) {
      if (n <= read) continue
      read = n
      const t = g.things[b],
        of = t ? `${thing(t)}ของ${name(t.by) === 'คุณ' ? 'คุณ' : ' ' + name(t.by)}` : ''
      if (what === 'begin') {
        if (!w) continue
        w.team === 'h' ? shout('คุณอยู่ทีมแอบ', `เลือกของ แล้วเอาไปซ่อนในวง ภายใน ${clock(g.until - room().now())}`, 4200, 'h') : shout('คุณอยู่ทีมค้นหา', 'รอก่อน ทีมแอบกำลังเอาของไปซ่อน', 4200, 's')
        tone([[523], [659, 0.16], [784, 0.32, 0.5]])
      } else if (what === 'ready') club.news('ทีมแอบซ่อนครบแล้ว เริ่มค้นหาในอีก 4 วินาที')
      else if (what === 'seek') {
        shout('เริ่มค้นหา!', w?.team === 'h' ? 'อย่าให้หาของเจอ และอย่าอยู่นอกวง' : `มีของซ่อนอยู่ ${referee.inPlay(g).length} ชิ้น ตามคำใบ้ไปได้เลย`, 3400, 's')
        tone([[659], [659, 0.18], [988, 0.36, 0.6]])
      } else if (what === 'ring') a > 0 && club.news('กำหนดวงใหม่แล้ว ดูวงสีขาวบนเรดาร์')
      else if (what === 'closing') {
        shout('วงเริ่มบีบแล้ว!', w?.alive ? 'ใครอยู่นอกวงตาย ของที่อยู่นอกวงก็หาย' : '', 2600, 'ring')
        tone([[440, 0, 0.4], [349, 0.42, 0.7]])
      } else if (what === 'last') {
        shout('วงสุดท้าย!', `ทีมแอบต้องอยู่ให้ถึงหมดเวลา ${clock(g.ends - room().now())}`, 3600, 'ring')
        tone([[440, 0, 0.3], [440, 0.32, 0.3], [349, 0.64, 0.8]])
      } else if (what === 'hint') {
        const h = g.hints.find((h) => h.i === a)
        if (h) hint(h)
      } else if (what === 'hid') {
        if (g.phase === 'hide' ? w?.team !== 's' : true) club.news(a === club.id ? `ซ่อน${thing(t)}แล้ว` : g.phase === 'hide' ? `${name(a)} ซ่อน${thing(t)}แล้ว` : `${name(a)} ซ่อน${thing(t)}ในที่ใหม่แล้ว`)
        else club.news(`ทีมแอบซ่อนแล้ว ${g.things.filter((t) => t.state === 'hid').length} จาก ${g.things.length} ชิ้น`)
        if (a === club.id) tone([[784], [1047, 0.12, 0.4]])
      } else if (what === 'moved') g.phase === 'seek' && a !== club.id && club.news(`${name(a)} หยิบ${thing(t)}ออกจากที่ซ่อนแล้ว!`, 'in')
      else if (what === 'found' || what === 'grabbed') {
        const good = w?.team !== 'h'
        shout(what === 'found' ? `${name(a)} หา${of}เจอแล้ว!` : `${name(a)} จับได้! ${of}ถูกยึด`, referee.inPlay(g).length ? `เหลืออีก ${referee.inPlay(g).length} ชิ้น` : '', 3400, good ? 's' : 'ring', t.kind)
        club.news(`${name(a)} ${what === 'found' ? 'เจอ' : 'ยึด'}${of}`, good ? 'in' : 'bad')
        tone(good ? [[784], [988, 0.12], [1319, 0.24, 0.6]] : [[494], [392, 0.2, 0.6]])
      } else if (what === 'lost') {
        const o = g.things[a]
        club.news(`${thing(o)}ของ${mine(o) ? 'คุณ' : ' ' + name(o.by)} อยู่นอกวงนานเกินไป หายไปแล้ว`, 'bad')
      } else if (what === 'dead') {
        const why = b === 'out' ? 'อยู่นอกวง ตายแล้ว' : 'หลุดจากเกม'
        club.news(`${name(a)} ${why}`, 'bad')
        if (a === club.id) {
          shout('คุณตายแล้ว', 'เดินดูเพื่อนเล่นต่อได้ คนที่ยังอยู่ในเกมมองไม่เห็นคุณ', 4600, 'ring')
          tone([[392], [330, 0.2], [262, 0.4, 0.9]])
          club.lent.fall?.()
          hand = near = spot = null
        }
      } else if (what === 'over') a ? results() : (club.news('หัวหน้าห้องเลิกรอบนี้แล้ว'), end())
    }
    if (g) draw(true)
    club.drawList()
  }

  // ---- what is on the screen ----
  function build() {
    el = document.createElement('div')
    el.id = 'hunt'
    el.innerHTML = `<div class="stand"><div class="what"><small></small><time></time></div><ul></ul><p><span class="s"></span><span class="h"></span></p></div>
      <div class="task"><img alt=""><p><b></b><span></span></p></div>
      <div class="way"><i></i><b></b></div>
      <div class="hint"><img alt=""><p><small></small><b></b><span></span></p></div>
      <div class="edge"></div><div class="warn"><i></i><p><b></b><span></span></p></div>
      <div class="choose"><b></b><div>${Object.entries(THINGS).map(([k, [n]], i) => `<button data-kind="${k}"><img alt="" src="${THING_PICS[k]}"><span>${touching ? '' : `<kbd>${i + 1}</kbd>`}${n}</span></button>`).join('')}</div></div>
      <div class="do"><button data-a="ready">พร้อมแล้ว</button><button data-a="stash"><img alt=""><span></span></button></div>
      <div class="shout"><img alt=""><p><b></b><span></span></p></div>
      <div class="map" role="dialog" aria-label="แผนที่เกม"><header><b>แผนที่เกม</b><small><i style="--c:#4fb3ff"></i>วงตอนนี้ <i style="--c:#ffffff"></i>วงต่อไป <i style="--c:#ffc531"></i>คำใบ้</small><button data-a="map" aria-label="ปิด">✕</button></header><div><canvas></canvas></div></div>
      <div class="card" role="dialog" aria-label="ผลการแข่งขัน"><div><small></small><h2></h2><p class="why"></p>
        <div class="mvp"><i>👑</i><p><b></b><span></span></p></div>
        <div class="go"><button data-a="again">เล่นอีกรอบ (สลับทีม)</button><button data-a="lobby">ดูผู้เล่น / ตั้งค่า</button><button data-a="close">เดินเล่นต่อ</button></div></div>
        <div><h3></h3><ul class="won"></ul><h3></h3><ul class="rest"></ul></div></div>`
    document.body.append(el)
    el.onclick = (e) => {
      const b = e.target.closest('button'),
        { a, kind } = b?.dataset || {}
      if (!b) return
      b.blur()
      if (kind) choose(kind)
      else if (a === 'stash') stash()
      else if (a === 'ready') ready()
      else if (a === 'map') map(false)
      else {
        done()
        if (a === 'again') club.ask({ a: 'again' })
        else if (a === 'lobby') club.pin(true)
      }
    }
  }
  let shouting = 0
  function shout(big, small = '', ms = 3000, kind = '', pic = '') {
    const s = q('.shout')
    s.dataset.k = kind
    write(s.querySelector('b'), big)
    write(s.querySelector('span'), small)
    const img = s.querySelector('img')
    img.hidden = !pic
    if (pic) img.src = THING_PICS[pic]
    s.classList.remove('show')
    void s.offsetWidth
    s.classList.add('show')
    clearTimeout(shouting)
    shouting = setTimeout(() => s.classList.remove('show'), ms)
  }
  // where a hint says that something lies
  const where = ({ street, near, up, held }) => {
    const by = near && `ใกล้${/^[\x21-\x7e]/.test(near) ? ' ' : ''}${String(near).slice(0, 60)}`,
      place = street ? String(street).slice(0, 60) + (by ? ' ' + by : '') : by || 'ในวงสีเหลืองบนเรดาร์'
    return (held ? 'มีคนถืออยู่แถว' : 'อยู่แถว') + place + (up && !held ? ' · อยู่บนที่สูง' : '')
  }
  function hint(h) {
    const e = q('.hint')
    e.h = h
    e.until = time + 15
    e.querySelector('img').src = THING_PICS[h.kind]
    write(e.querySelector('small'), 'คำใบ้')
    write(e.querySelector('b'), `${THINGS[h.kind][0]}ของ${h.by === club.id ? 'คุณ' : ' ' + name(h.by)}`)
    write(e.querySelector('span'), where(h))
    e.classList.remove('show')
    void e.offsetWidth
    e.classList.add('show')
    tone([[880, 0, 0.35], [1175, 0.14, 0.6]], 0.05)
  }

  // ---- which of the five things it shall be
  const picking = () => (alive() && g.phase === 'hide' ? g.things.find((t) => t.by === club.id && t.state === 'hand' && !t.chosen && !t.hid) : null)
  function choose(kind) {
    const t = picking()
    if (!t) return
    t.kind = kind
    t.chosen = true
    ask({ a: 'kind', i: t.i, kind })
    tone([[659, 0, 0.2]], 0.05)
    draw(true)
  }

  // ---- hiding it, and taking it up again: Z, or the round button ----
  function stash() {
    if (!alive() || me().team !== 'h') return
    if (near) return ask({ a: 'take', i: near.i })
    if (!hand) return
    if (!spot) return club.lent.tip?.(NOT[not] || 'ซ่อนตรงนี้ไม่ได้', 2000)
    ask({ a: 'hide', i: hand.i, x: +spot.x.toFixed(4), y: +spot.y.toFixed(4), z: +spot.z.toFixed(4), h: +spot.h.toFixed(3) })
    club.lent.crouch?.()
  }
  const allHid = () => g.things.filter((t) => t.by === club.id).every((t) => t.state !== 'hand')
  function ready() {
    if (alive() && me().team === 'h' && g.phase === 'hide' && allHid()) ask({ a: 'ready', on: !me().ready })
  }
  // before your feet, if there is room on the floor you stand on, or else where you stand
  function place({ x, y, z, h }) {
    const u = x + cos(h) * 0.018,
      w = z - sin(h) * 0.018,
      f = floorFor(u, w, y)
    return Math.abs(f - y) < 0.013 && !solids.stuck(u, w, f + 0.004, f + 0.018, 0.006) && !solid(u, w, true, f, false) ? { x: u, y: f, z: w, h: h + PI / 2 } : { x, y, z, h: h + PI / 2 }
  }
  // how well it is hidden: in how many of twelve directions something stands before it. Up on a roof nobody sees it from
  // the street
  function cover({ x, y, z }) {
    let n = y - landAt(x, z) > 0.045 ? COVER : 0
    for (let k = 0; k < 12 && n < COVER; k++) {
      const c = cos((k * PI) / 6),
        s = sin((k * PI) / 6)
      for (let r = 0.02; r < 0.3; r += 0.02) {
        const b = buildingAt(x + c * r, z + s * r)
        if ((b && !b.post && b.top > y + 0.02) || solids.hides(x + c * r, y + 0.011, z + s * r)) {
          n++
          break
        }
      }
    }
    return n
  }
  function consider(you, now) {
    const own = g.things.filter((t) => t.by === club.id)
    hand = own.find((t) => t.state === 'hand') || null
    near = you.foot ? own.find((t) => t.state === 'hid' && hypot(t.x - you.x, t.z - you.z) < TAKE && Math.abs(t.y - you.y) < 0.05) || null : null
    spot = null
    not = ''
    if (!hand || near) return
    if (!you.foot) return void (not = 'ride')
    if (you.swims) return void (not = 'water')
    if (you.on) return void (not = 'on')
    const p = place(you)
    not = referee.against(g, hand, p, now) || (openWater(p.x, p.z) > 0 ? 'water' : asphaltAt(p.x, p.z) && p.y - landAt(p.x, p.z) < 0.03 ? 'road' : cover(p) < COVER ? 'open' : you.v > 0.012 || you.air ? 'move' : '')
    if (!not) spot = p
  }
  // nothing between the two that you cannot reach through
  function reachable(you, p) {
    for (const f of [0.3, 0.6, 0.85]) {
      const x = mix(you.x, p.x, f),
        z = mix(you.z, p.z, f),
        b = buildingAt(x, z)
      if ((b && !b.post && b.top > you.y + 0.03 && buildingAt(p.x, p.z) !== b) || solids.stuck(x, z, you.y + 0.02, you.y + 0.03, 0.001)) return false
    }
    return true
  }

  // ---- once a picture, while you are in the town ----
  const v = [0, 0, 0]
  function frame(dt, you) {
    if (!g || !el) return
    const now = room().now(),
      w = me(),
      ring_ = referee.ringAt(g, now),
      seeks = w?.team === 's' && w.alive,
      hides = w?.team === 'h' && w.alive,
      playing = on()
    // what lies about, and what is carried
    ear = null
    for (const t of g.things) {
      let p = null,
        glow = 0,
        turn = t.h,
        big = 1
      if (playing && t.state === 'hid' && !(g.phase === 'hide' && w?.team === 's')) {
        const far = hypot(t.x - you.x, t.z - you.z)
        p = t
        glow = t.by === club.id ? 0.6 : w?.team === 'h' ? 0.35 : clamp((0.36 - far) / 0.22, 0, 1) * 0.55
        if (seeks && far < 0.36 && (!ear || far < ear)) ear = far
        if (seeks && g.phase === 'seek' && far < TOUCH && you.foot && !you.down && Math.abs(t.y - you.y) < 0.036 && now - said > 450 && reachable(you, t)) (said = now), ask({ a: 'find', i: t.i })
      } else if (playing && t.state === 'hand') {
        const pal = party.pals.get(t.by),
          u = t.by === club.id ? (you.foot ? club.lent.figure() : null) : pal?.seen && pal.N.how < HOW.away ? pal.u : null
        if (u?.visible) {
          acts.mark(u, u.act ? 'handR' : 'chest', v)
          const was = u.act?.at,
            is = u.o.position
          // (its hand as it was drawn the last time, and how far it has come since)
          p = { x: v[0] + (was ? is.x - was[0] : 0), y: v[1] - 0.012, z: v[2] + (was ? is.z - was[2] : 0) }
          turn = u.o.rotation.y
          big = 0.6
          glow = hides && t.by !== club.id ? 0.25 : 0
          if (seeks && pal && g.phase === 'seek' && you.foot && !you.down && now - said > 450 && hypot(pal.N.x - you.x, pal.N.z - you.z) < CATCH && Math.abs(pal.N.y - you.y) < 0.05) (said = now), ask({ a: 'grab', i: t.i })
        }
      }
      treasures.thing(t.i, t.kind, p, turn, glow, big)
      // (your own on the radar, wherever it is)
      if (playing && t.by === club.id && t.state === 'hid') party.dots.push({ x: t.x, z: t.z, c: '#ffd34d', pal: t })
    }
    if (!playing) return treasures.ring(null)
    // a soft ringing that comes more often the closer you are
    if (ear !== null && time - chimed > mix(0.5, 1.9, clamp(ear / 0.36, 0, 1))) {
      chimed = time
      tone([[1568, 0, 0.5], [2093, 0.07, 0.5]], 0.018)
    }
    // the wall: of the circle, or for those who wait of the place where they wait
    const waits = seeks && g.phase === 'hide'
    if (waits) club.lent.hold(g.meet[0], g.meet[1], pen)
    const far = hypot(you.x - ring_.x, you.z - ring_.z),
      outside = g.phase === 'seek' && far > ring_.r
    treasures.ring(waits ? { x: g.meet[0], z: g.meet[1], r: pen } : ring_, outside)
    // outside of it: ten seconds
    out = outside && w?.alive ? out + dt : max(0, out - dt * 0.5)
    if (out >= OUTSIDE && now - said > 700) (said = now), ask({ a: 'died' })
    // with something in your hands you go on foot, and not as fast, once they are looking for it
    club.lent.load?.(!!hand && g.phase === 'seek')
    if (hides && now - looked > 230) {
      looked = now
      consider(you, now)
      if (hand && g.phase === 'seek' && !you.foot && !you.busy) club.lent.getOut?.()
    }
    if (time - shownAt > 0.2) draw(false, you, now, ring_)
    const [way, warn] = [q('.way'), q('.warn')],
      to = g.phase === 'seek' && !g.ends ? { x: g.ring.to[0], z: g.ring.to[1], r: g.ring.to[2] } : ring_,
      late = hypot(you.x - to.x, you.z - to.z) - to.r,
      turned = (c) => `rotate(${(you.yaw - atan2(-(c.z - you.z), c.x - you.x)).toFixed(2)}rad)`
    put(warn, 'show', outside && w?.alive)
    put(el, 'outside', outside && w?.alive)
    put(q('.edge'), 'show', outside && w?.alive)
    put(way, 'show', !outside && w?.alive && g.phase === 'seek' && late > 0)
    if (outside && w?.alive) {
      warn.firstChild.style.transform = turned(ring_)
      write(warn.querySelector('b'), `อยู่นอกวง! เหลือ ${max(0, Math.ceil(OUTSIDE - out))} วิ`)
      write(warn.querySelector('span'), `กลับเข้าวงตามลูกศร อีก ${m(far - ring_.r)}`)
    } else if (late > 0) {
      way.firstChild.style.transform = turned(to)
      write(way.lastChild, `วงต่อไป อีก ${m(late)}`)
    }
  }
  // the words and numbers: five times a second
  function draw(all, you = club.lent.you?.(), now = room()?.now(), ring_ = null) {
    if (!g || !el || now === undefined) return
    shownAt = time
    const w = me(),
      seek = g.phase === 'seek',
      { ring } = g
    put(el, 'playing', on())
    put(document.body, 'hunting', on())
    if (!on()) return
    write(q('.what small'), !seek ? 'ทีมแอบกำลังซ่อนของ' : g.ends ? 'วงสุดท้าย เหลือ' : now < ring.t0 ? 'วงจะบีบใน' : 'วงกำลังบีบ เหลือ')
    const left = !seek ? g.until - now : g.ends ? g.ends - now : now < ring.t0 ? ring.t0 - now : ring.t1 - now
    write(q('time'), clock(left))
    put(q('time'), 'low', left < 10500 && (g.ends || !seek))
    if (left < 5000 && left > 0 && (g.ends || !seek) && q('time').s !== Math.ceil(left / 1000)) tone([[660, 0, 0.12]], 0.05)
    q('time').s = Math.ceil(left / 1000)
    if (all) {
      const ul = q('.stand ul')
      put(el, 'many', g.things.length > 5)
      while (ul.children.length > g.things.length) ul.lastChild.remove()
      g.things.forEach((t, i) => {
        const li = ul.children[i] || ul.appendChild(Object.assign(document.createElement('li'), { innerHTML: '<img alt=""><i></i>' })),
          secret = !seek && w?.team !== 'h'
        li.dataset.s = secret ? 'secret' : t.state
        li.title = secret ? '' : `${thing(t)}ของ ${name(t.by)}`
        const src = secret ? '' : THING_PICS[t.kind]
        if (li.firstChild.src !== src) src ? (li.firstChild.src = src) : li.firstChild.removeAttribute('src')
        write(li.lastChild, secret ? (t.state === 'hid' ? '✓' : '?') : { found: '✓', lost: '✕', hand: seek ? '!' : '', hid: seek ? '' : '✓' }[t.state])
      })
      write(q('.stand .s'), `ค้นหา ${referee.living(g, 's').length}`)
      write(q('.stand .h'), `แอบ ${referee.living(g, 'h').length}`)
    }
    // (whoever does not choose keeps what they were given: the question does not cover the view for long)
    let t = picking()
    if (t && time > (t.asked ??= time) + 15) (t.chosen = true), (t = picking())
    const [img, text] = q('.task').children
    // (on a phone one after the other: first which team, then what to hide)
    put(q('.choose'), 'show', t && you && !(touching && q('.shout').classList.contains('show')))
    if (t) {
      const own = g.things.filter((o) => o.by === club.id)
      write(q('.choose > b'), own.length > 1 ? `จะซ่อนอะไรดี? (ชิ้นที่ ${own.indexOf(t) + 1} จาก ${own.length})` : 'จะซ่อนอะไรดี?')
      for (const b of el.querySelectorAll('[data-kind]')) put(b, 'on', b.dataset.kind === t.kind)
    }
    // what you have to do now
    const [big, small, pic] = duty(w, you, now)
    write(text.children[0], big)
    write(text.children[1], small)
    img.hidden = !pic
    if (pic && img.k !== pic) (img.k = pic), (img.src = THING_PICS[pic])
    put(q('.task'), 'good', !!spot || !!near)
    put(q('.task'), 'bad', !!big && duty.bad)
    // the hint goes after a while, and at once when it is about something that is out of the game. (It stays on the radar,
    // and on the map)
    const h = q('.hint')
    if (h.h && (time > h.until || !g.hints.some((o) => o.i === h.h.i))) h.classList.remove('show'), (h.h = null)
    const [set, stow] = q('.do').children,
      acts_ = alive() && w.team === 'h' && you?.foot && (near || hand)
    put(stow, 'show', acts_)
    put(stow, 'off', acts_ && !near && !spot)
    if (acts_) {
      const it = near || hand
      if (stow.k !== it.kind) (stow.k = it.kind), (stow.firstChild.src = THING_PICS[it.kind])
      write(stow.lastChild, near ? 'หยิบ' : 'ซ่อน')
    }
    put(set, 'show', alive() && w.team === 'h' && !seek && allHid())
    put(set, 'on', w?.ready)
    if (chart?.open) sketch()
  }
  // what to do now, in words: [large, small, picture]
  function duty(w, you, now) {
    duty.bad = false
    const seek = g.phase === 'seek',
      key = (k) => (touching ? '' : ` · กด ${k}`)
    if (!w) return ['กำลังดูรอบนี้อยู่', 'รอบหน้าได้เล่นด้วย', '']
    if (!w.alive) return ['คุณตายแล้ว', 'เดินดูเพื่อนเล่นต่อได้', '']
    if (w.team === 's') {
      if (!seek) return ['รอก่อน ทีมแอบกำลังซ่อนของ', 'ขยับได้ในวงเล็กนี้ เริ่มค้นหาแล้วค่อยออกไป', '']
      return [`ตามหาของที่เหลือ ${referee.inPlay(g).length} ชิ้น`, you && !you.foot ? 'ขับไปแถวที่คำใบ้บอก แล้วลงเดินหา' : ear !== null ? 'ใกล้แล้ว! ฟังเสียงกริ๊ง ยิ่งใกล้ยิ่งถี่' : 'เดินไปถึงตัวของก็เจอ หรือไล่จับคนที่ถือของอยู่', '']
    }
    if (near) return [`${thing(near)}อยู่ตรงนี้`, (seek ? 'หยิบไปซ่อนที่ใหม่ได้' : 'หยิบขึ้นมาใหม่ได้') + key('Z') + (!seek && allHid() ? (w.ready ? ' · พร้อมแล้ว รอเพื่อน' : key('X = พร้อมแล้ว')) : ''), near.kind]
    if (hand) {
      const seen = seek && (now - hand.since) / 1000 > EXPOSED
      duty.bad = seek
      return [seen ? `ทีมค้นหาเห็นคุณบนเรดาร์แล้ว!` : seek ? `ถือ${thing(hand)}อยู่ รีบซ่อนใหม่!` : `เอา${thing(hand)}ไปซ่อน`, spot ? `ซ่อนตรงนี้ได้${key('Z')}` : NOT[not] || 'หาที่ลับตาในวง', hand.kind]
    }
    const own = g.things.filter((t) => t.by === club.id && t.state === 'hid')
    if (!own.length) return ['ไม่มีของต้องเฝ้าแล้ว', g.things.some((t) => t.by === club.id && t.state === 'found') ? 'ของคุณถูกเจอแล้ว ช่วยเพื่อนล่อทีมค้นหา' : 'ช่วยเพื่อนล่อทีมค้นหา', '']
    // (the one that will be outside of the next circle)
    const [x, z, r] = g.ring.to,
      gone = seek && !g.ends && own.find((t) => hypot(t.x - x, t.z - z) > r - 0.02),
      t = gone || own[0],
      far = you ? hypot(t.x - you.x, t.z - you.z) : 0
    if (gone) {
      duty.bad = true
      return [`${thing(t)}จะอยู่นอกวงต่อไป!`, `ไปหยิบแล้วซ่อนใหม่ในวงสีขาว · อยู่ห่าง ${m(far)}`, t.kind]
    }
    if (!seek) return w.ready ? ['พร้อมแล้ว', 'รอเพื่อนในทีมซ่อนให้ครบ', t.kind] : ['ซ่อนครบแล้ว', touching ? 'แตะ “พร้อมแล้ว” หรือกลับไปหยิบซ่อนใหม่ก็ได้' : 'กด X = พร้อมแล้ว หรือกลับไปหยิบซ่อนใหม่ก็ได้', t.kind]
    return [`${thing(t)}ยังซ่อนอยู่ ห่าง ${m(far)}`, 'อยู่ในวงให้รอด อย่ายืนใกล้ของจนถูกจับสังเกต', t.kind]
  }

  // ---- the circles on the radar and on the map: drawn in the units of the town. px: how large a pixel is there ----
  function under(c, px) {
    if (!on()) return
    const now = room().now(),
      w = me(),
      a = referee.ringAt(g, now),
      seek = g.phase === 'seek',
      you = club.lent.you?.(),
      circle = (x, z, r, ink, wide, fill) => {
        c.beginPath()
        c.arc(x, z, r, 0, 2 * PI)
        if (fill) (c.fillStyle = fill), c.fill()
        c.strokeStyle = ink
        c.lineWidth = wide * px
        c.stroke()
      }
    c.save()
    c.fillStyle = '#ff3b2f38'
    c.beginPath()
    c.rect(a.x - 300, a.z - 300, 600, 600)
    c.arc(a.x, a.z, a.r, 0, 2 * PI, true)
    c.fill()
    for (const h of g.hints) circle(h.x, h.z, h.r, '#ffc531', 5, '#ffc53138')
    circle(a.x, a.z, a.r, '#4fb3ff', 9)
    if (!seek && w?.team === 's') circle(g.meet[0], g.meet[1], pen, '#ffffff', 5)
    if (seek && !g.ends) {
      const [x, z, r] = g.ring.to
      circle(x, z, r, '#193c39', 10)
      circle(x, z, r, '#ffffff', 6)
      // (the shortest way there)
      const d = you ? hypot(you.x - x, you.z - z) : 0
      if (d > r) {
        c.setLineDash([12 * px, 10 * px])
        c.beginPath()
        c.moveTo(you.x, you.z)
        c.lineTo(x + ((you.x - x) * r) / d, z + ((you.z - z) * r) / d)
        c.stroke()
        c.setLineDash([])
      }
    }
    c.restore()
  }
  // the whole of it: T, or a tap on the radar
  function map(yes = !chart?.open) {
    if (!yes && !chart?.open) return
    if (yes && (!on() || startSeat)) return
    if (!chart) {
      const base = townMap(),
        top = q('.map canvas')
      chart = { base, top, home: base.el.parentNode, open: false }
    }
    const { base, top, home } = chart
    chart.open = base.open = yes
    if (!yes) {
      q('.map').classList.remove('show')
      home.prepend(base.el)
      base.tap = base.after = null
      base.pin = chart.pin
      return
    }
    club.lent.still?.()
    chart.pin = base.pin
    base.pin = null
    q('.map').classList.add('show')
    top.parentNode.prepend(base.el)
    base.tap = () => {}
    base.after = () => sketch()
    base.fit()
    const [x, z, r] = g.phase === 'seek' ? g.ring.from : [...g.ring.to]
    base.going = null
    base.look(x, z, clamp((min(base.w, base.h) * 0.46) / r, base.min, 150))
    base.draw()
  }
  function sketch() {
    if (!chart?.open || !on()) return
    const { base, top } = chart,
      { w, h, k } = base,
      dpr = min(2.5, devicePixelRatio || 1),
      c = top.getContext('2d')
    if (top.width !== Math.round(w * dpr) || top.height !== Math.round(h * dpr)) (top.width = Math.round(w * dpr)), (top.height = Math.round(h * dpr))
    c.setTransform(1, 0, 0, 1, 0, 0)
    c.clearRect(0, 0, top.width, top.height)
    c.setTransform(dpr * k, 0, 0, dpr * k, dpr * (w / 2 - base.x * k), dpr * (h / 2 - base.z * k))
    under(c, 0.55 / k)
    c.setTransform(dpr, 0, 0, dpr, 0, 0)
    const at_ = (x, z) => [(x - base.x) * k + w / 2, (z - base.z) * k + h / 2],
      say = (text, x, y, ink = '#193c39') => {
        c.font = '700 13px "Sarabun", "Leelawadee UI", "Thonburi", system-ui, sans-serif'
        c.textAlign = 'center'
        c.lineWidth = 4
        c.lineJoin = 'round'
        c.strokeStyle = '#fffdf3'
        c.strokeText(text, x, y)
        c.fillStyle = ink
        c.fillText(text, x, y)
      },
      dot = (x, z, r, ink) => {
        const [u, y] = at_(x, z)
        c.beginPath()
        c.arc(u, y, r, 0, 2 * PI)
        c.fillStyle = ink
        c.fill()
        c.lineWidth = 2.5
        c.strokeStyle = '#fff'
        c.stroke()
        return [u, y]
      },
      pic = (kind, x, z) => {
        const [u, y] = at_(x, z),
          im = (pics[kind] ||= Object.assign(new Image(), { src: THING_PICS[kind] }))
        c.beginPath()
        c.arc(u, y, 15, 0, 2 * PI)
        c.fillStyle = '#fffdf3'
        c.fill()
        c.lineWidth = 2
        c.strokeStyle = '#c98f16'
        c.stroke()
        if (im.complete && im.naturalWidth) c.drawImage(im, u - 12, y - 12, 24, 24)
      },
      wm = me()
    for (const h of g.hints) {
      const [u, y] = at_(h.x, h.z)
      say(`คำใบ้: ${THINGS[h.kind][0]}`, u, y - h.r * k - 6, '#8a5a00')
    }
    // (what your team has hidden)
    if (wm?.team === 'h') for (const t of g.things) if (t.state === 'hid') pic(t.kind, t.x, t.z)
    for (const p of party.pals.values()) {
      const s = p.seen && sight(p, p.N)
      if (!s?.dot) continue
      const [u, y] = dot(p.N.x, p.N.z, 6, s.dot)
      say(p.card.n, u, y - 11)
    }
    const you = club.lent.you?.()
    if (you) {
      const [u, y] = dot(you.x, you.z, 8, '#c0341d')
      say('คุณ', u, y - 13)
    }
  }
  const pics = {}

  // ---- what you may see of the others, and what you may do to them ----
  // is there nothing between the two of you?
  function inView(p, N) {
    if (time - (p.eyed ?? -9) < 0.25) return p.plain
    p.eyed = time
    const you = club.lent.you?.()
    if (!you) return (p.plain = false)
    const far = hypot(N.x - you.x, N.z - you.z)
    if (far > 1.3) return (p.plain = far < 0)
    for (let r = 0.03; r < far - 0.02; r += 0.04) {
      const x = mix(you.x, N.x, r / far),
        z = mix(you.z, N.z, r / far),
        y = mix(you.y + 0.047, N.y + 0.04, r / far),
        b = buildingAt(x, z)
      if ((b && !b.post && b.top > y) || solids.hides(x, y, z)) return (p.plain = false)
    }
    return (p.plain = true)
  }
  const ghost = (w) => on() && !w?.alive
  function sight(p, N) {
    const ink = tint(p.card.c)
    if (!on()) return { tag: ink, dot: ink }
    const w = me(),
      o = g.who[p.id]
    // the dead see everybody, and are seen by the dead
    if (ghost(o)) return ghost(w) ? { tag: INK.ghost, dot: INK.ghost } : null
    if (ghost(w)) return { tag: INK[o.team], dot: INK[o.team] }
    if (o.team === w.team) return { tag: INK.friend, dot: INK.friend }
    if (g.phase === 'hide' && w.team === 's') return null
    const holds = g.phase === 'seek' && g.things.find((t) => t.by === p.id && t.state === 'hand'),
      seen = holds && w.team === 's' && room().now() - holds.since > EXPOSED * 1000
    return { tag: seen || inView(p, N) ? INK.foe : null, dot: seen || (g.phase === 'hide' && w.team === 'h') ? INK.foe : null }
  }
  // (what they left standing must not give them away either)
  const conceals = (p) => {
    if (!on()) return false
    const w = me(),
      o = g.who[p.id]
    return ghost(w) ? false : ghost(o) || (g.phase === 'hide' && w.team === 's' && o.team !== 's')
  }
  function mayHit(p) {
    if (!on()) return true
    const w = me(),
      o = g.who[p.id]
    return g.phase === 'seek' && !ghost(w) && !ghost(o) && w.team !== o.team
  }

  // ---- how it has ended: who has won, and who was the best of all ----
  function results() {
    club.pin(false)
    const r = referee.result(g),
      c = q('.card'),
      w = me(),
      won = w && w.team === g.won,
      WHY = { found: 'หาของเจอครบทุกชิ้น', lost: 'ของทุกชิ้นหายไปนอกวง', nohiders: 'ไม่เหลือใครในทีมแอบแล้ว', noseekers: 'ไม่เหลือใครในทีมค้นหาแล้ว', time: 'หมดเวลา แต่ยังหาของไม่ครบ' },
      [small, h2, why] = c.firstElementChild.children,
      [h3a, h3b] = c.querySelectorAll('h3'),
      row = (p) => {
        const li = document.createElement('li'),
          [i, b, s] = ['i', 'b', 'span'].map((k) => document.createElement(k))
        i.style.background = tint(p.c)
        b.textContent = p.n + (p.id === club.id ? ' (คุณ)' : '')
        s.textContent = [p.finds ? `เจอ ${p.finds} ชิ้น` : '', p.alive ? '' : 'ตาย'].filter(Boolean).join(' · ')
        li.append(i, b, s)
        return li
      }
    card = true
    map(false)
    write(small, `จบรอบที่ ${g.no}`)
    write(h2, (g.won === 's' ? 'ทีมค้นหา' : 'ทีมแอบ') + 'ชนะ!')
    write(why, WHY[g.why] || '')
    c.dataset.won = g.won
    const mvp = c.querySelector('.mvp')
    mvp.hidden = !r.mvp
    if (r.mvp) {
      const [b, s] = mvp.querySelectorAll('b, span')
      write(b, r.mvp.n + (r.mvp.id === club.id ? ' (คุณ)' : ''))
      write(s, r.how === 'hid' ? 'MVP · ซ่อนของได้นานที่สุดโดยไม่มีใครเจอ' : `MVP · หาเจอมากที่สุด ${r.mvp.finds} ชิ้น` + (r.how === 'first' ? ' และเจอก่อนใคร' : ''))
    }
    write(h3a, `ผู้ชนะ ${r.winners.length} คน`)
    write(h3b, `อีกทีม ${r.losers.length} คน`)
    c.querySelector('.won').replaceChildren(...r.winners.map(row))
    c.querySelector('.rest').replaceChildren(...r.losers.map(row))
    offer()
    treasures.clear()
    for (const k of ['.warn', '.edge', '.way', '.hint', '.choose', '.shout']) q(k).classList.remove('show')
    club.lent.load?.(false)
    club.lent.still?.()
    // (a moment, to see what it was that ended it)
    setTimeout(() => card && c.classList.add('show'), 900)
    setTimeout(() => (won || !w ? club.lent.fanfare?.() : tone([[523], [494, 0.22], [440, 0.44, 0.8]])), 700)
    if (won) {
      club.lent.cheers?.(0.5, 3)
      for (const after of [900, 1700, 2600]) setTimeout(confetti, after)
    }
  }
  // who may begin the next round: whoever keeps it
  function offer() {
    if (!el) return
    q('.go [data-a=again]').hidden = !club.host()
  }
  function confetti() {
    const you = club.lent.you?.()
    if (!you || !card) return
    for (let i = 0; i < 54; i++) {
      const a = Math.random() * 2 * PI,
        r = 0.02 + Math.random() * 0.05
      mote(you.x + cos(a) * r, you.y + 0.075 + Math.random() * 0.03, you.z + sin(a) * r, cos(a) * 0.03 + either(0.03), 0.05 + Math.random() * 0.07, sin(a) * 0.03 + either(0.03), 0.0012 + Math.random() * 0.0012, TINTS[i % TINTS.length], 2.6 + Math.random(), 0.09)
    }
  }
  function done() {
    card = false
    q('.card').classList.remove('show')
    club.lent.resume?.()
  }
  return {
    begin, take, asked, stop, lead, end, frame, on, sight, mayHit, conceals, map,
    state: () => g,
    left(id) {
      // (somebody who has said goodbye does not come back)
      if (club.chief() && on() && g.who[id]?.alive) g.who[id].gone = GONE - 3
    },
    // how it stands, or how it has ended for somebody who was in it
    greet: (id) => g && (on() || (g.who[id] && room().now() - g.over < 180000)) && room().send(id, { t: 'hunt', g }),
    // you had lost the others: how it stands with them counts, whatever you have seen since
    doubt() {
      if (g) g.rev = -1
    },
    // the match with this number is over for the others (what came of it may still be on its way)
    lapse(no) {
      if (!on() || !(no >= g.no)) return
      const old = g
      setTimeout(() => {
        if (!on() || g.no !== old.no || club.chief()) return
        club.news('รอบที่เล่นอยู่จบไปแล้ว')
        end()
      }, 4000)
    },
    arrived() {
      if (g && el) el.classList.add('on'), draw(true)
    },
    // where you come in again when it is on
    home: () => (g?.phase === 'seek' ? g.ring.to.slice(0, 2) : null),
    flags: () => (on() ? (me()?.alive ? (hand && g.phase === 'seek' ? FLAG.holds : 0) : FLAG.ghost) : 0),
    offer,
    // a key. True: it was for the game
    key(code) {
      if (!g) return false
      if (code === 'Escape') {
        if (chart?.open) return map(false), club.lent.resume?.(), true
        if (card) return done(), true
        return false
      }
      if (!on()) return false
      if (code === 'KeyT') return map(), true
      const n = /^(?:Digit|Numpad)([1-5])$/.exec(code)
      if (n && picking()) return choose(Object.keys(THINGS)[n[1] - 1]), true
      if (!alive() || me().team !== 'h') return false
      if (code === 'KeyZ') return stash(), true
      if (code === 'KeyX') return ready(), true
      return false
    },
  }
})()
