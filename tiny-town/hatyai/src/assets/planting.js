// ---- what grows along the streets, as the driver sees it ----
// what is marked `leafy` gets the look of foliage in the packed city (see `foliage`)
const hedge = new T.BoxGeometry(),
  blooms = new T.DodecahedronGeometry(0.5)
leaf.userData.leafy = hedge.userData.leafy = true
// flat green faces with light and dark leaves on them; p and n are the place and the direction of the face in the world
const foliage = (tint, p, n) => `{
  vec3 fa = abs(${n});
  vec2 fq = fa.y > max(fa.x, fa.z) ? ${p}.xz : fa.x > fa.z ? ${p}.zy : ${p}.xy;
  vec4 f1 = texture2D(uGrain, fq * 1.9), f2 = texture2D(uGrain, fq * 6.1 + 0.37);
  float fw = fwidth(fq.x) + fwidth(fq.y), near1 = 1.0 - smoothstep(0.004, 0.02, fw), near2 = 1.0 - smoothstep(0.0012, 0.006, fw);
  ${tint} *= 1.0 + (smoothstep(0.3, 0.68, f1.g) - 0.55) * 0.75 * near1 + (smoothstep(0.35, 0.62, f2.b) - 0.5) * 0.8 * near2;
}`
// the bright toy greens of the map, closer to real leaves (colours in linear light)
function mellow(c) {
  for (let i = 0; i < c.length; i += 3) {
    const [r, g, b] = [c[i], c[i + 1], c[i + 2]]
    if (g < r * 1.1 || g < b) continue
    const l = r * 0.25 + g * 0.65 + b * 0.1
    c[i] = mix(r, l * 0.62, 0.6)
    c[i + 1] = mix(g, l * 1.18, 0.6)
    c[i + 2] = mix(b, l * 0.26, 0.72)
  }
  return c
}
// The wider medians of the divided roads carry a clipped hedge, flowering shrubs, and a palm or a small tree every
// twenty metres or so, as along the real ถนนกาญจนวณิชย์ (their black and white kerb is painted in surface.js)
dressing.push(() => {
  // a palm of 6 m, in metres: a trunk and arching fronds, each side of a frond seen from above and from below
  const g = carving()
  g.limb([[0, 0, 0, 0.2], [0.03, 0.5, 0, 0.14], [0.06, 2.4, 0, 0.12], [0.02, 4.4, 0, 0.1]], 0x9a8f7e, 6)
  g.limb([[0.02, 4.3, 0, 0.13], [0.02, 5.2, 0, 0.08]], 0x7d9a4c, 6)
  for (let i = 0; i < 11; i++) {
    const t = (i / 11) * 2 * PI + (i % 2) * 0.12,
      up = i % 2 ? 0.75 : 0.15,
      at = (r, y, side) => [0.02 + r * cos(t) + side * sin(t), 5.05 + y - Math.abs(side) * 0.55, -r * sin(t) + side * cos(t)],
      rib = [[0.05, 0, 0.05], [0.8, 0.5 + up * 0.5, 0.36], [1.65, 0.45 + up * 0.75, 0.4], [2.4, -0.25 + up * 0.6, 0.05]],
      green = i % 3 ? 0x4f8a3a : 0x6aa046
    for (let k = 0; k < 3; k++)
      for (const s of [-1, 1]) {
        const [r0, y0, w0] = rib[k],
          [r1, y1, w1] = rib[k + 1],
          q = [at(r0, y0, 0), at(r1, y1, 0), at(r1, y1, s * w1), at(r0, y0, s * w0)]
        g.quad(q[0], q[1], q[2], q[3], green)
        g.quad(q[3], q[2], q[1], q[0], green)
      }
  }
  const palm = g.done(),
    // how far a spot is from the asphalt of the nearest street
    room = (x, z) => {
      let r = 9
      for (const p of gridOf(streets).get(cellKey(Math.floor(x / CELL), Math.floor(z / CELL))) || []) {
        const dx = x - p.x,
          dz = z - p.z,
          u = clamp(dx * p.c - dz * p.s, 0, p.l)
        r = min(r, hypot(dx - p.c * u, dz + p.s * u) - roadW(p.ri)[1] / 2)
      }
      return r
    },
    GREEN = [0x4d7d37, 0x5a8a3b, 0x466f35],
    FLOWER = [0xd9568a, 0xe0733a, 0xe8d8e2, 0xd8453f]
  let plants = 0
  roads.forEach((road, ri) => {
    const apart = between[ri],
      deck = deckOf.get(ri),
      half = roadW(ri)[1] / 2
    if (!apart) return
    let since = 0.25
    for (let n = 0.1; n < road.length - 0.1; n += 0.1) {
      const mid = apart(n) / 2,
        [x, z, a] = road.at(n, mid)
      // (one of the two carriageways plants what lies between them)
      if (mid > 0.8 || mid - half < 0.022 || cos(a - 0.3) < 0 || gapAt(ri, n) < 0.14 || (deck && deck.up(n) > 0.003) || noGround(x, z, 0.1)) {
        since = 0.25
        continue
      }
      const free = min(mid - half, room(x, z))
      if (free < 0.022 || plotAt(x, z) & 4 || near(x, z, water, 0.1) || inPool(x, z, 0.06) || bySign(x, z, 0.05, { before: true })) continue
      const b = frame(x, z, a, roadY(x, z)),
        dice1 = random(),
        w = min((free - 0.013) * 1.5, 0.03)
      since += 0.1
      if (free > 0.03 && since > 0.5) {
        // (the palm and the tree stand clear of the traffic)
        since = 0
        const size = 0.8 + dice1 * 0.35
        stakes.push({ x, z, r: 0.0038, y: roadY(x, z) })
        if ((ri + Math.floor(n / 6)) % 3) b(0, 0, 0, 0.034 * size, 0.034 * size, 0.034 * size, 0xffffff, palm, 0, dice1 * 6)
        else {
          const r = 0.05 * size + min(0.03, free * 0.3)
          b(0, 0.055, 0, 0.006, 0.11, 0.006, 0x7d6b58)
          b(0, 0.12 + r * 0.4, 0, r * 1.9, r * 1.7, r * 1.9, pick([0x448742, 0x5d9434, 0x3c7d4c]), leaf, 0, dice1 * 6)
          b(r * 0.2, 0.12 + r * 0.95, -r * 0.15, r * 1.25, r * 1.15, r * 1.25, pick([0x7fb040, 0x6aab43]), leaf, 0, dice1 * 3)
        }
        plants++
      }
      // the hedge, now and then a bush in flower instead
      const h = 0.021 + dice1 * 0.004
      if (dice1 < 0.86) b(0, h / 2, 0, 0.104, h, w, GREEN[Math.floor(dice1 * 37) % 3], hedge)
      else {
        b(0, 0.012, 0, 0.09, 0.028, w * 1.3, GREEN[0], leaf, 0, dice1 * 9)
        for (let i = 0; i < 5; i++) b((i / 4 - 0.5) * 0.07, 0.023 + 0.004 * ((i * 7) % 3), (((i * 5) % 3) - 1) * w * 0.33, 0.012, 0.01, 0.012, FLOWER[Math.floor(n * 1.7) % 4], blooms)
      }
      plants++
    }
  })
  if (window.tinyTownStats) window.tinyTownStats.plants = plants
})
// ---- leaves on the trees close by ----
// From a few steps away a crown is a cloud of small sprays of leaves round the plain shape, with a ragged outline, and
// they move a little in the wind. Only the nearest crowns wear them; the list is written anew when you have moved on a
// bit, and each crown grows into its leaves with the distance, so that nothing pops up.
const wind = { value: 0 }
function leafage(sources) {
  const MOST = 220,
    REACH = 3.2,
    CARDS = 64,
    SIZE = 0.37
  // a spray of leaves, drawn once
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const ctx = c.getContext('2d')
  for (let i = 0; i < 92; i++) {
    const t = i * 2.4,
      r = 5.7 * Math.sqrt(i),
      v = 178 + ((i * 53) % 64)
    ctx.save()
    ctx.translate(64 + r * cos(t), 64 + r * sin(t))
    ctx.rotate(i * 1.9)
    ctx.fillStyle = `rgb(${v},${v},${v})`
    ctx.beginPath()
    ctx.moveTo(-8.5, 0)
    ctx.quadraticCurveTo(-1, -8, 8.5, 0)
    ctx.quadraticCurveTo(-1, 8, -8.5, 0)
    ctx.fill()
    ctx.restore()
  }
  // (what lies between the leaves has their colour too: else the smaller copies of the picture get dark rims)
  const img = ctx.getImageData(0, 0, 128, 128)
  for (let i = 0; i < img.data.length; i += 4) if (img.data[i + 3] < 8) img.data[i] = img.data[i + 1] = img.data[i + 2] = 205
  const tex = new T.DataTexture(new Uint8Array(img.data.buffer), 128, 128)
  tex.colorSpace = T.SRGBColorSpace
  tex.magFilter = T.LinearFilter
  tex.minFilter = T.LinearMipmapLinearFilter
  tex.generateMipmaps = true
  tex.needsUpdate = true
  // cards spread evenly over a ball of the size of the crown, each turned its own way
  const pos = [],
    nor = [],
    uv = [],
    idx = [],
    n = new T.Vector3(),
    u = new T.Vector3(),
    v = new T.Vector3()
  for (let i = 0; i < CARDS; i++) {
    const y = 1 - ((i + 0.5) / CARDS) * 1.86,
      t = i * 2.39996,
      r = Math.sqrt(max(0, 1 - y * y))
    n.set(r * cos(t), y, r * sin(t))
    // leaning out by up to a third
    v.set(sin(i * 5.1), cos(i * 3.7), sin(i * 7.3 + 1)).multiplyScalar(0.62).add(n).normalize()
    u.set(cos(i * 1.7), 0.3, sin(i * 1.7)).cross(v).normalize()
    const w = u.clone().cross(v)
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      pos.push(...[0, 1, 2].map((k) => n.getComponent(k) * 0.455 + (u.getComponent(k) * a + w.getComponent(k) * b) * SIZE * 0.5))
      nor.push(n.x, n.y, n.z)
      uv.push((a + 1) / 2, (b + 1) / 2)
    }
    idx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3)
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  geo.setAttribute('normal', new T.Float32BufferAttribute(nor, 3))
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geo.setIndex(idx)
  const mat = new T.MeshLambertMaterial({ map: tex, alphaTest: 0.42, side: T.DoubleSide })
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uWind = wind
    // (darker underneath, where the leaves shade each other)
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uWind;').replace('#include <color_vertex>', '#include <color_vertex>\nvColor.xyz *= 0.92 + 0.3 * position.y;').replace(
      '#include <begin_vertex>',
      `vec3 transformed = position;
      {
        vec4 crown = modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        float off = distance(crown.xyz, cameraPosition);
        transformed *= mix(0.62, 1.0, 1.0 - smoothstep(${(REACH * 0.72).toFixed(2)}, ${(REACH * 0.96).toFixed(2)}, off));
        float ph = dot(crown.xz, vec2(3.1, 2.3)) + position.y * 4.0 + position.x * 3.0;
        transformed += vec3(sin(uWind * 1.7 + ph), 0.4 * sin(uWind * 2.3 + ph * 1.7), cos(uWind * 1.3 + ph)) * 0.018;
      }`,
    )
    // (seen from below or behind, a leaf is as light as from the front)
    sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal *= faceDirection;')
  }
  mat.customProgramCacheKey = () => 'leaves'
  const mesh = new T.InstancedMesh(geo, mat, MOST)
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  mesh.instanceColor = new T.InstancedBufferAttribute(new Float32Array(MOST * 3), 3).setUsage(T.DynamicDrawUsage)
  mesh.frustumCulled = false
  mesh.receiveShadow = true
  mesh.count = 0
  // every crown of the town, by cells of 2 units
  const S2 = 2,
    cols = Math.ceil(W / S2),
    rows = Math.ceil(D / S2),
    cell = (x, z) => clamp(Math.floor((z + D / 2) / S2), 0, rows - 1) * cols + clamp(Math.floor((x + W / 2) / S2), 0, cols - 1),
    grid = new Map(),
    all = []
  for (const m of sources)
    for (let i = 0; i < m.count; i++) {
      const at = m.instanceMatrix.array.slice(i * 16, i * 16 + 16),
        tint = m.instanceColor.array.slice(i * 3, i * 3 + 3)
      if (tint[1] < tint[0] * 1.1 || hypot(at[4], at[5], at[6]) < 0.05) continue
      const k = cell(at[12], at[14])
      if (!grid.has(k)) grid.set(k, [])
      grid.get(k).push(all.length)
      all.push([at, tint])
    }
  const last = { x: 1e9, z: 0, yaw: 0, reach: 0 },
    near_ = []
  // which crowns are close to the camera (and not behind it)
  function look(cam, reach) {
    const e = cam.matrixWorld.elements,
      x = e[12],
      z = e[14],
      yaw = atan2(e[8], e[10])
    reach *= REACH
    if (hypot(x - last.x, z - last.z) < 0.22 && Math.abs(sin((yaw - last.yaw) / 2)) < 0.12 && last.reach === reach) return
    Object.assign(last, { x, z, yaw, reach })
    near_.length = 0
    if (reach > 0) {
      const l = hypot(e[8], e[10]) || 1,
        ux = -e[8] / l,
        uz = -e[10] / l,
        slope = Math.tan((cam.fov * PI) / 360) * cam.aspect * 1.1 + 0.3
      for (let j = -2; j <= 2; j++)
        for (let i = -2; i <= 2; i++) {
          if (Math.abs(x + i * S2) > W / 2 + S2 || Math.abs(z + j * S2) > D / 2 + S2) continue
          const list = grid.get(cell(x + i * S2, z + j * S2))
          if (!list) continue
          for (const k of list) {
            const [at] = all[k],
              dx = at[12] - x,
              dz = at[14] - z,
              d = hypot(dx, dz),
              along = dx * ux + dz * uz
            if (d < reach + 0.25 && along > -0.5 && Math.abs(dx * uz - dz * ux) < along * slope + 0.7) near_.push(d, k)
          }
        }
    }
    let count = near_.length / 2
    if (count > MOST) {
      // too many: the nearest ones
      const order = Array.from({ length: count }, (_, i) => i).sort((p, q) => near_[p * 2] - near_[q * 2])
      const kept = order.slice(0, MOST).map((i) => near_[i * 2 + 1])
      near_.length = 0
      for (const k of kept) near_.push(0, k)
      count = MOST
    }
    for (let i = 0; i < count; i++) {
      const [at, tint] = all[near_[i * 2 + 1]]
      mesh.instanceMatrix.array.set(at, i * 16)
      mesh.instanceColor.array.set(tint, i * 3)
    }
    mesh.count = count
    mesh.visible = count > 0
    if (!count) return
    upload(mesh.instanceMatrix, count * 16)
    upload(mesh.instanceColor, count * 3)
  }
  return { mesh, look, crowns: all.length }
}
