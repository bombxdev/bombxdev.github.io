// ---- where things touch the ground ----
// Under a car and round the soles of a shoe hardly any light gets in. The maps of the sun's shadows know nothing of that,
// and in the shade of a house a car would float over the road. So a soft dark patch lies under everything that stands or
// moves on the ground: one small sheet for each, written down together with the vehicles and people in view (pack.js)
const contact = (() => {
  const MOST = 420,
    ROW = 12,
    data = new T.InstancedInterleavedBuffer(new Float32Array(MOST * ROW), ROW).setUsage(T.DynamicDrawUsage),
    at = data.array,
    geo = new T.InstancedBufferGeometry()
  geo.setAttribute('position', new T.BufferAttribute(new Float32Array([-1, 0, -1, -1, 0, 1, 1, 0, 1, 1, 0, -1]), 3))
  geo.setIndex([0, 1, 2, 0, 2, 3])
  // where, and how much light is left; the way ahead and to the right, each as long as half the thing; how far it fades out
  ;['cAt', 'cAhead', 'cAside'].forEach((name, i) => geo.setAttribute(name, new T.InterleavedBufferAttribute(data, 4, i * 4)))
  geo.boundingSphere = new T.Sphere()
  geo.instanceCount = 0
  const mat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -4,
    blending: T.CustomBlending,
    blendSrc: T.ZeroFactor,
    blendDst: T.SrcColorFactor,
    vertexShader: `
      attribute vec4 cAt, cAhead, cAside;
      varying vec2 vSpot;
      varying vec4 vHalf;
      void main() {
        vec2 size = vec2(length(cAhead.xyz), length(cAside.xyz)), grow = (size + cAhead.w) / max(size, 1e-5);
        vSpot = position.xz * (size + cAhead.w);
        vHalf = vec4(size, cAhead.w, cAt.w);
        gl_Position = projectionMatrix * viewMatrix * vec4(cAt.xyz + cAhead.xyz * position.x * grow.x + cAside.xyz * position.z * grow.y, 1.0);
      }`,
    fragmentShader: `
      varying vec2 vSpot;
      varying vec4 vHalf;
      void main() {
        // (how far outside of the thing's outline, its corners rounded)
        float soft = vHalf.z, r = min(min(vHalf.x, vHalf.y), soft);
        vec2 q = abs(vSpot) - vHalf.xy + r;
        float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r, k = clamp((d + soft * 0.9) / (soft * 1.9), 0.0, 1.0);
        // (the film holds square roots)
        gl_FragColor = vec4(vec3(sqrt(mix(vHalf.w, 1.0, k * k * (3.0 - 2.0 * k)))), 1.0);
      }`,
  })
  // and in the evening the light of their head lamps on the road before them: a second sheet, that makes brighter what is
  // painted below it
  const BEAMS = 160,
    rays = new T.InstancedInterleavedBuffer(new Float32Array(BEAMS * ROW), ROW).setUsage(T.DynamicDrawUsage),
    ray = rays.array,
    fan = new T.InstancedBufferGeometry()
  fan.setAttribute('position', new T.BufferAttribute(new Float32Array([0, 0, -1, 0, 0, 1, 1, 0, 1, 1, 0, -1]), 3))
  fan.setIndex([0, 1, 2, 0, 2, 3])
  ;['cAt', 'cAhead', 'cAside'].forEach((name, i) => fan.setAttribute(name, new T.InterleavedBufferAttribute(rays, 4, i * 4)))
  fan.boundingSphere = new T.Sphere()
  fan.instanceCount = 0
  const beams = new T.Mesh(
    fan,
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -4,
      blending: T.CustomBlending,
      blendSrc: T.DstColorFactor,
      blendDst: T.OneFactor,
      vertexShader: `
        attribute vec4 cAt, cAhead, cAside;
        varying vec3 vRay;
        void main() {
          vRay = vec3(position.xz, cAt.w);
          gl_Position = projectionMatrix * viewMatrix * vec4(cAt.xyz + cAhead.xyz * position.x + cAside.xyz * position.z, 1.0);
        }`,
      fragmentShader: `
        varying vec3 vRay;
        void main() {
          float v = vRay.x, w = vRay.y / (0.3 + 0.7 * v), end = 1.0 - v;
          float e = exp(-3.0 * w * w) * smoothstep(0.0, 0.14, v) * end * sqrt(end) * (1.0 - smoothstep(0.8, 1.0, abs(vRay.y)));
          gl_FragColor = vec4(vec3(1.0, 0.94, 0.8) * e * vRay.z, 1.0);
        }`,
    }),
  )
  beams.frustumCulled = false
  beams.renderOrder = 11.6
  let lights_ = 0
  // and the lamps themselves as the eye sees them from afar: a bright point and a glow round it
  const GLINTS = 420,
    points = new T.InstancedInterleavedBuffer(new Float32Array(GLINTS * 8), 8).setUsage(T.DynamicDrawUsage),
    point = points.array,
    card = new T.InstancedBufferGeometry()
  card.setAttribute('position', new T.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3))
  card.setIndex([0, 1, 2, 0, 2, 3])
  card.setAttribute('gAt', new T.InterleavedBufferAttribute(points, 4, 0))
  card.setAttribute('gHue', new T.InterleavedBufferAttribute(points, 4, 4))
  card.boundingSphere = new T.Sphere()
  card.instanceCount = 0
  const glints = new T.Mesh(
    card,
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      vertexShader: `
        attribute vec4 gAt, gHue;
        varying vec2 vOn;
        varying vec3 vHue;
        void main() {
          vec4 m = viewMatrix * vec4(gAt.xyz, 1.0);
          float far = length(m.xyz);
          m.xyz *= 1.0 - min(0.02 / far, 0.5);
          m.xy += position.xy * gAt.w * (0.7 + 0.16 * far);
          vOn = position.xy;
          vHue = gHue.rgb;
          gl_Position = projectionMatrix * m;
        }`,
      fragmentShader: `
        varying vec2 vOn;
        varying vec3 vHue;
        void main() {
          float r = length(vOn), k = max(1.0 - r, 0.0);
          gl_FragColor = vec4(vHue * (0.85 * exp(-r * r * 60.0) + 0.3 * k * k * k), 1.0);
        }`,
    }),
  )
  glints.frustumCulled = false
  glints.renderOrder = 47
  let shining = 0
  // how high the lamps sit (in metres), in front and behind
  const LAMPS = { sedan: [0.66, 0.84], pickup: [0.86, 0.95], van: [0.76, 0.95], songthaew: [0.82, 0.72], tuktuk: [0.72, 0.68], truck: [0.82, 0.72], bike: [0.95, 0.76], saleng: [0.95, 0.76] }
  const mesh = new T.Mesh(geo, mat)
  mesh.frustumCulled = false
  mesh.renderOrder = 11.5
  let n = 0
  const row = (x, y, z, left, ax, ay, az, soft, bx, by, bz) => {
    if (n >= MOST) return
    const o = n++ * ROW
    at[o] = x
    at[o + 1] = y
    at[o + 2] = z
    at[o + 3] = left
    at[o + 4] = ax
    at[o + 5] = ay
    at[o + 6] = az
    at[o + 7] = soft
    at[o + 8] = bx
    at[o + 9] = by
    at[o + 10] = bz
  }
  return {
    mesh,
    beams,
    glints,
    begin() {
      n = lights_ = shining = 0
    },
    // the lamps of a vehicle that one looks at; (dx, dz): from the eye to it
    glint(u, dx, dz, away) {
      const k = u.kind,
        [front, back] = LAMPS[k.name] || LAMPS.sedan,
        e = u.o.matrix.elements,
        s = 1 / hypot(e[0], e[1], e[2]),
        to = -((dx * e[0] + dz * e[2]) * s) / (hypot(dx, dz) || 1),
        ahead = to > 0,
        how = clamp((Math.abs(to) - 0.3) * 1.6, 0, 1) * (1 - clamp((away - 12) / 6, 0, 1)) * (ahead ? 1 : u.brake ? 0.8 : 0.34)
      if (how <= 0.01) return
      const l = (ahead ? 0.96 : -0.96) * k.long * s,
        y = (ahead ? front : back) * LEN * s,
        w = k.thin ? 0 : k.wide * 0.72 * s
      for (const side of w ? [-w, w] : [0]) {
        if (shining >= GLINTS) return
        const o = shining++ * 8
        point[o] = e[12] + e[0] * l + e[4] * y + e[8] * side
        point[o + 1] = e[13] + e[1] * l + e[5] * y + e[9] * side
        point[o + 2] = e[14] + e[2] * l + e[6] * y + e[10] * side
        point[o + 3] = ahead ? 0.034 : 0.02
        point[o + 4] = how
        point[o + 5] = how * (ahead ? 0.94 : 0.07)
        point[o + 6] = how * (ahead ? 0.8 : 0.04)
      }
    },
    // somebody drives with their lights on
    beam(u, away) {
      const pale = clamp((away - 8) / 5, 0, 1)
      if (pale >= 1 || lights_ >= BEAMS) return
      const k = u.kind,
        e = u.o.matrix.elements,
        s = 1 / hypot(e[0], e[1], e[2]),
        l = k.long * 0.9 * s,
        far = (k.thin ? 0.3 : 0.42) * s,
        w = (k.thin ? 0.075 : 0.13) * s,
        o = lights_++ * ROW
      ray[o] = e[12] + e[0] * l + e[4] * 0.0012 * s
      ray[o + 1] = e[13] + e[1] * l + e[5] * 0.0012 * s
      ray[o + 2] = e[14] + e[2] * l + e[6] * 0.0012 * s
      ray[o + 3] = 0.75 * (1 - pale)
      ray[o + 4] = e[0] * far
      ray[o + 5] = e[1] * far
      ray[o + 6] = e[2] * far
      ray[o + 8] = e[8] * w
      ray[o + 9] = e[9] * w
      ray[o + 10] = e[10] * w
    },
    // a vehicle, `away` from the eye; up: how high over the ground it is just now
    under(u, away, up = 0) {
      const k = u.kind,
        e = u.o.matrix.elements,
        s = 1 / hypot(e[0], e[1], e[2]),
        pale = max(clamp((away - 6) / 3, 0, 1), clamp(up / 0.06, 0, 1))
      if (k.boat || pale >= 1 || e[5] * s < 0.6) return
      const thin = k.name === 'bike',
        l = k.long * (thin ? 0.86 : 0.95) * s,
        w = (thin ? 0.0035 : k.wide * 0.93) * s,
        rise = (0.0008 - up) * s
      row(e[12] + e[4] * rise, e[13] + e[5] * rise, e[14] + e[6] * rise, mix(thin ? 0.42 : 0.13, 1, pale), e[0] * l, e[1] * l, e[2] * l, thin ? 0.009 : 0.0115, e[8] * w, e[9] * w, e[10] * w)
    },
    // somebody who stands or walks at (x, z), the ground at y
    foot(x, y, z, away, up = 0) {
      const pale = max(clamp((away - 1.6) / 0.8, 0, 1), clamp(up / 0.05, 0, 1))
      if (pale < 1) row(x, y + 0.0008, z, mix(0.48, 1, pale), 0.0035, 0, 0, 0.0085, 0, 0, 0.0035)
    },
    end() {
      geo.instanceCount = n
      mesh.visible = n > 0
      if (n) upload(data, n * ROW)
      fan.instanceCount = lights_
      beams.visible = lights_ > 0
      if (lights_) upload(rays, lights_ * ROW)
      card.instanceCount = shining
      glints.visible = shining > 0
      if (shining) upload(points, shining * 8)
    },
    // (drawn once with nothing in it, so that the card has it ready)
    warm() {
      if (!lights_) {
        ray.fill(0, 0, ROW)
        fan.instanceCount = 1
        beams.visible = true
      }
      if (!shining) {
        point.fill(0, 0, 8)
        card.instanceCount = 1
        glints.visible = true
      }
      if (n) return
      at.fill(0, 0, ROW)
      geo.instanceCount = 1
      mesh.visible = true
    },
  }
})()
