// ---- how the driver sees the town: light, air and camera ----
// The map is a model on a table, lit evenly, and stays so. For whoever drives or walks through the town the same
// materials are lit as it is out of doors: a sun many times brighter than the sky, blue light from the sky and warm light
// thrown back by the ground. That is far more than a screen can show, so the picture is first taken on a film (a render
// target that holds four times as bright as white) and then developed: exposure, glow, a curve like that of a good camera,
// sharpness. Everything in here is only there for the drive: a material gets a second program for it, in which STREET is
// defined, and the first one is what it always was.
// The sun of the drive stands lower than the one over the map: longer shadows, and the fronts of the houses take shape
// the layers of the texture that holds what things are made of (stuff.js)
const STUFF = { asphalt: 0, concrete: 1, earth: 2, grass: 3, bark: 4, metal: 5, cracks: 6, leaves: 7 }
const SUN_WAY = new T.Vector3(-36, 47, 28).normalize()
// (at the head of a small shader of its own, whose colours are meant as one sees them)
const PLAINLY = '#ifdef STREET\nuniform float uPlain;\n#define PLAIN\n#endif\n'
const optic = {
  // where the sun stands, its light, the light of the open sky, and what sunny ground throws back
  uSunWay: { value: new T.Vector3(0, 1, 0) },
  uSunInk: { value: new T.Vector3() },
  uSkyInk: { value: new T.Vector3() },
  uGroundInk: { value: new T.Vector3() },
  // the sky itself: overhead, along the horizon, round the sun; what a mirror sees of the ground
  uSkyTop: { value: new T.Vector3() },
  uSkyEdge: { value: new T.Vector3() },
  uSunGlow: { value: new T.Vector3() },
  uGlowWay: { value: new T.Vector3(0, 1, 0) }, // (in the evening that lies where the sun went down)
  uFloorInk: { value: new T.Vector3() },
  // the houses, trees and streets as a mirror sees them (mirrors.js): where they were taken; w: one as soon as there are any
  uMirror: { value: null },
  uMirrorAt: { value: new T.Vector4() },
  // what the water before you mirrors: a picture of the banks, how to find a place on it, and how much of it there is (0: none)
  uPond: { value: null },
  uPondM: { value: new T.Matrix4() },
  uPondOn: { value: 0 },
  // the way through a dot of the film, one unit deep: the corner of the picture, and one dot to the right and up
  uRay: { value: new T.Vector3() },
  uRayX: { value: new T.Vector3() },
  uRayY: { value: new T.Vector3() },
  // the air: how much of it a unit of way holds, and between which distances everything ends in it. w above nought: the eye
  // is under water, and that is all there is to be seen (uDeepInk)
  uAir: { value: new T.Vector4(0.01, 14, 25, 0) },
  uDeepInk: { value: new T.Vector3() },
  // the sun's shadows (shades.js): three maps, where they lie as seen from the eye (along the axes U and V that span them,
  // and towards the sun), one over half their size, and the size of a dot
  uShadeNear: { value: null },
  uShadeMid: { value: null },
  uShadeWide: { value: null },
  uShadeAt: { value: [0, 1, 2].map(() => new T.Vector3()) },
  uShadeBy: { value: [0, 1, 2].map(() => new T.Vector3(1, 1, 1)) },
  uShadeSoft: { value: 1 },
  // what things are made of, seen from close by (stuff.js)
  uStuff: { value: null },
  // the light that comes from all around (bounce.js): where its picture begins, and one over its size
  uField: { value: null },
  uFieldAt: { value: new T.Vector3(0, 0, 0.05) },
  uWallInk: { value: new T.Vector3() }, // (what a sunny wall throws back)
  // in the evening: how bright a street lamp is (nought by day), and the head lamps of your own vehicle: where they are, half
  // the way between the two (w; below nought: they are off), and which way they shine
  uLampInk: { value: 0 },
  uBeam: { value: new T.Vector4(0, 0, 0, -1) },
  uBeamWay: { value: new T.Vector3(1, 0, 0) },
  uSunU: { value: new T.Vector3() },
  uSunV: { value: new T.Vector3() },
  // what has a colour of its own and no light on it (lines, marks): so bright
  uPlain: { value: 1 },
}
// true while the driver's picture is drawn, and while its programs are made
let street = false
// Whoever has simpler shapes for the shadows than for the picture puts them on in here (shades.js): called with 0 before the
// sharp map is drawn, with 1 before that of the street, and with -1 when they are done
const CASTS = []
const FILM = 4 // the brightest the film can hold
{
  // (three.js calls this for each program of a material, just before the material's own changes to it)
  T.Material.prototype.onBuild = function (_, sh) {
    if (!street) return
    sh.defines = { ...sh.defines, STREET: '' }
    if ((this.isMeshBasicMaterial || this.isPointsMaterial || this.isSpriteMaterial || this.isLineBasicMaterial) && !this.userData.lit) sh.defines.PLAIN = ''
    Object.assign(sh.uniforms, optic)
  }
  const chunk = T.ShaderChunk,
    // (the map keeps the piece as it was)
    forStreet = (name, code) => (chunk[name] = `#ifdef STREET\n${code}\n#else\n${chunk[name]}\n#endif`)
  // the clear sky in a direction (length 1): deep blue overhead, bright towards the horizon and round the sun. And the same
  // as a surface mirrors it that is not quite smooth, with the ground below the horizon
  forStreet('fog_pars_fragment', `
  uniform vec3 uSunWay, uGlowWay, uSkyTop, uSkyEdge, uSunGlow, uFloorInk, uRay, uRayX, uRayY, uDeepInk;
  uniform vec4 uAir;
  uniform float uPlain;
  vec3 skyTone(vec3 d) {
    float q = 1.0 - clamp(d.y, 0.0, 1.0), s = max(dot(d, uGlowWay), 0.0), a = s * s, b;
    a *= a;
    b = a * a;
    b *= b;
    return mix(uSkyTop, uSkyEdge, q * q * q * 0.86 + 0.14 * q) + uSunGlow * (0.55 * a * (0.25 + 0.75 * q * q) + 0.6 * b * b);
  }
  vec3 mirrorTone(vec3 d, float dull) {
    float edge = 0.04 + 0.3 * dull;
    return mix(uFloorInk, skyTone(normalize(vec3(d.x, max(d.y, 0.02), d.z))), smoothstep(-edge, edge, d.y));
  }
  // and with the town in it: seen from the place P, in the direction d. The pictures of it were taken where you are, and what
  // stands in them is taken to be three units off: so a window across the street mirrors its own side of it
  uniform samplerCube uMirror;
  uniform vec4 uMirrorAt;
  vec4 mirrorWay(vec3 P, vec3 d) {
    vec3 c = P - uMirrorAt.xyz;
    float b = dot(c, d), q = dot(c, c) - 9.0;
    vec3 w = q < 0.0 ? normalize(c + d * (sqrt(b * b - q) - b)) : d;
    return vec4(w, length(max(abs(dFdx(w)), abs(dFdy(w)))) * float(textureSize(uMirror, 0).x) * 0.5);
  }
  vec3 mirrorSeen(vec4 way, vec3 d, float dull) {
    vec4 m = textureLod(uMirror, way.xyz, max(log2(max(way.w, 0.01)), 9.0 * sqrt(max(dull - 0.03, 0.0)) * (1.0 - 0.3 * dull)));
    vec3 seen = m.rgb / max(m.a, 0.004);
    return mix(mirrorTone(d, dull), seen * seen * ${FILM.toFixed(1)}, m.a * uMirrorAt.w);
  }
  vec3 mirrorAt(vec3 P, vec3 d, float dull) { return mirrorSeen(mirrorWay(P, d), d, dull); }
  #ifdef USE_FOG
    varying float vFogDepth;
    // Close by the air is clear. Far off it takes on the colour of the sky behind, and before the town ends it hides it
    vec3 airy(vec3 c) {
      vec3 ray = uRay + gl_FragCoord.x * uRayX + gl_FragCoord.y * uRayY;
      float slant = length(ray), far = vFogDepth * slant, end = clamp((far - uAir.y) / (uAir.z - uAir.y), 0.0, 1.0);
      if (uAir.w > 0.0) return mix(uDeepInk, c, exp(-uAir.w * far));
      float air = 1.0 - exp(-uAir.x * far) * (1.0 - end * end * (3.0 - 2.0 * end));
      vec3 d = ray / slant;
      return mix(c, skyTone(normalize(vec3(d.x, max(d.y, 0.0) * end, d.z))), air);
    }
  #endif`)
  forStreet('fog_fragment', '')
  forStreet('lights_pars_begin', `
  #define LIT
  uniform bool receiveShadow;
  uniform vec3 uSunInk, uSkyInk, uGroundInk, uWallInk, uFieldAt, uBeamWay;
  uniform vec4 uBeam;
  uniform float uLampInk;
  uniform highp sampler3D uField;
  // what a material may say of itself before the light falls on it: how smooth it is (0 like chalk, 1 like glass), how much
  // it mirrors when you look at it squarely (stone, paint and water 0.04, metal far more), how open it lies to the sky (a
  // joint, a crack: less), and how much light comes through it from behind (leaves, cloth)
  float gloss = 0.12, sheen = 0.03, cave = 1.0, thin = 0.0, veil = 1.0; // (veil: how much of the sun its own unevenness lets through)
  vec3 gleam = vec3(0.0), tinge = vec3(1.0); // (tinge: what metal throws back has the colour of the metal)
  // and which way its little unevennesses tilt it (in the directions of the town). They come from the close-ups of stuff.js
  uniform highp sampler2DArray uStuff;
  vec3 bump = vec3(0.0);
  // (what lies under water is reached by the sun as is the surface over it: so far off is that)
  vec3 aside = vec3(0.0);
  // (skin: light goes in and comes out again a little further on, past the edge of the shade, and of this colour)
  vec3 flush_ = vec3(0.0);
  const mat2 ASKEW = mat2(0.8, -0.6, 0.6, 0.8);
  // flat ground of stuff number k, f tiles to a unit (a multiple of 25), laid twice, the second time larger and askew, so
  // that no pattern shows: which way it tilts, how light it is (1: as the thing itself), and how high
  vec4 flatStuff(vec2 P, float k, float f, float mean) {
    vec2 Q = (P - floor(cameraPosition.xz)) * f;
    vec4 a = texture(uStuff, vec3(Q, k)), b = texture(uStuff, vec3(ASKEW * Q * 0.4, k));
    return vec4(a.xy * 2.0 - 1.0 + (b.xy * 2.0 - 1.0) * ASKEW * 0.6, a.z / mean * mix(1.0, b.z / mean, 0.55), a.w);
  }
  uniform highp sampler2DShadow uShadeNear, uShadeMid, uShadeWide;
  uniform vec3 uShadeAt[3], uShadeBy[3], uSunU, uSunV;
  uniform float uShadeSoft;
  // a 3 x 3 tent out of four reads that the graphics card smooths itself
  float shadeRead(highp sampler2DShadow map, vec3 c) {
    if (uShadeSoft < 0.5) return textureLod(map, c, 0.0);
    vec2 size = vec2(textureSize(map, 0)), uv = c.xy * size, base = floor(uv + 0.5), f = uv + 0.5 - base;
    base -= 0.5;
    vec2 w0 = 3.0 - 2.0 * f, w1 = 1.0 + 2.0 * f;
    vec2 p0 = (base + (2.0 - f) / w0 - 1.0) / size, p1 = (base + f / w1 + 1.0) / size;
    return (w0.x * w0.y * textureLod(map, vec3(p0, c.z), 0.0) + w1.x * w0.y * textureLod(map, vec3(p1.x, p0.y, c.z), 0.0)
      + w0.x * w1.y * textureLod(map, vec3(p0.x, p1.y, c.z), 0.0) + w1.x * w1.y * textureLod(map, vec3(p1, c.z), 0.0)) / 16.0;
  }
  // where a place lies on one of the maps: x and y, how deep, and how near to its edge (1)
  vec4 shadeSpot(int k, vec3 q, vec3 n, float slope) {
    vec3 by = uShadeBy[k], a = q + n * by.z * slope - uShadeAt[k];
    a.xy *= by.xy;
    return vec4(a.xy * 0.5 + 0.5, 0.5 - (a.z + by.z * 0.35) / 64.0, max(abs(a.x), abs(a.y)));
  }
  // what lies around a place (bounce.js): open sky, sunny ground, sunny walls. Read a few metres in front of the surface;
  // far from you nothing is known of it, and all is as if half open
  vec4 around(vec3 P, vec3 N) {
    vec3 q = P + N * vec3(0.1, 0.03, 0.1);
    vec2 a = (q.xz - uFieldAt.xy) * uFieldAt.z, e = abs(a - 0.5);
    float edge = clamp((0.5 - max(e.x, e.y)) * 16.0, 0.0, 1.0);
    return mix(uLampInk > 0.0 ? vec4(0.75, 0.07, 0.055, 0.04) : vec4(0.75, 0.6, 0.1, 0.0), texture(uField, vec3(a, (log2(max(q.y - 0.02, 0.0) * 10.0 + 1.0) + 0.5) * 0.25)), edge);
  }
  // the light of your own head lamps: wide and low, brightest just below the line they are aimed at, hardly any above it
  vec3 beam(vec3 P, vec3 N) {
    vec3 L = P - uBeam.xyz;
    float ahead = dot(L, uBeamWay);
    if (ahead < 0.001) return vec3(0.0);
    vec3 side = normalize(vec3(-uBeamWay.z, 0.0, uBeamWay.x)), off = L - uBeamWay * ahead;
    float x = max(abs(dot(off, side)) - uBeam.w, 0.0) / ahead, y = off.y / ahead, d = dot(L, L);
    float low = 1.0 - smoothstep(-0.022, 0.012, y), down = y / 0.075, e = exp(-x * x * 5.0) * mix(0.05, 1.0 / (1.0 + down * down), low);
    float face = max(-dot(N, L) / sqrt(d), 0.0);
    // (the street lies almost along the light, and still throws it back: its stones stand up)
    return vec3(1.0, 0.95, 0.84) * min(e * (0.85 * sqrt(face) + 0.15 * face) * 0.85 / (d + 0.03), 1.5);
  }
  // how much of the sun reaches a place: R from the eye to it, N its normal
  float sunlit(vec3 R, vec3 N) {
    vec3 q = vec3(dot(R, uSunU), dot(R, uSunV), dot(R, uSunWay)), n = vec3(dot(N, uSunU), dot(N, uSunV), dot(N, uSunWay));
    float slope = 0.5 + 1.6 * (1.0 - clamp(n.z, 0.0, 1.0)), lit = 1.0, part = 0.0;
    vec4 a = shadeSpot(0, q, n, slope);
    if (a.w < 1.0) {
      lit = shadeRead(uShadeNear, a.xyz);
      if (uShadeSoft > 0.5) lit = clamp(lit * 1.7 - 0.35, 0.0, 1.0);
      part = min((1.0 - a.w) * 14.0, 1.0);
      if (part >= 1.0) return lit;
    }
    float next = 1.0, share = 0.0;
    a = shadeSpot(1, q, n, slope);
    if (a.w < 1.0) {
      next = shadeRead(uShadeMid, a.xyz);
      share = min((1.0 - a.w) * 14.0, 1.0);
    }
    if (share < 1.0) {
      a = shadeSpot(2, q, n, slope);
      if (a.w < 1.0) next = mix(mix(1.0, shadeRead(uShadeWide, a.xyz), min((1.0 - a.w) * 8.0, 1.0)), next, share);
    }
    return mix(next, lit, part);
  }`)
  forStreet('lights_fragment_begin', `
  vec3 geometryPosition = -vViewPosition, geometryNormal = normal, geometryViewDir = normalize(vViewPosition), geometryClearcoatNormal = vec3(0.0), irradiance = vec3(0.0);
  {
    mat3 turn = mat3(viewMatrix);
    vec3 P = cameraPosition - vViewPosition * turn, N = normalize(normal * turn + bump), V = geometryViewDir * turn;
    // the sun
    float facing = dot(N, uSunWay), sunny = 1.0;
    if (uSunInk.x <= 0.0) facing = 0.0;
    else if (receiveShadow && (facing > 0.0 || thin > 0.0)) sunny = sunlit(P - cameraPosition + aside, facing > 0.0 ? N : -N);
    sunny *= veil;
    reflectedLight.directDiffuse += material.diffuseColor * uSunInk * sunny * (max(facing, 0.0) + thin * max(-facing, 0.0));
    if (flush_.x > 0.0) {
      float soft = max((facing + 0.42) / 1.42, 0.0);
      reflectedLight.directDiffuse += material.diffuseColor * flush_ * uSunInk * sunny * max(soft * soft - max(facing, 0.0), 0.0);
    }
    // the open sky, the ground (sunny or not) and the sunny walls across the street
    float up = 0.5 + 0.5 * N.y;
    vec4 near = around(P, N);
    if (uLampInk > 0.0) {
      vec3 lamps = near.yzw * uLampInk * (0.62 + 0.38 * N.y);
      if (uBeam.w >= 0.0) lamps += beam(P, N);
      // (and where the sun went down the sky still glows)
      float west = 0.5 + 0.5 * dot(N, uGlowWay);
      reflectedLight.indirectDiffuse += material.diffuseColor * cave * (lamps + uWallInk * near.x * west * west);
      near.yz = vec2(0.5, 0.0);
    }
    reflectedLight.indirectDiffuse += material.diffuseColor * cave * (uSkyInk * near.x * up + (uGroundInk * near.y + uSkyInk * near.x * 0.2) * (1.0 - up) + uWallInk * near.z * (0.55 - 0.45 * dot(N, vec3(uSunWay.x, 0.0, uSunWay.z)) * 1.45));
    // what gleams: the more, the flatter you look along it
    float edge = 1.0 - max(dot(N, V), 0.0), rough = max(1.0 - gloss, 0.04), rim = edge * edge;
    rim *= rim * edge;
    float F = sheen + (max(gloss, sheen) - sheen) * rim;
    // (on what is as dull as plaster nothing is to be made out: sky above, ground below)
    vec3 back = reflect(-V, N);
    vec4 way = mirrorWay(P, back);
    gleam = (gloss > 0.18 ? mirrorSeen(way, back, rough) : mix(uFloorInk, uSkyEdge, smoothstep(-0.3, 0.3, back.y))) * F * cave * mix(0.25 + 0.75 * near.x, 1.0, gloss * gloss * 0.7);
    if (facing > 0.0) {
      vec3 H = normalize(V + uSunWay);
      float a = rough * rough, nh = max(dot(N, H), 0.0), lh = max(dot(uSunWay, H), 0.1), q = nh * nh * (a * a - 1.0) + 1.0;
      gleam += uSunInk * sunny * facing * min(a * a / (q * q) * 0.25 / (lh * lh), 40.0) * F;
    }
    gleam *= tinge;
  }`)
  forStreet('opaque_fragment', chunk.opaque_fragment + '\n#ifdef LIT\n  gl_FragColor.rgb += gleam;\n#endif')
  forStreet('colorspace_fragment', `
  #ifdef PLAIN
    gl_FragColor.rgb *= uPlain;
  #endif
  #ifdef USE_FOG
    gl_FragColor.rgb = airy(gl_FragColor.rgb);
  #endif
  gl_FragColor.rgb = sqrt(max(gl_FragColor.rgb, 0.0) * ${(1 / FILM).toFixed(4)});`)
}
// ---- day and dusk ----
// far: where the town ends for the camera. (skyTint, the same sky for the materials that mirror it themselves, facade.js)
function weather(evening, far, sunWay) {
  const v = (name, x, y, z) => optic[name].value.set(x, y, z)
  optic.uSunWay.value.copy(sunWay)
  if (evening) {
    // (the sun is gone: no more shadows, but the sky glows where it went down)
    v('uSunInk', 0, 0, 0)
    v('uSkyInk', 0.075, 0.092, 0.165)
    v('uGroundInk', 0.03, 0.028, 0.034)
    v('uSkyTop', 0.009, 0.016, 0.05)
    v('uSkyEdge', 0.12, 0.1, 0.16)
    v('uSunGlow', 0.72, 0.27, 0.1)
    optic.uGlowWay.value.set(sunWay.x, 0.02, sunWay.z).normalize()
    v('uFloorInk', 0.026, 0.026, 0.032)
    v('uWallInk', 0.15, 0.075, 0.045)
  } else {
    v('uSunInk', 2.45, 2.27, 1.98)
    v('uSkyInk', 0.56, 0.66, 0.84)
    v('uGroundInk', 0.6, 0.53, 0.42)
    v('uSkyTop', 0.13, 0.3, 0.72)
    v('uSkyEdge', 0.78, 0.92, 1.06)
    v('uSunGlow', 0.62, 0.52, 0.36)
    optic.uGlowWay.value.copy(sunWay)
    v('uFloorInk', 0.34, 0.32, 0.28)
    v('uWallInk', 0.95, 0.84, 0.68)
  }
  optic.uPlain.value = evening ? 0.8 : 1.5
  optic.uLampInk.value = evening ? 1.35 : 0
  optic.uAir.value.set(evening ? 0.02 : 0.011, far * 0.5, far * 0.96, 0)
}
// ---- the camera: film, exposure, glow and the finished picture ----
const lens = (() => {
  // ten bits a colour, every graphics card can draw on it and smooth its edges
  const TEN = { format: T.RGBAFormat, type: 'UNSIGNED_INT_2_10_10_10_REV', internalFormat: 'RGB10_A2', minFilter: T.LinearFilter, magFilter: T.LinearFilter, generateMipmaps: false },
    make = (w, h, o) => new T.WebGLRenderTarget(max_(w), max_(h), { ...TEN, depthBuffer: false, ...o }),
    max_ = (n) => Math.max(1, Math.round(n)),
    eye = new T.Camera(),
    plate = new T.BufferGeometry(),
    sheet = new T.Mesh(plate)
  // (one triangle that covers everything; its corners are counted, not read)
  plate.setAttribute('position', new T.BufferAttribute(new Float32Array(9), 3))
  const COVER_ALL = 'gl_Position = vec4(vec2((gl_VertexID << 1) & 2, gl_VertexID & 2) * 2.0 - 1.0, 0.0, 1.0);'
  const bath = (uniforms, fragmentShader, vertexShader = `void main() { ${COVER_ALL} }`) =>
    new T.ShaderMaterial({ uniforms, vertexShader, fragmentShader: `precision highp float;\nvec3 open(vec3 c) { return c * c * ${FILM.toFixed(1)}; }\nvec3 shut(vec3 c) { return sqrt(clamp(c * ${(1 / FILM).toFixed(4)}, 0.0, 1.0)); }\n${fragmentShader}`, depthTest: false, depthWrite: false, blending: T.NoBlending, toneMapped: false })
  // half the size, or a quarter: what is bright spreads. (Averaged as the eye sees it, so that one glittering dot does not
  // flash through the whole picture)
  const half = bath({ uFrom: { value: null }, uDot: { value: new T.Vector3() } }, `
    uniform sampler2D uFrom; uniform vec3 uDot; // one dot of what is read, and how many of its dots go into one of ours
    void main() {
      vec2 at = gl_FragCoord.xy * uDot.z * uDot.xy, d = uDot.xy * uDot.z * 0.25;
      gl_FragColor = vec4((texture2D(uFrom, at + d).rgb + texture2D(uFrom, at - d).rgb + texture2D(uFrom, at + vec2(d.x, -d.y)).rgb + texture2D(uFrom, at + vec2(-d.x, d.y)).rgb) * 0.25, 1.0);
    }`)
  // and back: each size takes in the next smaller one, softly
  const twice = bath({ uFrom: { value: null }, uOwn: { value: null }, uDot: { value: new T.Vector4() }, uShare: { value: 0.62 } }, `
    uniform sampler2D uFrom, uOwn; uniform vec4 uDot; uniform float uShare;
    void main() {
      vec2 at = gl_FragCoord.xy * uDot.xy, d = uDot.zw;
      vec3 c = open(texture2D(uFrom, at).rgb) * 4.0;
      for (int i = 0; i < 4; i++) {
        vec2 s = vec2(i < 2 ? 1.0 : -1.0, (i & 1) == 0 ? 1.0 : -1.0);
        c += open(texture2D(uFrom, at + d * s).rgb) + 2.0 * open(texture2D(uFrom, at + d * (i < 2 ? vec2(s.y, 0.0) : vec2(0.0, s.y))).rgb);
      }
      gl_FragColor = vec4(shut(mix(open(texture2D(uOwn, at).rgb), c / 16.0, uShare)), 1.0);
    }`)
  // how bright it is on the whole: one dot, that goes over slowly to what is in front of the camera. (Its number is cut in
  // three, for eight bits are too few for a slow change)
  const NUMBER = `
    vec4 cut(float x) { vec3 v = fract(clamp(x, 0.0, 0.99999) * vec3(1.0, 255.0, 65025.0)); return vec4(v - v.yzz * vec3(1.0 / 255.0, 1.0 / 255.0, 0.0), 1.0); }
    float join(vec4 v) { return dot(v.rgb, vec3(1.0, 1.0 / 255.0, 1.0 / 65025.0)); }`
  const meter = bath({ uFrom: { value: null }, uWas: { value: null }, uPace: { value: 1 } }, `${NUMBER}
    uniform sampler2D uFrom, uWas; uniform float uPace;
    void main() {
      vec2 sum = vec2(0.0);
      for (int j = 0; j < 6; j++)
        for (int i = 0; i < 8; i++) {
          vec2 at = (vec2(i, j) + 0.5) / vec2(8.0, 6.0), d = (at - vec2(0.5, 0.45)) * 2.0;
          float k = 1.0 - 0.38 * dot(d, d);
          sum += vec2(log2(dot(open(texture2D(uFrom, at).rgb), vec3(0.2126, 0.7152, 0.0722)) + 0.002), 1.0) * max(k, 0.12);
        }
      float now = (sum.x / sum.y + 10.0) / 16.0;
      gl_FragColor = cut(mix(join(texture2D(uWas, vec2(0.5))), now, uPace));
    }`)
  const print = bath(
    {
      uFilm: { value: null }, uGlow: { value: null }, uMeter: { value: null },
      uGrid: { value: new T.Vector4() }, // dots of the film across and up, and one of them
      uOut: { value: new T.Vector2() }, // dots of the picture
      uExpose: { value: new T.Vector4() }, // so bright; the middle tone aimed at; how far it goes along with the scene; and at most
      uLook: { value: new T.Vector4() }, // glow, sharpness, darker corners, colour
      uTint: { value: new T.Vector3(1, 1, 1) }, // the shadows' own tint
    },
    `
    uniform sampler2D uFilm, uGlow; uniform vec4 uGrid, uLook; uniform vec2 uOut; uniform vec3 uTint; varying float vExpose;
    vec3 at(ivec2 p) { return texelFetch(uFilm, clamp(p, ivec2(0), ivec2(uGrid.xy) - 1), 0).rgb; }
    // sharper: each dot moves away from its neighbours, less where they differ a lot already
    vec3 crisp(vec3 m, vec3 a, vec3 b, vec3 c, vec3 d, float how) {
      vec3 lo = min(m, min(min(a, b), min(c, d))), hi = max(m, max(max(a, b), max(c, d)));
      vec3 room = sqrt(clamp(min(lo, 1.0 - hi) / max(hi, 0.0001), 0.0, 1.0));
      float w = -max(room.r, max(room.g, room.b)) * how;
      return clamp((m + (a + b + c + d) * w) / (1.0 + 4.0 * w), 0.0, 1.0);
    }
    vec3 film() {
      vec2 grow = uOut * uGrid.zw;
      if (abs(grow.x - 1.0) < 0.002) {
        ivec2 p = ivec2(gl_FragCoord.xy);
        return crisp(at(p), at(p - ivec2(1, 0)), at(p + ivec2(1, 0)), at(p - ivec2(0, 1)), at(p + ivec2(0, 1)), uLook.y);
      }
      if (grow.x < 1.0) {
        // the film is finer than the picture: every dot is the mean of several
        vec2 uv = gl_FragCoord.xy / uOut, d = 0.25 / uOut, f = 0.9 / uOut;
        vec3 m = 0.25 * (texture2D(uFilm, uv + d).rgb + texture2D(uFilm, uv - d).rgb + texture2D(uFilm, uv + vec2(d.x, -d.y)).rgb + texture2D(uFilm, uv + vec2(-d.x, d.y)).rgb);
        return crisp(m, texture2D(uFilm, uv - vec2(f.x, 0.0)).rgb, texture2D(uFilm, uv + vec2(f.x, 0.0)).rgb, texture2D(uFilm, uv - vec2(0.0, f.y)).rgb, texture2D(uFilm, uv + vec2(0.0, f.y)).rgb, uLook.y * 0.7);
      }
      // the film is coarser: a curve through its dots (Catmull and Rom's, out of five reads), not a straight blend
      vec2 q = gl_FragCoord.xy / grow, c = floor(q - 0.5) + 0.5, f = q - c;
      vec2 w0 = f * (-0.5 + f * (1.0 - 0.5 * f)), w1 = 1.0 + f * f * (-2.5 + 1.5 * f), w2 = f * (0.5 + f * (2.0 - 1.5 * f)), w3 = f * f * (-0.5 + 0.5 * f), w12 = w1 + w2;
      vec2 t0 = (c - 1.0) * uGrid.zw, t3 = (c + 2.0) * uGrid.zw, t12 = (c + w2 / w12) * uGrid.zw;
      vec3 m = texture2D(uFilm, t12).rgb, a = texture2D(uFilm, vec2(t0.x, t12.y)).rgb, b = texture2D(uFilm, vec2(t3.x, t12.y)).rgb, d = texture2D(uFilm, vec2(t12.x, t0.y)).rgb, e = texture2D(uFilm, vec2(t12.x, t3.y)).rgb;
      vec4 s = vec4(m, 1.0) * w12.x * w12.y + vec4(a, 1.0) * w0.x * w12.y + vec4(b, 1.0) * w3.x * w12.y + vec4(d, 1.0) * w12.x * w0.y + vec4(e, 1.0) * w12.x * w3.y;
      vec3 r = clamp(s.rgb / s.a, min(m, min(min(a, b), min(d, e))), max(m, max(max(a, b), max(d, e))));
      return crisp(r, a, b, d, e, uLook.y * 0.6);
    }
    // the curve of the film: straight in the middle, a soft foot, a long shoulder for whatever is brighter than white
    // (after Hajime Uchimura's)
    vec3 curve(vec3 x) {
      const float m = 0.24, foot = 1.22, top = 1.0, straight = 0.36, steep = 1.06;
      const float l0 = (top - m) * straight / steep, s0 = m + l0, s1 = m + steep * l0, k = -steep / (top - s1);
      vec3 low = m * pow(x / m, vec3(foot)), mid = m + steep * (x - m), high = top - (top - s1) * exp(k * (x - s0));
      vec3 w0 = 1.0 - smoothstep(vec3(0.0), vec3(m), x), w2 = step(s0, x);
      return low * w0 + mid * (1.0 - w0 - w2) + high * w2;
    }
    void main() {
      vec2 uv = gl_FragCoord.xy / uOut;
      vec3 c = open(film());
      c = mix(c, open(texture2D(uGlow, uv).rgb), uLook.x) * vExpose;
      vec2 d = uv - 0.5;
      c *= 1.0 - uLook.z * dot(d, d) * (1.0 + dot(d, d));
      c = curve(max(c, 0.0));
      float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
      c = max(mix(vec3(l), c, uLook.w), 0.0);
      c *= mix(uTint, vec3(1.0), smoothstep(0.0, 0.35, l));
      c = mix(c * 12.92, 1.055 * pow(max(c, 0.0031308), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
      // (a last grain, finer than one step of the screen, so that no steps show in the sky)
      float g = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
      gl_FragColor = vec4(c + (g - 0.5) / 255.0, 1.0);
    }`,
    `${NUMBER}
    uniform sampler2D uMeter; uniform vec4 uExpose; varying float vExpose;
    void main() {
      float mean = join(texelFetch(uMeter, ivec2(0), 0)) * 16.0 - 10.0;
      vExpose = uExpose.x * exp2(clamp((log2(uExpose.y) - mean) * uExpose.z, -uExpose.w, uExpose.w));
      ${COVER_ALL}
    }`,
  )
  const l = {
    scale: 1, // dots of the film for one of the picture, across
    high: 720, // how many of them it is high
    anew: true, // (a new scene: the exposure is right at once)
    film: null,
  }
  let down = [], // the film in smaller and smaller copies
    up = [], // and the glow, put together again out of them
    dots = [],
    at = 0,
    taken = false,
    last = 0
  const out = new T.Vector2()
  function fit() {
    renderer.getDrawingBufferSize(out)
    const w = max_(out.x * l.scale),
      h = max_(out.y * l.scale)
    if (l.film && l.film.width === w && l.film.height === h) return
    for (const t of [l.film, ...down, ...up]) t?.dispose()
    l.film = make(w, h, { samples: 4, depthBuffer: true, stencilBuffer: true })
    l.high = h
    down = []
    // a quarter of the film, an eighth ... until it is a few dots high
    for (let k = 4; h / k > 5 && down.length < 6; k *= 2) down.push(make(Math.ceil(w / k), Math.ceil(h / k)))
    up = down.slice(1).map((_, i) => make(down[i].width, down[i].height))
    if (!dots.length) dots = [0, 1].map(() => new T.WebGLRenderTarget(1, 1, { depthBuffer: false, minFilter: T.NearestFilter, magFilter: T.NearestFilter }))
  }
  function pass(m, target) {
    renderer.setRenderTarget(target)
    renderer.renderBufferDirect(eye, null, plate, m, sheet, null)
  }
  // the film is exposed: now everything that is done with it. (Called from inside three.js' own render(), where one more
  // triangle costs next to nothing)
  function develop() {
    if (!taken) return
    taken = false
    const { film } = l
    let from = film
    down.forEach((to, i) => {
      half.uniforms.uFrom.value = from.texture
      half.uniforms.uDot.value.set(1 / from.width, 1 / from.height, i ? 2 : 4)
      pass(half, to)
      from = to
    })
    const now = performance.now(),
      dt = Math.min(0.1, (now - last) / 1000)
    last = now
    meter.uniforms.uFrom.value = from.texture
    meter.uniforms.uWas.value = dots[at].texture
    meter.uniforms.uPace.value = l.anew ? 1 : 1 - Math.exp(-1.6 * dt)
    l.anew = false
    pass(meter, dots[(at ^= 1)])
    for (let i = up.length - 1; i >= 0; i--) {
      const own = down[i],
        u = twice.uniforms
      u.uFrom.value = from.texture
      u.uOwn.value = own.texture
      u.uDot.value.set(1 / own.width, 1 / own.height, 1 / from.width, 1 / from.height)
      pass(twice, (from = up[i]))
    }
    const u = print.uniforms
    u.uFilm.value = film.texture
    u.uGlow.value = from.texture
    u.uMeter.value = dots[at].texture
    u.uGrid.value.set(film.width, film.height, 1 / film.width, 1 / film.height)
    u.uOut.value.copy(out)
    pass(print, null)
  }
  // which way each dot of the film looks, for the air in between
  function aim(cam, w, h) {
    const e = cam.matrixWorld.elements,
      p = cam.projectionMatrix.elements,
      { uRay, uRayX, uRayY } = optic
    uRayX.value.set(e[0], e[1], e[2]).multiplyScalar(2 / (p[0] * w))
    uRayY.value.set(e[4], e[5], e[6]).multiplyScalar(2 / (p[5] * h))
    uRay.value.set(-e[8], -e[9], -e[10]).addScaledVector(uRayX.value, -w / 2).addScaledVector(uRayY.value, -h / 2)
  }
  Object.assign(l, {
    aim,
    look(evening) {
      const { uExpose, uLook, uTint } = print.uniforms
      if (evening) uExpose.value.set(1.55, 0.09, 0.3, 0.8), uLook.value.set(0.09, 0.14, 0.5, 1.06), uTint.value.set(0.96, 0.98, 1.08)
      else uExpose.value.set(0.66, 0.34, 0.35, 0.5), uLook.value.set(0.04, 0.16, 0.3, 1.08), uTint.value.set(0.97, 0.99, 1.05)
    },
    // take the picture: everything in the scene, then the finished print on the screen
    shoot() {
      fit()
      aim(chase, l.film.width, l.film.height)
      const { info } = renderer
      street = taken = true
      info.autoReset = false
      info.reset()
      renderer.setRenderTarget(l.film)
      renderer.properties.get(l.film).__ignoreDepthValues = true // (nobody reads its depth)
      scene.onAfterRender = develop
      renderer.render(scene, chase)
      renderer.setRenderTarget(null)
      info.autoReset = true
      if (pack) mirrors.next()
      street = false
    },
    // every program of the drive, made at the click and not on the road
    ready() {
      fit()
      const all = new T.Scene()
      for (const m of [half, twice, meter]) all.add(new T.Mesh(plate, m))
      street = true
      renderer.setRenderTarget(l.film)
      renderer.compile(scene, chase)
      street = false
      renderer.compile(all, eye)
      renderer.setRenderTarget(null)
      all.clear()
      all.add(new T.Mesh(plate, print))
      renderer.compile(all, eye)
    },
    // the drive is over: the card gets its memory back (the next picture takes it again)
    rest() {
      for (const t of [l.film, ...down, ...up]) t?.dispose()
    },
  })
  return l
})()
