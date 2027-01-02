const point = (p) => Array.isArray(p) && p.length >= 2 && p.slice(0, 2).every(Number.isFinite)
export const KINDS = [
  'chuechang', 'guanyin', 'brahma', 'steelchedi', 'goldchedi', 'samprang', 'chinagate', 'dragonpillar', 'nora',
  'temple', 'market', 'church', 'mall', 'station', 'school', 'police', 'clocktower', 'fountain',
  'reclining', 'airport', 'central', 'university', 'buddha', 'floating', 'stadium', 'hospital', 'bus',
]
const fail = (message) => {
  throw new Error(message)
}
export function layout(data) {
  if (!data || typeof data !== 'object') fail('Expected a town or a FeatureCollection')
  const input = data.type === 'FeatureCollection' ? project(data) : data
  const { roads, rivers = [], rails = [], size = [80, 46], landmarks = [], seed = 72 } = input
  if (!point(size) || size.length !== 2 || size.some((n) => n < 12 || n > 260))
    fail('Set size to [width,depth] between 12 and 260')
  if (!Array.isArray(roads) || !roads.length || !Array.isArray(rivers) || !Array.isArray(rails))
    fail('Supply at least one road and an optional rivers array')
  if (!Number.isInteger(seed)) fail('Use an integer seed')
  const inside = (p) =>
    point(p) && p.length === 2 && Math.abs(p[0]) <= size[0] / 2 && Math.abs(p[1]) <= size[1] / 2
  let segments = 0
  for (const line of [...roads, ...rivers, ...rails]) {
    if (!Array.isArray(line) || line.length < 2 || !line.every(inside))
      fail('Each line needs 2+ finite [x,z] points on the board')
    for (let i = 1; i < line.length; i++)
      if (Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]) < 0.0001)
        fail('Remove consecutive duplicate points')
    segments += line.length - 1
  }
  if (segments > 40000) fail('Crop or simplify the district to at most 40000 segments')
  if (!Array.isArray(landmarks) || landmarks.length > 30) fail('Use up to 30 landmarks')
  for (const l of landmarks)
    if (
      !KINDS.includes(l?.kind) ||
      (l.name !== undefined && typeof l.name !== 'string') ||
      (l.caption !== undefined && typeof l.caption !== 'string') ||
      !inside(l.at) ||
      !Number.isFinite(l.yaw ?? 0)
    )
      fail('Check landmark kind, at and yaw')
  for (const k of ['roofs', 'walls'])
    if (
      input[k] !== undefined &&
      (!Array.isArray(input[k]) ||
        !input[k].length ||
        !input[k].every((c) => typeof c === 'string' && /^#[a-f0-9]{6}$/i.test(c)))
    )
      fail('Use arrays of #rrggbb colors')
  for (const k of ['title', 'subtitle', 'credit'])
    if (input[k] !== undefined && typeof input[k] !== 'string') fail(k + ' must be text')
  for (const k of ['roadNames', 'riverNames'])
    if (input[k] !== undefined && (!Array.isArray(input[k]) || !input[k].every((n) => typeof n === 'string')))
      fail(k + ' must be an array of text')
  const extras = {}
  for (const k of ['overpasses', 'hills', 'fields', 'labels', 'ponds', 'noCrossing', 'peaks', 'waterAreas']) {
    const v = input[k] ?? []
    if (!Array.isArray(v) || !v.every((o) => o && typeof o === 'object' && inside(o.at ?? o.from ?? [0, 0])))
      fail(k + ' must be an array of objects placed on the board')
    extras[k] = v
  }
  // where the bridge begins and ends: two points on the board (from, to), or two distances along its road (n)
  const stretch = (o) => Array.isArray(o.n) && o.n.length === 2 && o.n.every((v) => Number.isFinite(v) && v >= 0) && o.n[0] < o.n[1]
  for (const o of extras.overpasses) {
    if (!Number.isInteger(o.road) || !roads[o.road] || !(stretch(o) || (inside(o.from) && inside(o.to))))
      fail('Each overpass needs road index, and from and to on the board or n (two distances along the road)')
    if (o.pair !== undefined && extras.overpasses.find((p) => p.road === o.pair)?.pair !== o.road)
      fail('The two carriageways of a bridge must name each other as pair')
  }
  if (input.cityRadius !== undefined && !Number.isFinite(input.cityRadius)) fail('cityRadius must be a number')
  if (input.detail !== undefined && !(input.detail >= 0.2 && input.detail <= 1)) fail('detail must be 0.2-1')
  if (input.cityCenter !== undefined && !inside(input.cityCenter)) fail('cityCenter must be on the board')
  for (const [k, n, ok] of [
    ['roadClass', roads.length, (v) => v === 'major' || v === 'mid' || v === 'minor'],
    ['riverWidths', rivers.length, (v) => Number.isFinite(v) && v > 0 && v < 10],
    ['roadOneway', roads.length, (v) => v === 0 || v === 1 || v === 2],
  ])
    if (input[k] !== undefined && (!Array.isArray(input[k]) || input[k].length !== n || !input[k].every(ok)))
      fail(k + ' must match its lines one for one')
  for (const a of extras.waterAreas)
    if (!Array.isArray(a.points) || a.points.length < 3 || !a.points.every(inside)) fail('Each water area needs 3+ points on the board')
  // small streets that carry traffic all the same: a one-way street would lead nowhere without them
  const links = input.links ?? []
  if (!Array.isArray(links) || !links.every((i) => Number.isInteger(i) && roads[i])) fail('links must be indices of roads')
  // the places offered as a start for the drive: { name, at } or { name, of: the name of a landmark or place }, and
  // from: [x, z, heading], the spot on a street with the best view of it, where it is not simply the next one; see: [x, z],
  // what of it the view is turned to at first, where it is not its middle
  const starts = (input.starts ?? []).map((s) => {
    const at = s?.at ?? [...landmarks, ...(input.places ?? [])].find((l) => l.name === s?.of)?.at
    if (typeof s?.name !== 'string' || !inside(at)) fail('each start needs a name, and at (on the board) or of (the name of a landmark or place)')
    if (s.from && !(s.from.length === 3 && inside(s.from.slice(0, 2)) && Number.isFinite(s.from[2]))) fail('from needs x, z and a heading')
    if (s.see && !(s.see.length === 2 && inside(s.see))) fail('see needs x and z')
    return { name: s.name, at, from: s.from, see: s.see }
  })
  const tr = input.terrain
  if (
    tr !== undefined &&
    !(tr.cols > 1 && tr.rows > 1 && tr.step > 0 && Array.isArray(tr.metres) && tr.metres.length === tr.cols * tr.rows &&
      tr.metres.every(Number.isFinite) && tr.metresPerUnit > 0 && Number.isFinite(tr.base))
  )
    fail('terrain needs cols x rows metres, step, base and metresPerUnit')
  // v5 true-scale extras: building footprints, their styles, places, traffic lights, grounds
  const real = {}
  if (input.realScale) {
    const B = input.buildings ?? []
    if (!Array.isArray(B) || B.length > 120000 || !B.every((b) => Array.isArray(b) && b.length >= 8 && b.length % 2 === 0 && b.every(Number.isInteger)))
      fail('buildings: up to 120000 arrays [style, height dm, x0, z0, dx, dz, ...] of integers')
    const styles = input.buildingStyles ?? []
    if (!Array.isArray(styles) || !B.every((b) => styles[b[0]]))
      fail('every building style needs an entry in buildingStyles')
    for (const st of styles)
      for (const k of ['walls', 'roofs'])
        if (!Array.isArray(st[k]) || !st[k].every((c) => /^#[a-f0-9]{6}$/i.test(c))) fail('buildingStyles need #rrggbb walls and roofs')
    const cats = input.placeCategories ?? []
    const places = input.places ?? []
    if (!places.every((p) => typeof p.name === 'string' && inside(p.at) && cats.some((c) => c.id === p.cat)))
      fail('each place needs a name, an at on the board and a cat from placeCategories')
    const signals = input.signals ?? []
    if (!signals.every(inside)) fail('signals must be [x,z] points on the board')
    // name boards of real shops: [name, kind, x, z, the number of their house, a second line, how many bays wide, the name in
    // Chinese]; the last four may be left out
    const boards = input.boards ?? []
    const text = (v) => v === undefined || typeof v === 'string'
    if (!boards.every((b) => typeof b[0] === 'string' && typeof b[1] === 'string' && inside([b[2], b[3]]) && (b.length < 5 || (Number.isInteger(b[4]) && b[4] >= 0 && b[4] < B.length)) && text(b[5]) && (b.length < 7 || (Number.isInteger(b[6]) && b[6] > 0)) && text(b[7])))
      fail('boards must be [name, kind, x, z] and perhaps the number of a building, a second line, how many bays wide, a name in Chinese')
    // the name signs of places, built after the real ones where photographs were found (nameboards.js)
    const signs = input.signs ?? []
    if (!signs.every((q) => typeof q.kind === 'string' && inside(q.at) && Number.isFinite(q.a ?? 0))) fail('signs must be { kind, at: [x, z], a }')
    // traffic signs: [what, road, how far along it, for the traffic along it (1) or against it (-1), side, more]
    const traffic = input.traffic ?? { signs: [], crossings: [] },
      along = (ri, n) => Number.isInteger(ri) && input.roads?.[ri] && Number.isFinite(n) && n >= 0
    if (!traffic.signs.every(([kind, ri, n, way]) => typeof kind === 'string' && along(ri, n) && Math.abs(way) === 1) || ![...(traffic.crossings ?? []), ...(traffic.humps ?? [])].every((q) => along(...q)))
      fail('traffic needs signs: [kind, road, n, 1 or -1, side, more] and crossings: [road, n]')
    // petrol stations: { brand, roofs: [{ at, a, size, lanes, islands: [[u, v, length]] }], sign: { kind, at, a }, yard: [[x, z], ...], gone: [building, ...] }
    const stations = input.stations ?? []
    if (!stations.every((s) => typeof s.brand === 'string' && s.roofs?.length && s.roofs.every((r) => inside(r.at) && Number.isFinite(r.a) && r.size.every((v) => v > 2) && r.islands.length) && inside(s.sign.at) && s.yard.length >= 3 && s.yard.every(inside) && (s.gone ?? []).every((k) => B[k])))
      fail('stations must be { brand, roofs, sign, yard, gone }')
    // streets below the ground: { name, at, ways: [the roads on the left, on the right], rows: [[x, z of the left wall, x, z of the
    // right wall, depth], ...] }; the raised railway: { rail, rows: [[n, height, foot of the bank to the left, to the right], ...],
    // bridges: [{ from, to, look, piers: [n, ...] }] }; gone: houses that are not there (src/tools/underpasses.py)
    const underpasses = input.underpasses ?? [],
      railway = input.railway ?? [],
      gone = input.gone ?? []
    if (!underpasses.every((u) => inside(u.at) && u.ways?.flat().every((i) => roads[i]) && u.rows?.length > 2 && u.rows.every((r) => r.length === 5 && inside(r.slice(0, 2)) && inside(r.slice(2, 4)) && r[4] >= 0 && r[4] < 0.2)))
      fail('underpasses must be { name, at, ways, rows: [[x, z, x, z, depth], ...] }')
    const rising = (list) => list.every((v, i) => Number.isFinite(v) && (!i || v > list[i - 1]))
    if (!railway.every((s) => rails[s.rail] && s.rows?.length > 1 && rising(s.rows.map((r) => r[0])) && s.rows.every((r) => r.length === 4 && r.every((v) => v >= 0 && v < 400)) && s.bridges.every((b) => rising([b.from, b.to]) && [b.from, b.to].every((n) => s.rows.some((r) => r[0] === n)) && rising([b.from, ...b.piers, b.to]))))
      fail('railway must be [{ rail, rows: [[n, height, left, right], ...], bridges: [{ from, to, look, piers }] }], a bridge from row to row')
    if (!gone.every((k) => B[k])) fail('gone must be the numbers of buildings')
    // what goes on in the street round the markets: { walk: numbers of the lanes where nobody drives; rows of stalls:
    // [{ sort, line: [x0, z0, x1, z1] as those see it who buy } or { sort, road, side: -1 | 1, from, to }]; ranks of tuk-tuks:
    // [{ road, side, from, to } or { spots: [[x, z, heading], ...] }]; racks of motorcycles: [[x0, z0, x1, z1], ...]; lanterns:
    // [[x0, z0, x1, z1, height in metres, 1: yellow ones], ...] }
    const bazaar = input.bazaar ?? {},
      onRoad = (r) => roads[r.road] && Math.abs(r.side) === 1 && r.from >= 0 && r.to > r.from,
      four = (q) => Array.isArray(q) && q.length >= 4 && q.every(Number.isFinite) && inside(q.slice(0, 2)) && inside(q.slice(2, 4))
    if (
      !(bazaar.walk ?? []).every((ri) => roads[ri]) ||
      !(bazaar.rows ?? []).every((r) => typeof r.sort === 'string' && (r.road === undefined ? four(r.line) : onRoad(r))) ||
      !(bazaar.ranks ?? []).every((r) => (r.road === undefined ? r.spots?.every((q) => q.length === 3 && inside(q.slice(0, 2))) : onRoad(r))) ||
      ![...(bazaar.racks ?? []), ...(bazaar.lanterns ?? [])].every(four)
    )
      fail('bazaar must be { walk, rows, ranks, racks, lanterns } (see layout.mjs)')
    // the cable car: from and to, its stations: { at, deck: how high the platform is over the ground, in metres, or the kind
    // of a landmark whose terrace it is level with }; pylons: where they stand between the two, from 0 to 1 (sights.js)
    const cable = input.cable
    if (cable && !([cable.from, cable.to].every((s) => inside(s?.at) && (Number.isFinite(s.deck) || landmarks.some((l) => l.kind === s.deck))) && rising([0, ...(cable.pylons ?? []), 1])))
      fail('cable must be { from: { at, deck }, to: { at, deck }, pylons: [0-1, ...] }')
    const grounds = input.grounds ?? []
    if (!grounds.every((g) => Array.isArray(g.points) && g.points.length >= 3 && g.points.every(inside)))
      fail('each ground needs 3+ points on the board')
    if (input.buildingHeightScale !== undefined && !(input.buildingHeightScale > 0 && input.buildingHeightScale <= 5))
      fail('buildingHeightScale must be 0-5')
    Object.assign(real, {
      realScale: true, buildings: B, buildingStyles: styles, placeCategories: cats, places, signals, grounds, boards, signs, stations, traffic, underpasses, railway, gone, cable, bazaar,
      buildingHeightScale: input.buildingHeightScale,
    })
  }
  return {
    ...real,
    terrain: tr,
    roadClass: input.roadClass,
    roadOneway: input.roadOneway,
    riverWidths: input.riverWidths,
    detail: input.detail ?? 1,
    cityCenter: input.cityCenter ?? [0, 0],
    scale: input.scale,
    ...extras,
    links,
    starts,
    cityRadius: input.cityRadius,
    mainStreet: input.mainStreet && inside(input.mainStreet.at) ? input.mainStreet : undefined,
    size,
    roads,
    rivers,
    rails,
    roadNames: input.roadNames ?? [],
    roadEnglish: input.roadEnglish ?? {},
    riverNames: input.riverNames ?? [],
    landmarks,
    seed,
    title: input.title ?? 'Tiny Town',
    subtitle: input.subtitle ?? 'MINIATURE DISTRICT',
    credit: input.credit ?? 'Illustrated layout',
    walls: input.walls,
    roofs: input.roofs,
  }
}

function project(data) {
  const roads = [],
    rivers = [],
    rails = [],
    landmarks = []
  if (!Array.isArray(data.features)) fail('Missing features')
  for (const f of data.features) {
    const { geometry: g, properties: p = {} } = f
    if (!g || !p) continue
    const kind = p.kind || (p.railway === 'rail' ? 'rail' : p.highway ? 'road' : p.waterway ? 'river' : '')
    if (g.type === 'Point' && KINDS.includes(kind))
      landmarks.push({ kind, at: g.coordinates, yaw: p.yaw, name: p.name, caption: p.caption })
    if (!['road', 'river', 'rail'].includes(kind)) continue
    const target = kind === 'road' ? roads : kind === 'rail' ? rails : rivers
    if (g.type === 'LineString') target.push(g.coordinates)
    if (g.type === 'MultiLineString') target.push(...g.coordinates)
  }
  if (!roads.length) fail('No road LineString found. Tag with kind=road or highway.')
  const pts = [...roads, ...rivers, ...rails].flat().concat(landmarks.map((l) => l.at))
  if (
    !pts.length ||
    pts.length > 4000 ||
    !pts.every((p) => point(p) && Math.abs(p[0]) <= 180 && Math.abs(p[1]) <= 85)
  )
    fail('Use a small WGS84 district with [longitude,latitude] points')
  const mid = (a) => (Math.max(...a) + Math.min(...a)) / 2
  const x = mid(pts.map((p) => p[0])),
    y = mid(pts.map((p) => p[1])),
    c = Math.cos((y * Math.PI) / 180)
  const w = Math.max(...pts.map((p) => Math.abs(p[0] - x))) * 2 * c,
    h = Math.max(...pts.map((p) => Math.abs(p[1] - y))) * 2
  if (!Math.max(w, h) || Math.max(w, h) > 0.12) fail('Select a single neighborhood with nonzero extent')
  const scale = 72 / Math.max(w, h)
  const map = ([lon, lat]) => [+(scale * (lon - x) * c).toFixed(5), +(scale * (y - lat)).toFixed(5)]
  const lines = (arr) =>
    arr
      .map((l) => {
        const out = []
        for (const p of l.map(map)) {
          const last = out.at(-1)
          if (!last || Math.hypot(p[0] - last[0], p[1] - last[1]) > 0.0001) out.push(p)
        }
        return out
      })
      .filter((l) => l.length > 1)
  return {
    ...data,
    size: [Math.max(26, w * scale + 8), Math.max(26, h * scale + 8)],
    roads: lines(roads),
    rivers: lines(rivers),
    rails: lines(rails),
    landmarks: landmarks.map((l) => ({ ...l, at: map(l.at) })),
    credit: data.credit ?? 'GeoJSON · check source credit before sharing',
  }
}
