// ---- the line between the players: nobody has to sign up anywhere, and there is no server of ours ----
// This page is only files, so two players need a go-between to find each other. Public Nostr relays are that (an open
// standard: anyone may send short signed messages through them; ours are of the kind that is passed on and not kept).
// Through them two pages agree on a direct connection (WebRTC), and from then on the game goes straight from one to the
// other. Whoever cannot be reached directly plays on over the relays, with fewer messages.
// Nothing here runs before somebody presses the button for playing online.
// What the relays get to see: messages under a name that cannot be read, their contents enciphered: those for everybody
// in a room with a key made from the room's code, those for one player with a key only the two of them have.
const RELAYS = ['wss://relay.primal.net', 'wss://offchain.pub', 'wss://nostr.hifish.org', 'wss://relay.nostr.net', 'wss://relay.nostrhub.fr', 'wss://relay.nostr.com', 'wss://yabu.me', 'wss://nos.lol'],
  STUN = ['stun:stun.cloudflare.com:3478', 'stun:stun.l.google.com:19302'], // (they tell a page how it is seen from outside)
  PROTO = 1, // pages that speak differently do not meet
  MOST_MATES = 16
const bytesOf = (s) => new TextEncoder().encode(s),
  hexOf = (b) => Array.from(b, (v) => v.toString(16).padStart(2, '0')).join(''),
  sha256 = async (...parts) => {
    const all = new Uint8Array(parts.reduce((n, p) => n + p.length, 0))
    let at = 0
    for (const p of parts) all.set(p, at), (at += p.length)
    return new Uint8Array(await crypto.subtle.digest('SHA-256', all))
  }
// ---- signatures as the relays ask for them (BIP-340, on the curve secp256k1). The key is made anew for every visit and
// protects nothing: a relay only wants every message to have one
const signer = (() => {
  const P = 2n ** 256n - 2n ** 32n - 977n,
    N = 0xfffffffffffffffffffffffffffffffebaaedce6af48a03bbfd25e8cd0364141n,
    G = [0x79be667ef9dcbbac55a06295ce870b07029bfcdb2dce28d959f2815b16f81798n, 0x483ada7726a3c4655da4fbfc0e1108a8fd17b448a68554199c47d08ffb10d4b8n, 1n],
    mod = (a) => ((a %= P) < 0n ? a + P : a)
  // a point is [X, Y, Z] for x = X / Z², y = Y / Z³; null is the one at infinity
  const twice = ([x, y, z]) => {
    const a = mod(x * x), b = mod(y * y), c = mod(b * b), d = mod(2n * ((x + b) * (x + b) - a - c)), e = 3n * a, u = mod(e * e - 2n * d)
    return [u, mod(e * (d - u) - 8n * c), mod(2n * y * z)]
  }
  const plus = (p, q) => {
    if (!p) return q
    const zz = mod(p[2] * p[2]), ww = mod(q[2] * q[2]), a = mod(p[0] * ww), b = mod(q[0] * zz), c = mod(p[1] * q[2] * ww), d = mod(q[1] * p[2] * zz)
    if (a === b) return c === d ? twice(p) : null
    const h = b - a, r = d - c, hh = mod(h * h), k = mod(h * hh), v = mod(a * hh), x = mod(r * r - k - 2n * v)
    return [x, mod(r * (v - x) - c * k), mod(p[2] * q[2] * h)]
  }
  // k times G, from a table of its multiples: four bits at a time
  let table = null
  const times = (k) => {
    if (!table) {
      table = []
      for (let i = 0, b = G; i < 64; i++, b = twice(twice(twice(twice(b))))) for (let j = 1, p = null; j < 16; j++) table.push((p = plus(p, b)))
    }
    let p = null
    for (let i = 0; k; i++, k >>= 4n) if (k & 15n) p = plus(p, table[i * 15 + Number(k & 15n) - 1])
    let inv = 1n
    for (let e = P - 2n, z = p[2]; e; e >>= 1n, z = mod(z * z)) if (e & 1n) inv = mod(inv * z)
    const zz = mod(inv * inv)
    return [mod(p[0] * zz), mod(p[1] * zz * inv)]
  }
  const num = (b) => BigInt('0x' + hexOf(b)),
    b32 = (n) => Uint8Array.from(n.toString(16).padStart(64, '0').match(/../g), (h) => parseInt(h, 16)),
    tagged = async (tag, ...m) => {
      const t = await sha256(bytesOf(tag))
      return sha256(t, t, ...m)
    }
  // key: 32 bytes (else any)
  return async (key = crypto.getRandomValues(new Uint8Array(32))) => {
    const d0 = (num(key) % (N - 1n)) + 1n,
      [x, y] = times(d0),
      d = y & 1n ? N - d0 : d0,
      pub = b32(x)
    return {
      pub: hexOf(pub),
      async sign(msg, aux = crypto.getRandomValues(new Uint8Array(32))) {
        const t = b32(d ^ num(await tagged('BIP0340/aux', aux))),
          k0 = num(await tagged('BIP0340/nonce', t, pub, msg)) % N,
          [rx, ry] = times(k0),
          r = b32(rx),
          e = num(await tagged('BIP0340/challenge', r, pub, msg)) % N
        return hexOf(r) + hexOf(b32(((ry & 1n ? N - k0 : k0) + e * d) % N))
      },
    }
  }
})()

