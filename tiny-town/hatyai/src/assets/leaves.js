// ---- trees, hedges and palms, close to you ----
// What stands about by the ten thousand is a few flat faces each, baked into the town (pack.js). Round the camera it gets
// what makes it a plant: sprays of leaves on small cards all over the crown, larger and fewer ones further off; the same
// along the hedges; a trunk with roots and boughs; and palms of real fronds. The lists are written anew when you have
// moved on a bit; with the distance the cards shrink into the plain shape, so that nothing pops up.
const palms = [], // [x, y, z, size, turn], see planting.js
  wind = { value: 0 } // (the time, for what sways)
// one picture for all of them: two sprays of leaves, one of blossoms, and the frond of a palm
function sprays() {
  const N = 256,
    c = document.createElement('canvas')
  c.width = c.height = N * 2
  const ctx = c.getContext('2d', { willReadFrequently: true })
  let s = 5
  const dice = () => (s = (s * 16807) % 2147483647) / 2147483647,
    tone = (v, warm) => `rgb(${clamp(v + warm, 0, 255) | 0},${clamp(v, 0, 255) | 0},${clamp(v - warm * 1.4, 0, 255) | 0})`
  function blade(x, y, a, l, w, v, warm) {
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(a)
    ctx.fillStyle = tone(v, warm)
    ctx.beginPath()
    ctx.moveTo(0, 0)
    ctx.quadraticCurveTo(l * 0.42, -w, l, 0)
    ctx.quadraticCurveTo(l * 0.42, w, 0, 0)
    ctx.fill()
    // the half that lies in its own shade, and the rib
    ctx.fillStyle = tone(v - 26, warm)
    ctx.beginPath()
    ctx.moveTo(0, 0)
    ctx.quadraticCurveTo(l * 0.42, w, l, 0)
    ctx.fill()
    ctx.restore()
  }
  for (let q = 0; q < 2; q++) {
    ctx.save()
    ctx.beginPath()
    ctx.rect((q % 2) * N, (q >> 1) * N, N, N)
    ctx.clip()
    ctx.translate((q % 2) * N + N / 2, (q >> 1) * N + N / 2)
    // twigs from the middle outwards, leaves to both sides of each; the outer and lighter ones last
    for (let ring = 0; ring < 2; ring++)
      for (let i = 0; i < 11; i++) {
        const t = ((i + dice() * 0.7) / 11) * 2 * PI + ring,
          l = N * (0.3 + dice() * 0.14) * (ring ? 0.94 : 1.06),
          bend = (dice() - 0.5) * 0.9,
          n = 9
        for (let k = ring ? 1 : 0; k <= n; k++) {
          const f = k / n,
            a = t + bend * f,
            x = cos(a) * l * f,
            y = sin(a) * l * f,
            v = 150 + ring * 34 + dice() * 52,
            warm = (dice() - 0.35) * 26,
            size = N * 0.075 * (1.12 - 0.45 * f) * (0.8 + dice() * 0.4)
          if (k === n) blade(x, y, a, size, size * 0.36, v, warm)
          else both((d) => blade(x, y, a + d * (0.75 + dice() * 0.5), size, size * 0.4, v + d * 8, warm))
        }
      }
    ctx.restore()
  }
  // blossoms: five petals each, and a yellow eye
  ctx.save()
  ctx.translate(N / 2, N * 1.5)
  for (let i = 0; i < 46; i++) {
    const r = N * 0.066 * Math.sqrt(46 - i),
      t = i * 2.39996,
      l = N * (0.05 + 0.02 * dice()),
      v = 178 + dice() * 72
    for (let k = 0; k < 5; k++) blade(r * cos(t), r * sin(t), t + (k / 5) * 2 * PI, l, l * 0.62, v, 0)
    ctx.fillStyle = '#ffe9a0'
    ctx.beginPath()
    ctx.arc(r * cos(t), r * sin(t), l * 0.16, 0, 7)
    ctx.fill()
  }
  ctx.restore()
  // the frond: leaflets to both sides of the stalk, close by close, leaning towards the tip
  ctx.save()
  ctx.beginPath()
  ctx.rect(N, N, N, N)
  ctx.clip()
  ctx.translate(N, N)
  for (let i = 0; i < 54; i++) {
    const f = i / 54,
      l = N * 0.5 * clamp(sin(PI * (0.1 + 0.86 * f)) * 1.16, 0.12, 1),
      x = f * N * 0.93 + 2
    both((d) => blade(x, N / 2, d * (1.12 - 0.62 * f + (dice() - 0.5) * 0.12), l * 1.06, 2.9, 168 + dice() * 60, (dice() - 0.2) * 22))
  }
  ctx.fillStyle = tone(214, 24)
  ctx.fillRect(0, N / 2 - 2.2, N * 0.97, 4.4)
  ctx.restore()
  const img = ctx.getImageData(0, 0, N * 2, N * 2),
    { data } = img
  // (what lies between the leaves has their colour too: else the smaller copies of the picture get dark rims)
  for (let i = 0; i < data.length; i += 4) if (data[i + 3] < 8) (data[i] = 184), (data[i + 1] = 182), (data[i + 2] = 170)
  const tex = new T.DataTexture(new Uint8Array(data.buffer), N * 2, N * 2)
  tex.colorSpace = T.SRGBColorSpace
  tex.magFilter = T.LinearFilter
  tex.minFilter = T.LinearMipmapLinearFilter
  tex.anisotropy = 4
  tex.generateMipmaps = true
  tex.needsUpdate = true
  return tex
}
// sources: what packCity() is about to bake (crowns, hedges, trunks); see there
function greenery({ crowns, hedges, trunks, flowers }) {
  const tex = sprays(),
    v3 = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z),
    // the leaves cover what they cover from afar, too: smaller copies of a picture lose their fine parts
    LEAFY = `
      vec4 leafy = texture2D(map, vMapUv);
      vec2 dots = vMapUv * 512.0;
      float lod = max(0.0, 0.5 * log2(max(dot(dFdx(dots), dFdx(dots)), dot(dFdy(dots), dFdy(dots)))));
      float cover = leafy.a * (1.0 + 0.3 * lod);`
  // ---- cards: `at` their middle in the unit crown, `aSide` to their corner, `size` in units (0: that part of the crown)
  function cards(places, size, most, { span, share, bloom = false }) {
    const pos = [],
      nor = [],
      side = [],
      uv = [],
      idx = [],
      u = v3(),
      w = v3()
    places.forEach(({ at, n, lean }, i) => {
      const f = v3(...lean).multiplyScalar(0.62).add(n).normalize()
      u.set(cos(i * 1.7), 0.3, sin(i * 1.7)).cross(f).normalize()
      w.copy(u).cross(f)
      const q = bloom ? 2 : i % 2,
        big = 0.86 + 0.28 * ((i * 7) % 5) / 4
      for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        pos.push(at.x, at.y, at.z)
        side.push((u.x * a + w.x * b) * 0.5 * big, (u.y * a + w.y * b) * 0.5 * big, (u.z * a + w.z * b) * 0.5 * big)
        nor.push(n.x * 0.8 + f.x * 0.2, n.y * 0.8 + f.y * 0.2, n.z * 0.8 + f.z * 0.2)
        uv.push(((q % 2) + (a + 1) / 2) / 2, ((q >> 1) + (b + 1) / 2) / 2)
      }
      idx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3)
    })
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
    geo.setAttribute('normal', new T.Float32BufferAttribute(nor, 3))
    geo.setAttribute('aSide', new T.Float32BufferAttribute(side, 3))
    geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
    geo.setIndex(idx)
    const spread = (sh) => {
      sh.uniforms.uWind = wind
      sh.uniforms.uSpan = { value: new T.Vector4(...span) }
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uWind; uniform vec4 uSpan; attribute vec3 aSide;').replace(
        '#include <begin_vertex>',
        `vec3 transformed = position;
        {
          vec4 crown = modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
          vec3 s = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
          float off = distance(crown.xyz, cameraPosition), k = smoothstep(uSpan.x, uSpan.y, off) * (1.0 - smoothstep(uSpan.z, uSpan.w, off));
          float ph = dot(crown.xz, vec2(3.1, 2.3)) + position.y * 4.0 + position.x * 3.0;
          transformed += aSide * k * ${size ? size.toFixed(4) : `${share.toFixed(2)} * (s.x + s.y + s.z) / 3.0`} / s;
          transformed += vec3(sin(uWind * 1.7 + ph), 0.4 * sin(uWind * 2.3 + ph * 1.7), cos(uWind * 1.3 + ph)) * 0.0045 / s;
          transformed *= step(0.02, k);
        }`,
      )
    }
    const mat = new T.MeshLambertMaterial({ map: tex, side: T.DoubleSide, alphaToCoverage: true })
    mat.onBeforeCompile = (sh) => {
      spread(sh)
      // (darker underneath and inside, where the leaves shade each other)
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nvarying float vDeep; varying float vOwn;')
        .replace('#include <project_vertex>', '#include <project_vertex>\nvDeep = 0.62 + 0.62 * position.y;\nvOwn = fract(dot(position, vec3(37.1, 17.7, 29.3)));')
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying float vDeep; varying float vOwn;')
        .replace('#include <map_fragment>', `${LEAFY}
          if (cover < 0.3) discard;
          diffuseColor.rgb *= leafy.rgb * (1.0 + 0.35 * (vOwn - 0.5)) * ${bloom ? '1.15' : '1.55'};
          diffuseColor.r *= 0.9 + 0.35 * fract(vOwn * 7.0);`)
        .replace('#include <color_fragment>', `#include <color_fragment>
          thin = 0.62;
          cave = clamp(vDeep, 0.3, 1.0);
          veil = 0.7 + 0.3 * smoothstep(0.35, 0.8, vDeep);
          gloss = 0.45;
          sheen = 0.035;`)
        // (seen from below or behind, a leaf is as light as from the front)
        .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal *= faceDirection;')
        .replace('#include <opaque_fragment>', '#include <opaque_fragment>\ngl_FragColor.a = clamp((cover - 0.5) / max(fwidth(cover), 0.02) + 0.5, 0.0, 1.0);')
    }
    mat.customProgramCacheKey = () => 'leaves' + size + span + bloom
    // (their shadow: leaves, too)
    const dark = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, map: tex, alphaTest: 0.45, side: T.DoubleSide })
    dark.onBeforeCompile = spread
    dark.customProgramCacheKey = () => 'leaves-dark' + size + span
    return many(geo, mat, most, dark)
  }
  function many(geo, mat, most, dark) {
    const mesh = new T.InstancedMesh(geo, mat, most)
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    mesh.instanceColor = new T.InstancedBufferAttribute(new Float32Array(most * 3).fill(1), 3).setUsage(T.DynamicDrawUsage)
    mesh.frustumCulled = false
    mesh.receiveShadow = true
    if (dark) mesh.customDepthMaterial = dark
    mesh.count = 0
    mesh.visible = false
    return mesh
  }
  // spread evenly over a ball the size of the crown, each turned its own way; or over the top and the sides of a hedge
  const ball = (n, r) =>
      Array.from({ length: n }, (_, i) => {
        const y = 1 - ((i + 0.5) / n) * 1.86,
          t = i * 2.39996,
          q = Math.sqrt(max(0, 1 - y * y)),
          d = v3(q * cos(t), y, q * sin(t))
        return { at: d.clone().multiplyScalar(r * (0.94 + 0.12 * ((i * 5) % 4) / 3)), n: d, lean: [sin(i * 5.1), cos(i * 3.7), sin(i * 7.3 + 1)] }
      }),
    box = () => {
      const list = []
      for (let i = 0; i < 9; i++)
        for (let j = 0; j < 4; j++) {
          const x = (i + 0.5 + 0.3 * sin(i * 3.1 + j)) / 9 - 0.5,
            top = j < 2,
            d = j % 2 ? 1 : -1
          list.push({ at: top ? v3(x, 0.42, d * 0.23) : v3(x, 0.05 + 0.16 * sin(i * 2.3), d * 0.47), n: (top ? v3(0, 1, d * 0.35) : v3(0, 0.35, d)).normalize(), lean: [sin(i * 5.1 + j), 0.4 * cos(i * 3.7), sin(i * 7.3 + j)] })
        }
      return list
    }
  // ---- a trunk with roots and boughs, as a part of the box it stands in (one wide, one high)
  const stem = () => {
    const pos = [],
      uv = [],
      idx = [],
      limb = (path, n, v0) => {
        const o = pos.length / 3
        path.forEach(([x, y, z, r, flare = 0], i) => {
          for (let k = 0; k <= n; k++) {
            const t = (k / n) * 2 * PI,
              R = r * (1 + flare * max(0, cos(t * 4 + 1)))
            pos.push(x + R * cos(t), y, z + R * sin(t))
            uv.push(k / n, v0 + i)
          }
        })
        for (let i = 0; i < path.length - 1; i++)
          for (let k = 0; k < n; k++) {
            const a = o + i * (n + 1) + k,
              b = a + n + 1
            idx.push(a, b, a + 1, a + 1, b, b + 1)
          }
      }
    limb([[0, -0.52, 0, 0.62, 0.5], [0, -0.46, 0, 0.45, 0.32], [0.02, -0.36, 0.01, 0.38, 0.1], [0.05, -0.1, 0.03, 0.34], [0.02, 0.12, 0.05, 0.31], [0, 0.34, 0, 0.25], [0, 0.5, 0, 0.16]], 12, 0)
    for (let i = 0; i < 5; i++) {
      const t = i * 2.4 + 0.5,
        y = 0.1 + i * 0.05,
        r = 2.2 + (i % 3) * 0.6
      limb([[0, y, 0, 0.16], [cos(t) * r * 0.4, y + 0.12, sin(t) * r * 0.4, 0.12], [cos(t) * r, y + 0.32, sin(t) * r, 0.05]], 6, i * 3)
    }
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
    geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
    geo.setIndex(idx)
    // (the box is five to twenty times as high as it is wide: what looks outwards looks outwards)
    const p = geo.attributes.position,
      nor = new Float32Array(p.count * 3)
    geo.computeVertexNormals()
    const N = geo.attributes.normal
    for (let i = 0; i < p.count; i++) {
      const l = hypot(N.getX(i), N.getZ(i)) || 1
      nor.set([N.getX(i) / l, 0, N.getZ(i) / l], i * 3)
    }
    geo.setAttribute('normal', new T.BufferAttribute(nor, 3))
    return geo
  }
  const woody = new T.MeshLambertMaterial()
  woody.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vBark;').replace('#include <project_vertex>', '#include <project_vertex>\nvBark = vec2(uv.x * 0.06, (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).y);')
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vBark;').replace('#include <color_fragment>', `#include <color_fragment>
      {
        vec4 s = texture(uStuff, vec3(vBark * vec2(33.333, 25.0), ${STUFF.bark}.0));
        diffuseColor.rgb = mix(vec3(0.21, 0.165, 0.12), diffuseColor.rgb, 0.35) * (0.35 + 1.3 * s.z);
        bump = vec3(s.y - 0.5, 0.0, s.x - 0.5) * 0.7;
        cave = 0.45 + 0.55 * s.w;
        gloss = 0.15;
      }`)
  }
  woody.customProgramCacheKey = () => 'woody'
  // ---- palms: a ringed trunk, and fronds that rise, arch over and hang; `few`: from further off
  const palm = (few) => {
    const pos = [],
      nor = [],
      uv = [],
      col = [],
      idx = [],
      put = (p, n, u, v, c) => {
        pos.push(...p)
        nor.push(n.x, n.y, n.z)
        uv.push(u, v)
        col.push(...c)
        return pos.length / 3 - 1
      },
      sides = few ? 5 : 9,
      rings = few ? [[0, 0.17], [0.5, 0.125], [4.7, 0.09]] : [[-0.1, 0.24], [0.16, 0.19], [0.6, 0.135], [1.6, 0.12], [2.9, 0.115], [4.2, 0.1], [4.75, 0.125], [5.2, 0.06]],
      lean = (y) => 0.05 * sin(y * 0.6)
    rings.forEach(([y, r], i) => {
      for (let k = 0; k <= sides; k++) {
        const t = (k / sides) * 2 * PI,
          green = clamp((y - 4.4) / 0.3, 0, 1)
        put([lean(y) + r * cos(t), y, r * sin(t)], v3(cos(t), 0, sin(t)), -1 - k / sides, y, [mix(0.27, 0.2, green), mix(0.24, 0.27, green), mix(0.19, 0.09, green)])
      }
      if (i) for (let k = 0; k < sides; k++) {
        const b = i * (sides + 1) + k,
          a = b - sides - 1
        idx.push(a, b, a + 1, a + 1, b, b + 1)
      }
    })
    const N = few ? 9 : 17,
      M = few ? 3 : 6
    for (let i = 0; i < N; i++) {
      const t = i * 2.39996,
        age = i / (N - 1), // the youngest stand upright in the middle, the oldest hang
        L = 2.5 + 0.35 * sin(i * 3.3),
        rise = mix(1.25, 0.1, age),
        fall = mix(0.9, 2.3, age),
        wide = few ? 0.5 : 0.44,
        droop = mix(0.35, 0.75, age),
        at = (f, side) => {
          const r = L * (f - 0.18 * f * f * (1 - age * 0.4)) * mix(0.72, 1, age),
            y = 5.0 + rise * f * 1.5 - fall * f * f,
            w = side * wide,
            twist = 0.25 * sin(i * 5.1) * f
          return v3(lean(5) + r * cos(t) + (w * cos(droop)) * sin(t), y - Math.abs(w) * sin(droop) + w * twist, r * sin(t) - (w * cos(droop)) * cos(t))
        },
        tint = 0.85 + 0.3 * ((i * 7) % 5) / 4,
        c = age > 0.93 ? [0.34, 0.27, 0.12] : [0.13 * tint, 0.27 * tint, 0.07 * tint]
      for (const side of [-1, 1]) {
        const o = pos.length / 3
        for (let k = 0; k <= M; k++) {
          const f = k / M,
            a = at(f, 0),
            b = at(f, side),
            q = at(f + 0.04, 0).sub(at(f - 0.04, 0)),
            n = q.cross(b.clone().sub(a)).normalize()
          if (n.y < 0) n.multiplyScalar(-1)
          n.y += 0.5
          n.normalize()
          put(a.toArray(), n, 0.5 + f * 0.5, 0.75, c)
          put(b.toArray(), n, 0.5 + f * 0.5, 0.75 + side * 0.247, c)
          if (k) idx.push(o + k * 2 - 2, o + k * 2, o + k * 2 - 1, o + k * 2 - 1, o + k * 2, o + k * 2 + 1)
        }
      }
    }
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
    geo.setAttribute('normal', new T.Float32BufferAttribute(nor, 3))
    geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
    geo.setAttribute('color', new T.Float32BufferAttribute(col, 3))
    geo.setIndex(idx)
    return geo
  }
  const sway = (sh) => {
      sh.uniforms.uWind = wind
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uWind;').replace('#include <begin_vertex>', `vec3 transformed = position;
        if (uv.x > 0.0) {
          float ph = instanceMatrix[3].x * 3.1 + instanceMatrix[3].z * 2.3 + atan(position.z, position.x) * 3.0, far = (uv.x - 0.5) * 2.0;
          transformed.y += far * far * 0.16 * sin(uWind * 1.6 + ph);
          transformed.xz += far * 0.07 * vec2(sin(uWind * 1.1 + ph), cos(uWind * 1.3 + ph));
        }`)
    },
    frondy = new T.MeshLambertMaterial({ map: tex, side: T.DoubleSide, alphaToCoverage: true, vertexColors: true })
  frondy.onBeforeCompile = (sh) => {
    sway(sh)
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vStem;').replace('#include <project_vertex>', '#include <project_vertex>\nvStem = uv;')
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vStem;')
      .replace('#include <map_fragment>', `${LEAFY}
        bool trunk = vStem.x < 0.0;
        if (trunk) cover = 1.0;
        if (cover < 0.3) discard;
        float ring = abs(fract(vStem.y * 7.0 + 0.3 * sin(vStem.x * 18.8)) - 0.5) * 2.0;
        diffuseColor.rgb *= trunk ? vec3(0.62 + 0.5 * smoothstep(0.1, 0.5, ring)) : leafy.rgb * 1.6;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        thin = trunk ? 0.0 : 0.6;
        gloss = trunk ? 0.1 : 0.55;
        sheen = 0.035;
        cave = trunk ? 0.8 : 0.9;`)
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nif (vStem.x > 0.0 && dot(normal * mat3(viewMatrix), vec3(0.0, 1.0, 0.0)) < 0.0) normal = -normal;')
      .replace('#include <opaque_fragment>', '#include <opaque_fragment>\ngl_FragColor.a = trunk ? 1.0 : clamp((cover - 0.5) / max(fwidth(cover), 0.02) + 0.5, 0.0, 1.0);')
  }
  frondy.customProgramCacheKey = () => 'frondy'
  const frondDark = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, map: tex, side: T.DoubleSide })
  frondDark.onBeforeCompile = (sh) => {
    sway(sh)
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vStem;').replace('#include <project_vertex>', '#include <project_vertex>\nvStem = uv;')
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vStem;').replace('#include <map_fragment>', 'if (vStem.x > 0.0 && texture2D(map, vMapUv).a < 0.4) discard;')
  }
  frondDark.customProgramCacheKey = () => 'frondy-dark'
  // ---- all of them, by cells of 2 units
  const S2 = 2,
    cols = Math.ceil(W / S2),
    rows = Math.ceil(D / S2),
    cell = (x, z) => clamp(Math.floor((z + D / 2) / S2), 0, rows - 1) * cols + clamp(Math.floor((x + W / 2) / S2), 0, cols - 1)
  function register(sources, good) {
    const at = [],
      tint = []
    for (const m of sources)
      for (let i = 0; i < m.count; i++) {
        const a = m.instanceMatrix.array,
          c = m.instanceColor.array,
          o = i * 16
        if (!good(a, o, c, i * 3)) continue
        for (let k = 0; k < 16; k++) at.push(a[o + k])
        tint.push(c[i * 3], c[i * 3 + 1], c[i * 3 + 2])
      }
    const n = at.length / 16,
      start = new Uint32Array(cols * rows + 1),
      list = new Uint32Array(n)
    for (let i = 0; i < n; i++) start[cell(at[i * 16 + 12], at[i * 16 + 14]) + 1]++
    for (let k = 0; k < cols * rows; k++) start[k + 1] += start[k]
    const next = start.slice()
    for (let i = 0; i < n; i++) list[next[cell(at[i * 16 + 12], at[i * 16 + 14])]++] = i
    return { at: Float32Array.from(at), tint: Float32Array.from(tint), start, list, n }
  }
  const green = (c, i) => c[i + 1] >= c[i] * 1.1,
    tops = register(crowns, (a, o, c, i) => green(c, i) && hypot(a[o + 4], a[o + 5], a[o + 6]) > 0.05),
    // (a low bush counts as a hedge)
    rows_ = register([...hedges, ...crowns], (a, o, c, i) => green(c, i) && hypot(a[o + 4], a[o + 5], a[o + 6]) <= 0.05 && hypot(a[o], a[o + 1], a[o + 2]) > 0.045),
    buds = register(flowers, () => true),
    stems = register(trunks, () => true),
    P = new T.Matrix4(),
    palmAt = new Float32Array(palms.length * 16)
  palms.forEach(([x, y, z, size, turn], i) => {
    P.makeRotationY(turn)
    P.scale(v3(size, size, size))
    P.setPosition(x, y, z)
    P.toArray(palmAt, i * 16)
  })
  const woods = { at: palmAt, tint: new Float32Array(palms.length * 3).fill(1), n: palms.length }
  Object.assign(woods, register([{ count: palms.length, instanceMatrix: { array: palmAt }, instanceColor: { array: woods.tint } }], () => true))
  // from: so near nothing is needed of it; reach: so far it goes (all of it with `fine` 1)
  const kinds_ = [
      { mesh: cards(ball(64, 0.455), 0, 150, { span: [-2, -1, 1.9, 2.5], share: 0.4 }), all: tops, reach: 2.6, step: 0.2 },
      { mesh: cards(ball(24, 0.45), 0, 800, { span: [1.5, 2.2, 8.4, 9.6], share: 0.56 }), all: tops, from: 1.4, reach: 9.7, step: 0.35 },
      { mesh: cards(ball(7, 0.36), 0, 1500, { span: [8.4, 9.6, 24, 27], share: 1.02 }), all: tops, from: 8.3, reach: 27, step: 0.9 },
      { mesh: cards(ball(6, 0.4), 0.017, 110, { span: [-2, -1, 2.6, 3.4], bloom: true }), all: buds, reach: 3.5, step: 0.25 },
      { mesh: cards(box(), 0.024, 130, { span: [-2, -1, 2.3, 3] }), all: rows_, reach: 3.1, step: 0.2 },
      { mesh: many(stem(), woody, 110), all: stems, reach: 3.2, step: 0.2 },
      { mesh: many(palm(false), frondy, 90, frondDark), all: woods, reach: 7, step: 0.3 },
      { mesh: many(palm(true), frondy, 420), all: woods, from: 7, reach: 46, step: 0.6 },
    ],
    found = []
  kinds_.forEach((k, i) => {
    Object.assign(k, { x: 1e9, z: 0, yaw: 0, far: -1 })
    k.mesh.name = 'greens'
    k.mesh.castShadow = k.reach < 8 && k.mesh.geometry !== kinds_[3].mesh.geometry
  })
  // which of them are close to the camera (and not behind it; what stands beside you throws its shadow before you, too)
  function choose(k, x, z, ux, uz, slope, reach) {
    const { all, mesh } = k,
      R = Math.ceil(reach / S2),
      { at, start, list } = all,
      from = k.from || 0,
      most = mesh.instanceMatrix.count,
      ci = Math.floor((x + W / 2) / S2),
      cj = Math.floor((z + D / 2) / S2)
    found.length = 0
    for (let j = max(0, cj - R); j <= min(rows - 1, cj + R); j++)
      for (let i = max(0, ci - R); i <= min(cols - 1, ci + R); i++) {
        const c = j * cols + i
        for (let q = start[c]; q < start[c + 1]; q++) {
          const o = list[q] * 16,
            dx = at[o + 12] - x,
            dz = at[o + 14] - z,
            d = hypot(dx, dz),
            along = dx * ux + dz * uz
          if (d < reach && d >= from && (d < 1.2 || (along > -0.6 && Math.abs(dx * uz - dz * ux) < along * slope + 0.8))) found.push(d, list[q])
        }
      }
    let n = found.length / 2
    if (n > most) {
      const order = Array.from({ length: n }, (_, i) => i).sort((p, q) => found[p * 2] - found[q * 2]),
        kept = order.slice(0, most).map((i) => found[i * 2 + 1])
      kept.forEach((i, q) => (found[q * 2 + 1] = i))
      n = most
    }
    const M = mesh.instanceMatrix.array,
      C = mesh.instanceColor.array
    for (let i = 0; i < n; i++) {
      const q = found[i * 2 + 1]
      for (let e = 0, o = q * 16, p = i * 16; e < 16; e++) M[p + e] = at[o + e]
      C[i * 3] = all.tint[q * 3]
      C[i * 3 + 1] = all.tint[q * 3 + 1]
      C[i * 3 + 2] = all.tint[q * 3 + 2]
    }
    mesh.count = n
    mesh.visible = n > 0
    if (!n) return
    upload(mesh.instanceMatrix, n * 16)
    upload(mesh.instanceColor, n * 3)
  }
  function look(cam, fine) {
    const e = cam.matrixWorld.elements,
      x = e[12],
      z = e[14],
      yaw = atan2(e[8], e[10]),
      l = hypot(e[8], e[10]) || 1,
      slope = Math.tan((cam.fov * PI) / 360) * cam.aspect * 1.1 + 0.4
    let work = 0
    for (const k of kinds_) {
      const reach = k.reach * (k.from === 7 ? 1 : fine)
      if (hypot(x - k.x, z - k.z) < k.step && Math.abs(sin((yaw - k.yaw) / 2)) < 0.12 && k.far === reach) continue
      // (one of the long lists in a picture, unless you are somewhere else all of a sudden)
      if (k.reach > 5 && work++ && hypot(x - k.x, z - k.z) < 1.2 && Math.abs(sin((yaw - k.yaw) / 2)) < 0.24) continue
      Object.assign(k, { x, z, yaw, far: reach })
      choose(k, x, z, -e[8] / l, -e[10] / l, slope, reach)
    }
  }
  return { meshes: kinds_.map((k) => k.mesh), look, crowns: tops.n, palms: palms.length }
}
