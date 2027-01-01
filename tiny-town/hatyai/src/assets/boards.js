// ---- what stands on the boards of the shops, and how it is written ----
// The words are those of the maps: the name, a second line (its English or Chinese name, or which branch it is), the Chinese
// name if it goes by one. The hand, the picture and how they are laid out are those one sees on boards of that trade. Drawn
// into the slots of signs.js: in red the letters, in green whatever has the third colour of the board
const boardTones = (shop) => (shop.tones ||= [0, 1, 2].map((i) => new T.Color(shop.paint[i] ?? shop.paint[1])))
// what goes large and what goes small
function wording(shop) {
  let main = shop.name,
    sub = shop.small
  const m = /^(.{3,}?)\s*(?:\(([^()]{2,})\)|(สาขา.+))$/.exec(main)
  if (m) {
    main = m[1]
    sub ||= m[2] || m[3]
  }
  return { main, sub: sub === main ? '' : sub, han: shop.han }
}
// where a line may be broken: at its spaces, else between two Thai words
let wordsOf = null
function breaks(text) {
  const list = [...text.matchAll(/[ /]/g)].map((m) => m.index + (m[0] === '/' ? 1 : 0)).filter((i) => i > 1 && i < text.length - 2)
  if (list.length || text.length < 12) return list
  try {
    wordsOf ||= new Intl.Segmenter('th', { granularity: 'word' })
    return [...wordsOf.segment(text)].map((q) => q.index).filter((i) => i > 3 && i < text.length - 3)
  } catch {
    return []
  }
}
// how large a line is written: across and up, for letters of 100 dots. tight: how far it may be squeezed before it gets lower
function sized(g, text, hand, w, h, tight = 0.72) {
  g.font = '100px ' + handFont(hand)
  const m = g.measureText(text),
    wide = max(m.width, 1),
    up = max(m.actualBoundingBoxAscent, 1),
    down = max(m.actualBoundingBoxDescent, 0),
    y = min(h / (up + down), h / 60),
    x = min(y, w / wide)
  return { text, hand, wide, up, down, x, y: min(y, x / tight) }
}
// a name on one line, or on as many as make it largest
function laid(g, text, hand, w, h, most = 2) {
  const one = [sized(g, text, hand, w, h)]
  if (most < 2) return one
  const cuts = breaks(text)
    .sort((a, b) => Math.abs(a - text.length / 2) - Math.abs(b - text.length / 2))
    .slice(0, 4)
  let best = one,
    size = one[0].y * 1.12
  for (const c of cuts) {
    const two = [sized(g, text.slice(0, c).trim(), hand, w, h * 0.5), sized(g, text.slice(c).trim(), hand, w, h * 0.46)],
      s = min(two[0].y, two[1].y)
    if (s > size) [best, size] = [two, s]
  }
  if (most > 2 && cuts.length > 1) {
    const all = breaks(text)
    for (const a of all) for (const b of all) {
      if (b <= a || all.length > 9) continue
      const three = [text.slice(0, a), text.slice(a, b), text.slice(b)].map((t) => sized(g, t.trim(), hand, w, h * 0.32)),
        s = min(...three.map((q) => q.y))
      if (s > size * 1.05) [best, size] = [three, s]
    }
  }
  return best
}
const across = (lines) => max(...lines.map((q) => q.wide * q.x))
// those lines, one under the other in the middle of the box. how: { ink, edge: a rim round the letters, under: a shadow }
function writeLines(g, lines, x0, y0, x1, y1, { ink = LETTERS_, align = 0.5, edge = 0, under = 0 } = {}) {
  const high = lines.map((q) => (q.up + q.down) * q.y),
    gap = lines.length > 1 ? min(7, (y1 - y0 - high.reduce((a, b) => a + b)) / (lines.length - 1)) : 0
  let y = (y0 + y1 - high.reduce((a, b) => a + b) - gap * (lines.length - 1)) / 2
  g.textAlign = 'left'
  g.textBaseline = 'alphabetic'
  lines.forEach((q, i) => {
    g.font = '100px ' + handFont(q.hand)
    g.save()
    g.translate(x0 + (x1 - x0 - q.wide * q.x) * align, y + q.up * q.y)
    g.scale(q.x, q.y)
    if (under) {
      g.fillStyle = REST
      g.fillText(q.text, under / q.x, under / q.y)
    }
    if (edge) {
      g.lineJoin = 'round'
      g.lineWidth = (edge * 2) / q.y
      g.strokeStyle = REST
      g.strokeText(q.text, 0, 0)
    }
    g.fillStyle = ink
    g.fillText(q.text, 0, 0)
    g.restore()
    y += high[i] + gap
  })
}
// the picture of its trade, round (x, y) and r large; turn: when the whole sign lies on its side
function drawIcon(g, name, x, y, r, ink, turn = 0) {
  g.save()
  g.translate(x, y)
  g.rotate(turn)
  g.scale(r, -r)
  g.fillStyle = g.strokeStyle = ink
  g.lineCap = g.lineJoin = 'round'
  const path = (list) => {
    g.beginPath()
    for (const [a, b] of list) g.lineTo(a, b)
  }
  ICONS[name]({
    P: (list) => (path(list), g.closePath(), g.fill()),
    C: (a, b, rx, ry) => (g.beginPath(), g.ellipse(a, b, rx, ry, 0, 0, 2 * PI), g.fill()),
    L: (list, w) => ((g.lineWidth = w), path(list), g.stroke()),
    A: (a, b, q, from, to, w) => ((g.lineWidth = w), g.beginPath(), g.arc(a, b, q, from, to), g.stroke()),
  })
  g.restore()
}
// (a disc in the third colour with the picture cut out of it, or the picture alone)
function emblem(g, name, x, y, r, disc, turn) {
  if (!disc) return drawIcon(g, name, x, y, r, REST, turn)
  g.fillStyle = REST
  g.beginPath()
  g.arc(x, y, r, 0, 2 * PI)
  g.fill()
  drawIcon(g, name, x, y, r * 0.68, BARE, turn)
}
const frameLine = (g, wide, inset, w) => {
  g.strokeStyle = REST
  g.lineWidth = w
  g.strokeRect(inset, inset, wide - inset * 2, 128 - inset * 2)
}
// what the dice settle for a shop: n is a prime of its own for every question
const lot = (shop, n) => (shop.die * n) % 1,
  handOf = (shop) => {
    const hands = shop.trade.hand.split(' ')
    return shop.brand ? 'bold' : hands[Math.floor(lot(shop, 83) * hands.length)]
  },
  FRAMED = { gold: 0.9, china: 0.7, temple: 0.7, herb: 0.7, spa: 0.6, hotel: 0.5, plain: 0.4, food: 0.3, souvenir: 0.4 }

