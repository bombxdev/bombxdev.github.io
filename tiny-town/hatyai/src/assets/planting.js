// ---- what grows along the streets, as the driver sees it ----
// what is marked `leafy` gets the look of foliage in the packed city (see `foliage`)
const blooms = new T.DodecahedronGeometry(0.5)
leaf.userData.leafy = hedge.userData.leafy = true
// how the baked crowns, hedges and trunks look: leaves over leaves; dark close by, where the sprays of leaves.js cover them
const greenInk = { value: null }, // the greens there are
  GROWN = `
  bool crowny = vColor.a > 0.99 && vColor.a < 0.998;
  #ifdef STREET
  {
    bool woody = vColor.a > 0.986 && vColor.a < 0.99, round_ = vColor.a > 0.983 && vColor.a < 0.986, steely = vColor.a > 0.9795 && vColor.a < 0.982;
    vec3 flat_ = cross(dFdx(vViewPosition), dFdy(vViewPosition)) * mat3(viewMatrix), side = abs(flat_);
    vec2 fq = side.y > max(side.x, side.z) ? vDtl.xz : side.x > side.z ? vDtl.zy : vDtl.xy;
    vec4 g0 = texture(uStuff, vec3(fq * 25.0, woody ? ${STUFF.bark}.0 : crowny ? ${STUFF.leaves}.0 : ${STUFF.concrete}.0)), g1 = texture(uStuff, vec3(ASKEW * fq * 6.0, crowny ? ${STUFF.leaves}.0 : ${STUFF.concrete}.0));
    vec2 tilt = g0.xy - 0.5;
    if (crowny) {
      float off = length(vViewPosition), hedge_ = step(vColor.a, 0.9945);
      diffuseColor.rgb *= (0.35 + 1.25 * g0.z) * (0.45 + 1.05 * g1.z);
      cave = mix(0.4, mix(0.8, 1.0, hedge_), mix(smoothstep(6.0, 10.0, off), smoothstep(1.8, 3.0, off), hedge_)) * (0.72 + 0.28 * vCrown.y);
      veil = mix(0.45, 1.0, mix(smoothstep(6.0, 10.0, off), smoothstep(1.8, 3.0, off), hedge_));
      tilt = tilt * 0.9 + (g1.xy - 0.5) * 1.1;
      thin = 0.3;
      gloss = 0.3;
    } else if (woody) {
      diffuseColor.rgb = mix(vec3(0.21, 0.165, 0.12), diffuseColor.rgb, 0.35) * (0.35 + 1.3 * g0.z);
      cave = 0.45 + 0.55 * g0.w;
      tilt *= 0.0;
    } else if (steely) {
      // metal: little light goes into it, and what it throws back has its own colour. Steel is brighter than gold leaf, and
      // both were hammered by hand
      float leaf_ = smoothstep(0.12, 0.35, diffuseColor.r - diffuseColor.b), worn = g0.z * (0.5 + g1.z);
      tinge = diffuseColor.rgb;
      gloss = mix(0.9, 0.74, leaf_);
      sheen = mix(0.7, 0.55, leaf_) * (0.55 + 0.6 * worn);
      diffuseColor.rgb *= mix(0.2, 0.62, leaf_) * (0.7 + 0.5 * worn);
      tilt = (tilt + (g1.xy - 0.5) * 0.6) * 0.1;
    } else if (round_) {
      // (fruit, masts and legs of steel or bamboo)
      diffuseColor.rgb *= 0.87 + 0.25 * g0.z;
      gloss = 0.5;
      tilt *= 0.0;
    } else {
      // painted walls, concrete, boards: not quite even, and a little rough from close by
      diffuseColor.rgb *= 0.72 + 0.34 * g0.z + 0.2 * g1.z;
      cave = 0.86 + 0.14 * g0.w;
      tilt *= 0.55;
    }
    bump = side.y > max(side.x, side.z) ? vec3(tilt.x, 0.0, tilt.y) : side.x > side.z ? vec3(0.0, tilt.y, tilt.x) : vec3(tilt.x, tilt.y, 0.0);
  }
  #endif`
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
  const // how far a spot is from the asphalt of the nearest street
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
  palms.length = 0 // (the town may be packed once more, see drive.js)
  for (const [x, z, size] of palmSpots) {
    palms.push([x, hillAt(x, z), z, 0.0245 * size, (x * 7.3 + z * 3.1) % 6])
    stakes.push({ x, z, r: 0.0036 * size, y: hillAt(x, z) })
  }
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
        if ((ri + Math.floor(n / 6)) % 3) palms.push([x, roadY(x, z), z, 0.0245 * size, dice1 * 6])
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
