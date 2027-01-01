// ---- how the people are drawn ----
// All men are one figure and all women are one, each in five versions from close by to far off: ten draw calls for
// everybody in the street at the most. What a person looks like (figures.dress) and how they stand (a line of the picture of
// postures, see folk.js) goes along as twenty numbers each.
const figures = (() => {
  const { M, raw, N, WIDE, LINE, bodies, clips, sample, lay, write, posture } = folk,
    ON = Object.fromEntries(M.parts.map((p, i) => [p, 1 << i])),
    worn = (...names) => names.reduce((b, n) => b | ON[n], 0),
    BODY = worn('head', 'eyes', 'skin', 'shirt'),
    LIVE = 8192, // from here on lines count in the second picture
    MOST_LIVE = 32,
    WORDS = 20,
    HAIRS = worn('hair1', 'hair2', 'hair3', 'hair4', 'tail')
  // ---- the postures that never change, for him and for her: rows[sex][movement] = [first line, how many, does it go round]
  const rows = [{}, {}]
  let fixed = null,
    ready = false
  const live = new T.DataTexture(new Float32Array(MOST_LIVE * LINE), WIDE, MOST_LIVE, T.RGBAFormat, T.FloatType),
    uniforms = { uFixed: { value: null }, uLive: { value: live }, uPicture: { value: null } }
  live.needsUpdate = true
  const EVERYBODY = []
  function prepare() {
    if (ready) return
    ready = true
    const names = EVERYBODY.filter((n) => clips[n]),
      total = names.reduce((n, c) => n + clips[c].n, 0) * 2,
      data = new Float32Array(total * LINE),
      p = posture()
    let at = 0
    for (let sex = 0; sex < 2; sex++)
      for (const name of names) {
        // (pair: the same movement worked out for her)
        const c = (sex && clips[clips[name].pair]) || clips[name]
        rows[sex][name] = [at, c.n, !!c.loop]
        for (let f = 0; f < c.n; f++) {
          lay(sample(c, f, p, sex), sex)
          write(data, at++ * LINE)
        }
      }
    fixed = new T.DataTexture(data, WIDE, total, T.RGBAFormat, T.FloatType)
    fixed.needsUpdate = true
    uniforms.uFixed.value = fixed
  }
  {
    const img = new Image()
    img.src = PEOPLE.picture
    PEOPLE.picture = ''
    const t = (uniforms.uPicture.value = new T.Texture(img))
    t.colorSpace = T.SRGBColorSpace
    t.flipY = false
    t.anisotropy = 4
    t.generateMipmaps = true
    t.minFilter = T.LinearMipmapLinearFilter
    img.decode().then(() => (t.needsUpdate = true), () => (img.onload = () => (t.needsUpdate = true)))
  }

  // ---- the material
  const shape = `
  attribute vec4 aOut, aPart, aBone, aWeigh;
  attribute uvec4 iA, iB, iC, iD, iE;
  uniform highp sampler2D uFixed, uLive;
  vec4 field(int x, int y) { return y < ${LIVE} ? texelFetch(uFixed, ivec2(x, y), 0) : texelFetch(uLive, ivec2(x, y - ${LIVE}), 0); }
  void hang(float b, float w, int y, inout vec4 re, inout vec4 du) {
    if (w <= 0.0) return;
    int x = int(b + 0.5) * 2;
    vec4 r = field(x, y), d = field(x + 1, y);
    if (dot(r, re) < 0.0) w = -w;
    re += r * w;
    du += d * w;
  }
  vec3 spin(vec4 q, vec3 v) { return v + 2.0 * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
  vec4 bytes(uint c) { return vec4(uvec4(c, c >> 8, c >> 16, c >> 24) & 255u) / 255.0; }
  vec3 rgb(uint c) { vec3 v = bytes(c).xyz; return v * v * (0.305 * v + 0.695); }`,
    move = `
  vec4 at4 = uintBitsToFloat(iA), turn4 = uintBitsToFloat(iB), line4 = uintBitsToFloat(iC);
  int part = int(aPart.x + 0.5);
  vec3 P = position * ${M.ext.toFixed(3)}, objectNormal = normal;
  bool hair = part > 10 && part < 16, hat = (iE.y & ${worn('cap', 'helmet', 'cone')}u) != 0u;
  if (((iE.y >> part) & 1u) == 0u) P = vec3(0.0);
  else {
    // a stouter build; hair goes in under a hat; the hem of a shirt hangs loose; short trousers are wide; long sleeves
    if (hair) P += aOut.xyz * ${M.out.toFixed(3)} * (hat ? 1.0 : 0.0);
    else P += aOut.xyz * ${M.out.toFixed(3)} * bytes(iD.w).w;
    if (part == 6 && (iE.y & ${ON.lower}u) == 0u) P += normal * aOut.w * 0.022;
    if (part == 5) {
      if ((iE.y & ${ON.skirt}u) != 0u) P += normal * aOut.w * (bytes(iE.w).w > 0.5 ? -0.045 : 0.03);
      if ((iE.y & ${ON.scarf}u) != 0u) P -= normal * 0.03 * smoothstep(1.13, 1.2, P.y);
    }
    if (part == 2 && aOut.w > 0.02 && bytes(iE.x).w > 0.5) P += normal * 0.008 * aOut.w;
    vec4 re = vec4(0.0), du = vec4(0.0);
    float f = line4.z;
    if (f < 0.999) {
      int y = int(line4.x + 0.5);
      hang(aBone.x, aWeigh.x * (1.0 - f), y, re, du);
      hang(aBone.y, aWeigh.y * (1.0 - f), y, re, du);
      hang(aBone.z, aWeigh.z * (1.0 - f), y, re, du);
      hang(aBone.w, aWeigh.w * (1.0 - f), y, re, du);
    }
    if (f > 0.001) {
      int y = int(line4.y + 0.5);
      hang(aBone.x, aWeigh.x * f, y, re, du);
      hang(aBone.y, aWeigh.y * f, y, re, du);
      hang(aBone.z, aWeigh.z * f, y, re, du);
      hang(aBone.w, aWeigh.w * f, y, re, du);
    }
    float l = 1.0 / length(re);
    re *= l;
    du *= l;
    P = spin(re, P) + 2.0 * (re.w * du.xyz - du.w * re.xyz + cross(re.xyz, du.xyz));
    objectNormal = spin(turn4, spin(re, objectNormal));
    P = spin(turn4, P * at4.w);
  }
  P += at4.xyz;`,
    // what it is made of: 0 skin, shoes and things (their colour times the picture), 1 cloth, 2 hair (holes in it), 3 eyes
    dye = `
  vUv2 = uv;
  vAo = aPart.y / 255.0;
  vAt = position * ${M.ext.toFixed(3)};
  // (sleeves: how far along the arm, and how far above the armpit)
  bool she = (iE.y & ${1 << 25}u) != 0u;
  vArm = vec2(dot(vec2(vAt.y, abs(vAt.z)), vec2(-0.743, 0.669)) + (she ? 0.826 : 0.868), dot(vec2(vAt.y, abs(vAt.z)), vec2(0.669, 0.743)) - (she ? 0.96 : 1.044));
  vMode = 0.0;
  vPattern = 0.0;
  vTwo = vec3(0.0);
  vShine = 0.0;
  vSleeve = 0.0;
  vShirt = rgb(iD.x);
  if (part == 1) vMode = 3.0;
  else if (part == 0 || part == 2 || part == 3 || part == 4) {
    vTint = rgb(iD.z);
    vShine = 0.25;
    if (part == 0 && uv.y < 0.664) vUv2.x += float(iD.z >> 24) * 0.25;
    if (part == 2 && bytes(iE.x).w > 0.5) { vSleeve = aOut.w; vPattern = float(iD.x >> 24); vTwo = rgb(iE.w); }
  } else if (part == 5) {
    vTint = rgb(iD.x);
    vMode = 1.0;
    vPattern = float(iD.x >> 24);
    vTwo = rgb(iE.w);
  } else if (part == 6 || part == 7 || part == 9 || part == 10) {
    vTint = rgb(iD.y);
    vMode = 1.0;
    vDenim = part < 8 ? bytes(iD.y).w : 0.0;
  } else if (hair) { vTint = rgb(iD.w); vMode = 2.0; vShine = 0.5; }
  else if (part == 8 || part == 23) vTint = rgb(iE.z);
  else if (part == 19) vTint = vec3(0.62, 0.47, 0.24);
  else if (part == 22) vTint = vec3(0.86, 0.84, 0.82);
  else { vTint = rgb(iE.x); vShine = part == 18 ? 1.0 : 0.0; if (part == 16) vMode = 2.0; }`,
    varyings = `varying vec3 vTint, vTwo, vAt; varying vec2 vUv2; varying vec2 vArm; varying vec3 vShirt; varying float vSleeve, vMode, vAo, vHigh, vDenim, vPattern, vShine;`
  const material = new T.MeshLambertMaterial({ side: T.DoubleSide })
  material.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uniforms, { uMurky: murky, uTop: skyTint.top, uHaze: skyTint.haze, uFloorTint: skyTint.ground, uSunAt: skyTint.sun, uDay: skyTint.day })
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\n' + varyings + DRY + shape)
      .replace('#include <beginnormal_vertex>', move + '\n  vDenim = 0.0;' + dye)
      .replace('#include <begin_vertex>', 'vec3 transformed = P;\n  vHigh = dry(P);')
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform vec3 uTop, uHaze, uFloorTint, uSunAt; uniform float uDay;
        uniform sampler2D uPicture;
        ${varyings}${SUNK}
        float speck(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
        float grit(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(speck(i), speck(i + vec2(1, 0)), f.x), mix(speck(i + vec2(0, 1)), speck(i + vec2(1, 1)), f.x), f.y); }
        float band2(float x, float w, float d) { d = min(d, 0.6) + 1e-5; float f = abs(fract(x) - 0.5); return smoothstep(w * 0.5 + d, w * 0.5 - d, f); }`)
      .replace('#include <color_fragment>', `
        vec4 dye = texture2D(uPicture, vUv2);
        vec3 c;
        float strand = 0.5;
        bool covered = vSleeve > 0.5;
        if (vMode > 2.5) c = dye.rgb;
        else if (vMode > 1.5 && vMode < 2.5) {
          if (dye.a < 0.5) discard;
          c = vTint * dye.g * 2.0;
          if (vShine > 0.1) {
            // strands
            vec2 g = vec2(vUv2.x * 1500.0, vUv2.y * 60.0);
            strand = grit(g) * 0.6 + grit(g * vec2(2.3, 1.4) + 7.0) * 0.4;
            strand = mix(0.5, strand, clamp(1.6 - fwidth(g.x) * 1.1, 0.0, 1.0));
            c *= 0.55 + 0.9 * strand;
          }
        } else if (vMode > 0.5 || covered) {
          c = covered ? vShirt : vTint;
          if (vPattern > 0.5) {
            // round the body (0 ... 1 from the middle of the back) and up; on a sleeve round the arm and along it
            bool sleeve = vArm.x > 0.0 && vArm.y > -0.085;
            vec2 q1 = vec2(atan(vAt.x - 0.012, vArm.y) * 0.0955, vArm.x), q2 = vec2(atan(vAt.z, vAt.x + 0.02) * 0.159155, vAt.y), w1 = fwidth(q1), w2 = fwidth(q2), q = sleeve ? q1 : q2, fine = min(sleeve ? w1 : w2, 0.03);
            float p = 0.0;
            if (vPattern < 1.5) p = band2(q.y * 18.0, 0.42, fine.y * 18.0);
            else if (vPattern < 2.5) p = 0.5 * band2(q.y * 11.0, 0.45, fine.y * 11.0) + 0.5 * band2(q.x * 11.0, 0.45, fine.x * 11.0);
            else if (vPattern < 3.5) {
              // flowers
              vec2 g = q * vec2(12.0, 13.0), i = floor(g), r = fract(sin(vec2(dot(i, vec2(12.99, 78.23)), dot(i, vec2(39.35, 11.14)))) * 43758.5);
              vec2 d = fract(g) - 0.5 - (r - 0.5) * 0.36;
              float s = 0.27 + 0.07 * cos(atan(d.y, d.x) * 5.0 + r.x * 6.0), w = fine.y * 13.0 + 0.02;
              p = smoothstep(s + w, s - w, length(d)) * step(0.2, r.y);
            } else if (vPattern < 4.5) p = sleeve ? 1.0 : 0.0; // the sleeves of another colour
            else if (vPattern < 5.5) {
              // a print on the chest
              vec2 d = vec2(vAt.z, vAt.y - (vArm.y > -9.0 ? 1.19 : 0.0)) * 11.0;
              float w = fwidth(d.y) + 0.02;
              p = smoothstep(1.0 + w, 1.0 - w, length(d)) * step(0.0, vAt.x);
              p *= 1.0 - smoothstep(0.62 + w, 0.62 - w, length(d - vec2(0.18, 0.12))) * 0.8;
            } else p = (band2(q.y * 26.0 + 0.25, 0.16, fine.y * 26.0) + band2(q.x * 30.0, 0.16, fine.x * 30.0)) * 0.5; // a fine check
            c = mix(c, vTwo, p);
          }
          if (!covered) c *= 2.0 * mix(dye.r, dye.r * dye.g * 2.0, vDenim);
        } else c = vTint * dye.rgb * 2.0;
        diffuseColor.rgb = c;
        float drowned = sunk(vHigh);
        diffuseColor.rgb = mix(diffuseColor.rgb, ${MURK}, drowned);${WET('(cameraPosition - vViewPosition * mat3(viewMatrix))', 'drowned')}
        #ifdef LIT
          // cloth is dull, shoes, belts and helmets shine a little; skin is moist, and light gets under it
          bool cloth_ = vMode > 0.5 && vMode < 1.5 || covered, skin_ = !cloth_ && (vMode < 0.5 || vMode > 2.5);
          gloss = (cloth_ ? mix(0.03, 0.55, vShine) : skin_ ? 0.42 : 0.3) * (1.0 - drowned);
          sheen = cloth_ ? 0.02 : 0.03;
          if (skin_) {
            thin = 0.03;
            flush_ = vec3(0.85, 0.3, 0.16);
            // (pores, for whoever stands that near)
            vec2 pore = vUv2 * 900.0;
            float near_ = clamp(1.3 - fwidth(pore.x) * 1.4, 0.0, 1.0);
            if (near_ > 0.0) bump = (vec3(grit(pore), grit(pore + 31.7), grit(pore + 71.3)) - 0.5) * 0.16 * near_;
          }
        #endif`)
      .replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>
        if (drowned > 0.0) normal = normalize(mix(normal, (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz, drowned));
        #ifdef LIT
        {
          // Creases in shirts and trousers: folds that run round the body and aslant, each pulling at the next (metres as on
          // the figure; seen from ten metres away there are none)
          bool arm = vArm.x > 0.0 && vArm.y > -0.085;
          vec2 q = arm ? vec2(atan(vAt.x - 0.012, vArm.y) * 0.06, vArm.x) : vec2(atan(vAt.z, vAt.x + 0.02) * 0.14, vAt.y);
          float fine = clamp(1.5 - fwidth(q.y) * 75.0, 0.0, 1.0) * (cloth_ && vShine < 0.3 && drowned < 0.3 ? 1.0 : 0.0),
            pull = grit(q * 7.0 + 3.0), h = grit(vec2(q.x * 9.0 + pull * 2.2, q.y * 21.0 + pull * 3.4 + q.x * 6.0)) * 0.7 + grit(vec2(q.x * 23.0 - pull * 3.0, q.y * 44.0 + pull * 2.0)) * 0.3;
          vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx);
          float det = dot(sx, r1), hx = dFdx(h), hy = dFdy(h);
          if (fine > 0.0) {
            // (not over the seams of its map)
            fine *= 1.0 - smoothstep(0.25, 0.5, abs(hx) + abs(hy));
            normal = normalize(abs(det) * normal - sign(det) * (hx * r1 + hy * r2) * 0.00042 * fine);
            diffuseColor.rgb *= 1.0 + (h - 0.5) * 0.3 * fine;
          }
        }
        #endif`)
      .replace('#include <aomap_fragment>', `
        reflectedLight.indirectDiffuse *= vAo;
        reflectedLight.directDiffuse *= 0.45 + 0.55 * vAo;`)
      .replace('#include <opaque_fragment>', `
        #ifdef STREET
          // the nap of the cloth catches the light at its edge
          if (cloth_) {
            float nap = 1.0 - max(dot(normalize(vViewPosition), normal), 0.0);
            outgoingLight += diffuseColor.rgb * (uSkyInk * 0.9 + uSunInk * 0.05) * nap * nap * nap * 0.55 * vAo;
          }
          gleam *= vAo * vAo;
        #endif
        if (vShine > 0.01 && drowned < 0.5) {
          vec3 eye = normalize(vViewPosition), up = (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz, sunny = (viewMatrix * vec4(uSunAt, 0.0)).xyz;
          float edge = 1.0 - max(dot(eye, normal), 0.0);
          if (vMode > 1.5 && vMode < 2.5) {
            // light runs across the strands of hair in bands
            vec3 a = dFdx(-vViewPosition), b = dFdy(-vViewPosition);
            vec2 e = dFdx(vUv2), f = dFdy(vUv2);
            vec3 along = b * e.x - a * f.x;
            along -= normal * dot(along, normal);
            float how = length(along);
            along = how > 0.0 ? along / how : vec3(0.0, 1.0, 0.0);
            along = normalize(along + normal * (strand - 0.5) * 0.7);
            float s = dot(along, normalize(sunny + eye)), t = dot(along, normalize(up + eye * 0.6));
            float lit = max(dot(normal, sunny), 0.0);
            outgoingLight += (vTint * 0.6 + 0.05) * vAo * (uDay * lit * pow(max(0.0, 1.0 - s * s), 40.0) * 0.55 + pow(max(0.0, 1.0 - t * t), 14.0) * 0.16) * (0.35 + 1.3 * strand);
          }
          #ifndef STREET
          else {
            vec3 ray = reflect(-eye, normal);
            vec3 env = mix(uFloorTint, mix(uHaze, uTop, sqrt(clamp(dot(ray, up) * 1.3, 0.0, 1.0))), smoothstep(-0.12, 0.08, dot(ray, up)));
            outgoingLight = mix(outgoingLight, env, vShine * (0.03 + 0.3 * edge * edge * edge * edge) * vAo);
            outgoingLight += uDay * vShine * vAo * pow(max(dot(ray, sunny), 0.0), 18.0) * 0.12;
          }
          #endif
        }
        #include <opaque_fragment>`)
  }
  material.customProgramCacheKey = () => 'people'
  const shadow = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, side: T.DoubleSide })
  shadow.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uniforms)
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>' + shape).replace('#include <begin_vertex>', move + '\n  vec3 transformed = P;')
  }
  shadow.customProgramCacheKey = () => 'people-shadow'

  // ---- the figures themselves: the corners are shared by the five versions, each has its own list of triangles
  const MOST = [14, 60, 90, 150, 260],
    lists = [],
    throwers = []
  // people of one sex, in one of the versions: a list of who is there
  function people(own, index, most) {
    const g = new T.InstancedBufferGeometry(),
      words = new Uint32Array(most * WORDS),
      data = new T.InstancedInterleavedBuffer(words, WORDS).setUsage(T.DynamicDrawUsage)
    g.setIndex(index)
    for (const k in own) g.setAttribute(k, own[k])
    ;['iA', 'iB', 'iC', 'iD', 'iE'].forEach((k, i) => g.setAttribute(k, new T.InterleavedBufferAttribute(data, 4, i * 4)))
    g.instanceCount = 0
    g.boundingSphere = new T.Sphere()
    const m = new T.Mesh(g, material)
    m.customDepthMaterial = shadow
    m.castShadow = false
    m.receiveShadow = true
    m.frustumCulled = false
    m.matrixAutoUpdate = false
    m.userData.moves = true
    m.visible = false
    m.name = 'people'
    return { m, g, most, n: 0, close: 0, words, reals: new Float32Array(words.buffer), data, triangles: index.count / 3 }
  }
  M.sex.forEach((s, sex) => {
    const at = (i) => M.where[s.first + i],
      n = s.n,
      own = {
        position: new T.BufferAttribute(new Int16Array(raw, at(0), n * 4), 4, true),
        normal: new T.BufferAttribute(new Int8Array(raw, at(1), n * 4), 4, true),
        uv: new T.BufferAttribute(new Uint16Array(raw, at(2), n * 2), 2, true),
        aOut: new T.BufferAttribute(new Int8Array(raw, at(3), n * 4), 4, true),
        aPart: new T.BufferAttribute(new Uint8Array(raw, at(4), n * 4), 4),
        aBone: new T.BufferAttribute(new Uint8Array(raw, at(5), n * 4), 4),
        aWeigh: new T.BufferAttribute(new Uint8Array(raw, at(6), n * 4), 4, true),
      }
    let first = at(7)
    s.idx.forEach((count, level) => {
      const index = new T.BufferAttribute(new Uint16Array(raw, first, count), 1)
      first += count * 2
      ;(lists[level] ||= [])[sex] = people(own, index, MOST[level])
    })
    // What throws their shadows (shades.js) is in lists of its own, as somebody beside the picture may still throw one into it,
    // and as a shadow needs far fewer corners: on the sharp map where you are, those you see well are of the middle version
    // (fine), and everybody else, there and on the map of the street, is of the plainest (plain)
    throwers[sex] = { fine: people(own, lists[2][sex].g.index, 40), plain: people(own, lists.at(-1)[sex].g.index, 260) }
  })
  CASTS.push((pass) => {
    for (const { fine, plain } of throwers) {
      show_(fine, pass ? 0 : fine.n)
      show_(plain, pass < 0 ? 0 : pass ? plain.n : plain.close)
    }
  })
  function show_(l, n) {
    l.g.instanceCount = n
    l.m.visible = l.m.castShadow = n > 0
  }

  // ---- who looks how
  const pack = (hex, more = 0) => (((hex >> 16) & 255) | (hex & 0xff00) | ((hex & 255) << 16) | (more << 24)) >>> 0
  // look: { sex, tall, shirt, pattern, two, long, legs, denim, skin, face, hair, stout, accent, shoes, on }
  function write_(l, out = new Uint32Array(8)) {
    out[0] = pack(l.shirt, l.pattern || 0)
    out[1] = pack(l.legs, Math.round((l.denim || 0) * 255))
    out[2] = pack(l.skin, l.face || 0)
    out[3] = pack(l.hair ?? 0x17120f, Math.round((l.stout || 0) * 255))
    out[4] = pack(l.accent ?? 0x33363c, l.long ? 255 : 0)
    out[5] = (l.on | (l.sex ? 1 << 25 : 0)) >>> 0
    out[6] = pack(l.shoes ?? 0x3a3a3c)
    out[7] = pack(l.two ?? 0xffffff, l.tuck ? 255 : 0)
    return out
  }

  // ---- how fine ----
  // Somebody so far off is drawn in this version (the distances are for a picture of 1080 lines: 200 dots tall, 86, 50, 23).
  // A small picture needs the finer ones less; and a crowd has to share what there is: where too many of them stand close by,
  // all the distances shrink, slowly, until everybody together costs no more than `budget` triangles
  const CUTS = [0.3, 0.7, 1.2, 2.6]
  let sharp = 1,
    reach = 1,
    thrift = 1,
    budget = 8e4
  function level(away) {
    let l = 0
    while (l < 4 && away >= CUTS[l] * reach) l++
    return l
  }
  // one person, this frame: where (x, y, z), how large a metre is, how turned (a quaternion), two lines and what lies between
  function set(l, close, x, y, z, size, q, a, b, f, look) {
    if (l.n >= l.most) return false
    const r = l.reals
    let o = l.n++ * WORDS
    // (near enough to throw a shadow into the sharp map: these stand first in their list)
    if (close) {
      const p = l.close++ * WORDS
      if (p < o) l.words.copyWithin(o, p, p + WORDS)
      o = p
    }
    r[o] = x
    r[o + 1] = y
    r[o + 2] = z
    r[o + 3] = size
    r[o + 4] = q.x
    r[o + 5] = q.y
    r[o + 6] = q.z
    r[o + 7] = q.w
    r[o + 8] = a
    r[o + 9] = b
    r[o + 10] = f
    r[o + 11] = 0
    l.words.set(look, o + 12)
    return true
  }
  // best: in the finest version whatever it costs; seen: in the picture, and not only its shadow. False: there are too many
  function draw(away, best, seen, sex, x, y, z, size, q, a, b, f, look) {
    let v = best ? 0 : level(away)
    const fine = v < 2 && seen
    if (seen) {
      while (v < 5 && !set(lists[v][sex], false, x, y, z, size, q, a, b, f, look)) v++
      if (v > 4) return false
    }
    const tall = size * 1.8,
      near = shades.on(0, x, y, z, tall * 0.5, tall),
      to = throwers[sex]
    if (near && fine && set(to.fine, false, x, y, z, size, q, a, b, f, look)) {
      if (shades.on(1, x, y, z, tall * 0.5, tall)) set(to.plain, false, x, y, z, size, q, a, b, f, look)
    } else if (near || shades.on(1, x, y, z, tall * 0.5, tall)) set(to.plain, near, x, y, z, size, q, a, b, f, look)
    return true
  }
  const both_ = (list) => list.forEach((l) => (l.n = l.close = 0))
  // (tall: of the picture, in dots)
  function begin(tall) {
    lists.forEach(both_)
    for (const { fine, plain } of throwers) fine.n = fine.close = plain.n = plain.close = 0
    budget = 8e4 * pacer.fine ** 2
    sharp = clamp(tall / 1080, 0.42, 1.25)
    reach = sharp * thrift
  }
  function end() {
    let n = 0
    for (const level of lists)
      for (const l of level) {
        l.g.instanceCount = l.n
        l.m.visible = l.n > 0
        n += l.n * l.triangles
        if (l.n) upload(l.data, l.n * WORDS)
      }
    for (const { fine, plain } of throwers) {
      if (fine.n) upload(fine.data, fine.n * WORDS)
      if (plain.n) upload(plain.data, plain.n * WORDS)
    }
    if (n > budget) thrift = max(0.3, thrift * max(0.96, Math.sqrt(budget / n)))
    else if (n < budget * 0.8) thrift = min(1, thrift * 1.006)
  }
  // all there is of them, for the scene and for what has to be ready before the first picture
  const all = [...lists.flat(), ...throwers.flatMap((t) => [t.fine, t.plain])]
  return { ON, BODY, HAIRS, LIVE, MOST_LIVE, EVERYBODY, rows, live, lists, throwers, all, level, get sharp() { return sharp }, material, shadow, uniforms, worn, prepare, write: write_, draw, begin, end, pack }
})()