// ---- the board over a shop: wide x 128 ----
function drawBoard(g, { shop }, wide) {
  const { main, sub, han } = wording(shop),
    hand = handOf(shop),
    lit = (c) => {
      const [r, g_, b] = boardTones(shop)[c].toArray()
      return Math.sqrt(0.21 * r + 0.72 * g_ + 0.07 * b)
    }
  let x0 = 10,
    x1 = wide - 10,
    y0 = 11,
    y1 = 117
  if (shop.kind === 'seven') {
    // the stripes everybody knows from afar
    g.fillStyle = REST
    g.fillRect(0, 98, wide, 13)
    g.fillStyle = LETTERS_
    g.fillRect(0, 111, wide, 17)
    return writeLines(g, laid(g, main, 'bold', wide * 0.8, 70, 1), x0, 12, x1, 88)
  }
  if (lot(shop, 71) < (FRAMED[shop.trade.paint] ?? 0.12)) {
    frameLine(g, wide, 6, 3.5)
    x0 += 9
    x1 -= 9
    y0 += 5
    y1 -= 5
  }
  // the second line: under the name, on a strip of its own, or at the right of a wide board
  if (sub && !(han && wide < 560)) {
    const how = wide > 600 && lot(shop, 73) > 0.55 ? 2 : lot(shop, 73) < 0.3 && y1 > 114 ? 1 : 0
    if (how === 2) {
      const from = x1 - (x1 - x0) * 0.3
      writeLines(g, laid(g, sub, 'plain', x1 - from - 8, y1 - y0 - 22), from + 8, y0 + 8, x1, y1 - 8, { ink: REST })
      g.fillStyle = REST
      g.fillRect(from, y0 + 12, 3, y1 - y0 - 24)
      x1 = from - 10
    } else if (how) {
      g.fillStyle = REST
      g.fillRect(0, 94, wide, 34)
      writeLines(g, [sized(g, sub, 'plain', wide - 28, 25)], 14, 98, wide - 14, 124, { ink: BARE })
      y1 = 89
    } else {
      y1 -= 31
      writeLines(g, [sized(g, sub, 'plain', x1 - x0 - 8, 26)], x0, y1 + 4, x1, y1 + 31, { ink: REST })
    }
  }
  if (han) {
    // its Chinese name: beside the other one if there is the room, else over it
    if (wide > 560) {
      const to = x0 + (x1 - x0) * 0.42
      writeLines(g, [sized(g, han, 'han', to - x0 - 10, (y1 - y0) * 0.86)], x0, y0, to - 6, y1)
      x0 = to + 6
    } else {
      const y = y0 + (y1 - y0) * 0.5
      writeLines(g, [sized(g, han, 'han', x1 - x0, y - y0 - 3)], x0, y0, x1, y - 3, { ink: lot(shop, 79) < 0.5 ? REST : LETTERS_ })
      y0 = y + 3
    }
  }
  // the picture stands before the name, on wide boards now and then on either side of it
  const h = y1 - y0,
    icon = shop.trade.icon && !shop.brand && wide > 300 && h > 60 && lot(shop, 67) < (main.length > 24 ? 0.45 : 0.82) ? shop.trade.icon : null,
    r = icon ? min(h, 104) / 2 : 0,
    both = icon && wide > 640 && lot(shop, 59) < 0.4,
    room = x1 - x0 - (r * 2 + 12) * (both ? 2 : icon ? 1 : 0),
    lines = laid(g, main, hand, room, h, h > 70 ? 2 : 1),
    // a rim or a shadow in the third colour, where it stands out from both the others
    clear = Math.abs(lit(1) - lit(2)) > 0.16 && Math.abs(lit(0) - lit(2)) > 0.16,
    how = clear && h > 60 ? lot(shop, 89) : 1,
    look = how < 0.2 ? { edge: 3.4 } : how < 0.42 ? { under: 3 } : {}
  if (!icon) return writeLines(g, lines, x0, y0, x1, y1, look)
  const tw = across(lines),
    disc = lot(shop, 61) < 0.45,
    left = both ? x0 : x0 + max(0, (room - tw) / 2) * (lot(shop, 53) < 0.6 ? 1 : 0.15)
  emblem(g, icon, left + r, (y0 + y1) / 2, r, disc)
  if (both) emblem(g, icon, x1 - r, (y0 + y1) / 2, r, disc)
  writeLines(g, lines, left + r * 2 + 12, y0, both ? x1 - r * 2 - 12 : min(x1, left + r * 2 + 16 + tw), y1, look)
}

