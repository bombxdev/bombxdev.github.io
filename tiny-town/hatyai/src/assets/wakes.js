// ---- the wake: the water that a hull parts and draws along ----
// Whatever swims leaves the same pattern behind it, and it keeps up with the hull (Lord Kelvin worked it out): inside a
// wedge of 19.5 degrees on either side, short feathers run off aslant from the bow and low waves lie straight across,
// each wave as long as the speed says. Along the hull the water is pushed up at the bow and slides past the sides; behind
// the stern the two sides close again in a long smooth lane. A boat remembers the way its bow has come, and all of it is
// drawn on a ribbon laid along that way: so it bends where the boat has turned, and fades where it passed long ago.
const WAKES = 12, // so many ribbons at most, the nearest ones
  TRAIL = 34, // so many places of the way behind each
  FIELDS = 6 // what a boat remembers of a place: x, z, how fast it was, when, and how far along its way that is
const wakeMesh = (() => {
  const rows = TRAIL + 1,
    dots = WAKES * rows * 3,
    g = new T.BufferGeometry(),
    list = (n) => new T.BufferAttribute(new Float32Array(dots * n), n).setUsage(T.DynamicDrawUsage),
    idx = []
  g.setAttribute('position', list(3))
  g.setAttribute('aWay', list(4)) // behind the bow, across, along the whole way, how strong
  g.setAttribute('aHull', list(4)) // what the speed makes of the waves, the hull's length, half its width, foam (0 … 100) + how slim the wedge is
  g.setAttribute('aBack', list(2)) // the way back, as it lies there
  for (let w = 0; w < WAKES; w++)
    for (let r = 0; r + 1 < rows; r++)
      for (let c = 0; c < 2; c++) {
        const a = (w * rows + r) * 3 + c
        idx.push(a, a + 3, a + 1, a + 1, a + 3, a + 4)
      }
  g.setIndex(idx)
  g.setDrawRange(0, 0)
  const m = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    forceSinglePass: true,
    stencilWrite: true,
    stencilWriteMask: 0,
    stencilRef: 1,
    stencilFunc: T.NotEqualStencilFunc,
    uniforms: { uGrain: { value: grain }, uRipple: { value: ripples() }, uTime: waterClock, uTop: skyTint.top, uHaze: skyTint.haze, uSunAt: skyTint.sun, uDay: skyTint.day, uFog: { value: new T.Color() }, uNear: { value: 5 }, uFar: { value: 25 } },
    vertexShader: `attribute vec4 aWay, aHull; attribute vec2 aBack; uniform float uNear, uFar;
      varying vec4 vWay, vHull; varying vec2 vBack; varying vec3 vP; varying float vFog;
      void main() {
        vec4 p = modelViewMatrix * vec4(position, 1.0);
        vWay = aWay; vHull = aHull; vBack = aBack; vP = position; vFog = smoothstep(uNear, uFar, -p.z);
        gl_Position = projectionMatrix * p;
      }`,
    fragmentShader: `uniform sampler2D uGrain, uRipple; uniform vec3 uTop, uHaze, uSunAt, uFog; uniform float uDay, uTime;
      #include <fog_pars_fragment>
      #ifdef STREET
        ${POND}
      #endif
      varying vec4 vWay, vHull; varying vec2 vBack; varying vec3 vP; varying float vFog;
      float mirrors(vec3 look, vec3 N) { return 0.03 + 0.92 * pow(1.0 - clamp(dot(-look, N), 0.0, 1.0), 4.0); }
      // how a wave leans along its way: gently almost everywhere, steeply on both sides of its narrow crest
      float leans(float p) { return sin(p) * exp(2.4 * (cos(p) - 1.0)) * 2.5; }
      void main() {
        float k = vHull.x, L = vHull.y, w = vHull.z, foam = floor(vHull.w) / 100.0, slim = fract(vHull.w);
        float x = max(vWay.x, 0.002), y = abs(vWay.y), s = y / slim, r = max(s / x, 0.0004);
        // ---- the waves. Two of them meet at a place: one that runs along with the boat and one that runs off aslant.
        // (highest along the edge of the wedge; ripples too short to be seen are smoothed out)
        float d = 1.0 - 8.0 * r * r, q = sqrt(max(d, 0.0)),
          t1 = (1.0 - q) / (4.0 * r), t2 = (1.0 + q) / (4.0 * r), e1 = sqrt(1.0 + t1 * t1), e2 = sqrt(1.0 + t2 * t2),
          p1 = k * e1 * (x - s * t1), p2 = k * e2 * (x - s * t2),
          rough = 0.55 + 0.9 * texture2D(uGrain, vec2(vWay.z * 1.9 + 0.2, vWay.y * 2.3)).r,
          edge = smoothstep(-0.95, 0.25, d) * rough, wide = 1.0 / sqrt(0.6 + k * x * 0.11),
          a1 = 0.3 * wide * edge, a2 = (0.25 + 0.75 * exp(-2.2 * max(d, 0.0))) * wide * edge * exp(-k * e2 * e2 * 0.14 * w) * (1.0 - smoothstep(1.0, 2.4, fwidth(p2)));
        // ---- the water that slides along the hull: the lines of its flow part at the bow, hug the sides and close behind
        float f = clamp(x / L, 0.0, 1.0), m = abs(2.0 * f - 1.0), b = max(x - L, 0.0), closes = exp(-b / (L * 0.2)),
          side = w * (1.0 - (f < 0.5 ? 1.0 : 0.42) * pow(m, 2.4)) * closes, line = y - side,
          lane = w * (0.25 + 0.4 * closes) + b * 0.07,
          past = exp(-b / (L * 2.6)),
          flow = texture2D(uGrain, vec2(vWay.z * 0.2 / L, line * 0.36 / w + 0.1)).g * 0.6 + texture2D(uGrain, vec2(vWay.z * 0.47 / L + 0.37, line * 0.78 / w)).b * 0.4 - 0.5,
          hug = exp(-max(line, 0.0) / (0.42 * w + b * 0.06)) * past * smoothstep(0.0, L * 0.12, x),
          // (the little wave that the bow pushes up runs back along the side as one thin line)
          at = (line - w * (0.15 + 0.33 * f)) / (w * (0.1 + 0.16 * f)), lip = exp(-at * at) * (1.0 - smoothstep(0.35, 1.0, f)),
          calm = 1.0 - 0.7 * past * smoothstep(L * 0.9, L * 1.1, x) * (1.0 - smoothstep(lane, lane * 1.8, y));
        // how the water leans there: back along the way, and out from it
        vec2 lean = (-a1 * leans(p1 + 0.785) * vec2(1.0, -t1 / slim) / e1 - a2 * leans(p2 - 0.785) * vec2(1.0, -t2) / e2) * calm * 0.15
          + vec2(flow * hug * 0.24, flow * hug * 0.36 - at * lip * 0.2);
        vec2 back = normalize(vBack), over = vec2(-back.y, back.x) * sign(vWay.y), slope = (back * lean.x + over * lean.y) * vWay.w;
        // ---- what that does to the mirror (as in water.js): a slope that leans away shows the sky, one that leans to us the depth
        vec4 r1 = texture2D(uRipple, vP.xz * 1.9 + vec2(0.006, 0.019) * uTime) * 2.0 - 1.0, r2 = texture2D(uRipple, vP.xz * 4.3 + vec2(-0.021, 0.034) * uTime) * 2.0 - 1.0;
        vec2 own = r1.xy * 0.075 + r2.zw * 0.05;
        vec3 look = normalize(vP - cameraPosition), N0 = normalize(vec3(own.x, 1.0, own.y)), N1 = normalize(vec3(own.x - slope.x, 1.0, own.y - slope.y)), R = reflect(look, N1);
        R.y = abs(R.y);
        float F0 = mirrors(look, N0), F1 = mirrors(look, N1),
          glint = uDay * max(0.0, pow(max(dot(R, uSunAt), 0.0), 180.0) - pow(max(dot(reflect(look, N0), uSunAt), 0.0), 180.0)) * 1.4,
          bright = 0.4 * (1.0 - exp(-3.2 * max(F1 - F0, 0.0) / (1.0 - F0))), dark = 0.55 * max(1.0 - F1 / F0, 0.0);
        vec3 sky = mix(uHaze, uTop, 0.55 * sqrt(clamp(R.y * 1.25, 0.0, 1.0))), deep = vec3(0.03, 0.045, 0.03) * mix(0.35, 1.0, uDay);
        // white water behind a propeller (which hangs at the end of its long shaft), and where a fast bow breaks it
        float screw = b - 0.078, gone = clamp(screw / (L * 2.4), 0.0, 1.0),
          c = texture2D(uGrain, vec2(vWay.z * 7.0, vWay.y * 11.0)).b * 0.4 + texture2D(uGrain, vec2(vWay.z * 17.0 + 0.3, vWay.y * 29.0)).r * 0.3 + (flow + 0.5) * 0.3,
          broad = w * 0.3 + max(screw, 0.0) * 0.1,
          churn = foam * vWay.w * (0.72 * (1.0 - smoothstep(broad * 0.3, broad * 1.5, y)) * (1.0 - gone) * smoothstep(0.0, 0.014, screw) * smoothstep(0.3 + 0.2 * gone, 0.72 + 0.12 * gone, c)
            + 0.42 * lip * smoothstep(-0.05, 0.22, flow) + 0.1 * hug * smoothstep(0.06, 0.26, flow));
        bright += glint;
        float a = bright + dark + churn;
        a *= 1.0 - vFog;
        if (a < 0.006) discard;
        vec3 white = mix(uTop * 0.5 + 0.1, vec3(0.84, 0.88, 0.87), uDay);
        #ifdef STREET
          // (what is mirrored there: the sky, or the house that stands before it)
          sky = skyTone(normalize(vec3(R.x, max(R.y, 0.0), R.z)));
          if (uPondOn > 0.0) sky = mix(sky, pond(vP, normalize(vec3(R.x, max(R.y, 0.02), R.z)), 0.5, 0.02, sky).rgb, uPondOn);
          deep = ${MURK} * (uSkyInk * 0.7 + uSunInk * 0.2);
          white = vec3(0.74, 0.78, 0.76) * (uSkyInk * 0.8 + uSunInk * 0.45);
        #endif
        gl_FragColor = vec4(mix((sky * bright + deep * dark + white * churn + vec3(1.0, 0.93, 0.78) * glint * 0.3) / max(bright + dark + churn, 0.001), uFog, vFog), min(a, 0.86));
        #include <colorspace_fragment>
      }`,
  })
  const mesh = new T.Mesh(g, m)
  mesh.frustumCulled = mesh.visible = false
  mesh.renderOrder = 11
  scene.add(mesh)
  return mesh
})()
const wakesNow = []
// (living hulls: half their length and width; `still` = no propeller)
const SWIMMER = { long: 0.026, wide: 0.0078, still: true, ink: 0.6 },
  LIZARD = { long: 0.022, wide: 0.0036, still: true, ink: 0.8 },
  DUCK = { long: 0.0062, wide: 0.0032, still: true, ink: 0.75 }
