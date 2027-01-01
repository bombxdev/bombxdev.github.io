// The raised letters of the name signs: node letters.mjs FONTS OUT.js
// Takes the outlines of just the letters that the signs in src/assets/nameboards.js use from openly licensed fonts, sets
// the words as they are written (vowels and tone marks over and under their consonants) and writes both down as a small
// script, src/assets/letters.js. The page itself then needs no font. FONTS: a folder with one folder per @fontsource
// package (npm), unpacked. Run it again when a sign gets other words; the build itself does not need it.
// With a PLAN the words on its plain boards (signs: { kind, text }) and on its guide signs are added to those of letters.json.
//   npm i fontkit && node letters.mjs ./node_modules/@fontsource ../assets/letters.js [PLAN.json]
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
const require = createRequire(path.join(process.cwd(), 'x.js')),
  fontkit = require('fontkit')

const [dir, out, plan] = process.argv.slice(2)
const UNIT = 250, // steps per em
  TOL = 0.0035 // how far a curve may stray from its straight pieces, in em
// a name for each kind of lettering: [package, weight]
const KINDS = {
  loop: ['sarabun', 700], // plain, with the loops: most boards
  heavy: ['sarabun', 800],
  book: ['trirong', 700], // thick and thin strokes: offices, schools, granite
  show: ['chonburi', 400], // the gilded ones of temples
  hand: ['charm', 700], // written with a pen
  bold: ['kanit', 600], // without loops: shops and malls
  thin: ['prompt', 300],
  brush: ['lxgw-wenkai-tc', 700], // Chinese, written
  carve: ['noto-serif-tc', 700], // Chinese, printed
}
const WORDS = JSON.parse(fs.readFileSync(new URL('./letters.json', import.meta.url), 'utf8')),
  BOARDS = { arch: 'heavy', mall: 'heavy', store: 'heavy', crown: 'bold', ropeway: 'heavy', observatory: 'heavy' }
// (a long name on a narrow tower may stand in two lines)
const halves = (t) => t.split(' ').flatMap((_, i, all) => (i ? [all.slice(0, i).join(' '), all.slice(i).join(' ')] : []))
if (plan) for (const s of JSON.parse(fs.readFileSync(plan, 'utf8')).signs || []) for (const t of s.text || []) (WORDS[BOARDS[s.kind] || 'book'] ||= []).push(t, ...(s.kind === 'crown' ? halves(t) : []))
// (and those on the traffic signs that show the way: rows of [arrow, Thai, English, how far])
if (plan) for (const [kind, , , , , rows] of JSON.parse(fs.readFileSync(plan, 'utf8')).traffic?.signs || []) if (kind === 'blue' || kind === 'green') for (const row of rows) WORDS.loop.push(...row.slice(1).filter(Boolean))
for (const k in WORDS) WORDS[k] = [...new Set(WORDS[k])]

const files = (pack) => [path.join(dir, pack, 'files'), path.join(dir, pack, 'x/package/files')].find((d) => fs.existsSync(d))
const fonts = new Map()
// the part of a font that has a letter: the packages are cut up by script
function fontFor(kind, ch) {
  const [pack, weight] = KINDS[kind],
    d = files(pack)
  if (!d) throw Error(`no ${pack} in ${dir}`)
  const list = (fonts.get(kind) || fonts.set(kind, { open: [], left: fs.readdirSync(d).filter((f) => f.endsWith('.woff2') && f.includes(`-${weight}-normal`)).sort((a, b) => rank(a) - rank(b)) }).get(kind))
  const has = (f) => f.hasGlyphForCodePoint(ch.codePointAt(0))
  const found = list.open.find(has)
  if (found) return found
  while (list.left.length) {
    const f = fontkit.create(fs.readFileSync(path.join(d, list.left.shift())))
    list.open.push(f)
    if (has(f)) return f
  }
  return null
}
const rank = (f) => (/-thai-/.test(f) ? 0 : /-latin-\d/.test(f) ? 1 : 2)

// the outline of a letter as closed rings of points, in em
function rings(glyph, em) {
  const list = []
  let ring = null,
    x = 0,
    y = 0
  const to = (X, Y) => {
    ring.push([X / em, Y / em])
    ;[x, y] = [X, Y]
  }
  const curve = (n, f) => {
    for (let i = 1; i <= n; i++) ring.push(f(i / n).map((v) => v / em))
  }
  for (const { command, args: a } of glyph.path.commands) {
    if (command === 'moveTo') {
      list.push((ring = []))
      to(a[0], a[1])
    } else if (command === 'lineTo') to(a[0], a[1])
    else if (command === 'quadraticCurveTo') {
      const [x0, y0] = [x, y],
        bend = Math.hypot(x0 - 2 * a[0] + a[2], y0 - 2 * a[1] + a[3]) / 4 / em
      curve(Math.max(1, Math.ceil(Math.sqrt(bend / TOL))), (t) => [x0 * (1 - t) ** 2 + 2 * a[0] * t * (1 - t) + a[2] * t * t, y0 * (1 - t) ** 2 + 2 * a[1] * t * (1 - t) + a[3] * t * t])
      ;[x, y] = [a[2], a[3]]
    } else if (command === 'bezierCurveTo') {
      const [x0, y0] = [x, y],
        bend = Math.max(Math.hypot(x0 - 2 * a[0] + a[2], y0 - 2 * a[1] + a[3]), Math.hypot(a[0] - 2 * a[2] + a[4], a[1] - 2 * a[3] + a[5])) / em
      curve(Math.max(1, Math.ceil(Math.sqrt((bend * 3) / 4 / TOL))), (t) => {
        const s = 1 - t
        return [0, 1].map((k) => [x0, y0][k] * s ** 3 + 3 * a[k] * s * s * t + 3 * a[2 + k] * s * t * t + a[4 + k] * t ** 3)
      })
      ;[x, y] = [a[4], a[5]]
    }
  }
  return list
}
// whole steps, without the points that do not matter; as [first x, first y, then how far to the next ...]
function pack(ring) {
  let p = ring.map((q) => q.map((v) => Math.round(v * UNIT)))
  p = p.filter((q, i) => {
    const n = p[(i + 1) % p.length]
    return q[0] !== n[0] || q[1] !== n[1]
  })
  for (let again = true; again && p.length > 3; ) {
    again = false
    for (let i = 0; i < p.length && p.length > 3; i++) {
      const a = p[(i + p.length - 1) % p.length],
        b = p[i],
        c = p[(i + 1) % p.length],
        l = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1
      if (Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) / l < 0.45) {
        p.splice(i--, 1)
        again = true
      }
    }
  }
  if (p.length < 3) return null
  return p.flatMap((q, i) => (i ? [q[0] - p[i - 1][0], q[1] - p[i - 1][1]] : q))
}

