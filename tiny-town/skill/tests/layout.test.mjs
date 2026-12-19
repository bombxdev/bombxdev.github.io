import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { layout } from '../scripts/layout.mjs'
const load = (file) => JSON.parse(readFileSync(new URL('../assets/' + file, import.meta.url), 'utf8'))
test('demo survives a round trip', () => {
  const model = layout(load('chanthaboon.json'))
  assert.deepEqual(layout(JSON.parse(JSON.stringify(model))), model)
  assert.equal(model.landmarks.length, 3)
})
test('one scale for roads, water and points, north towards negative Z', () => {
  const map = load('garden.geojson'),
    model = layout(map)
  assert.equal(model.roads.length, 3)
  assert.equal(model.rivers.length, 1)
  assert.equal(model.landmarks[0].kind, 'market')
  assert.equal(model.roads[0][0][0], -36)
  assert.equal(model.roads[0].at(-1)[0], 36)
  assert.ok(model.roads[0][0][1] < model.rivers[0][0][1])
  assert.ok(model.rivers[0][0][1] < model.landmarks[0].at[1])
  assert.equal(model.roofs[0], '#395e65')
})
test('multi-line features, duplicate coordinates and OSM-style tags', () => {
  const map = load('garden.geojson')
  const f = map.features[0]
  f.properties = { highway: 'residential' }
  f.geometry = {
    type: 'MultiLineString',
    coordinates: [
      [
        [100, 14],
        [100, 14],
        [100.001, 14],
      ],
      f.geometry.coordinates,
    ],
  }
  map.features[3].properties = { waterway: 'canal' }
  const model = layout(map)
  assert.equal(model.roads.length, 4)
  assert.equal(model.roads[0].length, 2)
  assert.equal(model.rivers.length, 1)
})
test('reject malformed input before building', () => {
  const demo = load('chanthaboon.json')
  for (const bad of [
    { roads: [] },
    {
      roads: [
        [
          [1, 2],
          [1, 2],
        ],
      ],
    },
    { size: [-1, 20] },
    {
      roads: [
        [
          [1, 1],
          [90, 0],
        ],
      ],
    },
    { roofs: ['red'] },
    { landmarks: [{ kind: 'unknown', at: [0, 0] }] },
    { seed: 0.2 },
  ])
    assert.throws(() => layout({ ...demo, ...bad }))
  assert.throws(() => layout({ type: 'FeatureCollection', features: [] }), /No road/)
})
test('do not retain unrelated fields', () => {
  const data = load('garden.geojson')
  data.unrelated = 'example'
  assert.ok(!Object.hasOwn(layout(data), 'unrelated'))
  assert.ok(!Object.hasOwn(layout(data), 'features'))
})