// called for everything that swims, once a picture. v: how fast it goes (backwards: less than nothing), hull: { long, wide,
// paddle }, half its size
function wake(b, x, z, h, v, dt, hull = b.unit.kind) {
  const speed = Math.abs(v),
    w = (b.wake ||= { n: 0, go: 1, fast: 0, way: 0, at: new Float32Array(TRAIL * FIELDS), hull, x: 0, z: 0, seen: 0 }),
    { at } = w
  w.fast += (speed - w.fast) * (1 - Math.exp(-(speed > w.fast ? 2.4 : 1.1) * dt))
  if (speed < 0.006 && !w.n) return
  // (its other end goes ahead now, or it was put somewhere else)
  const go = v < 0 ? -1 : 1
  if ((go !== w.go && speed > 0.012) || time - w.seen > 0.5) (w.n = 0), (w.go = go), (w.fast = speed)
  w.seen = time
  w.hull = hull
  w.x = x + cos(h) * hull.long * 0.97 * w.go
  w.z = z - sin(h) * hull.long * 0.97 * w.go
  w.h = w.go > 0 ? h : h + PI
  const gap = hull.long * 0.27,
    far = w.n ? hypot(w.x - at[0], w.z - at[1]) : Infinity
  if (far > 0.6) w.n = 0
  if (far > gap && speed > 0.004) {
    at.copyWithin(FIELDS, 0, (TRAIL - 1) * FIELDS)
    w.way += w.n ? far : 0
    at.set([w.x, w.z, speed, time, w.way, 0], 0)
    w.n = min(TRAIL, w.n + 1)
  }
  while (w.n && time - at[(w.n - 1) * FIELDS + 3] > 11) w.n--
  if (w.n) wakesNow.push(w)
  if (hull.paddle || hull.still) return
  // (what the propeller throws up)
  const u = -(hull.long + 0.092) * w.go
  if (speed > 0.15) for (let i = 0; i < 3; i++) drop(x + cos(h) * u, LEVEL + 0.002, z - sin(h) * u, -cos(h) * 0.05 + either(0.03), 0.05 + Math.random() * speed * 0.32, sin(h) * 0.05 + either(0.03), 0.0024 + Math.random() * 0.0024)
}
// all of them onto their ribbons (once a picture, when everything has moved)
function layWakes() {
  const g = wakeMesh.geometry,
    { position, aWay, aHull, aBack } = g.attributes,
    [fx, fz] = focus || [0, 0]
  if (wakesNow.length > WAKES) wakesNow.sort((p, q) => hypot(p.x - fx, p.z - fz) - hypot(q.x - fx, q.z - fz)).length = WAKES
  let i = 0
  for (const w of wakesNow) {
    const { at, n, hull } = w,
      { long, wide } = hull,
      // how close the waves follow each other at this speed (the slower, the closer; never longer than its hull makes them);
      // so fast that it leaves its waves behind, the wedge gets narrower
      k = max((9.8 * LEN) / max(w.fast, 0.004) ** 2, (2 * PI) / (long * 0.8)),
      // (as strong as it ever gets at a fifth of the speed at which its own wave is as long as the hull)
      brisk = 0.2 * Math.sqrt(9.8 * LEN * 2 * long),
      slim = clamp((0.5 * Math.sqrt(9.8 * LEN * 2 * long)) / max(w.fast, 1e-4), 0.36, 0.98),
      foam = hull.paddle || hull.still ? 0 : clamp((w.fast - 0.03) * 9, 0, 1),
      full = hull.ink ?? 1,
      dim = 1 - smoothstep((hypot(w.x - fx, w.z - fz) - 4.2) / 1.6)
    let s = 0,
      px = w.x,
      pz = w.z,
      ux = cos(w.h),
      uz = -sin(w.h)
    for (let r = 0; r <= TRAIL; r++) {
      const j = min(r, n) - 1,
        x = j < 0 ? w.x : at[j * FIELDS],
        z = j < 0 ? w.z : at[j * FIELDS + 1],
        dx = px - x,
        dz = pz - z,
        l = hypot(dx, dz)
      if (l > 1e-5) {
        // (the way it was heading here, between this piece and the next)
        const e = j >= 0 && j + 1 < n ? [x - at[(j + 1) * FIELDS], z - at[(j + 1) * FIELDS + 1]] : [dx, dz],
          m = hypot(e[0], e[1]) || 1
        ux = dx / l + e[0] / m
        uz = dz / l + e[1] / m
        const q = hypot(ux, uz) || 1
        ux /= q
        uz /= q
      }
      s += l
      px = x
      pz = z
      const was = j < 0 ? w.fast : at[j * FIELDS + 2],
        age = j < 0 ? 0 : time - at[j * FIELDS + 3],
        way = j < 0 ? (n ? at[4] + hypot(w.x - at[0], w.z - at[1]) : 0) : at[j * FIELDS + 4],
        // (its end fades, and so does all that is long ago)
        ink = full * dim * min(1, (was / brisk) ** 2) * Math.exp(-age / 4.5) * (1 - smoothstep((r / TRAIL - 0.55) / 0.45)),
        half = wide * 1.9 + 0.44 * slim * s
      for (let c = -1; c <= 1; c++, i++) {
        position.array[i * 3] = x - uz * half * c
        position.array[i * 3 + 1] = LEVEL + 0.0005
        position.array[i * 3 + 2] = z + ux * half * c
        aWay.array[i * 4] = s
        aWay.array[i * 4 + 1] = half * c
        aWay.array[i * 4 + 2] = way
        aWay.array[i * 4 + 3] = ink
        aBack.array[i * 2] = -ux
        aBack.array[i * 2 + 1] = -uz
        aHull.array[i * 4] = k
        aHull.array[i * 4 + 1] = long * 1.94
        aHull.array[i * 4 + 2] = wide
        aHull.array[i * 4 + 3] = Math.round(foam * 100) + slim
      }
    }
  }
  g.setDrawRange(0, wakesNow.length * TRAIL * 12)
  wakeMesh.visible = wakesNow.length > 0
  wakesNow.length = 0
  if (!wakeMesh.visible) return
  upload(position, i * 3)
  upload(aWay, i * 4)
  upload(aHull, i * 4)
  upload(aBack, i * 2)
  if (scene.fog) {
    const { uFog, uNear, uFar } = wakeMesh.material.uniforms
    uFog.value.copy(scene.fog.color)
    uNear.value = scene.fog.near
    uFar.value = scene.fog.far
  }
}