// ---- the courier: what is said on a topic reaches everybody who listens to it there, through any of the relays ----
const courier = (() => {
  const KIND = 24719, // (of those that relays pass on and do not keep)
    topics = new Map(), // name -> who listens
    seen = new Set() // what we have had already: each message comes from several relays
  let on = false,
    lines = [],
    pen = null,
    skew = 0, // how far the clock of this machine is off: relays refuse what is a minute old, or from the future
    stride = 0, // (how far it was moved the last time because of that,
    near = false, // and whether that was too far once)
    dated = new Map(), // message -> the skew it was dated with
    turn = 0,
    opened = 0, // how often one of the lines has come up
    waiting = []
  const clock = () => Math.floor((Date.now() + skew) / 1000)
  // Our own page comes with the time of day. Out of a cache it has an age as well: some caches leave the time as it was
  // then, others (that of GitHub Pages) write that of now. Whichever is nearer to the clock of this machine is right
  async function setClock() {
    if (!/^http/.test(location.protocol)) return
    const r = await fetch(location.href.split(/[?#]/)[0], { method: 'HEAD', cache: 'no-store' }).catch(() => null),
      off = Date.parse(r?.headers.get('date') || '') - Date.now(),
      older = off + 1000 * (+r?.headers.get('age') || 0),
      by = Math.abs(older) < Math.abs(off) ? older : off
    if (Math.abs(by) > 15000 && !stride) skew = by
  }
  // a relay says that our clock is wrong: put it right by steps, first longer and longer ones, then shorter
  function misdated(id, early) {
    if (dated.get(id) !== skew) return
    const way = early ? -1 : 1
    near ||= stride * way < 0
    stride = way * (stride ? Math.abs(stride) * (near ? 0.5 : 2) : 120000)
    skew += stride
  }
  // ("limit: 0": nothing of what was said before we came. Not "since": no two machines have the same time)
  const ask = (l) => l.ws.send(JSON.stringify(topics.size ? ['REQ', 'a', { kinds: [KIND], '#x': [...topics.keys()], limit: 0 }] : ['CLOSE', 'a']))
  function dial(l) {
    if (!on || l.ws) return
    const ws = (l.ws = new WebSocket(l.url)),
      late = setTimeout(() => ws.readyState === 0 && ws.close(), 9000)
    ws.onopen = () => {
      if (l.ws !== ws) return ws.close()
      l.open = true
      l.heard = performance.now()
      l.due = 0
      opened++
      check(l, 6000)
      for (const f of waiting.splice(0)) f()
    }
    ws.onmessage = (e) => l.ws === ws && hear(l, e.data)
    ws.onerror = () => {}
    ws.onclose = () => {
      clearTimeout(late)
      if (l.ws !== ws) return
      // (one that held for a while is asked again at once)
      if (l.open && performance.now() - l.since > 20000) l.tries = 0
      l.ws = null
      l.open = false
      later(l)
    }
    l.since = performance.now()
  }
  // one that does not answer is asked less and less often. None of them does: then it is our network that is gone, and may
  // be back at any moment
  const later = (l) => on && setTimeout(() => dial(l), min(courier.up() ? 45000 : 8000, 700 * 2 ** l.tries++) * (0.7 + 0.6 * Math.random()))
  function hear(l, data) {
    l.heard = performance.now()
    l.due = 0
    let d
    try {
      d = JSON.parse(data)
    } catch {
      return
    }
    if (d[0] === 'EVENT') {
      const e = d[2],
        topic = e?.tags?.find?.((t) => t[0] === 'x')?.[1]
      if (!topics.has(topic) || seen.has(e.id) || typeof e.content !== 'string' || e.content.length > 90000) return
      seen.add(e.id)
      if (seen.size > 3000) for (const id of [...seen].slice(0, 1500)) seen.delete(id)
      topics.get(topic)(e.content)
    } else if (d[0] === 'OK') {
      if (d[2] || /^duplicate/.test(d[3])) (l.bad = stride = 0), (near = false)
      else if (/expired|too (late|early|old|new)|created_at/.test(d[3])) misdated(d[1], /late|new|future/.test(d[3]))
      else l.bad++
    }
    else if (d[0] === 'CLOSED' && topics.size) {
      // (it does not want us)
      l.tries = max(l.tries, 5)
      l.ws.close()
    }
  }
  // A line can be dead without anybody having told us: a phone that was in a pocket, another network. Where nothing was
  // said for a while a question is asked that every relay answers at once, and without an answer the line is dialled anew
  function check(l, wait) {
    if (l.due || !topics.size) return
    l.due = performance.now() + wait
    ask(l)
  }
  function giveUp(l) {
    const { ws } = l,
      held = performance.now() - l.since > 20000
    l.ws = null
    l.open = false
    ws.close()
    if (held) (l.tries = 0), dial(l)
    else later(l)
  }
  function wake() {
    if (!on) return
    for (const l of lines) {
      l.tries = 0
      l.since = -9e9
      if (l.open) (l.due = 0), check(l, 1800)
      else dial(l)
    }
  }
  let day = Date.now(),
    beats = 0
  setInterval(() => {
    const slept = Date.now() - day > 5000
    day = Date.now()
    if (!on) return
    if (slept) return wake()
    for (const l of lines) {
      if (l.open && l.due && performance.now() > l.due) giveUp(l)
      else if (l.open && performance.now() - l.heard > 25000) check(l, 5000)
      // (one that has refused something gets another chance)
      if (beats % 20 === 0) l.bad = min(l.bad, 2)
    }
    beats++
  }, 500)
  addEventListener('online', wake)
  document.addEventListener('visibilitychange', () => document.hidden || wake())
  return {
    up: () => lines.filter((l) => l.open).length,
    opened: () => opened,
    lines: () => lines,
    // resolved once the first of them answers: true, or false if none does
    open(urls = window.tinyTown?.relays || RELAYS) {
      if (!on) {
        on = true
        lines = urls.map((url) => ({ url, ws: null, open: false, tries: 0, bad: 0, since: 0, heard: 0, due: 0 }))
        setClock()
        lines.forEach(dial)
      }
      if (courier.up()) return Promise.resolve(true)
      for (const l of lines) (l.tries = 0), dial(l)
      return new Promise((ok) => {
        waiting.push(() => ok(true))
        setTimeout(() => ok(courier.up() > 0), 12000)
      })
    },
    close() {
      on = false
      topics.clear()
      for (const l of lines) l.ws?.close()
      lines = []
    },
    listen(topic, f) {
      topics.set(topic, f)
      for (const l of lines) if (l.open) ask(l)
    },
    hush(topic) {
      if (topics.delete(topic)) for (const l of lines) if (l.open) ask(l)
    },
    // wide: through all of them (a few words that must arrive), else through two, and other ones each time
    async say(topic, content, wide = true) {
      const { pub: pubkey, sign } = await (pen ??= signer()),
        created_at = clock(),
        tags = [['x', topic]],
        by = skew,
        id = await sha256(bytesOf(JSON.stringify([0, pubkey, created_at, KIND, tags, content]))),
        text = JSON.stringify(['EVENT', { id: hexOf(id), pubkey, created_at, kind: KIND, tags, content, sig: await sign(id) }]),
        good = lines.filter((l) => l.open && l.bad < 3)
      dated.set(hexOf(id), by)
      if (dated.size > 60) dated.delete(dated.keys().next().value)
      if (!wide && good.length > 2) {
        turn += 2
        good.push(...good.splice(0, turn % good.length))
        good.length = 2
      }
      for (const l of good) if (l.ws?.readyState === 1) l.ws.send(text)
      return good.length
    },
  }
})()
// ---- what is written to others is enciphered ----
const b64 = (u) => {
    let s = ''
    for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192))
    return btoa(s)
  },
  unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0)),
  CIPHER = 'AES-GCM'
