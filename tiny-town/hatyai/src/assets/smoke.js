// ---- smoke, steam and dust ----
// A puff is a card that always faces the eye, with a picture of a little cloud on it: how thick it is at each dot, and
// which way its folds look, so that the sun lights the one side of it and the other lies in its own shade. As a puff grows
// old it spreads, and its thin places vanish first. What light there is it takes from the same place as everything else: the
// shadows of the houses, the open sky, the lamps in the evening.
// (x, y, z, how fast, half its size at birth, its colour, how long it lives, how thick it is at most)
const smoke = (() => {
  const MOST = 340,
    ROW = 12,
    TILE = 128,
    data = new T.InstancedInterleavedBuffer(new Float32Array(MOST * ROW), ROW).setUsage(T.DynamicDrawUsage),
    at = data.array,
    geo = new T.InstancedBufferGeometry(),
    list = [],
    ink = new T.Color(),
    toss = (n) => (Math.random() - 0.5) * 2 * n
  geo.setAttribute('position', new T.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3))
  geo.setIndex([0, 1, 2, 0, 2, 3])
  ;['pAt', 'pInk', 'pHow'].forEach((name, i) => geo.setAttribute(name, new T.InterleavedBufferAttribute(data, 4, i * 4)))
  geo.boundingSphere = new T.Sphere()
  geo.instanceCount = 0
  // four little clouds: balls heaped up, frayed by noise. Red and green: the slope of their folds; blue: how thick
  function clouds() {
    const N = TILE * 2,
      px = new Uint8Array(N * N * 4),
      high = new Float32Array(TILE * TILE),
      thick = new Float32Array(TILE * TILE)
    let seed = 7
    const dice = () => (seed = (seed * 16807) % 2147483647) / 2147483647,
      grid = Float32Array.from({ length: 64 * 64 }, dice),
      noise = (x, y) => {
        const i = Math.floor(x),
          j = Math.floor(y),
          s = smooth(x - i),
          t = smooth(y - j),
          v = (a, b) => grid[(b & 63) * 64 + (a & 63)]
        return mix(mix(v(i, j), v(i + 1, j), s), mix(v(i, j + 1), v(i + 1, j + 1), s), t)
      },
      folds = (x, y) => (noise(x, y) + noise(x * 2.1 + 7, y * 2.1 + 3) * 0.55 + noise(x * 4.3 + 1, y * 4.3 + 11) * 0.3 + noise(x * 8.9, y * 8.9 + 5) * 0.16) / 2.01
    for (let k = 0; k < 4; k++) {
      const balls = Array.from({ length: 15 }, (_, i) => {
        const a = dice() * 2 * PI,
          r = 0.5 * Math.sqrt(dice()) * (i ? 1 : 0.2)
        return [r * cos(a), r * sin(a), 0.2 + 0.22 * dice()]
      })
      for (let j = 0; j < TILE; j++)
        for (let i = 0; i < TILE; i++) {
          const x = ((i + 0.5) / TILE) * 2 - 1,
            y = ((j + 0.5) / TILE) * 2 - 1,
            f = folds(x * 3.1 + k * 17, y * 3.1 + k * 5),
            // (the noise pushes the balls about as well)
            u = x + (f - 0.5) * 0.3,
            v = y + (noise(x * 3 + 40, y * 3 + k * 9) - 0.5) * 0.3
          let sum = 0,
            top = 0
          for (const [a, b, r] of balls) {
            const q = 1 - ((u - a) ** 2 + (v - b) ** 2) / (r * r)
            if (q <= 0) continue
            sum += q * q * r * 2.4
            top = max(top, Math.sqrt(q) * r)
          }
          const edge = clamp((1 - hypot(x, y)) * 4, 0, 1)
          thick[j * TILE + i] = clamp((1 - Math.exp(-2.1 * sum)) * (0.35 + 1.15 * f) * smooth(edge), 0, 1)
          high[j * TILE + i] = top * 1.5 + sum * 0.25 + f * 0.34
        }
      const ox = (k % 2) * TILE,
        oy = (k >> 1) * TILE,
        h = (i, j) => high[clamp(j, 0, TILE - 1) * TILE + clamp(i, 0, TILE - 1)]
      for (let j = 0; j < TILE; j++)
        for (let i = 0; i < TILE; i++) {
          const o = ((oy + j) * N + ox + i) * 4,
            sx = (h(i - 2, j) - h(i + 2, j)) * 9,
            sy = (h(i, j - 2) - h(i, j + 2)) * 9,
            l = 1 / hypot(sx, sy, 1)
          px[o] = 127.5 + 127 * sx * l
          px[o + 1] = 127.5 + 127 * sy * l
          px[o + 2] = 255 * thick[j * TILE + i]
          px[o + 3] = 255
        }
    }
    const t = new T.DataTexture(px, N, N)
    t.magFilter = T.LinearFilter
    t.minFilter = T.LinearMipmapLinearFilter
    t.generateMipmaps = true
    t.needsUpdate = true
    return t
  }
  const mat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    fog: true,
    uniforms: { ...T.UniformsUtils.clone(T.UniformsLib.fog), uPuffs: { value: null } },
    vertexShader: `
      attribute vec4 pAt, pInk, pHow;
      varying vec2 vOn, vTurn;
      varying vec4 vInk, vHow;
      varying vec3 vSun, vAll, vSunSide, vRay;
      #ifdef USE_FOG
        varying float vFogDepth;
      #endif
      #ifdef STREET
        uniform vec3 uSunWay, uGlowWay;
        #include <lights_pars_begin>
      #endif
      void main() {
        vec4 m = viewMatrix * vec4(pAt.xyz, 1.0);
        vRay = normalize(m.xyz);
        m.xy += position.xy * pAt.w;
        vOn = position.xy;
        vTurn = vec2(cos(pHow.x), sin(pHow.x));
        vInk = pInk;
        // (what is right before the eye would only blind it)
        vInk.a *= smoothstep(0.03, 0.12, -m.z);
        // how high this corner lies above the ground
        vHow = vec4(pHow.yz, (pAt.y + (viewMatrix[1].x * position.x + viewMatrix[1].y * position.y) * pAt.w - pHow.w) / pAt.w, 0.0);
        vSun = vec3(1.0); vAll = vec3(0.5); vSunSide = vec3(0.0, 1.0, 0.0);
        #ifdef STREET
          vec4 near = around(pAt.xyz, vec3(0.0, 1.0, 0.0));
          vSunSide = (viewMatrix * vec4(uSunInk.x > 0.0 ? uSunWay : uGlowWay, 0.0)).xyz;
          if (uLampInk > 0.0) {
            vSun = uWallInk * 2.0 * near.x;
            vAll = uSkyInk * near.x + near.yzw * uLampInk;
            if (uBeam.w >= 0.0) vAll += 0.6 * beam(pAt.xyz, normalize(uBeam.xyz - pAt.xyz));
          } else {
            vSun = uSunInk * sunlit(pAt.xyz - cameraPosition, uSunWay);
            vAll = uSkyInk * near.x + 0.5 * (uGroundInk * near.y + uWallInk * near.z);
          }
        #endif
        #ifdef USE_FOG
          vFogDepth = -m.z;
        #endif
        gl_Position = projectionMatrix * m;
      }`,
    fragmentShader: `
      uniform sampler2D uPuffs;
      varying vec2 vOn, vTurn;
      varying vec4 vInk, vHow;
      varying vec3 vSun, vAll, vSunSide, vRay;
      #include <fog_pars_fragment>
      void main() {
        vec2 q = vec2(vOn.x * vTurn.x - vOn.y * vTurn.y, vOn.x * vTurn.y + vOn.y * vTurn.x);
        if (max(abs(q.x), abs(q.y)) > 0.99) discard;
        vec4 t = texture2D(uPuffs, (q * 0.5 + 0.5 + vec2(mod(vHow.x, 2.0), floor(vHow.x * 0.5))) * 0.5);
        float old = vHow.y * 0.62, d = smoothstep(old, old + 0.55, t.b) * vInk.a * smoothstep(0.0, 0.5, vHow.z);
        if (d < 0.003) discard;
        vec2 s = t.rg * 2.0 - 1.0;
        vec3 n = vec3(s.x * vTurn.x + s.y * vTurn.y, s.y * vTurn.x - s.x * vTurn.y, 0.0);
        n.z = sqrt(max(1.0 - dot(n.xy, n.xy), 0.0));
        float lit = 0.5 + 0.5 * dot(n, vSunSide), glow = max(dot(normalize(vRay), vSunSide), 0.0);
        glow *= glow;
        // (against the sun its thin edges shine)
        vec3 c = vInk.rgb * (vSun * (0.12 + 0.72 * lit * lit) + vAll * (0.8 + 0.2 * n.y)) + vInk.rgb * vSun * glow * glow * 0.5 * (1.0 - t.b);
        gl_FragColor = vec4(c, d);
        #include <colorspace_fragment>
      }`,
  })
  const mesh = new T.Mesh(geo, mat)
  mesh.frustumCulled = mesh.visible = false
  mesh.renderOrder = 60
  scene.add(mesh)
  // o: how much it grows in its life (times its size), how fast it rises by itself, the ground below it
  function puff(x, y, z, vx, vy, vz, size, color, life, alpha, { grow = 3, rise = 0, floor = y - 9, top = 1e9, near = 0 } = {}) {
    if (list.length >= m.most) list.splice(Math.floor(Math.random() * list.length), 1)
    ink.set(color)
    list.push({ x, y, z, vx, vy, vz, size, r: ink.r, g: ink.g, b: ink.b, life, age: 0, alpha, grow, rise, floor, top, turn: Math.random() * 6.28, spin: toss(0.7), tile: Math.floor(Math.random() * 4), far: 0, near })
  }
  // ---- what smokes in the town ----
  // Exhausts: for every kind of vehicle where the pipe ends (as shares of its half length and width), how often, how thick,
  // and the colour: diesels black, the two-stroke engines of tuk-tuks blue
  const PIPES = {
    sedan: [-0.98, 0.5, 0.9, 0.05, 0xb9bcc0],
    pickup: [-0.98, 0.55, 3.2, 0.13, 0x4c4a48],
    van: [-0.98, 0.5, 2, 0.09, 0x6a6866],
    songthaew: [-0.98, 0.5, 4.5, 0.15, 0x55524e],
    tuktuk: [-0.96, 0.4, 5, 0.14, 0xa7b0ba],
    truck: [-0.7, 0.96, 7, 0.22, 0x33312f],
    bike: [-0.8, 0.5, 1.2, 0.06, 0xb4bac0],
    saleng: [-0.8, 0.4, 2.6, 0.1, 0xa9b0b6],
    longtail: [-0.7, 0, 4, 0.14, 0x6a6e72],
  }
  function pipe(u, dt, how = 1) {
    const p = PIPES[u.kind.name]
    if (!p || Math.random() > dt * p[2] * how) return
    const k = u.kind,
      e = u.o.matrix.elements,
      s = 1 / hypot(e[0], e[1], e[2]),
      l = p[0] * k.long * s,
      w = p[1] * k.wide * s,
      y = (k.boat ? 1.2 : 0.33) * LEN * s,
      big = k.name === 'truck' ? 1.6 : 1
    puff(
      e[12] + e[0] * l + e[4] * y + e[8] * w, e[13] + e[1] * l + e[5] * y + e[9] * w, e[14] + e[2] * l + e[6] * y + e[10] * w,
      -e[0] * s * 0.035 + toss(0.006), 0.006 + Math.random() * 0.008, -e[2] * s * 0.035 + toss(0.006),
      0.0038 * big, p[4], 0.9 + Math.random() * 0.7, p[3] * min(1.6, 0.7 + 0.5 * how), { grow: 3.6 * big, rise: 0.02, floor: e[13] },
    )
  }
  // what never moves: joss sticks, pots, charcoal (see fumes in landmarks.js)
  const BURNS = {
    incense: [9, (f) => puff(f.x + toss(0.004), f.y, f.z + toss(0.004), toss(0.002), 0.02, toss(0.002), 0.0026, 0xc4c9d2, 3.4 + Math.random(), 0.27, { grow: 6, rise: 0.036 })],
    // (under the roof of a stall it spreads, and comes out at the front)
    steam: [10, (f) => puff(f.x + toss(0.008), f.y, f.z + toss(0.004), toss(0.004) + 0.012 * sin(f.a), 0.03, toss(0.004) + 0.012 * cos(f.a), 0.0038, 0xfafbfc, 1.3 + Math.random() * 0.7, 0.55, { grow: 3.2, rise: 0.03, top: f.y + 0.029 })],
    grill: [11, (f) => puff(f.x + toss(0.008), f.y, f.z + toss(0.004), toss(0.004) + 0.02 * sin(f.a), 0.03, toss(0.004) + 0.02 * cos(f.a), 0.0044, 0xd6d6d2, 2 + Math.random(), 0.42, { grow: 5, rise: 0.035, top: f.y + 0.03 })],
  }
  const m = {
    mesh,
    list,
    puff,
    most: MOST,
    start() {
      mat.uniforms.uPuffs.value ||= clouds()
    },
    // your own vehicle; how: how hard its engine works
    pipe,
    // near: the vehicles close to you, each [unit, how hard its engine works]
    burn(dt, x, z, vehicles) {
      for (const u of vehicles) pipe(u, dt, u.brake ? 0.6 : 1.2)
      for (const f of fumes) {
        const d = hypot(f.x - x, f.z - z)
        // (before the shops there are many of them: less of it, and only close by)
        if (d > (f.much ? 1.5 : 3)) continue
        const [often, make] = BURNS[f.what]
        if (Math.random() < dt * often * (d < 2 ? 1 : 0.5) * (f.much || 1)) make(f)
      }
    },
    step(dt, eye) {
      let n = 0
      for (const p of list) {
        p.age += dt
        if (p.age >= p.life) continue
        // the air takes hold of it: it slows down, rises, and the wind carries it along
        const slow = Math.exp(-2.4 * dt)
        p.vx = p.vx * slow + 0.0075 * (1 - slow)
        p.vz = p.vz * slow + 0.0045 * (1 - slow)
        p.vy = p.vy * slow + p.rise * (1 - slow)
        p.x += (p.vx + 0.004 * sin(p.age * 2.6 + p.turn * 5)) * dt
        p.y = min(p.y + p.vy * dt, p.top)
        p.z += (p.vz + 0.004 * cos(p.age * 2.2 + p.turn * 7)) * dt
        p.far = (p.x - eye.x) ** 2 + (p.y - eye.y) ** 2 + (p.z - eye.z) ** 2
        list[n++] = p
      }
      list.length = n
      geo.instanceCount = n
      mesh.visible = n > 0
      if (!n) return
      list.sort((a, b) => b.far - a.far)
      let o = 0
      for (const p of list) {
        const f = p.age / p.life
        at[o] = p.x
        at[o + 1] = p.y
        at[o + 2] = p.z
        at[o + 3] = p.size * (1 + p.grow * Math.sqrt(f))
        at[o + 4] = p.r
        at[o + 5] = p.g
        at[o + 6] = p.b
        at[o + 7] = p.alpha * min(1, f * 9) * (1 - f * f)
        at[o + 8] = p.turn + p.spin * p.age
        at[o + 9] = p.tile
        at[o + 10] = f
        at[o + 11] = p.floor
        o += ROW
      }
      upload(data, n * ROW)
    },
    // (drawn once with nothing in it, so that the card has it ready)
    warm() {
      if (list.length) return
      at.fill(0, 0, ROW)
      geo.instanceCount = 1
      mesh.visible = true
    },
    rest() {
      list.length = geo.instanceCount = 0
      mesh.visible = false
    },
  }
  return m
})()
// the bowl of ash with the joss sticks in it
dressing.push(() => {
  for (const f of fumes) {
    if (f.what !== 'incense') continue
    const b = frame(f.x, f.z, f.a, f.y)
    b(0, -0.0125, 0, 0.0125, 0.0036, 0.0125, 0x6e5426, disc)
    b(0, -0.0092, 0, 0.0185, 0.0042, 0.0185, 0x9a7636, disc)
    b(0, -0.0068, 0, 0.016, 0.0008, 0.016, 0xcdc4b2, disc)
    for (let i = 0; i < 13; i++) {
      const t = i * 2.4,
        r = 0.0016 * Math.sqrt(i)
      b(r * cos(t), -0.0034, r * sin(t), 0.0004, 0.0068, 0.0004, 0x8e2f22, cube, 0.12 * sin(t), 0, 0.12 * cos(t))
      b(r * cos(t) * 1.25, 0.0001, r * sin(t) * 1.25, 0.0005, 0.0005, 0.0005, 0xff7a30)
    }
  }
})
