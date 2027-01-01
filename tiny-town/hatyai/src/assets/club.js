// ---- together: rooms, who is in them, and what has been agreed there ----
// Somebody makes a room and gets a number of six digits; whoever has the number (or the link with it) comes in. What is to
// be played, where everybody meets and who is on which team is kept by the chief of the room (wire.js) and told to all.
const club = (() => {
  const SIDES = { s: 'ทีมค้นหา', h: 'ทีมแอบ' },
    GAMES = { hide: 'ซ่อนหา (Hide & Seek)', free: 'เที่ยวเล่นด้วยกัน' },
    touching = matchMedia('(pointer: coarse)').matches,
    spaced = (code) => code.slice(0, 3) + ' ' + code.slice(3),
    digits = (s) => String(s).replace(/[๐-๙]/g, (c) => '๐๑๒๓๔๕๖๗๘๙'.indexOf(c)).replace(/\D/g, '').slice(0, 6),
    make = (html) => {
      const t = document.createElement('template')
      t.innerHTML = html.trim()
      return t.content.firstChild
    },
    // (written only when it is another one)
    write = (el, text) => el.textContent !== text && (el.textContent = text)
  let lent = {}, // what the drive has to offer: drive.js
    room = null,
    // what has been agreed: { rev, host, was (whose room it is, while they have fallen silent), game, open, size, hide,
    // meet: { name, at }, team: { id: 's' | 'h' }, no }
    hall = null,
    fresh = true, // you have just come in
    strange = false, // you had lost the others: what they have agreed without you counts
    ahead = null, // the match that is on there, heard of before the room itself: one message has overtaken the other
    again = null, // what you knew of the room before your page was loaded anew: { code, term, mine (you kept it), hall }
    boss = '', // who keeps the room, as far as it has been said
    known = new Map(), // who has been announced already: id -> name
    silent = new Set(), // who has gone without a goodbye
    going = 0, // counts the attempts to get in: an old one that is late does not count any more
    wish = { game: 'hide', size: 'small', hide: 90, open: true, meet: null },
    myId = ''
  try {
    myId = sessionStorage.getItem('tinyTownId') || ''
    Object.assign(wish, JSON.parse(localStorage.getItem('tinyTownRoom') || '{}'))
  } catch {}
  const anew = () => {
    myId = Math.random().toString(36).slice(2, 10) + Math.random().toString(36).slice(2, 6)
    try {
      sessionStorage.setItem('tinyTownId', myId)
    } catch {}
  }
  if (!/^[a-z0-9]{6,20}$/.test(myId)) anew()
  // (a tab that was doubled has the same number as the first one: it takes another)
  const tabs = typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel('tiny-town')
  let twin = false
  if (tabs)
    tabs.onmessage = ({ data }) => {
      if (data?.ask === myId && room) tabs.postMessage({ have: myId })
      if (data?.have === myId) twin = true
    }
  async function onlyMe() {
    if (!tabs) return
    twin = false
    tabs.postMessage({ ask: myId })
    await new Promise((ok) => setTimeout(ok, 90))
    if (twin) anew()
  }
  const chief = () => room?.chief === myId,
    host = () => !!hall && hall.host === myId,
    everybody = () => (room ? [{ id: myId, n: room.n, card: room.card, me: true }, ...[...room.mates.values()].map((q) => ({ id: q.id, n: q.n, card: cardFrom(q.card), q }))].sort((a, b) => a.n - b.n) : [])

  // ---- the panel: your name, and how to get into a room ----
  let sheet = null,
    rooms = new Map(), // those that are open to everybody: code -> { …, at }
    guest = null // you have come with the link to a room: { code, back } (back: you were in it before the page was loaded again)
  const part = (q) => sheet.querySelector(q)
  function build() {
    sheet = make(`<div id="club" role="dialog" aria-modal="true" aria-label="เล่นออนไลน์" data-step="home"><div class="sheet">
      <header><h2></h2><small></small><button class="shut" aria-label="ปิด">✕</button></header>
      <div class="body">
        <section class="you"><label class="name"><span>ชื่อที่เพื่อนเห็น · พิมพ์ชื่อเองได้</span><input maxlength="40" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="done" placeholder="พิมพ์ชื่อของคุณ"></label>
          <div class="pick sex" role="radiogroup" aria-label="ตัวละคร"><button role="radio" data-s="0">ผู้ชาย</button><button role="radio" data-s="1">ผู้หญิง</button></div>
          <div class="tints" role="radiogroup" aria-label="สีเสื้อ">${TINTS.map((c, i) => `<button role="radio" data-c="${i}" aria-label="สีเสื้อ ${i + 1}" style="--c:${tint(i)}"></button>`).join('')}</div></section>
        <section class="home">
          <button class="make"><b>สร้างเกม</b><span>เลือกเกม แล้วส่งรหัสห้องให้เพื่อน</span></button>
          <form class="come"><label><span>มีรหัสห้องแล้ว</span><input inputmode="numeric" autocomplete="off" maxlength="9" placeholder="รหัส 6 ตัว" enterkeyhint="go"></label><button>เข้าร่วม</button></form>
          <div class="rooms"><h3>ห้องที่เปิดให้เข้าได้</h3><ul></ul><p></p></div>
        </section>
        <section class="new">
          <h3>เลือกเกม</h3>
          <div class="games" role="radiogroup" aria-label="เกม"><button role="radio" data-game="hide"><i>${['key', 'durian', 'chest'].map((k) => `<img alt="" src="${THING_PICS[k]}">`).join('')}</i><b>${GAMES.hide}</b><span>ทีมแอบเอาของไปซ่อน ทีมค้นหาตามหาให้ครบก่อนหมดเวลา วงบีบเข้ามาเรื่อยๆ ใครอยู่นอกวงตาย</span></button><button role="radio" data-game="free"><i><img alt="" src="${RIDE_PICS.bike}"></i><b>${GAMES.free}</b><span>ขับรถ เดิน พายเรือด้วยกันทั่วเมือง ไม่มีกติกา</span></button></div>
          <h3>จุดนัดพบ</h3><div class="spots" role="radiogroup" aria-label="จุดนัดพบ"></div>
          <div class="rules"><div><h3>วงแรกกว้างแค่ไหน</h3><div class="pick size" role="radiogroup" aria-label="ขนาดวงแรก">${Object.entries(AREAS).map(([k, a]) => `<button role="radio" data-size="${k}">${a.name}</button>`).join('')}</div><small></small></div>
            <div><h3>เวลาให้ทีมแอบไปซ่อนของ</h3><div class="pick hide" role="radiogroup" aria-label="เวลาซ่อนของ">${HIDE_TIMES.map((s) => `<button role="radio" data-hide="${s}">${s < 60 ? s + ' วิ' : Math.floor(s / 60) + (s % 60 ? ':' + String(s % 60).padStart(2, '0') : '') + ' นาที'}</button>`).join('')}</div></div></div>
          <label class="open"><input type="checkbox"><span>ให้คนอื่นเห็นห้องนี้ในรายการ และเข้ามาเล่นได้</span></label>
        </section>
      </div>
      <div class="tell"><p class="say" role="status"></p><button class="quit">ยกเลิก</button></div>
      <div class="end"><small>ไม่ต้องสมัคร ผู้เล่นหากันเจอผ่านเซิร์ฟเวอร์กลางสาธารณะ (Nostr) โดยข้อความถูกเข้ารหัส แล้วเชื่อมถึงกันโดยตรง เครื่องของคนในห้องเดียวกันจึงเห็นเลข IP ของกันได้</small><button class="back">กลับ</button><button class="start"></button></div>
    </div></div>`)
    document.body.append(sheet)
    const name = part('.name input'),
      code = part('.come input')
    // (one press, and what is written takes the place of the name that was there. Letting go of the button sets the caret:
    // so once more then, but never later, when the first letters may be there already)
    let whole = false
    name.onfocus = () => {
      whole = true
      name.select()
    }
    name.onclick = () => {
      if (whole) name.select()
      whole = false
    }
    name.oninput = () => {
      whole = false
      myCard.n = nameFrom(name.value) || myCard.n
    }
    name.onchange = () => {
      name.value = myCard.n
      changed()
    }
    for (const b of sheet.querySelectorAll('.sex button')) b.onclick = () => ((myCard.s = +b.dataset.s), changed())
    for (const b of sheet.querySelectorAll('.tints button')) b.onclick = () => ((myCard.c = +b.dataset.c), changed())
    part('.shut').onclick = shut
    part('.quit').onclick = () => {
      going++
      if (room && fresh) leave()
      busy(false)
      say('')
      browse()
    }
    part('.make').onclick = () => step('new')
    part('.back').onclick = () => (going++, say(''), step(room || part('.sheet').classList.contains('busy') ? null : 'home'))
    part('.come').onsubmit = (e) => {
      e.preventDefault()
      const c = digits(code.value)
      c.length === 6 ? comeIn(c) : say('รหัสห้องมีตัวเลข 6 ตัว', true)
    }
    code.oninput = () => {
      const c = digits(code.value)
      code.value = c.length > 3 ? spaced(c) : c
    }
    const spots = part('.spots')
    for (const s of [{ name: 'ตรงที่อยู่ตอนนี้', here: true }, ...startSpots()]) {
      const b = make('<button role="radio"></button>')
      b.textContent = s.name
      b.spot = s
      b.onclick = () => ((wish.meet = s.here ? 'here' : s.name), shows())
      spots.append(b)
    }
    for (const [q, k] of [['.games', 'game'], ['.size', 'size'], ['.hide', 'hide']])
      for (const b of part('.new ' + q).children) b.onclick = () => ((wish[k] = k === 'hide' ? +b.dataset.hide : b.dataset[k]), shows())
    part('.open input').onchange = (e) => (wish.open = e.target.checked)
    part('.start').onclick = () => (sheet.dataset.step === 'home' ? shut() : room ? settle() : found())
    // (nothing may be given back here: "false" from an on… refuses the press, and then no field could be written in)
    sheet.onpointerdown = (e) => {
      if (e.target === sheet) shut()
    }
  }
  // Esc shuts it, Tab stays in it, and no key gets through to the map or the car
  addEventListener(
    'keydown',
    (e) => {
      if (!shown()) return
      e.stopImmediatePropagation()
      if (e.code === 'Escape') shut()
      // (a guest has only to write their name)
      else if (e.key === 'Enter' && e.target === part('.name input')) {
        e.preventDefault()
        e.target.blur()
        if (sheet.classList.contains('due')) part('.come button').click()
      }
      else if (e.code === 'Tab') {
        const all = [...sheet.querySelectorAll('button, input')].filter((b) => b.offsetParent && !b.disabled),
          i = all.indexOf(document.activeElement)
        if (i < 0 || i === (e.shiftKey ? 0 : all.length - 1)) e.preventDefault(), all.at(e.shiftKey ? -1 : 0).focus()
      }
    },
    true,
  )
  const checked = (b, on) => b.setAttribute('aria-checked', on)
  function shows() {
    for (const b of sheet.querySelectorAll('.sex button')) checked(b, +b.dataset.s === myCard.s)
    for (const b of sheet.querySelectorAll('.tints button')) checked(b, +b.dataset.c === myCard.c)
    for (const k of ['game', 'size', 'hide']) for (const b of sheet.querySelectorAll(`.new [data-${k}]`)) checked(b, b.dataset[k] === String(wish[k]))
    const { at } = meeting()
    for (const b of part('.spots').children) {
      b.hidden = !!b.spot.here && !lent.here?.()
      checked(b, b.spot.here ? wish.meet === 'here' : b.spot.x === at[0] && b.spot.z === at[1])
    }
    part('.rules').hidden = wish.game !== 'hide'
    part('.size + small').textContent = AREAS[wish.size].about
    part('.open input').checked = wish.open
  }
  // where it was agreed to meet: one of the well-known places, or where you are
  function meeting() {
    const here = wish.meet === 'here' && lent.here?.()
    if (here) return { name: lent.tell(...here).name || 'จุดนัดพบ', at: here.map((v) => +v.toFixed(3)) }
    const all = startSpots(),
      s = all.find((q) => q.name === wish.meet) || all.find((q) => /กิมหยง/.test(q.name)) || all[0]
    return { name: s.name, at: [s.x, s.z] }
  }
  function step(to) {
    if (!to) return shut()
    sheet.dataset.step = to
    // (in a room the first page has only your name and looks: you are in one already)
    const home = to === 'home',
      due = home && !room && guest
    sheet.classList.toggle('inside', !!room)
    // (whoever has been asked in by a friend sees that first, and not how to make a game)
    sheet.classList.toggle('due', !!due)
    part('.make b').textContent = due ? 'หรือสร้างเกมเอง' : 'สร้างเกม'
    part('.come span').textContent = due ? 'รหัสห้อง' : 'มีรหัสห้องแล้ว'
    part('h2').textContent = due ? `${due.back ? 'กลับเข้าห้อง' : 'เพื่อนชวนเข้าห้อง'} ${spaced(due.code)}` : home ? (room ? 'ชื่อและตัวละคร' : 'เล่นออนไลน์กับเพื่อน') : room ? 'ตั้งค่าเกม' : 'สร้างเกม'
    part('header small').textContent = due ? (due.back ? 'กด “เข้าร่วม” เพื่อเล่นต่อ' : 'ตั้งชื่อ เลือกตัวละคร แล้วกด “เข้าร่วม”') : home ? (room ? 'เปลี่ยนแล้วเพื่อนในห้องเห็นทันที' : 'สร้างห้องแล้วส่งรหัสให้เพื่อน หรือเข้าห้องที่มีอยู่') : room ? 'มีผลกับรอบต่อไป' : 'เพื่อนเข้าห้องแล้วจะมาโผล่ที่จุดนัดพบ'
    part('.start').textContent = room ? (home ? 'เสร็จแล้ว' : 'บันทึก') : 'สร้างห้อง'
    // what there is to say stands where you have just pressed
    home ? part('.rooms').before(part('.tell')) : part('.end').before(part('.tell'))
    part('.body').scrollTo(0, 0)
    shows()
  }
  function open(to = 'home') {
    if (!sheet) build()
    lent.still?.()
    sheet.classList.add('on')
    part('.name input').value = myCard.n
    busy(false)
    say('')
    step(to)
    if (!room) browse()
    if (touching) return
    const due = sheet.classList.contains('due')
    part(due ? (guest.back ? '.come button' : '.name input') : to === 'home' ? '.make' : '.start').focus({ preventScroll: true })
    if (due && !guest.back) part('.name input').select()
  }
  function shut() {
    if (!sheet?.classList.contains('on')) return
    going++
    // (still in front of the door: you do not want to get in any more)
    if (room && fresh) leave()
    sheet.classList.remove('on')
    lounge.unwatch()
    // (nobody to talk to: the lines are given back)
    if (!room) courier.close()
    lent.resume?.()
  }
  const shown = () => !!sheet?.classList.contains('on'),
    // (joins: it may take a while until somebody answers, and can be given up)
    busy = (on, joins = false) => {
      part('.sheet').classList.toggle('busy', on)
      part('.sheet').classList.toggle('joins', on && joins)
    }
  function say(text, bad = false) {
    if (!sheet) return
    part('.say').textContent = text
    part('.say').classList.toggle('bad', bad)
  }
  // your name or your looks are others now
  function changed() {
    try {
      localStorage.setItem('tinyTownMe', JSON.stringify(myCard))
    } catch {}
    lent.dressUp?.()
    room?.renew({ ...myCard })
    if (sheet) shows()
    drawList()
  }
  // ---- the rooms that are open to everybody
  function browse() {
    rooms.clear()
    listRooms('กำลังหาห้องที่เปิดอยู่…')
    const mine = going
    courier.open().then((up) => {
      if (mine !== going || room || !shown()) return
      if (!up) return listRooms('ยังเชื่อมต่อเซิร์ฟเวอร์กลางไม่ได้ ลองใหม่อีกครั้ง หรือลองเครือข่ายอื่น')
      setTimeout(() => mine === going && listRooms(), 2600)
      lounge.watch((m) => {
        const code = digits(m.code)
        if (code.length !== 6) return
        if (m.gone) rooms.delete(code)
        else rooms.set(code, { code, name: nameFrom(m.name) || 'ผู้เล่น', n: num(m.n, 1, MOST_MATES, 1), game: m.game === 'hide' ? 'hide' : 'free', on: !!m.on, meet: nameFrom(m.meet), at: performance.now() })
        listRooms()
      })
    })
  }
  let none = ''
  function listRooms(text) {
    if (!sheet) return
    if (text !== undefined || none !== '') none = text ?? ''
    const ul = part('.rooms ul'),
      all = [...rooms.values()].filter((r) => performance.now() - r.at < 20000).sort((a, b) => a.on - b.on || b.n - a.n).slice(0, 12)
    ul.replaceChildren(
      ...all.map((r) => {
        const li = make('<li><button><b></b><span></span><i></i></button></li>')
        li.querySelector('b').textContent = 'ห้องของ ' + r.name
        li.querySelector('span').textContent = [GAMES[r.game], r.meet, r.on ? 'กำลังเล่นอยู่ เข้าไปดูก่อนได้' : 'รอเริ่ม'].filter(Boolean).join(' · ')
        li.querySelector('i').textContent = `${r.n}/${MOST_MATES}`
        li.firstChild.disabled = r.n >= MOST_MATES
        li.firstChild.onclick = () => comeIn(r.code)
        return li
      }),
    )
    part('.rooms p').textContent = all.length ? '' : none || 'ยังไม่มีห้องเปิดอยู่ตอนนี้ กด “สร้างเกม” แล้วชวนเพื่อนได้เลย'
  }
  setInterval(() => shown() && !room && rooms.size && listRooms(), 4000)

  // ---- into a room
  async function found() {
    try {
      localStorage.setItem('tinyTownRoom', JSON.stringify(wish))
    } catch {}
    const { game, size, hide, open } = wish
    let code = ''
    for (const v of crypto.getRandomValues(new Uint8Array(6))) code += v % 10
    await enter(code, { rev: 1, host: '', game, size, hide, open, meet: meeting(), team: {}, no: 0 })
  }
  const comeIn = (code) => enter(code, again?.code === code ? again : null)
  // plan: what is agreed there, if you make it. (With a term: you were in it before your page was loaded anew. Whoever is
  // there now is asked first; if nobody answers, it is opened again under the same number. The one who kept it does not
  // wait as long for that as the others)
  async function enter(code, plan) {
    const mine = ++going,
      kept = plan?.term ? plan : null,
      asks = !plan || (!!kept && !kept.sure)
    lounge.unwatch()
    busy(true, asks)
    say(plan && !kept ? 'กำลังสร้างห้อง…' : `กำลัง${kept || (guest?.back && guest.code === code) ? 'กลับ' : ''}เข้าห้อง ${spaced(code)}…`)
    if (room) leave()
    // (looks of your own, now that others see you)
    if (!myCard.z) myCard.z = 1 + Math.floor(Math.random() * 9999)
    changed()
    const [up, secret] = await Promise.all([courier.open(), secretOf('room ' + code), onlyMe()])
    if (mine !== going) return
    if (!up) return busy(false), say('เชื่อมต่อเซิร์ฟเวอร์กลางไม่ได้ ลองใหม่อีกครั้ง หรือเครือข่ายนี้อาจปิดกั้นอยู่', true)
    known = new Map()
    silent.clear()
    fresh = true
    strange = false
    boss = ''
    again = asks ? kept : null
    const r = openRoom({ code, secret, id: myId, card: { ...myCard }, founder: asks ? 0 : kept ? kept.term + 1 : 1, patience: !kept ? 80 : kept.mine ? 3 : 12, ear })
    room = r
    hall = asks ? null : kept ? kept.hall : plan
    party.room = r
    if (hall && hall.host !== myId) {
      if (kept) hall.was ??= hall.host
      hall.host = myId
    }
    await r.start()
    if (asks || room !== r) return
    hall.team[myId] ? tellHall() : side(myId)
    arrive(kept ? 'เปิดห้อง' : 'สร้างห้องแล้ว รหัส')
  }
  const ear = {
    inside() {},
    list: () => people(),
    link: (q) => greet(q.id),
    left(q) {
      // (said goodbye; whoever has only fallen silent may be back in a moment)
      if (q.gone) hunt.left(q.id)
      else if (q.quiet > 5000) silent.add(q.id)
    },
    waiting: () => say('ยังไม่มีใครตอบ กำลังรออยู่… ถ้าเพื่อนเพิ่งส่งลิงก์มา บอกให้เพื่อนกลับไปเปิดหน้าเกมไว้ หรือตรวจรหัสห้องอีกครั้ง'),
    // the others have gone on without you, and you come after them
    moved() {
      strange = true
      hunt.doubt()
    },
    cast(from, ds) {
      for (const d of ds) party.hear(from, d)
    },
    message: (from, m) => heard(from, m),
    chief(given) {
      strange = false
      if (given?.hall) hall = given.hall
      if (hall) hall.rev += 5
      hunt.lead(given?.g)
      if (hall) people(), tellHall()
    },
    heirs: () => everybody().sort((a, b) => !!b.q?.link?.open - !!a.q?.link?.open || a.n - b.n).map((o) => o.id),
    out(why) {
      const was = room && hall && !fresh,
        { code } = room,
        mine = again
      gone()
      if (why === 'nobody' && mine) return void enter(code, { ...mine, sure: true })
      if (why === 'lost') guest = { code, back: true }
      const text = { nobody: 'ไม่มีใครตอบจากห้องนี้ ตรวจรหัสอีกครั้ง หรือห้องอาจปิดไปแล้ว', full: `ห้องนี้เต็มแล้ว (${MOST_MATES} คน)`, version: 'เกมคนละรุ่นกับคนในห้อง ให้ทั้งสองฝั่งรีเฟรชหน้าเว็บแล้วลองใหม่', kicked: 'หัวหน้าห้องให้คุณออกจากห้องแล้ว', lost: 'หลุดจากห้อง การเชื่อมต่อขาดหายไป' }[why] || 'เข้าห้องไม่ได้'
      if (was) news(text, 'bad')
      if (!was || guest || !lent.driving?.()) {
        shown() ? (step('home'), browse()) : open()
        if (guest) part('.come input').value = spaced(guest.code)
        busy(false)
        say(text, true)
      }
    },
  }
  // who is there: those who have come and gone since the last time
  function people() {
    if (!room || (!hall && !fresh)) return
    const all = everybody()
    for (const { id, card, q } of all) {
      if (!q) continue
      const p = party.pals.get(id)
      if (!p) party.enlist(q)
      else (p.q = q), party.dress(p)
      if (known.has(id)) {
        known.set(id, card.n)
        continue
      }
      known.set(id, card.n)
      if (!fresh) news(`${card.n} ${silent.delete(id) ? 'กลับมาแล้ว' : 'เข้ามาแล้ว'}`, 'in')
      if (chief() && hall) {
        // (the room is theirs, they had only fallen silent)
        if (hall.was === id) (hall.host = id), (hall.was = null), tellHall()
        side(id)
        greet(id)
      }
    }
    for (const [id, name] of [...known])
      if (!all.some((o) => o.id === id)) {
        known.delete(id)
        const p = party.pals.get(id)
        if (p) party.dismiss(p)
        if (!fresh) news(`${name} ${silent.has(id) ? 'ขาดการเชื่อมต่อ' : 'ออกจากห้องแล้ว'}`, 'out')
        if (!hall || !chief()) continue
        if (!silent.has(id)) delete hall.team[id]
        if (hall.host !== id) continue
        // (somebody has to be able to begin)
        if (silent.has(id)) hall.was ??= id
        hall.host = myId
        tellHall()
      }
    if (chief()) lounge.tell()
    drawList()
  }
  // a side for somebody new: where there are fewer
  function side(id) {
    if (hall.team[id]) return
    const n = (t) => everybody().filter((o) => hall.team[o.id] === t).length
    hall.team[id] = n('h') < n('s') ? 'h' : 's'
    tellHall()
  }
  const agreed = () => ({ t: 'hall', hall, on: hunt.on() })
  function tellHall() {
    hall.rev++
    room.tellAll(agreed())
    hall.open ? lounge.keep(about) : lounge.drop(room.code)
    keep()
    crown()
    drawList()
  }
  // how it stands, for somebody who may have missed something
  function greet(id) {
    if (!chief() || !hall || fresh) return
    room.send(id, agreed())
    hunt.greet(id)
  }
  // should the phone throw this page away
  function keep() {
    try {
      sessionStorage.setItem('tinyTownHall', JSON.stringify({ code: room.code, term: room.term, mine: chief(), hall }))
    } catch {}
  }
  function crown() {
    if (hall.host === boss) return
    const name = boss && everybody().find((o) => o.id === hall.host)?.card.n
    boss = hall.host
    if (name) news(boss === myId ? 'คุณเป็นหัวหน้าห้องแล้ว' : `${name} เป็นหัวหน้าห้อง`)
  }
  const about = () => room && hall && { code: room.code, name: everybody().find((o) => o.id === hall.host)?.card.n || myCard.n, n: 1 + room.mates.size, game: hall.game, on: hunt.on(), meet: hall.meet.name }
  function heard(from, m) {
    if (m.t === 'blow') return party.struck(from, m)
    if (m.t === 'bump') return party.bumped(from, m)
    if (from === room?.chief) {
      // (the match you are still in has come to an end while you did not hear anything)
      if (m.t === 'hall' && m.on === false && m.hall) hunt.lapse(m.hall.no)
      if (m.t === 'hall' && m.hall && (!hall || m.hall.rev > hall.rev || fresh || strange)) {
        const h = m.hall
        if (!Array.isArray(h.meet?.at) || !h.meet.at.every(Number.isFinite) || !h.team) return
        h.meet.name = nameFrom(h.meet.name)
        if (!AREAS[h.size]) h.size = 'small'
        hall = h
        strange = false
        if (fresh) arrive()
        keep()
        crown()
        drawList()
        if (ahead) hunt.take(ahead)
        ahead = null
        return
      }
      // (it would shut the panel, and that means: you do not want to get in any more)
      if (m.t === 'hunt') return fresh ? void (ahead = m.g) : hunt.take(m.g)
    }
    if (chief()) {
      if (m.t === 'ask') asked(from, m)
      else if (m.t === 'do') hunt.asked(from, m)
    }
  }
  // what somebody wants: the chief decides
  const ask = (m) => (chief() ? asked(myId, m) : room?.send(room.chief, { t: 'ask', ...m }))
  function asked(from, m) {
    if (!hall) return
    const boss = from === hall.host,
      who = m.id ?? from
    if (m.a === 'team' && (who === from || boss) && SIDES[m.team] && everybody().some((o) => o.id === who)) hall.team[who] = m.team
    else if (!boss) return
    else if (m.a === 'shuffle') {
      const ids = everybody().map((o) => o.id)
      for (let i = ids.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1))
        ;[ids[i], ids[j]] = [ids[j], ids[i]]
      }
      ids.forEach((id, i) => (hall.team[id] = i % 2 ? 'h' : 's'))
    } else if (m.a === 'set' && m.hall) {
      const { game, size, hide, open, meet } = m.hall
      Object.assign(hall, { game: GAMES[game] ? game : hall.game, size: AREAS[size] ? size : hall.size, hide: HIDE_TIMES.includes(hide) ? hide : hall.hide, open: !!open, meet: Array.isArray(meet?.at) && meet.at.every(Number.isFinite) ? meet : hall.meet })
    } else if (m.a === 'kick' && who !== myId) return room.kick(who)
    else if (m.a === 'start' || m.a === 'again') {
      if (hall.game !== 'hide' || hunt.on()) return
      if (m.a === 'again') for (const id in hall.team) hall.team[id] = hall.team[id] === 's' ? 'h' : 's'
      const all = everybody().map(({ id, card }) => ({ id, n: card.n, c: card.c, team: hall.team[id] || 's' }))
      if (!all.some((p) => p.team === 's') || !all.some((p) => p.team === 'h')) return
      hall.no++
      hunt.begin(hall, all)
    } else if (m.a === 'stop') return hunt.stop()
    else return
    tellHall()
  }
  function settle() {
    const { game, size, hide, open } = wish
    try {
      localStorage.setItem('tinyTownRoom', JSON.stringify(wish))
    } catch {}
    ask({ a: 'set', hall: { game, size, hide, open, meet: meeting() } })
    shut()
  }

  // ---- into the town: everybody to a place of their own along the streets round the meeting point
  function slotsAt(x, z) {
    const all = []
    for (const [ri, road] of roads.entries()) {
      const b = (road.box ||= boxOf(road))
      if (road.length < 1 || bazaar.walk.has(ri) || hypot(max(b[0] - x, 0, x - b[1]), max(b[2] - z, 0, z - b[3])) > 2.6) continue
      for (let n = 0.35; n < road.length - 0.35; n += 0.28) {
        if (lift[ri](n) > 0.02) continue
        for (const s of town.roadOneway?.[ri] ? [-1] : [1, -1]) {
          const [u, w, a] = road.at(n, bazaar.berth(ri, s, n)),
            d = hypot(u - x, w - z)
          if (d < 2.6 && !dipAt(u, w) && !solid(u, w, true, roadY(u, w))) all.push({ x: u, z: w, h: s < 0 ? a : wrapped(a + PI), y: roadY(u, w) + 0.15 * LV, d: d + (busy_(ri) ? 0 : 0.12) })
        }
      }
    }
    const out = []
    for (const s of all.sort((a, b) => a.d - b.d)) if (out.length < 48 && !out.some((o) => hypot(o.x - s.x, o.z - s.z) < 0.27)) out.push(s)
    return out
  }
  const busy_ = (ri) => (town.roadClass?.[ri] || 'major') !== 'minor'
  function placeFor(id, [x, z] = hunt.home() || hall.meet.at) {
    const all = everybody(),
      i = max(0, all.findIndex((o) => o.id === id)),
      slots = slotsAt(x, z),
      cars = lanes.flatMap((ln) => ln.cars).filter((q) => q.car.visible).map((q) => q.car.o.position)
    if (!slots.length) return null
    // (a car of the city stands there: the next one that is nobody else's either)
    for (let k = i; k < slots.length; k += max(1, all.length)) if (!cars.some((p) => hypot(p.x - slots[k].x, p.z - slots[k].z) < 0.2)) return slots[k]
    return slots[i % slots.length]
  }
  function arrive(how = guest?.back ? 'กลับเข้าห้อง' : 'เข้าห้อง') {
    fresh = false
    guest = again = null
    stayAwake()
    known = new Map([...known].filter(([id]) => room.mates.has(id)))
    try {
      const { pathname, hash } = location
      history.replaceState(null, '', pathname + '?room=' + room.code + hash)
      sessionStorage.setItem('tinyTownIn', room.code)
      sessionStorage.setItem('tinyTownSeen', Date.now())
    } catch {}
    // (packing the town takes some seconds, in which nobody hears from you)
    room.tellAll({ t: 'busy', ms: 40000 })
    say('กำลังเข้าเมือง…')
    setTimeout(() => {
      if (!room || !hall) return
      going++
      sheet?.classList.remove('on')
      lounge.unwatch()
      lent.go(placeFor(myId))
      room?.tellAll({ t: 'here' })
      people()
      news(`${how} ${spaced(room.code)}${/แล้ว/.test(how) ? '' : ' แล้ว'}`)
      pin(true)
      hunt.arrived()
    }, 60)
  }
  // out of it again
  function gone() {
    // (a number that nobody has answered to stays in the address: it can be tried again)
    const was = !fresh
    room = party.room = hall = ahead = null
    fresh = true
    lamp?.release()
    known.clear()
    for (const { li } of rows.values()) li.remove()
    rows.clear()
    hunt.end()
    pin(false)
    lounge.unwatch()
    pill()
    lent.dressUp?.()
    try {
      if (was) history.replaceState(null, '', location.pathname + location.hash)
      sessionStorage.removeItem('tinyTownIn')
      sessionStorage.removeItem('tinyTownHall')
    } catch {}
  }
  function leave(say_ = false) {
    if (!room) return
    const r = room
    if (r.chief === myId) lounge.drop(r.code)
    r.leave()
    gone()
    if (say_) news('ออกจากห้องแล้ว')
    setTimeout(() => !room && !shown() && courier.close(), 1500)
  }

  // ---- who is here: Tab, or the button at the top ----
  let list = null,
    pinned = false,
    held = 0
  const rows = new Map()
  function buildList() {
    list = make(`<div id="mates" role="dialog" aria-label="ผู้เล่นในห้อง"><header><div><b></b><small></small></div><button class="ask" data-a="share">ชวนเพื่อน</button><button class="shut" data-a="shut" aria-label="ปิด">✕</button></header>
      <div class="teams"><section data-team="s"><h3><b></b><i></i></h3><ul></ul></section><section data-team="h"><h3><b></b><i></i></h3><ul></ul></section></div>
      <p class="hint"></p>
      <div class="end"><button data-a="start" class="start">เริ่มเกม</button><button data-a="side">ย้ายทีม</button><button data-a="shuffle">สุ่มทีม</button><button data-a="set">ตั้งค่า</button><button data-a="stop">เลิกรอบนี้</button><button data-a="me">ชื่อ/ตัวละคร</button><button data-a="leave">ออกจากห้อง</button></div></div>`)
    document.body.append(list)
    list.onclick = (e) => {
      const b = e.target.closest('[data-a]'),
        { a, id } = b?.dataset || {}
      if (!b) return
      b.blur()
      if (a === 'shut') pin(false)
      else if (a === 'share') share()
      else if (a === 'side') ask({ a: 'team', team: hall.team[myId] === 's' ? 'h' : 's' })
      else if (a === 'move') ask({ a: 'team', id, team: hall.team[id] === 's' ? 'h' : 's' })
      else if (a === 'kick') ask({ a: 'kick', id })
      else if (a === 'me') open('home')
      else if (a === 'set') {
        Object.assign(wish, { game: hall.game, size: hall.size, hide: hall.hide, open: hall.open, meet: startSpots().some((s) => s.name === hall.meet.name) ? hall.meet.name : wish.meet })
        open('new')
      } else if (a === 'leave') leave(true)
      else ask({ a })
    }
  }
  const visible = () => !!room && !fresh && !!lent.driving?.() && (pinned || held > 0)
  function pin(on) {
    pinned = on
    if (on) lent.free?.()
    drawList()
  }
  // held down: as long as it is held; pressed for a moment: until the next time
  function tab(down) {
    if (!room) return down && lent.tip?.(touching ? 'ยังไม่ได้อยู่ในห้องออนไลน์' : 'ยังไม่ได้อยู่ในห้องออนไลน์ · กด O เพื่อสร้างหรือเข้าห้อง', 2600)
    if (down) held ||= performance.now()
    else if (held) {
      const short = performance.now() - held < 260
      held = 0
      if (short) return pin(!pinned)
    }
    drawList()
  }
  function share() {
    // (LINE opens a link in a window of its own that is gone as soon as you go back to the chat, unless it is told not to)
    const url = location.origin === 'null' || !/^http/.test(location.protocol) ? '' : location.origin + location.pathname + '?room=' + room.code + '&openExternalBrowser=1',
      text = `มาเล่นเมืองจิ๋วหาดใหญ่ด้วยกัน รหัสห้อง ${spaced(room.code)}`,
      told = () => lent.tip?.('คัดลอกแล้ว ส่งให้เพื่อนได้เลย', 2200)
    if (touching && navigator.share) return navigator.share({ text, ...(url ? { url } : {}) }).catch(() => {})
    const all = url ? text + '\n' + url : text
    if (navigator.clipboard?.writeText) return navigator.clipboard.writeText(all).then(told, () => prompt('ส่งรหัสหรือลิงก์นี้ให้เพื่อน', url || room.code))
    prompt('ส่งรหัสหรือลิงก์นี้ให้เพื่อน', url || room.code)
  }
  // what somebody is doing just now, as far as you may know
  function doing({ id, me }) {
    const g = hunt.state(),
      w = g?.who[id],
      p = party.pals.get(id),
      q = room.mates.get(id)
    if (q && !p?.buf.length && !q.link?.open) return 'กำลังเชื่อมต่อ…'
    if (!me && p && performance.now() - p.heard > 3500) return 'พักหน้าจอ'
    if (w && hunt.on()) {
      const out = !w.alive ? 'ออกจากเกมแล้ว' : w.team === 'h' && g.phase === 'hide' && w.ready ? 'ซ่อนเสร็จแล้ว' : ''
      if (out || w.team !== g.who[myId]?.team) return out || (w.finds ? `เจอ ${w.finds} ชิ้น` : 'ยังอยู่ในเกม')
    } else if (g && hunt.on()) return 'รอรอบต่อไป'
    if (!me && p.N.how === HOW.away) return 'ดูแผนที่อยู่'
    const at = me ? lent.here?.() : [p.N.x, p.N.z],
      how = me ? lent.how?.() : p.N.how >= HOW.ride ? RIDEABLE[p.N.how - HOW.ride]?.name : p.N.how === HOW.swim ? 'swim' : 'foot'
    return [DOES[how] || 'ขับรถ', at && lent.tell(...at).street, w?.finds ? `เจอ ${w.finds} ชิ้น` : ''].filter(Boolean).join(' · ')
  }
  const DOES = { foot: 'เดิน', swim: 'ว่ายน้ำ', sedan: 'ขับรถเก๋ง', pickup: 'ขับกระบะ', bike: 'ขี่มอเตอร์ไซค์', saleng: 'ขี่ซาเล้ง', tuktuk: 'ขับตุ๊กตุ๊ก', songthaew: 'ขับสองแถว', van: 'ขับรถตู้', truck: 'ขับรถบรรทุก', longtail: 'ขับเรือหางยาว', sampan: 'พายเรือ' }
  function drawList() {
    lent.count?.(room && !fresh ? 1 + room.mates.size : 0)
    pill()
    const on = visible() && !!hall
    document.body.classList.toggle('listing', on)
    if (!on) return list?.classList.remove('on')
    if (!list) buildList()
    const all = everybody(),
      teams = hall.game === 'hide',
      playing = hunt.on(),
      boss = host(),
      side_ = (q) => list.querySelector(q)
    list.classList.add('on')
    list.classList.toggle('held', !pinned)
    list.classList.toggle('one', !teams)
    write(side_('header b'), GAMES[hall.game])
    write(side_('header small'), `ห้อง ${spaced(room.code)} · ${all.length} คน · นัดพบ${hall.meet.name}${teams ? ` · วงแรก${AREAS[hall.size].name} · ซ่อน ${hall.hide} วิ` : ''}`)
    for (const [id, r] of rows) if (!all.some((o) => o.id === id)) r.li.remove(), rows.delete(id)
    const count = { s: 0, h: 0 }
    for (const o of all) {
      const team = teams ? hunt.state()?.who[o.id]?.team && playing ? hunt.state().who[o.id].team : hall.team[o.id] || 's' : 's'
      count[team]++
      let r = rows.get(o.id)
      if (!r) {
        const li = make('<li><i></i><div><b></b><small></small></div><em></em><button data-a="move" title="ย้ายไปอีกทีม" aria-label="ย้ายไปอีกทีม">⇄</button><button data-a="kick" title="ให้ออกจากห้อง" aria-label="ให้ออกจากห้อง">✕</button></li>')
        for (const b of li.querySelectorAll('button')) b.dataset.id = o.id
        rows.set(o.id, (r = { li }))
      }
      const ul = list.querySelector(`[data-team='${team}'] ul`),
        { li } = r
      if (li.parentNode !== ul) ul.append(li)
      li.style.setProperty('--c', tint(o.card.c))
      li.classList.toggle('me', !!o.me)
      li.classList.toggle('dead', playing && hunt.state()?.who[o.id]?.alive === false)
      write(li.querySelector('b'), (o.id === hall.host ? '👑 ' : '') + o.card.n + (o.me ? ' (คุณ)' : ''))
      write(li.querySelector('small'), doing(o))
      write(li.querySelector('em'), o.q ? (o.q.link?.open ? (o.q.rtts.length > 1 && o.q.rtt < 2000 ? max(1, Math.round(o.q.rtt)) + ' ms' : '') : o.q.rtt ? 'ผ่านตัวกลาง' : '') : '')
      const [move, kick] = li.querySelectorAll('button')
      move.hidden = !boss || !teams || playing || !!o.me
      kick.hidden = !boss || !!o.me
    }
    for (const t of ['s', 'h']) {
      write(list.querySelector(`[data-team='${t}'] h3 b`), teams ? SIDES[t] : 'ผู้เล่น')
      write(list.querySelector(`[data-team='${t}'] h3 i`), String(count[t]))
    }
    const ready = count.s > 0 && count.h > 0
    for (const [a, yes] of [['start', teams && boss && !playing], ['side', teams && !playing], ['shuffle', teams && boss && !playing && all.length > 2], ['set', boss && !playing], ['stop', boss && playing]]) list.querySelector(`.end [data-a='${a}']`).hidden = !yes
    side_('.start').disabled = !ready
    write(side_('.hint'), !teams || playing ? '' : !ready ? (all.length < 2 ? `ส่งรหัส ${spaced(room.code)} ให้เพื่อน แล้วรอเพื่อนเข้ามา (ต้องมีอย่างน้อย 2 คน)` : 'ต้องมีคนทั้งสองทีมก่อนจึงเริ่มได้') : boss ? 'พร้อมแล้ว กด “เริ่มเกม” ได้เลย' : 'รอหัวหน้าห้อง (👑) กดเริ่มเกม')
  }
  let seen = 0
  setInterval(() => {
    if (!room) return
    if (visible()) drawList()
    // (somebody has come while your page was out of sight)
    hidden()
    if (!fresh && performance.now() - seen > 5000) {
      seen = performance.now()
      try {
        sessionStorage.setItem('tinyTownSeen', Date.now())
      } catch {}
    }
    // (on the map you are still in the room, only not in the town)
    if (!fresh && !lent.driving?.()) party.tell(), pill()
  }, 500)

  // ---- what has happened: a few lines at the side ----
  let feed = null
  function news(text, kind = '') {
    feed ||= document.body.appendChild(make('<div id="news" role="log" aria-live="polite"></div>'))
    const line = make('<p></p>')
    line.textContent = text
    if (kind) line.className = kind
    feed.append(line)
    while (feed.children.length > 5) feed.firstChild.remove()
    setTimeout(() => line.classList.add('old'), 5200)
    setTimeout(() => line.remove(), 5800)
  }
  // back on the map: how to get into the town again
  const back = () => (lent.go(hunt.on() ? null : placeFor(myId)), drawList())
  let bar = null
  function pill() {
    const on = !!room && !fresh && !lent.driving?.()
    if (!on) return void (bar && bar.classList.remove('on'))
    if (!bar) {
      bar = make('<div id="roombar"><b></b><button data-a="back">กลับเข้าเมือง</button><button data-a="leave">ออกจากห้อง</button></div>')
      document.body.append(bar)
      bar.onclick = (e) => {
        const a = e.target.dataset?.a
        if (a === 'leave') leave(true)
        if (a === 'back') back()
      }
    }
    bar.classList.add('on')
    write(bar.firstChild, `อยู่ในห้อง ${spaced(room.code)} · ${1 + room.mates.size} คน`)
  }
  // a phone that is put away cannot be the one who decides for the others
  const hidden = () => document.hidden && touching && chief() && room.mates.size && room.yield({ hall, g: hunt.state() })
  document.addEventListener('visibilitychange', hidden)
  addEventListener('pagehide', () => chief() && room.mates.size && room.yield({ hall, g: hunt.state() }))
  // ---- the screen stays on while you are together with others: whoever lies in hiding does not touch it for minutes
  let lamp = null,
    lit = -9e9
  function stayAwake() {
    if (!room || fresh || lamp || document.hidden || !navigator.wakeLock || performance.now() - lit < 2500) return
    lit = performance.now()
    navigator.wakeLock.request('screen').then(
      (l) => {
        if (!room || lamp) return l.release()
        lamp = l
        l.onrelease = () => lamp === l && (lamp = null)
      },
      () => {},
    )
  }
  document.addEventListener('visibilitychange', stayAwake)
  addEventListener('pointerup', stayAwake, true)
  // a link with the number of a room; or your page was loaded anew while you were in one
  function invited() {
    let code = digits(new URLSearchParams(location.search).get('room') || ''),
      was = '',
      ago = Infinity
    try {
      was = sessionStorage.getItem('tinyTownIn') || ''
      ago = Date.now() - sessionStorage.getItem('tinyTownSeen')
      again = JSON.parse(sessionStorage.getItem('tinyTownHall') || 'null')
    } catch {}
    if (code.length !== 6) code = was
    if (code.length !== 6) return
    guest = { code, back: was === code }
    open('home')
    part('.come input').value = spaced(code)
    // (a moment ago: the phone has thrown the page away, or you have loaded it anew. You need not ask to be let in)
    if (guest.back && ago < 900000) comeIn(code)
  }
  return {
    lend(o) {
      Object.assign(lent, o)
    },
    open, shut, shown, tab, news, invited, ask, leave, back, placeFor, slotsAt, drawList, pin,
    get lent() {
      return lent
    },
    get room() {
      return room
    },
    get hall() {
      return hall
    },
    get id() {
      return myId
    },
    get pinned() {
      return pinned
    },
    chief, host, everybody,
    // what Esc closes first
    esc() {
      if (pinned && visible()) return pin(false), true
      return false
    },
  }
})()