// ---- the sign that stands out over the pavement ----
function drawSide(g, f, wide) {
  const { shop } = f,
    { main, sub, han } = wording(shop),
    icon = shop.brand ? null : shop.trade.icon,
    hand = handOf(shop),
    name = main.replace(/^(ร้านอาหาร|ร้าน|ห้างหุ้นส่วนจำกัด|หจก\.?|บริษัท)\s*(?=.{3})/, ''),
    disc = lot(shop, 61) < 0.6
  if (lot(shop, 71) < 0.45) frameLine(g, wide, 5, 4)
  if (f.turned) {
    // it hangs down along the house. Chinese is written upright, one character under the other; anything else on its side
    let x = 14
    if (icon) {
      emblem(g, icon, x + 44, 64, 42, disc, -PI / 2)
      x += 100
    }
    if (han && han.length < 7) {
      const step = min(104, (wide - x - 12) / han.length),
        from = x + (wide - x - 12 - step * han.length) / 2
      ;[...han].forEach((c, i) => {
        g.save()
        g.translate(from + step * (i + 0.5), 64)
        g.rotate(-PI / 2)
        const q = sized(g, c, 'han', step * 0.92, step * 0.92, 1)
        writeLines(g, [q], -step / 2, -step / 2, step / 2, step / 2)
        g.restore()
      })
      return
    }
    return writeLines(g, laid(g, name, hand, wide - x - 14, 98, name.length > 14 ? 2 : 1), x, 12, wide - 12, 116)
  }
  if (wide < 200) {
    // upright or square: the picture over the name
    if (!icon || (han && han.length < 5)) {
      if (han && han.length < 5) {
        writeLines(g, [sized(g, han, 'han', wide - 24, 54)], 10, 12, wide - 10, 68)
        return writeLines(g, laid(g, name, hand, wide - 24, 44), 10, 72, wide - 10, 118)
      }
      return writeLines(g, laid(g, name, hand, wide - 24, 96, 3), 10, 14, wide - 10, 114)
    }
    emblem(g, icon, wide / 2, 40, 29, disc)
    return writeLines(g, laid(g, name, hand, wide - 22, 44), 9, 73, wide - 9, 119)
  }
  // lying: the picture before the name
  let x = 12
  if (icon) {
    emblem(g, icon, x + 44, 64, 42, disc)
    x += 98
  }
  const small = sub && !/\p{Script=Han}/u.test(sub) && lot(shop, 47) < 0.5
  if (small) writeLines(g, [sized(g, sub, 'plain', wide - x - 14, 24)], x, 88, wide - 12, 116, { ink: REST })
  writeLines(g, laid(g, name, hand, wide - x - 14, small ? 70 : 96), x, 12, wide - 12, small ? 84 : 116)
}
