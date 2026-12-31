// ---- bounced light ----
// What the sun does not reach is lit by the sky, by the sunny road and by the sunny wall across the street. How much of
// each arrives depends on what stands around: a narrow soi between tall houses is dim, the yard of a temple is not. So the
// graphics card works it out for the town around you, at four heights, about every three metres: from each spot it looks
// in twelve directions how high the houses rise there, and whether road and walls lie in the sun. The answers are kept in
// a small three-dimensional picture (uField) that every material reads. Like the wide map of the shadows (shades.js) it is
// made anew, a little in each picture, when you have come some way.
// In it: how open the sky is, how much of the ground close by is sunny, how much light the walls throw back. At dusk the
// last three are the light of the lamps instead: red, green and blue.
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
  const tops = new T.WebGLRenderTarget(512, 512, { format: T.RedFormat, minFilter: T.NearestFilter, magFilter: T.NearestFilter, generateMipmaps: false }),
    REACH = 12, // (that picture reaches further, so that the edge of the other one still sees something)
    at = new T.Vector4(0, 0, 1 / REACH, 0),
    above = new T.ShaderMaterial({
      uniforms: { uAt: { value: at } },
      vertexShader: 'uniform vec4 uAt; varying float vTop; void main() { vTop = position.y; gl_Position = vec4((position.xz - uAt.xy) * uAt.z, 0.9 - position.y * 0.1, 1.0); }',
      fragmentShader: 'varying float vTop; void main() { gl_FragColor = vec4(sqrt(clamp(vTop / 3.2, 0.0, 1.0)), 0.0, 0.0, 1.0); }',
      side: T.DoubleSide,
      blending: T.NoBlending,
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
      },
      vertexShader: COVER,
      fragmentShader: `precision highp float;
        uniform sampler2D uTops; uniform highp sampler2DShadow uMap;
        uniform vec4 uAt; uniform vec3 uDot, uMapAt, uMapBy, uSunU, uSunV, uSunWay; uniform float uHigh;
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
          gl_FragColor = vec4(open / 12.0, ground / max(spots, 6.0), min(walls / 4.0, 1.0), 1.0);
        }`,
      depthTest: false,
      depthWrite: false,
      blending: T.NoBlending,
    })
  function size(m) {
    if (n === m) return
    for (const t of pair) t.dispose()
    n = m
    pair = [0, 1].map(() => {
      const t = new T.WebGL3DRenderTarget(n, n, LAYERS)
      t.depthBuffer = false
      t.texture.minFilter = t.texture.magFilter = T.LinearFilter
      t.texture.wrapS = t.texture.wrapT = t.texture.wrapR = T.ClampToEdgeWrapping
      t.scissorTest = true
      return { t, x: 0, z: 0 }
    })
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
      for (const m of [pack.meshes.houses, pack.meshes.details]) {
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
      for (let left = lines; left > 0 && done < n * LAYERS; ) {
        const layer = Math.floor(done / n),
          y = done - layer * n,
          h = min(left, n - y)
        t.scissor.set(0, y, n, h)
        u.uHigh.value = high(layer)
        renderer.setRenderTarget(t, layer)
        renderer.renderBufferDirect(eye, null, plate, around, sheet, null)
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
    },
  }
})()