async function seal(key, o) {
  const iv = crypto.getRandomValues(new Uint8Array(12)),
    c = new Uint8Array(await crypto.subtle.encrypt({ name: CIPHER, iv }, key, bytesOf(JSON.stringify(o)))),
    all = new Uint8Array(12 + c.length)
  all.set(iv)
  all.set(c, 12)
  return b64(all)
}
async function unseal(key, s) {
  try {
    const all = unb64(s)
    return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: CIPHER, iv: all.subarray(0, 12) }, key, all.subarray(12))))
  } catch {
    return null
  }
}
// from the words that name a room: where it is talked about, and the key for that
async function secretOf(words, rounds = 120000) {
  const k = await crypto.subtle.importKey('raw', bytesOf(words), 'PBKDF2', false, ['deriveBits']),
    bits = new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: bytesOf('tiny-town/' + PROTO), iterations: rounds }, k, 384))
  return { topic: hexOf(bits.subarray(0, 16)), key: await crypto.subtle.importKey('raw', bits.subarray(16), CIPHER, false, ['encrypt', 'decrypt']) }
}
// ---- the rooms that anybody may enter: whoever wants to see them asks, and those who keep one answer ----
const lounge = (() => {
  let secret = null,
    mine = null, // what to say about the room that is kept here (a function; null: nothing)
    eye = null, // who wants to see them
    asker = 0,
    said = -9e9
  const open = async () => {
    secret ??= await secretOf('lounge', 1000)
    courier.listen(secret.topic, async (text) => {
      const m = await unseal(secret.key, text)
      if (m?.t === 'ask') mine && setTimeout(tell, 60 + Math.random() * 300)
      else if (m?.t === 'room' && typeof m.code === 'string') eye?.(m)
    })
  }
  const say = async (m) => courier.say(secret.topic, await seal(secret.key, m))
  // (however many ask at once, one answer does for all of them)
  function tell() {
    const about = mine?.()
    if (!about || !secret || performance.now() - said < 1500) return
    said = performance.now()
    say({ t: 'room', ...about })
  }
  const shut = () => !mine && !eye && secret && courier.hush(secret.topic)
  return {
    async watch(f) {
      eye = f
      await open()
      const ask = () => say({ t: 'ask' })
      ask()
      clearInterval(asker)
      asker = setInterval(ask, 7000)
    },
    unwatch() {
      eye = null
      clearInterval(asker)
      shut()
    },
    async keep(f) {
      mine = f
      await open()
      tell()
    },
    tell,
    async drop(code) {
      if (!mine) return
      mine = null
      if (secret) await say({ t: 'room', code, gone: true })
      shut()
    },
  }
})()
// ---- a room: who is in it, and a line to each of them ----
// One of the players keeps it, the chief: lets people in, and decides everything in a game. When the chief goes, the next
// one takes over. card: what the others see of you. ear: who is told what happens: inside(), list(), link(q) (a new line
// to somebody: what was said before may not have got there), left(q), message(from, m), cast(from, [d]), chief(), out(why),
// waiting() (nobody has answered yet), moved() (you give up your half of a room that had come apart); admit(card) says why
// somebody may not come in, heirs() who follows. founder: how often the room has been founded (0: you want to get into it);
// patience: how many knocks are enough
function openRoom({ code, secret, id, card, founder = 0, patience = 80, ear }) {
  const mates = new Map(),
    room = { code, id, card, n: founder ? 1 : 0, term: +founder, rev: 0, chief: founder ? id : null, mates, inside: !!founder, heirs: [] },
    barred = new Set(),
    told = new Map(), // who was told that they are not in the room any more, and when
    entry = Math.random().toString(36).slice(2),
    pile = new Map(), // casts that go over the relays: id -> [d]
    now = () => performance.now()
  let own = null, // your pair of keys, and the public one written down
    pub = '',
    offset = founder ? -now() : 0, // the clock of the room, which is the chief's
    samples = [],
    knocks = 0,
    knocked = -9e9,
    echoed = 0,
    calling = -9e9,
    alone = 0,
    slept = false,
    fog = 0, // until when what you hear may be from before you fell asleep
    doubt = 0, // until when you ask whether they still count on you
    seek = founder > 1 ? now() + 60000 : 0, // you keep the room: until when you look for others who may have gone on without you
    missed = founder > 1, // (somebody has fallen silent without a goodbye)
    ruled = 0, // you have given up your half for theirs: how often yours had been founded
    linked = true, // there is a line to a relay at least
    opened = 0,
    shut = false
  const topic = secret.topic

  // ---- over the relays: to everybody, or enciphered once more for one of them
  const shout = async (m, wide = true) => courier.say(topic, await seal(secret.key, { f: id, m }), wide)
  const boxOf = (p) =>
    crypto.subtle
      .importKey('raw', unb64(p), { name: 'ECDH', namedCurve: 'P-256' }, false, [])
      .then((pk) => crypto.subtle.deriveKey({ name: 'ECDH', public: pk }, own.privateKey, { name: CIPHER, length: 256 }, false, ['encrypt', 'decrypt']))
  async function post(q, m) {
    q.box ??= boxOf(q.p)
    const x = await seal(await q.box, m).catch(() => null)
    if (x) courier.say(topic, await seal(secret.key, { f: id, to: q.id, p: pub, x }))
  }
  async function fromBus(text) {
    const e = await unseal(secret.key, text)
    if (!e || shut) return
    if (e.f === id) return void (e.m?.t === 'echo' && (echoed ||= now()))
    if (typeof e.f !== 'string' || e.f.length > 24 || (e.to && e.to !== id)) return
    let { m } = e
    if (e.x) {
      const q = mates.get(e.f),
        box = q && q.p === e.p ? (q.box ??= boxOf(q.p)) : boxOf(e.p)
      m = await unseal(await box.catch(() => null), e.x)
    }
    if (m && typeof m === 'object') take(e.f, m, 'bus', e.p)
  }

  // ---- to one of them, whatever way there is: straight, through the chief, or over the relays until it is answered
  function send(to, m) {
    const q = mates.get(to),
      c = mates.get(room.chief)
    if (!q || shut) return
    if (q.link?.open) q.link.sure.send(JSON.stringify(m))
    else if (c && c !== q && c.link?.open) c.link.sure.send(JSON.stringify({ to, f: id, m }))
    else {
      const o = { k: ++q.k, m, at: now(), n: 0 }
      q.out.push(o)
      post(q, { k: o.k, m })
    }
  }
  const tellAll = (m) => {
    for (const q of [...mates.values()]) send(q.id, m)
  }
  // ---- where you are, many times a second: only the latest matters, so nothing is sent twice
  const straight = (q) => !!q?.link?.open
  function stack(from, d) {
    if (!pile.has(from)) pile.set(from, [])
    const l = pile.get(from)
    l.push(d)
    // (over the relays: fewer of them)
    if (l.length > 3) l.splice(1, 1)
  }
  function cast(d) {
    if (shut || !room.inside) return
    const s = JSON.stringify({ s: d })
    let far = room.chief !== id && !straight(mates.get(room.chief))
    for (const q of mates.values())
      if (straight(q)) q.link.fast.bufferedAmount < 9000 && q.link.fast.send(s)
      else if (room.chief === id) far = true
    if (far) stack(id, d)
  }
  const posting = setInterval(() => {
    if (!pile.size) return
    shout({ t: 'casts', w: [...pile] }, false)
    pile.clear()
  }, 480)

  // ---- what comes in
  const okId = (x) => typeof x === 'string' && x.length > 0 && x.length <= 24,
    ANYONE = new Set(['knock', 'welcome', 'no', 'list', 'casts', 'echo', 'chief']) // what somebody may say who is not in the room (yet)
  let early = []
  function take(from, m, way, p) {
    const q = mates.get(from),
      t = now()
    // (from somebody you have not been told of: that news is still on its way)
    if (!q && m.s === undefined && !ANYONE.has(m.t)) {
      // (or they were given up while their page slept, and do not know it: they are told, and knock again)
      if (room.chief === id && p && t - (told.get(from) ?? -9e9) > 2500) {
        told.set(from, t)
        post({ id: from, p }, roll())
      }
      early.push([t, from, m, way, p])
      return void (early.length > 60 && early.shift())
    }
    if (q) {
      q.heard = t
      if (way === 'link' && q.link) q.link.heard = t
      if (q.busy && t - q.busy.at > 1500) q.busy = null
      if (t > fog) {
        q.last = t
        if (from === room.chief) doubt = 0
      }
    }
    // (passed on by the chief, or to be passed on)
    if (m.to !== undefined) {
      if (m.to === id) return okId(m.f) && m.m && take(m.f, m.m, 'via')
      return room.chief === id && m.f === from ? send(m.to, m) : undefined
    }
    if (m.k !== undefined) {
      // over the relays a message is answered, and comes again until it is
      if (m.m === undefined) return void (q.out = q.out.filter((o) => o.k !== m.k))
      if (way !== 'link') post(q, { k: m.k })
      if (q.had.has(m.k)) return
      q.had.add(m.k)
      if (q.had.size > 300) q.had = new Set([...q.had].slice(-100))
      return take(from, m.m, way)
    }
    if (m.s !== undefined) {
      const who = m.f === undefined ? from : m.f
      if (!mates.has(who) || !Array.isArray(m.s)) return
      if (m.f === undefined && room.chief === id) {
        let far = false
        for (const o of mates.values()) {
          if (o === q) continue
          if (!straight(o)) far = true
          else if (o.miss.has(from) && o.link.fast.bufferedAmount < 9000) o.link.fast.send(JSON.stringify({ s: m.s, f: from }))
        }
        if (far) stack(from, m.s)
      }
      if (m.f === undefined && q.link) q.link.cast = t
      return ear.cast(who, [m.s])
    }
    switch (m.t) {
      case 'casts':
        if (Array.isArray(m.w))
          for (const [who, ds] of m.w) {
            const o = mates.get(who)
            if (o && Array.isArray(ds) && !(straight(o) && t - o.link.cast < 1500)) ear.cast(who, ds)
          }
        return
      case 'knock':
        return knocking(from, m, p ?? m.p)
      case 'welcome':
        if (!Array.isArray(m.list) || (room.inside && m.term < room.term) || m.i !== entry) return
        if (!room.inside) {
          offset = m.now - t
          samples = []
        }
        room.n = m.n
        room.inside = true
        ruled = 0
        adopt(m, from)
        return ear.inside()
      case 'no':
        return room.inside && (m.why !== 'kicked' || from !== room.chief) ? undefined : end(m.why)
      // (the chief's page goes out of sight: from now on you decide)
      case 'lead':
        return from === room.chief && m.term === room.term ? lead(m.g) : undefined
      // Somebody else keeps a room with the same number: ours has come apart (one of them had no line for a while). The
      // bigger half goes on, the others knock there
      case 'chief': {
        // (and whoever is waiting outside hears that there is somebody now)
        if (!room.inside) return void (t - knocked > 600 && knock())
        if (room.chief !== id || !(m.many > 0) || !Number.isFinite(m.term)) return
        const more = present() - m.many || room.term - m.term || (id > from ? 1 : -1)
        if (more > 0) return void (t - calling > 1500 && here())
        tellAll({ t: 'moved' })
        return moved()
      }
      case 'moved':
        return from === room.chief ? moved() : undefined
      case 'card':
        return m.card && typeof m.card === 'object' ? setCard(from, m.card) : undefined
      case 'list':
        return Array.isArray(m.list) && adopt(m, from)
      case 'sdp':
        return q && described(q, m)
      case 'ice':
        return q?.link && q.link.k === m.a && q.link.pc.addIceCandidate(m.c).catch(() => {})
      case 'pi':
        if (!q) return
        q.miss = new Set(Array.isArray(m.miss) ? m.miss : [])
        // (what the others know of the chief)
        if (m.c !== undefined && mates.has(room.chief)) mates.get(room.chief).seen = max(mates.get(room.chief).seen, t - m.c)
        return answer(q, way, { t: 'po', a: m.a, r: room.chief === id ? room.now() : undefined })
      case 'po': {
        if (!q) return
        const rtt = t - m.a
        // (the middle one of the last five: a page that was busy for a moment does not count)
        q.rtts.push(rtt)
        if (q.rtts.length > 5) q.rtts.shift()
        q.rtt = [...q.rtts].sort((a, b) => a - b)[q.rtts.length >> 1]
        if (from === room.chief && Number.isFinite(m.r)) setTime(m.r + rtt / 2 - t, rtt)
        return
      }
      case 'bye':
        if (!q) return
        q.gone = true
        q.link?.close()
        if (room.chief === id) letGo(q)
        return void watch()
      case 'echo':
        return
      // (their page packs the town now: nothing will be heard from it for a while)
      case 'busy':
        if (q && Number.isFinite(m.ms)) q.busy = { at: t, until: t + clamp(m.ms, 0, 60000) }
        return
    }
    if (q) ear.message(from, m)
  }
  const answer = (q, way, m) => (way === 'link' && straight(q) ? q.link.fast.send(JSON.stringify(m)) : way === 'bus' ? post(q, m) : 0)
  // the clock: from the answer that took the least time on its way
  function setTime(off, rtt) {
    samples.push([rtt, off])
    if (samples.length > 9) samples.shift()
    const [, best] = samples.reduce((a, b) => (b[0] < a[0] ? b : a))
    if (Math.abs(best - offset) > 500) {
      offset = off
      samples = [[rtt, off]]
    } else offset += (best - offset) * 0.3
  }
  room.now = () => now() + offset

  // ---- coming in
  const knock = () => ((knocked = now()), shout({ t: 'knock', v: PROTO, i: entry, card: room.card, p: pub })),
    // (how many are really there, you among them)
    present = () => 1 + [...mates.values()].filter((q) => now() - q.last < 8000).length,
    here = () => ((calling = now()), shout({ t: 'chief', term: room.term, many: present() }))
  // out in front of the door again
  function outside() {
    room.inside = false
    knocks = doubt = alone = 0
    knocked = -9e9
  }
  function moved() {
    outside()
    ruled = room.chief === id ? room.term : 0
    room.chief = null
    room.term = room.rev = seek = 0
    ear.moved?.()
  }
  const by = (a, b) => a.n - b.n,
    everybody = () => [{ id, n: room.n, card: room.card, p: pub }, ...[...mates.values()].map(({ id, n, card, p }) => ({ id, n, card, p }))].sort(by)
  const roll = () => ({ t: 'list', term: room.term, rev: ++room.rev, heirs: (room.heirs = ear.heirs?.() || everybody().map((o) => o.id)), list: everybody() })
  function knocking(from, m, p) {
    if (room.chief !== id || !okId(from) || typeof p !== 'string' || !m.card || typeof m.card !== 'object') return
    let q = mates.get(from)
    const why = m.v !== PROTO ? 'version' : barred.has(from) ? 'kicked' : q ? '' : mates.size + 1 >= MOST_MATES ? 'full' : ear.admit?.(m.card) || ''
    if (why) return void post({ id: from, p }, { t: 'no', why })
    if (q && q.i === m.i && straight(q)) return
    if (q && q.i !== m.i) {
      // back again (the page was loaded anew, or asleep for a while)
      q.link?.close()
      Object.assign(q, { p, box: null, link: null, out: [], had: new Set(), i: m.i, card: m.card, retry: 0, step: 0 })
    }
    if (!q) q = enlist({ id: from, n: max(room.n, ...[...mates.values()].map((o) => o.n)) + 1, card: m.card, p })
    q.i = m.i
    q.heard = now()
    if (now() - (q.greeted ?? -9e9) < 1200) return
    const known = q.greeted
    q.greeted = now()
    post(q, { ...roll(), t: 'welcome', i: m.i, n: q.n, now: room.now() })
    spread(q)
    meet()
    ear.list()
    if (known) ear.link?.(q)
  }
  const spread = (but) => {
    const m = roll()
    for (const q of [...mates.values()]) if (q !== but) send(q.id, m)
  }
  function enlist({ id, n, card, p }) {
    const q = { id, n, card, p, box: null, link: null, a: Math.floor(Math.random() * 1e6), k: Math.floor(Math.random() * 1e9), out: [], had: new Set(), miss: new Set(), heard: now(), last: now(), seen: -9e9, pinged: -9e9, retry: 0, step: 0, rtt: 0, rtts: [], gone: false }
    mates.set(id, q)
    return q
  }
  function drop(q) {
    q.link?.close()
    if (mates.delete(q.id)) ear.left?.(q)
  }
  function letGo(q) {
    drop(q)
    spread()
    ear.list()
  }
  function adopt(m, from) {
    if (m.term < room.term) return room.chief === id && mates.has(from) ? send(from, roll()) : undefined
    // (an older list that was long on its way)
    if (m.term === room.term && from === room.chief && m.rev <= room.rev && m.t === 'list') return
    // (two who both think that they are next: the one who has been here longer)
    if (m.term === room.term && room.chief && from !== room.chief) {
      const n = (x) => m.list.find((o) => o.id === x)?.n ?? 9e9
      if (n(from) > (room.chief === id ? room.n : n(room.chief))) return room.chief === id && mates.has(from) ? send(from, roll()) : undefined
    }
    if (!m.list.some((o) => o.id === id)) {
      // they have given you up: knock once more
      if (room.inside) outside()
      return
    }
    const was = room.chief
    room.term = m.term
    room.rev = m.rev
    room.chief = from
    room.heirs = Array.isArray(m.heirs) ? m.heirs : []
    for (const o of m.list) {
      if (!okId(o?.id) || o.id === id || typeof o.p !== 'string' || !o.card || typeof o.card !== 'object') continue
      const q = mates.get(o.id)
      if (!q) enlist(o)
      else {
        q.n = o.n
        q.card = o.card
        if (q.p !== o.p) {
          // (a new page of theirs, with new keys)
          q.link?.close()
          Object.assign(q, { p: o.p, box: null, link: null, out: [], had: new Set(), retry: 0, step: 0 })
        }
      }
    }
    for (const q of [...mates.values()]) if (!m.list.some((o) => o.id === q.id)) drop(q)
    if (was !== from) samples = []
    const due = early.filter(([t, f]) => mates.has(f) && now() - t < 8000)
    early = early.filter(([t, f]) => !mates.has(f) && now() - t < 8000)
    for (const [, ...a] of due) take(...a)
    meet()
    ear.list()
  }

  // ---- a direct connection to one of them. Whoever has been here longer makes the offer
  function meet() {
    if (typeof RTCPeerConnection === 'undefined') return
    const t = now()
    for (const q of mates.values()) if (!q.link && !q.gone && room.n < q.n && t >= q.retry) offer(q)
  }
  function join(q, a) {
    const urls = window.tinyTown?.stun || STUN,
      pc = new RTCPeerConnection({ iceServers: urls.length ? [{ urls }] : [] }),
      l = { q, a, pc, open: false, dead: false, sent: false, heard: now(), cast: -9e9, late: [] }
    l.sure = pc.createDataChannel('sure', { negotiated: true, id: 0 })
    l.fast = pc.createDataChannel('fast', { negotiated: true, id: 1, ordered: false, maxRetransmits: 0 })
    const ready = () => {
      if (l.dead || l.open || l.sure.readyState !== 'open' || l.fast.readyState !== 'open') return
      l.open = true
      l.heard = now()
      clearTimeout(l.wait)
      q.step = 0
      // (what was waiting for an answer over the relays goes this way now)
      for (const { k, m } of q.out.splice(0)) l.sure.send(JSON.stringify({ k, m }))
      ping(q)
      ear.link?.(q)
      ear.list()
    }
    const hear = (e) => {
      if (l.dead || typeof e.data !== 'string' || e.data.length > 90000) return
      let m
      try {
        m = JSON.parse(e.data)
      } catch {
        return
      }
      if (m && typeof m === 'object') take(q.id, m, 'link')
    }
    l.sure.onopen = l.fast.onopen = ready
    l.sure.onmessage = l.fast.onmessage = hear
    l.sure.onclose = () => l.fail()
    pc.onicecandidate = ({ candidate }) => candidate && l.sent && send(q.id, { t: 'ice', a, c: candidate.toJSON() })
    pc.onconnectionstatechange = () => pc.connectionState === 'failed' && l.fail()
    l.close = () => {
      l.dead = true
      l.open = false
      clearTimeout(l.wait)
      pc.close()
    }
    l.fail = () => {
      if (l.dead) return
      l.close()
      if (q.link !== l) return
      const was = l.heard
      q.link = null
      // tried again soon, then less and less often
      q.retry = now() + [1500, 4000, 10000, 30000, 60000][min(4, q.step++)]
      if (was) ear.list()
    }
    l.wait = setTimeout(() => l.fail(), 12000)
    return l
  }
  // its own addresses belong into the description: a moment is given to find them, stragglers are sent after it
  const gathered = (pc) =>
    new Promise((ok) => {
      if (pc.iceGatheringState === 'complete') return ok()
      setTimeout(ok, 1100)
      pc.onicegatheringstatechange = () => pc.iceGatheringState === 'complete' && ok()
    })
  async function offer(q) {
    const l = (q.link = join(q, ++q.a))
    try {
      await l.pc.setLocalDescription(await l.pc.createOffer())
      await gathered(l.pc)
      if (l.dead) return
      l.sent = true
      send(q.id, { t: 'sdp', a: l.a, d: { type: 'offer', sdp: l.pc.localDescription.sdp } })
    } catch {
      l.fail()
    }
  }
  async function described(q, { a, d }) {
    if (!d || typeof d.sdp !== 'string' || typeof RTCPeerConnection === 'undefined') return
    if (d.type === 'answer') {
      if (q.link?.a === a && q.link.pc.signalingState === 'have-local-offer') await q.link.pc.setRemoteDescription(d).catch(() => q.link?.fail())
      return
    }
    if (d.type !== 'offer' || room.n < q.n || q.link?.a === a) return
    q.link?.close()
    const l = (q.link = join(q, a))
    try {
      await l.pc.setRemoteDescription(d)
      await l.pc.setLocalDescription(await l.pc.createAnswer())
      await gathered(l.pc)
      if (l.dead) return
      l.sent = true
      send(q.id, { t: 'sdp', a, d: { type: 'answer', sdp: l.pc.localDescription.sdp } })
    } catch {
      l.fail()
    }
  }

  // ---- twice a second: who is still there
  function ping(q) {
    q.pinged = now()
    const c = mates.get(room.chief),
      m = { t: 'pi', a: now(), miss: [...mates.values()].filter((o) => o !== q && !straight(o)).map((o) => o.id), c: c && c !== q ? Math.round(now() - max(c.heard, c.seen)) : undefined }
    straight(q) ? q.link.fast.send(JSON.stringify(m)) : post(q, m)
  }
  let last = now(),
    day = Date.now()
  function watch() {
    if (shut) return
    // (some phones stop the one clock while they sleep, the other one goes on)
    const t = now(),
      gap = t - last
    if (max(gap, Date.now() - day) > 5000) {
      // asleep in between: the phone was in a pocket. Nobody else is to blame for that
      slept = true
      fog = t + 1500
      for (const q of mates.values()) (q.heard += gap), (q.last = -9e9)
    }
    last = t
    day = Date.now()
    // but they may have gone on without you: that is asked before anything is decided
    if (slept && !document.hidden) {
      slept = false
      if (room.chief === id) seek = t + 60000
      else if (room.inside) doubt = t + 20000
    }
    // (a new line: whatever was said into the old one has not been heard)
    const anew = opened !== (opened = courier.opened())
    if (!room.inside) {
      // (whoever comes for the first time waits long: the friend who has sent the link may still be in the other app)
      if (t - knocked < (anew ? 600 : knocks > 24 ? 4000 : 1700)) return
      if (++knocks > (mates.size ? 24 : patience)) return end(mates.size ? 'lost' : 'nobody')
      // (both halves have given up for the other one: then yours goes on after all)
      if (ruled && knocks > 6 + 6 * Math.random()) {
        room.inside = true
        room.term = ruled
        seek = t + 60000
        return lead()
      }
      if (knocks === 6 && !mates.size) ear.waiting?.()
      return void (shut || knock())
    }
    // (no line at all for a while, and now there is one again)
    const up = courier.up() > 0
    if (up && !linked && missed) seek = max(seek, t + 60000)
    linked = up
    if (t > doubt) doubt = 0
    if (doubt && t - knocked > (anew ? 600 : 1700)) knock()
    for (const q of [...mates.values()]) {
      const near = straight(q),
        off = q.busy?.until > t
      if (near && t - q.link.heard > 7000 && !off) q.link.fail()
      else if (near ? t - q.pinged > 1000 : (q.id === room.chief || room.chief === id) && t - q.pinged > 5000) ping(q)
      for (const o of q.out)
        if (t - o.at > 1700) {
          o.at = t
          if (++o.n < 9) post(q, { k: o.k, m: o.m })
        }
      q.out = q.out.filter((o) => o.n < 9)
      // (as long as there was a line: a few seconds; over the relays longer)
      q.quiet = off ? 0 : t - max(q.heard, q.busy?.until || 0, q.id === room.chief ? q.seen : 0)
      q.alive = !q.gone && q.quiet < (q.direct ? 5500 : 15000)
      if (near) q.direct = true
    }
    meet()
    if (room.chief === id) {
      for (const q of [...mates.values()]) if (q.quiet > (q.direct ? 13000 : 28000)) (seek = t + 120000), (missed = true), letGo(q)
      if ((t < seek || missed) && t - calling > (t > seek ? 20000 : anew ? 600 : 4000)) here()
      return
    }
    // nothing from the chief: the next one takes over, if it is not you who have lost the line
    const c = mates.get(room.chief)
    if (doubt || (c && !c.gone && c.quiet < (c.direct ? 7500 : 17000))) return void (alone = echoed = 0)
    const others = [...mates.values()].filter((q) => q !== c && q.alive),
      next = [...room.heirs, ...everybody().map((o) => o.id)].find((h) => h !== room.chief && (h === id || others.some((q) => q.id === h)))
    alone ||= t
    if (next !== id) {
      // (it should have by now)
      if (t - alone > 9000 && mates.has(next)) mates.get(next).gone = true
      return
    }
    // (nobody else to be heard: does your own voice come back? And whoever is there after all gets a moment to answer, if
    // the chief has not said goodbye)
    if (!others.length && !(echoed && (!c || c.gone || t - echoed > 2500))) {
      if (t - calling > 1500) {
        calling = t
        shout({ t: 'echo' })
        knock()
      }
      return t - alone > 90000 ? end('lost') : undefined
    }
    if (c) (missed ||= !c.gone), drop(c)
    seek = t + 120000
    lead()
  }
  function lead(given) {
    alone = echoed = ruled = 0
    room.term++
    room.chief = id
    ear.chief?.(given)
    spread()
    ear.list()
  }
  function setCard(from, card) {
    const q = mates.get(from)
    if (q && room.chief === id) (q.card = card), spread(), ear.list()
  }
  const watching = setInterval(watch, 500)

  function end(why) {
    if (shut) return
    close()
    ear.out(why)
  }
  function close() {
    shut = true
    clearInterval(watching)
    clearInterval(posting)
    for (const q of mates.values()) q.link?.close()
    mates.clear()
    courier.hush(topic)
  }
  return Object.assign(room, {
    send,
    tellAll,
    cast,
    straight,
    // (your name or looks have changed, or who comes next)
    renew(card) {
      if (card) room.card = card
      if (room.chief === id) spread(), ear.list()
      else send(room.chief, { t: 'card', card: room.card })
    },
    // your page goes out of sight, and will not be able to decide anything for a while: the next one shall do it. given:
    // what they need to know for that
    yield(given) {
      const next = room.chief === id && [...(ear.heirs?.() || []), ...everybody().map((o) => o.id)].find((h) => h !== id && mates.get(h)?.alive && straight(mates.get(h)))
      if (next) send(next, { t: 'lead', term: room.term, g: given })
      return !!next
    },
    kick(who) {
      const q = mates.get(who)
      if (!q || room.chief !== id) return
      barred.add(who)
      send(who, { t: 'no', why: 'kicked' })
      setTimeout(() => mates.get(who) === q && ((q.gone = true), letGo(q)), 300)
    },
    leave() {
      if (shut) return
      const m = { t: 'bye' }
      for (const q of mates.values()) if (straight(q)) q.link.sure.send(JSON.stringify(m))
      if (room.inside) shout(m)
      setTimeout(close, 60)
      shut = true
    },
    async start() {
      own = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, false, ['deriveKey'])
      pub = b64(new Uint8Array(await crypto.subtle.exportKey('raw', own.publicKey)))
      courier.listen(topic, fromBus)
      watch()
      return room
    },
  })
}