const all = {}
let points = 0
for (const [kind, texts] of Object.entries(WORDS)) {
  const shapes = [],
    seen = new Map(),
    lines = {}
  // (^ in front: the first letter of each word is larger than the rest, so both are kept by themselves)
  for (const text of new Set(texts.flatMap((t) => (t[0] === '^' ? t.slice(1).split(' ').flatMap((w) => [w[0], w.slice(1)]) : [t])))) {
    // stretches of letters that one file has; marks stay with their consonant
    const runs = []
    for (const ch of text) {
      const f = ch === ' ' && runs.length ? runs.at(-1).f : fontFor(kind, ch)
      if (!f) throw Error(`${kind} has no "${ch}" (${text})`)
      if (runs.at(-1)?.f === f) runs.at(-1).s += ch
      else runs.push({ f, s: ch })
    }
    const line = []
    let pen = 0
    for (const { f, s } of runs) {
      const em = f.unitsPerEm,
        { glyphs, positions } = f.layout(s)
      glyphs.forEach((g, i) => {
        const q = positions[i],
          key = [...fonts.get(kind).open].indexOf(f) + ':' + g.id
        if (!seen.has(key)) {
          const r = rings(g, em).map(pack).filter(Boolean)
          points += r.reduce((n, a) => n + a.length / 2, 0)
          seen.set(key, r.length ? shapes.push(r) - 1 : -1)
        }
        const n = seen.get(key)
        if (n >= 0) line.push(n, Math.round(((pen + q.xOffset) / em) * UNIT), Math.round((q.yOffset / em) * UNIT))
        pen += q.xAdvance
      })
      // (files of one family share their em)
    }
    lines[text] = [Math.round((pen / runs[0].f.unitsPerEm) * UNIT), ...line]
  }
  // how high a plain letter is: a consonant without a tail, a capital, a Chinese sign
  const tall = ['ก', 'H', '金'].map((ch) => {
    const f = fontFor(kind, ch)
    return f ? Math.round((f.glyphForCodePoint(ch.codePointAt(0)).bbox.maxY / f.unitsPerEm) * UNIT) : 0
  })
  all[kind] = { tall, shapes, lines }
}
const credit = [...new Set(Object.keys(WORDS).map((k) => KINDS[k].join(' ')))].join(', ')
// who made the fonts: their licence asks for these lines wherever the letters go
const BY = {
  sarabun: 'Copyright 2018 The Sarabun Project Authors (https://github.com/cadsondemak/Sarabun)',
  trirong: 'Copyright (c) 2015, Cadson Demak (info@cadsondemak.com)',
  chonburi: 'Copyright (c) 2015, Cadson Demak (info@cadsondemak.com)',
  prompt: 'Copyright (c) 2015, Cadson Demak (info@cadsondemak.com)',
  charm: 'Copyright 2018 The Charm Project Authors (https://github.com/cadsondemak/charm)',
  kanit: 'Copyright 2020 The Kanit Project Authors (https://github.com/cadsondemak/kanit)',
  'lxgw-wenkai-tc': 'Copyright 2024 The LXGW WenKai Project Authors (https://github.com/lxgw/LxgwWenkaiTC)',
  'noto-serif-tc': 'Copyright 2012 Google Inc. All Rights Reserved.',
}
fs.writeFileSync(
  out,
  `// Made by src/scripts/letters.mjs, do not edit: the letters of the name signs as outlines, and how each wording is set.
// Taken from the fonts ${credit}, all under the SIL Open Font License 1.1 (https://openfontlicense.org):
${Object.entries(BY).map(([font, by]) => `// ${font}: ${by}`).join('\n')}
const LETTERS = { unit: ${UNIT}, kinds: ${JSON.stringify(all)} }\n`,
)
console.log(out, (fs.statSync(out).size / 1024).toFixed(0) + ' KB', points, 'points;', Object.entries(all).map(([k, v]) => `${k} ${v.shapes.length} letters ${Object.keys(v.lines).length} lines`).join(', '))
