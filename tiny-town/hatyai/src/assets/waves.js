// ---- what happens on the water: rings, foam, the wake of a boat, and drops that fly ----
// Flat patches that lie on the surface, one instance each: they spread, drift and fade. kind 0: a ring that grows; 1: foam;
// 2: a whirl, as the blade of a paddle leaves it (what a hull does to the water: wakes.js)
const PATCHES = 420,
  patches = []
const patchMesh = (() => {
  const g = new T.InstancedBufferGeometry(),
    list = (n) => new T.InstancedBufferAttribute(new Float32Array(PATCHES * n), n).setUsage(T.DynamicDrawUsage)
  g.setAttribute('position', new T.BufferAttribute(new Float32Array([-1, 0, -1, -1, 0, 1, 1, 0, 1, 1, 0, -1]), 3))
  g.setIndex([0, 1, 2, 0, 2, 3])
  g.setAttribute('aPlace', list(4)) // x, y, z, its angle
  g.setAttribute('aShape', list(4)) // half as long, half as wide, kind, a number of its own
  g.setAttribute('aInk', list(2)) // how strong it is, how far on in its life
  g.instanceCount = 0
  const m = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    forceSinglePass: true,
    stencilWrite: true,
    stencilWriteMask: 0,
    stencilRef: 1,
    stencilFunc: T.NotEqualStencilFunc,
    uniforms: { uGrain: { value: grain }, uTop: skyTint.top, uDay: skyTint.day, uFog: { value: new T.Color() }, uNear: { value: 5 }, uFar: { value: 25 } },
    vertexShader: `attribute vec4 aPlace, aShape; attribute vec2 aInk; uniform float uNear, uFar;
      varying vec2 vAt; varying vec4 vShape; varying vec2 vInk; varying float vFog;
      void main() {
        float c = cos(aPlace.w), s = sin(aPlace.w);
        vec2 q = position.xz * aShape.xy;
        vec4 p = modelViewMatrix * vec4(aPlace.x + q.x * c + q.y * s, aPlace.y, aPlace.z - q.x * s + q.y * c, 1.0);
        vAt = position.xz; vShape = aShape; vInk = aInk; vFog = smoothstep(uNear, uFar, -p.z);
        gl_Position = projectionMatrix * p;
      }`,
    fragmentShader: `${PLAINLY}uniform sampler2D uGrain; uniform vec3 uTop, uFog; uniform float uDay;
      varying vec2 vAt; varying vec4 vShape; varying vec2 vInk; varying float vFog;
      void main() {
        float r = length(vAt), a = 0.0, pale = 1.0;
        if (vShape.z < 0.5) {
          // two ripples, one after the other, bright on their crest and dark in the trough behind it
          float w = 0.09 + 0.05 * vInk.y, x1 = (r - 0.82) / w, x2 = (r - 0.5) / w,
            h1 = 2.33 * x1 * exp(-x1 * x1), h2 = 1.4 * x2 * exp(-x2 * x2) * smoothstep(0.1, 0.4, vInk.y), h = h1 + h2;
          a = abs(h) * (h < 0.0 ? 0.7 : 1.0);
          pale = step(0.0, h);
        } else if (vShape.z < 1.5) {
          vec2 q = vAt * vShape.xy;
          float g = texture2D(uGrain, q * 9.0 + vShape.w * vec2(3.7, 8.1)).g * 0.6 + texture2D(uGrain, q * 23.0 + vShape.w * vec2(5.3, 1.9)).b * 0.4;
          a = smoothstep(0.42 + 0.2 * vInk.y, 0.62 + 0.2 * vInk.y, g + (0.22 - 0.45 * r)) * (1.0 - smoothstep(0.7, 1.0, r));
        } else {
          // two arms wound round a hollow, turning ever more slowly
          float t = atan(vAt.y, vAt.x) * (vShape.w > 0.5 ? 1.0 : -1.0), arm = sin(t + 6.0 * sqrt(r) - 4.0 * sqrt(vInk.y));
          a = mix(0.55, 0.2 + 0.6 * abs(arm), smoothstep(0.0, 0.35, r)) * smoothstep(1.0, 0.2, r);
          pale = smoothstep(-0.2, 0.9, arm) * smoothstep(0.1, 0.4, r) * 0.8;
        }
        a *= vInk.x * (1.0 - vFog);
        if (a < 0.01) discard;
        vec3 lit = mix(uTop * 0.5 + 0.1, vec3(0.9, 0.93, 0.9), uDay), dark = vec3(0.03, 0.045, 0.03);
        gl_FragColor = vec4(mix(mix(dark, lit, vShape.z > 0.5 && vShape.z < 1.5 ? 1.0 : pale), uFog, vFog), a);
        #include <colorspace_fragment>
      }`,
  })
  const mesh = new T.Mesh(g, m)
  mesh.frustumCulled = mesh.visible = false
  mesh.renderOrder = 12
  scene.add(mesh)
  return mesh
})()
// base: how high the water stands (0: the waters of the plain)
function patch(kind, x, z, l, w, o) {
  if (patches.length >= PATCHES) patches.shift()
  patches.push({ kind, x, z, y: LEVEL + 0.0006, a: 0, l, w, wider: 0, longer: 0, vx: 0, vz: 0, life: 1, age: 0, ink: 0.5, seed: Math.random(), ...o })
}
const ring = (x, z, size, life = 1.6, ink = 0.4) => patch(0, x, z, size * 0.25, size * 0.25, { life, ink, longer: (size * 1.6) / life, wider: (size * 1.6) / life }),
  foam = (x, z, size, life = 1.6, ink = 0.6, o) => patch(1, x, z, size, size, { a: Math.random() * 6, life, ink, longer: (size * 0.7) / life, wider: (size * 0.7) / life, ...o })
