// ---- bounced light ----
// What the sun does not reach is lit by the sky, by the sunny road and by the sunny wall across the street. How much of
// each arrives depends on what stands around: a narrow soi between tall houses is dim, the yard of a temple is not. So the
// graphics card works it out for the town around you, at four heights, about every three metres: from each spot it looks
// in twelve directions how high the houses rise there, and whether road and walls lie in the sun. The answers are kept in
// a small three-dimensional picture (uField) that every material reads. Like the wide map of the shadows (shades.js) it is
// made anew, a little in each picture, when you have come some way.
// In it: how open the sky is, how much of the ground close by is sunny, how much light the walls throw back. At dusk the
// last three are the light of the lamps instead: red, green and blue. Every street lamp and every row of shops is laid into
// it, as far as it shines and as the houses let it.
const bounce = (() => {
  const HALF = 9, // so far it reaches to either side
    LAYERS = 4, // (at 0.02, 0.12, 0.32 and 0.72 above the ground)
    high = (k) => 0.1 * (2 ** k - 1) + 0.02,
    eye = new T.Camera(),
    plate = new T.BufferGeometry(),
    sheet = new T.Mesh(plate)
  plate.setAttribute('position', new T.BufferAttribute(new Float32Array(9), 3))
  let n = 0,
    pair = [], // the picture in use, and the next one
    done = 0
  // the houses from above: how high they are
  // (red: with trees and all; green: only the houses)
  const tops = new T.WebGLRenderTarget(512, 512, { format: T.RGFormat, minFilter: T.NearestFilter, magFilter: T.NearestFilter, generateMipmaps: false, depthBuffer: false }),
    REACH = 12, // (that picture reaches further, so that the edge of the other one still sees something)
    at = new T.Vector4(0, 0, 1 / REACH, 0),
    above = new T.ShaderMaterial({
      uniforms: { uAt: { value: at }, uHouse: { value: 1 } },
      vertexShader: 'uniform vec4 uAt; varying float vTop; void main() { vTop = position.y; gl_Position = vec4((position.xz - uAt.xy) * uAt.z, 0.9 - position.y * 0.1, 1.0); }',
      fragmentShader: 'uniform float uHouse; varying float vTop; void main() { float h = sqrt(clamp(vTop / 3.2, 0.0, 1.0)); gl_FragColor = vec4(h, h * uHouse, 0.0, 1.0); }',
      side: T.DoubleSide,
      depthTest: false,
      depthWrite: false,
      // (the highest wins)
      blending: T.CustomBlending,
      blendEquation: T.MaxEquation,
      blendSrc: T.OneFactor,
      blendDst: T.OneFactor,
    }),
    COVER = 'void main() { gl_Position = vec4(vec2((gl_VertexID << 1) & 2, gl_VertexID & 2) * 2.0 - 1.0, 0.0, 1.0); }',
    around = new T.ShaderMaterial({
      uniforms: {
        uTops: { value: tops.texture },
        uAt: { value: at },
        uHigh: { value: 0 },
        uDot: { value: new T.Vector3() }, // the corner of the picture in the town, and the size of a dot
        uMap: { value: null }, // the wide map of the shadows
        uMapAt: { value: new T.Vector3() },
        uMapBy: { value: new T.Vector3() },
        uSunU: optic.uSunU,
        uSunV: optic.uSunV,
        uSunWay: optic.uSunWay,
        uDusk: { value: 0 },
      },
      vertexShader: COVER,
      fragmentShader: `precision highp float;
        uniform sampler2D uTops; uniform highp sampler2DShadow uMap;
        uniform vec4 uAt; uniform vec3 uDot, uMapAt, uMapBy, uSunU, uSunV, uSunWay; uniform float uHigh, uDusk;
        float top(vec2 p) { float r = texture2D(uTops, (p - uAt.xy) * uAt.z * 0.5 + 0.5).r; return r * r * 3.2; }
        float sunny(vec3 p) {
          vec3 a = vec3(dot(p, uSunU), dot(p, uSunV), dot(p, uSunWay)) - uMapAt;
          return textureLod(uMap, vec3(a.xy * uMapBy.xy * 0.5 + 0.5, 0.5 - (a.z + 0.02) / 64.0), 0.0);
        }
        void main() {
          vec2 p = uDot.xy + gl_FragCoord.xy * uDot.z, sunSide = normalize(uSunWay.xz);
          float open = 0.0, walls = 0.0, ground = 0.0, spots = 0.001, own = top(p);
          for (int i = 0; i < 12; i++) {
            float a = (float(i) + 0.5) * 0.5235988, d = 0.05, steep = 0.0, hit = 0.0, high = 0.0;
            vec2 way = vec2(cos(a), sin(a));
            // (in a house: as seen from outside its wall; a way that does not lead out of it is shut)
            bool inside = own > uHigh;
            for (int j = 0; j < 10; j++) {
              float h = top(p + way * d);
              if (inside && h <= uHigh) inside = false;
              else if (!inside && h - uHigh > steep * d) {
                if (hit == 0.0 && h > 0.05) hit = d, high = h;
                steep = (h - uHigh) / d;
              }
              d *= 1.5;
            }
            if (inside) continue;
            float up = steep * steep / (1.0 + steep * steep); // (the square of the sine)
            open += 1.0 - up;
            if (uDusk > 0.5) continue;
            // the wall it meets first: does the sun shine on it?
            float facing = -dot(way, sunSide);
            if (hit > 0.0 && facing > 0.0) {
              vec2 q = p + way * max(hit / 1.5, 0.03);
              walls += facing * sqrt(up) * 0.5 * (sunny(vec3(q.x, min(high * 0.35, 0.12), q.y)) + sunny(vec3(q.x, min(high * 0.8, uHigh + 0.3), q.y)));
            }
            // and the ground on the way there
            for (int j = 0; j < 2; j++) {
              vec2 q = p + way * (uHigh + 0.03) * (j == 0 ? 0.8 : 2.4);
              if (top(q) > 0.03) continue;
              ground += sunny(vec3(q.x, 0.004, q.y));
              spots += 1.0;
            }
          }
          gl_FragColor = uDusk > 0.5 ? vec4(open / 12.0, 0.0, 0.0, 0.0) : vec4(open / 12.0, ground / max(spots, 6.0), min(walls / 4.0, 1.0), 1.0);
        }`,
      depthTest: false,
      depthWrite: false,
      blending: T.NoBlending,
    })
  // ---- the lamps of the evening
  // Two dots of a picture hold each of them: from where to where it reaches on the ground (a lamp: one point; the shops of a
  // house: a line, the street on its left); how high it hangs, how far it shines, how high the ground is, and its colour
  // with its strength behind the point
  const ROW = 128, // (lamps in a row of that picture)
    MOST = ROW * 32,
    list = new T.DataTexture(new Float32Array(MOST * 8), ROW * 2, MOST / ROW, T.RGBAFormat, T.FloatType),
    lamps = new T.BufferGeometry(), // (six corners for each, counted)
    light_ = new T.Mesh(lamps),
    shine = new T.ShaderMaterial({
      uniforms: { uLights: { value: list }, uTops: { value: tops.texture }, uAt: { value: at }, uDot: around.uniforms.uDot, uHigh: around.uniforms.uHigh, uWide: { value: 1 } },
      vertexShader: `precision highp float; uniform highp sampler2D uLights; uniform vec3 uDot; uniform float uWide;
        flat varying vec4 vLine, vHow;
        void main() {
          int k = gl_VertexID / 6, c = gl_VertexID % 6;
          vLine = texelFetch(uLights, ivec2(2 * (k % ${ROW}), k / ${ROW}), 0);
          vHow = texelFetch(uLights, ivec2(2 * (k % ${ROW}) + 1, k / ${ROW}), 0);
          vec2 p = mix(min(vLine.xy, vLine.zw) - vHow.y, max(vLine.xy, vLine.zw) + vHow.y, vec2(c == 1 || c == 2 || c == 4, c == 2 || c == 4 || c == 5));
          gl_Position = vec4((p - uDot.xy) / uWide * 2.0 - 1.0, 0.0, 1.0);
        }`,
      fragmentShader: `precision highp float; uniform sampler2D uTops; uniform vec4 uAt; uniform vec3 uDot; uniform float uHigh;
        flat varying vec4 vLine, vHow;
        // a white lamp, a yellow one, a shop with bulbs, one with tubes
        const vec3 HUE[4] = vec3[4](vec3(1.0, 0.9, 0.74), vec3(1.0, 0.66, 0.32), vec3(1.0, 0.8, 0.55), vec3(0.84, 0.95, 1.0));
        float house(vec2 p) { float r = texture2D(uTops, (p - uAt.xy) * uAt.z * 0.5 + 0.5).g; return r * r * 3.2; }
        void main() {
          int kind = int(vHow.w);
          // (up in the hills the heights of the picture's layers mean nothing)
          vec3 p = vec3(uDot.x + gl_FragCoord.x * uDot.z, vHow.z > 0.25 ? vHow.z + 0.02 : max(uHigh, vHow.z + 0.02), uDot.y + gl_FragCoord.y * uDot.z);
          vec2 way = vLine.zw - vLine.xy, to = p.xz - vLine.xy;
          float l = max(dot(way, way), 1e-8), t = clamp(dot(to, way) / l, 0.0, 1.0), e = 0.0;
          vec3 from = vec3(vLine.x + way.x * t, vHow.x, vLine.y + way.y * t);
          float d = distance(from.xz, p.xz), end = 1.0 - smoothstep(vHow.y * 0.6, vHow.y, d);
          if (kind < 2) {
            // it shines downwards, a little to the sides, and what the street throws back reaches higher
            float drop = max(from.y - p.y, 0.02), hang = from.y - vHow.z, q = 1.0 + d * d / (1.9 * drop * drop);
            e = from.y > p.y ? min(hang * hang / (drop * drop), 1.8) / (q * q) : 0.0;
            e += 0.045 * exp(-max(p.y - vHow.z, 0.0) * 5.0);
          } else {
            float side = (way.x * to.y - way.y * to.x) / sqrt(l);
            e = smoothstep(-0.05, 0.02, side) / (1.0 + d * d * 260.0) * exp(-max(p.y - vHow.z - 0.05, 0.0) * 9.0);
          }
          // is there a house in between?
          for (int i = 1; i < 6; i++) {
            vec3 q = mix(p, from, float(i) / 6.5);
            if (house(q.xz) > q.y + 0.03) e *= kind < 2 ? 0.12 : 0.6;
          }
          gl_FragColor = vec4(0.0, HUE[kind] * e * end * fract(vHow.w));
        }`,
      depthTest: false,
      depthWrite: false,
      blending: T.CustomBlending,
      blendEquation: T.AddEquation,
      blendSrc: T.OneFactor,
      blendDst: T.OneFactor,
      blendSrcAlpha: T.OneFactor,
      blendDstAlpha: T.OneFactor,
    })
  let lit = 0
  // all lamps and shops that shine into the picture round (x, z)
  function gather(x, z) {
    const a = list.image.data,
      near = (p, q) => Math.abs(p - x) < HALF + 0.7 && Math.abs(q - z) < HALF + 0.7,
      put = (x0, z0, x1, z1, y, far, ground, hue, how) => {
        if (lit >= MOST) return
        const o = lit++ * 8
        a[o] = x0
        a[o + 1] = z0
        a[o + 2] = x1
        a[o + 3] = z1
        a[o + 4] = y
        a[o + 5] = far
        a[o + 6] = ground
        a[o + 7] = hue + min(how, 0.99)
      }
    lit = 0
    for (const [px, py, pz, ground, ri] of lampHeads) if (near(px, pz)) put(px, pz, px, pz, py, 0.66, ground, dice(ri, 5, 1) < 0.62 ? 0 : 1, 0.62)
    for (const f of shopFronts) {
      if (!near(f.x, f.z)) continue
      // from t to u of its length, with the street on the left
      const shine_ = (t, u, how, hue) => {
        const [p, q] = (f.ux * f.nz - f.uz * f.nx > 0) === t < u ? [t, u] : [u, t]
        put(f.x + f.ux * f.l * p, f.z + f.uz * f.l * p, f.x + f.ux * f.l * q, f.z + f.uz * f.l * q, f.y + 0.06, 0.3, f.y, hue, how)
      }
      // Every shop of the map as much as there are lamps in it: a pharmacy lights up the street, a storeroom does not. From the
      // rest of the row, which is shut, only falls what comes through the windows
      for (const { a, b, shop } of f.shops) {
        const { lamp } = ROOMS[shop.trade.room],
          [t, u] = [a + 0.1, b - 0.1].map((s) => (s - f.ua) / (f.ub - f.ua))
        shine_(t, u, 0.34 + 0.56 * lamp, lamp > 0.78 ? 3 : 2)
      }
      if (!f.shops.length && f.kind < 2) shine_(0.1, 0.9, (f.kind ? 0.1 : 0.16) + 0.14 * dice(f.own, 3, 1), dice(f.own, 3, 2) < 0.7 ? 2 : 3)
    }
    // the bulbs of the stalls, and the lanterns in a row over the street
    for (const q of bazaar.stalls) if (q.open && !q.gone && near(q.x, q.z)) put(q.x + sin(q.h) * 0.03, q.z + cos(q.h) * 0.03, q.x + sin(q.h) * 0.03, q.z + cos(q.h) * 0.03, q.y + 0.058, 0.36, q.y, q.i % 3 ? 0 : 1, 0.7)
    for (const { a, b, high } of bazaar.strings) if (near((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)) put(...a, ...b, hillAt(...a) + high - 0.02, 0.5, hillAt(...a), 1, 0.3)
    list.needsUpdate = true
    lamps.setDrawRange(0, lit * 6)
  }
  function size(m) {
    if (n === m) return false
    for (const { t } of pair) t.dispose()
    n = m
    pair = [0, 1].map(() => {
      const t = new T.WebGL3DRenderTarget(n, n, LAYERS)
      t.depthBuffer = false
      t.texture.minFilter = t.texture.magFilter = T.LinearFilter
      t.texture.wrapS = t.texture.wrapT = t.texture.wrapR = T.ClampToEdgeWrapping
      t.scissorTest = true
      return { t, x: 0, z: 0 }
    })
    return true
  }
  return {
    size,
    tops,
    // from now on round (x, z): the houses from above first. (The cells to draw are those of the wide map of the shadows)
    start(x, z) {
      const dot = (2 * HALF) / n,
        fine = (2 * REACH) / tops.width,
        next = pair[1]
      next.x = Math.round(x / dot) * dot
      next.z = Math.round(z / dot) * dot
      at.x = Math.round(x / fine) * fine
      at.y = Math.round(z / fine) * fine
      done = 0
      renderer.setRenderTarget(tops)
      renderer.state.buffers.color.setClear(0, 0, 0, 0)
      renderer.clear()
      if (dusk) gather(next.x, next.z)
      for (const m of [pack.meshes.houses, pack.meshes.details]) {
        above.uniforms.uHouse.value = m === pack.meshes.houses ? 1 : 0
        above.uniformsNeedUpdate = true
        m.onBeforeShadow()
        renderer.renderBufferDirect(eye, null, m.geometry, above, m, null)
        m.onAfterShadow()
      }
    },
    // a part of it (1: everything that is left). True when it is finished, and in use from then on
    step(part, map, box) {
      const u = around.uniforms,
        [, next] = pair,
        { t } = next,
        lines = Math.ceil((n * LAYERS * part) / 32) * 32
      u.uDot.value.set(next.x - HALF, next.z - HALF, (2 * HALF) / n)
      u.uMap.value = map
      u.uMapAt.value.set(box.u, box.v, box.w)
      u.uMapBy.value.set(1 / box.ru, 1 / box.rv, 0)
      u.uDusk.value = dusk ? 1 : 0
      for (let left = lines; left > 0 && done < n * LAYERS; ) {
        const layer = Math.floor(done / n),
          y = done - layer * n,
          h = min(left, n - y)
        t.scissor.set(0, y, n, h)
        u.uHigh.value = high(layer)
        renderer.setRenderTarget(t, layer)
        renderer.renderBufferDirect(eye, null, plate, around, sheet, null)
        if (dusk && lit && y + h === n) {
          shine.uniforms.uWide.value = 2 * HALF
          t.scissor.set(0, 0, n, n)
          renderer.setRenderTarget(t, layer)
          renderer.renderBufferDirect(eye, null, lamps, shine, light_, null)
        }
        done += h
        left -= h
      }
      if (done < n * LAYERS) return false
      pair.reverse()
      optic.uField.value = t.texture
      optic.uFieldAt.value.set(next.x - HALF, next.z - HALF, 1 / (2 * HALF))
      return true
    },
    rest() {
      for (const { t } of pair) t.dispose()
      tops.dispose()
      list.dispose()
    },
  }
})()
