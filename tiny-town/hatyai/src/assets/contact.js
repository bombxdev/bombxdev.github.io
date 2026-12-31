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
    begin() {
      n = 0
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
    },
    // (drawn once with nothing in it, so that the card has it ready)
    warm() {
      if (n) return
      at.fill(0, 0, ROW)
      geo.instanceCount = 1
      mesh.visible = true
    },
  }
})()
