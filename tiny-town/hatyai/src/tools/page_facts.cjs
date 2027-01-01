// What only the page itself works out, for the tools that prepare a plan (town22.sh). Needs Playwright with a Chromium.
//   node src/tools/page_facts.cjs PLAN.json THREE.module.min.js areas OUT.json
//     the areas the hand-made pieces, signs and gates take up: [x, z, cos, sin, x0, x1, z0, z1, top] in units of the board
//   node src/tools/page_facts.cjs PLAN.json THREE.module.min.js walls WALLS.json OUTLINES.json
//     every wall of every house as the page builds it (house, style, what it looks out on, its ends, how many bays …), and
//     the outlines of the houses after they have been cut back from the streets
const { chromium } = require('playwright'),
  { execFileSync } = require('child_process'),
  { mkdtempSync, readFileSync, writeFileSync } = require('fs'),
  { tmpdir } = require('os'),
  path = require('path'),
  [plan, three, what, ...outs] = process.argv.slice(2)
;(async () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'town-')),
    town = JSON.parse(readFileSync(plan, 'utf8')),
    at = (name) => path.join(dir, name)
  // (the shops are what these facts are wanted for: without them it is faster)
  if (what === 'walls') town.boards = []
  writeFileSync(at('plan.json'), JSON.stringify(town))
  execFileSync('node', [path.join(__dirname, '../scripts/build.mjs'), at('plan.json'), at('town.html'), three])
  let page = readFileSync(at('town.html'), 'utf8')
  const after = (line, more) => {
    if (page.split(line).length !== 2) throw new Error('this line is not there once: ' + line)
    page = page.replace(line, () => more(line))
  }
  if (what === 'walls') {
    after('        if ((b[0] && r.look < 2 && r.l >= BAY * 0.55) || here.length)', (l) =>
      '        if (r.l >= BAY * 0.55) (window.__walls ||= []).push([k, b[0], r.look, +s.x.toFixed(4), +s.z.toFixed(4), +s.X.toFixed(4), +s.Z.toFixed(4), +ua.toFixed(3), +ub.toFixed(3), floors, out, +((top - g0) / floors).toFixed(4), +g0.toFixed(4), old ? 1 : 0, runs.indexOf(r)])\n' + l)
    after('  const { vertices, triangles } = raise(blds, styles, HS)', (l) => '  window.__outlines = blds.map((q) => [q.k, q.pts.map((p) => [+p[0].toFixed(4), +p[1].toFixed(4)])])\n' + l)
  } else
    after('raiseSigns(1 / MPU)', (l) =>
      l + '\n  window.__areas = { out: [...new Set([...signAreas.values()].flat())].map((q) => [q.x, q.z, q.c, q.s, q.x0, q.x1, q.z0, q.z1 + q.ahead, q.y1].map((v) => +v.toFixed(3))) }')
  writeFileSync(at('town.html'), page)
  const b = await chromium.launch(),
    p = await b.newPage({ viewport: { width: 320, height: 200 } })
  p.on('pageerror', (e) => console.log(String(e).slice(0, 300)))
  await p.goto('file://' + at('town.html'))
  await p.waitForFunction(() => window.tinyTown, null, { polling: 200, timeout: 120000 })
  if (what === 'walls') {
    for (const [i, key] of ['__walls', '__outlines'].entries()) {
      const n = await p.evaluate((k) => window[k].length, key),
        all = []
      for (let j = 0; j < n; j += 20000) all.push(...(await p.evaluate(([k, j]) => window[k].slice(j, j + 20000), [key, j])))
      writeFileSync(outs[i], JSON.stringify(all))
      console.log(n, outs[i])
    }
  } else {
    const areas = await p.evaluate(() => window.__areas)
    writeFileSync(outs[0], JSON.stringify(areas))
    console.log(areas.out.length, outs[0])
  }
  await b.close()
})()
