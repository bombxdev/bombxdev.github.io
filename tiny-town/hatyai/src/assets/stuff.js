// ---- what things are made of, seen from close by ----
// Asphalt is stones in tar, a lawn is blades of grass, plaster has pores and cracks. The graphics card draws a tile of
// each once, at the first drive, into the layers of one texture (uStuff): in red and green which way the little faces
// look, in blue how light they are (a half: as the thing itself), in alpha how high they stand (what lies deep is dark).
// Every number in it comes from whole-number hashes, so that all cards draw the same.
const stuff = (() => {
  const SIZE = 512,
    LAYERS = Object.keys(STUFF).length,
    eye = new T.Camera(),
    quad = new T.Mesh(new T.PlaneGeometry(2, 2)),
    stage = new T.Scene(),
    vertexShader = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    o = { vertexShader, depthTest: false, depthWrite: false, blending: T.NoBlending }
  quad.frustumCulled = false
  stage.add(quad)
  // first how high (in two parts, eight bits are too few) and how light
  const relief = new T.ShaderMaterial({
      ...o,
      uniforms: { uLayer: { value: 0 } },
      fragmentShader: `precision highp float; precision highp int;
      uniform int uLayer; varying vec2 vUv;
      uvec2 stir(uvec2 v) {
        v = v * 1664525u + 1013904223u;
        v.x += v.y * 1664525u; v.y += v.x * 1664525u;
        v ^= v >> 16u;
        v.x += v.y * 1664525u; v.y += v.x * 1664525u;
        return v ^ (v >> 16u);
      }
      // two numbers for a cell of a grid of n x n that repeats
      vec2 toss(ivec2 c, int n, int seed) {
        c = ivec2((c.x % n + n) % n, (c.y % n + n) % n);
        return vec2(stir(uvec2(c) + uvec2(uint(seed * 7919 + n), uint(seed * 104729))) >> 8u) / 16777216.0;
      }
      float cloud(vec2 p, int n, int seed) {
        p *= float(n);
        vec2 f = fract(p), e = f * f * (3.0 - 2.0 * f);
        ivec2 c = ivec2(floor(p));
        return mix(mix(toss(c, n, seed).x, toss(c + ivec2(1, 0), n, seed).x, e.x), mix(toss(c + ivec2(0, 1), n, seed).x, toss(c + ivec2(1, 1), n, seed).x, e.x), e.y);
      }
      float clouds(vec2 p, int n, int seed, int times) {
        float s = 0.0, a = 0.5, all = 0.0;
        for (int i = 0; i < times; i++) { s += a * cloud(p, n, seed + i); all += a; a *= 0.55; n *= 2; }
        return s / all;
      }
      // pebbles: how far to the middle of the nearest one, how far to the next, and two numbers of its own
      vec4 cells(vec2 p, int n, int seed) {
        p *= float(n);
        ivec2 c = ivec2(floor(p));
        vec4 r = vec4(9.0);
        for (int j = -1; j <= 1; j++)
          for (int i = -1; i <= 1; i++) {
            ivec2 q = c + ivec2(i, j);
            vec2 t = toss(q, n, seed), own = toss(q, n, seed + 31);
            float d = length(p - vec2(q) - 0.1 - 0.8 * t) * (0.85 + 0.3 * own.y);
            if (d < r.x) r = vec4(d, r.x, own);
            else if (d < r.y) r.y = d;
          }
        return r;
      }
      // blades: strokes that lie every which way, one over the other (leaf: broad in the middle, with a rib)
      vec3 blades(vec2 p, int n, int seed, float wide, float lengthy, float leaf) {
        p *= float(n);
        ivec2 c = ivec2(floor(p));
        vec3 best = vec3(0.0);
        for (int j = -2; j <= 2; j++)
          for (int i = -2; i <= 2; i++) {
            ivec2 q = c + ivec2(i, j);
            vec2 t = toss(q, n, seed), own = toss(q, n, seed + 31);
            float a = 6.2832 * own.x + 1.2;
            vec2 d = p - vec2(q) - t, way = vec2(cos(a), sin(a));
            float x = dot(d, way), y = dot(d, vec2(-way.y, way.x)) + 0.35 * x * x * (own.y - 0.5), l = lengthy * (0.6 + 0.4 * own.y);
            float k = clamp(x / l, 0.0, 1.0), s = 1.0 - abs(y) / (wide * (leaf > 0.5 ? 0.04 + 3.6 * pow(k, 0.8) * (1.0 - k) : 1.0 - 0.8 * k));
            if (x < 0.0 || x > l || s < 0.0) continue;
            float h = (0.35 + 0.65 * own.y) * (0.45 + 0.55 * k) + (leaf > 0.5 ? 0.16 * abs(s - 0.75) - 0.05 : 0.12 * s);
            if (h > best.x) best = vec3(h, own.y, s);
          }
        return best;
      }
      void main() {
        vec2 p = vUv;
        float h = 0.0, tone = 0.5;
        if (uLayer == ${STUFF.asphalt}) {
          // stones of two sizes in tar, worn flat on top
          vec4 a = cells(p, 116, 1), b = cells(p, 61, 2);
          float s = smoothstep(0.62, 0.28, a.x), big = smoothstep(0.52, 0.3, b.x) * step(b.z, 0.55);
          h = max(s * (0.35 + 0.4 * a.z), big * (0.62 + 0.3 * b.w)) + 0.14 * cloud(p, 230, 3);
          float stone = mix(0.36 + 0.42 * a.w, 0.42 + 0.5 * b.z * 1.6, big);
          tone = mix(0.25, stone, max(s, big)) + 0.12 * (clouds(p, 9, 4, 3) - 0.5) + 0.08 * (cloud(p, 256, 5) - 0.5);
          h *= 0.72;
        } else if (uLayer == ${STUFF.concrete}) {
          // floated smooth, with pores and a grain
          float wave = clouds(p, 5, 11, 5), fine = cloud(p, 170, 12) * 0.6 + cloud(p, 256, 13) * 0.4;
          vec4 a = cells(p, 40, 14), b = cells(p, 90, 15);
          float hole = smoothstep(0.17 * a.z, 0.06 * a.z, a.x) * step(0.55, a.w) + 0.7 * smoothstep(0.2, 0.08, b.x) * step(0.72, b.w);
          h = 0.5 + 0.3 * (wave - 0.5) + 0.13 * (fine - 0.5) - 0.4 * hole;
          tone = 0.52 + 0.3 * (wave - 0.5) + 0.2 * (fine - 0.5) - 0.26 * hole;
        } else if (uLayer == ${STUFF.earth}) {
          // trodden earth with gravel in it
          float wave = clouds(p, 6, 21, 6);
          vec4 a = cells(p, 46, 22), b = cells(p, 92, 23), c = cells(p, 21, 24);
          float sa = smoothstep(0.5, 0.12, a.x) * step(a.z, 0.5), sb = smoothstep(0.55, 0.15, b.x) * step(b.z, 0.62), sc = smoothstep(0.42, 0.12, c.x) * step(c.z, 0.2);
          h = 0.3 * wave + 0.1 * cloud(p, 200, 25) + max(max(sa * 0.4, sb * 0.24), sc * 0.6);
          tone = 0.46 + 0.42 * (wave - 0.5) + 0.14 * (cloud(p, 220, 26) - 0.5) + sa * (a.w - 0.35) * 0.5 + sb * (b.w - 0.4) * 0.36 + sc * (c.w - 0.3) * 0.5;
        } else if (uLayer == ${STUFF.grass}) {
          vec3 a = blades(p, 30, 41, 0.17, 1.75, 0.0), b = blades(p, 42, 43, 0.17, 1.8, 0.0), c = blades(p, 23, 45, 0.13, 1.9, 0.0);
          float h1 = a.x, own = a.y, s = a.z;
          if (b.x > h1) h1 = b.x, own = b.y, s = b.z;
          if (c.x * 1.05 > h1) h1 = c.x * 1.05, own = c.y, s = c.z;
          h = h1 * 0.86;
          tone = h1 > 0.0 ? 0.2 + 0.36 * h1 + 0.24 * own + 0.08 * s : 0.1;
          tone += 0.2 * (clouds(p, 4, 47, 3) - 0.5);
        } else if (uLayer == ${STUFF.bark}) {
          // furrows that run upwards
          vec2 q = vec2(p.x + 0.02 * cloud(p, 9, 51), p.y);
          float a = 0.0, w = 0.5;
          for (int k = 0; k < 5; k++) {
            int n = 14 << k;
            vec2 r = vec2(q.x * float(n), q.y * float(n) * 0.25), f = fract(r), e = f * f * (3.0 - 2.0 * f);
            ivec2 c = ivec2(floor(r));
            a += w * mix(mix(toss(c, n, 52 + k).x, toss(c + ivec2(1, 0), n, 52 + k).x, e.x), mix(toss(c + ivec2(0, 1), n, 52 + k).x, toss(c + ivec2(1, 1), n, 52 + k).x, e.x), e.y);
            w *= 0.66;
          }
          a *= 0.8;
          h = clamp(a * 1.1 - 0.05, 0.0, 1.0);
          tone = 0.2 + 0.62 * a;
        } else if (uLayer == ${STUFF.metal}) {
          // painted sheet: nearly smooth, scratches, rust where the paint is gone
          float wave = clouds(p, 7, 61, 6), rust = smoothstep(0.62, 0.72, clouds(p, 9, 67, 6) + 0.06 * cloud(p, 128, 63));
          h = 0.5 + 0.06 * (wave - 0.5) + rust * (0.14 * cloud(p, 200, 64) - 0.1);
          tone = 0.52 + 0.14 * (wave - 0.5) + 0.05 * (cloud(p, 256, 65) - 0.5) - 0.24 * rust;
        } else if (uLayer == ${STUFF.cracks}) {
          // the net of cracks in an old surface; most of it is without
          vec2 q = p + 0.02 * vec2(clouds(p, 24, 71, 3) - 0.5, clouds(p, 24, 74, 3) - 0.5) + 0.05 * vec2(cloud(p, 6, 77), cloud(p, 6, 78));
          vec4 a = cells(q, 9, 72), b = cells(q, 26, 73);
          float where = smoothstep(0.42, 0.62, clouds(p, 4, 75, 3)), net = smoothstep(0.56, 0.7, clouds(p, 5, 76, 3));
          float c1 = smoothstep(0.045, 0.012, a.y - a.x) * where, c2 = smoothstep(0.11, 0.03, b.y - b.x) * net;
          h = 0.8 - 0.55 * max(c1, 0.8 * c2);
          tone = 0.5 - 0.36 * max(c1, 0.75 * c2) - 0.05 * net;
        } else {
          // leaves of a hedge or a crown: broad, lying over each other like tiles
          vec3 a = blades(p, 15, 81, 0.4, 1.5, 1.0), b = blades(p, 19, 83, 0.42, 1.5, 1.0), c = blades(p, 12, 85, 0.36, 1.6, 1.0);
          float h1 = a.x, own = a.y, s = a.z;
          if (b.x > h1) h1 = b.x, own = b.y, s = b.z;
          if (c.x * 1.08 > h1) h1 = c.x * 1.08, own = c.y, s = c.z;
          h = h1 * 0.86;
          tone = h1 > 0.0 ? 0.14 + 0.42 * h1 + 0.26 * own - 0.07 * smoothstep(0.16, 0.0, 1.0 - s) : 0.06;
        }
        h = clamp(h, 0.0, 1.0) * 255.0;
        gl_FragColor = vec4(floor(h) / 255.0, fract(h), clamp(tone, 0.0, 1.0), 1.0);
      }`,
    }),
    // then which way it slopes there
    finish = new T.ShaderMaterial({
      ...o,
      uniforms: { uRelief: { value: null }, uSteep: { value: 1 } },
      fragmentShader: `precision highp float; precision highp int;
      uniform sampler2D uRelief; uniform float uSteep;
      float h(ivec2 p) { vec4 t = texelFetch(uRelief, ivec2((p.x + ${SIZE}) % ${SIZE}, (p.y + ${SIZE}) % ${SIZE}), 0); return t.r + t.g / 255.0; }
      void main() {
        ivec2 p = ivec2(gl_FragCoord.xy);
        vec2 d = vec2(h(p - ivec2(1, 0)) - h(p + ivec2(1, 0)), h(p - ivec2(0, 1)) - h(p + ivec2(0, 1))) * uSteep;
        d /= sqrt(1.0 + dot(d, d));
        gl_FragColor = vec4(d * 0.5 + 0.5, texelFetch(uRelief, p, 0).b, h(p));
      }`,
    }),
    // (how steep each is: half the slope between two dots that are a tile / SIZE apart)
    STEEP = [1.5, 1.7, 1.9, 1.5, 1.6, 1.5, 1.2, 1.4]
  let made = null
  const api = {
    SIZE,
    LAYERS,
    start() {
      if (made) return
      made = new T.WebGLArrayRenderTarget(SIZE, SIZE, LAYERS)
      made.depthBuffer = false
      const t = made.texture,
        gl = renderer.getContext(),
        first = new T.WebGLRenderTarget(SIZE, SIZE, { depthBuffer: false, minFilter: T.NearestFilter, magFilter: T.NearestFilter })
      t.wrapS = t.wrapT = T.RepeatWrapping
      t.minFilter = T.LinearMipmapLinearFilter
      t.magFilter = T.LinearFilter
      t.anisotropy = min(pacer.soft ? 1 : 8, renderer.capabilities.getMaxAnisotropy())
      for (let k = 0; k < LAYERS; k++) {
        relief.uniforms.uLayer.value = k
        quad.material = relief
        renderer.setRenderTarget(first)
        renderer.render(stage, eye)
        finish.uniforms.uRelief.value = first.texture
        finish.uniforms.uSteep.value = STEEP[k]
        quad.material = finish
        renderer.setRenderTarget(made, k)
        renderer.render(stage, eye)
      }
      renderer.setRenderTarget(null)
      renderer.state.bindTexture(gl.TEXTURE_2D_ARRAY, renderer.properties.get(t).__webglTexture)
      gl.generateMipmap(gl.TEXTURE_2D_ARRAY)
      renderer.state.unbindTexture()
      first.dispose()
      optic.uStuff.value = t
    },
    get texture() {
      return made
    },
  }
  renderer.domElement.addEventListener('webglcontextrestored', () => (made = null))
  return api
})()