// a whirl that drifts off
const whirl = (x, z, size, vx, vz, life, ink) => patch(2, x, z, size * 0.6, size * 0.6, { a: Math.random() * 6, vx, vz, longer: (size * 0.5) / life, wider: (size * 0.5) / life, life, ink })
// a drop: falls back into the water
function drop(x, y, z, vx, vy, vz, size, ink = 0.75) {
  mote(x, y, z, vx, vy, vz, size, 0xdfe9e6, 2.5, 0.4, ink)
  Object.assign(motes.at(-1), { floor: LEVEL, wet: true })
}
const spray = (x, z, up, n) => {
  for (let i = 0; i < n; i++) drop(x + either(0.004), LEVEL + 0.001, z + either(0.004), either(up * 0.4), up * (0.6 + Math.random() * 0.6), either(up * 0.4), 0.0022 + Math.random() * 0.003)
}
// something falls in. hard: 0 .. 1.3 (a pebble .. a car at speed), wide: how big it is
function splash(x, z, hard, wide = 0.02) {
  const n = Math.round(8 + hard * 70)
  for (let i = 0; i < n; i++) {
    const a = Math.random() * 2 * PI,
      r = wide * (0.3 + Math.random() * 0.7),
      up = (0.06 + 0.2 * hard) * (0.35 + Math.random() * 0.75),
      out_ = (0.02 + 0.09 * hard) * (0.3 + Math.random() * 0.8)
    drop(x + cos(a) * r, LEVEL + 0.002, z + sin(a) * r, cos(a) * out_, up, sin(a) * out_, 0.003 + Math.random() * (0.004 + 0.009 * hard), 0.8)
  }
  ring(x, z, wide * 1.6 + 0.03, 1.5, 0.5)
  ring(x, z, wide * 3 + 0.05, 2.6, 0.42)
  if (hard > 0.12) for (let i = 0; i < 4 + hard * 8; i++) foam(x + either(wide), z + either(wide), wide * (0.4 + Math.random() * 0.4) + 0.01, 1.8 + Math.random() * 1.6, 0.75)
  plop(hard, x, z)
}
// (the sound of it: drive.js)
let plop = () => {}
// once a frame
function stir(dt) {
  const g = patchMesh.geometry,
    { aPlace, aShape, aInk } = g.attributes
  let n = 0
  for (let i = 0; i < patches.length; i++) {
    const p = patches[i]
    p.age += dt
    if (p.age > p.life) continue
    patches[n] = p
    p.x += p.vx * dt
    p.z += p.vz * dt
    p.l += p.longer * dt
    p.w += p.wider * dt
    const f = p.age / p.life
    aPlace.array.set([p.x, p.y, p.z, p.a], n * 4)
    aShape.array.set([p.l, p.w, p.kind, p.seed], n * 4)
    aInk.array.set([p.ink * min(1, f * 9) * (1 - f) * (p.kind === 1 ? 1 : 1 - f * 0.4), f], n * 2)
    n++
  }
  patches.length = n
  g.instanceCount = n
  patchMesh.visible = n > 0
  upload(aPlace, n * 4)
  upload(aShape, n * 4)
  upload(aInk, n * 2)
  if (scene.fog) {
    const { uFog, uNear, uFar } = patchMesh.material.uniforms
    uFog.value.copy(scene.fog.color)
    uNear.value = scene.fog.near
    uFar.value = scene.fog.far
  }
}
