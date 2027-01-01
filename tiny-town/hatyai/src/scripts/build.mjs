import { readdir, readFile, writeFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { layout } from './layout.mjs'
const file = (name) => new URL('../' + name, import.meta.url)
const read = (name) => readFile(file(name), 'utf8')
async function main() {
  const [input, output, local, ...extra] = process.argv.slice(2)
  if (!input || !output || extra.length || !/\.(html|json)$/i.test(output))
    throw Error(
      'Usage: node scripts/build.mjs <town.json|map.geojson|demo> <new.html|new.json> [three.module.min.js]',
    )
  const data = layout(
    JSON.parse(
      input === 'demo' ? await read('assets/chanthaboon.json') : await readFile(input, 'utf8'),
    ),
  )
  let result = JSON.stringify(data, null, 2) + '\n'
  if (/\.html$/i.test(output)) {
    const bytes = local
      ? await readFile(local)
      : await fetch('https://cdn.jsdelivr.net/npm/three@0.160.1/build/three.module.min.js', {
          signal: AbortSignal.timeout(20000),
        }).then(async (r) => {
          if (!r.ok) throw Error('Three.js download failed: ' + r.status)
          return Buffer.from(await r.arrayBuffer())
        })
    if (
      createHash('sha256').update(bytes).digest('hex') !==
      '3e690ac7d180b0aadf0891bea39eec643e29e2d3e75c99b18689518665f69ba6'
    )
      throw Error('Expected unmodified three@0.160.1/build/three.module.min.js')
    // the vehicles you can start with, as pictures (start.js)
    const rides = {}
    for (const name of await readdir(file('assets/rides'))) rides[name.replace(/\.webp$/, '')] = 'data:image/webp;base64,' + (await readFile(file('assets/rides/' + name))).toString('base64')
    // the things that are hidden in hide and seek (hunt.js; taken by tools/thing_pictures.cjs)
    const things = {}
    for (const name of await readdir(file('assets/things'))) things[name.replace(/\.webp$/, '')] = 'data:image/webp;base64,' + (await readFile(file('assets/things/' + name))).toString('base64')
    // the figures of the people, how they move, and the one picture for all of them (folk.js; made by tools/people)
    const people = {
      about: JSON.parse(await read('assets/people/people.json')),
      data: (await readFile(file('assets/people/people.bin'))).toString('base64'),
      picture: 'data:image/webp;base64,' + (await readFile(file('assets/people/people.webp'))).toString('base64'),
    }
    result =
      '<!doctype html><html lang="th"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="theme-color" content="#f1e4cb"><title>Tiny Town</title>\n<script>' +
      (await read('assets/fit.js')) +
      '</script>\n<style>' +
      (await read('assets/style.css')) +
      '</style>\n<body><main><small></small><h1></h1><p class="hint">ลากเพื่อหมุนกล้อง (ปุ่ม ⟲/✥ เปลี่ยนเป็นลากเลื่อน) · Shift/คลิกขวาลากเพื่อเลื่อน · ล้อเมาส์/บีบสองนิ้วซูมตรงจุด · ปุ่ม มุม เปลี่ยนเป็นมุมข้าง · แตะป้ายเพื่อซูมไปที่นั่น</p></main><aside id="stop" aria-live="polite"><b></b><span></span></aside><nav><button id="home" title="กลับมุมภาพรวม (Esc)">ภาพรวม</button><button id="tour" title="พาชมอัตโนมัติ">ทัวร์</button><button id="light" title="โหมดแสงเย็น">แสงเย็น</button><button id="pause">หยุด</button></nav><footer></footer><noscript>เปิด JavaScript เพื่อดูเมืองจิ๋ว</noscript>\n<script type="text/plain" id="licenses">' +
      (await read('LICENSE')) +
      '\n' +
      (await read('assets/three-LICENSE.txt')) +
      '\n' +
      (await read('assets/people/CREDITS.txt')) +
      '</script>\n<script type="module">\nimport * as T from "data:text/javascript;base64,' +
      bytes.toString('base64') +
      '"\nconst town=' +
      JSON.stringify(data).replaceAll('<', '\\u003c') +
      '\nconst RIDE_PICS=' +
      JSON.stringify(rides) +
      '\nconst THING_PICS=' +
      JSON.stringify(things) +
      '\nconst PEOPLE=' +
      JSON.stringify(people) +
      '\n' +
      (await Promise.all(['optics', 'trades', 'interiors', 'facade', 'surface', 'landmarks', 'letters', 'nameboards', 'sights', 'fronts', 'today', 'stations', 'scene', 'bazaar', 'models', 'coach', 'motion', 'folk', 'figures', 'cast', 'acts', 'limp', 'riders', 'ways', 'traffic', 'contact', 'pack', 'pacer', 'stuff', 'bounce', 'shades', 'mirrors', 'world', 'sightline', 'solids', 'wheels', 'garages', 'water', 'underpass', 'trains', 'fonts', 'boards', 'signs', 'roadsigns', 'frontage', 'yards', 'goods', 'stalls', 'planting', 'leaves', 'smoke', 'bodies', 'waves', 'wakes', 'boats', 'market', 'climb', 'ascent', 'roofs', 'parked', 'strollers', 'engine', 'course', 'race', 'start', 'fish', 'fishing', 'wild', 'fight', 'rage', 'wire', 'online', 'referee', 'treasures', 'hunt', 'club', 'drive'].map((name) => read(`assets/${name}.js`)))).join('\n') +
      '\n</script></body>'
  }
  await writeFile(output, result, { flag: 'wx' })
  console.log(
    'Wrote',
    output,
    '·',
    data.roads.length,
    'roads ·',
    data.rivers.length,
    'rivers ·',
    data.landmarks.length,
    'landmarks',
  )
}
main().catch((e) => {
  console.error(
    e.message === 'fetch failed'
      ? 'Could not download Three.js. Pass a local three@0.160.1/build/three.module.min.js as the third argument.'
      : e.code === 'EEXIST'
        ? 'Choose a new output path. File already exists.'
        : e.message,
  )
  process.exitCode = 1
})
