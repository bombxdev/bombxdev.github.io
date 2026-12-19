const point = (p) => Array.isArray(p) && p.length >= 2 && p.slice(0, 2).every(Number.isFinite)
const fail = (message) => {
  throw new Error(message)
}
export function layout(data) {
  if (!data || typeof data !== 'object') fail('Expected a town or a FeatureCollection')
  const input = data.type === 'FeatureCollection' ? project(data) : data
  const { roads, rivers = [], size = [80, 46], landmarks = [], seed = 72 } = input
  if (!point(size) || size.length !== 2 || size.some((n) => n < 12 || n > 120))
    fail('Set size to [width,depth] between 12 and 120')
  if (!Array.isArray(roads) || !roads.length || !Array.isArray(rivers))
    fail('Supply at least one road and an optional rivers array')
  if (!Number.isInteger(seed)) fail('Use an integer seed')
  const inside = (p) =>
    point(p) && p.length === 2 && Math.abs(p[0]) <= size[0] / 2 && Math.abs(p[1]) <= size[1] / 2
  let segments = 0
  for (const line of [...roads, ...rivers]) {
    if (!Array.isArray(line) || line.length < 2 || !line.every(inside))
      fail('Each line needs 2+ finite [x,z] points on the board')
    for (let i = 1; i < line.length; i++)
      if (Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]) < 0.0001)
        fail('Remove consecutive duplicate points')
    segments += line.length - 1
  }
  if (segments > 1200) fail('Crop or simplify the district to at most 1200 segments')
  if (!Array.isArray(landmarks) || landmarks.length > 30) fail('Use up to 30 landmarks')
  for (const l of landmarks)
    if (
      !['temple', 'market', 'church'].includes(l?.kind) ||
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
  return {
    size,
    roads,
    rivers,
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
    landmarks = []
  if (!Array.isArray(data.features)) fail('Missing features')
  for (const f of data.features) {
    const { geometry: g, properties: p = {} } = f
    if (!g || !p) continue
    const kind = p.kind || (p.highway ? 'road' : p.waterway ? 'river' : '')
    if (g.type === 'Point' && ['church', 'market', 'temple'].includes(kind))
      landmarks.push({ kind, at: g.coordinates, yaw: p.yaw })
    if (!['road', 'river'].includes(kind)) continue
    const target = kind === 'road' ? roads : rivers
    if (g.type === 'LineString') target.push(g.coordinates)
    if (g.type === 'MultiLineString') target.push(...g.coordinates)
  }
  if (!roads.length) fail('No road LineString found. Tag with kind=road or highway.')
  const pts = [...roads, ...rivers].flat().concat(landmarks.map((l) => l.at))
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
    landmarks: landmarks.map((l) => ({ ...l, at: map(l.at) })),
    credit: data.credit ?? 'GeoJSON · check source credit before sharing',
  }
}
